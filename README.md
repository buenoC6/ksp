# ksp-simu

Prototype Vite + TypeScript + Three.js d’un simulateur spatial inspiré de KSP.

## Fonctionnalités actuelles

- Soleil / Terre / Lune avec rendu amélioré
- Positions Terre/Lune pilotées par des éphémérides simplifiées datées
- HUD avec date/heure simulées et états orbitaux
- HUD compact avec date/heure simulées, boutons de vue et panneau vaisseau
- Double vue :
  - `Flight View` : vue rapprochée sur le vaisseau avec floating origin
  - `Map View` : vue système avec orbites et trajectoire prédictive
- Contrôles vaisseau :
  - `M` : bascule Flight / Map
  - boutons UI : `Vue en vol` / `Carte du système`
  - `Z` / `S` : pousse / réduit la poussée (throttle)
  - `Q` / `D` : lacet gauche / droite
  - `A` / `E` : tangage

## Commandes

```powershell
Set-Location "C:\Users\Alexi\source\repos\ksp-simu"
npm run dev
```

```powershell
Set-Location "C:\Users\Alexi\source\repos\ksp-simu"
npm run build
```

## Architecture rapide

- `src/main.ts` : composition root, création de la scène, astres, vaisseau et logique d’update
- `src/core/Engine.ts` : moteur de rendu, bloom, caméra, floating origin
- `src/core/SimulationClock.ts` : temps simulé
- `src/entities/SpaceBody.ts` : astres cinématiques / rendu des corps
- `src/entities/Vessel.ts` : vaisseau dynamique piloté par les forces
- `src/physics/Ephemerides.ts` : Terre/Lune en fonction de la date
- `src/physics/PhysicsSolver.ts` : intégrateur RK4
- `src/input/InputManager.ts` : clavier
- `src/visuals/PredictedTrajectory.ts` : trajectoire prédictive du vaisseau
- `src/visuals/AstroVisuals.ts` : shaders/textures Terre/Lune/Soleil

## Notes

- Les astres restent en mode cinématique (éphémérides)
- Le vaisseau est en mode dynamique (RK4 + gravité)
- La précision physique est plus élevée qu’au début du projet, mais reste simplifiée par rapport à des éphémérides JPL complètes


