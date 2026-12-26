/**
 * 5.75 고유 장치 입체 연출 (바닥 그림·작은 불티만 있던 것들). 그림만 그리고 엔진 상태는 읽기만 한다.
 *
 * 늘 보이는 것
 *  · 에코 「망자 부르기」  : 쓰러진 적의 넋이 불꽃 모양으로 떠서 흔들린다 (mechanic.remnants)
 *  · 마그나·브란          : 쇳덩이가 진짜 고철 조각으로 놓인다 (mechanic.scrap)
 *  · 세라프 「급유선」     : 급유선에서 곁의 비행 병력으로 빛줄기가 이어진다 (mechanic.tanker)
 *  · 브란 「고철 집게」 뒤 : 보호막이 남은 동안 거신 둘레를 쇳장이 돈다 (buffs scrapPlate)
 *  · 레녹스 「과부하」     : 폭주 중에는 몸을 감는 기울어진 고리와 불티, 과열 중에는 김 (mechanic.overdrive)
 *  · 크쉬르 「매복」       : 땅속에 숨은 병력 자리에 붉은 눈빛 한 쌍 (unit.ambush)
 *  · 실라 「번개 그물」    : 실을 따라 빛 구슬이 흐르고 병력 위에 빛 매듭 (state.nerve)
 * 쓰는 순간에만 나오는 것
 *  · 오르 「되감기」 거꾸로 도는 시계 · 카론 「영혼 수확」 넋이 카론에게 · 마그나 「거대 자석」 자기력선
 *  · 아우레아 「천칭」 기울어지는 저울 · 할바르·이온 「돌진」 칼자국 · 미로 「틈 덫」 빨려 드는 소용돌이
 *  · 그리트 「재조립」 쇳조각이 감아 오르며 다시 선다 · 토니카 「악장 바꾸기」 병력마다 울림 고리와 음
 *  · 브란 「고철 집게」 고철이 거신에게 · 자르칸 「던지기」 꼬리와 착지 고리
 *
 * 묶음 넷(빛 띠·빛 점·바닥 고리·고철)만 쓰므로 몇 개가 겹쳐도 그리는 횟수는 넷을 넘지 않는다.
 */
import * as THREE from 'three';
import type { BattleState, MechanicOwner, UnitState } from '../../engine/types';
import { mechanicOf, mstate, MAGNET_COLOR, REWIND_COLOR, SCRAP_COLOR } from '../../engine/mechanics';
import { RIFT_COLOR } from '../../engine/rift';
import { BRAWL_COLOR } from '../../engine/brawl';
import { movementOf } from '../../engine/tempo';
import { K, clamp01, easeOut } from '../skillVfx';
import { OWNERS, thinRing } from './fKit';
import { Beams, Sprites, bandTex, disposeTex, hash, smooth, softDot } from './kitB';
import { Pool } from './skillProps';
import type { UltVfx, VfxCtx } from './types';

type P3 = { x: number; y: number; z: number };
type Kind = 'rewind' | 'harvest' | 'magnet' | 'scales' | 'dash' | 'rift' | 'grab' | 'land' | 'raise' | 'tune';
interface Burst { kind: Kind; at: number; dur: number; x: number; z: number; R: number; from?: P3[]; uid?: number; col?: THREE.Color; left?: boolean; right?: boolean; x2?: number; z2?: number }

const C = (v: THREE.ColorRepresentation) => new THREE.Color(v);
const SOUL = C(0xb9a6ff), PALE = C(0xf0eaff), GOLD = C(0xffd98a), HOT = C(0xff8a3c), FUEL = C(0x8fd8ff), SUIT = C(0x5fe8ff), STEAM = C(0xaab4bc);
const EYE = C(0xff3a2a), PEARL = C(0xfff2cf), NRED = C(0xff4a3a), SBLUE = C(0x4a8cff), TIME = C(REWIND_COLOR), IRON = C(MAGNET_COLOR), RIFT = C(RIFT_COLOR), FURY = C(BRAWL_COLOR), WHITE = C(0xffffff);
const RUST = C(SCRAP_COLOR), NOTE = C(0xf0a830), CALM = C(0x18a89a), BOLT = C(0x0f8fc4), HEAT = C(0xe8641c);
const METAL_MAX = 260, SOUL_MAX = 40, BURST_MAX = 14;
/** 이 장치를 가진 쪽이 있을 때만 일한다 */
const MINE = new Set(['raiseDead', 'magnet', 'scrapGrab', 'tanker', 'overdrive', 'ambushMark', 'lightningNet', 'rewind', 'soulHarvest', 'scales', 'phaseDash', 'riftTrap', 'brawl', 'reassemble', 'tempo']);
const dummy = new THREE.Object3D(), tint = new THREE.Color();

/** 한 쪽의 지난번 모습 (무엇이 바뀌었는지 견준다) */
interface Prev { charge: number; pos: Map<number, P3>; scrap: Array<{ pos: { x: number; y: number }; n: number }>; wrecks: Array<{ pos: { x: number; y: number } }>; move: string; leftAt: number; rightAt: number; leapAt: number; grabAt: number; traps: Map<number, number>; throws: Map<number, number>; time: number }

