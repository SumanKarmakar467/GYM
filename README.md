# GymForge 2.0

**V3 release hold.** Read [the readiness matrix and runbook](docs/V3-RELEASE.md) before starting or deploying. Login now requires MongoDB, private Redis, an independent OTP_HMAC_SECRET, SMTP_URL and SMTP_FROM. Tests use an isolated Redis at TEST_REDIS_URL (default redis://127.0.0.1:16387). Existing pre-V3 sessions require a new login.

[Crimson Steel V2 setup, integrations and file inventory](docs/CRIMSON.md) | [Archived Gold design](docs/GOLD.md)

One React application and one Express API support independent athletes, gym customers, coaches and gym owners. Existing fitness features remain under the customer workspace. The landing page remains public.

- [Product scope and verification](docs/PRD.md)
- [Architecture, schema and permissions](docs/ARCHITECTURE.md)
- [API contracts](docs/API.md)
- [Backup, migration and owner setup](docs/MIGRATION.md)
- [Change inventory](docs/FILES.md)

## Local development

Use Node 24, npm and a MongoDB replica set or Atlas cluster. A standalone mongod cannot support the transactions used here. Install in both directories with `npm ci`. Create missing .env files from their adjacent .env.example templates. Preserve any existing files. Use a separate development database.

1. Set REDIS_URL, OTP_HMAC_SECRET, SMTP_URL, SMTP_FROM, MONGO_URI and MONGO_DB_NAME in server/.env. Set JWT_SECRET and JWT_REFRESH_SECRET to distinct high-entropy values. Generate each independently with `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`. Set FRONTEND_URL to http://localhost:5173 and PORT to 5000.
2. Point VITE_LOCAL_API_URL at http://localhost:5000/api. Leave VITE_API_URL empty locally or set it explicitly to that origin and path. Set VITE_FIREBASE_* and the corresponding server FIREBASE_PROJECT_ID for Google popup sign-in. Passport uses GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_CALLBACK_URL. Register the exact callback and authorized domains in the provider consoles.
3. ANTHROPIC_API_KEY enables Claude. Without it the existing local programming rules generate a plan. GYM_CURRENCY defaults to INR and GYM_TIMEZONE to Asia/Kolkata. Keep demo and fallback disabled for normal use.
4. In server run `npm run dev`. In another terminal run `npm run dev` from client. Check /api/health for MongoDB. Run the migration review before signing into an existing database.
5. Use public registration for independent customers. For a gym, follow [owner setup](docs/MIGRATION.md). Invite trainers and customers from the owner's directory. Deliver setup links privately after verifying the recipient.

## Checks

Run `npm test` and `npm run lint` in server. The suite starts an isolated single-node replica set. The first run downloads MongoDB unless MONGOMS_SYSTEM_BINARY points to a compatible local executable. No application database is used by the tests. Run `npm test` and `npm run build` in client. For the browser suite build with VITE_API_URL=/api, then run `npm run test:browser` in server with local Chrome installed. For this local Windows workspace the downloaded test binary is available from server via `$env:MONGOMS_SYSTEM_BINARY=(Resolve-Path ../.cache/mongod.exe).Path`. It is ignored by Git. The suite serves that bundle with a temporary API on loopback. It needs the client dev dependencies installed. Screenshots use the ignored .cache directory in the current working directory.

## Deployment checklist

Run `npm run check:env` from server with the target environment loaded. It checks production configuration without contacting providers or displaying values. A successful check does not establish connectivity.

- For an existing Render service, set missing values directly in Environment. Blueprint updates skip new `sync: false` settings. Set FRONTEND_URL to the exact production HTTPS origin. Use a Redis connection URI for REDIS_URL, a verified sender for SMTP_FROM and the provider's SMTP connection URI for SMTP_URL. URL-encode credentials. Render Free blocks outbound ports 25, 465 and 587. Use STARTTLS on port 2525 if supported by your provider. The Blueprint generates OTP_HMAC_SECRET when absent. For an independently managed service generate a separate random secret of at least 32 characters and share it across replicas. Preserve existing JWT and MongoDB values.
- Use /api/health/ready for Render's health check. A 404 suggests the wrong release or API host. A 503 indicates one or more dependency checks failed. Require 200 and a controlled login test before rollout.
- In Vercel, check the production domain, deployed commit, client root and VITE_API_URL. Open the production alias instead of a branch or immutable deployment URL. If a clean Chrome profile shows the current UI, close old tabs and unregister the stale worker for this origin under DevTools > Application > Service Workers, then reload.

- Back up and rehearse on staging. Review previously tracked legacy server/.local-db files and Git history as sensitive. Never publish them as static content. Rotate any exposed credentials and invalidate old sessions. The application ignores that directory.
- Render uses render.yaml with server as the root and npm start. Provision shared secrets and readiness checks first. Set secrets in the provider. Use NODE_ENV=production, DISABLE_LOCAL_DB_FALLBACK=true, ALLOW_PRODUCTION_LOCAL_DB_FALLBACK=false, ENABLE_DEMO_LOGIN=false and RETRY_MONGO=true. Restrict Atlas network access to authorized egress addresses. Use a dedicated least-privilege database user with index creation privileges during provisioning.
- On Vercel select client as root, Vite, npm run build and dist. client/vercel.json provides SPA rewrites and service worker headers. Set VITE_API_URL to the HTTPS API URL ending in /api before building. Production defaults to /api and requires an actual reverse proxy if left relative. The checked-in SPA rewrite alone does not proxy requests.
- Prefer same-site HTTPS hosts such as app.example.org and api.example.org. Set FRONTEND_URL to exact trusted origins, comma-separated, without paths or trailing slashes. The first is used for invitations and OAuth redirects. Configure TRUST_PROXY_HOPS=1 only behind exactly one trusted forwarding proxy that overwrites client-supplied addresses. Check rate limiting from different IPs. Separate vercel.app and onrender.com sites may encounter browser third-party cookie blocking.
- Verify /api/health, migrations, account setup, Google login, refresh, logout, membership and receipt flows, install and update on a physical mobile device before opening access. Coordinate SPA, service worker and API rollout. Stop writes before rollback. No command automatically deploys or migrates production.

## Isolated demo

V3 authentication requires MongoDB even for development. The legacy file-based demo cannot provide shared OTP sessions. Only a development process with no MONGO_URI and DISABLE_LOCAL_DB_FALLBACK=false can use server/.dev-db. Use ENABLE_DEMO_LOGIN=true and VITE_ENABLE_DEMO_LOGIN=true only for a disposable local demo. Legacy customer tools can use that mode. Gym workspaces and all financial operations require MongoDB. Never put real personal data in the demo.

See [V4 performance checks and release gates](docs/V4-PERFORMANCE.md) before deploying.
