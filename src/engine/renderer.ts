/**
 * 전투 렌더러 — Canvas 2D 벡터 렌더링 (외부 이미지 없음)
 *
 * 성능 원칙
 * - 정적 배경(맵 면·등고선·장애물)은 미션당 한 번 오프스크린에 그려 캐시한다.
 * - 글로우/그라데이션은 스프라이트로 캐시하고 'lighter' 합성으로 겹친다. shadowBlur/filter 미사용.
 * - 색 문자열 파싱 결과와 레일 Path2D 도 캐시. 프레임 중 객체 할당을 최소화한다.
 */
import { masteredMechanic } from '../data/mastery';
import type {
  ActiveEffectState, BattleState, Camera, MechanicState, HullShape, MapPointDef, MissionDef, ParticleState,
  PointState, ProjectileState, RenderOverlay, RenderTheme, UnitDef, UnitState, Vec2, Viewport, VectorVisual,
} from './types';
import { commanderById, unitById } from '../data/registry';
import { morphOf, underHud } from './types';
import { morphPose, MUTANT_TINT } from './morph';
/** 변이체 색 (3D 와 같은 진분홍) */
const MUTANT_2D = '#e04aae';
import type { Biome } from './types';

/** 절전(2D) 지도 바탕색: [바탕, 등고선, 장애물] — 3D 지형과 같은 느낌이 나게 어둡게 */
const MAP2D: Record<Biome, [string, string, string]> = {
  dust: ['#1d1b15', '#2c2a24', '#25231d'], steppe: ['#1f1d16', '#2f2c23', '#27251d'], canyon: ['#211912', '#33271d', '#2a2017'],
  hive: ['#1e171c', '#2e2229', '#261c22'], shadow: ['#16171d', '#23252e', '#1c1d25'], ash: ['#1b1b1b', '#2b2b2b', '#232323'],
  crystal: ['#181a24', '#262a3a', '#1f2230'], ice: ['#1a2029', '#2a3442', '#222a36'], jungle: ['#141c16', '#203024', '#1a261d'], volcano: ['#1c1412', '#33201a', '#261a17'],
};

const TAU = Math.PI * 2;

/* ───────────────────────── 색 유틸 (캐시) ───────────────────────── */

interface ColorSet { r: number; g: number; b: number; dark: string; light: string }
const colorCache = new Map<string, ColorSet>();

function parseHex(c: string): [number, number, number] {
  if (c[0] === '#') {
    if (c.length === 7) return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
    if (c.length === 4) return [parseInt(c[1] + c[1], 16), parseInt(c[2] + c[2], 16), parseInt(c[3] + c[3], 16)];
  }
  const m = /rgb\((\d+),(\d+),(\d+)\)/.exec(c);
  if (m) return [+m[1], +m[2], +m[3]];
  return [200, 200, 200];
}

function colors(c: string): ColorSet {
  let s = colorCache.get(c);
  if (!s) {
    const [r, g, b] = parseHex(c);
    s = {
      r, g, b,
      dark: `rgb(${Math.round(r * 0.3 + 8)},${Math.round(g * 0.3 + 10)},${Math.round(b * 0.3 + 14)})`,
      light: `rgb(${Math.round(r + (255 - r) * 0.45)},${Math.round(g + (255 - g) * 0.45)},${Math.round(b + (255 - b) * 0.45)})`,
    };
    colorCache.set(c, s);
  }
  return s;
}

/* ───────────────────────── 글로우 스프라이트 ───────────────────────── */

const glowCache = new Map<string, HTMLCanvasElement>();

