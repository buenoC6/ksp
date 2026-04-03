// src/ui/MissionHud.ts
// Interface Artemis II — Layout : télémétrie haut-gauche, options haut-droit, timeline bas-centre.

import type { MissionPhase, MissionPhaseInfo } from '../missions/Artemis2Timeline';

export interface MissionTelemetry {
    missionTimeSeconds: number;
    totalDurationSeconds: number;
    phase: MissionPhase;
    dateUtc: Date;
    altitudeEarthKm: number;
    altitudeMoonKm: number;
    speedKmPerSecond: number;
    distanceToMoonKm: number;
}

type TimelineCallback = (missionTimeSec: number) => void;
type ViewCallback = () => void;

const NUM = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const NUM_INT = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

function formatMET(s: number): string {
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = Math.floor(s % 60);
    const hms = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    return d > 0 ? `J+${d}  ${hms}` : `T+ ${hms}`;
}

function fmtDate(date: Date): string {
    try {
        return new Intl.DateTimeFormat('fr-FR', {
            day: 'numeric', month: 'short', year: 'numeric',
            hour: '2-digit', minute: '2-digit', second: '2-digit',
            hour12: false, timeZone: 'UTC'
        }).format(date) + ' UTC';
    } catch { return date.toISOString(); }
}

function fmtAlt(km: number): string {
    return km > 100_000 ? `${NUM.format(km / 1000)} Mm` : `${NUM_INT.format(km)} km`;
}

function fmtSpeed(kps: number): string {
    return kps < 1 ? `${NUM_INT.format(kps * 1000)} m/s` : `${NUM.format(kps)} km/s`;
}

function fmtDist(km: number): string {
    return km > 100_000 ? `${NUM.format(km / 1000)} Mm` : `${NUM_INT.format(km)} km`;
}

function el(tag: string, cls: string, text?: string): HTMLElement {
    const e = document.createElement(tag);
    e.className = cls;
    if (text) e.textContent = text;
    return e;
}

function telRow(label: string): { row: HTMLElement; val: HTMLElement } {
    const row = el('div', 'tr');
    const lab = el('span', 'tl', label);
    const val = el('span', 'tv', '—');
    row.append(lab, val);
    return { row, val };
}

export class MissionHud {
    private readonly root: HTMLElement;
    // Télémétrie (haut-gauche)
    private readonly metVal: HTMLElement;
    private readonly dateVal: HTMLElement;
    private readonly phaseVal: HTMLElement;
    private readonly altEarthVal: HTMLElement;
    private readonly altMoonVal: HTMLElement;
    private readonly speedVal: HTMLElement;
    private readonly distMoonVal: HTMLElement;
    // Timeline (bas)
    private readonly slider: HTMLInputElement;
    private readonly sliderLabel: HTMLElement;
    private readonly playBtn: HTMLButtonElement;
    private readonly speedBtns: HTMLButtonElement[];

    private onTimeline: TimelineCallback | null = null;
    private onMapView: ViewCallback | null = null;
    private onFlightView: ViewCallback | null = null;
    private onPlayPause: ViewCallback | null = null;
    private onSpeed: ((s: number) => void) | null = null;

