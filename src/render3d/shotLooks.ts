/**
 * 5.150 때리는 방식대로 보이는 공격.
 * 전에는 물어뜯는 병력도 낫을 휘두르는 병력도 몸에서 광선이나 총알이 나갔고, 입과 칼끝에 총구 불빛이 붙었다.
 * 병종마다 무엇으로 때리는지(shotLook)를 정하고, 탄이 아닌 것은 여기서 그린다. 그림만 바뀌고 전투 계산과는 무관하다.
 */
import * as THREE from 'three';
import type { FX } from '../mockup/fx';
import type { UnitDef } from '../engine/types';
import { isBlunt, isClose, materialOf } from '../data/combatSound';
import { breathesFire } from './flameJet';

export type ShotLook =
  | 'shot'    // 총알·포탄·광선: 탄을 그대로 그린다
  | 'flame'   // 불길 (flameJet)
  | 'claw'    // 물기·할퀴기: 나란한 세 줄
  | 'slash'   // 칼·낫: 휘어진 한 줄
  | 'thrust'  // 창: 곧게 내지르는 줄기
  | 'whip'    // 사슬·촉수·뿌리: 휘어 감기는 줄기
  | 'smash'   // 둔기·앞발: 흙먼지와 튀는 빛
  | 'sound'   // 소리: 퍼져 나가는 물결
  | 'drain';  // 흡수: 맞은 쪽에서 때린 쪽으로 빨려 간다

const BY_ID: Record<string, ShotLook> = {
  vel_lancer: 'thrust', lin_warden: 'thrust', bor_lancer: 'thrust', jn_spear: 'thrust', hlv_spear: 'thrust', mag_scrapWall: 'thrust',
  urs_tendril: 'whip', cd_tendril: 'whip', cd_tangle: 'whip', cd15_core: 'whip',
  ech_mourner: 'sound', oy_keener: 'sound', rie_requiem: 'sound', en_voice: 'sound',
  en_siphon: 'drain', un_gateEngine: 'drain',
};
const cache = new Map<UnitDef, ShotLook>();
export function shotLook(d: UnitDef): ShotLook {
  let l = cache.get(d);
  if (!l) {
    l = BY_ID[d.id] ?? (breathesFire(d) ? 'flame' : !isClose(d) ? 'shot' : isBlunt(d) ? 'smash' : materialOf(d) === 'flesh' && d.tags.includes('bio') ? 'claw' : 'slash');
    cache.set(d, l);
  }
  return l;
}
/** 탄 대신 여기서 그리는 것 */
export const drawsMark = (l: ShotLook): boolean => l !== 'shot' && l !== 'flame';

type Seg = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, c: THREE.Color, ka: number, kb: number, w: number) => void;
interface Mark { look: ShotLook; t: number; dur: number; from: THREE.Vector3; to: THREE.Vector3; c: THREE.Color; size: number; tilt: number; flip: number; done: boolean }
const DUR: Record<ShotLook, number> = { shot: 0, flame: 0, claw: 0.2, slash: 0.22, thrust: 0.18, whip: 0.24, smash: 0.2, sound: 0.42, drain: 0.4 };
/** 한꺼번에 그리는 자국 수. 넘치면 오래된 것부터 지운다 */
export const MAX_MARKS = 70;
const PALE = new THREE.Color(1, 0.97, 0.9);

export class ShotMarks {
  private list: Mark[] = [];
  private r = new THREE.Vector3(); private u = new THREE.Vector3(); private p = new THREE.Vector3(); private q = new THREE.Vector3(); private s = new THREE.Vector3();
  constructor(private fx: FX, private ground: (x: number, z: number) => number) {}
  clear(): void { this.list.length = 0; }
  get size(): number { return this.list.length; }

