/**
 * 전장에 뜨는 숫자. 규칙이 내놓은 것(a.popups)을 받아 읽기 좋게 간추린다.
 *  · 같은 적에게 잇달아 들어간 잔 피해는 한 숫자로 모아 올린다. 큰 한 방은 모으지 않고 따로, 크게 띄운다
 *  · 내가 준 피해는 상대 오른쪽에서 위로 오르고, 내가 받은 피해는 내 왼쪽에서 아래로 내려간다. 받은 피해에는 빼기를 붙인다
 *  · 남이 주고받은 피해는 숫자로 띄우지 않는다 (체력 칸이 줄어드는 것으로 보인다)
 *  · 먼저 뜬 숫자가 자리를 지키고 새 숫자가 빈 곳을 찾는다. 놓을 곳이 없거나 너무 많으면 덜 중요한 것을 버린다
 */
import type { Vec2 } from '../engine/types';
import type { Letterer, Lettering } from './lettering';
import { Nudge, type Room } from './nudge';
import type { Popup } from './rules';
import type { Rect } from './shy';

/** join 이 안에 또 맞으면 모은다 · most 한 숫자가 모으는 가장 긴 시간 · live 마지막으로 맞은 뒤 떠 있는 시간 (초) · heavy 상대 최대 체력의 이만큼이면 큰 한 방 · cap 한꺼번에 띄우는 수 · takes 내가 받은 피해는 한꺼번에 이만큼만 (넘치면 큰 것과 새것을 남긴다. 얼마나 닳았는지는 체력 칸이 보여 준다) · rise 오르는 높이 (화면 점) */
export const DIGITS = { join: 0.45, most: 1.1, live: 0.95, heavy: 0.07, cap: 12, takes: 4, rise: 34 };
const INK = 'rgba(10,12,14,0.88)', TONES: Record<Popup['tone'], string> = { deal: '#fff3d0', take: '#ff8a70', gold: '#ffd15c', heal: '#9df0a4', note: '#ffffff' };

export interface Digit { tone: Popup['tone']; to: number | undefined; pos: Vec2; text: string; /** 모은 피해. 글이면 0 */ sum: number; skill?: string; heavy: boolean; /** 이만큼부터 큰 한 방 */ bar: number; big: boolean; at: number; last: number; gone?: boolean }
/** 남기는 차례 (작을수록 중요하다) */
export const rankOf = (d: Digit): number => (d.tone === 'note' ? 0 : d.tone === 'deal' ? (grand(d) ? 1 : d.skill ? 3 : 4) : d.tone === 'take' ? (grand(d) ? 2 : 5) : 6);
export const wordOf = (d: Digit): string => (d.sum ? `${d.tone === 'take' ? '−' : ''}${Math.round(d.sum)}` : d.text);
/** 모은 피해도 큰 한 방만큼 쌓이면 같은 크기로 커진다: 큰 숫자가 작은 글자로 남지 않게 */
const grand = (d: Digit): boolean => d.heavy || (d.bar > 0 && d.sum >= d.bar);
export const pxOf = (d: Digit): number => (d.tone === 'deal' ? (grand(d) ? 30 : d.skill ? 22 : d.big ? 18 : 15) : d.tone === 'take' ? (grand(d) ? 24 : d.skill ? 18 : 15) : d.big ? 20 : 15);

export class Numbers {
  list: Digit[] = [];
  /** 지금 떠 있는 알림 글의 네모. 거울탑 따위의 글이 이것을 비켜 선다 */ note: Rect | null = null;
  private met = new WeakSet<Popup>(); private spots = new Nudge<Digit>(); private taken: Rect[] = [];