/** 색별 부드러운 원형 글로우(64px). 중심 불투명 → 가장자리 투명 */
function glow(color: string): HTMLCanvasElement {
  let cv = glowCache.get(color);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d')!;
    const c = colors(color);
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, `rgba(255,255,255,0.95)`);
    grad.addColorStop(0.18, `rgba(${c.r},${c.g},${c.b},0.75)`);
    grad.addColorStop(0.55, `rgba(${c.r},${c.g},${c.b},0.22)`);
    grad.addColorStop(1, `rgba(${c.r},${c.g},${c.b},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    glowCache.set(color, cv);
  }
  return cv;
}

/* ───────────── 그래픽 품질 · GPU 빛 층 (0.13.0) ───────────── */

/**
 * gpu: 빛 번짐·불꽃을 여기서 그리지 않고 lightQueue 에 화면 좌표로 모아 둔다 → PixiJS 빛 층(render/lightLayer.ts)이 그린다.
 * scorch: 큰 폭발 자리에 그을음 자국을 남긴다. shadows: 유닛 그림자.
 */
export const renderOpts = { gpu: false, scorch: true, shadows: true };

export interface LightItem { kind: 0 | 1; x: number; y: number; r: number; x2: number; y2: number; color: string; alpha: number }
export const lightQueue: LightItem[] = [];
export let lightCount = 0;

function nextLight(): LightItem {
  let it = lightQueue[lightCount];
  if (!it) { it = { kind: 0, x: 0, y: 0, r: 0, x2: 0, y2: 0, color: '', alpha: 0 }; lightQueue[lightCount] = it; }
  lightCount++;
  return it;
}

/** 지금 그리기 좌표계(이동·회전·확대 포함) 기준의 점을 화면 CSS px 로 */
function queueGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number): void {
  if (alpha <= 0.01 || lightCount > 1500) return;
  const m = ctx.getTransform();
  const d = F.dpr;
  const it = nextLight();
  it.kind = 0; it.color = color; it.alpha = alpha;
  it.x = (m.a * x + m.c * y + m.e) / d;
  it.y = (m.b * x + m.d * y + m.f) / d;
  it.r = r * Math.hypot(m.a, m.b) / d;
}

function queueStreak(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, w: number, color: string, alpha: number): void {
  if (alpha <= 0.01 || lightCount > 1500) return;
  const m = ctx.getTransform();
  const d = F.dpr;
  const it = nextLight();
  it.kind = 1; it.color = color; it.alpha = alpha;
  it.x = (m.a * x1 + m.c * y1 + m.e) / d; it.y = (m.b * x1 + m.d * y1 + m.f) / d;
  it.x2 = (m.a * x2 + m.c * y2 + m.e) / d; it.y2 = (m.b * x2 + m.d * y2 + m.f) / d;
  it.r = w * Math.hypot(m.a, m.b) / d;
}

function drawGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number): void {
  if (renderOpts.gpu) { queueGlow(ctx, x, y, r, color, alpha); return; }
  ctx.globalAlpha = alpha;
  ctx.drawImage(glow(color), x - r, y - r, r * 2, r * 2);
}

/* ───────────────────────── 미션 캐시 ───────────────────────── */

interface MissionCache {
  bg: HTMLCanvasElement;
  scale: number;
  points: Map<string, MapPointDef>;
  rails: Path2D;
  ties: Path2D;
}
const missionCache = new WeakMap<MissionDef, MissionCache>();

function hash2(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function height(x: number, y: number, seed: number): number {
  return (valueNoise(x / 520, y / 520, seed) * 0.62 + valueNoise(x / 210, y / 210, seed + 77) * 0.38);
}

/** 마칭 스퀘어로 등고선 세그먼트를 path 에 누적 */
function addContours(path: Path2D, w: number, h: number, seed: number, level: number): void {
  const cell = 32;
  const nx = Math.ceil(w / cell), ny = Math.ceil(h / cell);
  const grid = new Float32Array((nx + 1) * (ny + 1));
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) grid[j * (nx + 1) + i] = height(i * cell, j * cell, seed);
  const t = (a: number, b: number) => (level - a) / (b - a);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const a = grid[j * (nx + 1) + i], b = grid[j * (nx + 1) + i + 1];
      const c = grid[(j + 1) * (nx + 1) + i + 1], d = grid[(j + 1) * (nx + 1) + i];
      const k = (a > level ? 8 : 0) | (b > level ? 4 : 0) | (c > level ? 2 : 0) | (d > level ? 1 : 0);
      if (k === 0 || k === 15) continue;
      const x0 = i * cell, y0 = j * cell;
      // 모서리 교차점: 위/오른쪽/아래/왼쪽
      const tx = x0 + t(a, b) * cell, ty = y0;
      const rx = x0 + cell, ry = y0 + t(b, c) * cell;
      const bx = x0 + t(d, c) * cell, by = y0 + cell;
      const lx = x0, ly = y0 + t(a, d) * cell;
      const seg = (px: number, py: number, qx: number, qy: number) => { path.moveTo(px, py); path.lineTo(qx, qy); };
      switch (k) {
        case 1: case 14: seg(lx, ly, bx, by); break;
        case 2: case 13: seg(bx, by, rx, ry); break;
        case 3: case 12: seg(lx, ly, rx, ry); break;
        case 4: case 11: seg(tx, ty, rx, ry); break;
        case 5: seg(tx, ty, lx, ly); seg(bx, by, rx, ry); break;
        case 6: case 9: seg(tx, ty, bx, by); break;
        case 7: case 8: seg(tx, ty, lx, ly); break;
        case 10: seg(tx, ty, rx, ry); seg(lx, ly, bx, by); break;
      }
    }
  }
}

function buildBackground(mission: MissionDef): { cv: HTMLCanvasElement; scale: number } {
  const { width: w, height: h, terrain } = mission.map;
  // 아이패드 사파리는 캔버스 한 장의 면적·전체 캔버스 메모리에 한도가 있어 넘으면 빈 화면이 된다.
  // 한 변 4096px, 면적 600만 픽셀 이하로 제한
  const scale = Math.min(2, 4096 / Math.max(w, h), Math.sqrt(6_000_000 / (w * h)));
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * scale);
  cv.height = Math.ceil(h * scale);
  const g = cv.getContext('2d')!;
  g.scale(scale, scale);
  const pal = MAP2D[terrain.biome ?? 'dust'] ?? MAP2D.dust;
  g.fillStyle = pal[0];
  g.fillRect(0, 0, w, h);
  // 등고선: 단계별 레벨, 짝수 레벨은 약간 굵게
  g.lineJoin = 'round';
  const levels = [0.36, 0.42, 0.48, 0.54, 0.6, 0.66];
  levels.forEach((lv, i) => {
    const p = new Path2D();
    addContours(p, w, h, terrain.contourSeed, lv);
    g.strokeStyle = pal[1];
    g.globalAlpha = i % 2 === 0 ? 1 : 0.6;
    g.lineWidth = i % 2 === 0 ? 1.6 : 1;
    g.stroke(p);
  });
  g.globalAlpha = 1;
  // 장애물: 채움 + 빗금 + 외곽선
  for (const poly of terrain.blockers) {
    if (poly.length < 3) continue;
    g.beginPath();
    poly.forEach((v, i) => (i === 0 ? g.moveTo(v.x, v.y) : g.lineTo(v.x, v.y)));
    g.closePath();
    g.fillStyle = pal[2];
    g.fill();
    g.save();
    g.clip();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const v of poly) { minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x); minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y); }
    g.strokeStyle = '#36342e';
    g.lineWidth = 1.5;
    g.beginPath();
    for (let k = minX - (maxY - minY); k < maxX; k += 14) { g.moveTo(k, maxY); g.lineTo(k + (maxY - minY), minY); }
    g.stroke();
    g.restore();
    g.beginPath();
    poly.forEach((v, i) => (i === 0 ? g.moveTo(v.x, v.y) : g.lineTo(v.x, v.y)));
    g.closePath();
    g.strokeStyle = '#3a3832';
    g.lineWidth = 3;
    g.stroke();
  }
  return { cv, scale };
}

function getCache(mission: MissionDef): MissionCache {
  let c = missionCache.get(mission);
  if (c) return c;
  const { cv, scale } = buildBackground(mission);
  const points = new Map<string, MapPointDef>();
  for (const p of mission.map.points) points.set(p.id, p);
  // 레일: 경로 구간마다 평행 두 줄 + 침목
  const rails = new Path2D();
  const ties = new Path2D();
  for (const path of mission.map.paths) {
    for (let i = 0; i + 1 < path.points.length; i++) {
      const a = points.get(path.points[i]), b = points.get(path.points[i + 1]);
      if (!a || !b) continue;
      const dx = b.pos.x - a.pos.x, dy = b.pos.y - a.pos.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len * 5, ny = dx / len * 5;
      rails.moveTo(a.pos.x + nx, a.pos.y + ny); rails.lineTo(b.pos.x + nx, b.pos.y + ny);
      rails.moveTo(a.pos.x - nx, a.pos.y - ny); rails.lineTo(b.pos.x - nx, b.pos.y - ny);
      for (let d = 0; d < len; d += 18) {
        const px = a.pos.x + dx / len * d, py = a.pos.y + dy / len * d;
        ties.moveTo(px + nx * 1.5, py + ny * 1.5); ties.lineTo(px - nx * 1.5, py - ny * 1.5);
      }
    }
  }
  c = { bg: cv, scale, points, rails, ties };
  missionCache.set(mission, c);
  return c;
}

/* ───────────────────────── 프레임 컨텍스트 ───────────────────────── */

/** 프레임 동안 공유되는 값 (모듈 단일 인스턴스 재사용 → 할당 없음) */
const F = { zoom: 1, dpr: 1, t: 0, minX: 0, minY: 0, maxX: 0, maxY: 0, player: '#4fd1e8', ally: '#8fc3e0', enemy: '#ff6a4d' };

/** 화면 px 를 월드 길이로 */
const px = (n: number): number => n / F.zoom;

const visible = (x: number, y: number, m: number): boolean =>
  x > F.minX - m && x < F.maxX + m && y > F.minY - m && y < F.maxY + m;

const sideColor = (s: 'player' | 'enemy'): string => (s === 'player' ? F.player : F.enemy);
/** AI 아군 유닛 색 (3.1.1): 내 하늘색과 헷갈리지 않게 초록. 고리는 점선 */
export const ALLY_COLOR = '#8ee05a';
/** 선택한 유닛 고리 색 (3.1.1): 아군 초록과 겹치지 않게 흰색 */
const SELECT_COLOR = '#ffffff';

/** 점령할 수 있는 지점의 상태 문구 (3.1.1): 확보 / 적 점령 / 점령 중 n% / 빼앗기는 중 / 미확보 */
export function pointStatus(kind: string, st: PointState | undefined): { text: string; tone: 'player' | 'enemy' | 'neutral' } | null {
  if (!st || (kind !== 'relay' && kind !== 'etherNode' && kind !== 'alloyNode')) return null;
  const pr = Math.max(-1, Math.min(1, st.captureProgress));
  const pct = Math.round(Math.abs(pr) * 100);
  if (st.owner === 'player') return pr < 0.98 ? { text: `빼앗기는 중 ${pct}%`, tone: 'enemy' } : { text: '확보', tone: 'player' };
  if (st.owner === 'enemy') return pr > -0.98 ? { text: `되찾는 중 ${100 - pct}%`, tone: 'player' } : { text: '적 점령', tone: 'enemy' };
  if (pr > 0.01) return { text: `점령 중 ${pct}%`, tone: 'player' };
  if (pr < -0.01) return { text: `적이 점령 중 ${pct}%`, tone: 'enemy' };
  return { text: '미확보', tone: 'neutral' };
}

/** 선택한 유닛이 바위를 돌아가는 길 (3.3.0): 얇은 점선 */
function drawPathHint(ctx: CanvasRenderingContext2D, u: UnitState): void {
  if (!u.path || !u.path.pts.length) return;
  ctx.save();
  ctx.strokeStyle = SELECT_COLOR; ctx.globalAlpha = 0.45; ctx.lineWidth = px(1.6); ctx.setLineDash([px(6), px(6)]);
  ctx.beginPath(); ctx.moveTo(u.pos.x, u.pos.y);
  for (const q of u.path.pts) ctx.lineTo(q.x, q.y);
  ctx.stroke();
  ctx.restore();
}

/** 점령 범위 (3.1.1): 내 것이면 내 색 원판+굵은 테두리, 적 것이면 적 색, 아무도 없으면 회색 점선 */
function drawZone(ctx: CanvasRenderingContext2D, r: number, owner: 'player' | 'enemy' | null, st: PointState | undefined): void {
  if (owner) {
    const c = sideColor(owner);
    ctx.globalAlpha = 0.13; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.9; ctx.strokeStyle = c; ctx.lineWidth = px(3); ctx.stroke();
  } else {
    ctx.globalAlpha = 0.55; ctx.strokeStyle = '#d8d4c8'; ctx.lineWidth = px(2);
    dashedCircle(ctx, 0, 0, r, px(10), F.t * 6);
  }
  ctx.globalAlpha = 1;
  // 점령 진행: 범위 가장자리를 따라 굵은 호
  if (st && Math.abs(st.captureProgress) > 0.01 && Math.abs(st.captureProgress) < 0.99) {
    const prog = Math.max(-1, Math.min(1, st.captureProgress));
    ctx.strokeStyle = prog > 0 ? F.player : F.enemy; ctx.lineWidth = px(5);
    ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + Math.abs(prog) * TAU); ctx.stroke();
  }
}


const NEUTRAL = '#82807a';
/** 3D 바닥 표시층을 그리는 중 (글씨는 빼고 화면 층에서 그린다) */
let groundMode = false;

/* ───────────────────────── 배경 ───────────────────────── */

function drawBackground(ctx: CanvasRenderingContext2D, mc: MissionCache, mission: MissionDef): void {
  const { width: w, height: h } = mission.map;
  ctx.drawImage(mc.bg, 0, 0, w, h);
  // 격자: 100px 마다, 500px 마다 강조 (화면 두께 고정)
  const x0 = Math.max(0, Math.floor(F.minX / 100) * 100), x1 = Math.min(w, F.maxX);
  const y0 = Math.max(0, Math.floor(F.minY / 100) * 100), y1 = Math.min(h, F.maxY);
  ctx.lineWidth = px(1);
  ctx.beginPath();
  for (let x = x0; x <= x1; x += 100) if (x % 500 !== 0) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
  for (let y = y0; y <= y1; y += 100) if (y % 500 !== 0) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
  ctx.strokeStyle = '#282620';
  ctx.stroke();
  ctx.beginPath();
  for (let x = x0; x <= x1; x += 100) if (x % 500 === 0) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
  for (let y = y0; y <= y1; y += 100) if (y % 500 === 0) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
  ctx.strokeStyle = '#36342e';
  ctx.stroke();
  ctx.strokeStyle = '#3a3832';
  ctx.lineWidth = px(2);
  ctx.strokeRect(0, 0, w, h);
}

function drawRails(ctx: CanvasRenderingContext2D, mc: MissionCache): void {
  ctx.lineCap = 'butt';
  ctx.strokeStyle = '#3a3832';
  ctx.lineWidth = 3;
  ctx.stroke(mc.ties);
  ctx.strokeStyle = '#6f6d67';
  ctx.lineWidth = px(1.6);
  ctx.stroke(mc.rails);
}

/* ───────────────────────── 맵 지점 ───────────────────────── */

function hexPath(ctx: CanvasRenderingContext2D, r: number, rot = 0): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = rot + i * Math.PI / 3;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}

function diamondPath(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.beginPath();
  ctx.moveTo(0, -r); ctx.lineTo(r * 0.8, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.8, 0);
  ctx.closePath();
}

/** 3.37: 밝은 바닥에서도 보이는 테두리 — 어두운 띠를 먼저 깔고 색 선을 올린다 */
function edgeRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, alpha: number): void {
  ctx.strokeStyle = 'rgba(8,8,6,1)'; ctx.lineWidth = px(4.5); ctx.globalAlpha = alpha * 0.5;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = px(2.4); ctx.globalAlpha = alpha;
  ctx.stroke();
}

function dashedCircle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, dash: number, offset: number): void {
  ctx.setLineDash([dash, dash * 0.8]);
  ctx.lineDashOffset = offset;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
}

function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, ratio: number, color: string): void {
  ctx.fillStyle = 'rgba(11,9,3,0.75)';
  ctx.fillRect(x - w / 2 - h * 0.3, y - h * 0.3, w + h * 0.6, h * 1.6);
  ctx.fillStyle = color;
  ctx.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, ratio)), h);
}

function drawCaptureArc(ctx: CanvasRenderingContext2D, r: number, st: PointState | undefined): void {
  if (!st || Math.abs(st.captureProgress) < 0.01) return;
  const prog = Math.max(-1, Math.min(1, st.captureProgress));
  ctx.strokeStyle = prog > 0 ? F.player : F.enemy;
  ctx.lineWidth = px(3.5);
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + Math.abs(prog) * TAU);
  ctx.stroke();
}

/** 지금 목표 지점: 네 귀퉁이 꺾쇠가 천천히 숨쉬듯 커졌다 작아진다 */
function drawObjectiveMarker(ctx: CanvasRenderingContext2D, mission: MissionDef, state: BattleState, t: number): void {
  if (state.outcome !== 'running') return;
  const ob = mission.objectives[state.objectiveIndex];
  if (!ob || (ob.type !== 'capture' && ob.type !== 'destroy')) return;
  const p = mission.map.points.find((q) => q.id === ob.pointId);
  if (!p) return;
  const r = p.radius + 26 + Math.sin(t * 3) * 6;
  const k = Math.max(14, r * 0.35);
  ctx.save();
  ctx.translate(p.pos.x, p.pos.y);
  ctx.strokeStyle = '#f0b45a';
  ctx.lineWidth = px(3);
  ctx.lineCap = 'square';
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(-r, -r + k);
    ctx.lineTo(-r, -r);
    ctx.lineTo(-r + k, -r);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPoint(ctx: CanvasRenderingContext2D, p: MapPointDef, st: PointState | undefined, mission: MissionDef): void {
  const x = p.pos.x, y = p.pos.y;
  if (!visible(x, y, p.radius + 60)) return;
  const s = Math.max(16, Math.min(46, p.radius * 0.45));
  const owner = p.kind === 'playerBase' ? 'player' : p.kind === 'core' || p.kind === 'spawn' ? 'enemy' : st?.owner ?? null;
  const oc = owner ? sideColor(owner) : NEUTRAL;
  const flash = st && st.hitFlash > 0 ? Math.min(1, st.hitFlash / 0.12) : 0;
  const pulse = 0.5 + 0.5 * Math.sin(F.t * 1.6 + x * 0.01);

  ctx.save();
  ctx.translate(x, y);
  switch (p.kind) {
    case 'playerBase': {
      ctx.strokeStyle = oc; ctx.globalAlpha = 0.18; ctx.lineWidth = px(1.2);
      dashedCircle(ctx, 0, 0, p.radius, 10, 0);
      ctx.globalAlpha = 1;
      hexPath(ctx, s, Math.PI / 6);
      ctx.fillStyle = colors(oc).dark; ctx.fill();
      ctx.strokeStyle = oc; ctx.lineWidth = px(2.5); ctx.stroke();
      ctx.lineWidth = px(1.5); ctx.beginPath(); ctx.arc(0, 0, s * 0.55, 0, TAU); ctx.stroke();
      ctx.fillStyle = oc; ctx.beginPath(); ctx.arc(0, 0, s * 0.2, 0, TAU); ctx.fill();
      break;
    }
    case 'relay': {
      drawZone(ctx, p.radius, owner, st);
      ctx.beginPath(); ctx.arc(0, 0, s * 0.8, 0, TAU);
      ctx.fillStyle = colors(oc).dark; ctx.fill();
      ctx.strokeStyle = oc; ctx.lineWidth = px(2.2); ctx.stroke();
      // 안테나 삼각형
      ctx.beginPath(); ctx.moveTo(0, -s * 0.62); ctx.lineTo(-s * 0.3, s * 0.3); ctx.lineTo(s * 0.3, s * 0.3); ctx.closePath();
      ctx.fillStyle = oc; ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1;
      drawCaptureArc(ctx, s * 1.15, st);
      break;
    }
    case 'etherNode': {
      drawZone(ctx, p.radius, owner, st);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 0, 0, s * (2.0 + pulse * 0.5), '#b07cff', 0.5);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      diamondPath(ctx, s * (0.95 + pulse * 0.08));
      ctx.fillStyle = 'rgba(176,124,255,0.22)'; ctx.fill();
      ctx.strokeStyle = '#b07cff'; ctx.lineWidth = px(2.2); ctx.stroke();
      diamondPath(ctx, s * 0.4); ctx.fillStyle = '#d7bcff'; ctx.fill();
      if (owner) { ctx.strokeStyle = oc; ctx.lineWidth = px(1.8); ctx.beginPath(); ctx.arc(0, 0, s * 1.25, 0, TAU); ctx.stroke(); }
      drawCaptureArc(ctx, s * 1.25, st);
      break;
    }
    case 'alloyNode': {
      // 자재 광맥: 강철색 육각 결정. 소유하면 사령관 색 고리
      drawZone(ctx, p.radius, owner, st);
      hexPath(ctx, s * (0.95 + pulse * 0.05));
      ctx.fillStyle = 'rgba(213,211,205,0.16)'; ctx.fill();
      ctx.strokeStyle = '#d5d3cd'; ctx.lineWidth = px(2.2); ctx.stroke();
      hexPath(ctx, s * 0.42, Math.PI / 6); ctx.fillStyle = '#efede7'; ctx.fill();
      if (owner) { ctx.strokeStyle = oc; ctx.lineWidth = px(1.8); ctx.beginPath(); ctx.arc(0, 0, s * 1.25, 0, TAU); ctx.stroke(); }
      drawCaptureArc(ctx, s * 1.25, st);
      break;
    }
    case 'core': {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 0, 0, s * (2.2 + pulse * 0.4), F.enemy, 0.4);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      hexPath(ctx, s * 1.15);
      ctx.fillStyle = '#2a1015'; ctx.fill();
      ctx.strokeStyle = F.enemy; ctx.lineWidth = px(3); ctx.stroke();
      hexPath(ctx, s * 0.75, Math.PI / 6); ctx.lineWidth = px(1.4); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, s * (0.3 + pulse * 0.08), 0, TAU);
      ctx.fillStyle = '#ffb08a'; ctx.fill();
      break;
    }
    case 'spawn': {
      const cx = mission.map.width / 2 - x, cy = mission.map.height / 2 - y;
      ctx.rotate(Math.atan2(cy, cx));
      const c = s * 0.6;
      ctx.strokeStyle = F.enemy; ctx.lineWidth = px(2.4); ctx.lineJoin = 'miter';
      for (let i = 0; i < 2; i++) {
        ctx.globalAlpha = 0.35 + 0.5 * (i === 0 ? pulse : 1 - pulse);
        const o = i * c * 0.9 - c * 0.4;
        ctx.beginPath(); ctx.moveTo(o - c * 0.6, -c); ctx.lineTo(o + c * 0.4, 0); ctx.lineTo(o - c * 0.6, c); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    default: {
      // defenseLine / waypoint
      ctx.fillStyle = '#5e5c56'; ctx.globalAlpha = 0.6;
      ctx.beginPath(); ctx.arc(0, 0, px(3), 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  if (flash > 0) {
    ctx.globalAlpha = flash * 0.8; ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(0, 0, s, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  }
  // 체력 바
  if (p.hp && st && st.hp !== null) {
    bar(ctx, 0, s * 1.35 + px(2), s * 2.4, px(4), st.hp / p.hp, owner === 'player' ? '#7dffb0' : '#ff7a5c');
  }
  ctx.restore();
  // 라벨 (화면 크기 고정). 3D 에서는 화면 덧그림 층에 따로 그린다
  if (p.label && !groundMode) {
    const fs = px(11);
    ctx.font = `${fs}px sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    const ly = y + s * 1.35 + (p.hp ? px(10) : px(3)) + (p.kind === 'etherNode' || p.kind === 'alloyNode' ? s * 0.2 : 0);
    ctx.lineWidth = px(3); ctx.strokeStyle = 'rgba(18,16,10,0.85)'; ctx.lineJoin = 'round';
    ctx.strokeText(p.label, x, ly);
    ctx.fillStyle = owner ? colors(oc).light : '#a2a09a';
    ctx.fillText(p.label, x, ly);
    const ps = pointStatus(p.kind, st);
    if (ps) {
      ctx.font = `700 ${fs}px sans-serif`;
      ctx.strokeText(ps.text, x, ly + fs * 1.25);
      ctx.fillStyle = ps.tone === 'player' ? colors(F.player).light : ps.tone === 'enemy' ? colors(F.enemy).light : '#c9c3b3';
      ctx.fillText(ps.text, x, ly + fs * 1.25);
    }
  }
}

