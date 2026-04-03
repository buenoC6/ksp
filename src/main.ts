// src/main.ts
// Simulation Artemis II — Mode timeline avec trajectoire pré-calculée.
import * as THREE from 'three';
import {
    BLOOM_SETTINGS,
    DISTANCE_SCALE,
    EARTH_MASS,
    EARTH_ORBITAL_PERIOD_SECONDS,
    EARTH_RADIUS,
    EARTH_ROTATION_PERIOD_SECONDS,
    EARTH_ROTATION_PHASE_AT_EPOCH,
    MOON_MASS,
    MOON_ORBITAL_PERIOD_SECONDS,
    MOON_RADIUS,
    MOON_ROTATION_PERIOD_SECONDS,
    MOON_ROTATION_PHASE_AT_EPOCH,
    SOLAR_SYSTEM_REFERENCE_EPOCH_MS,
    STAR_GLARE_SETTINGS,
    STARFIELD_LAYERS,
    SUN_LIGHT_SETTINGS,
    SUN_MASS,
    SUN_RADIUS,
    SUN_ROTATION_PERIOD_SECONDS,
    SUN_ROTATION_PHASE_AT_EPOCH
} from './constants';
import { Engine } from './core/Engine';
import { SpaceBody } from './entities/SpaceBody';
import { Ephemerides } from './physics/Ephemerides';
import { applyEarthVisuals, applyMoonVisuals, applySunVisuals } from './visuals/AstroVisuals';
import {
    generateArtemis2Trajectory,
    interpolateWaypoint,
    getAltitudeFromEarth,
    getAltitudeFromMoon,
    getEarthRelativeSpeed,
    getMissionDurationSeconds,
    MISSION_PHASES
} from './missions/Artemis2Timeline';
import { MissionHud } from './ui/MissionHud';
import type { MissionTelemetry } from './ui/MissionHud';

// ─── Constantes visuelles ────────────────────────────────────────
const ORBIT_SEGMENTS = 256;
const STAR_TEXTURE_SIZE = { width: 4096, height: 2048 };

// Vecteurs réutilisables
const SUN_WORLD_POSITION = new THREE.Vector3();
const EARTH_EPH_POS = new THREE.Vector3();
const EARTH_EPH_VEL = new THREE.Vector3();
const MOON_REL_POS = new THREE.Vector3();
const MOON_REL_VEL = new THREE.Vector3();
const MOON_ABS_POS = new THREE.Vector3();
const MOON_ABS_VEL = new THREE.Vector3();
const STARFIELD_CAM_DIR = new THREE.Vector3();
const STARFIELD_BODY_POS = new THREE.Vector3();
const STARFIELD_BODY_DIR = new THREE.Vector3();

// ─── Types ──────────────────────────────────────────────────────
type StarLayerConfig = (typeof STARFIELD_LAYERS)[number];

interface BrightBodySource {
    object3d: THREE.Object3D;
    glareStrength: number;
}

interface StarLayerInstance {
    mesh: THREE.Mesh;
    material: THREE.MeshBasicMaterial;
    baseOpacity: number;
    rotationSpeed: number;
}

type ViewMode = 'flight' | 'map';

// ─── Fonctions utilitaires (fond étoilé) ────────────────────────

function colorToCss(color: THREE.Color, alpha: number): string {
    const r = Math.round(THREE.MathUtils.clamp(color.r, 0, 1) * 255);
    const g = Math.round(THREE.MathUtils.clamp(color.g, 0, 1) * 255);
    const b = Math.round(THREE.MathUtils.clamp(color.b, 0, 1) * 255);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: THREE.Color, alpha: number): void {
    const glow = size * 1.08;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, glow);
    gradient.addColorStop(0, colorToCss(color, alpha));
    gradient.addColorStop(0.06, colorToCss(color, alpha * 0.78));
    gradient.addColorStop(0.16, colorToCss(color, alpha * 0.18));
    gradient.addColorStop(1, colorToCss(color, 0));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, glow, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = colorToCss(new THREE.Color(1, 1, 1).lerp(color, 0.22), Math.min(alpha * 1.08 + 0.1, 0.92));
    ctx.beginPath();
    ctx.arc(x, y, Math.max(size * 0.065, 0.22), 0, Math.PI * 2);
    ctx.fill();
}

