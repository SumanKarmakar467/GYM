import { useEffect, useLayoutEffect } from "react";
const useBrowserLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;
import { Link, useLocation } from "react-router-dom";
import PublicShell, {
  Icon,
  MotionButton,
  useMotion,
} from "../components/crimson/PublicShell";
import silk from "../components/crimson/silk";
import dither from "../components/crimson/dither-veil";
import terrain from "../components/crimson/topography";
function effects(scope) {
  silk(scope);
  dither(scope);
  terrain(scope);
}
function DitherVeilAthlete() {
  return (
    <div
      className="hero-art dither-hero"
      id="heroArt"
      aria-label="Dither Veil interactive athlete"
    >
      <div className="art-glow"></div>
      <div className="orbit orbit-a"></div>
      <div className="orbit orbit-b"></div>
      <div className="orbit orbit-c"></div>
      <div className="dither-fallback" aria-hidden="true"></div>
      <canvas
        id="heroCanvas"
        aria-label="An athlete revealed through moving dither particles"
      ></canvas>
    </div>
  );
}
function SilkHero() {
  return (
    <section id="home" className="silk-chapter">
      <div className="silk-stage" id="silkStage">
        <section className="silk-next" id="about" aria-label="About GymForge">
          <div className="chapter-atmosphere"></div>
          <div className="chapter-inner next-layout">
            <div className="next-copy">
              <div className="eyebrow">
                <span className="mini-line"></span> MORE THAN A MEMBERSHIP
              </div>
              <h2>
                Every rep.
                <br />
                Every role.
                <br />
                <em>Connected.</em>
              </h2>
              <p>
                A better way to keep trainers, gym members and management in
                sync. From the first workout to the daily operations behind the
                scenes, everything has a place.
              </p>
              <Link className="btn secondary large" to="/#roles">
                Find your experience
              </Link>
            </div>
            <DitherVeilAthlete />
          </div>
        </section>
        <section
          className="silk-front"
          id="silkFront"
          aria-label="The connected gym"
        >
          <div className="silk-photo" aria-hidden="true"></div>
          <canvas
            id="silkCanvas"
            aria-label="Interactive flowing gym photograph"
          ></canvas>
          <div className="silk-scrim"></div>
          <div className="chapter-inner front-layout">
            <div className="hero-copy silk-copy">
              <div className="eyebrow">
                <span className="mini-line"></span> ALL YOUR FITNESS. ONE PLACE.
              </div>
              <h1>
                <span className="mobile-copy">Build Strength.<br/><em>Stay Consistent.</em></span><span className="wide-copy">TRAIN
                <br />
                SMARTER.
                <br />
                <em>RUN STRONGER.</em></span>
              </h1>
              <p>
                <span className="mobile-copy">Your gym, workouts and fitness journey. All in one place.</span><span className="wide-copy">The connected gym experience for members, trainers and owners.
                Manage your fitness journey, coach with clarity and keep your
                gym moving.</span>
              </p>
              <div className="hero-actions">
                <Link className="btn primary large" to="/register">
                  Start your journey
                </Link>
                <Link className="btn secondary large mobile-copy" to="/login">Log in</Link>
                <Link className="btn secondary large wide-copy" to="/#roles">
                  Explore platform
                </Link>
              </div>
              <div className="hero-note">
                <span></span> Built for every role in your gym.
              </div>
            </div>
          </div>
          <div className="silk-image-label">
            <span className="mini-line"></span> THE CONNECTED GYM
          </div>

        </section>
        <canvas id="silkEdge" aria-hidden="true"></canvas>
        <div className="chapter-controls">
          <MotionButton />
        </div>
      </div>
    </section>
  );
}
function Roles() {
  return (
    <section id="roles" className="section roles-section">
      <div className="section-inner">
        <div className="section-heading">
          <div>
            <div className="eyebrow">
              <span className="mini-line"></span> YOUR ROLE. YOUR EXPERIENCE.
            </div>
            <h2>
              Three roles.
              <br />
              <em>One powerful platform.</em>
            </h2>
          </div>
          <p>
            Whatever your place in the gym, there is a dedicated space for you.
          </p>
        </div>
        <div className="role-grid">
          <article className="role-card owner">
            <div className="role-top">
              <div className="role-icon" data-icon="owner">
                <Icon role="owner" />
              </div>
              <span>OWNER</span>
            </div>
            <h3>Run your gym.</h3>
            <p>Keep your members, trainers and daily operations organized.</p>
            <ul>
              <li>Member and trainer management</li>
              <li>Membership and activity overview</li>
              <li>A dedicated owner workspace</li>
            </ul>
            <Link to="/login#owner" className="role-link">
              Owner login{" "}
            </Link>
          </article>
          <article className="role-card customer">
            <div className="role-top">
              <div className="role-icon" data-icon="customer">
                <Icon role="customer" />
              </div>
              <span>CUSTOMER</span>
            </div>
            <h3>Own your journey.</h3>
            <p>
              Stay focused on your training with an experience built around you.
            </p>
            <ul>
              <li>Personal workout experience</li>
              <li>Track your training goals</li>
              <li>Connect with your trainer</li>
            </ul>
            <Link to="/register" className="role-link">
              Become a member{" "}
            </Link>
          </article>
          <article className="role-card trainer">
            <div className="role-top">
              <div className="role-icon" data-icon="trainer">
                <Icon role="trainer" />
              </div>
              <span>TRAINER</span>
            </div>
            <h3>Coach with focus.</h3>
            <p>Stay connected to your members and their fitness journeys.</p>
            <ul>
              <li>Member-focused coaching</li>
              <li>Organize workout guidance</li>
              <li>Dedicated trainer workspace</li>
            </ul>
            <Link to="/login#trainer" className="role-link">
              Trainer login{" "}
            </Link>
          </article>
        </div>
      </div>
    </section>
  );
}
function HowItWorks() {
  return (
    <section className="section how-section" id="how">
      <div className="section-inner">
        <div className="section-heading">
          <div>
            <div className="eyebrow">
              <span className="mini-line"></span> GET STARTED
            </div>
            <h2>
              From first login
              <br />
              <em>to first rep.</em>
            </h2>
          </div>
          <p>
            Getting into your space is simple, whether you’re here to train,
            coach or manage.
          </p>
        </div>
        <div className="steps">
          <article>
            <div className="step-number">01</div>
            <h3>Choose your role</h3>
            <p>
              Select Owner, Trainer or Customer when signing in. New
              registrations are always customers.
            </p>
          </article>
          <article>
            <div className="step-number">02</div>
            <h3>Access your workspace</h3>
            <p>
              Sign in to your dedicated account. New customers can create their
              own profile.
            </p>
          </article>
          <article>
            <div className="step-number">03</div>
            <h3>Keep moving</h3>
            <p>
              Use the tools designed for your training, coaching or management
              journey.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
function Home() {
  const { key, hash } = useLocation();
  const { paused } = useMotion();
  useBrowserLayout(() => {
    const frame = requestAnimationFrame(() => {
      const id = hash.slice(1) || "home",
        track = document.getElementById("home"),
        stage = document.getElementById("silkStage");
      const behavior = paused ? "instant" : "smooth";
      if (id === "home") window.scrollTo({ top: 0, behavior: "instant" });
      else if (id === "about" && !track.closest(".compact-chapters"))
        window.scrollTo({
          top: track.offsetTop + track.offsetHeight - stage.offsetHeight,
          behavior,
        });
      else document.getElementById(id)?.scrollIntoView({ behavior });
    });
    return () => cancelAnimationFrame(frame);
  }, [key, hash]);
  return (
    <div id="homePage" className="view">
      <SilkHero />
      <Roles />
      <HowItWorks />
      <section className="section cta-section">
        <div className="cta-halo"></div>
        <div className="section-inner cta-inner">
          <div>
            <div className="eyebrow">
              <span className="mini-line"></span> READY WHEN YOU ARE
            </div>
            <h2>
              Make your
              <br />
              <em>next move.</em>
            </h2>
          </div>
          <div>
            <p>
              Start your fitness journey today or log in to your existing gym
              workspace.
            </p>
            <div className="hero-actions">
              <Link className="btn primary large" to="/register">
                Create an account
              </Link>
              <Link className="btn secondary large" to="/login">
                Log in
              </Link>
            </div>
          </div>
        </div>
      </section>
      <footer>
        <div className="section-inner footer-inner">
          <Link className="brand" to="/#home">
            <span className="brand-icon">GF</span>
            <span>
              GYM<span className="brand-accent">FORGE</span>
              <small>GYM PLATFORM</small>
            </span>
          </Link>
          <p>Train smarter. Run stronger.</p>
          <div>
            <Link to="/#home">Home</Link>
            <Link to="/login">Log in</Link>
            <Link to="/register">Sign up</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
export default function LandingPage() {
  return (
    <PublicShell effects={effects}>
      <Home />
    </PublicShell>
  );
}
