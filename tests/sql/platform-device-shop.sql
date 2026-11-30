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

  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.platform_shop_rfqs'::regclass)
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.platform_shop_rfq_items'::regclass)
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.platform_shop_rfq_quote_items'::regclass)
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.platform_shop_rfq_events'::regclass)
     OR NOT has_table_privilege('authenticated', 'public.platform_shop_rfqs', 'SELECT')
     OR has_table_privilege('anon', 'public.platform_shop_rfqs', 'SELECT')
     OR has_function_privilege(
       'authenticated',
       'public.submit_platform_shop_rfq(text,text,text,text,text,text,text,text,text,text,jsonb)',
       'EXECUTE'
     )
     OR NOT has_function_privilege(
       'service_role',
       'public.submit_platform_shop_rfq(text,text,text,text,text,text,text,text,text,text,jsonb)',
       'EXECUTE'
     )
     OR has_function_privilege(
       'authenticated',
       'public.respond_platform_shop_rfq(text,text,boolean)',
       'EXECUTE'
     )
     OR has_function_privilege(
       'authenticated',
       'public.save_platform_shop_rfq_quote(uuid,text,text,text,date,integer,jsonb,uuid)',
       'EXECUTE'
     )
     OR NOT EXISTS (
       SELECT 1 FROM storage.buckets WHERE id = 'shop-rfq-files' AND public = false
     ) THEN
    RAISE EXCEPTION 'RFQ tables, RPC access, or private BOQ storage permissions are incorrect';
  END IF;

  SELECT place.order_id INTO v_order
  FROM public.place_platform_shop_order(
    NULL, 'Guest buyer', '254712345678', 'Nairobi, guest address', '',
    jsonb_build_array(jsonb_build_object('product_id', v_product, 'quantity', 1))
  ) AS place;
  IF (SELECT tenant_id FROM public.platform_shop_orders WHERE id = v_order) IS NOT NULL THEN
    RAISE EXCEPTION 'public guest checkout unexpectedly requires a tenant';
  END IF;
  UPDATE public.platform_shop_orders SET status = 'cancelled' WHERE id = v_order;

  SELECT submitted.rfq_id INTO v_order
  FROM public.submit_platform_shop_rfq(
    'Catalogue customer', 'Test ISP', 'catalogue@example.test', '254712345678',
    'Nairobi', 'Westlands', 'Test delivery address', '', 'A small router deployment',
    NULL,
    jsonb_build_array(jsonb_build_object(
      'description', 'Shop Test Router', 'quantity', 1, 'product_id', v_product
    ))
  ) AS submitted;
  PERFORM public.save_platform_shop_rfq_quote(
    v_order, 'under_review', '', '', NULL, 0, '[]'::jsonb, gen_random_uuid()
  );
  PERFORM public.save_platform_shop_rfq_quote(
    v_order, 'quotation_prepared', '', 'Payment due on acceptance',
    current_date + 7, 50,
    jsonb_build_array(jsonb_build_object(
      'product_id', v_product, 'sku', '', 'description', 'Shop Test Router',
      'quantity', 1, 'unit_price_kes', 1500, 'tax_kes', 100
    )),
    gen_random_uuid()
  );
  v_total := public.save_platform_shop_rfq_quote(
    v_order, 'sent_to_customer', '', 'Payment due on acceptance',
    current_date + 7, 50,
    jsonb_build_array(jsonb_build_object(
      'product_id', v_product, 'sku', '', 'description', 'Shop Test Router',
      'quantity', 1, 'unit_price_kes', 1500, 'tax_kes', 100
    )),
    gen_random_uuid()
  )::integer;
  IF v_total <> 1650 THEN
    RAISE EXCEPTION 'catalogue quotation total was not calculated correctly';
  END IF;
  SELECT response.order_id, response.order_number, response.total_kes
  INTO v_order, v_order_number, v_total
  FROM public.respond_platform_shop_rfq(
    (SELECT rfq_number FROM public.platform_shop_rfqs WHERE id = v_order),
    '254712345678',
    true
  ) AS response;
  IF v_total <> 1650
     OR (SELECT status FROM public.platform_shop_orders WHERE id = v_order) <> 'pending_payment'
     OR (SELECT tenant_id FROM public.platform_shop_orders WHERE id = v_order) IS NOT NULL
     OR NOT (SELECT stock_reserved FROM public.platform_shop_order_items WHERE order_id = v_order) THEN
    RAISE EXCEPTION 'catalogue quote acceptance did not create a stock-reserved guest order';
  END IF;
  UPDATE public.platform_shop_orders SET status = 'cancelled' WHERE id = v_order;

  SELECT submitted.rfq_id INTO v_order
  FROM public.submit_platform_shop_rfq(
    'Manual item customer', 'Test ISP', 'manual@example.test', '254712345678',
    'Nairobi', 'Westlands', '', '', 'A deployment with one sourced item',
    NULL,
    jsonb_build_array(jsonb_build_object(
      'description', 'Supplier-specific radio', 'quantity', 1, 'product_id', NULL
    ))
  ) AS submitted;
  PERFORM public.save_platform_shop_rfq_quote(
    v_order, 'under_review', '', '', NULL, 0, '[]'::jsonb, gen_random_uuid()
  );
  PERFORM public.save_platform_shop_rfq_quote(
    v_order, 'supplier_sourcing', '', '', NULL, 0, '[]'::jsonb, gen_random_uuid()
  );
  PERFORM public.save_platform_shop_rfq_quote(
    v_order, 'quotation_prepared', '', 'Supplier availability must be confirmed',
    current_date + 7, 0,
    jsonb_build_array(
      jsonb_build_object(
        'product_id', v_product, 'sku', '', 'description', 'Shop Test Router',
        'quantity', 1, 'unit_price_kes', 1250, 'tax_kes', 0
      ),
      jsonb_build_object(
        'product_id', NULL, 'sku', 'SUPPLIER-1', 'description', 'Supplier-specific radio',
        'quantity', 1, 'unit_price_kes', 2200, 'tax_kes', 0
      )
    ),
    gen_random_uuid()
  );
  PERFORM public.save_platform_shop_rfq_quote(
    v_order, 'sent_to_customer', '', 'Supplier availability must be confirmed',
    current_date + 7, 0,
    jsonb_build_array(
      jsonb_build_object(
        'product_id', v_product, 'sku', '', 'description', 'Shop Test Router',
        'quantity', 1, 'unit_price_kes', 1250, 'tax_kes', 0
      ),
      jsonb_build_object(
        'product_id', NULL, 'sku', 'SUPPLIER-1', 'description', 'Supplier-specific radio',
        'quantity', 1, 'unit_price_kes', 2200, 'tax_kes', 0
      )
    ),
    gen_random_uuid()
  );
  SELECT response.order_id, response.order_status
  INTO v_order, v_status
  FROM public.respond_platform_shop_rfq(
    (SELECT rfq_number FROM public.platform_shop_rfqs WHERE id = v_order),
    '254712345678',
    true
  ) AS response;
  IF v_status <> 'awaiting_supplier'
     OR (SELECT stock_reserved FROM public.platform_shop_order_items WHERE order_id = v_order AND product_id = v_product)
     OR (SELECT stock_reserved FROM public.platform_shop_products WHERE id = v_product) <> 1 THEN
    RAISE EXCEPTION 'manual quote acceptance did not await supplier confirmation without reserving stock';
  END IF;
  PERFORM public.confirm_platform_shop_order_availability(v_order, gen_random_uuid());
  IF (SELECT status FROM public.platform_shop_orders WHERE id = v_order) <> 'pending_payment'
     OR NOT (SELECT stock_reserved FROM public.platform_shop_order_items WHERE order_id = v_order AND product_id = v_product)
     OR (SELECT stock_reserved FROM public.platform_shop_products WHERE id = v_product) <> 2 THEN
    RAISE EXCEPTION 'supplier confirmation did not reserve catalogue items and request payment';
  END IF;
  UPDATE public.platform_shop_orders SET status = 'cancelled' WHERE id = v_order;

  RAISE NOTICE 'platform device shop checks passed';
END
$$;
