/**
 * 5.27 베일 궁극기 「공간 접기」 입체 연출 (그림만: 틈의 자리·때·튕김은 엔진 그대로)
 *
 * 읽는 값: state.ultRuns 의 { kind: 'rift', who, pos, r, until, dur, dir, hit } (플레이어·AI 아군 둘 다),
 *          hit[uid] (= 튕긴 때 + 2.5) 가 바뀌는 순간을 '튕김'으로 읽고, 그 적의 바로 전 자리 → 지금 자리를 잇는다.
 *
 *  · 여는 순간 : 고른 곳의 땅이 렌즈처럼 안으로 접혀 들어간 듯 짙은 보라 막이 깔리고, 접힌 주름 무늬가 돈다.
 *               가장자리에는 접힌 종이처럼 안팎으로 번갈아 꺾인 보라 빛면이 둘러 솟는다 (엔진 흰 섬광 뒤에 다 펴진다).
 *  · 내내     : 가운데 공간이 세로로 찢어진 틈(빛 금)이 숨 쉬고, 둘레의 빛 알갱이가 소용돌이치며 틈으로 빨려 든다.
 *  · 튕김     : 적이 사라진 자리와 떨어진 자리에 순간 세로 틈 섬광 + 바닥 고리, 두 자리를 잇는 옅은 접힘 선.
 *               보스·건물처럼 피해만 입은 적은 그 자리에 작은 틈 섬광만.
 *  · 끝       : 빛면이 가운데로 접히며 0.7초 만에 닫힌다.
 * 공용 바닥 원(zoneShow)은 skillVfx 에서 끄고, 범위 테두리는 여기서 옅게 그린다.
 */
import { drapeFlat } from '../drape';
import * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import { K, S, clamp01, easeOut, glowMat } from '../skillVfx';
import { CParts, matsOf, onTop, op } from './cKit';
import { Beams, GroundDecal, Sprites, bandTex, canvasTex, hash, softDot } from './kitB';
import type { UltVfx, VfxCtx } from './types';

type RiftRun = Extract<NonNullable<BattleState['ultRuns']>[number], { kind: 'rift' }>;

const VIOLET = new THREE.Color(0xa97bff);
const LILAC = new THREE.Color(0xd9c4ff);
const WHITE = new THREE.Color(0xf6efff);
const DEEP = new THREE.Color(0x14082a);
const SLOT_MAX = 3;
const FLASH_MAX = 28;
const CLOSE = 0.7;
/** 가장자리 빛면 수 (짝수) */
const FOLDS = 28;

interface Flash { x: number; y: number; z: number; age: number; h: number; on: boolean; big: boolean }
interface Link { ax: number; ay: number; az: number; bx: number; by: number; bz: number; age: number; on: boolean }

