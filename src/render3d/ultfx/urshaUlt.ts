/**
 * 5.27 우르샤 궁극기 「심연의 손아귀」 입체 연출 (그림만: 진창·촉수·묶음은 엔진 그대로)
 *
 * 읽는 값: state.effects 가운데 sourceSkillId 'ult_ursha' 인 zone (pos · radius · duration · elapsed · owner),
 *          그 구역 안에 선 촉수 병력(urs_tentacle) 과 그 targetUid (감은 적), 감긴 적의 slowFactor/slowUntil (묶인 동안).
 *          플레이어·AI 아군 궁극기 모두 같은 효과로 남으므로 둘 다 그린다. 촉수 몸은 deepModels 의 병력 모형이 그린다.
 *
 *  · 여는 순간 : 가운데에서 땅이 갈라지며 청록빛 금이 사방으로 달려 나가고, 갈라진 땅이 검은 늪으로 꺼진다.
 *  · 촉수가 솟을 때 : 그 자리에 흙덩이가 튀고 충격 고리가 퍼지며, 뿌리 둘레에 파헤쳐진 구덩이가 남는다.
 *  · 감긴 적  : 몸 둘레에 세 겹 조임 고리가 비틀리며 죄어들고, 촉수 뿌리에서 적까지 옅은 심연 빛줄이 잇는다.
 *  · 내내     : 늪에서 검푸른 거품이 드문드문 올라와 터진다. 끝나기 1.5초 전부터 늪이 말라 사라진다.
 * 공용 바닥 원(zoneShow)은 skillVfx 에서 끄고, 범위 테두리는 여기서 옅게 그린다.
 */
import { drapeFlat } from '../drape';
import * as THREE from 'three';
import type { ActiveEffectState, BattleState, UnitState } from '../../engine/types';
import { K, S, clamp01, easeOut, glowMat } from '../skillVfx';
import { CParts, matsOf, onTop, op } from './cKit';
import { Beams, GroundDecal, Sprites, bandTex, canvasTex, hash, softDot } from './kitB';
import { Sparks } from './sparks';
import type { UltVfx, VfxCtx } from './types';
import { unitById } from '../../data/registry';

const ID = 'ult_ursha';
const TENT = 'urs_tentacle';
const PALE = new THREE.Color(0x9fd8e8);
const TEAL = new THREE.Color(0x3fc2c9);
const MIRE = new THREE.Color(0x03100f);
const MUD = new THREE.Color(0x3b2f22);
const SLOT_MAX = 3;
const BIND_MAX = 10;
const PIT_MAX = 16;
/** 촉수가 솟을 때 감는 시간 (우르샤 mechanic.bind 4초, 보스·건물은 0.4배: engine/deep.ts bindUnit) */
const BIND_SEC = 4;
const tough = (u: UnitState): boolean => { const tg = unitById.get(u.defId)?.tags; return !!tg && (tg.includes('boss') || tg.includes('structure')); };

