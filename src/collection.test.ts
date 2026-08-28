import { describe, expect, it } from 'vitest';
import { buildCatalog, collectionRating, cosmeticsFor, createPublicSnapshot, createWeaponInstance, formatQuality, PublicProfileCodec, SaveCollectionRepository } from './collection';
import { dailyOrder, defaultSave } from './logic';

const order = dailyOrder('2026-08-11');
const owner = { provider:'local' as const,id:'player-1' };

describe('weapon identity and rendering model', () => {
  it('gives identical recipes distinct identities', () => { const a=createWeaponInstance(order,9000,['GREAT'],owner,1,5);const b=createWeaponInstance(order,9000,['GREAT'],owner,1,5);expect(a.id).not.toBe(b.id); });
  it('derives stable cosmetics from seed and appearance version', () => { expect(cosmeticsFor({seed:8273612,appearanceVersion:1})).toEqual(cosmeticsFor({seed:8273612,appearanceVersion:1})); });
  it('formats basis points exactly', () => { expect(formatQuality(9974)).toBe('99.74%');expect(formatQuality(10000)).toBe('100.00%'); });
});

describe('catalog and rating', () => {
  it('selects the best instance and ignores worse duplicates in rating', () => { const a=createWeaponInstance(order,8000,['GREAT'],owner,1,1);const b=createWeaponInstance(order,9300,['GREAT'],owner,2,2);const catalog=buildCatalog([a,b]);expect(catalog.slots.find(s=>s.best)?.best?.id).toBe(b.id);const before=collectionRating(catalog);expect(collectionRating(buildCatalog([a,b,createWeaponInstance(order,2000,['MISS'],owner,3,3)]))).toBe(before); });
  it('increases rating for a new slot and a better best', () => { const a=createWeaponInstance(order,8000,['GREAT'],owner,1,1);const better=createWeaponInstance(order,9000,['GREAT'],owner,2,2);const other=createWeaponInstance({...order,weapon:order.weapon==='axe'?'sword':'axe'},7000,['GOOD'],owner,3,3);expect(collectionRating(buildCatalog([a,better]))).toBeGreaterThan(collectionRating(buildCatalog([a])));expect(collectionRating(buildCatalog([a,other]))).toBeGreaterThan(collectionRating(buildCatalog([a]))); });
  it('keeps ownership separate and retains duplicates', () => { const save=defaultSave();save.localPlayerId=owner.id;const repo=new SaveCollectionRepository(save.collection,owner);repo.addForgedWeapon(createWeaponInstance(order,7000,['GOOD'],owner));repo.addForgedWeapon(createWeaponInstance(order,9000,['GREAT'],owner));expect(repo.getOwnedWeapons()).toHaveLength(2); });
});

describe('public snapshot codec', () => {
  it('round-trips compact public data within its safety budget', () => { const items=Array.from({length:8},(_,i)=>createWeaponInstance({...order,weapon:['sword','axe','dagger','hammer','shield','spear'][i%6] as typeof order.weapon},8000+i*100,['GREAT'],owner,i,i));const source=createPublicSnapshot(buildCatalog(items),items,12);const encoded=PublicProfileCodec.encode(source);expect(encoded.length).toBeLessThanOrEqual(1100);expect(PublicProfileCodec.decode(encoded)).toEqual(source); });
  it('rejects malformed versions and clamps untrusted quality', () => { expect(PublicProfileCodec.decode('not json')).toBeNull();expect(PublicProfileCodec.decode('{"v":9,"r":1,"q":[],"s":[]}')).toBeNull();const snapshot=createPublicSnapshot(buildCatalog([]),[],1);const raw=JSON.parse(PublicProfileCodec.encode(snapshot));raw.q[0]=99999;expect(PublicProfileCodec.decode(JSON.stringify(raw))?.catalogBestQualities[0]).toBe(10000); });
});
