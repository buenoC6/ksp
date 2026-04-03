// src/constants.ts
export const G = 6.67430e-11;

// Échelles visuelles : on sépare les distances orbitales des rayons pour garder les corps visibles.
export const DISTANCE_SCALE = 1e-8;
export const BODY_SCALE = 1e-7;

// Temps simulé : quelques jours par seconde pour voir les orbites évoluer.
export const TIME_SCALE = 60 * 60 * 24 * 3;

// Constantes astronomiques utiles.
export const AU = 1.496e11;
export const MOON_ORBIT_RADIUS = 3.844e8;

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
		opacity: 0.58,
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
		opacity: 0.4,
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
		opacity: 0.24,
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
