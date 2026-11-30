-- Enable public direct-shop checkout and a private, auditable RFQ workflow.
-- Safe to re-run.

ALTER TABLE public.platform_shop_orders
  ALTER COLUMN tenant_id DROP NOT NULL;
ALTER TABLE public.platform_shop_orders
  DROP CONSTRAINT IF EXISTS platform_shop_orders_tenant_id_fkey;
ALTER TABLE public.platform_shop_orders
  ADD CONSTRAINT platform_shop_orders_tenant_id_fkey
  FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE SET NULL;

ALTER TABLE public.platform_shop_orders
  ADD COLUMN IF NOT EXISTS tax_kes integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS delivery_charge_kes integer NOT NULL DEFAULT 0;
ALTER TABLE public.platform_shop_orders
  DROP CONSTRAINT IF EXISTS platform_shop_orders_tax_kes_check;
ALTER TABLE public.platform_shop_orders
  ADD CONSTRAINT platform_shop_orders_tax_kes_check CHECK (tax_kes >= 0);
ALTER TABLE public.platform_shop_orders
  DROP CONSTRAINT IF EXISTS platform_shop_orders_delivery_charge_kes_check;
ALTER TABLE public.platform_shop_orders
  ADD CONSTRAINT platform_shop_orders_delivery_charge_kes_check CHECK (delivery_charge_kes >= 0);
ALTER TABLE public.platform_shop_orders
  DROP CONSTRAINT IF EXISTS platform_shop_orders_status_check;
ALTER TABLE public.platform_shop_orders
  ADD CONSTRAINT platform_shop_orders_status_check
  CHECK (status IN (
    'pending_payment', 'payment_review', 'paid', 'processing', 'awaiting_supplier',
    'shipped', 'delivered', 'cancelled'
  ));

ALTER TABLE public.platform_shop_order_items
  ADD COLUMN IF NOT EXISTS tax_kes integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS stock_reserved boolean;
UPDATE public.platform_shop_order_items i
SET stock_reserved = (
  i.product_id IS NOT NULL
  AND o.status IN ('pending_payment', 'payment_review', 'paid', 'processing')
)
FROM public.platform_shop_orders o
WHERE i.order_id = o.id
  AND i.stock_reserved IS DISTINCT FROM (
    i.product_id IS NOT NULL
    AND o.status IN ('pending_payment', 'payment_review', 'paid', 'processing')
  );
ALTER TABLE public.platform_shop_order_items
  ALTER COLUMN stock_reserved SET DEFAULT true,
  ALTER COLUMN stock_reserved SET NOT NULL;
ALTER TABLE public.platform_shop_order_items
  DROP CONSTRAINT IF EXISTS platform_shop_order_items_quantity_check;
ALTER TABLE public.platform_shop_order_items
  ADD CONSTRAINT platform_shop_order_items_quantity_check CHECK (quantity BETWEEN 1 AND 100000);
ALTER TABLE public.platform_shop_order_items
  DROP CONSTRAINT IF EXISTS platform_shop_order_items_tax_kes_check;
ALTER TABLE public.platform_shop_order_items
  ADD CONSTRAINT platform_shop_order_items_tax_kes_check CHECK (tax_kes >= 0);
ALTER TABLE public.platform_shop_order_items
  DROP CONSTRAINT IF EXISTS platform_shop_order_items_stock_reserved_product_check;
ALTER TABLE public.platform_shop_order_items
  ADD CONSTRAINT platform_shop_order_items_stock_reserved_product_check
  CHECK (NOT stock_reserved OR product_id IS NOT NULL);

ALTER TABLE public.platform_shop_order_events
  DROP CONSTRAINT IF EXISTS platform_shop_order_events_status_check;
ALTER TABLE public.platform_shop_order_events
  ADD CONSTRAINT platform_shop_order_events_status_check
  CHECK (status IN (
    'pending_payment', 'payment_review', 'paid', 'processing', 'awaiting_supplier',
    'shipped', 'delivered', 'cancelled', 'update'
  ));

