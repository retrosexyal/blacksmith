import { materials, weapons } from './config';
import { defaultProgression } from './progression';
import { createWeaponDNA, normalizeWeaponDNA } from './weaponSystem';
import type { ForgeResult, Grade, MaterialId, Order, SaveData, WeaponId } from './types';

export function accuracyAt(position: number, target = 0.5): number {
  return Math.max(0, Math.min(1, 1 - Math.abs(position - target) * 2));
}

export function gradeAccuracy(accuracy: number, perfectBonus = 0): Grade {
  if (accuracy >= Math.max(0.9, 0.94 - perfectBonus)) return 'PERFECT';
  if (accuracy >= 0.8) return 'GREAT';
  if (accuracy >= 0.55) return 'GOOD';
  return 'MISS';
}

export function qualityFromAccuracies(values: number[]): number {
  return Math.round(qualityBpsFromAccuracies(values) / 100);
}

export function qualityBpsFromAccuracies(values: number[]): number {
  if (!values.length) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const consistency = 1 - Math.min(0.12, Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length) * 0.12);
  return Math.max(0, Math.min(10000, Math.round(mean * consistency * 10000)));
}

export function starsFor(quality: number): number { return quality >= 95 ? 5 : quality >= 85 ? 4 : quality >= 70 ? 3 : quality >= 50 ? 2 : 1; }
export function rarityFor(quality: number): number { return quality === 100 ? 5 : quality >= 95 ? 4 : quality >= 85 ? 3 : quality >= 70 ? 2 : quality >= 50 ? 1 : 0; }

export function scoreFor(quality: number, order: Order, maxCombo: number): number {
  const difficulty = 1 + order.index * 0.055 + (order.daily ? 0.45 : 0);
  const materialLevel = materials.findIndex((m) => m.id === order.material) + 1;
  return Math.max(0, Math.round(quality * quality * difficulty + maxCombo * 175 + materialLevel * 400));
}

export function rewardFor(quality: number, order: Order, save: SaveData, maxCombo: number): number {
  const furnace = 1 + save.upgrades.furnace * 0.05;
  const anvil = 1 + save.upgrades.anvil * 0.025 * Math.max(0, maxCombo - 1);
  const daily = order.daily ? 2 : 1;
  return Math.max(8, Math.round(order.reward * (0.45 + quality / 100) * furnace * anvil * daily));
}

export function buildResult(accuracies: number[], grades: Grade[], order: Order, save: SaveData): ForgeResult {
  const qualityBps = qualityBpsFromAccuracies(accuracies); const quality = Math.round(qualityBps / 100);
  let combo = 0, maxCombo = 0;
  for (const grade of grades) { combo = grade === 'PERFECT' ? combo + 1 : 0; maxCombo = Math.max(maxCombo, combo); }
  return { quality, qualityBps, score: scoreFor(quality, order, maxCombo), stars: starsFor(quality), rarity: rarityFor(quality), reward: rewardFor(quality, order, save, maxCombo), maxCombo, newRecord: false, newItem: false, newCollectionRecord: false, grades };
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function seeded(seed: string): () => number {
  let x = hash(seed) || 1;
  return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; };
}

export function orderFor(index: number, completed: number): Order {
  const unlocked = materials.filter((m) => completed >= m.unlock);
  const material = unlocked[index % unlocked.length];
  const weapon = weapons[index % weapons.length];
  const hits = Math.min(9, 4 + Math.floor(index / 3));
  const speed = Math.min(0.82, 0.36 + index * 0.014);
  const perfectWidth = Math.max(0.075, 0.16 - index * 0.0023);
  return { index, client: ['guard', 'merchant', 'ranger', 'captain', 'wanderer'][index % 5], material: material.id, weapon: weapon.id, hits, speed, target: 0.5 + Math.sin(index * 2.1) * Math.min(0.1, index * 0.003), perfectWidth, reward: Math.round((48 + index * 8) * material.reward), minQuality: Math.min(92, 55 + index) };
}

export function dailyOrder(date: string): Order {
  const random = seeded(date);
  const material = materials[Math.floor(random() * materials.length)];
  const weapon = weapons[Math.floor(random() * weapons.length)];
  return { index: 18 + Math.floor(random() * 12), client: 'royal', material: material.id, weapon: weapon.id, hits: 7 + Math.floor(random() * 3), speed: 0.62 + random() * 0.12, target: 0.43 + random() * 0.14, perfectWidth: 0.09, reward: Math.round(130 * material.reward), minQuality: 78, daily: true };
}