export class DeviceVfx implements UltVfx {
  readonly group = new THREE.Group();
  kick = 0;
  private tex = { band: bandTex(), dot: softDot(), ring: thinRing(0.05) };
  private beams = new Beams(520, this.tex.band);
  private dots = new Sprites(420, this.tex.dot);
  private rings = new Sprites(48, this.tex.ring, true);
  /** 눈밭처럼 밝은 땅에서도 보이게 색을 덮는 고리·빛 (더하기 섞기는 흰 바닥에서 묻힌다) */
  private solidRings = new Sprites(110, this.tex.ring, true, false);
  private solidDots = new Sprites(80, this.tex.dot, false, false);
  private metal: THREE.InstancedMesh;
  private nMetal = 0;
  /** 아우레아의 천칭: 막대와 오목한 접시 */
  private rods = new Pool(new THREE.CylinderGeometry(1, 1, 1, 8), new THREE.MeshStandardMaterial({ color: 0xc8923a, roughness: 0.3, metalness: 0.6, emissive: 0x5a3808, emissiveIntensity: 0.6 }), 24);
  private pans = new Pool(new THREE.LatheGeometry([[0, 0], [0.45, 0.06], [0.8, 0.26], [1, 0.58], [1.06, 0.6], [1.06, 0.52], [0.84, 0.16], [0.45, -0.04], [0, -0.08]].map(([x, y]) => new THREE.Vector2(x, y)), 18), new THREE.MeshStandardMaterial({ color: 0xd9a94e, roughness: 0.3, metalness: 0.6, emissive: 0x5a3808, emissiveIntensity: 0.6, side: THREE.DoubleSide }), 12);
  private bursts: Burst[] = [];
  private prev: Partial<Record<MechanicOwner, Prev>> = {};
  private g: VfxCtx['ground'] = () => 0;

