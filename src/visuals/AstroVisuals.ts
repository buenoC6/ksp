import * as THREE from 'three';

const EARTH_DIFFUSE_PATH = '/textures/earth/earth_truecolor_2048.jpg';
const EARTH_CLOUDS_PATH = '/textures/earth/earth_clouds_1024.png';
const EARTH_NIGHT_PATH = '/textures/earth/earth_lights_2048.png';
const MOON_DIFFUSE_PATH = '/textures/moon/moon_diffuse_1024.jpg';
const MOON_BUMP_PATH = '/textures/moon/moon_bump_1024.jpg';

const textureLoader = new THREE.TextureLoader();

const EARTH_ATMOSPHERE_VERTEX = `
varying vec3 vWorldNormal;
varying vec3 vWorldPosition;

void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
`;

const EARTH_ATMOSPHERE_FRAGMENT = `
uniform vec3 uCameraPosition;
uniform vec3 uSunDirection;
uniform vec3 uRayleighColor;
uniform vec3 uMieColor;
uniform vec3 uHorizonColor;
uniform float uRayleighStrength;
uniform float uMieStrength;
uniform float uHorizonStrength;
uniform float uAltitude;
uniform float uDensityFalloff;
uniform float uIntensity;

varying vec3 vWorldNormal;
varying vec3 vWorldPosition;

void main() {
    vec3 normal = normalize(vWorldNormal);
    vec3 viewDir = normalize(uCameraPosition - vWorldPosition);
    vec3 sunDir = normalize(uSunDirection);

    float nDotV = max(dot(normal, viewDir), 0.0);
    float nDotL = dot(normal, sunDir);
    float vDotL = max(dot(viewDir, sunDir), 0.0);

    float rayleigh = pow(1.0 - nDotV, 2.9) * smoothstep(-0.2, 0.85, nDotL);
    float mie = pow(vDotL, 8.5) * smoothstep(-0.08, 0.95, nDotL);
    float horizon = pow(1.0 - abs(dot(normal, viewDir)), 1.8);
    float density = exp(-uAltitude * uDensityFalloff);

    vec3 color =
        uRayleighColor * rayleigh * uRayleighStrength * density +
        uMieColor * mie * uMieStrength * density +
        uHorizonColor * horizon * uHorizonStrength * density;

    float alpha = clamp((rayleigh * 0.62 + mie * 0.2 + horizon * 0.42) * uIntensity * density, 0.0, 0.52);

    gl_FragColor = vec4(color, alpha);
}
`;

const EARTH_NIGHT_VERTEX = `
varying vec2 vUv;
varying vec3 vWorldNormal;

void main() {
    vUv = uv;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const EARTH_NIGHT_FRAGMENT = `
uniform sampler2D uNightTexture;
uniform vec3 uSunDirection;
uniform float uIntensity;

varying vec2 vUv;
varying vec3 vWorldNormal;

void main() {
    float ndl = dot(normalize(vWorldNormal), normalize(uSunDirection));
    float nightMask = smoothstep(0.2, -0.18, ndl);

    vec3 lights = texture2D(uNightTexture, vUv).rgb;
    vec3 color = lights * nightMask * uIntensity;
    float alpha = clamp(max(color.r, max(color.g, color.b)), 0.0, 0.85);

    gl_FragColor = vec4(color, alpha);
}
`;

const SUN_CORONA_VERTEX = `
varying vec3 vWorldNormal;
varying vec3 vWorldPosition;
varying vec2 vUv;

