// src/main.ts
import * as THREE from 'three';
import {
    AU,
    DISTANCE_SCALE,
    EARTH_MASS,
    EARTH_ORBIT_INCLINATION,
    EARTH_RADIUS,
    MOON_MASS,
    MOON_ORBIT_INCLINATION,
    MOON_ORBIT_RADIUS,
    MOON_RADIUS,
    STAR_GLARE_SETTINGS,
    STARFIELD_LAYERS,
    SUN_MASS,
    SUN_RADIUS
} from './constants';
import { Engine } from './core/Engine';
import { SpaceBody } from './entities/SpaceBody';
import { OrbitalMath } from './physics/OrbitalMath';
import { applyEarthVisuals, applyMoonVisuals, applySunVisuals } from './visuals/AstroVisuals';

const ORBIT_SEGMENTS = 256;
const STARFIELD_CAMERA_DIRECTION = new THREE.Vector3();
const STARFIELD_BODY_POSITION = new THREE.Vector3();
const STARFIELD_BODY_DIRECTION = new THREE.Vector3();
const STAR_TEXTURE_SIZE = { width: 4096, height: 2048 };

function createOrbitLine(radius: number, inclination: number, color: number, opacity: number): THREE.LineLoop {
    const points: THREE.Vector3[] = [];

    for (let index = 0; index < ORBIT_SEGMENTS; index += 1) {
        const angle = (index / ORBIT_SEGMENTS) * Math.PI * 2;
        points.push(
            OrbitalMath
                .orbitPosition(radius, angle, inclination)
                .multiplyScalar(DISTANCE_SCALE)
        );
    }

    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const material = new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity
    });

    return new THREE.LineLoop(geometry, material);
}

