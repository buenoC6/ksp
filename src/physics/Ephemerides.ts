import * as THREE from 'three';
import { AU, EARTH_MASS, G, SOLAR_SYSTEM_REFERENCE_EPOCH_MS, SUN_MASS } from '../constants';

interface OrbitalElements {
    semiMajorAxis: number;
    eccentricity: number;
    inclination: number;
    ascendingNode: number;
    argumentOfPeriapsis: number;
    meanAnomaly: number;
}

export interface EphemerisState {
    position: THREE.Vector3;
    velocity: THREE.Vector3;
}

const DEG_TO_RAD = Math.PI / 180;
const MS_TO_DAYS = 1 / (1000 * 60 * 60 * 24);
const ECLIPTIC_TO_WORLD = new THREE.Matrix4().makeRotationX(-Math.PI / 2);

function solveEccentricAnomaly(meanAnomaly: number, eccentricity: number): number {
    let eccentricAnomaly = meanAnomaly;

    for (let iteration = 0; iteration < 10; iteration += 1) {
        const f = eccentricAnomaly - eccentricity * Math.sin(eccentricAnomaly) - meanAnomaly;
        const fPrime = 1 - eccentricity * Math.cos(eccentricAnomaly);
        eccentricAnomaly -= f / fPrime;
    }

    return eccentricAnomaly;
}

function rotationMatrix(elements: OrbitalElements): THREE.Matrix4 {
    const rotationZAscending = new THREE.Matrix4().makeRotationZ(elements.ascendingNode);
    const rotationXInclination = new THREE.Matrix4().makeRotationX(elements.inclination);
    const rotationZPeriapsis = new THREE.Matrix4().makeRotationZ(elements.argumentOfPeriapsis);

    return rotationZAscending.multiply(rotationXInclination).multiply(rotationZPeriapsis);
}

function keplerState(elements: OrbitalElements, gravitationalParameter: number): EphemerisState {
    const eccentricAnomaly = solveEccentricAnomaly(elements.meanAnomaly, elements.eccentricity);
    const semiMajor = elements.semiMajorAxis;
    const eccentricity = elements.eccentricity;
    const radius = semiMajor * (1 - eccentricity * Math.cos(eccentricAnomaly));

    const xPerifocal = semiMajor * (Math.cos(eccentricAnomaly) - eccentricity);
    const yPerifocal = semiMajor * Math.sqrt(1 - eccentricity * eccentricity) * Math.sin(eccentricAnomaly);

    const velocityFactor = Math.sqrt(gravitationalParameter * semiMajor) / radius;
    const vxPerifocal = -velocityFactor * Math.sin(eccentricAnomaly);
    const vyPerifocal = velocityFactor * Math.sqrt(1 - eccentricity * eccentricity) * Math.cos(eccentricAnomaly);

    const position = new THREE.Vector3(xPerifocal, yPerifocal, 0);
    const velocity = new THREE.Vector3(vxPerifocal, vyPerifocal, 0);

    const rotation = rotationMatrix(elements);
    position.applyMatrix4(rotation);
    velocity.applyMatrix4(rotation);

    // Convertit le repère écliptique (XY) vers le repère scène (XZ, Y-up).
    position.applyMatrix4(ECLIPTIC_TO_WORLD);
    velocity.applyMatrix4(ECLIPTIC_TO_WORLD);

    return { position, velocity };
}

export class Ephemerides {
    static earthHeliocentric(dateMs: number): EphemerisState {
        const julianCentury = ((dateMs - SOLAR_SYSTEM_REFERENCE_EPOCH_MS) * MS_TO_DAYS) / 36525;

        const meanLongitude = (100.466457 + 35999.3728565 * julianCentury) * DEG_TO_RAD;
        const longitudePerihelion = (102.937348 + 0.3225557 * julianCentury) * DEG_TO_RAD;
        const meanAnomaly = THREE.MathUtils.euclideanModulo(meanLongitude - longitudePerihelion, Math.PI * 2);

        const elements: OrbitalElements = {
            semiMajorAxis: 1.000001018 * AU,
            eccentricity: 0.01670862 - 0.000042037 * julianCentury,
            inclination: 0,
            ascendingNode: 0,
            argumentOfPeriapsis: longitudePerihelion,
            meanAnomaly
        };

        return keplerState(elements, G * SUN_MASS);
    }

    static moonGeocentric(dateMs: number): EphemerisState {
        const daysFromJ2000 = (dateMs - SOLAR_SYSTEM_REFERENCE_EPOCH_MS) * MS_TO_DAYS;

        const elements: OrbitalElements = {
            semiMajorAxis: 384_400_000,
            eccentricity: 0.0549,
            inclination: 5.145 * DEG_TO_RAD,
            ascendingNode: THREE.MathUtils.degToRad(125.08 - 0.0529538083 * daysFromJ2000),
            argumentOfPeriapsis: THREE.MathUtils.degToRad(318.15 + 0.1643573223 * daysFromJ2000),
            meanAnomaly: THREE.MathUtils.degToRad(115.3654 + 13.0649929509 * daysFromJ2000)
        };

        return keplerState(elements, G * EARTH_MASS);
    }
}


