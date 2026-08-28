import { describe, expect, it } from 'vitest';
import { applyForgeStrike, createMutableForgeGeometry, createWeaponDNA, finalizeWeaponDNA, forgeZoneForStrike, normalizeWeaponDNA, WEAPON_BLUEPRINTS } from './weaponSystem';
import type { WeaponId } from './types';

const types = Object.keys(WEAPON_BLUEPRINTS) as WeaponId[];

describe('weapon blueprints and DNA', () => {
  it('defines strict anatomy and at least three canonical archetypes for every type', () => {
    for (const type of types) {
      const blueprint = WEAPON_BLUEPRINTS[type];
      expect(blueprint.anatomy.length).toBeGreaterThanOrEqual(4);
      expect(blueprint.forgeZones.every((zone) => blueprint.anatomy.includes(zone))).toBe(true);
      expect(blueprint.archetypes.length).toBeGreaterThanOrEqual(3);
      expect(blueprint.recognizability.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('creates compact deterministic DNA inside archetype constraints', () => {
    for (const type of types) {
      const one = createWeaponDNA(type, 77341, 7200, 1);
      const two = createWeaponDNA(type, 77341, 7200, 1);
      expect(one).toEqual(two);
      expect(one.p).toHaveLength(8); expect(one.e).toHaveLength(6);
      one.p.forEach((value, i) => {
        const range = WEAPON_BLUEPRINTS[type].archetypes[one.a].parameters[i];
        expect(value).toBeGreaterThanOrEqual(range.min); expect(value).toBeLessThanOrEqual(range.max);
      });
    }
  });

  it('repairs malformed or legacy appearance data deterministically', () => {
    expect(normalizeWeaponDNA('sword', 42, 9000, null)).toEqual(createWeaponDNA('sword', 42, 9000));
    const repaired = normalizeWeaponDNA('axe', 9, 5000, { v: 2, a: 99, p: [99999], e: [99999] });
    expect(repaired.a).toBe(2); expect(Math.max(...repaired.e)).toBeLessThanOrEqual(220);
  });
});

describe('mutable forge geometry', () => {
  it('routes strikes through weapon-specific anatomy zones', () => {
    for (const type of types) for (let i = 0; i < 20; i++) expect(WEAPON_BLUEPRINTS[type].anatomy).toContain(forgeZoneForStrike(type, i));
  });

  it('moves a local zone toward ideal and lets later good hits repair a miss', () => {
    const initial = createMutableForgeGeometry('hammer', 9182, 0); const zone = forgeZoneForStrike('hammer', 0);
    const missed = applyForgeStrike(initial, zone, 'MISS');
    const repaired = applyForgeStrike(missed, zone, 'GREAT');
    expect(missed.zoneProgress[zone]).toBeGreaterThan(initial.zoneProgress[zone]);
    expect(repaired.zoneProgress[zone]).toBeGreaterThan(missed.zoneProgress[zone]);
    expect(Math.abs(repaired.zoneErrors[zone])).toBeLessThan(Math.abs(missed.zoneErrors[zone]));
  });

  it('PERFECT converges faster than GOOD without granting post-hoc quality', () => {
    const initial = createMutableForgeGeometry('sword', 18, 0); const zone = forgeZoneForStrike('sword', 0);
    const perfect = applyForgeStrike(initial, zone, 'PERFECT'); const good = applyForgeStrike(initial, zone, 'GOOD');
    expect(perfect.zoneProgress[zone]).toBeGreaterThan(good.zoneProgress[zone]);
    expect(finalizeWeaponDNA(perfect, 10000).v).toBe(2);
    expect(finalizeWeaponDNA(perfect, 10000).p.every((value) => Number.isInteger(value))).toBe(true);
  });
});
