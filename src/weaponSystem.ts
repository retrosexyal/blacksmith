import type { ForgeZoneId, Grade, WeaponDNA, WeaponId } from './types';

export const DNA_PARAMETER_COUNT = 8;
export const DNA_ERROR_COUNT = 6;

export interface ParameterRange { min: number; max: number; }
export interface WeaponArchetype {
  id: string;
  name: string;
  parameters: readonly ParameterRange[];
}
export interface WeaponBlueprint {
  weaponType: WeaponId;
  anatomy: readonly ForgeZoneId[];
  forgeZones: readonly ForgeZoneId[];
  archetypes: readonly WeaponArchetype[];
  recognizability: readonly string[];
}
export interface MutableForgeGeometry {
  weaponType: WeaponId;
  seed: number;
  archetype: number;
  ideal: number[];
  current: number[];
  zoneProgress: Record<string, number>;
  zoneErrors: Record<string, number>;
  strikes: number;
}

const ranges = (...values: Array<[number, number]>): ParameterRange[] => values.map(([min, max]) => ({ min, max }));
const archetype = (id: string, name: string, parameters: ParameterRange[]): WeaponArchetype => ({ id, name, parameters });

/**
 * p0 length, p1 primary width, p2 taper, p3 profile curve, p4 handle ratio,
 * p5 asymmetry allowance, p6 ornament/detail, p7 secondary mass/width.
 * All ranges deliberately overlap only inside a silhouette-safe envelope.
 */
export const WEAPON_BLUEPRINTS: Record<WeaponId, WeaponBlueprint> = {
  sword: {
    weaponType: 'sword', anatomy: ['point', 'blade', 'ricasso', 'guard', 'grip', 'pommel'],
    forgeZones: ['point', 'blade', 'blade', 'ricasso', 'guard', 'grip', 'pommel'],
    archetypes: [
      archetype('straight', 'Straight sword', ranges([500, 690], [300, 440], [610, 820], [420, 560], [300, 410], [40, 150], [250, 650], [300, 500])),
      archetype('broad', 'Broad sword', ranges([430, 590], [540, 720], [430, 650], [360, 530], [280, 390], [40, 150], [260, 700], [490, 710])),
      archetype('longsword', 'Narrow longsword', ranges([700, 880], [220, 350], [720, 900], [430, 600], [390, 510], [30, 130], [180, 550], [230, 390])),
    ],
    recognizability: ['blade is longer than grip', 'continuous point-to-ricasso blade', 'guard crosses grip', 'pommel terminates grip'],
  },
  axe: {
    weaponType: 'axe', anatomy: ['bit', 'edge', 'beard', 'cheek', 'eye', 'poll', 'handle'],
    forgeZones: ['bit', 'edge', 'beard', 'cheek', 'eye', 'poll', 'handle'],
    archetypes: [
      archetype('bearded', 'Bearded axe', ranges([540, 700], [470, 650], [500, 720], [570, 780], [610, 790], [50, 160], [180, 540], [520, 740])),
      archetype('broad', 'Broad axe', ranges([480, 630], [700, 880], [280, 480], [420, 610], [530, 720], [40, 150], [170, 500], [650, 860])),
      archetype('compact', 'Compact axe', ranges([360, 520], [480, 660], [220, 430], [410, 610], [460, 650], [40, 150], [200, 600], [420, 620])),
    ],
    recognizability: ['edge projects from cheek', 'closed eye surrounds handle', 'handle visibly enters eye', 'poll opposes the bit'],
  },
  dagger: {
    weaponType: 'dagger', anatomy: ['point', 'blade', 'guard', 'grip', 'pommel'],
    forgeZones: ['point', 'blade', 'blade', 'guard', 'grip', 'pommel'],
    archetypes: [
      archetype('quillon', 'Quillon dagger', ranges([410, 570], [280, 420], [660, 850], [400, 590], [420, 540], [40, 150], [300, 690], [280, 470])),
      archetype('leaf', 'Leaf dagger', ranges([400, 550], [460, 620], [480, 690], [610, 800], [390, 510], [50, 160], [260, 620], [440, 620])),
      archetype('rondel', 'Rondel dagger', ranges([450, 600], [250, 370], [720, 890], [390, 520], [430, 560], [30, 130], [520, 850], [250, 390])),
    ],
    recognizability: ['short pointed blade', 'guard separates blade and grip', 'pommel terminates grip'],
  },
  hammer: {
    weaponType: 'hammer', anatomy: ['face', 'cheek', 'eye', 'peen', 'handle'],
    forgeZones: ['face', 'cheek', 'eye', 'peen', 'handle'],
    archetypes: [
      archetype('cross_peen', 'Cross-peen hammer', ranges([480, 650], [440, 590], [570, 750], [690, 850], [580, 750], [35, 130], [180, 500], [470, 650])),
      archetype('straight_peen', 'Straight-peen hammer', ranges([500, 680], [400, 560], [620, 790], [460, 650], [590, 760], [35, 130], [180, 500], [540, 720])),
      archetype('compact', 'Compact forging hammer', ranges([350, 500], [580, 730], [430, 610], [380, 560], [500, 680], [40, 140], [240, 620], [580, 740])),
    ],
    recognizability: ['flat face opposes peen', 'cheek encloses a visible eye', 'wood handle passes through eye'],
  },
  spear: {
    weaponType: 'spear', anatomy: ['point', 'blade', 'shoulder', 'socket', 'shaft'],
    forgeZones: ['point', 'blade', 'shoulder', 'socket', 'shaft'],
    archetypes: [
      archetype('leaf', 'Leaf spear', ranges([520, 690], [470, 650], [520, 700], [620, 810], [660, 830], [35, 130], [160, 520], [410, 610])),
      archetype('diamond', 'Diamond spear', ranges([600, 780], [340, 490], [690, 870], [350, 530], [650, 830], [30, 120], [120, 450], [300, 480])),
      archetype('winged', 'Winged spear', ranges([470, 650], [550, 730], [450, 640], [700, 870], [650, 820], [40, 140], [380, 760], [560, 760])),
    ],
    recognizability: ['point and blade share centerline', 'shoulders taper into socket', 'shaft visibly enters socket'],
  },
  shield: {
    weaponType: 'shield', anatomy: ['rim', 'body', 'boss', 'grip'],
    forgeZones: ['rim', 'body', 'body', 'boss', 'grip'],
    archetypes: [
      archetype('heater', 'Heater shield', ranges([550, 720], [480, 650], [540, 710], [480, 660], [400, 560], [35, 130], [240, 680], [410, 620])),
      archetype('round', 'Round shield', ranges([430, 570], [650, 820], [380, 550], [650, 820], [390, 550], [30, 120], [220, 650], [620, 800])),
      archetype('kite', 'Kite shield', ranges([720, 880], [430, 590], [650, 850], [400, 590], [440, 610], [35, 130], [210, 620], [380, 580])),
    ],
    recognizability: ['closed protective body', 'continuous rim', 'central boss', 'grip remains behind body'],
  },
};

