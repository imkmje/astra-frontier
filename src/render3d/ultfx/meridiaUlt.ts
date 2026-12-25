/**
 * 메리디아 「해시계」 · 정각의 종 · 한낮 · 태엽 감기 · 차양 · 궁극기 「열두 번의 정오」 입체 연출 (그림만, 5.105)
 * 읽는 값: 장치 상태의 dial, state.dialFx (짧은 그림), state.ultRuns 의 twelveNoons.
 *
 *  · 해시계 : 흰 돌 받침과 놋쇠 세모 바늘(입체), 바닥에 새겨진 열두 눈금과 테, 바늘 끝에서 뻗는 부채꼴 볕.
 *  · 정오   : 부채꼴이 희게 달아오르고, 하늘에서 빛기둥이 바늘에 꽂힌다.
 *  · 열두 번의 정오: 커다란 눈금판이 바닥에 펼쳐지고, 한 시각씩 굵은 빛이 내리꽂힌다. 끝에 판 전체가 터진다.
 */
import * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import { handsOf, hourAngle, HOUR_HALF, mdDocOf, SHADE } from '../../engine/sundial';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, Sprites, bandTex, canvasTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { thinRing } from './fKit';

const SUN = new THREE.Color(0xffc24a), PALE = new THREE.Color(1.6, 1.4, 1.0), GOLD = new THREE.Color(0xffd27a), SHADOW = new THREE.Color(0x1c2440), TAU = Math.PI * 2;
const N = 28, M = 7;

/** 땅에 붙는 부채꼴 (반지름 1). 꼭짓점 색 a 로 가장자리를 옅게 한다. 매 프레임 땅 높이에 맞춰 다시 놓는다 */
class Wedge {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; pos: THREE.BufferAttribute; col: THREE.BufferAttribute;
  constructor(additive: boolean, order: number) {
    const g = new THREE.BufferGeometry(), idx: number[] = [];
    this.pos = new THREE.BufferAttribute(new Float32Array((N + 1) * (M + 1) * 3), 3); this.col = new THREE.BufferAttribute(new Float32Array((N + 1) * (M + 1) * 4), 4);
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    g.setAttribute('position', this.pos); g.setAttribute('color', this.col); g.setIndex(idx);
    this.mat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false;
  }
  set(ctx: VfxCtx, x: number, z: number, r: number, ang: number, half: number, col: THREE.Color, k: number, core = 1): void {
    this.mesh.visible = k > 0.004;
    if (!this.mesh.visible) return;
    for (let i = 0; i <= N; i++) {
      const u = (i / N) * 2 - 1, a = ang + u * half, ca = Math.cos(a), sa = Math.sin(a), edge = smooth((1 - Math.abs(u)) / 0.16), mid = 1 + core * Math.exp(-u * u * 26);
      for (let j = 0; j <= M; j++) {
        const q = j / M, d = r * q, px = x + ca * d, pz = z + sa * d, n = i * (M + 1) + j;
        this.pos.setXYZ(n, px, ctx.ground(px, pz) + 0.14, pz);
        this.col.setXYZW(n, col.r * mid, col.g * mid, col.b * mid, k * edge * (0.55 + 0.45 * q) * (j === M ? 0 : 1) * Math.min(1, q * 5 + 0.2));
      }
    }
    this.pos.needsUpdate = true; this.col.needsUpdate = true;
  }
  hide(): void { this.mesh.visible = false; }
  dispose(): void { this.mesh.geometry.dispose(); this.mat.dispose(); }
}
/** 돌 받침 + 놋쇠 세모 바늘 */
function dialBody(): THREE.Group {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: 0xd9cdb4, roughness: 0.85, metalness: 0.02, flatShading: true }), brass = new THREE.MeshStandardMaterial({ color: 0xc08a34, roughness: 0.3, metalness: 1, emissive: 0x7a4a10, emissiveIntensity: 0.7 });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, y = 0): THREE.Mesh => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  add(new THREE.CylinderGeometry(2.5, 2.9, 0.5, 12), stone, 0.15); add(new THREE.CylinderGeometry(1.9, 2.2, 0.5, 12), stone, 0.6);
  add(new THREE.TorusGeometry(2.05, 0.12, 6, 32).rotateX(Math.PI / 2), brass, 0.86);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = add(new THREE.BoxGeometry(i % 3 ? 0.35 : 0.6, 0.12, 0.14), brass, 0.88); b.position.x = Math.cos(a) * 1.6; b.position.z = Math.sin(a) * 1.6; b.rotation.y = -a; }
  // 바늘: 볕이 뻗는 쪽(+x)으로 기운 큰 세모
  const sh = new THREE.Shape([new THREE.Vector2(-1.3, 0), new THREE.Vector2(1.1, 0), new THREE.Vector2(1.5, 3.9)]);
  const n = new THREE.Group(); n.name = 'needle'; n.position.y = 0.84; g.add(n);
  const nd = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.26, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 }).translate(0, 0, -0.13), brass); nd.castShadow = true; n.add(nd);
  return g;
}