void main() {
    vUv = uv;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
`;

const SUN_CORONA_FRAGMENT = `
uniform vec3 uCameraPosition;
uniform vec3 uColor;
uniform float uTime;
uniform float uAlpha;
uniform float uAltitude;
uniform float uDensityFalloff;

varying vec3 vWorldNormal;
varying vec3 vWorldPosition;
varying vec2 vUv;

void main() {
    vec3 viewDir = normalize(uCameraPosition - vWorldPosition);
    float ndv = 1.0 - max(dot(normalize(vWorldNormal), viewDir), 0.0);
    float rim = pow(ndv, 1.55);
    float haze = pow(ndv, 0.68) * 0.56;
    float noise = sin(vUv.y * 8.0 + uTime * 0.38) * 0.5 + sin(vUv.x * 7.0 - uTime * 0.34) * 0.5;
    float pulse = 0.97 + noise * 0.015;
    float density = exp(-uAltitude * uDensityFalloff);
    float alpha = (rim + haze) * uAlpha * pulse * density;
    gl_FragColor = vec4(uColor, alpha);
}
`;

const SUN_SURFACE_VERTEX = `
varying vec2 vUv;

void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SUN_SURFACE_FRAGMENT = `
uniform sampler2D uSurfaceTexture;
uniform float uTime;
uniform float uGlow;

varying vec2 vUv;

float turbulence(vec2 uv, float t) {
    float a = sin((uv.x * 42.0 + t * 0.85));
    float b = sin((uv.y * 36.0 - t * 1.1));
    float c = sin((uv.x + uv.y) * 30.0 + t * 0.62);
    return (a + b + c) * 0.166;
}

void main() {
    vec4 base = texture2D(uSurfaceTexture, vUv);
    float flow = turbulence(vUv, uTime);
    vec3 hot = vec3(1.0, 0.74, 0.34) * max(flow, 0.0) * 0.52;
    vec3 warm = vec3(1.0, 0.54, 0.2) * abs(flow) * 0.32;
    vec3 color = (base.rgb + hot + warm) * uGlow;
    gl_FragColor = vec4(color, 1.0);
}
`;

function makeTexture(size: number, draw: (ctx: CanvasRenderingContext2D, size: number) => void): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;

    const context = canvas.getContext('2d');
    if (!context) {
        throw new Error('Impossible de créer le contexte 2D pour une texture procédurale.');
    }

    draw(context, size);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.needsUpdate = true;
    return texture;
}

function createEarthFallback(size: number): THREE.CanvasTexture {
    return makeTexture(size, (ctx, canvasSize) => {
        const gradient = ctx.createLinearGradient(0, 0, 0, canvasSize);
        gradient.addColorStop(0, '#5b88c9');
        gradient.addColorStop(0.5, '#2f5f9e');
        gradient.addColorStop(1, '#17355d');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvasSize, canvasSize);
    });
}

