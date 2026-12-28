import { Link } from "react-router-dom";
import { useForge, actions } from "./Forge";
export function Heading({ tag, title, copy, children }) {
  return (
    <div className="workspace-heading">
      <div>
        <div className="eyebrow">
          <span className="mini-line" />
          {tag}
        </div>
        <h1>{title}</h1>
        <p>{copy}</p>
      </div>
      <div className="workspace-heading-actions">{children}</div>
    </div>
  );
}
export function Card({ title, children }) {
  return (
    <section className="workspace-card">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
function Row({ name, detail, children }) {
  return (
    <div className="workspace-list-item">
      <div>
        <strong>{name}</strong>
        <small>{detail}</small>
      </div>
      {children}
    </div>
  );
}
export default function Dashboard({ user, data: d }) {
  const { open, history, contact, staff } = useForge(),
    role = user.role,
    member = role === "customer",
    owner = role === "owner",
    p = d.profile || {},
    customers = d.customers || [],
    sessions = d.schedule?.filter((x) => x.date === d.today) || [];
  const plan =
    d.plans?.find(
      (x) =>
        x.source === "trainer" &&
        x.effectiveFrom <= d.today &&
        x.endDate > d.today &&
        x.status === "active",
    ) || d.plans?.find((x) => x.source !== "trainer" && x.status === "active");
  const index =
    (Date.parse(d.today) - Date.parse(plan?.effectiveFrom)) / 86400000;
  const day = plan?.weeks?.[Math.floor(index / 7)]?.days[index % 7];
  const latest = new Map();
  for (const l of d.logs || []) {
    const key = l.workoutPlanId + "/" + l.exerciseId;
    if (!latest.has(key)) latest.set(key, l.completed);
  }
  const metrics = member
    ? [
        [
          "Exercises completed",
          [...latest.values()].filter(Boolean).length,
          "Across your plans",
          "✓",
        ],
        ["Training goal", p.goal || "Unset", "Your selected physique", "◎"],
        [
          "Plan duration",
          p.durationMonths
            ? p.durationMonths + " months"
            : plan?.durationLabel || "Unset",
          "Selected in onboarding",
          "◷",
        ],
      ]
    : [
        [
          owner ? "Members" : "Assigned members",
          customers.length,
          "Member directory",
          "◉",
        ],
        owner
          ? [
              "Payment reminders",
              new Set(
                d.invoices
                  .filter((i) => i.outstanding > 0)
                  .map((i) => i.customerId),
              ).size,
              "Outstanding accounts",
              "₹",
            ]
          : ["Today’s sessions", sessions.length, "Training schedule", "◷"],
        ["Messages", history.length, "Recent activity", "✦"],
      ];
  return (
    <>
      <Heading
        tag={(member ? "MEMBER" : role.toUpperCase()) + " WORKSPACE"}
        title={
          member
            ? "Welcome, " + user.name.split(" ")[0] + "."
            : owner
              ? "Gym overview"
              : "Coach dashboard"
        }
        copy={
          member
            ? "Your training, membership and progress in one place."
            : owner
              ? "Manage memberships, fees, staff and mobile notifications."
              : "Organize your members, today’s tasks and messages to the owner."
        }
      >
        {member ? (
          <Link className="btn primary" to="/customer/workouts">
            Open workouts
          </Link>
        ) : (
          <button className="btn primary" onClick={() => open()}>
            {owner ? "Compose notification" : "Ask Forge"}
          </button>
        )}
      </Heading>
      <div className="workspace-grid">
        {metrics.map(([name, value, detail, symbol]) => (
          <div key={name} className="workspace-card metric-card">
            <div className="metric-label">
              <span>{name}</span>
              <span className="metric-symbol">{symbol}</span>
            </div>
            <strong>{value}</strong>
            <small>{detail}</small>
          </div>
        ))}
      </div>
      <div className="workspace-two">
        {member ? (
          <>
            <Card title="Your next workout">
              <Row
                name={day?.focus || "No session scheduled"}
                detail={
                  d.today + " · " + (day?.exercises.length || 0) + " exercises"
                }
              >
                <Link className="guide-btn" to="/customer/workouts">
                  View guide
                </Link>
              </Row>
              <div className="workspace-divider" />
              <p>
                Preview movements, log your completed sets and keep your
                training plan organized.
              </p>
            </Card>
            <Card title="Your personal setup">
              <Row name="Workout place" detail={p.environment} />
              <Row name="Avatar" detail={p.guideAvatar || p.gender} />
              <Row
                name="Mobile notifications"
                detail={contact?.status || "Not configured"}
              />
              <Link className="btn secondary workspace-button" to="/onboarding">
                Edit onboarding
              </Link>
            </Card>
          </>
        ) : (
          <>
            {owner ? (
              <Card title="Member and membership status">
                <div className="table-wrap">
                  <table className="workspace-table">
                    <thead>
                      <tr>
                        {[
                          "Member",
                          "Mobile number",
                          "Plan",
                          "Status",
                          "Action",
                        ].map((h) => (
                          <th key={h}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {customers.map((x) => {
                        const term =
                          d.memberships.find(
                            (m) =>
                              m.customerId === x._id && m.status === "active",
                          ) ||
                          d.memberships.find((m) => m.customerId === x._id);
                        return (
                          <tr key={x._id}>
                            <td>{x.name}</td>
                            <td>{x.masked || "Unavailable"}</td>
                            <td>{term?.planName || "None"}</td>
                            <td>{term?.status || x.accountStatus}</td>
                            <td>
                              <button
                                className="guide-btn"
                                onClick={() => open("fees", x._id)}
                              >
                                Fees reminder
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {!customers.length && <p>No members yet.</p>}
              </Card>
            ) : (
              <Card title="Today’s training schedule">
                {sessions.map((s) => (
                  <Row
                    key={s.plan}
                    name={customers.find((x) => x._id === s.userId)?.name}
                    detail={s.done + " / " + s.total + " complete"}
                  />
                ))}
                {!sessions.length && <p>No shared sessions today.</p>}
              </Card>
            )}
            <Card
              title={owner ? "Notification shortcuts" : "Assistant shortcuts"}
            >
              {owner && (
                <p>
                  Prepare an SMS draft using registered customer mobile numbers.
                </p>
              )}
              <div className="action-grid">
                {Object.entries(actions[role]).map(([key, label]) => (
                  <button
                    key={key}
                    className="action-tile"
                    onClick={() => open(key)}
                  >
                    <strong>{label}</strong>
                    <span>
                      {
                        {
                          fees: "Send a membership fee reminder",
                          renewal: "Remind members to renew",
                          due: "Notify overdue members",
                          fine: "Notify members with a fine",
                          attendance: "Remind members to attend today",
                          task: "Message a member's training task",
                          salary: "Ask owner about salary",
                          increment: "Draft a pay review request",
                        }[key]
                      }
                    </span>
                  </button>
                ))}
              </div>
              {!!staff?.length && (
                <p>
                  {owner ? "Owner and trainer contact" : "Staff contact"}:{" "}
                  {[...new Set(staff)].join(" / ")}
                </p>
              )}
            </Card>
          </>
        )}{" "}
      </div>
    </>
  );
}