/* ───────────────────────── 유닛 ───────────────────────── */

const FALLBACK_VISUAL: VectorVisual = { hull: 'circle', size: 10 };

function hullPath(ctx: CanvasRenderingContext2D, shape: HullShape, r: number): void {
  ctx.beginPath();
  switch (shape) {
    case 'circle': ctx.arc(0, 0, r, 0, TAU); break;
    case 'triangle': ctx.moveTo(r * 1.1, 0); ctx.lineTo(-r * 0.75, r * 0.85); ctx.lineTo(-r * 0.75, -r * 0.85); ctx.closePath(); break;
    case 'square': ctx.rect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7); break;
    case 'diamond': ctx.moveTo(r * 1.1, 0); ctx.lineTo(0, r * 0.75); ctx.lineTo(-r * 1.1, 0); ctx.lineTo(0, -r * 0.75); ctx.closePath(); break;
    case 'hexagon':
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath(); break;
    case 'chevron': ctx.moveTo(r, 0); ctx.lineTo(-r * 0.8, r * 0.95); ctx.lineTo(-r * 0.3, 0); ctx.lineTo(-r * 0.8, -r * 0.95); ctx.closePath(); break;
    case 'capsule':
      ctx.arc(r * 0.5, 0, r * 0.62, -Math.PI / 2, Math.PI / 2);
      ctx.arc(-r * 0.5, 0, r * 0.62, Math.PI / 2, Math.PI * 1.5);
      ctx.closePath(); break;
  }
}

/** 이동 장치(차체 아래). 위치 투영으로 위상을 구해 별도 상태 없이 이동과 동기화 */
function drawLocomotion(ctx: CanvasRenderingContext2D, u: UnitState, v: VectorVisual, col: string): void {
  const r = v.size;
  switch (v.locomotion) {
    case 'tracks': {
      const phase = (u.pos.x * Math.cos(u.facing) + u.pos.y * Math.sin(u.facing)) % 5;
      ctx.fillStyle = '#12100a';
      ctx.strokeStyle = col; ctx.globalAlpha = 0.55; ctx.lineWidth = px(1);
      for (const sy of [-1, 1]) {
        ctx.fillRect(-r * 0.95, sy * r * 0.8 - r * 0.2, r * 1.9, r * 0.4);
        ctx.beginPath();
        for (let k = -r; k < r; k += 5) { const tx = k + phase; if (tx > -r * 0.95 && tx < r * 0.95) { ctx.moveTo(tx, sy * r * 0.8 - r * 0.2); ctx.lineTo(tx, sy * r * 0.8 + r * 0.2); } }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'legs': {
      const ph = (u.pos.x * Math.cos(u.facing) + u.pos.y * Math.sin(u.facing)) / (r * 0.7);
      ctx.strokeStyle = col; ctx.lineWidth = px(1.8); ctx.lineCap = 'round'; ctx.globalAlpha = 0.75;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const sy = i < 2 ? -1 : 1, bx = (i % 2 === 0 ? 0.45 : -0.45) * r;
        const sw = Math.sin(ph + i * 1.9) * r * 0.35;
        ctx.moveTo(bx, sy * r * 0.5); ctx.lineTo(bx + sw, sy * r * 1.3);
      }
      ctx.stroke(); ctx.globalAlpha = 1;
      break;
    }
    case 'wheels': {
      ctx.fillStyle = '#0b0903'; ctx.strokeStyle = col; ctx.lineWidth = px(1);
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.arc((i < 2 ? 0.55 : -0.55) * r, (i % 2 ? 1 : -1) * r * 0.9, r * 0.24, 0, TAU); ctx.fill(); ctx.stroke();
      }
      break;
    }
    case 'hover': {
      const pulse = 0.6 + 0.4 * Math.sin(F.t * 6 + u.uid);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = col; ctx.globalAlpha = 0.28 * pulse; ctx.lineWidth = px(2.5);
      ctx.beginPath(); ctx.arc(0, 0, r * 1.35, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      break;
    }
    case 'rail': {
      ctx.fillStyle = '#12100a'; ctx.strokeStyle = col; ctx.lineWidth = px(1);
      for (const bx of [-0.65, 0.65]) { ctx.fillRect(bx * r - r * 0.22, -r * 0.85, r * 0.44, r * 1.7); ctx.strokeRect(bx * r - r * 0.22, -r * 0.85, r * 0.44, r * 1.7); }
      break;
    }
    default: break;
  }
}

function drawUnit(ctx: CanvasRenderingContext2D, u: UnitState, def: UnitDef | undefined, boss: boolean, now = 0): void {
  const v = def?.visual ?? FALLBACK_VISUAL;
  const mp = u.buffs.length ? morphOf(u, now) : -1;
  const pose = mp >= 0 ? morphPose(mp) : null;
  const r = v.size;
  const base = pose ? MUTANT_2D : u.echo ? '#b9a6ff' : v.color ?? (u.controller === 'allyAI' ? F.ally : sideColor(u.side));
  const cs = colors(base);
  ctx.save();
  if (u.echo) ctx.globalAlpha *= 0.38; // 잔향 분신: 반투명
  ctx.translate(u.pos.x, u.pos.y);
  ctx.rotate(u.facing);
  if (pose) ctx.scale(pose.body, pose.body);
  if (pose && pose.cocoon && mp < 0.72) {
    // 고치 (위에서 본 모습): 몸을 덮는 타원 껍질, 맥박에 맞춰 부풀고 밝아진다
    drawCocoon2D(ctx, r, pose.cocoon, 0);
    ctx.restore();
    return;
  }
  // 탈피 중: 갈라져 벌어지는 껍질을 몸 아래에
  if (pose?.cocoon) drawCocoon2D(ctx, r / pose.body, pose.cocoon, 0);
  if (boss) {
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 0, 0, r * 2.6, base, 0.45);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  if (renderOpts.shadows) {
    // 그림자: 빛은 화면 왼쪽 위에서 → 오른쪽 아래로 (회전된 좌표계라 오프셋을 되돌려 계산)
    // 공중 유닛은 그림자가 멀리 떨어진다 (떠 있는 높이)
    const air = !!def?.tags.includes('air');
    const ox = air ? 10 : 3, oy = air ? 14 : 4, c0 = Math.cos(-u.facing), s0 = Math.sin(-u.facing);
    ctx.save(); ctx.translate(ox * c0 - oy * s0, ox * s0 + oy * c0);
    hullPath(ctx, v.hull, r * (air ? 0.9 : 1.02));
    ctx.fillStyle = air ? 'rgba(0,0,0,0.25)' : 'rgba(0,0,0,0.35)'; ctx.fill();
    ctx.restore();
  }
  drawLocomotion(ctx, u, v, cs.light);
  hullPath(ctx, v.hull, r);
  ctx.fillStyle = cs.dark; ctx.fill();
  if (renderOpts.shadows) {
    // 윗면 판: 차체에 두께감
    hullPath(ctx, v.hull, r * 0.62);
    ctx.globalAlpha = 0.28; ctx.fillStyle = cs.light; ctx.fill(); ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = base; ctx.lineWidth = px(boss ? 2.6 : 1.8); ctx.lineJoin = 'round'; ctx.stroke();
  if (pose) {
    // 변이체: 진분홍 테두리 (갓 나왔을 땐 환하게) + 등줄기 뼈 가시 셋 (3.43)
    const glowK = Math.max(0, pose.tint[0] / MUTANT_TINT[0] - 1);
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 0, 0, r * (1.5 + glowK), MUTANT_2D, 0.25 + 0.4 * Math.min(1, glowK));
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    if (mp >= 1) {
      ctx.fillStyle = '#eadfc8';
      for (const f of [0.35, 0, -0.35]) {
        const x = f * r, w = r * 0.16;
        ctx.beginPath(); ctx.moveTo(x - w, -w * 0.9); ctx.lineTo(x + w * 1.2, 0); ctx.lineTo(x - w, w * 0.9); ctx.closePath(); ctx.fill();
      }
    }
  }
  // 진영 식별 점: 차체 중심의 작은 진영색 원
  ctx.fillStyle = u.controller === 'allyAI' ? F.ally : sideColor(u.side); ctx.globalAlpha = 0.9;
  ctx.beginPath(); ctx.arc(0, 0, Math.max(px(1.6), r * 0.16), 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  if (u.hitFlash > 0) {
    hullPath(ctx, v.hull, r);
    ctx.globalAlpha = Math.min(1, u.hitFlash / 0.12) * 0.9; ctx.fillStyle = '#fff'; ctx.fill(); ctx.globalAlpha = 1;
  }
  // 포탑/총열
  ctx.rotate(u.turretAngle - u.facing);
  let tip = r * 1.0;
  const tu = v.turret;
  if (tu) {
    const len = Math.max(2, tu.length - u.recoil * 4);
    const n = tu.barrels ?? 1;
    const tc = tu.color ?? cs.light;
    const bw = tu.width / n;
    ctx.fillStyle = tc;
    for (let i = 0; i < n; i++) ctx.fillRect(0, -tu.width / 2 + i * bw + bw * 0.1, len, bw * 0.8);
    ctx.fillStyle = cs.dark; ctx.strokeStyle = tc; ctx.lineWidth = px(1.4);
    ctx.beginPath(); ctx.arc(0, 0, Math.max(tu.width * 0.85, r * 0.38), 0, TAU); ctx.fill(); ctx.stroke();
    tip = len;
  } else {
    ctx.strokeStyle = cs.light; ctx.lineWidth = px(2); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(r * 0.2, 0); ctx.lineTo(r * 1.0, 0); ctx.stroke();
  }
  if (u.muzzleFlash > 0) {
    const a = Math.min(1, u.muzzleFlash / 0.06);
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, tip, 0, 7 + r * 0.4, '#ffd9a0', a);
    ctx.strokeStyle = '#fff'; ctx.globalAlpha = a; ctx.lineWidth = px(1.4);
    ctx.beginPath();
    ctx.moveTo(tip - 2, 0); ctx.lineTo(tip + 8, 0); ctx.moveTo(tip, -4); ctx.lineTo(tip + 3, 0); ctx.lineTo(tip, 4);
    ctx.stroke();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

/** 2D 고치: 앞뒤로 긴 타원 두 쪽. open 이 커지면 좌우로 벌어져 흩어진다 */
function drawCocoon2D(ctx: CanvasRenderingContext2D, r: number, c: { grow: number; open: number; sink: number; pulse: number }, _t: number): void {
  const g = c.grow, sw = 1 + 0.1 * c.pulse;
  const rx = r * 1.25 * sw * (0.4 + 0.6 * g), ry = r * 0.95 * sw * (0.4 + 0.6 * g);
  ctx.globalAlpha = Math.max(0, 1 - c.sink);
  for (const side of [-1, 1]) {
    const off = Math.sin(Math.min(1.57, c.open)) * ry * 0.9 * side;
    ctx.save(); ctx.translate(0, off);
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, side < 0 ? Math.PI : 0, side < 0 ? Math.PI * 2 : Math.PI); ctx.closePath();
    ctx.fillStyle = c.pulse > 0.3 ? '#6e3d8f' : '#4a2a60'; ctx.fill();
    ctx.strokeStyle = '#c58cff'; ctx.lineWidth = px(1.4); ctx.stroke();
    // 핏줄
    ctx.globalAlpha *= 0.6; ctx.lineWidth = px(1);
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-rx * 0.7, side * ry * 0.15); ctx.quadraticCurveTo(i * rx * 0.3, side * ry * 0.9, rx * 0.7, side * ry * 0.15 * (i + 1)); ctx.stroke(); }
    ctx.globalAlpha = Math.max(0, 1 - c.sink);
    ctx.restore();
  }
  if (c.pulse > 0) {
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 0, 0, r * 2, '#c58cff', 0.5 * c.pulse);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.globalAlpha = 1;
}

