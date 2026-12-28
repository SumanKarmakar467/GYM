# GymForge graphics review

Open [GymForge](http://localhost:5173/) with the Vite server running. Under [Movement guide](http://localhost:5173/#movement), select Push-up and then Anatomy. Select Latissimus dorsi for the rear view. The workout detail page also offers a 3D guide.

## Chrome captures

| Scene | What to look for |
|---|---|
| [Landing](dumbbell.png) and [mobile](mobile.png) | Three stepped weight sizes, orange grip rails, warm edge lighting and a floating contact shadow. Pointer and scroll adjust the camera view. |
| [Fabric render](silk.webp) | Thin copper curves on a displaced graphite surface. The page dims this layer behind text. |
| [Anatomy](scene-anatomy.png) and [rear view](scene-back.png) | Selectable muscle meshes with brighter primary and darker secondary highlights. Drag, zoom or use the controls. |
| [Customer](scene-customer.png) | On December 25 the local demo had 6,840 of 8,000 steps, no completed session and three of five checklist items. The middle ring is empty by design. Choose a date to see its records. |
| [Trainer](scene-trainer.png) | Coach and up to six connected figures. Search and the selector cover the whole assigned roster. The profile link opens the selected customer. |
| [Owner](scene-owner.png) and [panels](grid.png) | Raised panels and metallic seams. The dashboard reduces contrast for readability. The full-strength render shows the pattern. |
| [Authentication](plates.png) | Login and registration use the same plate and dumbbell studio. This scene follows the written brief. |

These are development captures using local demo accounts. They show intermediate animation frames. The owner capture preceded a small increase in background opacity. The six supplied screenshots guided the designs. No screenshots were used as page backgrounds.

## Verification and limits

- The production build generated the PWA. Vite warned about the lazy Three.js module at 671 kB minified, 173 kB gzip. The anatomy GLB is 6.0 MB and loads on demand.
- Seven client tests and eleven isolated server tests passed. Server lint and the Chrome owner, trainer and customer workflows passed. Public routes were checked with WebGL disabled at 360, 768 and 1440 pixels, including reduced motion at 360, decoding both anatomy posters, password visibility and horizontal overflow.
- Short Chrome requestAnimationFrame samples at 1220 by 820 measured 57.4 callbacks/s for the customer view, 55.5 for owner, 10.0 for trainer and 0.6 for anatomy. These are browser callback rates during local tests, not GPU render rates. The heavy WebGL scenes were forced onto software rendering for inspection. Normal software rendering uses still images. Hardware desktop and mobile frame targets remain unverified.
- Lighthouse mobile on the uncompressed local production build in Chrome with WebGL disabled scored 64/100 performance and 100/100 accessibility. Largest contentful paint was 6.1 seconds and total blocking time was 210 ms. The previous run scored 58 with 7.4 seconds and 320 ms. These single runs can vary with machine load. Initial load time still needs work.
- Mobile posters reduce the dumbbell from 131 to 41 kB and the fabric from 284 to 65 kB. The background is static on small screens. Reduced motion and unavailable WebGL use still views. The static anatomy views show chest or back, with other muscle names and exercises available as text.
- The licensed anatomy model has no skeletal workout clips. The Mixamo directory contains only a README. Movement shows existing procedural examples separately from the muscle viewer. These are illustrative examples, without professional motion capture or form validation. The equipment uses procedural studio reflections. The activity rings use Canvas 2D for the luminous trails.
- See [asset credits and licenses](../../ASSET_LICENSES.md), including the CC BY-SA anatomy renders.

## Implementation files

Paths below are relative to the project root. The workspace includes other pre-existing application changes.

- Integration under `client/` includes `index.html`, `src/App.jsx`, `src/components/AuthShell.jsx`, `src/components/workout/WorkoutThreeViewer.jsx`, `src/hooks/useAdaptiveQuality.js` and pages under `src/pages/` in `LandingPage.jsx`, `WorkoutDetailPage.jsx`, `customer/Customer.jsx` and `trainer/Trainer.jsx`.
- Scene modules in [client/src/components/three](../../client/src/components/three/) include HeroScene, Studio, StudioFloor, Equipment, FloatingTitaniumDumbbell, FloatingWeightPlates, GlobalBackground, EnergyField, LiquidEnergyField, ArchitecturalGrid, FrameBudget, SceneFallback, AnatomyScene, InteractiveAnatomy, Movement, GoldenActivityRings, GoldenAthleteNetwork and Holograms. Supporting files include muscleGroups.js, activityMetrics.js, athlete.js and standing.json.
- Styling under `client/src/styles/` includes tokens.css, scenes.css, anatomy.css, landing.css and auth.css.
- [Rendered posters](../../client/public/images/fallbacks/), [anatomy and attribution](../../client/public/models/), `client/scripts/bakeAthlete.mjs`, `client/tests/graphics.test.js`, `server/tests/visual.mjs`, `ASSET_LICENSES.md` and the captures in this directory accompany the implementation.
