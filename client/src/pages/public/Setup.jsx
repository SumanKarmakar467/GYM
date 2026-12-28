import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../api/api";
export default function Setup() {
  const [error, setError] = useState("");
  const go = useNavigate();
  return (
    <main className="mx-auto max-w-md p-8">
      <h1 className="text-3xl">Activate your account</h1>
      <form
        className="grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api.post("/auth/setup", {
              token: location.hash.slice(1),
              password: e.target.password.value,
            });
            go("/login", { replace: true });
          } catch (e) {
            setError(e.response?.data?.message || "Unable to activate. Retry shortly.");
          }
        }}
      >
        <label>
          New password (12 characters minimum)
          <input
            className="block w-full bg-plate p-3"
            type="password"
            name="password"
            autoComplete="new-password"
            minLength={12}
            required
          />
        </label>
        <button className="btn-primary">Set password</button>
        <p role="alert">{error}</p>
      </form>
    </main>
  );
}
