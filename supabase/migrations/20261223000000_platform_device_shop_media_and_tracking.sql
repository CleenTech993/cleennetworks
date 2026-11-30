-- Add product images, structured shipping details, courier tracking, and order timeline events
-- to the platform device shop. Safe to re-run.

ALTER TABLE public.platform_shop_products
  ADD COLUMN IF NOT EXISTS image_url text;

ALTER TABLE public.platform_shop_products
  DROP CONSTRAINT IF EXISTS platform_shop_products_image_url_len_check;
ALTER TABLE public.platform_shop_products
  ADD CONSTRAINT platform_shop_products_image_url_len_check
  CHECK (image_url IS NULL OR length(image_url) <= 750000);

ALTER TABLE public.platform_shop_orders
  ADD COLUMN IF NOT EXISTS delivery_method text NOT NULL DEFAULT 'courier',
  ADD COLUMN IF NOT EXISTS shipping_county text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS shipping_town text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS recipient_email text,
  ADD COLUMN IF NOT EXISTS alternate_phone text,
  ADD COLUMN IF NOT EXISTS courier_name text,
  ADD COLUMN IF NOT EXISTS estimated_delivery_at timestamptz,
  ADD COLUMN IF NOT EXISTS processing_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;

ALTER TABLE public.platform_shop_orders
  DROP CONSTRAINT IF EXISTS platform_shop_orders_delivery_method_check;
ALTER TABLE public.platform_shop_orders
  ADD CONSTRAINT platform_shop_orders_delivery_method_check
  CHECK (delivery_method IN ('courier', 'pickup', 'express_rider'));

ALTER TABLE public.platform_shop_orders
  DROP CONSTRAINT IF EXISTS platform_shop_orders_shipping_county_check;
ALTER TABLE public.platform_shop_orders
  ADD CONSTRAINT platform_shop_orders_shipping_county_check
  CHECK (length(shipping_county) <= 80);

ALTER TABLE public.platform_shop_orders
  DROP CONSTRAINT IF EXISTS platform_shop_orders_shipping_town_check;
ALTER TABLE public.platform_shop_orders
  ADD CONSTRAINT platform_shop_orders_shipping_town_check
  CHECK (length(shipping_town) <= 80);

ALTER TABLE public.platform_shop_orders
  DROP CONSTRAINT IF EXISTS platform_shop_orders_recipient_email_check;
ALTER TABLE public.platform_shop_orders
  ADD CONSTRAINT platform_shop_orders_recipient_email_check
  CHECK (recipient_email IS NULL OR length(recipient_email) <= 254);

ALTER TABLE public.platform_shop_orders
  DROP CONSTRAINT IF EXISTS platform_shop_orders_alternate_phone_check;
ALTER TABLE public.platform_shop_orders
  ADD CONSTRAINT platform_shop_orders_alternate_phone_check
  CHECK (alternate_phone IS NULL OR length(alternate_phone) <= 20);

ALTER TABLE public.platform_shop_orders
  DROP CONSTRAINT IF EXISTS platform_shop_orders_courier_name_check;
ALTER TABLE public.platform_shop_orders
  ADD CONSTRAINT platform_shop_orders_courier_name_check
  CHECK (courier_name IS NULL OR length(courier_name) <= 100);

CREATE TABLE IF NOT EXISTS public.platform_shop_order_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.platform_shop_orders(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (
    status IN (
      'pending_payment',
      'payment_review',
      'paid',
      'processing',
      'shipped',
      'delivered',
      'cancelled',
      'update'
    )
  ),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 140),
  detail text NOT NULL DEFAULT '' CHECK (length(detail) <= 500),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS platform_shop_order_events_order_created_idx
  ON public.platform_shop_order_events (order_id, created_at ASC);

CREATE OR REPLACE FUNCTION public.platform_shop_order_stock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item record;
BEGIN
  IF OLD.status IS NOT DISTINCT FROM NEW.status THEN
    RETURN NEW;
  END IF;

  PERFORM set_config('app.platform_shop_stock', 'on', true);
  IF NEW.status = 'shipped' AND OLD.status = 'processing' THEN
    FOR v_item IN
      SELECT product_id, quantity
      FROM public.platform_shop_order_items
      WHERE order_id = NEW.id AND product_id IS NOT NULL
    LOOP
      UPDATE public.platform_shop_products
      SET stock_on_hand = stock_on_hand - v_item.quantity,
          stock_reserved = stock_reserved - v_item.quantity
      WHERE id = v_item.product_id;
    END LOOP;
    NEW.shipped_at := COALESCE(NEW.shipped_at, now());
  ELSIF NEW.status = 'cancelled' AND OLD.status IN ('pending_payment', 'payment_review', 'paid', 'processing') THEN
    FOR v_item IN
      SELECT product_id, quantity
      FROM public.platform_shop_order_items
      WHERE order_id = NEW.id AND product_id IS NOT NULL
    LOOP
      UPDATE public.platform_shop_products
      SET stock_reserved = stock_reserved - v_item.quantity
      WHERE id = v_item.product_id;
    END LOOP;
    NEW.cancelled_at := COALESCE(NEW.cancelled_at, now());
  END IF;
  PERFORM set_config('app.platform_shop_stock', 'off', true);

  IF NEW.status = 'processing' AND OLD.status = 'paid' THEN
    NEW.processing_at := COALESCE(NEW.processing_at, now());
  ELSIF NEW.status = 'delivered' AND OLD.status = 'shipped' THEN
    NEW.delivered_at := COALESCE(NEW.delivered_at, now());
  END IF;
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS platform_shop_order_stock ON public.platform_shop_orders;
CREATE TRIGGER platform_shop_order_stock
  BEFORE UPDATE OF status ON public.platform_shop_orders
  FOR EACH ROW EXECUTE FUNCTION public.platform_shop_order_stock();