export function itemKey(material: MaterialId, weapon: WeaponId): string { return `${material}:${weapon}`; }

export function defaultSave(): SaveData {
  return { saveVersion: 1, coins: 100, upgrades: { furnace: 0, hammer: 0, anvil: 0, showcase: 0 }, collection: { schemaVersion: 1, weapons: {}, ownership: {} }, localPlayerId: createId(), progression: defaultProgression(), bestScore: 0, bestQuality: 0, perfectStreakRecord: 0, completedOrders: 0, tutorialDone: false, languageOverride: null, sound: true, dailyDate: '', dailyBest: 0, dailyStreak: 0, lastDailyDate: '' };
}

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = new Uint8Array(16); if (typeof crypto !== 'undefined') crypto.getRandomValues(bytes); else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
  return [...bytes].map((b, i) => `${[4, 6, 8, 10].includes(i) ? '-' : ''}${b.toString(16).padStart(2, '0')}`).join('');
}

export function migrateSave(value: unknown): SaveData {
  const base = defaultSave();
  if (!value || typeof value !== 'object') return base;
  const v = value as Partial<SaveData>;
  const raw = value as Partial<SaveData> & { collection?: unknown };
  const normalized: SaveData['collection'] = raw.collection && typeof raw.collection === 'object' && 'weapons' in raw.collection
    ? { schemaVersion: 1, weapons: { ...(raw.collection as SaveData['collection']).weapons }, ownership: { ...(raw.collection as SaveData['collection']).ownership } }
    : { schemaVersion: 1 as const, weapons: {}, ownership: {} };
  if (raw.collection && typeof raw.collection === 'object' && !('weapons' in raw.collection)) {
    for (const [key, entry] of Object.entries(raw.collection as Record<string, { quality?: number }>)) {
      const [material, weapon] = key.split(':') as [MaterialId, WeaponId]; if (!materials.some((m) => m.id === material) || !weapons.some((w) => w.id === weapon)) continue;
      const id = createId(); const qualityBps = Math.max(0, Math.min(10000, Math.round(Number(entry?.quality ?? 0) * 100)));
      const seed = hash(`${key}:${qualityBps}`);
      normalized.weapons[id] = { schemaVersion: 2, id, serverId: null, serialNumber: null, weaponType: weapon, material, qualityBps, perfectHits: 0, greatHits: 0, goodHits: 0, misses: 0, totalHits: 0, seed, appearanceVersion: 2, dna: createWeaponDNA(weapon, seed, qualityBps), forgedAt: Date.now(), creator: { provider: 'local', id: base.localPlayerId }, origin: 'forged', provenanceVersion: 1 };
      normalized.ownership[id] = { weaponId: id, owner: { provider: 'local', id: base.localPlayerId }, acquiredAt: Date.now(), acquisitionType: 'legacy', locked: false };
    }
  }
  for (const [id, existing] of Object.entries(normalized.weapons)) {
    if (!existing || !weapons.some((w) => w.id === existing.weaponType) || !materials.some((m) => m.id === existing.material)) { delete normalized.weapons[id]; delete normalized.ownership[id]; continue; }
    const seed = Number(existing.seed) >>> 0;
    normalized.weapons[id] = { ...existing, schemaVersion: 2, appearanceVersion: 2, seed, dna: normalizeWeaponDNA(existing.weaponType, seed, existing.qualityBps, (existing as typeof existing & { dna?: unknown }).dna as never) };
  }
  const progression = v.progression && typeof v.progression === 'object' ? { ...defaultProgression(), ...v.progression, skills: { ...defaultProgression().skills, ...v.progression.skills } } : defaultProgression(Number(v.completedOrders) || 0);
  return { ...base, ...v, saveVersion: 1, localPlayerId: typeof v.localPlayerId === 'string' ? v.localPlayerId : base.localPlayerId, upgrades: { ...base.upgrades, ...(v.upgrades ?? {}) }, collection: normalized, progression };
}

export function isoDate(date = new Date()): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function updateDailyStreak(save: SaveData, today: string): number {
  if (save.lastDailyDate === today) return save.dailyStreak;
  const yesterday = new Date(`${today}T12:00:00`); yesterday.setDate(yesterday.getDate() - 1);
  return save.lastDailyDate === isoDate(yesterday) ? Math.min(7, save.dailyStreak + 1) : 1;
}
