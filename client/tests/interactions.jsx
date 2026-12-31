import SetTimer from "../src/components/workout/SetTimer";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import PublicShell from "../src/components/crimson/PublicShell";
import { StatusFilter, PlanPrices, AccessButton } from "../src/pages/owner/Controls";
import { Form, money, SkeletonLoader } from "../src/components/WorkspaceUI";
import "../src/styles/index.css";
import "../src/styles/workspace.css";
import "../src/components/crimson/internal.css";

function Audit() {
  const [filter, change] = useState("");
  const [ready, setReady] = useState(false);
  const [target, setTarget] = useState("15");
  window.setTarget = setTarget;
  window.showData = () => setReady(true);
  window.changes = [];
  return <MemoryRouter><PublicShell>
    <div className="steel">
      {!ready ? <SkeletonLoader /> : <div className="workspace-ready">
        <div className="legacy gf gf-body"><div className="gf-content">
          <StatusFilter value={filter} change={change} />
          <PlanPrices plans={[{name:"Quarter", duration:3, durationUnit:"months", pricePaise:30000}]} bill={n=>money(n)} />
          <Form submit={()=>new Promise(resolve=>{window.finish=resolve;})} />
          <AccessButton person={{name:"Test", _id:"fixture", accountStatus:"active"}}
            save={(...args)=>window.changes.push(args)} />
        </div></div>
        <SetTimer key={target} exercise={{sets:3,reps:target,rest:"1 min"}} />
      </div>}
    </div>
  </PublicShell></MemoryRouter>;
}
createRoot(document.getElementById("root")).render(<Audit />);
