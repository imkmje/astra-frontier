/**
 * 누비 「홀씨 떼」 · 씨앗 소포 · 순풍 · 재채기 가루 · 궁극기 「하늘 가득한 답장」 입체 연출 (그림만, 5.110)
 * 읽는 값: state.flocks, podSeeds, sprouts, sporeFx (짧은 그림), ultRuns 의 replySky.
 *
 *  · 홀씨 떼  : 갓털 달린 홀씨 수백이 한 몸처럼 돌고, 날아갈 때는 꼬리를 끌며 길게 늘어진다. 꽃가루가 찰수록 속이 살굿빛으로 밝아진다.
 *  · 모으기   : 적에게서 빛알이 떠올라 떼로 빨려 든다.  · 나누기: 빛알이 아군에게 내려앉는다.  · 가득 배달: 아군마다 편지가 하나씩 내려온다.
 *  · 씨앗 소포: 갓털 낙하산을 단 꼬투리가 떨어져 갈라지고, 싹이 우르르 돋는다.  · 순풍: 굽이치는 바람 줄기와 날리는 홀씨.
 *  · 재채기   : 노란 가루 구름, 적이 재채기할 때마다 앞으로 뿜는 김.
 *  · 하늘 가득한 답장: 홀씨가 눈처럼 내리는 가운데 커다란 홀씨 송이가 자라고, 끝에 한꺼번에 흩어진다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BattleState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, Sprites, bandTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { puffTex, thinRing } from './fKit';

const PEACH = new THREE.Color(0xffa884), CREAM = new THREE.Color(0xfff2e6), GOLD = new THREE.Color(0xffd070), POLLEN = new THREE.Color(0xf2cf4a), MINT = new THREE.Color(0xbff0dc), LEAF = new THREE.Color(0x9fd06a), DARK = new THREE.Color(0x1a2018), WHITE = new THREE.Color(0xffffff), TAU = Math.PI * 2;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const std = (color: number, r: number, em = 0, ei = 0, vc = false) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: 0, emissive: em, emissiveIntensity: ei, flatShading: true, vertexColors: vc, side: THREE.DoubleSide });
const tint = (g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => {
  const o = g.index ? g.toNonIndexed() : g, c = new THREE.Color(hex), n = o.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  o.setAttribute('color', new THREE.BufferAttribute(a, 3)); return o;
};
const join = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(parts, false)!;

class Prop {
  readonly mesh: THREE.InstancedMesh; private n = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private readonly max: number, shadow = true, private readonly colored = false) { this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.count = 0; if (colored) for (let i = 0; i < max; i++) this.mesh.setColorAt(i, WHITE); }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, sx: number, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, col?: THREE.Color): void { if (this.n >= this.max || sx < 0.02 || sy < 0.02) return; if (this.colored) this.mesh.setColorAt(this.n, col ?? WHITE); this.mesh.setMatrixAt(this.n++, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz))); }
  end(): void { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; if (this.colored && this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}

/** 갓털 하나: 가운데에서 바깥 위로 뻗는 가는 살 n 가닥 (길이 L, 세운 각 up) */
function tuft(n: number, L: number, up: number, w: number): THREE.BufferGeometry {
  const v: number[] = [], c = Math.cos(up) * L, s = Math.sin(up) * L;
  for (let i = 0; i < n; i++) { const a = i / n * TAU, ca = Math.cos(a), sa = Math.sin(a); v.push(0, 0, 0, ca * c - sa * w, s, sa * c + ca * w, ca * c + sa * w, s, sa * c - ca * w); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); g.computeVertexNormals(); return g;
}
/** 홀씨 하나: 씨 · 줄기 · 뒤집힌 우산 갓털 (가운데가 원점, 키 약 1) */
const seedGeo = (): THREE.BufferGeometry => join([tint(new THREE.OctahedronGeometry(0.075, 0).scale(1, 2.2, 1).translate(0, -0.55, 0), 0x8a5a34), tint(new THREE.CylinderGeometry(0.012, 0.016, 0.72, 3).translate(0, -0.12, 0), 0xe0d2ae), tint(tuft(13, 0.5, 0.42, 0.034).translate(0, 0.22, 0), 0xfff6ee), tint(tuft(9, 0.4, 0.95, 0.03).translate(0, 0.22, 0), 0xffe9da)]);
/** 큰 송이: 단위 반지름 1 */
function ballGeo(n: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [tint(new THREE.IcosahedronGeometry(0.2, 1), 0x8a5a34)], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) { const h = 1 - 2 * (i + 0.5) / n, a = i * 2.39996, s = Math.sqrt(1 - h * h); q.setFromUnitVectors(up, new THREE.Vector3(Math.cos(a) * s, h, Math.sin(a) * s)); parts.push(tint(new THREE.CylinderGeometry(0.006, 0.012, 0.66, 3, 1, true).translate(0, 0.5, 0).applyQuaternion(q), 0xc2c890), tint(tuft(11, 0.25, 0.5, 0.013).translate(0, 0.82 + 0.05 * Math.sin(i * 5.1), 0).applyQuaternion(q), i % 3 ? 0xfff2e6 : 0xffd9c4)); }
  return join(parts);
}
/** 싹: 휜 줄기 · 잎 둘 · 봉오리 (키 1) */
const sproutGeo = (): THREE.BufferGeometry => join([tint(new THREE.CylinderGeometry(0.035, 0.065, 0.55, 5).translate(0, 0.27, 0), 0x7da24a), tint(new THREE.CylinderGeometry(0.025, 0.035, 0.42, 5).rotateZ(-0.35).translate(0.07, 0.72, 0), 0x8fb656), ...[0, 1, 2].map((i) => tint(new THREE.SphereGeometry(1, 6, 4).scale(0.24, 0.03, 0.1).translate(0.24, 0, 0).rotateZ(0.55).rotateY(i * 2.1).translate(0, 0.28 + i * 0.1, 0), 0x9cc85c)), tint(new THREE.IcosahedronGeometry(0.13, 0).scale(1, 1.3, 1).translate(0.16, 0.98, 0), 0xffa884)]);
/** 편지 봉투 (너비 1) */
const letterGeo = (): THREE.BufferGeometry => { const f = new THREE.Shape([new THREE.Vector2(-0.5, 0.33), new THREE.Vector2(0.5, 0.33), new THREE.Vector2(0, -0.08)]); return join([tint(new THREE.BoxGeometry(1, 0.66, 0.06), 0xfdf6e8), tint(new THREE.ExtrudeGeometry(f, { depth: 0.03, bevelEnabled: false }).translate(0, 0, 0.035), 0xe6d3b4), tint(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 8).rotateX(Math.PI / 2).translate(0, -0.04, 0.075), 0xd9543a)]); };
/** 씨앗 소포: 골이 진 꼬투리 */
const podGeo = (): THREE.BufferGeometry => join([tint(new THREE.IcosahedronGeometry(1, 1).scale(0.82, 1.15, 0.82), 0xc99a62), ...[0, 1, 2, 3, 4, 5].map((i) => tint(new THREE.TorusGeometry(0.98, 0.07, 4, 14, Math.PI).rotateZ(-Math.PI / 2).scale(0.86, 1.2, 0.86).rotateY(i / 6 * TAU), 0x7c4e2e)), tint(new THREE.TorusGeometry(0.86, 0.09, 5, 16).rotateX(Math.PI / 2), 0xe98a5e)]);
const huskGeo = (): THREE.BufferGeometry => tint(new THREE.SphereGeometry(1, 7, 6, 0, TAU / 4).scale(0.82, 1.15, 0.82), 0xc99a62);

