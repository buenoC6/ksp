# AGENTS.md

## Project snapshot
- Small Vite + TypeScript + Three.js prototype for a KSP-like spatial simulator.
- Entry HTML is `index.html`; it provides a single `<canvas id="three-canvas">` and loads `src/main.ts`.
- Source scan found no repo-level AI/contributor instruction files; only `node_modules/**/README.md` matched.

## Core architecture
- `src/main.ts` is the composition root: it fetches the `Engine` singleton, creates `SpaceBody` instances (`Soleil`, `Terre`), computes the Earth's initial velocity with `OrbitalMath.circularVelocity(...)`, then adds only each body's `mesh` to the engine scene.
- `src/core/Engine.ts` owns the Three.js `scene`, `camera`, `renderer`, DOM canvas lookup, ambient light, resize handling, and startup of the render loop.
- `src/core/GameLoop.ts` is also a singleton; `Engine` injects itself via `setEngine()`, and the loop currently only calls `renderer.render(scene, camera)`.
- `src/entities/SpaceBody.ts` is the domain object wrapper around a Three.js sphere mesh plus physical data (`mass`, `radius`, `velocity`). `update(delta)` exists, but nothing currently calls it.
- `src/physics/OrbitalMath.ts` is the only physics helper; `circularVelocity(radius, massCentral)` returns a `THREE.Vector3` along +Y.
- `src/constants.ts` holds physical constants and the visual conversion factor `SCALE`; world positions/radii are authored in meters, then multiplied by `SCALE` before touching Three.js transforms.
- `src/shaders/*.glsl` exist but are not imported anywhere yet; do not assume a shader pipeline is wired up.

## Data flow and current limitations
- Current flow is `main.ts` -> `Engine.getInstance()` / `SpaceBody` creation -> `engine.addObject(body.mesh)` -> `GameLoop.render(...)`.
- There is no scene/entity registry in `Engine`, so adding simulation updates requires keeping references to `SpaceBody` objects somewhere other than the Three.js scene.
- Because `SpaceBody.update()` is unused, bodies are currently static even though velocity is stored.

## Build and run workflows
- Install deps with the existing lockfile/tooling already in the repo; both `package-lock.json` and `yarn.lock` are present, so prefer not to switch package managers casually.
- Dev server: `npm run dev`
- Production build: `npm run build`
- Preview built app: `npm run preview`
- As of 2026-04-03, `npm run build` fails in `src/core/GameLoop.ts` because `delta` is computed but unused and `tsconfig.json` enables `noUnusedLocals`.
- There are no test or lint scripts configured in `package.json`.

## TypeScript and coding conventions
- `tsconfig.json` is strict: `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, and `noUncheckedSideEffectImports` are enabled.
- Module mode is bundler-oriented (`moduleResolution: "bundler"`, `noEmit: true`, `allowImportingTsExtensions: true`). The codebase currently mixes extensionless imports and explicit `.ts` imports (example: `src/core/GameLoop.ts`). Preserve nearby style instead of normalizing unrelated files.
- Comments, UI text, and domain names are French (`Soleil`, `Terre`, `Boucle d’animation`); match that terminology when extending existing modules.
- Singleton access is the established pattern for engine lifecycle classes (`Engine.getInstance()`, `GameLoop.getInstance()`). Reuse it unless you are intentionally refactoring the app structure.
- When adding visual objects, keep the meter-to-render scaling consistent by applying `SCALE` exactly where `SpaceBody` does today.

## Files to inspect before changing behavior
- Bootstrapping/render ownership: `src/main.ts`, `src/core/Engine.ts`, `src/core/GameLoop.ts`
- Physical state + visual scaling: `src/entities/SpaceBody.ts`, `src/constants.ts`
- Orbital initialization: `src/physics/OrbitalMath.ts`
- DOM entry point assumptions: `index.html`

