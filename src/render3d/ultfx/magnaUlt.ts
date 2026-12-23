/**
 * 5.27 마그나 궁극기 「역극성」 입체 연출 (그림만: 끌기·묶기·튕기기·피해는 엔진 그대로)
 *
 * 읽는 값: state.effects 가운데 sourceSkillId 'ult_magna' 인 효과들 (끌기 shove · damageArea · 튕기기 shove).
 *          같은 자리의 효과를 한 번의 궁극기로 묶고, 시작 때 = 지금 - elapsed, 끌기 반지름 = 가장 큰 shove radius,
 *          뒤집히는 때 = 바깥으로 미는 shove(distance > 0)의 delay (없으면 3초). 플레이어·AI 아군 궁극기 모두 같은 효과로 남는다.
 *
 *  · 끌기(0~3초) : 한가운데 공중에 N(붉은)·S(푸른) 두 극으로 나뉜 자석 핵이 돌며 떠오르고,
 *                  바닥 테두리에서 핵으로 휘어 오르는 자기력선 위를 빛이 안쪽으로 흘러든다. 바닥에는 좁혀 드는 붉은·푸른 고리,
 *                  둘레의 쇳가루 알갱이가 소용돌이치며 핵으로 빨려 든다. 3초가 다가올수록 핵이 떨며 밝아진다.
 *  · 뒤집힘(3초) : 핵이 반 바퀴 뒤집혀 두 극의 색이 바뀌고, 흰·금빛 충격 고리 두 겹과 붉은·푸른 고리가 바깥으로 퍼진다.
 *                  자기력선은 바깥으로 흘렀다가 흩어지고, 쇳가루가 사방으로 튄다. (엔진 섬광은 시작할 때라 겹치지 않는다)
 * 공용 바닥 원(strikeShow)은 skillVfx 에서 끄고, 범위 테두리는 여기서 옅게 그린다.
 */
import { drapeFlat } from '../drape';
import * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import { K, S, clamp01, easeOut, glowMat } from '../skillVfx';
import { CParts, matsOf, onTop, op } from './cKit';
import { Beams, Sprites, bandTex, hash, softDot } from './kitB';
import type { UltVfx, VfxCtx } from './types';

const ID = 'ult_magna';
const NRED = new THREE.Color(0xff4a3a);
const SBLUE = new THREE.Color(0x4a8cff);
const GOLD = new THREE.Color(0xffcf5a);
const WHITE = new THREE.Color(0xfff6e0);
const SLOT_MAX = 3;
const ARCS = 14;
const SEG = 7;
/** 뒤집힌 뒤 남는 시간 */
const AFTER = 1.4;
const CORE_H = 5.5;

interface Cast { key: string; x: number; y: number; z: number; R: number; start: number; flip: number }

let tex: { band: THREE.Texture | null; dot: THREE.Texture | null } | null = null;
const T = () => (tex ??= { band: bandTex(), dot: softDot() });

