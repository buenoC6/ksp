import * as THREE from 'three';
import { DISTANCE_SCALE, EARTH_RADIUS, MOON_RADIUS } from '../constants';

function pickTrajectoryColor(point: THREE.Vector3, earthPosition: THREE.Vector3, moonPosition: THREE.Vector3): THREE.Color {
    const earthAltitude = point.distanceTo(earthPosition) - EARTH_RADIUS;
    const moonAltitude = point.distanceTo(moonPosition) - MOON_RADIUS;

    if (moonAltitude < 120_000) {
        return new THREE.Color(0xf8d889);
    }

    if (earthAltitude < 180_000) {
        return new THREE.Color(0xffa56c);
    }

    if (earthAltitude < 2_000_000) {
        return new THREE.Color(0x7ee1ff);
    }

    return new THREE.Color(0xb58cff);
}

export class PredictedTrajectory {
    public readonly line: THREE.Line;
    private readonly material: THREE.LineBasicMaterial;

    constructor() {
        this.material = new THREE.LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 0.92
        });

        const geometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
        this.line = new THREE.Line(geometry, this.material);
        this.line.visible = false;
        this.line.renderOrder = 20;
    }

    setVisible(visible: boolean): void {
        this.line.visible = visible;
    }

    update(pointsInMeters: readonly THREE.Vector3[], earthPosition: THREE.Vector3, moonPosition: THREE.Vector3): void {
        const renderPoints = pointsInMeters.map((point) => point.clone().multiplyScalar(DISTANCE_SCALE));
        const colors = pointsInMeters.flatMap((point) => {
            const color = pickTrajectoryColor(point, earthPosition, moonPosition);
            return [color.r, color.g, color.b];
        });

        this.line.geometry.dispose();
        const geometry = new THREE.BufferGeometry().setFromPoints(renderPoints);
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        this.line.geometry = geometry;
    }
}
