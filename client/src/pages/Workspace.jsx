import DownloadAppButton from "../components/DownloadAppButton";
import Steel, { Logo, MotionToggle } from "../components/crimson/Steel";
import Dashboard from "../components/crimson/Dashboard";
import Forge, {
  useForge,
  ActivityFeed,
  PhoneSettings,
} from "../components/crimson/Forge";
const Workouts = lazy(() => import("../components/crimson/Workouts"));
import { useEffect, useRef } from "react";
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
  trainer:
    "dashboard customers workouts schedule progress notifications profile",
  owner:
    "dashboard customers trainers payments trainer-assignments membership-plans memberships due-fees attendance reports notifications profile settings",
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
function Layout({ role, page, children, data }) {
  const { user, logout } = useAuth(),
    [open, setOpen] = useState(false),
    menu = useRef(),
    panel = useRef(),
    { incoming } = useForge();
  const [mobile, setMobile] = useState(
    () => matchMedia("(max-width:900px)").matches,
  );
  useEffect(() => {
    const q = matchMedia("(max-width:900px)"),
      resize = () => {
        setMobile(q.matches);
        setOpen(false);
      };
    q.addEventListener("change", resize);
    return () => q.removeEventListener("change", resize);
  }, []);
  useEffect(() => {
    if (mobile && open) panel.current.querySelector("a")?.focus();
  }, [mobile, open]);
  useEffect(() => {
    window.scrollTo(0, 0);
    if (mobile) setOpen(false);
  }, [page, mobile]);
  const unread = (data?.notifications || incoming || []).filter(
    (x) => !x.readAt,
  ).length;
  return (
    <div
      id="workspacePage"
      className={"workspace-view " + (open ? "sidebar-open" : "")}
      onKeyDown={(e) => {
        if (e.key === "Escape" && mobile) {
          setOpen(false);
          menu.current.focus();
        }
      }}
    >
      {mobile && open && (
        <button
          className="shade"
          aria-label="Dismiss navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        className="workspace-sidebar"
        ref={panel}
        inert={mobile && !open ? "" : undefined}
        onClick={(e) => {
          if (mobile && e.target.closest("a")) setOpen(false);
        }}
      >
        <Logo />
        <div className="sidebar-label">
          {role === "customer" ? "MEMBER" : role.toUpperCase()} WORKSPACE
        </div>
        <nav aria-label="Workspace">
          {links[role].split(" ").map((k) => {
            const Icon = icons[k] || Activity;
            return (
              <NavLink
                key={k}
                className="workspace-nav-link"
                to={"/" + role + "/" + k}
              >
                <Icon />
                {label(k)}
              </NavLink>
            );
          })}
        </nav>
        <div className="workspace-sidebar-bottom">
          <DownloadAppButton />
          <NavLink to="/">Public website</NavLink>
          <span className="sidebar-session">
            <span className="live-dot" />
            {user.name}
          </span>
        </div>
      </aside>
      <div className="workspace-main" inert={mobile && open ? "" : undefined}>
        <header className="workspace-topbar gf-head">
          <div className="workspace-top-left">
            <button
              className="icon-btn"
              ref={menu}
              aria-expanded={mobile ? open : !open}
              aria-label="Toggle workspace menu"
              onClick={() => setOpen(!open)}
            >
              <Menu size={16} />
            </button>
            <div>
              <div className="workspace-crumb">
                {role.toUpperCase()} / GYMFORGE
              </div>
              <strong>{label(page)}</strong>
            </div>
          </div>
          <div className="workspace-header-actions">
            <MotionToggle />
            <NavLink
              to={"/" + role + "/notifications"}
              className="icon-btn"
              aria-label="Notifications"
            >
              <Bell size={16} />
              {unread || null}
            </NavLink>
            <NavLink to={"/" + role + "/profile"} className="workspace-profile">
              <span className="profile-avatar">{user.name[0]}</span>
              <div>
                <strong>{user.name}</strong>
                <small>{role}</small>
              </div>
            </NavLink>
            <button className="icon-btn" aria-label="Sign out" onClick={logout}>
              <LogOut size={17} />
            </button>
          </div>
        </header>
        <div className="workspace-content">{children}</div>
      </div>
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
    Shell = {
      customer: CustomerLayout,
      trainer: TrainerLayout,
      owner: OwnerLayout,
    }[role];
  const query = useQuery({
    queryKey: [user.id, role, month, user.gymId],
    queryFn: ({signal}) => api(role==="customer" ? "dashboard?view=summary" : "dashboard" + (month ? "?month=" + month : ""), "get", undefined, signal),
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
      toast.error(
        e.response?.data?.message || "Request failed. Retry shortly.",
      );
      return null;
    }
  };
  const Legacy =
    role === "customer" &&
    (page !== "dashboard" || user.isDemo) &&
    Object.hasOwn(legacy, page) &&
    legacy[page];
  const Page = { customer: Customer, trainer: Trainer, owner: Owner }[role];
  if (!links[role].split(" ").includes(page))
    return <Navigate replace to={"/" + role + "/dashboard"} />;
  return (
    <Steel role={role}>
      <Forge key={user.id} user={user}>
        <Shell role={role} page={page} data={query.data}>
          <div key={[page, record, mode].join("/")}>
            {query.data && query.isError && <p role="alert">Showing saved data. <button onClick={()=>query.refetch()}>Retry</button></p>}
            {page === "profile" && <PhoneSettings />}
            {page === "notifications" && <ActivityFeed />}
            {Legacy &&
              (page === "workouts" && !user.isDemo ? (
                query.isError?<ErrorState error={query.error} retry={query.refetch}/>:<Workouts overview={query.data} />
              ) : (
                <div className="legacy gf gf-body">
                  <Legacy />
                </div>
              ))}
            {(!Legacy || page === "dashboard" || page === "profile") &&
              !user.isDemo && (
                <div>
                  {query.isError && query.error.response?.status === 403 ? (
                    <ErrorState error={query.error} retry={query.refetch} />
                  ) : query.data ? (
                    <div className="workspace-ready">
                      {page === "dashboard" && (
                        <Dashboard user={user} data={query.data} />
                      )}
                      {!(
                        (role !== "customer" && page === "notifications") ||
                        (role === "owner" && page === "profile")
                      ) && (
                        <div className="legacy gf gf-body">
                          <div className="gf-content">
                            <Page
                              {...{
                                user,
                                page,
                                record,
                                mode,
                                save,
                                data: query.data,
                                setMonth,
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  ) : query.isError ? (
                    <ErrorState error={query.error} retry={query.refetch} />
                  ) : (
                    <SkeletonLoader />
                  )}
                </div>
              )}
          </div>
        </Shell>
      </Forge>
    </Steel>
  );
}
