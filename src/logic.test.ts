import { describe, expect, it } from 'vitest';
import { accuracyAt, dailyOrder, defaultSave, gradeAccuracy, migrateSave, orderFor, qualityBpsFromAccuracies, scoreFor } from './logic';

describe('forge calculations', () => {
  it('calculates symmetric timing accuracy and grade boundaries', () => {
    expect(accuracyAt(.5)).toBe(1); expect(accuracyAt(.4)).toBeCloseTo(accuracyAt(.6));
    expect(gradeAccuracy(.94)).toBe('PERFECT'); expect(gradeAccuracy(.8)).toBe('GREAT'); expect(gradeAccuracy(.55)).toBe('GOOD'); expect(gradeAccuracy(.54)).toBe('MISS');
  });
  it('stores quality as basis points and rewards consistent perfect play', () => {
    expect(qualityBpsFromAccuracies([1,1,1,1])).toBe(10000);
    expect(qualityBpsFromAccuracies([1,.2,1,.2])).toBeLessThan(6000);
  });
  it('produces a non-negative integer score', () => { const score=scoreFor(92,orderFor(6,6),3); expect(Number.isInteger(score)).toBe(true);expect(score).toBeGreaterThan(0); });
});

describe('deterministic content and migration', () => {
  it('keeps a daily order stable for a date', () => { expect(dailyOrder('2026-08-11')).toEqual(dailyOrder('2026-08-11'));expect(dailyOrder('2026-08-11')).not.toEqual(dailyOrder('2026-08-12')); });
  it('caps procedural order difficulty', () => { const order=orderFor(500,50);expect(order.hits).toBeLessThanOrEqual(9);expect(order.speed).toBeLessThanOrEqual(.82); });
  it('migrates an old aggregate collection into a legacy instance', () => { const migrated=migrateSave({completedOrders:4,collection:{'iron:sword':{quality:93}}});const items=Object.values(migrated.collection.weapons);expect(items).toHaveLength(1);expect(items[0].qualityBps).toBe(9300);expect(Object.values(migrated.collection.ownership)[0].acquisitionType).toBe('legacy'); });
  it('adds progression to old saves', () => { const migrated=migrateSave({completedOrders:3,coins:200});expect(migrated.progression.level).toBeGreaterThanOrEqual(1);expect(migrated.coins).toBe(200);expect(defaultSave().progression.level).toBe(1); });
});
