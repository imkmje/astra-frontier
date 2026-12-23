/**
 * 궁극기 발동 연출: 컷신을 켜든 끄든, 궁극기를 쓴 영웅의 발밑과 몸에 "이건 궁극기다" 싶은 빛을 올린다.
 * 문양 고리·바닥 명암·빛기둥·몸 테두리 빛·충격 고리·불티, 적의 것에는 붉은 경고 고리. 지속형이면 끝날 때까지 은은히 남는다.
 * 규칙은 건드리지 않고 영웅의 시전 기록(u.cast)만 읽는다. 여기서 시간은 모두 실제 초다.
 */
import * as THREE from 'three';
import { beam, dot, hoop, light, pond, type FinaleStage } from './finale';
import { bodyOf, seen, type ArenaState, type HeroSt } from './rules';
import { ultCut } from './ultcut';

const PI = Math.PI, TAU = PI * 2;
const C01 = (x: number): number => (x > 0 ? (x < 1 ? x : 1) : 0); // NaN 도 0
const S = (a: number, b: number, x: number): number => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const fr = (x: number): number => x - Math.floor(x), rnd = (i: number): number => fr(Math.sin(i * 127.1 + 3.7) * 43758.55);

/** stop 내 궁극기의 멈칫 · ease 멈칫이 풀리는 때 · burst 터지는 연출의 길이 · tail 지속이 끝나고 잦아드는 시간 · cap 한꺼번에 보이는 수 · note 화면 글자가 떠 있는 시간 · hold 지속의 상한 */
export const UFX = { stop: 0.07, ease: 0.16, burst: 1.15, tail: 0.5, cap: 6, note: 0.8, hold: 10 } as const;

/** 궁극기 설명에서 "N초 동안"을 읽어 지속 시간을 안다 (없으면 0 = 한 번에 끝나는 궁극기) */
export function holdOf(desc: string): number {
  let top = 0; for (const m of String(desc).matchAll(/(\d+(?:\.\d+)?)초 동안/g)) top = Math.max(top, +m[1] || 0);
  return top >= 1.5 ? Math.min(UFX.hold, top) : 0;
}
/** 내 궁극기가 나간 뒤 t초의 게임 빠르기: 아주 잠깐 멈췄다가 곧 풀린다 */
export function stopOf(t: number): number { return !(t >= 0) || t >= UFX.ease ? 1 : t < UFX.stop ? 0 : 0.25 + 0.75 * S(UFX.stop, UFX.ease, t); }
/** 화면 흔들림 0~0.32: 내 것은 세게, 남의 것은 멀수록 약하게 (far: 내 영웅에게서 떨어진 지도 px) */
export function quakeOf(t: number, mine: boolean, far = 0): number {
  if (!(t >= 0) || t > 1) return 0;
  const k = mine ? 0.32 : 0.15 * C01(1 - (far > 0 ? far : 0) / 1500);
  return C01(k * Math.exp(-t * 7));
}
/** 지속형 궁극기의 은은한 기운 0~1 (hold: 지속 시간) */
export function auraOf(t: number, hold: number): number { return !(t >= 0) || !(hold > 0) ? 0 : S(0.35, 0.9, t) * (1 - S(hold - 0.2, hold + UFX.tail, t)); }
/** 터지는 순간의 그림 값. 모두 0~1 (ring·wave 의 r 은 넓이, a 는 짙기) */
export function burstOf(t: number): { dark: number; glow: number; sigil: { r: number; a: number }; wave: { r: number; a: number }; wave2: { r: number; a: number }; beam: { h: number; w: number; a: number }; rim: number; warn: number } {
  const none = { r: 0, a: 0 };
  if (!(t >= 0) || t > UFX.burst) return { dark: 0, glow: 0, sigil: none, wave: none, wave2: none, beam: { h: 0, w: 0, a: 0 }, rim: 0, warn: 0 };
  const wave = (age: number, len: number): { r: number; a: number } => { const e = C01(age / len); return age > 0 ? { r: 1 - Math.pow(1 - e, 2.6), a: Math.pow(1 - e, 1.5) * S(0, 0.04, age) } : none; };
  const e = C01(t / 0.3), back = 1 + 2.2 * Math.pow(e - 1, 3) + 1.2 * Math.pow(e - 1, 2); // 살짝 넘쳤다가 제자리로
  return {
    dark: S(0, 0.05, t) * (1 - S(0.4, 1, t)),
    glow: S(0.04, 0.16, t) * (1 - S(0.32, UFX.burst, t)),
    sigil: { r: C01(0.22 + 0.78 * back * 0.92), a: S(0, 0.07, t) * (1 - S(0.65, UFX.burst, t)) },
    wave: wave(t, 0.6), wave2: wave(t - 0.1, 0.5),
    beam: { h: S(0, 0.11, t), w: C01(1 - 0.8 * S(0.08, 0.55, t)), a: S(0, 0.05, t) * (1 - S(0.2, 0.6, t)) },
    rim: S(0, 0.06, t) * (1 - S(0.3, 0.85, t)),
    warn: S(0, 0.06, t) * (1 - S(0.75, UFX.burst, t)) * (0.62 + 0.38 * Math.cos(t * 26)),
  };
}
/** 터질 때 흩는 입자 수 (절약 화질은 줄인다) */
export const bitsOf = (lite: boolean): { spark: number; dust: number; mote: number } => (lite ? { spark: 5, dust: 2, mote: 10 } : { spark: 14, dust: 6, mote: 26 });

