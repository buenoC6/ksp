import { AU } from '../constants';
import type { SpaceBody } from '../entities/SpaceBody';

interface BodyHudFields {
    position: HTMLParagraphElement;
    speed: HTMLParagraphElement;
    distance: HTMLParagraphElement;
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

const gigaMeterFormatter = new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: 3,
    minimumFractionDigits: 3
});

const speedFormatter = new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2
});

const auFormatter = new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: 4,
    minimumFractionDigits: 4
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

function formatPositionComponent(valueInMeters: number): string {
    return `${gigaMeterFormatter.format(valueInMeters / 1e9)} Gm`;
}

function formatSpeed(valueInMetersPerSecond: number): string {
    return `${speedFormatter.format(valueInMetersPerSecond / 1000)} km/s`;
}

function formatDistance(valueInMeters: number): string {
    return `${gigaMeterFormatter.format(valueInMeters / 1e9)} Gm (${auFormatter.format(valueInMeters / AU)} AU)`;
}

export class SimulationHud {
    private readonly root: HTMLElement;
    private readonly bodies: readonly SpaceBody[];
    private readonly dateValue: HTMLParagraphElement;
    private readonly timeValue: HTMLParagraphElement;
    private readonly bodyFields = new Map<SpaceBody, BodyHudFields>();

    constructor(root: HTMLElement, bodies: readonly SpaceBody[]) {
        this.root = root;
        this.bodies = bodies;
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

        const bodiesPanel = document.createElement('section');
        bodiesPanel.className = 'hud-panel';

        const bodiesTitle = document.createElement('h2');
        bodiesTitle.className = 'hud-title';
        bodiesTitle.textContent = 'État orbital réel';
        bodiesPanel.appendChild(bodiesTitle);

        for (const body of this.bodies) {
            const bodyCard = document.createElement('article');
            bodyCard.className = 'hud-body-card';

            const bodyTitle = document.createElement('h3');
            bodyTitle.className = 'hud-body-title';
            bodyTitle.textContent = body.name;

            const positionRow = createValueRow('Position');
            const speedRow = createValueRow('Vitesse');
            const distanceRow = createValueRow('Distance');

            bodyCard.append(bodyTitle, positionRow.row, speedRow.row, distanceRow.row);
            bodiesPanel.appendChild(bodyCard);

            this.bodyFields.set(body, {
                position: positionRow.value,
                speed: speedRow.value,
                distance: distanceRow.value
            });
        }

        this.root.append(timePanel);
    }

    update(simulatedDate: Date): void {
        this.dateValue.textContent = formatSimulationDate(simulatedDate);
        this.timeValue.textContent = formatSimulationTime(simulatedDate);

        for (const body of this.bodies) {
            const fields = this.bodyFields.get(body);
            if (!fields) {
                continue;
            }

            const position = body.getPosition();
            fields.position.textContent = [
                `X ${formatPositionComponent(position.x)}`,
                `Y ${formatPositionComponent(position.y)}`,
                `Z ${formatPositionComponent(position.z)}`
            ].join(' • ');
            fields.speed.textContent = formatSpeed(body.getSpeed());
            fields.distance.textContent = formatDistance(position.length());
        }
    }
}


