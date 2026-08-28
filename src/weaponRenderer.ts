import { materials } from './config';
import type { MaterialId, WeaponDNA, WeaponId } from './types';
import { normalizeWeaponDNA } from './weaponSystem';

export interface WeaponRenderSpec {
  weaponType: WeaponId;
  material: MaterialId;
  seed: number;
  qualityBps: number;
  dna?: WeaponDNA;
  silhouette?: boolean;
  roughness?: number;
  rotation?: number;
}

type Ctx = CanvasRenderingContext2D;
type Palette = { metal: CanvasGradient | string; edge: string; dark: string; wood: CanvasGradient | string; accent: string };

const viewW = 240;
const viewH = 340;
const n = (v: number) => v / 1000;
const err = (dna: WeaponDNA, index: number, scale: number) => (dna.e[index % dna.e.length] ?? 0) / 220 * scale;

function path(draw: (p: Path2D) => void): Path2D { const p = new Path2D(); draw(p); return p; }
function palette(ctx: Ctx, material: MaterialId, silhouette: boolean): Palette {
  if (silhouette) return { metal: '#050505', edge: '#050505', dark: '#050505', wood: '#050505', accent: '#050505' };
  const m = materials.find((entry) => entry.id === material) ?? materials[0];
  const metal = ctx.createLinearGradient(40, 40, 205, 280); metal.addColorStop(0, '#fff8da'); metal.addColorStop(.16, m.colors[0]); metal.addColorStop(.55, m.colors[1]); metal.addColorStop(.78, m.colors[0]); metal.addColorStop(1, '#30261f');
  const wood = ctx.createLinearGradient(90, 80, 155, 320); wood.addColorStop(0, '#a96c36'); wood.addColorStop(.45, '#6e3d20'); wood.addColorStop(1, '#382116');
  return { metal, edge: '#f9edc7', dark: '#302b2a', wood, accent: m.glow };
}

function fill(ctx: Ctx, shape: Path2D, value: CanvasGradient | string, stroke: string, width = 2, rule?: CanvasFillRule): void {
  ctx.fillStyle = value; ctx.fill(shape, rule); ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.stroke(shape);
}
function line(ctx: Ctx, shape: Path2D, color: string, width = 1.5): void { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.stroke(shape); }

export function renderWeapon(canvas: HTMLCanvasElement, input: WeaponRenderSpec): void {
  const rect = canvas.getBoundingClientRect();
  const cssW = Math.max(80, rect.width || Number(canvas.dataset.width) || 240);
  const cssH = Math.max(100, rect.height || Number(canvas.dataset.height) || 340);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  ctx.setTransform(canvas.width / viewW, 0, 0, canvas.height / viewH, 0, 0);
  ctx.clearRect(0, 0, viewW, viewH);
  ctx.save(); ctx.translate(viewW / 2, viewH / 2); ctx.rotate((input.rotation ?? 0) * Math.PI / 180); ctx.translate(-viewW / 2, -viewH / 2);
  const dna = normalizeWeaponDNA(input.weaponType, input.seed, input.qualityBps, input.dna);
  const pal = palette(ctx, input.material, Boolean(input.silhouette));
  if (!input.silhouette) { ctx.shadowColor = pal.accent; ctx.shadowBlur = 9; }
  const renderers: Record<WeaponId, (ctx: Ctx, dna: WeaponDNA, pal: Palette, silhouette: boolean) => void> = { sword, axe, dagger, hammer, spear, shield };
  renderers[input.weaponType](ctx, dna, pal, Boolean(input.silhouette));
  ctx.restore();
}

