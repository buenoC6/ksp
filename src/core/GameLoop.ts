// src/core/GameLoop.ts
import type {Engine} from "./Engine.ts";

export class GameLoop {
    private static _instance: GameLoop;
    private engine: Engine | null = null;
    private lastTime: number = 0;

    private constructor() {
        this.engine = null;
    }

    static getInstance(): GameLoop {
        if (!GameLoop._instance) {
            GameLoop._instance = new GameLoop();
        }
        return GameLoop._instance;
    }

    start(): void {
        this.lastTime = performance.now();
        this.animate();
    }

    setEngine(engine: Engine): void {
        this.engine = engine;
    }

    private animate = (): void => {
        requestAnimationFrame(this.animate);
        const now = performance.now();
        const delta = (now - this.lastTime) / 1000;
        this.lastTime = now;

        if (this.engine) {
            this.engine.update(delta);
            this.engine.render();
        } else {
            console.warn('GameLoop sans Engine');
        }
    };
}