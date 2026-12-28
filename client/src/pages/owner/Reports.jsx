import { useState } from "react";
import { Panel, FilterBar, day, label } from "../../components/WorkspaceUI";
export function csv(rows) {
  return rows
    .map((row) =>
      row
        .map((v) => {
          let s = String(v ?? "");
          if (/^\s*[=+@-]/.test(s) && typeof v !== "number") s = "'" + s;
          return '"' + s.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
}
export default function Reports({ data: d, names }) {
  const [from, setFrom] = useState(d.today.slice(0, 7) + "-01"),
    [to, setTo] = useState(d.today),
    [kind, setKind] = useState("collections");
  const date = (v) => day(v, d.gym.timezone);
  const reports = {
    collections: d.payments.map((p) => [
      date(p.paidAt),
      names[p.customerId],
      p.receiptNumber,
      (p.status === "reversal" ? -1 : 1) * p.amountPaise,
    ]),
    outstanding: d.invoices
      .filter((i) => i.outstanding)
      .map((i) => [i.dueDate, names[i.customerId], i.invoiceNumber, i.outstanding]),
    renewals: d.memberships
      .filter((m) => m.renewalOf)
      .map((m) => [m.startDate, names[m.customerId], m.planName, m.pricePaise]),
    joinings: d.customers.filter((c) => c.joinedAt).map((c) => [date(c.joinedAt), c.name, "Joined"]),
    expired: d.memberships
      .filter((m) => m.status === "expired")
      .map((m) => [m.endDate, names[m.customerId], m.planName]),
    attendance: d.attendance.map((a) => [date(a.checkInAt), names[a.customerId], a.checkInAt]),
    allocation: d.assignments.map((a) => [date(a.assignedAt), names[a.customerId], names[a.trainerId]]),
  };
  const rows = reports[kind]
    .filter((r) => (!from || r[0] >= from) && (!to || r[0] <= to))
    .sort((a, b) => a.join().localeCompare(b.join()));
  const financial = ["collections", "outstanding", "renewals"].includes(kind);
  const header = ["Date", "Customer", "Details", ...(financial ? [d.gym.currency] : [])];
  const formatted = rows.map(([date, name, details, amount]) => [
    date,
    name,
    details,
    ...(financial ? [(amount / 100).toFixed(2)] : []),
  ]);
  if (financial) formatted.push(["", "Total", "", (rows.reduce((n, r) => n + r[3], 0) / 100).toFixed(2)]);
  function download() {
    const data = [[d.gym.name, kind, d.gym.currency], [from, to, d.generatedAt], header, ...formatted];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv(data)], { type: "text/csv;charset=utf-8" }));
    a.download = kind + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <Panel title={d.gym.name + " / " + label(kind)}>
      <FilterBar>
        <label>
          Report
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            {Object.keys(reports).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          From
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          To
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <button onClick={download}>Download CSV</button>
        <button onClick={() => window.print()}>Print / PDF</button>
      </FilterBar>
      <p>
        {from} to {to} / {d.gym.currency} / Generated {d.generatedAt}
      </p>
      <div className="gf-scroll">
        <table>
          <thead>
            <tr>
              {header.map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {formatted.map((r, i) => (
              <tr key={i}>
                {r.map((v, j) => (
                  <td key={j}>{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
