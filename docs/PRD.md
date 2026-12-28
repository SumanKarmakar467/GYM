# GymForge 2.0

## Implementation plan and scope

The initial audit found a React 18 SPA, Express controllers using Mongoose hybrid models, a working production build, no test scripts, unmounted goal and 3D components, a global admin path and email-based grants. Generating a plan deleted prior data. Render permitted JSON fallback and Workbox cached private responses.

The implementation sequence was identity and migration safeguards, customer routing and data preservation, fitness history, trainer workflows, gym and billing transactions, attendance and reporting, cache isolation, then replica-set and browser verification.

## Acceptance walkthrough

1. Register an independent customer. Complete onboarding. Check the active workout, exercise guide, diet, todos, goals, streak, wallpaper and profile. Revisit the workout library after generating another plan.
2. Bootstrap an owner and invite a customer and trainer. Activate each link once. Transfer the customer between trainers and verify that the original trainer loses access. Turn sharing on and off under customer progress.
3. Draft a repeating training week. Days without exercises are rest days. Preview and save with assignment enabled. Complete an exercise as the customer. Edit the plan and verify that the old log survives.
4. Save two step totals for the same day. Only the last absolute total should remain. Enter multiple weights and verify the current value and history.
5. Create a priced plan, activate it, renew at expiry, post a partial payment, settle the remainder and reverse a mistake with a reason. Reconcile balances with the journal. Print receipts and export reports.
6. Check in once, reject a duplicate and check out. Confirm attendance and fee notifications on the customer account.
7. Check mobile navigation, keyboard access, logout and a database outage. Verify no real records land in local files.

## Boundaries

Manual daily steps are the only input. Distance uses 0.75 m per step and energy uses 0.04 kcal per step as rough estimates. Workout illustrations and muscle highlights are general guidance. No clinical outcome is predicted. Optional native sensors, provider settlement, QR access and email delivery are unconnected. The included procedural 3D figure runs on demand. Supply licensed assets in client/public/models/mixamo before enabling VITE_USE_MIXAMO.

The builder repeats one week for 1 to 24 weeks. The schedule represents exercise days, without appointment times. Notifications about due dates are computed on dashboard reads. No background mailer or push service runs. Reporting and dashboard snapshots currently target a small gym. Directory API pagination is available, while dashboard tables and exports operate on full in-memory gym snapshots. Load-test and move high-volume reports to bounded server queries before scaling.

## Local verification

The initial production build succeeded and neither package had an existing test script. The new replica-set suite exercises login, invitation setup, role and gym boundaries, consent, trainer changes, step replacement, workout edits, ledger races and reversals, payment failure rollback, deactivation, migration and database loss. A headless Chrome run used 390 and 1366 pixel viewports, exercised membership billing, trainer assignment of a workout, exercise completion and step logging, and checked logout cache deletion. Live provider authentication, live Claude responses, actual device installation, deployment and production data migration remain release checks.
