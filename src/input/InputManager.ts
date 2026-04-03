export class InputManager {
    private readonly pressedKeys = new Set<string>();
    private mapToggleRequested = false;
    private cameraModeToggleRequested = false;

    constructor() {
        window.addEventListener('keydown', this.onKeyDown);
        window.addEventListener('keyup', this.onKeyUp);
    }

    dispose(): void {
        window.removeEventListener('keydown', this.onKeyDown);
        window.removeEventListener('keyup', this.onKeyUp);
    }

    getThrottleInput(): number {
        return (this.isPressed('KeyZ') ? 1 : 0) - (this.isPressed('KeyS') ? 1 : 0);
    }

    getYawInput(): number {
        return (this.isPressed('KeyD') ? 1 : 0) - (this.isPressed('KeyQ') ? 1 : 0);
    }

    getPitchInput(): number {
        return (this.isPressed('KeyE') ? 1 : 0) - (this.isPressed('KeyA') ? 1 : 0);
    }

    consumeMapToggle(): boolean {
        const requested = this.mapToggleRequested;
        this.mapToggleRequested = false;
        return requested;
    }

    consumeCameraModeToggle(): boolean {
        const requested = this.cameraModeToggleRequested;
        this.cameraModeToggleRequested = false;
        return requested;
    }

    private isPressed(code: string): boolean {
        return this.pressedKeys.has(code);
    }

    private onKeyDown = (event: KeyboardEvent): void => {
        this.pressedKeys.add(event.code);

        if (event.code === 'KeyM' && !event.repeat) {
            this.mapToggleRequested = true;
        }

        if (event.code === 'KeyC' && !event.repeat) {
            this.cameraModeToggleRequested = true;
        }
    };

    private onKeyUp = (event: KeyboardEvent): void => {
        this.pressedKeys.delete(event.code);
    };
}


