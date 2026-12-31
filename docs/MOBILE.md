# GymForge mobile implementation record

## Audit and plan before edits

The repository is a Vite React PWA with Workbox, React Router, TanStack Query, Axios, bundled Inter, Lucide, Recharts, Three.js and a locally drawn exercise avatar. No native Android, iOS or Capacitor project was found. Express enforces cookie sessions, verified email OTP, role and gym scope. MongoDB stores profiles, plans, assignments, logs, membership terms and payments. Redis provides rate limits and session support. No new database permissions or API routes are required.

The attachment includes a written specification and an implementation-order diagram. No additional Hybrid screen mockups were supplied. Use the written measurements and repository imagery. Preserve the uncommitted navigation, installation and set timer work. Baseline client tests passed 10/10. Initial isolated server run passed 11/25 after the test Redis process exited. Repeat on dedicated port 16389. Live Resend test-sender restrictions predate the redesign.

1. Scope the new palette, typography, safe areas and controls to mobile widths. Retain desktop routes, legacy screens and query keys.
2. Rework welcome, role selection, loading, errors, forms and the five-item navigation per role. Keep assistant, notifications, installation and logout accessible.
3. Derive the member home, calendar, weekly completion and progress from authorized plan, membership, activity and measurement records. Preserve log mutations, steps, diet, goals, todos, trainer, history, attendance, payments and profile.
4. Reuse the exercise catalogue and plan APIs for searchable guides, detail sheets, viewer controls, timer and weight logging. Preserve explicit completion and undo.
5. Adapt assigned client lists, privacy controls, schedule and the repeating-week trainer builder to mobile. Preserve drafts, versioning, assignment, notes, feedback and coach profile.
6. Expose business metrics, monthly collections, payment history, owner directories and grouped management links. Retain invitations, access controls, assignments, enrolment, ledger, receipts, attendance, messaging, settings and exports.
7. Check the existing application against an isolated replica set, local Redis and test email transport. Exercise browser routes, verify responsive geometry, collect screenshots and timing samples, and build production bundles.
8. Record limitations. The APIs have no bookable time slots, booking mutations, class capacity, session rescheduling, achievement system or trainer-specific revenue. Do not synthesize these.

## What shipped in this working tree

The phone experience uses the existing installable React PWA. The new layout activates at 900 CSS pixels and below. Wider layouts retain the existing workspace and desktop builder. The same HTTP clients, server authorization, email challenge, MongoDB schemas, query invalidation and logout paths are used. No new runtime or development dependencies were installed or removed.

| Files | Changes and reason |
| --- | --- |
| client/index.html, src/main.jsx, src/App.jsx, src/hooks/useMobile.js | Safe-area viewport, shared styles, responsive subscriptions and reconnect notice. |
| client/src/components/mobile/mobile.css and Overview.jsx | Hybrid Crimson Steel tokens, responsive panels, metric grids, menus, calendar, current plan summary, activity ranges and monthly collections. Derive values from the signed-in account's overview. |
| client/src/components/PageLoader.jsx, crimson/PublicShell.jsx, crimson/style.css and pages/LandingPage.jsx, LoginPage.jsx, RegisterPage.jsx | Short branded route loading, mobile welcome copy, role cards, accessible validation and compact navigation. |
| client/src/pages/Workspace.jsx, components/WorkspaceUI.jsx and crimson/internal.css | Five role-specific destinations, notifications and assistant access, drawer, safe-area padding, sortable cards and reusable stepped form submission. |
| client/src/components/crimson/Workouts.jsx, avatar.js, components/workout/SetTimer.jsx, setTimer.css and pages/WorkoutDetailPage.jsx | Date links, guide selection, playback, timer, manual completion, logged weight and corrections. The timer uses a wall-clock deadline during work and rest. Starting the next set requires an explicit tap. |
| client/scripts/exercise-previews.mjs and client/public/guides | Reproducible local WebP previews rendered from the existing procedural model. Run node scripts/exercise-previews.mjs in client with Chrome installed to refresh. |
| client/src/pages/trainer/Trainer.jsx | Four stages share the desktop form and save endpoint. The builder supports rest days, catalogue selection, custom exercises, ordering, weekly preview, drafts and activation. |
| client/src/pages/owner/Owner.jsx | Membership filters and expandable directory information use the existing authorized gym response. Preserve invitation, rename and access controls. |
| client/tests/mobile-navigation.mjs, mobile-workout.mjs, interactions.jsx, interactions.mjs, install.mjs and server/tests/browser.mjs | Chrome checks for navigation, timer, viewer, install flows, authenticated operations, responsive layout and optional screenshots. |

### Implementation boundaries

- The avatar is the repository's original projected mesh with approximate training regions, a capped pixel ratio, lazy loading and visibility-aware animation. The nine exercises have instructional text and static previews. The movements have not been clinically validated. No licensed rigged exercise clips were provided for bench press, deadlift or lat pulldown. Custom movements without a known guide show the trainer's text.
- The library uses muscle filters and equipment search. No reliable difficulty, overall duration, saved-workout field or per-exercise video is supplied. The coach's notes field remains available. Session dates come from training plans, with no fabricated booking times, payments or achievements.
- Completed exercises persist through the existing API. Timer state is in memory. A reload, session expiration or OS process termination can lose an unfinished set or unsaved plan. No private fitness data is added to persistent browser storage. Back interception varies by browser. A failed save should be retried online.
- A production sender, live OTP delivery, real OAuth, cloud configuration, payment reconciliation, physical Android/iOS behavior, actual notch insets and soft keyboard behavior require separate verification. The earlier Resend test-sender restriction is independent of mobile styling. Rotate credentials exposed in prior screenshots or chat before launch.
- The repository has no native wrapper. Android Gradle, APK generation, iOS builds and wrapper synchronization do not apply. Installation uses the existing PWA in a supported browser on HTTPS or localhost.

## Running locally

Use separate PowerShell terminals from the repository root. Configure local environment files from the project's examples. Keep production credentials and databases out of tests.

~~~powershell
Set-Location server
npm.cmd ci
npm.cmd run dev
~~~

~~~powershell
Set-Location client
npm.cmd ci
npm.cmd run dev
~~~

For the local browser harness build, the API must be same-origin. Use the deployment's configured VITE_API_URL when building for its real backend.

~~~powershell
Set-Location client
npm.cmd test
$env:VITE_API_URL="/api"
npm.cmd run build
node tests/mobile-navigation.mjs
node tests/mobile-workout.mjs
node tests/interactions.mjs
node tests/install.mjs
~~~

The integration suite needs Chrome, a dedicated empty test Redis instance and a compatible MongoDB test binary. The example uses a temporary local Redis on port 16389. MongoDB Memory Server can use MONGOMS_SYSTEM_BINARY when a local executable is available. The browser test creates its own replica set and captures email in memory.

~~~powershell
Set-Location server
$env:TEST_REDIS_URL="redis://127.0.0.1:16389"
node --test --test-concurrency=1 tests/*.test.js
$env:MOBILE_AUDIT="1"
npm.cmd run test:browser
~~~