CREATE TABLE IF NOT EXISTS public.platform_shop_rfqs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rfq_number text NOT NULL UNIQUE,
  contact_name text NOT NULL CHECK (length(btrim(contact_name)) BETWEEN 1 AND 120),
  company_name text NOT NULL DEFAULT '' CHECK (length(company_name) <= 160),
  email text NOT NULL CHECK (length(email) BETWEEN 3 AND 254),
  phone text NOT NULL CHECK (length(btrim(phone)) BETWEEN 7 AND 20),
  shipping_county text NOT NULL DEFAULT '' CHECK (length(shipping_county) <= 80),
  shipping_town text NOT NULL DEFAULT '' CHECK (length(shipping_town) <= 80),
  delivery_address text NOT NULL DEFAULT '' CHECK (length(delivery_address) <= 500),
  delivery_note text NOT NULL DEFAULT '' CHECK (length(delivery_note) <= 1000),
  project_summary text NOT NULL CHECK (length(btrim(project_summary)) BETWEEN 20 AND 3000),
  boq_storage_path text,
  status text NOT NULL DEFAULT 'submitted' CHECK (status IN (
    'submitted', 'under_review', 'supplier_sourcing', 'quotation_prepared',
    'sent_to_customer', 'accepted', 'rejected', 'order_created', 'fulfilled'
  )),
  admin_note text NOT NULL DEFAULT '' CHECK (length(admin_note) <= 2000),
  quote_valid_until date,
  quote_shipping_kes integer NOT NULL DEFAULT 0 CHECK (quote_shipping_kes >= 0),
  quote_tax_kes integer NOT NULL DEFAULT 0 CHECK (quote_tax_kes >= 0),
  quote_total_kes bigint NOT NULL DEFAULT 0 CHECK (quote_total_kes >= 0),
  quote_terms text NOT NULL DEFAULT '' CHECK (length(quote_terms) <= 3000),
  quoted_at timestamptz,
  accepted_order_id uuid REFERENCES public.platform_shop_orders(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS platform_shop_rfqs_status_created_idx
  ON public.platform_shop_rfqs (status, created_at DESC);
CREATE INDEX IF NOT EXISTS platform_shop_rfqs_phone_number_idx
  ON public.platform_shop_rfqs (rfq_number, phone);

CREATE TABLE IF NOT EXISTS public.platform_shop_rfq_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rfq_id uuid NOT NULL REFERENCES public.platform_shop_rfqs(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.platform_shop_products(id) ON DELETE SET NULL,
  requested_description text NOT NULL CHECK (length(btrim(requested_description)) BETWEEN 2 AND 500),
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 100000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS platform_shop_rfq_items_rfq_idx
  ON public.platform_shop_rfq_items (rfq_id, created_at);

CREATE TABLE IF NOT EXISTS public.platform_shop_rfq_quote_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rfq_id uuid NOT NULL REFERENCES public.platform_shop_rfqs(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.platform_shop_products(id) ON DELETE SET NULL,
  sku text NOT NULL DEFAULT '' CHECK (length(sku) <= 48),
  description text NOT NULL CHECK (length(btrim(description)) BETWEEN 1 AND 500),
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 100000),
  unit_price_kes integer NOT NULL CHECK (unit_price_kes BETWEEN 1 AND 1000000),
  tax_kes integer NOT NULL DEFAULT 0 CHECK (tax_kes >= 0),
  line_total_kes bigint NOT NULL CHECK (line_total_kes > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS platform_shop_rfq_quote_items_rfq_idx
  ON public.platform_shop_rfq_quote_items (rfq_id, created_at);
DROP INDEX IF EXISTS public.platform_shop_rfq_quote_product_once_idx;

CREATE TABLE IF NOT EXISTS public.platform_shop_rfq_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rfq_id uuid NOT NULL REFERENCES public.platform_shop_rfqs(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (length(btrim(event_type)) BETWEEN 1 AND 60),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 140),
  detail text NOT NULL DEFAULT '' CHECK (length(detail) <= 1000),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS platform_shop_rfq_events_rfq_created_idx
  ON public.platform_shop_rfq_events (rfq_id, created_at ASC);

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
      SELECT id, product_id, quantity
      FROM public.platform_shop_order_items
      WHERE order_id = NEW.id AND product_id IS NOT NULL AND stock_reserved
    LOOP
      UPDATE public.platform_shop_products
      SET stock_on_hand = stock_on_hand - v_item.quantity,
          stock_reserved = stock_reserved - v_item.quantity
      WHERE id = v_item.product_id;
      UPDATE public.platform_shop_order_items SET stock_reserved = false WHERE id = v_item.id;
    END LOOP;
    NEW.shipped_at := COALESCE(NEW.shipped_at, now());
  ELSIF NEW.status = 'cancelled'
    AND OLD.status IN ('pending_payment', 'payment_review', 'paid', 'processing', 'awaiting_supplier') THEN
    FOR v_item IN
      SELECT id, product_id, quantity
      FROM public.platform_shop_order_items
      WHERE order_id = NEW.id AND product_id IS NOT NULL AND stock_reserved
    LOOP
      UPDATE public.platform_shop_products
      SET stock_reserved = stock_reserved - v_item.quantity
      WHERE id = v_item.product_id;
      UPDATE public.platform_shop_order_items SET stock_reserved = false WHERE id = v_item.id;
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
      CASE
        WHEN NEW.status = 'awaiting_supplier' THEN 'Order created and awaiting supplier availability confirmation.'
        ELSE 'Order ' || NEW.order_number || ' created and stock reserved pending M-Pesa payment.'
      END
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
  ELSIF NEW.status = 'awaiting_supplier' THEN
    v_title := 'Awaiting supplier';
    v_detail := 'The platform team is confirming supplier availability before requesting payment.';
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

CREATE OR REPLACE FUNCTION public.platform_shop_rfq_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END
$$;
DROP TRIGGER IF EXISTS platform_shop_rfqs_updated_at ON public.platform_shop_rfqs;
CREATE TRIGGER platform_shop_rfqs_updated_at
  BEFORE UPDATE ON public.platform_shop_rfqs
  FOR EACH ROW EXECUTE FUNCTION public.platform_shop_rfq_set_updated_at();

ALTER TABLE public.platform_shop_rfqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_shop_rfq_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_shop_rfq_quote_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_shop_rfq_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform shop rfqs require aal2" ON public.platform_shop_rfqs;
CREATE POLICY "platform shop rfqs require aal2" ON public.platform_shop_rfqs
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.is_aal2()) WITH CHECK (public.is_aal2());
DROP POLICY IF EXISTS "platform shop rfqs visible to super admins" ON public.platform_shop_rfqs;
CREATE POLICY "platform shop rfqs visible to super admins" ON public.platform_shop_rfqs
  FOR SELECT TO authenticated USING (public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "platform shop rfq items require aal2" ON public.platform_shop_rfq_items;
CREATE POLICY "platform shop rfq items require aal2" ON public.platform_shop_rfq_items
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.is_aal2()) WITH CHECK (public.is_aal2());
DROP POLICY IF EXISTS "platform shop rfq items visible to super admins" ON public.platform_shop_rfq_items;
CREATE POLICY "platform shop rfq items visible to super admins" ON public.platform_shop_rfq_items
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM public.platform_shop_rfqs r
      WHERE r.id = rfq_id AND public.is_super_admin(auth.uid())
    )
  );