  /** from: 때린 쪽의 무기 높이 · to: 맞은 쪽 몸 앞 · size: 때린 병력의 크기(1 = 보병) · delay: 무기가 닿기까지 */
  add(look: ShotLook, from: THREE.Vector3, to: THREE.Vector3, color: THREE.Color, size: number, delay: number): void {
    if (this.list.length >= MAX_MARKS) this.list.shift();
    this.list.push({ look, t: -delay, dur: DUR[look], from: from.clone(), to: to.clone(), c: color.clone().lerp(PALE, look === 'sound' || look === 'drain' ? 0.1 : 0.45), size, tilt: (Math.random() - 0.5) * 1.1, flip: Math.random() < 0.5 ? -1 : 1, done: false });
  }

  update(dt: number, cam: THREE.Camera, seg: Seg): void {
    this.r.setFromMatrixColumn(cam.matrixWorld, 0); this.u.setFromMatrixColumn(cam.matrixWorld, 1);
    let w = 0;
    for (const m of this.list) {
      m.t += dt; if (m.t >= m.dur) continue;
      this.list[w++] = m;
      if (m.t < 0) continue;
      const k = m.t / m.dur;
      if (!m.done) { m.done = true; this.land(m); }
      if (m.look === 'claw') { for (let i = -1; i <= 1; i++) this.arc(m, k, 0.85 * m.size, i * 0.42 * m.size, 0.2 * m.size, seg); }
      else if (m.look === 'slash') this.arc(m, k, 1.7 * m.size, 0, 0.26 * m.size, seg);
      else if (m.look === 'thrust') {
        const a = Math.max(0, k * 1.6 - 0.6), b = Math.min(1, k * 3), f = 1 - k;
        this.p.lerpVectors(m.from, m.to, a); this.q.lerpVectors(m.from, m.to, b);
        seg(this.p.x, this.p.y, this.p.z, this.q.x, this.q.y, this.q.z, m.c, 0, 2.6 * f, 0.3 * m.size);
        seg(this.p.x, this.p.y, this.p.z, this.q.x, this.q.y, this.q.z, m.c, 0, 0.8 * f, 0.8 * m.size);
      } else if (m.look === 'whip') this.whip(m, k, seg);
      else if (m.look === 'sound') this.wave(m, k, seg);
    }
    this.list.length = w;
  }