function drawUnitBars(ctx: CanvasRenderingContext2D, u: UnitState, r: number, selected: boolean): void {
  const hasShield = !!u.stats.maxShield;
  const damaged = u.hp < u.stats.maxHp;
  if (!damaged && !selected && !(hasShield && u.shield < (u.stats.maxShield ?? 0))) return;
  const w = Math.max(16, r * 2.1), h = px(3);
  const y = u.pos.y - r - 7 / Math.max(0.6, F.zoom);
  const ratio = u.hp / u.stats.maxHp;
  bar(ctx, u.pos.x, y, w, h, ratio, ratio > 0.5 ? '#7dffb0' : ratio > 0.25 ? '#ffd24d' : '#ff5a4a');
  if (hasShield) bar(ctx, u.pos.x, y - h * 1.9, w, h * 0.8, u.shield / (u.stats.maxShield as number), '#5fe6ff');
}

/* ───────────────────────── 투사체 ───────────────────────── */

function strokeTrail(ctx: CanvasRenderingContext2D, p: ProjectileState): void {
  const tr = p.trail;
  if (tr.length < 1) return;
  ctx.beginPath();
  ctx.moveTo(tr[0].x, tr[0].y);
  for (let i = 1; i < tr.length; i++) ctx.lineTo(tr[i].x, tr[i].y);
  ctx.lineTo(p.pos.x, p.pos.y);
  ctx.stroke();
}

function drawProjectile(ctx: CanvasRenderingContext2D, p: ProjectileState): void {
  const d = p.def;
  const col = d.color ?? sideColor(p.side);
  const x = p.pos.x, y = p.pos.y;
  const dx = p.target.x - p.from.x, dy = p.target.y - p.from.y;
  const ang = Math.atan2(dy, dx);
  const ca = Math.cos(ang), sa = Math.sin(ang);
  switch (d.style) {
    case 'bullet':
    case 'tracer': {
      if (!visible(x, y, 80)) return;
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      const long = d.style === 'tracer';
      if (p.trail.length > 0) {
        ctx.strokeStyle = col; ctx.globalAlpha = 0.35; ctx.lineWidth = px(long ? 1.6 : 1.2);
        strokeTrail(ctx, p);
      }
      const L = long ? 14 : 8;
      ctx.globalAlpha = 1; ctx.strokeStyle = col; ctx.lineWidth = px(long ? 2.2 : 1.8);
      ctx.beginPath(); ctx.moveTo(x - ca * L, y - sa * L); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = px(0.9);
      ctx.beginPath(); ctx.moveTo(x - ca * L * 0.4, y - sa * L * 0.4); ctx.lineTo(x, y); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      break;
    }
    case 'shell':
    case 'grenade': {
      // 포물선: 지면 그림자 + 들어올려진 본체
      const dist = Math.hypot(dx, dy);
      const lift = d.arc ? Math.sin(p.progress * Math.PI) * dist * 0.25 : 0;
      if (!visible(x, y - lift, 80)) return;
      const big = d.style === 'shell';
      if (d.arc) {
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath(); ctx.ellipse(x, y, 3.5, 2, 0, 0, TAU); ctx.fill();
      }
      if (p.trail.length > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = col; ctx.globalAlpha = 0.25; ctx.lineWidth = px(1.5);
        ctx.beginPath(); ctx.moveTo(p.trail[0].x, p.trail[0].y - lift);
        for (let i = 1; i < p.trail.length; i++) ctx.lineTo(p.trail[i].x, p.trail[i].y - lift);
        ctx.lineTo(x, y - lift); ctx.stroke();
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }
      ctx.fillStyle = col; ctx.strokeStyle = '#1a1208'; ctx.lineWidth = px(1);
      ctx.beginPath(); ctx.arc(x, y - lift, big ? 3.6 : 3, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, x, y - lift, 9, col, 0.6);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      break;
    }
    case 'rail': {
      // 착탄 후에는 fade/0.14 로 서서히 사라지는 잔상
      const a = p.impacted ? Math.max(0, Math.min(1, p.fade / 0.14)) : Math.max(0, 1 - p.progress * 0.7);
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      ctx.strokeStyle = col; ctx.globalAlpha = a * 0.55; ctx.lineWidth = px(6);
      ctx.beginPath(); ctx.moveTo(p.from.x, p.from.y); ctx.lineTo(x, y); ctx.stroke();
      ctx.globalAlpha = a; ctx.strokeStyle = '#fff'; ctx.lineWidth = px(2);
      ctx.beginPath(); ctx.moveTo(p.from.x, p.from.y); ctx.lineTo(x, y); ctx.stroke();
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      break;
    }
    case 'missile': {
      if (!visible(x, y, 80)) return;
      if (p.trail.length > 0) {
        ctx.strokeStyle = 'rgba(171,169,163,0.35)'; ctx.lineWidth = px(3.5); ctx.lineCap = 'round';
        strokeTrail(ctx, p);
      }
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.fillStyle = '#e8e6e0'; ctx.fillRect(-4, -1.5, 8, 3);
      ctx.fillStyle = col; ctx.fillRect(2, -1.5, 3, 3);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, -5, 0, 7, '#ffb060', 0.9);
      ctx.restore();
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      break;
    }
    case 'beam': {
      const fl = (0.75 + 0.25 * Math.sin(F.t * 70 + p.id)) * (p.impacted ? Math.max(0, Math.min(1, p.fade / 0.14)) : 1);
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      ctx.strokeStyle = col; ctx.globalAlpha = 0.5 * fl; ctx.lineWidth = px(5);
      ctx.beginPath(); ctx.moveTo(p.from.x, p.from.y); ctx.lineTo(p.target.x, p.target.y); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.globalAlpha = fl; ctx.lineWidth = px(1.6);
      ctx.stroke();
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      break;
    }
  }
}

/* ───────────────────────── 파티클 ───────────────────────── */

function drawParticleNormal(ctx: CanvasRenderingContext2D, q: ParticleState, a: number): void {
  const x = q.pos.x, y = q.pos.y;
  switch (q.kind) {
    case 'smoke': {
      const rad = q.size * (1 + (1 - a) * 1.6);
      ctx.globalAlpha = a * 0.38;
      ctx.fillStyle = '#74726c';
      ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
      break;
    }
    case 'debris': {
      const rot = (q.maxLife - q.life) * 9 + x * 0.3;
      const s = q.size;
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.globalAlpha = Math.min(1, a * 1.5); ctx.fillStyle = q.color;
      ctx.fillRect(-s / 2, -s / 2, s, s * 0.7);
      ctx.restore();
      break;
    }
    case 'ring': {
      ctx.globalAlpha = a * 0.9; ctx.strokeStyle = q.color; ctx.lineWidth = px(2) * (0.4 + a);
      ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, q.size * (1 - a)), 0, TAU); ctx.stroke();
      break;
    }
    default: break;
  }
}

function drawParticleAdditive(ctx: CanvasRenderingContext2D, q: ParticleState, a: number): void {
  const x = q.pos.x, y = q.pos.y;
  switch (q.kind) {
    case 'spark': {
      if (renderOpts.gpu) { queueStreak(ctx, x - q.vel.x * 0.045, y - q.vel.y * 0.045, x, y, px(2.4) * (0.5 + q.size * 0.1), q.color, a); break; }
      ctx.globalAlpha = a; ctx.strokeStyle = q.color; ctx.lineWidth = px(1.6) * (0.5 + q.size * 0.1);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - q.vel.x * 0.045, y - q.vel.y * 0.045); ctx.stroke();
      break;
    }
    case 'ember': {
      drawGlow(ctx, x, y, q.size * 2.4, q.color, a);
      break;
    }
    case 'flash': {
      drawGlow(ctx, x, y, q.size * (0.7 + (1 - a) * 0.5), q.color, a * 0.9);
      break;
    }
    default: break;
  }
}

/* ───────────────────────── 효과 ───────────────────────── */