/* ───── 그림 (한 번만) ───── */
let tex: { cracks: THREE.Texture | null; bog: THREE.Texture | null; band: THREE.Texture | null; dot: THREE.Texture | null; clod: THREE.Texture | null; pit: THREE.Texture | null } | null = null;
function T() {
  if (tex) return tex;
  tex = {
    // 갈라진 땅: 가운데에서 가지 치며 뻗는 굵은 금
    cracks: canvasTex(512, (g, c) => {
      g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
      const branch = (x: number, y: number, a: number, len: number, w: number, d: number, seed: number) => {
        if (d > 3 || len < 10) return;
        g.lineWidth = w; g.beginPath(); g.moveTo(x, y);
        let cx = x, cy = y, ca = a;
        for (let i = 0; i < 5; i++) {
          ca += (hash(seed, i) - 0.5) * 0.9;
          cx += Math.cos(ca) * len / 5; cy += Math.sin(ca) * len / 5;
          g.lineTo(cx, cy);
        }
        g.stroke();
        branch(cx, cy, ca - 0.6, len * 0.6, w * 0.6, d + 1, seed * 1.9 + 3);
        if (hash(seed, 9) > 0.35) branch(cx, cy, ca + 0.55, len * 0.55, w * 0.6, d + 1, seed * 2.7 + 5);
      };
      for (let i = 0; i < 11; i++) branch(c, c, (i / 11) * Math.PI * 2 + hash(i, 2) * 0.4, c * 0.45, 7, 0, i + 1);
      g.lineWidth = 3; g.beginPath();
      for (let i = 0; i <= 60; i++) { const a = (i / 60) * Math.PI * 2, r = c * (0.93 + 0.04 * Math.sin(i * 1.7)); if (i) g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); else g.moveTo(c + Math.cos(a) * r, c + Math.sin(a) * r); }
      g.stroke();
    }),
    // 검은 늪: 들쭉날쭉한 가장자리, 가운데 짙고 물결 고리
    bog: canvasTex(256, (g, c) => {
      g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath();
      for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2, r = c * (0.86 + 0.1 * hash(i % 48, 3)); if (i) g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); else g.moveTo(c + Math.cos(a) * r, c + Math.sin(a) * r); }
      g.closePath(); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 2;
      for (let k = 1; k <= 3; k++) { g.beginPath(); g.arc(c, c, c * 0.22 * k, 0, Math.PI * 2); g.stroke(); }
    }),
    band: bandTex(),
    dot: softDot(),
    // 흙덩이: 거친 갈색 덩이 (보통 섞기)
    clod: canvasTex(64, (g, c) => {
      g.fillStyle = '#fff'; g.beginPath();
      for (let i = 0; i <= 9; i++) { const a = (i / 9) * Math.PI * 2, r = c * (0.55 + 0.3 * hash(i, 4)); if (i) g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); else g.moveTo(c + Math.cos(a) * r, c + Math.sin(a) * r); }
      g.closePath(); g.fill();
    }),
    // 파헤쳐진 구덩이: 어두운 가운데 + 둘레 흙 둑
    pit: canvasTex(128, (g, c) => {
      const gr = g.createRadialGradient(c, c, 0, c, c, c);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
    }),
  };
  return tex;
}

let torus: THREE.TorusGeometry | null = null;
const ringGeo = (): THREE.TorusGeometry => (torus ??= new THREE.TorusGeometry(1, 0.08, 6, 28).rotateX(Math.PI / 2) as THREE.TorusGeometry);

class Slot {
  readonly root = new THREE.Group();
  readonly bog: GroundDecal; readonly crack: GroundDecal;
  private edge: THREE.Mesh; private shock: THREE.Mesh;
  id = -1; active = false; gone = -1;
  x = 0; z = 0; y = 0; R = 1; start = 0; end = 0; placed = -1;
  constructor() {
    const t = T(), sh = S();
    this.bog = new GroundDecal(t.bog, MIRE, false, 26, 4);
    this.crack = new GroundDecal(t.cracks, TEAL, true, 26, 5);
    this.edge = new THREE.Mesh(sh.thin, glowMat(PALE));
    this.shock = new THREE.Mesh(sh.ring, glowMat(PALE, sh.halo));
    onTop(this.edge, this.shock);
    this.root.add(this.bog.mesh, this.crack.mesh, this.edge, this.shock);
    this.root.visible = false;
  }
  begin(e: ActiveEffectState, t: number, ctx: VfxCtx): void {
    const R = (e.effect.kind === 'zone' ? e.effect.radius : 300) * K;
    const dur = e.effect.kind === 'zone' ? e.effect.duration : 10;
    this.id = e.id; this.active = true; this.gone = -1; this.root.visible = true;
    this.x = e.pos.x * K; this.z = e.pos.y * K; this.y = ctx.ground(this.x, this.z); this.R = R;
    this.start = t - e.elapsed; this.end = this.start + dur; this.placed = -1;
  }
  tick(dt: number, t: number, ctx: VfxCtx): boolean {
    if (this.gone >= 0) { this.gone += dt; if (this.gone >= 1) { this.active = false; this.root.visible = false; return false; } }
    const age = t - this.start;
    // 금이 먼저 달려 나가고(0~0.5초), 그 뒤를 늪이 따라 번진다(0.2~1.1초)
    const run = easeOut(clamp01(age / 0.5));
    const sink = easeOut(clamp01((age - 0.2) / 0.9));
    const dry = this.gone >= 0 ? 1 - this.gone : clamp01((this.end - t) / 1.5);
    const sc = Math.max(0.05, run);
    if (Math.abs(sc - this.placed) > 0.02 || this.placed < 0) {
      // 퍼지는 동안만 땅 높이에 다시 맞춘다 (다 퍼지면 그대로 둔다)
      this.placed = sc;
      this.crack.place(this.x, this.z, this.R * sc, 0.4, 0.01, ctx.ground, 0.24);
      this.bog.place(this.x, this.z, this.R * sc * 0.98, 0, 0.01, ctx.ground, 0.2);
    }
    this.bog.mat.opacity = 0.86 * sink * dry; this.bog.mesh.visible = this.bog.mat.opacity > 0.01;
    const hot = clamp01(1 - (age - 0.4) / 1.2);
    this.crack.mat.opacity = (0.28 + 0.9 * hot + 0.08 * Math.sin(t * 2.6)) * dry; this.crack.mesh.visible = this.crack.mat.opacity > 0.01;
    this.edge.position.set(this.x, this.y + 0.08, this.z); this.edge.scale.setScalar(this.R); op(this.edge, 0.28 * sink * dry);
    const sk = easeOut(clamp01(age / 0.7));
    this.shock.position.set(this.x, this.y + 0.1, this.z); this.shock.scale.setScalar(this.R * (0.1 + 0.95 * sk)); op(this.shock, age < 0.7 ? 0.9 * (1 - sk) : 0);
    return true;
  }
  dispose(): void { this.bog.dispose(); this.crack.dispose(); }
}

