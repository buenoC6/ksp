// src/missions/Artemis2Timeline.ts
// Génère la trajectoire Artemis II par intégration gravitationnelle (Terre + Lune + Soleil).
// Les waypoints sont stockés en coordonnées absolues (m) avec vélocité (m/s).

import * as THREE from 'three';
import { EARTH_MASS, EARTH_RADIUS, G, MOON_MASS, MOON_RADIUS, SUN_MASS } from '../constants';
import { Ephemerides } from '../physics/Ephemerides';

export interface MissionWaypoint {
    /** Temps mission en secondes depuis T-0 */
    missionTimeSeconds: number;
    /** Date absolue (ms UTC) */
    dateMs: number;
    /** Position absolue héliocentrique (m) */
    position: THREE.Vector3;
    /** Vélocité absolue (m/s) */
    velocity: THREE.Vector3;
    /** Phase de mission */
    phase: MissionPhase;
}

export type MissionPhase =
    | 'Décollage'
    | 'Orbite basse terrestre'
    | 'Injection trans-lunaire'
    | 'Transit aller'
    | 'Survol lunaire'
    | 'Transit retour'
    | 'Rentrée atmosphérique';

export interface MissionPhaseInfo {
    name: MissionPhase;
    startSeconds: number;
    endSeconds: number;
    color: number;
}

// --- Paramètres mission Artemis II (valeurs réalistes) ---
// Date de lancement prévue : septembre 2025
const LAUNCH_DATE_MS = Date.UTC(2025, 8, 1, 17, 0, 0); // 1er sept 2025, 17h UTC

// Profil temporel (secondes après T-0)
const T_ASCENT_END = 510;                      // ~8.5 min — fin d'ascension, insertion LEO
const T_LEO_END = 5_400;                       // 1h30 — fin orbite basse (1.5 orbites parking)
const T_TLI_BURN_END = 5_760;                  // TLI burn ~6 min
const T_OUTBOUND_END = 345_600;                // 4 jours
const T_FLYBY_CLOSEST = 388_800;               // ~4.5 jours — passage périlune
const T_FLYBY_END = 432_000;                   // 5 jours
const T_RETURN_END = 864_000;                   // 10 jours — amerrissage

const TOTAL_DURATION_SECONDS = T_RETURN_END;

// Orbite parking LEO
const LEO_ALTITUDE = 185_000;                  // 185 km
const LEO_RADIUS = EARTH_RADIUS + LEO_ALTITUDE;
const LEO_SPEED = Math.sqrt(G * EARTH_MASS / LEO_RADIUS); // ~7.79 km/s

// Vitesse après TLI (hyperbolic excess ~10.9 km/s relative Terre)
const TLI_SPEED = 10_840;

// Périlune
// Périlune ~8900 km au-dessus de la Lune (free return, pas d'insertion orbitale lunaire)

const INTEGRATION_STEP = 60;                   // 60 s entre waypoints pendant intégration

export const MISSION_PHASES: MissionPhaseInfo[] = [
    { name: 'Décollage', startSeconds: 0, endSeconds: T_ASCENT_END, color: 0xff6b4a },
    { name: 'Orbite basse terrestre', startSeconds: T_ASCENT_END, endSeconds: T_LEO_END, color: 0x4a9eff },
    { name: 'Injection trans-lunaire', startSeconds: T_LEO_END, endSeconds: T_TLI_BURN_END, color: 0xffd54a },
    { name: 'Transit aller', startSeconds: T_TLI_BURN_END, endSeconds: T_OUTBOUND_END, color: 0x8b5cf6 },
    { name: 'Survol lunaire', startSeconds: T_OUTBOUND_END, endSeconds: T_FLYBY_END, color: 0x10b981 },
    { name: 'Transit retour', startSeconds: T_FLYBY_END, endSeconds: T_RETURN_END - 1800, color: 0xf472b6 },
    { name: 'Rentrée atmosphérique', startSeconds: T_RETURN_END - 1800, endSeconds: T_RETURN_END, color: 0xff4444 }
];

function getPhaseAt(missionTimeSec: number): MissionPhase {
    for (const phase of MISSION_PHASES) {
        if (missionTimeSec >= phase.startSeconds && missionTimeSec < phase.endSeconds) {
            return phase.name;
        }
    }
    return 'Rentrée atmosphérique';
}

