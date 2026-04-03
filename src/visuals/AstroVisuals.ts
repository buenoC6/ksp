import * as THREE from 'three';

function randomRange(min: number, max: number): number {
    return min + Math.random() * (max - min);
}

function makeTexture(size: number, draw: (ctx: CanvasRenderingContext2D, size: number) => void): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;

    const context = canvas.getContext('2d');
    if (!context) {
        throw new Error('Impossible de creer le contexte 2D pour une texture procedurale.');
    }

    draw(context, size);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.needsUpdate = true;

    return texture;
}

function createEarthDiffuseMap(size: number): THREE.CanvasTexture {
    return makeTexture(size, (ctx, canvasSize) => {
        ctx.fillStyle = '#103e86';
        ctx.fillRect(0, 0, canvasSize, canvasSize);

        for (let i = 0; i < 160; i += 1) {
            const x = Math.random() * canvasSize;
            const y = Math.random() * canvasSize;
            const r = randomRange(canvasSize * 0.02, canvasSize * 0.085);
            const hue = randomRange(95, 125);
            const sat = randomRange(30, 55);
            const lig = randomRange(28, 45);
            ctx.fillStyle = `hsl(${hue}, ${sat}%, ${lig}%)`;
            ctx.beginPath();
            ctx.ellipse(x, y, r * randomRange(0.6, 1.4), r * randomRange(0.4, 1.2), randomRange(0, Math.PI), 0, Math.PI * 2);
            ctx.fill();
        }

        const polarGradient = ctx.createLinearGradient(0, 0, 0, canvasSize);
        polarGradient.addColorStop(0, 'rgba(220, 235, 255, 0.55)');
        polarGradient.addColorStop(0.12, 'rgba(220, 235, 255, 0.06)');
        polarGradient.addColorStop(0.88, 'rgba(220, 235, 255, 0.06)');
        polarGradient.addColorStop(1, 'rgba(220, 235, 255, 0.55)');
        ctx.fillStyle = polarGradient;
        ctx.fillRect(0, 0, canvasSize, canvasSize);
    });
}

function createEarthRoughnessMap(size: number): THREE.CanvasTexture {
    const texture = makeTexture(size, (ctx, canvasSize) => {
        ctx.fillStyle = '#2f2f2f';
        ctx.fillRect(0, 0, canvasSize, canvasSize);

        for (let i = 0; i < 170; i += 1) {
            const x = Math.random() * canvasSize;
            const y = Math.random() * canvasSize;
            const r = randomRange(canvasSize * 0.02, canvasSize * 0.08);
            const v = Math.round(randomRange(150, 230));
            ctx.fillStyle = `rgb(${v}, ${v}, ${v})`;
            ctx.beginPath();
            ctx.ellipse(x, y, r * randomRange(0.7, 1.5), r * randomRange(0.5, 1.3), randomRange(0, Math.PI), 0, Math.PI * 2);
            ctx.fill();
        }
    });
    texture.colorSpace = THREE.NoColorSpace;
    return texture;
}