function sampleStarColor(layer: StarLayerConfig, magnitude: number): THREE.Color {
    const family = Math.random();
    let hue: number;
    if (family < 0.12) hue = THREE.MathUtils.randFloat(0.08, 0.14);
    else if (family < 0.22) hue = THREE.MathUtils.randFloat(0.0, 0.04);
    else hue = THREE.MathUtils.randFloat(0.54, 0.66);

    const saturation = THREE.MathUtils.randFloat(layer.saturation * 0.35, layer.saturation);
    const lightness = THREE.MathUtils.lerp(layer.lightnessMin, layer.lightnessMax, magnitude);
    return new THREE.Color().setHSL(hue, saturation, lightness);
}

function createStarfieldTexture(layer: StarLayerConfig): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = STAR_TEXTURE_SIZE.width;
    canvas.height = STAR_TEXTURE_SIZE.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Impossible de créer le contexte 2D du fond étoilé.');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let i = 0; i < layer.count; i++) {
        const mag = THREE.MathUtils.lerp(0.1, 1, Math.pow(Math.random(), 3.2));
        const x = Math.random() * canvas.width;
        const y = Math.random() * canvas.height;
        const size = THREE.MathUtils.lerp(layer.sizeMin, layer.sizeMax, Math.pow(mag, 0.65));
        const alpha = THREE.MathUtils.lerp(0.12, 0.62, mag) * layer.opacity;
        const color = sampleStarColor(layer, mag);
        drawStar(ctx, x, y, size, color, alpha);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.needsUpdate = true;
    return texture;
}

function createStarLayer(layer: StarLayerConfig): StarLayerInstance {
    const geometry = new THREE.SphereGeometry(layer.outerRadius, 48, 32);
    const material = new THREE.MeshBasicMaterial({
        map: createStarfieldTexture(layer),
        transparent: true,
        opacity: layer.opacity,
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: true,
        blending: THREE.NormalBlending
    });
    material.toneMapped = false;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = -20;
    mesh.rotation.set(
        THREE.MathUtils.randFloatSpread(0.15),
        THREE.MathUtils.randFloatSpread(0.15),
        THREE.MathUtils.randFloatSpread(0.15)
    );
    return { mesh, material, baseOpacity: layer.opacity, rotationSpeed: layer.rotationSpeed };
}

function updateStarfield(layers: StarLayerInstance[], camera: THREE.PerspectiveCamera, brightBodies: BrightBodySource[], delta: number): void {
    camera.getWorldDirection(STARFIELD_CAM_DIR);
    let strongest = 0;
    for (const body of brightBodies) {
        body.object3d.getWorldPosition(STARFIELD_BODY_POS);
        STARFIELD_BODY_DIR.copy(STARFIELD_BODY_POS).sub(camera.position);
        if (STARFIELD_BODY_DIR.lengthSq() === 0) continue;
        STARFIELD_BODY_DIR.normalize();
        const alignment = STARFIELD_CAM_DIR.dot(STARFIELD_BODY_DIR);
        const vis = body.glareStrength * THREE.MathUtils.smoothstep(alignment, Math.cos(STAR_GLARE_SETTINGS.glareOuterAngle), Math.cos(STAR_GLARE_SETTINGS.glareInnerAngle));
        if (vis > strongest) strongest = vis;
    }
    const exposure = THREE.MathUtils.clamp(1 - strongest * STAR_GLARE_SETTINGS.globalFade, 0.22, 1);
    for (const layer of layers) {
        layer.mesh.position.copy(camera.position);
        layer.mesh.rotation.y += layer.rotationSpeed * delta;
        layer.mesh.rotation.x += layer.rotationSpeed * 0.15 * delta;
        layer.material.opacity = THREE.MathUtils.lerp(layer.baseOpacity * 0.18, layer.baseOpacity, exposure);
    }
}

function createOrbitLine(
    samplePos: (timeMs: number) => THREE.Vector3,
    periodSec: number, color: number, opacity: number, refTimeMs: number
): THREE.LineLoop {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < ORBIT_SEGMENTS; i++) {
        const stepSec = (i / ORBIT_SEGMENTS) * periodSec;
        pts.push(samplePos(refTimeMs + stepSec * 1000).multiplyScalar(DISTANCE_SCALE));
    }
    const geometry = new THREE.BufferGeometry().setFromPoints(pts);
    const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity });
    return new THREE.LineLoop(geometry, material);
}

