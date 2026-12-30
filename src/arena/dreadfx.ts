/**
 * 오연·헬리아·셀린의 그림: 공포에 질린 넋불, 세운 종과 종소리 고리, 빛 보호막, 렌즈, 집광 광선, 인공 태양, 포자 구름, 새끼 군체충.
 * 규칙은 dread.ts. 모형과 재질은 처음 쓰일 때 한 벌만 만들어 나눠 쓰고, 끝난 것은 바로 버린다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MotionSet } from '../render3d/bodyMotion';
import type { Side, Vec2 } from '../engine/types';
import { BELL, PEAL, SUN, SUNRAY, feared, vowed, type Bell, type Glade } from './dread';
import { beam, hoop, light, pond, shade, type FinaleStage } from './finale';
import { inView } from './groundfx';
import { sunLens, tinySun, type SunLens, type TinySun } from './hero/helia';
import { mourningBell, type MourningBell } from './hero/oyeon';
import { SWARMLING_SIZE, swarmling, type Swarmling } from './hero/selin';
import { bodyOf, heroOf, seen, type ArenaState } from './rules';

const TAU = Math.PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const PALE = 0xa9e8d0, GOLD = 0xffe08a, VIOLET = 0xc79bff, FOE = 0xff8a66;
/** 종 한 번이 울리는 흐름의 길이 · 고리가 퍼지는 시간 · 해가 뜨는 높이와 크기 · 해가 터지는 시간 · 군체충 크기 · 넋불의 수 */
const SWING = 1.5, WAVE = 0.75, SUN_Y = 32, SUN_K = 0.34, POP = 0.6, BUG_K = 2, WISPS = 96;

/** 종이 울리는 흐름 0~1 (0.18 에 소리가 난다). 첫 울림은 그만큼 먼저 몸을 젖힌다 */
export function ringOf(c: Bell, now: number): number { const k = c.n ? 0.18 + (now - c.rang) / SWING : 0.18 + (now - c.at - BELL.late) / SWING; return k > 0 && k < 1 ? k : 0; }

/** 가장자리로 갈수록 투명해지는 둥근 안개 한 겹 */
function veil(): THREE.BufferGeometry {
  const g = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), P = g.attributes.position, c = new Float32Array(P.count * 4);
  for (let i = 0; i < P.count; i++) { c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = 1; c[i * 4 + 3] = i ? 0 : 1; } g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g;
}
/** 광선: 앞(+x)으로 뻗은 길이 1, 반폭 1 의 두 겹 띠 (눕힌 것과 세운 것) */
function shaft(): THREE.BufferGeometry {
  const flat = new THREE.PlaneGeometry(1, 2, 24, 8).translate(0.5, 0, 0), up = flat.clone().scale(1, 0.6, 1); flat.rotateX(-Math.PI / 2);
  const f = (d: number, x: number) => Math.pow(1 - C01(Math.abs(d)), 1.6) * S(0, 0.03, x) * (1 - S(0.94, 1, x)); shade(flat, (x, _y, z) => f(z, x)); shade(up, (x, y) => f(y / 0.6, x));
  const g = mergeGeometries([flat, up])!; flat.dispose(); up.dispose(); return g;
}
/** 빛 보호막: 위아래로 흐르는 결이 있는 얇은 껍질 */
const film = () => shade(new THREE.SphereGeometry(1, 28, 18), (x, y, z) => 0.2 + 0.5 * Math.pow(Math.abs(Math.sin(Math.atan2(z, x) * 3 + y * 2)), 10) + 0.3 * Math.abs(y));

interface Mark { root: THREE.Group; mats: THREE.MeshBasicMaterial[]; live: boolean }
interface Hit { id: number; kind: 'toll' | 'ray' | 'dig'; side: Side; pos: Vec2; r: number; at: number; burst: boolean }
interface Sky { sun: TinySun | null; lens: SunLens | null; g: Glade; live: boolean }

