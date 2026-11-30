import nodemailer from "nodemailer";

export type PlatformShopQuoteEmail = {
  recipient: string;
  contactName: string;
  rfqNumber: string;
  totalKes: number;
  quoteValidUntil: string;
  quoteTerms: string;
  marketplaceUrl: string;
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export async function sendPlatformShopQuoteEmail(quote: PlatformShopQuoteEmail): Promise<void> {
  const host = process.env["SMTP_HOST"]?.trim();
  const port = Number(process.env["SMTP_PORT"] ?? 587);
  const from = process.env["SMTP_FROM"]?.trim();
  const user = process.env["SMTP_USER"]?.trim();
  const password = process.env["SMTP_PASS"];
  if (!host || !from || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Platform SMTP is not configured.");
  }
  if ((user && !password) || (!user && password)) {
    throw new Error("Platform SMTP authentication is incomplete.");
  }
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: process.env["SMTP_SECURE"] === "true" || port === 465,
    ...(user && password ? { auth: { user, pass: password } } : {}),
  });
  const contactName = escapeHtml(quote.contactName);
  const rfqNumber = escapeHtml(quote.rfqNumber);
  const total = `KES ${quote.totalKes.toLocaleString("en-KE")}`;
  const terms = escapeHtml(quote.quoteTerms).replaceAll("\n", "<br>");
  const marketplaceUrl = escapeHtml(quote.marketplaceUrl);
  await transport.sendMail({
    from,
    to: quote.recipient,
    subject: `Your NetGrid equipment quotation ${quote.rfqNumber}`,
    text: [
      `Hello ${quote.contactName},`,
      "",
      `Your equipment quotation ${quote.rfqNumber} is ready.`,
      `Total: ${total}`,
      `Valid until: ${quote.quoteValidUntil}`,
      "",
      quote.quoteTerms,
      "",
      `Review the quotation and respond at ${quote.marketplaceUrl} using your RFQ reference and phone number.`,
    ].join("\n"),
    html: `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#172033">
      <h1 style="font-size:22px">Your equipment quotation is ready</h1>
      <p>Hello ${contactName},</p>
      <p>Quotation <strong>${rfqNumber}</strong> totals <strong>${escapeHtml(total)}</strong> and is valid until <strong>${escapeHtml(quote.quoteValidUntil)}</strong>.</p>
      <p>${terms}</p>
      <p><a href="${marketplaceUrl}">Review the quotation and respond</a> using your RFQ reference and phone number.</p>
    </div>`,
  });
}
