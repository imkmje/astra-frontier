/**
 * 초기 영웅들의 스킬 그림. 원작에서 빌려 쓰던 둥근 판과 고리, 종잇장 같은 초승달 대신 저마다의 무기와 기원에 맞는 모양을 그린다.
 * 규칙은 읽기만 한다: 원작 효과(b.effects)의 자리·반지름·걸리는 시간, 몸에 적힌 시전(u.cast), 몸에 걸린 힘(h.boosts).
 * 여기서 맡은 효과는 view 가 원작 그림에서 뺀다(keep). 보이는 테의 반지름은 언제나 판정 반지름과 같다.
 * 색으로만 알리지 않는다: 적의 테는 붉고 톱니이며, 우리 것은 영웅의 빛깔에 매끈하다. 빛(Light)은 켜지 않고 무리로만 그린다.
 */
import * as THREE from 'three';
import type { ActiveEffectState, ParticleState, Side, UnitState, Vec2 } from '../engine/types';
import { Crowd, LEAN, blob, soot, streak, tongue } from './elementsfx';
import type { FinaleStage } from './finale';
import { flame } from './flamefx';
import { inView } from './groundfx';
import { rubble } from './outpostfx';
import { bodyOf, seen, unitOf, type ArenaState, type HeroSt } from './rules';
import { spike, spray } from './tidefx';
import { band, bell, board, bone, crack, deed, edge, fan, egg, fang, floor, hem, lane, link, missile, moon, palm, pane, pike, pool, pulse, ray, saw, sword, thorn } from './signart';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, fr = (x: number) => x - Math.floor(x), out3 = (t: number) => 1 - (1 - C01(t)) ** 3;
const FOE = 0xff4a34, WHITE = 0xffffff, DUST = 0x9a8a76, ASH = 0x6a6470;
/** 벨로 쇳물 · 레녹스 반응로 · 카론 넋 · 케일 서리 · 이온 틈 · 테레스 뼈 · 자르칸 피 · 엑스마키나 빛 · 브란 쇳불 · 스카디 눈 · 세실리아 거울 · 발키리 펄스 · 크쉬르 피 · 오르 시간 · 카논 율법 · 루엔 덩굴 · 베스파 살 */
const HUE = { velo: 0xff8a24, lennox: 0x3fe0d0, charon: 0x9a6cff, halvar: 0x58a8ff, ion: 0x30d2ff, teres: 0xe8d8a8, zarkan: 0xff2c40, exmachina: 0xffbe3c, bran: 0xff9a30, skadi: 0x7cd0ff, cecilia: 0x9cc4ff, valkyrie07: 0x2fd0f4, kshir: 0xe01c30, orr: 0x38dcc8, canon: 0xf2b83a, ruen: 0x7ac832, vespa: 0xff4f96 } as const;

/** 맡은 원작 효과: 스킬 그림 이름 → 그리는 법 */
const WAVES = { vlo_wave: 'emberwave', ion_slash: 'rift', zrk_palm: 'palm', ska_frostVolley: 'volley', cc_flare: 'prism' } as const;
const DROPS = { vlo_leap: 'slam', lnx_dive: 'thrust', lnx_swarm: 'rocket', cha_toll: 'toll', cha_chains: 'chains', cha_ashfall: 'ash', hlv_sweep: 'sweep', ion_mark: 'fold', exm_verdict: 'verdict', v07_pulseGrenadeField: 'pulse', ksh_lure: 'jaws', brn_stomp: 'stomp', ru_vineNet: 'vines', ves_sporeBurst: 'spore', ves_broodRain: 'sac' } as const;
/** 원작 효과 없이 시전만 남는 스킬 */
const CASTS = { mech_halvar: 'charge', mech_ion: 'phase', zrk_stomp: 'throw', exm_sanctum: 'sanctum', mech_exmachina: 'descent', tr_harpoon: 'harpoon', tr_scatter: 'scatter', ska_chase: 'skid', ru_compost: 'compost' } as const;
/** 몸에 걸려 있는 동안 이어지는 것 */
const AURAS = { boil: 'zarkan', polish: 'cecilia', overdrive: 'bran', haste: 'orr', sign: 'canon', sanctum: 'exmachina', chase: 'skadi', feast: 'vespa' } as const;
type Kind = (typeof WAVES)[keyof typeof WAVES] | (typeof DROPS)[keyof typeof DROPS] | (typeof CASTS)[keyof typeof CASTS] | 'beam' | 'fold0';
/** 끝난 뒤 더 그리는 시간(초) */
const TAIL: Partial<Record<Kind, number>> = { emberwave: 0.8, rift: 0.75, palm: 0.4, volley: 1.1, prism: 0.6, beam: 0.35, toll: 1, chains: 1.35, ash: 1.3, sweep: 1.15, verdict: 0.95, jaws: 0.75, slam: 1.1, thrust: 0.9, rocket: 0.8, stomp: 1.1, pulse: 0.5, fold: 0.6, vines: 1.25, spore: 0.9, sac: 1.1 };

export interface Sign { kind: Kind; key: keyof typeof HUE; side: Side; pos: Vec2; from: Vec2; dir: number; /** 판정 반지름이나 띠의 폭 */ r: number; len: number; born: number; /** 맞는 때 */ at: number; until: number; hero: number; uid: number; seed: number; /** 사슬에 묶이거나 끌려온 몸 */ held: number[]; to: Vec2; /** 메어쳐진 몸이 떨어진 자리 */ to2?: Vec2; ended: boolean }
const keyOf = (a: ArenaState, i: number) => a.heroes[i].def.key as keyof typeof HUE;

/** 이 원작 효과를 여기서 그리는가 */
export function signOf(e: Pick<ActiveEffectState, 'sourceSkillId' | 'effect'>): Kind | null {
  const id = e.sourceSkillId ?? '', k = e.effect.kind;
  if (k === 'beam') return id === 'lnx_unibeam' ? 'beam' : e.effect.wave ? WAVES[id as keyof typeof WAVES] ?? null : null;
  return k === 'damageArea' ? DROPS[id as keyof typeof DROPS] ?? null : null;
}
/** 포격의 어미는 낱발이 대신하므로 그리지 않는다 */
const parent = (e: ActiveEffectState): boolean => e.effect.kind === 'bombardment' && (e.sourceSkillId === 'lnx_swarm' || e.sourceSkillId === 'cha_ashfall');

type P3 = [number, number, number];
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V4 = new THREE.Vector3(), EYE = new THREE.Vector3(0, 0.85, 0.52), UP = new THREE.Vector3(0, 1, 0), X1 = new THREE.Matrix4(), E1 = new THREE.Euler();