export class DreadFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group();
  private geo: { pond: THREE.BufferGeometry; hoop: THREE.BufferGeometry; rim: THREE.BufferGeometry; veil: THREE.BufferGeometry; shaft: THREE.BufferGeometry; film: THREE.BufferGeometry; pole: THREE.BufferGeometry; pod: THREE.BufferGeometry } | null = null;
  private marks = new Map<string, Mark>(); private hits: Hit[] = []; private bells = new Map<number, { b: MourningBell; live: boolean }>(); private skies = new Map<number, Sky>();
  private wisps: THREE.InstancedMesh | null = null; private m4 = new THREE.Matrix4(); private podM: THREE.MeshStandardMaterial | null = null;
  constructor(private st: FinaleStage) { this.root.name = 'dread'; }

  private keep<T extends { dispose(): void }>(v: T): T { this.own.push(v); return v; }
  private get G() {
    if (!this.geo) { const k = <T extends THREE.BufferGeometry>(g: T) => this.keep(g); this.geo = { pond: k(pond(1)), hoop: k(hoop(0.12)), rim: k(hoop(0.035)), veil: k(veil()), shaft: k(shaft()), film: k(film()), pole: k(beam(1, 1, 4)), pod: k(new THREE.IcosahedronGeometry(1, 2)) }; this.st.world.add(this.root); }
    return this.geo;
  }
  private y(p: Vec2): number { return this.st.heightAt(p.x * this.st.unit, p.y * this.st.unit); }
  /** 이름으로 찾는 땅 그림. 없으면 만든다. 이번 장면에 부르지 않은 것은 걷힌다 */
  private mark(id: string, make: (put: (g: THREE.BufferGeometry, m: THREE.MeshBasicMaterial, y?: number) => THREE.Mesh) => void): Mark {
    const had = this.marks.get(id); if (had) { had.live = true; return had; }
    void this.G; const root = new THREE.Group(), mats: THREE.MeshBasicMaterial[] = []; make((g, m, y = 0) => { const o = new THREE.Mesh(g, m); o.position.y = y; o.renderOrder = 4 + mats.length; o.frustumCulled = false; mats.push(m); root.add(o); return o; });
    this.root.add(root); const f = { root, mats, live: true }; this.marks.set(id, f); return f;
  }
  private lay(o: THREE.Object3D, p: Vec2, up: number): void { const U = this.st.unit; o.position.set(p.x * U, this.y(p) + up, p.y * U); }
  /** 종소리 고리 셋이 잇따라 퍼진다. at 은 울린 때 */
  private wave(id: string, side: Side, p: Vec2, r: number, at: number, now: number, strong: number): void {
    const e = now - at; if (e < 0 || e > WAVE + 0.2) return; const f = this.mark(id, (put) => { for (let i = 0; i < 3; i++) put(this.G.hoop, light(side === 'player' ? PALE : FOE, 0, 2.4), i * 0.05); put(this.G.pond, light(side === 'player' ? PALE : FOE, 0, 1.4)); });
    this.lay(f.root, p, 0.22); for (let i = 0; i < 3; i++) { const k = C01((e - i * 0.09) / WAVE), q = 1 - (1 - k) ** 2.2; f.root.children[i].scale.setScalar(Math.max(0.01, r * this.st.unit * q)); f.mats[i].opacity = k > 0 ? (1 - k) ** 1.2 * (0.95 - 0.25 * i) * strong : 0; }
    f.root.children[3].scale.setScalar(r * this.st.unit); f.mats[3].opacity = 0.5 * strong * Math.exp(-e * 5);
  }

  update(a: ArenaState, real: number): void {
    for (const f of this.marks.values()) f.live = false;
    this.scare(a, real); this.tolls(a, real); this.strikes(a); this.bodies(a, real); this.glades(a, real);
    for (const [id, f] of this.marks) if (!f.live) { f.root.removeFromParent(); for (const m of f.mats) m.dispose(); this.marks.delete(id); }
  }

  /* 공포에 질린 이의 머리 위를 도는 넋불 셋. 겁먹은 동안에는 하나만 작게 */
  private scare(a: ArenaState, real: number): void {
    const now = a.b.time, U = this.st.unit; let n = 0;
    for (const u of a.b.units) {
      const i = a.info.get(u.uid); if (u.hp <= 0 || !i?.cowUntil || now >= i.cowUntil || !seen(a, 'player', u)) continue;
      const on = feared(a, u), k = on ? 1 : 0.55 * C01((i.cowUntil - now) / 0.4), high = i.kind === 'hero' ? 11.6 : 4.4;
      if (!this.wisps) { const g = this.keep(shade(new THREE.SphereGeometry(0.62, 8, 8).scale(1, 1.9, 1), (_x, y) => 1 - 0.75 * C01((y + 0.3) / 1.4))); void this.G; this.wisps = this.keep(new THREE.InstancedMesh(g, this.keep(light(0xd8fff0, 0.95, 2.6)), WISPS)); this.wisps.frustumCulled = false; this.wisps.renderOrder = 8; this.root.add(this.wisps); }
      for (let j = 0; j < (on ? 3 : 1) && n < WISPS; j++) { const w = real * 3.2 + j * TAU / 3 + u.uid, r = on ? 2.1 : 0.2; this.m4.makeScale(k, k * (1 + 0.25 * Math.sin(real * 9 + j * 2)), k); this.m4.setPosition(u.pos.x * U + Math.cos(w) * r, this.y(u.pos) + high + 0.35 * Math.sin(real * 5 + j), u.pos.y * U + Math.sin(w) * r); this.wisps.setMatrixAt(n++, this.m4); }
    }
    if (this.wisps) { this.wisps.count = n; this.wisps.visible = n > 0; if (n) this.wisps.instanceMatrix.needsUpdate = true; }
  }

  /* 오연: 세운 종과 그 울림, 백 번의 종소리 */
  private tolls(a: ArenaState, real: number): void {
    const now = a.b.time, U = this.st.unit; for (const o of this.bells.values()) o.live = false;
    for (const c of a.bells) {
      if (!inView(a, c)) continue; let o = this.bells.get(c.id); if (!o) { void this.G; o = { b: mourningBell(c.side === 'player' ? 0xbfe8d6 : 0xff9a7a, 1), live: true }; this.root.add(o.b.root); this.bells.set(c.id, o); } o.live = true;
      this.lay(o.b.root, c.pos, 0); o.b.update(real, ringOf(c, now), S(0.2, 0.62, now - c.at), S(0.5, 0, c.until - now));
      const f = this.mark(`bell${c.id}`, (put) => { put(this.G.rim, light(c.side === 'player' ? PALE : FOE, 0, 1.8)); }); this.lay(f.root, c.pos, 0.18); f.root.scale.setScalar(c.r * U); f.mats[0].opacity = 0.5 * S(0.4, 0.8, now - c.at) * C01((c.until - now) / 0.5);
      if (c.n) this.wave(`toll${c.id}`, c.side, c.pos, c.r, c.rang, now, 1);
    }
    for (const [id, o] of this.bells) if (!o.live) { o.b.dispose(); o.b.root.removeFromParent(); this.bells.delete(id); }
    for (const h of a.heroes) {
      const p = h.dread.peal, u = p && bodyOf(a, h); if (!p || !u || !seen(a, 'player', u)) continue;
      for (let n = Math.max(0, p.n - 2); n < p.n; n++) this.wave(`peal${h.id}:${n}`, h.side, u.pos, p.r, p.at + PEAL.first + n * PEAL.every, now, n ? 0.75 : 1.1);
      const f = this.mark(`knell${h.id}`, (put) => { put(this.G.rim, light(h.side === 'player' ? PALE : FOE, 0, 1.8)); }); this.lay(f.root, u.pos, 0.18); f.root.scale.setScalar(p.r * U); f.mats[0].opacity = 0.6 * S(0, 0.3, now - p.at);
    }
  }

  /* 땅을 때리는 스킬: 조종, 태양 플레어, 군체 소집. 떨어지기 전에는 자리를 보이고 떨어지면 터진다 */
  private strikes(a: ArenaState): void {
    const now = a.b.time, U = this.st.unit;
    for (const e of a.b.effects) {
      if (!e.plain || e.effect.kind !== 'damageArea' || this.hits.some((q) => q.id === e.id)) continue; const x = a.fx.get(e.id), kind = x?.fear ? 'toll' : x?.core ? 'ray' : x?.land ? 'dig' : null;
      if (kind) this.hits.push({ id: e.id, kind, side: e.side, pos: { ...e.pos }, r: e.effect.radius, at: now + (e.effect.delay ?? 0) - e.elapsed, burst: false });
    }
    if (this.hits.length) this.hits = this.hits.filter((q) => now < q.at + 1 && now > q.at - 3);
    for (const q of this.hits) {
      if (!inView(a, q)) continue; const e = now - q.at, col = q.kind === 'toll' ? PALE : q.kind === 'ray' ? GOLD : VIOLET;
      if (e >= 0 && q.kind === 'toll') this.wave(`hit${q.id}`, q.side, q.pos, q.r, q.at, now, 1.1);
      const f = this.mark(`spot${q.id}`, (put) => { const G = this.G, rim = q.side === 'player' ? col : FOE; put(G.rim, light(rim, 0, 2)); put(G.pond, light(col, 0, 1.6)); if (q.kind === 'ray') { put(G.rim, light(rim, 0, 2)).scale.setScalar(SUNRAY.core); const p = put(G.pole, light(GOLD, 0, 2.6)); p.scale.set(q.r * 0.34 * U, 34, q.r * 0.34 * U); } });
      this.lay(f.root, q.pos, 0.2); f.root.children[0].scale.setScalar(q.r * U); f.root.children[1].scale.setScalar(q.r * U * (e < 0 ? 0.5 : 1)); const out = Math.exp(-Math.max(0, e) * 4.5) * C01(1 - e);
      f.mats[0].opacity = (e < 0 ? 0.75 : 0.8 * out); f.mats[1].opacity = e < 0 ? 0.25 : 0.9 * out;
      if (q.kind === 'ray') { f.root.children[2].scale.setScalar(q.r * SUNRAY.core * U); f.mats[2].opacity = f.mats[0].opacity; const p = f.root.children[3], w = e < 0 ? 0.12 + 0.1 * S(-SUNRAY.late, 0, e) : 0.42 * out + 0.05; p.scale.x = p.scale.z = q.r * w * U; f.mats[3].opacity = e < 0 ? 0.35 * S(-SUNRAY.late, -0.1, e) : out; }
      if (e >= 0 && !q.burst) { q.burst = true; if (q.kind !== 'toll') for (let i = 0; i < 6; i++) { const w = i / 6 * TAU, d = q.r * U * (0.3 + 0.5 * rnd(i + q.id)), x = q.pos.x * U + Math.cos(w) * d, z = q.pos.y * U + Math.sin(w) * d; this.st.puff(q.kind === 'ray' ? 'spark' : 'smoke', x, this.st.heightAt(x, z) + 0.6, z, 1.3); } }
    }
  }

  /* 몸에 두른 것: 빛 보호막, 마지막 배웅의 빛, 집광 광선, 깨어나는 포자 */
  private bodies(a: ArenaState, real: number): void {
    const now = a.b.time, U = this.st.unit;
    for (const h of a.heroes) {
      const u = bodyOf(a, h), i = u && a.info.get(u.uid); if (!u || !i || !seen(a, 'player', u)) continue; const c = i.cocoon;
      if (c?.halo && c.hp > 0) { const f = this.mark(`halo${h.id}`, (put) => { put(this.G.film, light(GOLD, 0, 1.7)); }), r = Math.max(3.7, u.radius * U * 2.4), k = S(0, 0.4, now - c.at); this.lay(f.root, u.pos, r * 1.5); f.root.scale.set(r * k + 0.01, r * 1.65 * k + 0.01, r * k + 0.01); f.root.rotation.y = real * 0.6; f.mats[0].opacity = (0.03 + 0.07 * c.hp / c.max + (u.hitFlash > 0 ? 0.35 : 0)) * k; }
      if (vowed(a, u)) { const v = i.vow!, f = this.mark(`vow${h.id}`, (put) => { put(this.G.hoop, light(0xe8fff2, 0, 2)); put(this.G.pole, light(0xd2f5e2, 0, 1.6)).scale.set(2.8, 14, 2.8); put(this.G.pond, light(PALE, 0, 1.4)); }), k = S(0, 0.25, now - v.at) * C01((v.until - now) / 0.2); this.lay(f.root, u.pos, 0.2); f.root.children[0].scale.setScalar(3.6 + 0.3 * Math.sin(real * 6)); f.root.children[2].scale.setScalar(4.4); f.mats[0].opacity = 0.9 * k; f.mats[1].opacity = 0.5 * k; f.mats[2].opacity = 0.6 * k; }
      const r = h.dread.ray; if (r) {
        const f = this.mark(`ray${h.id}`, (put) => { const G = this.G; put(G.shaft, light(h.side === 'player' ? 0xffb52e : 0xff6a3c, 0, 1.8)); put(G.shaft, light(0xfff3c8, 0, 2.4)); put(G.pond, light(GOLD, 0, 1.6)); }), k = S(0.12, 0.26, now - r.at) * C01((r.until - now + 0.08) / 0.12), len = r.len * U, w = r.w * U / 2;
        this.lay(f.root, u.pos, 5.4); f.root.rotation.y = -r.dir; f.root.children[0].scale.set(len, w * 1.5, w * (1.35 + 0.1 * Math.sin(real * 30))); f.root.children[1].scale.set(len, w * 0.5, w * (0.45 + 0.08 * Math.sin(real * 43))); f.root.children[2].scale.set(w * 1.6, 1, w * 1.6); f.root.children[2].position.set(len * 0.97, -5, 0); f.mats[0].opacity = 0.8 * k; f.mats[1].opacity = k; f.mats[2].opacity = 0.8 * k;
      }
      const m = h.dread.form; if (m && now < m.wake + 1) { // 고치가 부푸는 동안 발밑이 두근거리고, 깨어나면 고리가 퍼진다
        const e = now - m.wake, f = this.mark(`wake${h.id}`, (put) => { put(this.G.hoop, light(h.side === 'player' ? VIOLET : FOE, 0, 2.4)); put(this.G.pond, light(VIOLET, 0, 1.7)); }); this.lay(f.root, u.pos, 0.2); const q = e < 0 ? 0.22 + 0.04 * Math.sin(real * 14) : 1 - (1 - C01(e / 0.5)) ** 2.4; f.root.children[0].scale.setScalar(m.r * U * q); f.root.children[1].scale.setScalar(m.r * U * (e < 0 ? 0.3 : 1)); f.mats[0].opacity = e < 0 ? 0.6 * S(-1, -0.6, e) : (1 - C01(e)) ** 1.5; f.mats[1].opacity = e < 0 ? 0.5 * S(-1, -0.6, e) : 0.8 * Math.exp(-e * 4);
      }
    }
  }

  /* 렌즈, 태양, 포자 구름 */
  private glades(a: ArenaState, real: number): void {
    const now = a.b.time, U = this.st.unit; for (const s of this.skies.values()) s.live = false;
    for (const g of a.glades) {
      if (g.kind === 'mist') { if (inView(a, g)) this.mist(g, now, real); continue; }
      let s = this.skies.get(g.id); if (!s) { void this.G; s = { g, sun: g.kind === 'sun' ? tinySun(g.r * U * SUN_K) : null, lens: g.kind === 'lens' ? sunLens(g.side === 'player' ? 0xffd27a : 0xff8a5a, g.r * U) : null, live: true }; this.root.add((s.sun ?? s.lens)!.root); this.skies.set(g.id, s); } s.live = true;
    }
    for (const [id, s] of this.skies) {
      const g = s.g, e = now - g.born, end = now - g.until, eye = inView(a, g), gone = !s.live && (s.lens ? now < g.until - 0.05 : false) || end > (s.sun ? POP : 0.5);
      if (gone) { (s.sun ?? s.lens)!.dispose(); (s.sun ?? s.lens)!.root.removeFromParent(); this.skies.delete(id); continue; }
      const root = (s.sun ?? s.lens)!.root; root.visible = eye; if (!eye) continue;
      if (s.lens) { this.lay(root, g.pos, 0.15); s.lens.update(real, S(0, 0.6, e), C01((0.4 - g.until + now) / 0.4)); continue; }
      const life = C01(e / SUN.sec), pop = C01(end / POP); this.lay(root, g.pos, SUN_Y); s.sun!.update(real, life, pop);
      const f = this.mark(`sun${id}`, (put) => { put(this.G.rim, light(g.side === 'player' ? GOLD : FOE, 0, 2.2)); put(this.G.pond, light(0xffc95e, 0, 1.5)); put(this.G.hoop, light(GOLD, 0, 2)); put(this.G.pole, light(0xffdf96, 0, 1.5)); }); this.lay(f.root, g.pos, 0.2);
      const ray = f.root.children[3]; ray.position.y = SUN_Y; ray.scale.set(g.r * U * 0.5, -SUN_Y, g.r * U * 0.5); f.mats[3].opacity = (0.5 + 0.03 * Math.sin(real * 5)) * S(0.3, 1, e) * (1 - pop); // 해에서 땅으로 내리는 옅은 빛기둥
      f.root.children[0].scale.setScalar(g.r * U); f.root.children[1].scale.setScalar(g.r * U * 1.05); f.root.children[2].scale.setScalar(Math.max(0.01, g.r * U * (1 - (1 - pop) ** 2.4)));
      f.mats[0].opacity = 0.85 * S(0, 0.3, e) * (1 - pop); f.mats[1].opacity = (0.32 + 0.12 * Math.sin(real * 7)) * S(0.2, 0.9, e) * (1 - pop); f.mats[2].opacity = pop > 0 ? 0.8 * (1 - pop) : 0;
    }
  }
  /* 포자: 꼬투리가 포물선으로 날아가 터지고, 옅은 보랏빛 안개가 겹겹이 맴돈다 */
  private mist(g: Glade, now: number, real: number): void {
    const U = this.st.unit, side = g.side === 'player';
    if (now < g.at) {
      const f = this.mark(`pod${g.id}`, (put) => { this.podM ??= this.keep(new THREE.MeshStandardMaterial({ color: 0x9a7fc0, roughness: 0.5, emissive: 0x8a4dff, emissiveIntensity: 0.9 })); const o = put(this.G.pond, light(VIOLET, 0, 2)); o.scale.setScalar(2.4); const p = new THREE.Mesh(this.G.pod, this.podM); p.scale.set(1.2, 1.5, 1.2); p.castShadow = true; o.parent!.add(p); });
      const k = C01((now - g.born) / (g.at - g.born)), q = S(0.3, 1, k), dx = g.pos.x - g.from.x, dy = g.pos.y - g.from.y, l = Math.max(1, Math.hypot(dx, dy)), s = Math.min(0.5, 26 / l), t = s + (1 - s) * q, x = (g.from.x + dx * t) * U, z = (g.from.y + dy * t) * U;
      f.root.visible = k > 0.3; f.root.position.set(x, this.st.heightAt(x, z) + 3 * (1 - q) + 7 * Math.sin(q * Math.PI) + 0.3, z); f.root.rotation.set(real * 5, real * 3, 0); f.mats[0].opacity = 0.8;
      const w = this.mark(`drop${g.id}`, (put) => { put(this.G.rim, light(side ? VIOLET : FOE, 0, 2)); }); this.lay(w.root, g.pos, 0.2); w.root.scale.setScalar(g.r * U); w.mats[0].opacity = 0.6 * S(0.2, 0.6, k); return;
    }
    const e = now - g.at, k = S(0, 0.45, e) * C01((g.until - now) / 0.6), N = 9;
    const f = this.mark(`mist${g.id}`, (put) => { put(this.G.rim, light(side ? VIOLET : FOE, 0, 2.2)); put(this.G.pond, light(VIOLET, 0, 1.2)); for (let i = 0; i < N; i++) put(this.G.veil, new THREE.MeshBasicMaterial({ color: side ? (i % 3 ? 0xd3b8ff : 0xe6d0ff) : (i % 3 ? 0xf2a8d0 : 0xffdcec), transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false })); });
    this.lay(f.root, g.pos, 0.2); const R = g.r * U; f.root.children[0].scale.setScalar(R); f.root.children[1].scale.setScalar(R); f.mats[0].opacity = 0.8 * k; f.mats[1].opacity = 0.4 * k;
    for (let i = 0; i < N; i++) { const o = f.root.children[i + 2], w = i * 2.4 + real * (0.25 + 0.2 * rnd(i)) * (i % 2 ? 1 : -1), d = R * (i ? 0.25 + 0.38 * rnd(i + 3) : 0); o.position.set(Math.cos(w) * d, 0.5 + 0.38 * i + 0.3 * Math.sin(real * 1.3 + i), Math.sin(w) * d); o.scale.setScalar(R * (0.42 + 0.2 * rnd(i + 8)) * (0.5 + 0.5 * k)); f.mats[i + 2].opacity = 0.4 * k; }
  }

  dispose(): void {
    for (const f of this.marks.values()) for (const m of f.mats) m.dispose(); for (const o of this.bells.values()) o.b.dispose(); for (const s of this.skies.values()) (s.sun ?? s.lens)!.dispose();
    for (const o of this.own) o.dispose(); this.own = []; this.marks.clear(); this.bells.clear(); this.skies.clear(); this.hits = []; this.geo = null; this.wisps = null; this.podM = null; this.root.removeFromParent(); this.root.clear();
  }
}
/** 화면에 띄울 상태 글 (없으면 빈 글) */
export function dreadWord(a: ArenaState, u: Parameters<typeof heroOf>[1]): string {
  const h = heroOf(a, u), now = a.b.time; if (!h) return ''; const d = h.dread;
  return feared(a, u) ? '공포' : vowed(a, u) ? '배웅' : d.ray ? '집광' : d.form ? (d.form.woke ? '대변이' : '고치') : h.boosts.some((x) => x.id === 'frenzy' && x.until > now) ? '광란' : now < d.mutUntil ? '변이' : now < (a.info.get(u.uid)?.cowUntil ?? 0) ? '겁먹음' : '';
}