class Slot {
  readonly root = new THREE.Group();
  private core = new THREE.Group();
  private north: THREE.Mesh; private south: THREE.Mesh; private band: THREE.Mesh;
  private edge: THREE.Mesh; private inA: THREE.Mesh; private inB: THREE.Mesh;
  private shock1: THREE.Mesh; private shock2: THREE.Mesh; private shockN: THREE.Mesh; private shockS: THREE.Mesh;
  c: Cast = { key: '', x: 0, y: 0, z: 0, R: 1, start: 0, flip: 3 };
  active = false; flipped = false;
  constructor() {
    const sh = S();
    // 자석 핵: 위 반구 N(붉은)·아래 반구 S(푸른), 가운데 쇠띠. 뒤집히면 반 바퀴 돈다
    const half = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    half.userData.own = true;
    this.north = new THREE.Mesh(half, new THREE.MeshBasicMaterial({ color: NRED, toneMapped: false, fog: false }));
    this.south = new THREE.Mesh(half, new THREE.MeshBasicMaterial({ color: SBLUE, toneMapped: false, fog: false }));
    this.south.rotation.x = Math.PI;
    this.band = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 1.04, 0.22, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x3a3a40, side: THREE.DoubleSide, fog: false }));
    this.band.geometry.userData.own = true;
    this.north.userData.ownGeo = true; this.band.userData.ownGeo = true;
    this.core.add(this.north, this.south, this.band);
    this.edge = new THREE.Mesh(sh.thin, glowMat(GOLD));
    this.inA = new THREE.Mesh(sh.thin, glowMat(NRED));
    this.inB = new THREE.Mesh(sh.thin, glowMat(SBLUE));
    this.shock1 = new THREE.Mesh(sh.ring, glowMat(WHITE, sh.halo));
    this.shock2 = new THREE.Mesh(sh.thin, glowMat(GOLD));
    this.shockN = new THREE.Mesh(sh.thin, glowMat(NRED));
    this.shockS = new THREE.Mesh(sh.thin, glowMat(SBLUE));
    onTop(this.edge, this.inA, this.inB, this.shock1, this.shock2, this.shockN, this.shockS);
    this.root.add(this.core, this.edge, this.inA, this.inB, this.shock1, this.shock2, this.shockN, this.shockS);
    this.root.visible = false;
  }
  begin(c: Cast): void {
    Object.assign(this.c, c); this.active = true; this.flipped = false; this.root.visible = true;
    this.root.position.set(c.x, c.y, c.z);
  }
  /** 끝나면 false */
  tick(t: number): boolean {
    const a = t - this.c.start, F = this.c.flip, R = this.c.R;
    if (a >= F + AFTER) { this.active = false; this.root.visible = false; return false; }
    const rise = easeOut(clamp01((a - 0.1) / 0.6));
    const charge = clamp01((a - (F - 1.2)) / 1.2);           // 뒤집히기 직전 1.2초
    const after = a >= F ? a - F : -1;
    const gone = after >= 0 ? clamp01((after - 0.5) / (AFTER - 0.5)) : 0;
    // 핵
    const jit = charge > 0 && after < 0 ? (Math.sin(t * 70) * 0.06 + Math.sin(t * 53) * 0.05) * charge : 0;
    const flipK = after >= 0 ? easeOut(clamp01(after / 0.22)) : 0;
    const sz = (1.2 + 0.5 * rise + 0.3 * charge) * (1 - gone);
    this.core.visible = sz > 0.02;
    this.core.position.set(jit, CORE_H * rise + 0.25 * Math.sin(t * 2.2) + (after >= 0 ? 0.6 * flipK : 0), jit * 0.7);
    this.core.scale.setScalar(sz * (1 + 0.35 * (after >= 0 ? Math.max(0, 1 - after / 0.25) : 0)));
    // 위에서 내려다봐도 두 극이 다 보이게 옆으로 기울여 돌린다. 뒤집히면 반 바퀴 (두 극의 자리가 바뀐다)
    this.core.rotation.set(0, t * (1.4 + 4 * charge), 1.15 + Math.PI * flipK, 'YXZ');
    const hot = 1 + 1.2 * charge;
    (this.north.material as THREE.MeshBasicMaterial).color.copy(NRED).multiplyScalar(hot);
    (this.south.material as THREE.MeshBasicMaterial).color.copy(SBLUE).multiplyScalar(hot);
    // 바닥 테두리 · 좁혀 드는 고리 (끄는 동안)
    const pull = after < 0 ? rise : 0;
    this.edge.position.y = 0.08; this.edge.scale.setScalar(R); op(this.edge, (after < 0 ? 0.4 : 0.4 * (1 - clamp01(after / 0.4))) * rise);
    const p1 = (a * 1.3) % 1, p2 = (a * 1.3 + 0.5) % 1;
    this.inA.position.y = 0.09; this.inA.scale.setScalar(R * (1 - 0.9 * p1)); op(this.inA, 0.7 * Math.sin(p1 * Math.PI) * pull);
    this.inB.position.y = 0.09; this.inB.scale.setScalar(R * (1 - 0.9 * p2)); op(this.inB, 0.7 * Math.sin(p2 * Math.PI) * pull);
    // 뒤집힘 충격 고리
    const on = after >= 0;
    this.shock1.visible = this.shock2.visible = this.shockN.visible = this.shockS.visible = on;
    if (on) {
      const s1 = easeOut(clamp01(after / 0.45)), s2 = easeOut(clamp01((after - 0.06) / 0.7)), s3 = easeOut(clamp01((after - 0.12) / 0.9));
      this.shock1.position.y = 0.12; this.shock1.scale.setScalar(1 + R * 0.75 * s1); op(this.shock1, 1.3 * (1 - s1));
      this.shock2.position.y = 0.11; this.shock2.scale.setScalar(1 + R * 1.0 * s2); op(this.shock2, after > 0.06 ? 1.3 * (1 - s2) : 0);
      this.shockN.position.y = 0.1; this.shockN.scale.setScalar(1 + R * 1.15 * s3); op(this.shockN, after > 0.12 ? 0.9 * (1 - s3) : 0);
      this.shockS.position.y = 0.1; this.shockS.scale.setScalar(1 + R * 0.95 * s3); op(this.shockS, after > 0.12 ? 0.9 * (1 - s3) : 0);
    }
    return true;
  }
}

export class MagnaUlt implements UltVfx {
  readonly group = new THREE.Group();
  kick = 0;
  private slots: Slot[] = [];
  private beams: Beams | null = null;
  private glow: Sprites | null = null;
  private parts: CParts | null = null;
  private lastT = -1;
  private dustAt = 0;
  private seq = 0;
  private found = new Map<string, Cast>();