function createCloudMap(size: number): THREE.CanvasTexture {
    return makeTexture(size, (ctx, canvasSize) => {
        ctx.clearRect(0, 0, canvasSize, canvasSize);

        for (let i = 0; i < 240; i += 1) {
            const x = Math.random() * canvasSize;
            const y = Math.random() * canvasSize;
            const r = randomRange(canvasSize * 0.01, canvasSize * 0.05);
            const alpha = randomRange(0.06, 0.22);
            const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
            gradient.addColorStop(0, `rgba(255,255,255,${alpha})`);
            gradient.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
    });
}

function createMoonDiffuseMap(size: number): THREE.CanvasTexture {
    return makeTexture(size, (ctx, canvasSize) => {
        ctx.fillStyle = '#8b8d92';
        ctx.fillRect(0, 0, canvasSize, canvasSize);

        for (let i = 0; i < 460; i += 1) {
            const x = Math.random() * canvasSize;
            const y = Math.random() * canvasSize;
            const r = randomRange(canvasSize * 0.003, canvasSize * 0.02);
            const shade = Math.round(randomRange(95, 180));
            ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
    });
}

function createMoonBumpMap(size: number): THREE.CanvasTexture {
    const texture = makeTexture(size, (ctx, canvasSize) => {
        ctx.fillStyle = '#7f7f7f';
        ctx.fillRect(0, 0, canvasSize, canvasSize);

        for (let i = 0; i < 320; i += 1) {
            const x = Math.random() * canvasSize;
            const y = Math.random() * canvasSize;
            const r = randomRange(canvasSize * 0.004, canvasSize * 0.03);

            const crater = ctx.createRadialGradient(x, y, 0, x, y, r);
            crater.addColorStop(0, 'rgba(220,220,220,0.38)');
            crater.addColorStop(0.55, 'rgba(90,90,90,0.26)');
            crater.addColorStop(1, 'rgba(128,128,128,0)');
            ctx.fillStyle = crater;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
    });
    texture.colorSpace = THREE.NoColorSpace;
    return texture;
}

function createSunMap(size: number): THREE.CanvasTexture {
    return makeTexture(size, (ctx, canvasSize) => {
        const center = canvasSize * 0.5;
        const radius = canvasSize * 0.5;

        const gradient = ctx.createRadialGradient(center, center, radius * 0.08, center, center, radius);
        gradient.addColorStop(0, '#fff6c2');
        gradient.addColorStop(0.35, '#ffd56a');
        gradient.addColorStop(0.7, '#ffae45');
        gradient.addColorStop(1, '#ff7a1f');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvasSize, canvasSize);

        for (let i = 0; i < 120; i += 1) {
            const x = Math.random() * canvasSize;
            const y = Math.random() * canvasSize;
            const r = randomRange(canvasSize * 0.01, canvasSize * 0.05);
            const alpha = randomRange(0.05, 0.16);
            const flare = ctx.createRadialGradient(x, y, 0, x, y, r);
            flare.addColorStop(0, `rgba(255,255,190,${alpha})`);
            flare.addColorStop(1, 'rgba(255,140,40,0)');
            ctx.fillStyle = flare;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
    });
}

function replaceMaterial(mesh: THREE.Mesh, material: THREE.Material): void {
    const current = mesh.material;
    if (Array.isArray(current)) {
        current.forEach((entry) => entry.dispose());
    } else {
        current.dispose();
    }
    mesh.material = material;
}

export interface EarthVisuals {
    clouds: THREE.Mesh;
    atmosphere: THREE.Mesh;
}

export interface SunVisuals {
    innerCorona: THREE.Mesh;
    outerCorona: THREE.Mesh;
}

export function applyEarthVisuals(mesh: THREE.Mesh, renderRadius: number): EarthVisuals {
    const earthMaterial = new THREE.MeshStandardMaterial({
        map: createEarthDiffuseMap(1024),
        roughnessMap: createEarthRoughnessMap(1024),
        roughness: 0.75,
        metalness: 0.02,
        emissive: new THREE.Color(0x0b1a37),
        emissiveIntensity: 0.06
    });
    replaceMaterial(mesh, earthMaterial);

    const cloudMaterial = new THREE.MeshPhongMaterial({
        map: createCloudMap(1024),
        transparent: true,
        opacity: 0.38,
        depthWrite: false
    });
    const clouds = new THREE.Mesh(new THREE.SphereGeometry(renderRadius * 1.017, 40, 40), cloudMaterial);

    const atmosphereMaterial = new THREE.MeshPhongMaterial({
        color: 0x6cabff,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(renderRadius * 1.035, 40, 40), atmosphereMaterial);

    return { clouds, atmosphere };
}

export function applyMoonVisuals(mesh: THREE.Mesh): void {
    const moonMaterial = new THREE.MeshStandardMaterial({
        map: createMoonDiffuseMap(1024),
        bumpMap: createMoonBumpMap(1024),
        bumpScale: 0.07,
        roughness: 0.92,
        metalness: 0,
        emissive: new THREE.Color(0x090909),
        emissiveIntensity: 0.03
    });
    replaceMaterial(mesh, moonMaterial);
}

export function applySunVisuals(mesh: THREE.Mesh, renderRadius: number): SunVisuals {
    const sunMaterial = new THREE.MeshStandardMaterial({
        map: createSunMap(1024),
        emissive: new THREE.Color(0xff9f3f),
        emissiveIntensity: 2.8,
        roughness: 1,
        metalness: 0
    });
    replaceMaterial(mesh, sunMaterial);

    const innerCorona = new THREE.Mesh(
        new THREE.SphereGeometry(renderRadius * 1.3, 40, 40),
        new THREE.MeshBasicMaterial({
            color: 0xffc46a,
            transparent: true,
            opacity: 0.16,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        })
    );

    const outerCorona = new THREE.Mesh(
        new THREE.SphereGeometry(renderRadius * 1.6, 32, 32),
        new THREE.MeshBasicMaterial({
            color: 0xff9440,
            transparent: true,
            opacity: 0.08,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        })
    );

    return { innerCorona, outerCorona };
}

