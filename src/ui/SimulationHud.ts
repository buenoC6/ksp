import * as THREE from 'three';

type ViewMode = 'flight' | 'map';
type CameraMode = 'chase' | 'orbital';

interface ViewButtonSet {
    flight: HTMLButtonElement;
    map: HTMLButtonElement;
}

interface VectorLike3 {
    x: number;
    y: number;
    z: number;
}

export interface VesselHudData {
    fuelMassKg: number;
    fuelRatio: number;
    throttleRatio: number;
    altitudeMeters: number;
    altitudeReference: string;
    speedMetersPerSecond: number;
    verticalSpeedMetersPerSecond: number;
    viewMode: ViewMode;
    cameraMode: CameraMode;
    headingDegrees: number;
    pitchDegrees: number;
    rollDegrees: number;
    progradeLocal: VectorLike3;
    retrogradeLocal: VectorLike3;
}

function formatSimulationDate(date: Date): string {
    try {
        return new Intl.DateTimeFormat('fr-FR', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            timeZone: 'UTC'
        }).format(date);
    } catch {
        return date.toLocaleDateString('fr-FR', { timeZone: 'UTC' });
    }
}

function formatSimulationTime(date: Date): string {
    try {
        return `${new Intl.DateTimeFormat('fr-FR', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
            timeZone: 'UTC'
        }).format(date)} UTC`;
    } catch {
        return `${date.toLocaleTimeString('fr-FR', { timeZone: 'UTC' })} UTC`;
    }
}

const numberFormatter = new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2
});

function createValueRow(label: string): { row: HTMLDivElement; value: HTMLParagraphElement } {
    const row = document.createElement('div');
    row.className = 'hud-row';

    const labelElement = document.createElement('span');
    labelElement.className = 'hud-label';
    labelElement.textContent = label;

    const value = document.createElement('p');
    value.className = 'hud-value';

    row.append(labelElement, value);
    return { row, value };
}

function formatThrottle(ratio: number): string {
    return `${Math.round(ratio * 100)} %`;
}

function formatFuel(massKg: number, ratio: number): string {
    return `${numberFormatter.format(massKg)} kg (${Math.round(ratio * 100)} %)`;
}

function formatAltitude(meters: number, reference: string): string {
    return `${numberFormatter.format(meters / 1000)} km (${reference})`;
}

function formatSpeed(metersPerSecond: number): string {
    return `${numberFormatter.format(metersPerSecond / 1000)} km/s`;
}

function formatVerticalSpeed(metersPerSecond: number): string {
    return `${numberFormatter.format(metersPerSecond)} m/s`;
}

function projectNavballDirection(direction: VectorLike3, radius: number): { x: number; y: number; visible: boolean } {
    const forward = direction.y;
    if (forward <= -0.98) {
        return { x: 0, y: 0, visible: false };
    }

    const k = 1 / (1 + forward);
    const x = THREE.MathUtils.clamp(direction.x * k, -1, 1) * radius * 0.82;
    const y = THREE.MathUtils.clamp(-direction.z * k, -1, 1) * radius * 0.82;
    return { x, y, visible: true };
}

export class SimulationHud {
    private readonly root: HTMLElement;
    private readonly dateValue: HTMLParagraphElement;
    private readonly timeValue: HTMLParagraphElement;
    private readonly viewValue: HTMLParagraphElement;
    private readonly throttleValue: HTMLParagraphElement;
    private readonly fuelValue: HTMLParagraphElement;
    private readonly altitudeValue: HTMLParagraphElement;
    private readonly speedValue: HTMLParagraphElement;
    private readonly verticalSpeedValue: HTMLParagraphElement;
    private readonly cameraModeValue: HTMLParagraphElement;
    private readonly navCanvas: HTMLCanvasElement;
    private readonly navContext: CanvasRenderingContext2D;
    private readonly viewButtons: ViewButtonSet;
    private readonly cameraModeButton: HTMLButtonElement;
    private onFlightViewRequested: (() => void) | null = null;
    private onMapViewRequested: (() => void) | null = null;
    private onCameraModeToggleRequested: (() => void) | null = null;