/** 새끼 군체충을 그리는 이 (굴벌레의 Worms 와 같은 꼴). 뼈가 몸과 함께 장면에 달리므로 묶는 방식을 Attached 로 되돌린다. 그대로 두면 자리가 두 번 더해져 화면 밖에 그려진다 */
export class Swarm {
  private pen = new Map<number, { w: Swarmling; at: { x: number; y: number; z: number; yaw: number }; born: number; seen: number; go: number; rec: number; hit: number; /** 저마다 다른 숨과 꿈틀거림의 박자 */ beat: number }>(); private scene: THREE.Scene | null = null;
  enter(scene: THREE.Scene): void { this.scene = scene; }
  readonly hooks: Partial<MotionSet> = {
    owns: (id) => id === 'sel_brood', tallOf: () => SWARMLING_SIZE.tall * BUG_K,
    place: (u, at, _n, t) => {
      let e = this.pen.get(u.uid); if (!e) { if (!this.scene) return; const w = swarmling(u.side === 'player' ? 0xd9a6ff : 0xff7a6a, BUG_K); w.root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) (o as THREE.SkinnedMesh).bindMode = THREE.AttachedBindMode; }); this.scene.add(w.root); this.pen.set(u.uid, e = { w, at: { x: at.x, y: at.y, z: at.z, yaw: at.yaw }, born: t, seen: t, go: 0, rec: 0, hit: -9, beat: (u.uid * 2.63) % 7 }); }
      const dt = Math.min(0.1, Math.max(0, t - e.seen)), v = dt > 0 ? Math.hypot(at.x - e.at.x, at.z - e.at.z) / dt : 0; if (dt > 0) e.go += (C01(v / 5) - e.go) * (1 - Math.exp(-dt * 9)); e.at.x = at.x; e.at.y = at.y; e.at.z = at.z; e.at.yaw = at.yaw; e.seen = t;
      // 0.4 에서 문다: 치기 0.3초 전부터 몸을 젖히고, 친 순간부터 되돌아온다
      if (u.recoil > e.rec + 0.2) e.hit = t; e.rec = u.recoil; const since = t - e.hit, bite = since < 0.45 ? 0.4 + since / 0.75 : u.targetUid !== null && u.cooldown > 0 && u.cooldown < 0.3 ? 0.4 * (1 - u.cooldown / 0.3) : 0;
      this.stand(e, t, bite < 1 ? bite : 0, S(0, 0.45, t - e.born), 0);
    },
    fallen: (uid, sec, floor, _n, t) => { const e = this.pen.get(uid); if (!e) return; e.at.y = floor - 3 * S(1.2, 2.2, sec); e.seen = t; e.go = 0; this.stand(e, t, 0, 1, S(0, 0.5, sec)); },
  };
  private stand(e: { w: Swarmling; at: { x: number; y: number; z: number; yaw: number }; go: number; beat: number }, t: number, bite: number, rise: number, fall: number): void { const r = e.w.root; r.visible = true; r.position.set(e.at.x, e.at.y, e.at.z); r.rotation.y = e.at.yaw + Math.PI / 2; e.w.update(t + e.beat, e.go, bite, rise, fall); }
  sweep(t: number): void { for (const [id, e] of this.pen) if (e.seen !== t) { e.w.root.visible = false; if (t - e.seen > 1) { e.w.dispose(); e.w.root.removeFromParent(); this.pen.delete(id); } } }
  dispose(): void { for (const e of this.pen.values()) { e.w.dispose(); e.w.root.removeFromParent(); } this.pen.clear(); }
}
