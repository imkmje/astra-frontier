/**
 * 5.26 오연 궁극기 「백 번의 종소리」 입체 연출 (그림만: 공포·겁먹음은 엔진 그대로)
 *
 *  · 종        : 쓰는 순간 화면 가운데 하늘에 창백한 푸른 잿빛 유령 종이 하늘에서 늘어진 사슬에 매달려 나타난다.
 *                종은 좌우로 크게 흔들리며 점점 빨라지는 박자로 여러 번 울린다 (울릴 때마다 종이 번쩍이고 화면이 떨린다).
 *  · 소리 고리 : 울릴 때마다 종 아래 땅에서 소리의 충격 고리가 지도 끝까지 굴러 나가고, 종 입에서는 공중 고리가 퍼진다.
 *                첫 울림은 가장 크다.
 *  · 넋        : 울릴 때마다 땅에서 희미한 넋 알갱이가 피어오른다.
 *  · 떠는 적   : 공포에 질린 적(fearUntil) 머리 위에서 창백한 넋불이 덜덜 떨고, 발밑에 흐릿한 고리가 맥박친다.
 *
 * 쓴 때는 s.ult[who].lastAt (commanderId 'oyeon') 이 바뀌는 것으로 안다 — 효과 자체는 한 틱 만에 끝나 화면이 못 볼 수 있다.
 * 성능: 종은 쓰는 쪽마다 하나를 만들어 두고 돌려 쓴다. 고리는 미리 만든 칸, 넋불·발밑 고리는 InstancedMesh 둘.
 */
import * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import { K, S, clamp01, easeOut, glowMat } from '../skillVfx';
import { CParts, cTex, hash, matsOf, onTop, op } from './cKit';
import type { UltVfx, VfxCtx } from './types';

type Who = 'player' | 'allyAI';
const WHOS: Who[] = ['player', 'allyAI'];

const PALE = new THREE.Color(0x9ab8e0);
const GHOST = new THREE.Color(0x6f92c8);
const VIOLET = new THREE.Color(0xc9b6ff);
const WHITE = new THREE.Color(0xf2f7ff);

/** 종이 걸린 높이(m, 땅 위) */
const BELL_H = 24;
/** 울리는 때(초, 쓴 뒤) — 점점 빨라진다 */
const TOLLS = [0.12, 0.72, 1.24, 1.68, 2.06, 2.38, 2.66, 2.9, 3.1];
/** 종이 남는 시간(초) */
const BELL_LIFE = 4.6;
/** 땅 소리 고리가 닿는 반지름(m)과 걸리는 시간(초) */
const WAVE_R = 260;
const WAVE_T = 2.4;
/** 공포에 질린 적 표시 최대 수 */
const FEAR_MAX = 160;

/* ───── 그림 ───── */
let tex: { bell: THREE.Texture | null; wisp: THREE.Texture | null } | null = null;
function T() {
  if (tex) return tex;
  tex = {
    // 종 몸통: 위(어두움) → 입(밝음), 띠 몇 줄, 흐르는 세로 줄무늬(넋)
    bell: cTex(256, 256, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.35)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0.6)');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
      g.fillStyle = 'rgba(255,255,255,0.9)';
      for (const y of [18, 26, 150, 158, 222]) g.fillRect(0, y, 256, 3);
      // 띠 사이 무늬: 작은 원(종 젖꼭지) 줄
      for (let i = 0; i < 16; i++) { g.beginPath(); g.arc(8 + i * 16, 60, 4, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(8 + i * 16, 84, 4, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2;
      for (let i = 0; i < 20; i++) {
        const x = (i * 53) % 256;
        g.beginPath(); g.moveTo(x, 100); g.bezierCurveTo(x + 8, 140, x - 8, 180, x + 4, 256); g.stroke();
      }
    }),
    // 넋불: 아래가 둥글고 위로 흔들리며 가늘어지는 불꽃
    wisp: cTex(64, 128, (g) => {
      const gr = g.createRadialGradient(32, 96, 0, 32, 96, 30);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 128);
      g.fillStyle = 'rgba(255,255,255,0.7)';
      g.beginPath(); g.moveTo(20, 96); g.bezierCurveTo(14, 60, 40, 40, 30, 4); g.bezierCurveTo(48, 40, 50, 70, 44, 96); g.closePath(); g.fill();
    }),
  };
  return tex;
}