/** 컷신을 껐을 때 화면에 띄울 내 궁극기 이름 */
export interface UltNote { key: number; hero: number; text: string }

/** 마법진: 두 겹 고리 · 눈금 · 맞물린 세모 둘 · 꼭짓점 마름모 (반지름 1, 바닥에 눕힌다) */
function sigil(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [];
  const quad = (ax: number, az: number, bx: number, bz: number, w: number, v = 1): void => {
    const l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l * w, nz = (bx - ax) / l * w;
    pos.push(ax + nx, 0, az + nz, bx + nx, 0, bz + nz, ax - nx, 0, az - nz, ax - nx, 0, az - nz, bx + nx, 0, bz + nz, bx - nx, 0, bz - nz);
    for (let i = 0; i < 6; i++) col.push(v, v, v);
  };
  const arc = (r: number, w: number, v: number, from = 0, to = TAU): void => { const n = Math.max(6, Math.round(96 * (to - from) / TAU)); for (let i = 0; i < n; i++) { const a = from + (to - from) * i / n, b = from + (to - from) * (i + 1) / n; quad(Math.cos(a) * r, Math.sin(a) * r, Math.cos(b) * r, Math.sin(b) * r, w, v); } };
  arc(0.975, 0.045, 1); arc(0.88, 0.014, 0.75); arc(0.66, 0.022, 0.9); arc(0.3, 0.016, 0.7);
  for (let i = 0; i < 36; i++) { const a = i / 36 * TAU, big = i % 3 === 0; quad(Math.cos(a) * (big ? 0.76 : 0.82), Math.sin(a) * (big ? 0.76 : 0.82), Math.cos(a) * 0.88, Math.sin(a) * 0.88, big ? 0.022 : 0.011, big ? 1 : 0.65); }
  for (let k = 0; k < 2; k++) for (let i = 0; i < 3; i++) { const a = k * PI / 3 + i * TAU / 3, b = a + TAU / 3; quad(Math.cos(a) * 0.66, Math.sin(a) * 0.66, Math.cos(b) * 0.66, Math.sin(b) * 0.66, 0.02, 0.95); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, c = Math.cos(a), s = Math.sin(a), d = 0.07, P = [[0.76 - d, 0], [0.76, d * 0.6], [0.76 + d, 0], [0.76, -d * 0.6]].map(([r, t]) => [c * r - s * t, s * r + c * t]); for (let j = 0; j < 4; j++) quad(P[j][0], P[j][1], P[(j + 1) % 4][0], P[(j + 1) % 4][1], 0.018, 1); }
  for (let i = 0; i < 6; i++) arc(0.48, 0.013, 0.7, i / 6 * TAU + 0.12, (i + 1) / 6 * TAU - 0.12);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
/** 가장자리로 풀리는 검은 그늘 (바닥이 순간 어두워진다) */
function shadow(r: number): THREE.BufferGeometry {
  const g = new THREE.RingGeometry(0.001, r, 48, 8).rotateX(-PI / 2), P = g.attributes.position, c = new Float32Array(P.count * 4).fill(1);
  for (let i = 0; i < P.count; i++) c[i * 4 + 3] = 1 - S(0.42, 1, Math.hypot(P.getX(i), P.getZ(i)) / r);
  g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g;
}
/** 몸 테두리 빛: 비스듬히 보이는 곳(윤곽)만 빛나는 껍질 */
function rimMat(c: THREE.Color): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { tint: { value: c }, k: { value: 0 }, time: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vY; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); vY = position.y; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 tint; uniform float k; uniform float time; varying vec3 vN; varying vec3 vV; varying float vY; void main() { float f = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 2.6); float lick = 0.75 + 0.25 * sin(vY * 9.0 - time * 14.0); gl_FragColor = vec4(tint * f * lick * k, 1.0); }',
  });
}

