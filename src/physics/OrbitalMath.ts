// src/physics/OrbitalMath.ts
import { G } from '../constants';
import * as THREE from 'three';

export class OrbitalMath {
    static circularSpeed(radius: number, massCentral: number): number {
        return Math.sqrt(G * massCentral / radius);
    }

    static angularSpeedFromPeriod(periodSeconds: number): number {
        return (Math.PI * 2) / periodSeconds;
    }

    static circularVelocity(radius: number, massCentral: number): THREE.Vector3 {
        const speed = OrbitalMath.circularSpeed(radius, massCentral);
        return new THREE.Vector3(0, speed, 0);
    }

    static angularSpeed(radius: number, massCentral: number): number {
        return OrbitalMath.circularSpeed(radius, massCentral) / radius;
    }

    static angleAtTime(currentTimeMs: number, epochMs: number, periodSeconds: number, phaseAtEpoch: number = 0): number {
        const elapsedSeconds = (currentTimeMs - epochMs) / 1000;
        const angle = phaseAtEpoch + elapsedSeconds * OrbitalMath.angularSpeedFromPeriod(periodSeconds);

        return THREE.MathUtils.euclideanModulo(angle, Math.PI * 2);
    }

    static orbitPosition(radius: number, angle: number, inclination: number = 0): THREE.Vector3 {
        return new THREE.Vector3(
            Math.cos(angle) * radius,
            0,
            Math.sin(angle) * radius
        ).applyAxisAngle(new THREE.Vector3(1, 0, 0), inclination);
    }

    static orbitVelocity(radius: number, angle: number, angularSpeed: number, inclination: number = 0): THREE.Vector3 {
        return new THREE.Vector3(
            -Math.sin(angle) * radius * angularSpeed,
            0,
            Math.cos(angle) * radius * angularSpeed
        ).applyAxisAngle(new THREE.Vector3(1, 0, 0), inclination);
    }
}