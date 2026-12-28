# Obsidian Matrix Gold

## Implementation plan
1. Preserve the existing MERN schema, local demo boundary, verified role routing, ledger, backups, PWA isolation and workout APIs. Baseline production build and seven client and eleven server tests passed.
2. Reuse the global renderer, studio equipment and licensed muscle atlas. Add a locally stored mountain plate, a scroll-driven valley, gold materials and seven landing sections. Keep dashboard statistics tied to the existing query clients.
3. Verify role workflows against an isolated replica set, check Chrome with and without WebGL, review responsive captures and measure the production build.

See [schemas and role matrix](ARCHITECTURE.md), [API](API.md), [migration](MIGRATION.md), [environment and deployment](../README.md) and [asset credits](../ASSET_LICENSES.md).

## Implementation

The persistent background uses GlobalBackground and EnergyField. Valley.js builds a ridged height field around the same centerline used by a Catmull-Rom camera. Its packed procedural weave supplies normal perturbations, color and roughness. Native scroll drives camera position and a crossfade with the local summit artwork. The owner route uses instanced graphite panels. The page never requires WebGL for access. Mobile uses fewer vertices. Software GPUs and reduced motion get still artwork and a 2D activity display.

LandingPage and JourneyVisual present seven sections. Public rings and figures illustrate the product and carry no member statistics. GoldenActivityRings, TorusRings and ringGeometry.js use the existing step and checklist queries in the signed-in view. A session is complete when all linked checklist items are checked. Steps are manual daily totals. GoldenAthleteNetwork uses the assigned roster. The interface retains text alternatives for selection and navigation.

The existing React application, Express routes, isolated demo adapter, session cookies, role checks and MongoDB schema remain in place. This edition needs no data migration. No live data was imported and no deployment was performed. The earlier graphics review describes the preceding design.

## Chrome verification

[Desktop hero](gold/dumbbell.webp) · [Mobile hero](gold/mobile-home.webp) · [Valley](gold/scroll-valley.webp) · [Muscle viewer](gold/scene-anatomy.webp) · [Login](gold/gold-login.webp) · [Registration](gold/gold-register.webp) · [Customer](gold/scene-customer.webp) · [Trainer](gold/scene-trainer.webp) · [Owner](gold/scene-owner.webp) · [All captures](gold/README.md)

The client suite passed 9 tests, including camera clearance on forward and reverse scroll and ring geometry. The server suite passed 12 tests against isolated fixtures, including the replica set workflow and an offline middleware check. Server lint passed. Production build generated the service worker and 118 precache entries (3,779 KiB). Vite reported the lazy Three.js chunk at 671 kB minified and 173 kB compressed. The 6 MB anatomy model is loaded separately.

Public Chrome checks passed at 360, 768 and 1440 pixels with WebGL disabled. The smallest viewport also used reduced motion. Signed-in browser tests cover 390 and 1366 pixels, role redirects, trainer-created workouts, member completion and daily steps, invoices and partial payments, and cache removal at logout. The test server uses a temporary MongoDB replica set. Set CAPTURE_GOLD=1 when running the browser suite to write route captures to the server cache directory.

The live WebGL check moved from the hero down to the valley and back. Canvas opacity reached 0.92 at 710 pixels and returned to zero at the top. A local mobile Lighthouse run using an uncompressed Express static production build with WebGL disabled measured performance 68/100, accessibility 100/100, largest contentful paint 6.0 seconds and total blocking time 60 ms. Loading remains slow under mobile throttling. The accessibility score covers automated checks only.

## Limits

Chrome with software WebGL forced on for scene review produced highly variable browser callback rates over short 1.6-second samples. The owner view measured 14.7 callbacks per second, trainer 6.9, anatomy 1.4 and customer 6.2 to 55.9. GPU frame rates on physical phones and desktops remain unverified. The application normally selects static fallbacks for software GPUs. Browser captures used the local demo or temporary fixtures. The public network has illustrative figures. Real rosters and activity statistics are restricted to the signed-in views.

The supplied reference was a four-panel contact sheet. The preview URL was inaccessible, so the initial panorama is a local generated interpretation. The equipment uses a generated studio reflection environment. The licensed muscle model includes no verified exercise clips. The separate procedural movement examples remain illustrative and are not clinical or motion-capture demonstrations. Live Firebase, external email, AI services, hosting and production data were outside the isolated checks.
