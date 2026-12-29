# GymForge V4 release check, 29 December 2026

**NO-GO for production.** Local changes only. No hosted configuration, live records, staff credentials, production indexes or domains were changed. This supplements V3-RELEASE.md. The supplied V2 archive matched the previous extraction. The pending Render validation and Vercel cache changes were retained. No real email, SMS, payment or model requests were used for testing.

## Evidence

Local Windows, Chrome via Playwright, Node 24.16, isolated MongoDB 7.0.24 replica set and Redis 8.0.5. The baseline is a snapshot of the existing client/dist, not an independently reproduced clean production deployment. Three fresh browser contexts per build, each with a root navigation and repeat navigation. CDP 360 x 800, CPU 4x, 180 ms latency, 1.5 Mbps down, 750 kbps up, reduced motion and WebGL disabled. The harness observes page entries through network idle. Subresource bytes exclude HTML, some background activity and service worker traffic. CLS here sums non-input shifts. Concurrent local work and service worker installation affected results. These are small lab samples. Nearest-rank p75 and p95 both pick the slowest of three.

| Landing measurement | LCP samples ms | Median | p75 / p95 ms | Max CLS | Median transferred bytes |
|---|---|---:|---:|---:|---:|
| Baseline cold | 4916, 7336, 8812 | 7336 | 8812 | .001 | 658497 |
| Baseline repeat | 17944, 18248, 1856 | 17944 | 18248 | 0 | 1410278 |
| V4 intermediate cold, same uncompressed harness | 4172, 4888, 9120 | 4888 | 9120 | .010 | 786089 |
| V4 intermediate repeat | 1368, 2268, 2328 | 2268 | 2328 | .195 | 0 |
| V4 final cold, simulated gzip JS and CSS | 5188, 3604, 3636 | 3636 | 5188 | .010 | 315948 |
| V4 final repeat, simulated gzip | 2512, 2588, 4376 | 2588 | 4376 | .010 | 0 |

Final cold TTFB 190-193 ms, 10 resources, 4-6 long tasks. Baseline cold 183-225 ms, 8 resources, 5-7 long tasks. Compression differs between the first and final rows. The uncompressed intermediate build regressed cold tail latency and transferred more bytes. Repeat CLS exceeded budget once. Field INP, a physical phone, equivalent production CDN measurements, FPS and other route percentiles remain open. Gate on p75 LCP <=2500 ms, INP <=200 ms, CLS <=0.1, TTFB <=800 ms and simple read p95 <=500 ms. Investigate any sustained >10% increase in transfer or latency.

The build reports 139.49 kB gzip for the entry JS, 167.37 kB gzip for lazy Three.js (660.81 kB raw, still above the chunk warning). Workbox precaches 20 entries totaling 29.93 KiB. Original gym and athlete PNGs totaled 3,570,533 bytes. The 640-wide WebPs total about 70 kB. The 84 onboarding derivatives total 492,187 bytes across both encodings and widths. Only the current choices are mounted.

24 server tests passed serially, including 67 anonymous route guards, OTP, role enforcement, revocation, transactions, recovery, validation, scoped plans, cache and provider failures. 10 client tests passed. Server lint and Vite production build passed. Two API processes handling 60 concurrent authenticated reads measured p95 336 ms on the last run. Other runs ranged from 202 to 727 ms. A loaded startup timed out once before moving the queue import off the startup path. Public browser tests passed 320, 360, 390, 768, 820, 1024, 1366, 1440 and 1920 widths. Role tests used synthetic accounts and intercepted email. The full three-role browser pass preceded the final library change. A focused signup pass then verified all image decodes, missing diet until step four, queue wait, refresh, worker completion, history pagination, exercise guide and completion after reload.

## Acceptance matrix

PASS denotes the stated local evidence only. PARTIAL or BLOCKED means remaining acceptance work.