function gravitationalAcceleration(
    pos: THREE.Vector3,
    earthPos: THREE.Vector3,
    moonPos: THREE.Vector3,
    sunPos: THREE.Vector3
): THREE.Vector3 {
    const acc = new THREE.Vector3();
    const muEarth = G * EARTH_MASS;
    const muMoon = G * MOON_MASS;
    const muSun = G * SUN_MASS;

    const toEarth = earthPos.clone().sub(pos);
    const dEarth2 = toEarth.lengthSq();
    if (dEarth2 > 0) acc.addScaledVector(toEarth.normalize(), muEarth / dEarth2);

    const toMoon = moonPos.clone().sub(pos);
    const dMoon2 = toMoon.lengthSq();
    if (dMoon2 > 0) acc.addScaledVector(toMoon.normalize(), muMoon / dMoon2);

    const toSun = sunPos.clone().sub(pos);
    const dSun2 = toSun.lengthSq();
    if (dSun2 > 0) acc.addScaledVector(toSun.normalize(), muSun / dSun2);

    return acc;
}

function integrateStep(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    dt: number,
    earthPos: THREE.Vector3,
    moonPos: THREE.Vector3,
    sunPos: THREE.Vector3
): { position: THREE.Vector3; velocity: THREE.Vector3 } {
    // RK4
    const a1 = gravitationalAcceleration(pos, earthPos, moonPos, sunPos);
    const v1 = vel.clone();

    const p2 = pos.clone().addScaledVector(v1, dt * 0.5);
    const v2 = vel.clone().addScaledVector(a1, dt * 0.5);
    const a2 = gravitationalAcceleration(p2, earthPos, moonPos, sunPos);

    const p3 = pos.clone().addScaledVector(v2, dt * 0.5);
    const v3 = vel.clone().addScaledVector(a2, dt * 0.5);
    const a3 = gravitationalAcceleration(p3, earthPos, moonPos, sunPos);

    const p4 = pos.clone().addScaledVector(v3, dt);
    const v4 = vel.clone().addScaledVector(a3, dt);
    const a4 = gravitationalAcceleration(p4, earthPos, moonPos, sunPos);

    const newPos = pos.clone().addScaledVector(
        v1.add(v2.multiplyScalar(2)).add(v3.multiplyScalar(2)).add(v4),
        dt / 6
    );
    const newVel = vel.clone().addScaledVector(
        a1.add(a2.multiplyScalar(2)).add(a3.multiplyScalar(2)).add(a4),
        dt / 6
    );

    return { position: newPos, velocity: newVel };
}

/**
 * Génère toute la trajectoire Artemis II par intégration numérique.
 * Retourne ~14400 waypoints (10 jours @ 60s).
 */
