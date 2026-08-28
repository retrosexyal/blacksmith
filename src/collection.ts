import { materials, weapons } from './config';
import { createId, seeded } from './logic';
import { createWeaponDNA, normalizeWeaponDNA } from './weaponSystem';
import type { CatalogState, CollectionState, Grade, Order, OwnershipRecord, PlayerIdentityRef, PublicCollectionSnapshotV1, PublicWeaponSnapshot, SaveData, WeaponDNA, WeaponInstance } from './types';

export const INVENTORY_LIMIT = 140;
export const PUBLIC_SNAPSHOT_BUDGET = 1100;

export interface CollectionRepository {
  getOwnedWeapons(): WeaponInstance[];
  getWeapon(id: string): WeaponInstance | null;
  getOwnership(id: string): OwnershipRecord | null;
  addForgedWeapon(weapon: WeaponInstance): void;
  removeWeapon(id: string): boolean;
  toggleLock(id: string): boolean;
  getCatalog(): CatalogState;
  getCollectionRating(): number;
  createPublicSnapshot(): PublicCollectionSnapshotV1;
}

export class InventoryFullError extends Error { constructor() { super('Inventory capacity reached'); } }

export function randomSeed(): number {
  const value = new Uint32Array(1);
  if (typeof crypto !== 'undefined') crypto.getRandomValues(value); else value[0] = Math.floor(Math.random() * 0x100000000);
  return value[0] >>> 0;
}

export function createWeaponInstance(order: Order, qualityBps: number, grades: Grade[], creator: PlayerIdentityRef, now = Date.now(), seed = randomSeed(), dna?: WeaponDNA): WeaponInstance {
  const count = (grade: Grade) => grades.filter((g) => g === grade).length;
  const safeQuality = clampBps(qualityBps);
  return { schemaVersion: 2, id: createId(), serverId: null, serialNumber: null, weaponType: order.weapon, material: order.material, qualityBps: safeQuality, perfectHits: count('PERFECT'), greatHits: count('GREAT'), goodHits: count('GOOD'), misses: count('MISS'), totalHits: grades.length, seed: seed >>> 0, appearanceVersion: 2, dna: normalizeWeaponDNA(order.weapon, seed, safeQuality, dna ?? createWeaponDNA(order.weapon, seed, safeQuality)), forgedAt: now, creator, origin: 'forged', provenanceVersion: 1 };
}

/** @deprecated Renderer v2 uses WeaponDNA. Kept for older integrations. */
export interface WeaponCosmetics { edgeInset: number; ornament: number; gripBands: number; tilt: number; }
export function cosmeticsFor(weapon: { seed: number; appearanceVersion: number }): WeaponCosmetics {
  const random = seeded(`weapon-v${weapon.appearanceVersion}-${weapon.seed >>> 0}`);
  return { edgeInset: 2 + Math.floor(random() * 6), ornament: Math.floor(random() * 4), gripBands: 2 + Math.floor(random() * 4), tilt: Math.round((random() - .5) * 6) };
}

export function formatQuality(qualityBps: number): string { return `${(clampBps(qualityBps) / 100).toFixed(2)}%`; }
export function clampBps(value: number): number { return Math.max(0, Math.min(10000, Math.round(Number.isFinite(value) ? value : 0))); }
export function shortItemId(id: string): string { return id.replace(/-/g, '').slice(0, 8).toUpperCase().replace(/(.{4})/, '$1-'); }

export class SaveCollectionRepository implements CollectionRepository {
  constructor(private readonly state: CollectionState, private readonly owner: PlayerIdentityRef, private readonly blacksmithLevel = 1) {}