let geo: { bell: THREE.LatheGeometry; lip: THREE.TorusGeometry; vflat: THREE.PlaneGeometry; loop: THREE.TorusGeometry; mote: THREE.BufferGeometry } | null = null;
function G() {
  if (geo) return geo;
  // 종 단면 (반지름, 높이): 위 꼭지 → 어깨 → 허리 → 벌어진 입. 높이 0 이 입, 9 가 꼭대기
  const prof: Array<[number, number]> = [[0.01, 9.2], [1.2, 9.1], [2.2, 8.6], [2.7, 7.6], [2.8, 6], [3.0, 4.2], [3.5, 2.4], [4.4, 0.9], [5.2, 0.2], [5.4, 0]];
  const pts = prof.map(([r, y]) => new THREE.Vector2(r, y));
  geo = {
    bell: new THREE.LatheGeometry(pts, 40),
    lip: new THREE.TorusGeometry(5.35, 0.22, 8, 64).rotateX(Math.PI / 2),
    vflat: new THREE.PlaneGeometry(1, 2).translate(0, 1, 0),
    loop: new THREE.TorusGeometry(1.1, 0.28, 8, 24),
    mote: new THREE.OctahedronGeometry(1, 0).scale(0.3, 1, 0.3),
  };
  return geo;
}

/* ───── 유령 종 한 벌 ───── */
class Bell {
  readonly root = new THREE.Group();
  private swing = new THREE.Group();
  private crown: THREE.Mesh; private body: THREE.Mesh; private inner: THREE.Mesh; private lip: THREE.Mesh; private clapper: THREE.Mesh; private chain: THREE.Mesh; private halo: THREE.Mesh;
  active = false;
  who: Who = 'player';
  at = 0;            // 쓴 전투 시각
  age = 0;
  next = 0;          // 다음 울림 번호
  flash = 0;
  gx = 0; gy = 0; gz = 0;   // 종 아래 땅 자리
  constructor() {
    const sh = S(), t = T(), g = G();
    this.body = new THREE.Mesh(g.bell, glowMat(PALE, t.bell));
    // 안쪽은 어둡게 (보통 섞기) → 종 모양이 또렷이 읽힌다
    this.inner = new THREE.Mesh(g.bell, new THREE.MeshBasicMaterial({ color: 0x0d1420, transparent: true, opacity: 0, depthWrite: false, side: THREE.BackSide, fog: false }));
    this.inner.scale.setScalar(0.97);
    this.lip = new THREE.Mesh(g.lip, glowMat(PALE));
    // 꼭대기 고리 (종을 거는 용두)
    this.crown = new THREE.Mesh(g.loop, glowMat(PALE));
    this.crown.position.y = 9.9;
    this.clapper = new THREE.Mesh(sh.ball, glowMat(WHITE));
    this.clapper.scale.setScalar(0.8);
    this.halo = new THREE.Mesh(sh.ball, glowMat(GHOST, sh.soft));
    this.halo.scale.setScalar(9); this.halo.position.y = 4.5;
    // 위로 끝없이 이어지는 사슬 (위로 갈수록 흐려지는 빛줄)
    this.chain = new THREE.Mesh(sh.col, glowMat(GHOST, sh.fade));
    this.chain.position.y = 0; this.chain.scale.set(0.25, 40, 0.25);
    // 종은 꼭대기(9m)에서 흔들린다: 흔들림 축을 꼭대기에 둔다
    for (const m of [this.body, this.inner, this.lip, this.clapper, this.halo, this.crown]) m.position.y -= 9;
    this.swing.add(this.inner, this.body, this.lip, this.clapper, this.halo, this.crown);
    this.root.add(this.swing, this.chain);
    this.root.visible = false;
  }
  start(who: Who, at: number, x: number, y: number, z: number, gy: number): void {
    this.active = true; this.who = who; this.at = at; this.age = 0; this.next = 0; this.flash = 1;
    this.root.position.set(x, y + 9, z); this.gx = x; this.gy = gy; this.gz = z;
    this.root.visible = true;
  }
  /** 한 그림. 끝나면 false */
  tick(dt: number): boolean {
    this.age += dt;
    const a = this.age;
    if (a >= BELL_LIFE) { this.root.visible = false; this.active = false; return false; }
    this.flash = Math.max(0, this.flash - dt * 3.2);
    const appear = easeOut(clamp01(a / 0.35));
    const fade = clamp01((BELL_LIFE - a) / 0.9);
    // 흔들림: 울림 사이를 반 박자로, 울릴 때 끝까지 갔다 돌아온다
    const i = Math.min(this.next, TOLLS.length - 1);
    const t0 = i > 0 ? TOLLS[i - 1] : 0, t1 = TOLLS[i];
    const ph = clamp01((a - t0) / Math.max(0.05, t1 - t0));
    const side = i % 2 ? 1 : -1;
    const amp = a < TOLLS[TOLLS.length - 1] ? 0.42 : 0.42 * clamp01(1 - (a - TOLLS[TOLLS.length - 1]) / 1.2);
    this.swing.rotation.z = side * amp * Math.sin(ph * Math.PI * 0.5) + 0.05 * Math.sin(a * 23) * this.flash;
    this.swing.rotation.x = 0.08 * Math.sin(a * 1.7);
    this.clapper.position.x = -side * 2.6 * Math.sin(ph * Math.PI * 0.5) * (amp / 0.42);
    this.clapper.position.y = -9 + 1.4;
    this.swing.scale.setScalar(0.7 * (0.4 + 0.6 * appear));   // 아래 병력을 덜 가리게 작게
    const shiver = 0.85 + 0.15 * Math.sin(a * 31);
    op(this.body, (0.3 + 0.55 * this.flash) * appear * fade * shiver);
    op(this.inner, 0.35 * appear * fade);
    op(this.lip, (0.18 + 0.55 * this.flash) * appear * fade);
    op(this.crown, (0.4 + 0.6 * this.flash) * appear * fade);
    op(this.clapper, (0.2 + 0.6 * this.flash) * appear * fade);
    op(this.halo, (0.06 + 0.22 * this.flash) * appear * fade);
    op(this.chain, 0.5 * appear * fade);
    return true;
  }
}

