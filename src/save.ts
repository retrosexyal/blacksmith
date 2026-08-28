import { defaultSave, migrateSave } from './logic';
import type { SaveData } from './types';

const KEY = 'forge-perfect-strike-save';

export class SaveManager {
  data: SaveData = defaultSave();
  private timer = 0;
  private cloudSave?: (data: SaveData, flush: boolean) => Promise<void>;

  loadLocal(): SaveData {
    try { this.data = migrateSave(JSON.parse(localStorage.getItem(KEY) ?? 'null')); }
    catch (error) { console.warn('[Save] Local load failed', error); this.data = defaultSave(); }
    return this.data;
  }

  mergeCloud(cloud: unknown): SaveData {
    const remote = migrateSave(cloud);
    if (remote.completedOrders > this.data.completedOrders || remote.bestScore > this.data.bestScore) this.data = remote;
    return this.data;
  }

  setCloudHandler(handler: (data: SaveData, flush: boolean) => Promise<void>): void { this.cloudSave = handler; }

  schedule(): void {
    localStorage.setItem(KEY, JSON.stringify(this.data));
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.cloudSave?.(this.data, false).catch((e) => console.warn('[Save] Cloud save failed', e)), 1200);
  }

  async flush(): Promise<void> {
    localStorage.setItem(KEY, JSON.stringify(this.data));
    try { await this.cloudSave?.(this.data, true); } catch (error) { console.warn('[Save] Cloud flush failed', error); }
  }
}