/* ───── 그림 (한 번만) ───── */
let tex: { fold: THREE.Texture | null; lens: THREE.Texture | null; band: THREE.Texture | null; dot: THREE.Texture | null; slit: THREE.Texture | null } | null = null;
function T() {
  if (tex) return tex;
  tex = {
    // 접힌 주름: 가운데로 모이는 꺾인 부채살 + 동심 주름 고리 (종이접기 별 무늬)
    fold: canvasTex(512, (g, c) => {
      g.strokeStyle = '#fff'; g.lineJoin = 'round';
      const N = 12;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2;
        g.lineWidth = i % 2 ? 2 : 4;
        g.beginPath(); g.moveTo(c, c);
        for (let k = 1; k <= 5; k++) {
          const r = (k / 5) * c * 0.96, w = (k % 2 ? 0.07 : -0.07);
          g.lineTo(c + Math.cos(a + w) * r, c + Math.sin(a + w) * r);
        }
        g.stroke();
      }
      for (let k = 1; k <= 4; k++) {
        g.lineWidth = 1.5 + k * 0.6;
        g.beginPath();
        for (let i = 0; i <= N * 2; i++) {
          const a = (i / (N * 2)) * Math.PI * 2, r = c * (0.22 * k) * (i % 2 ? 0.9 : 1);
          if (i) g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); else g.moveTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
        }
        g.stroke();
      }
      g.lineWidth = 6; g.beginPath(); g.arc(c, c, c * 0.97, 0, Math.PI * 2); g.stroke();
    }),
    // 렌즈 막: 가장자리로 갈수록 짙고 가운데는 조금 옅은 (안으로 꺼진 듯한) 어둠
    lens: canvasTex(256, (g, c) => {
      const gr = g.createRadialGradient(c, c, 0, c, c, c);
      gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.85)');
      gr.addColorStop(0.9, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
    }),
    band: bandTex(),
    dot: softDot(),
    // 세로 틈: 가운데 흰 금 + 들쭉날쭉한 가장자리
    slit: canvasTex(128, (g, c) => {
      const gr = g.createRadialGradient(c, c, 0, c, c, c);
      gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(c, 4);
      for (let i = 1; i < 12; i++) g.lineTo(c + (i % 2 ? 7 : 3) + Math.sin(i * 2.1) * 2, 4 + i * 10);
      g.lineTo(c, 124);
      for (let i = 11; i > 0; i--) g.lineTo(c - (i % 2 ? 3 : 7) + Math.sin(i * 1.7) * 2, 4 + i * 10);
      g.closePath(); g.fill();
    }),
  };
  return tex;
}

