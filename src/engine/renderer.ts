/**
 * 전장 덧그림 — 3D 전장 위·아래에 Canvas 2D 로 그리는 표시층 (3.44 에서 2D 전장 그리기는 걷어 냈다).
 *  - renderGroundLayer: 3D 지형 위에 덧칠하는 바닥 표시 (지점·길·선택 고리·범위·조준)
 *  - renderScreenOverlay: 화면 위 체력 막대·지점 이름·떠오르는 숫자
 *
 * 성능 원칙
 * - 정적 배경(맵 면·등고선·장애물)은 미션당 한 번 오프스크린에 그려 캐시한다.
 * - 글로우/그라데이션은 스프라이트로 캐시하고 'lighter' 합성으로 겹친다. shadowBlur/filter 미사용.
 * - 색 문자열 파싱 결과와 레일 Path2D 도 캐시. 프레임 중 객체 할당을 최소화한다.
 */
import { evacShipSpot } from './evacShip';
import { aimHits } from './aimHits';
import { outerArcs, type Ring } from './auraRings';
import { BEAM_HALF, WIND_SWEEP, beamsOf, shelterOutline, warmSpots, shelterShapes, windDir, windFront } from './fieldWorks';
import { layerOfDef } from './janu';
import { masteredMechanic } from '../data/mastery';
import { scaleMechanic } from './areaScale';
import { docMechanic } from './docMechanic';
import { TRAIL_LIFE, TRAIL_R } from './skadiDoc';
import { mailFrac } from './linneaDoc';
import type {
  ActiveEffectState, BattleState, MechanicState, MapPointDef, MissionDef, ParticleState,
  Id, PointState, RenderOverlay, RenderTheme, UnitState, Vec2, Viewport,
} from './types';
import { commanderById, skillById, unitById } from '../data/roster';
import { lookOf } from '../data/skillLooks';
import { resolveGlobal } from './stats';
import { BANISH_FX_TIME } from './rift';
import { EJECT_SURVIVE, SHIELD_R } from './branDoc';
import { EGG_HATCH, arcDoctrine, creepGrowing, creepRadiusOf } from './archeDoc';
import { slDoctrine } from './sillaDoc';
import { drawOdraDoc } from './odraDoc';
import { drawUrshaDoc } from './urshaDoc';
import { drawKshirDoc } from './kshirDoc';
import { drawBoreaDoc } from './boreaDoc';
import { drawMarenDoc } from './marenDoc';
import { vesDoctrine } from './vespaDoc';
import { LG_COLOR, MARCH_R, marchingCitadels } from './loganDoc';
import { underHud } from './types';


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

/** shadows: 바닥 표시의 그림자 (그래픽 품질 '절전'에서 끈다) */
export const renderOpts = { shadows: true };

function drawGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number): void {
  ctx.globalAlpha = alpha;
  ctx.drawImage(glow(color), x - r, y - r, r * 2, r * 2);
}

/* ───────────────────────── 미션 캐시 ───────────────────────── */

interface MissionCache {
  points: Map<string, MapPointDef>;
  rails: Path2D;
  ties: Path2D;
}
const missionCache = new WeakMap<MissionDef, MissionCache>();






function getCache(mission: MissionDef): MissionCache {
  let c = missionCache.get(mission);
  if (c) return c;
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
  c = { points, rails, ties };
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
  if (!st || (kind !== 'relay' && kind !== 'etherNode' && kind !== 'alloyNode' && kind !== 'relic')) return null;
  const pr = Math.max(-1, Math.min(1, st.captureProgress));
  const pct = Math.round(Math.abs(pr) * 100);
  if (st.owner === 'player') return pr < 0.98 ? { text: `빼앗기는 중 ${pct}%`, tone: 'enemy' } : { text: '확보', tone: 'player' };
  if (st.owner === 'enemy') return pr > -0.98 ? { text: `되찾는 중 ${100 - pct}%`, tone: 'player' } : { text: '적 점령', tone: 'enemy' };
  if (pr > 0.01) return { text: `점령 중 ${pct}%`, tone: 'player' };
  if (pr < -0.01) return { text: `적이 점령 중 ${pct}%`, tone: 'enemy' };
  return { text: '미확보', tone: 'neutral' };
}