function createSunHalo(radius: number): THREE.Mesh {
    return new THREE.Mesh(
        new THREE.SphereGeometry(radius, 48, 48),
        new THREE.MeshBasicMaterial({
            color: 0xffd27f, transparent: true,
            opacity: SUN_LIGHT_SETTINGS.haloOpacity,
            blending: THREE.AdditiveBlending, depthWrite: false
        })
    );
}

// ═══════════════════════════════════════════════════════════════════
//  INITIALISATION
// ═══════════════════════════════════════════════════════════════════

const engine = Engine.getInstance();
engine.setBloom(BLOOM_SETTINGS);

// Lumières
engine.addObject(new THREE.HemisphereLight(0x9ac4ff, 0x101522, SUN_LIGHT_SETTINGS.hemisphereIntensity));

// ── Soleil ───────────────────────────────────────────────────────
const sun = new SpaceBody({
    name: 'Soleil', mass: SUN_MASS, radius: SUN_RADIUS,
    position: new THREE.Vector3(0, 0, 0),
    color: 0xffc857, emissiveColor: 0xffae42, emissiveIntensity: 3.2,
    rotation: { periodSeconds: SUN_ROTATION_PERIOD_SECONDS, angleAtEpoch: SUN_ROTATION_PHASE_AT_EPOCH, epochMs: SOLAR_SYSTEM_REFERENCE_EPOCH_MS }
});
engine.addObject(sun.object3d);

const sunVisuals = applySunVisuals(sun.mesh, sun.renderRadius);
sun.object3d.add(sunVisuals.innerCorona);
sun.object3d.add(sunVisuals.outerCorona);
sun.object3d.add(createSunHalo(sun.renderRadius * 1.45));

const sunlight = new THREE.PointLight(0xfff2c2, SUN_LIGHT_SETTINGS.pointIntensity, 0, SUN_LIGHT_SETTINGS.pointDecay);
sun.object3d.add(sunlight);

const brightBodies: BrightBodySource[] = [{ object3d: sun.object3d, glareStrength: 1 }];

// ── Fond étoilé ─────────────────────────────────────────────────
const starLayers = STARFIELD_LAYERS.map(l => createStarLayer(l));
for (const layer of starLayers) engine.addBackgroundObject(layer.mesh);
updateStarfield(starLayers, engine.camera, brightBodies, 0);

// ── Terre ────────────────────────────────────────────────────────
const earth = new SpaceBody({
    name: 'Terre', mass: EARTH_MASS, radius: EARTH_RADIUS,
    color: 0x2e7dff, emissiveColor: 0x102744, emissiveIntensity: 0.4,
    rotation: { periodSeconds: EARTH_ROTATION_PERIOD_SECONDS, angleAtEpoch: EARTH_ROTATION_PHASE_AT_EPOCH, epochMs: SOLAR_SYSTEM_REFERENCE_EPOCH_MS }
});
engine.addObject(earth.object3d);
const earthVisuals = applyEarthVisuals(earth.mesh, earth.renderRadius);
earth.object3d.add(earthVisuals.clouds);
earth.object3d.add(earthVisuals.nightLights);
earth.object3d.add(earthVisuals.atmosphere);

// ── Lune ─────────────────────────────────────────────────────────
const moon = new SpaceBody({
    name: 'Lune', mass: MOON_MASS, radius: MOON_RADIUS,
    color: 0xc7ced9, emissiveColor: 0x1c1c24, emissiveIntensity: 0.12,
    rotation: { periodSeconds: MOON_ROTATION_PERIOD_SECONDS, angleAtEpoch: MOON_ROTATION_PHASE_AT_EPOCH, epochMs: SOLAR_SYSTEM_REFERENCE_EPOCH_MS }
});
engine.addObject(moon.object3d);
applyMoonVisuals(moon.mesh);

const allBodies = [sun, earth, moon] as const;

// ── Orbites visuelles ────────────────────────────────────────────
const refTime = Date.now();
const earthOrbitLine = createOrbitLine(
    (t) => Ephemerides.earthHeliocentric(t).position,
    EARTH_ORBITAL_PERIOD_SECONDS, 0x2f7eff, 0.35, refTime
);
engine.addObject(earthOrbitLine);

const moonOrbitLine = createOrbitLine(
    (t) => Ephemerides.moonGeocentric(t).position,
    MOON_ORBITAL_PERIOD_SECONDS, 0xd9dde5, 0.5, refTime
);
engine.addObject(moonOrbitLine);

// ═══════════════════════════════════════════════════════════════════
//  TRAJECTOIRE ARTEMIS II
// ═══════════════════════════════════════════════════════════════════