/** 바람 한 줄기: 굽이치다 끝에서 말리는 띠 (+x 로 흐른다, 길이 약 9) */
function gustGeo(): THREE.BufferGeometry {
  const path: Array<[number, number]> = [], N = 22, C = 16, v: number[] = [], ix: number[] = [];
  for (let i = 0; i < N; i++) { const q = i / (N - 1); path.push([-5 + q * 7, Math.sin(q * 5.2) * 0.45]); }
  const [ex, ez] = path[N - 1]; for (let i = 1; i <= C; i++) { const a = i / C * 4.6, r = 0.95 * (1 - 0.55 * i / C); path.push([ex + Math.sin(a) * r, ez + 0.95 - Math.cos(a) * r]); }
  path.forEach(([px, pz], i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, w = 0.2 * Math.sin(Math.PI * Math.min(1, (i + 0.4) / path.length)) ** 0.7; v.push(px - dz / l * w, 0.16, pz + dx / l * w, px + dz / l * w, -0.16, pz - dx / l * w); if (i) { const o = i * 2; ix.push(o - 2, o - 1, o, o - 1, o + 1, o); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

const SWARM = 150;
interface Trail { t: number; x: number; z: number }

export function makeNubiUlt(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const dot = softDot(), ringT = thinRing(0.05), band = bandTex(), puffT = puffTex();
  const rings = new Sprites(40, ringT, true, true, 6), glows = new Sprites(190, dot, false, true, 9), pools = new Sprites(60, dot, true, false, 4), motes = new Sprites(220, dot, false, false, 9), cloud = new Sprites(150, puffT, false, false, 8), beams = new Beams(90, band, false, 8), sparks = new Sparks(320, dot, true);
  const fluffM = () => std(0xffffff, 0.9, 0xffb090, 0.34, true), plainM = () => std(0xffffff, 0.8, 0x000000, 0, true);
  const seed = new Prop(seedGeo(), fluffM(), 640, true, true), ball = new Prop(ballGeo(110), fluffM(), 6), sprout = new Prop(sproutGeo(), plainM(), 110), letter = new Prop(letterGeo(), std(0xffffff, 0.85, 0xfff0dc, 0.25, true), 40), pod = new Prop(podGeo(), plainM(), 6), husk = new Prop(huskGeo(), plainM(), 40);
  const stem = new Prop(tint(new THREE.CylinderGeometry(0.55, 1, 1, 7).translate(0, 0.5, 0), 0x8fb050), plainM(), 4), leaf = new Prop(tint(new THREE.SphereGeometry(1, 7, 5).scale(1, 0.07, 0.3).translate(1, 0, 0), 0x5d8038), plainM(), 30);
  const gust = new Prop(gustGeo(), std(0xb8f2da, 0.6, 0x3aa886, 0.55), 40);
  const props = [seed, ball, sprout, letter, pod, husk, stem, leaf, gust], sprites = [rings, glows, pools, motes, cloud];
  group.add(...props.map((p) => p.mesh), ...sprites.map((p) => p.mesh), beams.mesh, sparks.mesh);
  const clock = new Clock(), burst = new Set<string>(), trails = new Map<number, Trail[]>();

  const vfx: UltVfx = {
    group, kick: 0,
    update(st: BattleState, ctx: VfxCtx): void {
      const t = st.time, dt = clock.step(t), run = st.ultRuns?.find((r) => r.kind === 'replySky');
      if (!st.flocks?.length && !run && !st.podSeeds?.length && !st.sprouts?.length && !st.sporeFx?.length && sparks.live === 0) { group.visible = false; if (trails.size) trails.clear(); return; }
      group.visible = true;
      for (const p of props) p.begin(); for (const p of sprites) p.begin(ctx.camera); beams.begin(ctx.camera);
      const G = ctx.ground, n3 = ctx.heavy ? 1 : 0.5, once = (k: string): boolean => { if (burst.has(k)) return false; burst.add(k); return true; };
      const spray = (x: number, y: number, z: number, n: number, v0: number, up: number, col: THREE.Color, sd: number) => { for (let j = 0; j < Math.ceil(n * n3); j++) { const a = hash(j, sd) * TAU, v = v0 * (0.5 + hash(j, 3) * 0.8); sparks.emit(x, y, z, Math.cos(a) * v, up * (0.5 + hash(j, 5) * 0.8), Math.sin(a) * v, 0.6 + hash(j, 7) * 0.6, 0.5, j % 3 ? col : CREAM, 1, 7, 1, 0.6); } };
      /** 흩날리는 홀씨 한 무리: 퍼지다가 느려지며 떠내려간다 */
      const scatter = (x: number, y: number, z: number, age: number, life: number, n: number, R: number, up: number, size: number, sd: number) => { if (age < 0 || age > life) return; const q = age / life, e = 1 - (1 - q) ** 2.4, k = 1 - smooth((q - 0.7) / 0.3); for (let j = 0; j < Math.ceil(n * n3); j++) { const a = hash(j, sd) * TAU, r = R * (0.25 + hash(j, sd + 1) * 0.85) * e, h = up * (0.3 + hash(j, sd + 2) * 0.9) * Math.sin(Math.min(1, q * 1.15) * Math.PI * 0.62), s = size * (0.7 + hash(j, sd + 3) * 0.6) * k; seed.put(x + Math.cos(a) * r + Math.sin(t * 1.6 + j) * 0.5, y + 0.8 + h, z + Math.sin(a) * r + Math.cos(t * 1.3 + j) * 0.5, s, s, s, Math.sin(t * 2 + j) * 0.5, j, Math.cos(t * 1.7 + j) * 0.5); } };

      // 홀씨 떼
      for (const f of st.flocks ?? []) {
        let tr = trails.get(f.id); if (!tr) { tr = []; trails.set(f.id, tr); }
        const cx = f.x * S, cz = f.y * S;
        if (!tr.length || t > tr[tr.length - 1].t + 0.03 || t < tr[tr.length - 1].t) { if (tr.length && t < tr[tr.length - 1].t) tr.length = 0; tr.push({ t, x: cx, z: cz }); while (tr.length > 40 || (tr.length > 2 && tr[0].t < t - 1.1)) tr.shift(); }
        const back = (lag: number): [number, number] => { const w = t - lag; for (let i = tr!.length - 1; i > 0; i--) if (tr![i - 1].t <= w) { const a = tr![i - 1], b = tr![i], k = Math.max(0, Math.min(1, (w - a.t) / Math.max(1e-4, b.t - a.t))); return [a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k]; } return [tr![0].x, tr![0].z]; };
        const R = f.r * S, fill = f.pollen / f.cap, full = fill >= 0.999, eat = t - (f.eatAt ?? -9) < 0.3, wind = (f.windUntil ?? -1) > t, spin = (wind ? 2.3 : eat ? 1.7 : 0.95), born = smooth((t - f.at) / 0.8), y0 = G(cx, cz);
        const n = Math.round(SWARM * (0.55 + 0.45 * f.power) * (ctx.heavy ? 1 : 0.6) / Math.max(1, (st.flocks!.length - 1) * 0.6));
        // 떼 모양: 세 갈래로 땋이며 도는 띠. 적 위에서는 낮게 휘감고, 평소에는 높이 떠 돈다
        for (let i = 0; i < n; i++) {
          const u = (i + 0.5) / n, arm = i % 3, lag = f.moving ? 0.06 + u * 0.62 : u * 0.2, [bx, bz] = back(lag);
          const a = arm * TAU / 3 + u * 5.2 + t * spin * (1.15 - 0.5 * u) + hash(i, 1) * 0.55, narrow = f.moving ? 0.45 : 0.92, r = R * narrow * (0.14 + 0.82 * Math.sqrt(u)) * (0.86 + 0.16 * Math.sin(t * 1.4 + i));
          const h = (eat ? 1.9 : 3.3) + Math.sin(a * 1.0 + t * 1.8 + arm * 2.1) * (eat ? 0.95 : 1.25) + (hash(i, 2) - 0.5) * 1.3 + (f.moving ? 1.3 : 0), px = bx + Math.cos(a) * r, pz = bz + Math.sin(a) * r;
          const s = (0.95 + hash(i, 4) * 0.55) * born; _c.copy(CREAM).lerp(PEACH, Math.min(1, fill * 1.15) * (0.45 + 0.55 * hash(i, 6)));
          seed.put(px, G(px, pz) + h, pz, s, s, s, Math.sin(a) * 0.45, -a, Math.cos(a) * 0.45 + 0.25, _c);
          if (i % 5 === 0) glows.add(px, G(px, pz) + h, pz, 1.3 + fill * 1.3, full ? GOLD : PEACH, (0.35 + 0.65 * fill) * born);
        }
        pools.add(cx, y0 + 0.08, cz, R * 1.7, DARK, 0.26 * born); rings.add(cx, y0 + 0.2, cz, R * 2, full ? GOLD : PEACH, (full ? 1.1 + 0.4 * Math.sin(t * 6) : 0.55) * born, 0);
        glows.add(cx, y0 + 3.2, cz, 5 + fill * 6, full ? GOLD : PEACH, (0.16 + 0.42 * fill) * born);
        if (full) for (let i = 0; i < 2; i++) { const q = (t * 0.7 + i * 0.5) % 1; rings.add(cx, y0 + 0.24, cz, R * 2 * (0.4 + 0.75 * q), GOLD, 0.9 * (1 - q), 0); }
        // 모으기: 적에게서 노란 빛알이 소용돌이치며 떠오른다
        if (eat && !full) { let c = 0; for (const e of st.units) { if (e.side !== 'enemy' || e.hp <= 0 || c > 9) continue; const dx = e.pos.x - f.x, dy = e.pos.y - f.y; if (dx * dx + dy * dy > (f.r + e.radius) ** 2) continue; c++; for (let j = 0; j < 3 * n3; j++) { const q = (t * 1.1 + j / 3 + hash(e.uid, 3)) % 1, a = q * 4 + e.uid, ex = e.pos.x * S, ez = e.pos.y * S; motes.add(ex + (cx - ex) * q * 0.7 + Math.cos(a) * 0.7 * (1 - q), G(ex, ez) + 1 + q * 3, ez + (cz - ez) * q * 0.7 + Math.sin(a) * 0.7 * (1 - q), 0.75 * Math.sin(q * Math.PI), POLLEN, 0.95); } } }
        // 나누기: 다친 아군에게 빛알이 내려앉는다
        if (t - (f.giveAt ?? -9) < 0.6) { let c = 0; for (const e of st.units) { if (e.side !== 'player' || e.hp <= 0 || e.hp >= e.stats.maxHp || c > 9) continue; const dx = e.pos.x - f.x, dy = e.pos.y - f.y; if (dx * dx + dy * dy > (f.r + e.radius) ** 2) continue; c++; for (let j = 0; j < 3 * n3; j++) { const q = (t * 0.9 + j / 3 + hash(e.uid, 5)) % 1, ex = e.pos.x * S, ez = e.pos.y * S; motes.add(ex + (cx - ex) * (1 - q) * 0.5, G(ex, ez) + 0.8 + (1 - q) * 3.2, ez + (cz - ez) * (1 - q) * 0.5, 0.85 * Math.sin(q * Math.PI), PEACH, 1); } } }
      }
      for (const id of trails.keys()) if (!st.flocks?.some((f) => f.id === id)) trails.delete(id);

      // 떨어지는 소포 · 남긴 씨앗
      for (const p of st.podSeeds ?? []) {
        const x = p.x * S, z = p.y * S, y = G(x, z), q = Math.max(0, Math.min(1, (t - p.born) / Math.max(0.01, p.at - p.born)));
        if (p.sprout) { const h = y + 24 * (1 - q) ** 1.15 + 1.6, w = Math.sin(t * 7) * 0.12; pod.put(x, h, z, 1.9, 1.9, 1.9, w, t * 1.5, w); ball.put(x, h + 5.4, z, 2.9, 2.9, 2.9, w * 0.6, t * 0.4, 0); beams.add(x, h + 1.8, z, x, h + 3.4, z, 0.22, LEAF, 1); pools.add(x, y + 0.09, z, p.r * S * (0.7 + q * 1.1), DARK, 0.5 * q); rings.add(x, y + 0.2, z, p.r * S * 2, PEACH, 0.7 + 0.5 * q, 0); }
        else { const s = 0.75 + 0.25 * Math.sin(t * (8 + q * 22)); sprout.put(x, y, z, 1.5 * smooth(q * 4), 1.7 * smooth(q * 3), 1.5 * smooth(q * 4), 0, p.x, 0); glows.add(x, y + 1.7, z, 2.6 * s + q * 2, GOLD, 0.7 + 0.5 * q); rings.add(x, y + 0.18, z, p.r * S * 2 * q, PEACH, 0.7, 0); }
      }
      for (const z0 of st.sprouts ?? []) {
        const x = z0.x * S, z = z0.y * S, R = z0.r * S, age = t - z0.at, out = smooth((z0.until - t) / 0.5), n = Math.round(50 * (ctx.heavy ? 1 : 0.65));
        for (let i = 0; i < n; i++) { const q = Math.sqrt((i + 0.5) / n), a = i * 2.4, px = x + Math.cos(a) * R * 0.93 * q, pz = z + Math.sin(a) * R * 0.93 * q, g = smooth((age - q * 0.3) / 0.35) * out, s = (1.5 + hash(i, 3) * 1.1) * g, lash = Math.sin(t * 5 + i * 1.7) * 0.3; sprout.put(px, G(px, pz) - 0.05, pz, s, s * (1.15 + 0.2 * Math.sin(t * 4 + i)), s, Math.sin(a) * lash, i * 1.3, Math.cos(a) * lash); }
        pools.add(x, G(x, z) + 0.09, z, R * 2, LEAF, 0.3 * out * smooth(age / 0.4)); rings.add(x, G(x, z) + 0.2, z, R * 2, PEACH, 0.7 * out, 0);
      }

      for (const f of st.sporeFx ?? []) {
        const age = t - f.at, u = f.uid === undefined ? undefined : st.units.find((q) => q.uid === f.uid), x = (u?.pos.x ?? f.x) * S, z = (u?.pos.y ?? f.y) * S, y = G(x, z), R = f.r * S, key = `${f.kind}:${f.at.toFixed(3)}:${f.uid ?? (f.x | 0) * 4096 + (f.y | 0)}`; if (age < 0) continue;
        if (f.kind === 'deliver') {
          scatter(x, y + 1.5, z, age, 1.7, 46, R * 1.15, 3.6, 1.35, 11); glows.add(x, y + 2.5, z, R * 3 * (1 - age * 0.3), GOLD, 0.8 * Math.max(0, 1 - age / 0.6));
          for (let i = 0; i < 3; i++) { const q = age / 0.9 - i * 0.2; if (q > 0 && q < 1) rings.add(x, y + 0.2, z, R * 2.2 * smooth(q), i % 2 ? CREAM : GOLD, 1.5 * (1 - q), 0); }
          pools.add(x, y + 0.08, z, R * 2.1, PEACH, 0.42 * Math.max(0, 1 - age / 1.6)); if (once(key)) { vfx.kick = Math.max(vfx.kick, 0.03); spray(x, y + 2, z, 26, 8, 6, GOLD, 9); }
        } else if (f.kind === 'gift') { // 편지가 팔랑이며 내려와 가슴에 스민다
          if (age > 1.5) continue; const top = u ? ctx.topOf(u) : 3, q = Math.min(1, age / 0.75), h = y + top + 4.2 * (1 - q) ** 1.3 + 0.7 - 1.6 * smooth((age - 1) / 0.35), s = 1.35 * smooth(age / 0.15) * (1 - smooth((age - 1.05) / 0.3));
          letter.put(x + Math.sin(age * 7) * 0.7 * (1 - q), h, z, s, s, s, -0.35, 0.35 + Math.sin(age * 7) * 0.5 * (1 - q), Math.cos(age * 7) * 0.35 * (1 - q)); glows.add(x, y + 1.4, z, 4.5, GOLD, 0.65 * smooth((age - 0.7) / 0.3) * (1 - smooth((age - 1.1) / 0.4)));
        } else if (f.kind === 'pass') { if (age < 0.7) { scatter(x, y + 1, z, age, 0.7, 5, 2.4, 1.6, 0.9, f.x | 0); glows.add(x, y + 1.4, z, 3.2, PEACH, 0.9 * (1 - age / 0.7)); } }
        else if (f.kind === 'pod') {
          if (age < 1.3) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, v = 5.5, h = Math.max(0.3, 1.5 + 9 * age - 15 * age * age), s = 1.7 * (1 - smooth((age - 0.9) / 0.4)); husk.put(x + Math.cos(a) * v * Math.min(age, 0.75), y + h, z + Math.sin(a) * v * Math.min(age, 0.75), s, s, s, age * 6 + i, a, age * 4); }
          if (age < 0.8) { const g = age / 0.8; for (let j = 0; j < 9; j++) { const a = j / 9 * TAU; cloud.add(x + Math.cos(a) * (1.5 + g * R * 0.7), y + 0.9 + g, z + Math.sin(a) * (1.5 + g * R * 0.7), 3 + 4 * g, CREAM, 0.6 * (1 - g)); } rings.add(x, y + 0.2, z, R * 2.2 * smooth(g * 1.6), PEACH, 1.6 * (1 - g), 0); }
          scatter(x, y + 3, z, age, 2, 34, R * 1.2, 4.6, 1.2, 31); if (once(key)) { vfx.kick = Math.max(vfx.kick, 0.05); spray(x, y + 1, z, 24, 9, 9, PEACH, 13); }
        } else if (f.kind === 'seed') { if (age < 0.6) { rings.add(x, y + 0.2, z, R * 2 * smooth(age / 0.35), GOLD, 1.5 * (1 - age / 0.6), 0); glows.add(x, y + 1.4, z, 6, GOLD, 1 - age / 0.6); for (let j = 0; j < 5; j++) { const a = j / 5 * TAU, g = age / 0.6; cloud.add(x + Math.cos(a) * g * R * 0.6, y + 0.9 + g, z + Math.sin(a) * g * R * 0.6, 2.4 + 3 * g, CREAM, 0.5 * (1 - g)); } } scatter(x, y + 0.5, z, age, 1.2, 12, R, 2.4, 0.95, f.x | 0); if (once(key)) spray(x, y + 1, z, 10, 6, 6, GOLD, f.x | 0); }
        else if (f.kind === 'dust') { // 노란 가루 구름
          if (age > 2.6) continue; const k = smooth(age / 0.25) * (1 - smooth((age - 1.5) / 1.1)), n = Math.round(58 * n3); for (let i = 0; i < n; i++) { const q = Math.sqrt((i + 0.5) / n), a = i * 2.4 + t * (0.2 + 0.3 * hash(i, 2)) + hash(i, 1), r = R * (0.86 * q + 0.08 * Math.sin(t * 1.3 + i * 2)) * smooth(age / 0.5); cloud.add(x + Math.cos(a) * r, y + 1 + hash(i, 3) * 2.4, z + Math.sin(a) * r, R * (0.42 + 0.4 * hash(i, 5)), i % 3 ? POLLEN : CREAM, (0.1 + 0.1 * hash(i, 6)) * k); }
          for (let i = 0; i < 90 * n3; i++) { const q = (t * 0.5 + hash(i, 7)) % 1, a = hash(i, 8) * TAU + t * 0.5, r = R * Math.sqrt(hash(i, 9)); motes.add(x + Math.cos(a) * r, y + 0.5 + q * 3.4, z + Math.sin(a) * r, 0.5, GOLD, k * Math.sin(q * Math.PI)); } rings.add(x, y + 0.2, z, R * 2 * smooth(age / 0.4), POLLEN, 1.1 * k, 0);
        } else if (f.kind === 'sneeze') { // 앞으로 뿜는 김과 침방울
          if (age > 0.7) continue; const face = u?.facing ?? 0, g = age / 0.7, top = u ? ctx.topOf(u) * 0.8 : 2; for (let j = 0; j < 5; j++) { const a = face + (j - 2) * 0.2, d = 0.7 + 3.4 * (1 - (1 - g) ** 2) * (0.6 + 0.2 * (j % 3)); cloud.add(x + Math.cos(a) * d, y + top + 0.2 * j * g, z + Math.sin(a) * d, 0.9 + 2 * g, WHITE, 0.72 * (1 - g)); }
          if (once(key)) for (let j = 0; j < 7 * n3; j++) { const a = face + (hash(j, 3) - 0.5) * 0.9, v = 6 + hash(j, 4) * 6; sparks.emit(x, y + top, z, Math.cos(a) * v, 1.5 + hash(j, 5) * 2, Math.sin(a) * v, 0.4, 0.4, POLLEN, 1, 10, 1, 0.5); }
        } else if (f.kind === 'wind') { // 굽이치는 바람 줄기: 가로질러 흐른다
          if (age > 2.4) continue; const k = 1 - smooth((age - 1.7) / 0.7);
          for (let i = 0; i < 13; i++) { const off = ((i * 5 % 13) / 12 - 0.5) * R * 1.75, half = Math.sqrt(Math.max(0, R * R - off * off)), q = (age * 0.62 + i * 0.382) % 1.2; const len = 0.85 + 0.45 * hash(i, 3); gust.put(x - half + q * (half * 2 - 5), y + 1 + hash(i, 4) * 2.8, z + off + Math.sin(q * 5 + i) * 0.8, len * smooth(q / 0.2), k * smooth(age / 0.2) * smooth(q / 0.15) * (1 - smooth((q - 0.85) / 0.4)), i % 2 ? len : -len, 0.55, Math.sin(q * 5 + i) * 0.12); }
          for (let i = 0; i < 60 * n3; i++) { const q = (age * 0.75 + hash(i, 5)) % 1, off = (hash(i, 6) - 0.5) * R * 1.7, half = Math.sqrt(Math.max(0, R * R - off * off)), px = x - half + q * half * 2, s = 1.35 * k * Math.sin(q * Math.PI); seed.put(px, y + 1.2 + hash(i, 7) * 3 + Math.sin(t * 4 + i) * 0.4, z + off + Math.sin(q * 8 + i) * 0.9, s, s, s, 0.3, i, -1.1 + Math.sin(t * 5 + i) * 0.3); } rings.add(x, y + 0.2, z, R * 2 * smooth(age / 0.4), MINT, 1.1 * k, 0); pools.add(x, y + 0.08, z, R * 2, MINT, 0.22 * k);
        } else if (f.kind === 'breeze') { if (age < 1.6) for (let i = 0; i < 3; i++) { const q = (age * 1.4 + i / 3) % 1, a = q * 5 + i * 2.1, r = 1.3; beams.add(x + Math.cos(a) * r, y + 0.4 + q * 2.4, z + Math.sin(a) * r, x + Math.cos(a - 0.9) * r, y + 0.25 + q * 2.2, z + Math.sin(a - 0.9) * r, 0.3, MINT, 0.9 * Math.sin(q * Math.PI)); } }
        else if (f.kind === 'bloom') {
          scatter(x, y + 9, z, age, 2.9, 190, R * 1.5, 7, 1.9, 51); scatter(x, y + 2, z, age, 2.2, 90, R * 1.1, 4, 1.4, 61);
          for (let i = 0; i < 3; i++) { const q = age / 1.1 - i * 0.18; if (q > 0 && q < 1) rings.add(x, y + 0.2, z, R * 2.5 * smooth(q), i % 2 ? GOLD : CREAM, 1.7 * (1 - q), 0); }
          if (age < 1.3) for (let i = 0; i < 20 * n3; i++) { const a = i / (20 * n3) * TAU, r = R * (0.2 + 0.9 * smooth(age / 0.9)), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; cloud.add(px, G(px, pz) + 1.4, pz, 3.5 + 3.5 * age, CREAM, 0.3 * (1 - age / 1.3)); }
          glows.add(x, y + 7, z, 18, GOLD, 0.3 * Math.max(0, 1 - age / 0.5)); if (once(key)) { vfx.kick = Math.max(vfx.kick, 0.08); spray(x, y + 6, z, 70, 20, 12, PEACH, 5); }
        }
      }

      if (run) { // 하늘 가득한 답장
        const age = t - run.start, left = run.until - t, x = run.x * S, z = run.y * S, y = G(x, z), R = run.r * S, on = smooth(age / 0.8), grow = smooth(age / 3.4), n = Math.round(230 * n3), H = 9 * grow, sway = Math.sin(t * 1.3) * 0.35, swell = 1 + 0.12 * smooth((1.2 - left) / 1.2) * (1 + 0.5 * Math.sin(t * 22));
        for (let i = 0; i < n; i++) { const q = (t * (0.13 + 0.05 * hash(i, 3)) + hash(i, 4)) % 1, r = R * Math.sqrt(hash(i, 5)), a = hash(i, 6) * TAU + q * 0.9, px = x + Math.cos(a) * r + Math.sin(t * 0.9 + i) * 0.8, pz = z + Math.sin(a) * r + Math.cos(t * 0.8 + i) * 0.8, s = (1 + hash(i, 7) * 0.7) * on * smooth(q * 9) * (1 - smooth((q - 0.93) / 0.07)); _c.copy(CREAM).lerp(PEACH, hash(i, 8) * 0.6); seed.put(px, G(px, pz) + 0.7 + 19 * (1 - q), pz, s, s, s, Math.sin(t * 1.5 + i) * 0.35, i, Math.cos(t * 1.4 + i) * 0.35, _c); if (i % 6 === 0) glows.add(px, G(px, pz) + 0.7 + 19 * (1 - q), pz, 1.4, GOLD, 0.7 * on); }
        // 가운데서 자라는 큰 송이
        stem.put(x, y - 0.2, z, 0.62 * smooth(age / 0.6), H + 0.3, 0.62 * smooth(age / 0.6), 0, 0, sway * 0.05); const br = 4.3 * smooth((age - 0.8) / 3) * swell; ball.put(x - sway * 0.5, y + H, z, br, br, br, 0, t * 0.12, sway * 0.12); glows.add(x, y + H, z, br * 2.6, PEACH, 0.16 * grow);
        for (let i = 0; i < 9; i++) { const g = smooth((age - 0.3 - i * 0.1) / 0.8), L = (2.6 + hash(i, 2) * 1.6) * g; leaf.put(x, y + 0.3 + i * 0.05, z, L, L, L, 0, i * 2.4, 0.28 + 0.05 * Math.sin(t * 1.5 + i)); }
        pools.add(x, y + 0.08, z, R * 2.05, PEACH, 0.24 * on); rings.add(x, y + 0.2, z, R * 2, GOLD, 1.0 * on, 0);
        if (once(`reply:${run.start}`)) vfx.kick = Math.max(vfx.kick, 0.05);
      }
      if (burst.size > 400) burst.clear();
      for (const p of props) p.end(); for (const p of sprites) p.end(); beams.end(); sparks.tick(dt, ctx.camera);
    },
    dispose(): void { for (const p of props) p.dispose(); for (const p of sprites) p.dispose(); beams.dispose(); sparks.dispose(); trails.clear(); disposeTex(dot, ringT, band, puffT); },
  };
  return vfx;
}