function createSunHalo(radius: number): THREE.Mesh {
    const geometry = new THREE.SphereGeometry(radius, 48, 48);
    const material = new THREE.MeshBasicMaterial({
        color: 0xffd27f,
        transparent: true,
        opacity: 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    return new THREE.Mesh(geometry, material);
}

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

function colorToCss(color: THREE.Color, alpha: number): string {
    const red = Math.round(THREE.MathUtils.clamp(color.r, 0, 1) * 255);
    const green = Math.round(THREE.MathUtils.clamp(color.g, 0, 1) * 255);
    const blue = Math.round(THREE.MathUtils.clamp(color.b, 0, 1) * 255);

    return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function drawStar(
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    color: THREE.Color,
    alpha: number
): void {
    const glow = size * 1.08;
    const gradient = context.createRadialGradient(x, y, 0, x, y, glow);
    gradient.addColorStop(0, colorToCss(color, alpha));
    gradient.addColorStop(0.06, colorToCss(color, alpha * 0.78));
    gradient.addColorStop(0.16, colorToCss(color, alpha * 0.18));
    gradient.addColorStop(1, colorToCss(color, 0));

    context.fillStyle = gradient;
    context.beginPath();
    context.arc(x, y, glow, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = colorToCss(new THREE.Color(1, 1, 1).lerp(color, 0.22), Math.min(alpha * 1.08 + 0.1, 0.92));
    context.beginPath();
    context.arc(x, y, Math.max(size * 0.065, 0.22), 0, Math.PI * 2);
    context.fill();
}

function sampleStarColor(layer: StarLayerConfig, magnitude: number): THREE.Color {
    const family = Math.random();
    let hue: number;

    if (family < 0.12) {
        hue = THREE.MathUtils.randFloat(0.08, 0.14);
    } else if (family < 0.22) {
        hue = THREE.MathUtils.randFloat(0.0, 0.04);
    } else {
        hue = THREE.MathUtils.randFloat(0.54, 0.66);
    }

    const saturation = THREE.MathUtils.randFloat(layer.saturation * 0.35, layer.saturation);
    const lightness = THREE.MathUtils.lerp(layer.lightnessMin, layer.lightnessMax, magnitude);

    return new THREE.Color().setHSL(hue, saturation, lightness);
}

function createStarfieldTexture(layer: StarLayerConfig): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = STAR_TEXTURE_SIZE.width;
    canvas.height = STAR_TEXTURE_SIZE.height;

    const context = canvas.getContext('2d');
    if (!context) {
        throw new Error('Impossible de créer le contexte 2D du fond étoilé.');
    }

    context.clearRect(0, 0, canvas.width, canvas.height);

    for (let index = 0; index < layer.count; index += 1) {
        const magnitude = THREE.MathUtils.lerp(0.1, 1, Math.pow(Math.random(), 3.2));
        const x = Math.random() * canvas.width;
        const y = Math.random() * canvas.height;
        const size = THREE.MathUtils.lerp(layer.sizeMin, layer.sizeMax, Math.pow(magnitude, 0.65));
        const alpha = THREE.MathUtils.lerp(0.12, 0.62, magnitude) * layer.opacity;
        const color = sampleStarColor(layer, magnitude);

        drawStar(context, x, y, size, color, alpha);

        if (magnitude > 0.95) {
            context.strokeStyle = colorToCss(color, alpha * 0.06);
            context.lineWidth = 1;
            context.beginPath();
            context.moveTo(x - size * 0.45, y);
            context.lineTo(x + size * 0.45, y);
            context.moveTo(x, y - size * 0.45);
            context.lineTo(x, y + size * 0.45);
            context.stroke();
        }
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
        depthTest: false,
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

    return {
        mesh,
        material,
        baseOpacity: layer.opacity,
        rotationSpeed: layer.rotationSpeed,
    };
}

function createDeepStarfield(): StarLayerInstance[] {
    return STARFIELD_LAYERS.map((layer) => createStarLayer(layer));
}

function updateStarfield(
    layers: StarLayerInstance[],
    camera: THREE.PerspectiveCamera,
    brightBodies: BrightBodySource[],
    delta: number
): void {
    camera.getWorldDirection(STARFIELD_CAMERA_DIRECTION);

    let strongestVisibility = 0;

    for (const brightBody of brightBodies) {
        brightBody.object3d.getWorldPosition(STARFIELD_BODY_POSITION);
        STARFIELD_BODY_DIRECTION.copy(STARFIELD_BODY_POSITION).sub(camera.position);

        if (STARFIELD_BODY_DIRECTION.lengthSq() === 0) {
            continue;
        }

        STARFIELD_BODY_DIRECTION.normalize();
        const alignment = STARFIELD_CAMERA_DIRECTION.dot(STARFIELD_BODY_DIRECTION);
        const visibility = brightBody.glareStrength * THREE.MathUtils.smoothstep(
            alignment,
            Math.cos(STAR_GLARE_SETTINGS.glareOuterAngle),
            Math.cos(STAR_GLARE_SETTINGS.glareInnerAngle)
        );

        if (visibility > strongestVisibility) {
            strongestVisibility = visibility;
        }
    }

    const exposure = THREE.MathUtils.clamp(1 - strongestVisibility * STAR_GLARE_SETTINGS.globalFade, 0.22, 1);

    for (const layer of layers) {
        layer.mesh.position.copy(camera.position);
        layer.mesh.rotation.y += layer.rotationSpeed * delta;
        layer.mesh.rotation.x += layer.rotationSpeed * 0.15 * delta;
        layer.material.opacity = THREE.MathUtils.lerp(layer.baseOpacity * 0.18, layer.baseOpacity, exposure);
    }
}

const engine = Engine.getInstance();

const hemisphereLight = new THREE.HemisphereLight(0x87b9ff, 0x0f1118, 0.12);
engine.addObject(hemisphereLight);

const sun = new SpaceBody({
    name: 'Soleil',
    mass: SUN_MASS,
    radius: SUN_RADIUS,
    position: new THREE.Vector3(0, 0, 0),
    color: 0xffc857,
    emissiveColor: 0xffae42,
    emissiveIntensity: 3.2
});
engine.addObject(sun.object3d);

const sunVisuals = applySunVisuals(sun.mesh, sun.renderRadius);
sun.object3d.add(sunVisuals.innerCorona);
sun.object3d.add(sunVisuals.outerCorona);

const sunHalo = createSunHalo(sun.renderRadius * 1.45);
sun.object3d.add(sunHalo);

const sunlight = new THREE.PointLight(0xfff2c2, 3.5, 0, 2);
sunlight.position.set(0, 0, 0);
sun.object3d.add(sunlight);

const brightBodies: BrightBodySource[] = [
    {
        object3d: sun.object3d,
        glareStrength: 1
    }
];

const starLayers = createDeepStarfield();
for (const layer of starLayers) {
    engine.addObject(layer.mesh);
}
updateStarfield(starLayers, engine.camera, brightBodies, 0);
engine.addUpdatable({
    update(delta: number): void {
        updateStarfield(starLayers, engine.camera, brightBodies, delta);
    }
});

const earthOrbit = createOrbitLine(AU, EARTH_ORBIT_INCLINATION, 0x2f7eff, 0.35);
engine.addObject(earthOrbit);

const earth = new SpaceBody({
    name: 'Terre',
    mass: EARTH_MASS,
    radius: EARTH_RADIUS,
    color: 0x2e7dff,
    emissiveColor: 0x102744,
    emissiveIntensity: 0.4,
    orbit: {
        center: sun.object3d,
        radius: AU,
        angularSpeed: OrbitalMath.angularSpeed(AU, sun.mass),
        inclination: EARTH_ORBIT_INCLINATION,
        phase: 0.35
    }
});
engine.addObject(earth.object3d);
engine.addUpdatable(earth);

const earthVisuals = applyEarthVisuals(earth.mesh, earth.renderRadius);
earth.object3d.add(earthVisuals.clouds);
earth.object3d.add(earthVisuals.atmosphere);

const moon = new SpaceBody({
    name: 'Lune',
    mass: MOON_MASS,
    radius: MOON_RADIUS,
    color: 0xc7ced9,
    emissiveColor: 0x1c1c24,
    emissiveIntensity: 0.12,
    orbit: {
        center: earth.object3d,
        radius: MOON_ORBIT_RADIUS,
        angularSpeed: OrbitalMath.angularSpeed(MOON_ORBIT_RADIUS, earth.mass),
        inclination: MOON_ORBIT_INCLINATION,
        phase: 1.2
    }
});
engine.addObject(moon.object3d);
engine.addUpdatable(moon);
applyMoonVisuals(moon.mesh);

const moonOrbit = createOrbitLine(MOON_ORBIT_RADIUS, MOON_ORBIT_INCLINATION, 0xd9dde5, 0.5);
moonOrbit.position.copy(earth.object3d.position);
engine.addObject(moonOrbit);
engine.addUpdatable({
    update(): void {
        moonOrbit.position.copy(earth.object3d.position);
    }
});

let sunPulseTime = 0;
engine.addUpdatable({
    update(delta: number): void {
        sunPulseTime += delta;

        // Rotation subtile des astres pour renforcer la perception 3D.
        sun.mesh.rotation.y += delta * 0.08;
        earth.mesh.rotation.y += delta * 0.32;
        earthVisuals.clouds.rotation.y += delta * 0.5;
        moon.mesh.rotation.y += delta * 0.06;

        const innerPulse = 1 + Math.sin(sunPulseTime * 1.1) * 0.025;
        const outerPulse = 1 + Math.sin(sunPulseTime * 0.8 + 1.2) * 0.04;
        sunVisuals.innerCorona.scale.setScalar(innerPulse);
        sunVisuals.outerCorona.scale.setScalar(outerPulse);
    }
});

engine.setFollowTarget(earth.object3d, new THREE.Vector3(0, 6, 18));