DROP POLICY IF EXISTS "platform shop rfq quote items require aal2" ON public.platform_shop_rfq_quote_items;
CREATE POLICY "platform shop rfq quote items require aal2" ON public.platform_shop_rfq_quote_items
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.is_aal2()) WITH CHECK (public.is_aal2());
DROP POLICY IF EXISTS "platform shop rfq quote items visible to super admins" ON public.platform_shop_rfq_quote_items;
CREATE POLICY "platform shop rfq quote items visible to super admins" ON public.platform_shop_rfq_quote_items
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM public.platform_shop_rfqs r
      WHERE r.id = rfq_id AND public.is_super_admin(auth.uid())
    )
  );

DROP POLICY IF EXISTS "platform shop rfq events require aal2" ON public.platform_shop_rfq_events;
CREATE POLICY "platform shop rfq events require aal2" ON public.platform_shop_rfq_events
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.is_aal2()) WITH CHECK (public.is_aal2());
DROP POLICY IF EXISTS "platform shop rfq events visible to super admins" ON public.platform_shop_rfq_events;
CREATE POLICY "platform shop rfq events visible to super admins" ON public.platform_shop_rfq_events
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM public.platform_shop_rfqs r
      WHERE r.id = rfq_id AND public.is_super_admin(auth.uid())
    )
  );