function drawGroundEffect(ctx: CanvasRenderingContext2D, e: ActiveEffectState): void {
  const fx = e.effect;
  const x = e.pos.x, y = e.pos.y;
  const col = sideColor(e.side);
  switch (fx.kind) {
    case 'damageArea': {
      const delay = fx.delay ?? 0;
      if (delay <= 0 || e.elapsed >= delay) return;
      const t = e.elapsed / delay;
      const pulse = 0.6 + 0.4 * Math.sin(F.t * 12);
      ctx.fillStyle = col; ctx.globalAlpha = 0.07 + 0.1 * t;
      ctx.beginPath(); ctx.arc(x, y, fx.radius, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.18 + 0.2 * t; // 카운트다운 채움
      ctx.beginPath(); ctx.arc(x, y, fx.radius * t, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.5 + 0.4 * pulse; ctx.strokeStyle = col; ctx.lineWidth = px(2);
      dashedCircle(ctx, x, y, fx.radius, 12, -F.t * 20);
      ctx.globalAlpha = 1;
      break;
    }
    case 'zone': {
      const left = fx.duration - e.elapsed;
      const a = Math.min(1, left / 0.6, e.elapsed / 0.2 + 0.2);
      const zc = e.side === 'player' ? '#b07cff' : col;
      ctx.fillStyle = zc; ctx.globalAlpha = 0.12 * a;
      ctx.beginPath(); ctx.arc(x, y, fx.radius, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.7 * a; ctx.strokeStyle = zc; ctx.lineWidth = px(2);
      dashedCircle(ctx, x, y, fx.radius, 14, -F.t * 25);
      ctx.globalAlpha = 0.3 * a; ctx.lineWidth = px(1);
      ctx.beginPath(); ctx.arc(x, y, fx.radius * (0.55 + 0.1 * Math.sin(F.t * 3)), 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
      break;
    }
    case 'bombardment': {
      ctx.strokeStyle = col; ctx.globalAlpha = 0.55 + 0.25 * Math.sin(F.t * 8); ctx.lineWidth = px(2);
      dashedCircle(ctx, x, y, fx.spread, 16, -F.t * 30);
      ctx.globalAlpha = 0.06; ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y, fx.spread, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
      break;
    }
    case 'barrier': {
      const ratio = Math.max(0, Math.min(1, e.hp / (fx.hp * e.scale || 1)));
      const a = 0.35 + 0.65 * ratio;
      const R = fx.radius;
      ctx.fillStyle = '#4fd8ff'; ctx.globalAlpha = 0.09 * a;
      ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
      // 육각 패턴 (돔 안쪽에만)
      ctx.save();
      ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.clip();
      ctx.strokeStyle = '#7fe8ff'; ctx.globalAlpha = 0.28 * a; ctx.lineWidth = px(1);
      const hs = 22, hw = hs * 1.5, hh = hs * Math.sqrt(3);
      ctx.beginPath();
      for (let cx = -R; cx <= R; cx += hw) {
        const col2 = Math.round(cx / hw);
        for (let cy = -R; cy <= R; cy += hh) {
          const ox = x + cx, oy = y + cy + (col2 & 1 ? hh / 2 : 0);
          ctx.moveTo(ox + hs, oy);
          for (let k = 1; k < 6; k++) ctx.lineTo(ox + Math.cos(k * Math.PI / 3) * hs, oy + Math.sin(k * Math.PI / 3) * hs);
          ctx.closePath();
        }
      }
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 0.8 * a; ctx.strokeStyle = '#7fe8ff'; ctx.lineWidth = px(2.5);
      ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
      break;
    }
    case 'spawnUnits': {
      const delay = fx.delay ?? 0;
      if (e.elapsed >= delay) return;
      const t = delay > 0 ? e.elapsed / delay : 1;
      const h = (1 - t) * (1 - t) * 320;
      ctx.strokeStyle = col; ctx.globalAlpha = 0.5; ctx.lineWidth = px(1.4);
      dashedCircle(ctx, x, y, fx.scatter + 10, 8, F.t * 12);
      // 낙하 궤적과 포드 (3D 는 포드를 입체로 따로 그린다)
      if (!groundMode) {
        ctx.globalAlpha = 0.6; ctx.lineWidth = px(2);
        ctx.beginPath(); ctx.moveTo(x, y - h - 70 * (1 - t) - 10); ctx.lineTo(x, y - h); ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#e4e2dc'; ctx.beginPath(); ctx.arc(x, y - h, 4 + 5 * t, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 0.5 * t; ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(x, y, 10 * t + 3, 5 * t + 2, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
      break;
    }
    case 'buff':
    case 'heal':
    case 'grantResource': {
      if (e.elapsed >= 0.6) return;
      const t = e.elapsed / 0.6;
      const R = ('radius' in fx && fx.radius ? fx.radius : 90) * (0.3 + 0.7 * t);
      const c = fx.kind === 'heal' ? '#7dffb0' : fx.kind === 'buff' ? '#5fe6ff' : '#ffd24d';
      ctx.strokeStyle = c; ctx.globalAlpha = (1 - t) * 0.85; ctx.lineWidth = px(3) * (1 - t) + px(1);
      ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
      break;
    }
    default: break;
  }
}

function drawAirEffect(ctx: CanvasRenderingContext2D, e: ActiveEffectState): void {
  const fx = e.effect;
  if (fx.kind !== 'beam') return;
  const fade = Math.min(1, (fx.duration - e.elapsed) / 0.3, e.elapsed / 0.12 + 0.3);
  const fl = (0.8 + 0.2 * Math.sin(F.t * 90 + e.id)) * fade;
  const col = sideColor(e.side) === F.player ? '#8ff1ff' : '#ff9a7a';
  ctx.save();
  ctx.translate(e.pos.x, e.pos.y); ctx.rotate(e.dir);
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = col; ctx.globalAlpha = 0.28 * fl;
  ctx.fillRect(0, -fx.width * 0.75, fx.length, fx.width * 1.5);
  ctx.globalAlpha = 0.6 * fl;
  ctx.fillRect(0, -fx.width * 0.4, fx.length, fx.width * 0.8);
  ctx.fillStyle = '#fff'; ctx.globalAlpha = fl;
  ctx.fillRect(0, -fx.width * 0.16, fx.length, fx.width * 0.32);
  drawGlow(ctx, 0, 0, fx.width * 1.6, col, 0.8 * fl);
  ctx.restore();
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

/* ───────────────────────── 오버레이 ───────────────────────── */

/* ───────────── 사령관 고유 장치 표시 ───────────── */

/** 발키리 강하 신호기 + 떨어지는 포드 */
/** 위상 관문 (3.5): 땅의 소용돌이 고리 둘 + 둘을 잇는 점선. 3D 에서는 이 바닥 무늬 위에 서 있는 고리를 따로 세운다 */
function drawGates(ctx: CanvasRenderingContext2D, ms: MechanicState, t: number): void {
  const g = ms.gates;
  if (!g?.length) return;
  const col = '#7ff0ff', R = 70;
  if (g.length === 2) {
    ctx.strokeStyle = col; ctx.lineWidth = px(1.4); ctx.globalAlpha = 0.28;
    ctx.setLineDash([px(6), px(10)]); ctx.lineDashOffset = -t * 40;
    ctx.beginPath(); ctx.moveTo(g[0].x, g[0].y); ctx.lineTo(g[1].x, g[1].y); ctx.stroke();
    ctx.setLineDash([]); ctx.lineDashOffset = 0;
  }
  g.forEach((p, i) => {
    const live = g.length === 2;
    ctx.globalAlpha = live ? 0.85 : 0.4; ctx.strokeStyle = col; ctx.lineWidth = px(2.2);
    ctx.beginPath(); ctx.arc(p.x, p.y, R * 0.62, 0, TAU); ctx.stroke();
    // 도는 날개 네 개 = 소용돌이
    ctx.lineWidth = px(1.6); ctx.globalAlpha = live ? 0.7 : 0.3;
    const spin = t * (i ? -1.6 : 1.6);
    for (let k = 0; k < 4; k++) {
      const a = spin + (k * TAU) / 4;
      ctx.beginPath(); ctx.arc(p.x, p.y, R * 0.42, a, a + 0.9); ctx.stroke();
    }
    ctx.globalAlpha = live ? 0.35 : 0.15; dashedCircle(ctx, p.x, p.y, R, 10, t * 15);
    if (live) {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, p.x, p.y, R * 0.6, col, 0.28 + 0.12 * Math.sin(t * 3 + i));
      ctx.globalCompositeOperation = 'source-over';
    }
  });
  ctx.globalAlpha = 1;
}

/** 집광 렌즈 (3.7): 금빛 원 + 안쪽으로 모이는 빛살 */
function drawLens(ctx: CanvasRenderingContext2D, ms: MechanicState, cid: string, t: number, sigPts?: Parameters<typeof masteredMechanic>[1]): void {
  const L = ms.lens;
  if (!L) return;
  const c = commanderById.get(cid);
  const m = c && masteredMechanic(c, sigPts);
  const R = m?.type === 'solarLens' ? m.radius : 170;
  const col = '#ffd75e';
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, L.x, L.y, R, col, 0.16 + 0.04 * Math.sin(t * 2));
  ctx.globalCompositeOperation = 'source-over';
  edgeRing(ctx, L.x, L.y, R, col, 0.85);
  ctx.globalAlpha = 0.45; ctx.lineWidth = px(1.4);
  for (let k = 0; k < 12; k++) {
    const a = (k * TAU) / 12 + t * 0.15;
    const ph = (t * 0.6 + k / 12) % 1; // 바깥에서 안으로 흘러드는 빛살
    const r0 = R * (1 - ph * 0.6), r1 = r0 - R * 0.14;
    ctx.beginPath(); ctx.moveTo(L.x + Math.cos(a) * r0, L.y + Math.sin(a) * r0); ctx.lineTo(L.x + Math.cos(a) * r1, L.y + Math.sin(a) * r1); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** 재조립 잔해 (3.6): 바닥의 주황 X 표 + 녹스는 정도(남은 시간)만큼 옅어진다 */
function drawWrecks(ctx: CanvasRenderingContext2D, s: BattleState, ms: MechanicState, t: number): void {
  const w = ms.wrecks;
  if (!w?.length) return;
  ctx.strokeStyle = '#ffb347'; ctx.fillStyle = '#3a2f26'; ctx.lineCap = 'round';
  for (const k of w) {
    const age = s.time - k.at;
    const a = Math.max(0.15, 1 - age / 60);
    ctx.globalAlpha = 0.55 * a;
    ctx.beginPath(); ctx.ellipse(k.pos.x, k.pos.y, 12, 7, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = (0.6 + 0.25 * Math.sin(t * 3 + k.at)) * a; ctx.lineWidth = px(2);
    ctx.beginPath(); ctx.moveTo(k.pos.x - 7, k.pos.y - 5); ctx.lineTo(k.pos.x + 7, k.pos.y + 5);
    ctx.moveTo(k.pos.x + 7, k.pos.y - 5); ctx.lineTo(k.pos.x - 7, k.pos.y + 5); ctx.stroke();
  }
  ctx.globalAlpha = 1; ctx.lineCap = 'butt';
}

function drawBeaconAndDrops(ctx: CanvasRenderingContext2D, s: BattleState, t: number): void {
  // 3.9: 플레이어와 AI 아군 사령관의 장치를 모두 그린다
  const owners: Array<[MechanicState, string, string]> = [[s.mechanic, s.loadout.mainCommanderId, F.player]];
  if (s.ally?.mechanic) owners.push([s.ally.mechanic, s.ally.commanderId, F.ally]);
  for (const [ms, cid, oc] of owners) drawOwnerMechanic(ctx, s, ms, cid, oc, t);
  const col = F.player;
  drawBuildsAndDrops(ctx, s, col);
}

function drawOwnerMechanic(ctx: CanvasRenderingContext2D, s: BattleState, ms: MechanicState, cid: string, col: string, t: number): void {
  const b = ms.beacon;
  if (b) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    ctx.strokeStyle = col; ctx.lineWidth = px(1.6);
    ctx.globalAlpha = 0.55; dashedCircle(ctx, b.x, b.y, 46, 8, t * 20);
    ctx.globalAlpha = 0.9;
    // 아래를 가리키는 겹화살표 = "여기로 떨어진다"
    for (const dy of [-22 - pulse * 6, -10 - pulse * 6]) {
      ctx.beginPath(); ctx.moveTo(b.x - 9, b.y + dy); ctx.lineTo(b.x, b.y + dy + 9); ctx.lineTo(b.x + 9, b.y + dy); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, b.x, b.y, 22, col, 0.35 + 0.25 * pulse);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  drawGates(ctx, ms, t);
  drawWrecks(ctx, s, ms, t);
  drawLens(ctx, ms, cid, t, s.mastery?.[cid === s.loadout.mainCommanderId ? 'player' : 'allyAI']);
  drawCreep(ctx, s, ms, cid, t);
  drawRewindGhosts(ctx, s, ms, cid, t);
  drawEclipse(ctx, s, ms, cid, t);
  drawRemnants(ctx, s, ms, t);
  drawMagnetScrap(ctx, s, ms, t);
}

/** 거대 자석 (3.36): 쓰러진 적이 남긴 쇳덩이 — 녹슨 조각 몇 개 + 노란 점선 테. 녹슬어 갈수록 옅어진다 */
function drawMagnetScrap(ctx: CanvasRenderingContext2D, s: BattleState, ms: MechanicState, t: number): void {
  if (!ms.scrap?.length) return;
  for (const p of ms.scrap) {
    const a = Math.max(0.2, 1 - (s.time - p.at) / 45);
    ctx.globalAlpha = 0.8 * a; ctx.fillStyle = '#6e5038';
    for (let k = 0; k < p.n + 1; k++) {
      const ox = Math.cos(p.at * 7 + k * 2.1) * (4 + k * 2), oy = Math.sin(p.at * 5 + k * 2.1) * (3 + k * 2);
      ctx.fillRect(p.pos.x + ox - 2.5, p.pos.y + oy - 2, 5, 4);
    }
    ctx.strokeStyle = '#ffcf5a'; ctx.lineWidth = px(1.1); ctx.globalAlpha = 0.45 * a;
    dashedCircle(ctx, p.pos.x, p.pos.y, 9 + p.n * 3, 5, t * 25);
  }
  ctx.globalAlpha = 1;
}

/** 망령 일으키기 (3.35): 쓰러진 적의 넋 — 바닥에서 피어오르는 보랏빛 불꽃, 흩어질 때가 되면 옅어진다 */
function drawRemnants(ctx: CanvasRenderingContext2D, s: BattleState, ms: MechanicState, t: number): void {
  if (!ms.remnants?.length) return;
  ctx.globalCompositeOperation = 'lighter';
  for (const r of ms.remnants) {
    const a = Math.max(0.15, 1 - (s.time - r.at) / 25);
    const bob = Math.sin(t * 2.5 + r.at * 3) * 3;
    drawGlow(ctx, r.pos.x, r.pos.y + bob, 14, '#b9a6ff', 0.35 * a);
    ctx.globalAlpha = 0.6 * a; ctx.strokeStyle = '#d4c8ff'; ctx.lineWidth = px(1.3);
    ctx.beginPath(); ctx.moveTo(r.pos.x - 4, r.pos.y + 6); ctx.quadraticCurveTo(r.pos.x - 6, r.pos.y - 4 + bob, r.pos.x, r.pos.y - 10 + bob);
    ctx.quadraticCurveTo(r.pos.x + 6, r.pos.y - 4 + bob, r.pos.x + 4, r.pos.y + 6); ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

/** 일식 (3.34): 검은 원 + 가장자리 금빛 코로나. 끝나 갈수록 옅어진다 */
function drawEclipse(ctx: CanvasRenderingContext2D, s: BattleState, ms: MechanicState, cid: string, t: number): void {
  const e = ms.eclipse;
  if (!e || e.until <= s.time) return;
  const c = commanderById.get(cid);
  const m = c && masteredMechanic(c, s.mastery?.[cid === s.loadout.mainCommanderId ? 'player' : 'allyAI']);
  const R = m?.type === 'eclipse' ? m.radius : 190;
  const k = Math.min(1, (e.until - s.time) / 1.5) * Math.min(1, (s.time - (e.until - (m?.type === 'eclipse' ? m.duration : 14))) / 0.6);
  const g = ctx.createRadialGradient(e.x, e.y, R * 0.2, e.x, e.y, R);
  g.addColorStop(0, 'rgba(8,6,14,0.62)'); g.addColorStop(0.85, 'rgba(14,10,22,0.5)'); g.addColorStop(1, 'rgba(14,10,22,0)');
  ctx.globalAlpha = k; ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(e.x, e.y, R, 0, TAU); ctx.fill();
  edgeRing(ctx, e.x, e.y, R * 0.97, '#ffb04a', k * (0.75 + 0.15 * Math.sin(t * 2.5)));
  ctx.lineWidth = px(2);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + t * 0.2, l = 10 + 8 * Math.sin(t * 3 + i * 1.7);
    ctx.globalAlpha = k * 0.4;
    ctx.beginPath(); ctx.moveTo(e.x + Math.cos(a) * R * 0.97, e.y + Math.sin(a) * R * 0.97);
    ctx.lineTo(e.x + Math.cos(a) * (R * 0.97 + l), e.y + Math.sin(a) * (R * 0.97 + l)); ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

/** 되감기 (3.33): 충전이 차면 내 병력이 돌아갈 자리(몇 초 전)를 옅은 하늘색 점으로 */
function drawRewindGhosts(ctx: CanvasRenderingContext2D, s: BattleState, ms: MechanicState, cid: string, t: number): void {
  if (!ms.hist?.length || ms.charge < 1) return;
  const c = commanderById.get(cid);
  const sec = c?.mechanic?.type === 'rewind' ? c.mechanic.seconds : 5;
  let snap = ms.hist[0];
  for (const e of ms.hist) if (e.t <= s.time - sec + 0.01) snap = e;
  ctx.strokeStyle = '#9ff6ff'; ctx.lineWidth = px(1.2);
  ctx.globalAlpha = 0.35 + 0.1 * Math.sin(t * 3);
  for (const [, , x, y] of snap.u) { ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.stroke(); }
  ctx.globalAlpha = 1;
}

/** 산란 둥지 점막 (3.32): 둥지 둘레의 울퉁불퉁한 연두색 막 + 안쪽으로 맥동하는 핏줄 */
function drawCreep(ctx: CanvasRenderingContext2D, s: BattleState, ms: MechanicState, cid: string, t: number): void {
  if (!ms.nests?.length) return;
  const c = commanderById.get(cid);
  const m = c && masteredMechanic(c, s.mastery?.[cid === s.loadout.mainCommanderId ? 'player' : 'allyAI']);
  const nm = m?.type === 'spawnNest' ? m : undefined;
  for (const id of ms.nests) {
    const n = s.units.find((u) => u.uid === id && u.hp > 0);
    if (!n) continue;
    // 3.36.3: 심을 때 1.5초 동안 첫 크기로 돋고, 그 뒤 천천히 넓어진다
    const pop = Math.min(1, (s.time - n.spawnedAt) / 1.5);
    const r = (nm ? nm.creepStart + (nm.creepRadius - nm.creepStart) * Math.min(1, Math.max(0, (s.time - n.spawnedAt) / nm.creepGrow)) : 170) * pop; // mechanics.nestCreepRadius 와 같은 식
    ctx.fillStyle = '#5e7a2a';
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    for (let k = 0; k <= 24; k++) {
      const a = (k / 24) * TAU;
      const w = 1 + 0.07 * Math.sin(a * 5 + id) + 0.04 * Math.sin(a * 9 + t * 0.8);
      const x = n.pos.x + Math.cos(a) * r * w, y = n.pos.y + Math.sin(a) * r * w;
      if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.fill();
    ctx.strokeStyle = 'rgba(8,8,6,1)'; ctx.lineWidth = px(4); ctx.globalAlpha = 0.3; ctx.stroke();
    ctx.strokeStyle = '#b8e05a'; ctx.lineWidth = px(2.2);
    ctx.globalAlpha = 0.7; ctx.stroke();
    // 핏줄: 둥지에서 바깥으로 뻗는 선, 맥동이 바깥으로 흘러간다
    ctx.globalAlpha = 0.35; ctx.lineWidth = px(1.1);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU + id * 0.7;
      const ph = (t * 0.5 + k / 7) % 1;
      ctx.beginPath();
      ctx.moveTo(n.pos.x + Math.cos(a) * n.radius, n.pos.y + Math.sin(a) * n.radius);
      ctx.quadraticCurveTo(n.pos.x + Math.cos(a + 0.3) * r * 0.5, n.pos.y + Math.sin(a + 0.3) * r * 0.5, n.pos.x + Math.cos(a) * r * 0.85, n.pos.y + Math.sin(a) * r * 0.85);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(n.pos.x + Math.cos(a) * r * 0.85 * ph, n.pos.y + Math.sin(a) * r * 0.85 * ph, 2.4, 0, TAU);
      ctx.fillStyle = '#d8f29a'; ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawBuildsAndDrops(ctx: CanvasRenderingContext2D, s: BattleState, col: string): void {
  // 짓는 중인 방어 시설: 바닥 표시 + 진행 고리
  for (const bd of s.builds) {
    const p = Math.max(0, Math.min(1, 1 - (bd.at - s.time) / bd.total));
    ctx.globalAlpha = 0.35; ctx.strokeStyle = col; ctx.lineWidth = px(1.5);
    dashedCircle(ctx, bd.pos.x, bd.pos.y, 20, 8, F.t * 30);
    ctx.globalAlpha = 0.95; ctx.lineWidth = px(4); ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.arc(bd.pos.x, bd.pos.y, 20, -Math.PI / 2, -Math.PI / 2 + TAU * p); ctx.stroke();
    ctx.globalAlpha = 0.25 + 0.5 * p; ctx.fillStyle = '#9f9d97';
    ctx.fillRect(bd.pos.x - 8 * p, bd.pos.y - 8 * p, 16 * p, 16 * p);
  }
  for (const d of s.drops) {
    const p = Math.max(0, Math.min(1, 1 - (d.at - s.time) / d.total)); // 0 = 막 출발, 1 = 착지
    const h = (1 - p) * 320;
    // 그림자: 가까워질수록 진하고 작아진다
    ctx.globalAlpha = 0.15 + 0.35 * p; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(d.pos.x, d.pos.y, 10 + (1 - p) * 18, 5 + (1 - p) * 9, 0, 0, TAU); ctx.fill();
    if (groundMode) {
      // 3D: 내릴 자리 고리만 (포드는 입체로)
      ctx.globalAlpha = 0.5 + 0.4 * p; ctx.strokeStyle = col; ctx.lineWidth = px(1.6);
      dashedCircle(ctx, d.pos.x, d.pos.y, 16, 6, F.t * 20);
      continue;
    }
    // 불꽃 꼬리 + 포드
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = col; ctx.lineWidth = px(3); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(d.pos.x, d.pos.y - h - 60); ctx.lineTo(d.pos.x, d.pos.y - h); ctx.stroke();
    drawGlow(ctx, d.pos.x, d.pos.y - h, 14, col, 0.8);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#e3e1db';
    ctx.beginPath(); ctx.moveTo(d.pos.x, d.pos.y - h + 9); ctx.lineTo(d.pos.x + 6, d.pos.y - h - 6); ctx.lineTo(d.pos.x - 6, d.pos.y - h - 6); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** 유닛 아래 바닥 표시 */
function drawUnitDecals(ctx: CanvasRenderingContext2D, s: BattleState, sel: ReadonlySet<number>): void {
  const showHolding = s.modifiers.player.some((m) => m.whenHolding);
  for (const u of s.units) {
    if (u.controller === 'defense' && visible(u.pos.x, u.pos.y, 60)) {
      // 방어 시설: 네모난 콘크리트 받침
      const r = u.radius + 6;
      ctx.globalAlpha = 0.9; ctx.fillStyle = '#33312b'; ctx.fillRect(u.pos.x - r, u.pos.y - r, r * 2, r * 2);
      ctx.globalAlpha = 0.7; ctx.strokeStyle = F.player; ctx.lineWidth = px(1.5); ctx.strokeRect(u.pos.x - r, u.pos.y - r, r * 2, r * 2);
      ctx.globalAlpha = 1;
      continue;
    }
    if (u.controller !== 'player' || !visible(u.pos.x, u.pos.y, 260)) continue;
    const r = u.radius;
    // 공성: 네 방향 지지대 (전개 중엔 펼쳐지는 중)
    if (u.siegeState !== 'mobile') {
      const def = unitById.get(u.defId);
      const T = def?.siege?.deployTime ?? 1;
      const k = u.siegeState === 'sieged' ? 1 : u.siegeState === 'deploying' ? 1 - u.siegeTimer / T : u.siegeTimer / T;
      ctx.strokeStyle = F.player; ctx.lineWidth = px(3); ctx.globalAlpha = 0.85;
      for (let i = 0; i < 4; i++) {
        const a = u.facing + Math.PI / 4 + (i * Math.PI) / 2;
        const len = r * (0.9 + 0.8 * k);
        ctx.beginPath(); ctx.moveTo(u.pos.x + Math.cos(a) * r * 0.6, u.pos.y + Math.sin(a) * r * 0.6);
        ctx.lineTo(u.pos.x + Math.cos(a) * len, u.pos.y + Math.sin(a) * len); ctx.stroke();
      }
      if (u.siegeState === 'sieged' && sel.has(u.uid)) {
        ctx.globalAlpha = 0.3; ctx.lineWidth = px(1.2);
        dashedCircle(ctx, u.pos.x, u.pos.y, u.stats.attackRange, 10, 0);
      }
      ctx.globalAlpha = 1;
    }
    // 진형 유지: 육각 방패판 (로건 패시브가 걸린 전투에서만)
    if (showHolding && u.holding) {
      ctx.save(); ctx.translate(u.pos.x, u.pos.y);
      ctx.globalAlpha = 0.22; ctx.fillStyle = F.player; hexPath(ctx, r + 7, Math.PI / 6); ctx.fill();
      ctx.globalAlpha = 0.6; ctx.strokeStyle = F.player; ctx.lineWidth = px(1.2); ctx.stroke();
      ctx.restore(); ctx.globalAlpha = 1;
    }
    // 오라 범위: 아주 옅게
    const aura = unitById.get(u.defId)?.aura;
    if (aura) {
      ctx.globalAlpha = 0.07; ctx.fillStyle = F.player;
      ctx.beginPath(); ctx.arc(u.pos.x, u.pos.y, aura.radius, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.25; ctx.strokeStyle = F.player; ctx.lineWidth = px(1);
      ctx.beginPath(); ctx.arc(u.pos.x, u.pos.y, aura.radius, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}

function drawMarkers(ctx: CanvasRenderingContext2D, overlay: RenderOverlay): void {
  for (const m of overlay.markers) {
    if (m.age >= 0.8) continue;
    const t = m.age / 0.8;
    const c = m.kind === 'move' ? '#7dffb0' : '#ff5a4a';
    ctx.strokeStyle = c; ctx.globalAlpha = 1 - t; ctx.lineWidth = px(2);
    ctx.beginPath(); ctx.arc(m.pos.x, m.pos.y, 6 + 24 * t, 0, TAU); ctx.stroke();
    const s = 4;
    ctx.beginPath();
    ctx.moveTo(m.pos.x - s, m.pos.y - s); ctx.lineTo(m.pos.x + s, m.pos.y + s);
    ctx.moveTo(m.pos.x + s, m.pos.y - s); ctx.lineTo(m.pos.x - s, m.pos.y + s);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawAim(ctx: CanvasRenderingContext2D, aim: NonNullable<RenderOverlay['aim']>): void {
  const c = aim.valid ? aim.color : '#ff4a3a';
  const tg = aim.targeting;
  // 설치 가능 구역 (방어 시설)
  if (aim.zones && aim.unionZones) {
    // 3.37 고유 장치: 아군 둘레 '놓을 수 있는 곳'을 한 덩어리로 옅게 칠한다
    ctx.fillStyle = aim.color; ctx.globalAlpha = 0.11;
    ctx.beginPath();
    for (const z of aim.zones) { ctx.moveTo(z.pos.x + z.r, z.pos.y); ctx.arc(z.pos.x, z.pos.y, z.r, 0, TAU); }
    ctx.fill();
    ctx.strokeStyle = aim.color; ctx.lineWidth = px(1.2); ctx.globalAlpha = 0.16;
    ctx.stroke();
  } else if (aim.zones) {
    ctx.strokeStyle = aim.color; ctx.fillStyle = aim.color; ctx.lineWidth = px(1.5);
    for (const z of aim.zones) {
      ctx.globalAlpha = 0.06; ctx.beginPath(); ctx.arc(z.pos.x, z.pos.y, z.r, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.5; dashedCircle(ctx, z.pos.x, z.pos.y, z.r, 14, F.t * 10);
    }
  }
  ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = px(2);
  if (tg.type === 'point') {
    ctx.globalAlpha = 0.2; ctx.beginPath(); ctx.arc(aim.pos.x, aim.pos.y, tg.previewRadius, 0, TAU); ctx.fill();
    // 3.37: 밝은 바닥에서도 보이게 어두운 테두리를 먼저 깔고 굵은 점선을 올린다
    ctx.strokeStyle = 'rgba(8,8,6,0.75)'; ctx.lineWidth = px(5); ctx.globalAlpha = 0.8;
    ctx.beginPath(); ctx.arc(aim.pos.x, aim.pos.y, tg.previewRadius, 0, TAU); ctx.stroke();
    ctx.strokeStyle = c; ctx.lineWidth = px(2.6); ctx.globalAlpha = 1;
    dashedCircle(ctx, aim.pos.x, aim.pos.y, tg.previewRadius, 10, -F.t * 20);
    const k = Math.min(18, tg.previewRadius * 0.4);
    ctx.beginPath();
    ctx.moveTo(aim.pos.x - k, aim.pos.y); ctx.lineTo(aim.pos.x + k, aim.pos.y);
    ctx.moveTo(aim.pos.x, aim.pos.y - k); ctx.lineTo(aim.pos.x, aim.pos.y + k);
    ctx.stroke();
  } else if (tg.type === 'line') {
    ctx.save(); ctx.translate(aim.pos.x, aim.pos.y); ctx.rotate(aim.dir);
    ctx.globalAlpha = 0.14; ctx.fillRect(0, -tg.width / 2, tg.length, tg.width);
    ctx.globalAlpha = 0.9; ctx.strokeRect(0, -tg.width / 2, tg.length, tg.width);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(tg.length, 0); ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/* ───────────────────────── 화면 공간 ───────────────────────── */

let vignetteGrad: CanvasGradient | null = null;
let vignetteKey = '';

function drawVignette(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const key = `${w}x${h}`;
  if (!vignetteGrad || key !== vignetteKey) {
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.hypot(w, h) * 0.58);
    g.addColorStop(0, 'rgba(10,8,2,0)');
    g.addColorStop(1, 'rgba(10,8,2,0.55)');
    vignetteGrad = g; vignetteKey = key;
  }
  ctx.fillStyle = vignetteGrad;
  ctx.fillRect(0, 0, w, h);
}

/** 바닥의 자재 잔해: 작은 금속 조각 무더기. 사라지기 5초 전부터 깜빡임 */
function drawSalvage(ctx: CanvasRenderingContext2D, state: BattleState, t: number): void {
  for (const g of state.salvage) {
    if (!visible(g.pos.x, g.pos.y, 30)) continue;
    const left = g.until - state.time;
    ctx.globalAlpha = left < 5 ? 0.4 + 0.4 * Math.abs(Math.sin(t * 6)) : 0.9;
    const r = Math.min(14, 5 + Math.sqrt(g.amount) * 1.6);
    ctx.fillStyle = '#d5d3cd';
    ctx.strokeStyle = '#6b6963'; ctx.lineWidth = px(1);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + g.pos.x * 0.01;
      const x = g.pos.x + Math.cos(a) * r * 0.45, y = g.pos.y + Math.sin(a) * r * 0.45;
      ctx.beginPath(); ctx.moveTo(x, y - r * 0.5); ctx.lineTo(x + r * 0.45, y + r * 0.3); ctx.lineTo(x - r * 0.4, y + r * 0.35); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

/** 떠오르는 자재 숫자 (화면 크기 고정 글씨) */
function drawFloatTexts(ctx: CanvasRenderingContext2D, state: BattleState): void {
  if (!state.floatTexts.length) return;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  for (const f of state.floatTexts) {
    const life = f.big ? 2.5 : 1.2;
    const k = f.age / life;
    const y = f.pos.y - px(20 + k * (f.big ? 50 : 30));
    ctx.globalAlpha = Math.max(0, 1 - k * k);
    ctx.font = `${f.big ? 700 : 600} ${px(f.big ? 17 : 13)}px sans-serif`;
    ctx.lineWidth = px(3); ctx.strokeStyle = 'rgba(18,16,10,0.9)';
    ctx.strokeText(f.text, f.pos.x, y);
    ctx.fillStyle = f.big ? '#f0e6c8' : '#d5d3cd';
    ctx.fillText(f.text, f.pos.x, y);
  }
  ctx.globalAlpha = 1;
}

/** 집결지 깃발: 새로 나온 병력이 모이는 곳 */
function drawRally(ctx: CanvasRenderingContext2D, p: Vec2, t: number): void {
  const k = px(1);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * 3);
  ctx.strokeStyle = F.player; ctx.lineWidth = px(1.5);
  ctx.setLineDash([px(5), px(5)]);
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#e3e1db'; ctx.lineWidth = px(2);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -30 * k); ctx.stroke();
  ctx.fillStyle = F.player;
  const wave = Math.sin(t * 5) * 2 * k;
  ctx.beginPath(); ctx.moveTo(0, -30 * k); ctx.lineTo(18 * k, -25 * k + wave); ctx.lineTo(0, -19 * k); ctx.closePath(); ctx.fill();
  ctx.restore();
}

/* ───────────── 폭발 그을음 자국 (0.13.0) ───────────── */

const SCORCH_SCALE = 0.5;
const scorchCache = new WeakMap<BattleState, { cv: HTMLCanvasElement; g: CanvasRenderingContext2D; seen: WeakSet<object>; n: number }>();

/** 막 생긴 큰 섬광(폭발) 자리에 그을음을 찍어 두고, 바닥 위에 깐다. 전투마다 새 판 */
function drawScorch(ctx: CanvasRenderingContext2D, state: BattleState, mission: MissionDef): void {
  let sc = scorchCache.get(state);
  if (!sc) {
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(mission.map.width * SCORCH_SCALE); cv.height = Math.ceil(mission.map.height * SCORCH_SCALE);
    sc = { cv, g: cv.getContext('2d')!, seen: new WeakSet(), n: 0 };
    scorchCache.set(state, sc);
  }
  for (const q of state.particles) {
    if (q.kind !== 'flash' || q.size < 26 || q.maxLife - q.life > 0.08 || sc.seen.has(q)) continue;
    sc.seen.add(q);
    const g = sc.g, k = SCORCH_SCALE;
    const r = Math.min(90, q.size * 0.55) * k;
    const x = q.pos.x * k, y = q.pos.y * k;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(6,8,10,0.55)');
    grad.addColorStop(0.6, 'rgba(18,16,14,0.3)');
    grad.addColorStop(1, 'rgba(18,16,14,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    // 바깥으로 튄 파편 자국
    g.strokeStyle = 'rgba(8,10,12,0.35)'; g.lineWidth = 1;
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + (q.pos.x % 7);
      g.moveTo(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5);
      g.lineTo(x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * 1.25);
    }
    g.stroke();
    sc.n++;
  }
  if (sc.n) ctx.drawImage(sc.cv, 0, 0, mission.map.width, mission.map.height);
}

/* ───────────────────────── 진입점 ───────────────────────── */

export function renderBattle(
  ctx: CanvasRenderingContext2D, state: BattleState, mission: MissionDef,
  camera: Camera, vp: Viewport, overlay: RenderOverlay, theme: RenderTheme, realTime: number,
): void {
  ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.setLineDash([]);
  ctx.fillStyle = '#181610';
  ctx.fillRect(0, 0, vp.width, vp.height);

  // 프레임 값 갱신
  const z = camera.zoom;
  lightCount = 0;
  F.zoom = z; F.dpr = vp.dpr; F.t = realTime; F.player = theme.player; F.ally = ALLY_COLOR; F.enemy = theme.enemy;
  F.minX = camera.x - vp.width / 2 / z; F.maxX = camera.x + vp.width / 2 / z;
  F.minY = camera.y - vp.height / 2 / z; F.maxY = camera.y + vp.height / 2 / z;

  // 화면 흔들림
  const amp = state.shake * 14;
  const jx = amp > 0 ? (Math.sin(realTime * 73.1) + Math.sin(realTime * 41.7 + 1.3)) * 0.5 * amp : 0;
  const jy = amp > 0 ? (Math.sin(realTime * 67.9 + 2.1) + Math.sin(realTime * 53.3)) * 0.5 * amp : 0;
  ctx.translate(vp.width / 2 + jx, vp.height / 2 + jy);
  ctx.scale(z, z);
  ctx.translate(-camera.x, -camera.y);

  const mc = getCache(mission);
  drawBackground(ctx, mc, mission);
  if (renderOpts.scorch) drawScorch(ctx, state, mission);
  if (mission.map.paths.length > 0) drawRails(ctx, mc);

  // 지점
  ctx.lineJoin = 'round';
  for (const p of mission.map.points) drawPoint(ctx, p, state.points[p.id], mission);
  drawObjectiveMarker(ctx, mission, state, realTime);
  drawBeaconAndDrops(ctx, state, realTime);

  // 지상 효과
  for (const e of state.effects) if (!e.done) drawGroundEffect(ctx, e);

  // 선택 링 (유닛 아래)
  const sel = overlay.selected;
  if (sel.size > 0) {
    ctx.strokeStyle = SELECT_COLOR; ctx.fillStyle = SELECT_COLOR; ctx.lineWidth = px(1.8);
    for (const u of state.units) if (sel.has(u.uid)) drawPathHint(ctx, u);
    for (const u of state.units) {
      if (!sel.has(u.uid) || !visible(u.pos.x, u.pos.y, 60)) continue;
      const rr = u.radius + 4;
      ctx.globalAlpha = 0.14; ctx.beginPath(); ctx.arc(u.pos.x, u.pos.y, rr, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.95; ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // 유닛 아래 표시: 공성 지지대 · 진형 유지 판 · 오라 범위
  drawUnitDecals(ctx, state, sel);

  // 유닛 (y 정렬 없이 배열 순서 — 비용 절감)
  for (const u of state.units) {
    if (!visible(u.pos.x, u.pos.y, 70)) continue;
    const def = unitById.get(u.defId);
    drawUnit(ctx, u, def, !!def && def.tags.includes('boss'), state.time);
  }
  for (const u of state.units) {
    if (!visible(u.pos.x, u.pos.y, 70)) continue;
    drawUnitBars(ctx, u, u.radius, sel.has(u.uid));
  }

  // 투사체
  ctx.lineCap = 'round';
  for (const p of state.projectiles) drawProjectile(ctx, p);

  // 파티클: 일반 합성 → 가산 합성
  for (const q of state.particles) {
    if (q.life <= 0 || !visible(q.pos.x, q.pos.y, 100)) continue;
    drawParticleNormal(ctx, q, Math.max(0, Math.min(1, q.life / q.maxLife)));
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const q of state.particles) {
    if (q.life <= 0 || !visible(q.pos.x, q.pos.y, 100)) continue;
    drawParticleAdditive(ctx, q, Math.max(0, Math.min(1, q.life / q.maxLife)));
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  // 공중 효과 (빔)
  for (const e of state.effects) if (!e.done) drawAirEffect(ctx, e);

  // 명령 표시 · 조준
  if (state.rally) drawRally(ctx, state.rally, realTime);
  drawSalvage(ctx, state, realTime);
  drawFloatTexts(ctx, state);
  drawMarkers(ctx, overlay);
  if (overlay.aim) drawAim(ctx, overlay.aim);

  // 화면 공간
  ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
  if (overlay.aim && overlay.aim.targeting.type === 'global') {
    ctx.globalAlpha = 0.06; ctx.fillStyle = overlay.aim.valid ? overlay.aim.color : '#ff4a3a';
    ctx.fillRect(0, 0, vp.width, vp.height); ctx.globalAlpha = 1;
  }
  drawVignette(ctx, vp.width, vp.height);
  const b = overlay.dragBox;
  if (b) {
    const x = Math.min(b.x0, b.x1), y = Math.min(b.y0, b.y1);
    const w = Math.abs(b.x1 - b.x0), h = Math.abs(b.y1 - b.y0);
    ctx.fillStyle = 'rgba(125,255,176,0.12)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#7dffb0'; ctx.lineWidth = 1.2; ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  }
  if (state.flash > 0) {
    ctx.globalAlpha = Math.min(1, state.flash * 0.5);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, vp.width, vp.height);
    ctx.globalAlpha = 1;
  }
}

/* ───────────── 3D 전장용 (2.3.0) ───────────── */

/**
 * 3D 지형 위에 덧칠할 바닥 표시층. rect(월드 px) 영역을 cw×ch 캔버스에 그린다.
 * 선 굵기는 2D 와 같게 보이도록 화면 배율(zoom) 기준으로 잡는다.
 */
/** 3D 바닥 층의 팀 받침 모양 (화면 방향 시안에서 바꾼다) */
export const groundRingStyle = { fill: 0.04, stroke: 0.26, width: 1.8, player: '' as string, enemy: '' as string };

export function renderGroundLayer(
  ctx: CanvasRenderingContext2D, state: BattleState, mission: MissionDef,
  rect: { x: number; y: number; w: number; h: number }, cw: number, ch: number, zoom: number,
  overlay: RenderOverlay, theme: RenderTheme, realTime: number,
): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.setLineDash([]);
  ctx.clearRect(0, 0, cw, ch);
  lightCount = 0;
  const gpu = renderOpts.gpu; renderOpts.gpu = false; // 빛도 바닥 층에 바로 그린다
  groundMode = true;
  const RS = groundRingStyle;
  const pc = RS.player || theme.player;
  F.zoom = zoom; F.dpr = 1; F.t = realTime; F.player = pc; F.ally = ALLY_COLOR; F.enemy = RS.enemy || theme.enemy;
  F.minX = rect.x; F.maxX = rect.x + rect.w; F.minY = rect.y; F.maxY = rect.y + rect.h;
  ctx.setTransform(cw / rect.w, 0, 0, ch / rect.h, -rect.x * cw / rect.w, -rect.y * ch / rect.h);

  const mc = getCache(mission);
  if (mission.map.paths.length > 0) drawRails(ctx, mc);
  ctx.lineJoin = 'round';
  for (const p of mission.map.points) drawPoint(ctx, p, state.points[p.id], mission);
  drawObjectiveMarker(ctx, mission, state, realTime);
  drawBeaconAndDrops(ctx, state, realTime);
  for (const e of state.effects) if (!e.done) drawGroundEffect(ctx, e);

  const sel = overlay.selected;
  for (const u of state.units) if (sel.has(u.uid)) drawPathHint(ctx, u);
  ctx.lineWidth = px(RS.width);
  for (const u of state.units) {
    if (u.hp <= 0 || !visible(u.pos.x, u.pos.y, 60)) continue;
    const isSel = sel.has(u.uid);
    const own = u.controller === 'player' || u.controller === 'defense';
    const ally = !own && u.side !== 'enemy';
    const c = isSel ? SELECT_COLOR : u.side === 'enemy' ? F.enemy : own ? F.player : F.ally;
    const rr = u.radius + 4;
    ctx.strokeStyle = c; ctx.fillStyle = c;
    ctx.globalAlpha = isSel ? Math.max(0.16, RS.fill) : RS.fill; ctx.beginPath(); ctx.arc(u.pos.x, u.pos.y, rr, 0, TAU); ctx.fill();
    ctx.globalAlpha = isSel ? 0.95 : u.side === 'enemy' ? Math.max(0.4, RS.stroke) : RS.stroke;
    // AI 아군: 점선 고리 (색을 못 가려도 모양으로 구분)
    if (ally && !isSel) { ctx.setLineDash([rr * 0.5, rr * 0.35]); ctx.stroke(); ctx.setLineDash([]); } else ctx.stroke();
  }
  ctx.globalAlpha = 1;
  drawUnitDecals(ctx, state, sel);

  // 고리 파티클(충격파)은 바닥에 그린다
  ctx.globalCompositeOperation = 'lighter';
  for (const q of state.particles) {
    if (q.kind !== 'ring' || q.life <= 0 || !visible(q.pos.x, q.pos.y, 100)) continue;
    drawParticleAdditive(ctx, q, Math.max(0, Math.min(1, q.life / q.maxLife)));
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  for (const e of state.effects) if (!e.done) drawAirEffect(ctx, e);

  if (state.rally) drawRally(ctx, state.rally, realTime);
  drawSalvage(ctx, state, realTime);
  drawMarkers(ctx, overlay);
  if (overlay.aim) drawAim(ctx, overlay.aim);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  renderOpts.gpu = gpu;
  groundMode = false;
}

/**
 * 3D 화면 위 2D 덧그림(체력 막대·떠오르는 숫자·끌어 선택 상자·번쩍임).
 * project: 월드 px + 높이(m) → 화면 CSS px (화면 밖이면 null)
 */
export function renderScreenOverlay(
  ctx: CanvasRenderingContext2D, state: BattleState, mission: MissionDef, zoom: number, theme: RenderTheme, vp: Viewport, overlay: RenderOverlay,
  project: (x: number, y: number, h: number) => { x: number; y: number } | null,
  topOf: (u: UnitState) => number,
): void {
  ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.setLineDash([]);
  ctx.clearRect(0, 0, vp.width, vp.height);
  // 지점 이름
  ctx.font = '600 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.lineJoin = 'round';
  for (const p of mission.map.points) {
    if (!p.label) continue;
    const sc = project(p.pos.x, p.pos.y, 0);
    if (!sc || sc.x < -80 || sc.y < -40 || sc.x > vp.width + 80 || sc.y > vp.height + 40) continue;
    const st = state.points[p.id];
    const owner = p.kind === 'playerBase' ? 'player' : p.kind === 'core' || p.kind === 'spawn' ? 'enemy' : st?.owner ?? null;
    const sz = Math.max(16, Math.min(46, p.radius * 0.45));
    const y = sc.y + Math.min(p.radius, sz * 1.6) * zoom * 0.75 + 6;
    const w = ctx.measureText(p.label).width / 2 + 4;
    if (underHud(overlay.hud, sc.x - w, y - 2, sc.x + w, y + 16)) continue; // 화면 정보 창 밑으로 파고들지 않게
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(18,16,10,0.85)';
    ctx.strokeText(p.label, sc.x, y);
    ctx.fillStyle = owner ? colors(owner === 'player' ? theme.player : theme.enemy).light : '#c9c3b3';
    ctx.fillText(p.label, sc.x, y);
    const ps = pointStatus(p.kind, st);
    if (ps) {
      // 상태 꼬리표: 색 띠 위에 글자 (확보·적 점령·점령 중 n%·미확보)
      ctx.font = '700 13px sans-serif';
      const tw = ctx.measureText(ps.text).width / 2 + 6, ty = y + 17;
      const tc = ps.tone === 'player' ? theme.player : ps.tone === 'enemy' ? theme.enemy : '#8a8578';
      ctx.globalAlpha = 0.85; ctx.fillStyle = 'rgba(14,16,19,0.8)'; ctx.fillRect(sc.x - tw, ty - 2, tw * 2, 18);
      ctx.globalAlpha = 1; ctx.fillStyle = tc; ctx.fillRect(sc.x - tw, ty - 2, 3, 18);
      ctx.fillStyle = ps.tone === 'neutral' ? '#d8d4c8' : colors(tc).light;
      ctx.fillText(ps.text, sc.x + 1, ty);
      ctx.font = '600 12px sans-serif';
    }
  }
  const sel = overlay.selected;
  for (const u of state.units) {
    if (u.hp <= 0) continue;
    const hasShield = !!u.stats.maxShield;
    const isSel = sel.has(u.uid);
    if (u.hp >= u.stats.maxHp && !isSel && !(hasShield && u.shield < (u.stats.maxShield ?? 0))) continue;
    const s = project(u.pos.x, u.pos.y, topOf(u));
    if (!s || s.x < -40 || s.y < -40 || s.x > vp.width + 40 || s.y > vp.height + 40) continue;
    const w = Math.max(18, Math.min(60, u.radius * 1.6));
    const ratio = u.hp / u.stats.maxHp;
    bar(ctx, s.x, s.y, w, 3.5, ratio, ratio > 0.5 ? '#7dffb0' : ratio > 0.25 ? '#ffd24d' : '#ff5a4a');
    if (hasShield) bar(ctx, s.x, s.y - 6, w, 2.8, u.shield / (u.stats.maxShield as number), '#5fe6ff');
  }
  if (state.floatTexts.length) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (const f of state.floatTexts) {
      const life = f.big ? 2.5 : 1.2;
      const k = f.age / life;
      const s = project(f.pos.x, f.pos.y, 2);
      if (!s) continue;
      const y = s.y - (20 + k * (f.big ? 50 : 30));
      ctx.globalAlpha = Math.max(0, 1 - k * k);
      ctx.font = `${f.big ? 700 : 600} ${f.big ? 17 : 13}px sans-serif`;
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(18,16,10,0.9)';
      ctx.strokeText(f.text, s.x, y);
      ctx.fillStyle = f.big ? '#f0e6c8' : '#d5d3cd';
      ctx.fillText(f.text, s.x, y);
    }
    ctx.globalAlpha = 1;
  }
  if (overlay.aim && overlay.aim.targeting.type === 'global') {
    ctx.globalAlpha = 0.06; ctx.fillStyle = overlay.aim.valid ? overlay.aim.color : '#ff4a3a';
    ctx.fillRect(0, 0, vp.width, vp.height); ctx.globalAlpha = 1;
  }
  const b = overlay.dragBox;
  if (b) {
    const x = Math.min(b.x0, b.x1), y = Math.min(b.y0, b.y1);
    const w = Math.abs(b.x1 - b.x0), h = Math.abs(b.y1 - b.y0);
    ctx.fillStyle = 'rgba(125,255,176,0.12)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#7dffb0'; ctx.lineWidth = 1.2; ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  }
  if (state.flash > 0) {
    ctx.globalAlpha = Math.min(1, state.flash * 0.5);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, vp.width, vp.height); ctx.globalAlpha = 1;
  }
}