function sword(ctx: Ctx, dna: WeaponDNA, pal: Palette, silhouette: boolean): void {
  const a = dna.a, length = 145 + n(dna.p[0]) * 62, half = 10 + n(dna.p[1]) * 20;
  const guardY = 240, top = guardY - length, tipLean = err(dna, 0, 4), leftWave = err(dna, 1, 3), rightWave = err(dna, 2, 3);
  const blade = path((p) => { p.moveTo(120 + tipLean, top); p.bezierCurveTo(120 - half * .45, top + 17, 120 - half - leftWave, guardY - 66, 120 - half * .82 - leftWave, guardY - 17); p.lineTo(120 - half * .68, guardY); p.lineTo(120 + half * .68, guardY); p.lineTo(120 + half * .82 + rightWave, guardY - 17); p.bezierCurveTo(120 + half + rightWave, guardY - 65, 120 + half * .45, top + 17, 120 + tipLean, top); p.closePath(); });
  fill(ctx, blade, pal.metal, pal.dark, 2);
  if (!silhouette) {
    const fuller = path((p) => { p.moveTo(120 + tipLean, top + 15); p.bezierCurveTo(118, top + 58, 116 + leftWave * .2, guardY - 35, 120, guardY - 18); p.bezierCurveTo(124, guardY - 35, 122, top + 58, 120 + tipLean, top + 15); });
    line(ctx, fuller, pal.edge, 1.2);
  }
  const guardWidth = a === 1 ? 72 : a === 2 ? 62 : 68;
  const guard = path((p) => { p.moveTo(120 - guardWidth, guardY - 2); p.bezierCurveTo(88, guardY - 10, 76, guardY + 1 + err(dna, 3, 3), 58, guardY + 8); p.bezierCurveTo(80, guardY + 5, 96, guardY + 5, 108, guardY + 7); p.lineTo(132, guardY + 7); p.bezierCurveTo(145, guardY + 5, 162, guardY + 5, 182, guardY + 8); p.bezierCurveTo(164, guardY + 1, 151, guardY - 10, 120 + guardWidth, guardY - 2); p.closePath(); });
  fill(ctx, guard, pal.metal, pal.dark, 2);
  gripAndPommel(ctx, dna, pal, guardY + 5, a === 2 ? 62 : 54, silhouette);
}

function gripAndPommel(ctx: Ctx, dna: WeaponDNA, pal: Palette, y: number, length: number, silhouette: boolean): void {
  const grip = path((p) => { p.moveTo(108, y); p.bezierCurveTo(106, y + 18, 109 + err(dna, 4, 2), y + length - 8, 111, y + length); p.lineTo(129, y + length); p.bezierCurveTo(132, y + 30, 133, y + 15, 132, y); p.closePath(); });
  fill(ctx, grip, pal.wood, pal.dark, 2);
  if (!silhouette) for (let band = 1; band < 5; band++) line(ctx, path((p) => { p.moveTo(109, y + band * length / 5); p.lineTo(131, y + band * length / 5 - 5); }), '#c58a4d', 2);
  const pommel = path((p) => { const py = y + length; p.moveTo(108, py); p.bezierCurveTo(99, py + 6, 100, py + 17, 120, py + 22); p.bezierCurveTo(140, py + 17, 141, py + 6, 132, py); p.closePath(); });
  fill(ctx, pommel, pal.metal, pal.dark, 2);
}

function dagger(ctx: Ctx, dna: WeaponDNA, pal: Palette, silhouette: boolean): void {
  const a = dna.a, guardY = 214, top = 56 + (1 - n(dna.p[0])) * 25, half = 9 + n(dna.p[1]) * 17;
  const leaf = a === 1 ? 7 : 0;
  const blade = path((p) => { p.moveTo(120 + err(dna, 0, 4), top); p.bezierCurveTo(120 - half - leaf, top + 38, 120 - half - leaf + err(dna, 1, 3), guardY - 58, 120 - half * .62, guardY); p.lineTo(120 + half * .62, guardY); p.bezierCurveTo(120 + half + leaf + err(dna, 2, 3), guardY - 58, 120 + half + leaf, top + 38, 120 + err(dna, 0, 4), top); p.closePath(); });
  fill(ctx, blade, pal.metal, pal.dark, 2);
  if (!silhouette) line(ctx, path((p) => { p.moveTo(120, top + 12); p.lineTo(120, guardY - 7); }), pal.edge, 1.3);
  const guard = path((p) => { const gw = a === 2 ? 45 : 58; p.moveTo(120 - gw, guardY - 2); p.bezierCurveTo(80, guardY - 7, 76, guardY + 7, 66, guardY + 12); p.bezierCurveTo(91, guardY + 7, 103, guardY + 7, 110, guardY + 6); p.lineTo(130, guardY + 6); p.bezierCurveTo(139, guardY + 7, 151, guardY + 7, 174, guardY + 12); p.bezierCurveTo(164, guardY + 7, 160, guardY - 7, 120 + gw, guardY - 2); p.closePath(); });
  fill(ctx, guard, pal.metal, pal.dark, 2);
  gripAndPommel(ctx, dna, pal, guardY + 4, a === 2 ? 70 : 62, silhouette);
}

