# GymForge graphics

## Écorché

[Charleeh / Écorché](https://github.com/Charleeh/ecorche) supplies the unmodified [Meshopt GLB](https://github.com/Charleeh/ecorche/blob/main/model/ecorche.meshopt.glb) at `client/public/models/human-anatomy.glb`. The model and screenshots of the rendered anatomy are licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Keep the credit, source links, change notice and license when redistributing. Distribute adaptations of the model under the same license.

BodyParts3D, © The Database Center for Life Science, CC Attribution 4.0 International. Z-Anatomy by Gauthier Kervyn, CC BY-SA 4.0, via BodyExplorer by Johan Bellander. See the [complete upstream attribution](client/public/models/ATTRIBUTION.md) for notices, selection and geometry changes. GymForge groups named meshes in memory, applies graphite and copper-gold target colors and frames selected regions. The front and rear fallbacks, including `client/public/images/fallbacks/anatomy.webp`, are rendered views with those changes. This asset has no animation tracks. It is for visualization only.

## Original project graphics

- `client/src/components/three/` holds the original procedural equipment geometry, grip and metal textures, studio lights, fabric and panel shaders, activity trails, hologram scene and exercise pose code. The studio reflection map is generated at runtime from light panels.
- `client/src/components/three/standing.json` is baked from the project's own posed athlete using `client/scripts/bakeAthlete.mjs`. It contains no customer information. Meshoptimizer is MIT licensed.
- `client/public/images/fallbacks/` contains original renders of the equipment, backgrounds, exercise poses and gold figure, with the separately licensed anatomy exception above. `client/public/images/training-floor.webp` was generated for GymForge with OpenAI image generation. No separate third-party stock attribution is required for these project graphics. No new license is granted for the application's own work.
- The six user-supplied reference screenshots were used for visual comparison only. They are not bundled.

## Typography and icons

Space Grotesk, Manrope and JetBrains Mono are distributed through their respective `client/node_modules/@fontsource-variable/` packages under the SIL Open Font License 1.1. Keep the bundled copyright and license notices with redistributed fonts. [Lucide](https://lucide.dev/license) icons are from `lucide-react` under the ISC license with MIT notices for Feather-derived icons. Retain the package notices.

## Obsidian Matrix Gold

- Local summit.webp and summit-mobile.webp under client/public/images are original OpenAI image generation output based on the user’s four-panel composition sheet. The mobile version is a compressed center crop. No external stock asset, attribution requirement or remote runtime URL was introduced. The reference sheet and linked site are not distributed.
- The local facets.webp, network.webp, dumbbell and panel posters are renders of the project’s own Three.js scenes. Valley.js creates the terrain, woven normal and roughness texture, contours and light paths procedurally using Three.js ImprovedNoise. Three.js and its addons are MIT licensed. Keep the upstream license with distributions.
- Font licenses are shipped in client/public as manrope-LICENSE.txt, space-grotesk-LICENSE.txt and jetbrains-mono-LICENSE.txt.

## V4 onboarding

The twenty-photo sheet in client/art/intake.png was generated for this project using OpenAI image generation. The gym option and responsive background derivatives use the supplied Crimson Steel gym and athlete originals under their existing terms. Rebuild derivatives with node scripts/intake.mjs from client. The Inter Latin variable font is served locally under the SIL Open Font License in client/public/inter-LICENSE.txt.