REVOKE ALL ON public.platform_shop_rfqs,
  public.platform_shop_rfq_items,
  public.platform_shop_rfq_quote_items,
  public.platform_shop_rfq_events
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.platform_shop_rfqs,
  public.platform_shop_rfq_items,
  public.platform_shop_rfq_quote_items,
  public.platform_shop_rfq_events TO authenticated;
GRANT ALL ON public.platform_shop_rfqs,
  public.platform_shop_rfq_items,
  public.platform_shop_rfq_quote_items,
  public.platform_shop_rfq_events TO service_role;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'shop-rfq-files',
  'shop-rfq-files',
  false,
  3145728,
  ARRAY[
    'application/pdf',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "shop RFQ files super admin read" ON storage.objects;
CREATE POLICY "shop RFQ files super admin read" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'shop-rfq-files' AND public.is_aal2() AND public.is_super_admin(auth.uid()));
DROP POLICY IF EXISTS "shop RFQ files super admin upload" ON storage.objects;
CREATE POLICY "shop RFQ files super admin upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'shop-rfq-files'
    AND public.is_aal2()
    AND public.is_super_admin(auth.uid())
    AND owner_id = auth.uid()::text
  );
DROP POLICY IF EXISTS "shop RFQ files super admin delete" ON storage.objects;
CREATE POLICY "shop RFQ files super admin delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'shop-rfq-files' AND public.is_aal2() AND public.is_super_admin(auth.uid()));

CREATE OR REPLACE FUNCTION public.submit_platform_shop_rfq(
  p_contact_name text,
  p_company_name text,
  p_email text,
  p_phone text,
  p_shipping_county text,
  p_shipping_town text,
  p_delivery_address text,
  p_delivery_note text,
  p_project_summary text,
  p_boq_storage_path text,
  p_requested_items jsonb
)
RETURNS TABLE(rfq_id uuid, rfq_number text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_number text;
  v_item record;
BEGIN
  IF length(btrim(p_contact_name)) NOT BETWEEN 1 AND 120
     OR length(COALESCE(p_company_name, '')) > 160
     OR length(p_email) NOT BETWEEN 3 AND 254
     OR p_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     OR length(btrim(p_phone)) NOT BETWEEN 7 AND 20
     OR length(COALESCE(p_shipping_county, '')) > 80
     OR length(COALESCE(p_shipping_town, '')) > 80
     OR length(COALESCE(p_delivery_address, '')) > 500
     OR length(COALESCE(p_delivery_note, '')) > 1000
     OR length(btrim(p_project_summary)) NOT BETWEEN 20 AND 3000 THEN
    RAISE EXCEPTION 'Invalid RFQ contact or project details' USING ERRCODE = '22023';
  END IF;
  IF p_requested_items IS NULL
     OR jsonb_typeof(p_requested_items) <> 'array'
     OR jsonb_array_length(p_requested_items) > 50
     OR (jsonb_array_length(p_requested_items) = 0 AND p_boq_storage_path IS NULL) THEN
    RAISE EXCEPTION 'Add requested items or attach a bill of quantities' USING ERRCODE = '22023';
  END IF;
  IF p_boq_storage_path IS NOT NULL
     AND (p_boq_storage_path !~ '^rfqs/[A-Za-z0-9._/-]{1,240}$'
       OR position('..' IN p_boq_storage_path) > 0) THEN
    RAISE EXCEPTION 'Invalid RFQ attachment path' USING ERRCODE = '22023';
  END IF;

  v_number := 'RFQ-' ||
    to_char(now() AT TIME ZONE 'Africa/Nairobi', 'YYMMDD') || '-' ||
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  INSERT INTO public.platform_shop_rfqs (
    rfq_number, contact_name, company_name, email, phone, shipping_county,
    shipping_town, delivery_address, delivery_note, project_summary, boq_storage_path
  )
  VALUES (
    v_number, btrim(p_contact_name), btrim(COALESCE(p_company_name, '')),
    lower(btrim(p_email)), btrim(p_phone), btrim(COALESCE(p_shipping_county, '')),
    btrim(COALESCE(p_shipping_town, '')), btrim(COALESCE(p_delivery_address, '')),
    btrim(COALESCE(p_delivery_note, '')), btrim(p_project_summary), p_boq_storage_path
  )
  RETURNING id INTO v_id;

  FOR v_item IN
    SELECT line.description, line.quantity, line.product_id
    FROM jsonb_to_recordset(p_requested_items) AS line(
      description text,
      quantity integer,
      product_id uuid
    )
  LOOP
    IF length(btrim(v_item.description)) NOT BETWEEN 2 AND 500
       OR v_item.quantity NOT BETWEEN 1 AND 100000 THEN
      RAISE EXCEPTION 'Invalid requested quote item' USING ERRCODE = '22023';
    END IF;
    IF v_item.product_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.platform_shop_products p
      WHERE p.id = v_item.product_id AND p.active
    ) THEN
      RAISE EXCEPTION 'A selected catalogue product is no longer available' USING ERRCODE = '23514';
    END IF;
    INSERT INTO public.platform_shop_rfq_items (
      rfq_id, product_id, requested_description, quantity
    )
    VALUES (v_id, v_item.product_id, btrim(v_item.description), v_item.quantity);
  END LOOP;

  INSERT INTO public.platform_shop_rfq_events (rfq_id, event_type, title, detail)
  VALUES (v_id, 'submitted', 'Request received', 'Your quotation request was submitted successfully.');
  RETURN QUERY SELECT v_id, v_number;
