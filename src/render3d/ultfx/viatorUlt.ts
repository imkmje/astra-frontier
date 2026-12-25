/**
 * 비아토르 「순례길」 · 지팡이 내리치기 · 샘물 · 앞장서는 빛 · 궁극기 「끝없는 행렬」 입체 연출 (그림만, 5.108)
 * 읽는 값: mechanic.waystones, 병력의 march·steps, state.springs, state.wayFx (짧은 그림), state.ultRuns 의 endlessParade.
 *
 *  · 순례길   : 누른 곳에 지붕돌 얹은 이정표가 솟고, 무리가 떠난 자리부터 길 양쪽에 낮은 등불 기둥이 차례로 선다. 걷는 이의 발자국이 빛난다.
 *  · 걸음 가득: 머리 위에 작은 등불 하나.  · 도착: 등불이 터지며 빛 알갱이가 오른다.
 *  · 지팡이   : 건물만 한 고리 지팡이가 내리꽂히고 땅이 튄다.  · 샘물: 돌을 두른 둥근 샘에서 물기둥이 솟는다.
 *  · 앞장서는 빛: 커다란 등이 떠올라 빛살을 돌린다.
 *  · 끝없는 행렬: 갓을 쓴 이들의 긴 행렬이 등을 들고 길을 지나간다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BattleState, MechanicState } from '../../engine/types';
import { PARADE, paradeHead } from '../../engine/pilgrim';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, Sprites, bandTex, canvasTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { puffTex, thinRing } from './fKit';

const LAMP = new THREE.Color(0xffd08a), PALE = new THREE.Color(1.5, 1.35, 1.05), CLAY = new THREE.Color(0xd98a5c), WATER = new THREE.Color(0x9fe0ee), FOAM = new THREE.Color(0xe8fbff), DUST = new THREE.Color(0xb59a7c), DARK = new THREE.Color(0x1a1009), TAU = Math.PI * 2;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const std = (color: number, r: number, mt: number, em = 0, ei = 0) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: mt, emissive: em, emissiveIntensity: ei, flatShading: true, side: THREE.DoubleSide });
const lathe = (pts: Array<[number, number]>, seg: number) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

class Prop {
  readonly mesh: THREE.InstancedMesh; private n = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private readonly max: number, shadow = true) { this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.count = 0; }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, sx: number, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0): void { if (this.n >= this.max || sx < 0.02 || sy < 0.02) return; this.mesh.setMatrixAt(this.n++, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz))); }
  end(): void { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
const join = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false)!;
/** 발자국 한 짝 (앞이 +x) */
const printTex = () => canvasTex(64, (g) => { g.fillStyle = '#fff'; for (const [y, dx] of [[22, 6], [42, -8]]) { g.beginPath(); g.ellipse(34 + dx, y, 12, 6.5, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(17 + dx, y, 5.5, 5, 0, 0, TAU); g.fill(); } });

export function makeViatorUlt(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const dot = softDot(), ringT = thinRing(0.05), band = bandTex(), puffT = puffTex(), printT = printTex();
  const rings = new Sprites(50, ringT, true, true, 6), glows = new Sprites(170, dot, false, true, 9), dust = new Sprites(60, puffT, false, false, 7), shade = new Sprites(8, dot, true, false, 4), prints = new Sprites(150, printT, true, true, 5), beams = new Beams(70, band, true, 8), sparks = new Sparks(300, dot, true);
  const stone = () => std(0xb8ab98, 0.92, 0.02), brass = () => std(0xd8a84a, 0.35, 0.8, 0x4a3208, 0.35), wood = () => std(0x7a5234, 0.85, 0.02), lampM = () => std(0xffd890, 0.4, 0, 0xffb84a, 1.6), clay = () => std(0xb0603e, 0.85, 0, 0x3a1408, 0.3);
  // 이정표: 네모 받침 · 위로 좁아지는 몸돌 · 지붕돌
  const mark = new Prop(join([new THREE.BoxGeometry(2.2, 0.5, 2.2).translate(0, 0.25, 0), new THREE.CylinderGeometry(0.72, 0.95, 3.4, 4).rotateY(Math.PI / 4).translate(0, 2.2, 0), new THREE.CylinderGeometry(0.5, 1.75, 0.8, 4).rotateY(Math.PI / 4).translate(0, 5.1, 0)]), stone(), 6);
  const markLamp = new Prop(new THREE.BoxGeometry(0.92, 0.9, 0.92).translate(0, 4.3, 0), lampM(), 6), markTop = new Prop(new THREE.OctahedronGeometry(0.42, 0).scale(1, 1.5, 1).translate(0, 6, 0), brass(), 6);
  // 길가의 등불 기둥
  const post = new Prop(join([new THREE.CylinderGeometry(0.09, 0.12, 1.9, 6).translate(0, 0.95, 0), new THREE.CylinderGeometry(0.1, 0.46, 0.3, 6).translate(0, 2.65, 0)]), wood(), 80), postLamp = new Prop(new THREE.CylinderGeometry(0.27, 0.22, 0.56, 6).translate(0, 2.18, 0), lampM(), 80, false), tiny = new Prop(new THREE.OctahedronGeometry(0.34, 0).scale(1, 1.4, 1), lampM(), 60, false);
  // 커다란 순례 지팡이 (끝이 원점)
  const staff = new Prop(join([new THREE.ConeGeometry(0.42, 2, 8).rotateX(Math.PI).translate(0, 1, 0), new THREE.CylinderGeometry(0.42, 0.42, 14, 8).translate(0, 9, 0)]), wood(), 3), staffRing = new Prop(join([new THREE.TorusGeometry(2.3, 0.3, 7, 28).translate(0, 18.2, 0), ...[1.9, 6, 15.6].map((y) => new THREE.CylinderGeometry(0.6, 0.6, 0.5, 8).translate(0, y, 0)), new THREE.ConeGeometry(0.4, 1.4, 6).translate(0, 21.2, 0)]), brass(), 3), staffGem = new Prop(new THREE.OctahedronGeometry(1, 0).scale(1, 1.35, 1).translate(0, 18.2, 0), lampM(), 3), clod = new Prop(new THREE.DodecahedronGeometry(1, 0), stone(), 40);
  // 샘: 둘레 돌 · 물 · 물기둥
  const rim = new Prop(new THREE.DodecahedronGeometry(1, 0).scale(1, 0.62, 0.8), stone(), 72), water = new Prop(new THREE.CylinderGeometry(1, 1, 0.16, 40), new THREE.MeshStandardMaterial({ color: 0x4fb4cc, roughness: 0.12, metalness: 0.15, emissive: 0x1c6a80, emissiveIntensity: 0.55, transparent: true, opacity: 0.82 }), 4, false), jet = new Prop(lathe([[0.1, 0], [0.34, 0.12], [0.2, 0.55], [0.34, 0.9], [0.02, 1]], 12), new THREE.MeshStandardMaterial({ color: 0xc8f2fa, roughness: 0.15, metalness: 0, emissive: 0x6cc8dc, emissiveIntensity: 0.6, transparent: true, opacity: 0.78 }), 24, false), drop = new Prop(new THREE.OctahedronGeometry(0.22, 0), std(0xd6f6fc, 0.2, 0, 0x6cc8dc, 0.7), 60, false);
  // 앞장서는 큰 등
  const bigFrame = new Prop(join([new THREE.CylinderGeometry(0.3, 1.9, 1, 6).translate(0, 2.2, 0), new THREE.CylinderGeometry(1.35, 0.7, 0.5, 6).translate(0, -1.6, 0), ...Array.from({ length: 6 }, (_, i) => new THREE.CylinderGeometry(0.09, 0.09, 3.2, 5).translate(Math.cos(i / 6 * TAU) * 1.25, 0.1, Math.sin(i / 6 * TAU) * 1.25)), new THREE.TorusGeometry(0.4, 0.1, 5, 14).translate(0, 3.1, 0)]), brass(), 3), bigLamp = new Prop(new THREE.CylinderGeometry(1.05, 0.95, 2.6, 6), lampM(), 3, false);
  // 행렬의 사람들: 옷자락 · 망토 · 갓 · 손에 든 등
  const N = 78, robe = new Prop(lathe([[0.62, 0], [0.5, 0.9], [0.34, 1.7], [0.3, 1.95]], 9), std(0xd9c7a6, 0.9, 0, 0xffc070, 0.06), N), cape = new Prop(new THREE.LatheGeometry([[0.72, 0.75], [0.56, 1.4], [0.3, 1.98]].map(([x, y]) => new THREE.Vector2(x, y)), 9, 0.8, TAU - 1.6).rotateY(Math.PI / 2), clay(), N), hatP = new Prop(new THREE.ConeGeometry(0.98, 0.72, 12, 1, true).translate(0, 2.5, 0), std(0xead8aa, 0.8, 0, 0x5a4418, 0.35), N), pole = new Prop(join([new THREE.CylinderGeometry(0.05, 0.06, 3, 5).translate(0.62, 1.5, 0.5), new THREE.TorusGeometry(0.24, 0.05, 4, 12).translate(0.62, 3.2, 0.5)]), wood(), N), held = new Prop(new THREE.OctahedronGeometry(0.2, 0).scale(1, 1.3, 1).translate(0.62, 3.2, 0.5), lampM(), N, false);
  const props = [mark, markLamp, markTop, post, postLamp, tiny, staff, staffRing, staffGem, clod, rim, water, jet, drop, bigFrame, bigLamp, robe, cape, hatP, pole, held], sprites = [rings, glows, dust, shade, prints];
  group.add(...props.map((p) => p.mesh), ...sprites.map((p) => p.mesh), beams.mesh, sparks.mesh);
  const clock = new Clock(), burst = new Set<string>(), trail: Array<{ x: number; z: number; a: number; at: number }> = [], lastPrint = new Map<number, [number, number]>();

  const vfx: UltVfx = {
    group, kick: 0,
    update(st: BattleState, ctx: VfxCtx): void {
      const t = st.time, dt = clock.step(t), run = st.ultRuns?.find((r) => r.kind === 'endlessParade'), mechs = [st.mechanic, st.ally?.mechanic].filter((q): q is MechanicState => !!q);
      const stones = mechs.flatMap((q) => q.waystones ?? []), any = stones.length || st.springs?.length || st.units.some((u) => u.steps?.n || u.march);
      if (!any && !run && !st.wayFx?.length && !trail.length && sparks.live === 0) { if (group.visible) group.visible = false; return; }
      group.visible = true;
      for (const p of props) p.begin(); for (const p of sprites) p.begin(ctx.camera); beams.begin(ctx.camera);
      const G = ctx.ground, n3 = ctx.heavy ? 1 : 0.5, once = (k: string): boolean => { if (burst.has(k)) return false; burst.add(k); return true; };
      const spray = (x: number, y: number, z: number, n: number, v0: number, up: number, col: THREE.Color, seed: number) => { for (let j = 0; j < Math.ceil(n * n3); j++) { const a = hash(j, seed) * TAU, v = v0 * (0.5 + hash(j, 3) * 0.8); sparks.emit(x, y, z, Math.cos(a) * v, up * (0.5 + hash(j, 5) * 0.8), Math.sin(a) * v, 0.6 + hash(j, 7) * 0.6, 0.6, j % 3 ? col : PALE, 1, 9, 0.6, 0.8); } };

      // 이정표와 길가 등불
      for (const w of stones) {
        const x = w.x * S, z = w.y * S, y = G(x, z), age = t - w.at, left = w.until - t, k = smooth(age / 0.35) * smooth(left / 0.6), pop = 1 + 0.12 * Math.max(0, 1 - Math.abs(age - 0.36) / 0.12);
        const ang = Math.atan2(w.y - w.ay, w.x - w.ax);
        mark.put(x, y - 5 * (1 - k), z, 1.15 * pop, 1.15, 1.15 * pop, 0, -ang); markLamp.put(x, y - 5 * (1 - k), z, 1.15, 1.15, 1.15, 0, -ang); markTop.put(x, y - 5 * (1 - k), z, 1.15, 1.15, 1.15, 0, -ang);
        glows.add(x, y + 4.9, z, 7 + 0.5 * Math.sin(t * 3), LAMP, 0.5 * k); rings.add(x, y + 0.16, z, 14 * k, LAMP, 0.5, 0);
        if (age < 0.7) for (let j = 0; j < 7; j++) { const a = j / 7 * TAU; dust.add(x + Math.cos(a) * (1.4 + age * 4), y + 0.6, z + Math.sin(a) * (1.4 + age * 4), 2.6 + age * 3, DUST, 0.5 * (1 - age / 0.7)); }
        const dx = w.x - w.ax, dy = w.y - w.ay, d = Math.hypot(dx, dy) * S, n = Math.min(11, Math.floor(d / 6.5));
        for (let i = 1; i <= n; i++) for (const side of [-1, 1]) {
          const q = i / (n + 1), o = side * 5.2, px = (w.ax + dx * q) * S - Math.sin(ang) * o, pz = (w.ay + dy * q) * S + Math.cos(ang) * o, py = G(px, pz), up = smooth((age - 0.1 - i * 0.05) / 0.2) * smooth((left - 0.2 - (n - i) * 0.03) / 0.4);
          if (up <= 0) continue;
          post.put(px, py - 3 * (1 - up), pz, 1, 1, 1, 0, i); postLamp.put(px, py - 3 * (1 - up), pz, 1, 1, 1, 0, i); glows.add(px, py + 2.2 * up, pz, 3.1, LAMP, 0.4 * up);
        }
      }
      // 걷는 이의 발자국 · 걸음이 가득한 이의 등불
      let lit = 0;
      for (const u of st.units) {
        if (u.hp <= 0 || (!u.march && !u.steps?.n)) continue;
        const x = u.pos.x * S, z = u.pos.y * S;
        if (u.march) { const p = lastPrint.get(u.uid); if (!p || (p[0] - x) ** 2 + (p[1] - z) ** 2 > 5) { if (p) trail.push({ x: p[0], z: p[1], a: Math.atan2(z - p[1], x - p[0]), at: t }); lastPrint.set(u.uid, [x, z]); } }
        else if (lastPrint.size) lastPrint.delete(u.uid);
        if ((u.steps?.n ?? 0) >= 8 && lit < 60) { lit++; const h = G(x, z) + ctx.topOf(u) + 1.1 + 0.15 * Math.sin(t * 3 + u.uid); tiny.put(x, h, z, 1, 1, 1, 0, t + u.uid); glows.add(x, h, z, 2.3, LAMP, 0.45); }
      }
      while (trail.length && (t - trail[0].at > 2.2 || trail.length > 140 || trail[0].at > t)) trail.shift();
      for (const p of trail) prints.add(p.x, G(p.x, p.z) + 0.14, p.z, 1.9, LAMP, 1.1 * (1 - (t - p.at) / 2.2), -p.a);

      // 샘
      for (const w of st.springs ?? []) {
        const x = w.x * S, z = w.y * S, y = G(x, z), R = w.r * S, age = t - w.at, left = w.until - t, k = smooth(age / 0.4) * smooth(left / 0.6), r = R * 0.42 * k;
        water.put(x, y + 0.3, z, r, 1, r); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, s = (0.8 + hash(i, 4) * 0.45) * k; rim.put(x + Math.cos(a) * r * 1.05, y + 0.2, z + Math.sin(a) * r * 1.05, s, s, s, 0, -a + Math.PI / 2, hash(i, 2) * 0.4); }
        jet.put(x, y + 0.2, z, 2.1 * k, (6 + 0.6 * Math.sin(t * 7)) * k, 2.1 * k, 0, t * 2); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.4; jet.put(x + Math.cos(a) * r * 0.62, y + 0.2, z + Math.sin(a) * r * 0.62, 0.9 * k, (2.4 + Math.sin(t * 6 + i * 1.7)) * k, 0.9 * k, 0, t * 2 + i); }
        for (let i = 0; i < Math.round(20 * n3); i++) { const q = (t * 0.9 + hash(i, 6)) % 1, a = hash(i, 7) * TAU, v = r * (0.25 + hash(i, 8) * 0.6) * q; drop.put(x + Math.cos(a) * v, y + (5.6 * k) + 5 * q - 11 * q * q, z + Math.sin(a) * v, 1, 1, 1, t * 3, i); }
        for (let i = 0; i < 2; i++) { const q = (age * 0.5 + i * 0.5) % 1; rings.add(x, y + 0.42, z, r * 2 + (R * 2 - r * 2) * q, i ? FOAM : WATER, 0.8 * (1 - q) * k, 0); }
        rings.add(x, y + 0.15, z, R * 2, WATER, 0.55 * k, 0); glows.add(x, y + 3, z, 8, WATER, 0.28 * k);
      }

      for (const f of st.wayFx ?? []) {
        const age = t - f.at; if (age < 0) continue;
        const u = f.uid === undefined ? undefined : st.units.find((q) => q.uid === f.uid), x = (u?.pos.x ?? f.x) * S, z = (u?.pos.y ?? f.y) * S, y = G(x, z), R = f.r * S, key = `${f.kind}:${f.at}:${f.uid ?? f.x | 0}`;
        if (f.kind === 'bless') {
          if (age < 1) { const k = 1 - age; beams.add(x, y, z, x, y + 9 * smooth(age / 0.25), z, 2 * k, LAMP, 0.75 * k); rings.add(x, y + 0.18, z, 2 + 5 * smooth(age / 0.6), PALE, 1.1 * k, 0); if (once(key)) spray(x, y + 1.6, z, 9, 3, 7, LAMP, f.uid ?? 1); }
        } else if (f.kind === 'back') {
          if (age < 1) { const k = 1 - age; beams.add(x, y, z, x, y + 11, z, 3.2 * k, f.k ? LAMP : CLAY, 0.9 * k); rings.add(x, y + 0.18, z, f.k ? 7 * k : 7 * smooth(age), LAMP, 1.2 * k, 0); if (once(key)) spray(x, y + 1.6, z, 12, 4, 6, LAMP, f.k + 2); }
        } else if (f.kind === 'staff') {
          if (age < 2.2) { // 지팡이가 꽂힌 채 떨다가 땅으로 가라앉는다
            const q = Math.min(1, age / 0.1), out = smooth((age - 1.5) / 0.7), h = y + 14 * (1 - q) - 1.6 - out * 22, tilt = 0.1 + Math.sin(age * 38) * 0.05 * Math.exp(-age * 4), s = R / 11.5;
            staff.put(x, h, z, s, s, s, 0, 0.5, tilt); staffRing.put(x, h, z, s, s, s, 0, 0.5, tilt); staffGem.put(x, h, z, s, s, s, 0, 0.5, tilt); glows.add(x - Math.sin(tilt) * 18 * s, h + 18.2 * s, z, 8, LAMP, 0.6 * (1 - out));
          }
          if (age > 0.06 && once(key)) { vfx.kick = Math.max(vfx.kick, 0.05); spray(x, y + 0.6, z, 34, 10, 10, LAMP, 9); }
          if (age < 1.6) for (let j = 0; j < 22; j++) { const d = Math.max(0, age - 0.08), a = hash(j, 1) * TAU, v = 5 + hash(j, 2) * 7, r = R * 0.2 + v * Math.min(d, 0.8), hh = Math.max(0.15, 0.5 + (9 + hash(j, 4) * 6) * d - 17 * d * d), s = (0.35 + hash(j, 6) * 0.5) * (1 - smooth((age - 1.1) / 0.5)); clod.put(x + Math.cos(a) * r, y + hh, z + Math.sin(a) * r, s, s, s, d * 6 + j, j, d * 4); }
          if (age < 1.1) { const q = age / 1.1; for (let j = 0; j < 12; j++) { const a = j / 12 * TAU, r = R * (0.25 + 0.8 * smooth(q * 1.4)); dust.add(x + Math.cos(a) * r, y + 0.9 + q, z + Math.sin(a) * r, 3.6 + 4 * q, DUST, 0.6 * (1 - q)); } rings.add(x, y + 0.18, z, R * 2.05 * smooth(q * 2.2), PALE, 1.4 * (1 - q), 0); }
          shade.add(x, y + 0.12, z, R * 1.5, DARK, 0.6 * smooth(age / 0.1) * (1 - smooth((age - 2) / 1)));
        } else if (f.kind === 'light') {
          if (age < 2.6) {
            const k = smooth(age / 0.3) * (1 - smooth((age - 2.1) / 0.5)), h = y + 4 + 5.5 * smooth(age / 0.7);
            bigFrame.put(x, h, z, 1.35 * k, 1.35 * k, 1.35 * k, 0, t * 0.8); bigLamp.put(x, h, z, 1.35 * k, 1.35 * k, 1.35 * k, 0, t * 0.8); glows.add(x, h, z, 17, LAMP, 0.55 * k);
            for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + t * 0.7; beams.add(x + Math.cos(a) * 2, h, z + Math.sin(a) * 2, x + Math.cos(a) * R, y + 0.4, z + Math.sin(a) * R, 2.6, i % 2 ? LAMP : PALE, 0.42 * k); }
            for (let i = 0; i < 3; i++) { const q = age / 1.1 - i * 0.3; if (q > 0 && q < 1) rings.add(x, y + 0.18, z, R * 2 * smooth(q), LAMP, 1.1 * (1 - q), 0); }
            rings.add(x, y + 0.16, z, R * 2, LAMP, 0.45 * k, 0);
          }
        }
      }

      if (run) {
        const age = t - run.start, left = run.until - t, L = run.length * S, head = paradeHead(run, t) * S, c = Math.cos(run.ang), s = Math.sin(run.ang), ox = run.x * S, oz = run.y * S, W = PARADE.width * S, gap = 4.6, fade = smooth(left / 0.9);
        const at = (al: number, sd: number): [number, number] => [ox + c * al - s * sd, oz + s * al + c * sd];
        const rows = Math.ceil(L / gap), move = (age * 6.5) % gap;
        for (let r = 0; r < rows; r++) for (let ln = 0; ln < 3; ln++) {
          const al = r * gap + move + (ln === 1 ? gap / 2 : 0); if (al > head || al > L) continue;
          const id = r - Math.floor(age * 6.5 / gap) + 1000, k = smooth(al / 4) * smooth((L - al) / 4) * smooth((head - al + 1) / 3) * fade, [px, pz] = at(al, (ln - 1) * W * 0.58 + (hash(id, ln) - 0.5) * 1.6), py = G(px, pz), step = age * 7 + id * 1.7 + ln * 2, bob = Math.abs(Math.sin(step)) * 0.22, sc = (1.55 + hash(id, ln + 5) * 0.3) * k, ry = -run.ang, rz = Math.sin(step) * 0.05 - 0.05, rx = Math.sin(step) * 0.07;
          for (const p of [robe, cape, hatP, pole, held]) p.put(px, py + bob, pz, sc, sc, sc, rx, ry, rz);
          if (ln !== 1 || ctx.heavy) glows.add(px + (c * 0.62 - s * 0.5) * sc, py + bob + 3.2 * sc, pz + (s * 0.62 + c * 0.5) * sc, 3, LAMP, 0.45 * k);
        }
        for (const sd of [-1, 1]) { // 길 가장자리: 등불 기둥과 빛줄
          for (let al = 3; al < head; al += 9) { const [px, pz] = at(al, sd * W), py = G(px, pz), k = smooth((head - al) / 4) * fade; post.put(px, py - 3 * (1 - k), pz, 1.25, 1.25, 1.25); postLamp.put(px, py - 3 * (1 - k), pz, 1.25, 1.25, 1.25); glows.add(px, py + 2.7, pz, 3.6, LAMP, 0.35 * k); }
          const n = 8; for (let i = 0; i < n; i++) { const a0 = head * i / n, a1 = head * (i + 1) / n, [ax, az] = at(a0, sd * W), [bx, bz] = at(a1, sd * W); beams.add(ax, G(ax, az) + 0.25, az, bx, G(bx, bz) + 0.25, bz, 0.9, LAMP, 0.7 * fade); }
        }
        if (once(`parade:${run.start}`)) vfx.kick = Math.max(vfx.kick, 0.05);
        if (age < 1.6) { const [px, pz] = at(head, 0); glows.add(px, G(px, pz) + 3, pz, 20, PALE, 0.5 * (1 - age / 1.6)); }
      }
      if (burst.size > 256) burst.clear(); if (lastPrint.size > 200) lastPrint.clear();
      for (const p of props) p.end(); for (const p of sprites) p.end(); beams.end(); sparks.tick(dt, ctx.camera);
    },
    dispose(): void { for (const p of props) p.dispose(); for (const p of sprites) p.dispose(); beams.dispose(); sparks.dispose(); disposeTex(dot, ringT, band, puffT, printT); },
  };
  return vfx;
}
