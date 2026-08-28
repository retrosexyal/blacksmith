import { describe, expect, it } from 'vitest';
import { defaultSave, dailyOrder } from './logic';
import { calculateForgeXp, ProgressionService, xpForNextLevel } from './progression';

describe('blacksmith XP and levels', () => {
  it('rewards harder and better work without negative XP', () => { const easy=dailyOrder('2026-01-01');easy.index=0;easy.material='iron';const hard={...easy,index:20,material:'mithril' as const};const low={qualityBps:4000,grades:['MISS' as const]};const high={qualityBps:9500,grades:['PERFECT' as const,'GREAT' as const]};expect(calculateForgeXp(high,hard)).toBeGreaterThan(calculateForgeXp(low,easy));expect(calculateForgeXp(low,easy)).toBeGreaterThan(0); });
  it('handles multiple levels and preserves remainder XP', () => { const p=defaultSave().progression;const service=new ProgressionService(p);const amount=xpForNextLevel(1)+xpForNextLevel(2)+17;const gained=service.grantXp(amount);expect(gained.levelsGained).toBe(2);expect(p.level).toBe(3);expect(p.xp).toBe(17);expect(p.skillPoints).toBe(2); });
});

describe('skills and competitive policy', () => {
  it('spends points within max levels only', () => { const p=defaultSave().progression;p.skillPoints=10;const service=new ProgressionService(p);for(let i=0;i<8;i++)service.upgradeSkill('steady_hand');expect(p.skills.steady_hand).toBe(5);expect(p.skillPoints).toBe(5); });
  it('builds capped modifiers and a baseline when disabled', () => { const p=defaultSave().progression;p.skills.steady_hand=5;p.skills.masters_eye=5;const service=new ProgressionService(p);const active=service.createForgeModifiers('enabled');expect(active.greatZoneMultiplier).toBe(1.1);expect(active.perfectZoneMultiplier).toBe(1.05);expect(service.createForgeModifiers('disabled').greatZoneMultiplier).toBe(1); });
});