/** 감긴 적 하나: 세 겹 조임 고리 */
class Bind {
  readonly root = new THREE.Group();
  rings: THREE.Mesh[] = [];
  uid = -1; tuid = -1; on = false; age = 0;
  constructor() {
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(ringGeo(), glowMat(i === 1 ? PALE : TEAL));
      m.renderOrder = 7;
      this.rings.push(m); this.root.add(m);
    }
    this.root.visible = false;
  }
}

export class UrshaUlt implements UltVfx {
  readonly group = new THREE.Group();
  kick = 0;
  private slots: Slot[] = [];
  private binds: Bind[] = [];
  private seenTent = new Set<number>();
  /** 촉수 uid → 감은 적 uid · 풀리는 때 (솟는 순간 targetUid 로 읽는다. 구역의 감속 틱이 slowFactor 를 덮어쓰므로 그것으로는 읽지 않는다) */
  private grips = new Map<number, { foe: number; until: number }>();
  private pits = new Map<number, { x: number; y: number; z: number; age: number; r: number }>();
  private clods: Sparks | null = null;
  private flats: Sprites | null = null;
  private dark: Sprites | null = null;
  private beams: Beams | null = null;
  private parts: CParts | null = null;
  private lastT = -1;
  private bubbleAt = 0;
  private seq = 0;
  private live = new Set<number>();

  constructor() { this.group.visible = false; }

  private busy(): boolean {
    return this.slots.some((x) => x.active) || this.pits.size > 0 || (this.parts?.size ?? 0) > 0 || (this.clods?.live ?? 0) > 0;
  }

  update(s: BattleState, ctx: VfxCtx): void {
    let any = false;
    for (const e of s.effects) if (e.sourceSkillId === ID && e.effect.kind === 'zone' && !e.done) { any = true; break; }
    if (!any && !this.busy()) {
      if (this.group.visible) { this.group.visible = false; this.seenTent.clear(); this.grips.clear(); for (const b of this.binds) { b.on = false; b.root.visible = false; } }
      this.lastT = -1;
      return;
    }
    this.group.visible = true;
    const t = s.time, dt = this.lastT < 0 ? 0 : Math.max(0, Math.min(0.1, t - this.lastT));
    this.lastT = t;
    this.live.clear();
    for (const e of s.effects) {
      if (e.sourceSkillId !== ID || e.effect.kind !== 'zone' || e.done) continue;
      this.live.add(e.id);
      let sl = this.slots.find((x) => x.active && x.id === e.id);
      if (!sl) {
        sl = this.slots.find((x) => !x.active) ?? (this.slots.length < SLOT_MAX ? this.newSlot() : undefined);
        if (!sl) continue;
        sl.begin(e, t, ctx);
        this.kick += 0.35;
      }
    }
    const active = this.slots.filter((x) => x.active);
    for (const sl of active) {
      if (sl.gone < 0 && !this.live.has(sl.id)) sl.gone = 0;
      sl.tick(dt, t, ctx);
    }
    this.tentacles(s, active, dt, t, ctx);
    // 늪 거품
    for (const sl of active) {
      if (sl.gone >= 0 || t - sl.start < 0.8) continue;
      this.bubbleAt += dt * (ctx.heavy ? 14 : 6);
      while (this.bubbleAt >= 1) { this.bubbleAt -= 1; this.bubble(sl, ctx); }
    }
    this.parts?.tick(dt);
    this.clods?.tick(dt, ctx.camera);
  }

