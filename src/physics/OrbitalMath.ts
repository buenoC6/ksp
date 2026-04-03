// src/physics/OrbitalMath.ts
import { G } from '../constants';
import * as THREE from 'three';

export class OrbitalMath {
    static circularSpeed(radius: number, massCentral: number): number {
        return Math.sqrt(G * massCentral / radius);
    }

    static circularVelocity(radius: number, massCentral: number): THREE.Vector3 {
        const speed = OrbitalMath.circularSpeed(radius, massCentral);
        return new THREE.Vector3(0, speed, 0);
    }

    static angularSpeed(radius: number, massCentral: number): number {
        return OrbitalMath.circularSpeed(radius, massCentral) / radius;
    }

    static orbitPosition(radius: number, angle: number, inclination: number = 0): THREE.Vector3 {
        return new THREE.Vector3(
            Math.cos(angle) * radius,
            0,
            Math.sin(angle) * radius
        ).applyAxisAngle(new THREE.Vector3(1, 0, 0), inclination);
    }
}