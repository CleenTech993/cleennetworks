CREATE TABLE IF NOT EXISTS public.platform_shop_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku text NOT NULL CHECK (length(btrim(sku)) BETWEEN 1 AND 48),
  category text NOT NULL CHECK (category IN ('router', 'ont', 'access_point', 'switch', 'cable', 'other')),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 140),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 1200),
  price_kes integer NOT NULL CHECK (price_kes BETWEEN 1 AND 1000000),
  stock_on_hand integer NOT NULL DEFAULT 0 CHECK (stock_on_hand >= 0),
  stock_reserved integer NOT NULL DEFAULT 0 CHECK (stock_reserved >= 0 AND stock_reserved <= stock_on_hand),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS platform_shop_products_sku_key
  ON public.platform_shop_products (lower(sku));
CREATE INDEX IF NOT EXISTS platform_shop_products_catalog_idx
  ON public.platform_shop_products (active, category, name);

CREATE TABLE IF NOT EXISTS public.platform_shop_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending_payment'
    CHECK (status IN ('pending_payment', 'payment_review', 'paid', 'processing', 'shipped', 'delivered', 'cancelled')),
  payment_status text NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'failed', 'completed', 'review')),
  payment_method text NOT NULL DEFAULT 'platform_stk'
    CHECK (payment_method IN ('platform_stk', 'admin_confirmed')),
  payment_review_reason text,
  payment_receipt text,
  contact_name text NOT NULL CHECK (length(btrim(contact_name)) BETWEEN 1 AND 120),
  phone text NOT NULL CHECK (length(btrim(phone)) BETWEEN 7 AND 20),
  delivery_address text NOT NULL CHECK (length(btrim(delivery_address)) BETWEEN 5 AND 500),
  delivery_note text NOT NULL DEFAULT '' CHECK (length(delivery_note) <= 1000),
  admin_note text NOT NULL DEFAULT '' CHECK (length(admin_note) <= 1000),
  tracking_reference text,
  subtotal_kes integer NOT NULL DEFAULT 0 CHECK (subtotal_kes >= 0),
  total_kes integer NOT NULL DEFAULT 0 CHECK (total_kes >= 0),
  paid_at timestamptz,
  shipped_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS platform_shop_orders_tenant_created_idx
  ON public.platform_shop_orders (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS platform_shop_orders_status_created_idx
  ON public.platform_shop_orders (status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.platform_shop_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.platform_shop_orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.platform_shop_products(id) ON DELETE SET NULL,
  sku text NOT NULL,
  product_name text NOT NULL,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 20),
  unit_price_kes integer NOT NULL CHECK (unit_price_kes > 0),
  line_total_kes integer NOT NULL CHECK (line_total_kes > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_id, product_id)
);
CREATE INDEX IF NOT EXISTS platform_shop_order_items_order_idx
  ON public.platform_shop_order_items (order_id);

CREATE TABLE IF NOT EXISTS public.platform_shop_stk_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.platform_shop_orders(id) ON DELETE CASCADE,
  checkout_request_id text UNIQUE,
  merchant_request_id text,
  phone text NOT NULL,
  shortcode text,
  amount_kes integer NOT NULL CHECK (amount_kes > 0),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'completed', 'failed', 'review')),
  receipt_number text UNIQUE,
  result_code text,
  result_description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS platform_shop_stk_one_pending_per_order
  ON public.platform_shop_stk_payments (order_id)
  WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS platform_shop_stk_checkout_idx
  ON public.platform_shop_stk_payments (checkout_request_id)
  WHERE checkout_request_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.platform_shop_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END
$$;
DROP TRIGGER IF EXISTS platform_shop_products_updated_at ON public.platform_shop_products;
CREATE TRIGGER platform_shop_products_updated_at
  BEFORE UPDATE ON public.platform_shop_products
  FOR EACH ROW EXECUTE FUNCTION public.platform_shop_set_updated_at();
DROP TRIGGER IF EXISTS platform_shop_orders_updated_at ON public.platform_shop_orders;
CREATE TRIGGER platform_shop_orders_updated_at
  BEFORE UPDATE ON public.platform_shop_orders
  FOR EACH ROW EXECUTE FUNCTION public.platform_shop_set_updated_at();
