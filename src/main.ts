import './styles.css';
import { AudioManager } from './audio';
import { createWeaponInstance, currentIdentity, formatQuality, InventoryFullError, PublicProfileCodec, randomSeed, SaveCollectionRepository, shortItemId } from './collection';
import { materials, upgradeCosts, weapons } from './config';
import { tr, type TranslationKey } from './i18n';
import { accuracyAt, buildResult, dailyOrder, gradeAccuracy, isoDate, orderFor, updateDailyStreak } from './logic';
import { calculateForgeXp, ProgressionService, skillDefinitions, smithTitleKey, xpForNextLevel } from './progression';
import { SaveManager } from './save';
import type { BlacksmithSkillId, ForgeModifiers, ForgeResult, ForgeZoneId, Grade, Lang, MaterialId, Order, Screen, WeaponId } from './types';
import { YandexService } from './yandex';
import { LeaderboardPublicProfileProvider } from './publicProfiles';
import type { PublicPlayerProfile, WeaponInstance } from './types';
import { applyForgeStrike, createMutableForgeGeometry, createWeaponDNA, finalizeWeaponDNA, forgeZoneForStrike, geometryPreviewDNA, type MutableForgeGeometry } from './weaponSystem';
import { renderWeapon, renderWeaponCanvases, weaponCanvas } from './weaponRenderer';
import { mountWeaponLaboratory } from './weaponLab';

const app = document.querySelector<HTMLDivElement>('#app')!;
const saveManager = new SaveManager();
const audio = new AudioManager();
const yandex = new YandexService();
let save = saveManager.loadLocal();
let lang: Lang = save.languageOverride ?? (navigator.language.toLowerCase().startsWith('ru') ? 'ru' : 'en');
let screen: Screen = 'menu';
let currentOrder: Order = orderFor(save.completedOrders, save.progression.level);
let result: ForgeResult | null = null;
let accuracies: number[] = [];
let grades: Grade[] = [];
let position = 0;
let direction = 1;
let lastFrame = 0;
let raf = 0;
let inputLocked = false;
let platformPaused = false;
let adClaimed = false;
let toastTimer = 0;
let collectionMode: 'catalog' | 'inventory' = 'catalog';
let inventorySort: 'quality' | 'newest' | 'material' | 'weapon' = 'quality';
let leaderboardBoard: 'best_forge_score' | 'forge_collection_rating' = 'best_forge_score';
let loadedProfiles: PublicPlayerProfile[] = [];
let activeProfile: PublicPlayerProfile | null = null;
const profileProvider = new LeaderboardPublicProfileProvider(yandex);
let forgeModifiers: ForgeModifiers = new ProgressionService(save.progression).createForgeModifiers('enabled');
let lastXpGain = 0;
let lastLevelsGained = 0;
let forgeGeometry: MutableForgeGeometry | null = null;
let forgeSeed = 0;

const t = (key: TranslationKey): string => tr(lang, key);
const material = (id: MaterialId) => materials.find((m) => m.id === id)!;
const itemName = (order: Pick<Order, 'material' | 'weapon'>): string => `${t(order.material)} ${t(order.weapon === 'hammer' ? 'hammerWeapon' : order.weapon)}`;
const zoneNames: Record<Lang, Record<ForgeZoneId, string>> = {
  ru: { point:'ОСТРИЁ',blade:'КЛИНОК',ricasso:'ПЯТА КЛИНКА',guard:'ГАРДА',grip:'РУКОЯТЬ',pommel:'НАВЕРШИЕ',bit:'ЛОПАСТЬ',edge:'ЛЕЗВИЕ',beard:'БОРОДА',cheek:'ЩЕКА',eye:'ПРОУШИНА',poll:'ОБУХ',handle:'РУКОЯТЬ',face:'БОЁК',peen:'НОСОК',shoulder:'ПЛЕЧО',socket:'ВТУЛКА',shaft:'ДРЕВКО',rim:'ОБОД',body:'ПОЛЕ',boss:'УМБОН' },
  en: { point:'POINT',blade:'BLADE',ricasso:'RICASSO',guard:'GUARD',grip:'GRIP',pommel:'POMMEL',bit:'BIT',edge:'EDGE',beard:'BEARD',cheek:'CHEEK',eye:'EYE',poll:'POLL',handle:'HANDLE',face:'FACE',peen:'PEEN',shoulder:'SHOULDER',socket:'SOCKET',shaft:'SHAFT',rim:'RIM',body:'BODY',boss:'BOSS' },
};
const zoneLabel = (zone: ForgeZoneId) => zoneNames[lang][zone];
const repo = () => { const identity = yandex.getPlayerIdentity(); return new SaveCollectionRepository(save.collection, currentIdentity(save, identity?.id, identity?.name), save.progression.level); };

function weaponSvg(materialId: MaterialId, weaponId: WeaponId, locked = false, instance?: Pick<WeaponInstance, 'seed' | 'qualityBps' | 'dna'>): string {
  const seed = instance?.seed ?? (materials.findIndex((m) => m.id === materialId) * 97 + weapons.findIndex((w) => w.id === weaponId) * 193) >>> 0;
  const qualityBps = instance?.qualityBps ?? (locked ? 5200 : 8600);
  return weaponCanvas({ material: materialId, weaponType: weaponId, seed, qualityBps, dna: instance?.dna ?? createWeaponDNA(weaponId, seed, qualityBps) }, locked ? 'locked' : '');
}

function frame(content: string, className = ''): string {
  return `<main class="game-shell ${className}" data-screen="${screen}">
    <div class="forge-bg" aria-hidden="true"><i class="brick b1"></i><i class="brick b2"></i><i class="brick b3"></i><div class="window-glow"></div><div class="tool-rack">┼ &nbsp;╱&nbsp; ⚒</div><div class="furnace"><span></span></div><div class="embers"></div></div>
    <header class="topbar"><button class="brand" data-action="home" data-focus aria-label="${t('menu')}"><span class="brand-anvil">◆</span><span>${t('title')}<small>${t('subtitle')}</small></span></button><div class="wallet"><span>◈</span><b>${save.coins.toLocaleString(lang)}</b></div></header>
    ${content}<div id="toast" class="toast" role="status"></div>
  </main>`;
}