/** 접힌 종이 띠: 반지름 1 둘레를 안(0.86)·밖(1)으로 번갈아 꺾으며 높이 1 로 두른다. 꺾인 면마다 밝기가 다르다 */
let foldGeo: THREE.BufferGeometry | null = null;
function wallGeo(): THREE.BufferGeometry {
  if (foldGeo) return foldGeo;
  const pos: number[] = [], uv: number[] = [], col: number[] = [];
  for (let i = 0; i < FOLDS; i++) {
    const a0 = (i / FOLDS) * Math.PI * 2, a1 = ((i + 1) / FOLDS) * Math.PI * 2;
    const r0 = i % 2 ? 0.86 : 1, r1 = i % 2 ? 1 : 0.86;
    const x0 = Math.cos(a0) * r0, z0 = Math.sin(a0) * r0, x1 = Math.cos(a1) * r1, z1 = Math.sin(a1) * r1;
    // 아래 두 점, 위 두 점 (위는 조금 안으로 기운다)
    const q = [[x0, 0, z0, 0], [x1, 0, z1, 0], [x1 * 0.93, 1, z1 * 0.93, 1], [x0 * 0.93, 1, z0 * 0.93, 1]];
    const b = i % 2 ? 1 : 0.45;           // 빛 받는 면 / 그늘진 면
    for (const k of [0, 1, 2, 0, 2, 3]) {
      pos.push(q[k][0], q[k][1], q[k][2]); uv.push(k === 1 || k === 2 ? 1 : 0, q[k][3]); col.push(b, b, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  foldGeo = g;
  return g;
}

/** 틈 하나 (궁극기 한 번) */
class Slot {
  readonly root = new THREE.Group();
  readonly dark: GroundDecal; readonly glow: GroundDecal;
  private wall: THREE.Mesh; private wall2: THREE.Mesh; private edge: THREE.Mesh; private pulse: THREE.Mesh;
  key = ''; active = false; closing = -1;
  x = 0; z = 0; y = 0; R = 1; start = 0; until = 0;
  seenHit = new Map<number, number>();
  constructor() {
    const t = T(), sh = S();
    this.dark = new GroundDecal(t.lens, DEEP, false, 24, 4);
    this.glow = new GroundDecal(t.fold, VIOLET, true, 24, 5);
    const wm = new THREE.MeshBasicMaterial({ color: VIOLET, map: sh.fade, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
    this.wall = new THREE.Mesh(wallGeo(), wm);
    this.wall2 = new THREE.Mesh(wallGeo(), wm.clone());
    (this.wall2.material as THREE.MeshBasicMaterial).color = LILAC.clone();
    this.edge = new THREE.Mesh(sh.thin, glowMat(LILAC));
    this.pulse = new THREE.Mesh(sh.ring, glowMat(VIOLET, sh.halo));
    onTop(this.edge, this.pulse);
    for (const m of [this.wall, this.wall2]) m.renderOrder = 6;
    this.root.add(this.dark.mesh, this.glow.mesh, this.wall, this.wall2, this.edge, this.pulse);
    this.root.visible = false;
  }
  begin(key: string, r: RiftRun, t: number, ctx: VfxCtx): void {
    this.key = key; this.active = true; this.closing = -1; this.root.visible = true;
    this.x = r.pos.x * K; this.z = r.pos.y * K; this.y = ctx.ground(this.x, this.z); this.R = r.r * K;
    this.start = r.until - r.dur; this.until = r.until;
    this.seenHit.clear();
    if (t - this.start > 1) {
      // 다시 그릴 때(되감기 등): 여는 장면과 지난 튕김은 건너뛴다
      this.start = t - 1;
      for (const [uid, v] of Object.entries(r.hit)) this.seenHit.set(Number(uid), v);
    }
    this.dark.place(this.x, this.z, this.R, 0, 0.01, ctx.ground, 0.18);
    this.glow.place(this.x, this.z, this.R, 0, 0.01, ctx.ground, 0.22);
  }
  /** 끝나면 false */
  tick(dt: number, t: number): boolean {
    if (this.closing >= 0) { this.closing += dt; if (this.closing >= CLOSE) { this.active = false; this.root.visible = false; return false; } }
    const age = t - this.start;
    const open = easeOut(clamp01((age - 0.15) / 0.75));
    const shut = this.closing >= 0 ? 1 - easeOut(clamp01(this.closing / CLOSE)) : 1;
    const left = this.until - t;
    const warn = left < 2 && this.closing < 0 ? 0.65 + 0.35 * Math.sin(t * 14) : 1;
    const k = open * shut;
    this.dark.mat.opacity = 0.55 * k;
    this.dark.mesh.visible = k > 0.01;
    this.glow.mat.opacity = (0.26 + 0.1 * Math.sin(t * 2.3)) * k * warn;
    this.glow.mesh.visible = k > 0.01;
    // 가장자리 접힌 빛면: 펴지며 솟고, 닫힐 땐 가운데로 접혀 든다
    const H = 2.2 + 1.8 * open + 0.4 * Math.sin(t * 1.7);
    const wr = this.R * (0.35 + 0.65 * open) * (0.15 + 0.85 * shut);
    this.wall.position.set(this.x, this.y, this.z); this.wall.scale.set(wr, H * shut, wr); this.wall.rotation.y = t * 0.12;
    this.wall2.position.set(this.x, this.y, this.z); this.wall2.scale.set(wr * 0.97, H * 0.55 * shut, wr * 0.97); this.wall2.rotation.y = -t * 0.18 + 0.3;
    op(this.wall, 0.42 * k * warn); op(this.wall2, 0.22 * k * warn);
    this.edge.position.set(this.x, this.y + 0.08, this.z); this.edge.scale.setScalar(this.R * (0.98 + 0.02 * Math.sin(t * 3)));
    op(this.edge, 0.35 * k);
    // 안으로 좁혀 드는 주름 고리 (접히는 느낌)
    const p = (t * 0.55) % 1;
    this.pulse.position.set(this.x, this.y + 0.07, this.z); this.pulse.scale.setScalar(this.R * (1 - 0.85 * p) * Math.max(0.2, open));
    op(this.pulse, 0.3 * Math.sin(p * Math.PI) * k);
    return true;
  }
  dispose(): void { this.dark.dispose(); this.glow.dispose(); }
}

export class VeilUlt implements UltVfx {
  readonly group = new THREE.Group();
  kick = 0;
  private slots: Slot[] = [];
  private flashes: Flash[] = [];
  private links: Link[] = [];
  private fHead = 0; private lHead = 0;
  private slit: Sprites | null = null;
  private flats: Sprites | null = null;
  private beams: Beams | null = null;
  private parts: CParts | null = null;
  private prev = new Map<number, { x: number; y: number }>();
  private lastT = -1;
  private moteAt = 0;
  private seq = 0;
  private live = new Set<string>();

  constructor() {
    this.group.visible = false;
    for (let i = 0; i < FLASH_MAX; i++) this.flashes.push({ x: 0, y: 0, z: 0, age: 9, h: 1, on: false, big: false });
    for (let i = 0; i < 12; i++) this.links.push({ ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, age: 9, on: false });
  }

  private busy(): boolean {
    return this.slots.some((x) => x.active) || this.flashes.some((f) => f.on) || (this.parts?.size ?? 0) > 0;
  }

  update(s: BattleState, ctx: VfxCtx): void {
    let any = false;
    if (s.ultRuns) for (const r of s.ultRuns) if (r.kind === 'rift') { any = true; break; }
    if (!any && !this.busy()) {
      if (this.group.visible) { this.group.visible = false; this.prev.clear(); }
      this.lastT = -1;
      return;
    }
    this.group.visible = true;
    const t = s.time, dt = this.lastT < 0 ? 0 : Math.max(0, Math.min(0.1, t - this.lastT));
    this.lastT = t;
    this.live.clear();
    for (const r of s.ultRuns ?? []) {
      if (r.kind !== 'rift') continue;
      const key = `${r.who}:${r.until}:${Math.round(r.pos.x)}:${Math.round(r.pos.y)}`;
      this.live.add(key);
      let sl = this.slots.find((x) => x.active && x.key === key);
      if (!sl) {
        sl = this.slots.find((x) => !x.active) ?? (this.slots.length < SLOT_MAX ? this.newSlot() : undefined);
        if (!sl) continue;
        sl.begin(key, r, t, ctx);
        this.kick += 0.25;
      }
      this.readThrows(s, r, sl, ctx);
      // 둘레의 빛 알갱이가 소용돌이치며 가운데 틈으로 빨려 든다
      this.moteAt += dt * (ctx.heavy ? 26 : 12);
      while (this.moteAt >= 1) { this.moteAt -= 1; this.mote(sl, ctx); }
    }
    for (const sl of this.slots) {
      if (!sl.active) continue;
      if (sl.closing < 0 && !this.live.has(sl.key)) sl.closing = 0;
      sl.tick(dt, t);
    }
    this.remember(s);
    this.draw(dt, t, ctx);
  }

  /** 다음 그림에서 '바로 전 자리'로 쓰도록, 틈 곁의 적 자리를 적어 둔다 */
  private remember(s: BattleState): void {
    this.prev.clear();
    const rs = s.ultRuns ?? [];
    for (const u of s.units) {
      if (u.side !== 'enemy' || u.hp <= 0) continue;
      for (const r of rs) {
        if (r.kind !== 'rift') continue;
        const m = r.r + 80;
        if ((u.pos.x - r.pos.x) ** 2 + (u.pos.y - r.pos.y) ** 2 <= m * m) { this.prev.set(u.uid, { x: u.pos.x, y: u.pos.y }); break; }
      }
    }
  }

  private readThrows(s: BattleState, r: RiftRun, sl: Slot, ctx: VfxCtx): void {
    for (const k in r.hit) {
      const uid = Number(k), v = r.hit[uid];
      if (sl.seenHit.get(uid) === v) continue;
      sl.seenHit.set(uid, v);
      if (s.time - (v - 2.5) > 0.4) continue;     // 오래된 것 (다시 그릴 때)
      const u = s.units.find((x) => x.uid === uid);
      if (!u) continue;
      const to = u.pos;
      const from = this.prev.get(uid) ?? { x: to.x - Math.cos(r.dir) * r.throwDist, y: to.y - Math.sin(r.dir) * r.throwDist };
      const h = Math.max(1.2, ctx.topOf(u));
      // 여는 순간 엔진 흰 섬광에 묻히지 않게, 처음 튕김은 섬광이 가신 뒤에 보인다
      const wait = Math.max(0, sl.start + 0.45 - s.time);
      const tx = to.x * K, tz = to.y * K, ty = ctx.ground(tx, tz);
      if ((to.x - from.x) ** 2 + (to.y - from.y) ** 2 < 40 * 40) { this.flash(tx, ty, tz, h, false, wait); continue; }
      const fx = from.x * K, fz = from.y * K, fy = ctx.ground(fx, fz);
      this.flash(fx, fy, fz, h, true, wait);
      this.flash(tx, ty, tz, h, true, wait + 0.06);
      const L = this.links[this.lHead]; this.lHead = (this.lHead + 1) % this.links.length;
      L.ax = fx; L.ay = fy + h * 0.5; L.az = fz; L.bx = tx; L.by = ty + h * 0.5; L.bz = tz; L.age = -wait; L.on = true;
      this.burst(tx, ty, tz, wait);
      this.kick += 0.05;
    }
  }

  private flash(x: number, y: number, z: number, h: number, big: boolean, wait: number): void {
    const f = this.flashes[this.fHead]; this.fHead = (this.fHead + 1) % FLASH_MAX;
    f.x = x; f.y = y; f.z = z; f.h = h; f.age = -wait; f.on = true; f.big = big;
  }

  private draw(dt: number, t: number, ctx: VfxCtx): void {
    const sl = this.sl(), fl = this.fl(), bm = this.bm();
    sl.begin(ctx.camera); fl.begin(ctx.camera); bm.begin(ctx.camera);
    // 가운데 세로 틈 (숨 쉬듯 벌어졌다 좁아진다)
    for (const s of this.slots) {
      if (!s.active) continue;
      const open = easeOut(clamp01((t - s.start - 0.3) / 0.8)) * (s.closing >= 0 ? 1 - clamp01(s.closing / CLOSE) : 1);
      if (open <= 0) continue;
      const br = 0.8 + 0.2 * Math.sin(t * 5);
      const H = 5.5 * open;
      sl.add(s.x, s.y + H * 0.55, s.z, 2.2 * br, LILAC, 1.4 * open, 0, H / 2.2);
      sl.add(s.x, s.y + H * 0.55, s.z, 6.5, VIOLET, 0.5 * open * br, 0, (H * 1.3) / 6.5);
      fl.add(s.x, s.y + 0.2, s.z, 7 * open, VIOLET, 0.6 * open);
    }
    // 튕김 섬광: 세로로 찢어졌다 닫히는 틈 + 바닥 고리
    for (const f of this.flashes) {
      if (!f.on) continue;
      f.age += dt;
      const life = f.big ? 0.55 : 0.4;
      if (f.age >= life) { f.on = false; continue; }
      if (f.age < 0) continue;
      const a = f.age / life;
      const w = Math.sin(Math.min(1, a * 1.6) * Math.PI);
      const H = f.h * (f.big ? 2.4 : 1.6);
      sl.add(f.x, f.y + H * 0.5, f.z, (f.big ? 1.6 : 1.1) * w + 0.05, WHITE, 1.6 * (1 - a), 0, H / ((f.big ? 1.6 : 1.1) * w + 0.05));
      fl.add(f.x, f.y + 0.15, f.z, (f.big ? 3 : 2) + 5 * easeOut(a), VIOLET, 1.2 * (1 - a));
    }
    // 두 자리를 잇는 옅은 접힘 선 (위로 둥글게 휜 세 마디)
    for (const L of this.links) {
      if (!L.on) continue;
      L.age += dt;
      if (L.age >= 0.35) { L.on = false; continue; }
      if (L.age < 0) continue;
      const k = 1 - L.age / 0.35;
      let px = L.ax, py = L.ay, pz = L.az;
      for (let i = 1; i <= 4; i++) {
        const u = i / 4;
        const x = L.ax + (L.bx - L.ax) * u, z = L.az + (L.bz - L.az) * u;
        const y = L.ay + (L.by - L.ay) * u + Math.sin(u * Math.PI) * 4;
        bm.add(px, py, pz, x, y, z, 0.9, LILAC, 0.9 * k);
        px = x; py = y; pz = z;
      }
    }
    sl.end(); fl.end(); bm.end();
    this.parts?.tick(dt);
  }

  private burst(x: number, y: number, z: number, wait: number): void {
    const P = this.part();
    for (let i = 0; i < 8; i++) {
      const j = this.seq++, a = hash(j, 1) * Math.PI * 2, sp = 3 + 4 * hash(j, 2);
      const p = P.take();
      p.x = x; p.y = y + 0.8; p.z = z; p.vx = Math.cos(a) * sp; p.vz = Math.sin(a) * sp; p.vy = 2 + 3 * hash(j, 3);
      p.g = 4; p.drag = 2; p.life = 0.45; p.s = 0.3; p.stretch = 2; p.delay = wait;
      const c = i % 2 ? LILAC : VIOLET; p.r = c.r * 1.6; p.gg = c.g * 1.6; p.b = c.b * 1.6;
    }
  }

  private mote(sl: Slot, ctx: VfxCtx): void {
    if (sl.closing >= 0) return;
    const j = this.seq++;
    const a = hash(j, 7) * Math.PI * 2, rr = sl.R * (0.55 + 0.45 * hash(j, 8));
    const x = sl.x + Math.cos(a) * rr, z = sl.z + Math.sin(a) * rr;
    const p = this.part().take();
    const life = 1.1 + 0.5 * hash(j, 9);
    p.x = x; p.y = ctx.ground(x, z) + 0.4 + 1.5 * hash(j, 10); p.z = z;
    // 가운데로 + 옆으로 (소용돌이)
    const ix = (sl.x - x) / life, iz = (sl.z - z) / life;
    p.vx = ix * 0.9 - iz * 0.5; p.vz = iz * 0.9 + ix * 0.5; p.vy = 1.5;
    p.drag = 0.2; p.life = life; p.s = 0.22 + 0.2 * hash(j, 11); p.stretch = 3;
    const c = j % 3 ? VIOLET : WHITE; p.r = c.r * 1.3; p.gg = c.g * 1.3; p.b = c.b * 1.3;
  }

  private newSlot(): Slot { const s = new Slot(); this.slots.push(s); drapeFlat(s.root); this.group.add(s.root); return s; }
  private part(): CParts {
    if (!this.parts) { this.parts = new CParts(new THREE.OctahedronGeometry(1, 0).scale(0.3, 1, 0.3), 220); this.group.add(this.parts.mesh); }
    return this.parts;
  }
  private sl(): Sprites {
    if (!this.slit) { this.slit = new Sprites(FLASH_MAX * 2 + SLOT_MAX * 2, T().slit, false, true, 7); this.group.add(this.slit.mesh); }
    return this.slit;
  }
  private fl(): Sprites {
    if (!this.flats) { this.flats = new Sprites(FLASH_MAX + SLOT_MAX, T().dot, true, true, 6); onTop(this.flats.mesh as unknown as THREE.Mesh); this.group.add(this.flats.mesh); }
    return this.flats;
  }
  private bm(): Beams {
    if (!this.beams) { this.beams = new Beams(48, T().band, true, 7); this.group.add(this.beams.mesh); }
    return this.beams;
  }

  dispose(): void {
    this.parts?.dispose(); this.slit?.dispose(); this.flats?.dispose(); this.beams?.dispose();
    for (const s of this.slots) { s.dispose(); for (const m of matsOf(s.root)) m.dispose(); }
    this.slots = [];
  }
}

export const makeVeilUlt = (): UltVfx => new VeilUlt();
