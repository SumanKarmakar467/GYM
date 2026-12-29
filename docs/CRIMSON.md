# GymForge Crimson Steel V2

## Local run and verification

Follow [local development](../README.md#local-development) for Node 24, MongoDB replica set, JWT secrets, URLs and optional Google setup. Use a separate development database. Run `npm ci` then `npm run dev` in each of server and client in separate terminals. Open http://localhost:5173. No new packages are needed.

Run `npm run lint` and `npm test` in server. In client run `npm test` and build with `$env:VITE_API_URL='/api'; npm run build` in PowerShell. In server run `node tests/browser.mjs` and `node tests/visual.mjs` with Chrome installed. See the README for MONGOMS_SYSTEM_BINARY. Browser tests use temporary data. The visual script disables WebGL. Separately check each role with WebGL enabled, resize, pause, simulate context loss and restore, and check the Canvas fallback on the same route.

## Routes and data

- /, /login and /register use the public shell. Role selection is checked during credential exchange. Registration creates customers. The V2 diet field and repeated Indian mobile input are intentional.
- /onboarding saves the profile and calls /api/workout/generate with useProfile and a requestId. New profiles store experienceLevel, guideAvatar and durationMonths (1–120), including custom values. Plans convert months to rounded weeks at 4.35 weeks per month. Existing week-based profiles remain readable.
- /customer/dashboard and /customer/workouts use LaserFlow. The workout schedule follows plan start and gym dates. Exercise completion uses the existing todos API. The nine supplied guides cover push-up, overhead shoulder press, curl, row, squat, reverse lunge, calf raise, plank and overhead triceps extension. Unmatched legacy or trainer exercises show unavailable animation. Review new motions before mapping additional guide IDs.
- /trainer/dashboard uses Plasma and /owner/dashboard uses DarkVeil. Existing secondary routes and actions stay in the authenticated shell. Extra management panels remain available below the reference overview.
- /api/{role}/forge supports GET activity, POST chat, contact, draft and confirm, and PATCH read under the existing workspace guards.

Review indexes on staging before rollout. No V2 backfill or destructive migration is required. Keep the existing migration process for older installations. User mobile is excluded from normal queries. Verification and consent are separate. Existing members without verified numbers must opt in and verify. WorkoutPlan adds guideId on exercises and a partial unique request index per user. Dispatch deduplicates by actor, key and recipient and records masked destinations, content, status and provider ID. Only genuine invoices marked with kind fine qualify for fine reminders. No fines are created by Forge.

## Optional integrations

Use private server configuration only. Keep secrets, member data and staff numbers out of client settings and source control.

- ANTHROPIC_API_KEY enables server-side Anthropic requests. FORGE_MODEL overrides the chat model. Check account access, usage limits and costs before enabling. Without a key, free-text model answers are disabled and local plan rules remain available.
- Set STAFF_GYM_ID to the authorized gym ID and GYM_OWNER_PHONE and GYM_TRAINER_PHONE to the approved E.164 contacts in a private secret store. The same contact can serve both roles. Set STAFF_SMS_CONSENT=true only with permission. Phone numbers do not grant access.
- SMS stays in preview until production has SMS_ENABLED=true, SMS_GATEWAY_URL (HTTPS), SMS_TOKEN and SMS_SENDER. Configure a compatible gateway with bearer authentication and JSON POST. Each request includes sender. The verify/start endpoint accepts mobile. The verify/check endpoint accepts mobile and code and must return verified=true only for a valid challenge. Enforce code expiry, single use and attempt limits in the gateway.
- The messages endpoint receives to, template (action ID), message and idempotencyKey. Enforce sender registration, approved template content, opt-outs, applicable regulatory requirements and idempotency at the gateway. Return JSON with id and status of queued, sent, delivered or failed. Confirm at most 50 distinct eligible recipients per request. Check provider throughput and per-segment pricing before enabling.
- A confirmed task and in-app notification are persisted before external delivery. Retry only explicit failures with the same draft. Reconcile pending or unknown responses with the provider before any further action. Queued is not proof of delivery. No provider-specific callback is configured. Add signature verification and event deduplication against the chosen provider contract before accepting asynchronous delivery updates.

## File inventory

- README.md, docs/CRIMSON.md, server/.env.example and client/index.html
- client/src/components/crimson/ including assets, PublicShell.jsx, Steel.jsx, Dashboard.jsx, Forge.jsx, Workouts.jsx, style.css, internal.css, avatar.js, catalog.js, background.js, effects.js, steps.js, dither-veil.js, scene.js, silk.js, topography.js and world.js
- client/src/components/PageTransition.jsx and three/GlobalBackground.jsx, client/src/context/AuthContext.jsx
- client/src/pages/ LandingPage.jsx, LoginPage.jsx, RegisterPage.jsx, OnboardingPage.jsx, Workspace.jsx, customer/Customer.jsx and trainer/Trainer.jsx
- server/controllers/ authController.js, onboardingController.js and workoutController.js
- server/models/ User.js, OnboardingProfile.js, WorkoutPlan.js and gym.js
- server/routes/workspace.js and server/services/ forge.js, generateWorkoutPlan.js, steelPlan.js and owner.js
- server/tests/ system.test.js, browser.mjs and visual.mjs
