import { materials } from './config';
import type { BlacksmithProgression, BlacksmithSkillId, ForgeModifiers, ForgeResult, Order, SkillPolicy } from './types';

export interface SkillDefinition { id: BlacksmithSkillId; maxLevel: number; category: 'precision' | 'rhythm' | 'craft' | 'business'; nameKey: string; descriptionKey: string; }
export const skillDefinitions: SkillDefinition[] = [
  { id: 'steady_hand', maxLevel: 5, category: 'precision', nameKey: 'steadyHand', descriptionKey: 'steadyHandD' },
  { id: 'masters_eye', maxLevel: 5, category: 'precision', nameKey: 'mastersEye', descriptionKey: 'mastersEyeD' },
  { id: 'sense_of_rhythm', maxLevel: 5, category: 'rhythm', nameKey: 'senseRhythm', descriptionKey: 'senseRhythmD' },
  { id: 'second_wind', maxLevel: 3, category: 'rhythm', nameKey: 'secondWind', descriptionKey: 'secondWindD' },
  { id: 'craftsmanship', maxLevel: 5, category: 'craft', nameKey: 'craftsmanship', descriptionKey: 'craftsmanshipD' },
  { id: 'experienced_smith', maxLevel: 5, category: 'business', nameKey: 'experiencedSmith', descriptionKey: 'experiencedSmithD' },
];

export function defaultProgression(completedOrders = 0): BlacksmithProgression {
  const base = { schemaVersion: 1 as const, level: 1, xp: 0, totalXp: 0, skillPoints: 0, skills: { steady_hand: 0, masters_eye: 0, sense_of_rhythm: 0, craftsmanship: 0, experienced_smith: 0, second_wind: 0 }, totalItemsForged: completedOrders, perfectItemsForged: 0 };
  if (completedOrders <= 0) return base;
  return new ProgressionService(base).grantXp(Math.min(900, completedOrders * 34)).state;
}

export function xpForNextLevel(level: number): number { return Math.max(50, Math.round(42 + Math.pow(Math.max(1, level), 1.48) * 22)); }

export function calculateForgeXp(result: Pick<ForgeResult, 'qualityBps' | 'grades'>, order: Order): number {
  const materialTier = materials.findIndex((m) => m.id === order.material) + 1;
  const difficulty = 20 + Math.min(45, order.index * 1.8) + materialTier * 7 + order.hits * 2;
  const quality = 8 + result.qualityBps / 10000 * 24;
  const perfects = result.grades.filter((g) => g === 'PERFECT').length * 3;
  const success = result.qualityBps >= order.minQuality * 100 ? 12 : 0;
  return Math.max(5, Math.round(difficulty + quality + perfects + success));
}

export class ProgressionService {
  constructor(public readonly state: BlacksmithProgression) {}
  grantXp(amount: number): { state: BlacksmithProgression; levelsGained: number; pointsGained: number } {
    const gain = Math.max(0, Math.round(amount)); this.state.xp += gain; this.state.totalXp += gain; let levelsGained = 0;
    while (this.state.xp >= xpForNextLevel(this.state.level)) { this.state.xp -= xpForNextLevel(this.state.level); this.state.level++; this.state.skillPoints++; levelsGained++; }
    return { state: this.state, levelsGained, pointsGained: levelsGained };
  }
  upgradeSkill(id: BlacksmithSkillId): boolean { const def = skillDefinitions.find((s) => s.id === id); if (!def || this.state.skillPoints < 1 || this.state.skills[id] >= def.maxLevel) return false; this.state.skills[id]++; this.state.skillPoints--; return true; }
  resetSkills(): void { this.state.skillPoints += Object.values(this.state.skills).reduce((a, b) => a + b, 0); for (const key of Object.keys(this.state.skills) as BlacksmithSkillId[]) this.state.skills[key] = 0; }
  createForgeModifiers(policy: SkillPolicy): ForgeModifiers {
    if (policy !== 'enabled') return { greatZoneMultiplier: 1, perfectZoneMultiplier: 1, speedVarianceMultiplier: 1, missPenaltyMultiplier: 1, coinMultiplier: 1, xpMultiplier: 1 };
    const s = this.state.skills;
    return { greatZoneMultiplier: Math.min(1.1, 1 + s.steady_hand * .02), perfectZoneMultiplier: Math.min(1.05, 1 + s.masters_eye * .01), speedVarianceMultiplier: Math.max(.85, 1 - s.sense_of_rhythm * .03), missPenaltyMultiplier: Math.max(.88, 1 - s.second_wind * .04), coinMultiplier: Math.min(1.15, 1 + s.craftsmanship * .03), xpMultiplier: Math.min(1.15, 1 + s.experienced_smith * .03) };
  }
}

export function smithTitleKey(level: number): string { return level >= 40 ? 'rankLegendary' : level >= 30 ? 'rankGrandmaster' : level >= 20 ? 'rankMaster' : level >= 10 ? 'rankJourneyman' : level >= 5 ? 'rankSmith' : 'rankApprentice'; }