console.time('Génération trajectoire Artemis II');
const missionWaypoints = generateArtemis2Trajectory();
console.timeEnd('Génération trajectoire Artemis II');
console.log(`Waypoints générés : ${missionWaypoints.length}`);

const totalDuration = getMissionDurationSeconds();

// Vaisseau Orion (marker visuel)
const vesselGroup = new THREE.Group();
const vesselMarker = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0x66e7ff })
);
vesselGroup.add(vesselMarker);

// Halo lumineux autour du vaisseau
const vesselGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 16, 16),
    new THREE.MeshBasicMaterial({
        color: 0x66e7ff, transparent: true, opacity: 0.25,
        blending: THREE.AdditiveBlending, depthWrite: false
    })
);
vesselGroup.add(vesselGlow);

// Lumière vaisseau
const vesselLight = new THREE.PointLight(0x88ccff, 0.6, 12, 2);
vesselGroup.add(vesselLight);

engine.addObject(vesselGroup);

// ── Ligne de trajectoire ─────────────────────────────────────────
function buildTrajectoryLine(): THREE.Line {
    const positions: number[] = [];
    const colors: number[] = [];

    const step = Math.max(1, Math.floor(missionWaypoints.length / 500));
    for (let i = 0; i < missionWaypoints.length; i += step) {
        const wp = missionWaypoints[i];
        const p = wp.position.clone().multiplyScalar(DISTANCE_SCALE);
        positions.push(p.x, p.y, p.z);

        const phaseInfo = MISSION_PHASES.find(ph => wp.missionTimeSeconds >= ph.startSeconds && wp.missionTimeSeconds < ph.endSeconds);
        const color = new THREE.Color(phaseInfo ? phaseInfo.color : 0xffffff);
        colors.push(color.r, color.g, color.b);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

    const material = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.8
    });

    const line = new THREE.Line(geometry, material);
    line.renderOrder = 10;
    return line;
}

const trajectoryLine = buildTrajectoryLine();
engine.addObject(trajectoryLine);

// ═══════════════════════════════════════════════════════════════════
//  SYNCHRONISATION DES CORPS
// ═══════════════════════════════════════════════════════════════════

function syncBodies(dateMs: number): void {
    const earthState = Ephemerides.earthHeliocentric(dateMs);
    EARTH_EPH_POS.copy(earthState.position);
    EARTH_EPH_VEL.copy(earthState.velocity);
    earth.setState(EARTH_EPH_POS, EARTH_EPH_VEL);

    const moonState = Ephemerides.moonGeocentric(dateMs);
    MOON_REL_POS.copy(moonState.position);
    MOON_REL_VEL.copy(moonState.velocity);
    MOON_ABS_POS.copy(EARTH_EPH_POS).add(MOON_REL_POS);
    MOON_ABS_VEL.copy(EARTH_EPH_VEL).add(MOON_REL_VEL);
    moon.setState(MOON_ABS_POS, MOON_ABS_VEL);

    for (const body of allBodies) body.syncToTime(dateMs);
}

// ═══════════════════════════════════════════════════════════════════
//  ÉTAT DE LA SIMULATION
// ═══════════════════════════════════════════════════════════════════

let currentMissionTime = 0;
let isPlaying = false;
let playbackSpeed = 100;


// ═══════════════════════════════════════════════════════════════════
//  INTERFACE MISSION
// ═══════════════════════════════════════════════════════════════════

const hudRoot = document.getElementById('simulation-ui');
let missionHud: MissionHud | null = null;

if (hudRoot instanceof HTMLElement) {
    missionHud = new MissionHud(hudRoot, MISSION_PHASES, totalDuration);

    missionHud.setOnTimelineChange((timeSec) => {
        currentMissionTime = timeSec;
        updateSimulation();
    });

    missionHud.setOnPlayPause(() => {
        isPlaying = !isPlaying;
        missionHud?.setPlaying(isPlaying);
    });

    missionHud.setOnSpeedChange((speed) => {
        playbackSpeed = speed;
        missionHud?.setActiveSpeed(speed);
    });

    missionHud.setOnMapViewRequested(() => applyViewMode('map'));
    missionHud.setOnFlightViewRequested(() => applyViewMode('flight'));

    missionHud.setPlaying(false);
    missionHud.setActiveSpeed(playbackSpeed);
}

