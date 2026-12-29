# GymForge V3 release decision

**NO-GO.** The final local run passed 19 server tests, 9 client tests, server lint and the production build. Local verification cannot establish mail delivery, production session behavior behind the actual proxy, provider acceptance, staff configuration, recovery from backups or production scaling. Keep the current release until the critical gates below pass. No deployment, real staff provisioning, production snapshot, member messages or DNS changes were performed.

## Baseline and compatibility

The working tree was clean at 8965948 on feature/crimson-steel-public. The pre-change build, 14 server checks and 9 client checks passed. The old application granted access immediately after primary authentication, rotated refresh tokens for up to seven days, used process-local counters and exposed a detailed health response. These are intentional changes in V3. The athlete and gym PNG files match the reference SHA-256 hashes. The approved V2 assets, shader implementations, six onboarding steps, account roles, exercise data and existing business routes remain in the project. The homepage tutorial copy and its dependent DOM references were removed. The supplied CodeSlots source and CSS are in client/src/components/crimson.

The client uses React, Vite, React Query and Axios. The server uses Express, Mongoose, MongoDB transactions and HttpOnly cookies. Read [the previous contracts](API.md), [schema and access model](ARCHITECTURE.md) and [Crimson Steel integrations](CRIMSON.md) with these V3 amendments. All API paths below start with /api.

| Surface | Methods and behavior |
|---|---|
| Public and recovery | GET /health, /health/live, /health/ready, /media/onboarding and /media/workout-demos. POST /auth/setup, /auth/forgot-password and /auth/reset-password keep separate invitation and recovery tokens. |
| Primary authentication | POST /auth/login and /auth/admin-login accept email, password and optional requestedRole. POST /auth/firebase accepts idToken and requestedRole. POST /auth/register accepts name, email, mobile, password and dietPreference. The role is always customer. All successful exchanges return 202 with role, destination, expiresAt, resendAt and serverTime in milliseconds plus a pending HttpOnly cookie. No user object or API credentials yet. GET /auth/google and /auth/google/callback use OAuth state and redirect to /verify. /auth/demo has no production access. |
| Email OTP | GET /auth/otp/status restores the timer. POST /auth/otp/resend rotates the code and pending cookie. POST /auth/otp/cancel invalidates it. POST /auth/otp/verify accepts code as a six-character string. Success returns user and ISO expiresAt with fresh cookies. A new challenge replaces any prior one on that account. Failures use message, 400 invalid code, 401 invalid credentials or role, 410 expired or consumed, 429 throttled with Retry-After, 503 unavailable. A failed registration email may leave a registered customer. Retry through login. |
| Session | GET /auth/me, PATCH /auth/password, DELETE /auth/me, POST /auth/refresh and /auth/logout. One active session per account. Password changes require a fresh login. Authenticated calls check current status, role, session ID and deadline. Refresh rotates the stored digest without extending the deadline. Existing pre-V3 sessions fail closed. |
| Customer | GET /customer/dashboard, PUT /customer/steps and /customer/preferences, POST /customer/weights, PATCH /customer/notifications. POST /onboarding and GET /onboarding/me. POST /workout/generate and GET or DELETE /workout/me. GET or POST /todos, PATCH or DELETE /todos/:id, GET /todos/stats and /todos/streak. GET /diet, PATCH /diet/log, GET or PATCH /profile/me, GET or POST /wallpaper and GET /wallpaper/quote. |
| Trainer | GET /trainer/dashboard and /trainer/customers, PUT /trainer/profile. GET /trainer/customers/:customerId and POST its /workouts and /feedback subroutes require current assignment. |
| Owner | GET /admin/overview, /admin/users, /admin/activity, /owner/accounts and /owner/dashboard. PATCH /owner/accounts/:id, PUT /owner/settings. POST /owner/invitations, /owner/assignments, /owner/membership-plans, /owner/memberships, /owner/payments and /owner/attendance. |
| Forge | GET /{role}/forge, POST its /chat, /contact, /draft and /confirm subroutes, PATCH /read. Roles, gym membership, assignments and financial eligibility are resolved from MongoDB. Never replay a confirmation automatically. |

## Verification matrix

Use Node 24 and npm. Run commands in the directory indicated. Test SMTP, AI and SMS are synthetic. Tests use loopback and a disposable MongoDB replica set. Supply a dedicated private, non-evicting Redis via TEST_REDIS_URL, default redis://127.0.0.1:16387. Never point tests at a production instance. For example, run redis-server --bind 127.0.0.1 --port 16387 --maxmemory 128mb --maxmemory-policy noeviction --appendonly no --save "" on an isolated test machine. Set MONGOMS_SYSTEM_BINARY for an existing mongod and MONGOMS_VERSION to its matching version. Local checks used MongoDB 7.0.24 and Redis 8.0.5.

