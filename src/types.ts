export type Lang = 'ru' | 'en';
export type Screen = 'menu' | 'forge' | 'result' | 'collection' | 'upgrades' | 'mastery' | 'leaderboard' | 'settings' | 'pause' | 'lab';
export type Grade = 'PERFECT' | 'GREAT' | 'GOOD' | 'MISS';
export type MaterialId = 'iron' | 'steel' | 'silver' | 'obsidian' | 'mithril' | 'dragonsteel';
export type WeaponId = 'sword' | 'axe' | 'dagger' | 'hammer' | 'shield' | 'spear';
export type BlacksmithSkillId = 'steady_hand' | 'masters_eye' | 'sense_of_rhythm' | 'craftsmanship' | 'experienced_smith' | 'second_wind';
export type SkillPolicy = 'enabled' | 'normalized' | 'disabled';
export type ForgeZoneId = 'point' | 'blade' | 'ricasso' | 'guard' | 'grip' | 'pommel' | 'bit' | 'edge' | 'beard' | 'cheek' | 'eye' | 'poll' | 'handle' | 'face' | 'peen' | 'shoulder' | 'socket' | 'shaft' | 'rim' | 'body' | 'boss';

/** Compact, versioned appearance payload. Values are fixed-point integers. */
export interface WeaponDNA { v: 2; a: number; p: number[]; e: number[]; }

export interface Material { id: MaterialId; unlock: number; reward: number; colors: [string, string]; glow: string; }
export interface Weapon { id: WeaponId; icon: string; }
export interface Order { index: number; client: string; material: MaterialId; weapon: WeaponId; hits: number; speed: number; target: number; perfectWidth: number; reward: number; minQuality: number; daily?: boolean; }
export type PlayerIdentityRef =
  | { provider: 'yandex'; id: string; displayNameSnapshot?: string }
  | { provider: 'local'; id: string };

export interface WeaponInstance {
  schemaVersion: 2;
  id: string;
  serverId: string | null;
  serialNumber: number | null;
  weaponType: WeaponId;
  material: MaterialId;
  qualityBps: number;
  perfectHits: number;
  greatHits: number;
  goodHits: number;
  misses: number;
  totalHits: number;
  seed: number;
  appearanceVersion: 2;
  dna: WeaponDNA;
  forgedAt: number;
  creator: PlayerIdentityRef;
  origin: 'forged';
  provenanceVersion: 1;
}

export interface OwnershipRecord {
  weaponId: string;
  owner: PlayerIdentityRef;
  acquiredAt: number;
  acquisitionType: 'forged' | 'trade' | 'gift' | 'legacy';
  locked: boolean;
}

export interface CollectionState {
  schemaVersion: 1;
  weapons: Record<string, WeaponInstance>;
  ownership: Record<string, OwnershipRecord>;
}

export interface BlacksmithProgression {
  schemaVersion: 1;
  level: number;
  xp: number;
  totalXp: number;
  skillPoints: number;
  skills: Record<BlacksmithSkillId, number>;
  totalItemsForged: number;
  perfectItemsForged: number;
}

export interface ForgeModifiers { greatZoneMultiplier: number; perfectZoneMultiplier: number; speedVarianceMultiplier: number; missPenaltyMultiplier: number; coinMultiplier: number; xpMultiplier: number; }

export interface CatalogSlot { key: string; material: MaterialId; weaponType: WeaponId; best: WeaponInstance | null; count: number; perfect: boolean; }
export interface CatalogState { slots: CatalogSlot[]; unlockedCount: number; perfectCount: number; averageBestQualityBps: number; bestQualityBps: number; }
export interface SaveData {
  saveVersion: 1;
  coins: number;
  upgrades: Record<'furnace' | 'hammer' | 'anvil' | 'showcase', number>;
  collection: CollectionState;
  localPlayerId: string;
  progression: BlacksmithProgression;
  bestScore: number;
  bestQuality: number;
  perfectStreakRecord: number;
  completedOrders: number;
  tutorialDone: boolean;
  languageOverride: Lang | null;
  sound: boolean;
  dailyDate: string;
  dailyBest: number;
  dailyStreak: number;
  lastDailyDate: string;
}

export interface ForgeResult { quality: number; qualityBps: number; score: number; stars: number; rarity: number; reward: number; maxCombo: number; newRecord: boolean; newItem: boolean; newCollectionRecord: boolean; grades: Grade[]; weapon?: WeaponInstance; }

export interface PublicWeaponSnapshot { id: string; weaponType: WeaponId; material: MaterialId; qualityBps: number; seed: number; appearanceVersion: 2; dna: WeaponDNA; creatorProvider: 'yandex' | 'local'; }
export interface PublicCollectionSnapshotV1 { version: 1; blacksmithLevel: number; collectionRating: number; unlockedCount: number; perfectItemCount: number; averageBestQualityBps: number; bestQualityBps: number; catalogBestQualities: number[]; showcase: PublicWeaponSnapshot[]; }
export interface PublicPlayerProfile { publicName: string; avatarUrl?: string; rank: number; score: number; snapshot: PublicCollectionSnapshotV1 | null; }
