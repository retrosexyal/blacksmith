import type { Lang, SaveData } from './types';

declare global { interface Window { YaGames?: { init(): Promise<YandexSDK> }; } }
interface YandexPlayer { getData(keys?: string[]): Promise<Record<string, unknown>>; setData(data: object, flush?: boolean): Promise<void>; getUniqueID?(): string; getName?(): string; }
export interface LeaderEntry { rank: number; score: number; extraData: string; player: { publicName: string; getAvatarSrc?(size?: 'small' | 'medium' | 'large'): string }; }
interface YandexSDK {
  environment?: { i18n?: { lang?: string } }; deviceInfo?: { type?: string };
  features?: { LoadingAPI?: { ready(): void }; GameplayAPI?: { start(): void; stop(): void } };
  adv?: { showFullscreenAdv(options: { callbacks: { onOpen?(): void; onClose?(shown: boolean): void; onError?(e: unknown): void } }): void; showRewardedVideo(options: { callbacks: { onOpen?(): void; onRewarded?(): void; onClose?(): void; onError?(e: unknown): void } }): void };
  leaderboards?: { setScore(name: string, score: number, extra?: string): Promise<void>; getEntries(name: string, options: object): Promise<{ userRank: number; entries: LeaderEntry[] }> };
  getPlayer(): Promise<YandexPlayer>; isAvailableMethod?(name: string): Promise<boolean>;
  on?(event: string, callback: () => void): void; EVENTS?: { HISTORY_BACK: string; EXIT: string }; dispatchEvent?(event: string): Promise<unknown>;
}

export class YandexService {
  sdk?: YandexSDK; player?: YandexPlayer; isTV = false; lang: Lang = 'en';
  onPlatformPause?: () => void; onPlatformResume?: () => void; onHistoryBack?: () => void;

  async init(): Promise<void> {
    try {
      await this.loadScript();
      if (!window.YaGames) return;
      this.sdk = await window.YaGames.init();
      this.isTV = this.sdk.deviceInfo?.type === 'tv';
      this.lang = this.sdk.environment?.i18n?.lang === 'ru' ? 'ru' : 'en';
      try { this.player = await this.sdk.getPlayer(); } catch (e) { console.warn('[Yandex] Player unavailable', e); }
      this.sdk.on?.('game_api_pause', () => this.onPlatformPause?.());
      this.sdk.on?.('game_api_resume', () => this.onPlatformResume?.());
      const back = this.sdk.EVENTS?.HISTORY_BACK;
      if (back) this.sdk.on?.(back, () => this.onHistoryBack?.());
    } catch (error) { console.warn('[Yandex] SDK unavailable, local fallback active', error); }
  }

  private loadScript(): Promise<void> {
    if (window.YaGames || document.querySelector('script[data-yandex-sdk]')) return Promise.resolve();
    const hosted = /(^|\.)yandex\./i.test(location.hostname) || /yandex\./i.test(document.referrer) || new URLSearchParams(location.search).has('yandex-sdk');
    if (!hosted) return Promise.resolve();
    return new Promise((resolve) => { const script = document.createElement('script'); script.src = '/sdk.js'; script.async = true; script.dataset.yandexSdk = ''; script.onload = () => resolve(); script.onerror = () => resolve(); document.head.append(script); window.setTimeout(resolve, 4000); });
  }

  ready(): void { try { this.sdk?.features?.LoadingAPI?.ready(); } catch (e) { console.warn('[Yandex] ready failed', e); } }
  gameplay(active: boolean): void { try { const api = this.sdk?.features?.GameplayAPI; active ? api?.start() : api?.stop(); } catch (e) { console.warn('[Yandex] gameplay marker failed', e); } }
  async getCloudSave(): Promise<unknown> { try { return (await this.player?.getData(['forgeSave']))?.forgeSave; } catch (e) { console.warn('[Yandex] Cloud load failed', e); return undefined; } }
  async setCloudSave(data: SaveData, flush: boolean): Promise<void> { await this.player?.setData({ forgeSave: data }, flush); }

  getPlayerIdentity(): { id: string; name?: string } | null { const id = this.player?.getUniqueID?.(); return id ? { id, name: this.player?.getName?.() } : null; }
  async setScore(score: number, board = 'best_forge_score', extraData?: string): Promise<void> {
    try { if (await this.sdk?.isAvailableMethod?.('leaderboards.setScore')) await this.sdk?.leaderboards?.setScore(board, score, extraData); }
    catch (e) { console.warn('[Yandex] Leaderboard submit failed', e); }
  }
  async getLeaderboard(board = 'best_forge_score'): Promise<{ rank: number; entries: LeaderEntry[] } | null> {
    try { const result = await this.sdk?.leaderboards?.getEntries(board, { quantityTop: 8, includeUser: true, quantityAround: 1 }); return result ? { rank: result.userRank, entries: result.entries } : null; }
    catch (e) { console.warn('[Yandex] Leaderboard unavailable', e); return null; }
  }

  showInterstitial(callbacks: { pause(): void; resume(): void }): void {
    if (!this.sdk?.adv) return;
    callbacks.pause();
    try { this.sdk.adv.showFullscreenAdv({ callbacks: { onClose: () => callbacks.resume(), onError: (e) => { console.warn('[Ads] Interstitial failed', e); callbacks.resume(); } } }); }
    catch (e) { console.warn('[Ads] Interstitial failed', e); callbacks.resume(); }
  }
  showRewarded(callbacks: { pause(): void; reward(): void; close(): void }): boolean {
    if (!this.sdk?.adv) return false;
    callbacks.pause();
    try { this.sdk.adv.showRewardedVideo({ callbacks: { onRewarded: callbacks.reward, onClose: callbacks.close, onError: (e) => { console.warn('[Ads] Rewarded failed', e); callbacks.close(); } } }); return true; }
    catch (e) { console.warn('[Ads] Rewarded failed', e); callbacks.close(); return false; }
  }
  exit(): void { const event = this.sdk?.EVENTS?.EXIT; if (event) void this.sdk?.dispatchEvent?.(event); }
}