  private tentacles(s: BattleState, slots: Slot[], dt: number, t: number, ctx: VfxCtx): void {
    const fl = this.fl(), dk = this.dk(), bm = this.bm();
    fl.begin(ctx.camera); dk.begin(ctx.camera); bm.begin(ctx.camera);
    const want = new Set<number>();
    for (const u of s.units) {
      if (u.defId !== TENT || u.hp <= 0) continue;
      const x = u.pos.x * K, z = u.pos.y * K;
      const sl = slots.find((q) => q.gone < 0 && (q.x - x) ** 2 + (q.z - z) ** 2 <= (q.R * 0.9) ** 2);
      if (!sl) continue;
      const y = ctx.ground(x, z);
      if (!this.seenTent.has(u.uid)) {
        this.seenTent.add(u.uid);
        // 솟는 순간: 흙덩이·빛 조각 + 구덩이 (이미 한참 지난 것은 구덩이만)
        if (t - sl.start < 1.5) this.erupt(x, y, z, ctx);
        const foe = u.targetUid != null ? s.units.find((q) => q.uid === u.targetUid) : undefined;
        if (foe && t - sl.start < 1.5) this.grips.set(u.uid, { foe: foe.uid, until: t + BIND_SEC * (tough(foe) ? 0.4 : 1) });
        this.pits.set(u.uid, { x, y, z, age: 0, r: Math.max(2.4, u.radius * K * 2.6) });
      }
      const pit = this.pits.get(u.uid);
      if (pit) pit.age = 0;
      // 감긴 적 (솟을 때 감은 적, 묶인 시간 동안)
      const g = this.grips.get(u.uid);
      const f = g && g.until > t ? s.units.find((q) => q.uid === g.foe) : undefined;
      if (f && f.hp > 0) {
        want.add(f.uid);
        this.bindFx(f, u, t, ctx, bm, g!.until - t);
      }
    }
    // 묶임이 풀린 적의 고리는 짧게 풀어지며 사라진다
    for (const b of this.binds) {
      if (!b.on) continue;
      if (!want.has(b.uid)) {
        b.age += dt;
        const k = 1 - clamp01(b.age / 0.3);
        if (k <= 0) { b.on = false; b.root.visible = false; continue; }
        b.root.scale.setScalar(1 + (1 - k) * 0.8);
        b.rings.forEach((m) => op(m, 0.8 * k));
      }
    }
    // 구덩이: 촉수가 서 있는 동안 남고, 사라지면 0.8초에 걸쳐 흐려진다
    for (const [uid, p] of this.pits) {
      if (!s.units.some((q) => q.uid === uid && q.hp > 0)) p.age += dt;
      if (p.age >= 0.8) { this.pits.delete(uid); this.grips.delete(uid); continue; }
      const k = 1 - p.age / 0.8;
      dk.add(p.x, p.y + 0.22, p.z, p.r * 2, MIRE, 0.9 * k);
      fl.add(p.x, p.y + 0.26, p.z, p.r * 2.3, TEAL, 0.35 * k * (0.8 + 0.2 * Math.sin(t * 3 + uid)));
    }
    fl.end(); dk.end(); bm.end();
  }

  private bindFx(f: UnitState, tent: UnitState, t: number, ctx: VfxCtx, bm: Beams, left: number): void {
    let b = this.binds.find((q) => q.on && q.uid === f.uid);
    if (!b) {
      b = this.binds.find((q) => !q.on) ?? (this.binds.length < BIND_MAX ? this.newBind() : undefined);
      if (!b) return;
      b.on = true; b.uid = f.uid; b.age = 0; b.root.visible = true;
    }
    b.tuid = tent.uid; b.age = 0;
    const x = f.pos.x * K, z = f.pos.y * K, y = ctx.ground(x, z);
    const h = Math.max(1, ctx.topOf(f));
    const r0 = Math.max(0.9, f.radius * K * 1.35);
    b.root.position.set(x, y, z); b.root.scale.setScalar(1);
    b.rings.forEach((m, i) => {
      // 죄었다 풀렸다 하며(맥박) 비틀린다
      const sq = 0.82 + 0.12 * Math.sin(t * 7 + i * 1.9);
      m.position.y = h * (0.25 + 0.28 * i);
      m.scale.set(r0 * sq * (1 - 0.08 * i), 1 + 0.4 * (i === 1 ? 1 : 0), r0 * sq * (1 - 0.08 * i));
      m.rotation.set(0.35 * Math.sin(t * 2 + i), t * (i % 2 ? 1.6 : -1.3), 0.3 * Math.cos(t * 1.7 + i));
      op(m, (i === 1 ? 0.95 : 0.7) * clamp01(left / 0.3));
    });
    // 촉수 뿌리 → 감긴 적: 옅은 심연 빛줄
    const tx = tent.pos.x * K, tz = tent.pos.y * K, ty = ctx.ground(tx, tz);
    const pulse = 0.5 + 0.5 * Math.sin(t * 6);
    bm.add(tx, ty + 0.4, tz, x, y + h * 0.5, z, 0.7, TEAL, 0.35 + 0.25 * pulse);
  }