  constructor() { this.group.visible = false; }

  private busy(): boolean { return this.slots.some((x) => x.active) || (this.parts?.size ?? 0) > 0; }

  update(s: BattleState, ctx: VfxCtx): void {
    let any = false;
    for (const e of s.effects) if (e.sourceSkillId === ID) { any = true; break; }
    if (!any && !this.busy()) {
      if (this.group.visible) this.group.visible = false;
      this.lastT = -1;
      return;
    }
    this.group.visible = true;
    const t = s.time, dt = this.lastT < 0 ? 0 : Math.max(0, Math.min(0.1, t - this.lastT));
    this.lastT = t;
    // 같은 자리·같은 때의 효과들을 궁극기 한 번으로 묶는다
    this.found.clear();
    for (const e of s.effects) {
      if (e.sourceSkillId !== ID) continue;
      const start = t - e.elapsed;
      const key = `${Math.round(e.pos.x)}:${Math.round(e.pos.y)}:${Math.round(start * 10)}`;
      let c = this.found.get(key);
      if (!c) {
        const x = e.pos.x * K, z = e.pos.y * K;
        c = { key, x, y: ctx.ground(x, z), z, R: 0, start, flip: 3 };
        this.found.set(key, c);
      }
      const ef = e.effect;
      if (ef.kind === 'shove' && ef.distance < 0) c.R = Math.max(c.R, ef.radius * K);
      if (ef.kind === 'shove' && ef.distance > 0) c.flip = Math.max(0.5, (ef.delay ?? 3.05) - 0.05);
      if (ef.kind === 'damageArea' && !c.R) c.R = Math.max(c.R, ef.radius * K * 1.6);
    }
    for (const c of this.found.values()) {
      if (!c.R) c.R = 32;
      if (this.slots.some((x) => x.active && x.c.key === c.key)) continue;
      if (t - c.start > c.flip + 0.2) continue;       // 이미 끝난 것 (다시 그릴 때)
      const sl = this.slots.find((x) => !x.active) ?? (this.slots.length < SLOT_MAX ? this.newSlot() : undefined);
      if (!sl) continue;
      sl.begin(c);
      this.kick += 0.2;
    }
    const bm = this.bm(), gl = this.gl();
    bm.begin(ctx.camera); gl.begin(ctx.camera);
    for (const sl of this.slots) {
      if (!sl.active) continue;
      const a = t - sl.c.start;
      if (!sl.flipped && a >= sl.c.flip) { sl.flipped = true; this.flip(sl.c, ctx); }
      if (!sl.tick(t)) continue;
      this.field(sl.c, a, t, bm, gl);
      if (a < sl.c.flip) {
        this.dustAt += dt * (ctx.heavy ? 34 : 16);
        while (this.dustAt >= 1) { this.dustAt -= 1; this.dust(sl.c, ctx); }
      }
    }
    bm.end(); gl.end();
    this.parts?.tick(dt);
  }

  /** 자기력선: 바닥 테두리에서 핵으로 휘어 오르는 선. 뒤집히기 전엔 빛이 안으로, 뒤엔 밖으로 흐른다 */
  private field(c: Cast, a: number, t: number, bm: Beams, gl: Sprites): void {
    const F = c.flip, after = a - F;
    const rise = easeOut(clamp01((a - 0.05) / 0.5));
    const fade = after < 0 ? 1 : 1 - clamp01(after / 0.7);
    const charge = clamp01((a - (F - 1.2)) / 1.2);
    const coreY = c.y + CORE_H * easeOut(clamp01((a - 0.1) / 0.6));
    if (fade > 0) {
      const flow = after < 0 ? -a * 1.6 : after * 3;     // 흐름 위상 (안쪽으로 / 바깥으로)
      for (let i = 0; i < ARCS; i++) {
        const north = i % 2 === 0;
        const col = after < 0 ? (north ? NRED : SBLUE) : (north ? SBLUE : NRED);
        const a0 = (i / ARCS) * Math.PI * 2 + t * 0.15;
        const twist = north ? 0.55 : -0.55;
        let px = 0, py = 0, pz = 0;
        for (let k = 0; k <= SEG; k++) {
          const u = k / SEG;                                // 0 = 바깥 테두리, 1 = 핵
          const rr = c.R * (1 - u) * rise + 0.9 * u;
          const ang = a0 + twist * u * u;
          const x = c.x + Math.cos(ang) * rr, z = c.z + Math.sin(ang) * rr;
          const y = c.y + 0.2 + (coreY - c.y + (north ? 0.8 : -0.8)) * u * u + Math.sin(u * Math.PI) * 1.4;
          if (k > 0) {
            const wave = 0.5 + 0.5 * Math.cos((u - flow - i * 0.13) * Math.PI * 2);
            const b = (0.18 + 0.95 * wave * wave + 0.35 * charge) * fade * rise;
            bm.add(px, py, pz, x, y, z, 0.6 + 0.35 * charge, col, b);
          }
          px = x; py = y; pz = z;
        }
      }
    }
    // 핵 둘레 빛
    const after0 = after >= 0 ? Math.max(0, 1 - after / 0.35) : 0;
    const gone = after >= 0 ? 1 - clamp01((after - 0.5) / (AFTER - 0.5)) : 1;
    const br = (0.25 + 0.1 * Math.sin(t * 9) + 0.5 * charge + 2.5 * after0) * gone * rise;
    gl.add(c.x, coreY, c.z, 5 + 3 * charge + 12 * after0, GOLD, br);
    gl.add(c.x, coreY, c.z, 4.2, after >= 0 ? SBLUE : NRED, 0.5 * gone * rise);
  }

