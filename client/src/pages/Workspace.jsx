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
  Sparkles, Ellipsis,
  X,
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
import Overview, {Progress, Calendar, Settings as MobileSettings, Revenue} from "../components/mobile/Overview";
import useMobile from "../hooks/useMobile";
const Customer = lazy(() => import("./customer/Customer"));
const Trainer = lazy(() => import("./trainer/Trainer"));
const Owner = lazy(() => import("./owner/Owner"));
const links = {
  customer:
    "dashboard schedule workouts steps progress goals todos diet workout-history trainer membership payments attendance notifications wallpaper profile",
  trainer:
    "dashboard customers workouts schedule progress notifications profile",
  owner:
    "dashboard more customers trainers payments trainer-assignments membership-plans memberships due-fees attendance reports notifications profile settings",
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
  more: Ellipsis, schedule: CalendarDays,
  payments: Wallet,
  reports: ChartColumn,
  settings: Settings,
  notifications: Bell,
};
const shortcuts = {
  customer: ["dashboard", "workouts", "schedule", "progress", "profile"],
  trainer: ["dashboard", "customers", "schedule", "workouts", "profile"],
  owner: ["dashboard", "customers", "trainers", "payments", "more"],
};
const titles = { dashboard: "Home", customers: "Members", payments:"Revenue" };
const coachTitles = {dashboard:"Home",customers:"Clients",schedule:"Sessions",workouts:"Plans"};
function Layout({ role, page, children, data }) {
  const { user, logout } = useAuth(),
    [open, setOpen] = useState(false),
    menu = useRef(),
    panel = useRef(),
    { incoming, open: openAssistant } = useForge();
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
    if (!mobile || !open) return;
    panel.current.querySelector("button")?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [mobile, open]);
  function dismiss() {
    setOpen(false);
    requestAnimationFrame(() => menu.current?.focus());
  }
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
        if (e.key === "Escape" && mobile && open && !e.target.closest("dialog")) dismiss();
      }}
    >
      {mobile && open && (
        <button
          className="shade"
          aria-label="Dismiss navigation"
          onClick={dismiss}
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
        {mobile && <button type="button" className="icon-btn drawer-close" aria-label="Close navigation" onClick={dismiss}><X size={19} /></button>}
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
          {mobile && <button className="drawer-logout" onClick={logout}><LogOut size={17} /> Sign out</button>}
          {mobile && <MotionToggle />}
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
              <Menu size={20} />
            </button>
            <div>
              <div className="workspace-crumb">
                {mobile&&role==="customer"?"MEMBER":role.toUpperCase()} / GYMFORGE
              </div>
              <strong>{mobile ? (role==="trainer"?coachTitles:titles)[page] || label(page) : label(page)}</strong>
            </div>
          </div>
          <div className="workspace-header-actions">
            {mobile && <button className="icon-btn" onClick={()=>openAssistant()} aria-label="Open GymForge assistant"><Sparkles size={18}/></button>}
            {!mobile && <MotionToggle />}
            <NavLink
              to={"/" + role + "/notifications"}
              className="icon-btn"
              aria-label="Notifications"
            >
              <Bell size={19} />
              {unread > 0 && <span className="notification-count">{unread > 99 ? "99+" : unread}</span>}
            </NavLink>
            <NavLink to={"/" + role + "/profile"} className="workspace-profile">
              <span className="profile-avatar">{user.name[0]}</span>
              <div>
                <strong>{user.name}</strong>
                <small>{role}</small>
              </div>
            </NavLink>
            {!mobile && <button className="icon-btn" aria-label="Sign out" onClick={logout}>
              <LogOut size={17} />
            </button>}
          </div>
        </header>
        <div className="workspace-content">{children}</div>
        {mobile && (
          <nav className="workspace-dock" style={{"--tab":shortcuts[role].indexOf(page)}} aria-label="Quick navigation">
            {shortcuts[role].map((key) => {
              const Icon = icons[key];
              return (
                <NavLink key={key} to={"/" + role + "/" + key}>
                  <Icon size={20} aria-hidden="true" />
                  {(role==="trainer"?coachTitles:titles)[key] || label(key)}
                </NavLink>
              );
            })}

          </nav>
        )}
      </div>
    </div>
  );
}
const CustomerLayout = Layout,
  TrainerLayout = Layout,
  OwnerLayout = Layout;
export default function Workspace({ role, legacy }) {
  const mobile = useMobile();
  const { user, logout } = useAuth(),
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
  const overview = page === "dashboard" && mobile;
  const dedicated = overview || page === "more" || (role === "customer" && page === "schedule");
  const Page = { customer: Customer, trainer: Trainer, owner: Owner }[role];
  if (!links[role].split(" ").includes(page))
    return <Navigate replace to={"/" + role + "/dashboard"} />;
  return (
    <Steel role={role}>
      <Forge key={user.id} user={user}>
        <Shell role={role} page={page} data={query.data}>
          <div key={[page, record, mode].join("/")}>
            {query.data && query.isError && <p role="alert">Showing saved data. <button onClick={()=>query.refetch()}>Retry</button></p>}
            {mobile && page==="profile" && <MobileSettings role={role} logout={logout}/>}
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
                      {mobile&&role==="customer"&&page==="progress"&&<Progress data={query.data}/>}
                      {overview && <Overview data={query.data} user={user} setMonth={setMonth}/>}
                      {page==="more" && <MobileSettings role={role} logout={logout}/>}
                      {page==="schedule" && (mobile || role==="customer") && <Calendar key={query.data.today} data={query.data}/>}
                      {mobile && role==="owner" && page==="payments" && <Revenue data={query.data} setMonth={setMonth}/>}
                      {page === "dashboard" && !mobile && (
                        <Dashboard user={user} data={query.data} />
                      )}
                      {!dedicated && !(
                        (role !== "customer" && page === "notifications") ||
                        (role === "owner" && page === "profile")
                      ) && (
                        <div className="legacy gf gf-body">
                          <div className="gf-content">
                            <Page
                              {...{
                                mobile, user,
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