function axe(ctx: Ctx, dna: WeaponDNA, pal: Palette, silhouette: boolean): void {
  const a = dna.a, handleTop = 88, handleBottom = 315;
  const handle = path((p) => { p.moveTo(111, handleTop - 4); p.bezierCurveTo(112 + err(dna, 4, 3), 155, 103, 245, 96, handleBottom); p.bezierCurveTo(105, 325, 119, 324, 124, handleBottom - 2); p.bezierCurveTo(122, 238, 130, 154, 129, handleTop - 4); p.closePath(); });
  fill(ctx, handle, pal.wood, pal.dark, 2);
  const broad = (n(dna.p[1]) - .45) * 42 + (a === 1 ? 19 : a === 0 ? 10 : 0), beard = a === 0 ? 42 : a === 1 ? 22 : 12;
  const head = path((p) => {
    p.moveTo(112, 70); p.bezierCurveTo(88, 68, 62, 58, 37 - broad * .35, 67 + err(dna, 0, 4));
    p.bezierCurveTo(27 - broad * .5, 90, 25 - broad * .55, 123 + beard, 38, 150 + beard * .55);
    p.bezierCurveTo(62, 133 + beard, 81, 121, 100, 111); p.bezierCurveTo(110, 106, 115, 106, 121, 108);
    p.lineTo(168, 101); p.bezierCurveTo(179, 96, 180, 77, 168, 71); p.lineTo(135, 68); p.closePath();
  });
  fill(ctx, head, pal.metal, pal.dark, 2);
  if (!silhouette) {
    line(ctx, path((p) => { p.moveTo(38 - broad * .3, 71); p.bezierCurveTo(29, 95, 28, 123 + beard, 40, 147 + beard * .5); }), pal.edge, 3);
    const eye = path((p) => { p.ellipse(121, 88, 9, 15, 0, 0, Math.PI * 2); }); fill(ctx, eye, pal.wood, '#d8bd8f', 1);
  }
}

function hammer(ctx: Ctx, dna: WeaponDNA, pal: Palette, silhouette: boolean): void {
  const a = dna.a, y = 92;
  const handle = path((p) => { p.moveTo(111, y - 8); p.bezierCurveTo(111, 155, 105 + err(dna, 4, 3), 250, 101, 316); p.bezierCurveTo(108, 327, 126, 326, 133, 315); p.bezierCurveTo(128, 248, 131, 154, 129, y - 8); p.closePath(); });
  fill(ctx, handle, pal.wood, pal.dark, 2);
  const peenEnd = a === 2 ? 176 : 206, faceX = 43 - n(dna.p[1]) * 23;
  const head = path((p) => {
    p.moveTo(faceX, y - 28); p.lineTo(faceX, y + 28); p.bezierCurveTo(45, y + 34, 60, y + 30, 72, y + 22);
    p.lineTo(105, y + 19); p.bezierCurveTo(116, y + 25, 132, y + 24, 143, y + 16);
    if (a === 0) { p.bezierCurveTo(167, y + 13, peenEnd - 9, y + 7, peenEnd, y + 2); p.lineTo(peenEnd, y - 5); p.bezierCurveTo(182, y - 12, 164, y - 17, 143, y - 19); }
    else if (a === 1) { p.lineTo(peenEnd, y + 8); p.lineTo(peenEnd, y - 8); p.lineTo(143, y - 18); }
    else { p.lineTo(peenEnd, y + 20); p.lineTo(peenEnd, y - 20); p.lineTo(143, y - 18); }
    p.bezierCurveTo(132, y - 25, 116, y - 25, 105, y - 19); p.lineTo(72, y - 22); p.bezierCurveTo(60, y - 30, 45, y - 34, faceX, y - 28); p.closePath();
  });
  fill(ctx, head, pal.metal, pal.dark, 2);
  const face = path((p) => { p.moveTo(faceX, y - 28); p.bezierCurveTo(faceX - 11, y - 23, faceX - 11, y + 23, faceX, y + 28); }); line(ctx, face, silhouette ? pal.dark : pal.edge, 4);
  if (!silhouette) {
    const eye = path((p) => { p.ellipse(119, y, 9, 15, 0, 0, Math.PI * 2); }); fill(ctx, eye, pal.wood, '#dcc59e', 1.5);
    line(ctx, path((p) => { p.moveTo(72, y - 22); p.lineTo(72, y + 22); }), '#6b5e55', 1.3);
  }
}

