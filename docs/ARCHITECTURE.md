# Architecture

The application keeps React Router, Axios, TanStack Query, Tailwind, Framer Motion, Recharts, React Three Fiber, Firebase and Vite PWA. Lucide supplies workspace icons. Existing pages are reused with a common navigation shell. The API uses Express, Mongoose, bcrypt, Passport, jose and the existing Claude integration.

```text
client/
  public/                manifest assets and legacy cache cleanup
  src/api/               Axios, role clients and native source boundary
  src/components/        route guards, shared controls and 3D viewer
  src/context/           session and query lifecycle
  src/pages/             existing customer pages and Workspace
    public/ customer/ trainer/ owner/
  src/styles/            existing brand and workspace layouts
  tests/
server/
  config/ controllers/ middleware/ routes/
  models/ services/ validators/
  migrations/ scripts/ tests/
docs/
```

## Access matrix

| Capability | Customer | Trainer | Owner |
|---|---|---|---|
| Login, refresh, password | Self | Self | Self |
| Personal diet, todos, AI, wallpaper | Self | None | None |
| Fitness profile, steps, weight, history | Self | Active same-gym assignment with consent | None |
| Trainer-created plans and feedback | Read assigned, complete exercises | Own coaching records for assigned customers | None |
| Gym accounts and assignments | Own trainer summary | Assigned names | Own gym |
| Invoices, payments | Own summary | None | Own gym, record and reverse |
| Attendance | Own | Assigned with consent | Own gym, check in and out |
| Reports and audit | None | None | Own gym |

An owner must match both User.gymId and Gym.ownerId. A trainer needs an active assignment and an active customer. Customer preferences default to private. Shared fitness history follows the active assignment. Trainer-authored drafts stay private. The API never trusts client role declarations.

## Persistence

Existing model files remain. New related schemas are exported from server/models/gym.js. Unless stated otherwise dates for instants use BSON Date, references use ObjectId, calendar days use YYYY-MM-DD in the gym timezone and amounts use integer paise.

| Model | Stored facts and constraints |
|---|---|
| User | Unique email, sparse unique Firebase UID, provider ID, role, gym, joinedAt, status, daily goal, sharing choice, hidden password and session fields. Index on gym and role. |
| OnboardingProfile | Unique user, original physique, demographics and settings, target weight, separate objective, experience, preferences and desired physique. |
| WeightLog / StepLog | Append-only measurements with recorder, notes and timestamp. Daily total, goal, manual source, estimates and sync time unique per customer and day. |
| WorkoutPlan / TodoItem | Existing weeks, days and exercises plus origin, author, version, dates, status and trainer. Linked todos use unique plan and exercise keys. |
| WorkoutLog | Customer, plan version, exercise snapshot, completed sets, reps, optional weight, state and event time. Reopening adds an event. |
| DietLog / WallpaperConfig / UserActivity | Existing daily food checks, preferences and activity history retain user references. |
| Gym / TrainerProfile | Owner, contact, currency, timezone and settings. Trainer profile unique by user with gym, biography, availability and experience. |
| TrainerAssignment | Trainer, customer, gym, actor, start and end, state. Partial unique index permits one active assignment per customer. |
| MembershipPlan / Membership | Price and duration catalogue. Each purchase snapshots name and price, references its prior term and keeps dates and creator. |
| Invoice / Payment | One numbered invoice per term. Append-only numbered receipts, method, reference, actor, instant and gym-scoped unique request key. Unique reversal reference. |
| Attendance | Check-in, checkout, recorder and source. Partial unique index allows one open visit per gym customer. |
| Notification / AuditLog | Unique recipient and event, message and read time. Audit stores gym, actor, action, affected record and timestamp. |

## Accounting and calendar rules

Terms include the start and exclude expiry. Adding calendar months clips to the last valid day of the destination month. January 31 plus one month expires February 28 or 29. Renewals create a new term starting no earlier than the previous expiry. Effective state is evaluated on reads.

Registered customers have a gym joining timestamp, set at invitation activation. Active customers and trainers use account status. Joinings and collections use the selected local month. Other cards are current. Expiring means active and expiring within seven days. Visits count check-ins. Unassigned counts active customers without an active link. Overdue counts distinct customers with positive balances after the due day.

Payments increment an invoice revision within a majority-write transaction before checking the ledger. Concurrent requests serialize through this write. A repeated key and payload returns the original receipt. A changed payload conflicts. Outstanding equals invoice price less recorded receipts plus reversals. Reversals reduce collections in the month posted. No excess credit is accepted. Report dates filter posting, due, joining, start, expiry, assignment or check-in dates as applicable. Outstanding and allocation reports show current balances and links filtered by their source dates.

## Session and reliability

The server checks access-token type, session ID, account status and role on reads. One active login per account. Refresh uses a rotated token digest and conditional update. Cookies are HttpOnly with 15-minute access and seven-day refresh lifetimes. Production uses Secure and SameSite=None with explicit origin checks. OAuth uses a short-lived state cookie. Firebase verifies signature, project, issuer, subject and verified email. Public registration can create only customers.

Private API responses are no-store and NetworkOnly. Activation and logout clear old named caches. Account changes clear Query state and signal other tabs. Authentication outages show a retry screen. New forms keep values in memory. Retry an uncertain payment with its original key. After a page reload reconcile the journal first.