/* ───── 소리 고리 (땅 · 공중) ───── */
class Ring {
  readonly root = new THREE.Group();
  age = 99;
  private m: THREE.Mesh; private m2: THREE.Mesh;
  private R = 1; private T = 1; private power = 1; private air = false;
  constructor(air: boolean) {
    const sh = S();
    this.air = air;
    this.m = new THREE.Mesh(sh.thin, glowMat(air ? PALE : PALE));
    this.m2 = new THREE.Mesh(sh.thin, glowMat(air ? GHOST : VIOLET));
    if (!air) onTop(this.m, this.m2);
    this.root.add(this.m, this.m2);
    this.root.visible = false;
  }
  get live(): boolean { return this.root.visible; }
  start(x: number, y: number, z: number, R: number, T: number, power: number): void {
    this.root.position.set(x, y, z); this.R = R; this.T = T; this.power = power; this.age = 0; this.root.visible = true;
  }
  tick(dt: number): void {
    if (!this.root.visible) return;
    this.age += dt;
    const k = this.age / this.T;
    if (k >= 1) { this.root.visible = false; return; }
    // 빨리 퍼졌다가 느려진다 (소리가 멀리 굴러가는 느낌)
    const e = 1 - (1 - k) ** 2.2;
    const r = 2 + this.R * e;
    // 멀리 갈수록 띠는 두꺼워 보이게 (고리 굵기 비율은 고정이라 반지름에 비례)
    this.m.scale.setScalar(r);
    this.m2.scale.setScalar(r * (this.air ? 0.93 : 0.88));
    const f = (1 - k) * this.power;
    op(this.m, (this.air ? 0.5 : 0.7) * f);
    op(this.m2, (this.air ? 0.3 : 0.45) * f);
  }
}