  /** 새로 나온 것을 받는다. maxOf: 그 병력의 최대 체력 (없으면 0) */
  take(popups: readonly Popup[], now: number, maxOf: (uid: number) => number): void {
    for (const p of popups) {
      if (this.met.has(p)) continue; this.met.add(p);
      const n = p.tone === 'deal' || p.tone === 'take' ? Number(p.text) || 0 : 0, max = n && p.to !== undefined ? maxOf(p.to) : 0, heavy = n > 0 && !!p.skill && max > 0 && n >= max * DIGITS.heavy;
      const old = heavy ? undefined : this.list.find((d) => !d.gone && !d.heavy && d.tone === p.tone && d.to === p.to && d.skill === p.skill && (n ? d.sum > 0 && p.to !== undefined && now - d.last < DIGITS.join && now - d.at < DIGITS.most : d.text === p.text && p.tone !== 'gold' && Math.hypot(d.pos.x - p.pos.x, d.pos.y - p.pos.y) < 60));
      if (old) { old.sum += n; old.last = now; old.big ||= p.big; continue; }
      if (p.tone === 'note') for (const d of this.list) if (d.tone === 'note') d.gone = true; // 까닭은 새것 하나만 (둘이 겹치면 둘 다 읽을 수 없다)
      this.list.push({ tone: p.tone, to: p.to, pos: { ...p.pos }, text: p.text, sum: n, skill: p.skill, heavy, bar: max * DIGITS.heavy, big: p.big, at: now, last: now });
    }
    let n = 0; for (const d of this.list) if (!d.gone && now - d.last < DIGITS.live) this.list[n++] = d; this.list.length = n;
    const hurt = this.list.filter((d) => d.tone === 'take' && d.sum); if (hurt.length > DIGITS.takes) { hurt.sort((p, q) => rankOf(p) - rankOf(q) || q.at - p.at); for (const d of hurt.slice(DIGITS.takes)) d.gone = true; this.list = this.list.filter((d) => !d.gone); n = this.list.length; }
    if (n > DIGITS.cap) { this.list.sort((p, q) => rankOf(p) - rankOf(q) || q.at - p.at); this.list.length = DIGITS.cap; this.list.sort((p, q) => p.at - q.at); } // 넘치면 덜 중요한 것, 그중 오래된 것부터 버린다
  }

  /** 떠 있는 알림 글을 걷는다. 숫자는 남긴다 */
  hush(): void { for (const d of this.list) if (d.tone === 'note') d.gone = true; }

  /** at: 병력이 선 화면 자리 (사라졌으면 null) · onto: 싸움터 자리 → 화면 자리 */
  draw(g: CanvasRenderingContext2D, letters: Letterer, dpr: number, now: number, real: number, boxes: readonly Rect[], room: Room, at: (uid: number) => Vec2 | null, onto: (p: Vec2) => Vec2 | null): void {
    const taken = this.taken; taken.length = 0; for (const b of boxes) taken.push(b); this.spots.begin(real); this.note = null;
    for (const d of this.list) {
      if (d.gone) continue;
      const here = d.to === undefined ? null : at(d.to); if (here) { d.pos.x = here.x; d.pos.y = here.y; }
      const s = onto(d.pos); if (!s || s.x < -40 || s.x > room.W + 40) continue;
      const age = now - d.at, up = DIGITS.rise * (1 - (1 - Math.min(1, age / DIGITS.live)) ** 2), take = d.tone === 'take', x = s.x + (d.sum ? (take ? -34 : 30) : d.tone === 'gold' ? 26 : 0), y = s.y - 16 + (take ? up * 0.7 : -up);
      const px = pxOf(d), fill = TONES[d.tone], L: Lettering = { weight: d.skill ? 800 : 700, px, fill, rings: d.skill ? [[d.skill, 7, 0.55], [INK, 4]] : [[INK, 3.5]] }, text = wordOf(d);
      const hw = letters.width(text, L, dpr) / 2 + 3, hh = px / 2 + 1, q = this.spots.put(d, { x0: x - hw, x1: x + hw, y0: y - hh, y1: y + hh }, taken, room);
      if (!q.free && rankOf(d) > 2) { d.gone = true; continue; }
      taken.push({ x0: x + q.tx - hw, x1: x + q.tx + hw, y0: y + q.ty - hh, y1: y + q.ty + hh });
      if (d.tone === 'note') this.note = taken[taken.length - 1];
      const hit = now - d.last, pop = 1 + (d.heavy ? 0.5 : d.sum ? 0.22 : 0) * Math.max(0, 1 - hit / 0.14);
      g.globalAlpha = Math.max(0, Math.min(1, (1 - hit / DIGITS.live) * 2.4)); letters.put(g, text, L, dpr, x + q.dx, y + q.dy, pop);
    }
    g.globalAlpha = 1; this.spots.end();
  }
}
