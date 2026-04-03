// src/constants.ts
export const G = 6.67430e-11;

// Échelles visuelles : on sépare les distances orbitales des rayons pour garder les corps visibles.
export const DISTANCE_SCALE = 1e-8;
export const BODY_SCALE = 1e-7;

// Temps simulé : 1 seconde réelle = 1 seconde simulée.
export const TIME_SCALE = 1;

const DEG_TO_RAD = Math.PI / 180;

// Époque de référence J2000 (2000-01-01 12:00:00 UTC).
export const SOLAR_SYSTEM_REFERENCE_EPOCH_MS = Date.UTC(2000, 0, 1, 12, 0, 0);

// Constantes astronomiques utiles.
export const AU = 1.496e11;
export const MOON_ORBIT_RADIUS = 3.844e8;

// Périodes orbitales sidérales (s).
export const EARTH_ORBITAL_PERIOD_SECONDS = 365.256363004 * 24 * 60 * 60;
export const MOON_ORBITAL_PERIOD_SECONDS = 27.321661 * 24 * 60 * 60;

// Rotations sidérales (s).
export const SUN_ROTATION_PERIOD_SECONDS = 25.38 * 24 * 60 * 60;
export const EARTH_ROTATION_PERIOD_SECONDS = 86_164.0905;
export const MOON_ROTATION_PERIOD_SECONDS = MOON_ORBITAL_PERIOD_SECONDS;

// Angles de référence à l’époque J2000 (rad), pour ancrer la simulation sur une date absolue.
export const EARTH_ORBIT_PHASE_AT_EPOCH = 100.46435 * DEG_TO_RAD;
export const MOON_ORBIT_PHASE_AT_EPOCH = 218.31617 * DEG_TO_RAD;
export const SUN_ROTATION_PHASE_AT_EPOCH = 0;
export const EARTH_ROTATION_PHASE_AT_EPOCH = 280.46061837 * DEG_TO_RAD;
export const MOON_ROTATION_PHASE_AT_EPOCH = MOON_ORBIT_PHASE_AT_EPOCH;

// Masses (kg).
export const SUN_MASS = 1.9885e30;
export const EARTH_MASS = 5.972e24;
export const MOON_MASS = 7.342e22;

// Rayons physiques (m).
export const SUN_RADIUS = 6.9634e8;
export const EARTH_RADIUS = 6.371e6;
export const MOON_RADIUS = 1.7374e6;

// Inclinaisons simplifiées pour donner du relief aux orbites.
export const EARTH_ORBIT_INCLINATION = 0.12;
export const MOON_ORBIT_INCLINATION = 0.35;

// Fond étoilé multicouche pour renforcer la profondeur.
export const STARFIELD_LAYERS = [
	{
		count: 3_400,
		innerRadius: 12_500,
		outerRadius: 13_600,
		sizeMin: 0.48,
		sizeMax: 1.45,
		opacity: 0.64,
		rotationSpeed: 0.00008,
		twinkleSpeed: 1.2,
		twinkleAmount: 0.16,
		saturation: 0.22,
		lightnessMin: 0.58,
		lightnessMax: 0.94
	},
	{
		count: 8_200,
		innerRadius: 14_200,
		outerRadius: 16_000,
		sizeMin: 0.34,
		sizeMax: 0.95,
		opacity: 0.46,
		rotationSpeed: 0.000045,
		twinkleSpeed: 0.8,
		twinkleAmount: 0.1,
		saturation: 0.15,
		lightnessMin: 0.46,
		lightnessMax: 0.84
	},
	{
		count: 14_000,
		innerRadius: 17_000,
		outerRadius: 19_000,
		sizeMin: 0.2,
		sizeMax: 0.52,
		opacity: 0.28,
		rotationSpeed: 0.00002,
		twinkleSpeed: 0.45,
		twinkleAmount: 0.06,
		saturation: 0.09,
		lightnessMin: 0.34,
		lightnessMax: 0.72
	}
] as const;

export const STAR_GLARE_SETTINGS = {
	globalFade: 0.9,
	glareInnerAngle: 0.055,
	glareOuterAngle: 0.26,
	haloInnerAngle: 0.035,
	haloOuterAngle: 0.12
} as const;

export const BLOOM_SETTINGS = {
	enabled: true,
	strength: 0.84,
	radius: 0.5,
	threshold: 0.78
} as const;

export const SUN_LIGHT_SETTINGS = {
	pointIntensity: 3.2,
	pointDecay: 0,
	hemisphereIntensity: 0.08,
	haloOpacity: 0.07
} as const;

