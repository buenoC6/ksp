import * as THREE from 'three';

export interface PhysicsState {
    position: THREE.Vector3;
    velocity: THREE.Vector3;
}

export interface GravitySource {
    position: THREE.Vector3;
    gravitationalParameter: number;
}

export type AccelerationProvider = (state: PhysicsState) => THREE.Vector3;

function sumAccelerations(
    state: PhysicsState,
    gravitySources: readonly GravitySource[],
    externalAcceleration?: AccelerationProvider
): THREE.Vector3 {
    const acceleration = new THREE.Vector3();

    for (const source of gravitySources) {
        const offset = source.position.clone().sub(state.position);
        const distanceSquared = offset.lengthSq();
        if (distanceSquared === 0) {
            continue;
        }

        acceleration.add(offset.normalize().multiplyScalar(source.gravitationalParameter / distanceSquared));
    }

    if (externalAcceleration) {
        acceleration.add(externalAcceleration(state));
    }

    return acceleration;
}

export class PhysicsSolver {
    static integrateRK4(
        state: PhysicsState,
        deltaSeconds: number,
        gravitySources: readonly GravitySource[],
        externalAcceleration?: AccelerationProvider
    ): PhysicsState {
        const a1 = sumAccelerations(state, gravitySources, externalAcceleration);
        const v1 = state.velocity.clone();

        const state2: PhysicsState = {
            position: state.position.clone().add(v1.clone().multiplyScalar(deltaSeconds * 0.5)),
            velocity: state.velocity.clone().add(a1.clone().multiplyScalar(deltaSeconds * 0.5))
        };
        const a2 = sumAccelerations(state2, gravitySources, externalAcceleration);
        const v2 = state2.velocity.clone();

        const state3: PhysicsState = {
            position: state.position.clone().add(v2.clone().multiplyScalar(deltaSeconds * 0.5)),
            velocity: state.velocity.clone().add(a2.clone().multiplyScalar(deltaSeconds * 0.5))
        };
        const a3 = sumAccelerations(state3, gravitySources, externalAcceleration);
        const v3 = state3.velocity.clone();

        const state4: PhysicsState = {
            position: state.position.clone().add(v3.clone().multiplyScalar(deltaSeconds)),
            velocity: state.velocity.clone().add(a3.clone().multiplyScalar(deltaSeconds))
        };
        const a4 = sumAccelerations(state4, gravitySources, externalAcceleration);
        const v4 = state4.velocity.clone();

        const nextPosition = state.position.clone().add(
            v1
                .clone().add(v2.clone().multiplyScalar(2))
                .add(v3.clone().multiplyScalar(2))
                .add(v4)
                .multiplyScalar(deltaSeconds / 6)
        );

        const nextVelocity = state.velocity.clone().add(
            a1
                .clone().add(a2.clone().multiplyScalar(2))
                .add(a3.clone().multiplyScalar(2))
                .add(a4)
                .multiplyScalar(deltaSeconds / 6)
        );

        return {
            position: nextPosition,
            velocity: nextVelocity
        };
    }

    static predictTrajectory(
        initialState: PhysicsState,
        durationSeconds: number,
        sampleStepSeconds: number,
        gravitySources: readonly GravitySource[],
        externalAcceleration?: AccelerationProvider
    ): THREE.Vector3[] {
        const points: THREE.Vector3[] = [];
        let state: PhysicsState = {
            position: initialState.position.clone(),
            velocity: initialState.velocity.clone()
        };

        const totalSteps = Math.max(1, Math.ceil(durationSeconds / sampleStepSeconds));
        for (let step = 0; step <= totalSteps; step += 1) {
            points.push(state.position.clone());
            state = PhysicsSolver.integrateRK4(state, sampleStepSeconds, gravitySources, externalAcceleration);
        }

        return points;
    }
}

