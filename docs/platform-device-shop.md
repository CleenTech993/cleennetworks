# Platform device shop

The platform-owned equipment shop is available at `/marketplace`. Customers can check out as
guests, pay through the platform M-Pesa Buy Goods account, and track delivery using their order
reference and phone number. Tenant administrators can continue ordering from the tenant console.

Customers can also submit a request for quotation (RFQ), with requested line items or a private
bill-of-quantities attachment. They can look up the request with its RFQ reference and phone number,
review a quotation, and accept or decline it. BOQ files are stored in the private
`shop-rfq-files` bucket; only an AAL2 super administrator can generate a short-lived download URL.

## Quote and payment flow

Super administrators manage products, orders, and RFQs from **Super admin → Device shop**. The RFQ
desk supports review, supplier sourcing, quote preparation, sending, and rejection. Sending a quote
emails the customer when platform SMTP is configured. If email delivery fails, the quote remains
available for lookup and the admin desk reports the notification failure.

An accepted quote containing only catalogue products creates a guest order in `pending_payment` and
reserves its available stock. If a quote includes any manual/supplier item, it creates an
`awaiting_supplier` order without reserving catalogue stock. After the platform admin confirms
supplier availability, catalogue stock is reserved and an M-Pesa prompt is requested. Failed or
expired prompts can be retried from the order tracker or the admin order desk. Shipment and tracking
updates remain managed from the admin order desk.

Public checkout and RFQ endpoints are rate-limited. Customer lookups require both the relevant
reference and the phone number used for the request.

## Configuration and validation

Direct orders use the platform Buy Goods Till and the existing platform M-Pesa callback
configuration. Quote email delivery uses `SMTP_HOST`, `SMTP_PORT` (defaults to `587`), `SMTP_FROM`,
and optional paired `SMTP_USER` / `SMTP_PASS` values; set `SMTP_SECURE=true` when required by the
SMTP provider. The saved `APP_BASE_URL` platform service secret must use HTTPS so quote links are
generated safely.

After changing shop migrations, regenerate and check the live database verifier and run the SQL
suite:

```sh
npm run db:verify-gen
npm run test:sql
```
