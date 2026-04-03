// src/entities/SpaceBody.ts
import * as THREE from 'three';
import { BODY_SCALE, DISTANCE_SCALE, SOLAR_SYSTEM_REFERENCE_EPOCH_MS, TIME_SCALE } from '../constants';
import { OrbitalMath } from '../physics/OrbitalMath';

export interface OrbitalParameters {
    center: SpaceBody;
    radius: number;          // m
    periodSeconds: number;   // s
    phaseAtEpoch?: number;   // rad
    epochMs?: number;        // ms
    inclination?: number;    // rad
}

export interface RotationParameters {
    periodSeconds: number;   // s
    angleAtEpoch?: number;   // rad
    epochMs?: number;        // ms
}

export interface SpaceBodyOptions {
    name: string;
    mass: number;              // kg
    radius: number;            // m
    position?: THREE.Vector3;  // m
    velocity?: THREE.Vector3;  // m/s
    color?: number;            // hex Three.js
    emissiveColor?: number;    // halo / glow interne
    emissiveIntensity?: number;
    orbit?: OrbitalParameters;
    rotation?: RotationParameters;
}

export class SpaceBody {
    public readonly name: string;
    public readonly mass: number;
    public readonly radius: number;
    public readonly renderRadius: number;
    public readonly object3d: THREE.Group;
    public readonly mesh: THREE.Mesh;
    private position: THREE.Vector3;
    private velocity: THREE.Vector3;
    private orbit: OrbitalParameters | null;
    private rotation: RotationParameters | null;
    private selfRotationAngle: number;

    constructor({
        name,
        mass,
        radius,
        position = new THREE.Vector3(),
        velocity = new THREE.Vector3(),
        color = 0xffffff,
        emissiveColor = 0x000000,
        emissiveIntensity = 0,
        orbit = undefined,
        rotation = undefined
    }: SpaceBodyOptions) {
        this.name = name;
        this.mass = mass;
        this.radius = radius;
        this.renderRadius = this.radius * BODY_SCALE;
        this.object3d = new THREE.Group();
        this.position = position.clone();
        this.velocity = velocity.clone();
        this.orbit = orbit ?? null;
        this.rotation = rotation ?? null;
        this.selfRotationAngle = rotation?.angleAtEpoch ?? 0;

        const geometry = new THREE.SphereGeometry(this.renderRadius, 48, 48);
        const material = new THREE.MeshStandardMaterial({
            color,
            emissive: emissiveColor,
            emissiveIntensity,
            roughness: 1,
            metalness: 0
        });
        this.mesh = new THREE.Mesh(geometry, material);
        this.object3d.add(this.mesh);

        this.syncToTime(Date.now());
    }

    update(delta: number): void {
        const currentTimeMs = Date.now();

        if (this.orbit) {
            this.syncToTime(currentTimeMs);
        } else {
            const move = this.velocity.clone().multiplyScalar(delta * TIME_SCALE);
            this.position.add(move);
            this.syncRenderPosition();
            if (this.rotation) {
                this.updateRotationState(currentTimeMs);
            }
        }
    }

    syncToTime(timeMs: number): void {
        if (this.orbit) {
            this.updateOrbitalState(timeMs);
        } else {
            this.syncRenderPosition();
        }

        if (this.rotation) {
            this.updateRotationState(timeMs);
        }
    }

    getPosition(): THREE.Vector3 {
        return this.position.clone();
    }

    getVelocity(): THREE.Vector3 {
        return this.velocity.clone();
    }

    getSpeed(): number {
        return this.velocity.length();
    }

    setState(position: THREE.Vector3, velocity: THREE.Vector3): void {
        this.position.copy(position);
        this.velocity.copy(velocity);
        this.syncRenderPosition();
    }

    getSelfRotationAngle(): number {
        return this.selfRotationAngle;
    }

    private syncRenderPosition(): void {
        this.object3d.position.copy(this.position).multiplyScalar(DISTANCE_SCALE);
    }

    private updateOrbitalState(timeMs: number): void {
        if (!this.orbit) {
            return;
        }

        const inclination = this.orbit.inclination ?? 0;
        const orbitAngle = OrbitalMath.angleAtTime(
            timeMs,
            this.orbit.epochMs ?? SOLAR_SYSTEM_REFERENCE_EPOCH_MS,
            this.orbit.periodSeconds,
            this.orbit.phaseAtEpoch ?? 0
        );
        const orbitOffset = OrbitalMath.orbitPosition(this.orbit.radius, orbitAngle, inclination);
        const orbitVelocity = OrbitalMath.orbitVelocity(
            this.orbit.radius,
            orbitAngle,
            OrbitalMath.angularSpeedFromPeriod(this.orbit.periodSeconds),
            inclination
        );

        this.position.copy(this.orbit.center.getPosition()).add(orbitOffset);
        this.velocity.copy(this.orbit.center.getVelocity()).add(orbitVelocity);
        this.syncRenderPosition();
    }

    private updateRotationState(timeMs: number): void {
        if (!this.rotation) {
            return;
        }

        this.selfRotationAngle = OrbitalMath.angleAtTime(
            timeMs,
            this.rotation.epochMs ?? SOLAR_SYSTEM_REFERENCE_EPOCH_MS,
            this.rotation.periodSeconds,
            this.rotation.angleAtEpoch ?? 0
        );
        this.mesh.rotation.y = this.selfRotationAngle;
    }
}