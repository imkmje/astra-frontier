/**
 * 에딕트 「명령문」 · 밑줄 · 예외 조항 · 다시 읽기 · 궁극기 「마지막 줄을 지운다」 입체 연출 (그림만, 6.1)
 * 읽는 값: state.writFx, writ(명령문), underline, 병력의 exemptUntil, ultRuns 의 lastLine.
 *
 *  · 명령문 바꾸기    : 병력마다 머리 위로 세 줄의 글이 타자기처럼 찍히고, 발밑에 고른 「어떻게」의 표시가 퍼진다.
 *  · 걸린 명령문      : 발밑에 짧은 표시. 쏜다=앞을 가리키는 꺾쇠, 막는다=앞을 막은 호, 쫓는다=뒤로 흐르는 세 줄. 늘 보이므로 옅게, 다 쌓이면 또렷하게.
 *  · 밑줄            : 적의 발밑으로 굵은 불줄이 그어지고, 아군마다 가는 조준선이 이어진다.
 *  · 예외 조항        : 바닥에 네모 꺾쇠 괄호가 서고, 안의 아군을 반투명한 여섯 면 덮개가 감싼다.
 *  · 다시 읽기        : 병력마다 가로 빛줄이 위에서 아래로 두 번 훑는다.
 *  · 마지막 줄을 지운다: 하늘에 세 줄의 큰 명령문이 뜨고, 셋째 줄을 빛줄이 그어 부순다. 부서진 글자가 쏟아져 병력에게 스민다.
 */
import * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, Sprites, bandTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { thinRing } from './fKit';

