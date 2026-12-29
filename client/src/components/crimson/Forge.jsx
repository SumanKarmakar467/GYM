import {reply} from "./stream";
import { createContext, useContext, useRef, useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import api from "../../api/api";
export const actions = {
  owner: {
    fees: "Fees reminder",
    renewal: "Renewal",
    due: "Due payment",
    fine: "Fine notice",
  },
  trainer: {
    attendance: "Gym attendance",
    task: "Assign task",
    salary: "Salary message",
    increment: "Increment request",
  },
  customer: {},
};
const ForgeContext = createContext(null);
export const useForge = () => useContext(ForgeContext);
export function PhoneSettings() {
  const { contact, enabled, send, refresh, user } = useForge(),
    [code, set] = useState(false),
    [busy, wait] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.target));
    wait(true);
    try {
      const r = await send("contact", { ...fields, consent: true });
      toast.success(r.status);
      set(!code);
      refresh();
    } catch (err) {
      toast.error(err.response?.data?.message || "Verification failed.");
    } finally {
      wait(false);
    }
  }
  return (
    <section className="workspace-card">
      <h2>{user.name} · Mobile notifications</h2>
      <p>
        {contact?.masked} · {contact?.status}
      </p>
      <form className="log-fields" onSubmit={submit}>
        <label>
          Mobile number (+91)
          <input type="tel" name="mobile" pattern="[6-9][0-9]{9}" required />
        </label>
        {code && (
          <label>
            Verification code
            <input name="code" required autoComplete="one-time-code" />
          </label>
        )}
        <label>
          <input type="checkbox" required /> I agree to receive gym alerts by
          SMS.
        </label>
        <button className="btn primary" disabled={busy || !enabled}>
          {code ? "Verify" : "Request verification code"}
        </button>
        {!enabled && <p>SMS verification is not configured.</p>}
      </form>
      <button
        className="guide-btn"
        onClick={async () => {
          try {
            await send("contact", { optOut: true });
            refresh();
          } catch {
            toast.error("Could not opt out.");
          }
        }}
      >
        Opt out of SMS
      </button>
    </section>
  );
}
export function ActivityFeed() {
  const { history, incoming, read } = useForge();
  return (
    <section className="workspace-card">
      <h2>Message activity</h2>
      {incoming.some((x) => !x.readAt) && (
        <button className="guide-btn" onClick={read}>
          Mark all read
        </button>
      )}
      {incoming.map((r) => (
        <p key={r._id}>{r.message}</p>
      ))}
      {!history.length && !incoming.length && <p>No message activity yet.</p>}
      {history.map((r) => (
        <p key={r._id}>
          {new Date(r.createdAt).toLocaleString()} · {r.action} ·{" "}
          {r.destination} · {r.status}
        </p>
      ))}
    </section>
  );
}
export default function Forge({ user, children }) {
  const dialog = useRef(),
    scroll = useRef(),
    controller = useRef(),
    client = useQueryClient(),
    role = user.role,
    path = "/" + role + "/forge",
    q = useQuery({
      queryKey: [user.id, user.gymId, role, "forge"],
      queryFn: async ({signal}) => (await api.get(path,{signal})).data,
      enabled: !user.isDemo,
      refetchInterval: 60000,
      retry: false,
    });
  const [partial, setPartial] = useState("");
  const [msgs, update] = useState([]),
    [text, type] = useState(""),
    [draft, set] = useState(null),
    [busy, wait] = useState(false);
  const send = async (k, data, signal) =>
    (await api.post(path + "/" + k, data, { signal, timeout: 30000 })).data;
  const say = (message, from = false) =>
    update((old) => [...old.slice(-40), { message, from }]);
  const refresh = () => client.invalidateQueries();
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [msgs, busy, partial]);
  async function run(fn) {
    if (busy) return;
    wait(true);
    controller.current = new AbortController();
    try {
      await fn(controller.current.signal);
    } catch (e) {
      if (!controller.current.signal.aborted)
        say(e.response?.data?.message || "Request failed. Please retry.");
    } finally {
      wait(false);
    }
  }
  function open(action, id) {
    if (!dialog.current.open) dialog.current.showModal();
    if (action) set(null);
    if (action)
      run(async (signal) => {
        const d = await send("draft", { action }, signal);
        if (signal.aborted) return;
        set({ ...d, selected: id || "all", task: "" });
      });
  }
  function ask(question) {
    if (!question.trim()) return;
    type("");
    say(question, true);
    const action = Object.keys(actions[role])
      .reverse()
      .find((k) =>
        new RegExp(
          {
            attendance: "attend|come to|gym today",
            task: "task|assign",
            due: "due|overdue",
            renewal: "renew",
            fees: "fee",
            increment: "increment|raise",
          }[k] || k,
          "i",
        ).test(question),
      );
    if (action) return open(action);
    run(async (signal) => {
      try {
        const answer=await reply(path,question,signal,setPartial);
        if(!signal.aborted)say(answer);
      } finally {setPartial("")}
    });
  }
  const ids =
    draft?.recipients
      .filter(
        (r) =>
          r.eligible && (draft.selected === "all" || draft.selected === r.id),
      )
      .map((r) => r.id) || [];
  function confirm() {
    run(async () => {
      const { results } = await send("confirm", {
        key: draft.key,
        proof: draft.proof,
        action: draft.action,
        task: draft.task,
        ids,
        message: draft.message,
        confirm: true,
        retry: draft.retry,
      });
      say("SMS status · " + results.join(", "));
      set(results.includes("failed") ? { ...draft, retry: true } : null);
      refresh();
    });
  }
  const close = () => {
    controller.current?.abort();
    set(null);
    dialog.current.close();
  };
  return (
    <ForgeContext.Provider
      value={{
        user,
        open,
        send,
        refresh,
        ...q.data,
        history: q.data?.log || [],
        incoming: q.data?.incoming || [],
        read: () =>
          api
            .patch(path + "/read")
            .then(refresh)
            .catch(() => toast.error("Could not mark read")),
      }}
    >
      {children}
      <button
        className="assistant-fab"
        aria-label="Open GymForge assistant"
        onClick={() => open()}
      >
        <span className="assistant-spark">✦</span>
        <span>Forge Assistant</span>
      </button>
      <dialog
        ref={dialog}
        className="chat-dialog"
        aria-labelledby="chatTitle"
        onCancel={close}
      >
        <div className="chat-header">
          <div className="assistant-avatar">✦</div>
          <div>
            <h2 id="chatTitle">Forge Assistant</h2>
            <span>{role} workspace</span>
          </div>
          <button
            className="icon-btn"
            aria-label="Close assistant"
            onClick={close}
          >
            ×
          </button>
        </div>
        <div className="chat-messages" ref={scroll} aria-live="polite">
          <div className="chat-bubble">
            {q.isError
              ? "Assistant unavailable."
              : q.data?.chat
                ? "How can I help?"
                : "AI chat is not configured."}{" "}
            {role !== "customer" && "Choose a shortcut to review a draft."}
          </div>
          {msgs.map((m, i) => (
            <div key={i} className={"chat-bubble " + (m.from ? "user" : "")}>
              {m.message}
            </div>
          ))}
          {busy && <div className="chat-bubble">{partial || "Working..."} {partial && <button onClick={()=>controller.current?.abort()}>Stop</button>}</div>}
        </div>
        {draft ? (
          <div className="chat-draft-card">
            <h3>{actions[role][draft.action]}</h3>
            <label>
              Mobile recipients
              <select
                disabled={draft.retry}
                value={draft.selected}
                onChange={(e) => set({ ...draft, selected: e.target.value })}
              >
                <option value="all">
                  All eligible (
                  {draft.recipients.filter((r) => r.eligible).length})
                </option>
                {draft.recipients.map((r) => (
                  <option key={r.id} value={r.id} disabled={!r.eligible}>
                    {r.name} · {r.masked}
                    {!r.eligible ? " · unavailable" : ""}
                  </option>
                ))}
              </select>
            </label>
            {draft.action === "task" && (
              <label>
                Today’s task
                <input
                  maxLength={120}
                  disabled={draft.retry}
                  value={draft.task}
                  onChange={(e) => set({ ...draft, task: e.target.value })}
                />
              </label>
            )}
            <label>
              SMS draft
              <textarea
                disabled={draft.retry}
                rows={3}
                maxLength={480}
                value={draft.message}
                onChange={(e) => set({ ...draft, message: e.target.value })}
              />
            </label>
            <p>
              {draft.enabled
                ? "Confirming also creates an in-app notice."
                : "Preview only. SMS provider is disabled."}{" "}
              {ids.length} eligible recipients.
            </p>
            <div className="draft-actions">
              <button className="btn secondary" onClick={() => set(null)}>
                Cancel
              </button>
              <button
                className="btn primary"
                disabled={
                  busy ||
                  !draft.enabled ||
                  !ids.length ||
                  ids.length > 50 ||
                  !draft.message.trim() ||
                  (draft.action === "task" && !draft.task.trim())
                }
                onClick={confirm}
              >
                {draft.retry ? "Retry failed" : "Confirm and send"}
              </button>
            </div>
          </div>
        ) : (
          <div className="chat-quick">
            {Object.entries(actions[role]).map(([k, v]) => (
              <button key={k} disabled={busy} onClick={() => open(k)}>
                {v}
              </button>
            ))}
            {role === "customer" &&
              ["Today’s workout", "Protein options", "My progress"].map((v) => (
                <button
                  key={v}
                  disabled={!q.data?.chat || busy}
                  onClick={() => ask(v)}
                >
                  {v}
                </button>
              ))}
          </div>
        )}
        <form
          className="chat-form"
          onSubmit={(e) => {
            e.preventDefault();
            ask(text);
          }}
        >
          <input
            placeholder="Ask or request a task..."
            aria-label="Ask Forge Assistant"
            required
            disabled={busy || !!draft || (role === "customer" && !q.data?.chat)}
            value={text}
            onChange={(e) => type(e.target.value)}
          />
          <button
            className="btn primary"
            disabled={busy || !!draft || (role === "customer" && !q.data?.chat)}
          >
            ↑
          </button>
        </form>
        <div className="chat-footer">Review all details before confirming.</div>
      </dialog>
    </ForgeContext.Provider>
  );
}
