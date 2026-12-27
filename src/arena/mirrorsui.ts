/** 거울탑의 글과 작은 지도 그림. 규칙(mirrors.ts)은 읽기만 한다 */
import { solidOf } from '../engine/fieldWorks';
import { MAP, MAP_H, MAP_W } from './map';
import type { ArenaState } from './rules';
import { BOTH, MIRRORS, MIRROR_NAME, litBy, type MirrorNo } from './mirrors';

const OURS = '#8fd0ff', FOES = '#ff9a80', GOLD = '#ffdf9a', QUIET = '#d8cfbe', BLUE = '#58b7ff', RED = '#ff6a4d';
/** 탑 아래에 띄우는 이름과 지금 할 일 */
export function mirrorWord(a: ArenaState, n: MirrorNo): { name: string; text: string; color: string } | null {
  const s = a.mirrors?.m[n]; if (!s) return null;
  const left = Math.max(0, Math.ceil(s.at - a.b.time)), name = MIRROR_NAME[n], mine = s.side === 'player';
  if (s.phase === 'sleep') return { name, text: `${left}초 뒤에 깨어납니다`, color: QUIET };
  if (s.phase === 'lit') return { name: mine ? '우리 거울탑' : '적의 거울탑', text: left <= MIRRORS.warn ? `곧 꺼집니다 ${left}초` : `${left}초 뒤에 꺼집니다`, color: mine ? OURS : FOES };
  if (s.clash) return { name, text: '두 편이 맞서 멈췄습니다', color: GOLD };
  if (s.side && s.k > 0) return { name, text: `${mine ? '우리 편이' : '적이'} 켜는 중 ${Math.floor(s.k * 100)}%`, color: mine ? OURS : FOES };
  return { name, text: '둘레에 서서 켜세요', color: GOLD };
}

/** 작은 지도: 집이 들어선 구역과 켜진 빛의 길. W·H 는 그림의 크기 */
export function mirrorsMini(g: CanvasRenderingContext2D, a: ArenaState, W: number, H: number): void {
  const D = MAP.mirrors, M = a.mirrors; if (!D || !M) return;
  const x = (v: number) => v / MAP_W * W, y = (v: number) => v / MAP_H * H, t = a.b.time;
  g.save(); g.fillStyle = 'rgba(186,146,76,0.78)'; g.strokeStyle = 'rgba(48,34,16,0.8)'; g.lineWidth = 0.8;
  for (const p of solidOf(MAP.mission)) { g.beginPath(); p.forEach((v, i) => (i ? g.lineTo(x(v.x), y(v.y)) : g.moveTo(x(v.x), y(v.y)))); g.closePath(); g.fill(); g.stroke(); }
  g.lineCap = g.lineJoin = 'round'; g.lineWidth = Math.max(3, y(D.half * 1.3));
  for (const n of BOTH) { const s = M.m[n], side = litBy(s); if (!side) continue; g.globalAlpha = s.at - t < MIRRORS.warn ? 0.4 + 0.35 * Math.sin(t * 12) : 0.75; g.strokeStyle = side === 'player' ? BLUE : RED; g.beginPath(); D.ways[side][n].forEach((v, i) => (i ? g.lineTo(x(v.x), y(v.y)) : g.moveTo(x(v.x), y(v.y)))); g.stroke(); }
  g.restore();
}
/** 탑 표시는 안개 위에 그린다: 깨어 있는지는 늘 보인다. 빛이 비친 포탑에는 고리를 두른다 */
export function mirrorsMark(g: CanvasRenderingContext2D, a: ArenaState, W: number, H: number): void {
  const D = MAP.mirrors, M = a.mirrors; if (!D || !M) return; g.save();
  for (const n of BOTH) {
    const s = M.m[n], X = D.at[n].x / MAP_W * W, Y = D.at[n].y / MAP_H * H, up = s.phase !== 'sleep', col = s.side && up ? (s.side === 'player' ? BLUE : RED) : up ? '#ffd36b' : '#a89a80';
    if (s.phase === 'awake') { const w = (a.b.time * 1.1 + n * 0.5) % 1; g.beginPath(); g.arc(X, Y, 5 + w * 7, 0, 7); g.lineWidth = 2; g.strokeStyle = `rgba(255,211,107,${1 - w})`; g.stroke(); }
    g.beginPath(); for (let i = 0; i < 8; i++) { const w = (i + 0.5) / 8 * Math.PI * 2; g.lineTo(X + Math.cos(w) * 4.6, Y + Math.sin(w) * 4.6); } g.closePath(); g.fillStyle = col; g.fill(); g.lineWidth = 1.2; g.strokeStyle = up ? '#fff4d8' : 'rgba(20,14,8,0.85)'; g.stroke();
    if (s.phase === 'awake' && s.k > 0) { g.beginPath(); g.arc(X, Y, 7.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s.k); g.lineWidth = 2.5; g.strokeStyle = col; g.stroke(); }
  }
  const T = M.shone && a.b.units.find((u) => u.uid === M.shone!.uid); if (T) { g.beginPath(); g.arc(T.pos.x / MAP_W * W, T.pos.y / MAP_H * H, 9 + Math.sin(a.b.time * 5), 0, 7); g.lineWidth = 2; g.strokeStyle = '#ffe08a'; g.stroke(); }
  g.restore();
}