DROP TRIGGER IF EXISTS platform_shop_stk_updated_at ON public.platform_shop_stk_payments;
CREATE TRIGGER platform_shop_stk_updated_at
  BEFORE UPDATE ON public.platform_shop_stk_payments
  FOR EACH ROW EXECUTE FUNCTION public.platform_shop_set_updated_at();

CREATE OR REPLACE FUNCTION public.platform_shop_products_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.stock_reserved IS DISTINCT FROM OLD.stock_reserved
     AND COALESCE(current_setting('app.platform_shop_stock', true), '') <> 'on' THEN
    RAISE EXCEPTION 'Reserved shop stock is managed by orders' USING ERRCODE = '42501';
  END IF;
  IF NEW.stock_reserved > NEW.stock_on_hand THEN
    RAISE EXCEPTION 'Stock on hand cannot be less than reserved stock' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$$;
DROP TRIGGER IF EXISTS platform_shop_products_guard ON public.platform_shop_products;
CREATE TRIGGER platform_shop_products_guard
  BEFORE INSERT OR UPDATE ON public.platform_shop_products
  FOR EACH ROW EXECUTE FUNCTION public.platform_shop_products_guard();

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

CREATE OR REPLACE FUNCTION public.place_platform_shop_order(
  p_tenant_id uuid,
  p_contact_name text,
  p_phone text,
  p_delivery_address text,
  p_delivery_note text,
  p_items jsonb
)
RETURNS TABLE(order_id uuid, order_number text, total_kes integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id uuid;
  v_order_number text;
  v_product_id uuid;
  v_product public.platform_shop_products%ROWTYPE;
  v_quantity integer;
  v_line_total integer;
  v_total integer := 0;
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array'
     OR jsonb_array_length(p_items) < 1 OR jsonb_array_length(p_items) > 50 THEN
    RAISE EXCEPTION 'Select between 1 and 50 order lines' USING ERRCODE = '22023';
  END IF;
  IF length(btrim(p_contact_name)) NOT BETWEEN 1 AND 120
     OR length(btrim(p_phone)) NOT BETWEEN 7 AND 20
     OR length(btrim(p_delivery_address)) NOT BETWEEN 5 AND 500
     OR length(COALESCE(p_delivery_note, '')) > 1000 THEN
    RAISE EXCEPTION 'Invalid contact or delivery details' USING ERRCODE = '22023';
  END IF;

  v_order_number := 'DS-' ||
    to_char(now() AT TIME ZONE 'Africa/Nairobi', 'YYMMDD') || '-' ||
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  INSERT INTO public.platform_shop_orders (
    order_number, tenant_id, contact_name, phone, delivery_address, delivery_note
  )
  VALUES (
    v_order_number, p_tenant_id, btrim(p_contact_name), btrim(p_phone),
    btrim(p_delivery_address), COALESCE(btrim(p_delivery_note), '')
  )
  RETURNING id INTO v_order_id;

  FOR v_product_id IN
    SELECT DISTINCT line.product_id
    FROM jsonb_to_recordset(p_items) AS line(product_id uuid, quantity integer)
    ORDER BY line.product_id
  LOOP
    SELECT *
    INTO v_product
    FROM public.platform_shop_products
    WHERE id = v_product_id AND active
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'A selected product is no longer available' USING ERRCODE = '23514';
    END IF;

    SELECT COALESCE(sum(line.quantity), 0)::integer
    INTO v_quantity
    FROM jsonb_to_recordset(p_items) AS line(product_id uuid, quantity integer)
    WHERE line.product_id = v_product_id;
    IF v_quantity < 1 OR v_quantity > 20 THEN
      RAISE EXCEPTION 'Invalid product quantity' USING ERRCODE = '22023';
    END IF;
    IF v_product.stock_on_hand - v_product.stock_reserved < v_quantity THEN
      RAISE EXCEPTION 'Not enough stock for %', v_product.name USING ERRCODE = '23514';
    END IF;

    v_line_total := v_product.price_kes * v_quantity;
    v_total := v_total + v_line_total;
    PERFORM set_config('app.platform_shop_stock', 'on', true);
    UPDATE public.platform_shop_products
    SET stock_reserved = stock_reserved + v_quantity
    WHERE id = v_product.id;
    PERFORM set_config('app.platform_shop_stock', 'off', true);

    INSERT INTO public.platform_shop_order_items (
      order_id, product_id, sku, product_name, quantity, unit_price_kes, line_total_kes
    )
    VALUES (
      v_order_id, v_product.id, v_product.sku, v_product.name,
      v_quantity, v_product.price_kes, v_line_total
    );
  END LOOP;

  IF v_total <= 0 THEN
    RAISE EXCEPTION 'Order total must be positive' USING ERRCODE = '23514';
  END IF;
  UPDATE public.platform_shop_orders
  SET subtotal_kes = v_total, total_kes = v_total
  WHERE id = v_order_id;

  RETURN QUERY SELECT v_order_id, v_order_number, v_total;
END
$$;
REVOKE ALL ON FUNCTION public.place_platform_shop_order(uuid, text, text, text, text, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.place_platform_shop_order(uuid, text, text, text, text, jsonb)
  TO service_role;

CREATE OR REPLACE FUNCTION public.expire_platform_shop_orders(
  p_before timestamptz DEFAULT now() - interval '20 minutes'
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_expired integer;
BEGIN
  UPDATE public.platform_shop_stk_payments
  SET status = 'failed',
      result_code = 'timeout',
      result_description = 'The payment prompt expired.',
      updated_at = now()
  WHERE status = 'pending' AND created_at < p_before;

  UPDATE public.platform_shop_orders o
  SET status = 'cancelled',
      payment_status = 'failed',
      admin_note = CASE
        WHEN o.admin_note = '' THEN 'Automatically cancelled after the payment reservation expired.'
        ELSE o.admin_note
      END
  WHERE o.status = 'pending_payment'
    AND o.created_at < p_before
    AND NOT EXISTS (
      SELECT 1
      FROM public.platform_shop_stk_payments p
      WHERE p.order_id = o.id AND p.status = 'pending'
    );
  GET DIAGNOSTICS v_expired = ROW_COUNT;
  RETURN v_expired;
END
$$;
REVOKE ALL ON FUNCTION public.expire_platform_shop_orders(timestamptz)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expire_platform_shop_orders(timestamptz)
  TO service_role;

CREATE OR REPLACE FUNCTION public.record_platform_shop_stk_transaction(
  p_checkout_request_id text,
  p_receipt_number text,
  p_shortcode text,
  p_amount_kes integer,
  p_transaction_time timestamptz
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment public.platform_shop_stk_payments%ROWTYPE;
  v_order public.platform_shop_orders%ROWTYPE;
BEGIN
  SELECT * INTO v_payment
  FROM public.platform_shop_stk_payments
  WHERE checkout_request_id = p_checkout_request_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN 'unmatched';
  END IF;
  IF v_payment.status IN ('completed', 'review') THEN
    RETURN 'duplicate';
  END IF;

  SELECT * INTO v_order
  FROM public.platform_shop_orders
  WHERE id = v_payment.order_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN 'unmatched';
  END IF;

  IF p_amount_kes <> v_payment.amount_kes OR p_amount_kes <> v_order.total_kes THEN
    UPDATE public.platform_shop_stk_payments
    SET status = 'review', receipt_number = p_receipt_number, shortcode = p_shortcode,
        result_code = 'amount_mismatch', updated_at = now()
    WHERE id = v_payment.id;
    UPDATE public.platform_shop_orders
    SET payment_status = 'review',
        payment_receipt = p_receipt_number,
        payment_review_reason = 'amount_mismatch',
        status = CASE WHEN status = 'pending_payment' THEN 'payment_review' ELSE status END
    WHERE id = v_order.id;
    RETURN 'amount_mismatch';
  END IF;

  IF v_order.status <> 'pending_payment' OR v_payment.status = 'failed' THEN
    UPDATE public.platform_shop_stk_payments
    SET status = 'review', receipt_number = p_receipt_number, shortcode = p_shortcode,
        result_code = CASE
          WHEN v_payment.status = 'failed' THEN 'late_payment'
          ELSE 'order_not_pending'
        END,
        updated_at = now()
    WHERE id = v_payment.id;
    UPDATE public.platform_shop_orders
    SET payment_status = 'review',
        payment_receipt = p_receipt_number,
        payment_review_reason = CASE
          WHEN v_payment.status = 'failed' THEN 'late_payment'
          ELSE 'order_not_pending'
        END,
        status = CASE
          WHEN status = 'pending_payment' THEN 'payment_review'
          ELSE status
        END
    WHERE id = v_order.id;
    IF v_payment.status = 'failed' THEN
      RETURN 'late_payment';
    END IF;
    RETURN 'order_not_pending';
  END IF;

  UPDATE public.platform_shop_stk_payments
  SET status = 'completed', receipt_number = p_receipt_number, shortcode = p_shortcode,
      updated_at = now()
  WHERE id = v_payment.id;
  UPDATE public.platform_shop_orders
  SET status = 'paid', payment_status = 'completed', payment_method = 'platform_stk',
      payment_receipt = p_receipt_number, payment_review_reason = NULL, paid_at = p_transaction_time
  WHERE id = v_order.id AND status = 'pending_payment';
  RETURN 'matched';
END
$$;
REVOKE ALL ON FUNCTION public.record_platform_shop_stk_transaction(text, text, text, integer, timestamptz)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_platform_shop_stk_transaction(text, text, text, integer, timestamptz)
  TO service_role;

CREATE OR REPLACE FUNCTION public.fail_platform_shop_stk_payment(
  p_checkout_request_id text,
  p_result_code text,
  p_result_description text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id uuid;
BEGIN
  UPDATE public.platform_shop_stk_payments
  SET status = 'failed', result_code = left(p_result_code, 40),
      result_description = left(p_result_description, 240), updated_at = now()
  WHERE checkout_request_id = p_checkout_request_id AND status = 'pending'
  RETURNING order_id INTO v_order_id;
  IF v_order_id IS NULL THEN
    RETURN false;
  END IF;
  UPDATE public.platform_shop_orders
  SET payment_status = 'failed'
  WHERE id = v_order_id AND status = 'pending_payment';
  RETURN true;
END
$$;
REVOKE ALL ON FUNCTION public.fail_platform_shop_stk_payment(text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fail_platform_shop_stk_payment(text, text, text)
  TO service_role;

ALTER TABLE public.platform_shop_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_shop_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_shop_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_shop_stk_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform shop products require aal2" ON public.platform_shop_products;
CREATE POLICY "platform shop products require aal2"
  ON public.platform_shop_products AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.is_aal2()) WITH CHECK (public.is_aal2());
DROP POLICY IF EXISTS "platform shop products visible" ON public.platform_shop_products;
CREATE POLICY "platform shop products visible"
  ON public.platform_shop_products FOR SELECT TO authenticated
  USING (active OR public.is_super_admin(auth.uid()));
DROP POLICY IF EXISTS "platform shop products managed by super admin" ON public.platform_shop_products;
CREATE POLICY "platform shop products managed by super admin"
  ON public.platform_shop_products FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "platform shop orders require aal2" ON public.platform_shop_orders;
CREATE POLICY "platform shop orders require aal2"
  ON public.platform_shop_orders AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.is_aal2()) WITH CHECK (public.is_aal2());
DROP POLICY IF EXISTS "platform shop orders visible to tenant admins" ON public.platform_shop_orders;
CREATE POLICY "platform shop orders visible to tenant admins"
  ON public.platform_shop_orders FOR SELECT TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR public.has_tenant_role(auth.uid(), tenant_id, ARRAY['tenant_admin']::public.app_role[])
  );

DROP POLICY IF EXISTS "platform shop order items require aal2" ON public.platform_shop_order_items;
CREATE POLICY "platform shop order items require aal2"
  ON public.platform_shop_order_items AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.is_aal2()) WITH CHECK (public.is_aal2());
DROP POLICY IF EXISTS "platform shop order items visible to tenant admins" ON public.platform_shop_order_items;
CREATE POLICY "platform shop order items visible to tenant admins"
  ON public.platform_shop_order_items FOR SELECT TO authenticated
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

REVOKE ALL ON public.platform_shop_products, public.platform_shop_orders,
  public.platform_shop_order_items, public.platform_shop_stk_payments
  FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.platform_shop_products, public.platform_shop_orders,
  public.platform_shop_order_items, public.platform_shop_stk_payments TO service_role;
GRANT SELECT ON public.platform_shop_products, public.platform_shop_orders,
  public.platform_shop_order_items TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.platform_shop_products,
  public.platform_shop_orders, public.platform_shop_order_items FROM authenticated;