/** 공포에 질린 적 표시: 머리 위 넋불(세로 판, 화면 쪽) + 발밑 고리. InstancedMesh 둘 */
class FearMarks {
  readonly root = new THREE.Group();
  private wisp: THREE.InstancedMesh; private foot: THREE.InstancedMesh;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private p = new THREE.Vector3(); private sc = new THREE.Vector3(); private e = new THREE.Euler();
  private c = new THREE.Color();
  constructor() {
    const t = T(), g = G(), sh = S();
    const wm = new THREE.MeshBasicMaterial({ color: 0xffffff, map: t.wisp, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
    this.wisp = new THREE.InstancedMesh(g.vflat, wm, FEAR_MAX);
    const fm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false, fog: false });
    this.foot = new THREE.InstancedMesh(sh.thin, fm, FEAR_MAX);
    this.foot.renderOrder = 5;
    for (const im of [this.wisp, this.foot]) { im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(FEAR_MAX * 3), 3); im.count = 0; im.frustumCulled = false; }
    this.root.add(this.wisp, this.foot);
  }
  draw(s: BattleState, ctx: VfxCtx, yaw: number, power: number, rt: number): void {
    let n = 0;
    if (power > 0.01) for (const u of s.units) {
      if (n >= FEAR_MAX) break;
      if (u.hp <= 0 || u.side !== 'enemy') continue;
      const feared = u.fearUntil !== undefined && s.time < u.fearUntil;
      const slowed = !feared && s.time < u.slowUntil && u.slowFactor <= 0.5;
      if (!feared && !slowed) continue;
      const x = u.pos.x * K, z = u.pos.y * K, gy = ctx.ground(x, z);
      const top = ctx.topOf(u);
      // 덜덜 떤다: 빠른 좌우 흔들림 (적마다 박자를 어긋나게)
      const ph = u.uid * 1.7;
      const jx = Math.sin(rt * 47 + ph) * 0.18, jz = Math.cos(rt * 41 + ph) * 0.12;
      const left = feared ? clamp01((u.fearUntil! - s.time) / 0.4) : 0.6;
      const k = power * left;
      const h = 0.9 + 0.25 * Math.sin(rt * 9 + ph);
      this.e.set(0, yaw, Math.sin(rt * 13 + ph) * 0.18);
      this.q.setFromEuler(this.e);
      this.m.compose(this.p.set(x + jx, gy + top + 0.25, z + jz), this.q, this.sc.set(1.4, 1.3 * h, 1));
      this.wisp.setMatrixAt(n, this.m);
      this.c.copy(n % 3 ? PALE : VIOLET).multiplyScalar(2.2 * k);
      this.wisp.setColorAt(n, this.c);
      const r = (u.radius * K) * (1.4 + 0.25 * Math.sin(rt * 7 + ph));
      this.m.compose(this.p.set(x, gy + 0.08, z), this.q.identity(), this.sc.set(r, 1, r));
      this.foot.setMatrixAt(n, this.m);
      this.c.copy(VIOLET).multiplyScalar(0.9 * k);
      this.foot.setColorAt(n, this.c);
      n++;
    }
    for (const im of [this.wisp, this.foot]) {
      im.count = n; im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  }
  dispose(): void { this.wisp.dispose(); this.foot.dispose(); }
}

export class OyeonUlt implements UltVfx {
  readonly group = new THREE.Group();
  kick = 0;
  private bells: Bell[] = [];
  private ground: Ring[] = [];
  private air: Ring[] = [];
  private marks: FearMarks | null = null;
  private parts: CParts | null = null;
  private seenAt: Record<Who, number | undefined | null> = { player: null, allyAI: null };
  private lastT = -1;
  private seq = 0;
  private v = new THREE.Vector3(); private cp = new THREE.Vector3();

  private busy(): boolean {
    return this.bells.some((b) => b.active) || this.ground.some((r) => r.live) || this.air.some((r) => r.live) || (this.parts?.size ?? 0) > 0;
  }

  update(s: BattleState, ctx: VfxCtx): void {
    // 새로 쓴 궁극기가 있는가 (오연만)
    let fresh: Who | null = null;
    for (const who of WHOS) {
      const st = s.ult?.[who];
      const at = st?.lastAt;
      if (this.seenAt[who] === null) { this.seenAt[who] = at; continue; }   // 처음 본 값은 지난 일
      if (at !== undefined && at !== this.seenAt[who]) {
        this.seenAt[who] = at;
        if (st!.commanderId === 'oyeon' && s.time - at < 1) fresh = who;
      }
    }
    if (!fresh && !this.busy()) {
      this.lastT = -1;
      if (this.marks && this.marks.root.visible) this.marks.root.visible = false;
      return;
    }
    const t = s.time, dt = this.lastT < 0 ? 0 : Math.max(0, Math.min(0.1, t - this.lastT));
    this.lastT = t;
    if (fresh) this.ring(fresh, s.ult![fresh]!.lastAt!, ctx);
    let power = 0;
    for (const b of this.bells) {
      if (!b.active) continue;
      while (b.next < TOLLS.length && b.age >= TOLLS[b.next]) { this.toll(b, b.next, ctx); b.next++; }
      b.tick(dt);
      power = Math.max(power, clamp01((BELL_LIFE - b.age) / 0.8));
    }
    for (const r of this.ground) r.tick(dt);
    for (const r of this.air) r.tick(dt);
    this.parts?.tick(dt);
    // 떨고 있는 적
    const M = this.marks ?? (this.marks = this.newMarks());
    M.root.visible = power > 0.01;
    ctx.camera.getWorldPosition(this.cp);
    if (M.root.visible) M.draw(s, ctx, 0, power, ctx.realTime);
  }

  dispose(): void {
    this.parts?.dispose(); this.parts = null;
    this.marks?.dispose(); this.marks = null;
    for (const m of matsOf(this.group)) m.dispose();
  }

