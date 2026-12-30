/**
 * 영웅이 부르는 병력의 몸 감각. 굴벌레·군체충·새끼·모체·망령·거인을 그리는 쪽이 저마다 하나씩 쥔다.
 * 몸이 얼마나 나아갔는지, 언제 쳤는지, 언제 맞았는지를 화면마다 한 번 느끼고, 모형은 그 값으로만 움직인다.
 * 걸음은 시간이 아니라 나아간 거리로 흐른다 (그래야 디딘 발이 미끄러지지 않는다).
 */
import type { UnitState } from '../../engine/types';
import type { Place } from './actor';
import { Blink, BLINK } from './blink';

export const NERVE = { /** 맞고 움찔하는 시간 */ wince: 0.32, /** 다시 움찔하기까지 쉬는 시간 */ rest: 0.45, /** 이만큼(판 길이) 넘게 한 화면에 옮기면 걸음이 아니다 */ leap: 9 } as const;
const C1 = (x: number) => Math.min(1, Math.max(0, x)), turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
type At = Pick<Place, 'x' | 'y' | 'z' | 'yaw'>;

/** 느낌: walk 걸음의 흐름(나아간 거리 / 한 바퀴, 바퀴) · sore 움찔함 · lean 도는 쪽 기움 -1~1 · hand 먼저 나가는 쪽 ±1 · side 쓰러지는 쪽 ±1 · flash 옅은 번쩍임 · blows 지금까지 친 번수 · beat 저마다 다른 박자 0~7 */
export interface Feel { walk?: number; sore?: number; lean?: number; hand?: number; side?: number; flash?: number; blows?: number; beat?: number }

export class Nerve {
  x: number; y: number; z: number; yaw: number; born: number; seen: number;
  /** 달리는 정도 0~1 · 지금까지 나아간 거리 */ go = 0; path = 0; /** 걸음의 흐름 (바퀴). 그리는 쪽이 제 보폭으로 나누어 적는다 */ walk = 0;
  /** 친 때(화면 시각) · 친 번수의 홀짝에 따라 먼저 나가는 쪽 */ hitAt = -9; hand = 1; blows = 0;
  /** 움찔함 0~1 · 옅은 번쩍임 · 도는 쪽으로 기움 -1~1 */ sore = 0; flash = 0; lean = 0;
  /** 저마다 다른 숨의 박자 · 쓰러지는 쪽 */ readonly beat: number; readonly side: number;
  private rec: number; private swing: number; private shine = 0; private soreAt = -9; private blink = new Blink();
  constructor(u: UnitState, at: At, t: number) { this.x = at.x; this.y = at.y; this.z = at.z; this.yaw = at.yaw; this.born = this.seen = t; this.rec = u.recoil ?? 0; this.swing = u.swingAt ?? -9; this.beat = (u.uid * 2.63) % 7; this.side = this.beat % 2 > 1 ? 1 : -1; }
  /** top: 이 빠르기(판 길이/초)면 다 달리는 것 · quick: 몸을 돌리는 빠르기 · late: 휘두른 때(swingAt)를 보나, 쏜 때(recoil)를 보나 · tough: 움찔하는 몫 */
  feel(u: UnitState, at: At, t: number, o: { top: number; quick: number; late: boolean; tough?: number }): void {
    const dt = Math.min(0.1, Math.max(0, t - this.seen)), l = Math.hypot(at.x - this.x, at.z - this.z), walked = l < NERVE.leap ? l : 0;
    const spin = dt > 0 ? turn(at.yaw - this.yaw) : 0, d = spin * (1 - Math.exp(-dt * o.quick)); this.yaw += d;
    if (dt > 0) { this.go += (C1(walked / dt / o.top) - this.go) * (1 - Math.exp(-dt * 9)); this.lean += (Math.max(-1, Math.min(1, d / dt / 5)) - this.lean) * (1 - Math.exp(-dt * 8)); }
    this.path += walked; this.x = at.x; this.y = at.y; this.z = at.z; this.seen = t;
    const w = u.swingAt ?? -9, r = u.recoil ?? 0; if (o.late ? w > this.swing : r > this.rec + 0.2) { this.hitAt = t; this.hand = -this.hand; this.blows++; } this.swing = w; this.rec = r;
    const f = u.hitFlash ?? 0; if (f > this.shine + 0.04 && t - this.soreAt > NERVE.rest) this.soreAt = t; this.shine = f; const q = (t - this.soreAt) / NERVE.wince;
    this.sore = q >= 0 && q < 1 ? Math.sin(Math.PI * Math.sqrt(q)) * (o.tough ?? 1) : 0; this.flash = this.blink.step(f / 0.12 * BLINK.plain, t);
  }
  /** 쓰러진 몸: 느낌을 거둔다 */
  rest(t: number): void { this.seen = t; this.go = this.sore = this.lean = this.flash = 0; }
  /** 무는 흐름 0~1 (0.4 에 문다). 규칙이 곧바로 피해를 넣는 몸은 치기 0.3초 앞부터 젖히고, 친 뒤 0.1초까지 문 채로 있다 */
  bite(u: UnitState, t: number): number {
    const s = t - this.hitAt; if (s >= 0 && s < 0.5) return s < 0.1 ? 0.42 + s : 0.52 + (s - 0.1) * 1.2; // 0.5초에 1
    return u.targetUid !== null && u.cooldown > 0 && u.cooldown < 0.3 ? 0.4 * (1 - u.cooldown / 0.3) : 0;
  }
}
/** 한 발의 걸음: 흐름(바퀴) 에서 앞뒤 자리(0.5 앞 ~ -0.5 뒤)와 드는 높이. 디딘 동안은 고른 빠르기로 뒤로 밀린다 */
export function pace(w: number, duty = 0.55): [number, number] { const f = w - Math.floor(w); if (f < duty) return [0.5 - f / duty, 0]; const u = (f - duty) / (1 - duty); return [-0.5 + u * u * (3 - 2 * u), Math.sin(u * Math.PI)]; }