  getOwnedWeapons(): WeaponInstance[] {
    return Object.values(this.state.ownership).filter((o) => sameIdentity(o.owner, this.owner)).map((o) => this.state.weapons[o.weaponId]).filter((w): w is WeaponInstance => Boolean(w));
  }
  getWeapon(id: string): WeaponInstance | null { return this.state.weapons[id] ?? null; }
  getOwnership(id: string): OwnershipRecord | null { return this.state.ownership[id] ?? null; }
  addForgedWeapon(weapon: WeaponInstance): void {
    if (this.getOwnedWeapons().length >= INVENTORY_LIMIT) throw new InventoryFullError();
    this.state.weapons[weapon.id] = weapon;
    this.state.ownership[weapon.id] = { weaponId: weapon.id, owner: this.owner, acquiredAt: weapon.forgedAt, acquisitionType: 'forged', locked: false };
  }
  removeWeapon(id: string): boolean {
    const ownership = this.state.ownership[id]; const weapon = this.state.weapons[id];
    if (!ownership || !weapon || ownership.locked || weapon.qualityBps === 10000) return false;
    const slot = this.getCatalog().slots.find((s) => s.material === weapon.material && s.weaponType === weapon.weaponType);
    if (slot?.best?.id === id) return false;
    delete this.state.ownership[id]; delete this.state.weapons[id]; return true;
  }
  toggleLock(id: string): boolean { const ownership = this.state.ownership[id]; if (!ownership) return false; ownership.locked = !ownership.locked; return ownership.locked; }
  getCatalog(): CatalogState { return buildCatalog(this.getOwnedWeapons()); }
  getCollectionRating(): number { return collectionRating(this.getCatalog()); }
  createPublicSnapshot(): PublicCollectionSnapshotV1 { return createPublicSnapshot(this.getCatalog(), this.getOwnedWeapons(), this.blacksmithLevel); }
}

function sameIdentity(a: PlayerIdentityRef, b: PlayerIdentityRef): boolean { return a.provider === b.provider && a.id === b.id; }

export function buildCatalog(items: WeaponInstance[]): CatalogState {
  const slots = materials.flatMap((m) => weapons.map((w) => {
    const matching = items.filter((item) => item.material === m.id && item.weaponType === w.id);
    const best = matching.sort(compareShowcase)[0] ?? null;
    return { key: `${m.id}:${w.id}`, material: m.id, weaponType: w.id, best, count: matching.length, perfect: matching.some((item) => item.qualityBps === 10000) };
  }));
  const open = slots.filter((slot) => slot.best);
  return { slots, unlockedCount: open.length, perfectCount: slots.filter((slot) => slot.perfect).length, averageBestQualityBps: open.length ? Math.round(open.reduce((sum, slot) => sum + (slot.best?.qualityBps ?? 0), 0) / open.length) : 0, bestQualityBps: Math.max(0, ...open.map((slot) => slot.best?.qualityBps ?? 0)) };
}

export function collectionRating(catalog: CatalogState): number { return catalog.slots.reduce((sum, slot) => sum + (slot.best ? 10000 + slot.best.qualityBps : 0), 0); }

function compareShowcase(a: WeaponInstance, b: WeaponInstance): number {
  return b.qualityBps - a.qualityBps || materials.findIndex((m) => m.id === b.material) - materials.findIndex((m) => m.id === a.material) || Number(b.qualityBps === 10000) - Number(a.qualityBps === 10000) || a.id.localeCompare(b.id);
}

export function createPublicSnapshot(catalog: CatalogState, owned: WeaponInstance[], blacksmithLevel = 1): PublicCollectionSnapshotV1 {
  const showcase: PublicWeaponSnapshot[] = [...owned].sort(compareShowcase).slice(0, 6).map((item) => ({ id: item.id, weaponType: item.weaponType, material: item.material, qualityBps: item.qualityBps, seed: item.seed >>> 0, appearanceVersion: 2, dna: item.dna, creatorProvider: item.creator.provider }));
  return { version: 1, blacksmithLevel: Math.max(1, Math.round(blacksmithLevel)), collectionRating: collectionRating(catalog), unlockedCount: catalog.unlockedCount, perfectItemCount: catalog.perfectCount, averageBestQualityBps: catalog.averageBestQualityBps, bestQualityBps: catalog.bestQualityBps, catalogBestQualities: catalog.slots.map((slot) => slot.best?.qualityBps ?? 0), showcase };
}