END
$$;
REVOKE ALL ON FUNCTION public.submit_platform_shop_rfq(
  text, text, text, text, text, text, text, text, text, text, jsonb
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_platform_shop_rfq(
  text, text, text, text, text, text, text, text, text, text, jsonb
) TO service_role;

CREATE OR REPLACE FUNCTION public.save_platform_shop_rfq_quote(
  p_rfq_id uuid,
  p_status text,
  p_admin_note text,
  p_quote_terms text,
  p_quote_valid_until date,
  p_quote_shipping_kes integer,
  p_quote_items jsonb,
  p_actor_id uuid
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rfq public.platform_shop_rfqs%ROWTYPE;
  v_item record;
  v_subtotal bigint := 0;
  v_tax bigint := 0;
  v_total bigint := 0;
  v_count integer := 0;
  v_product public.platform_shop_products%ROWTYPE;
BEGIN
  SELECT * INTO v_rfq
  FROM public.platform_shop_rfqs
  WHERE id = p_rfq_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'RFQ not found'; END IF;
  IF p_status NOT IN (
    'submitted', 'under_review', 'supplier_sourcing', 'quotation_prepared',
    'sent_to_customer', 'rejected'
  ) THEN
    RAISE EXCEPTION 'Invalid RFQ status' USING ERRCODE = '22023';
  END IF;
  IF length(COALESCE(p_admin_note, '')) > 2000
     OR length(COALESCE(p_quote_terms, '')) > 3000
     OR COALESCE(p_quote_shipping_kes, -1) < 0
     OR p_quote_items IS NULL
     OR jsonb_typeof(p_quote_items) <> 'array'
     OR jsonb_array_length(p_quote_items) > 100 THEN
    RAISE EXCEPTION 'Invalid quotation details' USING ERRCODE = '22023';
  END IF;
  IF p_status IS DISTINCT FROM v_rfq.status AND NOT (
    (v_rfq.status = 'submitted' AND p_status IN ('under_review', 'rejected'))
    OR (v_rfq.status = 'under_review' AND p_status IN ('supplier_sourcing', 'quotation_prepared', 'rejected'))
    OR (v_rfq.status = 'supplier_sourcing' AND p_status IN ('quotation_prepared', 'rejected'))
    OR (v_rfq.status = 'quotation_prepared' AND p_status IN ('quotation_prepared', 'sent_to_customer', 'rejected'))
    OR (v_rfq.status = 'sent_to_customer' AND p_status IN ('sent_to_customer', 'rejected'))
  ) THEN
    RAISE EXCEPTION 'That RFQ status transition is not allowed' USING ERRCODE = '22023';
  END IF;

  DELETE FROM public.platform_shop_rfq_quote_items WHERE rfq_id = p_rfq_id;
  FOR v_item IN
    SELECT line.product_id, line.sku, line.description, line.quantity,
           line.unit_price_kes, line.tax_kes
    FROM jsonb_to_recordset(p_quote_items) AS line(
      product_id uuid,
      sku text,
      description text,
      quantity integer,
      unit_price_kes integer,
      tax_kes integer
    )
  LOOP
    IF length(btrim(v_item.description)) NOT BETWEEN 1 AND 500
       OR v_item.quantity NOT BETWEEN 1 AND 100000
       OR v_item.unit_price_kes NOT BETWEEN 1 AND 1000000
       OR COALESCE(v_item.tax_kes, -1) < 0 THEN
      RAISE EXCEPTION 'Invalid quotation line' USING ERRCODE = '22023';
    END IF;
    IF v_item.product_id IS NOT NULL THEN
      SELECT * INTO v_product
      FROM public.platform_shop_products
      WHERE id = v_item.product_id AND active;
      IF NOT FOUND THEN RAISE EXCEPTION 'Quoted catalogue product is inactive'; END IF;
    END IF;
    v_count := v_count + 1;
    v_subtotal := v_subtotal + (v_item.quantity::bigint * v_item.unit_price_kes::bigint);
    v_tax := v_tax + COALESCE(v_item.tax_kes, 0)::bigint;
    IF v_subtotal + v_tax + p_quote_shipping_kes > 2000000000 THEN
      RAISE EXCEPTION 'Quotation total exceeds the supported order limit' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.platform_shop_rfq_quote_items (
      rfq_id, product_id, sku, description, quantity,
      unit_price_kes, tax_kes, line_total_kes
    )
    VALUES (
      p_rfq_id, v_item.product_id,
      CASE WHEN v_item.product_id IS NOT NULL THEN v_product.sku ELSE left(COALESCE(v_item.sku, ''), 48) END,
      btrim(v_item.description), v_item.quantity, v_item.unit_price_kes,
      COALESCE(v_item.tax_kes, 0),
      v_item.quantity::bigint * v_item.unit_price_kes::bigint
    );
  END LOOP;
  v_total := v_subtotal + v_tax + p_quote_shipping_kes;
  IF p_status IN ('quotation_prepared', 'sent_to_customer') AND v_count = 0 THEN
    RAISE EXCEPTION 'Add at least one quotation line before preparing the quote' USING ERRCODE = '22023';
  END IF;
  IF p_status = 'sent_to_customer'
     AND (
       p_quote_valid_until IS NULL
       OR p_quote_valid_until < (now() AT TIME ZONE 'Africa/Nairobi')::date
       OR length(btrim(COALESCE(p_quote_terms, ''))) = 0
     ) THEN
    RAISE EXCEPTION 'A valid expiry date and quotation terms are required before sending' USING ERRCODE = '22023';
  END IF;

  UPDATE public.platform_shop_rfqs
  SET status = p_status,
      admin_note = btrim(COALESCE(p_admin_note, '')),
      quote_terms = btrim(COALESCE(p_quote_terms, '')),
      quote_valid_until = p_quote_valid_until,
      quote_shipping_kes = p_quote_shipping_kes,
      quote_tax_kes = v_tax::integer,
      quote_total_kes = v_total,
      quoted_at = CASE WHEN p_status IN ('quotation_prepared', 'sent_to_customer') THEN now() ELSE quoted_at END
  WHERE id = p_rfq_id;

  INSERT INTO public.platform_shop_rfq_events (rfq_id, event_type, title, detail, created_by)
  VALUES (
    p_rfq_id,
    p_status,
    CASE p_status
      WHEN 'under_review' THEN 'Request under review'
      WHEN 'supplier_sourcing' THEN 'Sourcing equipment'
      WHEN 'quotation_prepared' THEN 'Quotation prepared'
      WHEN 'sent_to_customer' THEN 'Quotation sent'
      WHEN 'rejected' THEN 'Request declined'
      ELSE 'Request updated'
    END,
    left(COALESCE(p_admin_note, ''), 1000),
    p_actor_id
  );
  RETURN v_total;
END
$$;
REVOKE ALL ON FUNCTION public.save_platform_shop_rfq_quote(
  uuid, text, text, text, date, integer, jsonb, uuid
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_platform_shop_rfq_quote(
  uuid, text, text, text, date, integer, jsonb, uuid
) TO service_role;

CREATE OR REPLACE FUNCTION public.respond_platform_shop_rfq(
  p_rfq_number text,
  p_phone text,
  p_accept boolean
)
RETURNS TABLE(order_id uuid, order_number text, order_status text, total_kes integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rfq public.platform_shop_rfqs%ROWTYPE;
  v_order_id uuid := NULL;
  v_order_number text := NULL;
  v_order_status text := NULL;
  v_subtotal bigint;
  v_total bigint;
  v_has_manual boolean;
  v_item record;
  v_product public.platform_shop_products%ROWTYPE;
BEGIN
  SELECT * INTO v_rfq
  FROM public.platform_shop_rfqs
  WHERE rfq_number = upper(btrim(p_rfq_number))
    AND phone = btrim(p_phone)
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No quotation matched that reference and phone number';
  END IF;
  IF v_rfq.status <> 'sent_to_customer' THEN
    RAISE EXCEPTION 'This quotation is no longer awaiting a response';
  END IF;
  IF v_rfq.quote_valid_until IS NULL
     OR v_rfq.quote_valid_until < (now() AT TIME ZONE 'Africa/Nairobi')::date THEN
    RAISE EXCEPTION 'This quotation has expired';
  END IF;

  IF NOT p_accept THEN
    UPDATE public.platform_shop_rfqs SET status = 'rejected' WHERE id = v_rfq.id;
    INSERT INTO public.platform_shop_rfq_events (rfq_id, event_type, title, detail)
    VALUES (v_rfq.id, 'rejected', 'Quotation declined', 'The customer declined the quotation.');
    RETURN QUERY SELECT NULL::uuid, NULL::text, 'rejected'::text, 0;
    RETURN;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.platform_shop_rfq_quote_items WHERE rfq_id = v_rfq.id) THEN
    RAISE EXCEPTION 'This quotation has no line items';
  END IF;
  SELECT EXISTS (
    SELECT 1 FROM public.platform_shop_rfq_quote_items
    WHERE rfq_id = v_rfq.id AND product_id IS NULL
  ) INTO v_has_manual;

  v_subtotal := (
    SELECT COALESCE(sum(quantity::bigint * unit_price_kes::bigint), 0)
    FROM public.platform_shop_rfq_quote_items
    WHERE rfq_id = v_rfq.id
  );
  v_total := v_subtotal + v_rfq.quote_tax_kes + v_rfq.quote_shipping_kes;
  IF v_total <= 0 OR v_total > 2000000000 THEN
    RAISE EXCEPTION 'Quotation total is outside the supported order range';
  END IF;

  v_order_number := 'DS-' ||
    to_char(now() AT TIME ZONE 'Africa/Nairobi', 'YYMMDD') || '-' ||
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  v_order_status := CASE WHEN v_has_manual THEN 'awaiting_supplier' ELSE 'pending_payment' END;
  INSERT INTO public.platform_shop_orders (
    order_number, tenant_id, status, contact_name, phone, recipient_email,
    shipping_county, shipping_town, delivery_address, delivery_note,
    subtotal_kes, tax_kes, delivery_charge_kes, total_kes
  )
  VALUES (
    v_order_number, NULL, v_order_status, v_rfq.contact_name, v_rfq.phone, v_rfq.email,
    v_rfq.shipping_county, v_rfq.shipping_town,
    COALESCE(NULLIF(v_rfq.delivery_address, ''), 'Collection to be arranged'),
    v_rfq.delivery_note, v_subtotal::integer, v_rfq.quote_tax_kes,
    v_rfq.quote_shipping_kes, v_total::integer
  )
  RETURNING id INTO v_order_id;

  IF NOT v_has_manual THEN
    FOR v_item IN
      SELECT q.product_id, q.quantity
      FROM public.platform_shop_rfq_quote_items q
      WHERE q.rfq_id = v_rfq.id
      ORDER BY q.product_id
    LOOP
      SELECT * INTO v_product
      FROM public.platform_shop_products
      WHERE id = v_item.product_id AND active
      FOR UPDATE;
      IF NOT FOUND OR v_product.stock_on_hand - v_product.stock_reserved < v_item.quantity THEN
        RAISE EXCEPTION 'Quoted stock is no longer available; contact the platform team'
          USING ERRCODE = '23514';
      END IF;
      PERFORM set_config('app.platform_shop_stock', 'on', true);
      UPDATE public.platform_shop_products
      SET stock_reserved = stock_reserved + v_item.quantity
      WHERE id = v_item.product_id;
      PERFORM set_config('app.platform_shop_stock', 'off', true);
    END LOOP;
  END IF;

  INSERT INTO public.platform_shop_order_items (
    order_id, product_id, sku, product_name, quantity,
    unit_price_kes, line_total_kes, tax_kes, stock_reserved
  )
  SELECT
    v_order_id,
    q.product_id,
    COALESCE(NULLIF(q.sku, ''), 'RFQ'),
    q.description,
    q.quantity,
    q.unit_price_kes,
    q.line_total_kes::integer,
    q.tax_kes,
    (NOT v_has_manual AND q.product_id IS NOT NULL)
  FROM public.platform_shop_rfq_quote_items q
  WHERE q.rfq_id = v_rfq.id;

  UPDATE public.platform_shop_rfqs
  SET status = 'order_created', accepted_order_id = v_order_id
  WHERE id = v_rfq.id;
  INSERT INTO public.platform_shop_rfq_events (rfq_id, event_type, title, detail)
  VALUES (
    v_rfq.id, 'order_created', 'Quote accepted',
    'Order ' || v_order_number || ' was created from the accepted quotation.'
  );
  RETURN QUERY SELECT v_order_id, v_order_number, v_order_status, v_total::integer;
END
$$;
REVOKE ALL ON FUNCTION public.respond_platform_shop_rfq(text, text, boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.respond_platform_shop_rfq(text, text, boolean)
  TO service_role;

CREATE OR REPLACE FUNCTION public.confirm_platform_shop_order_availability(
  p_order_id uuid,
  p_actor_id uuid
)
RETURNS TABLE(order_number text, phone text, total_kes integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.platform_shop_orders%ROWTYPE;
  v_item record;
  v_product public.platform_shop_products%ROWTYPE;
BEGIN
  SELECT * INTO v_order
  FROM public.platform_shop_orders
  WHERE id = p_order_id
  FOR UPDATE;
  IF NOT FOUND OR v_order.status <> 'awaiting_supplier' THEN
    RAISE EXCEPTION 'This order is not awaiting supplier availability confirmation';
  END IF;

  FOR v_item IN
    SELECT id, product_id, quantity
    FROM public.platform_shop_order_items
    WHERE order_id = p_order_id AND product_id IS NOT NULL AND NOT stock_reserved
    ORDER BY product_id
  LOOP
    SELECT * INTO v_product
    FROM public.platform_shop_products
    WHERE id = v_item.product_id AND active
    FOR UPDATE;
    IF NOT FOUND OR v_product.stock_on_hand - v_product.stock_reserved < v_item.quantity THEN
      RAISE EXCEPTION 'Catalogue stock changed; confirm availability again after review'
        USING ERRCODE = '23514';
    END IF;
    PERFORM set_config('app.platform_shop_stock', 'on', true);
    UPDATE public.platform_shop_products
    SET stock_reserved = stock_reserved + v_item.quantity
    WHERE id = v_item.product_id;
    PERFORM set_config('app.platform_shop_stock', 'off', true);
    UPDATE public.platform_shop_order_items SET stock_reserved = true WHERE id = v_item.id;
  END LOOP;

  UPDATE public.platform_shop_orders
  SET status = 'pending_payment'
  WHERE id = p_order_id;
  INSERT INTO public.platform_shop_order_events (order_id, status, title, detail, created_by)
  VALUES (
    p_order_id, 'update', 'Availability confirmed',
    'Supplier availability was confirmed by the platform team. An M-Pesa prompt is being prepared.',
    p_actor_id
  );
  RETURN QUERY SELECT v_order.order_number, v_order.phone, v_order.total_kes;
END
$$;
REVOKE ALL ON FUNCTION public.confirm_platform_shop_order_availability(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_platform_shop_order_availability(uuid, uuid)
  TO service_role;