| ID | Result | Scope and remaining checks |
|---|---|---|
|01|PARTIAL|Accessible reduced-motion pending layouts for routes, dashboard, library, intake and workouts. Additional per-card stale and offline states need QA.|
|02|PARTIAL|Responsive approved hero textures, AVIF/WebP intake. Legacy public JPEGs, social preview and compatibility PNGs remain.|
|03|PARTIAL|React Query auth bootstrap and scoped cancellation on key reads. Audit duplicates across all legacy views and tabs.|
|04|PARTIAL|300 ms normalized table search, immediate clear and Enter. Directory API supports bounded searches. Some tables still filter in memory.|
|05|PARTIAL|Customer plan metadata pages and eight-week drilldown, scoped directory with totals and hasMore. Financial and attendance summaries still read full histories.|
|06|BLOCKED|Hashed Vite assets and Vercel cache rules configured. Verify live CDN headers, routing, purge and origin.|
|07|PARTIAL|BullMQ accepted job, delayed worker and reload tested. Dedicated persistent storage, failover and mid-job crash recovery need staging.|
|08|PASS|10 and 100 assigned customers both used 3 directory reads and 9 roster reads. Counts exclude getMore and do not bound total bytes.|
|09|PARTIAL|Nginx gzip and Vary for static content. Streaming excluded. Simulated gzip measured. Verify proxy and CDN negotiation.|
|10|PARTIAL|Versioned gym-scoped membership definitions, bounded cache payload, TTL jitter and revision on creation. Ledger remains authoritative. Validate invalidation under outages.|
|11|PARTIAL|Removed unused express-rate-limit. Shared Redis security limits remain. Complete full dependency audit before release.|
|12|PARTIAL|Axios, Mongo, SMTP, SMS and model deadlines. Verify all provider timeouts and Google sign-in recovery.|
|13|PARTIAL|NDJSON assistant, bounded deltas, disconnect and timeout handling, safe text rendering. Split contact data and incomplete streams tested. Real provider and edge unverified.|
|14|PARTIAL|Reversible workout update snapshots, pending state, rollback and reconciliation. Test conflicting tabs and lost acknowledgments.|
|15|PARTIAL|Lazy sized choices, fallback scenes and food media. Verify every legacy image and impaired network.|
|16|PASS|Independent fitness and assistant reads parallelized. Transactional writes remain ordered.|
|17|PASS|Directory index used with 10 documents examined for a 10-row first page at both sizes. Library compound index added. Review production plans before rollout.|
|18|PARTIAL|Opt-in OTLP tracing for API, queue work, catalog cache, database and AI. SDK start and shutdown exercised. Collector delivery, alerts and full distributed correlation pending.|
|19|BLOCKED|No production region or interservice RTT access. Measure India client RTT and place API, worker, Mongo and Redis together after residency review.|
|20|PARTIAL|Build renders landing, login and register HTML with inert forms until React takes over. Private shell separate. Verify deep links on actual host.|
|21|PASS|Firebase deferred to sign-in flow and optional vitals collected after page load.|
|22|PASS|Separate role and workout chunks. Removed bulk route precaching. Three.js remains large.|
|23|PARTIAL|Table pagination, deferred plan expansion and bounded week rendering. Other potentially large lists need profiling.|
|24|PARTIAL|Plan library metadata projections, week slice, directory and trainer projections. Review remaining large overview responses.|
|25|PASS|One bounded connection pool per process with validated limits and connection, idle, wait and socket timeouts.|
|26|PARTIAL|Animation lifecycle retained, frame-batched stream updates and deferred detail rendering. Full React profiler pass pending.|
|27|PARTIAL|Private API no-store, HTML revalidation rules, hashed asset caching and private cache cleanup. Verify live PWA upgrades.|
|28|PARTIAL|Two-process tests and existing least-connections template. Hosted failover and rolling drain unverified.|
|29|PASS|Local Latin Inter variable font with swap and license.|
|30|BLOCKED|Consent-gated batched coarse vitals endpoint added. Consent integration, retention, field samples and dashboards pending.|
|31|FAIL|Cold LCP exceeds target. No physical phone, full failure suite or production-equivalent load results.|
|32|PASS|No signup diet field or default. Explicit onboarding selection, historical values retained, invalid or missing onboarding choice rejected.|
|33|PARTIAL|One preparation image and all twenty choices decoded in Chrome. Full device-by-device visual approval and failed-image QA remain.|

