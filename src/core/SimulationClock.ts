import { TIME_SCALE } from '../constants';

export class SimulationClock {
    private static instance: SimulationClock;
    private readonly realStartMs: number;
    private readonly simulatedStartMs: number;

    private constructor() {
        this.realStartMs = Date.now();
        this.simulatedStartMs = this.realStartMs;
    }

    static getInstance(): SimulationClock {
        if (!SimulationClock.instance) {
            SimulationClock.instance = new SimulationClock();
        }

        return SimulationClock.instance;
    }

    getCurrentTimeMs(): number {
        if (TIME_SCALE === 1) {
            return Date.now();
        }

        const elapsedRealMs = Date.now() - this.realStartMs;
        return this.simulatedStartMs + elapsedRealMs * TIME_SCALE;
    }

    getCurrentDate(): Date {
        return new Date(this.getCurrentTimeMs());
    }
}


