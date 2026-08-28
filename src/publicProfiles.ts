import { buildCatalog, createPublicSnapshot, createWeaponInstance, PublicProfileCodec } from './collection';
import { materials, weapons } from './config';
import { dailyOrder } from './logic';
import type { PublicPlayerProfile } from './types';
import type { YandexService } from './yandex';

export interface PublicProfileProvider { getProfiles(board: 'best_forge_score' | 'forge_collection_rating', force?: boolean): Promise<PublicPlayerProfile[]>; }

export class LeaderboardPublicProfileProvider implements PublicProfileProvider {
  private cache = new Map<string, { at: number; data: PublicPlayerProfile[] }>();
  constructor(private readonly yandex: YandexService) {}
  async getProfiles(board: 'best_forge_score' | 'forge_collection_rating', force = false): Promise<PublicPlayerProfile[]> {
    const cached = this.cache.get(board); if (!force && cached && Date.now() - cached.at < 60_000) return cached.data;
    const entries = await this.yandex.getLeaderboard(board);
    if (!entries) return this.yandex.sdk ? [] : mockProfiles(board);
    const data = entries.entries.map((entry) => ({ publicName: entry.player.publicName || 'Smith', avatarUrl: entry.player.getAvatarSrc?.('small'), rank: entry.rank, score: entry.score, snapshot: PublicProfileCodec.decode(entry.extraData || '') }));
    this.cache.set(board, { at: Date.now(), data }); return data;
  }
  clear(): void { this.cache.clear(); }
}

export function mockProfiles(board: 'best_forge_score' | 'forge_collection_rating' = 'best_forge_score'): PublicPlayerProfile[] {
  const names = ['EmberFox', 'IronWarden', 'LunaSmith', 'AnvilHeart'];
  const profiles = names.map((name, index) => {
    const count = 10 + index * 7; const items = [];
    for (let i = 0; i < count; i++) { const order = { ...dailyOrder(`2026-0${index + 1}-${String(i + 1).padStart(2, '0')}`), material: materials[Math.floor(i / 6) % 6].id, weapon: weapons[i % 6].id }; items.push(createWeaponInstance(order, Math.min(10000, 7100 + index * 620 + i * 23), ['GREAT'], { provider: 'local', id: `mock-${index}` }, 1700000000000 + i, (index * 1000 + i * 73) >>> 0)); }
    const snapshot = createPublicSnapshot(buildCatalog(items), items);
    return { publicName: name, rank: index, score: board === 'forge_collection_rating' ? snapshot.collectionRating : 180000 - index * 17000, snapshot };
  });
  return profiles.sort((a,b)=>b.score-a.score).map((profile,rank)=>({...profile,rank}));
}
