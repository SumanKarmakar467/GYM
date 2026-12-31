import DownloadAppButton from "../DownloadAppButton";
import { House, Info, Users, ListChecks, Menu, X } from "lucide-react";
import {
  useState,
  useLayoutEffect, useEffect,
  useRef,
  createContext,
  useContext,
} from "react";
import { Link, useLocation } from "react-router-dom";
import { createScene } from "./scene";
import world from "./world";
import "./style.css";
import "../mobile/mobile.css";
const useBrowserLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;
const Motion = createContext(null);
export const useMotion = () => useContext(Motion);
export function Icon({ role }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {
        {
          owner: (
            <>
              <rect x="4" y="8" width="16" height="12" rx="2" />
              <path d="M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M4 13h16M10 13v2h4v-2" />
            </>
          ),
          customer: (
            <>
              <circle cx="12" cy="7" r="3" />
              <path d="M5 20v-2a7 7 0 0 1 14 0v2M8 20h8" />
            </>
          ),
          trainer: (
            <>
              <path d="M3 10v4m3-7v10m12-10v10m3-7v4M6 12h12M3 12h3m12 0h3" />
            </>
          ),
        }[role]
      }
    </svg>
  );
}
function Header() {
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const navigation = useRef(null);
  useEffect(() => {
    if (!open) return;
    navigation.current.querySelector("a").focus();
    const closeOutside = (event) => {
      if (!navigation.current.contains(event.target) && !trigger.current.contains(event.target))
        setOpen(false);
    };
    const escape = (event) => {
      if (navigation.current.querySelector("dialog[open]")) return;
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current.focus();
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const { pathname, hash } = useLocation();
  const active = pathname === "/" ? hash.slice(1) || "home" : "";
  const signingIn = pathname === "/login";
  return (
    <header
      onClick={(e) => {
        if (e.target.closest("a")) setOpen(false);
      }}
      className="site-header"
    >
      <div className="nav-wrap">
        <Link className="brand" to="/#home" aria-label="GymForge home">
          <span className="brand-icon">
            <svg viewBox="0 0 40 40" fill="none">
              <path
                d="M9 11v18M14 7v26M26 7v26M31 11v18M14 20h12"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span>
            GYM<span className="brand-accent">FORGE</span>
            <small>GYM PLATFORM</small>
          </span>
        </Link>
        <nav
          ref={navigation}
          id="site-navigation"
          aria-label="Main navigation"
          className={open ? "main-nav open" : "main-nav"}
        >
          <Link
            to="/#home"
            data-nav="home"
            className={active === "home" ? "active" : ""}
          >
            <House aria-hidden="true" /> Home
          </Link>
          <Link
            to="/#about"
            data-nav="about"
            className={active === "about" ? "active" : ""}
          >
            <Info aria-hidden="true" /> About
          </Link>
          <Link
            to="/#roles"
            data-nav="roles"
            className={active === "roles" ? "active" : ""}
          >
            <Users aria-hidden="true" /> For you
          </Link>
          <Link
            to="/#how"
            data-nav="how"
            className={active === "how" ? "active" : ""}
          >
            <ListChecks aria-hidden="true" /> How it works
          </Link>
          <div className="mobile-actions">
            <DownloadAppButton />
            <Link className="btn primary" to={signingIn ? "/login" : "/register"}>
              {signingIn ? "Choose login role" : "Create account"}
            </Link>
          </div>
        </nav>
        <div className="nav-actions">
          <DownloadAppButton />
          <Link className="nav-login" to={signingIn ? "/register" : "/login"}>
            {signingIn ? "Sign up" : "Log in"}
          </Link>
          <Link className="btn primary nav-join" to={signingIn ? "/login" : "/register"}>
            {signingIn ? "Log in" : "Join now"}
          </Link>
          <button
            id="mobileMenu"
            ref={trigger}
            aria-controls="site-navigation"
            className="mobile-menu"
            aria-label="Toggle navigation"
            aria-expanded={open}
            onClick={(event) => {
              const box = event.currentTarget.getBoundingClientRect();
              const left = event.currentTarget.closest("header").getBoundingClientRect().left;
              navigation.current.style.transformOrigin = (box.left + box.width / 2 - left) + "px 0";
              setOpen(!open);
            }}
          >
            {open ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>
    </header>
  );
}
export function MotionButton({ fixed = false }) {
  const { paused, toggle } = useMotion();
  return (
    <button
      type="button"
      id={fixed ? "terrainMotion" : "motionButton"}
      className={fixed ? "motion-button terrain-motion" : "motion-button"}
      aria-label={paused ? "Play animations" : "Pause animations"}
      onClick={toggle}
    >
      {paused ? "▶" : "Ⅱ"}
    </button>
  );
}
export default function PublicShell({ children, effects }) {
  const root = useRef(null),
    scene = useRef(null);
  const [paused, setPaused] = useState(
    () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useBrowserLayout(() => {
    document.getElementById("public-preview")?.remove();
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPaused(media.matches);
    media.addEventListener("change", sync);
    const scope = createScene(root.current, media.matches);
    scene.current = scope;
    window.scrollTo({ top: 0, behavior: "instant" });
    if (effects) effects(scope);
    else world(scope);
    return () => {
      media.removeEventListener("change", sync);
      scope.dispose();
    };
  }, [effects]);
  useBrowserLayout(() => {
    scene.current.paused = paused;
    root.current.classList.toggle("motion-paused", paused);
    root.current.dispatchEvent(new Event("gym:motion"));
  }, [paused]);
  return (
    <Motion.Provider value={{ paused, toggle: () => setPaused((v) => !v) }}>
      <div ref={root} className="crimson" data-theme="crimson">
        {effects ? (
          <div id="topographyLayer" aria-hidden="true" data-renderer="fallback">
            <canvas id="topographyFallback" />
            <canvas id="topographyCanvas" />
          </div>
        ) : (
          <canvas id="worldCanvas" aria-hidden="true" />
        )}
        <Header />
        <main>{children}</main>
        {effects && <MotionButton fixed />}
      </div>
    </Motion.Provider>
  );
}