    constructor(root: HTMLElement) {
        this.root = root;
        this.root.replaceChildren();

        const timePanel = document.createElement('section');
        timePanel.className = 'hud-panel';

        const timeTitle = document.createElement('h2');
        timeTitle.className = 'hud-title';
        timeTitle.textContent = 'Temps simulé';

        const dateRow = createValueRow('Date');
        const timeRow = createValueRow('Heure');
        timePanel.append(timeTitle, dateRow.row, timeRow.row);

        this.dateValue = dateRow.value;
        this.timeValue = timeRow.value;

        const controlsPanel = document.createElement('section');
        controlsPanel.className = 'hud-panel';

        const controlsTitle = document.createElement('h2');
        controlsTitle.className = 'hud-title';
        controlsTitle.textContent = 'Vues';

        const buttonGroup = document.createElement('div');
        buttonGroup.className = 'hud-button-group';

        const flightButton = document.createElement('button');
        flightButton.type = 'button';
        flightButton.className = 'hud-button';
        flightButton.textContent = 'Vue en vol';
        flightButton.addEventListener('click', () => {
            this.onFlightViewRequested?.();
        });

        const mapButton = document.createElement('button');
        mapButton.type = 'button';
        mapButton.className = 'hud-button';
        mapButton.textContent = 'Carte du système';
        mapButton.addEventListener('click', () => {
            this.onMapViewRequested?.();
        });

        const cameraButton = document.createElement('button');
        cameraButton.type = 'button';
        cameraButton.className = 'hud-button';
        cameraButton.textContent = 'Caméra: Chase';
        cameraButton.addEventListener('click', () => {
            this.onCameraModeToggleRequested?.();
        });

        buttonGroup.append(flightButton, mapButton, cameraButton);
        controlsPanel.append(controlsTitle, buttonGroup);

        this.viewButtons = {
            flight: flightButton,
            map: mapButton
        };
        this.cameraModeButton = cameraButton;

        const vesselPanel = document.createElement('section');
        vesselPanel.className = 'hud-panel';

        const vesselTitle = document.createElement('h2');
        vesselTitle.className = 'hud-title';
        vesselTitle.textContent = 'Vaisseau';

        const viewRow = createValueRow('Mode');
        const cameraRow = createValueRow('Caméra');
        const throttleRow = createValueRow('Throttle');
        const fuelRow = createValueRow('Carburant');
        const altitudeRow = createValueRow('Altitude');
        const speedRow = createValueRow('Vitesse');
        const verticalSpeedRow = createValueRow('V. verticale');
        const navRow = createValueRow('Nav');
        const navCanvas = document.createElement('canvas');
        navCanvas.width = 120;
        navCanvas.height = 120;
        navCanvas.className = 'hud-navball';
        navRow.value.appendChild(navCanvas);

        const navContext = navCanvas.getContext('2d');
        if (!navContext) {
            throw new Error('Impossible de créer le contexte 2D de la boule de navigation.');
        }

        vesselPanel.append(
            vesselTitle,
            viewRow.row,
            cameraRow.row,
            throttleRow.row,
            fuelRow.row,
            altitudeRow.row,
            speedRow.row,
            verticalSpeedRow.row,
            navRow.row
        );

        this.viewValue = viewRow.value;
        this.cameraModeValue = cameraRow.value;
        this.throttleValue = throttleRow.value;
        this.fuelValue = fuelRow.value;
        this.altitudeValue = altitudeRow.value;
        this.speedValue = speedRow.value;
        this.verticalSpeedValue = verticalSpeedRow.value;
        this.navCanvas = navCanvas;
        this.navContext = navContext;

        this.root.append(timePanel, controlsPanel, vesselPanel);
    }

    setViewMode(mode: ViewMode): void {
        this.viewValue.textContent = mode === 'flight' ? 'Vue en vol' : 'Carte du système';
        this.viewButtons.flight.classList.toggle('is-active', mode === 'flight');
        this.viewButtons.map.classList.toggle('is-active', mode === 'map');
    }

    setOnFlightViewRequested(callback: () => void): void {
        this.onFlightViewRequested = callback;
    }