const RED = 0xff2414;
/** 한 영웅 몫의 그림 */
interface Slot {
  ground: THREE.Group; body: THREE.Group; /** 몸 둘레에서 똑바로 서는 것들 */ up: THREE.Group;
  dark: THREE.Mesh; glow: THREE.Mesh; mark: THREE.Mesh; waves: THREE.Mesh[]; warn: THREE.Mesh; warn2: THREE.Mesh;
  col: THREE.Mesh; core: THREE.Mesh; rim: THREE.Mesh; seal: THREE.Mesh; halo: THREE.Mesh; motes: THREE.Points;
  tints: THREE.Color[]; own: Array<{ dispose(): void }>;
  hero: number; at: number; hold: number; foe: boolean; mine: boolean; tall: number; live: boolean; far: number;
}

export class UltFx {
  private root = new THREE.Group();
  private slots: Slot[] = [];
  private shared: Array<{ dispose(): void }> = [];
  private geo: { dark: THREE.BufferGeometry; glow: THREE.BufferGeometry; mark: THREE.BufferGeometry; wave: THREE.BufferGeometry; thin: THREE.BufferGeometry; warn: THREE.BufferGeometry; col: THREE.BufferGeometry; core: THREE.BufferGeometry; rim: THREE.BufferGeometry; halo: THREE.BufferGeometry } | null = null;
  private tex: THREE.DataTexture | null = null;
  private last = new Map<number, number>();
  private now = 0; private stopAt = -99; private noteAt = -99;
  /** 지금의 화면 흔들림 (view 가 더한다) */
  quake = 0;
  /** 컷신을 껐을 때 화면에 띄울 내 궁극기 이름 (UltCut.tsx 가 읽는다) */
  note: UltNote | null = null;

  constructor(private st: FinaleStage, private lite: boolean) { st.world.add(this.root); }

  /** 지금 보이는 연출의 수 */
  get count(): number { return this.slots.filter((s) => s.live).length; }
  /** 지금의 게임 빠르기 (내 궁극기의 멈칫. 1 = 보통) */
  pace(): number { return stopOf(this.now - this.stopAt); }

