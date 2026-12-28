import JourneyVisual from "../components/three/JourneyVisual";
import { useState, lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  ArrowRight,
  ArrowDown,
  Pause,
  Play,
  Menu,
  X,
  Activity,
  Dumbbell,
  Users,
  Wallet,
  CalendarDays,
  Check,
} from "lucide-react";
import { useReducedMotion } from "framer-motion";
import Brand from "../components/Brand";
import HeroScene from "../components/three/HeroScene";
import DownloadAppButton from "../components/DownloadAppButton";
import Reveal from "../components/Reveal";
import "../styles/landing.css";
const Movement = lazy(() => import("../components/three/Movement"));
const experiences = [
  {
    role: "Members",
    Icon: Dumbbell,
    title: "Know your next set.",
    copy: "Open your session, check the movement, and record the weight you actually lifted. Your history stays with you as the plan changes.",
    features: ["Personal training plans", "Exercise history", "Weight and steps"],
  },
  {
    role: "Trainers",
    Icon: Users,
    title: "Coach between sessions.",
    copy: "Build a training week, see who is ready for a review, and give feedback using the progress your members choose to share.",
    features: ["Weekly workout builder", "Assigned members", "Progress reviews"],
  },
  {
    role: "Owners",
    Icon: Wallet,
    title: "Run the floor and the books.",
    copy: "Follow a membership from the first check-in to the next renewal. Record partial payments and reconcile the day from the same workspace.",
    features: ["Trainer allocation", "Attendance register", "Invoices and reports"],
  },
];
export default function LandingPage() {
  const [menu, setMenu] = useState(false),
    [paused, pause] = useState(false),
    [active, select] = useState(0);
  const [live, setLive] = useState(false);
  const reduced = useReducedMotion();
  const item = experiences[active];
  return (
    <div className="obsidian" id="top">
      <header className="forge-nav wrap">
        <Brand />
        <nav className={menu ? "expanded" : ""} aria-label="Main" onClick={() => setMenu(false)}>
          <a href="#platform">Platform</a>
          <a href="#movement">Movement guide</a>
          <a href="#tracking">Tracking</a>
          <a href="#membership">Memberships</a>
        </nav>
        <div>
          <Link className="nav-login" to="/login">
            Sign in
          </Link>
          <Link className="copper-btn" to="/register">
            Get started <ArrowUpRight size={17} />
          </Link>
          <button className="menu-key" aria-expanded={menu} aria-label="Menu" onClick={() => setMenu(!menu)}>
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main>
        <section className="forge-hero wrap">
          <div className="forge-field field-home" aria-hidden="true" />
          <div className="hero-main">
            <div className="hero-copy">
              <div className="kicker">Training & gym management</div>
              <h1>
                Strength
                <br />
                is <em>forged.</em>
              </h1>
              <p>
                Train with purpose. Track every milestone.
                <br />
                Run your gym with precision.
              </p>
              <div className="hero-links">
                <Link className="copper-btn" to="/register">
                  Start training <ArrowRight size={19} />
                </Link>
                <a className="line-btn" href="#movement">
                  <Activity size={18} /> Movement guide
                </a>
              </div>
            </div>
            <div className="hero-product">
              <HeroScene onLive={setLive} paused={paused} />
              <div className="equipment-label">
                <span>01 / 07</span>
                <i /> Titanium dumbbell
              </div>
            </div>
          </div>
          <div className="hero-bottom">
            <a href="#platform">
              <ArrowDown size={17} />
              Scroll to explore
            </a>
            <div className="ticks" />
            {live && !reduced && (
              <button aria-label={paused ? "Play scene" : "Pause scene"} onClick={() => pause(!paused)}>
                {paused ? <Play size={15} /> : <Pause size={15} />}
              </button>
            )}
          </div>
        </section>
        <section className="forge-section wrap" id="platform">
          <Reveal>
            <div className="kicker">The platform</div>
            <h2>One gym. Three perspectives.</h2>
          </Reveal>
          <div className="role-selector">
            <div>
              {experiences.map(({ role, Icon }, i) => (
                <button key={role} onClick={() => select(i)} aria-pressed={i === active}>
                  <Icon size={21} />
                  {role}
                  <ArrowUpRight size={19} />
                </button>
              ))}
            </div>
            <article key={item.role}>
              <h3>{item.title}</h3>
              <p>{item.copy}</p>
              <ul>
                {item.features.map((f) => (
                  <li key={f}>
                    <Check size={15} />
                    {f}
                  </li>
                ))}
              </ul>
            </article>
          </div>
        </section>
        <section className="forge-section wrap" id="movement">
          <Suspense fallback={<p>Loading movement guide...</p>}>
            <Movement />
          </Suspense>
        </section>
        <section className="forge-section wrap tracking" id="tracking">
          <Reveal>
            <div className="kicker">Activity tracking</div>
            <h2>
              Every rep.
              <br />
              Every step.
            </h2>
            <p>
              Mark sets complete, log daily steps and track your weight over time. Switch between a week and a
              month to see how your routine is changing.
            </p>
            <Link to="/register">
              Build a routine <ArrowRight size={17} />
            </Link>
          </Reveal>
          <JourneyVisual kind="rings" />
        </section>
        <section className="forge-section wrap tracking" id="coaching">
          <JourneyVisual kind="network" />
          <Reveal>
            <div className="kicker">Coaching</div>
            <h2>Every athlete in view.</h2>
            <p>
              Build a plan for each member, review shared progress and leave feedback for their next workout.
            </p>
            <Link to="/login">
              Open coaching workspace <ArrowRight size={17} />
            </Link>
          </Reveal>
        </section>
        <section className="forge-section wrap membership" id="membership">
          <div>
            <div className="kicker">Memberships</div>
            <h2>
              From check-in
              <br />
              to renewal.
            </h2>
            <p>
              Members can see their expiry date and balance. Owners can review attendance, issue receipts and
              export reports.
            </p>
            <Link to="/login">
              <CalendarDays size={17} />
              Open your workspace <ArrowUpRight size={17} />
            </Link>
          </div>
          <JourneyVisual kind="facets" />
        </section>
        <section className="forge-end wrap">
          <h2>Reach the summit.</h2>
          <Link to="/register" className="copper-btn">
            Create an account <ArrowRight size={18} />
          </Link>
        </section>
      </main>
      <footer className="wrap">
        <Brand />
        <a href="#top">Back to top</a>
        <a href="https://github.com/SumanKarmakar467/GYM" rel="noreferrer" target="_blank">
          GitHub
        </a>
        <DownloadAppButton variant="small" />
      </footer>
    </div>
  );
}