function orderCard(order: Order): string {
  const mat = material(order.material);
  return `<article class="order-card" style="--metal:${mat.glow}">
    <div class="order-label"><span>${order.daily ? '✦' : '◆'}</span>${order.daily ? t('daily') : t('order')} #${order.index + 1}</div>
    <div class="order-main">${weaponSvg(order.material, order.weapon)}<div><small>${t('client')}</small><h2>${t(order.client as TranslationKey)}</h2><p>${itemName(order)}</p><div class="order-spec"><span>${order.hits} × ${t('hit').toLowerCase()}</span><span>≥ ${order.minQuality}%</span><span class="reward">◈ ${order.reward}</span></div></div></div>
  </article>`;
}

function goalMarkup(): string {
  const next = materials.find((m) => save.completedOrders < m.unlock);
  if (next) return `<b>${t('untilMaterial')} ${t(next.id)}</b><span>${Math.max(1,next.unlock - save.progression.level)} ${t('level')}</span><div class="mini-progress"><i style="width:${Math.max(4, (save.progression.level / next.unlock) * 100)}%"></i></div>`;
  const catalog = repo().getCatalog(); return `<b>${t('collectionProgress')}</b><span>${catalog.unlockedCount} / 36</span><div class="mini-progress"><i style="width:${catalog.unlockedCount / 36 * 100}%"></i></div>`;
}

function renderMenu(): void {
  cancelAnimationFrame(raf); yandex.gameplay(false); screen = 'menu';
  currentOrder = orderFor(save.completedOrders, save.progression.level);
  const today = isoDate(); const dailyDone = save.dailyDate === today && save.dailyBest > 0;
  const catalog = repo().getCatalog(); app.innerHTML = frame(`<section class="menu-layout">
    <div class="hero-copy"><p class="eyebrow">ONE BUTTON · PURE SKILL</p><h1>${t('title')}<em>${t('subtitle')}</em></h1><p class="tagline">${t('strikeHint')}</p><button class="smith-progress" data-action="mastery" data-focus><span>⚒</span><div><small>${t(smithTitleKey(save.progression.level) as TranslationKey)} · ${t('level')} ${save.progression.level}</small><b>${save.progression.xp} / ${xpForNextLevel(save.progression.level)} XP</b><i><em style="width:${save.progression.xp/xpForNextLevel(save.progression.level)*100}%"></em></i></div><strong>›</strong></button>
      <div class="goal"><small>${t('nearest')}</small>${goalMarkup()}</div>
    </div>
    <div class="menu-order">${orderCard(currentOrder)}<button class="primary play-button" data-action="play" data-focus><span>${t('play')}</span><kbd>SPACE</kbd></button>
      <button class="daily-button ${dailyDone ? 'done' : ''}" data-action="daily" data-focus><span>✦</span><div><b>${t('daily')}</b><small>${dailyDone ? `✓ ${t('completed')}` : `${t('dailyReward')} · ${t('streak')} ${save.dailyStreak}`}</small></div><i>›</i></button>
    </div>
  </section>
  <nav class="dock" aria-label="Menu"><button data-action="collection" data-focus><span>◫</span>${t('collection')}<small>${catalog.unlockedCount}/36</small></button><button data-action="mastery" data-focus><span>✦</span>${t('mastery')}<small>${t('level')} ${save.progression.level}</small></button><button data-action="upgrades" data-focus><span>⌁</span>${t('upgrades')}</button><button data-action="leaderboard" data-focus><span>♛</span>${t('leaderboard')}<small>${save.bestScore.toLocaleString(lang)}</small></button><button data-action="settings" data-focus><span>⚙</span>${t('settings')}</button></nav>`, 'menu-screen');
  bindActions(); focusFirst();
}