  private make(): Slot {
    const keep = <T extends { dispose(): void }>(o: T, to = this.shared): T => { to.push(o); return o; };
    const G = this.geo ??= { dark: keep(shadow(21)), glow: keep(pond(13)), mark: keep(sigil()), wave: keep(hoop(0.16)), thin: keep(hoop(0.09)), warn: keep(hoop(0.13)), col: keep(beam(2.1, 34, this.lite ? 5 : 9)), core: keep(beam(0.7, 34, this.lite ? 3 : 5)), rim: keep(new THREE.SphereGeometry(1, 24, 16)), halo: keep(pond(5.2)) };
    this.tex ??= keep(dot());
    const own: Array<{ dispose(): void }> = [], tints: THREE.Color[] = [];
    const ground = new THREE.Group(), body = new THREE.Group(), up = new THREE.Group(); body.add(up);
    const add = (to: THREE.Group, g: THREE.BufferGeometry, m: THREE.Material, y: number, order: number): THREE.Mesh => { const o = new THREE.Mesh(g, keep(m, own)); if (to !== up) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -40; } /* 길바닥·비탈에 묻혀 모나게 잘리지 않게 */ o.position.y = y; o.frustumCulled = false; o.visible = false; o.renderOrder = order; to.add(o); return o; };
    const lit = (k: number): THREE.MeshBasicMaterial => { const m = light(0xffffff, 0, k); tints.push(m.color); return m; };
    const dark = add(ground, G.dark, new THREE.MeshBasicMaterial({ color: 0x04050a, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, fog: false }), 0.1, 4);
    const glow = add(ground, G.glow, lit(1.5), 0.13, 5), mark = add(ground, G.mark, lit(2.6), 0.2, 6);
    const waves = [add(ground, G.wave, lit(0.9), 0.24, 6), add(ground, G.thin, lit(1.3), 0.26, 6)];
    const warn = add(body, G.warn, light(RED, 0, 3.2), 0.28, 7), warn2 = add(ground, G.wave, light(RED, 0, 1.6), 0.28, 7);
    const col = add(up, G.col, lit(1.9), 0, 8), core = add(up, G.core, lit(2.1), 0, 8);
    const seal = add(body, G.mark, lit(2), 0.18, 6), halo = add(body, G.halo, lit(1.2), 0.15, 5);
    const rm = keep(rimMat(new THREE.Color()), own); tints.push(rm.uniforms.tint.value as THREE.Color);
    const rim = new THREE.Mesh(G.rim, rm); rim.frustumCulled = false; rim.visible = false; rim.renderOrder = 8; up.add(rim);
    const n = bitsOf(this.lite).mote, pg = keep(new THREE.BufferGeometry(), own); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const pm = keep(new THREE.PointsMaterial({ map: this.tex, size: 1.5, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), own); tints.push(pm.color);
    const motes = new THREE.Points(pg, pm); motes.frustumCulled = false; motes.visible = false; motes.renderOrder = 8; up.add(motes);
    ground.visible = body.visible = false; this.root.add(ground, body);
    return { ground, body, up, dark, glow, mark, waves, warn, warn2, col, core, rim, seal, halo, motes, tints, own, hero: -1, at: 0, hold: 0, foe: false, mine: false, tall: 3, live: false, far: 0 };
  }

  /** 바닥 그림을 땅의 기울기에 맞춰 눕힌다: 비탈에서 한쪽이 땅에 묻히지 않게 (r: 맞출 둘레의 반지름) */
  private lay(g: THREE.Group, x: number, z: number, r: number, up0?: THREE.Group): void {
    const H = (dx: number, dz: number): number => this.st.heightAt(x + dx, z + dz) || 0, c = H(0, 0);
    const e = H(r, 0), w = H(-r, 0), n = H(0, -r), s = H(0, r), gx = Math.max(-0.5, Math.min(0.5, (e - w) / (2 * r))), gz = Math.max(-0.5, Math.min(0.5, (s - n) / (2 * r)));
    // 기운 면보다 솟은 곳이 있으면 그만큼 띄운다
    let up = 0; for (const [dx, dz, y] of [[r, 0, e], [-r, 0, w], [0, -r, n], [0, r, s], [0, 0, c]]) up = Math.max(up, y - (c + gx * dx + gz * dz));
    g.position.set(x, c + Math.min(1.2, up), z); g.rotation.set(-Math.atan(gz), 0, Math.atan(gx));
    if (up0) up0.quaternion.copy(g.quaternion).invert(); // 빛기둥과 몸의 빛은 똑바로 세운다
  }