function clamp(value: number, min = 0, max = 1): number { return Math.max(min, Math.min(max, value)); }
function mix(a: number, b: number, t: number): number { return a + (b - a) * t; }
function hash32(value: number): number {
  let x = value >>> 0;
  x ^= x >>> 16; x = Math.imul(x, 0x7feb352d); x ^= x >>> 15; x = Math.imul(x, 0x846ca68b); x ^= x >>> 16;
  return x >>> 0;
}
export function seededNumber(seed: number, channel = 0): number { return hash32((seed >>> 0) ^ Math.imul(channel + 1, 0x9e3779b1)) / 4294967296; }

export function createWeaponDNA(weaponType: WeaponId, seed: number, qualityBps = 8000, archetypeOverride?: number, parameterOverrides?: number[]): WeaponDNA {
  const blueprint = WEAPON_BLUEPRINTS[weaponType];
  const a = Math.max(0, Math.min(blueprint.archetypes.length - 1, archetypeOverride ?? Math.floor(seededNumber(seed, 2) * blueprint.archetypes.length)));
  const archetypeDef = blueprint.archetypes[a];
  const p = archetypeDef.parameters.map((range, index) => {
    if (parameterOverrides?.[index] != null) return Math.round(clamp(parameterOverrides[index], range.min, range.max));
    return Math.round(mix(range.min, range.max, seededNumber(seed, 10 + index)));
  });
  const imperfection = clamp(1 - qualityBps / 10000);
  const e = Array.from({ length: DNA_ERROR_COUNT }, (_, index) => Math.round((seededNumber(seed, 30 + index) * 2 - 1) * imperfection * 180));
  return { v: 2, a, p, e };
}

export function normalizeWeaponDNA(weaponType: WeaponId, seed: number, qualityBps: number, value?: Partial<WeaponDNA> | null): WeaponDNA {
  const fallback = createWeaponDNA(weaponType, seed, qualityBps, value?.a);
  if (value?.v !== 2 || !Array.isArray(value.p) || !Array.isArray(value.e)) return fallback;
  const def = WEAPON_BLUEPRINTS[weaponType];
  const a = Math.max(0, Math.min(def.archetypes.length - 1, Math.round(Number(value.a) || 0)));
  const p = def.archetypes[a].parameters.map((range, i) => clamp(Math.round(Number(value.p?.[i]) || fallback.p[i]), range.min, range.max));
  const e = Array.from({ length: DNA_ERROR_COUNT }, (_, i) => clamp(Math.round(Number(value.e?.[i]) || 0), -220, 220));
  return { v: 2, a, p, e };
}