CREATE OR REPLACE FUNCTION public.platform_shop_record_order_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_title text;
  v_detail text := '';
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.platform_shop_order_events (order_id, status, title, detail)
    VALUES (
      NEW.id,
      NEW.status,
      'Order placed',
      'Order ' || NEW.order_number || ' created and stock reserved pending M-Pesa payment.'
    );
    RETURN NEW;
  END IF;

  IF OLD.status IS NOT DISTINCT FROM NEW.status THEN
    RETURN NEW;
  END IF;

  IF NEW.status = 'paid' THEN
    v_title := 'Payment confirmed';
    v_detail := COALESCE('M-Pesa receipt ' || NULLIF(NEW.payment_receipt, ''), 'Confirmed by platform team.');
  ELSIF NEW.status = 'payment_review' THEN
    v_title := 'Payment under review';
    v_detail := COALESCE(replace(NULLIF(NEW.payment_review_reason, ''), '_', ' '), 'Held for verification.');
  ELSIF NEW.status = 'processing' THEN
    v_title := 'Preparing shipment';
    v_detail := 'Hardware is being packed and verified for dispatch.';
  ELSIF NEW.status = 'shipped' THEN
    v_title := 'Shipped';
    v_detail := trim(
      both ' ' from concat_ws(
        ' · ',
        NULLIF(NEW.courier_name, ''),
        CASE WHEN NULLIF(NEW.tracking_reference, '') IS NOT NULL THEN 'Tracking ' || NEW.tracking_reference END
      )
    );
  ELSIF NEW.status = 'delivered' THEN
    v_title := 'Delivered';
    v_detail := 'Order delivered to destination.';
  ELSIF NEW.status = 'cancelled' THEN
    v_title := 'Order cancelled';
    v_detail := COALESCE(NULLIF(NEW.admin_note, ''), 'Reserved stock has been released.');
  ELSE
    v_title := initcap(replace(NEW.status, '_', ' '));
  END IF;

  INSERT INTO public.platform_shop_order_events (order_id, status, title, detail)
  VALUES (NEW.id, NEW.status, v_title, COALESCE(v_detail, ''));
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS platform_shop_order_events_trigger ON public.platform_shop_orders;
CREATE TRIGGER platform_shop_order_events_trigger
  AFTER INSERT OR UPDATE OF status ON public.platform_shop_orders
  FOR EACH ROW EXECUTE FUNCTION public.platform_shop_record_order_event();

INSERT INTO public.platform_shop_order_events (order_id, status, title, detail, created_at)
SELECT o.id, o.status, 'Order placed', 'Order ' || o.order_number || ' created.', o.created_at
FROM public.platform_shop_orders o
WHERE NOT EXISTS (
  SELECT 1 FROM public.platform_shop_order_events e WHERE e.order_id = o.id
);

ALTER TABLE public.platform_shop_order_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform shop order events require aal2" ON public.platform_shop_order_events;
CREATE POLICY "platform shop order events require aal2"
  ON public.platform_shop_order_events AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.is_aal2()) WITH CHECK (public.is_aal2());

DROP POLICY IF EXISTS "platform shop order events visible to tenant admins" ON public.platform_shop_order_events;
CREATE POLICY "platform shop order events visible to tenant admins"
  ON public.platform_shop_order_events FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.platform_shop_orders o
      WHERE o.id = order_id
        AND (
          public.is_super_admin(auth.uid())
          OR public.has_tenant_role(auth.uid(), o.tenant_id, ARRAY['tenant_admin']::public.app_role[])
        )
    )
  );

REVOKE ALL ON public.platform_shop_order_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.platform_shop_order_events TO service_role;
GRANT SELECT ON public.platform_shop_order_events TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.platform_shop_order_events FROM authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'shop-assets',
  'shop-assets',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "shop assets super admin read" ON storage.objects;
CREATE POLICY "shop assets super admin read" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'shop-assets' AND public.is_aal2() AND public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "shop assets super admin upload" ON storage.objects;
CREATE POLICY "shop assets super admin upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'shop-assets'
    AND public.is_aal2()
    AND public.is_super_admin(auth.uid())
    AND owner_id = auth.uid()::text
  );

DROP POLICY IF EXISTS "shop assets super admin delete" ON storage.objects;
CREATE POLICY "shop assets super admin delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'shop-assets' AND public.is_aal2() AND public.is_super_admin(auth.uid()));