A gated synthetic SSE response passed through the model SDK, authenticated API and NDJSON reader into Chrome. The first text appeared before the test released the final provider event. This excludes the hosting proxy and real provider. See server/tests/browser.mjs.

## Reproduce and roll out

Use the existing V3 secrets setup in server/.env.example. Never place server keys in Vite. Use dedicated non-production test services. Run npm ci in each package in a clean checkout, then run the commands below from the repository root in PowerShell. For MongoMemoryServer, install its matching binary or provide MONGOMS_SYSTEM_BINARY and MONGOMS_VERSION. Use disposable loopback Redis on port 16387, with no live data, eviction disabled and a dedicated test DB for jobs.

~~~powershell
Set-Location client
$env:VITE_API_URL='/api'
npm.cmd test
npm.cmd run build
$env:GZIP='1'
node scripts/perf.mjs
Set-Location ../server
npm.cmd run lint
node --test --test-concurrency=1 tests/*.test.js
node tests/scale.mjs
node tests/visual.mjs
$env:TEST_QUEUE_URL='redis://127.0.0.1:16387/12'
node tests/browser.mjs
~~~

For the uncompressed comparison remove GZIP from the shell and pass the prior build directory to scripts/perf.mjs. To check synchronous generation leave TEST_QUEUE_URL unset. For media regeneration use node scripts/intake.mjs from client. Keep client/art out of published directories.

1. Review changes under client/src/components/crimson, pages, context, api, scripts and Vite configuration, server/services, controllers, routes, models, instrumentation and tests. Preserve V3 database backups. No diet backfill or record rewrite. In staging review the directory_name_v4 and plan_library_v4 index definitions in User.js and WorkoutPlan.js. If automatic indexing is off create those named indexes before traffic. Check explain, write latency, disk and replica lag. Never run blanket syncIndexes against production.
2. Run npm run check:env from server. Provide HTTPS FRONTEND_URL, MONGO_URI for a replica set, REDIS_URL, SMTP_URL, SMTP_FROM, independent OTP_HMAC_SECRET, JWT_SECRET and JWT_REFRESH_SECRET from the host secret store. RETRY_MONGO=true retries connectivity only. Missing configuration still fails closed. Size MONGO_POOL_MAX (15 by default) times API and worker process counts per database server, plus monitoring and maintenance headroom.
3. For async plans provide REDIS_QUEUE_URL on worker and API, dedicated persistent Redis with AOF, backups, noeviction and restricted network access. Use npm run worker from server before enabling producers. Run npm start for each API replica. Without the queue URL the new POST /api/workout/jobs uses existing synchronous generation. The old generate endpoint stays available. Monitor waiting age, failures, stalled jobs, connection errors and retained job count. Do not replay stale jobs after a profile edit. The browser stores a scoped job reference in session storage and polls the authenticated status endpoint.
4. Enable OTEL_EXPORTER_OTLP_TRACES_ENDPOINT only for an approved private collector. Set distinct OTEL_SERVICE_NAME values, GF_TRACE_RATIO defaults to 0.05. Keep ENABLE_RUM and VITE_ENABLE_RUM off until a consent manager owns the gymforge:performance-consent local storage flag, sets yes on opt-in and removes it on withdrawal. No raw URLs, answers, OTPs or account data belong in traces. Alert on readiness failures, elevated errors, latency, pool waits and queue backlog.
5. Publish only after approval and successful staging tests. Vercel project root is client, build npm run build, output dist. Set VITE_API_URL to the approved HTTPS API base. Verify the production branch and commit, domain alias, login and register rewrites, direct private route reloads and service worker update. For self-hosting review deploy/nginx.conf.template and run nginx -t before replacing the active config. Verify HTTP compression, TLS, forwarded origin, private no-store and incremental streaming through the actual proxy.
6. Canary with synthetic accounts. Check all three roles, email OTP and recovery, permissions, workout generation, payments, consent and revocation. Obtain explicit authorization for live sends. Stop on errors or budget breaches. Roll back frontend and API together using the prior release, drain accepted jobs before stopping workers, disable telemetry and revert hosting changes. Keep data, session and security keys intact. Remove only newly created named indexes after the rollback and database review.
