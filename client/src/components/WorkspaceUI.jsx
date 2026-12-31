import { useReducedMotion } from "framer-motion";
import {
  Users,
  Activity,
  Wallet,
  Calendar,
  CheckCircle,
  Scale,
  UserRound,
  Clock,
  TrendingUp,
} from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  Tooltip,
  LineChart,
  Line,
  YAxis,
} from "recharts";
export const label = (s) =>
  s
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replaceAll("-", " ")
    .replaceAll("_", " ");
export const money = (n, currency = "INR") =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency }).format(
    n / 100,
  );
export const day = (value, tz = "Asia/Kolkata") =>
  value
    ? new Intl.DateTimeFormat("sv-SE", { timeZone: tz }).format(new Date(value))
    : "";
const symbols = {
  registered: Users,
  assigned: Users,
  active: CheckCircle,
  memberships: CheckCircle,
  collections: TrendingUp,
  outstanding: Wallet,
  joinings: UserRound,
  today: Calendar,
  trainer: UserRound,
  expires: Calendar,
  pending: Clock,
  completed: CheckCircle,
};
export const StatCard = ({ title, value }) => {
  const Icon = symbols[title] || (title.endsWith("Kg") ? Scale : Activity);
  return (
    <article className="gf-stat">
      <small>
        <Icon size={15} aria-hidden />
        {label(title)}
      </small>
      <strong>{value ?? "No data"}</strong>
    </article>
  );
};
export const Stats = ({ items }) => (
  <section className="gf-stats">
    {Object.entries(items).map(([key, value]) => (
      <StatCard title={key} value={value} key={key} />
    ))}
  </section>
);
export const Panel = ({ title, children }) => (
  <section className="gf-panel">
    <h2>{title}</h2>
    {children}
  </section>
);
export const StatusIndicator = ({ value }) => (
  <span className={"gf-status " + value}>{label(value)}</span>
);
export const EmptyState = ({ children }) => (
  <p className="gf-empty">{children || "No records yet."}</p>
);
export const ErrorState = ({ error, retry }) => (
  <div role="alert" className="gf-panel">
    {error.response?.data?.message || "Unable to reach GymForge."}{" "}
    <button onClick={retry}>Retry</button>
  </div>
);
export { default as SkeletonLoader } from "./Pending";
export const SearchInput = ({ onChange }) => {
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);
  function search(value, immediate = false) {
    clearTimeout(timer.current);
    const term = value.trim().replace(/\s+/g, " ");
    if (!term || immediate) onChange(term);
    else timer.current = setTimeout(() => onChange(term), 300);
  }
  return (
    <label className="gf-search">
      <Search size={16} />
      <input
        type="search"
        aria-label="Search records"
        placeholder="Search records"
        maxLength={80}
        onChange={(e) => search(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            search(e.currentTarget.value, true);
          }
        }}
      />
    </label>
  );
};
export const FilterBar = ({ children }) => (
  <div className="gf-controls">{children}</div>
);
export const ConfirmDialog = (message) => window.confirm(message);
export function Pagination({ page, setPage, count }) {
  return (
    count > 1 && (
      <FilterBar>
        <button
          aria-label="Previous"
          disabled={page <= 0}
          onClick={() => setPage(page - 1)}
        >
          <ChevronLeft />
        </button>
        {page + 1} / {count}
        <button
          aria-label="Next"
          disabled={page >= count - 1}
          onClick={() => setPage(page + 1)}
        >
          <ChevronRight />
        </button>
      </FilterBar>
    )
  );
}
export function DataTable({ rows, columns }) {
  const [search, setSearch] = useState(""),
    [sort, setSort] = useState(""),
    [desc, setDesc] = useState(false),
    [index, setPage] = useState(0);
  const keys = Object.keys(columns);
  const read = (r, k) =>
    typeof columns[k] === "function" ? columns[k](r) : r[columns[k] || k];
  const plain = (r, k) =>
    String(
      read(r, k)?.props?.value ??
        read(r, k)?.props?.children ??
        read(r, k) ??
        "",
    );
  const filtered = rows.filter(
    (r) =>
      !search ||
      keys.some((k) =>
        plain(r, k).toLowerCase().includes(search.toLowerCase()),
      ),
  );
  if (sort && keys.includes(sort))
    filtered.sort(
      (a, b) =>
        plain(a, sort).localeCompare(plain(b, sort), undefined, {
          numeric: true,
        }) * (desc ? -1 : 1),
    );
  const count = Math.ceil(filtered.length / 12),
    page = Math.max(0, Math.min(index, count - 1));
  return (
    <>
      {(rows.length > 0 || search) && (
        <SearchInput
          onChange={(s) => {
            setSearch(s);
            setPage(0);
          }}
        />
      )}
      {filtered.length ? (
        <div className="gf-scroll">
          <div className="m-sort"><select aria-label="Sort records" value={sort} onChange={e=>{setSort(e.target.value);setPage(0)}}><option value="">Sort by</option>{keys.map(k=><option key={k} value={k}>{label(k)}</option>)}</select>{sort&&<button onClick={()=>setDesc(!desc)}>{desc?"Descending":"Ascending"}</button>}</div><table>
            <thead>
              <tr>
                {keys.map((k) => (
                  <th key={k}>
                    <button
                      onClick={() => {
                        setSort(k);
                        setDesc(sort === k && !desc);
                      }}
                    >
                      {label(k)} {sort === k ? (desc ? "v" : "^") : ""}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.slice(page * 12, page * 12 + 12).map((r, i) => (
                <tr key={r._id || i}>
                  {keys.map((k) => (
                    <td key={k} data-field={label(k)}>{read(r, k) ?? "-"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState />
      )}
      <Pagination {...{ page, setPage, count }} />
    </>
  );
}
export function FormField({
  name,
  title = label(name),
  options,
  value,
  type = "text",
  optional = false,
  ...props
}) {
  const attrs = { name, required: !optional, defaultValue: value, ...props };
  return (
    <label>
      {title}
      {options ? (
        <select {...attrs}>
          <option value="">Select</option>
          {options.map((o) => (
            <option key={o._id || o} value={o._id || o}>
              {o.name || label(o)}
            </option>
          ))}
        </select>
      ) : (
        <input type={type} {...attrs} />
      )}
    </label>
  );
}
export function Form({ children, submit, advance, onChange, action = "Save", reset = false }) {
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="gf-controls" noValidate={!!advance} onChange={onChange}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const form = e.currentTarget;
        if(advance)return advance(form);
        const values = Object.fromEntries(new FormData(form));
        for (const el of form.elements) {
          if (el.type === "number")
            values[el.name] = el.value === "" ? null : el.valueAsNumber;
          if (el.type === "checkbox") values[el.name] = el.checked;
        }
        setBusy(true);
        try {
          if ((await submit(values)) && reset) form.reset();
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
      <button className="gf-primary" aria-busy={busy} disabled={busy}>
        {busy ? "Saving..." : advance ? "Continue" : action}
      </button>
    </form>
  );
}
export function Chart({ rows, line = false }) {
  const reduced = useReducedMotion();
  if (!rows.length) return <EmptyState />;
  const Graph = line ? LineChart : BarChart;
  return (
    <ResponsiveContainer width="100%" height={190}>
      <Graph data={rows}>
        <XAxis
          dataKey="date"
          tick={{ fill: "var(--text-secondary)", fontSize: 11 }}
        />
        <YAxis
          width={54}
          domain={line ? ["auto", "auto"] : [0, "auto"]}
          tick={{ fill: "var(--text-secondary)", fontSize: 11 }}
        />
        <Tooltip
          contentStyle={{
            background: "var(--surface-primary)",
            borderColor: "var(--border-subtle)",
          }}
        />
        {line ? (
          <Line
            isAnimationActive={!reduced}
            animationDuration={500}
            type="monotone"
            stroke="var(--brand-primary)"
            strokeWidth={3}
            dataKey="value"
          />
        ) : (
          <Bar
            isAnimationActive={!reduced}
            animationDuration={500}
            maxBarSize={44}
            dataKey="value"
            fill="var(--brand-primary)"
            radius={[4, 4, 0, 0]}
          />
        )}
      </Graph>
    </ResponsiveContainer>
  );
}