  /** 쇳가루: 둘레에서 핵으로 소용돌이치며 빨려 든다 */
  private dust(c: Cast, ctx: VfxCtx): void {
    const j = this.seq++, a = hash(j, 1) * Math.PI * 2, rr = c.R * (0.6 + 0.4 * hash(j, 2));
    const x = c.x + Math.cos(a) * rr, z = c.z + Math.sin(a) * rr;
    const p = this.part().take();
    const life = 0.9 + 0.4 * hash(j, 3);
    p.x = x; p.y = ctx.ground(x, z) + 0.3; p.z = z;
    const ix = (c.x - x) / life, iz = (c.z - z) / life;
    const sw = j % 2 ? 0.45 : -0.45;
    p.vx = ix * 0.95 - iz * sw; p.vz = iz * 0.95 + ix * sw; p.vy = (CORE_H * 0.8) / life;
    p.drag = 0.1; p.life = life; p.s = 0.18 + 0.12 * hash(j, 4); p.stretch = 3.2;
    const col = j % 3 === 0 ? GOLD : j % 2 ? NRED : SBLUE;
    p.r = col.r * 1.4; p.gg = col.g * 1.4; p.b = col.b * 1.4;
  }

  /** 뒤집히는 순간: 쇳가루가 사방으로 튄다 */
  private flip(c: Cast, ctx: VfxCtx): void {
    const P = this.part();
    const n = ctx.heavy ? 70 : 36;
    const cy = c.y + CORE_H;
    for (let i = 0; i < n; i++) {
      const j = this.seq++, a = (i / n) * Math.PI * 2 + hash(j, 5) * 0.2, sp = 14 + 14 * hash(j, 6);
      const p = P.take();
      p.x = c.x; p.y = cy - 1 + 2 * hash(j, 7); p.z = c.z;
      p.vx = Math.cos(a) * sp; p.vz = Math.sin(a) * sp; p.vy = -2 + 6 * hash(j, 8);
      p.g = 6; p.drag = 1.6; p.life = 0.7 + 0.4 * hash(j, 9); p.s = 0.3 + 0.2 * hash(j, 10); p.stretch = 3;
      const col = i % 3 === 0 ? WHITE : i % 3 === 1 ? GOLD : (i % 2 ? NRED : SBLUE);
      p.r = col.r * 1.8; p.gg = col.g * 1.8; p.b = col.b * 1.8;
    }
    this.kick += 0.6;
  }

  private newSlot(): Slot { const s = new Slot(); this.slots.push(s); drapeFlat(s.root); this.group.add(s.root); return s; }
  private part(): CParts {
    if (!this.parts) { this.parts = new CParts(new THREE.OctahedronGeometry(1, 0).scale(0.3, 1, 0.3), 260); this.group.add(this.parts.mesh); }
    return this.parts;
  }
  private bm(): Beams {
    if (!this.beams) { this.beams = new Beams(ARCS * SEG * SLOT_MAX, T().band, true, 7); this.group.add(this.beams.mesh); }
    return this.beams;
  }
  private gl(): Sprites {
    if (!this.glow) { this.glow = new Sprites(SLOT_MAX * 3, T().dot, false, true, 8); this.group.add(this.glow.mesh); }
    return this.glow;
  }

  dispose(): void {
    this.parts?.dispose(); this.beams?.dispose(); this.glow?.dispose();
    for (const s of this.slots) {
      s.root.traverse((o) => { if (o.userData.ownGeo) (o as THREE.Mesh).geometry.dispose(); });
      for (const m of matsOf(s.root)) m.dispose();
    }
    this.slots = [];
  }
}

export const makeMagnaUlt = (): UltVfx => new MagnaUlt();