  /** 닿는 순간 한 번: 튀는 빛과 흙먼지, 빨려 가는 빛 */
  private land(m: Mark): void {
    const { to: o, c, size: z } = m, g = this.fx.glow, r = () => Math.random() - 0.5;
    if (m.look === 'drain') {
      const dx = m.from.x - o.x, dy = m.from.y - o.y, dz = m.from.z - o.z, life = 0.45;
      for (let i = 0; i < 9; i++) { const v = (0.75 + Math.random() * 0.5) / life; g.add({ x: o.x + r() * 1.6, y: o.y + r() * 1.6, z: o.z + r() * 1.6, vx: dx * v, vy: dy * v + 1.5, vz: dz * v, drag: 0, life: life * (0.8 + Math.random() * 0.3), s0: 1.5, s1: 0.5, r: c.r, g: c.g, b: c.b, a: 0.9 }); }
      return;
    }
    if (m.look === 'sound') return;
    const heavy = m.look === 'smash', n = heavy ? 7 : 4;
    for (let i = 0; i < n; i++) g.add({ x: o.x, y: o.y, z: o.z, vx: r() * 16 * z, vy: 1 + Math.random() * 7, vz: r() * 16 * z, drag: 5, life: 0.16 + Math.random() * 0.14, s0: 0.7 * z, s1: 0.2, r: c.r, g: c.g, b: c.b, a: 1.1 });
    if (!heavy) return;
    g.add({ x: o.x, y: o.y, z: o.z, life: 0.1, s0: 2.2 * z, s1: 3.4 * z, r: c.r, g: c.g, b: c.b, a: 0.55 });
    const s = this.fx.soil, y = this.ground(o.x, o.z) + 0.4;
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28 + Math.random(); this.fx.smoke.add({ x: o.x, y, z: o.z, vx: Math.cos(a) * 6 * z, vy: 0.8, vz: Math.sin(a) * 6 * z, drag: 3, rise: 0.3, life: 0.5 + Math.random() * 0.3, s0: 0.7 * z, s1: 2.6 * z, r: s.r, g: s.g, b: s.b, a: 0.4 }); }
  }

  /** 화면을 보는 휜 줄. 앞머리가 지나가면 꼬리부터 사라진다 */
  private arc(m: Mark, k: number, R: number, off: number, w: number, seg: Seg): void {
    const N = 7, span = 2.3, head = Math.min(1, k * 2.6), tail = Math.max(0, k * 1.7 - 0.7), ct = Math.cos(m.tilt), st = Math.sin(m.tilt);
    const at = (f: number, o: THREE.Vector3) => { const a = (f - 0.5) * span, x0 = (Math.cos(a) - 0.75) * R * 0.7 + off, y0 = Math.sin(a) * R * m.flip, x = x0 * ct - y0 * st, y = x0 * st + y0 * ct; return o.copy(m.to).addScaledVector(this.r, x).addScaledVector(this.u, y); };
    const glow = (f: number) => 1.5 * (1 - k * 0.8) * Math.min(1, (f - tail) * 4);
    at(tail, this.p);
    for (let i = 1; i <= N; i++) {
      const f0 = tail + ((head - tail) * (i - 1)) / N, f = tail + ((head - tail) * i) / N; at(f, this.q);
      seg(this.p.x, this.p.y, this.p.z, this.q.x, this.q.y, this.q.z, m.c, glow(f0), glow(f), w * (0.25 + Math.sin(((i - 0.5) / N) * Math.PI)));
      this.p.copy(this.q);
    }
  }

  private whip(m: Mark, k: number, seg: Seg): void {
    const N = 9, reach = Math.min(1, k * 2.8), f = 1 - k, d = this.s.subVectors(m.to, m.from), side = d.length() * 0.24 * m.flip * (1 - k * 1.4);
    const at = (t: number, o: THREE.Vector3) => { const b = Math.sin(t * Math.PI) * side; return o.copy(m.from).addScaledVector(d, t).addScaledVector(this.r, b * 0.5).addScaledVector(this.u, Math.abs(b) * 0.8); };
    at(0, this.p);
    for (let i = 1; i <= N; i++) { at((reach * i) / N, this.q); seg(this.p.x, this.p.y, this.p.z, this.q.x, this.q.y, this.q.z, m.c, (0.4 + i / N) * f, (0.5 + i / N) * f, (0.5 - 0.3 * (i / N)) * m.size); this.p.copy(this.q); }
  }

  /** 때린 쪽에서 맞은 쪽으로 번져 가는 세 겹 물결 */
  private wave(m: Mark, k: number, seg: Seg): void {
    const dx = m.to.x - m.from.x, dz = m.to.z - m.from.z, L = Math.hypot(dx, dz) || 1, yaw = Math.atan2(dz, dx), N = 8;
    for (let j = 0; j < 3; j++) {
      const f = k * 1.35 - j * 0.14; if (f <= 0.04 || f >= 1) continue;
      const D = L * f, half = 0.42, bright = 1.5 * Math.sin(f * Math.PI) * (1 - j * 0.2), y = m.from.y + (m.to.y - m.from.y) * f;
      for (let i = 0; i < N; i++) {
        const a = yaw + ((i / N) * 2 - 1) * half, b = yaw + (((i + 1) / N) * 2 - 1) * half, e = (t: number) => bright * (1 - Math.abs((t / N) * 2 - 1) ** 2);
        seg(m.from.x + Math.cos(a) * D, y, m.from.z + Math.sin(a) * D, m.from.x + Math.cos(b) * D, y, m.from.z + Math.sin(b) * D, m.c, e(i), e(i + 1), 0.34);
      }
    }
  }
}