export class SignFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private kit: ReturnType<SignFx['build']> | null = null; private crowds: Crowd[] = [];
  private live = new Map<number, Sign>(); private signs: Sign[] = []; private casts = new Map<number, number>(); private since = new Map<string, number>(); private a: ArenaState | null = null; private mute = new WeakSet<ParticleState>(); private now = 0;
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'sign'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, this.lite ? Math.ceil(n * 0.6) : n, o)); this.root.add(c.mesh); this.crowds.push(c); return c; };
    const flat = (add = false) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, ...(add ? { blending: THREE.AdditiveBlending } : {}) }), solid = (rough: number, metal: number, glow = 0, q = 0) => new THREE.MeshStandardMaterial({ roughness: rough, metalness: metal, vertexColors: true, side: THREE.DoubleSide, emissive: glow, emissiveIntensity: q });
    this.st.world.add(this.root);
    const G = {
      pool: many(pool(), floor(), 60, 3), lane: many(lane(), floor(), 20, 3), hem: many(hem(), floor(), 10, 5), fan: many(fan(35 * PI / 180), floor(), 6, 3), crack: many(crack(), floor(), 24, 4), rim: many(band(0.045, 0.5), floor(), 90, 5), saw: many(saw(), floor(), 40, 5), wave: many(band(0.2, 0.8), floor(), 60, 5),
      line: many(streak(), flat(), 620, 11), spark: many(streak(), flat(true), 620, 12), glow: many(soot(), flat(true), 160, 12), puff: many(new THREE.PlaneGeometry(2, 2), spray(), 240, 9), fire: many(tongue(), flame('lick'), 120, 10), ball: many(blob(), flame('ball'), 90, 10),
      ray: many(board(), ray(), 24, 11), edge: many(moon(), edge(), 10, 11), pane: many(pane(0.16), flat(), 70, 8), palm: many(palm(), flat(), 8, 9), deed: many(deed(), flat(), 24, 9),
      rock: many(rubble(), new THREE.MeshStandardMaterial({ roughness: 0.92 }), 110, 0), ice: many(spike(), solid(0.2, 0.05, 0x1c4a78, 0.7), 150, 0), bell: many(bell(), solid(0.5, 0.45, 0x2a2044, 0.8), 6, 0), link: many(link(), solid(0.4, 0.5, 0x3a2a66, 0.7), 260, 0),
      missile: many(missile(), solid(0.45, 0.2, 0x222a2c, 0.8), 26, 0), sword: many(sword(), solid(0.3, 0.2, 0x7a5a18, 0.7), 5, 0), bone: many(bone(), solid(0.8, 0, 0x3a3222, 0.7), 40, 0), pike: many(pike(), solid(0.8, 0, 0x3a3222, 0.7), 4, 0), fang: many(fang(), solid(0.6, 0, 0x3a1a16, 0.7), 60, 0), thorn: many(thorn(), solid(0.75, 0, 0x1c3a0c, 0.6), 46, 0), egg: many(egg(), solid(0.35, 0, 0x4a1028, 0.7), 24, 0), nade: many(pulse(), solid(0.4, 0.4, 0x0c3a44, 0.8), 10, 0),
    };
    for (const c of [G.bell, G.sword]) c.mesh.castShadow = !this.lite; return G;
  }
  private get G() { return (this.kit ??= this.build()); }

  /* ───────────── 붓 ───────────── */
  private y(x: number, y: number): number { return this.st.heightAt(x * this.st.unit, y * this.st.unit) || 0; }
  /** 길게 뻗는 자리. 바닥은 영웅의 빛깔이고, 적의 것은 두 가장자리에 붉은 톱니를 댄다 */
  private road(s: Sign, x: number, z: number, len: number, w: number, k: number, c: number, turn: number): void { this.lay(this.G.lane, x, z, len, w, s.side === 'player' ? k : k * 0.7, c, turn, 0.2); if (s.side !== 'player') this.lay(this.G.hem, x, z, len, w, Math.min(1, k * 1.5), FOE, turn, 0.25); }
  /** 땅에 눕힌다. 기운 땅에서는 네 귀의 높이를 재어 함께 기울인다. k 는 짙기 */
  private lay(G: Crowd, x: number, z: number, sx: number, sz: number, k: number, c: number, turn = 0, up = 0.2): void {
    if (k < 0.015 || sx < 0.02) return; const h = (dx: number, dz: number) => this.st.heightAt(x + dx, z + dz) || 0, d = Math.max(0.5, sx * 0.6), e = h(d, 0), w = h(-d, 0), s = h(0, d), n = h(0, -d), m = Math.max(h(0, 0), (e + w) / 2, (s + n) / 2), rz = Math.atan2(e - w, 2 * d), rx = -Math.atan2(s - n, 2 * d);
    if (Math.abs(rx) + Math.abs(rz) < 0.01) G.put(x, m + up, z, sx, k, sz, 0, turn, 0, c); else { X1.makeRotationFromEuler(E1.set(rx, 0, rz)); X1.multiply(M2.makeRotationY(turn)); E1.setFromRotationMatrix(X1); G.put(x, m + up, z, sx, k, sz, E1.x, E1.y, E1.z, c); }
  }
  private along(dx: number, dy: number, dz: number, up: THREE.Vector3): void { V1.set(dx, dy, dz).normalize(); V4.crossVectors(up, V1); if (V4.lengthSq() < 1e-4) V4.set(1, 0, 0); V4.normalize(); V2.crossVectors(V1, V4); }
  /** 화면을 보는 긴 조각을 a 에서 b 로. hot 이면 더해지는 빛 */
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: number, hot = false): void { this.strip(hot ? this.G.spark : this.G.line, ax, ay, az, bx, by, bz, w, 1, c); }
  private strip(G: Crowd, ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, k: number, c: number): void { const l = Math.hypot(bx - ax, by - ay, bz - az); if (l < 0.01 || w < 0.02) return; this.along(bx - ax, by - ay, bz - az, EYE); X1.makeBasis(V1, V4, V2); E1.setFromRotationMatrix(X1); G.put((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, l, w, k, E1.x, E1.y, E1.z, c); }
  /** 빛나는 줄: 진한 바깥에 흰 속 */
  private glint(a: P3, b: P3, w: number, c: number): void { this.seg(...a, ...b, w, c); this.seg(...a, ...b, w * 0.42, WHITE); }
  /** +z 를 앞으로 지은 것을 (dx,dy,dz) 쪽으로 */
  private point(G: Crowd, x: number, y: number, z: number, dx: number, dy: number, dz: number, s: number, c = WHITE, fat = 1): void { this.along(dx, dy, dz, UP); X1.makeBasis(V4, V2, V1); E1.setFromRotationMatrix(X1); G.put(x, y, z, s * fat, s * fat, s, E1.x, E1.y, E1.z, c); }
  /** +y 로 선 것을 (dx,dy,dz) 쪽으로 기울인다 */
  private stand(G: Crowd, x: number, y: number, z: number, dx: number, dy: number, dz: number, w: number, h: number, c = WHITE): void { V1.set(dx, dy, dz).normalize(); QT.setFromUnitVectors(UP, V1); E1.setFromQuaternion(QT); G.put(x, y, z, w, h, w, E1.x, E1.y, E1.z, c); }
  private puff(x: number, y: number, z: number, s: number, k: number, c: number, turn = 0): void { if (k > 0.02) this.G.puff.put(x, y, z, s, s * 0.88, k, LEAN, 0, turn, c); }
  private orb(x: number, y: number, z: number, s: number, c: number): void { this.G.glow.put(x, y, z, s, s, 1, LEAN, 0, 0, c); }
  /** 판정 자리의 테. 우리 것은 매끈하고 적의 것은 톱니다. 어두운 밑줄을 깔아 눈밭에서도 읽힌다 */
  private rim(s: Sign, x: number, z: number, r: number, k: number, c: number): void { const R = r * this.st.unit, G = this.G; this.lay(G.rim, x, z, R * 1.012, R * 1.012, 0.6 * k, 0x0a0c14, 0, 0.17); if (s.side === 'player') this.lay(G.rim, x, z, R, R, k, c); else this.lay(G.saw, x, z, R, R, k, FOE, s.seed); }
  /** 떨어지기 전: 옅은 그늘과 테, 안으로 좁아지는 고리 */
  private warn(s: Sign, x: number, z: number, t: number, late: number, c: number, dark = 0x100c18): void { const R = s.r * this.st.unit, w = S(0, 0.12, t), k = t < late ? 1 : 1 - S(0.05, 0.5, t - late); this.lay(this.G.pool, x, z, R, R, 0.34 * w * k, dark, 0, 0.12); this.rim(s, x, z, s.r, 0.95 * w * k, c); if (t < late) { const q = R * mix(1, 0.12, (t / late) ** 1.6); this.lay(this.G.rim, x, z, q, q, 0.75 * w, c); } }
  /** 부딪힌 자리: 번쩍임, 흙먼지 고리, 튀는 돌, 퍼지는 물결. t 는 맞은 뒤 */
  private smash(x: number, y: number, z: number, R: number, t: number, c: number, seed: number, dust = DUST, stones = 0x7b6a58): void {
    if (t < 0 || t > 1.05) return; const e = out3(t / 0.7), n = this.lite ? 7 : 12, G = this.G;
    for (let i = 0; i < n; i++) { const w = i / n * TAU + rnd(i + seed) * 0.5, d = R * (0.25 + 0.72 * e); this.puff(x + Math.cos(w) * d, y + 0.8 + 3.6 * t * rnd(i + 4), z + Math.sin(w) * d, R * (0.13 + 0.17 * e) * (0.75 + 0.5 * rnd(i)), 0.62 * (1 - S(0.15, 1, t)), dust, i); }
    for (let i = 0; i < n; i++) { const w = i * 2.4 + seed, sp = R * (0.8 + 1.1 * rnd(i + 3)), up = 15 + 17 * rnd(i + 9), Y = up * t - 40 * t * t; if (Y < -1) continue; const q = (0.4 + 0.75 * rnd(i + 6)) * (1 - S(0.7, 1, t)); G.rock.put(x + Math.cos(w) * sp * t, y + Y, z + Math.sin(w) * sp * t, q, q, q, t * 7 + i, t * 5, i, stones); }
    if (t < 0.42) { const k = 1 - t / 0.42; for (let i = 0; i < n + 4; i++) { const w = i * 1.7 + seed, sp = R * (1.2 + 1.4 * rnd(i)), u = 10 + 16 * rnd(i + 5), X = x + Math.cos(w) * sp * t, Y = y + 0.6 + u * t - 30 * t * t, Z = z + Math.sin(w) * sp * t; this.seg(X, Y, Z, X + Math.cos(w) * sp * 0.08, Y + (u - 60 * t) * 0.08, Z + Math.sin(w) * sp * 0.08, 0.6 * k, c); } }
    const q = R * (0.2 + 0.8 * out3(t / 0.32)); this.lay(G.wave, x, z, q, q, 0.85 * (1 - S(0.12, 0.45, t)), c); if (t < 0.16) { const b = 1 - t / 0.16; this.orb(x, y + 2, z, R * 0.62 * b, c); this.orb(x, y + 2, z, R * 0.3 * b, WHITE); }
  }
  /** 서릿발: 땅을 뚫고 솟았다가 녹아 가라앉는다 */
  private frost(x: number, y: number, z: number, lx: number, lz: number, h: number, k: number, foe: boolean): void { if (k > 0.03) this.stand(this.G.ice, x, y - 0.3 - (1 - k) * h * 0.25, z, lx, 1, lz, h * (0.7 + 0.3 * k), h * k, foe ? 0xffdcd4 : WHITE); }
  /** 이어지는 사슬: 마디마다 반 바퀴씩 돌아 눕는다 */
  private chain(a: P3, b: P3, sag: number, c = WHITE, size = 1.5): void { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.min(14, Math.max(1, Math.round(l / (size * 0.82)))), at = (v: number): P3 => [mix(a[0], b[0], v), mix(a[1], b[1], v) - sag * Math.sin(PI * v), mix(a[2], b[2], v)]; for (let i = 0; i < n; i++) { const p = at(i / n), q = at((i + 1) / n); this.along(q[0] - p[0], q[1] - p[1], q[2] - p[2], UP); X1.makeBasis(V1, V2, V4.negate()); X1.multiply(M2.makeRotationX(i % 2 ? PI / 2 : 0)); E1.setFromRotationMatrix(X1); this.G.link.put((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, size, size * 0.8, size * 0.8, E1.x, E1.y, E1.z, c); } }

  /* ───────────── 규칙 읽기 ───────────── */
  /** 원작 그림에게 넘길 것: 여기서 맡은 효과와, 그 자리에서 허옇게 번지는 번쩍임은 뺀다 */
  keep(a: ArenaState): { effects: ActiveEffectState[]; particles: ParticleState[] } { const b = a.b; return { effects: b.effects.some((e) => signOf(e) || parent(e)) ? b.effects.filter((e) => !signOf(e) && !parent(e)) : b.effects, particles: b.particles.some((p) => this.mute.has(p)) ? b.particles.filter((p) => !this.mute.has(p)) : b.particles }; }
  private hush(a: ArenaState, p: Vec2, near: number, kinds: string): void { for (const q of a.b.particles) if (kinds.includes(q.kind) && q.life > q.maxLife - 0.12 && Math.hypot(q.pos.x - p.x, q.pos.y - p.y) < near) this.mute.add(q); }
  private read(a: ArenaState): void {
    const now = a.b.time, met = new Set<number>();
    for (const e of a.b.effects) {
      const kind = signOf(e); if (!kind) continue; met.add(e.id); let s = this.live.get(e.id);
      if (!s) {
        const x = a.fx.get(e.id); if (!x) continue; const u = unitOf(a, x.uid), k = e.effect, line = k.kind === 'beam', born = now - e.elapsed, late = k.kind === 'damageArea' ? k.delay ?? 0 : k.kind === 'beam' ? k.duration : 0;
        s = { kind, key: keyOf(a, x.hero), side: e.side, pos: { ...e.pos }, from: { ...(u?.pos ?? e.pos) }, dir: e.dir, r: line ? k.width : k.kind === 'damageArea' ? k.radius : 0, len: line ? k.length : 0, born, at: born + late, until: born + late + (TAIL[kind] ?? 0.8), hero: x.hero, uid: x.uid, seed: e.id % 97, held: [], to: { ...e.pos }, ended: false };
        if (kind === 'fold' && late < 0.8) s.kind = 'fold0'; this.live.set(e.id, s); this.signs.push(s); if (line) this.hush(a, e.pos, 420, 'ember');
      }
      if (e.fromUid !== undefined) { s.pos.x = e.pos.x; s.pos.y = e.pos.y; } s.dir = e.dir;
    }
    for (const [id, s] of this.live) if (!met.has(id)) { // 맞았거나 끊겼다
      this.live.delete(id); s.ended = true; if (s.kind === 'beam' || now < s.at - 0.1) { s.at = Math.min(s.at, now); s.until = s.at + (TAIL[s.kind] ?? 0.4); } if (s.kind !== 'beam' && !s.len) this.hush(a, s.pos, 6, 'flash smoke');
      if (s.kind === 'chains' || s.kind === 'vines') for (const u of a.b.units) if (u.side !== s.side && u.hp > 0 && s.held.length < 5 && Math.hypot(u.pos.x - s.pos.x, u.pos.y - s.pos.y) < s.r + u.radius) s.held.push(u.uid);
    }
    for (const h of a.heroes) {
      const u = bodyOf(a, h); if (!u?.cast) continue; const was = this.casts.get(h.id); if (was === u.cast.at) continue; this.casts.set(h.id, u.cast.at); if (now - u.cast.at > 0.2) continue;
      const kind = CASTS[u.cast.id as keyof typeof CASTS] as Kind | undefined; if (!kind) continue; const sk = h.def.skills.find((q) => q.icon === u.cast!.id); if (!sk) continue;
      const spot = kind === 'compost' ? a.b.particles.find((q) => q.kind === 'ring' && Math.abs(q.size - sk.size * 2) < 1 && q.life > q.maxLife - 0.15) : undefined; if (spot) this.mute.add(spot); // 거름 준 자리는 퍼지는 고리로만 남는다
      const jump = u.leapAt === u.cast.at && u.leapFrom ? u.leapFrom : u.pos, thrown = kind === 'harpoon' || kind === 'throw' ? a.b.units.find((t) => t.side !== u.side && t.leapAt === u.cast!.at && t.leapFrom) : undefined, land = spot?.pos ?? (kind === 'descent' && u.diveTo ? u.diveTo : u.pos);
      const s: Sign = { kind, key: keyOf(a, h.id), side: h.side, pos: { ...land }, from: { ...jump }, dir: u.facing, r: sk.size, len: sk.range, born: u.cast.at, at: kind === 'descent' ? u.diveLand ?? now : u.cast.at + 0.12, until: 0, hero: h.id, uid: u.uid, seed: u.uid % 97, held: thrown ? [thrown.uid] : [], to: thrown ? { ...thrown.leapFrom! } : { ...u.pos }, ended: false };
      s.until = s.at + ({ charge: 1.2, phase: 0.75, throw: 1.1, sanctum: 1.3, descent: 1.1, harpoon: 0.75, scatter: 0.75, skid: 1.2, compost: 1.6 } as Partial<Record<Kind, number>>)[kind]!; this.signs.push(s); this.hush(a, u.pos, 460, 'ember'); if (kind === 'sanctum' || kind === 'descent') this.hush(a, u.pos, 6, 'flash');
    }
  }

  update(a: ArenaState, real: number): void {
    if (this.a !== a || a.b.time < this.now - 0.5) { this.a = a; this.live.clear(); this.signs = []; this.casts.clear(); this.since.clear(); } this.now = a.b.time; this.read(a); const now = a.b.time; this.signs = this.signs.filter((s) => now < s.until);
    const aura = a.heroes.some((h) => h.boosts.some((x) => x.id in AURAS)); if (!this.kit && !this.signs.length && !aura) return;
    void this.G; for (const c of this.crowds) c.begin();
    for (const s of this.signs) { if (s.side === 'enemy' && !inView(a, { side: s.side, pos: s.pos, r: Math.max(s.r, 60), to: s.len && s.kind !== 'sanctum' ? this.ahead(s, s.len) : undefined } as never)) continue; this.draw(a, s, now, real); }
    if (aura || this.since.size) this.auras(a, now, real); for (const c of this.crowds) c.end();
  }
  private ahead(s: Sign, d: number, off = 0): Vec2 { const C = Math.cos(s.dir), N = Math.sin(s.dir); return { x: s.pos.x + C * d - N * off, y: s.pos.y + N * d + C * off }; }
  /** 줄 위의 한 점 (전장 단위) → 화면 자리 */
  private spot(p: Vec2, dir: number, d: number, off: number, h: number): P3 { const C = Math.cos(dir), N = Math.sin(dir), X = p.x + C * d - N * off, Y = p.y + N * d + C * off, U = this.st.unit; return [X * U, this.y(X, Y) + h, Y * U]; }
  private draw(a: ArenaState, s: Sign, now: number, real: number): void {
    const U = this.st.unit, x = s.pos.x * U, z = s.pos.y * U, y = this.y(s.pos.x, s.pos.y), t = now - s.born, e = now - s.at, c = HUE[s.key];
    (this as unknown as Record<string, (a: ArenaState, s: Sign, x: number, y: number, z: number, t: number, e: number, c: number, real: number) => void>)[`do_${s.kind}`]?.(a, s, x, y, z, t, e, c, real);
  }

  /* ───────────── 레녹스 ───────────── */
  /** 가슴 광선: 가슴의 반응로에서 굵은 빛줄기. 폭은 판정 폭과 같다 */
  protected do_beam(a: ArenaState, s: Sign, _x: number, _y: number, _z: number, t: number, e: number, c: number, real: number): void {
    const on = S(0, 0.1, t) * (1 - S(0, 0.28, e)), far = s.len * out3(t / 0.16), W = s.r * this.st.unit, H = 5.6, p = this.spot(s.pos, s.dir, 9, 0, H), q = this.spot(s.pos, s.dir, far, 0, H - 1), G = this.G; if (on < 0.02) return; const w = W * (0.9 + 0.08 * Math.sin(real * 47)) * (0.35 + 0.65 * on);
    this.road(s, s.pos.x * this.st.unit, s.pos.y * this.st.unit, far * this.st.unit, W, 0.62 * on, c, -s.dir); this.strip(G.ray, ...p, ...q, w, on, c); this.strip(G.ray, ...p, ...q, w * 0.5, on * 0.85, WHITE);
    this.orb(p[0], p[1], p[2], W * 0.8 * on, c); this.orb(p[0], p[1], p[2], W * 0.42 * on, WHITE); for (let i = 0; i < 8; i++) { const v = fr(real * 3.4 + rnd(i)), g = i / 8 * TAU, R = 5.5 * (1 - v); this.seg(p[0] + Math.cos(g) * R, p[1] + Math.sin(g) * R, p[2], p[0] + Math.cos(g) * R * 0.72, p[1] + Math.sin(g) * R * 0.72, p[2], 0.5 * v * on, c); }
    for (let i = 0; i < (this.lite ? 6 : 12); i++) { const v = fr(real * 2.2 + rnd(i + 3)), o = (rnd(i + 8) - 0.5) * s.r, b = this.spot(s.pos, s.dir, v * far, o, 0.6 + 2 * rnd(i)), d = this.spot(s.pos, s.dir, v * far + 34, o, 0.6 + 2 * rnd(i)); this.seg(...b, ...d, 0.5 * on, i % 3 ? c : WHITE); }
    for (const u of a.b.units) { if (u.side === s.side || u.hp <= 0) continue; const dx = u.pos.x - s.pos.x, dy = u.pos.y - s.pos.y, C = Math.cos(s.dir), N = Math.sin(s.dir), al = dx * C + dy * N, sd = dy * C - dx * N; if (al < 0 || al > far + u.radius || Math.abs(sd) > s.r / 2 + u.radius || s.side === 'player' && !seen(a, 'player', u)) continue; const m = this.spot(s.pos, s.dir, al - u.radius, sd * 0.6, H - 1); this.orb(...m, 3 * on, c); for (let i = 0; i < 7; i++) { const v = fr(real * 3.1 + rnd(i + u.uid)), g = s.dir + PI + (rnd(i + 5) - 0.5) * 2.6, R = 1 + 6.5 * v, Y = m[1] + (rnd(i + 2) - 0.2) * 8 * v - 6 * v * v; this.seg(m[0] + Math.cos(g) * R, Y, m[2] + Math.sin(g) * R, m[0] + Math.cos(g) * (R + 1.8), Y + 0.3, m[2] + Math.sin(g) * (R + 1.8), 0.6 * (1 - v) * on, i % 2 ? c : WHITE); } }
    const f = this.spot(s.pos, s.dir, far, 0, H - 1); this.orb(...f, W * 0.7 * on, c);
  }
  /** 추진 강하: 발의 분사구가 땅을 지지고, 불꽃이 사방으로 눕는다 */
  protected do_thrust(_a: ArenaState, s: Sign, x: number, y: number, z: number, t: number, e: number, c: number, real: number): void {
    const R = s.r * this.st.unit, late = s.at - s.born; this.warn(s, x, z, t, late, c, 0x06181a);
    if (e < 0) { const v = C01(t / late); for (const o of [-1, 1]) { const h = mix(26, 1.5, v * v); this.seg(x + o * 1.3 - 6 * (1 - v), y + h + 18 * (1 - v * 0.6), z - 5 * (1 - v), x + o * 1.3, y + h, z, 2.2, c); this.seg(x + o * 1.3 - 3 * (1 - v), y + h + 9, z - 2 * (1 - v), x + o * 1.3, y + h, z, 1, WHITE); } return; }
    this.smash(x, y, z, R, e, c, s.seed, 0xa6a49c); this.lay(this.G.crack, x, z, R * 0.92, R * 0.92, 0.8 * (1 - S(0.5, 0.9, e)), 0x14100e, s.seed); const f = 1 - S(0.1, 0.5, e); for (let i = 0; i < 9; i++) { const w = i / 9 * TAU + s.seed, d = R * (0.24 + 0.52 * out3(e / 0.3)); if (f > 0) this.G.ball.put(x + Math.cos(w) * d, y + 1.3, z + Math.sin(w) * d, 2.2 * f, 1.9 * f, 1, LEAN, 0, w + real, i % 2 ? 0xffc48a : 0x9ff4ea); }
  }
  /** 어깨 미사일: 어깨에서 솟구쳐 휘어 내려와 터진다 */
  protected do_rocket(a: ArenaState, s: Sign, x: number, y: number, z: number, t: number, e: number, c: number, real: number): void {
    const U = this.st.unit, R = s.r * U, late = s.at - s.born; this.warn(s, x, z, t, late, c, 0x1c0e08); const u = unitOf(a, s.uid), sky = !!u && u.skyUntil !== undefined && s.born < u.skyUntil + 0.1 && s.born >= (u.skyFrom ?? 1e9), sd = s.seed % 2 ? 1 : -1, hx = s.from.x * U + sd * 1.6, hz = s.from.y * U + sd * 0.8, hy = this.y(s.from.x, s.from.y) + (sky ? 24 : 8.6);
    if (e < 0) { const at = (v: number): P3 => { const w = v * v * (1.6 - 0.6 * v), top = sky ? 7 : 19; return [mix(hx, x, w) + sd * 3 * Math.sin(PI * v), mix(hy, y + 0.6, v * v) + top * Math.sin(PI * v ** 0.8) * (1 - 0.35 * v), mix(hz, z, w) + 2 * Math.sin(PI * v) * (rnd(s.seed) - 0.5)]; }, v = C01(t / late), p = at(v), q = at(Math.max(0, v - 0.04)), dx = p[0] - q[0], dy = p[1] - q[1], dz = p[2] - q[2], l = Math.hypot(dx, dy, dz) || 1;
      this.point(this.G.missile, ...p, dx, dy || 0.01, dz, 3.1, s.side === 'player' ? WHITE : 0xffb0a0, 1.25); for (let i = 1; i <= 6; i++) { const v0 = v - i * 0.055, w = v0 > 0 ? at(v0) : null; if (w) this.puff(...w, 0.5 + 0.22 * i, 0.62 - 0.08 * i, 0xc9c6c0, i); } this.seg(p[0] - dx / l * 5.5, p[1] - dy / l * 5.5, p[2] - dz / l * 5.5, p[0] - dx / l * 1.2, p[1] - dy / l * 1.2, p[2] - dz / l * 1.2, 1.3, 0xff9a3c); this.orb(p[0] - dx / l * 1.6, p[1] - dy / l * 1.6, p[2] - dz / l * 1.6, 1.1, 0xffc070); if (t < 0.12) this.orb(hx, hy, hz, 2.6 * (1 - t / 0.12), 0xffb060); return; }
    this.boom(x, y, z, R, e, s.seed, real, c);
  }
  /** 불덩이로 터진다: 불꽃 → 그을음 */
  private boom(x: number, y: number, z: number, R: number, t: number, seed: number, real: number, c: number): void {
    if (t > 0.8) return; this.lay(this.G.pool, x, z, R * 0.8, R * 0.8, 0.5 * (1 - S(0.3, 0.8, t)), 0x120c0a, 0, 0.13); const k = 1 - S(0.12, 0.42, t), g = 0.45 + 0.55 * out3(t / 0.22), n = this.lite ? 3 : 5; for (let i = 0; i < n; i++) { const w = i * 2.4 + seed, d = R * 0.34 * g; if (k > 0) this.G.ball.put(x + Math.cos(w) * d, y + 1.6 + 2.4 * rnd(i + seed) * g + 3 * t, z + Math.sin(w) * d, R * 0.4 * g * (0.4 + 0.6 * k), R * 0.36 * g * (0.4 + 0.6 * k), 1, LEAN, 0, w + real * 2, WHITE); this.puff(x + Math.cos(w + 1) * d * 1.3, y + 2 + 6 * t, z + Math.sin(w + 1) * d * 1.3, R * (0.2 + 0.24 * g), 0.55 * S(0.08, 0.22, t) * (1 - S(0.4, 0.8, t)), 0x57504a, i); }
    if (t < 0.34) for (let i = 0; i < 9; i++) { const w = i * 0.7 + seed, sp = R * 2.4 * (0.7 + 0.5 * rnd(i)), u = 12 * rnd(i + 5) + 5, X = x + Math.cos(w) * sp * t, Z = z + Math.sin(w) * sp * t, Y = y + 0.8 + u * t - 26 * t * t; this.seg(X, Y, Z, X + Math.cos(w) * 1.6, Y + 0.6, Z + Math.sin(w) * 1.6, 0.5 * (1 - t / 0.34), i % 3 ? 0xffb050 : c); } const q = R * (0.3 + 0.7 * out3(t / 0.2)); this.lay(this.G.wave, x, z, q, q, 0.7 * (1 - S(0.08, 0.3, t)), 0xffa860); if (t < 0.12) this.orb(x, y + 2, z, R * 0.7 * (1 - t / 0.12), 0xffd090);
  }

  /* ───────────── 카론 ───────────── */
  /** 조종 울림: 커다란 넋의 종이 떨어져 땅에 박히며 울린다. 종소리는 겹겹의 물결로, 넋은 실오라기로 샌다 */
  protected do_toll(_a: ArenaState, s: Sign, x: number, y: number, z: number, t: number, e: number, c: number, real: number): void {
    const R = s.r * this.st.unit, late = s.at - s.born, G = this.G; this.warn(s, x, z, t, late, c, 0x120a22); const v = C01(t / late), gone = S(0.42, 0.85, e), H = R * 0.86, fall = e < 0 ? 34 * (1 - v ** 2.6) : 0, ring = e > 0 ? Math.sin(e * 26) * 0.16 * Math.exp(-e * 3.6) : 0.05 * Math.sin(t * 9), grow = S(0, 0.16, t);
    G.bell.put(x, y + fall - gone * H * 1.05, z, H * grow, H * grow, H * grow, 0, s.seed, ring, s.side === 'player' ? WHITE : 0xff9c90);
    if (e < 0) { for (let i = 0; i < 6; i++) { const w = i / 6 * TAU + t * 2, X = x + Math.cos(w) * H * 0.42, Z = z + Math.sin(w) * H * 0.42; this.seg(X, y + fall + 15 + 5 * rnd(i), Z, X, y + fall + 2, Z, 0.7 * grow, c); } this.orb(x, y + fall + 1, z, 4.5 * grow, c); return; }
    this.smash(x, y, z, R * 0.8, e, c, s.seed, 0x8a8296); this.lay(G.crack, x, z, R * 0.9, R * 0.9, 0.85 * (1 - gone), 0x140c22, s.seed); this.lay(G.crack, x, z, R * 0.86, R * 0.86, 0.9 * (1 - S(0.1, 0.8, e)), c, s.seed, 0.24);
    for (let i = 0; i < 3; i++) { const q = e - i * 0.13; if (q > 0 && q < 0.5) { const r = R * (0.35 + 0.65 * out3(q / 0.5)); this.lay(G.wave, x, z, r, r, 0.95 * (1 - q / 0.5), c, 0, 0.3); this.lay(G.wave, x, z, r * 0.9, r * 0.9, 0.5 * (1 - q / 0.5), 0xe9dcff, 0, 0.32); } }
    for (let i = 0; i < (this.lite ? 5 : 9); i++) { const q = e * 0.9 - 0.04 * i, w = i * 2.4 + s.seed; if (q < 0 || q > 0.8) continue; let p: P3 | null = null; for (let j = 0; j < 5; j++) { const h = q * 15 - j * 1.5, r = R * (0.35 + 0.4 * rnd(i)) + Math.sin(real * 5 + j + i) * 0.7, m: P3 = [x + Math.cos(w + h * 0.06) * r, y + Math.max(0.4, h), z + Math.sin(w + h * 0.06) * r]; if (p && h > 0) this.seg(...m, ...p, (1.3 - j * 0.22) * (1 - q / 0.8), j ? c : 0xe9dcff); p = m; } }
  }
  /** 넋 사슬: 테두리에서 솟은 사슬이 가운데로 조여들고, 걸린 몸을 땅에 묶어 둔다 */
  protected do_chains(a: ArenaState, s: Sign, x: number, y: number, z: number, t: number, e: number, c: number, real: number): void {
    const U = this.st.unit, R = s.r * U, late = s.at - s.born, G = this.G, tint = s.side === 'player' ? WHITE : 0xff9a8c, n = 7; this.warn(s, x, z, t, late, c, 0x120a22); const gone = S(1, 1.3, e);
    this.lay(G.crack, x, z, R * 0.95, R * 0.95, 0.75 * S(0, 0.2, t) * (1 - S(0.6, 1.2, e)), c, s.seed);
    for (let i = 0; i < n; i++) { const w = i / n * TAU + s.seed, X = x + Math.cos(w) * R * 0.94, Z = z + Math.sin(w) * R * 0.94; if (e < 0.14) { const v = S(0.06, 1, t / late), up = Math.sin(PI * v) * 7 + 1.4, r = R * mix(0.94, 0.1, v); this.chain([X, y - 0.4, Z], [x + Math.cos(w + 0.5 * v) * r, y + up * (e < 0 ? 1 : 0.6), z + Math.sin(w + 0.5 * v) * r], -1.6 * Math.sin(PI * v), tint, 1.7); } if (e > -0.1 && e < 0.3) this.puff(X, y + 0.8, Z, 1.8, 0.4 * (1 - S(0, 0.3, e)), 0x6d5a94, i); }
    if (e < 0) { for (let i = 0; i < 8; i++) { const v = fr(t * 2.6 + rnd(i)), w = i / 8 * TAU, r = R * (1 - v); this.seg(x + Math.cos(w) * r, y + 1, z + Math.sin(w) * r, x + Math.cos(w) * r * 0.8, y + 1.2, z + Math.sin(w) * r * 0.8, 0.7 * v, c); } return; }
    if (e < 0.4) this.smash(x, y, z, R * 0.55, e, c, s.seed, 0x7d7490);
    for (const id of s.held) { const u = unitOf(a, id); if (!u || u.hp <= 0 || s.side === 'player' && !seen(a, 'player', u)) continue; const X = u.pos.x * U, Z = u.pos.y * U, Y = this.y(u.pos.x, u.pos.y), pull = S(0, 0.16, e), m = this.lite ? 3 : 4, tug = 0.3 * Math.sin(real * 17 + id); for (let i = 0; i < m; i++) { const w = i / m * TAU + 0.6 + id, d = 5.4 + 2.4 * (1 - pull); this.chain([X + Math.cos(w) * d, Y - 0.6 - 3 * gone, Z + Math.sin(w) * d], [X + Math.cos(w) * 1.3, Y + (3.2 + 1.7 * (i % 2)) * pull * (1 - gone) + tug * 0.3, Z + Math.sin(w) * 1.3], 0.25 + tug, tint, 1.25 * (1 - 0.5 * gone)); if (i % 2) this.lay(G.crack, X + Math.cos(w) * d, Z + Math.sin(w) * d, 1.8, 1.8, 0.8 * (1 - gone), c, i); }
      for (let j = 0; j < 8; j++) { const w = j / 8 * TAU + real * 0.4, q = w + TAU / 8, r = 2; this.chain([X + Math.cos(w) * r, Y + 4.6 + 0.4 * Math.sin(w * 2) - 4 * gone, Z + Math.sin(w) * r], [X + Math.cos(q) * r, Y + 4.6 + 0.4 * Math.sin(q * 2) - 4 * gone, Z + Math.sin(q) * r], 0, tint, 1.35); } }
  }
  /** 잿비: 넋불이 남은 잿덩이가 재를 끌며 떨어져, 잿구름과 꺼져 가는 불씨를 남긴다 */
  protected do_ash(_a: ArenaState, s: Sign, x: number, y: number, z: number, t: number, e: number, c: number, real: number): void {
    const R = s.r * this.st.unit, late = s.at - s.born, G = this.G; this.warn(s, x, z, t, late, c, 0x0e0a14); const lx = 5 + 5 * rnd(s.seed), lz = 4 * (rnd(s.seed + 3) - 0.5);
    if (e < 0) { const v = (t / late) ** 1.5, X = x - lx * (1 - v), Y = y + 1 + 36 * (1 - v), Z = z + lz * (1 - v), q = 1.9 + 0.5 * rnd(s.seed); G.rock.put(X, Y, Z, q, q, q, t * 6, t * 4, s.seed, 0x3a333c); G.ball.put(X, Y + 0.6, Z, 2.4, 2.4, 1, LEAN, 0, real * 3, 0xc8a0ff); this.seg(X - lx * 0.3, Y + 11, Z + lz * 0.3, X, Y, Z, 2.2, c); this.seg(X - lx * 0.16, Y + 6, Z + lz * 0.16, X, Y, Z, 0.9, 0xf0e4ff); for (let i = 1; i < 6; i++) this.puff(X - lx * 0.07 * i, Y + 2.6 * i, Z + lz * 0.07 * i, 0.9 + 0.35 * i, 0.62 - 0.09 * i, ASH, i); return; }
    this.lay(G.pool, x, z, R * 0.9, R * 0.9, 0.6 * (1 - S(0.6, 1.3, e)), 0x18131c, 0, 0.13); this.lay(G.crack, x, z, R * 0.86, R * 0.86, 0.9 * (1 - S(0.2, 1.2, e)), c, s.seed); this.smash(x, y, z, R * 0.92, e, c, s.seed, 0x77707c, 0x3d3640);
    for (let i = 0; i < (this.lite ? 3 : 5); i++) { const w = i * 2.4 + s.seed, d = R * 0.6 * rnd(i + 3), k = (1 - S(0.3, 1.1, e)) * S(0, 0.1, e); if (k > 0) G.fire.put(x + Math.cos(w) * d, y + 0.1, z + Math.sin(w) * d, 1.7 * k, 2.6 * k, 1, LEAN * 0.4, 0, 0, 0xc09aff); } for (let i = 0; i < 6; i++) { const v = fr(real * 0.5 + rnd(i + s.seed)), w = i * 1.9; this.puff(x + Math.cos(w) * R * 0.6 + Math.sin(real + i), y + 9 * (1 - v), z + Math.sin(w) * R * 0.5, 0.35, 0.8 * (1 - S(0.7, 1.3, e)), 0x9a929e); }
  }

  /* ───────────── 벨로 ───────────── */
  /** 돌진 내려찍기: 대검이 땅을 가르고, 갈라진 금으로 쇳물이 솟는다 */
  protected do_slam(_a: ArenaState, s: Sign, x: number, y: number, z: number, t: number, e: number, c: number): void {
    const R = s.r * this.st.unit, late = s.at - s.born, G = this.G; this.warn(s, x, z, t, late, c, 0x1c0a04); if (e < 0) { const v = C01(t / late); this.lay(G.crack, x, z, R * 0.7 * v, R * 0.7 * v, 0.5 * v, c, s.seed); return; }
    const hot = 1 - S(0.15, 0.95, e), g = out3(e / 0.14); this.lay(G.crack, x, z, R * 0.98 * g, R * 0.98 * g, 0.9 * (1 - S(0.7, 1.1, e)), 0x180c08, s.seed); this.lay(G.crack, x, z, R * 0.95 * g, R * 0.95 * g, hot, c, s.seed, 0.24); this.lay(G.crack, x, z, R * 0.6 * g, R * 0.6 * g, hot * 0.9, 0xffe0a0, s.seed, 0.28); this.smash(x, y, z, R, e, c, s.seed, 0x8d7260, 0x54382c);
    const f = S(0, 0.08, e) * (1 - S(0.2, 0.75, e)), n = this.lite ? 7 : 12; if (f > 0) for (let i = 0; i < n; i++) { const w = i / n * TAU + rnd(i + s.seed), d = R * (0.3 + 0.55 * rnd(i + 5)) * g, h = (3.6 + 3.4 * rnd(i + 2)) * f; G.fire.put(x + Math.cos(w) * d, y + 0.05, z + Math.sin(w) * d, h * 0.6, h, 1, LEAN * 0.4, 0, 0.3 * Math.cos(w), WHITE); }
  }
  /** 열파 검기: 달군 칼날 하나가 땅을 지지며 나아간다. 날의 폭이 판정 폭이다 */
  protected do_emberwave(_a: ArenaState, s: Sign, _x: number, _y: number, _z: number, t: number, e: number, c: number, real: number): void {
    const U = this.st.unit, dur = s.at - s.born, v = C01(t / dur), W = s.r * U / 2, G = this.G, p = this.spot(s.pos, s.dir, 14 + (s.len - 14) * v, 0, 2.6), k = 1 - S(0, 0.16, e), cool = 1 - S(0.1, 0.8, e);
    this.lay(G.lane, s.pos.x * U, s.pos.y * U, s.len * U * v, W * 2, 0.85 * cool, 0x1c0c06, -s.dir, 0.14); this.road(s, s.pos.x * U, s.pos.y * U, s.len * U * v, W * 2, 0.8 * cool * cool, c, -s.dir);
    if (k > 0.02) { const q = W * (1 + 0.04 * Math.sin(real * 40)); this.rollput(G.edge, ...p, q * 1.15, k, q, s.dir, 0.24, c); this.rollput(G.edge, p[0], p[1] + 1.5, p[2], q * 1.0, 0.7 * k, q * 0.82, s.dir, 0.5, c); this.orb(...p, W * 0.75 * k, c); }
    const n = this.lite ? 8 : 15; for (let i = 0; i < n; i++) { const m = (i + 0.5) / n; if (m > v) continue; const age = t - m * dur, f = S(0, 0.08, age) * (1 - S(0.2, 0.75, age)), q = this.spot(s.pos, s.dir, s.len * m, (rnd(i + s.seed) - 0.5) * s.r * 0.8, 0.05), h = (2.6 + 2.8 * rnd(i)) * f; G.fire.put(q[0], q[1], q[2], h * 0.62, h, 1, LEAN * 0.4, 0, 0, WHITE); } 
    if (k > 0.02) for (let i = 0; i < 10; i++) { const o = (rnd(i) * 2 - 1) * s.r / 2, b = fr(real * 4 + rnd(i + 4)), q = this.spot(s.pos, s.dir, s.len * v - 20 - 55 * b, o, 1 + 4 * b * rnd(i + 2)), r = this.spot(s.pos, s.dir, s.len * v - 2 - 45 * b, o, 1 + 3.4 * b * rnd(i + 2)); this.seg(...q, ...r, 0.55 * (1 - b) * k, i % 3 ? c : 0xffe8b0); }
  }
  /** 땅과 나란한 날을 나아가는 쪽으로 돌리고, 옆으로 roll 만큼 기울인다 */
  private rollput(G: Crowd, x: number, y: number, z: number, sx: number, k: number, sz: number, dir: number, roll: number, c: number): void { X1.makeRotationY(-dir); X1.multiply(M2.makeRotationX(roll)); E1.setFromRotationMatrix(X1); G.put(x, y, z, sx, sx * Math.max(0.01, k), sz, E1.x, E1.y, E1.z, c); }

  /* ───────────── 이온 ───────────── */
  /** 위상 베기: 공간이 한 줄로 찢겨 어두운 틈이 벌어지고, 어긋난 유리 조각이 다시 맞물린다 */
  protected do_rift(_a: ArenaState, s: Sign, _x: number, _y: number, _z: number, t: number, e: number, c: number): void {
    const U = this.st.unit, dur = s.at - s.born, v = out3(t / dur), G = this.G, shut = S(0.2, 0.6, e), open = S(0, 0.1, t) * (1 - shut), far = s.len * v; this.lay(G.lane, s.pos.x * U, s.pos.y * U, far * U, s.r * U, 0.72 * open, 0x050a1c, -s.dir, 0.15); this.road(s, s.pos.x * U, s.pos.y * U, far * U, s.r * U, 0.75 * open, c, -s.dir);
    const a0 = this.spot(s.pos, s.dir, 6, 0, 4.4), b0 = this.spot(s.pos, s.dir, far, 0, 4.4), w = 3.6 * open; this.seg(...a0, ...b0, w * 1.5, c); this.strip(G.line, ...a0, ...b0, w * 1.05, 1, 0x040818); this.strip(G.line, ...a0, ...b0, w * 1.05, 1, 0x040818); const flash = 1 - S(0, 0.22, t); if (flash > 0) this.glint(a0, b0, 3 * flash, c); if (shut > 0 && shut < 1) this.glint(a0, b0, 1.1 * Math.sin(PI * shut), c);
    for (let i = 0; i < 6; i++) { const m = (i + 0.4) / 6; if (m > v) continue; const o = (i % 2 ? 1 : -1) * s.r * 0.3, q = this.spot(s.pos, s.dir, s.len * m - 26, -o * 1.35, 1.2 + 7 * rnd(i)), r = this.spot(s.pos, s.dir, s.len * m + 30, o * 1.35, 8.4 - 7 * rnd(i)), k = 1 - S(0.05, 0.35, t - m * dur); if (k > 0) this.glint(q, r, 1.1 * k, c); }
    const n = this.lite ? 9 : 16; for (let i = 0; i < n; i++) { const m = (i + 0.5) / n; if (m > v) continue; const age = t - m * dur * 0.7, sd = i % 2 ? 1 : -1, off = sd * s.r * (0.2 + 0.26 * rnd(i + s.seed)) * out3(age / 0.18) * (1 - shut), h = (2.4 + 3 * rnd(i + 3)) * (1 - 0.55 * shut), k = S(0, 0.07, age) * (1 - S(0.35, 0.7, e)), q = this.spot(s.pos, s.dir, s.len * m, off, 1.5 + 3.4 * rnd(i + 7)); G.pane.put(q[0], q[1], q[2], h * 0.66 * k, h * k, 1, 0.3 * sd * (1 - shut), -s.dir + 0.5 * (rnd(i) - 0.5), 0.6 * (rnd(i + 2) - 0.5), i % 3 ? c : 0xd8f8ff); }
  }
  /** 위상 돌진: 지나온 길에 어긋난 잔상이 차례로 서고, 그 사이로 벤 자국이 스친다 */
  protected do_phase(_a: ArenaState, s: Sign, _x: number, _y: number, _z: number, t: number, _e: number, c: number): void {
    const U = this.st.unit, dx = s.to.x - s.from.x, dy = s.to.y - s.from.y, L = Math.hypot(dx, dy), G = this.G; if (L < 8) return; const dir = Math.atan2(dy, dx), k = 1 - S(0.25, 0.75, t), n = 7; this.lay(G.lane, s.from.x * U, s.from.y * U, L * U, s.r * U, 0.7 * k, 0x050a1c, -dir, 0.15); this.road(s, s.from.x * U, s.from.y * U, L * U, s.r * U, 0.8 * k, c, -dir);
    for (let i = 0; i < n; i++) { const m = i / (n - 1), age = t - m * 0.14, q = S(0, 0.05, age) * (1 - S(0.12, 0.42, age)), p = this.spot(s.from, dir, L * m, 0, 0.3), o = (i % 2 ? 1 : -1); if (q > 0.02) { G.pane.put(p[0], p[1], p[2], 4.2 * q, 9.6, 1, 0, -dir + 0.35 * o, 0.1 * o, i % 2 ? c : 0xd8f8ff); } const f = 1 - S(0.03, 0.34, age); if (age > 0 && f > 0) { const g = this.spot(s.from, dir, L * m - 30, -o * s.r * 0.5, 2 + 5 * rnd(i)), h = this.spot(s.from, dir, L * m + 26, o * s.r * 0.5, 7.5 - 5 * rnd(i)); this.glint(g, h, 1.4 * f, c); } }
    const p = this.spot(s.from, dir, 0, 0, 5), q = this.spot(s.from, dir, L, 0, 5), f = 1 - S(0.05, 0.3, t); if (f > 0) this.glint(p, q, 2.2 * f, c); this.orb(...q, 6 * f, c);
  }
  protected do_fold0(): void { /* 접히는 순간은 펴지는 쪽(do_fold)이 한꺼번에 그린다 */ }
  /** 공간 표식: 유리벽 열둘이 테두리에서 솟아 안으로 접히고, 펴지며 바깥을 벤다 */
  protected do_fold(_a: ArenaState, s: Sign, x: number, y: number, z: number, t: number, e: number, c: number, real: number): void {
    const R = s.r * this.st.unit, G = this.G, n = this.lite ? 8 : 12, shut = S(0.05, 0.35, t), open = e < 0 ? 0 : out3(e / 0.22), k = S(0, 0.12, t) * (1 - S(0.25, 0.6, e)); this.lay(G.pool, x, z, R, R, 0.6 * k, 0x050a1c, 0, 0.12); this.rim(s, x, z, s.r, k, c);
    const r = e < 0 ? R * mix(1, 0.42, shut) : R * mix(0.42, 1, open), spin = e < 0 ? 0.9 * shut + 0.14 * Math.max(0, t - 0.35) : 1.05 - 1.2 * open, H = 9.5 * (e < 0 ? S(0, 0.16, t) : 1 - 0.75 * open); for (let i = 0; i < n; i++) { const w = i / n * TAU + spin, tilt = e < 0 ? 0.55 * shut : 0.55 - 1.3 * open; X1.makeRotationY(PI / 2 - w); X1.multiply(M2.makeRotationX(-tilt)); E1.setFromRotationMatrix(X1); G.pane.put(x + Math.cos(w) * r, y + 0.2, z + Math.sin(w) * r, r * 0.54 * k, H * k, 1, E1.x, E1.y, E1.z, i % 3 ? c : 0xd8f8ff); }
    for (let i = 0; i < 3; i++) { const q = r * (0.35 + 0.3 * i); this.lay(G.rim, x, z, q, q, 0.55 * k, c, i, 0.2); } if (t > 0.3 && t < 0.52) { const f = 1 - Math.abs(t - 0.38) / 0.14; if (f > 0) { this.orb(x, y + 4, z, 8 * f, c); for (let i = 0; i < 6; i++) { const w = i * 1.05; this.glint([x + Math.cos(w) * R * 0.9, y + 1.5, z + Math.sin(w) * R * 0.9], [x, y + 5, z], 0.9 * f, c); } } }
    if (e >= 0 && e < 0.4) { const f = 1 - e / 0.4; for (let i = 0; i < 9; i++) { const w = i / 9 * TAU + s.seed, a = R * out3(e / 0.18); this.glint([x + Math.cos(w) * a * 0.35, y + 2 + 4 * rnd(i), z + Math.sin(w) * a * 0.35], [x + Math.cos(w + 0.35) * a, y + 1 + 6 * rnd(i + 3), z + Math.sin(w + 0.35) * a], 1.5 * f, c); } this.lay(G.wave, x, z, R * out3(e / 0.2), R * out3(e / 0.2), 0.9 * f, c); this.orb(x, y + 4, z, R * 0.7 * f * f, c); } else if (e < 0 && t > 0.4) this.orb(x, y + 4, z, 2.6 + 0.6 * Math.sin(real * 22), c);
  }

  /* ───────────── 자르칸 ───────────── */
  /** 장풍: 커다란 기의 손바닥이 공기를 밀어붙이며 나아간다 */
  protected do_palm(_a: ArenaState, s: Sign, _x: number, _y: number, _z: number, t: number, e: number, c: number, real: number): void {
    const U = this.st.unit, dur = s.at - s.born, v = C01(t / dur), W = s.r * U, G = this.G, k = S(0, 0.06, t) * (1 - S(0.0, 0.28, e)), p = (o: number, d = 0): P3 => this.spot(s.pos, s.dir, 24 + (s.len - 24) * v + 14 * out3(e / 0.28) - d, o * s.r * 0.25, 4.2), grow = (0.62 + 0.38 * S(0, 0.6, v)), yaw = -Math.atan2(Math.sin(s.dir) + 1.5, Math.cos(s.dir)); this.road(s, s.pos.x * U, s.pos.y * U, s.len * U * v, W, 0.4 * k, c, -s.dir);
    if (k > 0.02) for (const [d, z, f, col] of [[44, 0.86, 0.45, c], [22, 0.94, 0.6, c], [0, 1.1, 1, 0x3a0208], [-1, 1, 1, c], [-3, 0.8, 0.9, 0xff8c78], [-4, 0.5, 0.8, 0xffe6d8]] as const) { if (24 + (s.len - 24) * v < d) continue; const q = p(0, d), h = W * 0.8 * grow * z; G.palm.put(q[0], q[1] - 0.6 + W * 0.06 * (1 - z), q[2] + 0.02 * -d, h, h * k * f, h * k * f, 0, yaw, 0, col); } // 앞선 손바닥 하나에 두 겹의 잔상
    const n = this.lite ? 8 : 14; for (let i = 0; i < n; i++) { const o = (rnd(i) - 0.5) * s.r, d = 30 + 110 * rnd(i + 5), h = 1 + 8 * rnd(i + 8), a0 = 24 + (s.len - 24) * v; if (a0 < d) continue; this.seg(...this.spot(s.pos, s.dir, a0 - d, o, h), ...this.spot(s.pos, s.dir, a0 - d + 60, o, h), 0.6 * k, i % 3 ? c : WHITE); } for (let i = 0; i < 8; i++) { const m = (i + 0.5) / 8; if (m > v) continue; const age = t - m * dur, sd = i % 2 ? 1 : -1, q = this.spot(s.pos, s.dir, s.len * m, sd * s.r * (0.3 + 0.25 * out3(age / 0.5)), 0.8 + 3 * age); this.puff(...q, 2 + 3 * age, 0.5 * (1 - S(0.15, 0.6, age)), DUST, i + real); }
  }
  /** 잡아 던지기: 메어친 궤적이 등 뒤로 활처럼 휘고, 떨어진 자리가 움푹 갈라진다 */
  protected do_throw(a: ArenaState, s: Sign, _x: number, _y: number, _z: number, t: number, _e: number, c: number): void {
    const U = this.st.unit, dx = s.pos.x - s.from.x, dy = s.pos.y - s.from.y, L = Math.hypot(dx, dy), dash = 1 - S(0.08, 0.4, t), dir = Math.atan2(dy, dx); if (L > 10 && dash > 0) for (let i = 0; i < 6; i++) { const o = (i - 2.5) * 7, h = 1.5 + i * 1.5; this.seg(...this.spot(s.from, dir, L * 0.9 * S(0, 0.5, t), o, h), ...this.spot(s.from, dir, L, o * 0.4, h), 1.1 * dash, i % 2 ? c : 0xffc8c0); }
    const u = s.held.length ? unitOf(a, s.held[0]) : null; if (!u) return; const land = u.leapFrom && Math.abs((u.leapAt ?? 0) - s.born) < 0.01 ? { ...u.pos } : null; if (land && t < 0.4) s.to2 = land; const q = s.to2 ?? u.pos, x = q.x * U, z = q.y * U, y = this.y(q.x, q.y), fly = 0.34, v = C01(t / fly), R = 7;
    const A: P3 = [s.to.x * U, this.y(s.to.x, s.to.y) + 5, s.to.y * U], at = (g: number): P3 => [mix(A[0], x, g), mix(A[1], y + 1.5, g) + 11 * Math.sin(PI * g), mix(A[2], z, g)]; const f = 1 - S(0, 0.4, t - fly); if (f > 0) { let p: P3 | null = null; for (let i = 0; i <= 12; i++) { const g = i / 12 * v, m = at(g); if (p) for (const o of [0, 1.7]) this.seg(p[0], p[1] - o, p[2], m[0], m[1] - o, m[2], (o ? 0.8 : 2) * f * (0.3 + 0.7 * i / 12), o ? 0xffc8c0 : c); p = m; } }
    const e = t - fly + 0.05; if (e > 0) { this.smash(x, y, z, R, e, c, s.seed, 0x94765e); const g = out3(e / 0.1), k = 1 - S(0.6, 1, e); this.lay(this.G.pool, x, z, R * 0.75, R * 0.75, 0.55 * k, 0x140a08, 0, 0.13); this.lay(this.G.crack, x, z, R * 1.1 * g, R * 1.1 * g, 0.95 * k, 0x140a08, s.seed); this.lay(this.G.crack, x, z, R * 0.8 * g, R * 0.8 * g, 0.7 * (1 - S(0.05, 0.5, e)), c, s.seed, 0.24); }
  }

  /* ───────────── 케일 · 스카디 ───────────── */
  /** 서리 휩쓸기: 창끝이 한 바퀴 돌며 서리를 뿌리고, 닿은 테두리를 따라 얼음이 솟는다 */
  protected do_sweep(_a: ArenaState, s: Sign, x: number, y: number, z: number, t: number, e: number, c: number, real: number): void {
    const R = s.r * this.st.unit, late = s.at - s.born, G = this.G, v = S(0, 1, t / late), k = S(0, 0.1, t) * (1 - S(0.7, 1.1, e)), spin = s.dir - 2.2 + v * TAU * 1.05; this.lay(G.pool, x, z, R, R, 0.5 * k * (0.4 + 0.6 * v), 0xa8d8f8, 0, 0.12); this.rim(s, x, z, s.r, k, c);
    if (e < 0.18) { const f = 1 - S(0, 0.18, e), n = 16; for (let i = 0; i < n; i++) { const g = spin - i * 0.11, q = 1 - i / n, r0 = R * 0.5, r1 = R * 0.97; this.seg(x + Math.cos(g) * r0, y + 3.4, z + Math.sin(g) * r0, x + Math.cos(g - 0.12) * r1, y + 2.6, z + Math.sin(g - 0.12) * r1, 2.6 * q * f, i ? c : WHITE); if (i % 3 === 0) this.puff(x + Math.cos(g) * R * 0.86, y + 1.6, z + Math.sin(g) * R * 0.86, 2.4, 0.6 * q * f, 0xe6f3fb, i + real); } let p: P3 | null = null; for (let i = 0; i <= 14; i++) { const g = spin - i * 0.12, m: P3 = [x + Math.cos(g) * R * 0.96, y + 2.7, z + Math.sin(g) * R * 0.96]; if (p) this.glint(m, p, 1.5 * f * (1 - i / 15), c); p = m; } }
    const n = this.lite ? 16 : 28; for (let i = 0; i < n; i++) { const w = i / n * TAU + 0.12 * rnd(i), r = R * (i % 2 ? 0.86 + 0.08 * rnd(i) : 0.56 + 0.16 * rnd(i)), lag = 0.05 * rnd(i + 4), up = S(0, 0.11, e - lag + (e < 0 ? 0 : 0.02)), h = (i % 2 ? 4.6 : 3) * (0.75 + 0.6 * rnd(i + 2)); if (e >= 0) this.frost(x + Math.cos(w) * r, y, z + Math.sin(w) * r, Math.cos(w) * 0.6, Math.sin(w) * 0.6, h, up * (1 - S(0.65, 1.1, e + lag)), s.side !== 'player'); }
    if (e >= 0) this.smash(x, y, z, R, e, c, s.seed, 0xdcebf5, 0xa8d4f0);
  }
  /** 빙창 돌격: 내달린 길이 얼어붙고, 길 양옆으로 얼음이 창끝처럼 앞으로 눕는다 */
  protected do_charge(_a: ArenaState, s: Sign, _x: number, _y: number, _z: number, t: number, _e: number, c: number): void { this.trackway(s, t, c, this.lite ? 12 : 20, 4.4, 1); }
  /** 추격 명령: 미끄러져 나간 자리에 날의 자국 두 줄과 눈보라 */
  protected do_skid(_a: ArenaState, s: Sign, _x: number, _y: number, _z: number, t: number, _e: number, c: number, real: number): void {
    const U = this.st.unit, dir = Math.atan2(s.to.y - s.from.y, s.to.x - s.from.x), L = Math.hypot(s.to.x - s.from.x, s.to.y - s.from.y); if (L < 8) return; this.trackway({ ...s, r: 34 }, t, c, this.lite ? 6 : 10, 1.8, 0.6); const k = 1 - S(0.5, 1.2, t), v = out3(t / 0.3); for (const o of [-5, 5]) { const p = this.spot(s.from, dir, 0, o, 0.35), q = this.spot(s.from, dir, L * v, o, 0.35); this.seg(...p, ...q, 0.75 * k, WHITE); }
    for (let i = 0; i < (this.lite ? 8 : 14); i++) { const m = rnd(i), age = t - m * 0.25; if (age < 0) continue; const sd = i % 2 ? 1 : -1, p = this.spot(s.from, dir, L * m, sd * (6 + 26 * out3(age / 0.6)), 0.6 + 6 * age - 6 * age * age); this.puff(...p, 1.4 + 2.6 * age, 0.7 * (1 - S(0.2, 0.8, age)), 0xeef7ff, i + real); } void U;
  }
  private trackway(s: Sign, t: number, c: number, n: number, tall: number, kg: number): void {
    const U = this.st.unit, dx = s.to.x - s.from.x, dy = s.to.y - s.from.y, L = Math.hypot(dx, dy); if (L < 8) return; const dir = Math.atan2(dy, dx), v = out3(t / 0.26), k = 1 - S(0.7, 1.2, t), foe = s.side !== 'player'; this.lay(this.G.lane, s.from.x * U, s.from.y * U, L * U * v, s.r * U, 0.75 * k * kg, 0xc4e6fa, -dir, 0.15); this.road(s, s.from.x * U, s.from.y * U, L * U * v, s.r * U, 0.8 * k, c, -dir);
    for (let i = 0; i < n; i++) { const m = (i + 0.5) / n, sd = i % 2 ? 1 : -1, age = t - m * 0.2, p = this.spot(s.from, dir, L * m, sd * s.r * (0.36 + 0.1 * rnd(i)), 0), a = dir + sd * 0.7; this.frost(p[0], p[1], p[2], Math.cos(a) * 0.95, Math.sin(a) * 0.95, tall * (0.7 + 0.6 * rnd(i + 3)), S(0, 0.12, age) * (1 - S(0.65, 1.1, t + 0.1 * rnd(i))), foe); if (age > 0 && age < 0.5 && i % 2) this.puff(p[0], p[1] + 1 + 3 * age, p[2], 1.6 + 3 * age, 0.55 * (1 - age / 0.5), 0xe8f4fc, i); }
    const f = 1 - S(0.12, 0.4, t); if (f > 0) { this.glint(this.spot(s.from, dir, L * 0.2 * v, 0, 4.5), this.spot(s.from, dir, L * v + 12, 0, 4.5), 2.2 * f * kg, c); this.orb(...this.spot(s.from, dir, L * v, 0, 4), 5 * f * kg, c); }
  }
  /** 결빙탄 일제 사격: 얼음 화살이 줄지어 날고, 지나간 바닥이 하얗게 얼어붙는다 */
  protected do_volley(_a: ArenaState, s: Sign, _x: number, _y: number, _z: number, t: number, e: number, c: number): void {
    const U = this.st.unit, dur = s.at - s.born, v = C01(t / dur), G = this.G, foe = s.side !== 'player', k = 1 - S(0.5, 1.1, e); this.lay(G.lane, s.pos.x * U, s.pos.y * U, s.len * U * v, s.r * U, 0.72 * k, 0xc4e6fa, -s.dir, 0.15); this.road(s, s.pos.x * U, s.pos.y * U, s.len * U * v, s.r * U, 0.7 * k, c, -s.dir);
    const n = this.lite ? 9 : 15; for (let i = 0; i < n; i++) { const row = i % 5, d = 12 + (s.len - 6) * (t / dur) - Math.floor(i / 5) * 46 - 16 * rnd(i), o = (row - 2) / 2 * s.r * 0.42 * S(0, 90, d), h = 4.8 - 0.8 * Math.abs(row - 2) + 0.8 * rnd(i + 5); if (d < 8 || d > s.len) continue; const p = this.spot(s.pos, s.dir, d, o, h), C = Math.cos(s.dir), N = Math.sin(s.dir); this.stand(G.ice, p[0] - C * 2, p[1], p[2] - N * 2, C, 0, N, 3.4, 5, foe ? 0xffdcd4 : WHITE); this.seg(...this.spot(s.pos, s.dir, Math.max(4, d - 74), o * 0.9, h), ...this.spot(s.pos, s.dir, d, o, h), 1.1, c); this.seg(...this.spot(s.pos, s.dir, Math.max(4, d - 40), o * 0.95, h), ...this.spot(s.pos, s.dir, d, o, h), 0.45, WHITE); }
    const m = this.lite ? 10 : 18; for (let i = 0; i < m; i++) { const w = (i + 0.5) / m; if (w > v) continue; const age = t - w * dur, p = this.spot(s.pos, s.dir, s.len * w, (rnd(i + s.seed) - 0.5) * s.r * 0.9, 0); this.frost(p[0], p[1], p[2], (rnd(i) - 0.5) * 0.8 + Math.cos(s.dir) * 0.4, (rnd(i + 1) - 0.5) * 0.8 + Math.sin(s.dir) * 0.4, 1.8 + 1.8 * rnd(i + 4), S(0, 0.12, age) * (1 - S(0.6, 1.05, e + 0.1 * rnd(i))), foe); if (age < 0.6) this.puff(p[0], p[1] + 1 + 2 * age, p[2], 1.8 + 3.4 * age, 0.5 * (1 - age / 0.6), 0xe8f4fc, i); }
  }

  /* ───────────── 세실리아 ───────────── */
  /** 빛 모으기: 방패에 모인 빛이 프리즘을 지나 일곱 갈래로 갈라져 뻗는다 */
  protected do_prism(_a: ArenaState, s: Sign, _x: number, _y: number, _z: number, t: number, e: number, c: number, real: number): void {
    const U = this.st.unit, W = s.r * U, G = this.G, v = out3(t / 0.12), k = S(0, 0.04, t) * (1 - S(0.12, 0.55, e)), H = 5, p = this.spot(s.pos, s.dir, 14, 0, H), far = s.len * v; if (k < 0.02) return; this.road(s, s.pos.x * U, s.pos.y * U, far * U, W, 0.7 * k, 0xfff2cc, -s.dir);
    this.strip(G.ray, ...p, ...this.spot(s.pos, s.dir, far, 0, H - 1), W * 0.62 * (0.4 + 0.6 * k), k, 0xffe9b0); const own = [0xff5a6a, 0xffa03c, 0xffe24a, 0x4fe08a, 0x40b8ff, 0x8a6cff]; own.forEach((q, i) => { const o = (i - 2.5) / 2.5 * s.r * 0.47, a = this.spot(s.pos, s.dir, 16, o * 0.12, H), b = this.spot(s.pos, s.dir, far, o, H - 1.4); this.strip(G.ray, ...a, ...b, 1.15 * (0.5 + 0.5 * k), 0.9 * k, q); });
    G.pane.put(p[0], p[1] - 3.4, p[2], 5 * k, 6.8 * k, 1, 0, PI / 2 - s.dir, 0, c); this.orb(...p, 6 * k, c); this.orb(...p, 3 * k, WHITE); for (let i = 0; i < 10; i++) { const m = rnd(i + s.seed), q = this.spot(s.pos, s.dir, far * m, (rnd(i + 3) - 0.5) * s.r, 1 + 6 * rnd(i + 6)), g = 1.3 * k * Math.abs(Math.sin(real * 14 + i)); this.seg(q[0] - g, q[1], q[2], q[0] + g, q[1], q[2], 0.35 * k, WHITE); this.seg(q[0], q[1] - g, q[2], q[0], q[1] + g, q[2], 0.35 * k, WHITE); }
  }

  /* ───────────── 엑스마키나 ───────────── */
  /** 판결: 하늘에서 황금 칼 한 자루가 내리꽂혀 땅에 서 있다가, 빛으로 흩어진다 */
  protected do_verdict(_a: ArenaState, s: Sign, x: number, y: number, z: number, t: number, e: number, c: number): void {
    const R = s.r * this.st.unit, late = s.at - s.born, G = this.G; this.warn(s, x, z, t, late, c, 0x1c1404); const v = C01(t / late), k = 1 - S(0.5, 0.9, e), h = e < 0 ? 44 * (1 - v ** 2.4) : 0, L = 17; if (k > 0.02) { G.sword.put(x, y - 1.4 + h, z, L * 1.15 * k, L, L * 1.15 * k, 0, 0.35, 0, s.side === 'player' ? WHITE : 0xffb0a0); if (e < 0) { this.seg(x, y + h + 40, z, x, y + h + 8, z, 3.4, c); this.seg(x, y + h + 30, z, x, y + h + 6, z, 1.3, WHITE); } }
    if (e < 0) { this.strip(G.ray, x, y + 46, z, x, y + 0.2, z, R * 0.5 * v, 0.34 * v, c); return; } this.smash(x, y, z, R, e, c, s.seed, 0xcbb890, 0x9a8258); this.lay(G.crack, x, z, R * 0.96, R * 0.96, 0.85 * k, 0x201404, s.seed); this.lay(G.crack, x, z, R * 0.92, R * 0.92, 0.95 * (1 - S(0.1, 0.8, e)), c, s.seed, 0.24); const f = 1 - S(0.04, 0.34, e); if (f > 0) this.strip(G.ray, x, y + 46, z, x, y, z, R * 1.1 * f, f, c);
    for (let i = 0; i < 4; i++) { const w = i * PI / 2 + 0.35, q = 1 - S(0.2, 0.7, e); this.seg(x, y + 0.7, z, x + Math.cos(w) * R * out3(e / 0.15), y + 0.7, z + Math.sin(w) * R * out3(e / 0.15), 1.5 * q, i % 2 ? c : 0xffe9b0); } for (let i = 0; i < 9; i++) { const q = C01((e - 0.4) / 0.5), w = i * 2.4; if (q > 0 && q < 1) this.seg(x + Math.cos(w) * 1.4, y + 2 + i * 1.5 + 6 * q, z + Math.sin(w) * 1.4, x + Math.cos(w) * 1.8, y + 3.6 + i * 1.5 + 8 * q, z + Math.sin(w) * 1.8, 0.7 * (1 - q), 0xffe9b0); }
  }
  /** 성역: 판정 반지름의 둥근 빛 울타리가 서고, 안쪽 바닥에 겹테가 돈다 */
  protected do_sanctum(_a: ArenaState, s: Sign, x: number, y: number, z: number, t: number, _e: number, c: number, real: number): void {
    const R = s.r * this.st.unit, G = this.G, v = out3(t / 0.35), k = 1 - S(0.7, 1.4, t), r = R * v; this.lay(G.pool, x, z, r, r, 0.3 * k, 0xffe0a0, 0, 0.12); this.rim(s, x, z, s.r * v, k, c); for (const q of [0.72, 0.68, 0.36]) this.lay(G.rim, x, z, r * q, r * q, 0.65 * k, c); const n = this.lite ? 10 : 16;
    for (let i = 0; i < n; i++) { const w = i / n * TAU + real * 0.12, X = x + Math.cos(w) * r, Z = z + Math.sin(w) * r, h = (i % 2 ? 6 : 10) * Math.sin(PI * C01(t / 1.4)) ** 0.6; this.strip(G.ray, X, y + 0.2, Z, X, y + h, Z, i % 2 ? 0.8 : 1.4, 0.85 * k, c); this.seg(x + Math.cos(w) * r * 0.4, y + 0.5, z + Math.sin(w) * r * 0.4, x + Math.cos(w) * r * 0.66, y + 0.5, z + Math.sin(w) * r * 0.66, 0.5 * k, c); } for (let i = 0; i < 12; i++) { const q = fr(t * 0.9 + rnd(i)), w = i * 2.4, d = R * 0.75 * rnd(i + 2); this.seg(x + Math.cos(w) * d, y + 10 * q, z + Math.sin(w) * d, x + Math.cos(w) * d, y + 10 * q + 1.6, z + Math.sin(w) * d, 0.5 * Math.sin(PI * q) * k, 0xfff0c0); }
  }
  /** 강림: 내려앉을 자리에 볕이 들고, 빛의 깃이 퍼지며 땅이 울린다 */
  protected do_descent(_a: ArenaState, s: Sign, x: number, y: number, z: number, t: number, e: number, c: number): void {
    const R = s.r * this.st.unit, late = s.at - s.born, G = this.G; this.warn(s, x, z, t, late, c, 0x1c1404); const v = C01(t / late); if (e < 0) { this.strip(G.ray, x, y + 48, z, x, y + 0.2, z, R * 0.7 * v, 0.42 * v, c); return; }
    this.smash(x, y, z, R, e, c, s.seed, 0xcbb890, 0x9a8258); this.lay(G.crack, x, z, R * 0.95, R * 0.95, 0.9 * (1 - S(0.4, 1, e)), 0x201404, s.seed); this.lay(G.crack, x, z, R * 0.9, R * 0.9, 1 - S(0.1, 0.8, e), c, s.seed, 0.24); const f = 1 - S(0.05, 0.45, e); if (f > 0) this.strip(G.ray, x, y + 48, z, x, y, z, R * 0.8 * f, 0.9 * f, c);
    for (const sd of [-1, 1]) for (let i = 0; i < 7; i++) { const w = -PI / 2 + sd * (0.5 + i * 0.2), q = out3(e / 0.2), k = 1 - S(0.3, 0.8, e), l = (12 - i) * q; this.glint([x + Math.cos(w) * 2.4, y + 4.5 - Math.sin(w) * 2, z - 1], [x + Math.cos(w) * l, y + 4.5 - Math.sin(w) * l, z - 1], 1.5 * k, c); } // 등 뒤로 펼쳐지는 깃
  }

  /* ───────────── 테레스 ───────────── */
  /** 뼈 산탄: 뼈 조각이 부채꼴 끝까지 튀어 나가 땅에 박힌다 */
  protected do_scatter(_a: ArenaState, s: Sign, _x: number, _y: number, _z: number, t: number, _e: number, c: number): void {
    const U = this.st.unit, G = this.G, half = s.r * PI / 180, L = s.len, k = 1 - S(0.3, 0.7, t), v = out3(t / 0.16); this.lay(G.fan, s.pos.x * U, s.pos.y * U, L * U * v, L * U * v, 0.7 * k, s.side === 'player' ? c : FOE, -s.dir, 0.2); const n = this.lite ? 15 : 26; for (let i = 0; i < n; i++) { const w = s.dir + ((i + 0.5) / n * 2 - 1) * half * 0.96, far = L * (0.62 + 0.38 * rnd(i + s.seed)), q = C01(t / (0.14 + 0.08 * rnd(i + 2))), d = 14 + (far - 14) * q, h = 4.4 * (1 - q * q) + 0.3 + (q >= 1 ? 0 : rnd(i) * 1.5), p = this.spot(s.pos, w, d, 0, h), z = 2.6 * (0.8 + 0.6 * rnd(i + 5)) * (1 - S(0.5, 0.75, t)); if (z > 0.05) this.point(G.bone, ...p, Math.cos(w), q >= 1 ? -0.9 : -0.12, Math.sin(w), z, s.side === 'player' ? WHITE : 0xffb0a0, 1.5); if (q < 1) { this.seg(...this.spot(s.pos, w, Math.max(6, d - 60), 0, h + 0.4), ...p, 0.85, c); } else if (t < 0.5) this.puff(p[0], p[1] + 0.6 + 3 * t, p[2], 1 + 2.4 * t, 0.55 * (1 - S(0.2, 0.5, t)), DUST, i); }
    const f = 1 - S(0, 0.16, t); if (f > 0) { const m = this.spot(s.pos, s.dir, 16, 0, 4.6); this.orb(...m, 7 * f, 0xffd890); for (let i = 0; i < 5; i++) { const q = this.spot(s.pos, s.dir + (i - 2) * 0.26, 18 + 60 * t, 0, 4.4); this.puff(...q, 2.2 + 9 * t, 0.7 * f, 0xd8cdb4, i); } }
  }
  /** 작살 꿰기: 뼈 작살이 밧줄을 끌고 날아가, 걸린 몸을 앞까지 당긴다 */
  protected do_harpoon(a: ArenaState, s: Sign, _x: number, _y: number, _z: number, t: number, _e: number, c: number): void {
    const U = this.st.unit, own = s.side === 'player', u = s.held.length ? unitOf(a, s.held[0]) : null, B: P3 = u ? [u.pos.x * U, this.y(u.pos.x, u.pos.y) + 5, u.pos.y * U] : this.spot(s.pos, s.dir, s.len, 0, 4.5), A = this.spot(s.pos, s.dir, 12, 0, 5.4), F: P3 = u ? [s.to.x * U, this.y(s.to.x, s.to.y) + 5, s.to.y * U] : B, fly = C01(t / 0.09), reel = u ? S(0.06, 0.4, t) : 0, k = 1 - S(u ? 0.5 : 0.2, u ? 0.8 : 0.5, t), P: P3 = [mix(mix(A[0], F[0], fly), B[0], reel), mix(mix(A[1], F[1], fly), B[1], reel), mix(mix(A[2], F[2], fly), B[2], reel)]; if (k <= 0.02) return;
    const dx = F[0] - A[0], dz = F[2] - A[2]; this.point(this.G.pike, P[0], P[1], P[2], dx, F[1] - A[1], dz, 7 * k, own ? WHITE : 0xffb0a0, 1.5); let p: P3 | null = null; const slack = (1 - reel) * 1.2 * Math.sin(t * 30) * (1 - S(0, 0.3, t)); for (let i = 0; i <= 10; i++) { const v = i / 10, m: P3 = [mix(A[0], P[0], v), mix(A[1], P[1], v) - (0.5 + slack) * Math.sin(PI * v), mix(A[2], P[2], v) + slack * Math.sin(v * 9)]; if (p) { this.seg(p[0] - (m[0] - p[0]) * 0.35, p[1], p[2] - (m[2] - p[2]) * 0.35, m[0], m[1], m[2], 1.15 * k, 0x3a2a18); this.seg(p[0] - (m[0] - p[0]) * 0.35, p[1] + 0.05, p[2] - (m[2] - p[2]) * 0.35, m[0], m[1] + 0.05, m[2], 0.6 * k, 0xf0dcae); } p = m; }
    this.road(s, s.pos.x * U, s.pos.y * U, (u ? Math.hypot(s.to.x - s.pos.x, s.to.y - s.pos.y) : s.len) * U * fly, s.r * U, 0.5 * (1 - S(0.1, 0.45, t)), c, -s.dir); if (fly >= 1 && u && t < 0.4) { this.orb(F[0], F[1], F[2], 5 * (1 - S(0.09, 0.3, t)), c); for (let i = 0; i < 8; i++) { const w = i * 0.785, q = 1 + 26 * (t - 0.09); this.seg(F[0] + Math.cos(w) * q, F[1] + Math.sin(w) * q * 0.7, F[2], F[0] + Math.cos(w) * (q + 2), F[1] + Math.sin(w) * (q + 2) * 0.7, F[2], 0.7 * (1 - S(0.09, 0.32, t)), i % 2 ? c : WHITE); } if (t > 0.12) for (let i = 0; i < 4; i++) this.puff(mix(F[0], P[0], i / 4), P[1] - 4.4, mix(F[2], P[2], i / 4), 1.6 + 3 * t, 0.5 * (1 - S(0.2, 0.4, t)), DUST, i); }
  }

  /* ───────────── 발키리 · 크쉬르 · 브란 ───────────── */
  /** 펄스 수류탄: 셋이 포물선으로 굴러 들어가, 푸른 전기 껍질로 터진다 */
  protected do_pulse(_a: ArenaState, s: Sign, x: number, y: number, z: number, t: number, e: number, c: number, real: number): void {
    const U = this.st.unit, R = s.r * U, late = s.at - s.born, G = this.G; this.warn(s, x, z, t, late, c, 0x06141c); if (e < 0) { const v = C01(t / 0.4), hop = v >= 1 ? 1.1 * Math.abs(Math.sin((t - 0.4) * 14)) * Math.max(0, 1 - (t - 0.4) * 3) : 0, X = mix(s.from.x * U, x, v), Z = mix(s.from.y * U, z, v), Y = mix(this.y(s.from.x, s.from.y) + 5.5, y + 0.9, v) + 9 * Math.sin(PI * v) + hop; G.nade.put(X, Y, Z, 1.9, 1.9, 1.9, t * 9 * (v < 1 ? 1 : 0.2), 0, 1.1, s.side === 'player' ? WHITE : 0xffa090); this.orb(X, Y, Z, 1.8 + (Math.sin(t * 46) > 0 ? 0.9 : 0), c); if (v < 1) this.seg(X - (x - s.from.x * U) * 0.12, Y + (v < 0.5 ? -1.6 : 1.6), Z - (z - s.from.y * U) * 0.12, X, Y, Z, 0.9, c); return; }
    const g = out3(e / 0.16), k = 1 - S(0.12, 0.45, e), r = R * g; if (k <= 0) return; this.lay(G.wave, x, z, r, r, 0.95 * k, c); this.lay(G.pool, x, z, r, r, 0.4 * k, c, 0, 0.15); for (let j = 0; j < 3; j++) { const T = j * 0.62 + 0.3, h = Math.sin(T) * r * 0.85, q = Math.cos(T) * r, n = this.lite ? 10 : 14; for (let i = 0; i < n; i++) { const w = i / n * TAU + j + Math.floor(real * 18) * 0.7, b = w + TAU / n * 1.1, jit = 0.7 * (rnd(i + j * 9 + Math.floor(real * 18)) - 0.5); this.seg(x + Math.cos(w) * q, y + h + jit, z + Math.sin(w) * q, x + Math.cos(b) * q, y + h - jit, z + Math.sin(b) * q, 0.8 * k, (i + j) % 3 ? c : WHITE); } } this.orb(x, y + 2, z, R * 0.85 * k * (1 - S(0, 0.2, e)), c);
    for (let i = 0; i < 7; i++) { const w = i * 0.9 + s.seed, d = r * 0.95; this.glint([x + Math.cos(w) * d * 0.2, y + 1, z + Math.sin(w) * d * 0.2], [x + Math.cos(w + 0.3) * d, y + 0.6 + 2 * rnd(i), z + Math.sin(w + 0.3) * d], 0.7 * k, c); } if (e > 0.05) for (let i = 0; i < 4; i++) this.puff(x + Math.cos(i * 1.6) * R * 0.35, y + 1.6 + 5 * e, z + Math.sin(i * 1.6) * R * 0.35, 2 + 3 * e, 0.4 * k, 0xa9c4cc, i);
  }
  /** 미끼 울음: 땅속에서 겹턱이 벌어져 울고, 핏빛 울림이 안으로 빨려들다 한입에 다문다 */
  protected do_jaws(_a: ArenaState, s: Sign, x: number, y: number, z: number, t: number, e: number, c: number, real: number): void {
    const R = s.r * this.st.unit, late = s.at - s.born, G = this.G; this.warn(s, x, z, t, late, c, 0x1c0408); const up = S(0, 0.7, t / late), bite = S(-0.05, 0.07, e), sink = S(0.3, 0.7, e); for (let j = 0; j < 2; j++) { const n = j ? 9 : 14; for (let i = 0; i < n; i++) { const w = i / n * TAU + j * 0.2 + s.seed, r = R * (j ? 0.6 : 0.95) * mix(1, 0.6, bite), lean = mix(-0.5, 1.15, bite), h = (j ? 3.4 : 5.4) * up * (0.85 + 0.3 * rnd(i)) * (1 - 0.3 * sink); if (h < 0.1) continue; V1.set(-Math.cos(w) * lean, 1, -Math.sin(w) * lean).normalize(); X1.makeRotationY(PI - w); X1.multiply(M2.makeRotationZ(-lean * 0.7)); E1.setFromRotationMatrix(X1); G.fang.put(x + Math.cos(w) * r, y - 6 * sink, z + Math.sin(w) * r, h * 0.8, h, h * 0.8, E1.x, E1.y, E1.z, s.side === 'player' ? WHITE : 0xffa89c); } }
    if (e < 0) for (let i = 0; i < 4; i++) { const v = fr(t * 2.1 + i / 4), r = R * (1 - v); this.lay(G.wave, x, z, r, r, 0.75 * S(0, 0.25, v) * (1 - S(0.75, 1, v)), c); } if (e < 0.2) for (let i = 0; i < 14; i++) { const v = fr(real * 2.4 + rnd(i)), w = i / 14 * TAU, r = R * (1 - 0.85 * v); this.seg(x + Math.cos(w) * r, y + 1.2, z + Math.sin(w) * r, x + Math.cos(w + 0.12) * (r - 3), y + 1.4, z + Math.sin(w + 0.12) * (r - 3), 0.8 * v * (1 - S(0, 0.2, e)), i % 3 ? c : 0xffa0a0); }
    if (e >= 0) { this.smash(x, y, z, R * 0.6, e, c, s.seed, 0x7c4a44, 0x4a2c28); for (let i = 0; i < 8; i++) { const w = i * 0.8, d = R * 0.3 * (1 + e); this.puff(x + Math.cos(w) * d, y + 2 + 4 * e, z + Math.sin(w) * d, 2 + 3 * e, 0.6 * (1 - S(0.1, 0.6, e)), 0x9c1c28, i); } }
  }
  /** 내려찍기: 거신의 발밑에서 땅판이 들려 바깥으로 넘어간다 */
  protected do_stomp(_a: ArenaState, s: Sign, x: number, y: number, z: number, t: number, e: number, c: number): void {
    const R = s.r * this.st.unit, late = s.at - s.born, G = this.G; this.warn(s, x, z, t, late, c, 0x181008); if (e < 0) return; const g = out3(e / 0.13), k = 1 - S(0.7, 1.1, e); this.lay(G.crack, x, z, R * g, R * g, 0.95 * k, 0x140c06, s.seed); this.lay(G.crack, x, z, R * 0.7 * g, R * 0.7 * g, 0.9 * (1 - S(0.05, 0.6, e)), c, s.seed, 0.24); this.smash(x, y, z, R, e, c, s.seed, 0xa08c70, 0x6c5844);
    const n = this.lite ? 11 : 18; for (let i = 0; i < n; i++) { const w = i / n * TAU + 0.2 * rnd(i), r = R * (i % 2 ? 0.86 : 0.55), age = e - (i % 2 ? 0.05 : 0), up = S(0, 0.09, age) * (1 - S(0.45, 1, e)); if (up < 0.03) continue; const q = (i % 2 ? 2.5 : 1.9) * (0.8 + 0.5 * rnd(i + 3)); X1.makeRotationY(-w); X1.multiply(M2.makeRotationZ(1.05 * up)); E1.setFromRotationMatrix(X1); G.rock.put(x + Math.cos(w) * r, y - 0.6 + 1.5 * up, z + Math.sin(w) * r, q * 0.9, q * 0.5, q * 1.3, E1.x, E1.y, E1.z, 0x7a6650); } // 비스듬히 들린 땅판
  }

  /* ───────────── 루엔 · 베스파 ───────────── */
  /** 덩굴 그물: 땅속을 기던 뿌리가 가시덩굴로 솟아 안으로 감기고, 걸린 몸을 옭아맨다 */
  protected do_vines(a: ArenaState, s: Sign, x: number, y: number, z: number, t: number, e: number, c: number, real: number): void {
    const U = this.st.unit, R = s.r * U, late = s.at - s.born, G = this.G, down = S(0.85, 1.2, e); this.warn(s, x, z, t, late, c, 0x101a08); this.lay(G.crack, x, z, R * 0.96 * S(0, 0.8, t / late), R * 0.96 * S(0, 0.8, t / late), 0.9 * (1 - down), 0x2c4a14, s.seed); const n = this.lite ? 12 : 20;
    const grow = (X: number, Z: number, w: number, h: number, lean: number, k: number): void => { if (k < 0.03) return; X1.makeRotationY(PI - w); X1.multiply(M2.makeRotationZ(-lean)); E1.setFromRotationMatrix(X1); G.thorn.put(X, y - 0.3 - 2 * down, Z, h * (0.6 + 0.4 * k), h * k, h * (0.6 + 0.4 * k), E1.x, E1.y, E1.z, s.side === 'player' ? WHITE : 0xffc8b4); };
    for (let i = 0; i < n; i++) { const w = i * 2.4 + s.seed, r = R * (i % 3 ? 0.9 : 0.55), lag = 0.07 * rnd(i), k = e < 0 ? 0.2 * S(0.4, 1, t / late) : S(-0.02, 0.13, e - lag) * (1 - down), sway = 0.08 * Math.sin(real * 3 + i); grow(x + Math.cos(w) * r, z + Math.sin(w) * r, w, 5.6 * (0.8 + 0.4 * rnd(i + 3)), 0.15 + 0.45 * S(0.02, 0.25, e) + sway, k); if (e >= 0 && e < 0.4 && i % 2) this.puff(x + Math.cos(w) * r, y + 0.8 + 4 * e, z + Math.sin(w) * r, 1.6 + 2.6 * e, 0.55 * (1 - e / 0.4), 0x7a6a4c, i); }
    if (e < 0) return; if (e < 0.5) this.smash(x, y, z, R * 0.7, e, c, s.seed, 0x807050, 0x4a4028);
    for (const id of s.held) { const u = unitOf(a, id); if (!u || u.hp <= 0 || s.side === 'player' && !seen(a, 'player', u)) continue; const X = u.pos.x * U, Z = u.pos.y * U, k = S(0, 0.18, e) * (1 - down); for (let i = 0; i < 4; i++) { const w = i * PI / 2 + id; grow(X + Math.cos(w) * 2.6, Z + Math.sin(w) * 2.6, w, 6.4, 0.2 + 0.25 * k, k); } let p: P3 | null = null; for (let i = 0; i <= 18 * k; i++) { const w = i * 0.7 + id, m: P3 = [X + Math.cos(w) * 1.9, y + 0.6 + i * 0.36, Z + Math.sin(w) * 1.9]; if (p) { this.seg(...p, ...m, 0.95, 0x24400f); this.seg(...p, ...m, 0.5, 0x86c846); } p = m; } }
    for (let i = 0; i < 9; i++) { const v = e / 1.1, w = i * 2.4, d = R * (0.2 + 0.7 * rnd(i)); if (v < 1) G.pane.put(x + Math.cos(w) * d + Math.sin(real * 2 + i), y + 9 * (1 - v) * rnd(i + 2) + 0.4, z + Math.sin(w) * d, 0.7, 1.1, 1, real * 2 + i, i, real + i, i % 2 ? 0x9ad84a : 0xc8f07a); }
  }
  /** 거름 주기: 검은 흙이 안쪽부터 번지고, 새싹이 바깥으로 줄줄이 돋아 잎을 날린다 */
  protected do_compost(_a: ArenaState, s: Sign, x: number, y: number, z: number, t: number, _e: number, c: number, real: number): void {
    const R = s.r * this.st.unit, G = this.G, g = out3(t / 0.45), k = 1 - S(1, 1.65, t); this.lay(G.pool, x, z, R * g, R * g, 0.55 * k, 0x23180c, 0, 0.12); this.lay(G.crack, x, z, R * 0.9 * g, R * 0.9 * g, 0.8 * k, c, s.seed); this.lay(G.rim, x, z, R * g, R * g, 0.95 * k, c); const n = this.lite ? 16 : 32;
    for (let i = 0; i < n; i++) { const q = Math.sqrt((i + 0.6) / n), w = i * 2.4 + s.seed, age = t - 0.4 * q, h = (1.7 + 1.5 * rnd(i)) * S(0, 0.22, age) * k; if (h < 0.05) continue; X1.makeRotationY(w * 3); X1.multiply(M2.makeRotationZ(0.12 * Math.sin(real * 4 + i))); E1.setFromRotationMatrix(X1); G.thorn.put(x + Math.cos(w) * R * 0.94 * q, y - 0.1, z + Math.sin(w) * R * 0.94 * q, h, h, h, E1.x, E1.y, E1.z, WHITE); if (age < 0.45 && i % 2) this.puff(x + Math.cos(w) * R * 0.94 * q, y + 0.5 + 3 * age, z + Math.sin(w) * R * 0.94 * q, 0.9 + 2 * age, 0.5 * (1 - age / 0.45), 0x6a5236, i); }
    for (let i = 0; i < 14; i++) { const v = fr(t * 0.75 + rnd(i)), w = i * 2.4 + v, d = R * 0.8 * rnd(i + 3); G.pane.put(x + Math.cos(w) * d, y + 0.6 + 8 * v, z + Math.sin(w) * d, 0.6, 1, 1, real * 2 + i, i, real, i % 2 ? 0x9ad84a : 0xe6f4a0); }
  }
  /** 손끝에서 포물선으로 던진 살주머니. 떨어질 때까지 울룩불룩 뛴다 */
  private lob(s: Sign, x: number, y: number, z: number, t: number, size: number, sx = 0, sz = 0): void { const U = this.st.unit, v = C01(t / Math.max(0.1, s.at - s.born)), X = mix(s.from.x * U, x + sx, v), Z = mix(s.from.y * U, z + sz, v), Y = mix(this.y(s.from.x, s.from.y) + 6, y + size * 0.5, v) + 10 * Math.sin(PI * v), q = size * (1 + 0.14 * Math.sin(t * 34)) * (0.5 + 0.5 * S(0, 0.2, v)); this.G.egg.put(X, Y, Z, q, size * 1.1, q, t * 5, 0, t * 3, s.side === 'player' ? WHITE : 0xffb4a0); this.puff(X - (x - s.from.x * U) * 0.05, Y + 0.4, Z, size * 0.7, 0.4, 0xff9ac4, t * 9); }
  /** 터진 살주머니의 진물: 끈끈한 방울이 휘어 날고 바닥에 얼룩이 번진다 */
  private goo(x: number, y: number, z: number, R: number, e: number, seed: number, c: number): void { const g = out3(e / 0.18), k = 1 - S(0.5, 0.95, e); this.lay(this.G.pool, x, z, R * 0.8 * g, R * 0.8 * g, 0.75 * k, 0x5a1030, 0, 0.14); this.lay(this.G.crack, x, z, R * 0.9 * g, R * 0.9 * g, 0.9 * k, c, seed); const n = this.lite ? 9 : 16; for (let i = 0; i < n; i++) { const w = i * 2.4 + seed, sp = R * (1 + 1.3 * rnd(i)), u = 11 + 15 * rnd(i + 5), Y = y + 1 + u * e - 34 * e * e; if (Y < y || e > 0.8) continue; const X = x + Math.cos(w) * sp * e, Z = z + Math.sin(w) * sp * e; this.seg(X - Math.cos(w) * 1.5, Y - (u - 68 * e) * 0.06, Z - Math.sin(w) * 1.5, X, Y, Z, 0.95, i % 2 ? 0xb01c58 : 0xff86b8); } }
  /** 산란 포자: 살주머니가 터지며 분홍 홀씨가 뭉게뭉게 부푼다 */
  protected do_spore(_a: ArenaState, s: Sign, x: number, y: number, z: number, t: number, e: number, c: number, real: number): void {
    const R = s.r * this.st.unit; this.warn(s, x, z, t, s.at - s.born, c, 0x200812); if (e < 0) { this.lob(s, x, y, z, t, 3); return; } this.goo(x, y, z, R, e, s.seed, c); const g = out3(e / 0.35), k = 1 - S(0.4, 0.9, e), n = this.lite ? 7 : 12; for (let i = 0; i < n; i++) { const w = i * 2.4 + s.seed, d = R * 0.72 * Math.sqrt((i + 0.5) / n) * g; this.puff(x + Math.cos(w) * d, y + 1.2 + 4.5 * rnd(i) * g + 2 * e, z + Math.sin(w) * d, R * (0.2 + 0.2 * g), 0.6 * k, i % 3 ? 0xf07aa8 : 0xffc0d8, i + real * 0.4); } for (let i = 0; i < 16; i++) { const w = i * 1.7, d = R * 0.9 * g * rnd(i + 3), h = y + 1 + 9 * g * rnd(i + 7) - 3 * e; this.seg(x + Math.cos(w) * d - 0.3, h, z + Math.sin(w) * d, x + Math.cos(w) * d + 0.3, h, z + Math.sin(w) * d, 0.55 * k, i % 2 ? 0xffe0a0 : 0xffa0c8); } this.lay(this.G.wave, x, z, R * g, R * g, 0.8 * (1 - S(0.1, 0.4, e)), c); if (e < 0.14) this.orb(x, y + 2, z, R * 0.6 * (1 - e / 0.14), c);
  }
  /** 유충 투하: 알주머니 하나가 떨어져 찢어지고, 껍질 조각이 바깥으로 젖혀진다 */
  protected do_sac(_a: ArenaState, s: Sign, x: number, y: number, z: number, t: number, e: number, c: number): void {
    const R = s.r * this.st.unit; this.warn(s, x, z, t, s.at - s.born, c, 0x200812); if (e < 0) { this.lob(s, x, y, z, t, 4.4); this.lob(s, x, y, z, t, 2.2, 2.6, 1.2); this.lob(s, x, y, z, t, 1.9, -2.2, 1.8); return; } this.goo(x, y, z, R, e, s.seed, c); if (e < 0.5) this.smash(x, y, z, R * 0.8, e, c, s.seed, 0xa06a78, 0x6a2438); const g = S(0, 0.16, e), k = 1 - S(0.6, 1.05, e); for (let i = 0; i < 7; i++) { const w = i / 7 * TAU + s.seed, d = 1.2 + 1.8 * g; X1.makeRotationY(-w); X1.multiply(M2.makeRotationZ(-0.25 - 0.75 * g)); E1.setFromRotationMatrix(X1); this.G.egg.put(x + Math.cos(w) * d, y + 0.7 - 2 * (1 - k), z + Math.sin(w) * d, 0.7, 4.2 * k, 2.3, E1.x, E1.y, E1.z, s.side === 'player' ? WHITE : 0xffb4a0); } if (e < 0.14) this.orb(x, y + 2, z, R * 0.6 * (1 - e / 0.14), c);
  }

  /* ───────────── 몸에 걸린 것 ───────────── */
  private auras(a: ArenaState, now: number, real: number): void {
    const held = new Set<string>(); for (const h of a.heroes) for (const b of h.boosts) { const key = AURAS[b.id as keyof typeof AURAS]; if (!key || now >= b.until) continue; const id = `${h.id}${b.id}${b.until.toFixed(2)}`; held.add(id); if (!this.since.has(id)) this.since.set(id, now); const u = bodyOf(a, h); if (!u || u.hp <= 0 || !seen(a, 'player', u)) continue; const t = now - this.since.get(id)!; this.aura(b.id as keyof typeof AURAS, h, u, t, S(0, 0.25, t) * S(0, 0.35, b.until - now), HUE[key], real); }
    for (const id of this.since.keys()) if (!held.has(id)) this.since.delete(id);
  }
  private aura(id: keyof typeof AURAS, h: HeroSt, u: UnitState, t: number, k: number, c: number, real: number): void {
    const U = this.st.unit, x = u.pos.x * U, z = u.pos.y * U, y = this.y(u.pos.x, u.pos.y), G = this.G, pop = 1 - S(0, 0.5, t), r = u.radius * U; if (k < 0.02) return;
    switch (id) {
      case 'boil': { // 끓는 피: 두 번씩 뛰는 맥박이 발치에 번지고, 어깨에서 핏빛 김이 오른다
        const beat = fr(real * 1.5), p = Math.exp(-beat * 7) + 0.7 * Math.exp(-Math.abs(beat - 0.24) * 14); this.lay(G.wave, x, z, 3.4 + 2.6 * beat, 3.4 + 2.6 * beat, 0.8 * (1 - beat) * k, c); this.lay(G.crack, x, z, 4.6 + pop * 4, 4.6 + pop * 4, (0.45 + 0.5 * p) * k, c, h.id); const n = this.lite ? 5 : 9; for (let i = 0; i < n; i++) { const v = fr(real * 0.85 + i / n), w = i * 2.4 + real * 0.5, d = 1.5 + 1.1 * v; this.puff(x + Math.cos(w) * d, y + 2.4 + 8.6 * v, z + Math.sin(w) * d * 0.7, 1 + 1.7 * v, 0.62 * Math.sin(PI * v) * k, i % 3 ? 0xc0303a : 0xe8a098, i); } for (let i = 0; i < 6; i++) { const v = fr(real * 1.3 + rnd(i)), w = i * 1.05 + real; this.seg(x + Math.cos(w) * 2, y + 1 + 8 * v, z + Math.sin(w) * 2, x + Math.cos(w) * 1.9, y + 2.4 + 8 * v, z + Math.sin(w) * 1.9, 0.5 * Math.sin(PI * v) * k, c); } if (pop > 0) { this.orb(x, y + 5, z, 8 * pop, c); this.lay(G.wave, x, z, 11 * (1 - pop), 11 * (1 - pop), pop, c); } break; }
      case 'polish': // 거울 닦기: 거울 다섯이 몸을 두르고, 하나씩 빛이 훑고 지나간다
        for (let i = 0; i < 5; i++) { const w = i / 5 * TAU + real * 0.8, d = 4 + 3 * pop, X = x + Math.cos(w) * d, Z = z + Math.sin(w) * d, s = fr(real * 0.9 + i / 5), g = Math.max(0, 1 - s * 5); G.pane.put(X, y + 1.8 + 0.4 * Math.sin(real * 2 + i), Z, 2.9 * k, 5.6 * k, 1, 0.08, PI / 2 - w, 0, g > 0.4 ? WHITE : c); if (g > 0) { const q = 2.4 * g; this.seg(X - q, y + 6.6, Z, X + q, y + 6.6, Z, 0.5 * g, WHITE); this.seg(X, y + 6.6 - q, Z, X, y + 6.6 + q, Z, 0.5 * g, WHITE); } } this.lay(G.rim, x, z, 4.6, 4.6, 0.7 * k, c); if (pop > 0) this.orb(x, y + 5, z, 7 * pop, c); break;
      case 'overdrive': { // 과부하 가동: 등의 굴뚝에서 증기가 뿜고, 발밑이 달아오른다
        const f = u.facing, bx = x - Math.cos(f) * r * 0.8, bz = z - Math.sin(f) * r * 0.8; for (const sd of [-1, 1]) { const X = bx - Math.sin(f) * sd * 1.6, Z = bz + Math.cos(f) * sd * 1.6; for (let i = 0; i < (this.lite ? 4 : 7); i++) { const v = fr(real * 1.5 + i / 7 + sd * 0.1); this.puff(X - Math.cos(f) * 4 * v + sd * v, y + 11 + 9 * v, Z - Math.sin(f) * 4 * v, 1.1 + 2.8 * v, 0.72 * (1 - v) * k, i % 3 ? 0xe6e0d6 : 0xb0a494, i); } const j = 2.8 + 0.7 * Math.sin(real * 31 + sd); G.fire.put(X, y + 10, Z, 1.5 * k, j * k, 1, LEAN * 0.3, 0, 0.2 * sd, WHITE); } this.lay(G.crack, x, z, r * 3 + 5 * pop, r * 3 + 5 * pop, (0.55 + 0.2 * Math.sin(real * 9)) * k, c, h.id); for (let i = 0; i < 7; i++) { const v = fr(real * 1.8 + rnd(i)), w = i * 0.9 + Math.floor(real * 1.8 + rnd(i)) * 1.3, d = r + 4 * v; this.seg(x + Math.cos(w) * d, y + 1 + 6 * v - 7 * v * v, z + Math.sin(w) * d, x + Math.cos(w) * (d + 1), y + 1.6 + 5.4 * v - 7 * v * v, z + Math.sin(w) * (d + 1), 0.55 * (1 - v) * k, i % 2 ? c : 0xffe0a0); } if (pop > 0) { this.orb(x, y + 7, z, 9 * pop, c); this.lay(G.wave, x, z, 13 * (1 - pop), 13 * (1 - pop), pop, c); } break; }
      case 'haste': { // 시간 가속: 발밑의 시계가 빠르게 돌고, 바늘 끝에 잔상이 남는다
        const R = 4.4; this.lay(G.pool, x, z, R, R, 0.3 * k, 0x06201e, 0, 0.12); this.lay(G.rim, x, z, R, R, 0.95 * k, c); for (let i = 0; i < 12; i++) { const w = i / 12 * TAU, q = i % 3 ? 0.86 : 0.76; this.seg(x + Math.cos(w) * R * q, y + 0.35, z + Math.sin(w) * R * q, x + Math.cos(w) * R * 0.98, y + 0.35, z + Math.sin(w) * R * 0.98, 0.42 * k, i % 3 ? c : WHITE); } for (let i = 0; i < 7; i++) { const w = real * 7 - i * 0.16; this.seg(x, y + 0.4, z, x + Math.cos(w) * R * 0.92, y + 0.4, z + Math.sin(w) * R * 0.92, 0.9 * (1 - i / 7) * k, i ? c : WHITE); } this.seg(x, y + 0.42, z, x + Math.cos(real * 1.1) * R * 0.6, y + 0.42, z + Math.sin(real * 1.1) * R * 0.6, 0.8 * k, WHITE); for (let i = 0; i < 5; i++) { const v = fr(real * 1.2 + i / 5), w = i * 1.26 - v * 2; this.seg(x + Math.cos(w) * 2.4, y + 1 + 8 * v, z + Math.sin(w) * 2.4, x + Math.cos(w - 0.6) * 2.4, y + 1.7 + 8 * v, z + Math.sin(w - 0.6) * 2.4, 0.5 * Math.sin(PI * v) * k, c); } if (pop > 0) this.lay(G.wave, x, z, R * (1 + 2 * (1 - pop)), R * (1 + 2 * (1 - pop)), pop, c); break; }
      case 'sign': { // 서명: 도장 찍힌 두루마리 셋이 몸을 지킨다
        for (let i = 0; i < 3; i++) { const w = i / 3 * TAU + real * 0.7, d = 3.8 + 2.5 * pop, q = 2.1 * k * (0.4 + 0.6 * S(0.05 * i, 0.25 + 0.05 * i, t)); G.deed.put(x + Math.cos(w) * d, y + 5.2 + 0.5 * Math.sin(real * 2 + i * 2), z + Math.sin(w) * d, q, q, 1, -0.25, PI / 2 - w + PI / 2 * 0, 0, h.side === 'player' ? WHITE : 0xffb8a8); } this.lay(G.rim, x, z, 4.3, 4.3, 0.85 * k, c); this.lay(G.rim, x, z, 3.7, 3.7, 0.55 * k, c); for (let i = 0; i < 4; i++) { const w = i * PI / 2 + PI / 4 - real * 0.3, b = w + PI / 2; this.seg(x + Math.cos(w) * 3.9, y + 0.4, z + Math.sin(w) * 3.9, x + Math.cos(b) * 3.9, y + 0.4, z + Math.sin(b) * 3.9, 0.6 * k, c); } if (pop > 0) { this.orb(x, y + 6, z, 6 * pop, c); this.lay(G.wave, x, z, 9 * (1 - pop), 9 * (1 - pop), pop, c); } break; }
      case 'sanctum': { // 성역에 든 몸: 머리 위의 금빛 고리와 내려앉는 빛
        const n = 14, R = 1.9, Y = y + 11.4 + 0.2 * Math.sin(real * 2.4); for (let i = 0; i < n; i++) { const w = i / n * TAU + real * 0.8, b = w + TAU / n * 1.25; this.seg(x + Math.cos(w) * R, Y, z + Math.sin(w) * R * 0.9, x + Math.cos(b) * R, Y, z + Math.sin(b) * R * 0.9, 0.5 * k, i % 4 ? c : 0xfff4cc); } for (let i = 0; i < 5; i++) { const v = fr(real * 0.55 + i / 5), w = i * 2.4 + real * 0.3; this.seg(x + Math.cos(w) * 2.4, y + 10 - 9 * v, z + Math.sin(w) * 2.4, x + Math.cos(w) * 2.4, y + 11.2 - 9 * v, z + Math.sin(w) * 2.4, 0.45 * Math.sin(PI * v) * k, 0xffe9a8); } this.lay(G.rim, x, z, 3.4, 3.4, 0.6 * k, c); if (pop > 0) this.strip(G.ray, x, y + 26, z, x, y + 0.2, z, 3.4 * pop, 0.7 * pop, c); break; }
      case 'feast': // 포식 광란: 발밑에서 겹이빨이 오르내리며 씹고, 핏빛 방울이 몸으로 빨려든다
        for (let i = 0; i < 10; i++) { const w = i / 10 * TAU, up = 0.55 + 0.45 * Math.sin(real * 11 + (i % 2) * PI), H = 2.3 * up * k; X1.makeRotationY(PI - w); X1.multiply(M2.makeRotationZ(-0.35 - 0.3 * up)); E1.setFromRotationMatrix(X1); G.fang.put(x + Math.cos(w) * 3.7, y - 0.2, z + Math.sin(w) * 3.7, H, H, H, E1.x, E1.y, E1.z, 0xffd0dc); } for (let i = 0; i < 9; i++) { const v = fr(real * 1.4 + rnd(i)), w = i * 2.4 + 1.5 * v, d = 6 * (1 - v) + 0.8, Y = y + 1 + 5 * v; this.seg(x + Math.cos(w) * d, Y, z + Math.sin(w) * d, x + Math.cos(w + 0.12) * (d - 0.9), Y + 0.7, z + Math.sin(w + 0.12) * (d - 0.9), 0.6 * Math.sin(PI * v) * k, i % 3 ? c : 0xffc0d8); } this.lay(G.crack, x, z, 4.4 + 4 * pop, 4.4 + 4 * pop, 0.6 * k, c, h.id); if (pop > 0) this.orb(x, y + 5, z, 6 * pop, c); break;
      case 'chase': { // 추격: 발치에 눈바람이 감기고, 움직이면 뒤로 길게 끌린다
        const v0 = Math.hypot(u.vel.x, u.vel.y), f = v0 > 5 ? Math.atan2(u.vel.y, u.vel.x) : u.facing, run = C01(v0 / 90); for (let i = 0; i < (this.lite ? 6 : 10); i++) { const v = fr(real * 1.6 + i / 10), sd = i % 2 ? 1 : -1, d = -(1 + (4 + 7 * run) * v), o = sd * (1.4 + 1.4 * v), X = x + Math.cos(f) * d - Math.sin(f) * o, Z = z + Math.sin(f) * d + Math.cos(f) * o; this.puff(X, y + 0.7 + 2 * v, Z, 0.8 + 1.8 * v, 0.6 * (1 - v) * k, 0xeef7ff, i); this.seg(X - Math.cos(f) * (2 + 4 * run), y + 1.4 + i * 0.7, Z - Math.sin(f) * (2 + 4 * run), X, y + 1.4 + i * 0.7, Z, 0.45 * Math.sin(PI * v) * k, i % 3 ? c : WHITE); } this.lay(G.rim, x, z, 3.2, 3.2, 0.7 * k, c); break; }
    }
  }
  dispose(): void { this.live.clear(); this.signs = []; this.since.clear(); this.casts.clear(); for (const o of this.own) o.dispose(); this.own = []; this.crowds = []; this.kit = null; this.root.removeFromParent(); }
}
const M2 = new THREE.Matrix4(), QT = new THREE.Quaternion();