// ═══════════════════════════════════════════════════════════════════
//  VUES
// ═══════════════════════════════════════════════════════════════════

function applyViewMode(mode: ViewMode): void {
    earthOrbitLine.visible = mode === 'map';
    moonOrbitLine.visible = mode === 'map';
    trajectoryLine.visible = true;

    if (mode === 'map') {
        engine.camera.near = 0.1;
        engine.camera.far = 6e4;
        engine.camera.updateProjectionMatrix();
        engine.setRenderOrigin(null);
        engine.controls.minDistance = 2;
        engine.controls.maxDistance = 6000;
        engine.setFollowTarget(earth.object3d, new THREE.Vector3(0, 18, 42));
    } else {
        engine.camera.near = 0.001;
        engine.camera.far = 2000;
        engine.camera.updateProjectionMatrix();
        engine.setRenderOrigin(null);
        engine.controls.minDistance = 0.3;
        engine.controls.maxDistance = 200;
        engine.setFollowTarget(vesselGroup, new THREE.Vector3(0, 2, 5));
    }
}

// ═══════════════════════════════════════════════════════════════════
//  MISE À JOUR DE LA SIMULATION
// ═══════════════════════════════════════════════════════════════════

function updateSimulation(): void {
    const wp = interpolateWaypoint(missionWaypoints, currentMissionTime);

    syncBodies(wp.dateMs);

    vesselGroup.position.copy(wp.position).multiplyScalar(DISTANCE_SCALE);

    const relVel = wp.velocity.clone().sub(earth.getVelocity());
    if (relVel.lengthSq() > 0.01) {
        const forward = relVel.normalize();
        const lookTarget = vesselGroup.position.clone().addScaledVector(forward, DISTANCE_SCALE);
        vesselGroup.lookAt(lookTarget);
    }

    moonOrbitLine.position.copy(earth.object3d.position);

    const altEarth = getAltitudeFromEarth(wp.position, earth.getPosition());
    const altMoon = getAltitudeFromMoon(wp.position, moon.getPosition());
    const speed = getEarthRelativeSpeed(wp.velocity, earth.getVelocity());
    const distMoon = wp.position.distanceTo(moon.getPosition());

    const telemetry: MissionTelemetry = {
        missionTimeSeconds: currentMissionTime,
        totalDurationSeconds: totalDuration,
        phase: wp.phase,
        dateUtc: new Date(wp.dateMs),
        altitudeEarthKm: altEarth / 1000,
        altitudeMoonKm: altMoon / 1000,
        speedKmPerSecond: speed / 1000,
        distanceToMoonKm: distMoon / 1000
    };

    missionHud?.update(telemetry);
}

// ═══════════════════════════════════════════════════════════════════
//  BOUCLE DE RENDU
// ═══════════════════════════════════════════════════════════════════

engine.addUpdatable({
    update(delta: number): void {
        updateStarfield(starLayers, engine.camera, brightBodies, delta);
    }
});

let sunPulseTime = 0;
engine.addUpdatable({
    update(delta: number): void {
        sunPulseTime += delta;
        sunVisuals.update(delta, engine.camera.position);
        sun.object3d.getWorldPosition(SUN_WORLD_POSITION);
        earthVisuals.update(engine.camera.position, SUN_WORLD_POSITION);
        earthVisuals.clouds.rotation.y = earth.getSelfRotationAngle() * 1.002;

        sunVisuals.innerCorona.scale.setScalar(1 + Math.sin(sunPulseTime * 0.7) * 0.009);
        sunVisuals.outerCorona.scale.setScalar(1 + Math.sin(sunPulseTime * 0.55 + 1.2) * 0.013);
    }
});

let glowTime = 0;
engine.addUpdatable({
    update(delta: number): void {
        glowTime += delta;
        const pulse = 0.2 + Math.sin(glowTime * 3) * 0.08;
        (vesselGlow.material as THREE.MeshBasicMaterial).opacity = pulse;
    }
});

engine.addUpdatable({
    update(delta: number): void {
        if (isPlaying) {
            currentMissionTime = Math.min(currentMissionTime + delta * playbackSpeed, totalDuration);
            if (currentMissionTime >= totalDuration) {
                isPlaying = false;
                missionHud?.setPlaying(false);
            }
        }
        updateSimulation();
    }
});

// ═══════════════════════════════════════════════════════════════════
//  DÉMARRAGE
// ═══════════════════════════════════════════════════════════════════

applyViewMode('map');
updateSimulation();