  constructor() {
    this.metal = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.45, 0.7), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.45 }), METAL_MAX);
    this.metal.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(METAL_MAX * 3), 3);
    this.metal.count = 0; this.metal.frustumCulled = false; this.metal.castShadow = true;
    this.group.add(this.rods.mesh, this.pans.mesh, this.metal, this.solidRings.mesh, this.solidDots.mesh, this.rings.mesh, this.beams.mesh, this.dots.mesh);
    this.group.visible = false;
  }

  update(s: BattleState, ctx: VfxCtx): void {
    const t = s.time; let any = false;
    for (const who of OWNERS) {
      const m = mechanicOf(s, who);
      if (m && MINE.has(m.type)) any = true;
    }
    if (!any && !this.bursts.length) { this.group.visible = false; return; }
    this.g = ctx.ground; this.nMetal = 0; this.rods.begin(); this.pans.begin();
    this.beams.begin(ctx.camera); this.dots.begin(ctx.camera); this.rings.begin(ctx.camera); this.solidRings.begin(ctx.camera); this.solidDots.begin(ctx.camera);
    for (const who of OWNERS) this.owner(s, ctx, who, t);
    this.bursts = this.bursts.filter((b) => b.at - t < 1 && t - b.at < b.dur); // 착지처럼 조금 뒤에 시작하는 것은 기다린다
    for (const b of this.bursts) if (t >= b.at) this.burst(s, ctx, b, clamp01((t - b.at) / b.dur), t);
    this.beams.end(); this.dots.end(); this.rings.end(); this.solidRings.end(); this.solidDots.end();
    this.metal.count = this.nMetal; this.rods.end(); this.pans.end();
    this.metal.instanceMatrix.needsUpdate = true; this.metal.instanceColor!.needsUpdate = true;
    this.group.visible = this.nMetal > 0 || this.beams.mesh.count > 0 || this.dots.mesh.count > 0 || this.rings.mesh.count > 0 || this.solidRings.mesh.count > 0 || this.solidDots.mesh.count > 0;
  }

  /* ───── 한 쪽: 늘 보이는 것 + 방금 쓴 것 알아채기 ───── */
  private owner(s: BattleState, ctx: VfxCtx, who: MechanicOwner, t: number): void {
    const m = mechanicOf(s, who);
    if (!m || !MINE.has(m.type)) { this.prev[who] = undefined; return; }
    const ms = mstate(s, who), p = this.prev[who];
    const fresh = !p || t < p.time || t - p.time > 1; // 장면을 막 열었으면 견줄 것이 없다
    const fired = !fresh && p.charge >= 1 && ms.charge < 0.6;
    const hero = 'heroId' in m && m.heroId ? s.units.find((u) => u.defId === m.heroId && u.controller === who && u.hp > 0) : undefined;
    const now = new Map<number, P3>();
    if (m.type === 'rewind' || m.type === 'soulHarvest') for (const u of s.units) if (u.controller === who && u.hp > 0) now.set(u.uid, this.at(u.pos.x, u.pos.y, 0.9));

    switch (m.type) {
      case 'raiseDead': this.souls(ms.remnants, t); break;
      case 'magnet': {
        this.scrap(ms.scrap, t, m.scrapLife);
        if (fired) { const c = this.ringAt(s, MAGNET_COLOR); if (c) this.push({ kind: 'magnet', at: t, dur: 1.1, x: c.x, z: c.z, R: m.radius * K }); }
        break;
      }
      case 'scrapGrab': {
        this.scrap(ms.scrap, t, m.scrapLife);
        const at = ms.grabLast?.at ?? -1;
        if (!fresh && at > p.grabAt && hero) {
          const gone = p.scrap.filter((q) => !(ms.scrap ?? []).includes(q as never)).slice(0, 14).map((q) => this.at(q.pos.x, q.pos.y, 0.4));
          if (gone.length) this.push({ kind: 'grab', at: t, dur: 0.75, x: hero.pos.x * K, z: hero.pos.y * K, R: 1, from: gone, uid: hero.uid });
        }
        if (hero) this.plates(ctx, hero, t);
        break;
      }
      case 'reassemble':
        if (fired) {
          // 새로 선 병력: 지난번에 없던 내 병력 가운데 사라진 잔해 자리에 있는 것
          const from: P3[] = [];
          for (const w of p.wrecks) if (!(ms.wrecks ?? []).includes(w as never) && from.length < 12) from.push(this.at(w.pos.x, w.pos.y, 0));
          const c = this.ringAt(s, SCRAP_COLOR);
          if (from.length && c) this.push({ kind: 'raise', at: t, dur: 1.5, x: c.x, z: c.z, R: m.radius * K, from });
        }
        break;
      case 'tempo': {
        const mv = movementOf(s, who);
        if (!fresh && p.move && p.move !== mv) {
          const from: P3[] = [];
          for (const u of s.units) if (u.controller === who && u.hp > 0 && from.length < 12) from.push(this.at(u.pos.x, u.pos.y, 0));
          if (from.length) this.push({ kind: 'tune', at: t, dur: 2.2, x: from[0].x, z: from[0].z, R: 6, from, col: mv === 'allegro' ? NOTE : CALM, left: mv === 'allegro' });
        }
        break;
      }
      case 'tanker': this.tanker(s, ctx, ms.tanker, m.radius * K, t); break;
      case 'overdrive': if (hero) this.overdrive(ctx, hero, ms.overdrive, t); break;
      case 'ambushMark': this.eyes(s, who, t); break;
      case 'lightningNet': this.nerve(s, ctx, who, t); break;
      case 'rewind':
        if (fired) {
          const c = this.ringAt(s, REWIND_COLOR); if (!c) break;
          const from: P3[] = [];
          for (const [uid, q] of now) { const o = p.pos.get(uid); if (o && Math.hypot(o.x - q.x, o.z - q.z) > 2 && from.length < 48) from.push(o, q); }
          this.push({ kind: 'rewind', at: t, dur: 1.4, x: c.x, z: c.z, R: m.radius * K, from });
        }
        break;
      case 'soulHarvest':
        if (fired && hero) {
          const from: P3[] = [];
          for (const [uid, q] of p.pos) if (!now.has(uid) && from.length < 14) from.push(q);
          this.push({ kind: 'harvest', at: t, dur: 1.2, x: hero.pos.x * K, z: hero.pos.y * K, R: 1, from, uid: hero.uid });
        }
        break;
      case 'scales': {
        const e = ms.scales; if (!e || fresh) break;
        const left = e.leftAt > p.leftAt && e.left === 0, right = e.rightAt > p.rightAt && e.right === 0;
        if (left || right) {
          let x = 0, y = 0, n = 0;
          for (const u of s.units) if (u.controller === who && u.hp > 0) { x += u.pos.x; y += u.pos.y; n++; }
          if (n) this.push({ kind: 'scales', at: t, dur: 2, x: (x / n) * K, z: (y / n) * K, R: 1, left, right });
        }
        break;
      }
      case 'phaseDash':
        if (!fresh && hero?.leapFrom && hero.leapAt !== undefined && hero.leapAt > p.leapAt && t - hero.leapAt < 0.3) {
          this.push({ kind: 'dash', at: hero.leapAt, dur: 0.75, x: hero.leapFrom.x * K, z: hero.leapFrom.y * K, x2: hero.pos.x * K, z2: hero.pos.y * K, R: Math.max(0.6, m.width * K * 0.5), col: C(m.color ?? '#7fe9ff') });
        }
        break;
      case 'riftTrap':
        if (!fresh) for (const tr of ms.traps ?? []) {
          if (tr.n <= (p.traps.get(tr.uid) ?? 0)) continue; // 적 위에 바로 놓은 덫은 처음 볼 때 이미 삼킨 뒤다
          const u = s.units.find((o) => o.uid === tr.uid);
          if (u) this.push({ kind: 'rift', at: t, dur: 0.7, x: u.pos.x * K, z: u.pos.y * K, R: m.radius * K });
        }
        break;
      case 'brawl':
        for (const th of ms.throws ?? []) {
          const foe = th.at > 0 && s.units.find((u) => u.uid === th.uid && u.hp > 0);
          if (!foe || !foe.leapFrom || foe.leapAt === undefined) continue;
          this.trail(foe.leapFrom.x * K, foe.leapFrom.y * K, foe.pos.x * K, foe.pos.y * K, clamp01((t - foe.leapAt) / 0.45));
          if (!fresh && !p.throws.has(th.uid)) this.push({ kind: 'land', at: th.at, dur: 0.6, x: th.x * K, z: th.y * K, R: m.throwRadius * K });
        }
        break;
    }
    this.prev[who] = {
      charge: ms.charge, pos: now, scrap: ms.scrap ?? [], wrecks: ms.wrecks ?? [], move: m.type === 'tempo' ? movementOf(s, who) : '', leftAt: ms.scales?.leftAt ?? 0, rightAt: ms.scales?.rightAt ?? 0, leapAt: hero?.leapAt ?? -1,
      grabAt: ms.grabLast?.at ?? -1, traps: new Map((ms.traps ?? []).map((q) => [q.uid, q.n])), throws: new Map((ms.throws ?? []).filter((q) => q.at > 0).map((q) => [q.uid, q.at])), time: t,
    };
  }

  private at(x: number, y: number, h: number): P3 { const X = x * K, Z = y * K; return { x: X, y: this.g(X, Z) + h, z: Z }; }
  private push(b: Burst): void { if (this.bursts.length >= BURST_MAX) this.bursts.shift(); this.bursts.push(b); }
  /** 장치를 쓴 자리: 엔진이 방금 남긴 같은 색 고리의 한가운데 */
  private ringAt(s: BattleState, color: string): { x: number; z: number } | null {
    let best = null as null | { x: number; z: number }, size = 0;
    for (const q of s.particles) if (q.kind === 'ring' && q.color === color && q.maxLife - q.life < 0.6 && q.size > size) { size = q.size; best = { x: q.pos.x * K, z: q.pos.y * K }; }
    return best;
  }

  /* ───── 늘 보이는 것 ───── */
  private souls(list: Array<{ pos: { x: number; y: number }; at: number }> | undefined, t: number): void {
    if (!list) return;
    for (let i = Math.max(0, list.length - SOUL_MAX); i < list.length; i++) {
      const r = list[i], age = t - r.at, k = clamp01(age / 0.5) * Math.max(0.25, 1 - age / 25);
      const q = this.at(r.pos.x, r.pos.y, 1.3 + Math.sin(t * 2 + r.at * 3) * 0.2);
      const sway = Math.sin(t * 2.7 + r.at * 5) * 0.18;
      this.dots.add(q.x, q.y, q.z, 1.7, SOUL, 0.5 * k, sway, 1.5);
      this.dots.add(q.x, q.y - 0.15, q.z, 0.7, PALE, 0.95 * k, sway, 1.5);
      this.beams.add(q.x, q.y + 0.1, q.z, q.x + sway * 1.6, q.y + 1.3, q.z, 0.34, SOUL, 0.55 * k);
      this.beams.add(q.x, q.y - 0.4, q.z, q.x - sway, this.g(q.x, q.z), q.z, 0.12, SOUL, 0.3 * k);
    }
  }
  /** 같은 z 에 놓인 두 점을 잇는 쇠막대 */
  private rod(x: number, y: number, x2: number, y2: number, z: number, w: number): void {
    const L = Math.hypot(x2 - x, y2 - y); this.rods.put((x + x2) / 2, (y + y2) / 2, z, w, L, w, 0, 0, -Math.atan2(x2 - x, y2 - y));
  }
  private bit(x: number, y: number, z: number, size: number, a: number, i: number): void {
    if (this.nMetal >= METAL_MAX) return;
    dummy.position.set(x, y, z); dummy.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a * 1.7) * 0.45); dummy.scale.setScalar(size); dummy.updateMatrix();
    this.metal.setMatrixAt(this.nMetal, dummy.matrix);
    if (i % 3 === 0) tint.setRGB(0.36, 0.19, 0.1); else if (i % 3 === 1) tint.setRGB(0.2, 0.2, 0.22); else tint.setRGB(0.42, 0.33, 0.2);
    this.metal.setColorAt(this.nMetal++, tint);
  }
  private scrap(list: Array<{ pos: { x: number; y: number }; n: number; at: number }> | undefined, t: number, life: number): void {
    if (!list) return;
    for (const p of list) {
      const left = clamp01((p.at + life - t) / 6), pop = easeOut(clamp01((t - p.at) / 0.3)); // 사라지기 전 6초 동안 땅에 묻힌다
      for (let i = 0; i < Math.min(4, p.n + 1); i++) {
        const a = p.at * 7 + i * 2.1, d = i ? 0.35 + i * 0.15 : 0, x = p.pos.x * K + Math.cos(a) * d, z = p.pos.y * K + Math.sin(a) * d, size = (0.75 - i * 0.1) * pop;
        if (size > 0.01) this.bit(x, this.g(x, z) + size * 0.25 - (1 - left) * 0.5, z, size, a, i);
      }
      this.rings.add(p.pos.x * K, this.g(p.pos.x * K, p.pos.y * K) + 0.12, p.pos.y * K, 2 + p.n * 0.5, IRON, 0.35 * left);
    }
  }
  private tanker(s: BattleState, ctx: VfxCtx, e: { uid: number; until: number } | null | undefined, R: number, t: number): void {
    if (!e || e.until <= t) return;
    const u = s.units.find((o) => o.uid === e.uid && o.hp > 0); if (!u) return;
    const k = clamp01((e.until - t) / 1.5), top = ctx.topOf(u), q = this.at(u.pos.x, u.pos.y, top * 0.7);
    let n = 0;
    for (const o of s.units) {
      if (n >= 12) break;
      if (o === u || o.side !== u.side || o.hp <= 0 || !o.buffs.some((b) => b.key === 'tankerFuel')) continue;
      if (Math.hypot(o.pos.x - u.pos.x, o.pos.y - u.pos.y) * K > R) continue;
      const b = this.at(o.pos.x, o.pos.y, ctx.topOf(o) * 0.8);
      this.hose(q, b, FUEL, k, t, o.uid); n++;
    }
    this.dots.add(q.x, q.y, q.z, 3, FUEL, 0.35 * k);
    this.rings.add(q.x, this.g(q.x, q.z) + 0.25, q.z, R * 2, FUEL, 0.45 * k);
  }
  /** 아래로 처진 빛줄기 + 그 위를 흐르는 빛 방울 */
  private hose(a: P3, b: P3, col: THREE.Color, k: number, t: number, seed: number): void {
    const f = (v: number): P3 => ({ x: a.x + (b.x - a.x) * v, y: a.y + (b.y - a.y) * v - Math.sin(v * Math.PI) * 0.9, z: a.z + (b.z - a.z) * v });
    let q = a;
    for (let i = 1; i <= 5; i++) { const w = f(i / 5); this.beams.add(q.x, q.y, q.z, w.x, w.y, w.z, 0.22, col, 0.5 * k); q = w; }
    for (let i = 0; i < 2; i++) { const w = f((t * 0.9 + i / 2 + hash(seed)) % 1); this.dots.add(w.x, w.y, w.z, 0.7, WHITE, 0.85 * k); }
  }
  /** 고철 집게로 덧댄 쇳장: 보호막이 남은 동안 거신 둘레를 돈다 (남은 만큼 줄어든다) */
  private plates(ctx: VfxCtx, h: UnitState, t: number): void {
    const b = h.buffs.find((o) => o.key === 'scrapPlate'); if (!b || b.until <= t || (h.shield ?? 0) <= 0) return;
    const full = Math.max(1, Number(b.modifiers?.[0]?.value ?? 1)), n = Math.max(3, Math.round(12 * clamp01((h.shield ?? 0) / full)));
    const H = ctx.topOf(h), r = h.radius * K * 1.25 + 1.1, k = clamp01((b.until - t) / 0.8), y0 = this.g(h.pos.x * K, h.pos.y * K);
    for (let i = 0; i < n; i++) {
      const a = t * 0.9 + (i / n) * Math.PI * 2, y = y0 + H * (0.28 + 0.34 * ((i * 0.618) % 1)) + Math.sin(t * 2 + i) * 0.15;
      this.bit(h.pos.x * K + Math.cos(a) * r, y, h.pos.y * K + Math.sin(a) * r, (1.15 + hash(i) * 0.5) * k, -a, i);
    }
    if (h.buffs.some((o) => o.key === 'scrapPower' && o.until > t)) this.solidRings.add(h.pos.x * K, y0 + 0.2, h.pos.y * K, r * 2.5, HEAT, 0.8 * k); // 공격력이 오른 동안
  }
  private overdrive(ctx: VfxCtx, h: UnitState, od: { until: number; heatUntil: number } | undefined, t: number): void {
    if (!od) return;
    const H = ctx.topOf(h), q = this.at(h.pos.x, h.pos.y, 0), r = h.radius * K * 1.3 + 0.8, mid = Math.max(r, H - r * 1.5); // 떠 있어서 키가 아니라 몸집에 맞춘다
    if (t < od.until) {
      const k = clamp01((od.until - t) / 0.5);
      // 몸 뒤에 번지는 열과 발밑의 두근거리는 고리: 폭주 중임이 멀리서도 보인다
      const beat = 0.5 + 0.5 * Math.sin(t * 9), left = clamp01((od.until - t) / 12);
      this.solidDots.add(q.x, q.y + mid, q.z, r * 4.4, HEAT, (0.38 + 0.14 * beat) * k);
      this.solidRings.add(q.x, q.y + 0.2, q.z, r * (3.2 + 0.35 * beat), HEAT, 0.95 * k);
      this.solidRings.add(q.x, q.y + 0.22, q.z, r * (1.2 + 1.8 * left), BOLT, 0.9 * k); // 남은 시간만큼 넓다
      for (let j = 0; j < 2; j++) { // 서로 반대로 도는 기울어진 고리 둘
        const tilt = j ? 0.5 : -0.5, spin = t * (j ? 3.4 : -2.6); let w: P3 | null = null;
        for (let i = 0; i <= 16; i++) {
          const a = spin + (i / 16) * Math.PI * 1.5, c = Math.cos(a) * r, d = Math.sin(a) * r;
          const v = { x: q.x + c, y: q.y + mid + d * tilt, z: q.z + d };
          if (w) this.beams.add(w.x, w.y, w.z, v.x, v.y, v.z, 0.4, j ? HOT : SUIT, (0.25 + 0.75 * (i / 16)) * 1.5 * k);
          w = v;
        }
      }
      for (let i = 0; i < 14; i++) {
        const v = (t * (0.7 + hash(i, 2) * 0.6) + hash(i)) % 1, a = hash(i, 5) * 6.28 + t;
        this.dots.add(q.x + Math.cos(a) * r * 0.7, q.y + mid - r + v * r * 2.6, q.z + Math.sin(a) * r * 0.7, 0.4 * (1 - v) + 0.12, i % 2 ? HOT : SUIT, (1 - v) * k);
      }
    } else if (t < od.heatUntil) {
      for (let i = 0; i < 9; i++) { // 식는 김
        const v = (t * 0.55 + i / 9) % 1, a = i * 2.4;
        this.dots.add(q.x + Math.cos(a) * (0.4 + v), q.y + mid + v * 2.6, q.z + Math.sin(a) * (0.4 + v), 0.8 + v * 1.8, STEAM, 0.28 * (1 - v));
      }
    }
  }
  private eyes(s: BattleState, who: MechanicOwner, t: number): void {
    let n = 0;
    for (const u of s.units) {
      if (n >= 40) break;
      if (!u.ambush || !u.burrowed || u.controller !== who || u.hp <= 0) continue;
      const q = this.at(u.pos.x, u.pos.y, 0.7), blink = Math.sin(t * 0.9 + u.uid * 1.7) > 0.97 ? 0.1 : 1, c = Math.cos(u.facing), d = Math.sin(u.facing);
      for (const e of [-0.32, 0.32]) this.dots.add(q.x + c * 0.4 - d * e, q.y, q.z + d * 0.4 + c * e, 0.75, EYE, 1.4 * blink, 0, 0.55);
      this.rings.add(q.x, q.y - 0.3, q.z, 2.4 + Math.sin(t * 2 + u.uid) * 0.2, EYE, 0.4);
      n++;
    }
  }
  private nerve(s: BattleState, ctx: VfxCtx, who: MechanicOwner, t: number): void {
    const net = s.nerve?.[who]; if (!net?.edges.length) return;
    const live = Math.max(net.netUntil ?? -1, net.syncUntil ?? -1); if (live <= t) return;
    const k = clamp01((live - t) / 0.4), by = new Map<number, UnitState>();
    for (const u of s.units) if (u.controller === who && u.hp > 0) by.set(u.uid, u);
    const lit = new Set<number>();
    for (let i = 0; i < Math.min(net.edges.length, 120); i += 2) {
      const a = by.get(net.edges[i]), b = by.get(net.edges[i + 1]); if (!a || !b) continue;
      const p = this.at(a.pos.x, a.pos.y, ctx.topOf(a) * 0.7), q = this.at(b.pos.x, b.pos.y, ctx.topOf(b) * 0.7), v = (t * 2.2 + hash(i)) % 1, w = Math.max(0, v - 0.22);
      const L = (e: number): P3 => ({ x: p.x + (q.x - p.x) * e, y: p.y + (q.y - p.y) * e, z: p.z + (q.z - p.z) * e }), h = L(v), g = L(w);
      this.beams.add(g.x, g.y, g.z, h.x, h.y, h.z, 0.4, GOLD, 0.9 * k); this.dots.add(h.x, h.y, h.z, 0.8, PEARL, k);
      for (const [u, c] of [[a, p], [b, q]] as const) if (!lit.has(u.uid)) { lit.add(u.uid); this.dots.add(c.x, c.y, c.z, 1.5 + Math.sin(t * 9 + u.uid) * 0.3, GOLD, 0.45 * k); }
    }
  }
  private trail(x: number, z: number, x2: number, z2: number, k: number): void {
    for (let i = 0; i < 6; i++) { // 던져진 적 뒤로 남는 붉은 꼬리
      const a = k * (i / 6), b = k * ((i + 1) / 6), f = (v: number) => { const X = x + (x2 - x) * v, Z = z + (z2 - z) * v; return { x: X, y: this.g(X, Z) + 1 + Math.sin(v * Math.PI) * 3, z: Z }; }, p = f(a), q = f(b);
      this.beams.add(p.x, p.y, p.z, q.x, q.y, q.z, 0.3 + i * 0.12, FURY, 0.15 + i * 0.14);
    }
  }

  /* ───── 쓰는 순간 ───── */
  private burst(s: BattleState, ctx: VfxCtx, b: Burst, k: number, t: number): void {
    const { x, z, R } = b, y = this.g(x, z), out = 1 - k, hero = b.uid !== undefined ? s.units.find((u) => u.uid === b.uid) : undefined;
    const to = hero ? this.at(hero.pos.x, hero.pos.y, ctx.topOf(hero) * 0.6) : { x, y: y + 2, z };
    switch (b.kind) {
      case 'rewind': { // 거꾸로 감기는 시계
        const g = easeOut(clamp01(k * 4)), a = Math.min(1, out * 2.2), r = Math.min(R, 8) * g, h = y + 0.6, turn = -easeOut(k) * Math.PI * 4;
        this.rings.add(x, y + 0.3, z, R * 2 * out, TIME, 0.7 * a); this.rings.add(x, h, z, r * 2, TIME, 0.9 * a); this.rings.add(x, h, z, r * 1.5, TIME, 0.4 * a);
        for (let i = 0; i < 12; i++) { const c = Math.cos(i * Math.PI / 6), d = Math.sin(i * Math.PI / 6), q = i % 3 ? 0.88 : 0.76; this.beams.add(x + c * r * q, h, z + d * r * q, x + c * r * 0.97, h, z + d * r * 0.97, i % 3 ? 0.3 : 0.6, WHITE, 0.8 * a); }
        for (const [len, sp, w] of [[0.8, 1, 0.5], [0.5, 1 / 6, 0.8]]) { const c = Math.cos(turn * sp - 1.57), d = Math.sin(turn * sp - 1.57); this.beams.add(x, h + 0.1, z, x + c * r * len, h + 0.1, z + d * r * len, w, WHITE, a); }
        const f = b.from ?? [];
        for (let i = 0; i + 1 < f.length; i += 2) { const p = f[i], q = f[i + 1], v = easeOut(clamp01(k * 2)); this.beams.add(p.x + (q.x - p.x) * v, p.y, p.z + (q.z - p.z) * v, q.x, q.y, q.z, 0.4, TIME, 0.8 * out); this.dots.add(q.x, q.y, q.z, 2.2 * out, WHITE, 0.8 * out); }
        break;
      }
      case 'harvest': // 넋이 휘어 날아가 카론에게 빨려 든다
        (b.from ?? []).forEach((p, i) => {
          const v = smooth(clamp01((k - i * 0.02) / 0.75)), side = (hash(i, 3) - 0.5) * 6; if (v >= 1) return;
          const f = (e: number): P3 => { const w = Math.sin(e * Math.PI); return { x: p.x + (to.x - p.x) * e + w * side, y: p.y + (to.y - p.y) * e + w * 3, z: p.z + (to.z - p.z) * e }; };
          const h = f(v); let q = h;
          for (let j = 1; j <= 4; j++) { const w = f(Math.max(0, v - j * 0.06)); this.beams.add(w.x, w.y, w.z, q.x, q.y, q.z, 0.55 - j * 0.1, SOUL, 0.9 - j * 0.18); q = w; }
          this.dots.add(h.x, h.y, h.z, 1.4, PALE, 1);
        });
        if (k > 0.5) this.dots.add(to.x, to.y, to.z, 5 * (k - 0.5) * 2, SOUL, out * 1.4);
        break;
      case 'magnet': // 휘어 솟은 자기력선이 한가운데로 조여 든다
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 + k * 0.8, col = i % 2 ? NRED : SBLUE, r = R * (1 - 0.35 * easeOut(k)); let w: P3 | null = null;
          for (let j = 0; j <= 7; j++) { const e = j / 7, d = r * (1 - e), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, v = { x: X, y: this.g(X, Z) + 0.3 + Math.sin(e * Math.PI * 0.6) * R * 0.42, z: Z }; if (w) this.beams.add(w.x, w.y, w.z, v.x, v.y, v.z, 0.35, col, out * (0.35 + 0.65 * Math.max(0, Math.sin(e * 9 - t * 20)))); w = v; }
        }
        this.rings.add(x, y + 0.4, z, R * 2 * (1 - 0.8 * easeOut(k)), IRON, 0.9 * out);
        this.dots.add(x, y + R * 0.4, z, 4 * out + 1, IRON, out);
        break;
      case 'scales': { // 금빛 저울이 떠올라, 비운 접시 쪽이 가볍게 솟는다
        const g = easeOut(clamp01(k * 3)), sink = 13 * smooth(clamp01((k - 0.78) / 0.22)), a = Math.min(1, out * 2.5), H = 9 * g - sink, lean = (b.left && b.right ? 0 : b.left ? 1 : -1) * smooth(clamp01((k - 0.2) * 2.5)) * 0.32, W = 4.2;
        this.rod(x, y - sink, x, y + H + 1, z, 0.34); this.pans.put(x, y + 1 - sink, z, 1.9, 1.1, 1.9, Math.PI); this.pans.put(x, y + H + 1.3, z, 0.4, 0.9, 0.4); this.dots.add(x, y + H + 1.5, z, 1.6, WHITE, a);
        const lx = -Math.cos(lean) * W, ly = Math.sin(lean) * W;
        this.rod(x + lx, y + H + ly, x - lx, y + H - ly, z, 0.3);
        for (const e of [1, -1]) {
          const px = x + lx * e, py = y + H + ly * e, pan = py - 3.2, spent = e > 0 ? b.left : b.right, col = e > 0 ? PEARL : HOT;
          for (const o of [-1.3, 1.3]) this.rod(px, py, px + o, pan, z, 0.08);
          this.pans.put(px, pan - 0.55, z, 1.65, 1, 1.65);
          if (!spent) continue;
          this.dots.add(px, pan + 0.4, z, 3.4 * out + 0.6, col, a);
          for (let i = 0; i < 8; i++) { const v = clamp01(k * 1.6 - i * 0.05), c = i * 0.785; if (v > 0) this.dots.add(px + Math.cos(c) * v * 7, pan + 0.4 + Math.sin(v * Math.PI) * 2.4 - v * 2, z + Math.sin(c) * v * 7, 0.8, col, 1 - v); }
        }
        this.rings.add(x, y + 0.3, z, 26 * easeOut(k), GOLD, 0.8 * out);
        break;
      }
      case 'dash': { // 지나간 길에 남는 칼자국: 굵은 심 + 비껴 그은 두 줄
        const col = b.col ?? SUIT, x2 = b.x2!, z2 = b.z2!, y2 = this.g(x2, z2), dx = x2 - x, dz = z2 - z, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L, v = easeOut(clamp01(k * 2.5)), w = smooth(clamp01((k - 0.35) / 0.65));
        this.beams.add(x + dx * w, y + 1.2, z + dz * w, x + dx * v, y + (y2 - y) * v + 1.2, z + dz * v, R * 0.9, col, 0.7 * out); this.beams.add(x + dx * w, y + 1.25, z + dz * w, x + dx * v, y + (y2 - y) * v + 1.25, z + dz * v, 0.3, WHITE, out);
        for (const e of [-1, 1]) this.beams.add(x2 - dx / L * 2.6 + nx * e * 2.6, y2 + 0.5, z2 - dz / L * 2.6 + nz * e * 2.6, x2 + dx / L * 2.6 - nx * e * 2.6, y2 + 3, z2 + dz / L * 2.6 - nz * e * 2.6, 0.55 * out, WHITE, out);
        for (let i = 1; i < 6; i++) this.dots.add(x + dx * i / 6, y + 1.4, z + dz * i / 6, 2.2 * out, col, 0.5 * out, 0, 1.6);
        this.rings.add(x2, y2 + 0.3, z2, R * 5 * easeOut(k), col, out);
        break;
      }
      case 'rift': // 틈이 벌어지며 둘레가 돌아 빨려 든다
        for (let i = 0; i < 9; i++) { const a = i * 0.698 + k * 5, r = R * (1 - easeOut(k)), q = r * 0.55, c = a + 0.7; this.beams.add(x + Math.cos(a) * r, y + 0.4, z + Math.sin(a) * r, x + Math.cos(c) * q, y + 1.1, z + Math.sin(c) * q, 0.32, RIFT, 0.9 * out); }
        this.beams.add(x, y, z, x, y + 5 * Math.sin(k * Math.PI), z, 1.3 * out, RIFT, 0.9); this.beams.add(x, y, z, x, y + 4.4 * Math.sin(k * Math.PI), z, 0.4 * out, WHITE, 1);
        this.rings.add(x, y + 0.3, z, R * 2 * (1 - easeOut(k)), RIFT, 0.9);
        break;
      case 'grab': // 고철이 돌며 거신에게 날아든다
        (b.from ?? []).forEach((p, i) => { const v = smooth(clamp01((k - i * 0.015) / 0.8)); if (v >= 1) return; for (let j = 0; j < 2; j++) this.bit(p.x + (to.x - p.x) * v + j * 0.5, p.y + (to.y - p.y) * v + Math.sin(v * Math.PI) * 2.5, p.z + (to.z - p.z) * v, 0.8, t * 9 + i + j, i + j); });
        if (k > 0.6) { this.dots.add(to.x, to.y, to.z, 5, HOT, out * 1.6); this.rings.add(to.x, to.y, to.z, 9 * (k - 0.5), HOT, out * 2); }
        break;
      case 'raise': { // 쇳조각이 감아 오르며 병력이 다시 선다
        const v = easeOut(clamp01(k * 1.6));
        this.solidRings.add(x, y + 0.25, z, R * 2 * easeOut(clamp01(k * 2)), RUST, out);
        for (const [n, p] of (b.from ?? []).entries()) {
          this.solidRings.add(p.x, p.y + 0.2, p.z, 2.4 + 3.4 * v, HEAT, out);
          this.beams.add(p.x, p.y, p.z, p.x, p.y + 5.5 * v, p.z, 1.7 * out, HOT, 1.3 * out);
          for (let i = 0; i < 9; i++) {
            const c = i / 9, a = c * 6.28 + k * 9 + n, rr = 2.3 * (1 - k * 0.75), h = clamp01(k * 1.7 - c * 0.35);
            if (h > 0 && k < 0.85) this.bit(p.x + Math.cos(a) * rr, p.y + 0.3 + h * 3.6, p.z + Math.sin(a) * rr, 0.75 * (1 - k * 0.6), a * 2, i);
          }
        }
        break;
      }
      case 'tune': { // 악장: 병력마다 울림 고리. 알레그로는 빠르게 넷, 아다지오는 느리게 둘
        const col = b.col ?? CALM, waves = b.left ? 4 : 2;
        for (const p of b.from ?? []) {
          for (let i = 0; i < waves; i++) { const v = clamp01(k * (b.left ? 2.2 : 1.45) - i * (b.left ? 0.3 : 0.4)); if (v <= 0 || v >= 1) continue; this.solidRings.add(p.x, p.y + 0.22, p.z, 2.5 + R * 1.4 * easeOut(v), col, Math.min(1, 1.7 * (1 - v))); this.solidRings.add(p.x, p.y + 0.24, p.z, (2.5 + R * 1.4 * easeOut(v)) * 0.94, col, Math.min(1, 1.7 * (1 - v))); }
          for (let i = 0; i < 4; i++) { const v = clamp01(k * 1.35 - i * 0.12), a = i * 2.1 + p.x; if (v > 0 && v < 1) this.solidDots.add(p.x + Math.cos(a) * 1.1 + Math.sin(v * 7 + i) * 0.35, p.y + 1 + v * (b.left ? 5 : 3), p.z + Math.sin(a) * 1.1, 1.7, col, 1.4 * Math.sin(v * Math.PI)); }
        }
        break;
      }
      case 'land': // 메다꽂힌 자리
        this.rings.add(x, y + 0.3, z, R * 2 * easeOut(k), FURY, out);
        for (let i = 0; i < 7; i++) { const a = i * 0.9, r = R * easeOut(k); this.beams.add(x + Math.cos(a) * r * 0.3, y + 0.35, z + Math.sin(a) * r * 0.3, x + Math.cos(a) * r, y + 0.35, z + Math.sin(a) * r, 0.4 * out, FURY, out); }
        this.dots.add(x, y + 1, z, 5 * out, WHITE, out);
        break;
    }
  }

  dispose(): void {
    this.rods.dispose(); this.pans.dispose(); this.beams.dispose(); this.dots.dispose(); this.rings.dispose(); this.solidRings.dispose(); this.solidDots.dispose();
    this.metal.geometry.dispose(); (this.metal.material as THREE.Material).dispose(); this.metal.dispose();
    disposeTex(this.tex.band, this.tex.dot, this.tex.ring);
  }
}