| Gate | Evidence and command | Decision / remaining work |
|---|---|---|
| Authorization and persistence | server npm test. 63 anonymous protected method/route probes, role and tenant restrictions, account deactivation, setup, recovery, profile, membership, payments, attendance, tasks, workout generation and migration tests | Local pass. Guard tests do not prove every authorized response shape. Rehearse against restored staging data. |
| OTP and session | server node --test tests/distributed.test.js. Two independent processes, synthetic mail, concurrent verification, leading zero, resend, cancellation, expiry, replay, invalid attempts, spoofed forwarding header, role change, refresh reuse, fixed deadline, Redis outage | Local pass. The deadline test checks issuance and advances stored expiry. Verify real inbox latency, OAuth callback, Firebase, cookie policy and clock skew on staging. Critical. |
| Availability | Same test issued 60 concurrent authenticated reads across two local processes. 277 ms p95 in the recorded run, all 60 succeeded. Two reruns measured 127 and 323 ms p95. Cross-process cache reuse and invalidation after a profile change passed. After one process stopped the second passed readiness, authenticated reads and logout revocation. server node --test tests/production.test.js validated production startup and unavailable SMTP readiness. | Local smoke only. Measure actual sustained throughput, queue saturation, connection pools, graceful draining, duplicate confirmations and provider outages under staging load. Critical. |
| UI and workflows | client npm test and npm run build with VITE_API_URL=/api. server npm run test:browser uses Chrome, isolated API and synthetic mail, checks all three dashboards, owner payment, trainer plan, customer signup, OTP paste, onboarding, guide and persisted completion. | Local pass. No physical device or live Google account verification. Confirm accessibility with a screen reader, soft keyboards and hardware graphics. |
| Visual | server npm run test:visual. Public pages and reduced motion or fallback at 320x568, 360x800, 390x844, 768x1024, 820x1180, 1024x768, 1366x926, 1440x850 and 1920x1080. OTP checked at all eight V3 sizes. Workspace browser checks at 390 and 1366 wide. Separate Chrome SwiftShader checks forced context loss and restoration for all four backgrounds. | Local pass within tested scope. No pixel-perfect certification, complete device matrix or manual assessment of every animation. Nine supplied exercise motions only. |
| Forge and notifications | Two test processes confirmed the same signed trainer draft concurrently through the dispatch service with a fake transport. Exactly one queued dispatch, task and notification were recorded. server npm test exercises mock delivery, consent, eligibility, failure, retries, deduplication, cache scope, expiry and read-only paths. | Critical hold for provider sandbox, sender approvals, opt-outs, real staff routing, asynchronous status reconciliation and LLM safety evaluation. No provider webhook was configured. |
| Dependency review | npm audit --omit=dev after updates reported zero production findings for both projects. Full audit retained 4 moderate client tooling findings and 2 moderate server tooling findings. No forced peer resolution. Server npm run lint. No separate client lint or typecheck script. | Review tooling advisories and package compatibility on staging. Audit output is a point-in-time signal. Mongoose warns about legacy new options. The Three.js chunk exceeds 500 kB. |
| Deployment edge | nginx 1.28.3 -t and temporary loopback TLS with a local certificate, one absent upstream and a test responder. GET live 200, missing API 404, SPA 200. | Critical hold for real domain, approved certificate, firewalls, proxy hops, CSP, service worker update, rolling failover and write safety. The TLS test did not use deployed APIs. |
| Data and staff | server node scripts/manage.js staff is a dry run. Synthetic records covered initial creation, rerun with changed secrets and role conflict. | No production access used. Require operator verification, encrypted snapshot, clone restore, conflict review and separate approval before writes. Critical. |

## Operator checklist

