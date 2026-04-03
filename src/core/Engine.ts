// src/core/Engine.ts
import * as THREE from 'three';
import { GameLoop } from './GameLoop';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export interface Updatable {
    update(delta: number): void;
}

export class Engine {
    private static _instance: Engine;
    public scene: THREE.Scene;
    public camera: THREE.PerspectiveCamera;
    public renderer: THREE.WebGLRenderer;
    public controls: OrbitControls;
    private canvas: HTMLCanvasElement;
    private readonly updatables: Updatable[];
    private followTarget: THREE.Object3D | null;
    private lastFollowTargetPosition: THREE.Vector3 | null;

    private constructor() {
        this.canvas = document.getElementById('three-canvas') as HTMLCanvasElement;
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x02030a);
        this.updatables = [];
        this.followTarget = null;
        this.lastFollowTargetPosition = null;

        // Ajout d’une lumière ambiante
        const ambient = new THREE.AmbientLight(0xffffff, 0.18);
        this.scene.add(ambient);

        // Caméra
        this.camera = new THREE.PerspectiveCamera(
            60,
            window.innerWidth / window.innerHeight,
            0.1,
            6e4
        );
        this.camera.position.set(0, 10, 18);
        this.scene.add(this.camera);

        // Renderer
        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;

        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.enablePan = false;
        this.controls.minDistance = 2;
        this.controls.maxDistance = 250;

        window.addEventListener('resize', this.onWindowResize.bind(this));

        // Boucle d’animation
        const loop = GameLoop.getInstance();
        this.addGameLoop(loop);
        loop.start();
    }

    static getInstance(): Engine {
        if (!Engine._instance) {
            Engine._instance = new Engine();
        }
        return Engine._instance;
    }

    private onWindowResize(): void {
        const width = window.innerWidth;
        const height = window.innerHeight;
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(width, height);
    }

    addObject(obj: THREE.Object3D): void {
        this.scene.add(obj);
    }

    addUpdatable(updatable: Updatable): void {
        this.updatables.push(updatable);
    }

    setFollowTarget(target: THREE.Object3D, cameraOffset?: THREE.Vector3): void {
        this.followTarget = target;
        this.lastFollowTargetPosition = target.position.clone();

        if (cameraOffset) {
            this.camera.position.copy(target.position.clone().add(cameraOffset));
        }

        this.controls.target.copy(target.position);
        this.controls.update();
    }

    update(delta: number): void {
        for (const updatable of this.updatables) {
            updatable.update(delta);
        }

        if (this.followTarget && this.lastFollowTargetPosition) {
            const targetPosition = this.followTarget.position.clone();
            const targetDelta = targetPosition.clone().sub(this.lastFollowTargetPosition);

            this.camera.position.add(targetDelta);
            this.controls.target.copy(targetPosition);
            this.lastFollowTargetPosition.copy(targetPosition);
        }

        this.controls.update();
    }

    render(): void {
        this.renderer.render(this.scene, this.camera);
    }

    addGameLoop(loop: GameLoop): void {
        loop.setEngine(this);
    }
}