function createCloudFallback(size: number): THREE.CanvasTexture {
    return makeTexture(size, (ctx, canvasSize) => {
        ctx.clearRect(0, 0, canvasSize, canvasSize);
        for (let i = 0; i < 360; i += 1) {
            const x = Math.random() * canvasSize;
            const y = Math.random() * canvasSize;
            const r = (0.01 + Math.random() * 0.04) * canvasSize;
            const alpha = 0.24 + Math.random() * 0.38;
            const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
            grad.addColorStop(0, `rgba(255,255,255,${alpha})`);
            grad.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
    });
}

function createNightFallback(size: number): THREE.CanvasTexture {
    return makeTexture(size, (ctx, canvasSize) => {
        ctx.fillStyle = '#04060a';
        ctx.fillRect(0, 0, canvasSize, canvasSize);

        for (let i = 0; i < 700; i += 1) {
            const x = Math.random() * canvasSize;
            const y = Math.random() * canvasSize;
            const radius = (0.001 + Math.random() * 0.004) * canvasSize;
            const alpha = 0.22 + Math.random() * 0.45;
            const glow = ctx.createRadialGradient(x, y, 0, x, y, radius * 3.2);
            glow.addColorStop(0, `rgba(255, 196, 110, ${alpha})`);
            glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(x, y, radius * 3.2, 0, Math.PI * 2);
            ctx.fill();
        }
    });
}

function createMoonDiffuseMap(size: number): THREE.CanvasTexture {
    return makeTexture(size, (ctx, canvasSize) => {
        ctx.fillStyle = '#8b8d92';
        ctx.fillRect(0, 0, canvasSize, canvasSize);

        for (let i = 0; i < 420; i += 1) {
            const x = Math.random() * canvasSize;
            const y = Math.random() * canvasSize;
            const r = (0.003 + Math.random() * 0.018) * canvasSize;
            const shade = Math.round(95 + Math.random() * 90);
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

        for (let i = 0; i < 300; i += 1) {
            const x = Math.random() * canvasSize;
            const y = Math.random() * canvasSize;
            const r = (0.004 + Math.random() * 0.028) * canvasSize;

            const crater = ctx.createRadialGradient(x, y, 0, x, y, r);
            crater.addColorStop(0, 'rgba(220,220,220,0.35)');
            crater.addColorStop(0.6, 'rgba(90,90,90,0.28)');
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
        const gradient = ctx.createRadialGradient(center, center, radius * 0.06, center, center, radius);
        gradient.addColorStop(0, '#fff9de');
        gradient.addColorStop(0.24, '#ffe08c');
        gradient.addColorStop(0.58, '#ffb956');
        gradient.addColorStop(1, '#ff7f26');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvasSize, canvasSize);

        for (let i = 0; i < 520; i += 1) {
            const x = Math.random() * canvasSize;
            const y = Math.random() * canvasSize;
            const r = (0.004 + Math.random() * 0.03) * canvasSize;
            const alpha = 0.035 + Math.random() * 0.08;
            const plume = ctx.createRadialGradient(x, y, 0, x, y, r);
            plume.addColorStop(0, `rgba(255,230,145,${alpha})`);
            plume.addColorStop(0.65, `rgba(255,170,70,${alpha * 0.55})`);
            plume.addColorStop(1, 'rgba(255,120,40,0)');
            ctx.fillStyle = plume;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
    });
}

function configureColorTexture(texture: THREE.Texture): void {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
}

function configureDataTexture(texture: THREE.Texture): void {
    texture.colorSpace = THREE.NoColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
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
    atmosphere: THREE.Object3D;
    nightLights: THREE.Mesh;
    update(cameraPosition: THREE.Vector3, sunWorldPosition: THREE.Vector3): void;
}

export interface SunVisuals {
    innerCorona: THREE.Mesh;
    outerCorona: THREE.Mesh;
    update(delta: number, cameraPosition: THREE.Vector3): void;
}

export function applyEarthVisuals(mesh: THREE.Mesh, renderRadius: number): EarthVisuals {
    const surfaceMaterial = new THREE.MeshStandardMaterial({
        map: createEarthFallback(1024),
        roughness: 0.86,
        metalness: 0.0,
        emissive: new THREE.Color(0x020409),
        emissiveIntensity: 0
    });
    replaceMaterial(mesh, surfaceMaterial);

    textureLoader.load(
        EARTH_DIFFUSE_PATH,
        (texture) => {
            configureColorTexture(texture);
            surfaceMaterial.map = texture;
            surfaceMaterial.needsUpdate = true;
        },
        undefined,
        () => {
            console.warn('Texture Terre true-color introuvable, fallback procédural conservé.');
        }
    );

    const cloudFallback = createCloudFallback(1024);
    const cloudsMaterial = new THREE.MeshStandardMaterial({
        color: 0xf5f8ff,
        map: cloudFallback,
        alphaMap: cloudFallback,
        transparent: true,
        opacity: 0.22,
        depthTest: true,
        depthWrite: false,
        roughness: 1,
        metalness: 0,
        emissive: new THREE.Color(0x1e2a36),
        emissiveIntensity: 0.035
    });
    const clouds = new THREE.Mesh(new THREE.SphereGeometry(renderRadius * 1.012, 48, 48), cloudsMaterial);

    textureLoader.load(EARTH_CLOUDS_PATH, (texture) => {
        configureColorTexture(texture);
        texture.repeat.set(1.2, 1.2);
        cloudsMaterial.map = texture;
        cloudsMaterial.alphaMap = texture;
        cloudsMaterial.needsUpdate = true;
    });

    const nightUniforms = {
        uNightTexture: { value: createNightFallback(1024) as THREE.Texture },
        uSunDirection: { value: new THREE.Vector3(1, 0, 0) },
        uIntensity: { value: 1.05 }
    };

    const nightMaterial = new THREE.ShaderMaterial({
        uniforms: nightUniforms,
        vertexShader: EARTH_NIGHT_VERTEX,
        fragmentShader: EARTH_NIGHT_FRAGMENT,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthTest: true,
        depthWrite: false
    });
    const nightLights = new THREE.Mesh(new THREE.SphereGeometry(renderRadius * 1.002, 48, 48), nightMaterial);

    textureLoader.load(EARTH_NIGHT_PATH, (texture) => {
        configureColorTexture(texture);
        nightUniforms.uNightTexture.value = texture;
    });

    const lowerAtmosphereUniforms = {
        uCameraPosition: { value: new THREE.Vector3() },
        uSunDirection: { value: new THREE.Vector3(1, 0, 0) },
        uRayleighColor: { value: new THREE.Color(0x66a8ff) },
        uMieColor: { value: new THREE.Color(0xbfdcff) },
        uHorizonColor: { value: new THREE.Color(0x9ec8ff) },
        uRayleighStrength: { value: 1.08 },
        uMieStrength: { value: 0.39 },
        uHorizonStrength: { value: 0.28 },
        uAltitude: { value: 0.08 },
        uDensityFalloff: { value: 1.6 },
        uIntensity: { value: 0.46 }
    };

    const upperAtmosphereUniforms = {
        uCameraPosition: { value: new THREE.Vector3() },
        uSunDirection: { value: new THREE.Vector3(1, 0, 0) },
        uRayleighColor: { value: new THREE.Color(0x67adff) },
        uMieColor: { value: new THREE.Color(0xd5e8ff) },
        uHorizonColor: { value: new THREE.Color(0x7fb2ff) },
        uRayleighStrength: { value: 0.72 },
        uMieStrength: { value: 0.22 },
        uHorizonStrength: { value: 0.2 },
        uAltitude: { value: 0.82 },
        uDensityFalloff: { value: 2.5 },
        uIntensity: { value: 0.26 }
    };

    const lowerAtmosphereMaterial = new THREE.ShaderMaterial({
        uniforms: lowerAtmosphereUniforms,
        vertexShader: EARTH_ATMOSPHERE_VERTEX,
        fragmentShader: EARTH_ATMOSPHERE_FRAGMENT,
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        depthTest: true,
        depthWrite: false
    });
    const lowerAtmosphere = new THREE.Mesh(new THREE.SphereGeometry(renderRadius * 1.012, 56, 56), lowerAtmosphereMaterial);

    const upperAtmosphereMaterial = new THREE.ShaderMaterial({
        uniforms: upperAtmosphereUniforms,
        vertexShader: EARTH_ATMOSPHERE_VERTEX,
        fragmentShader: EARTH_ATMOSPHERE_FRAGMENT,
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        depthTest: true,
        depthWrite: false
    });
    const upperAtmosphere = new THREE.Mesh(new THREE.SphereGeometry(renderRadius * 1.04, 56, 56), upperAtmosphereMaterial);

    const atmosphere = new THREE.Group();
    atmosphere.add(lowerAtmosphere);
    atmosphere.add(upperAtmosphere);

    const earthWorldPosition = new THREE.Vector3();
    const sunDirection = new THREE.Vector3();

    return {
        clouds,
        atmosphere,
        nightLights,
        update(cameraPosition: THREE.Vector3, sunWorldPosition: THREE.Vector3): void {
            mesh.getWorldPosition(earthWorldPosition);
            sunDirection.copy(sunWorldPosition).sub(earthWorldPosition).normalize();

            lowerAtmosphereUniforms.uCameraPosition.value.copy(cameraPosition);
            lowerAtmosphereUniforms.uSunDirection.value.copy(sunDirection);

            upperAtmosphereUniforms.uCameraPosition.value.copy(cameraPosition);
            upperAtmosphereUniforms.uSunDirection.value.copy(sunDirection);
            nightUniforms.uSunDirection.value.copy(sunDirection);
        }
    };
}

export function applyMoonVisuals(mesh: THREE.Mesh): void {
    const moonMaterial = new THREE.MeshStandardMaterial({
        map: createMoonDiffuseMap(1024),
        bumpMap: createMoonBumpMap(1024),
        bumpScale: 0.08,
        roughness: 0.9,
        metalness: 0,
        emissive: new THREE.Color(0x050505),
        emissiveIntensity: 0
    });

    textureLoader.load(
        MOON_DIFFUSE_PATH,
        (texture) => {
            configureColorTexture(texture);
            moonMaterial.map = texture;
            moonMaterial.needsUpdate = true;
        },
        undefined,
        () => {
            console.warn('Texture diffuse lunaire introuvable, fallback procédural conservé.');
        }
    );

    textureLoader.load(
        MOON_BUMP_PATH,
        (texture) => {
            configureDataTexture(texture);
            moonMaterial.bumpMap = texture;
            moonMaterial.bumpScale = 0.06;
            moonMaterial.needsUpdate = true;
        },
        undefined,
        () => {
            console.warn('Texture relief lunaire introuvable, fallback procédural conservé.');
        }
    );

    replaceMaterial(mesh, moonMaterial);
}

export function applySunVisuals(mesh: THREE.Mesh, renderRadius: number): SunVisuals {
    const sunUniforms = {
        uSurfaceTexture: { value: createSunMap(2048) as THREE.Texture },
        uTime: { value: 0 },
        uGlow: { value: 1.5 }
    };

    const sunMaterial = new THREE.ShaderMaterial({
        uniforms: sunUniforms,
        vertexShader: SUN_SURFACE_VERTEX,
        fragmentShader: SUN_SURFACE_FRAGMENT
    });
    sunMaterial.toneMapped = false;
    replaceMaterial(mesh, sunMaterial);

    const innerUniforms = {
        uCameraPosition: { value: new THREE.Vector3() },
        uColor: { value: new THREE.Color(0xffca97) },
        uTime: { value: 0 },
        uAlpha: { value: 0.14 },
        uAltitude: { value: 0.2 },
        uDensityFalloff: { value: 1.35 }
    };

    const outerUniforms = {
        uCameraPosition: { value: new THREE.Vector3() },
        uColor: { value: new THREE.Color(0xffc18d) },
        uTime: { value: 0 },
        uAlpha: { value: 0.11 },
        uAltitude: { value: 0.48 },
        uDensityFalloff: { value: 1.55 }
    };

    const innerCorona = new THREE.Mesh(
        new THREE.SphereGeometry(renderRadius * 1.33, 40, 40),
        new THREE.ShaderMaterial({
            uniforms: innerUniforms,
            vertexShader: SUN_CORONA_VERTEX,
            fragmentShader: SUN_CORONA_FRAGMENT,
            transparent: true,
            blending: THREE.AdditiveBlending,
            side: THREE.BackSide,
            depthTest: true,
            depthWrite: false
        })
    );

    const outerCorona = new THREE.Mesh(
        new THREE.SphereGeometry(renderRadius * 1.48, 36, 36),
        new THREE.ShaderMaterial({
            uniforms: outerUniforms,
            vertexShader: SUN_CORONA_VERTEX,
            fragmentShader: SUN_CORONA_FRAGMENT,
            transparent: true,
            blending: THREE.AdditiveBlending,
            side: THREE.BackSide,
            depthTest: true,
            depthWrite: false
        })
    );

    return {
        innerCorona,
        outerCorona,
        update(delta: number, cameraPosition: THREE.Vector3): void {
            sunUniforms.uTime.value += delta;
            innerUniforms.uCameraPosition.value.copy(cameraPosition);
            innerUniforms.uTime.value += delta;

            outerUniforms.uCameraPosition.value.copy(cameraPosition);
            outerUniforms.uTime.value += delta * 0.82;
        }
    };
}

