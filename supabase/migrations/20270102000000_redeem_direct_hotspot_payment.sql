-- Turns one captured PayBill/Till transaction into a paid hotspot purchase, exactly once.
CREATE OR REPLACE FUNCTION public.redeem_direct_hotspot_payment(
  p_tenant_id uuid,
  p_receipt text,
  p_package_id uuid,
  p_router_id uuid,
  p_expires_at timestamptz
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_transaction public.direct_mpesa_transactions%ROWTYPE;
  v_payment_id uuid;
BEGIN
  -- The row lock makes a second, concurrent redemption wait and then fail the status check.
  SELECT * INTO v_transaction
    FROM public.direct_mpesa_transactions
   WHERE tenant_id = p_tenant_id
     AND transaction_id = p_receipt
   FOR UPDATE;
  IF NOT FOUND OR v_transaction.status <> 'received' THEN
    RAISE EXCEPTION 'This transaction is not available';
  END IF;
  IF EXISTS (SELECT 1 FROM public.payments WHERE mpesa_receipt = p_receipt) THEN
    RAISE EXCEPTION 'This receipt has already been used';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.packages
     WHERE id = p_package_id
       AND tenant_id = p_tenant_id
       AND active IS TRUE
       AND kind IN ('hotspot', 'voucher')
       AND ceil(price) = v_transaction.amount
  ) THEN
    RAISE EXCEPTION 'No hotspot package matches this payment';
  END IF;
  IF p_router_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.routers WHERE id = p_router_id AND tenant_id = p_tenant_id
  ) THEN
    p_router_id := NULL;
  END IF;

  INSERT INTO public.payments (
    tenant_id, package_id, router_id, phone, amount, mpesa_receipt,
    status, provider, raw_callback, expires_at
  )
  VALUES (
    p_tenant_id, p_package_id, p_router_id, v_transaction.phone, v_transaction.amount,
    p_receipt, 'success', 'daraja', v_transaction.raw_payload, p_expires_at
  )
  RETURNING id INTO v_payment_id;

  UPDATE public.direct_mpesa_transactions
     SET status = 'approved',
         payment_id = v_payment_id,
         reviewed_at = now()
   WHERE id = v_transaction.id;

  RETURN v_payment_id;
END;
$$;

REVOKE ALL ON FUNCTION public.redeem_direct_hotspot_payment(uuid, text, uuid, uuid, timestamptz)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_direct_hotspot_payment(uuid, text, uuid, uuid, timestamptz)
  TO service_role;