export function generateArtemis2Trajectory(): MissionWaypoint[] {
    const waypoints: MissionWaypoint[] = [];

    // --- Phase 1 : Ascension (0 → T_ASCENT_END) ---
    // On simule une montée simplifiée : interpolation du sol à LEO
    const earthStateAtLaunch = Ephemerides.earthHeliocentric(LAUNCH_DATE_MS);
    const earthPos0 = earthStateAtLaunch.position;
    const earthVel0 = earthStateAtLaunch.velocity;

    // Direction de lancement : on part vers l'Est depuis Cape Canaveral
    // L'orbite LEO est inclinée à 28.5° (latitude de Canaveral)
    const launchNormal = new THREE.Vector3(0, Math.sin(0.497), Math.cos(0.497)).normalize();
    const launchEast = new THREE.Vector3(1, 0, 0);
    const launchUp = launchNormal.clone();

    // Ascension : interpolation linéaire d'altitude et de vitesse
    const ascentSteps = Math.ceil(T_ASCENT_END / INTEGRATION_STEP);
    for (let i = 0; i <= ascentSteps; i++) {
        const t = (i / ascentSteps) * T_ASCENT_END;
        const fraction = t / T_ASCENT_END;

        const altitude = EARTH_RADIUS + fraction * LEO_ALTITUDE;
        const speed = fraction * LEO_SPEED;

        // Gravity turn : commence vertical, finit horizontal
        const pitchAngle = (1 - fraction) * (Math.PI / 2);
        const upComponent = Math.sin(pitchAngle);
        const eastComponent = Math.cos(pitchAngle);

        const pos = earthPos0.clone()
            .addScaledVector(launchUp, altitude);
        const vel = earthVel0.clone()
            .addScaledVector(launchUp, speed * upComponent)
            .addScaledVector(launchEast, speed * eastComponent);

        waypoints.push({
            missionTimeSeconds: t,
            dateMs: LAUNCH_DATE_MS + t * 1000,
            position: pos,
            velocity: vel,
            phase: 'Décollage'
        });
    }

    // --- Phase 2 : LEO (T_ASCENT_END → T_LEO_END) ---
    // Orbite circulaire à 185 km
    const leoOrbitalPeriod = (2 * Math.PI * LEO_RADIUS) / LEO_SPEED;
    const leoSteps = Math.ceil((T_LEO_END - T_ASCENT_END) / INTEGRATION_STEP);
    for (let i = 1; i <= leoSteps; i++) {
        const t = T_ASCENT_END + (i / leoSteps) * (T_LEO_END - T_ASCENT_END);
        const angle = ((t - T_ASCENT_END) / leoOrbitalPeriod) * Math.PI * 2;
        const dateMs = LAUNCH_DATE_MS + t * 1000;

        const earthState = Ephemerides.earthHeliocentric(dateMs);

        const pos = earthState.position.clone()
            .addScaledVector(launchUp, LEO_RADIUS * Math.cos(angle))
            .addScaledVector(launchEast, LEO_RADIUS * Math.sin(angle));

        const vel = earthState.velocity.clone()
            .addScaledVector(launchUp, -LEO_SPEED * Math.sin(angle))
            .addScaledVector(launchEast, LEO_SPEED * Math.cos(angle));

        waypoints.push({
            missionTimeSeconds: t,
            dateMs,
            position: pos,
            velocity: vel,
            phase: 'Orbite basse terrestre'
        });
    }

    // --- Phase 3 : TLI burn (T_LEO_END → T_TLI_BURN_END) ---
    // Accélération progressive de LEO_SPEED à TLI_SPEED dans la direction prograde
    const tliSteps = Math.ceil((T_TLI_BURN_END - T_LEO_END) / INTEGRATION_STEP);
    const lastLeoWp = waypoints[waypoints.length - 1];
    const tliDirection = lastLeoWp.velocity.clone().sub(
        Ephemerides.earthHeliocentric(lastLeoWp.dateMs).velocity
    ).normalize();

    for (let i = 1; i <= tliSteps; i++) {
        const t = T_LEO_END + (i / tliSteps) * (T_TLI_BURN_END - T_LEO_END);
        const fraction = i / tliSteps;
        const dateMs = LAUNCH_DATE_MS + t * 1000;
        const earthState = Ephemerides.earthHeliocentric(dateMs);

        const currentSpeed = LEO_SPEED + (TLI_SPEED - LEO_SPEED) * fraction;
        const relativeToEarth = lastLeoWp.position.clone().sub(earthState.position);
        const currentAltitude = relativeToEarth.length();
        const radialDir = relativeToEarth.normalize();

        const pos = earthState.position.clone()
            .addScaledVector(radialDir, currentAltitude + fraction * 50_000);
        const vel = earthState.velocity.clone()
            .addScaledVector(tliDirection, currentSpeed);

        waypoints.push({
            missionTimeSeconds: t,
            dateMs,
            position: pos,
            velocity: vel,
            phase: 'Injection trans-lunaire'
        });
    }

    // --- Phases 4-7 : Intégration gravitationnelle libre ---
    // On intègre depuis la fin du TLI burn jusqu'à la fin de la mission
    const lastTliWp = waypoints[waypoints.length - 1];
    let currentPos = lastTliWp.position.clone();
    let currentVel = lastTliWp.velocity.clone();
    let currentTimeSec = T_TLI_BURN_END;

    // On doit orienter la trajectoire vers la Lune
    // Calculer où sera la Lune au moment du flyby (~4.5 jours)
    const flybyDateMs = LAUNCH_DATE_MS + T_FLYBY_CLOSEST * 1000;
    const moonStateAtFlyby = Ephemerides.moonGeocentric(flybyDateMs);
    const earthStateAtFlyby = Ephemerides.earthHeliocentric(flybyDateMs);
    const moonAbsoluteAtFlyby = earthStateAtFlyby.position.clone().add(moonStateAtFlyby.position);

    // Recalculer la vitesse initiale de croisière pour viser la Lune
    const earthStateAtTli = Ephemerides.earthHeliocentric(lastTliWp.dateMs);
    const toMoonDirection = moonAbsoluteAtFlyby.clone()
        .sub(currentPos)
        .normalize();

    // Vitesse de fuite par rapport à la Terre : ~3.2 km/s d'excès hyperbolique
    const relVelToEarth = currentVel.clone().sub(earthStateAtTli.velocity);
    const excessSpeed = relVelToEarth.length();
    // Recalibrer vers la Lune
    currentVel.copy(earthStateAtTli.velocity).addScaledVector(toMoonDirection, excessSpeed);

    const totalIntegrationSteps = Math.ceil((TOTAL_DURATION_SECONDS - T_TLI_BURN_END) / INTEGRATION_STEP);
    let sampleCounter = 0;
    const sampleRate = 1; // Chaque step

    for (let i = 0; i < totalIntegrationSteps; i++) {
        const dateMs = LAUNCH_DATE_MS + currentTimeSec * 1000;

        // Obtenir positions des corps à ce moment
        const earthState = Ephemerides.earthHeliocentric(dateMs);
        const moonGeo = Ephemerides.moonGeocentric(dateMs);
        const moonAbs = earthState.position.clone().add(moonGeo.position);
        const sunPos = new THREE.Vector3(0, 0, 0); // Soleil à l'origine

        const result = integrateStep(currentPos, currentVel, INTEGRATION_STEP, earthState.position, moonAbs, sunPos);
        currentPos = result.position;
        currentVel = result.velocity;
        currentTimeSec += INTEGRATION_STEP;

        // Vérifier si on est trop près de la Terre (pas sous la surface !)
        const distToEarth = currentPos.distanceTo(earthState.position);
        if (distToEarth < EARTH_RADIUS * 0.95 && currentTimeSec > T_OUTBOUND_END) {
            // On a touché l'atmosphère → fin de mission
            waypoints.push({
                missionTimeSeconds: currentTimeSec,
                dateMs: LAUNCH_DATE_MS + currentTimeSec * 1000,
                position: currentPos.clone(),
                velocity: currentVel.clone(),
                phase: 'Rentrée atmosphérique'
            });
            break;
        }

        sampleCounter++;
        if (sampleCounter % sampleRate === 0) {
            waypoints.push({
                missionTimeSeconds: currentTimeSec,
                dateMs: LAUNCH_DATE_MS + currentTimeSec * 1000,
                position: currentPos.clone(),
                velocity: currentVel.clone(),
                phase: getPhaseAt(currentTimeSec)
            });
        }
    }

    return waypoints;
}