export function makeMeridiaUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const ringT = thinRing(0.05), dot = softDot(), band = bandTex();
  // 눈금판: 두 겹 테 + 분 눈금 + 열두 시각의 굵은 눈금
  const faceT = canvasTex(512, (g, c) => {
    g.strokeStyle = '#fff'; g.lineCap = 'butt';
    for (const [r, w] of [[0.965, 5], [0.86, 2.5], [0.4, 2.5]] as const) { g.lineWidth = w; g.beginPath(); g.arc(c, c, c * r, 0, TAU); g.stroke(); }
    for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, h = i % 5 === 0, q = i % 15 === 0; g.lineWidth = q ? 13 : h ? 7 : 2.5; g.globalAlpha = h ? 1 : 0.6; g.beginPath(); g.moveTo(c + Math.cos(a) * c * (q ? 0.7 : h ? 0.76 : 0.89), c + Math.sin(a) * c * (q ? 0.7 : h ? 0.76 : 0.89)); g.lineTo(c + Math.cos(a) * c * 0.95, c + Math.sin(a) * c * 0.95); g.stroke(); }
  });
  const faces = new Sprites(5, faceT, true, true, 5), rings = new Sprites(40, ringT, true, true, 6), glows = new Sprites(260, dot, false, true, 9), beams = new Beams(80, band, true, 8);
  const sparks = new Sparks(320, dot, true);
  const lights = Array.from({ length: 4 }, () => new Wedge(true, 7)), shades = [new Wedge(false, 4), new Wedge(false, 4)], strikes = Array.from({ length: 3 }, () => new Wedge(true, 7));
  const bodies = [dialBody(), dialBody()];
  for (const b of bodies) { b.visible = false; group.add(b); }
  for (const w of [...lights, ...shades, ...strikes]) group.add(w.mesh);
  group.add(faces.mesh, rings.mesh, glows.mesh, beams.mesh, sparks.mesh);
  const sprites = [faces, rings, glows], clock = new Clock(), burst = new Set<string>();

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time, dt = clock.step(t), list = state.dialFx;
      const dials = ([['player', state.mechanic.dial], ['allyAI', state.ally?.mechanic?.dial]] as const);
      const run = state.ultRuns?.find((r) => r.kind === 'twelveNoons');
      if (!dials[0][1] && !dials[1][1] && !run && !list?.length && sparks.live === 0) { if (group.visible) group.visible = false; return; }
      group.visible = true;
      for (const s of sprites) s.begin(ctx.camera);
      beams.begin(ctx.camera);
      const once = (key: string): boolean => { if (burst.has(key)) return false; burst.add(key); return true; };
      const n3 = ctx.heavy ? 1 : 0.5;
      const pillar = (x: number, y: number, z: number, h: number, w: number, k: number): void => { beams.add(x, y, z, x, y + h, z, w, SUN, 0.75 * k); beams.add(x, y, z, x, y + h, z, w * 0.36, PALE, 1.2 * k); };

      dials.forEach(([who, d], i) => {
        const body = bodies[i];
        body.visible = !!d;
        if (!d) { lights[i * 2].hide(); lights[i * 2 + 1].hide(); shades[i].hide(); return; }
        const x = d.x * S, z = d.y * S, y = ctx.ground(x, z), R = d.reach * S, up = smooth((t - d.born) / 0.7), noon = d.noonUntil > t, near = noon ? smooth((d.noonUntil - t) / 0.5) : 0;
        body.position.set(x, y - 3.2 * (1 - up), z); body.getObjectByName('needle')!.rotation.y = -d.ang;
        faces.add(x, y + 0.13, z, R * 2, GOLD, (0.4 + 0.2 * near) * up, 0);
        const hands = handsOf(state, d, who), still = mdDocOf(state, who) === 'still' ? Math.min(1, (t - d.since) / 10) : 0, k = (0.36 + 0.3 * near + 0.24 * still) * up * (hands.length > 1 ? 0.85 : 1);
        for (let h = 0; h < 2; h++) {
          const w = lights[i * 2 + h], a = hands[h];
          if (a === undefined) { w.hide(); continue; }
          w.set(ctx, x, z, R, a, d.half, SUN, k, 0.8 + near);
          // 볕살: 바늘 끝에서 땅으로 비스듬히
          const ty = y + 4.7; for (const u of [-0.7, 0, 0.7]) { const q = a + u * d.half, ex = x + Math.cos(q) * R * 0.93, ez = z + Math.sin(q) * R * 0.93; beams.add(x + Math.cos(a) * 1.5, ty, z + Math.sin(a) * 1.5, ex, ctx.ground(ex, ez) + 0.2, ez, u ? 0.9 : 1.5, SUN, (0.2 + 0.3 * near) * up); }
          const c = Math.round(12 * n3); for (let j = 0; j < c; j++) { const q = (t * (0.3 + hash(j, 3) * 0.3) + hash(j, 7)) % 1, b = a + (hash(j, 1) - 0.5) * 1.7 * d.half, r = R * (0.15 + 0.8 * hash(j, 5)), px = x + Math.cos(b) * r, pz = z + Math.sin(b) * r; glows.add(px, ctx.ground(px, pz) + 0.3 + q * 3, pz, 0.42, PALE, 0.9 * Math.sin(q * Math.PI) * up); }
        }
        glows.add(x + Math.cos(d.ang) * 1.5, y + 4.8, z + Math.sin(d.ang) * 1.5, 3.4 + near * 3, PALE, (0.7 + 0.4 * near) * up);
        if (near > 0) pillar(x + Math.cos(d.ang) * 1.5, y + 4.6, z + Math.sin(d.ang) * 1.5, 34, 2.4, near);
        if (t < d.windUntil) for (let j = 0; j < 3; j++) { const q = (t * 1.6 + j / 3) % 1; rings.add(x, y + 0.2, z, R * 2 * (0.3 + 0.7 * q), GOLD, 0.6 * Math.sin(q * Math.PI), 0); }
        if (mdDocOf(state, who) === 'shade') shades[i].set(ctx, x, z, R, d.ang + Math.PI, SHADE.half, SHADOW, 0.5 * up, 0); else shades[i].hide();
      });

      if (list) for (const f of list) {
        const age = t - f.at;
        if (age < 0) continue;
        const x = f.x * S, z = f.y * S, y = ctx.ground(x, z), R = f.r * S, key = `${f.kind}:${f.at}:${f.x | 0}:${f.y | 0}`;
        const spray = (n: number, sp: number, u: number, size: number): void => { const c = Math.ceil(n * n3); for (let j = 0; j < c; j++) { const a = hash(j, f.x) * TAU, q = sp * (0.4 + hash(f.y, j)); sparks.emit(x, y + 1, z, Math.cos(a) * q, u * (0.4 + hash(j, 4)), Math.sin(a) * q, size * (0.6 + hash(j, 6) * 0.8), 0.8, j % 2 ? SUN : PALE, 1, 6, 0.8, 0.8); } };
        if (f.kind === 'raise') { if (once(key)) { spray(20, 9, 7, 0.6); vfx.kick = Math.max(vfx.kick, 0.02); } if (age < 0.8) rings.add(x, y + 0.2, z, R * 2 * smooth(age / 0.7), PALE, 1.1 * (1 - age / 0.8), 0); }
        else if (f.kind === 'noon') { if (once(key)) vfx.kick = Math.max(vfx.kick, 0.02); if (age < 0.5) { const q = R * smooth(age / 0.4), px = x + Math.cos(f.ang) * q, pz = z + Math.sin(f.ang) * q; glows.add(px, ctx.ground(px, pz) + 1, pz, 8, PALE, 1 - age / 0.5); } }
        else if (f.kind === 'chime') { if (once(key)) spray(14, 12, 5, 0.5); if (age < 1) for (let i = 0; i < 2; i++) { const q = Math.min(1, Math.max(0, age * 1.4 - i * 0.22)); rings.add(x, y + 0.25, z, R * 2 * smooth(q), i ? GOLD : PALE, 1.4 * (1 - q), 0); } }
        else if (f.kind === 'wind') { if (once(key)) spray(16, 8, 9, 0.5); }
        else if (f.kind === 'flare') {
          if (once(key)) { spray(26, 11, 10, 0.7); vfx.kick = Math.max(vfx.kick, 0.03); }
          if (age < 0.7) { const k = 1 - age / 0.7; pillar(x, y, z, 32, 5.5 * (0.4 + 0.6 * k), k); glows.add(x, y + 1.5, z, R * 2, SUN, 0.9 * k); rings.add(x, y + 0.2, z, R * 2 * smooth(age / 0.35), PALE, 1.2 * k, 0); }
        } else if (f.kind === 'awning') { if (age < 1.6) { const k = 1 - age / 1.6; rings.add(x, y + 0.2, z, R * 2 * smooth(age / 0.5), GOLD, 0.95 * k, 0); const c = Math.round(20 * n3); for (let j = 0; j < c; j++) { const a = hash(j, 2) * TAU, r = R * Math.sqrt(hash(j, 9)), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; glows.add(px, ctx.ground(px, pz) + 0.4 + age * 2.6, pz, 0.65, GOLD, 0.9 * k); } } }
        else if (f.kind === 'twelve') {
          if (once(key)) { spray(60, 24, 14, 0.9); vfx.kick = Math.max(vfx.kick, 0.08); }
          if (age < 1.2) { const q = age / 1.2; faces.add(x, y + 0.14, z, R * 2 * (1 + 0.12 * q), PALE, 1.5 * (1 - q), 0); for (let i = 0; i < 3; i++) rings.add(x, y + 0.25, z, R * 2.1 * smooth(q * 1.8 - i * 0.15), PALE, 1.4 * (1 - q), 0); pillar(x, y, z, 60, 14 * (1 - q), 1 - q); glows.add(x, y + 3, z, R * 1.5, SUN, 0.8 * (1 - q)); }
        }
      }

      // 열두 번의 정오
      const hours = run && list ? list.filter((f) => f.kind === 'hour' && t - f.at < 0.75).slice(-3) : [];
      strikes.forEach((w, i) => { const f = hours[i]; if (!f) { w.hide(); return; } const a = t - f.at; w.set(ctx, f.x * S, f.y * S, f.r * S, f.ang, HOUR_HALF, SUN, 0.95 * (1 - smooth(a / 0.75)), 1.4); });
      if (run) {
        const x = run.x * S, z = run.y * S, y = ctx.ground(x, z), R = run.reach * S, up = smooth((t - run.start) / 0.8);
        faces.add(x, y + 0.14, z, R * 2 * (0.4 + 0.6 * up), GOLD, 1.0 * up, 0); rings.add(x, y + 0.2, z, R * 2, PALE, 0.8 * up, 0);
        // 이미 친 시각에는 불빛이 남는다
        for (let h = 0; h < run.hour; h++) { const a = hourAngle(h), px = x + Math.cos(a) * R * 0.94, pz = z + Math.sin(a) * R * 0.94, py = ctx.ground(px, pz); glows.add(px, py + 1.2, pz, 3.2, PALE, 0.95); beams.add(px, py, pz, px, py + 5, pz, 0.7, SUN, 0.8); }
        glows.add(x, y + 15, z, 7 + Math.sin(t * 5) * 0.5, SUN, 0.5 * up); glows.add(x, y + 15, z, 3.2, PALE, 0.9 * up);
        for (const f of hours) { const a = t - f.at, k = 1 - a / 0.75, px = x + Math.cos(f.ang) * R * 0.55, pz = z + Math.sin(f.ang) * R * 0.55, py = ctx.ground(px, pz); if (once(`h:${f.at}`)) { vfx.kick = Math.max(vfx.kick, 0.03); const c = Math.ceil(16 * n3); for (let j = 0; j < c; j++) { const r = R * (0.2 + 0.75 * hash(j, 3)), b = f.ang + (hash(j, 5) - 0.5) * HOUR_HALF * 1.6, qx = x + Math.cos(b) * r, qz = z + Math.sin(b) * r; sparks.emit(qx, ctx.ground(qx, qz) + 0.4, qz, 0, 5 + hash(j, 8) * 7, 0, 0.7, 0.8, j % 2 ? SUN : PALE, 1, 6, 0.8, 0.8); } } beams.add(x, y + 15, z, px, py, pz, 7 * k, SUN, 0.9 * k); beams.add(x, y + 15, z, px, py, pz, 2.4 * k, PALE, 1.4 * k); }
      }
      if (burst.size > 256) burst.clear();
      for (const s of sprites) s.end();
      beams.end();
      sparks.tick(dt, ctx.camera);
    },
    dispose(): void {
      for (const s of sprites) s.dispose();
      for (const w of [...lights, ...shades, ...strikes]) w.dispose();
      for (const b of bodies) b.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
      beams.dispose(); sparks.dispose(); disposeTex(ringT, dot, band, faceT);
    },
  };
  return vfx;
}
