-- The prompt charges whole shillings (rounded up), so match the invoice the same way.
CREATE OR REPLACE FUNCTION public.record_platform_stk_transaction(
  p_checkout_request_id text,
  p_transaction_id text,
  p_shortcode text,
  p_amount numeric,
  p_transaction_time timestamptz
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment public.platform_stk_payments%ROWTYPE;
  v_commission public.platform_commissions%ROWTYPE;
  v_transaction_id uuid;
  v_status text;
BEGIN
  SELECT *
  INTO v_payment
  FROM public.platform_stk_payments
  WHERE checkout_request_id = p_checkout_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN 'unmatched';
  END IF;

  SELECT *
  INTO v_commission
  FROM public.platform_commissions
  WHERE id = v_payment.invoice_id
  FOR UPDATE;

  INSERT INTO public.platform_mpesa_transactions (
    transaction_id, shortcode, bill_ref_number, amount, transaction_time,
    commission_id, status, payment_method
  )
  VALUES (
    p_transaction_id,
    p_shortcode,
    v_commission.payment_reference,
    p_amount,
    p_transaction_time,
    v_commission.id,
    'unmatched',
    'stk'
  )
  ON CONFLICT (transaction_id) DO NOTHING
  RETURNING id INTO v_transaction_id;

  IF v_transaction_id IS NULL THEN
    RETURN 'duplicate';
  END IF;

  IF v_commission.status = 'collected' THEN
    v_status := 'invoice_already_paid';
  ELSIF ceil(v_commission.commission_amount) <> ceil(p_amount) THEN
    v_status := 'amount_mismatch';
  ELSE
    UPDATE public.platform_commissions
    SET status = 'collected',
        mpesa_receipt = p_transaction_id,
        tenant_mpesa_receipt = p_transaction_id,
        collected_at = p_transaction_time
    WHERE id = v_commission.id
      AND status = 'pending';
    IF FOUND THEN
      v_status := 'matched';
    ELSE
      v_status := 'invoice_already_paid';
    END IF;
  END IF;

  UPDATE public.platform_mpesa_transactions
  SET status = v_status
  WHERE id = v_transaction_id;

  UPDATE public.platform_stk_payments
  SET status = 'completed', updated_at = now()
  WHERE id = v_payment.id;

  RETURN v_status;
END
$$;