export function getMissionDurationSeconds(): number {
    return TOTAL_DURATION_SECONDS;
}

export function getLaunchDateMs(): number {
    return LAUNCH_DATE_MS;
}

/** Interpole un waypoint à un temps mission arbitraire */
export function interpolateWaypoint(waypoints: readonly MissionWaypoint[], missionTimeSec: number): MissionWaypoint {
    if (waypoints.length === 0) {
        throw new Error('Aucun waypoint de mission disponible.');
    }

    if (missionTimeSec <= waypoints[0].missionTimeSeconds) {
        return { ...waypoints[0] };
    }

    const last = waypoints[waypoints.length - 1];
    if (missionTimeSec >= last.missionTimeSeconds) {
        return { ...last };
    }

    // Recherche binaire
    let lo = 0;
    let hi = waypoints.length - 1;
    while (lo < hi - 1) {
        const mid = (lo + hi) >>> 1;
        if (waypoints[mid].missionTimeSeconds <= missionTimeSec) {
            lo = mid;
        } else {
            hi = mid;
        }
    }

    const a = waypoints[lo];
    const b = waypoints[hi];
    const range = b.missionTimeSeconds - a.missionTimeSeconds;
    const t = range > 0 ? (missionTimeSec - a.missionTimeSeconds) / range : 0;

    return {
        missionTimeSeconds: missionTimeSec,
        dateMs: a.dateMs + (b.dateMs - a.dateMs) * t,
        position: a.position.clone().lerp(b.position, t),
        velocity: a.velocity.clone().lerp(b.velocity, t),
        phase: t < 0.5 ? a.phase : b.phase
    };
}

export function getAltitudeFromEarth(vesselPos: THREE.Vector3, earthPos: THREE.Vector3): number {
    return Math.max(0, vesselPos.distanceTo(earthPos) - EARTH_RADIUS);
}

export function getAltitudeFromMoon(vesselPos: THREE.Vector3, moonPos: THREE.Vector3): number {
    return Math.max(0, vesselPos.distanceTo(moonPos) - MOON_RADIUS);
}

export function getEarthRelativeSpeed(vesselVel: THREE.Vector3, earthVel: THREE.Vector3): number {
    return vesselVel.clone().sub(earthVel).length();
}



