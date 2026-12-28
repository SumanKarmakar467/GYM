import Brand from "../components/Brand";
import { useState, lazy } from "react";
import { NavLink, useLocation, Navigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Menu,
  LogOut,
  Dumbbell,
  Users,
  Footprints,
  ListChecks,
  ClipboardList,
  Contact,
  IdCard,
  Apple,
  Image,
  History,
  UserRound,
  UserRoundCog,
  CalendarDays,
  Wallet,
  ChartColumn,
  Settings,
  House,
  Bell,
} from "lucide-react";
import toast from "react-hot-toast";
import useAuth from "../hooks/useAuth";
import customer from "../api/customer";
import trainer from "../api/trainer";
import owner from "../api/owner";
import { label, ErrorState, SkeletonLoader } from "../components/WorkspaceUI";
import "../styles/workspace.css";
import "../styles/overview.css";
const Customer = lazy(() => import("./customer/Customer"));
const Trainer = lazy(() => import("./trainer/Trainer"));
const Owner = lazy(() => import("./owner/Owner"));
const links = {
  customer:
    "dashboard workouts steps progress goals todos diet workout-history trainer membership payments attendance notifications wallpaper profile",
  trainer: "dashboard customers workouts schedule progress profile",
  owner:
    "dashboard customers trainers payments trainer-assignments membership-plans memberships due-fees attendance reports settings",
};
const icons = {
  steps: Footprints,
  goals: ListChecks,
  todos: ClipboardList,
  trainer: Contact,
  membership: IdCard,
  memberships: IdCard,
  "trainer-assignments": UserRoundCog,
  "membership-plans": ClipboardList,
  "due-fees": Wallet,
  "workout-history": History,
  diet: Apple,
  wallpaper: Image,
  profile: UserRound,
  progress: ChartColumn,
  dashboard: House,
  customers: Users,
  trainers: Users,
  workouts: Dumbbell,
  attendance: CalendarDays,
  schedule: CalendarDays,
  payments: Wallet,
  reports: ChartColumn,
  settings: Settings,
  notifications: Bell,
};
function Sidebar({ role, pages, mobile = false }) {
  return (
    <nav aria-label={mobile ? "Quick navigation" : "Workspace"} className={mobile ? "gf-bottom" : "gf-side"}>
      {pages.map((p) => {
        const Icon = icons[p] || Activity;
        return (
          <NavLink title={label(p)} key={p} to={"/" + role + "/" + p}>
            <Icon size={18} />
            <span>{label(p)}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
const MobileNavbar = (props) => <Sidebar {...props} mobile pages={props.pages.slice(0, 4)} />;
function DashboardHeader({ toggle, role, page }) {
  const { user, logout } = useAuth();
  return (
    <header className="gf-head">
      <Brand />
      <button aria-label="Toggle navigation" onClick={toggle}>
        <Menu />
      </button>
      <div>
        <small>{role} / GymForge</small>
        <h1>{label(page)}</h1>
      </div>
      <span>{user.name}</span>
      <button onClick={logout} aria-label="Sign out">
        <LogOut size={20} />
      </button>
    </header>
  );
}
function Layout({ role, page, children }) {
  const [open, setOpen] = useState(false);
  const pages = links[role].split(" ");
  return (
    <div className={"gf " + (open ? "gf-toggle" : "")}>
      <DashboardHeader role={role} page={page} toggle={() => setOpen(!open)} />
      <div className="gf-shell">
        <div
          onClick={(e) => {
            if (e.target.closest("a") && matchMedia("(max-width: 760px)").matches) setOpen(false);
          }}
        >
          <Sidebar {...{ role, pages }} />
        </div>
        <div className="gf-body">{children}</div>
      </div>
      <MobileNavbar {...{ role, pages }} />
    </div>
  );
}
const CustomerLayout = Layout,
  TrainerLayout = Layout,
  OwnerLayout = Layout;
export default function Workspace({ role, legacy }) {
  const { user } = useAuth(),
    client = useQueryClient();
  const [, , page, record, mode] = useLocation().pathname.split("/");
  const [month, setMonth] = useState("");
  const api = { customer, trainer, owner }[role],
    Shell = { customer: CustomerLayout, trainer: TrainerLayout, owner: OwnerLayout }[role];
  const query = useQuery({
    queryKey: [user.id, role, month],
    queryFn: () => api("dashboard" + (month ? "?month=" + month : "")),
    refetchInterval: 60000,
    retry: 1,
    enabled: !user.isDemo,
  });
  const save = async (path, body, method = "post") => {
    try {
      const result = await api(path, method, body);
      await client.invalidateQueries();
      toast.success("Saved");
      return result;
    } catch (e) {
      toast.error(e.response?.data?.message || "Request failed. Retry shortly.");
      return null;
    }
  };
  const Legacy =
    role === "customer" &&
    (page !== "dashboard" || user.isDemo) &&
    Object.hasOwn(legacy, page) &&
    legacy[page];
  const Page = { customer: Customer, trainer: Trainer, owner: Owner }[role];
  if (!links[role].split(" ").includes(page)) return <Navigate replace to={"/" + role + "/dashboard"} />;
  return (
    <Shell role={role} page={page}>
      <div key={[page, record, mode].join("/")}>
        {Legacy && <Legacy />}
        {(!Legacy || page === "dashboard" || page === "profile") && !user.isDemo && (
          <div className="gf-content">
            {query.isError && query.error.response?.status === 403 ? (
              <ErrorState error={query.error} retry={query.refetch} />
            ) : query.data ? (
              <Page {...{ user, page, record, mode, save, data: query.data, setMonth }} />
            ) : query.isError ? (
              <ErrorState error={query.error} retry={query.refetch} />
            ) : (
              <SkeletonLoader />
            )}
          </div>
        )}
      </div>
    </Shell>
  );
}
