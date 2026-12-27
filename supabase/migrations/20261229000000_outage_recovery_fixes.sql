-- Outage recovery: restore customers who had moved routers, restore Phone + TV purchases in full,
-- and remember who has already been told by SMS. Safe to run more than once.
ALTER TABLE public.hotspot_recovery_items ADD COLUMN IF NOT EXISTS notified_at timestamptz;

CREATE OR REPLACE FUNCTION public.apply_hotspot_outage_recovery(
  p_tenant_id uuid,
  p_router_id uuid,
  p_outage_started_at timestamptz,
  p_outage_ended_at timestamptz,
  p_recovery_mode text,
  p_reason text,
  p_created_by uuid,
  p_items jsonb
)
RETURNS TABLE(batch_id uuid, payment_id uuid, expires_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
#variable_conflict use_column
DECLARE
  v_batch_id uuid;
  v_item jsonb;
  v_payment public.payments%ROWTYPE;
  v_payment_id uuid;
  v_connected_seconds integer;
  v_restored_seconds integer;
  v_estimated boolean;
  v_new_expires_at timestamptz;
  v_count integer := 0;
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION 'Invalid hotspot recovery items';
  END IF;

  IF p_outage_ended_at <= p_outage_started_at
    OR p_outage_ended_at > now()
    OR p_recovery_mode NOT IN ('tracked', 'manual')
    OR length(trim(p_reason)) < 3
    OR jsonb_array_length(p_items) < 1
    OR jsonb_array_length(p_items) > 500
  THEN
    RAISE EXCEPTION 'Invalid hotspot recovery request';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.routers
    WHERE id = p_router_id AND tenant_id = p_tenant_id
  ) THEN
    RAISE EXCEPTION 'The recovery router does not belong to this tenant';
  END IF;

  INSERT INTO public.hotspot_recovery_batches (
    tenant_id, router_id, outage_started_at, outage_ended_at,
    recovery_mode, reason, created_by
  )
  VALUES (
    p_tenant_id, p_router_id, p_outage_started_at, p_outage_ended_at,
    p_recovery_mode, trim(p_reason), p_created_by
  )
  RETURNING id INTO v_batch_id;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    v_payment_id := (v_item->>'paymentId')::uuid;
    v_connected_seconds := (v_item->>'connectedSeconds')::integer;
    v_restored_seconds := (v_item->>'restoredSeconds')::integer;
    v_estimated := COALESCE((v_item->>'estimated')::boolean, false);

    IF v_connected_seconds < 0 OR v_restored_seconds < 1 THEN
      RAISE EXCEPTION 'Invalid hotspot recovery duration';
    END IF;

    SELECT * INTO v_payment
    FROM public.payments
    WHERE id = v_payment_id
      AND tenant_id = p_tenant_id
      AND status = 'success'
      AND provider = 'daraja'
      AND package_id IS NOT NULL
      AND expires_at IS NOT NULL
      AND (
        router_id IS NULL
        OR router_id = p_router_id
        -- Bought on one router but used on the one that went down.
        OR EXISTS (
          SELECT 1 FROM public.hotspot_payment_sessions AS session
          WHERE session.payment_id = v_payment_id
            AND session.router_id = p_router_id
            AND session.tenant_id = p_tenant_id
        )
      )
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'A selected payment is no longer eligible';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM public.hotspot_recovery_items AS item
      JOIN public.hotspot_recovery_batches AS batch ON batch.id = item.batch_id
      WHERE item.payment_id = v_payment_id
        AND batch.outage_started_at <= p_outage_ended_at
        AND batch.outage_ended_at >= p_outage_started_at
    ) THEN
      RAISE EXCEPTION 'A selected payment has already been recovered for this outage';
    END IF;

    v_new_expires_at := now() + make_interval(secs => v_restored_seconds);

    UPDATE public.payments
    SET expires_at = v_new_expires_at
    WHERE id = v_payment_id AND tenant_id = p_tenant_id;

    -- A Phone + TV purchase shares one expiry, so the TV gets the time back too.
    IF v_payment.tv_device_id IS NOT NULL THEN
      UPDATE public.tv_devices
      SET status = 'active',
          expires_at = greatest(coalesce(tv_devices.expires_at, v_new_expires_at), v_new_expires_at),
          updated_at = now()
      WHERE id = v_payment.tv_device_id
        AND tenant_id = p_tenant_id
        AND status <> 'blocked';
    END IF;

    INSERT INTO public.hotspot_recovery_items (
      batch_id, tenant_id, payment_id, connected_seconds, restored_seconds,
      estimated, previous_expires_at, new_expires_at
    )
    VALUES (
      v_batch_id, p_tenant_id, v_payment_id, v_connected_seconds, v_restored_seconds,
      v_estimated, v_payment.expires_at, v_new_expires_at
    );

    batch_id := v_batch_id;
    payment_id := v_payment_id;
    expires_at := v_new_expires_at;
    RETURN NEXT;
    v_count := v_count + 1;
  END LOOP;

  IF v_count <> jsonb_array_length(p_items) THEN
    RAISE EXCEPTION 'Not all selected payments were recovered';
  END IF;
END;
$$;