1. Run npm ci in server and client. Isolated npm ci --ignore-scripts runs completed from both locks and imported the main dependencies. Validate required install scripts on the target host. Start each locally with npm run dev. For production run npm run build in client with VITE_API_URL=/api and npm start in server. Use server/.env.example and client/.env.example as templates. Never overwrite existing secrets. Use private SMTP test accounts locally. The legacy Vite role workspace requires explicit ENABLE_LOCAL_ROLE_WORKSPACE=true and does not bypass OTP.
2. Set MONGO_URI and MONGO_DB_NAME for a replica set, FRONTEND_URL for the exact HTTPS origin, BIND_HOST for a private listener, PORT per replica, JWT_SECRET, JWT_REFRESH_SECRET and OTP_HMAC_SECRET as distinct high-entropy secrets shared across replicas. Set SMTP_URL and SMTP_FROM for a TLS provider with a verified sender. Configure Google callback, Firebase project and permitted domains. Keep demo and local fallback disabled. Use origin allowlisting and a single trusted proxy hop only when direct access is blocked and headers are overwritten.
3. Use private REDIS_URL with authenticated TLS, ACLs, persistence, monitoring, bounded memory and noeviction. Keep the keyspace private. Redis failures block security-sensitive operations. Rate counters use keyed identifiers. Defaults are listed in server/.env.example. The session deadline is fixed at 86,400 seconds. Redis contains short-lived scoped workout metadata and allowlisted general answers with TTL jitter and a per-account model lock. New database revisions change the lookup key. Never evict security counters to make room for cache. Capacity-plan Redis and test failover before rollout.
4. Configure GYM_OWNER_EMAIL and GYM_TRAINER_EMAIL privately for the approved identities. Check existing roles and the gym first. Use an operator-only environment with authenticated, least-privileged MongoDB access. Inject OWNER_BOOTSTRAP_PASSWORD and TRAINER_BOOTSTRAP_PASSWORD through a secret manager for new accounts only. Rotate previously disclosed credentials. After backup verification and explicit approval, set BACKUP_CONFIRMED=true and run node scripts/manage.js staff --apply once. Existing active staff are left unchanged. Conflicts abort the transaction. Remove bootstrap secrets afterwards. Set STAFF_GYM_ID and approved GYM_OWNER_PHONE and GYM_TRAINER_PHONE privately. Shared phone numbers grant no access.
5. Follow [the SMS and model adapter contract](CRIMSON.md). Review ANTHROPIC_API_KEY, FORGE_MODEL, SMS_GATEWAY_URL, SMS_TOKEN, SMS_SENDER, STAFF_SMS_CONSENT and SMS_ENABLED. Keep delivery off until provider validation, sender registration, template controls, consent, delivery reconciliation and spending limits are approved. Use synthetic fixtures or an approved sandbox for staging.
6. Choose one edge. For managed Render, review render.yaml, configure two or more private replicas and external monitoring, and verify load balancing and readiness with the operator. For self-managed infrastructure use deploy/edge.env.example and deploy/nginx.conf.template. Substitute only DOMAIN, API_A, API_B, CLIENT_DIST, TLS_CERT and TLS_KEY using envsubst with an explicit variable list. Use trusted host:port targets and absolute paths. Include inside http with mime.types. Check nginx -t before an authorized reload. Terminate TLS, block public API ports, validate DNS and enable HSTS only after HTTPS works. Nginx uses passive upstream checks, GET/HEAD failover and no upstream retries for writes. The supervisor must poll /api/health/ready before adding replicas and remove failed nodes. No sticky sessions. No claim of high availability for a single database or Redis instance.
7. Monitor 401/429/5xx rates, p95 latency, OTP failures, SMTP readiness, SMS queued/unknown/failed, provider cost, Redis latency, memory and evictions, MongoDB pool usage and replication lag. Never log cookies, codes, tokens, request bodies, email, phone or chat content. Configure metrics export and alerts on staging before launch.

## Migration and rollback

Back up the real database using the operator's encrypted snapshot mechanism before any production change. Restore to a private clone, check counts and indexes, rehearse the existing migration dry run and verify account, ledger and plan history. V3 adds hidden pendingLogin, sessionRole and sessionUntil fields to User plus a sparse unique index on pendingLogin.id. Do not create a TTL index on users. Review index creation and duplicate checks on the clone first. No data reset, credential rewrite or background provisioning is required.

Keep the previous artifacts, locks and configuration. Avoid mixed authentication versions. Drain old instances and switch API and SPA together in a maintenance window. In case of regression isolate traffic, stop notification workers, preserve new data and audit records, revoke sessions and invalidate pending challenges under operator control. Restore a known MFA-capable release or keep sign-in closed. The previous V2 snapshot lacks mandatory OTP and must not be publicly re-enabled as an authentication fallback. Restore database snapshots only with explicit approval and a write-reconciliation plan. Retain additive fields until verified safe to remove.

## Changed files

- `README.md`
- `client/package-lock.json`
- `client/package.json`
- `client/scripts/localRoles.mjs`
- `client/src/App.jsx`
- `client/src/api/api.js`
- `client/src/components/crimson/CodeSlots.css`
- `client/src/components/crimson/CodeSlots.jsx`
- `client/src/components/crimson/Workouts.jsx`
- `client/src/components/crimson/silk.js`
- `client/src/components/crimson/style.css`
- `client/src/components/three/GlobalBackground.jsx`
- `client/src/components/workout/WorkoutThreeViewer.jsx`
- `client/src/context/AuthContext.jsx`
- `client/src/pages/LandingPage.jsx`
- `client/src/pages/LoginPage.jsx`
- `client/src/pages/ProfilePage.jsx`
- `client/src/pages/RegisterPage.jsx`
- `client/src/pages/Verify.jsx`
- `client/src/pages/verify.css`
- `client/vite.config.js`
- `deploy/edge.env.example`
- `deploy/nginx.conf.template`
- `docs/V3-RELEASE.md`
- `render.yaml`
- `server/.env.example`
- `server/controllers/authController.js`
- `server/controllers/recovery.js`
- `server/index.js`
- `server/middleware/errorHandler.js`
- `server/middleware/protect.js`
- `server/middleware/rateLimiter.js`
- `server/models/User.js`
- `server/package-lock.json`
- `server/package.json`
- `server/routes/authRoutes.js`
- `server/routes/workspace.js`
- `server/scripts/manage.js`
- `server/services/coaching.js`
- `server/services/emailLogin.js`
- `server/services/forge.js`
- `server/services/owner.js`
- `server/services/shared.js`
- `server/services/tokenService.js`
- `server/tests/browser.mjs`
- `server/tests/distributed.test.js`
- `server/tests/production.test.js`
- `server/tests/replica.mjs`
- `server/tests/system.test.js`
- `server/tests/visual.mjs`