export function createMutableForgeGeometry(weaponType: WeaponId, seed: number, archetypeOverride?: number): MutableForgeGeometry {
  const dna = createWeaponDNA(weaponType, seed, 10000, archetypeOverride);
  const blueprint = WEAPON_BLUEPRINTS[weaponType];
  const zoneProgress: Record<string, number> = {};
  const zoneErrors: Record<string, number> = {};
  blueprint.anatomy.forEach((zone, index) => {
    zoneProgress[zone] = 0.08 + seededNumber(seed, 80 + index) * 0.08;
    zoneErrors[zone] = (seededNumber(seed, 100 + index) * 2 - 1) * 0.3;
  });
  const current = dna.p.map((ideal, index) => {
    const roughBias = index === 1 || index === 7 ? 1.14 : index === 2 ? 0.72 : 0.9;
    return Math.round(ideal * roughBias + (seededNumber(seed, 60 + index) * 2 - 1) * 80);
  });
  return { weaponType, seed: seed >>> 0, archetype: dna.a, ideal: dna.p, current, zoneProgress, zoneErrors, strikes: 0 };
}

export function forgeZoneForStrike(weaponType: WeaponId, strikeIndex: number): ForgeZoneId {
  const zones = WEAPON_BLUEPRINTS[weaponType].forgeZones;
  return zones[Math.max(0, strikeIndex) % zones.length];
}

export function applyForgeStrike(geometry: MutableForgeGeometry, zone: ForgeZoneId, grade: Grade): MutableForgeGeometry {
  const strength = grade === 'PERFECT' ? .42 : grade === 'GREAT' ? .29 : grade === 'GOOD' ? .17 : .025;
  const correction = grade === 'PERFECT' ? .27 : grade === 'GREAT' ? .45 : grade === 'GOOD' ? .7 : 1;
  const next: MutableForgeGeometry = {
    ...geometry,
    current: [...geometry.current],
    zoneProgress: { ...geometry.zoneProgress },
    zoneErrors: { ...geometry.zoneErrors },
    strikes: geometry.strikes + 1,
  };
  next.zoneProgress[zone] = clamp((next.zoneProgress[zone] ?? 0) + strength);
  const boundedNoise = (seededNumber(geometry.seed, 300 + geometry.strikes * 13 + WEAPON_BLUEPRINTS[geometry.weaponType].anatomy.indexOf(zone)) * 2 - 1);
  next.zoneErrors[zone] = grade === 'MISS'
    ? clamp((next.zoneErrors[zone] ?? 0) + boundedNoise * .19, -.42, .42)
    : (next.zoneErrors[zone] ?? 0) * correction + (grade === 'GOOD' ? boundedNoise * .025 : 0);
  const anatomyIndex = Math.max(0, WEAPON_BLUEPRINTS[geometry.weaponType].anatomy.indexOf(zone));
  const affected = [anatomyIndex % DNA_PARAMETER_COUNT, (anatomyIndex + 3) % DNA_PARAMETER_COUNT];
  for (const i of affected) next.current[i] = Math.round(mix(next.current[i], next.ideal[i], strength));
  return next;
}

export function finalizeWeaponDNA(geometry: MutableForgeGeometry, qualityBps: number): WeaponDNA {
  const blueprint = WEAPON_BLUEPRINTS[geometry.weaponType];
  const rangesForType = blueprint.archetypes[geometry.archetype].parameters;
  const quality = clamp(qualityBps / 10000);
  const p = geometry.current.map((value, i) => Math.round(clamp(mix(value, geometry.ideal[i], .35 + quality * .65), rangesForType[i].min, rangesForType[i].max)));
  const e = Array.from({ length: DNA_ERROR_COUNT }, (_, index) => {
    const zone = blueprint.anatomy[index % blueprint.anatomy.length];
    const remainingRoughness = 1 - (geometry.zoneProgress[zone] ?? 0);
    const raw = (geometry.zoneErrors[zone] ?? 0) * 170 + (seededNumber(geometry.seed, 500 + index) * 2 - 1) * remainingRoughness * (1 - quality) * 90;
    return Math.round(clamp(raw, -220, 220));
  });
  return { v: 2, a: geometry.archetype, p, e };
}

export function geometryPreviewDNA(geometry: MutableForgeGeometry): WeaponDNA {
  const blueprint = WEAPON_BLUEPRINTS[geometry.weaponType];
  const e = Array.from({ length: DNA_ERROR_COUNT }, (_, index) => {
    const zone = blueprint.anatomy[index % blueprint.anatomy.length];
    return Math.round(clamp((geometry.zoneErrors[zone] ?? 0) * 280 + (1 - (geometry.zoneProgress[zone] ?? 0)) * (index % 2 ? -80 : 80), -220, 220));
  });
  return { v: 2, a: geometry.archetype, p: [...geometry.current], e };
}

export function weaponArchetype(weaponType: WeaponId, dna: WeaponDNA): WeaponArchetype {
  return WEAPON_BLUEPRINTS[weaponType].archetypes[dna.a] ?? WEAPON_BLUEPRINTS[weaponType].archetypes[0];
}
