// src/entities/SpaceBody.ts
import * as THREE from 'three';
import { BODY_SCALE, DISTANCE_SCALE, TIME_SCALE } from '../constants';
import { OrbitalMath } from '../physics/OrbitalMath';

export interface OrbitalParameters {
    center: THREE.Object3D;
    radius: number;          // m
    angularSpeed: number;    // rad/s
    phase?: number;          // rad
    inclination?: number;    // rad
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
}

export class SpaceBody {
    public readonly name: string;
    public readonly mass: number;
    public readonly radius: number;
    public readonly renderRadius: number;
    public readonly object3d: THREE.Group;
    public readonly mesh: THREE.Mesh;
    private velocity: THREE.Vector3;
    private orbit: OrbitalParameters | null;
    private orbitAngle: number;

    constructor({
        name,
        mass,
        radius,
        position = new THREE.Vector3(),
        velocity = new THREE.Vector3(),
        color = 0xffffff,
        emissiveColor = 0x000000,
        emissiveIntensity = 0,
        orbit = undefined
    }: SpaceBodyOptions) {
        this.name = name;
        this.mass = mass;
        this.radius = radius;
        this.renderRadius = this.radius * BODY_SCALE;
        this.object3d = new THREE.Group();
        this.velocity = velocity.clone();
        this.orbit = orbit ?? null;
        this.orbitAngle = orbit?.phase ?? 0;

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

        if (this.orbit) {
            this.updateOrbitalPosition();
        } else {
            this.object3d.position.copy(position.clone().multiplyScalar(DISTANCE_SCALE));
        }
    }

    update(delta: number): void {
        if (this.orbit) {
            this.orbitAngle += this.orbit.angularSpeed * delta * TIME_SCALE;
            this.updateOrbitalPosition();
            return;
        }

        const move = this.velocity.clone().multiplyScalar(delta * DISTANCE_SCALE * TIME_SCALE);
        this.object3d.position.add(move);
    }

    private updateOrbitalPosition(): void {
        if (!this.orbit) {
            return;
        }

        const orbitOffset = OrbitalMath
            .orbitPosition(this.orbit.radius, this.orbitAngle, this.orbit.inclination ?? 0)
            .multiplyScalar(DISTANCE_SCALE);

        this.object3d.position.copy(this.orbit.center.position).add(orbitOffset);
    }
}