type TransportWeapon = [string, number, number, number, number, number, number, number?, number[]?, number[]?];
type Transport = { v: 1; l: number; r: number; u: number; p: number; a: number; b: number; q: number[]; s: TransportWeapon[] };
export class PublicProfileCodec {
  static encode(snapshot: PublicCollectionSnapshotV1, budget = PUBLIC_SNAPSHOT_BUDGET): string {
    let showcase = snapshot.showcase.slice(0, 6);
    let encoded = '';
    do {
      const transport: Transport = { v: 1, l: Math.max(1, Math.round(snapshot.blacksmithLevel)), r: Math.max(0, Math.round(snapshot.collectionRating)), u: Math.max(0, Math.min(36, Math.round(snapshot.unlockedCount))), p: Math.max(0, Math.min(36, Math.round(snapshot.perfectItemCount))), a: clampBps(snapshot.averageBestQualityBps), b: clampBps(snapshot.bestQualityBps), q: snapshot.catalogBestQualities.slice(0, 36).map(clampBps), s: showcase.map((w) => [w.id.slice(0, 40), weapons.findIndex((x) => x.id === w.weaponType), materials.findIndex((x) => x.id === w.material), clampBps(w.qualityBps), w.seed >>> 0, 2, w.creatorProvider === 'yandex' ? 1 : 0, w.dna.a, w.dna.p, w.dna.e]) };
      while (transport.q.length < 36) transport.q.push(0);
      encoded = JSON.stringify(transport);
      if (encoded.length <= budget || showcase.length === 0) return encoded;
      showcase = showcase.slice(0, -1);
    } while (true);
  }

  static decode(value: string): PublicCollectionSnapshotV1 | null {
    try {
      const x = JSON.parse(value) as Partial<Transport>;
      if (x.v !== 1 || !Number.isFinite(x.r) || !Array.isArray(x.q) || x.q.length !== 36 || !Array.isArray(x.s)) return null;
      const showcase: PublicWeaponSnapshot[] = [];
      for (const raw of x.s.slice(0, 6)) {
        if (!Array.isArray(raw) || raw.length < 7 || typeof raw[0] !== 'string' || raw[0].length > 40) continue;
        const wi = Number(raw[1]), mi = Number(raw[2]), seed = Number(raw[4]);
        if (!Number.isInteger(wi) || !weapons[wi] || !Number.isInteger(mi) || !materials[mi] || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) continue;
        const qualityBps = clampBps(Number(raw[3]));
        const dna = normalizeWeaponDNA(weapons[wi].id, seed, qualityBps, raw[5] === 2 ? { v: 2, a: Number(raw[7]), p: raw[8], e: raw[9] } : null);
        showcase.push({ id: raw[0], weaponType: weapons[wi].id, material: materials[mi].id, qualityBps, seed: seed >>> 0, appearanceVersion: 2, dna, creatorProvider: raw[6] === 1 ? 'yandex' : 'local' });
      }
      return { version: 1, blacksmithLevel: Math.max(1, Math.round(Number(x.l) || 1)), collectionRating: Math.max(0, Math.round(Number(x.r))), unlockedCount: Math.max(0, Math.min(36, Math.round(Number(x.u) || 0))), perfectItemCount: Math.max(0, Math.min(36, Math.round(Number(x.p) || 0))), averageBestQualityBps: clampBps(Number(x.a)), bestQualityBps: clampBps(Number(x.b)), catalogBestQualities: x.q.map((q) => clampBps(Number(q))), showcase };
    } catch { return null; }
  }
}

export function currentIdentity(save: SaveData, yandexId?: string, displayName?: string): PlayerIdentityRef {
  return yandexId ? { provider: 'yandex', id: yandexId, displayNameSnapshot: displayName } : { provider: 'local', id: save.localPlayerId };
}