  private erupt(x: number, y: number, z: number, ctx: VfxCtx): void {
    const C = this.cl(), P = this.part();
    const n = ctx.heavy ? 18 : 10;
    for (let i = 0; i < n; i++) {
      const j = this.seq++, a = hash(j, 1) * Math.PI * 2, sp = 4 + 7 * hash(j, 2);
      C.emit(x + Math.cos(a) * 0.8, y + 0.4, z + Math.sin(a) * 0.8, Math.cos(a) * sp, 7 + 9 * hash(j, 3), Math.sin(a) * sp, 0.7 + 0.4 * hash(j, 4), 0.5 + 0.6 * hash(j, 5), i % 3 ? MUD : MIRE, 1, 22, 0.4);
    }
    for (let i = 0; i < 8; i++) {
      const j = this.seq++, a = hash(j, 6) * Math.PI * 2;
      const p = P.take();
      p.x = x; p.y = y + 0.3; p.z = z; p.vx = Math.cos(a) * 5; p.vz = Math.sin(a) * 5; p.vy = 5 + 5 * hash(j, 7);
      p.g = 10; p.drag = 1.5; p.life = 0.55; p.s = 0.28; p.stretch = 2.2;
      p.r = PALE.r * 1.5; p.gg = PALE.g * 1.5; p.b = PALE.b * 1.5;
    }
    this.kick += 0.08;
  }

  private bubble(sl: Slot, ctx: VfxCtx): void {
    const j = this.seq++, a = hash(j, 11) * Math.PI * 2, rr = sl.R * 0.85 * Math.sqrt(hash(j, 12));
    const x = sl.x + Math.cos(a) * rr, z = sl.z + Math.sin(a) * rr;
    const p = this.part().take();
    p.x = x; p.y = ctx.ground(x, z) + 0.2; p.z = z; p.vx = 0; p.vz = 0; p.vy = 0.8 + 0.8 * hash(j, 13);
    p.life = 0.9; p.s = 0.25 + 0.3 * hash(j, 14); p.stretch = 1;
    const c = j % 3 ? TEAL : PALE; p.r = c.r * 0.9; p.gg = c.g * 0.9; p.b = c.b * 0.9;
  }

  private newSlot(): Slot { const s = new Slot(); this.slots.push(s); drapeFlat(s.root); this.group.add(s.root); return s; }
  private newBind(): Bind { const b = new Bind(); this.binds.push(b); drapeFlat(b.root); this.group.add(b.root); return b; }
  private part(): CParts {
    if (!this.parts) { this.parts = new CParts(new THREE.IcosahedronGeometry(1, 0), 160); this.group.add(this.parts.mesh); }
    return this.parts;
  }
  private cl(): Sparks {
    if (!this.clods) { this.clods = new Sparks(90, T().clod, false); this.group.add(this.clods.mesh); }
    return this.clods;
  }
  private fl(): Sprites {
    if (!this.flats) { this.flats = new Sprites(PIT_MAX, T().dot, true, true, 6, true); this.group.add(this.flats.mesh); }
    return this.flats;
  }
  private dk(): Sprites {
    if (!this.dark) { this.dark = new Sprites(PIT_MAX, T().pit, true, false, 5, true); this.dark.opacity = 0.85; this.group.add(this.dark.mesh); }
    return this.dark;
  }
  private bm(): Beams {
    if (!this.beams) { this.beams = new Beams(BIND_MAX, T().band, true, 7); this.group.add(this.beams.mesh); }
    return this.beams;
  }

  dispose(): void {
    this.parts?.dispose(); this.clods?.dispose(); this.flats?.dispose(); this.dark?.dispose(); this.beams?.dispose();
    for (const s of this.slots) { s.dispose(); for (const m of matsOf(s.root)) m.dispose(); }
    for (const b of this.binds) for (const m of matsOf(b.root)) m.dispose();
    this.slots = []; this.binds = [];
  }
}

export const makeUrshaUlt = (): UltVfx => new UrshaUlt();