/** 5.176 봉화 이어달리기: 켜짐 / 켜는 중 n% / 지금 차례 / 다음 차례 */
export function torchStatus(s: BattleState, id: Id, st: PointState | undefined): { text: string; tone: 'player' | 'enemy' | 'neutral' } {
  if (st?.owner === 'player') return { text: '켜짐', tone: 'player' };
  const k = s.torch?.order.indexOf(id) ?? -1, lit = s.torch?.lit ?? 0;
  if (k === lit) return { text: (st?.captureProgress ?? 0) > 0.01 ? `켜는 중 ${Math.round(st!.captureProgress * 100)}%` : '지금 차례', tone: 'player' };
  return k === lit + 1 ? { text: '다음 차례', tone: 'player' } : { text: '', tone: 'neutral' };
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
  if (!ob || (ob.type !== 'capture' && ob.type !== 'destroy' && ob.type !== 'torch')) return;
  const id = ob.type === 'torch' ? state.torch?.order[state.torch.lit] : ob.pointId;
  const p = mission.map.points.find((q) => q.id === id);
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

/* ───────────── 움직이는 목표: 철수 · 추격 · 보스 연전 ───────────── */

/** 철수 지점 색 (하늘빛) · 추격 표적 색 (주황) · 보스 예고 색 (붉음) */
export const GOAL_COLORS = { escape: '#8fe8ff', chase: '#ffa64d', boss: '#ff5a4a' } as const;

/** 네 귀퉁이 꺾쇠 조준선 (천천히 돈다) */
function drawCrosshair(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, t: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t * 0.8);
  ctx.strokeStyle = col; ctx.lineWidth = px(3); ctx.globalAlpha = 0.95; ctx.lineCap = 'square';
  const k = r * 0.45;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(-r, -r + k); ctx.lineTo(-r, -r); ctx.lineTo(-r + k, -r); ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

/** 출구 표시: 붉은 점선 원 + X */
function drawExit(ctx: CanvasRenderingContext2D, p: Vec2, t: number): void {
  const r = 46;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.strokeStyle = GOAL_COLORS.boss; ctx.lineWidth = px(2.5);
  ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t * 4);
  dashedCircle(ctx, 0, 0, r, px(10), t * px(12));
  ctx.globalAlpha = 0.9;
  const k = r * 0.45;
  ctx.beginPath(); ctx.moveTo(-k, -k); ctx.lineTo(k, k); ctx.moveTo(k, -k); ctx.lineTo(-k, k); ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawGoals(ctx: CanvasRenderingContext2D, mission: MissionDef, state: BattleState, t: number): void {
  if (state.outcome !== 'running') return;
  const ob = mission.objectives[state.objectiveIndex];
  if (!ob) return;
  const pts = getCache(mission).points;
  if (ob.type === 'escape') {
    const { pos, radius: r } = ob.zone;
    const C = GOAL_COLORS.escape;
    if (visible(pos.x, pos.y, r + 40)) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, pos.x, pos.y, r * 1.15, C, 0.22 + 0.06 * Math.sin(t * 2));
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.1; ctx.fillStyle = C;
      ctx.beginPath(); ctx.arc(pos.x, pos.y, r, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.9; ctx.strokeStyle = C; ctx.lineWidth = px(2.5);
      dashedCircle(ctx, pos.x, pos.y, r, px(14), -t * px(20));
      // 안쪽으로 오므라드는 고리 (여기로 모이라는 뜻)
      const k = (t * 0.6) % 1;
      ctx.globalAlpha = 0.55 * (1 - k); ctx.lineWidth = px(2);
      ctx.beginPath(); ctx.arc(pos.x, pos.y, r * (1 - k * 0.75), 0, TAU); ctx.stroke();
      // 가운데: 위로 올라가는 꺾쇠 셋 (빠져나가는 곳)
      ctx.lineWidth = px(3); ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const q = ((t * 0.9 + i / 3) % 1);
        const y = pos.y + r * 0.25 - q * r * 0.5;
        ctx.globalAlpha = Math.sin(q * Math.PI) * 0.9;
        ctx.beginPath(); ctx.moveTo(pos.x - r * 0.16, y + r * 0.08); ctx.lineTo(pos.x, y - r * 0.06); ctx.lineTo(pos.x + r * 0.16, y + r * 0.08); ctx.stroke();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    // 지점 안에서 기다리는 병력: 남은 시간만큼 차오르는 고리
    const dwell = state.escape?.obId === ob.id ? state.escape.dwell : null;
    if (dwell) {
      const need = ob.dwell ?? 1;
      ctx.strokeStyle = C; ctx.lineWidth = px(3); ctx.globalAlpha = 0.95;
      for (const u of state.units) {
        const sec = dwell[u.uid];
        if (sec === undefined) continue;
        ctx.beginPath(); ctx.arc(u.pos.x, u.pos.y, u.radius + 9, -Math.PI / 2, -Math.PI / 2 + Math.min(1, sec / need) * TAU); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    return;
  }
  if (ob.type === 'chase') {
    const path = mission.map.paths.find((p) => p.id === ob.pathId);
    if (!path) return;
    const exit = pts.get(path.points[path.points.length - 1]);
    if (exit) drawExit(ctx, exit.pos, t);
    const st = state.chase?.obId === ob.id ? state.chase : null;
    const u = st?.uid != null ? state.units.find((x) => x.uid === st.uid && x.hp > 0) : undefined;
    // 남은 도주로: 표적(아직 안 나왔으면 출발점)부터 출구까지 주황 점선
    const from = u && u.order.type === 'followPath' ? u.order.index : 1;
    const start = u ? u.pos : pts.get(path.points[0])?.pos;
    if (start) {
      ctx.save();
      ctx.strokeStyle = GOAL_COLORS.chase; ctx.lineWidth = px(2.2); ctx.globalAlpha = u ? 0.7 : 0.4;
      ctx.setLineDash([px(10), px(8)]); ctx.lineDashOffset = -t * px(24);
      ctx.beginPath(); ctx.moveTo(start.x, start.y);
      for (let i = from; i < path.points.length; i++) { const p = pts.get(path.points[i]); if (p) ctx.lineTo(p.pos.x, p.pos.y); }
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    if (u) drawCrosshair(ctx, u.pos.x, u.pos.y, u.radius * 1.6 + 26 + Math.sin(t * 5) * 4, st?.warned ? GOAL_COLORS.boss : GOAL_COLORS.chase, t);
    return;
  }
  if (ob.type === 'bossRush') {
    const st = state.bossRush?.obId === ob.id ? state.bossRush : null;
    if (!st) return;
    const boss = st.uid !== null ? state.units.find((x) => x.uid === st.uid && x.hp > 0) : undefined;
    if (boss) { drawCrosshair(ctx, boss.pos.x, boss.pos.y, boss.radius * 1.6 + 30 + Math.sin(t * 3) * 5, GOAL_COLORS.boss, t); return; }
    const next = ob.stages[st.stage];
    if (!next || st.nextAt === null) return;
    const pos = typeof next.spawnAt === 'string' ? pts.get(next.spawnAt)?.pos : next.spawnAt;
    if (!pos || !visible(pos.x, pos.y, 160)) return;
    const left = Math.max(0, st.nextAt - state.time);
    const R = 90;
    ctx.save();
    ctx.strokeStyle = GOAL_COLORS.boss; ctx.lineWidth = px(3);
    ctx.globalAlpha = left <= 5 ? 0.5 + 0.45 * Math.abs(Math.sin(t * 6)) : 0.6;
    dashedCircle(ctx, pos.x, pos.y, R, px(12), t * px(16));
    ctx.globalAlpha = 0.15; ctx.fillStyle = GOAL_COLORS.boss;
    ctx.beginPath(); ctx.arc(pos.x, pos.y, R * Math.min(1, Math.max(0.1, 1 - left / 10)), 0, TAU); ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

/** 화면 위 글자: 철수 지점 이름·추격 표적 꼬리표·보스 출현 초읽기, 그리고 철수 빛기둥 */
function drawGoalLabels(
  ctx: CanvasRenderingContext2D, state: BattleState, mission: MissionDef, vp: Viewport, overlay: RenderOverlay,
  project: (x: number, y: number, h: number) => { x: number; y: number } | null, topOf: (u: UnitState) => number,
): void {
  // 빛기둥: 땅에서 하늘로 곧게 솟았다가 가늘어지며 사라진다
  if (state.evacFx?.length) {
    const ship = evacShipSpot(mission);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of state.evacFx) {
      const k = Math.max(0, Math.min(1, (state.time - f.at) / 1.2));
      if (ship) {
        // 5.177 수송선이 와 있으면 빛 한 덩이가 화물칸 문으로 빨려 들어간다
        const e = k * k * (3 - 2 * k), at = (q: number) => project(f.pos.x + (ship.ramp.x - f.pos.x) * q, f.pos.y + (ship.ramp.y - f.pos.y) * q, 2 + Math.sin(q * Math.PI) * 4);
        const h = at(e), l = at(Math.max(0, e - 0.22));
        if (!h || !l) continue;
        const g = ctx.createLinearGradient(l.x, l.y, h.x, h.y), o = 1 - Math.max(0, k - 0.85) / 0.15;
        g.addColorStop(0, 'rgba(143,232,255,0)'); g.addColorStop(1, `rgba(223,246,255,${(0.9 * o).toFixed(3)})`);
        ctx.strokeStyle = g; ctx.lineCap = 'round'; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(h.x, h.y); ctx.stroke();
        ctx.lineWidth = 3.5; ctx.stroke();
        continue;
      }
      const a = project(f.pos.x, f.pos.y, 0), b = project(f.pos.x, f.pos.y, 22);
      if (!a || !b) continue;
      const w = 16 * (1 - k * 0.7);
      const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      g.addColorStop(0, `rgba(223,246,255,${(0.9 * (1 - k)).toFixed(3)})`);
      g.addColorStop(1, 'rgba(143,232,255,0)');
      ctx.strokeStyle = g; ctx.lineCap = 'round';
      ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.lineWidth = w * 0.35; ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  if (state.outcome !== 'running') return;
  const ob = mission.objectives[state.objectiveIndex];
  if (!ob) return;
  const tag = (x: number, y: number, text: string, col: string) => {
    if (x < -80 || y < -40 || x > vp.width + 80 || y > vp.height + 40) return;
    ctx.font = '700 13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    const w = ctx.measureText(text).width / 2 + 6;
    if (underHud(overlay.hud, x - w, y - 2, x + w, y + 16) || underHud(overlay.marks, x - w, y - 2, x + w, y + 16)) return;
    ctx.globalAlpha = 0.85; ctx.fillStyle = 'rgba(14,16,19,0.8)'; ctx.fillRect(x - w, y - 2, w * 2, 18);
    ctx.globalAlpha = 1; ctx.fillStyle = col; ctx.fillRect(x - w, y - 2, 3, 18);
    ctx.fillText(text, x + 1, y);
  };
  if (ob.type === 'escape') {
    const sc = project(ob.zone.pos.x, ob.zone.pos.y + ob.zone.radius, 0);
    const got = state.escape?.obId === ob.id ? state.escape.count : 0;
    if (sc) tag(sc.x, sc.y + 4, `철수 지점 ${Math.min(got, ob.need)}/${ob.need}`, GOAL_COLORS.escape);
  } else if (ob.type === 'chase') {
    const st = state.chase?.obId === ob.id ? state.chase : null;
    const u = st?.uid != null ? state.units.find((x) => x.uid === st.uid && x.hp > 0) : undefined;
    if (u) {
      const sc = project(u.pos.x, u.pos.y, topOf(u));
      if (sc) tag(sc.x, sc.y - 30, st?.warned ? '도주 표적 · 곧 빠져나감!' : '도주 표적', st?.warned ? GOAL_COLORS.boss : GOAL_COLORS.chase);
    }
  } else if (ob.type === 'bossRush') {
    const st = state.bossRush?.obId === ob.id ? state.bossRush : null;
    const next = st ? ob.stages[st.stage] : undefined;
    if (st && next && st.uid === null && st.nextAt !== null) {
      const pos = typeof next.spawnAt === 'string' ? mission.map.points.find((p) => p.id === next.spawnAt)?.pos : next.spawnAt;
      const sc = pos && project(pos.x, pos.y, 0);
      if (sc) tag(sc.x, sc.y + 10, `보스 출현 ${Math.ceil(Math.max(0, st.nextAt - state.time))}초`, GOAL_COLORS.boss);
    }
  }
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
    case 'relic': {
      // 4.81 중립 시설: 금빛 팔각 받침 + 가운데 별
      drawZone(ctx, p.radius, owner, st);
      ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; ctx.lineTo(Math.cos(a) * s * 0.9, Math.sin(a) * s * 0.9); } ctx.closePath();
      ctx.fillStyle = colors(oc).dark; ctx.fill();
      ctx.strokeStyle = owner ? oc : '#ffd36b'; ctx.lineWidth = px(2.2); ctx.stroke();
      ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? s * 0.22 : s * 0.5; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath();
      ctx.fillStyle = '#ffd36b'; ctx.fill();
      drawCaptureArc(ctx, s * 1.2, st);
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
      // 5.11 우리가 지키는 지점: 우리 색 원과 둘레 점선
      if (p.ally) {
        ctx.strokeStyle = oc; ctx.globalAlpha = 0.22; ctx.lineWidth = px(1.2);
        dashedCircle(ctx, 0, 0, p.radius, 10, 0);
        ctx.globalAlpha = 0.85 + 0.15 * pulse; ctx.lineWidth = px(2.4);
        ctx.beginPath(); ctx.arc(0, 0, s * 0.75, 0, TAU); ctx.stroke();
        ctx.fillStyle = colors(oc).dark; ctx.fill();
        ctx.globalAlpha = 1; ctx.fillStyle = oc; ctx.beginPath(); ctx.arc(0, 0, s * 0.25, 0, TAU); ctx.fill();
        break;
      }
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







/* ───────────────────────── 투사체 ───────────────────────── */



/* ───────────────────────── 파티클 ───────────────────────── */


/** 이보다 큰 고리(px)는 구역 표시로 보고 바닥층에 그린다 */
export const RING_FLOOR = 110;
/** 아레나 전장은 고리 없이 맞춰 둔 화면이라 그대로 둔다 */
const NO_RING = new Set(['grove', 'dusk', 'floe', 'skyway', 'plaza']);
let ringsOn = true;
export const ringsShown = (): boolean => ringsOn;

function drawParticleAdditive(ctx: CanvasRenderingContext2D, q: ParticleState, a: number): void {
  const x = q.pos.x, y = q.pos.y;
  switch (q.kind) {
    case 'spark': {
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
    // 5.100 되살림 (3.44 에서 실수로 지워졌다). 작은 것은 render3d/ultfx/ringVfx.ts 가 그린다
    case 'ring': {
      if (!ringsOn || q.size <= RING_FLOOR) break;
      const p = 1 - a;
      ctx.globalAlpha = a * 0.5 * Math.min(1, p * 8); ctx.strokeStyle = q.color; ctx.lineWidth = px(3) * (0.4 + a);
      ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, q.size * 0.5 * (0.3 + 0.7 * (1 - (1 - p) ** 3))), 0, TAU); ctx.stroke();
      break;
    }
    default: break;
  }
}

/* ───────────────────────── 효과 ───────────────────────── */

/** 5.27.1 바닥까지 입체 연출(ultfx)이 그리는 궁극기: 바닥층은 노란 채움·점선 원을 덧칠하지 않는다 (화면이 노랗게 덮이던 문제) */
const ULT_3D_FLOOR = new Set(['ult_helia', 'ult_velo']);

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
      // 5.27 궁극기의 지연 폭발은 그 궁극기 색으로, 옅게 (헬리아 태양 아래 파란 원이 깔리던 문제)
      const ultCol = e.ult && e.sourceSkillId ? commanderById.get(e.sourceSkillId.slice(4))?.ultimate?.fx?.color : undefined;
      // 5.97 우리 편 스킬의 예고 원은 그 스킬 색으로, 채움은 옅게 (모두 새파란 원판이던 것). 적의 예고는 피해야 하므로 붉고 진한 그대로 둔다
      const own = !ultCol && e.side === 'player' ? skillById.get(e.sourceSkillId ?? e.drawId ?? '')?.fx?.color : undefined;
      const dc = ultCol ?? own ?? col, k = ultCol || e.side === 'player' ? 0.45 : 1;
      if (e.ult && ULT_3D_FLOOR.has(e.sourceSkillId ?? '')) {
        // 끝 폭발 범위만 가는 선 하나로 알린다 (채움 없음)
        ctx.globalAlpha = 0.16 + 0.2 * t; ctx.strokeStyle = dc; ctx.lineWidth = px(1.2);
        ctx.beginPath(); ctx.arc(x, y, fx.radius, 0, TAU); ctx.stroke();
        ctx.globalAlpha = 1;
        break;
      }
      ctx.fillStyle = dc; ctx.globalAlpha = (0.07 + 0.1 * t) * k;
      ctx.beginPath(); ctx.arc(x, y, fx.radius, 0, TAU); ctx.fill();
      ctx.globalAlpha = (0.18 + 0.2 * t) * k; // 카운트다운 채움
      ctx.beginPath(); ctx.arc(x, y, fx.radius * t, 0, TAU); ctx.fill();
      ctx.globalAlpha = (0.5 + 0.4 * pulse) * (ultCol ? 0.7 : 1); ctx.strokeStyle = dc; ctx.lineWidth = px(2);
      dashedCircle(ctx, x, y, fx.radius, 12, -F.t * 20);
      ctx.globalAlpha = 1;
      break;
    }
    case 'zone': {
      if (fx.burn || fx.ignite) break; // 4.75 불·기름 웅덩이는 3D 가 바닥에 납작하게 그린다
      if (e.ult && ULT_3D_FLOOR.has(e.sourceSkillId ?? '')) break; // 5.27.1 입체 연출이 얇은 빛 고리로 범위를 그린다
      if (fx.spin) break; // 4.48: 회전 베기는 3D 연출이 제 바닥 원을 그린다 (보라 원이 겹쳐 보이던 문제)
      const left = fx.duration - e.elapsed;
      const a = Math.min(1, left / 0.6, e.elapsed / 0.2 + 0.2);
      const uc = e.ult && e.sourceSkillId ? commanderById.get(e.sourceSkillId.slice(4))?.ultimate?.fx?.color : undefined;
      // 4.75.1: 보라 한 색 대신 그 스킬의 색 (사령관마다 다르게)
      const sc = e.sourceSkillId && !e.ult ? skillById.get(e.sourceSkillId)?.fx?.color : undefined;
      const zc = uc ?? sc ?? (e.side === 'player' ? '#8fe3ff' : col);
      ctx.fillStyle = zc; ctx.globalAlpha = 0.12 * a * Math.min(1, 200 / fx.radius); // 5.95 넓은 지대는 옅게
      ctx.beginPath(); ctx.arc(x, y, fx.radius, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.7 * a; ctx.strokeStyle = zc; ctx.lineWidth = px(2);
      dashedCircle(ctx, x, y, fx.radius, 14, -F.t * 25);
      ctx.globalAlpha = 0.3 * a; ctx.lineWidth = px(1);
      ctx.beginPath(); ctx.arc(x, y, fx.radius * (0.55 + 0.1 * Math.sin(F.t * 3)), 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
      break;
    }
    case 'banish': {
      // 5.21 접힌 저편 (미로 궁극기): 남빛 소용돌이가 돌며 오므라들고, 빨려 드는 적의 그림자가 나선을 따라 가운데로 작아진다
      const T = BANISH_FX_TIME, age = e.elapsed;
      const k = Math.min(1, age / 0.15) * Math.max(0, Math.min(1, (T - age) / 0.5));
      if (k <= 0) break;
      const R = fx.radius * (1 - 0.55 * Math.min(1, age / T));
      const g = ctx.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, 'rgba(6,10,40,0.75)'); g.addColorStop(0.45, 'rgba(21,38,90,0.4)'); g.addColorStop(1, 'rgba(127,233,255,0)');
      ctx.globalAlpha = k; ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
      const spin = F.t * 5 + age * 4;
      ctx.lineCap = 'round';
      for (let arm = 0; arm < 5; arm++) {
        ctx.strokeStyle = arm % 2 ? '#dffbff' : '#7fe9ff';
        ctx.lineWidth = px(arm % 2 ? 1.6 : 2.8);
        ctx.globalAlpha = k * (arm % 2 ? 0.6 : 0.45);
        ctx.beginPath();
        for (let i = 0; i <= 20; i++) {
          const f = i / 20, a = arm * (TAU / 5) - spin + f * 3.6, rr = R * (0.06 + 0.94 * f);
          const qx = x + Math.cos(a) * rr, qy = y + Math.sin(a) * rr;
          if (i) ctx.lineTo(qx, qy); else ctx.moveTo(qx, qy);
        }
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
      const pt = Math.min(1, age / 0.7);
      if (e.pulled && pt < 1) {
        const ease = pt * pt;
        for (const p of e.pulled) {
          const dx = p.x - x, dy = p.y - y, d0 = Math.hypot(dx, dy), a0 = Math.atan2(dy, dx) - ease * 2.4;
          const qx = x + Math.cos(a0) * d0 * (1 - ease), qy = y + Math.sin(a0) * d0 * (1 - ease);
          const r = Math.max(0.5, p.r * (1 - ease));
          ctx.globalAlpha = 0.85 * (1 - pt); ctx.fillStyle = F.enemy;
          ctx.beginPath(); ctx.arc(qx, qy, r, 0, TAU); ctx.fill();
          ctx.globalAlpha = 0.9 * (1 - pt); ctx.strokeStyle = '#dffbff'; ctx.lineWidth = px(1.4);
          ctx.stroke();
        }
      }
      edgeRing(ctx, x, y, R, '#7fe9ff', k * 0.8);
      ctx.globalAlpha = 1;
      break;
    }
    case 'bombardment': {
      const bc = (e.side === 'player' && !e.ult && e.sourceSkillId ? skillById.get(e.sourceSkillId)?.fx?.color : undefined) ?? col;
      ctx.strokeStyle = bc; ctx.globalAlpha = 0.55 + 0.25 * Math.sin(F.t * 8); ctx.lineWidth = px(2);
      dashedCircle(ctx, x, y, fx.spread, 16, -F.t * 30);
      ctx.globalAlpha = 0.06; ctx.fillStyle = bc;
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
  if (fx.kind !== 'beam' || e.fromUid !== undefined) return; // 4.45 몸에서 나가는 광선은 3D 연출만 (가슴 높이)
  // 5.111 계열이 있는 광선은 모두 3D 연출이 제 모양을 그린다. 바닥 띠는 계열을 모르는 광선에만 (기계 계열까지 칠해 기총 소사·궤도 레이저가 흰 띠에 묻혔다)
  const look = lookOf(e.sourceSkillId);
  if (fx.wave || look) return;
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

/** 숙련·범위 성장(3.45)을 반영한 장치 정의 (mechanics.mechanicOf 와 같은 규칙) */
function grownMechanic(s: BattleState, c: Parameters<typeof masteredMechanic>[0], cid: string) {
  const who = cid === s.loadout.mainCommanderId ? 'player' : 'allyAI';
  const m = masteredMechanic(c, s.mastery?.[who]);
  const g = m && scaleMechanic(m, (s.areaMul?.[who] ?? 1) * resolveGlobal('mechArea', 1, s.modifiers[who]));
  return g && docMechanic(s, who, g); // 서리족 교리가 바꾼 장치 수치
}

/** 집광 렌즈 (3.7): 금빛 원 + 안쪽으로 모이는 빛살 */
function drawLens(ctx: CanvasRenderingContext2D, s: BattleState, ms: MechanicState, cid: string, t: number): void {
  const L = ms.lens;
  if (!L) return;
  const c = commanderById.get(cid);
  const m = c && grownMechanic(s, c, cid);
  const R = ms.lensR ?? (m?.type === 'solarLens' ? m.radius : 170); // 헬리아 교리: 반지름이 다르다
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
  drawMaelstroms(ctx, s, t);
  drawEggs(ctx, s, t);
  drawMines(ctx, s, t);
  drawSpotted(ctx, s, t);
  drawMarch(ctx, s, t);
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
  drawLens(ctx, s, ms, cid, t);
  drawCreep(ctx, s, ms, cid, t);
  drawRewindGhosts(ctx, s, ms, cid, t);
  drawEclipse(ctx, s, ms, cid, t);
  drawBlizzard(ctx, s, ms, cid, t);
  drawDuel(ctx, s, ms, cid, t);
  drawHunt(ctx, s, ms, cid, t);
  drawSanctum(ctx, s, ms, cid, t);
  if (ms === s.mechanic && s.loadout.mainCommanderId === 'halvar') drawHlvBrace(ctx, s);
  if (ms === s.mechanic && s.loadout.mainCommanderId === 'linnea') drawLinMail(ctx, s);
  drawSpring(ctx, s, ms, cid, t);
  if (cid === s.loadout.mainCommanderId && cid === 'borea') drawBoreaDoc(ctx, s, px); // 보레아 「얼음 참호」 교리
  if (cid === s.loadout.mainCommanderId && cid === 'maren') drawMarenDoc(ctx, s, px, t); // 마렌 「물길」 교리
  drawRemnants(ctx, s, ms, t);
  drawMagnetScrap(ctx, s, ms, t);
  drawTanker(ctx, s, ms, cid, t);
}

/** 5.7 공중 급유선: 급유선 둘레에 하늘색 점선 원 (곁의 비행 병력이 급유받는 범위) */
function drawTanker(ctx: CanvasRenderingContext2D, s: BattleState, ms: MechanicState, cid: string, t: number): void {
  const e = ms.tanker;
  if (!e || e.until <= s.time) return;
  const u = s.units.find((x) => x.uid === e.uid && x.hp > 0);
  if (!u) return;
  const c = commanderById.get(cid);
  const m = c && grownMechanic(s, c, cid);
  const R = m?.type === 'tanker' ? m.radius : 260;
  const fade = Math.min(1, (e.until - s.time) / 1.5);
  const g = ctx.createRadialGradient(u.pos.x, u.pos.y, R * 0.1, u.pos.x, u.pos.y, R);
  g.addColorStop(0, 'rgba(143,216,255,0.16)'); g.addColorStop(1, 'rgba(143,216,255,0)');
  ctx.globalAlpha = fade; ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(u.pos.x, u.pos.y, R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8fd8ff'; ctx.lineWidth = px(1.6); ctx.globalAlpha = 0.6 * fade;
  dashedCircle(ctx, u.pos.x, u.pos.y, R, 14, t * 18);
  ctx.globalAlpha = 1;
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
  const c = commanderById.get(cid);
  const m = c && grownMechanic(s, c, cid);
  const e = ms.eclipse;
  // 녹스 교리: 반지름(r)·지속(from)이 다를 수 있다
  if (e && e.until > s.time) paintEclipse(ctx, s, e, e.r ?? (m?.type === 'eclipse' ? m.radius : 190), e.from !== undefined ? e.until - e.from : m?.type === 'eclipse' ? m.duration : 14, t);
  const u = ms.ultEclipse;
  if (u && u.until > s.time) paintEclipse(ctx, s, u, u.r, u.dur, t);
}
function paintEclipse(ctx: CanvasRenderingContext2D, s: BattleState, e: { x: number; y: number; until: number }, R: number, dur: number, t: number): void {
  const k = Math.min(1, (e.until - s.time) / 1.5) * Math.min(1, (s.time - (e.until - dur)) / 0.6);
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

/** 빙판 사냥터 (4.9): 반들거리는 얼음판 + 금 간 무늬 + 밖으로 도는 흰 테 */
function drawHunt(ctx: CanvasRenderingContext2D, s: BattleState, ms: MechanicState, cid: string, t: number): void {
  const c = commanderById.get(cid);
  const m = c && grownMechanic(s, c, cid);
  const e = ms.hunt;
  if (e && e.until > s.time) paintHunt(ctx, s, e, m?.type === 'iceHunt' ? m.radius : 220, m?.type === 'iceHunt' ? m.duration : 8, t);
  const u = ms.ultHunt;
  // 지도 전체를 덮으므로 훨씬 옅게 (화면이 하얗게 바래지 않게)
  if (u && u.until > s.time) paintHunt(ctx, s, u, u.r, u.dur, t, 0.35);
  // 스카디 「썰매 길」 교리: 질주차가 남긴 얼음 길 (옅은 얼음 원이 이어지고, 녹아 갈수록 옅어진다)
  if (ms === s.mechanic && s.skaTrail?.length) {
    for (const p of s.skaTrail) {
      const left = p.until - s.time;
      if (left <= 0) continue;
      const k = Math.min(1, left / 1.2) * Math.min(1, (TRAIL_LIFE - left) / 0.2 + 0.3);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, TRAIL_R);
      g.addColorStop(0, 'rgba(235,248,255,0.2)'); g.addColorStop(0.75, 'rgba(205,234,255,0.12)'); g.addColorStop(1, 'rgba(205,234,255,0)');
      ctx.globalAlpha = k; ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, TRAIL_R, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
function paintHunt(ctx: CanvasRenderingContext2D, s: BattleState, e: { x: number; y: number; until: number }, R: number, dur: number, t: number, fade = 1): void {
  const k = fade * Math.min(1, (s.time - (e.until - dur)) / 0.4) * Math.min(1, (e.until - s.time) / 0.8);
  const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, R);
  g.addColorStop(0, 'rgba(235,248,255,0.38)'); g.addColorStop(0.9, 'rgba(200,232,255,0.28)'); g.addColorStop(1, 'rgba(200,232,255,0)');
  ctx.globalAlpha = k; ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(e.x, e.y, R, 0, TAU); ctx.fill();
  // 얼음 금: 가운데서 뻗는 꺾인 선
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = px(1.2); ctx.globalAlpha = k * 0.5;
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + 0.3;
    ctx.beginPath(); ctx.moveTo(e.x, e.y);
    let x = e.x, y = e.y;
    for (let j = 1; j <= 3; j++) { const aa = a + Math.sin(i * 3 + j) * 0.35; x = e.x + Math.cos(aa) * R * 0.3 * j; y = e.y + Math.sin(aa) * R * 0.3 * j; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  edgeRing(ctx, e.x, e.y, R * 0.97, '#e6f6ff', k * (0.7 + 0.2 * Math.sin(t * 4)));
  ctx.globalAlpha = 1;
}

/** 눈보라 (4.8): 희뿌연 원 + 얼음빛 테두리 + 빙빙 도는 눈발. 끝나 갈수록 테가 빨리 깜빡인다(곧 얼어붙음) */
/** 4.48 결투장: 두 결투자 사이 중심의 주황 고리 + 서로를 잇는 점선. 남은 2초는 깜빡인다 */
function drawDuel(ctx: CanvasRenderingContext2D, s: BattleState, ms: MechanicState, cid: string, t: number): void {
  const d = ms.duel;
  if (!d || d.until <= s.time || d.hunt) return; // 벨로 「사냥 선포」 낙인은 결투장이 없다
  const c = commanderById.get(cid);
  const m = c && grownMechanic(s, c, cid);
  const R = m?.type === 'duel' ? m.arenaRadius : 150;
  const dur = m?.type === 'duel' ? m.duration : 12;
  const col = '#ffb347';
  const k = Math.min(1, (s.time - (d.until - dur)) / 0.4);
  const left = d.until - s.time;
  const blink = left < 2 ? 0.55 + 0.45 * Math.sin(t * 18) : 1;
  const g = ctx.createRadialGradient(d.center.x, d.center.y, R * 0.6, d.center.x, d.center.y, R);
  g.addColorStop(0, 'rgba(255,179,71,0)'); g.addColorStop(1, 'rgba(255,179,71,0.16)');
  ctx.globalAlpha = k; ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(d.center.x, d.center.y, R, 0, TAU); ctx.fill();
  edgeRing(ctx, d.center.x, d.center.y, R, col, k * blink * 0.9);
  ctx.strokeStyle = col; ctx.lineWidth = px(1.4); ctx.globalAlpha = 0.45 * k * blink;
  dashedCircle(ctx, d.center.x, d.center.y, R * 0.92, 12, t * 20);
  const a = s.units.find((u) => u.uid === d.heroUid), b = s.units.find((u) => u.uid === d.targetUid);
  if (a && b && a.hp > 0 && b.hp > 0) {
    ctx.globalAlpha = 0.55 * k; ctx.lineWidth = px(1.6);
    ctx.setLineDash([px(5), px(7)]); ctx.lineDashOffset = -t * 30;
    ctx.beginPath(); ctx.moveTo(a.pos.x, a.pos.y); ctx.lineTo(b.pos.x, b.pos.y); ctx.stroke();
    ctx.setLineDash([]); ctx.lineDashOffset = 0;
    ctx.globalAlpha = 0.8 * k; ctx.lineWidth = px(2.2);
    ctx.beginPath(); ctx.arc(b.pos.x, b.pos.y, b.radius + 10, 0, TAU); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawBlizzard(ctx: CanvasRenderingContext2D, s: BattleState, ms: MechanicState, cid: string, t: number): void {
  const e = ms.blizzard;
  if (!e || e.until <= s.time) return;
  const c = commanderById.get(cid);
  const m = c && grownMechanic(s, c, cid);
  const R = m?.type === 'blizzard' ? m.radius : 200;
  const dur = e.from !== undefined ? e.until - e.from : m?.type === 'blizzard' ? m.duration : 10;
  const left = e.until - s.time;
  const k = Math.min(1, (s.time - (e.until - dur)) / 0.5);
  const g = ctx.createRadialGradient(e.x, e.y, R * 0.1, e.x, e.y, R);
  g.addColorStop(0, 'rgba(225,242,255,0.34)'); g.addColorStop(0.8, 'rgba(190,225,255,0.24)'); g.addColorStop(1, 'rgba(190,225,255,0)');
  ctx.globalAlpha = k; ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(e.x, e.y, R, 0, TAU); ctx.fill();
  const blink = left < 2 ? 0.55 + 0.45 * Math.sin(t * 18) : 0.8;
  edgeRing(ctx, e.x, e.y, R * 0.97, '#bfe8ff', k * blink);
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 40; i++) {
    const a = (i * 2.399) + t * (0.6 + (i % 5) * 0.12), rr = R * (0.15 + ((i * 37) % 80) / 100);
    ctx.globalAlpha = k * (0.35 + 0.4 * ((i % 3) / 2));
    ctx.beginPath(); ctx.arc(e.x + Math.cos(a) * rr, e.y + Math.sin(a) * rr, px(1.6 + (i % 3)), 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** 케일 「창 울타리」 교리: 울타리를 친 창잡이·방패 전사 앞에 땅에 박힌 얼음 창 세 자루 (바라보는 쪽으로 비스듬히) */
function drawHlvBrace(ctx: CanvasRenderingContext2D, s: BattleState): void {
  let n = 0;
  ctx.strokeStyle = '#d8e8ff'; ctx.lineWidth = px(2.2); ctx.lineCap = 'round';
  for (const u of s.units) {
    if (!u.hlvBraced || u.hp <= 0 || n > 60) continue;
    n++;
    const f = u.facing;
    ctx.globalAlpha = 0.9;
    for (let i = -1; i <= 1; i++) {
      const a = f + i * 0.55;
      const r0 = u.radius * 0.9, r1 = u.radius + 24 - Math.abs(i) * 5;
      ctx.beginPath(); ctx.moveTo(u.pos.x + Math.cos(a) * r0, u.pos.y + Math.sin(a) * r0);
      ctx.lineTo(u.pos.x + Math.cos(a) * r1, u.pos.y + Math.sin(a) * r1); ctx.stroke();
    }
    ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(u.pos.x, u.pos.y, u.radius + 10, f - 1, f + 1); ctx.stroke();
  }
  ctx.globalAlpha = 1; ctx.lineCap = 'butt';
}

/** 린네아 「서리 갑옷」 교리: 얼음 갑옷이 쌓인 병력 둘레의 청록 육각 테 (갑옷이 두꺼울수록 진하고 굵다) */
function drawLinMail(ctx: CanvasRenderingContext2D, s: BattleState): void {
  let n = 0;
  ctx.strokeStyle = '#bff8ec';
  for (const u of s.units) {
    if (!u.linMail || u.hp <= 0 || n > 80) continue;
    const f = mailFrac(u);
    if (f < 0.05) continue;
    n++;
    const r = u.radius + 5;
    ctx.globalAlpha = 0.25 + 0.5 * f; ctx.lineWidth = px(0.8 + 1.4 * f);
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * TAU + 0.52;
      const x = u.pos.x + Math.cos(a) * r, y = u.pos.y + Math.sin(a) * r;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** 얼음 성소 (4.23): 청록 얼음 원 + 여섯 갈래 성소 무늬 + 천천히 도는 얼음 결정 기둥. 닫히기 직전 깜빡인다 */
function drawSanctum(ctx: CanvasRenderingContext2D, s: BattleState, ms: MechanicState, cid: string, t: number): void {
  const e = ms.sanctum;
  if (!e || e.until <= s.time) return;
  const c = commanderById.get(cid);
  const m = c && grownMechanic(s, c, cid);
  const R = m?.type === 'frostSanctum' ? m.radius : 200;
  const dur = m?.type === 'frostSanctum' ? m.duration : 10;
  const left = e.until - s.time;
  const k = Math.min(1, (s.time - (e.until - dur)) / 0.5);
  const g = ctx.createRadialGradient(e.x, e.y, R * 0.1, e.x, e.y, R);
  g.addColorStop(0, 'rgba(160,255,230,0.30)'); g.addColorStop(0.85, 'rgba(120,230,205,0.22)'); g.addColorStop(1, 'rgba(120,230,205,0)');
  ctx.globalAlpha = k; ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(e.x, e.y, R, 0, TAU); ctx.fill();
  // 성소 무늬: 가운데서 여섯 갈래
  ctx.strokeStyle = '#d8fff6'; ctx.lineWidth = px(1.4); ctx.globalAlpha = k * 0.45;
  for (let i = 0; i < 6; i++) {
    const a = i * (TAU / 6) + t * 0.15;
    ctx.beginPath(); ctx.moveTo(e.x + Math.cos(a) * R * 0.12, e.y + Math.sin(a) * R * 0.12);
    ctx.lineTo(e.x + Math.cos(a) * R * 0.85, e.y + Math.sin(a) * R * 0.85); ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(e.x, e.y, R * 0.45, 0, TAU); ctx.stroke();
  const blink = left < 2 ? 0.55 + 0.45 * Math.sin(t * 18) : 0.85;
  edgeRing(ctx, e.x, e.y, R * 0.97, '#8ff0dc', k * blink);
  ctx.globalAlpha = 1;
}

/** 물보라 샘 (4.74): 물빛 원 + 가운데서 퍼져 나가는 물결 고리 + 튀는 물방울. 물보라 직전에 고리가 밝아진다 */
function drawSpring(ctx: CanvasRenderingContext2D, s: BattleState, ms: MechanicState, cid: string, t: number): void {
  const e = ms.spring;
  if (!e || e.until <= s.time) return;
  const c = commanderById.get(cid);
  const m = c && grownMechanic(s, c, cid);
  const R = m?.type === 'tideSpring' ? m.radius : 190;
  const dur = m?.type === 'tideSpring' ? m.duration : 10;
  const every = m?.type === 'tideSpring' ? m.pulseEvery : 2.5;
  const left = e.until - s.time;
  const k = Math.min(1, (s.time - (e.until - dur)) / 0.4);
  const g = ctx.createRadialGradient(e.x, e.y, R * 0.05, e.x, e.y, R);
  g.addColorStop(0, 'rgba(150,230,255,0.34)'); g.addColorStop(0.8, 'rgba(56,200,255,0.2)'); g.addColorStop(1, 'rgba(56,200,255,0)');
  ctx.globalAlpha = k; ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(e.x, e.y, R, 0, TAU); ctx.fill();
  // 퍼지는 물결 세 겹
  ctx.strokeStyle = '#d8f6ff'; ctx.lineWidth = px(1.6);
  for (let i = 0; i < 3; i++) {
    const p = ((t * 0.5 + i / 3) % 1);
    ctx.globalAlpha = k * 0.5 * (1 - p);
    ctx.beginPath(); ctx.arc(e.x, e.y, R * (0.1 + 0.85 * p), 0, TAU); ctx.stroke();
  }
  // 물방울
  ctx.fillStyle = '#e6fbff';
  for (let i = 0; i < 14; i++) {
    const a = i * 2.399 + t * (0.8 + (i % 4) * 0.2), rr = R * (0.2 + ((i * 53) % 70) / 100);
    ctx.globalAlpha = k * (0.3 + 0.4 * ((i % 3) / 2));
    ctx.beginPath(); ctx.arc(e.x + Math.cos(a) * rr, e.y + Math.sin(a) * rr, px(1.4 + (i % 3)), 0, TAU); ctx.fill();
  }
  const toPulse = Math.max(0, e.next - s.time);
  const charge = toPulse < 0.5 ? 1 - toPulse / 0.5 : 0;
  const blink = left < 2 ? 0.55 + 0.45 * Math.sin(t * 18) : 0.8;
  edgeRing(ctx, e.x, e.y, R * 0.97, '#38c8ff', k * Math.min(1, blink + charge * 0.4));
  if (charge > 0 && every > 0) { ctx.globalAlpha = k * charge * 0.5; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = px(3); ctx.beginPath(); ctx.arc(e.x, e.y, R * 0.3 * charge, 0, TAU); ctx.stroke(); }
  ctx.globalAlpha = 1;
}

/** 격류 (4.74): 바닥에 소용돌이 나선 여러 갈래가 돌며 가운데로 감겨 든다 */
function drawMaelstroms(ctx: CanvasRenderingContext2D, s: BattleState, t: number): void {
  for (const r of s.ultRuns ?? []) {
    if (r.kind !== 'maelstrom') continue;
    const age = s.time - r.start, left = r.until - s.time;
    const k = Math.min(1, age / 0.5) * Math.min(1, left / 0.3 + 0.2);
    const { x, y } = r.pos, R = r.radius;
    const g = ctx.createRadialGradient(x, y, 0, x, y, R);
    g.addColorStop(0, 'rgba(8,40,70,0.55)'); g.addColorStop(0.35, 'rgba(30,120,180,0.35)'); g.addColorStop(0.9, 'rgba(56,200,255,0.18)'); g.addColorStop(1, 'rgba(56,200,255,0)');
    ctx.globalAlpha = k; ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
    // 나선 팔 여섯 갈래 (시간이 갈수록 빨리 돈다)
    const spin = t * (1.6 + Math.min(2.4, age * 0.5));
    ctx.lineCap = 'round';
    for (let arm = 0; arm < 6; arm++) {
      ctx.strokeStyle = arm % 2 ? '#bff1ff' : '#38c8ff';
      ctx.lineWidth = px(arm % 2 ? 1.8 : 3);
      ctx.globalAlpha = k * (arm % 2 ? 0.55 : 0.4);
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const f = i / 24;
        const a = arm * (TAU / 6) + spin + f * 3.2;
        const rr = R * (0.08 + 0.9 * f);
        const px2 = x + Math.cos(a) * rr, py2 = y + Math.sin(a) * rr;
        if (i) ctx.lineTo(px2, py2); else ctx.moveTo(px2, py2);
      }
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
    edgeRing(ctx, x, y, R * 0.98, '#38c8ff', k * 0.85);
    ctx.globalAlpha = 1;
  }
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

/** 점막용 고정 난수 (둥지마다 같은 모양이 유지되게) */
const hash01 = (a: number, b: number) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

/** 로건 「성채 진격」 교리: 진격 중인 바위성채 둘레(효과 범위)에 흐르는 파란 점선 고리 */
function drawMarch(ctx: CanvasRenderingContext2D, s: BattleState, t: number): void {
  const list = marchingCitadels(s);
  if (!list.length) return;
  for (const c of list) {
    if (!visible(c.pos.x, c.pos.y, MARCH_R + 20)) continue;
    ctx.globalAlpha = 0.07; ctx.fillStyle = LG_COLOR;
    ctx.beginPath(); ctx.arc(c.pos.x, c.pos.y, MARCH_R, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.6; ctx.strokeStyle = LG_COLOR; ctx.lineWidth = px(2);
    dashedCircle(ctx, c.pos.x, c.pos.y, MARCH_R, 24, -t * 40);
  }
  ctx.globalAlpha = 1;
}

/** 아이언클레드 「관측 사격」 교리: 정찰차가 관측한 적 둘레의 주황 조준 꺾쇠 */
function drawSpotted(ctx: CanvasRenderingContext2D, s: BattleState, t: number): void {
  if (s.loadout.mainCommanderId !== 'ironclad' || s.loadout.doctrineId !== 'ic_docArtillery') return;
  ctx.strokeStyle = '#f0a03c'; ctx.lineWidth = px(1.6);
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0 || !((u.spottedUntil ?? 0) > s.time)) continue;
    if (!visible(u.pos.x, u.pos.y, 40)) continue;
    const r = u.radius + 6 + Math.sin(t * 6 + u.uid) * 1.5, k = r * 0.45;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const x = u.pos.x + sx * r, y = u.pos.y + sy * r;
      ctx.moveTo(x - sx * k, y); ctx.lineTo(x, y); ctx.lineTo(x, y - sy * k);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** 모르간 「지뢰 매설」 교리: 땅에 묻힌 지뢰. 반쯤 묻힌 원판과 깜빡이는 초록 신관 (묻은 직후 1초는 노랑) */
function drawMines(ctx: CanvasRenderingContext2D, s: BattleState, t: number): void {
  const mines = s.mgMines;
  if (!mines?.length) return;
  for (const m of mines) {
    if (!visible(m.x, m.y, 20)) continue;
    const pop = Math.min(1, (s.time - m.born) / 0.3);
    const armed = s.time >= m.at;
    const r = 7 * pop;
    ctx.globalAlpha = 0.45; ctx.fillStyle = '#2a261c';
    ctx.beginPath(); ctx.ellipse(m.x, m.y + 1, r * 1.5, r * 1.05, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.95; ctx.fillStyle = '#4d5a48';
    ctx.beginPath(); ctx.ellipse(m.x, m.y, r, r * 0.72, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#1e241c'; ctx.lineWidth = px(1);
    ctx.beginPath(); ctx.ellipse(m.x, m.y, r, r * 0.72, 0, 0, TAU); ctx.stroke();
    const blink = armed ? 0.35 + 0.65 * Math.max(0, Math.sin(t * 5 + m.x * 0.3)) : 1;
    ctx.globalAlpha = blink; ctx.fillStyle = armed ? '#7ee08a' : '#ffd25a';
    ctx.beginPath(); ctx.arc(m.x, m.y - 0.5, 1.8 * pop, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** 아르케 「알 낳기」 교리: 쓰러진 자리의 알. 깰 때가 가까울수록 부풀고 빨리 맥동한다 */
function drawEggs(ctx: CanvasRenderingContext2D, s: BattleState, t: number): void {
  const eggs = s.arcEggs;
  if (!eggs?.length) return;
  for (const e of eggs) {
    if (!visible(e.x, e.y, 30)) continue;
    const k = Math.min(1, Math.max(0, 1 - (e.at - s.time) / EGG_HATCH)); // 0 → 1 (깰 때)
    const pop = Math.min(1, (s.time - e.born) / 0.4);
    const beat = 0.5 + 0.5 * Math.sin(t * (3 + k * 9) + e.x);
    const rw = (7 + k * 3 + beat * k * 1.5) * pop, rh = rw * 1.3;
    // 끈적한 점액 자국만 바닥에 그린다 (5.31.2: 알 자체는 입체 알 mechVfx.PileVfx 가 그린다 — 바닥의 상아빛 알 그림이 노란 받침처럼 보였다)
    ctx.globalAlpha = 0.4 + 0.15 * k * beat; ctx.fillStyle = '#1c1a0a';
    ctx.beginPath(); ctx.ellipse(e.x, e.y + rh * 0.3, rw * 1.25, rw * 0.8, 0, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/**
 * 산란 둥지 점막 (3.32 → 4.46 → 4.77 다시 그림): 둥지 뿌리에서 번져 나간 균사 매트.
 * - 색: 보라빛 살갗을 버리고, 젖은 흙빛(암갈·올리브)에 연두 핏줄이 비치는 균사 막
 * - 가장자리: 원·혹 도장이 아니라 굽이치는 한 줄 윤곽, 바깥으로 갈수록 흐려지고 끝에 연두 테가 숨쉰다
 * - 뿌리: 둥지에서 갈라져 나가 다시 갈라지는 균사 줄기, 그 위로 빛 알갱이가 흘러 나간다
 */
function drawCreep(ctx: CanvasRenderingContext2D, s: BattleState, ms: MechanicState, cid: string, t: number): void {
  if (!ms.nests?.length) return;
  const c = commanderById.get(cid);
  const m = c && grownMechanic(s, c, cid);
  const nm = m?.type === 'spawnNest' ? m : undefined;
  const adv = cid === s.loadout.mainCommanderId && arcDoctrine(s) === 'creep'; // 아르케 「점막 전진」 교리
  for (const id of ms.nests) {
    const n = s.units.find((u) => u.uid === id && u.hp > 0);
    if (!n) continue;
    // 3.36.3: 심을 때 1.5초 동안 첫 크기로 돋고, 그 뒤 천천히 넓어진다
    const pop = Math.min(1, (s.time - n.spawnedAt) / 1.5);
    const r = (nm ? creepRadiusOf(nm, n, s.time, adv) : 170) * pop; // mechanics.nestCreepRadius 와 같은 식
    if (r < 4) continue;
    const cx = n.pos.x, cy = n.pos.y;
    const growing = nm ? creepGrowing(nm, n, s.time, adv) : false;
    // 굽이치는 윤곽: 둥지마다 다른 물결 몇 개를 겹친다 (효과 범위 r 과 거의 맞도록 평균 1.0)
    const p1 = hash01(id, 1) * TAU, p2 = hash01(id, 2) * TAU, p3 = hash01(id, 3) * TAU;
    const edge = (a: number) => r * (0.97 + 0.06 * Math.sin(3 * a + p1) + 0.035 * Math.sin(5 * a + p2) + 0.018 * Math.sin(9 * a + p3) + 0.008 * Math.sin(t * 0.9 + a * 4));
    const outline = (k: number) => {
      ctx.beginPath();
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * TAU, d = edge(a) * k;
        if (i === 0) ctx.moveTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d); else ctx.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
      }
      ctx.closePath();
    };

    // 1) 번진 가장자리 안개: 한 겹 더 넓게 옅게 (막이 땅에 스며든 자리)
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(46,40,16,0.26)'; outline(1.07); ctx.fill();
    // 2) 몸통: 둥지 곁은 두껍고 따뜻한 흙빛, 바깥으로 갈수록 얇고 어둡게
    const g = ctx.createRadialGradient(cx, cy, n.radius * 0.6, cx, cy, r * 1.02);
    g.addColorStop(0, 'rgba(78,62,26,0.96)'); g.addColorStop(0.35, 'rgba(60,50,22,0.93)');
    g.addColorStop(0.75, 'rgba(44,40,18,0.86)'); g.addColorStop(1, 'rgba(34,32,14,0.72)');
    ctx.fillStyle = g; outline(1); ctx.fill();
    // 3) 숨쉬는 테: 어두운 홈 위에 가는 연두 선 (효과가 닿는 끝을 알려 준다)
    ctx.strokeStyle = '#15130a'; ctx.lineWidth = px(4); ctx.globalAlpha = 0.4; outline(1); ctx.stroke();
    ctx.strokeStyle = '#b6d45a'; ctx.lineWidth = px(1.6); ctx.globalAlpha = 0.3 + 0.12 * Math.sin(t * 1.8 + id); outline(1); ctx.stroke();

    // 4) 균사 뿌리: 둥지에서 갈라져 나가 두 번 더 갈라진다. 넓어지는 동안은 끝이 테 밖까지 더듬는다
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const mains: [number, number][][] = [];
    const branch = (x: number, y: number, ang: number, len: number, w: number, depth: number, seed: number, keep?: [number, number][]) => {
      const pts: [number, number][] = [[x, y]];
      for (let k = 1; k <= 4; k++) {
        ang += (hash01(seed, k) - 0.5) * 0.55;
        x += Math.cos(ang) * len / 4; y += Math.sin(ang) * len / 4;
        pts.push([x, y]);
      }
      const line = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]); };
      ctx.strokeStyle = '#17140a'; ctx.lineWidth = px(w); ctx.globalAlpha = 0.6; line(); ctx.stroke();
      ctx.strokeStyle = '#a9c84e'; ctx.lineWidth = px(Math.max(0.8, w * 0.32)); ctx.globalAlpha = 0.3 + depth * -0.06; line(); ctx.stroke();
      if (keep) keep.push(...pts);
      if (depth < 2) {
        const [bx, by] = pts[2];
        const side = hash01(seed, 9) > 0.5 ? 1 : -1;
        branch(bx, by, ang + side * (0.5 + hash01(seed, 10) * 0.3), len * 0.5, w * 0.6, depth + 1, seed * 3 + 1);
        branch(x, y, ang - side * 0.35, len * 0.42, w * 0.55, depth + 1, seed * 5 + 2);
      }
    };
    const reach = growing ? 1.12 + 0.04 * Math.sin(t * 1.1) : 0.98;
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * TAU + hash01(id, k + 40) * 0.4;
      const pts: [number, number][] = [];
      branch(cx + Math.cos(a) * n.radius * 0.9, cy + Math.sin(a) * n.radius * 0.9, a, (edge(a) - n.radius) * reach * (0.62 + 0.12 * hash01(k, id)), 4.2, 0, id * 31 + k, pts);
      mains.push(pts);
    }

    // 5) 숨구멍: 막 위에 고정된 자리의 작은 구멍, 안쪽에 젖은 연두 반짝임
    for (let k = 0; k < 34; k++) {
      const a = hash01(id, k + 50) * TAU, d = Math.sqrt(hash01(k + 50, id)) * r * 0.88;
      if (d < n.radius * 1.2) continue;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      const sz = 1.6 + hash01(k, id + 9) * 3.6;
      ctx.fillStyle = '#120f07'; ctx.globalAlpha = 0.55;
      ctx.beginPath(); ctx.ellipse(x, y, sz, sz * 0.75, a, 0, TAU); ctx.fill();
      ctx.fillStyle = '#d6ee84'; ctx.globalAlpha = 0.16 + 0.12 * Math.sin(t * 1.4 + k);
      ctx.beginPath(); ctx.arc(x - sz * 0.25, y - sz * 0.25, sz * 0.4, 0, TAU); ctx.fill();
    }

    // 6) 맥동: 큰 뿌리를 따라 바깥으로 흐르는 빛 알갱이
    for (let k = 0; k < mains.length; k++) {
      const pts = mains[k];
      if (pts.length < 2) continue;
      const ph = (t * 0.4 + k / mains.length) % 1, f = ph * (pts.length - 1), i = Math.floor(f), u = f - i;
      const [ax, ay] = pts[i], [bx, by] = pts[Math.min(i + 1, pts.length - 1)];
      ctx.fillStyle = '#ecf8b4'; ctx.globalAlpha = 0.8 * (1 - ph * 0.7);
      ctx.beginPath(); ctx.arc(ax + (bx - ax) * u, ay + (by - ay) * u, 2.4, 0, TAU); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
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

/** 5.16 미로의 덫·출구: 몸 없이 바닥에만 그린다 */
const RIFT_FLOOR = new Set(['mr_trap', 'mr_exit']);

/** 유닛 아래 바닥 표시 */
function drawUnitDecals(ctx: CanvasRenderingContext2D, s: BattleState, sel: ReadonlySet<number>): void {
  const showHolding = s.modifiers.player.some((m) => m.whenHolding);
  const auras: Ring[] = [];
  for (const u of s.units) {
    if (RIFT_FLOOR.has(u.defId)) {
      // 5.16 미로의 덫·출구: 바닥에 그린 청록 틈 (닫힌 덫은 흐리게, 잠긴 출구는 점선)
      if (u.hp <= 0 || !visible(u.pos.x, u.pos.y, 60)) continue;
      const trap = u.defId === 'mr_trap';
      const rec = trap ? [...(s.mechanic.traps ?? []), ...(s.ally?.mechanic?.traps ?? [])].find((t) => t.uid === u.uid) : undefined;
      const open = !trap || !rec || rec.readyAt <= s.time;
      const locked = !trap && [s.mechanic, s.ally?.mechanic].some((m) => m?.riftExit === u.uid && (m.riftLockUntil ?? 0) > s.time);
      const r = trap ? 22 : 30;
      ctx.strokeStyle = '#7fe9ff'; ctx.lineWidth = px(2);
      ctx.globalAlpha = open ? 0.85 : 0.3;
      if (locked) ctx.setLineDash([6, 5]);
      if (trap) ctx.strokeRect(u.pos.x - r, u.pos.y - r, r * 2, r * 2);
      else { ctx.beginPath(); ctx.arc(u.pos.x, u.pos.y, r, 0, TAU); ctx.stroke(); }
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      continue;
    }
    if (u.controller === 'defense' && !u.husk && u.uid !== s.convoy?.uid && visible(u.pos.x, u.pos.y, 60)) {
      // 방어 시설 (케흐트 허물은 받침 없이 땅에 그대로 놓인다): 네모난 콘크리트 받침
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
    // 오라 범위: 모아 두었다가 합친 모양으로 한 번에 그린다 (5.97)
    const aura = unitById.get(u.defId)?.aura;
    if (aura && u.hp > 0) auras.push({ x: u.pos.x, y: u.pos.y, r: aura.radius });
  }
  if (!auras.length) return;
  ctx.fillStyle = ctx.strokeStyle = F.player;
  ctx.globalAlpha = 0.05; ctx.beginPath(); // 한 길로 묶어 칠하면 겹쳐도 진해지지 않는다
  for (const c of auras) { ctx.moveTo(c.x + c.r, c.y); ctx.arc(c.x, c.y, c.r, 0, TAU); }
  ctx.fill();
  ctx.globalAlpha = 0.5; ctx.lineWidth = px(1.5); ctx.setLineDash([px(9), px(6)]); ctx.beginPath();
  for (const c of outerArcs(auras)) { ctx.moveTo(c.x + Math.cos(c.a0) * c.r, c.y + Math.sin(c.a0) * c.r); ctx.arc(c.x, c.y, c.r, c.a0, c.a1); }
  ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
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

const HIT_COLOR = { foe: '#ff7a52', ally: '#7dffb0' } as const;
/** 5.160 겨눈 모양 안에 든 상대의 발밑에 고리를 두른다 */
function drawAimHits(ctx: CanvasRenderingContext2D, s: BattleState, aim: NonNullable<RenderOverlay['aim']>): void {
  if (!aim.count || !aim.valid) return;
  ctx.globalAlpha = 1;
  const hits = aim.targets?.() ?? aimHits(s, aim, aim.count), thin = hits.length > 10 ? 0.6 : 1; // 떼로 몰리면 고리가 엉키지 않게 가늘게
  for (const u of hits) {
    if (!visible(u.pos.x, u.pos.y, 60)) continue;
    const r = u.radius * 1.35 + 3;
    ctx.beginPath(); ctx.arc(u.pos.x, u.pos.y, r, 0, TAU);
    ctx.strokeStyle = 'rgba(8,8,6,0.8)'; ctx.lineWidth = px(5.5 * thin); ctx.stroke();
    ctx.strokeStyle = HIT_COLOR[aim.count]; ctx.lineWidth = px(3 * thin); ctx.stroke();
  }
}

/** 겨눈 모양 위쪽에 '적 5기'. 위가 정보 창에 가리면 아래쪽에 적는다 */
function drawAimCount(ctx: CanvasRenderingContext2D, s: BattleState, overlay: RenderOverlay, project: (x: number, y: number, h: number) => { x: number; y: number } | null): void {
  const aim = overlay.aim;
  if (!aim?.count || !aim.valid) return;
  const n = aim.tally?.() ?? (aim.targets?.() ?? aimHits(s, aim, aim.count)).length, tg = aim.targeting;
  const text = `${aim.count === 'foe' ? '적' : '아군'} ${n ? `${n}기` : '없음'}`;
  ctx.font = '700 15px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width / 2 + 10;
  // 줄·부채꼴은 뻗은 끝, 원은 위쪽 가장자리
  const far = tg.type === 'line' ? { x: aim.pos.x + Math.cos(aim.dir) * tg.length, y: aim.pos.y + Math.sin(aim.dir) * tg.length } : null, R = tg.type === 'point' ? tg.previewRadius : 0;
  const spots = far ? [project(far.x, far.y, 0), project(aim.pos.x, aim.pos.y, 0)] : [project(aim.pos.x, aim.pos.y - R, 0), project(aim.pos.x, aim.pos.y + R, 0)];
  for (let i = 0; i < 2; i++) {
    const p = spots[i];
    if (!p) continue;
    const x = p.x, y = p.y + (i ? 20 : -20);
    if (y < 14 || (i === 0 && underHud(overlay.hud, x - w, y - 13, x + w, y + 13))) continue;
    ctx.globalAlpha = 0.86; ctx.fillStyle = '#101317';
    ctx.beginPath(); ctx.roundRect(x - w, y - 13, w * 2, 26, 6); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = n ? HIT_COLOR[aim.count] : '#b9bcc2';
    ctx.fillText(text, x, y + 1);
    return;
  }
}

function drawAim(ctx: CanvasRenderingContext2D, aim: NonNullable<RenderOverlay['aim']>): void {
  const c = aim.valid || aim.footprint ? aim.color : '#ff4a3a';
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
      ctx.globalAlpha = 0.1; ctx.beginPath(); ctx.arc(z.pos.x, z.pos.y, z.r, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.6; dashedCircle(ctx, z.pos.x, z.pos.y, z.r, 14, F.t * 10);
    }
  }
  if (aim.footprint && tg.type === 'point') {
    // 4.75.1 방어 시설: 지을 수 있으면 사거리는 옅은 아군 색 점선 + 초록 발판 ✓
    // 4.76.2: 지을 수 없는 자리면 사거리 원까지 통째로 붉게 + 붉은 발판 ✕
    const R = tg.previewRadius, f = aim.footprint;
    const ok = aim.valid, rc = ok ? aim.color : '#ff4a3a', fc = ok ? '#6dffa0' : '#ff4a3a';
    ctx.globalAlpha = ok ? 0.08 : 0.16; ctx.fillStyle = rc; ctx.beginPath(); ctx.arc(aim.pos.x, aim.pos.y, R, 0, TAU); ctx.fill();
    ctx.globalAlpha = ok ? 0.55 : 0.85; ctx.strokeStyle = rc; ctx.lineWidth = px(ok ? 1.6 : 2.2);
    dashedCircle(ctx, aim.pos.x, aim.pos.y, R, 10, -F.t * 14);
    ctx.globalAlpha = 0.85; ctx.strokeStyle = 'rgba(8,8,6,0.8)'; ctx.lineWidth = px(5);
    ctx.beginPath(); ctx.arc(aim.pos.x, aim.pos.y, f, 0, TAU); ctx.stroke();
    ctx.globalAlpha = ok ? 0.3 : 0.28; ctx.fillStyle = fc; ctx.beginPath(); ctx.arc(aim.pos.x, aim.pos.y, f, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1; ctx.strokeStyle = fc; ctx.lineWidth = px(2.6);
    ctx.beginPath(); ctx.arc(aim.pos.x, aim.pos.y, f, 0, TAU); ctx.stroke();
    const k = f * 0.45;
    ctx.beginPath();
    if (ok) { ctx.moveTo(aim.pos.x - k, aim.pos.y); ctx.lineTo(aim.pos.x - k * 0.2, aim.pos.y + k * 0.7); ctx.lineTo(aim.pos.x + k, aim.pos.y - k * 0.6); }
    else { ctx.moveTo(aim.pos.x - k * 0.7, aim.pos.y - k * 0.7); ctx.lineTo(aim.pos.x + k * 0.7, aim.pos.y + k * 0.7); ctx.moveTo(aim.pos.x + k * 0.7, aim.pos.y - k * 0.7); ctx.lineTo(aim.pos.x - k * 0.7, aim.pos.y + k * 0.7); }
    ctx.stroke();
    ctx.globalAlpha = 1;
    return;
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
    if (tg.arc) {
      // 부채꼴로 맞는 스킬은 맞는 모양 그대로
      const h = (tg.arc * Math.PI) / 180;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, tg.length, -h, h); ctx.closePath();
      ctx.globalAlpha = 0.18; ctx.fill();
      ctx.strokeStyle = 'rgba(8,8,6,0.75)'; ctx.lineWidth = px(5); ctx.globalAlpha = 0.8; ctx.stroke();
      ctx.strokeStyle = c; ctx.lineWidth = px(2.6); ctx.globalAlpha = 1; ctx.stroke();
      ctx.restore(); ctx.globalAlpha = 1;
      return;
    }
    ctx.globalAlpha = 0.14; ctx.fillRect(0, -tg.width / 2, tg.length, tg.width);
    ctx.globalAlpha = 0.9; ctx.strokeRect(0, -tg.width / 2, tg.length, tg.width);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(tg.length, 0); ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/* ───────────────────────── 화면 공간 ───────────────────────── */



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



/* ───────────── 3D 전장용 (2.3.0) ───────────── */

/**
 * 3D 지형 위에 덧칠할 바닥 표시층. rect(월드 px) 영역을 cw×ch 캔버스에 그린다.
 * 선 굵기는 2D 와 같게 보이도록 화면 배율(zoom) 기준으로 잡는다.
 */
/** 3D 바닥 층의 팀 받침 모양 (화면 방향 시안에서 바꾼다) */
export const groundRingStyle = { /** 외전 아레나: 고리를 그림판 대신 그림 장치가 찍게 넘긴다 (render3d/decalBake.ts). false 면 그림판에 그린다. 본편은 비워 둔다 */ stamp: undefined as ((im: HTMLCanvasElement, x: number, y: number, R: number, facing: number, alpha: number) => boolean) | undefined, /** 5.198.9 땅속에 숨은 병력을 덮은 흙더미의 반지름 (고리를 그 바깥에 그린다) */ dug: undefined as ((u: UnitState) => number | undefined) | undefined, fill: 0.04, stroke: 0.26, width: 1.8, player: '' as string, enemy: '' as string, /** 비우면 AI 아군 기본색 (외전 아레나만 바꾼다) */ ally: '' as string, /** 어느 편도 아닌 병력의 고리 색 (외전 아레나의 괴수) */ tint: null as ((u: UnitState) => string | null) | null, /** 5.187 무너진 구덩이를 3D 로 그리는가 (그러면 바닥에는 둘레의 금만 긋는다) */ pits: false };

/** 5.4.1 분신 고리·남은 시간 막대 색 (은백색) */
const ECHO_RING = '#ffcf5a';

/** 고리 그림에서 고리가 놓인 반지름 (그림 절반 길이를 1 로) */
const RING_R = 0.8;
const rings = new Map<string, HTMLCanvasElement | null>();
/** 5.80 발밑 고리 그림: 색·모양마다 한 번 그려 두고 돌려 쓴다 (병력마다 선을 새로 긋지 않아 더 가볍다) */
export function ringSprite(color: string, kind: 'own' | 'ally' | 'foe'): HTMLCanvasElement | null {
  const key = color + kind, had = rings.get(key);
  if (had !== undefined) return had;
  const N = 128, H = N / 2, r = H * RING_R, cv = typeof document === 'undefined' ? null : document.createElement('canvas'), g = cv?.getContext('2d') ?? null;
  if (!cv || !g) { rings.set(key, null); return null; }
  cv.width = cv.height = N; g.translate(H, H); g.fillStyle = g.strokeStyle = color; g.lineJoin = 'round';
  // 안쪽 빛: 색은 하나로 칠하고 투명도만 그러데이션으로 깎는다 (색 문자열 모양에 기대지 않게)
  g.globalAlpha = 0.2; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.globalAlpha = 1;
  const fade = g.createRadialGradient(0, 0, r * 0.45, 0, 0, r); fade.addColorStop(0, 'rgba(0,0,0,0.92)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = fade; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
  g.globalCompositeOperation = 'source-over'; g.fillStyle = color;
  const n = kind === 'own' ? 1 : kind === 'foe' ? 4 : 10, gap = kind === 'own' ? 0 : kind === 'foe' ? 0.24 : 0.22;
  g.lineWidth = kind === 'foe' ? 6 : 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (kind === 'foe' ? Math.PI / 4 : 0);
    g.beginPath(); g.arc(0, 0, r, a + gap / 2, a + TAU / n - gap / 2); g.stroke();
    if (kind === 'foe') { g.beginPath(); for (const [q, w] of [[-0.13, r - 2], [0, r - 13], [0.13, r - 2]] as const) g.lineTo(Math.cos(a + Math.PI / 4 + q) * w, Math.sin(a + Math.PI / 4 + q) * w); g.closePath(); g.fill(); }
  }
  // 향한 쪽 화살촉
  g.beginPath(); g.moveTo(r + 11, 0); g.lineTo(r + 1, -9); g.lineTo(r + 1, 9); g.closePath(); g.fill();
  rings.set(key, cv); return cv;
}

/** 5.147 수레 밀기: 수레가 다니는 길(바퀴 자국 두 줄과 눈금, 양쪽 끝 선)과 수레 둘레의 힘을 세는 원 */
function drawPush(ctx: CanvasRenderingContext2D, mission: MissionDef, state: BattleState, t: number): void {
  const def = mission.push, a = def && mission.map.points.find((p) => p.id === def.from)?.pos, b = def && mission.map.points.find((p) => p.id === def.to)?.pos;
  if (!def || !a || !b) return;
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / len, uy = (b.y - a.y) / len, nx = -uy, ny = ux;
  const P = (k: number, off: number): [number, number] => [a.x + ux * len * k + nx * off, a.y + uy * len * k + ny * off];
  ctx.save();
  ctx.lineCap = 'round'; ctx.setLineDash([]);
  // 바퀴 자국
  ctx.strokeStyle = 'rgba(46,34,22,0.5)'; ctx.lineWidth = 7;
  for (const off of [-42, 42]) { ctx.beginPath(); ctx.moveTo(...P(0, off)); ctx.lineTo(...P(1, off)); ctx.stroke(); }
  // 눈금: 여덟 칸. 한가운데는 길고 밝다
  for (let i = 1; i < 8; i++) {
    const mid = i === 4, w = mid ? 62 : 46;
    ctx.strokeStyle = mid ? 'rgba(235,229,213,0.75)' : 'rgba(235,229,213,0.35)'; ctx.lineWidth = mid ? 5 : 3;
    ctx.beginPath(); ctx.moveTo(...P(i / 8, -w)); ctx.lineTo(...P(i / 8, w)); ctx.stroke();
  }
  // 양쪽 끝 선: 우리 쪽은 우리 색, 상대 쪽은 상대 색
  ctx.lineWidth = 8; ctx.globalAlpha = 0.85;
  for (const [k, c] of [[0, F.player], [1, F.enemy]] as const) { ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(...P(k, -80)); ctx.lineTo(...P(k, 80)); ctx.stroke(); }
  // 수레 둘레의 원: 밀고 있는 쪽 색. 구르는 쪽으로 갈매기 무늬가 흐른다
  const p = state.push, k = p?.t ?? 0.5, [cx, cy] = P(k, 0), mine = p?.mine ?? 0, theirs = p?.theirs ?? 0;
  const c = mine > theirs ? F.player : mine < theirs ? F.enemy : '#ebe5d5';
  ctx.globalAlpha = 0.07; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(cx, cy, def.radius, 0, TAU); ctx.fill();
  ctx.globalAlpha = 0.85; ctx.strokeStyle = c; ctx.lineWidth = px(3);
  ctx.setLineDash(mine === theirs ? [px(10), px(8)] : []);
  ctx.beginPath(); ctx.arc(cx, cy, def.radius, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  if (mine !== theirs) {
    const dir = mine > theirs ? 1 : -1, flow = (t * 0.9) % 1;
    ctx.lineWidth = px(4); ctx.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      const d = (78 + (i + flow) * 34) * dir, [x, y] = [cx + ux * d, cy + uy * d];
      ctx.globalAlpha = 0.75 * (1 - (i + flow) / 3);
      ctx.beginPath(); ctx.moveTo(x - ux * 14 * dir + nx * 20, y - uy * 14 * dir + ny * 20); ctx.lineTo(x, y); ctx.lineTo(x - ux * 14 * dir - nx * 20, y - uy * 14 * dir - ny * 20); ctx.stroke();
    }
  }
  ctx.restore();
}

export function renderGroundLayer(
  ctx: CanvasRenderingContext2D, state: BattleState, mission: MissionDef,
  rect: { x: number; y: number; w: number; h: number }, cw: number, ch: number, zoom: number,
  overlay: RenderOverlay, theme: RenderTheme, realTime: number,
): void {
  ringsOn = !NO_RING.has(mission.map.terrain.biome ?? '');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.setLineDash([]);
  ctx.clearRect(0, 0, cw, ch);
  groundMode = true;
  const RS = groundRingStyle;
  const pc = RS.player || theme.player;
  F.zoom = zoom; F.dpr = 1; F.t = realTime; F.player = pc; F.ally = RS.ally || ALLY_COLOR; F.enemy = RS.enemy || theme.enemy;
  F.minX = rect.x; F.maxX = rect.x + rect.w; F.minY = rect.y; F.maxY = rect.y + rect.h;
  ctx.setTransform(cw / rect.w, 0, 0, ch / rect.h, -rect.x * cw / rect.w, -rect.y * ch / rect.h);

  const mc = getCache(mission);
  if (mission.map.paths.length > 0 && mission.map.terrain.biome !== 'glassplain') drawRails(ctx, mc);
  ctx.lineJoin = 'round';
  for (const p of mission.map.points) drawPoint(ctx, p, state.points[p.id], mission);
  drawObjectiveMarker(ctx, mission, state, realTime);
  drawGoals(ctx, mission, state, realTime);
  drawPush(ctx, mission, state, realTime);
  drawBeaconAndDrops(ctx, state, realTime);
  for (const e of state.effects) if (!e.done) drawGroundEffect(ctx, e);
  drawPhase3(ctx, mission, state, realTime);
  drawFieldWorks(ctx, mission, state, realTime);

  const sel = overlay.selected;
  for (const u of state.units) if (sel.has(u.uid)) drawPathHint(ctx, u);
  ctx.lineWidth = px(RS.width);
  for (const u of state.units) {
    if (u.hp <= 0 || u.riftHeld || RIFT_FLOOR.has(u.defId) || !visible(u.pos.x, u.pos.y, 60)) continue;
    const isSel = sel.has(u.uid);
    const own = u.controller === 'player' || u.controller === 'defense';
    const ally = !own && u.side !== 'enemy';
    const c = isSel ? SELECT_COLOR : RS.tint?.(u) ?? (u.side === 'enemy' ? F.enemy : own ? F.player : F.ally);
    const dug = u.side === 'enemy' ? undefined : RS.dug?.(u);
    const rr = Math.max(u.radius + 4, (dug ?? 0) + 2);
    // 5.80 속이 찬 원판 대신 가장자리에서 안으로 옅어지는 고리. 몸이 향한 쪽에 작은 화살촉이 붙는다
    // 색을 못 가려도 모양으로 구분된다: 내 병력 이어진 고리, AI 아군 끊긴 고리, 적 네 귀가 벌어지고 톱니가 난 고리
    const im = ringSprite(c, isSel ? 'own' : u.side === 'enemy' ? 'foe' : ally ? 'ally' : 'own'), R = rr / RING_R;
    ctx.globalAlpha = isSel ? 1 : dug ? 0.75 : Math.min(1, (u.side === 'enemy' ? Math.max(0.4, RS.stroke) : RS.stroke) * 1.15);
    if (im && !RS.stamp?.(im, u.pos.x, u.pos.y, R, u.facing, ctx.globalAlpha)) { ctx.save(); ctx.translate(u.pos.x, u.pos.y); ctx.rotate(u.facing); ctx.drawImage(im, -R, -R, R * 2, R * 2); ctx.restore(); }
    // 5.4.1 분신(리엔·에코·카론 등, 시간이 지나면 사라지는 병력): 은백색 잔점 고리를 한 겹 더
    if (u.echo && !u.infested && u.side !== 'enemy') {
      const er = rr + 3;
      ctx.save();
      ctx.globalAlpha = 0.9; ctx.strokeStyle = ECHO_RING; ctx.lineCap = 'round';
      ctx.setLineDash([0.01, er * 0.32]); ctx.lineWidth = px(RS.width) * 1.8;
      ctx.beginPath(); ctx.arc(u.pos.x, u.pos.y, er, F.t * 0.8, F.t * 0.8 + TAU); ctx.stroke();
      ctx.restore();
      ctx.lineWidth = px(RS.width);
    }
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
  if (overlay.aim) { drawAim(ctx, overlay.aim); drawAimHits(ctx, state, overlay.aim); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  groundMode = false;
}

/* ───────────── 5.11 땅 밑 규칙 (바닥에 그린다) ───────────── */

/** 뿌리 번짐 원 하나의 핏줄 (원천마다 같은 모양): 각도·굽이 */
const veinCache = new Map<number, Array<{ a: number; bend: number; len: number }>>();
function veinsOf(uid: number): Array<{ a: number; bend: number; len: number }> {
  let v = veinCache.get(uid);
  if (!v) {
    v = Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * TAU + Math.sin(uid * 7.1 + i) * 0.4, bend: Math.sin(uid * 3.3 + i * 2.1) * 0.5, len: 0.7 + 0.3 * Math.abs(Math.sin(uid + i * 1.7)) }));
    if (veinCache.size > 200) veinCache.clear();
    veinCache.set(uid, v);
  }
  return v;
}

/** 5.44 빛길(바닥의 폭) · 빛바람 예고(피할 그늘·바람 방향)와 지나는 앞머리 */
function drawFieldWorks(ctx: CanvasRenderingContext2D, mission: MissionDef, state: BattleState, t: number): void {
  if (!state.fw) return;
  const m = mission.map;
  ctx.save();
  // 5.48 온기가 닿는 자리: 금빛으로 번지는 땅과 가는 테두리
  if (mission.cold && (state.fw.given ?? 0) < 50) for (const w of warmSpots(state, mission)) {
    const g = ctx.createRadialGradient(w.pos.x, w.pos.y, w.r * 0.2, w.pos.x, w.pos.y, w.r);
    g.addColorStop(0, 'rgba(255,170,80,0.26)'); g.addColorStop(0.75, 'rgba(255,150,60,0.13)'); g.addColorStop(1, 'rgba(255,140,50,0.02)');
    ctx.globalAlpha = 0.9 + 0.1 * Math.sin(t * 1.6 + w.pos.x); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(w.pos.x, w.pos.y, w.r, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.5; ctx.strokeStyle = '#ffc27a'; ctx.lineWidth = px(1.8); ctx.setLineDash([14, 12]); ctx.beginPath(); ctx.arc(w.pos.x, w.pos.y, w.r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  }
  for (const b of beamsOf(state, { mission, pointDefs: pointsOf(mission) })) {
    const mine = b.side === 'player', rgb = mine ? '255,230,160' : '255,90,70', L = Math.hypot(b.b.pos.x - b.a.pos.x, b.b.pos.y - b.a.pos.y);
    ctx.save(); ctx.translate(b.a.pos.x, b.a.pos.y); ctx.rotate(Math.atan2(b.b.pos.y - b.a.pos.y, b.b.pos.x - b.a.pos.x));
    const g = ctx.createLinearGradient(0, -BEAM_HALF, 0, BEAM_HALF);
    g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(0.18, `rgba(${rgb},0.22)`); g.addColorStop(0.5, `rgba(${rgb},0.42)`); g.addColorStop(0.82, `rgba(${rgb},0.22)`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.globalAlpha = 0.85 + 0.15 * Math.sin(t * 2); ctx.fillStyle = g; ctx.fillRect(0, -BEAM_HALF, L, BEAM_HALF * 2);
    ctx.globalAlpha = 0.65; ctx.strokeStyle = mine ? F.player : F.enemy; ctx.lineWidth = px(1.6);
    ctx.setLineDash([22, 16]); ctx.lineDashOffset = -t * 40;
    for (const y of [-BEAM_HALF, BEAM_HALF]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(L, y); ctx.stroke(); }
    ctx.restore();
  }
  for (const w of state.fw.winds) {
    const d = windDir(w), k = Math.max(0, Math.min(1, (state.time - w.warnAt) / 0.8));
    if (state.time < w.hitAt + WIND_SWEEP * 0.9) {
      // 트인 땅은 금빛으로 물들고, 피할 그늘은 푸르게
      ctx.globalAlpha = k * (0.035 + 0.02 * Math.sin(t * 5)); ctx.fillStyle = '#ffc24a'; ctx.fillRect(0, 0, m.width, m.height);
      for (const shapes of shelterShapes(state, mission, d)) {
        const path = new Path2D();
        for (const q of shapes) { q.forEach((v, i) => (i ? path.lineTo(v.x, v.y) : path.moveTo(v.x, v.y))); path.closePath(); }
        ctx.globalAlpha = k * 0.4; ctx.fillStyle = '#2a78a8'; ctx.fill(path);
      }
      ctx.globalAlpha = k * (0.75 + 0.2 * Math.sin(t * 5)); ctx.lineWidth = px(3); ctx.strokeStyle = '#9fe0ff'; ctx.lineCap = 'round';
      ctx.beginPath(); for (const [a, b] of shelterOutline(state, mission, w)) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); } ctx.stroke();
      // 바람이 부는 쪽으로 흐르는 화살 줄
      ctx.strokeStyle = '#ffe2a0'; ctx.lineWidth = px(2.4);
      const ang = Math.atan2(d.y, d.x), run = (t * 90) % 220;
      for (let y = 110; y < m.height; y += 220) for (let x = 110; x < m.width; x += 220) {
        const qx = x + d.x * (run - 110), qy = y + d.y * (run - 110);
        if (!visible(qx, qy, 30)) continue;
        ctx.save(); ctx.translate(qx, qy); ctx.rotate(ang); ctx.globalAlpha = k * 0.55 * Math.sin((run / 220) * Math.PI);
        for (const o of [0, 16]) { ctx.beginPath(); ctx.moveTo(o - 12, -15); ctx.lineTo(o, 0); ctx.lineTo(o - 12, 15); ctx.stroke(); }
        ctx.restore();
      }
    }
    if (state.time >= w.hitAt) {
      const f = windFront(w, mission, state.time), tail = 260;
      const g = ctx.createLinearGradient(d.x * (f - tail), d.y * (f - tail), d.x * f, d.y * f);
      g.addColorStop(0, 'rgba(255,214,120,0)'); g.addColorStop(0.8, 'rgba(255,226,150,0.45)'); g.addColorStop(1, 'rgba(255,248,220,0.85)');
      ctx.globalAlpha = 1; ctx.fillStyle = g;
      if (d.x) ctx.fillRect(Math.min(d.x * f, d.x * (f - tail)), 0, tail, m.height); else ctx.fillRect(0, Math.min(d.y * f, d.y * (f - tail)), m.width, tail);
    }
  }
  ctx.restore(); ctx.globalAlpha = 1;
}
const pointMaps = new WeakMap<MissionDef, Map<string, MapPointDef>>();
function pointsOf(m: MissionDef): Map<string, MapPointDef> {
  let v = pointMaps.get(m);
  if (!v) pointMaps.set(m, v = new Map(m.map.points.map((p) => [p.id, p])));
  return v;
}

/** 뿌리 번짐(검붉은 바닥 + 핏줄) · 땅속 길 입구 · 무너질 예고 원 · 무너진 구멍 · 맥동 예고 */
function drawPhase3(ctx: CanvasRenderingContext2D, mission: MissionDef, state: BattleState, t: number): void {
  const st = state.p3;
  if (!st && !mission.tunnels?.length) return;
  ctx.save();
  // 뿌리 번짐
  for (const e of st?.creeps ?? []) {
    if (e.r <= 1 || !visible(e.x, e.y, e.r)) continue;
    const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.r);
    g.addColorStop(0, 'rgba(40,6,10,0.72)'); g.addColorStop(0.75, 'rgba(70,10,18,0.55)'); g.addColorStop(1, 'rgba(90,14,22,0)');
    ctx.globalAlpha = 1; ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, TAU); ctx.fill();
    // 핏줄: 가운데서 바깥으로 굽어 뻗는 가는 줄 (천천히 맥박)
    ctx.strokeStyle = '#a0182a'; ctx.lineCap = 'round';
    ctx.globalAlpha = 0.5 + 0.15 * Math.sin(t * 2.4 + e.uid);
    ctx.lineWidth = Math.max(px(1.2), e.r * 0.012);
    for (const v of veinsOf(e.uid)) {
      const L = e.r * v.len, ca = Math.cos(v.a), sa = Math.sin(v.a), cb = Math.cos(v.a + v.bend), sb = Math.sin(v.a + v.bend);
      ctx.beginPath(); ctx.moveTo(e.x + ca * e.r * 0.08, e.y + sa * e.r * 0.08);
      ctx.quadraticCurveTo(e.x + ca * L * 0.55, e.y + sa * L * 0.55, e.x + cb * L, e.y + sb * L);
      ctx.stroke();
    }
    // 가장자리: 원천이 살아 있으면 엷게 빛나는 테
    if (e.alive) {
      ctx.globalAlpha = 0.35; ctx.strokeStyle = '#ff3a3a'; ctx.lineWidth = px(1.5);
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, TAU); ctx.stroke();
    }
  }
  // 땅속 길 입구: 검은 구멍 + 흙빛 테. 적이 쓰는 입구는 붉은 테, 아직 닫힌 입구는 점선
  for (const tn of mission.tunnels ?? []) {
    const open = !tn.openAfter || state.objectiveCompletedAt[tn.openAfter] !== undefined;
    const side = tn.side ?? 'player';
    const rim = side === 'enemy' ? '#c8403a' : side === 'both' ? '#d89a5a' : '#d8c25a';
    if (open && side !== 'enemy') {
      ctx.globalAlpha = 0.28; ctx.strokeStyle = rim; ctx.lineWidth = px(2); ctx.setLineDash([px(6), px(10)]);
      ctx.beginPath(); ctx.moveTo(tn.a.x, tn.a.y); ctx.lineTo(tn.b.x, tn.b.y); ctx.stroke(); ctx.setLineDash([]);
    }
    for (const p of [tn.a, tn.b]) {
      if (!visible(p.x, p.y, tn.radius)) continue;
      if (!groundRingStyle.pits) { ctx.globalAlpha = 0.85; ctx.fillStyle = '#0c0806'; ctx.beginPath(); ctx.arc(p.x, p.y, tn.radius * 0.5, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = open ? 0.9 : 0.45; ctx.strokeStyle = rim; ctx.lineWidth = px(open ? 3 : 2);
      if (!open) ctx.setLineDash([px(8), px(8)]);
      ctx.beginPath(); ctx.arc(p.x, p.y, tn.radius, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      if (open) {
        const k = (t * 0.7) % 1;
        ctx.globalAlpha = 0.5 * (1 - k); ctx.lineWidth = px(2);
        ctx.beginPath(); ctx.arc(p.x, p.y, tn.radius * (1 - k * 0.5), 0, TAU); ctx.stroke();
      }
    }
  }
  // 무너질 예고 · 무너진 구멍 · 맥동 예고
  for (const h of st?.holes ?? []) {
    if (!visible(h.pos.x, h.pos.y, h.radius) || state.time < h.warnAt) continue;
    const pulse = h.openUntil <= h.hitAt;
    if (!h.hit) {
      const k = Math.max(0, Math.min(1, (state.time - h.warnAt) / Math.max(0.1, h.hitAt - h.warnAt)));
      const blink = 0.55 + 0.45 * Math.sin(t * (8 + k * 10));
      ctx.globalAlpha = 0.12 + 0.22 * k; ctx.fillStyle = pulse ? '#ff2a3a' : '#ff3a2a';
      ctx.beginPath(); ctx.arc(h.pos.x, h.pos.y, h.radius, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.6 + 0.4 * blink; ctx.strokeStyle = '#ff4a3a'; ctx.lineWidth = px(3);
      ctx.beginPath(); ctx.arc(h.pos.x, h.pos.y, h.radius, 0, TAU); ctx.stroke();
      // 안쪽으로 좁혀 드는 고리: 다 좁혀지면 무너진다
      ctx.globalAlpha = 0.8; ctx.lineWidth = px(2);
      ctx.beginPath(); ctx.arc(h.pos.x, h.pos.y, h.radius * (1 - k), 0, TAU); ctx.stroke();
      continue;
    }
    if (pulse) continue;
    // 구멍: 가장자리가 들쭉날쭉한 검은 원. 막힘이 풀리기 1초 전부터 옅어진다
    const fade = Math.max(0, Math.min(1, h.openUntil - state.time));
    if (groundRingStyle.pits) {
      // 둘레 땅에 번진 금: 구덩이에서 바깥으로 뻗으며 꺾이고 가늘어진다
      const out = Math.min(1, (state.time - h.hitAt) / 0.4);
      ctx.strokeStyle = '#120c08'; ctx.lineCap = 'round';
      for (let i = 0; i < 15; i++) {
        const v = Math.sin(i * 12.9 + h.pos.x * 0.7 + h.pos.y) * 43758.5, r1 = v - Math.floor(v), len = h.radius * (0.12 + r1 * 0.34) * out;
        let a = (i + r1 * 0.8) / 15 * TAU, x = h.pos.x + Math.cos(a) * h.radius * 0.9, y = h.pos.y + Math.sin(a) * h.radius * 0.9;
        for (let j = 0; j < 3; j++) {
          ctx.globalAlpha = 0.62 * fade * (1 - j * 0.24); ctx.lineWidth = h.radius * (0.03 - j * 0.009);
          ctx.beginPath(); ctx.moveTo(x, y); a += (((r1 * 97 * (j + 1)) % 1) - 0.5) * 1.1;
          x += Math.cos(a) * len / 3; y += Math.sin(a) * len / 3; ctx.lineTo(x, y); ctx.stroke();
        }
      }
      continue;
    }
    ctx.globalAlpha = 0.9 * fade; ctx.fillStyle = '#080404';
    ctx.beginPath();
    for (let i = 0; i <= 18; i++) {
      const a = (i / 18) * TAU, r = h.radius * (0.92 + 0.08 * Math.sin(i * 2.7 + h.pos.x));
      if (i === 0) ctx.moveTo(h.pos.x + Math.cos(a) * r, h.pos.y + Math.sin(a) * r); else ctx.lineTo(h.pos.x + Math.cos(a) * r, h.pos.y + Math.sin(a) * r);
    }
    ctx.fill();
    ctx.globalAlpha = 0.6 * fade; ctx.strokeStyle = '#5a4030'; ctx.lineWidth = px(3);
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

/**
 * 3D 화면 위 2D 덧그림(체력 막대·떠오르는 숫자·끌어 선택 상자·번쩍임).
 * project: 월드 px + 높이(m) → 화면 CSS px (화면 밖이면 null)
 */
/** 5.23 신경 실 그림: 그리는 가닥 수 상한 (평소 · 번개) */
const NERVE_DRAW_MAX = 90;
const NERVE_BOLT_MAX = 140;
/** 그림용 흔들림 (같은 때·같은 가닥이면 같은 값) */
const jit = (a: number, b: number): number => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v) - 0.5; };
function drawNerve(
  ctx: CanvasRenderingContext2D, state: BattleState, vp: Viewport,
  project: (x: number, y: number, h: number) => { x: number; y: number } | null,
): void {
  const nets = state.nerve;
  if (!nets) return;
  let byUid: Map<number, UnitState> | null = null;
  const off = (p: { x: number; y: number }) => p.x < -60 || p.y < -60 || p.x > vp.width + 60 || p.y > vp.height + 60;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const who of ['player', 'allyAI'] as const) {
    const net = nets[who];
    if (!net || !net.edges.length) continue;
    byUid ??= new Map(state.units.filter((u) => u.hp > 0).map((u) => [u.uid, u]));
    const sync = (net.syncUntil ?? -1) > state.time;
    const live = sync || (net.netUntil ?? -1) > state.time;
    const hum = !live && who === 'player' && slDoctrine(state) === 'pulse'; // 번개 실 교리: 늘 약한 번개
    const e = net.edges;
    const max = (live ? NERVE_BOLT_MAX : NERVE_DRAW_MAX) * 2;
    const frame = Math.floor(state.time * 18);
    for (let i = 0, drawn = 0; i < e.length && drawn < max; i += 2) {
      const ua = byUid.get(e[i]), ub = byUid.get(e[i + 1]);
      if (!ua || !ub) continue;
      const a = project(ua.pos.x, ua.pos.y, 0.6), b = project(ub.pos.x, ub.pos.y, 0.6);
      if (!a || !b || (off(a) && off(b))) continue;
      drawn += 2;
      if (hum) {
        // 번개 실 교리: 옅은 금빛 테 위로 진주빛 실이 가늘게 떨린다
        const o = jit(frame + i, 1) * 3;
        ctx.globalAlpha = 0.16; ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo((a.x + b.x) / 2 + o, (a.y + b.y) / 2 + o, b.x, b.y); ctx.stroke();
        ctx.globalAlpha = (frame + i) % 5 === 0 ? 0.75 : 0.42; ctx.strokeStyle = '#f6f2e8'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo((a.x + b.x) / 2 + o, (a.y + b.y) / 2 + o, b.x, b.y); ctx.stroke();
        continue;
      }
      if (!live) {
        // 평소: 가는 진주빛 실 한 올 (살짝 처진 곡선)
        ctx.globalAlpha = 0.16;
        ctx.strokeStyle = '#f4f0e6';
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + 4, b.x, b.y);
        ctx.stroke();
        continue;
      }
      // 번개: 마디 다섯의 꺾인 선. 아래에 옅은 금빛 테, 위에 밝은 진주빛 심
      const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
      const nx = -dy / L, ny = dx / L, amp = Math.min(9, 3 + L * 0.06);
      const pts: Array<[number, number]> = [[a.x, a.y]];
      for (let k = 1; k < 5; k++) {
        const t = k / 5, o = jit(frame + i, k) * 2 * amp;
        pts.push([a.x + dx * t + nx * o, a.y + dy * t + ny * o]);
      }
      pts.push([b.x, b.y]);
      const path = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]); ctx.stroke(); };
      ctx.globalAlpha = sync ? 0.32 : 0.24;
      ctx.strokeStyle = '#ffd98a';
      ctx.lineWidth = sync ? 5 : 4;
      path();
      ctx.globalAlpha = 0.92;
      ctx.strokeStyle = (frame + i) % 7 === 0 ? '#ffffff' : '#f6f2e8';
      ctx.lineWidth = sync ? 1.9 : 1.5;
      path();
    }
  }
  ctx.globalAlpha = 1;
}

/** 실라 「얽어매기」 교리: 적에게 걸린 실 (친 병력 → 적, 진주빛 팽팽한 선). 적 곁에 가닥 수만큼 작은 매듭 */
function drawSlHooks(
  ctx: CanvasRenderingContext2D, state: BattleState, vp: Viewport,
  project: (x: number, y: number, h: number) => { x: number; y: number } | null,
): void {
  let byUid: Map<number, UnitState> | null = null;
  let drawn = 0;
  ctx.save();
  ctx.lineCap = 'round';
  for (const u of state.units) {
    const h = u.slHooks;
    if (!h?.length || u.hp <= 0 || drawn > 80) continue;
    const q = project(u.pos.x, u.pos.y, 0.8);
    if (!q || q.x < -60 || q.y < -60 || q.x > vp.width + 60 || q.y > vp.height + 60) continue;
    byUid ??= new Map(state.units.filter((x) => x.hp > 0 && x.controller === 'player').map((x) => [x.uid, x]));
    let n = 0;
    for (let i = 0; i < h.length; i += 2) {
      const left = h[i + 1] - state.time;
      if (left <= 0) continue;
      const a = byUid.get(h[i]);
      const p = a ? project(a.pos.x, a.pos.y, 0.6) : null;
      if (!p) continue;
      n++; drawn++;
      ctx.globalAlpha = 0.25 + 0.4 * Math.min(1, left / 1.5);
      ctx.strokeStyle = '#f4f0e6'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    }
    if (n > 0) {
      // 걸린 가닥 수만큼 적 둘레에 작은 진주빛 매듭
      const k = Math.min(5, n);
      ctx.globalAlpha = 0.9; ctx.fillStyle = '#f4f0e6';
      for (let j = 0; j < k; j++) {
        const ang = state.time * 1.5 + (j / k) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(q.x + Math.cos(ang) * 11, q.y + Math.sin(ang) * 6, 1.8, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  ctx.restore();
}

/** 베스파 「길들인 숙주」 교리: 풀리지 않는 숙주 머리 위에 분홍 고리 (넘쳐서 곧 풀리는 숙주는 깜박인다) */
function drawTamed(
  ctx: CanvasRenderingContext2D, state: BattleState, vp: Viewport,
  project: (x: number, y: number, h: number) => { x: number; y: number } | null,
  topOf: (u: UnitState) => number,
): void {
  ctx.save();
  ctx.strokeStyle = '#ff8fc8'; ctx.lineWidth = 1.6;
  for (const u of state.units) {
    if (u.hp <= 0 || u.vesHost !== 'tame') continue;
    if (u.expireAt !== undefined && Math.floor(state.time * 6) % 2 === 1) continue;
    const q = project(u.pos.x, u.pos.y, topOf(u) + 0.4);
    if (!q || q.x < -40 || q.y < -40 || q.x > vp.width + 40 || q.y > vp.height + 40) continue;
    const r = Math.max(7, Math.min(16, u.radius * 0.7));
    ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.ellipse(q.x, q.y - 4, r, r * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

/** 5.22 집결 중이면 그 쪽 병력의 드론은 떠나 있다 (그림용: 상태를 바꾸지 않는다) */
/** 5.23.1 설정 「가득 찬 체력 막대 숨기기」: 켜면 골라 놓은 병력도 체력·보호막이 가득 차 있으면 막대를 그리지 않는다 */
let hideFullHp = false;
export function setHideFullHp(on: boolean): void { hideFullHp = on; }
/** 체력 막대를 그릴지: 다친 병력, 보호막이 깎인 병력, (설정이 꺼져 있으면) 골라 놓은 병력 */
export function showsHpBar(u: Pick<UnitState, 'hp' | 'shield' | 'stats'>, selected: boolean, hideFull = hideFullHp): boolean {
  const hurt = u.hp < u.stats.maxHp || (!!u.stats.maxShield && u.shield < u.stats.maxShield);
  return hurt || (selected && !hideFull);
}

/** 전장 이름표 글꼴: 화면의 다른 글자와 같은 것 */
const LABEL_FONT = "600 12.5px 'Pretendard Variable', Pretendard, sans-serif";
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
    const wall = mission.map.terrain.gates?.some((g) => g.kind === 'wall' && g.pointId === p.id);
    if (wall && (st?.hp ?? 0) <= 0) continue; // 무너진 벽은 이름을 거둔다
    const owner = p.kind === 'playerBase' ? 'player' : p.kind === 'core' || p.kind === 'spawn' ? 'enemy' : st?.owner ?? null;
    const sz = Math.max(16, Math.min(46, p.radius * 0.45));
    const y = sc.y + Math.min(p.radius, sz * 1.6) * zoom * 0.75 + 6;
    // 5.68 이름과 상태를 한 줄로: 아무도 차지하지 않은 곳은 이름 앞에 빈 고리만, 확보·점령 중일 때만 글로 알린다
    const ps = wall ? null : (state.torch && p.relic === 'hearth' ? torchStatus(state, p.id, st) : pointStatus(p.kind, st)), told = ps && ps.tone !== 'neutral' ? ps.text : '';
    ctx.font = LABEL_FONT;
    const nameW = ctx.measureText(p.label).width, toldW = told ? ctx.measureText(told).width + 8 : 0, dotW = ps ? 13 : 0;
    const w = (nameW + toldW + dotW) / 2 + 7;
    if (underHud(overlay.hud, sc.x - w, y - 2, sc.x + w, y + 16)) continue; // 화면 정보 창 밑으로 파고들지 않게
    const tc = ps?.tone === 'player' ? theme.player : ps?.tone === 'enemy' ? theme.enemy : '#a39d8c';
    // 병력이 이름표 자리에 서 있으면 흐리게 (싸움을 가리지 않게). 점령이 오가는 중이면 그대로
    const calm = !told || told === '확보' || told === '켜짐';
    const hidden = calm && state.units.some((u) => { if (u.hp <= 0 || Math.abs(u.pos.x - p.pos.x) > 260 || Math.abs(u.pos.y - p.pos.y) > 260) return false; const q = project(u.pos.x, u.pos.y, 0); return !!q && q.x > sc.x - w - 8 && q.x < sc.x + w + 8 && q.y > y - 6 && q.y < y + 34; });
    ctx.globalAlpha = hidden ? 0.3 : 0.86;
    ctx.fillStyle = 'rgba(12,14,17,0.78)'; ctx.beginPath(); ctx.roundRect(sc.x - w, y - 3, w * 2, 20, 4); ctx.fill();
    ctx.globalAlpha = hidden ? 0.45 : 1; ctx.textAlign = 'left';
    let lx = sc.x - w + 7;
    if (ps) {
      ctx.beginPath(); ctx.arc(lx + 4, y + 7, 3.6, 0, Math.PI * 2);
      if (told) { ctx.fillStyle = tc; ctx.fill(); } else { ctx.lineWidth = 1.5; ctx.strokeStyle = tc; ctx.stroke(); }
      lx += dotW;
    }
    ctx.fillStyle = owner ? colors(owner === 'player' ? theme.player : theme.enemy).light : '#ddd8ca';
    ctx.fillText(p.label, lx, y);
    if (told) { ctx.fillStyle = colors(tc).light; ctx.fillText(told, lx + nameW + 8, y); }
    ctx.textAlign = 'center'; ctx.globalAlpha = 1; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(18,16,10,0.85)';
    // 5.11 우리가 지키는 지점: 이름 아래 내구도 막대
    if (p.ally && p.hp && st && st.hp !== null) {
      const ratio = Math.max(0, st.hp / p.hp);
      bar(ctx, sc.x, y + 19, 64, 5, ratio, ratio > 0.5 ? '#7dffb0' : ratio > 0.25 ? '#ffd24d' : '#ff5a4a');
    }
    if (wall && st && p.hp) {
      if (st.owner === 'enemy') bar(ctx, sc.x, y + 19, 72, 5, Math.max(0, (st.hp ?? 0) / p.hp), '#ffc860');
      else { const how = '병력을 고르고 누르면 부숨'; ctx.strokeText(how, sc.x, y + 17); ctx.fillStyle = '#ffe0a0'; ctx.fillText(how, sc.x, y + 17); }
      continue;
    }
  }
  // 5.44 빛바람 예고: 피할 그늘마다 남은 초
  for (const w of state.fw?.winds ?? []) {
    const left = Math.ceil(w.hitAt - state.time);
    if (left <= 0) continue;
    for (const [far] of shelterShapes(state, mission, windDir(w))) {
      const sc = project(far.reduce((a, v) => a + v.x / far.length, 0), far.reduce((a, v) => a + v.y / far.length, 0), 0), text = `피할 그늘 · ${left}초`;
      if (!sc || sc.x < 0 || sc.y < 0 || sc.x > vp.width || sc.y > vp.height) continue;
      ctx.font = '700 13px sans-serif';
      const tw = ctx.measureText(text).width / 2 + 7;
      if (underHud(overlay.hud, sc.x - tw, sc.y - 10, sc.x + tw, sc.y + 10)) continue;
      ctx.fillStyle = 'rgba(10,30,46,0.88)'; ctx.fillRect(sc.x - tw, sc.y - 10, tw * 2, 20); ctx.fillStyle = '#c8ecff'; ctx.fillText(text, sc.x, sc.y - 7);
    }
  }
  const sel = overlay.selected;
  for (const u of state.units) {
    if (u.hp <= 0 || u.riftHeld || RIFT_FLOOR.has(u.defId)) continue;
    const hasShield = !!u.stats.maxShield;
    // 5.34 야누 쌍둥이: 숨은 몸이 다쳐 있으면(회복 중) 막대를 보인다
    const tw = u.twin && !u.twin.dead && u.twin.out === undefined ? u.twin : null;
    if (!showsHpBar(u, sel.has(u.uid)) && !(tw && tw.hp < tw.maxHp - 0.5)) continue;
    const s = project(u.pos.x, u.pos.y, topOf(u));
    if (!s || s.x < -40 || s.y < -40 || s.x > vp.width + 40 || s.y > vp.height + 40) continue;
    // 5.174 단계가 있는 보스: 막대를 더 크게, 고비마다 눈금 (넘긴 고비보다 높게는 회복하지 못한다)
    const phases = u.side === 'enemy' ? unitById.get(u.defId)?.phases : undefined;
    const w = phases ? 84 : Math.max(18, Math.min(60, u.radius * 1.6)), h = phases ? 5.5 : 3.5;
    const ratio = u.hp / u.stats.maxHp;
    bar(ctx, s.x, s.y, w, h, ratio, ratio > 0.5 ? '#7dffb0' : ratio > 0.25 ? '#ffd24d' : '#ff5a4a');
    phases?.forEach((p, i) => { ctx.fillStyle = i < (u.phase ?? 0) ? '#ffffff' : '#14120c'; ctx.fillRect(s.x - w / 2 + w * p.belowHp - 1, s.y - 1, 2, h + 2); });
    if (hasShield) bar(ctx, s.x, s.y - 6, w, 2.8, u.shield / (u.stats.maxShield as number), '#5fe6ff');
    // 5.34 숨은 몸 체력: 체력 막대 바로 아래 얇은 막대 (빛의 층 청록 · 그늘의 층 자홍)
    if (tw) bar(ctx, s.x, s.y + 5, w, 2, tw.hp / Math.max(1, tw.maxHp), layerOfDef(tw.defId) === 'shade' ? '#ff6ad5' : '#7fe9ff');
  }
  // 5.4.1 분신: 남은 시간 막대 (은백색, 3초 남으면 깜박임). 체력 막대 바로 아래
  for (const u of state.units) {
    if (u.hp <= 0 || !u.echo || u.infested || u.side === 'enemy' || u.expireAt === undefined) continue;
    const left = u.expireAt - state.time;
    const total = u.expireAt - u.spawnedAt;
    if (left <= 0 || total <= 0) continue;
    const s = project(u.pos.x, u.pos.y, topOf(u));
    if (!s || s.x < -40 || s.y < -40 || s.x > vp.width + 40 || s.y > vp.height + 40) continue;
    const w = Math.max(18, Math.min(60, u.radius * 1.6));
    if (left < 3 && Math.floor(state.time * 6) % 2 === 1) continue;
    bar(ctx, s.x, s.y + 5.5, w, 2.6, left / total, left < 3 ? '#ff7a5c' : ECHO_RING);
  }
  // 5.21 잠식 (에반): 적 머리 위 호박색 막대 (10겹이면 밝게)
  if (state.corrodeOn) {
    for (const u of state.units) {
      const c = u.corrode;
      if (u.hp <= 0 || u.side !== 'enemy' || !c || c.n < 1 || state.time - c.at >= 8) continue;
      const s = project(u.pos.x, u.pos.y, topOf(u));
      if (!s || s.x < -40 || s.y < -40 || s.x > vp.width + 40 || s.y > vp.height + 40) continue;
      const w = Math.max(18, Math.min(60, u.radius * 1.6));
      bar(ctx, s.x, s.y - (u.stats.maxShield ? 11 : 6), w, 2.8, Math.min(1, c.n / 10), c.n >= 10 ? '#ffd28a' : '#e0a040');
    }
    // 5.28 표적 감염 교리: 지금 잠식을 쌓는 단 하나의 적에 호박빛 조준 고리 (돌며 좁아진다)
    const mk = state.evMark;
    if (mk && state.loadout.doctrineId === 'ev_docSpray' && state.time - mk.at < 2) {
      const u = state.units.find((x) => x.uid === mk.uid);
      const p = u && u.hp > 0 ? project(u.pos.x, u.pos.y, topOf(u) * 0.5) : null;
      if (u && p) {
        const r = Math.max(12, Math.min(40, u.radius * 1.5)) * (1.15 - 0.15 * Math.sin(state.time * 6));
        const a0 = state.time * 2.4;
        ctx.save();
        ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2; ctx.globalAlpha = 0.9; ctx.lineCap = 'round';
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(p.x, p.y, r, a0 + i * Math.PI / 2, a0 + i * Math.PI / 2 + 0.9); ctx.stroke(); }
        ctx.restore();
      }
    }
  }
  // 5.29 브란 교리: 어미의 방패 — 거신 둘레 땅에 옅은 황동빛 원 (대신 맞는 동안 밝게) · 긴급 탈출 — 달리는 조종사에 고리와 남은 시간 막대
  const bd = state.brnDoc;
  if (bd && state.loadout.mainCommanderId === 'bran') {
    const doc = state.loadout.doctrineId;
    if (doc === 'brn_docBond' && bd.heroUid !== null) {
      const h = state.units.find((x) => x.uid === bd.heroUid && x.hp > 0);
      if (h) {
        const hot = state.time - (bd.fxAt ?? -9) < 0.4;
        ctx.save();
        ctx.strokeStyle = '#e8b04a'; ctx.lineWidth = hot ? 2 : 1.4; ctx.globalAlpha = hot ? 0.55 : 0.22; ctx.setLineDash([7, 6]);
        ctx.beginPath();
        let started = false;
        for (let i = 0; i <= 40; i++) {
          const a = (i / 40) * Math.PI * 2 + state.time * 0.15;
          const q = project(h.pos.x + Math.cos(a) * SHIELD_R, h.pos.y + Math.sin(a) * SHIELD_R, 1);
          if (!q) { started = false; continue; }
          if (!started) { ctx.moveTo(q.x, q.y); started = true; } else ctx.lineTo(q.x, q.y);
        }
        ctx.stroke();
        ctx.restore();
      }
    }
    if (doc === 'brn_docRampage' && bd.pod) {
      const u = state.units.find((x) => x.uid === bd.pod!.uid && x.hp > 0);
      const q = u ? project(u.pos.x, u.pos.y, topOf(u) * 0.5) : null;
      if (u && q) {
        const r = 16 + 3 * Math.sin(state.time * 8);
        ctx.save();
        ctx.strokeStyle = '#ffd48a'; ctx.lineWidth = 2; ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        const top = project(u.pos.x, u.pos.y, topOf(u));
        const left = Math.max(0, bd.pod.until - state.time);
        if (top) {
          bar(ctx, top.x, top.y + 5.5, 26, 2.6, left / EJECT_SURVIVE, '#e8b04a');
          ctx.save();
          ctx.font = '700 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(14,16,19,0.85)'; ctx.fillStyle = '#ffd48a';
          ctx.strokeText('브란 탈출', top.x, top.y - 4); ctx.fillText('브란 탈출', top.x, top.y - 4);
          ctx.restore();
        }
      }
    }
  }
  // 5.22 볼코바 드론·레이저는 3D 장면(render3d/droneFlock)이 그린다
  // 5.23 신경 실 (실라): 평소엔 아주 옅은 진주빛 실, 번개 그물·동기화 중엔 금빛 테를 두른 진주빛 번개
  if (state.nerve) drawNerve(ctx, state, vp, project);
  if (state.loadout.mainCommanderId === 'silla' && slDoctrine(state) === 'hook') drawSlHooks(ctx, state, vp, project);
  if (state.loadout.mainCommanderId === 'odra') drawOdraDoc(ctx, state, vp.width, vp.height, project); // 오드라 교리: 굴 요새 테두리·굴 둥지 고리
  if (state.loadout.mainCommanderId === 'ursha') drawUrshaDoc(ctx, state, vp.width, vp.height, project); // 우르샤 「진창 깔기」 교리
  if (state.loadout.mainCommanderId === 'kshir') drawKshirDoc(ctx, state, vp.width, vp.height, project); // 크쉬르 「사냥터」 교리
  if (state.loadout.mainCommanderId === 'vespa' && vesDoctrine(state) === 'tame') drawTamed(ctx, state, vp, project, topOf);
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
  drawAimCount(ctx, state, overlay, project);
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
  drawGoalLabels(ctx, state, mission, vp, overlay, project, topOf);
  genesisGlow(ctx, state, vp);
  if (state.flash > 0) {
    ctx.globalAlpha = Math.min(1, state.flash * 0.5);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, vp.width, vp.height); ctx.globalAlpha = 1;
  }
}

/** 5.8.2 제네시스(내 영웅) 동안 화면 가장자리에 도는 금빛: 시작에 세게 번졌다가 은은히 남고, 빛기둥이 내릴 때마다 살짝 밝아진다 */
function genesisGlow(ctx: CanvasRenderingContext2D, state: BattleState, vp: Viewport): void {
  const r = state.ultRuns?.find((x) => x.kind === 'genesis' && x.who === 'player');
  if (!r || r.kind !== 'genesis') return;
  const t = state.time, age = t - r.start, left = r.until - t;
  const intro = age < 0.25 ? age / 0.25 : Math.max(0, 1 - (age - 0.25) / 0.9);
  const beat = r.shot ? Math.max(0, 1 - (t - r.shot.at) / 0.3) : 0;
  const a = Math.min(1, Math.max(0, age / 0.25)) * Math.min(1, Math.max(0, left / 0.3 + 0.2)) * (0.32 + 0.4 * intro + 0.12 * beat);
  if (a <= 0.01) return;
  const cx = vp.width / 2, cy = vp.height / 2, R = Math.hypot(cx, cy);
  const g = ctx.createRadialGradient(cx, cy, R * 0.45, cx, cy, R);
  g.addColorStop(0, 'rgba(255,215,122,0)');
  g.addColorStop(0.65, `rgba(255,215,122,${(0.35 * a).toFixed(3)})`);
  g.addColorStop(1, `rgba(255,236,190,${(0.75 * a).toFixed(3)})`);
  ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, 0, vp.width, vp.height);
  if (intro > 0) { ctx.globalAlpha = 0.14 * intro; ctx.fillStyle = '#ffe9b0'; ctx.fillRect(0, 0, vp.width, vp.height); ctx.globalAlpha = 1; }
}