  private fire(a: ArenaState, h: HeroSt): void {
    const u = bodyOf(a, h); if (!u) return;
    // 같은 영웅이 또 쓰면 그 자리를 다시 쓰고, 다 찼으면 가장 오래된 것을 바꾼다
    let s = this.slots.find((q) => q.live && q.hero === h.id) ?? this.slots.find((q) => !q.live);
    if (!s) { if (this.slots.length < UFX.cap) this.slots.push(s = this.make()); else s = this.slots.reduce((p, q) => (q.at < p.at ? q : p)); }
    const U = this.st.unit, x = u.pos.x * U, z = u.pos.y * U, y = this.st.heightAt(x, z) || 0, me = bodyOf(a, a.heroes[0]);
    s.hero = h.id; s.at = this.now; s.hold = holdOf(h.def.skills[3].desc); s.foe = h.side !== 'player'; s.mine = !!h.me; s.live = true;
    s.tall = Math.min(5.2, Math.max(2.8, u.radius * U * 2.9)); s.far = me && !h.me ? Math.hypot(me.pos.x - u.pos.x, me.pos.y - u.pos.y) : 0;
    // 더해지는 빛이 하얗게 타지 않게 빛깔을 어둡고 진하게 (finale.ts light 와 같은 셈)
    const base = new THREE.Color(h.def.color), hsl = { h: 0, s: 0, l: 0 }; base.getHSL(hsl); base.setHSL(hsl.h, Math.min(1, hsl.s * 1.15 + 0.1), Math.min(0.5, Math.max(0.3, hsl.l * 0.85)));
    const K = [1.5, 2.6, 0.9, 1.3, 1.9, 2.1, 2, 1.2, 1.6, 2.2];
    s.tints.forEach((c, i) => c.copy(base).multiplyScalar(0.5 * (K[i] ?? 1.4)));
    this.lay(s.ground, x, z, 9); this.lay(s.body, x, z, 4, s.up); s.mark.rotation.y = rnd(h.id + this.now) * TAU;
    // 발밑에서 튀는 불티와 흙먼지
    const n = bitsOf(this.lite), r = (k: number): number => (Math.random() - 0.5) * k;
    for (let i = 0; i < n.spark; i++) { const w = i / n.spark * TAU + r(0.5), d = 1 + Math.random() * 1.6; this.st.puff('spark', x + Math.cos(w) * d, y + 0.4 + Math.random() * 1.2, z + Math.sin(w) * d, 0.9 + Math.random() * 0.5); }
    for (let i = 0; i < n.dust; i++) { const w = i / n.dust * TAU + r(0.6), d = 2.4 + Math.random() * 1.4; this.st.puff('smoke', x + Math.cos(w) * d, y + 0.5, z + Math.sin(w) * d, 0.55 + Math.random() * 0.3); }
  }

  /**
   * 한 그림마다 한 번 (판이 멈춘 동안에는 부르지 않는다): 새로 쓴 궁극기를 찾아 연출을 올린다.
   * big: 이번에 큰 컷신이 떴다 (느린 화면과 겹치지 않게 멈칫을 뺀다) · cutOn: 컷신 설정이 켜져 있다 (화면 글자를 뺀다). 화면 글자가 바뀌었으면 true
   */
  take(a: ArenaState, dt: number, big: boolean, cutOn = ultCut()): boolean {
    this.now += dt > 0 ? Math.min(dt, 0.25) : 0;
    let changed = false;
    if (this.note && (this.now - this.noteAt >= UFX.note || a.winner)) { this.note = null; changed = true; }
    for (const h of a.heroes) {
      const u = bodyOf(a, h), c = u?.cast;
      if (!u || !c || c.id !== 'ult' || this.last.get(h.id) === c.at) continue;
      this.last.set(h.id, c.at);
      if (a.winner || a.b.time - c.at > 0.5) continue; // 처음 본 묵은 기록은 넘긴다
      if (h.side !== 'player' && !seen(a, 'player', u)) continue; // 안개 속 적의 것은 내지 않는다
      this.fire(a, h);
      if (h.me) {
        if (!big) this.stopAt = this.now;
        if (!cutOn) { this.note = { key: Math.round(c.at * 1000), hero: h.id, text: h.def.skills[3].name }; this.noteAt = this.now; changed = true; }
      }
    }
    return changed;
  }

