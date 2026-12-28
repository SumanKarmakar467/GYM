import Brand from "./Brand";
import HeroScene from "./three/HeroScene";
import { Eye, EyeOff } from "lucide-react";
import "../styles/auth.css";
export function Field({ label, reveal, toggle, type = "text", ...props }) {
  return (
    <div className="auth-field">
      <label htmlFor={props.name}>{label}</label>
      <div>
        <input id={props.name} required type={reveal ? "text" : type} {...props} />
        {toggle && (
          <button
            type="button"
            aria-label={reveal ? "Hide password" : "Show password"}
            onClick={() => toggle(!reveal)}
          >
            {reveal ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
    </div>
  );
}
export default function AuthShell({ title, children, google, busy, footer }) {
  return (
    <main className="forge-auth">
      <aside>
        <Brand />
        <HeroScene plates />
        <div>
          <span className="kicker">GymForge Training</span>
          <p>
            Built one rep
            <br />
            at a time<span>.</span>
          </p>
        </div>
      </aside>
      <section>
        <div>
          <Brand />
          <h1>{title}</h1>
          {children}
          {google && (
            <>
              <div className="auth-or">or</div>
              <button
                type="button"
                className="line-btn"
                onFocus={() => import("../lib/firebase")}
                onPointerEnter={() => import("../lib/firebase")}
                disabled={busy}
                onClick={google}
              >
                <b>G</b> Continue with Google
              </button>
            </>
          )}
          <footer>{footer}</footer>
        </div>
      </section>
    </main>
  );
}