const C = (h: number) => new THREE.Color(h), TAU = Math.PI * 2;
const AMBER = C(0xff8a14), PALE = C(0xffe0a8), HOT = C(0xff5a22);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3();
class Prop {
  readonly mesh: THREE.InstancedMesh; private n = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private readonly max: number, order = 0) { this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = order; }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, sx: number, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0): void { if (this.n >= this.max || Math.abs(sx) < 0.01 || Math.abs(sy) < 0.01) return; this.mesh.setMatrixAt(this.n++, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz))); }
  end(): void { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
/** 글자 자리 (0~1 안의 시작·길이): 줄마다 낱말 길이가 다르다 */
const WORDS: number[][][] = [[[0, 0.2], [0.24, 0.13], [0.41, 0.3], [0.75, 0.25]], [[0, 0.12], [0.16, 0.34], [0.54, 0.18], [0.76, 0.14]], [[0, 0.28], [0.32, 0.2], [0.56, 0.44]]];

export function makeEdictUlt(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const dot = softDot(), ringT = thinRing(0.07), band = bandTex();
  const rings = new Sprites(70, ringT, true, true, 6), glows = new Sprites(160, dot, false, true, 9), pools = new Sprites(110, dot, true, false, 4);
  const lines = new Beams(1400, band, false, 10), light = new Beams(200, band, true, 9), sparks = new Sparks(320, dot, true);
  // 철판 글자: 얇은 쇠막대. 달궈진 듯 스스로 빛난다
  const letter = new Prop(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x6b5a3a, roughness: 0.5, metalness: 0.5, emissive: 0xff8a1e, emissiveIntensity: 1.5 }), 260, 3);
  const plate = new Prop(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x4a4d45, roughness: 0.6, metalness: 0.55, emissive: 0x1a1408, emissiveIntensity: 1, flatShading: true }), 90, 2);
  const shell = new Prop(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb44a, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), 50, 8);
  const props = [letter, plate, shell], sprites = [rings, glows, pools];
  group.add(...props.map((p) => p.mesh), ...sprites.map((p) => p.mesh), lines.mesh, light.mesh, sparks.mesh);
  const clock = new Clock(), burst = new Set<string>();

  const vfx: UltVfx = {
    group, kick: 0,
    update(st: BattleState, ctx: VfxCtx): void {
      const t = st.time, dt = clock.step(t), run = st.ultRuns?.find((r) => r.kind === 'lastLine');
      const exempted = st.units.some((u) => u.hp > 0 && (u.exemptUntil ?? 0) > t);
      if (!st.writ && !st.writFx?.length && !st.underline && !run && !exempted && sparks.live === 0) { group.visible = false; return; }
      group.visible = true;
      for (const p of props) p.begin(); for (const p of sprites) p.begin(ctx.camera); lines.begin(ctx.camera); light.begin(ctx.camera);
      const G = ctx.ground, n3 = ctx.heavy ? 1 : 0.55, once = (k: string): boolean => { if (burst.has(k)) return false; burst.add(k); return true; };
      const line = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, col: THREE.Color, k: number) => { if (k > 0.04) lines.add(ax, ay, az, bx, by, bz, w, col, k); };
      const cam = ctx.camera.position, face = (x: number, z: number) => Math.atan2(-(cam.z - z), cam.x - x);
      // 땅에 붙인 획: 몸 기준 앞(f)·옆(s) 자리
      const floor = (x: number, z: number, a: number, f0: number, s0: number, f1: number, s1: number, w: number, col: THREE.Color, k: number) => { const c = Math.cos(a), n = Math.sin(a), ax = x + c * f0 - n * s0, az = z + n * f0 + c * s0, bx = x + c * f1 - n * s1, bz = z + n * f1 + c * s1; line(ax, G(ax, az) + 0.16, az, bx, G(bx, bz) + 0.16, bz, w, col, k); };
      const fxOf = (kind: string, who: string) => { let at = -99; for (const f of st.writFx ?? []) if (f.kind === kind && f.who === who) at = Math.max(at, f.at); return t - at; };

      const since: Record<string, { write: number; full: number; reread: number }> = {};
      for (const who of ['player', 'allyAI']) since[who] = { write: fxOf('write', who), full: fxOf('full', who), reread: fxOf('reread', who) };
      let shown = 0;
      for (const u of st.units) {
        if (u.hp <= 0 || u.side !== 'player') continue; const x = u.pos.x * S, z = u.pos.y * S, y = G(x, z), r = u.radius * S;
        const w = (u.controller === 'player' || u.controller === 'allyAI') && u.stats.moveSpeed > 0 ? st.writ?.[u.controller] : undefined;
        if (w && shown < 60) {
          shown++; const ag = since[u.controller], all = !!run && run.who === u.controller && t < run.until, a = u.facing, R = r + 0.75, boost = (w.boostUntil ?? 0) > t, k = Math.min(1, (all || boost ? 1 : w.full ? 0.95 : 0.62) + 0.5 * Math.max(0, 1 - ag.write / 1.2)), W = all || boost ? 0.34 : w.full ? 0.28 : 0.22, acts = all ? ['shoot', 'guard', 'chase'] : w.acts;
          if (acts.includes('shoot')) for (const s of [-1, 1]) { const f = R + 0.95 + 0.1 * Math.sin(t * 3); floor(x, z, a, f, 0, f - 0.55, s * 0.55, W, AMBER, k); if (boost || all) floor(x, z, a, f + 0.5, 0, f - 0.05, s * 0.55, W, PALE, k * 0.8); }
          if (acts.includes('guard')) for (let i = -3; i < 3; i++) { const b = i * 0.26, c = b + 0.24, q = R + 0.35; floor(x, z, a, Math.cos(b) * q, Math.sin(b) * q, Math.cos(c) * q, Math.sin(c) * q, W * 1.25, i % 2 ? AMBER : PALE, k); const ca = Math.cos(a), sa = Math.sin(a), px = (o: number) => x + (ca * Math.cos(o) - sa * Math.sin(o)) * q, pz = (o: number) => z + (sa * Math.cos(o) + ca * Math.sin(o)) * q; line(px(b), y + 0.95, pz(b), px(c), y + 0.95, pz(c), W * 0.7, PALE, k * 0.75); }
          if (acts.includes('chase')) for (const s of [-0.6, 0, 0.6]) { const q = (t * 1.6 + s + 2) % 1, b = -(R + 0.1 + q * 0.5), L = 1.5 - Math.abs(s) * 0.8; floor(x, z, a, b, s * R, b - L, s * R, W, AMBER, k * (1 - q * 0.6)); }
          // 머리 위 글 세 줄이 찍힌다
          if (ag.write < 1.15 && shown < 26) { const g = face(x, z), sx = -Math.sin(g), sz = -Math.cos(g), ty = y + 2.5 + r * 2.1, kk = 1 - smooth((ag.write - 0.75) / 0.4); for (let i = 0; i < 3; i++) for (const [o, l] of WORDS[i]) { const q = smooth((ag.write - i * 0.14 - o * 0.16) / 0.06); if (q <= 0) continue; const W2 = 2.1, yy = ty + 0.62 - i * 0.34; line(x + sx * (o - 0.5) * W2, yy, z + sz * (o - 0.5) * W2, x + sx * (o + l * q - 0.5) * W2, yy, z + sz * (o + l * q - 0.5) * W2, 0.2, i === 2 ? PALE : AMBER, kk); } }
          if (ag.full < 0.9) { rings.add(x, y + 0.2, z, (r + 1.1) * 2 * (0.7 + 0.6 * smooth(ag.full / 0.5)), AMBER, 1.5 * (1 - ag.full / 0.9), 0); glows.add(x, y + 1.3, z, 4 + r * 2, PALE, 0.6 * (1 - ag.full / 0.9)); }
          if (ag.reread < 1.3) { const q = (ag.reread / 0.65) % 1, H = 1.8 + r * 1.9, yy = y + H * (1 - q), g = face(x, z), sx = -Math.sin(g) * (r + 0.7), sz = -Math.cos(g) * (r + 0.7); line(x - sx, yy, z - sz, x + sx, yy, z + sz, 0.3, PALE, 1 - q * 0.4); light.add(x - sx, yy, z - sz, x + sx, yy, z + sz, 1.5, AMBER, 0.7 * (1 - q)); }
          if (boost) pools.add(x, y + 0.08, z, (r + 1) * 2.6, AMBER, 0.24);
        }
        // 예외 조항: 여섯 면 덮개
        if ((u.exemptUntil ?? 0) > t) { const left = u.exemptUntil! - t, k = smooth(left / 0.35), R = (r * 1.15 + 0.75) * (0.9 + 0.1 * k), H = 2.1 + r * 1.9; shell.put(x, y + H / 2, z, R * k, H, R * k, 0, t * 0.25 + u.uid, 0); for (const yy of [0.12, H]) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU - t * 0.25 - u.uid, b = a + TAU / 6; line(x + Math.cos(a) * R, y + yy, z + Math.sin(a) * R, x + Math.cos(b) * R, y + yy, z + Math.sin(b) * R, 0.1, yy > 1 ? PALE : AMBER, 0.8 * k); } }
      }

      // 밑줄: 불줄과 조준선
      const ul = st.underline, mark = ul && t < ul.until ? st.units.find((e) => e.uid === ul.uid && e.hp > 0) : undefined;
      if (ul && mark) {
        const age = t - ul.from, k = smooth((ul.until - t) / 0.4), x = mark.pos.x * S, z = mark.pos.y * S, r = mark.radius * S, g = face(x, z), sx = -Math.sin(g), sz = -Math.cos(g), fx = Math.cos(g), fz = -Math.sin(g), W = r * 1.35 + 1.6, d = r + 1.0, bx = x + fx * d, bz = z + fz * d, q = smooth(age / 0.3), ex = -W + 2 * W * q;
        for (let j = 0; j < 2; j++) { const o = j * 0.5, cx = bx + fx * o, cz = bz + fz * o, y = G(cx, cz) + 0.24; line(cx - sx * W, y, cz - sz * W, cx + sx * ex, y, cz + sz * ex, j ? 0.16 : 0.46, j ? PALE : AMBER, k * (j ? 0.8 : 1)); if (!j) light.add(cx - sx * W, y, cz - sz * W, cx + sx * ex, y, cz + sz * ex, 2, HOT, 0.55 * k); }
        if (age < 0.32) { const px = bx + sx * ex, pz = bz + sz * ex, y = G(px, pz) + 0.4; glows.add(px, y, pz, 3.4, PALE, 1); for (let j = 0; j < 3 * n3; j++) sparks.emit(px, y, pz, (hash(j, age * 99) - 0.5) * 7, 3 + 4 * hash(j, age * 57), (hash(j, age * 31) - 0.5) * 7, 0.45, 0.6, j % 2 ? AMBER : PALE); }
        for (let i = 0; i < 4; i++) { const px = bx + sx * (hash(i, Math.floor(t * 3 + i * 0.25)) * 2 - 1) * W, pz = bz + sz * (hash(i, Math.floor(t * 3 + i * 0.25)) * 2 - 1) * W, f = (t * 3 + i * 0.25) % 1; glows.add(px, G(px, pz) + 0.3 + f * 1.4, pz, 0.7 * (1 - f), HOT, 0.8 * k); } // 잔불
        let n = 0; for (const u of st.units) { if (u.hp <= 0 || u.side !== 'player' || u.targetUid !== mark.uid || n >= 24) continue; n++; const ux = u.pos.x * S, uz = u.pos.y * S, uy = G(ux, uz) + 1.3, my = G(x, z) + 1.2 + r * 0.5, f = (t * 1.3 + u.uid * 0.37) % 1, f2 = Math.min(1, f + 0.16); line(ux + (x - ux) * f, uy + (my - uy) * f, uz + (z - uz) * f, ux + (x - ux) * f2, uy + (my - uy) * f2, uz + (z - uz) * f2, 0.1, AMBER, 0.6 * k); }
      }

      for (const f of st.writFx ?? []) {
        const age = t - f.at; if (f.kind !== 'seal' || age < 0 || age > 1.5) continue;
        // 네모 꺾쇠 괄호가 땅에서 선다
        const x = f.x * S, z = f.y * S, R = f.r * S, k = smooth(age / 0.16) * (1 - smooth((age - 0.95) / 0.5)), g = face(x, z) + Math.PI / 2, y = G(x, z), H = 2.6 * k;
        for (const s of [-1, 1]) for (const e of [-1, 1]) { const c = Math.cos(g), n = -Math.sin(g), px = x + c * s * R - n * e * R * 0.72, pz = z + n * s * R + c * e * R * 0.72, qx = px - c * s * R * 0.34, qz = pz - n * s * R * 0.34, mx = px + n * e * R * 0.4, mz = pz - c * e * R * 0.4; for (const h of [0.15, H]) { line(px, G(px, pz) + h, pz, qx, G(qx, qz) + h, qz, 0.3, h > 1 ? PALE : AMBER, k); line(px, G(px, pz) + h, pz, mx, G(mx, mz) + h, mz, 0.3, h > 1 ? PALE : AMBER, k); } light.add(px, G(px, pz), pz, px, G(px, pz) + H * 1.6, pz, 1.3, AMBER, 0.8 * k); }
        rings.add(x, y + 0.2, z, R * 2 * smooth(age / 0.4), AMBER, 1.1 * (1 - age / 1.5), 0); pools.add(x, y + 0.08, z, R * 2.2, AMBER, 0.25 * k);
      }

      if (run && run.kind === 'lastLine') {
        // 하늘의 명령문: 세 줄 쇠글자판. 셋째 줄을 빛줄이 긋고, 부서진 글자가 병력에게 쏟아진다
        const age = t - run.start, left = run.until - t, x = run.x * S, z = run.y * S, g = face(x, z), nx = Math.cos(g), nz = -Math.sin(g), sx = -nz, sz = nx, cut = 1.15, by = G(x, z) + 10.5, W = 16, bx = x - nx * 5, bz = z - nz * 5, out = smooth((age - 3.1) / 0.7), show = smooth(age / 0.35) * (1 - out);
        if (show > 0.01) for (let i = 0; i < 3; i++) {
          const yy = by + 3.2 - i * 3.2 + Math.sin(t * 1.3 + i) * 0.1, gone = i === 2 ? smooth((age - cut) / 0.3) : 0, drop = (1 - smooth((age - i * 0.12) / 0.3)) * 5;
          if (gone < 0.5) plate.put(bx - nx * 0.5, yy + drop, bz - nz * 0.5, 0.35, 2.5 * show, W * 1.08, 0, g, 0);
          if (gone < 0.5) for (const s of [-1, 1]) plate.put(bx + sx * s * W * 0.52, yy + drop, bz + sz * s * W * 0.52, 0.7, 2.7 * show, 0.5, 0, g, 0);
          WORDS[i].forEach(([o, l], j) => { const q = smooth((age - 0.25 - i * 0.14 - o * 0.2) / 0.08); if (q <= 0) return; const u0 = (o + l / 2 - 0.5) * W * 0.96, L = l * W * 0.9;
            if (i < 2 || age < cut + o * 0.25) letter.put(bx + nx * 0.1 + sx * u0, yy + drop, bz + nz * 0.1 + sz * u0, 0.5, 0.95 * q * show, L, 0, g, 0);
            else { const b = age - cut - o * 0.25; for (let p = 0; p < 7; p++) { const v = u0 + (p / 6 - 0.5) * L, h = yy + 2.5 * b - 9 * b * b + hash(p, j) * b * 3, e = 1 - smooth((b - 0.7) / 0.5); if (h > G(x, z) && e > 0) letter.put(bx + sx * v + nx * b * (5 + 5 * hash(p, j + 7)), h, bz + sz * v + nz * b * (5 + 5 * hash(p, j + 7)), 0.5 * e, 0.8 * e, 0.7 * e, b * (4 + p), g + b * 3, b * 5); } } });
        }
        if (age > cut - 0.12 && age < cut + 0.55) { const q = smooth((age - cut + 0.12) / 0.34), yy = by - 3.2, k = 1 - smooth((age - cut - 0.25) / 0.3), a0 = -W * 0.6, a1 = a0 + W * 1.2 * q; line(bx + nx + sx * a0, yy, bz + nz + sz * a0, bx + nx + sx * a1, yy, bz + nz + sz * a1, 0.9, PALE, k); light.add(bx + nx + sx * a0, yy, bz + nz + sz * a0, bx + nx + sx * a1, yy, bz + nz + sz * a1, 4.5, HOT, k); glows.add(bx + nx + sx * a1, yy, bz + nz + sz * a1, 9, PALE, k); for (let j = 0; j < 6 * n3; j++) sparks.emit(bx + nx + sx * a1, yy, bz + nz + sz * a1, (hash(j, age * 91) - 0.5) * 12, -2 - 8 * hash(j, age * 37), (hash(j, age * 53) - 0.5) * 12, 0.8, 1, j % 2 ? AMBER : PALE); }
        if (age > cut && once(`cut:${run.start}`)) vfx.kick = Math.max(vfx.kick, 0.14);
        glows.add(bx, by, bz, 30, AMBER, 0.28 * show);
        const fall = smooth((age - cut - 0.35) / 0.4), k2 = fall * smooth(left / 0.5); let n = 0;
        for (const u of st.units) { if (u.hp <= 0 || u.controller !== run.who || n >= 40 || u.stats.moveSpeed <= 0) continue; n++; const ux = u.pos.x * S, uz = u.pos.y * S, uy = G(ux, uz), r = u.radius * S;
          if (age > cut + 0.35 && age < cut + 1.2) { const q = 1 - smooth((age - cut - 0.35) / 0.85); light.add(ux, uy, uz, ux, uy + 22 * q + 1, uz, 1.9, AMBER, q); line(ux, uy, uz, ux, uy + 16 * q, uz, 0.3, PALE, q); rings.add(ux, uy + 0.2, uz, (r + 1.3) * 2.4 * (1.2 - q * 0.6), AMBER, 1.6 * q, 0); }
          pools.add(ux, uy + 0.08, uz, (r + 1.1) * 2.8, AMBER, 0.34 * k2); for (let i = 0; i < 3; i++) { const a = t * 2.2 + i * TAU / 3 + u.uid, R = r + 0.9, yy = uy + 0.7 + i * 0.55 * (0.8 + r * 0.3), L = 0.5; line(ux + Math.cos(a) * R, yy, uz + Math.sin(a) * R, ux + Math.cos(a + L) * R, yy, uz + Math.sin(a + L) * R, 0.2, i === 2 ? PALE : AMBER, k2); } }
      }
      if (burst.size > 300) burst.clear();
      for (const p of props) p.end(); for (const p of sprites) p.end(); lines.end(); light.end(); sparks.tick(dt, ctx.camera);
    },
    dispose(): void { for (const p of props) p.dispose(); for (const p of sprites) p.dispose(); lines.dispose(); light.dispose(); sparks.dispose(); disposeTex(dot, ringT, band); },
  };
  return vfx;
}