function spear(ctx: Ctx, dna: WeaponDNA, pal: Palette, silhouette: boolean): void {
  const a = dna.a, socketY = 174, shaftTop = 165;
  const shaft = path((p) => { p.moveTo(111, shaftTop); p.bezierCurveTo(109, 218, 106, 278, 106, 330); p.lineTo(132, 330); p.bezierCurveTo(132, 276, 130, 220, 129, shaftTop); p.closePath(); });
  fill(ctx, shaft, pal.wood, pal.dark, 2);
  const wing = a === 2 ? 14 : 0, wide = 12 + n(dna.p[1]) * 35 + (a === 2 ? 4 : 0);
  const head = path((p) => { p.moveTo(120 + err(dna, 0, 3), 22); p.bezierCurveTo(101, 52, 92 - wide * .15, 89, 86 - wing, 125); p.bezierCurveTo(95, 126 + wing, 99, 137, 105, 149); p.lineTo(104, socketY); p.lineTo(136, socketY); p.lineTo(135, 149); p.bezierCurveTo(141, 137, 145, 126 + wing, 154 + wing, 125); p.bezierCurveTo(148 + wide * .15, 89, 139, 52, 120 + err(dna, 0, 3), 22); p.closePath(); });
  fill(ctx, head, pal.metal, pal.dark, 2);
  if (!silhouette) {
    line(ctx, path((p) => { p.moveTo(120, 32); p.lineTo(120, 145); }), pal.edge, 1.6);
    line(ctx, path((p) => { p.moveTo(105, 149); p.bezierCurveTo(114, 143, 126, 143, 135, 149); }), '#665b52', 1.2);
  }
}

function shield(ctx: Ctx, dna: WeaponDNA, pal: Palette, silhouette: boolean): void {
  const a = dna.a, cx = 120, top = a === 2 ? 30 : 48, bottom = a === 2 ? 318 : a === 0 ? 300 : 284;
  const wide = 38 + n(dna.p[1]) * 56 + (a === 1 ? 4 : a === 2 ? -5 : 0);
  if (!silhouette) {
    const grip = path((p) => { p.roundRect(111, 108, 18, 118, 8); }); fill(ctx, grip, pal.wood, pal.dark, 3);
  }
  const body = path((p) => {
    p.moveTo(cx, top + err(dna, 0, 3));
    if (a === 1) { p.bezierCurveTo(cx - wide, top, cx - wide - 8, 112, cx - wide, 166); p.bezierCurveTo(cx - wide + 2, 239, 78, bottom, cx, bottom); p.bezierCurveTo(162, bottom, cx + wide - 2, 239, cx + wide, 166); p.bezierCurveTo(cx + wide + 8, 112, cx + wide, top, cx, top); }
    else { p.bezierCurveTo(77, top - 3, cx - wide, 64, cx - wide, 112); p.bezierCurveTo(cx - wide + 2, 205, 80 + err(dna, 1, 5), 269, cx, bottom); p.bezierCurveTo(160 + err(dna, 2, 5), 269, cx + wide - 2, 205, cx + wide, 112); p.bezierCurveTo(cx + wide, 64, 163, top - 3, cx, top); }
    p.closePath();
  });
  fill(ctx, body, pal.metal, pal.dark, 3);
  if (!silhouette) {
    line(ctx, path((p) => { const inset = 12; p.moveTo(cx, top + inset); p.bezierCurveTo(cx - wide + inset, top + inset, cx - wide + inset, 190, cx, bottom - 16); p.bezierCurveTo(cx + wide - inset, 190, cx + wide - inset, top + inset, cx, top + inset); }), pal.edge, 2);
  }
  const boss = path((p) => { p.ellipse(cx, 157, 30, 35, 0, 0, Math.PI * 2); }); fill(ctx, boss, pal.metal, pal.dark, 2);
}

const renderRegistry = new Map<string, WeaponRenderSpec>();
let renderCounter = 0;
export function weaponCanvas(spec: WeaponRenderSpec, className = ''): string {
  const key = `weapon-canvas-${++renderCounter}`;
  renderRegistry.set(key, spec);
  return `<canvas class="weapon-canvas ${className}" data-weapon-key="${key}" role="img" aria-label="${spec.material} ${spec.weaponType}"></canvas>`;
}
export function renderWeaponCanvases(root: ParentNode = document): void {
  root.querySelectorAll<HTMLCanvasElement>('canvas[data-weapon-key]').forEach((canvas) => { const spec = renderRegistry.get(canvas.dataset.weaponKey ?? ''); if (spec) renderWeapon(canvas, spec); });
}
export function clearWeaponRenderRegistry(): void { renderRegistry.clear(); }
