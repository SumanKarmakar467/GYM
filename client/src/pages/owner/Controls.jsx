import { useEffect, useRef, useState } from "react";
import { DataTable } from "../../components/WorkspaceUI";

const statuses = ["", "active", "invited", "inactive", "suspended"];
export function StatusFilter({ value, change }) {
  return (
    <div className="status-track" role="group" aria-label="Account status">
      <span aria-hidden="true" style={{ transform: "translateX(" + statuses.indexOf(value) * 100 + "%)" }} />
      {statuses.map(status => (
        <button type="button" key={status} aria-pressed={status === value} onClick={() => change(status)}>
          {status || "All"}
        </button>
      ))}
    </div>
  );
}

export function PlanPrices({ plans, bill }) {
  const [unit, setUnit] = useState(false);
  return (
    <>
      <button type="button" className="price-switch" role="switch" aria-checked={unit}
        onClick={() => setUnit(!unit)}>
        <span aria-hidden="true" /> Show price per day or month
      </button>
      <DataTable rows={plans} columns={{
        name: "name", duration: "duration", unit: "durationUnit",
        price: (r) => (
          <span className="plan-price" key={String(unit)}>
            {unit && r.duration > 0
              ? bill(r.pricePaise / r.duration) + (r.durationUnit === "months" ? " / month" : " / day")
              : bill(r.pricePaise)}
          </span>
        ),
        description: "description",
      }} />
    </>
  );
}

const holdMs = 1000;
export function AccessButton({ person, save }) {
  const [busy, setBusy] = useState(false);
  const [holding, setHolding] = useState(false);
  const press = useRef(null);
  const action = person.accountStatus === "active" ? "Deactivate" : "Reactivate";
  function cancel() {
    press.current = null;
    setHolding(false);
  }
  useEffect(() => {
    if (!holding) return;
    const escape = e => { if (e.key === "Escape") cancel(); };
    window.addEventListener("blur", cancel);
    window.addEventListener("keydown", escape);
    document.addEventListener("visibilitychange", cancel);
    return () => {
      window.removeEventListener("blur", cancel);
      window.removeEventListener("keydown", escape);
      document.removeEventListener("visibilitychange", cancel);
    };
  }, [holding]);
  async function commit() {
    if (busy) return;
    setBusy(true);
    try {
      await save("accounts/" + person._id, {
        accountStatus: action === "Deactivate" ? "inactive" : "active",
      }, "patch");
    } finally {
      setBusy(false);
    }
  }
  return (
    <button type="button" disabled={busy} className="hold-access" aria-busy={busy}
      aria-label={action + " " + person.name}
      data-holding={holding} style={{ "--hold-time": holdMs + "ms" }}
      onPointerDown={e => {
        if (e.button !== 0 || !e.isPrimary || busy) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        press.current = { id: e.pointerId, start: performance.now() };
        setHolding(true);
      }}
      onPointerMove={e => {
        if (press.current?.id !== e.pointerId) return;
        const box = e.currentTarget.getBoundingClientRect();
        if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) cancel();
      }}
      onPointerCancel={cancel} onLostPointerCapture={cancel} onBlur={cancel}
      onContextMenu={e => e.preventDefault()}
      onPointerUp={e => {
        if (press.current?.id !== e.pointerId) return;
        const elapsed = performance.now() - press.current.start;
        cancel();
        if (elapsed >= holdMs && document.hasFocus()) commit();
        else if (elapsed < 250 && window.confirm(action + " " + person.name + "?")) commit();
      }}
      onClick={e => {
        if (e.detail === 0 && window.confirm(action + " " + person.name + "?")) commit();
      }}>
      <span>{busy ? "Saving..." : "Hold to " + action.toLowerCase()}</span>
    </button>
  );
}