    constructor(root: HTMLElement, phases: readonly MissionPhaseInfo[], totalSec: number) {
        this.root = root;
        this.root.replaceChildren();
        this.root.className = 'hud-root';

        // ════════════════════════════════════════════════
        //  HAUT GAUCHE — Télémétrie
        // ════════════════════════════════════════════════
        const topLeft = el('div', 'panel tl-panel');

        const title = el('div', 'panel-header');
        title.innerHTML = `<span class="logo">◈</span><span class="panel-title">ARTEMIS II</span><span class="panel-sub">Orion · Survol lunaire</span>`;
        topLeft.appendChild(title);

        // Phase
        const phaseRow = el('div', 'phase-badge-row');
        this.phaseVal = el('span', 'phase-badge', 'Décollage');
        phaseRow.appendChild(this.phaseVal);
        topLeft.appendChild(phaseRow);

        // MET + Date
        const met = telRow('MET'); this.metVal = met.val;
        const date = telRow('DATE'); this.dateVal = date.val;
        topLeft.append(met.row, date.row);

        topLeft.appendChild(el('hr', 'sep'));

        // Données vol
        const aE = telRow('ALT. TERRE'); this.altEarthVal = aE.val;
        const aM = telRow('ALT. LUNE'); this.altMoonVal = aM.val;
        const sp = telRow('VITESSE'); this.speedVal = sp.val;
        const dM = telRow('DIST. LUNE'); this.distMoonVal = dM.val;
        topLeft.append(aE.row, aM.row, sp.row, dM.row);

        // ════════════════════════════════════════════════
        //  HAUT DROIT — Options / Vues
        // ════════════════════════════════════════════════
        const topRight = el('div', 'panel tr-panel');
        topRight.appendChild(el('h2', 'panel-section-title', 'Vues'));

        const viewBtns = el('div', 'btn-group');
        const earthBtn = document.createElement('button');
        earthBtn.className = 'hbtn'; earthBtn.textContent = '🌍 Vue Terre';
        earthBtn.addEventListener('click', () => this.onFlightView?.());

        const mapBtn = document.createElement('button');
        mapBtn.className = 'hbtn'; mapBtn.textContent = '🗺 Carte';
        mapBtn.addEventListener('click', () => this.onMapView?.());

        viewBtns.append(earthBtn, mapBtn);
        topRight.appendChild(viewBtns);

        topRight.appendChild(el('h2', 'panel-section-title mt', 'Vitesse lecture'));
        const speedGroup = el('div', 'btn-group');
        this.speedBtns = [1, 10, 100, 1000].map(s => {
            const b = document.createElement('button');
            b.className = 'hbtn speed-btn';
            b.textContent = `×${s}`;
            b.dataset.speed = String(s);
            b.addEventListener('click', () => this.onSpeed?.(s));
            return b;
        });
        speedGroup.append(...this.speedBtns);
        topRight.appendChild(speedGroup);

        // ════════════════════════════════════════════════
        //  BAS CENTRE — Timeline
        // ════════════════════════════════════════════════
        const bottom = el('div', 'panel bot-panel');

        // Phase bar
        const pBar = el('div', 'pbar');
        for (const p of phases) {
            const seg = el('div', 'pseg');
            seg.style.width = `${((p.endSeconds - p.startSeconds) / totalSec) * 100}%`;
            seg.style.backgroundColor = `#${p.color.toString(16).padStart(6, '0')}`;
            seg.title = p.name;
            pBar.appendChild(seg);
        }
        bottom.appendChild(pBar);

        // Slider
        this.slider = document.createElement('input');
        this.slider.type = 'range';
        this.slider.min = '0';
        this.slider.max = String(totalSec);
        this.slider.value = '0';
        this.slider.step = '10';
        this.slider.className = 'tslider';
        this.slider.addEventListener('input', () => this.onTimeline?.(Number(this.slider.value)));
        bottom.appendChild(this.slider);

        // Label + Play
        const controls = el('div', 'bot-controls');
        this.playBtn = document.createElement('button');
        this.playBtn.className = 'hbtn play-btn';
        this.playBtn.textContent = '▶';
        this.playBtn.addEventListener('click', () => this.onPlayPause?.());

        this.sliderLabel = el('span', 'met-label', formatMET(0));
        controls.append(this.playBtn, this.sliderLabel);
        bottom.appendChild(controls);

        // ════════════════════════════════════════════════
        //  Montage
        // ════════════════════════════════════════════════
        this.root.append(topLeft, topRight, bottom);
    }

    // ── Callbacks ────────────────────────────────────
    setOnTimelineChange(cb: TimelineCallback): void { this.onTimeline = cb; }
    setOnPlayPause(cb: ViewCallback): void { this.onPlayPause = cb; }
    setOnSpeedChange(cb: (s: number) => void): void { this.onSpeed = cb; }
    setOnMapViewRequested(cb: ViewCallback): void { this.onMapView = cb; }
    setOnFlightViewRequested(cb: ViewCallback): void { this.onFlightView = cb; }

    setPlaying(p: boolean): void { this.playBtn.textContent = p ? '⏸' : '▶'; }

    setActiveSpeed(speed: number): void {
        for (const b of this.speedBtns)
            b.classList.toggle('is-active', b.dataset.speed === String(speed));
    }

    update(d: MissionTelemetry): void {
        this.metVal.textContent = formatMET(d.missionTimeSeconds);
        this.dateVal.textContent = fmtDate(d.dateUtc);
        this.phaseVal.textContent = d.phase;
        this.altEarthVal.textContent = fmtAlt(d.altitudeEarthKm);
        this.altMoonVal.textContent = fmtAlt(d.altitudeMoonKm);
        this.speedVal.textContent = fmtSpeed(d.speedKmPerSecond);
        this.distMoonVal.textContent = fmtDist(d.distanceToMoonKm);
        this.slider.value = String(Math.round(d.missionTimeSeconds));
        this.sliderLabel.textContent = formatMET(d.missionTimeSeconds);
    }
}
