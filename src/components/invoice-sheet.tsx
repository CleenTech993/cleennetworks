/** The printed / saved-PDF platform invoice. Fixed light colours so dark mode never leaks into it. */
export interface InvoiceSheetProps {
  number: string;
  status: "Paid" | "Unpaid" | "Overdue" | "Awaiting confirmation";
  period: string;
  issued: string;
  due: string;
  tenant: {
    name: string;
    logo_url?: string | null;
    support_email?: string | null;
    support_phone?: string | null;
  };
  lines: { label: string; sales: string | null; rate: string | null; amount: string }[];
  total: string;
  payTo: string;
  till: boolean;
  reference: string;
  receipt: string | null;
}

const CSS = `
.inv{--blue:oklch(0.5 0.19 262);--green:#3ddc84;--ink:#101828;--mute:#667085;--line:#e4e7ec;
  box-sizing:border-box;min-height:100vh;display:flex;flex-direction:column;padding:16mm;background:#fff;color:var(--ink);
  font:13px/1.5 system-ui,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.inv *{box-sizing:border-box;margin:0;padding:0}
.inv-row{display:flex;justify-content:space-between;gap:24px}
.inv-head{align-items:center;border-bottom:4px solid var(--blue);padding-bottom:16px!important}
.inv-brand{display:flex;align-items:center;gap:10px;font-size:22px;font-weight:700}
.inv h1{font-size:28px;letter-spacing:.12em;color:var(--blue);text-align:right}
.inv small{display:block;color:var(--mute);font-size:10px;font-weight:600;letter-spacing:.08em;text-transform:uppercase}
.inv-num{font:11px ui-monospace,monospace;color:var(--mute);text-align:right}
.inv-meta{margin-top:24px!important}
.inv-meta img{max-height:36px;max-width:140px;margin-bottom:6px}
.inv-pill{display:inline-block;border:1px solid currentColor;border-radius:99px;padding:2px 12px!important;font-weight:700;font-size:11px}
.inv table{width:100%;border-collapse:collapse;margin-top:28px}
.inv th{background:var(--blue);color:#fff;font-size:11px;text-transform:uppercase;letter-spacing:.06em;text-align:right;padding:9px 12px}
.inv td{border-bottom:1px solid var(--line);text-align:right;padding:11px 12px}
.inv th:first-child,.inv td:first-child{text-align:left}
.inv-total{margin:16px 0 0 auto!important;width:280px;display:flex;justify-content:space-between;align-items:center;
  background:#eef3ff;border-radius:8px;padding:14px!important;font-weight:700}
.inv-total b{font-size:20px;color:var(--blue)}
.inv-pay{margin-top:28px!important;border:1px solid var(--line);border-left:4px solid var(--green);border-radius:8px;padding:16px!important}
.inv-foot{margin-top:auto!important;border-top:1px solid var(--line);padding-top:12px!important;color:var(--mute);font-size:11px;text-align:center}
`;

export function InvoiceSheet(p: InvoiceSheetProps) {
  const color = p.status === "Paid" ? "#067647" : p.status === "Overdue" ? "#b42318" : "#b54708";
  return (
    <article className="inv">
      <style>{CSS}</style>
      <header className="inv-row inv-head">
        <div>
          <div className="inv-brand">
            <svg viewBox="0 0 28 28" width="34" height="34" aria-hidden="true">
              <path fill="#98a2b3" d="M2 2h11v11H2zM15 2h11v11H15zM2 15h11v11H2z" />
              <rect x="15" y="15" width="11" height="11" rx="2" fill="#3ddc84" />
            </svg>
            NetGrid
          </div>
          <p style={{ color: "#667085" }}>ISP Management Software for MikroTik</p>
        </div>
        <div>
          <h1>INVOICE</h1>
          <p className="inv-num">{p.number}</p>
        </div>
      </header>

      <section className="inv-row inv-meta">
        <div>
          <small>Billed to</small>
          {p.tenant.logo_url && <img src={p.tenant.logo_url} alt="" />}
          <p style={{ fontSize: 16, fontWeight: 700 }}>{p.tenant.name}</p>
          <p>{p.tenant.support_email}</p>
          <p>{p.tenant.support_phone}</p>
        </div>
        <div style={{ textAlign: "right" }}>
          <span className="inv-pill" style={{ color }}>
            {p.status.toUpperCase()}
          </span>
          <small style={{ marginTop: 10 }}>Billing period</small>
          <p>{p.period}</p>
          <small>Issued</small>
          <p>{p.issued}</p>
          <small>Due</small>
          <p style={{ fontWeight: 700 }}>{p.due}</p>
        </div>
      </section>

      <table>
        <thead>
          <tr>
            <th>Description</th>
            <th>Customer payments</th>
            <th>Rate</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          {p.lines.map((line) => (
            <tr key={line.label}>
              <td>
                {line.label}
                {line.sales && line.rate && (
                  <span style={{ display: "block", color: "#667085", fontSize: 11 }}>
                    {line.sales} × {line.rate} = {line.amount}
                  </span>
                )}
              </td>
              <td>{line.sales ?? "—"}</td>
              <td>{line.rate ?? "—"}</td>
              <td>{line.amount}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="inv-total">
        <span>{p.status === "Paid" ? "Total paid" : "Total due"}</span>
        <b>{p.total}</b>
      </div>

      <section className="inv-pay">
        {p.status === "Paid" ? (
          <>
            <small>Payment received</small>
            <p>
              M-Pesa code: <b>{p.receipt ?? "Confirmed"}</b>
            </p>
          </>
        ) : (
          <>
            <small>How to pay with M-Pesa</small>
            <p>
              {p.payTo}
              <br />
              {p.till ? "Invoice reference: " : "Account number: "}
              <b>{p.reference}</b>
              <br />
              Amount: <b>{p.total}</b>
              {p.till && (
                <>
                  <br />
                  After paying, submit the M-Pesa transaction code on your Billing page.
                </>
              )}
            </p>
          </>
        )}
      </section>

      <footer className="inv-foot">
        Thank you for running your network on NetGrid. Quote the invoice number in any query.
      </footer>
    </article>
  );
}
