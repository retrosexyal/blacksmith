import { materials, weapons } from './config';
import type { MaterialId, WeaponId } from './types';
import { renderWeapon } from './weaponRenderer';
import { createWeaponDNA, WEAPON_BLUEPRINTS } from './weaponSystem';

const parameterNames = ['Length', 'Primary width', 'Taper', 'Profile curve', 'Handle ratio', 'Asymmetry', 'Detail', 'Secondary mass'];

export function mountWeaponLaboratory(root: HTMLElement): void {
  let weaponType: WeaponId = 'sword';
  let material: MaterialId = 'steel';
  let archetype = 0;
  let seed = 73421;
  let quality = 8500;
  let count = 24;
  let silhouette = false;
  let overrides: number[] | undefined;

  const renderShell = () => {
    const blueprint = WEAPON_BLUEPRINTS[weaponType];
    const active = blueprint.archetypes[archetype] ?? blueprint.archetypes[0];
    root.innerHTML = `<main class="weapon-lab">
      <header><div><p>DEV TOOL · PROCEDURAL FORGING V2</p><h1>Weapon Laboratory</h1><span>${blueprint.anatomy.join(' → ')}</span></div><div class="lab-constraints"><b>Recognizability constraints</b>${blueprint.recognizability.map((x) => `<span>✓ ${x}</span>`).join('')}</div></header>
      <section class="lab-controls">
        <label>Weapon<select id="lab-type">${weapons.map((w) => `<option value="${w.id}" ${w.id === weaponType ? 'selected' : ''}>${w.id}</option>`).join('')}</select></label>
        <label>Archetype<select id="lab-archetype">${blueprint.archetypes.map((a, i) => `<option value="${i}" ${i === archetype ? 'selected' : ''}>${a.name}</option>`).join('')}</select></label>
        <label>Material<select id="lab-material">${materials.map((m) => `<option value="${m.id}" ${m.id === material ? 'selected' : ''}>${m.id}</option>`).join('')}</select></label>
        <label>Base seed<input id="lab-seed" type="number" min="0" max="4294967295" value="${seed}"></label>
        <label>Quality <output>${(quality / 100).toFixed(2)}%</output><input id="lab-quality" type="range" min="1500" max="10000" step="50" value="${quality}"></label>
        <label>Grid <output>${count}</output><input id="lab-count" type="range" min="20" max="50" step="1" value="${count}"></label>
        <label class="lab-check"><input id="lab-silhouette" type="checkbox" ${silhouette ? 'checked' : ''}><span>Black silhouette test</span></label>
        <button id="lab-randomize">New seed batch</button><button id="lab-auto" class="secondary">Reset parameters to seeded</button>
      </section>
      <details class="lab-dna" open><summary>WeaponDNA parameters · ${active.id}</summary><div>${active.parameters.map((range, i) => {
        const auto = createWeaponDNA(weaponType, seed, quality, archetype).p[i]; const value = overrides?.[i] ?? auto;
        return `<label>${parameterNames[i]} <output>${value}</output><input data-param="${i}" type="range" min="${range.min}" max="${range.max}" value="${value}"></label>`;
      }).join('')}</div></details>
      <section class="lab-grid">${Array.from({ length: count }, (_, i) => `<article><canvas data-lab-index="${i}"></canvas><span>seed ${seed + i} · q${Math.max(1500, Math.min(10000, quality + ((i % 5) - 2) * 700))}</span></article>`).join('')}</section>
    </main>`;
    paint(); bind();
  };

  const paint = () => root.querySelectorAll<HTMLCanvasElement>('canvas[data-lab-index]').forEach((canvas) => {
    const i = Number(canvas.dataset.labIndex); const itemSeed = (seed + i) >>> 0; const itemQuality = Math.max(1500, Math.min(10000, quality + ((i % 5) - 2) * 700));
    const dna = createWeaponDNA(weaponType, itemSeed, itemQuality, archetype, overrides);
    renderWeapon(canvas, { weaponType, material, seed: itemSeed, qualityBps: itemQuality, dna, silhouette });
  });

  const bind = () => {
    const on = <T extends HTMLElement>(selector: string, event: string, fn: (el: T) => void) => { const el = root.querySelector<T>(selector); el?.addEventListener(event, () => fn(el)); };
    on<HTMLSelectElement>('#lab-type', 'change', (el) => { weaponType = el.value as WeaponId; archetype = 0; overrides = undefined; renderShell(); });
    on<HTMLSelectElement>('#lab-archetype', 'change', (el) => { archetype = Number(el.value); overrides = undefined; renderShell(); });
    on<HTMLSelectElement>('#lab-material', 'change', (el) => { material = el.value as MaterialId; renderShell(); });
    on<HTMLInputElement>('#lab-seed', 'change', (el) => { seed = Number(el.value) >>> 0; overrides = undefined; renderShell(); });
    on<HTMLInputElement>('#lab-quality', 'input', (el) => { quality = Number(el.value); renderShell(); });
    on<HTMLInputElement>('#lab-count', 'input', (el) => { count = Number(el.value); renderShell(); });
    on<HTMLInputElement>('#lab-silhouette', 'change', (el) => { silhouette = el.checked; renderShell(); });
    on<HTMLButtonElement>('#lab-randomize', 'click', () => { seed = (seed + 0x9e3779b9) >>> 0; overrides = undefined; renderShell(); });
    on<HTMLButtonElement>('#lab-auto', 'click', () => { overrides = undefined; renderShell(); });
    root.querySelectorAll<HTMLInputElement>('[data-param]').forEach((el) => el.addEventListener('input', () => {
      overrides ??= createWeaponDNA(weaponType, seed, quality, archetype).p;
      overrides[Number(el.dataset.param)] = Number(el.value); renderShell();
    }));
  };

  renderShell();
}