  private newMarks(): FearMarks { const m = new FearMarks(); this.group.add(m.root); return m; }
  private part(): CParts {
    if (!this.parts) { this.parts = new CParts(G().mote, 200); this.group.add(this.parts.mesh); }
    return this.parts;
  }

  /** 종을 건다: 화면 가운데보다 조금 위로 보이는 하늘 자리 */
  private ring(who: Who, at: number, ctx: VfxCtx): void {
    const cam = ctx.camera;
    cam.getWorldPosition(this.cp);
    this.v.set(0, 0.12, 0.5).unproject(cam).sub(this.cp).normalize();
    // 땅(카메라 아래 높이 기준) 위 BELL_H 높이에서 화면 그 자리에 오는 점
    let gx = this.cp.x, gz = this.cp.z, gy = 0;
    let wx = gx, wz = gz;
    if (this.v.y < -0.05) {
      // 먼저 화면 그 점이 닿는 땅을 찾고, 그 땅 높이 + BELL_H 를 지나는 점으로 맞춘다
      const tg = (this.cp.y - 0) / -this.v.y;
      gx = this.cp.x + this.v.x * tg; gz = this.cp.z + this.v.z * tg;
      gy = ctx.ground(gx, gz); wx = gx; wz = gz;
      const tb = (this.cp.y - (gy + BELL_H)) / -this.v.y;
      if (tb > 4) { gx = this.cp.x + this.v.x * tb; gz = this.cp.z + this.v.z * tb; gy = ctx.ground(gx, gz); }
    }
    const b = this.bells.find((x) => !x.active) ?? this.newBell();
    b.start(who, at, gx, gy + BELL_H, gz, gy);
    // 5.92 땅 물결은 종이 '있어 보이는' 자리(화면 그 점의 땅)에서 퍼진다. 종 바로 아래 땅은 화면 아래로 벗어나 물결이 엉뚱한 데서 올라왔다
    b.gx = wx; b.gz = wz; b.gy = ctx.ground(wx, wz);
  }
  private newBell(): Bell { const b = new Bell(); this.bells.push(b); this.group.add(b.root); return b; }

  /** 한 번 울림 */
  private toll(b: Bell, i: number, ctx: VfxCtx): void {
    b.flash = 1;
    const first = i === 0;
    const power = first ? 1.25 : 0.95 - 0.04 * i;
    const g = this.ground.find((r) => !r.live) ?? this.newRing(this.ground, false);
    g.start(b.gx, b.gy + 0.1, b.gz, WAVE_R, WAVE_T * (first ? 1.15 : 1), power);
    if (first) {
      const g2 = this.ground.find((r) => !r.live) ?? this.newRing(this.ground, false);
      g2.start(b.gx, b.gy + 0.1, b.gz, WAVE_R * 0.55, WAVE_T * 0.8, 0.8);
    }
    const a = this.air.find((r) => !r.live) ?? this.newRing(this.air, true);
    // 종 입 높이 (종은 BELL_H 에 입이 있다)
    a.start(b.root.position.x, b.root.position.y - 9 - 0.5, b.root.position.z, first ? 34 : 22, first ? 1.1 : 0.8, power);
    this.kick += first ? 0.5 : 0.1;
    // 땅에서 피어오르는 넋 알갱이
    const P = this.part();
    const n = (ctx.heavy ? 18 : 9) * (first ? 2 : 1);
    for (let k = 0; k < n; k++) {
      const j = this.seq++;
      const ang = hash(j) * Math.PI * 2, rr = 6 + 70 * Math.sqrt(hash(j + 1));
      const x = b.gx + Math.cos(ang) * rr, z = b.gz + Math.sin(ang) * rr;
      const p = P.take();
      p.x = x; p.y = ctx.ground(x, z) + 0.3; p.z = z;
      p.vx = Math.cos(ang) * 0.6; p.vz = Math.sin(ang) * 0.6; p.vy = 2.5 + 3.5 * hash(j + 2);
      p.drag = 0.4; p.life = 1.2 + 0.9 * hash(j + 3); p.delay = 0.25 * hash(j + 4) + rr / WAVE_R * 0.6;
      p.s = 0.35 + 0.3 * hash(j + 5); p.stretch = 2.2;
      const c = k % 3 === 0 ? VIOLET : k % 3 === 1 ? PALE : WHITE;
      p.r = c.r * 1.3; p.gg = c.g * 1.3; p.b = c.b * 1.3;
    }
  }
  private newRing(list: Ring[], air: boolean): Ring { const r = new Ring(air); list.push(r); this.group.add(r.root); return r; }
}
