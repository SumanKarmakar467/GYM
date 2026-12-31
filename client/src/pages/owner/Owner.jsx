import { AccessButton, StatusFilter, PlanPrices } from "./Controls";
import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import {
  Panel,
  Form,
  FormField as Field,
  Stats,
  FilterBar,
  DataTable,
  Chart,
  StatusIndicator,
  money,
  day,
} from "../../components/WorkspaceUI";
import Reports from "./Reports";
const status = (r) => <StatusIndicator value={r.status} />;
function People({ role, rows, save, data, mobile }) {
  const [membership,choose]=useState("");
  const term=id=>data.memberships.find(x=>x.customerId===id && x.status==="active")||data.memberships.filter(x=>x.customerId===id).sort((a,b)=>b.endDate.localeCompare(a.endDate))[0];
  function details(person){
    const id=person._id, current=term(id);
    const assigned=data.assignments.filter(x=>x.trainerId===id);
    const coach=data.trainers.find(t=>data.assignments.some(x=>x.customerId===id&&x.trainerId===t._id));
    return <details><summary>View details</summary>
      {role==="customer"?<>
        <p>{current?current.planName+" / "+current.status+" / ends "+current.endDate:"No membership"}</p>
        <p>Trainer: {coach?.name||"Unassigned"}</p>
        <p>Visits: {data.attendance.filter(v=>v.customerId===id).length}</p>
        <p>Outstanding: {money(data.invoices.filter(v=>v.customerId===id).reduce((n,v)=>n+v.outstanding,0),data.gym.currency)}</p>
        {data.payments.filter(v=>v.customerId===id).slice(0,5).map(v=><p key={v._id}>{day(v.paidAt,data.gym.timezone)} / {money(v.amountPaise,data.gym.currency)} / {v.status}</p>)}
        <Link to="/owner/memberships">Manage memberships</Link>
      </>:<><p>{assigned.length} assigned members</p>{assigned.map(a=><p key={a.customerId}>{data.customers.find(c=>c._id===a.customerId)?.name}</p>)}</>}
      <p><Link to="/owner/trainer-assignments">Manage assignments</Link></p></details>;
  }
  const [url, setUrl] = useState(""),
    [filter, setFilter] = useState("");
  async function invite(v) {
    const result = await save("invitations", { ...v, role });
    if (result) setUrl(result.setupUrl);
    return result;
  }
  return (
    <>
      <Panel title={"Invite " + role}>
        <Form action="Generate invitation" reset submit={invite}>
          <Field name="name" />
          <Field name="email" type="email" />
        </Form>
        {url && (
          <div role="status">
            <p>Share this one-time link privately with the verified recipient. It expires in 24 hours.</p>
            <input
              aria-label="Setup link"
              className="w-full"
              readOnly
              value={url}
              onFocus={(e) => e.target.select()}
            />
            <button onClick={() => setUrl("")}>Hide link</button>
          </div>
        )}
      </Panel>
      <Panel title={role + " directory"}>
        <StatusFilter value={filter} change={setFilter} />
        {mobile&&role==="customer"&&<select aria-label="Membership status" value={membership} onChange={e=>choose(e.target.value)}>
          <option value="">All memberships</option>{["active","expired","pending","suspended","cancelled","none"].map(v=><option key={v}>{v}</option>)}
        </select>}
        <DataTable
          rows={rows.filter(c=>(!filter||c.accountStatus===filter)&&(!mobile||!membership||(term(c._id)?.status||"none")===membership))}
          columns={{
            name: "name",
            email: "email",
            status: (r) => <StatusIndicator value={r.accountStatus} />,
            ...(mobile?{details}:{}),
            edit: (r) => (
              <button
                onClick={() => {
                  const name = prompt("Display name", r.name);
                  if (name) save("accounts/" + r._id, { name }, "patch");
                }}
              >
                Rename
              </button>
            ),
            access: (r) =>
              r.accountStatus === "invited" ? (
                <button onClick={() => invite({ name: r.name, email: r.email })}>Replace invitation</button>
              ) : (
                <AccessButton key={r.accountStatus} person={r} save={save} />
              ),
          }}
        />
      </Panel>
    </>
  );
}
function Ledger({ data: d, save, names, bill, due }) {
  const [filters, set] = useState({}),
    [receipt, show] = useState(null);
  const keys = useRef(new Map());
  const submit = async (values) => {
    const fingerprint = JSON.stringify(values);
    if (!keys.current.has(fingerprint)) keys.current.set(fingerprint, crypto.randomUUID());
    const result = await save("payments", { ...values, idempotencyKey: keys.current.get(fingerprint) });
    if (result) {
      keys.current.delete(fingerprint);
      show(result);
    }
    return result;
  };
  const terms = new Map(d.memberships.map((m) => [m._id, m]));
  const plans = (i) => terms.get(i.membershipId);
  const within = (day) => (!filters.from || day >= filters.from) && (!filters.to || day <= filters.to);
  const paidOn = (p) => day(p.paidAt, d.gym.timezone);
  const match = (p) => (!filters.method || p.paymentMethod === filters.method) && within(paidOn(p));
  const invoices = d.invoices.filter(
    (i) =>
      (!due || i.outstanding) &&
      (!filters.status || i.status === filters.status) &&
      (!filters.plan || plans(i)?.planId === filters.plan),
  );
  const ids = new Set(invoices.map((i) => i._id)),
    payments = d.payments.filter((p) => ids.has(p.invoiceId) && match(p));
  const options = d.invoices
    .filter((i) => i.outstanding)
    .map((i) => ({
      ...i,
      name:
        names[i.customerId] +
        " / " +
        plans(i)?.planName +
        " / " +
        i.dueDate +
        " / " +
        bill(i.outstanding) +
        " / " +
        i.invoiceNumber.slice(-6),
    }));
  const methods = ["cash", "upi", "bank_transfer"];
  if (receipt)
    return (
      <Panel title={d.gym.name + " / " + receipt.status}>
        <p>{receipt.receiptNumber}</p>
        <p>
          {names[receipt.customerId]} / {new Date(receipt.paidAt).toLocaleString()}
        </p>
        <p>{d.invoices.find((i) => i._id === receipt.invoiceId)?.invoiceNumber}</p>
        <h3>
          {bill(receipt.amountPaise)} / {receipt.paymentMethod}
        </h3>
        <FilterBar>
          <button onClick={() => window.print()}>Print receipt</button>
          <button onClick={() => show(null)}>Back to ledger</button>
        </FilterBar>
      </Panel>
    );
  return (
    <>
      {!due && (
        <Panel title="Record a payment">
          <Form submit={submit} reset action="Record payment">
            <Field name="invoiceId" title="Open invoice" options={options} />
            <Field name="amountPaise" type="number" min={1} />
            <Field name="paymentMethod" options={methods} />
            <Field name="transactionReference" optional />
          </Form>
        </Panel>
      )}
      <Panel title="Invoice balances">
        <div onChange={(e) => set({ ...filters, [e.target.name]: e.target.value })}>
          <FilterBar>
            <Field
              name="status"
              options={["paid", "unpaid", "partially_paid", "overdue", "refunded"]}
              optional
            />
            <Field name="plan" options={d.plans} optional />
            <Field name="method" options={methods} optional />
            <Field name="from" type="date" optional />
            <Field name="to" type="date" optional />
          </FilterBar>
        </div>
        <DataTable
          rows={invoices.filter((i) =>
            filters.method ? payments.some((p) => p.invoiceId === i._id) : within(i.dueDate),
          )}
          columns={{
            customer: (i) => names[i.customerId],
            plan: (i) => plans(i)?.planName,
            due: "dueDate",
            status,
            total: (i) => bill(i.totalAmountPaise),
            paid: (i) => bill(i.paid),
            balance: (i) => bill(i.outstanding),
            invoice: "invoiceNumber",
          }}
        />
      </Panel>
      <Panel title="Payment journal">
        <DataTable
          rows={payments}
          columns={{
            date: paidOn,
            customer: (p) => names[p.customerId],
            method: "paymentMethod",
            amount: (p) => bill(p.amountPaise),
            status,
            receipt: (p) => <button onClick={() => show(p)}>Print</button>,
            correction: (p) =>
              p.status === "recorded" &&
              !d.payments.some((x) => x.reversalOf === p._id) && (
                <button
                  onClick={() => {
                    const reason = prompt("Reason for reversing " + bill(p.amountPaise));
                    if (reason)
                      submit({ invoiceId: p.invoiceId, reversalOf: p._id, transactionReference: reason });
                  }}
                >
                  Reverse
                </button>
              ),
          }}
        />
      </Panel>
    </>
  );
}
export default function Owner({ page, data: d, save, setMonth, mobile }) {
  const names = Object.fromEntries([...d.customers, ...d.trainers].map((p) => [p._id, p.name]));
  const bill = (n) => money(n, d.gym.currency),
    active = (p) => p.accountStatus === "active",
    customers = d.customers.filter(active),
    trainers = d.trainers.filter(active);
  const customer = (
    <Field
      name="customerId"
      title="Customer"
      options={customers.map((c) => ({ ...c, name: c.name + " / " + c.email }))}
    />
  );
  switch (page) {
    case "customers":
    case "trainers":
      return <People key={page} data={d} mobile={mobile} role={page.slice(0, -1)} rows={d[page]} save={save} />;
    case "trainer-assignments":
      return (
        <Panel title="Primary trainer">
          <Form submit={(v) => save("assignments", v)} action="Assign / transfer">
            {customer}
            <Field name="trainerId" title="Trainer" options={trainers} />
          </Form>
          <DataTable
            rows={customers}
            columns={{
              customer: "name",
              trainer: (c) =>
                names[d.assignments.find((a) => a.customerId === c._id)?.trainerId] || "Unassigned",
            }}
          />
        </Panel>
      );
    case "membership-plans":
      return (
        <Panel title="Membership catalogue">
          <Form reset action="Create plan" submit={(v) => save("membership-plans", v)}>
            <Field name="name" />
            <Field name="duration" type="number" min={1} />
            <Field name="durationUnit" options={["days", "months"]} />
            <Field name="pricePaise" type="number" min={1} />
            <Field name="description" optional />
            <Field name="benefits" optional />
          </Form>
          <PlanPrices plans={d.plans} bill={bill} />
        </Panel>
      );
    case "memberships":
      return (
        <Panel title="Start or renew a term">
          <p>To renew, start on or after the previous expiry date.</p>
          <Form action="Create term and invoice" submit={(v) => save("memberships", v)}>
            {customer}
            <Field name="planId" title="Plan" options={d.plans.filter((p) => p.isActive)} />
            <Field name="startDate" type="date" value={d.today} />
            <Field name="dueDate" type="date" value={d.today} />
          </Form>
          <DataTable
            rows={d.memberships}
            columns={{
              customer: (r) => names[r.customerId],
              plan: "planName",
              start: "startDate",
              expires: "endDate",
              status,
              price: (r) => bill(r.pricePaise),
            }}
          />
        </Panel>
      );
    case "payments":
    case "due-fees":
      return <Ledger {...{ data: d, save, names, bill, due: page === "due-fees" }} />;
    case "attendance":
      return (
        <Panel title="Visit register">
          <Form action="Check in" submit={(v) => save("attendance", v)}>
            {customer}
          </Form>
          <Stats
            items={{
              today: d.metrics.visits,
              thisMonth: d.attendance.filter((a) => day(a.checkInAt, d.gym.timezone).startsWith(d.month))
                .length,
            }}
          />
          <DataTable
            rows={d.attendance}
            columns={{
              customer: (r) => names[r.customerId],
              in: (r) => new Date(r.checkInAt).toLocaleString(),
              out: (r) =>
                r.checkOutAt ? (
                  new Date(r.checkOutAt).toLocaleString()
                ) : (
                  <button onClick={() => save("attendance", { customerId: r.customerId, out: true })}>
                    Check out
                  </button>
                ),
            }}
          />
        </Panel>
      );
    case "settings":
      return (
        <Panel title="Gym details">
          <Form submit={(v) => save("settings", v, "put")}>
            {["name", "address", "contact", "timezone"].map((k) => (
              <Field key={k} name={k} value={d.gym[k]} optional={["address", "contact"].includes(k)} />
            ))}
          </Form>
        </Panel>
      );
    case "reports":
      return <Reports data={d} names={names} />;
    default:
      return (
        <>
          <div className="forge-title">
            <div>
              <span className="kicker">Business overview</span>
              <h2>{d.gym.name}</h2>
            </div>
            <FilterBar>
              <label>
                Collections and joinings month
                <input type="month" value={d.month} onChange={(e) => setMonth(e.target.value)} />
              </label>
              <Link to="/owner/reports">Business reports</Link>
            </FilterBar>
          </div>
          <Stats
            items={{
              registered: d.metrics.registered,
              joinings: d.metrics.joinings,
              collections: bill(d.metrics.collections),
              outstanding: bill(d.metrics.outstanding),
            }}
          />
          <div className="gf-pair">
            <Panel title={"Monthly net collections / " + d.gym.currency}>
              <Chart rows={d.monthly.map((m) => ({ date: m._id, value: m.amount / 100 }))} />
            </Panel>
            <Panel title="Memberships">
              {Object.entries({
                Active: d.metrics.memberships,
                "Expiring in 7 days": d.metrics.expiring,
                Expired: d.memberships.filter((m) => m.status === "expired").length,
                "Customers overdue": d.metrics.overdue,
              }).map(([k, v]) => (
                <div className="forge-row" key={k}>
                  {k}
                  <b>{v}</b>
                </div>
              ))}
              <Link to="/owner/memberships">Manage memberships ↗</Link>
            </Panel>
          </div>
          <Stats
            items={{
              activeCustomers: d.metrics.active,
              trainers: d.metrics.trainers,
              unassigned: d.metrics.unassigned,
              visitsToday: d.metrics.visits,
            }}
          />
          <Panel title="Recent payments">
            <DataTable
              rows={d.payments.slice(0, 5)}
              columns={{
                customer: (r) => names[r.customerId],
                date: (r) => day(r.paidAt, d.gym.timezone),
                amount: (r) => bill(r.amountPaise),
                status: "status",
              }}
            />
            <Link to="/owner/payments">All payments ↗</Link>
          </Panel>
          <Panel title="Overdue invoices">
            <DataTable
              rows={d.invoices.filter((i) => i.status === "overdue")}
              columns={{
                customer: (i) => names[i.customerId],
                due: "dueDate",
                balance: (i) => bill(i.outstanding),
              }}
            />
          </Panel>
        </>
      );
  }
}