    setOnMapViewRequested(callback: () => void): void {
        this.onMapViewRequested = callback;
    }

    setOnCameraModeToggleRequested(callback: () => void): void {
        this.onCameraModeToggleRequested = callback;
    }

    updateTime(simulatedDate: Date): void {
        this.dateValue.textContent = formatSimulationDate(simulatedDate);
        this.timeValue.textContent = formatSimulationTime(simulatedDate);
    }

    updateVessel(data: VesselHudData): void {
        this.setViewMode(data.viewMode);
        this.cameraModeValue.textContent = data.cameraMode === 'chase' ? 'Chase' : 'Orbitale';
        this.cameraModeButton.textContent = data.cameraMode === 'chase' ? 'Caméra: Chase' : 'Caméra: Orbitale';
        this.throttleValue.textContent = formatThrottle(data.throttleRatio);
        this.fuelValue.textContent = formatFuel(data.fuelMassKg, data.fuelRatio);
        this.altitudeValue.textContent = formatAltitude(data.altitudeMeters, data.altitudeReference);
        this.speedValue.textContent = formatSpeed(data.speedMetersPerSecond);
        this.verticalSpeedValue.textContent = formatVerticalSpeed(data.verticalSpeedMetersPerSecond);
        this.drawNavball(data.headingDegrees, data.pitchDegrees, data.rollDegrees, data.progradeLocal, data.retrogradeLocal);
    }

    private drawNavball(
        headingDegrees: number,
        pitchDegrees: number,
        rollDegrees: number,
        progradeLocal: VectorLike3,
        retrogradeLocal: VectorLike3
    ): void {
        const ctx = this.navContext;
        const width = this.navCanvas.width;
        const height = this.navCanvas.height;
        const centerX = width * 0.5;
        const centerY = height * 0.5;
        const radius = Math.min(width, height) * 0.46;

        ctx.clearRect(0, 0, width, height);

        ctx.save();
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
        ctx.clip();

        ctx.translate(centerX, centerY);
        ctx.rotate(-rollDegrees * (Math.PI / 180));
        const horizonOffset = (pitchDegrees / 90) * radius;

        ctx.fillStyle = '#2a4f88';
        ctx.fillRect(-radius * 2, -radius * 2 + horizonOffset, radius * 4, radius * 2);

        ctx.fillStyle = '#6d4a2f';
        ctx.fillRect(-radius * 2, horizonOffset, radius * 4, radius * 2);

        ctx.strokeStyle = '#f8f9ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-radius * 1.2, horizonOffset);
        ctx.lineTo(radius * 1.2, horizonOffset);
        ctx.stroke();

        ctx.restore();

        ctx.strokeStyle = '#b7d6ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
        ctx.stroke();

        const prograde = projectNavballDirection(progradeLocal, radius);
        if (prograde.visible) {
            ctx.fillStyle = '#66e7ff';
            ctx.beginPath();
            ctx.arc(centerX + prograde.x, centerY + prograde.y, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#163947';
            ctx.lineWidth = 1.2;
            ctx.stroke();
        }

        const retrograde = projectNavballDirection(retrogradeLocal, radius);
        if (retrograde.visible) {
            ctx.strokeStyle = '#ff8b7d';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(centerX + retrograde.x - 4, centerY + retrograde.y - 4);
            ctx.lineTo(centerX + retrograde.x + 4, centerY + retrograde.y + 4);
            ctx.moveTo(centerX + retrograde.x + 4, centerY + retrograde.y - 4);
            ctx.lineTo(centerX + retrograde.x - 4, centerY + retrograde.y + 4);
            ctx.stroke();
        }

        ctx.fillStyle = '#eef5ff';
        ctx.beginPath();
        ctx.moveTo(centerX, centerY - radius * 0.84);
        ctx.lineTo(centerX - 4, centerY - radius * 0.74);
        ctx.lineTo(centerX + 4, centerY - radius * 0.74);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#d4e7ff';
        ctx.font = '11px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`HDG ${Math.round(headingDegrees)}°`, centerX, height - 2);
    }
}