  /** 그리기 직전에: 영웅을 따라가며 빛을 움직인다 */
  draw(a: ArenaState): void {
    let quake = 0; const U = this.st.unit;
    const op = (o: THREE.Mesh, v: number): void => { (o.material as THREE.MeshBasicMaterial).opacity = C01(v); o.visible = v > 0.004; };
    const size = (o: THREE.Object3D, x: number, y = x, z = x): void => { o.scale.set(Math.max(1e-3, x || 0), Math.max(1e-3, y || 0), Math.max(1e-3, z || 0)); };
    for (const s of this.slots) {
      if (!s.live) continue;
      const h = a.heroes[s.hero], u = h ? bodyOf(a, h) : null, t = this.now - s.at;
      // 쓰러지면 지속 기운을 곧 거둔다
      if ((!u || u.hp <= 0) && s.hold > t) s.hold = Math.max(0, t);
      if (a.winner || t > Math.max(UFX.burst, s.hold > 0 ? s.hold + UFX.tail : 0)) { s.live = false; s.ground.visible = s.body.visible = false; continue; }
      const shown = !!u && u.hp > 0 && (!s.foe || seen(a, 'player', u));
      s.ground.visible = !s.foe || shown || t < 0.3; s.body.visible = shown;
      if (u) this.lay(s.body, u.pos.x * U, u.pos.y * U, 4, s.up);
      const b = burstOf(t), au = auraOf(t, s.hold), T = s.tall, flick = 0.85 + 0.15 * Math.sin(this.now * 9 + s.hero);
      op(s.dark, 0.74 * b.dark);
      op(s.glow, 0.7 * b.glow); size(s.glow, 0.45 + 0.55 * S(0, 0.3, t));
      op(s.mark, 0.95 * b.sigil.a); size(s.mark, 10.5 * b.sigil.r); s.mark.rotation.y += 0.012;
      op(s.waves[0], 0.7 * b.wave.a); size(s.waves[0], 23 * b.wave.r); op(s.waves[1], 0.7 * b.wave2.a); size(s.waves[1], 15 * b.wave2.r);
      // 적의 궁극기: 붉은 경고 고리 한 겹이 깜박이고, 한 겹은 밖으로 퍼진다
      op(s.warn, s.foe ? 0.95 * b.warn + 0.4 * au * flick : 0); size(s.warn, (11.6 - 6 * S(0.8, UFX.burst, t)) * (0.4 + 0.6 * S(0, 0.16, t)));
      op(s.warn2, s.foe ? 0.85 * b.wave2.a : 0); size(s.warn2, 19 * b.wave2.r);
      op(s.col, 0.8 * b.beam.a); size(s.col, 0.35 + 0.65 * b.beam.w, b.beam.h, 0.35 + 0.65 * b.beam.w);
      op(s.core, 0.9 * b.beam.a); size(s.core, 0.5 + 0.5 * b.beam.w, b.beam.h, 0.5 + 0.5 * b.beam.w); s.core.rotation.y = this.now * 3;
      // 지속형: 발밑의 은은한 문양과 빛
      op(s.seal, 0.5 * au * flick); size(s.seal, 5.2); s.seal.rotation.y = -this.now * 0.7;
      op(s.halo, 0.42 * au * flick);
      const rk = 2.4 * b.rim + 0.85 * au * flick, rm = s.rim.material as THREE.ShaderMaterial;
      rm.uniforms.k.value = Math.max(0, rk); rm.uniforms.time.value = this.now; s.rim.visible = rk > 0.01;
      s.rim.position.y = T * 0.5; size(s.rim, T * 0.42 * (1 + 0.12 * b.rim), T * 0.62 * (1 + 0.1 * b.rim), T * 0.42 * (1 + 0.12 * b.rim));
      // 몸에서 위로 솟는 빛 조각: 터질 때는 빠르고 짙게, 지속 중에는 느리고 옅게
      const mo = 0.9 * S(0, 0.08, t) * (1 - S(0.4, 0.95, t)) + 0.5 * au, pm = s.motes.material as THREE.PointsMaterial; pm.opacity = C01(mo); s.motes.visible = mo > 0.01;
      if (s.motes.visible) {
        const P = s.motes.geometry.attributes.position as THREE.BufferAttribute, fast = Math.min(t, 0.9) * 2.4 + Math.max(0, t - 0.9) * 0.55;
        for (let i = 0; i < P.count; i++) { const e = fr(rnd(i + 3) + fast * (0.6 + 0.7 * rnd(i + 11))), w = i * 2.4 + this.now * 0.8, d = (0.5 + 0.9 * rnd(i + 7)) * (0.45 + 0.2 * T) * (1 - 0.35 * e); P.setXYZ(i, Math.cos(w) * d, 0.2 + e * (T * 1.5 + 1.5), Math.sin(w) * d); }
        P.needsUpdate = true;
      }
      quake += quakeOf(t, s.mine, s.far);
    }
    this.quake = Math.min(0.4, quake) || 0;
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const s of this.slots) for (const o of s.own) o.dispose();
    for (const o of this.shared) o.dispose();
    this.slots = []; this.shared = []; this.geo = null; this.tex = null; this.note = null; this.quake = 0;
  }
}
