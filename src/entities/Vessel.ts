import * as THREE from 'three';
import { EARTH_RADIUS } from '../constants';
import { PhysicsSolver, type GravitySource, type PhysicsState } from '../physics/PhysicsSolver';
import { SpaceBody, type SpaceBodyOptions } from './SpaceBody';

export interface VesselOptions extends SpaceBodyOptions {
    dryMass: number;
    fuelMass: number;
    maxThrust: number;
    fuelConsumptionRate: number;
}

export interface VesselControls {
    throttleInput: number;
    yawInput: number;
    pitchInput: number;
}

const VESSEL_FORWARD = new THREE.Vector3(0, 1, 0);

export class Vessel extends SpaceBody {
    private readonly dryMass: number;
    private readonly maxFuelMass: number;
    private fuelMass: number;
    private readonly maxThrust: number;
    private readonly fuelConsumptionRate: number;
    private throttle = 0;
    private readonly physicsState: PhysicsState;
    private readonly mapMarker: THREE.Sprite;
    private readonly visibleSize: number;

    constructor(options: VesselOptions) {
        super(options);
        this.dryMass = options.dryMass;
        this.maxFuelMass = options.fuelMass;
        this.fuelMass = options.fuelMass;
        this.maxThrust = options.maxThrust;
        this.fuelConsumptionRate = options.fuelConsumptionRate;
        this.physicsState = {
            position: options.position?.clone() ?? new THREE.Vector3(0, EARTH_RADIUS + 400_000, 0),
            velocity: options.velocity?.clone() ?? new THREE.Vector3()
        };
        this.visibleSize = this.renderRadius;

        this.mesh.geometry.dispose();
        this.mesh.geometry = new THREE.ConeGeometry(this.visibleSize * 0.55, this.visibleSize * 1.8, 12);
        this.mesh.material = new THREE.MeshStandardMaterial({
            color: 0xd9e6ff,
            emissive: new THREE.Color(0x1d2b45),
            emissiveIntensity: 0.1,
            roughness: 0.58,
            metalness: 0.15
        });
        // Le cône pointe déjà vers +Y, identique à l’axe utilisé pour la poussée.

        const markerMaterial = new THREE.SpriteMaterial({
            color: 0x8ce8ff,
            transparent: true,
            opacity: 0.95,
            depthWrite: false
        });
        this.mapMarker = new THREE.Sprite(markerMaterial);
        this.mapMarker.scale.setScalar(0.4);
        this.mapMarker.visible = false;
        this.object3d.add(this.mapMarker);

        this.setState(this.physicsState.position, this.physicsState.velocity);
    }

    getCurrentMass(): number {
        return this.dryMass + this.fuelMass;
    }

    getFuelMass(): number {
        return this.fuelMass;
    }

    getFuelRatio(): number {
        return this.maxFuelMass === 0 ? 0 : this.fuelMass / this.maxFuelMass;
    }

    getThrottle(): number {
        return this.throttle;
    }

    getForwardDirection(): THREE.Vector3 {
        return VESSEL_FORWARD.clone().applyQuaternion(this.object3d.quaternion).normalize();
    }

    getUpDirection(): THREE.Vector3 {
        return new THREE.Vector3(0, 0, 1).applyQuaternion(this.object3d.quaternion).normalize();
    }

    setMapRepresentationVisible(isVisible: boolean): void {
        this.mapMarker.visible = isVisible;
        this.mesh.visible = !isVisible;
    }

    updateDynamic(deltaSeconds: number, gravitySources: readonly GravitySource[], controls: VesselControls): void {
        this.throttle = THREE.MathUtils.clamp(this.throttle + controls.throttleInput * deltaSeconds * 0.45, 0, 1);

        const yawDelta = controls.yawInput * deltaSeconds * 0.8;
        const pitchDelta = controls.pitchInput * deltaSeconds * 0.8;
        this.object3d.rotateZ(-yawDelta);
        this.object3d.rotateX(pitchDelta);

        const thrustAcceleration = (_state: PhysicsState): THREE.Vector3 => {
            if (this.throttle <= 0 || this.fuelMass <= 0) {
                return new THREE.Vector3();
            }

            const direction = VESSEL_FORWARD.clone().applyQuaternion(this.object3d.quaternion).normalize();
            const thrust = this.maxThrust * this.throttle;
            return direction.multiplyScalar(thrust / this.getCurrentMass());
        };

        const nextState = PhysicsSolver.integrateRK4(this.physicsState, deltaSeconds, gravitySources, thrustAcceleration);
        const consumedFuel = Math.min(this.fuelMass, this.fuelConsumptionRate * this.throttle * deltaSeconds);
        this.fuelMass -= consumedFuel;

        this.physicsState.position.copy(nextState.position);
        this.physicsState.velocity.copy(nextState.velocity);
        this.setState(this.physicsState.position, this.physicsState.velocity);
    }

    predictTrajectory(durationSeconds: number, stepSeconds: number, gravitySources: readonly GravitySource[]): THREE.Vector3[] {
        const thrustAcceleration = (): THREE.Vector3 => {
            if (this.throttle <= 0 || this.fuelMass <= 0) {
                return new THREE.Vector3();
            }

            const direction = VESSEL_FORWARD.clone().applyQuaternion(this.object3d.quaternion).normalize();
            const thrust = this.maxThrust * this.throttle;
            return direction.multiplyScalar(thrust / this.getCurrentMass());
        };

        return PhysicsSolver.predictTrajectory(this.physicsState, durationSeconds, stepSeconds, gravitySources, thrustAcceleration);
    }
}







