DO $$
DECLARE
  v_tenant uuid := gen_random_uuid();
  v_product uuid := gen_random_uuid();
  v_order uuid;
  v_order_number text;
  v_total integer;
  v_status text;
  v_now timestamptz := now();
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.platform_shop_products'::regclass)
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.platform_shop_orders'::regclass)
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.platform_shop_order_items'::regclass)
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.platform_shop_stk_payments'::regclass)
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.platform_shop_order_events'::regclass) THEN
    RAISE EXCEPTION 'platform shop tables must have RLS enabled';
  END IF;
  IF NOT has_table_privilege('authenticated', 'public.platform_shop_products', 'SELECT')
     OR has_table_privilege('authenticated', 'public.platform_shop_products', 'INSERT')
     OR has_table_privilege('authenticated', 'public.platform_shop_orders', 'INSERT')
     OR has_table_privilege('authenticated', 'public.platform_shop_order_items', 'INSERT')
     OR NOT has_table_privilege('authenticated', 'public.platform_shop_order_events', 'SELECT')
     OR has_table_privilege('authenticated', 'public.platform_shop_order_events', 'INSERT')
     OR has_table_privilege('authenticated', 'public.platform_shop_stk_payments', 'SELECT')
     OR NOT has_table_privilege('service_role', 'public.platform_shop_stk_payments', 'SELECT') THEN
    RAISE EXCEPTION 'platform shop table permissions are incorrect';
  END IF;
  IF has_function_privilege(
    'authenticated',
    'public.place_platform_shop_order(uuid,text,text,text,text,jsonb)',
    'EXECUTE'
  ) OR NOT has_function_privilege(
    'service_role',
    'public.place_platform_shop_order(uuid,text,text,text,text,jsonb)',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'platform shop order RPC permissions are incorrect';
  END IF;

  INSERT INTO public.tenants (id, name, slug)
  VALUES (v_tenant, 'Device Shop Test', 'device-shop-' || substr(v_tenant::text, 1, 8));
  INSERT INTO public.platform_shop_products (id, sku, category, name, price_kes, stock_on_hand)
  VALUES (v_product, 'TEST-' || substr(v_product::text, 1, 8), 'router', 'Shop Test Router', 1250, 5);

  SELECT place.order_id, place.order_number, place.total_kes
  INTO v_order, v_order_number, v_total
  FROM public.place_platform_shop_order(
    v_tenant, 'Test buyer', '254712345678', 'Nairobi, test address', '',
    jsonb_build_array(jsonb_build_object('product_id', v_product, 'quantity', 2))
  ) AS place;
  IF v_total <> 2500
     OR (SELECT stock_reserved FROM public.platform_shop_products WHERE id = v_product) <> 2
     OR (SELECT product_name FROM public.platform_shop_order_items WHERE order_id = v_order)
        <> 'Shop Test Router'
     OR NOT EXISTS (
       SELECT 1 FROM public.platform_shop_order_events
       WHERE order_id = v_order AND status = 'pending_payment' AND title = 'Order placed'
     )
     OR (SELECT delivery_method FROM public.platform_shop_orders WHERE id = v_order) <> 'courier' THEN
    RAISE EXCEPTION 'placing an order did not snapshot products and reserve stock';
  END IF;
  BEGIN
    PERFORM place.order_id
    FROM public.place_platform_shop_order(
      v_tenant, 'Test buyer', '254712345678', 'Nairobi, test address', '',
      jsonb_build_array(jsonb_build_object('product_id', v_product, 'quantity', 4))
    ) AS place;
    RAISE EXCEPTION 'an order exceeding available stock was accepted';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
  IF (SELECT stock_reserved FROM public.platform_shop_products WHERE id = v_product) <> 2 THEN
    RAISE EXCEPTION 'a rejected order changed the stock reservation';
  END IF;

  INSERT INTO public.platform_shop_stk_payments (
    order_id, checkout_request_id, phone, shortcode, amount_kes
  )
  VALUES (v_order, 'ws_SHOP_MATCH', '254712345678', '123456', v_total);
  v_status := public.record_platform_shop_stk_transaction(
    'ws_SHOP_MATCH', 'QABSHOPMATCH1', '123456', v_total, v_now
  );
  IF v_status <> 'matched'
     OR (SELECT status FROM public.platform_shop_orders WHERE id = v_order) <> 'paid'
     OR (SELECT payment_receipt FROM public.platform_shop_orders WHERE id = v_order) <> 'QABSHOPMATCH1'
     OR NOT EXISTS (
       SELECT 1 FROM public.platform_shop_order_events
       WHERE order_id = v_order AND status = 'paid' AND title = 'Payment confirmed'
     ) THEN
    RAISE EXCEPTION 'successful shop STK payment did not settle the order';
  END IF;
  IF public.record_platform_shop_stk_transaction(
    'ws_SHOP_MATCH', 'QABSHOPMATCH1', '123456', v_total, v_now
  ) <> 'duplicate' THEN
    RAISE EXCEPTION 'duplicate shop callback was not ignored';
  END IF;

  UPDATE public.platform_shop_orders SET status = 'processing' WHERE id = v_order;
  UPDATE public.platform_shop_orders
  SET courier_name = 'Test Courier',
      tracking_reference = 'TRACK-123',
      estimated_delivery_at = v_now + interval '2 days'
  WHERE id = v_order;
  UPDATE public.platform_shop_orders SET status = 'shipped' WHERE id = v_order;
  IF (SELECT stock_on_hand FROM public.platform_shop_products WHERE id = v_product) <> 3
     OR (SELECT stock_reserved FROM public.platform_shop_products WHERE id = v_product) <> 0
     OR (SELECT shipped_at FROM public.platform_shop_orders WHERE id = v_order) IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM public.platform_shop_order_events
       WHERE order_id = v_order
         AND status = 'shipped'
         AND detail LIKE '%Test Courier%'
         AND detail LIKE '%TRACK-123%'
     ) THEN
    RAISE EXCEPTION 'shipping did not consume reserved stock exactly once';
  END IF;
  UPDATE public.platform_shop_orders SET status = 'delivered' WHERE id = v_order;
  IF (SELECT delivered_at FROM public.platform_shop_orders WHERE id = v_order) IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM public.platform_shop_order_events
       WHERE order_id = v_order AND status = 'delivered' AND title = 'Delivered'
     ) THEN
    RAISE EXCEPTION 'delivery confirmation did not record its timestamp and tracking event';
  END IF;

  SELECT place.order_id INTO v_order
  FROM public.place_platform_shop_order(
    v_tenant, 'Test buyer', '254712345678', 'Nairobi, test address', '',
    jsonb_build_array(jsonb_build_object('product_id', v_product, 'quantity', 1))
  ) AS place;
  UPDATE public.platform_shop_orders
  SET created_at = now() - interval '30 minutes'
  WHERE id = v_order;
  IF public.expire_platform_shop_orders(now() - interval '20 minutes') <> 1
     OR (SELECT status FROM public.platform_shop_orders WHERE id = v_order) <> 'cancelled'
     OR (SELECT stock_reserved FROM public.platform_shop_products WHERE id = v_product) <> 0
     OR (SELECT cancelled_at FROM public.platform_shop_orders WHERE id = v_order) IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM public.platform_shop_order_events
       WHERE order_id = v_order AND status = 'cancelled' AND title = 'Order cancelled'
     ) THEN
    RAISE EXCEPTION 'expired pending order did not cancel and release stock';
  END IF;

  SELECT place.order_id INTO v_order
  FROM public.place_platform_shop_order(
    v_tenant, 'Test buyer', '254712345678', 'Nairobi, test address', '',
    jsonb_build_array(jsonb_build_object('product_id', v_product, 'quantity', 1))
  ) AS place;
  INSERT INTO public.platform_shop_stk_payments (
    order_id, checkout_request_id, phone, amount_kes, status
  )
  SELECT v_order, 'ws_SHOP_LATE', '254712345678', total_kes, 'failed'
  FROM public.platform_shop_orders
  WHERE id = v_order;
  v_status := public.record_platform_shop_stk_transaction(
    'ws_SHOP_LATE', 'QABSHOPLATE1', '123456', 1250, v_now
  );
  IF v_status <> 'late_payment'
     OR (SELECT status FROM public.platform_shop_orders WHERE id = v_order) <> 'payment_review'
     OR (SELECT payment_status FROM public.platform_shop_orders WHERE id = v_order) <> 'review' THEN
    RAISE EXCEPTION 'late payment was not held for platform review';
  END IF;

  RAISE NOTICE 'platform device shop checks passed';
END
$$;
