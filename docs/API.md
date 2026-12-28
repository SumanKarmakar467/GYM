# HTTP API

All paths below are relative to /api. Send JSON, include cookies and use a trusted Origin. Non-browser clients without Origin send X-GymForge: 1 for mutations. The SPA also sends X-GymForge-User to detect stale tabs. The header grants no privileges. IDs are 24-character MongoDB ObjectId strings. Use ISO calendar dates for days and JSON numbers for numeric fields. Errors generally return a message with HTTP 400 for validation, 401 for missing sessions, 403 for forbidden operations, 404 for unavailable objects, 409 for conflicts, 429 for throttling or 503 for unavailable persistence.

## Session

| Method and path | Body or behavior |
|---|---|
| POST /auth/register | name, email, password, optional dietPreference. Always customer. |
| POST /auth/login | email, password. Returns user with id, role and isOnboarded. Legacy /auth/admin-login uses the same checks. |
| POST /auth/setup | token and password. Consumes one invitation and enables login. |
| POST /auth/firebase | idToken with verified email and matching project. |
| GET /auth/google and /auth/google/callback | Passport redirect and state validation. |
| GET /auth/me | Current sanitized user. |
| POST /auth/refresh and /auth/logout | Rotate or revoke session. |
| PATCH /auth/password | oldPassword if present and newPassword. |
| DELETE /auth/me | Customer soft deactivation. Retains history. |
| POST /auth/demo | Isolated development mode only. |
| GET /health | Database readiness information. |

## Customer

| Method and path | Body or response |
|---|---|
| GET /customer/dashboard | today, gym, trainer, profile, plans, weights, steps, dailyGoal, shareFitness, attendance, logs, feedback, memberships, invoices, payments and notifications. |
| PUT /customer/steps | date, steps from 0 to 250000, dailyGoal from 1 to 250000. Replaces that day's total. |
| POST /customer/weights | weightKg from 20 to 500 and optional notes. Append only. |
| PUT /customer/preferences | shareFitness boolean, fitnessObjective, optional targetWeightKg, targetPhysiqueDescription, experienceLevel and preferences. |
| PATCH /customer/notifications | Optional id. An empty object marks all read. |
| POST /onboarding and GET /onboarding/me | Save and read the original questionnaire. |
| POST /workout/generate | goal, level, duration, equipment or saved preferences. Returns a plan. |
| GET or DELETE /workout/me | Resolve the current workout or archive a personal plan. |
| GET or POST /todos | Filter by date or add date and exerciseName. |
| PATCH or DELETE /todos/:id | Set completed, optional setsCompleted, repsCompleted string, weightUsed in kg, or delete own item. |
| GET /todos/stats and /todos/streak | Completion and streak summaries. |
| GET /diet and PATCH /diet/log | Existing meal plan and checks. |
| GET or PATCH /profile/me | Self profile, name and avatar. |
| GET or POST /wallpaper and GET /wallpaper/quote | Wallpaper preferences and quotes. |

Public media metadata remains at GET /media/onboarding and /media/workout-demos.

## Trainer

| Method and path | Body or response |
|---|---|
| GET /trainer/dashboard | customers, profile, plans, activity, schedule, recent and today. |
| GET /trainer/customers | Paged directory limited to active assignments. |
| GET /trainer/customers/:customerId | Assigned name, own plans and feedback. Profile, personal plan, weight, steps, attendance and logs require sharing. |
| POST /trainer/customers/:customerId/feedback | message up to 1000 characters. |
| POST /trainer/customers/:customerId/workouts | planName, goal, durationWeeks, effectiveFrom, days, optional previousId and trainerNotes. activate=true publishes a new version. |
| PUT /trainer/profile | specialization, experience in years, biography and availability. |

A template contains seven days in order. Each has focus, warmup, cooldown and exercises. Empty exercises mark rest. Each exercise requires name, numeric sets, reps string and rest string. Optional fields are weightKg, instructions and notes. At least one exercise is required.

## Owner

| Method and path | Body or response |
|---|---|
| GET /owner/dashboard?month=YYYY-MM | gym, metrics, monthly, customers, trainers, assignments, plans, memberships, invoices, payments, attendance, today and generatedAt. The authorized SPA derives CSV and printable reports from these records. |
| GET /owner/accounts | Paged directory. Optional role customer or trainer and status. |
| POST /owner/invitations | role customer or trainer, name and email. Returns setupUrl once. Resubmitting for a pending invite rotates it. |
| PATCH /owner/accounts/:id | name or accountStatus active or inactive. |
| POST /owner/assignments | customerId and trainerId. Ends the prior active link. |
| POST /owner/membership-plans | name, duration, durationUnit days or months, pricePaise, optional description and comma-separated benefits. |
| POST /owner/memberships | customerId, planId, startDate and optional dueDate. Returns membership and invoice. Same operation for renewals. |
| POST /owner/payments | invoiceId, positive integer amountPaise, paymentMethod cash, upi or bank_transfer, optional transactionReference and idempotencyKey of 16 to 100 characters. |
| POST /owner/payments for correction | invoiceId, reversalOf payment ID, transactionReference reason and a fresh idempotencyKey. Appends a full reversal. |
| POST /owner/attendance | customerId, optional out=true for checkout. |
| PUT /owner/settings | name, address, contact and IANA timezone. |

Both directories support page starting at 1, limit up to 100, search by name, sort by name, joinedAt or createdAt and order asc or desc. Responses include items, total, page and limit. Legacy /admin/overview, /admin/users and /admin/activity are gym-scoped owner endpoints. Activity returns audit events in pages of 50.

A payment retry must repeat the original request including the key. Never send card numbers, UPI credentials or secret authentication values in transaction references.
