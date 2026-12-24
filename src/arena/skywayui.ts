/** 별다리의 글과 작은 지도 그림. 규칙(skyway.ts)은 읽기만 한다 */
import { MAP, MAP_H, MAP_W } from './map';
import type { ArenaState } from './rules';
import { SKYWAY, spanEnd } from './skyway';

const OURS = '#8fd0ff', FOES = '#ff9a80', GOLD = '#ffdf9a', QUIET = '#c9cde6';
/** 장치 위에 띄우는 이름과 지금 할 일 */
export function skywayWord(a: ArenaState): { name: string; text: string; color: string } | null {
  const s = a.skyway; if (!s) return null;
  const left = Math.max(0, Math.ceil(s.at - a.b.time));
  if (s.phase === 'sleep') return { name: '별다리 장치', text: `${left}초 뒤에 깨어납니다`, color: QUIET };
  if (s.phase === 'open') return { name: s.side === 'player' ? '우리 별다리' : '적의 별다리', text: left <= SKYWAY.warn ? `곧 접힙니다 ${left}초` : `${left}초 뒤에 접힙니다`, color: s.side === 'player' ? OURS : FOES };
  if (s.clash) return { name: '별다리 장치', text: '두 편이 맞서 멈췄습니다', color: GOLD };
  if (s.side && s.k > 0) return { name: '별다리 장치', text: `${s.side === 'player' ? '우리 편이' : '적이'} 차지하는 중 ${Math.floor(s.k * 100)}%`, color: s.side === 'player' ? OURS : FOES };
  return { name: '별다리 장치', text: '둘레에 서서 차지하세요', color: GOLD };
}

/** 작은 지도: 허공, 다리가 놓일 자리와 놓인 다리, 장치. W·H 는 그림의 크기 */
export function skywayMini(g: CanvasRenderingContext2D, a: ArenaState, W: number, H: number): void {
  const s = a.skyway, D = MAP.skyway; if (!s || !D) return;
  const x = (v: number) => v / MAP_W * W, y = (v: number) => v / MAP_H * H, t = a.b.time, end = spanEnd(s);
  g.save(); g.fillStyle = 'rgba(3,4,14,0.92)'; g.strokeStyle = 'rgba(255,206,120,0.5)'; g.lineWidth = 0.8;
  for (const p of D.voids) { g.beginPath(); p.forEach((v, i) => (i ? g.lineTo(x(v.x), y(v.y)) : g.moveTo(x(v.x), y(v.y)))); g.closePath(); g.fill(); g.stroke(); }
  for (const e of ['player', 'enemy'] as const) {
    const q = D.spans[e], X = x(q.x0), w = x(q.x1) - X, Y = y(D.mid - D.half), h = y(D.half * 2); g.fillStyle = 'rgba(3,4,14,0.92)'; g.fillRect(X, Y, w, h);
    if (e === end) { g.globalAlpha = s.at - t < SKYWAY.warn ? 0.45 + 0.45 * Math.sin(t * 12) : 1; g.fillStyle = s.side === 'player' ? '#58b7ff' : '#ff6a4d'; g.fillRect(X, Y, w, h); g.globalAlpha = 1; }
    else { g.strokeStyle = 'rgba(190,204,255,0.6)'; g.setLineDash([2, 2.5]); g.lineWidth = 1; g.beginPath(); g.moveTo(X, y(D.mid)); g.lineTo(X + w, y(D.mid)); g.stroke(); g.setLineDash([]); }
  }
  g.restore();
}
/** 장치 표시는 안개 위에 그린다: 깨어 있는지는 늘 보인다 */
export function skywayMark(g: CanvasRenderingContext2D, a: ArenaState, W: number, H: number): void {
  const s = a.skyway, D = MAP.skyway; if (!s || !D) return;
  const X = D.at.x / MAP_W * W, Y = D.at.y / MAP_H * H, up = s.phase !== 'sleep', col = s.side && up ? (s.side === 'player' ? '#58b7ff' : '#ff6a4d') : up ? '#ffd36b' : '#8f98c8';
  g.save(); g.lineCap = 'butt';
  if (s.phase === 'awake') { const w = (a.b.time * 1.1) % 1; g.beginPath(); g.arc(X, Y, 6 + w * 8, 0, 7); g.lineWidth = 2; g.strokeStyle = `rgba(255,211,107,${1 - w})`; g.stroke(); }
  g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 2 : 5, w = i / 8 * Math.PI * 2 - Math.PI / 2; g.lineTo(X + Math.cos(w) * r, Y + Math.sin(w) * r); } g.closePath(); g.fillStyle = col; g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(10,12,20,0.8)'; g.stroke();
  if (s.phase === 'awake' && s.k > 0) { g.beginPath(); g.arc(X, Y, 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s.k); g.lineWidth = 2.5; g.strokeStyle = col; g.stroke(); }
  g.restore();
}