function startForge(order: Order): void {
  currentOrder = order; screen = 'forge'; result = null; accuracies = []; grades = []; position = 0.04; direction = 1; lastFrame = 0; inputLocked = false; adClaimed = false;
  forgeSeed = randomSeed(); forgeGeometry = createMutableForgeGeometry(order.weapon, forgeSeed);
  forgeModifiers = new ProgressionService(save.progression).createForgeModifiers(order.daily ? 'disabled' : 'enabled');
  const mat = material(order.material); const hint = yandex.isTV ? t('tvHint') : matchMedia('(pointer:coarse)').matches ? t('touchHint') : t('desktopHint');
  app.innerHTML = frame(`<section class="forge-layout" style="--metal:${mat.glow};--metal-dark:${mat.colors[1]}">
    <aside class="forge-info"><span class="stage">${order.daily ? t('daily') : `${t('order')} #${order.index + 1}`}</span><h2>${itemName(order)}</h2><p>${t(order.client as TranslationKey)}</p><div class="hit-counter"><b id="hit-current">1</b><span>/ ${order.hits}</span></div><div id="grade-history" class="grade-history"></div></aside>
    <div class="workbench" id="strike-zone" data-action="strike"><div class="heat-haze"></div><div class="hammer-visual" id="hammer">${weaponCanvas({ weaponType: 'hammer', material: 'iron', seed: 0x48a77e11, qualityBps: 9400, dna: createWeaponDNA('hammer', 0x48a77e11, 9400, 0) }, 'forging-tool')}</div><div class="item-stage" id="item-stage"><canvas id="forge-weapon-canvas" class="weapon-canvas live-forge" role="img" aria-label="${itemName(order)}"></canvas><div class="forge-zone-label"><small>${lang === 'ru' ? 'ЗОНА КОВКИ' : 'FORGING ZONE'}</small><b id="forge-zone">${zoneLabel(forgeZoneForStrike(order.weapon, 0))}</b></div><div class="anvil"><i></i></div><div id="sparks" class="sparks"></div></div><div id="grade-pop" class="grade-pop"></div></div>
    <div class="timing-panel"><div class="timing-copy"><span>${t('strikeHint')}</span><b id="combo-label"></b></div><div class="timing-bar" style="--target:${order.target * 100}%;--perfect:${order.perfectWidth * forgeModifiers.perfectZoneMultiplier * 100}%"><div class="zones"><i class="danger left"></i><i class="good left"></i><i class="great left"></i><i class="perfect"></i><i class="great right"></i><i class="good right"></i><i class="danger right"></i></div><div class="center-mark"></div><div id="marker" class="marker"><i></i></div></div><button class="strike-button" data-action="strike" aria-label="${t('strike')}"><span>⚒</span><b>${t('strike')}</b><small>${hint}</small></button></div>
    <button class="pause-button" data-action="pause" aria-label="${t('pause')}">Ⅱ</button>
    ${!save.tutorialDone ? `<div id="tutorial" class="tutorial"><span>◆</span><b>${t('strikeHint')}</b><small>${hint}</small></div>` : ''}
  </section>`, 'forge-screen');
  bindActions(); redrawLiveForge(); yandex.gameplay(true); audio.setPaused(false); lastFrame = performance.now(); raf = requestAnimationFrame(tick);
}

function redrawLiveForge(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#forge-weapon-canvas');
  if (!canvas || !forgeGeometry) return;
  renderWeapon(canvas, { weaponType: currentOrder.weapon, material: currentOrder.material, seed: forgeSeed, qualityBps: Math.round(Object.values(forgeGeometry.zoneProgress).reduce((a, b) => a + b, 0) / Object.values(forgeGeometry.zoneProgress).length * 10000), dna: geometryPreviewDNA(forgeGeometry) });
}

function tick(now: number): void {
  if (screen !== 'forge' || platformPaused) return;
  const dt = Math.min(0.05, (now - lastFrame) / 1000); lastFrame = now;
  position += direction * currentOrder.speed * forgeModifiers.speedVarianceMultiplier * dt;
  if (position >= 1) { position = 2 - position; direction = -1; }
  else if (position <= 0) { position = -position; direction = 1; }
  const marker = document.querySelector<HTMLElement>('#marker'); if (marker) marker.style.left = `${position * 100}%`;
  raf = requestAnimationFrame(tick);
}

function strike(): void {
  if (screen !== 'forge' || platformPaused || inputLocked || grades.length >= currentOrder.hits) return;
  inputLocked = true; void audio.unlock();
  const acc = accuracyAt(position, currentOrder.target);
  let grade = acc >= 1 - .06 * forgeModifiers.perfectZoneMultiplier ? 'PERFECT' : gradeAccuracy(acc);
  if (grade === 'GOOD' && acc >= 1 - .2 * forgeModifiers.greatZoneMultiplier - save.upgrades.hammer * 0.018) grade = 'GREAT';
  accuracies.push(acc); grades.push(grade); audio.strike(grade);
  if (forgeGeometry) { const zone = forgeZoneForStrike(currentOrder.weapon, grades.length - 1); forgeGeometry = applyForgeStrike(forgeGeometry, zone, grade); redrawLiveForge(); const nextZone = document.querySelector('#forge-zone'); if (nextZone) nextZone.textContent = zoneLabel(forgeZoneForStrike(currentOrder.weapon, grades.length)); }
  save.tutorialDone = true; document.querySelector('#tutorial')?.remove();
  const combo = consecutivePerfects(); const pop = document.querySelector<HTMLElement>('#grade-pop');
  if (pop) { pop.textContent = grade === 'PERFECT' && combo > 1 ? `${grade} ×${combo}` : grade; pop.className = `grade-pop show ${grade.toLowerCase()}`; }
  document.querySelector('#hammer')?.classList.add('hit'); document.querySelector('#item-stage')?.classList.add('shake'); document.querySelector('.game-shell')?.classList.toggle('perfect-flash', grade === 'PERFECT');
  spawnSparks(grade); updateForgeHud(combo);
  window.setTimeout(() => { document.querySelector('#hammer')?.classList.remove('hit'); document.querySelector('#item-stage')?.classList.remove('shake'); document.querySelector('.game-shell')?.classList.remove('perfect-flash'); if (pop) pop.classList.remove('show'); inputLocked = false; }, 250);
  if (grades.length >= currentOrder.hits) { inputLocked = true; cancelAnimationFrame(raf); yandex.gameplay(false); window.setTimeout(finishForge, 520); }
}

function consecutivePerfects(): number { let n = 0; for (let i = grades.length - 1; i >= 0 && grades[i] === 'PERFECT'; i--) n++; return n; }

function updateForgeHud(combo: number): void {
  const current = document.querySelector('#hit-current'); if (current) current.textContent = String(Math.min(currentOrder.hits, grades.length + 1));
  const history = document.querySelector('#grade-history'); if (history) history.innerHTML = grades.map((g) => `<i class="${g.toLowerCase()}" title="${g}">${g[0]}</i>`).join('');
  const label = document.querySelector('#combo-label'); if (label) label.textContent = combo > 1 ? `${t('perfectCombo')} ×${combo}` : '';
}

function spawnSparks(grade: Grade): void {
  const box = document.querySelector('#sparks'); if (!box) return;
  const count = grade === 'PERFECT' ? 10 : grade === 'MISS' ? 4 : 7;
  box.innerHTML = Array.from({ length: count }, (_, i) => `<i style="--r:${-75 + i * (150 / Math.max(1, count - 1))}deg;--d:${55 + (i * 17) % 65}px;--delay:${i * 8}ms"></i>`).join('');
  window.setTimeout(() => { box.innerHTML = ''; }, 430);
}

function finishForge(): void {
  const effectiveAccuracies = [...accuracies];
  if (forgeModifiers.missPenaltyMultiplier < 1) { const miss = grades.indexOf('MISS'); if (miss >= 0) effectiveAccuracies[miss] += (.55 - effectiveAccuracies[miss]) * (1 - forgeModifiers.missPenaltyMultiplier); }
  result = buildResult(effectiveAccuracies, grades, currentOrder, save);
  result.newRecord = result.score > save.bestScore;
  const collection = repo(); const slot = collection.getCatalog().slots.find((s) => s.material === currentOrder.material && s.weaponType === currentOrder.weapon)!;
  result.newItem = !slot.best; result.newCollectionRecord = !slot.best || result.qualityBps > slot.best.qualityBps;
  result.reward = Math.round(result.reward * forgeModifiers.coinMultiplier) + (result.newItem ? Math.round(result.reward * save.upgrades.showcase * .06) : 0);
  const identity = yandex.getPlayerIdentity(); const dna = forgeGeometry ? finalizeWeaponDNA(forgeGeometry, result.qualityBps) : createWeaponDNA(currentOrder.weapon, forgeSeed, result.qualityBps); const created = createWeaponInstance(currentOrder, result.qualityBps, grades, currentIdentity(save, identity?.id, identity?.name), Date.now(), forgeSeed, dna);
  try { collection.addForgedWeapon(created); result.weapon = created; } catch (error) { if (error instanceof InventoryFullError) { renderCollection(); window.setTimeout(() => toast(t('inventoryFull')), 50); return; } throw error; }
  const progression = new ProgressionService(save.progression); lastXpGain = Math.round(calculateForgeXp(result, currentOrder) * forgeModifiers.xpMultiplier); lastLevelsGained = progression.grantXp(lastXpGain).levelsGained; save.progression.totalItemsForged++; if (result.qualityBps === 10000) save.progression.perfectItemsForged++;
  save.coins += result.reward; save.bestScore = Math.max(save.bestScore, result.score); save.bestQuality = Math.max(save.bestQuality, result.quality); save.perfectStreakRecord = Math.max(save.perfectStreakRecord, result.maxCombo);
  if (currentOrder.daily) { const today = isoDate(); save.dailyDate = today; save.dailyBest = Math.max(save.dailyBest, result.quality); save.dailyStreak = updateDailyStreak(save, today); save.lastDailyDate = today; }
  else save.completedOrders++;
  const snapshot = PublicProfileCodec.encode(collection.createPublicSnapshot());
  saveManager.schedule(); void yandex.setScore(result.score, 'best_forge_score', snapshot); void yandex.setScore(collection.getCollectionRating(), 'forge_collection_rating', snapshot); profileProvider.clear(); audio.coins(); if (result.newItem || lastLevelsGained) audio.unlockItem(); renderResult();
}

function rarityLabel(rarity: number): string { return t(`rarity${rarity}` as TranslationKey); }

function renderResult(): void {
  if (!result) return; screen = 'result';
  const mat = material(currentOrder.material); const passed = result.quality >= currentOrder.minQuality; const instance = result.weapon;
  app.innerHTML = frame(`<section class="result-layout ${result.qualityBps === 10000 ? 'perfect-result' : ''}" style="--metal:${mat.glow}">
    <div class="result-item"><div class="result-rays"></div>${weaponSvg(currentOrder.material, currentOrder.weapon, false, instance)}<span class="rarity rarity-${result.rarity}">${result.qualityBps === 10000 ? t('perfectForge') : rarityLabel(result.rarity)}</span></div>
    <div class="result-card"><p class="eyebrow">${t('result')}</p><h1>${itemName(currentOrder)}</h1><div class="quality-ring" style="--quality:${result.qualityBps * .036}deg"><div><b>${formatQuality(result.qualityBps).replace('%','')}<small>%</small></b><span>${t('quality')}</span></div></div><div class="stars" aria-label="${result.stars} stars">${Array.from({ length: 5 }, (_, i) => `<i class="${i < result!.stars ? 'on' : ''}">★</i>`).join('')}</div>
      <div class="result-badges">${result.newRecord ? `<span>♛ ${t('newRecord')}</span>` : ''}${result.newItem ? `<span>✦ ${t('newItem')}</span>` : ''}${result.newCollectionRecord ? `<span>◆ ${t('newCollectionRecord')}</span>` : ''}${result.qualityBps === 10000 ? `<span>✦ ${t('perfectForge')}</span>` : ''}${lastLevelsGained ? `<span>★ LEVEL ${save.progression.level}</span>` : ''}${result.maxCombo > 1 ? `<span>◆ PERFECT ×${result.maxCombo}</span>` : ''}</div>
      ${instance ? `<div class="item-code"><small>${t('itemId')}</small><b>${shortItemId(instance.id)}</b><span>+${lastXpGain} XP</span></div>` : ''}
      <div class="result-stats"><div><small>${t('reward')}</small><b>◈ +${result.reward}</b></div><div><small>${t('record')}</small><b>${result.score.toLocaleString(lang)}</b></div><div><small>${t('minQuality')}</small><b class="${passed ? 'pass' : 'fail'}">${passed ? '✓' : '×'} ${currentOrder.minQuality}%</b></div></div>
      <div class="result-actions"><button class="secondary" data-action="again" data-focus>${t('again')}</button><button class="primary" data-action="next" data-focus>${t('next')} <span>›</span></button></div>
      ${yandex.sdk?.adv && !adClaimed ? `<button class="rewarded" data-action="rewarded" data-focus>▶ ${t('claim2')} <small>+${result.reward} ◈</small></button>` : ''}
    </div>
  </section>`, 'result-screen');
  bindActions(); focusFirst();
}

function renderCollection(): void {
  cancelAnimationFrame(raf); yandex.gameplay(false); screen = 'collection';
  const collection = repo(); const catalog = collection.getCatalog(); const owned = collection.getOwnedWeapons();
  const summary = `<div class="collection-summary"><span><small>${t('rating')}</small><b>${collection.getCollectionRating().toLocaleString(lang)}</b></span><span><small>${t('averageQuality')}</small><b>${formatQuality(catalog.averageBestQualityBps)}</b></span><span><small>${t('perfectItems')}</small><b>${catalog.perfectCount}</b></span></div>`;
  let content = '';
  if (collectionMode === 'catalog') content = `<div class="collection-grid">${catalog.slots.map((slot) => { const rec = slot.best; const unlocked = save.progression.level >= material(slot.material).unlock; return `<article class="collection-item ${rec ? 'found' : ''} ${unlocked ? '' : 'material-locked'} ${rec?.qualityBps === 10000 ? 'perfect-item' : ''}" style="--metal:${material(slot.material).glow}">${weaponSvg(slot.material, slot.weaponType, !rec, rec ?? undefined)}<div><b>${rec ? itemName({ material: slot.material, weapon: slot.weaponType }) : '???'}</b><small>${rec ? `${t('best')} ${formatQuality(rec.qualityBps)} · ${t('crafted')} ${slot.count}` : unlocked ? t('locked') : `${t('untilMaterial')} ${t(slot.material)}`}</small></div>${rec ? `<span class="rarity-dot r${rarityForBps(rec.qualityBps)}"></span>` : ''}</article>`; }).join('')}</div>`;
  else {
    const sorted = [...owned].sort((a,b) => inventorySort === 'newest' ? b.forgedAt-a.forgedAt : inventorySort === 'material' ? materials.findIndex(m=>m.id===a.material)-materials.findIndex(m=>m.id===b.material) : inventorySort === 'weapon' ? weapons.findIndex(w=>w.id===a.weaponType)-weapons.findIndex(w=>w.id===b.weaponType) : b.qualityBps-a.qualityBps);
    content = `<div class="sort-row">${(['quality','newest','material','weapon'] as const).map((s) => `<button data-action="sort" data-id="${s}" data-focus class="${inventorySort===s?'active':''}">${t(`sort${s[0].toUpperCase()+s.slice(1)}` as TranslationKey)}</button>`).join('')}</div><div class="inventory-grid">${sorted.map((item) => { const own = collection.getOwnership(item.id)!; const best = catalog.slots.find((s) => s.material===item.material&&s.weaponType===item.weaponType)?.best?.id===item.id; return `<article class="inventory-item ${item.qualityBps===10000?'perfect-item':''}" style="--metal:${material(item.material).glow}">${weaponSvg(item.material,item.weaponType,false,item)}<div class="inventory-copy"><span>${rarityLabel(rarityForBps(item.qualityBps))}</span><h3>${itemName({material:item.material,weapon:item.weaponType})}</h3><b>${formatQuality(item.qualityBps)}</b><small>${shortItemId(item.id)}</small></div><div class="item-actions"><button data-action="lock-item" data-id="${item.id}" data-focus>${own.locked?'◆ '+t('unlock'):'◇ '+t('lock')}</button><button data-action="salvage" data-id="${item.id}" data-focus ${(best||own.locked||item.qualityBps===10000)?'disabled':''}>♨ ${t('salvage')}</button></div></article>`; }).join('')}</div>`;
  }
  app.innerHTML = frame(`<section class="page"><div class="page-head"><button class="back" data-action="home" data-focus>‹ ${t('back')}</button><div><p class="eyebrow">${catalog.unlockedCount} / 36</p><h1>${t('collection')}</h1></div><div class="collection-total"><b>${Math.round(catalog.unlockedCount / 36 * 100)}%</b></div></div>${summary}<div class="tab-row"><button data-action="collection-mode" data-id="catalog" data-focus class="${collectionMode==='catalog'?'active':''}">${t('catalog')}</button><button data-action="collection-mode" data-id="inventory" data-focus class="${collectionMode==='inventory'?'active':''}">${t('inventory')} <small>${owned.length}/140</small></button></div>${content}</section>`, 'page-screen'); bindActions(); focusFirst();
}

function rarityForBps(bps: number): number { return bps === 10000 ? 5 : bps >= 9800 ? 4 : bps >= 9000 ? 3 : bps >= 7000 ? 2 : bps >= 5000 ? 1 : 0; }

function renderUpgrades(): void {
  screen = 'upgrades'; const ids = ['furnace', 'hammer', 'anvil', 'showcase'] as const; const icons = ['♨', '⚒', '◆', '♛'];
  const cards = ids.map((id, i) => { const level = save.upgrades[id]; const cost = upgradeCosts[level]; return `<article class="upgrade-card"><div class="upgrade-icon">${icons[i]}</div><div class="upgrade-copy"><small>${t('level')} ${level} / 5</small><h2>${t(id)}</h2><p>${t(`${id}D` as TranslationKey)}</p><div class="level-pips">${Array.from({ length: 5 }, (_, n) => `<i class="${n < level ? 'on' : ''}"></i>`).join('')}</div></div><button data-action="buy" data-id="${id}" data-focus ${level >= 5 || save.coins < cost ? 'disabled' : ''}>${level >= 5 ? t('max') : `◈ ${cost}`}</button></article>`; }).join('');
  app.innerHTML = frame(`<section class="page narrow"><div class="page-head"><button class="back" data-action="home" data-focus>‹ ${t('back')}</button><div><p class="eyebrow">${t('nearest')}</p><h1>${t('upgrades')}</h1></div></div><div class="upgrade-grid">${cards}</div></section>`, 'page-screen'); bindActions(); focusFirst();
}

function renderMastery(): void {
  cancelAnimationFrame(raf); yandex.gameplay(false); screen = 'mastery'; const p = save.progression; const nextXp = xpForNextLevel(p.level);
  const cards = skillDefinitions.map((def) => { const level = p.skills[def.id]; const current = def.id === 'masters_eye' ? level : level * (def.id === 'second_wind' ? 4 : def.id === 'sense_of_rhythm' || def.id === 'craftsmanship' || def.id === 'experienced_smith' ? 3 : 2); return `<article class="skill-card"><div class="skill-glyph">${def.category==='precision'?'◈':def.category==='rhythm'?'⌁':def.category==='craft'?'⚒':'♛'}</div><div><small>${t('level')} ${level} / ${def.maxLevel}</small><h2>${t(def.nameKey as TranslationKey)}</h2><p>${t(def.descriptionKey as TranslationKey)}</p><b>+${current}%</b><div class="level-pips">${Array.from({length:def.maxLevel},(_,i)=>`<i class="${i<level?'on':''}"></i>`).join('')}</div></div><button data-action="skill" data-id="${def.id}" data-focus ${p.skillPoints<1||level>=def.maxLevel?'disabled':''}>${level>=def.maxLevel?t('max'):'✦ 1'}</button></article>`; }).join('');
  app.innerHTML = frame(`<section class="page narrow"><div class="page-head"><button class="back" data-action="home" data-focus>‹ ${t('back')}</button><div><p class="eyebrow">${t(smithTitleKey(p.level) as TranslationKey)}</p><h1>${t('mastery')}</h1></div></div><div class="mastery-hero"><div class="smith-avatar">⚒</div><div><small>${t('blacksmithLevel')}</small><b>${p.level}</b><span>${p.xp} / ${nextXp} XP</span><i><em style="width:${p.xp/nextXp*100}%"></em></i></div><strong>✦ ${p.skillPoints}<small>${t('skillPoints')}</small></strong></div><div class="skill-grid">${cards}</div><button class="reset-skills" data-action="reset-skills" data-focus ${Object.values(p.skills).every(v=>v===0)?'disabled':''}>↺ ${t('resetSkills')}</button></section>`, 'page-screen'); bindActions(); focusFirst();
}

async function renderLeaderboard(): Promise<void> {
  screen = 'leaderboard'; activeProfile = null;
  app.innerHTML = frame(`<section class="page narrow"><div class="page-head"><button class="back" data-action="home" data-focus>‹ ${t('back')}</button><div><p class="eyebrow">${leaderboardBoard}</p><h1>${t('topPlayers')}</h1></div></div><div class="tab-row"><button data-action="leader-tab" data-id="best_forge_score" data-focus class="${leaderboardBoard==='best_forge_score'?'active':''}">${t('masters')}</button><button data-action="leader-tab" data-id="forge_collection_rating" data-focus class="${leaderboardBoard==='forge_collection_rating'?'active':''}">${t('collectors')}</button></div><div class="leader-card loading-card"><span class="loader"></span>${t('loading')}</div></section>`, 'page-screen'); bindActions();
  loadedProfiles = await profileProvider.getProfiles(leaderboardBoard); if (screen !== 'leaderboard') return;
  const list = loadedProfiles.length ? loadedProfiles.map((profile, i) => `<li><span>#${profile.rank + 1}</span><i>${i < 3 ? ['♛', '◆', '✦'][i] : '●'}</i><div><b>${escapeHtml(profile.publicName)}</b><small>${profile.snapshot ? `${t('level')} ${profile.snapshot.blacksmithLevel} · ${t('collection')} ${profile.snapshot.unlockedCount}/36` : t('unavailable')}</small></div><strong>${profile.score.toLocaleString(lang)}</strong><button data-action="view-profile" data-id="${i}" data-focus ${profile.snapshot?'':'disabled'}>${t('viewCollection')}</button></li>`).join('') : `<div class="empty-state"><span>♛</span><b>${t('noEntries')}</b><p>${t('unavailable')}</p></div>`;
  const card = document.querySelector('.leader-card'); if (card) { card.classList.remove('loading-card'); card.innerHTML = `<div class="personal-best"><small>${leaderboardBoard==='best_forge_score'?t('record'):t('rating')}</small><b>${(leaderboardBoard==='best_forge_score'?save.bestScore:repo().getCollectionRating()).toLocaleString(lang)}</b></div><ol class="leader-list profile-list">${list}</ol>`; bindActions(); focusFirst(); }
}

function escapeHtml(text: string): string { const div = document.createElement('div'); div.textContent = text; return div.innerHTML; }

function renderPublicCollection(profile: PublicPlayerProfile): void {
  const snapshot = profile.snapshot; if (!snapshot) return; activeProfile = profile; screen = 'leaderboard';
  const showcase = snapshot.showcase.map((item, index) => `<button class="showcase-item ${item.qualityBps===10000?'perfect-item':''}" data-action="public-item" data-id="${index}" data-focus style="--metal:${material(item.material).glow}">${weaponSvg(item.material,item.weaponType,false,item)}<b>${itemName({material:item.material,weapon:item.weaponType})}</b><span>${formatQuality(item.qualityBps)}</span></button>`).join('');
  const grid = snapshot.catalogBestQualities.map((quality,index) => { const m=materials[Math.floor(index/weapons.length)], w=weapons[index%weapons.length]; return `<div class="public-slot ${quality?'open':''}" title="${itemName({material:m.id,weapon:w.id})}"><span>${w.icon}</span><b>${quality?formatQuality(quality):'—'}</b><small>${t(m.id)}</small></div>`; }).join('');
  app.innerHTML = frame(`<section class="page public-page"><div class="page-head"><button class="back" data-action="leaderboard" data-focus>‹ ${t('back')}</button><div><p class="eyebrow">${t('publicCollection')}</p><h1>${escapeHtml(profile.publicName)}</h1></div></div><div class="public-stats"><span><small>${t('blacksmithLevel')}</small><b>${snapshot.blacksmithLevel}</b></span><span><small>${t('rating')}</small><b>${snapshot.collectionRating.toLocaleString(lang)}</b></span><span><small>${t('discovered')}</small><b>${snapshot.unlockedCount}/36</b></span><span><small>${t('averageQuality')}</small><b>${formatQuality(snapshot.averageBestQualityBps)}</b></span><span><small>${t('perfectItems')}</small><b>${snapshot.perfectItemCount}</b></span></div><h2 class="section-label">${t('showcase')}</h2><div class="showcase-grid">${showcase}</div><h2 class="section-label">${t('collection')}</h2><div class="public-grid">${grid}</div></section>`, 'page-screen'); bindActions(); focusFirst();
}

function showPublicItem(profile: PublicPlayerProfile, index: number): void {
  const item = profile.snapshot?.showcase[index]; if (!item) return;
  app.insertAdjacentHTML('beforeend', `<div class="modal-backdrop" id="item-modal"><div class="modal item-modal" style="--metal:${material(item.material).glow}">${weaponSvg(item.material,item.weaponType,false,item)}<p class="eyebrow">${item.qualityBps===10000?t('perfectForge'):rarityLabel(rarityForBps(item.qualityBps))}</p><h2>${itemName({material:item.material,weapon:item.weaponType})}</h2><b class="detail-quality">${formatQuality(item.qualityBps)}</b><small>${t('forgedBy')}: ${escapeHtml(profile.publicName)}</small><small>${t('itemId')}: ${shortItemId(item.id)}</small><button class="primary" data-action="close-item" data-focus>${t('close')}</button></div></div>`); bindActions(); focusFirst();
}

function renderSettings(): void {
  screen = 'settings';
  app.innerHTML = frame(`<section class="page narrow"><div class="page-head"><button class="back" data-action="home" data-focus>‹ ${t('back')}</button><div><p class="eyebrow">FORGE OPTIONS</p><h1>${t('settings')}</h1></div></div><div class="settings-card"><button data-action="sound" data-focus><span>♪</span><div><b>${t('sound')}</b><small>Web Audio</small></div><i>${save.sound ? t('on') : t('off')}</i></button><button data-action="language" data-focus><span>文</span><div><b>${t('language')}</b><small>Русский / English</small></div><i>${lang.toUpperCase()}</i></button><button data-action="fullscreen" data-focus><span>⛶</span><div><b>${t('fullscreen')}</b><small>Browser API</small></div><i>›</i></button></div><div class="credits">FORGE: PERFECT STRIKE · v1.0.0<br>HTML5 · CANVAS-FREE VECTOR EDITION</div></section>`, 'page-screen'); bindActions(); focusFirst();
}

function renderPause(): void {
  if (screen !== 'forge') return; screen = 'pause'; platformPaused = true; cancelAnimationFrame(raf); yandex.gameplay(false); audio.setPaused(true);
  app.insertAdjacentHTML('beforeend', `<div class="modal-backdrop" id="modal"><div class="modal"><span class="modal-icon">Ⅱ</span><h2>${t('pause')}</h2><button class="primary" data-action="resume" data-focus>${t('resume')}</button><button class="secondary" data-action="home" data-focus>${t('menu')}</button></div></div>`); bindActions(); focusFirst();
}

function resumeForge(): void {
  document.querySelector('#modal')?.remove(); screen = 'forge'; platformPaused = false; audio.setPaused(false); yandex.gameplay(true); lastFrame = performance.now(); raf = requestAnimationFrame(tick);
}

function showExitDialog(): void {
  if (document.querySelector('#exit-modal')) return;
  app.insertAdjacentHTML('beforeend', `<div class="modal-backdrop" id="exit-modal"><div class="modal"><span class="modal-icon">↗</span><h2>${t('exitQuestion')}</h2><button class="danger-button" data-action="exit" data-focus>${t('exit')}</button><button class="secondary" data-action="cancel-exit" data-focus>${t('cancel')}</button></div></div>`); bindActions(); focusFirst();
}

function goBack(): void { if (document.querySelector('#item-modal')) { document.querySelector('#item-modal')?.remove(); focusFirst(); } else if (screen === 'forge') renderPause(); else if (screen === 'pause') resumeForge(); else if (screen === 'menu') showExitDialog(); else if (screen === 'leaderboard' && activeProfile) void renderLeaderboard(); else renderMenu(); }

function bindActions(): void {
  renderWeaponCanvases();
  document.querySelectorAll<HTMLElement>('[data-action]').forEach((element) => {
    element.onclick = (event) => { event.stopPropagation(); handleAction(element.dataset.action ?? '', element.dataset.id); };
  });
}

function handleAction(action: string, id?: string): void {
  void audio.unlock();
  switch (action) {
    case 'home': if (screen === 'pause') { platformPaused = false; audio.setPaused(false); } renderMenu(); break;
    case 'play': startForge(orderFor(save.completedOrders, save.progression.level)); break;
    case 'daily': startForge(dailyOrder(isoDate())); break;
    case 'strike': strike(); break;
    case 'pause': renderPause(); break;
    case 'resume': resumeForge(); break;
    case 'again': startForge(currentOrder); break;
    case 'next': maybeInterstitial(() => startForge(orderFor(save.completedOrders, save.progression.level))); break;
    case 'collection': renderCollection(); break;
    case 'collection-mode': collectionMode = id === 'inventory' ? 'inventory' : 'catalog'; renderCollection(); break;
    case 'sort': if (id === 'quality' || id === 'newest' || id === 'material' || id === 'weapon') inventorySort = id; renderCollection(); break;
    case 'lock-item': if (id) { repo().toggleLock(id); saveManager.schedule(); renderCollection(); } break;
    case 'salvage': if (id && repo().removeWeapon(id)) { save.coins += 12; saveManager.schedule(); audio.coins(); renderCollection(); } break;
    case 'mastery': renderMastery(); break;
    case 'skill': if (id && new ProgressionService(save.progression).upgradeSkill(id as BlacksmithSkillId)) { saveManager.schedule(); audio.unlockItem(); renderMastery(); } break;
    case 'reset-skills': new ProgressionService(save.progression).resetSkills(); saveManager.schedule(); renderMastery(); break;
    case 'upgrades': renderUpgrades(); break;
    case 'leaderboard': void renderLeaderboard(); break;
    case 'leader-tab': if (id === 'best_forge_score' || id === 'forge_collection_rating') { leaderboardBoard = id; void renderLeaderboard(); } break;
    case 'view-profile': if (id) { const profile = loadedProfiles[Number(id)]; if (profile) renderPublicCollection(profile); } break;
    case 'public-item': if (id && activeProfile) showPublicItem(activeProfile, Number(id)); break;
    case 'close-item': document.querySelector('#item-modal')?.remove(); focusFirst(); break;
    case 'settings': renderSettings(); break;
    case 'buy': if (id) buyUpgrade(id as keyof typeof save.upgrades); break;
    case 'sound': save.sound = !save.sound; audio.enabled = save.sound; saveManager.schedule(); renderSettings(); break;
    case 'language': lang = lang === 'ru' ? 'en' : 'ru'; save.languageOverride = lang; document.documentElement.lang = lang; saveManager.schedule(); renderSettings(); break;
    case 'fullscreen': { const request = document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.(); if (request) void request.catch(() => undefined); break; }
    case 'rewarded': claimRewarded(); break;
    case 'exit': yandex.exit(); document.querySelector('#exit-modal')?.remove(); break;
    case 'cancel-exit': document.querySelector('#exit-modal')?.remove(); focusFirst(); break;
  }
}

function buyUpgrade(id: keyof typeof save.upgrades): void {
  const level = save.upgrades[id]; const cost = upgradeCosts[level]; if (level >= 5 || save.coins < cost) return;
  save.coins -= cost; save.upgrades[id]++; audio.coins(); saveManager.schedule(); renderUpgrades();
}

function maybeInterstitial(next: () => void): void {
  if (save.completedOrders > 0 && save.completedOrders % 4 === 0 && yandex.sdk?.adv) yandex.showInterstitial({ pause: () => { yandex.gameplay(false); audio.setPaused(true); }, resume: () => { audio.setPaused(false); next(); } }); else next();
}

function claimRewarded(): void {
  if (!result || adClaimed) return; const amount = result.reward;
  const available = yandex.showRewarded({ pause: () => { yandex.gameplay(false); audio.setPaused(true); }, reward: () => { if (!adClaimed) { adClaimed = true; save.coins += amount; saveManager.schedule(); audio.coins(); } }, close: () => { audio.setPaused(false); renderResult(); } });
  if (!available) toast(t('adUnavailable'));
}

function toast(message: string): void {
  const el = document.querySelector('#toast'); if (!el) return; el.textContent = message; el.classList.add('show'); window.clearTimeout(toastTimer); toastTimer = window.setTimeout(() => el.classList.remove('show'), 1800);
}

function focusFirst(): void { window.setTimeout(() => document.querySelector<HTMLElement>('[data-focus]:not([disabled])')?.focus({ preventScroll: true }), 0); }

function navigateFocus(key: string): void {
  const items = [...document.querySelectorAll<HTMLElement>('[data-focus]:not([disabled])')].filter((el) => el.offsetParent !== null); if (!items.length) return;
  const current = document.activeElement as HTMLElement; let index = Math.max(0, items.indexOf(current));
  const cols = 1;
  if (key === 'ArrowRight') index++; else if (key === 'ArrowLeft') index--; else if (key === 'ArrowDown') index += cols; else index -= cols;
  items[Math.max(0, Math.min(items.length - 1, index))]?.focus();
}

document.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  const strikeKeys = ['Space', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
  if (screen === 'forge' && strikeKeys.includes(event.code)) { event.preventDefault(); strike(); return; }
  if (event.code === 'Escape' || event.code === 'Backspace' || event.key === 'GoBack') { event.preventDefault(); goBack(); return; }
  if (event.code === 'Enter' && document.activeElement instanceof HTMLElement && document.activeElement.matches('[data-focus]')) { event.preventDefault(); document.activeElement.click(); return; }
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.code)) { event.preventDefault(); navigateFocus(event.code); }
});

document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'forge') renderPause(); });
window.addEventListener('pagehide', () => void saveManager.flush());

async function boot(): Promise<void> {
  audio.enabled = save.sound;
  const devMode = Boolean((import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV);
  if (devMode && new URLSearchParams(location.search).has('lab')) { screen = 'lab'; mountWeaponLaboratory(app); document.querySelector('#loading')?.remove(); return; }
  await yandex.init();
  lang = save.languageOverride ?? yandex.lang ?? lang; document.documentElement.lang = lang;
  if (yandex.player) { const cloud = await yandex.getCloudSave(); if (cloud) save = saveManager.mergeCloud(cloud); saveManager.setCloudHandler((data, flush) => yandex.setCloudSave(data, flush)); }
  yandex.onPlatformPause = () => { platformPaused = true; audio.setPaused(true); if (screen === 'forge') renderPause(); };
  yandex.onPlatformResume = () => { platformPaused = false; if (screen === 'forge') { audio.setPaused(false); lastFrame = performance.now(); raf = requestAnimationFrame(tick); } };
  yandex.onHistoryBack = goBack;
  if (yandex.isTV) document.documentElement.classList.add('tv');
  renderMenu(); document.querySelector('#loading')?.remove(); yandex.ready();
}

void boot();
