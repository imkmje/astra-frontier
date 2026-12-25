/**
 * 시구르 「도끼 던지기」 · 장작 패기 · 나무 쓰러뜨리기 · 나무꾼의 호통 · 궁극기 「천년목」 입체 연출 (그림만, 5.114)
 * 읽는 값: 장치 상태의 axes (날아감·꽂힘·돌아옴), state.trees, state.axeFx (짧은 그림), state.ultRuns 의 greatTree.
 *
 *  · 날아가는 도끼 : 손에 들던 그 도끼가 앞으로 굴러가듯 돌며 날아간다. 뒤에 푸른 날 자국.
 *  · 꽂힌 도끼     : 비스듬히 박힌 채 둘레로 서릿발이 번지고, 얼음 가시가 돋는다. 시구르까지 돌아올 길이 옅게 보인다.
 *  · 돌아오는 도끼 : 눕혀서 맴돌며 곧장 날아온다. 얼음 조각이 길을 따라 튄다. 손에 잡히면 고리가 한 번 조여든다.
 *  · 장작 패기     : 얼음 가시가 한꺼번에 솟았다가 쪼개져 흩어진다.
 *  · 나무          : 언 침엽수가 땅을 뚫고 솟아 휘청이다 쓰러진다. 눈보라가 줄기를 따라 피어오른다.
 *  · 궁극기        : 하늘을 가리는 천년목이 솟는다. 세 번 찍을 때마다 나뭇조각과 눈이 쏟아지고, 넘어간 줄기가 밑동부터 토막토막 터진다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BattleState, UltRun } from '../../engine/types';
import { TREE_BREAK, TREE_CHOPS, TREE_FALL, TREE_LAND, axeMech, axesOf, fieldRadius } from '../../engine/axes';
import { heroUnit } from '../../engine/hero';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { axeMats, bigAxe, boughs, iceTree, treeMats } from '../axeKit';
import { Beams, GroundDecal, Sprites, bandTex, canvasTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { OWNERS, puffTex, thinRing } from './fKit';

const TAU = Math.PI * 2;
type TreeRun = Extract<UltRun, { kind: 'greatTree' }>;
const ICE = new THREE.Color(0x8fe0ff), PALE = new THREE.Color(0.9, 1.35, 1.5), SNOW = new THREE.Color(0xf4fbff), SHADE = new THREE.Color(0xa9c6d6), DEEP = new THREE.Color(0x2b86a8), WARM = new THREE.Color(0xffd9a0);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

/** 재질이 같은 부품을 하나로 합친 묶음 (그리기 명령을 줄인다) */
function fuse(src: THREE.Object3D): THREE.Group {
  src.updateMatrixWorld(true);
  const by = new Map<THREE.Material, THREE.BufferGeometry[]>();
  src.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()) as THREE.BufferGeometry;
    for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
    g.clearGroups(); g.applyMatrix4(o.matrixWorld);
    const m = o.material as THREE.Material; (by.get(m) ?? by.set(m, []).get(m)!).push(g);
  });
  const out = new THREE.Group();
  for (const [m, gs] of by) { const me = new THREE.Mesh(mergeGeometries(gs, false)!, m); me.castShadow = true; me.receiveShadow = true; out.add(me); for (const g of gs) g.dispose(); }
  src.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  return out;
}

class Prop {
  readonly mesh: THREE.InstancedMesh; private n = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private readonly max: number, shadow = true) { this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.count = 0; }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, sx: number, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0): void {
    if (this.n >= this.max || sx < 0.02 || sy < 0.02) return;
    this.mesh.setMatrixAt(this.n++, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz)));
  }
  end(): void { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}

/** 서릿발: 가운데서 뻗어 나가며 갈라지는 결정 줄기. 밝은 땅에서도 보이게 짙은 물빛 바탕을 깐다 */
const frostTex = (): THREE.Texture | null => canvasTex(512, (g, c) => {
  const gr = g.createRadialGradient(c, c, 0, c, c, c); gr.addColorStop(0, 'rgba(226,247,255,0.95)'); gr.addColorStop(0.4, 'rgba(160,216,236,0.72)'); gr.addColorStop(0.8, 'rgba(96,170,200,0.42)'); gr.addColorStop(1, 'rgba(70,150,186,0)');
  // 가장자리가 고르지 않은 얼음판
  g.fillStyle = gr; g.beginPath(); for (let i = 0; i <= 72; i++) { const a = i / 72 * TAU, r = c * (0.8 + 0.18 * hash(i % 72, 3)); if (i) g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); else g.moveTo(c + Math.cos(a) * r, c + Math.sin(a) * r); } g.fill();
  const twig = (x: number, y: number, a: number, L: number, w: number, d: number, sd: number): void => {
    let px = x, py = y, b = a; const n = 5;
    for (let i = 0; i < n; i++) {
      b += (hash(sd, i) - 0.5) * 0.35; const qx = px + Math.cos(b) * L / n, qy = py + Math.sin(b) * L / n;
      g.strokeStyle = 'rgba(34,112,146,0.5)'; g.lineWidth = w * (1 - i / n * 0.6) + 3; g.beginPath(); g.moveTo(px, py); g.lineTo(qx, qy); g.stroke();
      g.strokeStyle = 'rgba(250,254,255,0.95)'; g.lineWidth = w * (1 - i / n * 0.6); g.beginPath(); g.moveTo(px, py); g.lineTo(qx, qy); g.stroke();
      if (d > 0 && i > 0) for (const s of [-1, 1]) twig(qx, qy, b + s * 0.85, L * 0.3 * (1 - i / n * 0.5), w * 0.55, d - 1, sd * 7 + i * 3 + s);
      px = qx; py = qy;
    }
  };
  g.lineCap = 'round'; for (let i = 0; i < 9; i++) twig(c, c, i / 9 * TAU + hash(i, 1) * 0.3, c * (0.72 + 0.2 * hash(i, 2)), 6, 1, i + 1);
});
/** 도는 날의 자국: 바깥으로 갈수록 짙은 두 줄기 호 */
const swirlTex = (): THREE.Texture | null => canvasTex(256, (g, c) => {
  for (let k = 0; k < 2; k++) for (let i = 0; i < 40; i++) { const a = k * Math.PI + i / 40 * 2.5; g.strokeStyle = `rgba(210,245,255,${(i / 40) ** 1.6 * 0.95})`; g.lineWidth = 16 + 26 * (i / 40); g.beginPath(); g.arc(c, c, c * 0.72, a, a + 0.09); g.stroke(); }
});

interface Bit { kind: 0 | 1 | 2; x: number; y: number; z: number; vx: number; vy: number; vz: number; at: number; life: number; size: number; sp: number }

export function makeSigurUlt(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const dot = softDot(), ringT = thinRing(0.07), hoopT = thinRing(0.025), band = bandTex(), puffT = puffTex(3), frostT = frostTex(), swirlT = swirlTex();
  const rings = new Sprites(60, ringT, true, true, 6), hoops = new Sprites(24, hoopT, true, false, 6), glows = new Sprites(40, dot, false, true, 9), pools = new Sprites(8, dot, true, false, 4), cloud = new Sprites(320, puffT, false, false, 8), swirl = new Sprites(8, swirlT, true, true, 8), swirlUp = new Sprites(8, swirlT, false, true, 8);
  const lines = new Beams(60, band, false, 5), beams = new Beams(60, band, true, 8), sparks = new Sparks(320, dot, true), flakes = new Sparks(260, dot, false);
  const am = axeMats(), tm = treeMats();
  const spike = new Prop(new THREE.ConeGeometry(0.5, 1, 5).translate(0, 0.5, 0), am.ice.clone(), 220);
  const chunk = new Prop(new THREE.IcosahedronGeometry(0.5, 0).scale(1, 0.7, 0.8), am.ice.clone(), 200), chip = new Prop(new THREE.BoxGeometry(1, 0.32, 0.5), tm.cut.clone(), 160), clump = new Prop(new THREE.IcosahedronGeometry(0.5, 0), tm.snow.clone(), 160);
  const props = [spike, chunk, chip, clump], sprites = [rings, hoops, glows, pools, cloud, swirl, swirlUp];
  const fields = Array.from({ length: 4 }, () => new GroundDecal(frostT, new THREE.Color(1, 1, 1), false, 24, 4));
  // 도끼 넷 (두 주인 × 두 자루). 자루 아래쪽을 원점으로 옮겨 꽂기 쉽게 한다
  const axeProto = fuse(bigAxe(am, 1.95, 1.18)), axes = Array.from({ length: 4 }, () => { const o = new THREE.Group(), spin = new THREE.Group(); spin.add(axeProto.clone()); o.add(spin); o.visible = false; return { o, spin }; });
  const treeProto = fuse(iceTree(tm, 8, 0.05, 0.19)), trees = Array.from({ length: 4 }, () => { const o = new THREE.Group(), tilt = new THREE.Group(); tilt.add(treeProto.clone()); o.add(tilt); o.visible = false; return { o, tilt }; });
  // 천년목: 여섯 토막으로 나눈 거목. 토막마다 줄기와 가지 층이 있어 하나씩 터뜨릴 수 있다
  const N = TREE_BREAK.n, segs: THREE.Group[] = [], giant = new THREE.Group(), giantTilt = new THREE.Group(); giant.add(giantTilt); giant.visible = false;
  for (let i = 0; i < N; i++) {
    const src = new THREE.Group(), y0 = i / N, h = 1 / N, r = (y: number) => 0.034 * (1 - y * 0.82) + 0.003, add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); src.add(me); return me; };
    add(new THREE.CylinderGeometry(r(y0 + h), r(y0), h, 13), tm.bark, 0, y0 + h / 2); add(new THREE.CylinderGeometry(r(y0 + h) * 1.03, r(y0) * 1.03, h * 0.94, 7, 1, false, 0.4, 2.2), tm.frost, 0, y0 + h / 2);
    for (const s of [0.001, h - 0.001]) add(new THREE.CylinderGeometry(r(y0 + s) * 0.9, r(y0 + s) * 0.9, 0.003, 13), tm.cut, 0, y0 + s);
    if (i === 0) for (let j = 0; j < 7; j++) { const a = j / 7 * TAU, f = add(new THREE.ConeGeometry(0.014, 0.12, 5), tm.bark, Math.cos(a) * 0.036, 0.03, Math.sin(a) * 0.036); f.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * -0.45); }
    if (i > 0) for (let j = 0; j < 3; j++) { const y = y0 + h * (0.14 + j * 0.33); boughs(tm, add, y, r(y), 0.105 * (1 - y * 0.74), 9, i * 3 + j); }
    if (i === N - 1) add(new THREE.ConeGeometry(0.012, 0.07, 6), tm.snow, 0, 1.02);
    const f = fuse(src); segs.push(f); giantTilt.add(f);
  }
  group.add(...props.map((p) => p.mesh), ...sprites.map((p) => p.mesh), ...fields.map((f) => f.mesh), ...axes.map((a) => a.o), ...trees.map((a) => a.o), giant, lines.mesh, beams.mesh, sparks.mesh, flakes.mesh);
  const clock = new Clock(), burst = new Set<string>(); let bits: Bit[] = [];

  const vfx: UltVfx = {
    group, kick: 0,
    update(st: BattleState, ctx: VfxCtx): void {
      const t = st.time, dt = clock.step(t), run = st.ultRuns?.find((r): r is TreeRun => r.kind === 'greatTree');
      const has = OWNERS.some((w) => axeMech(st, w));
      if (!has && !run && !st.trees?.length && !st.axeFx?.length && !bits.length) { if (group.visible) group.visible = false; return; }
      group.visible = true;
      for (const p of props) p.begin(); for (const p of sprites) p.begin(ctx.camera); lines.begin(ctx.camera); beams.begin(ctx.camera);
      for (const a of axes) a.o.visible = false; for (const a of trees) a.o.visible = false; giant.visible = false;
      const G = ctx.ground, n3 = ctx.heavy ? 1 : 0.5, once = (k: string): boolean => { if (burst.has(k)) return false; burst.add(k); return true; };
      const toss = (kind: 0 | 1 | 2, n: number, x: number, y: number, z: number, spread: number, v: number, up: number, size: number, sd: number): void => {
        for (let i = 0; i < Math.ceil(n * n3); i++) { const a = hash(i, sd) * TAU, k = 0.4 + 0.6 * hash(i, sd + 1); if (bits.length > 420) bits.shift(); bits.push({ kind, x: x + Math.cos(a) * spread * k, y, z: z + Math.sin(a) * spread * k, vx: Math.cos(a) * v * k, vy: up * (0.5 + 0.7 * hash(i, sd + 2)), vz: Math.sin(a) * v * k, at: t, life: 0.9 + 0.7 * hash(i, sd + 3), size: size * (0.5 + 0.8 * hash(i, sd + 4)), sp: (hash(i, sd + 5) - 0.5) * 18 }); }
      };
      /** 눈먼지: 겹친 덩이로 피어오르는 구름 하나. q 0~1 */
      const plume = (x: number, z: number, q: number, R: number, n: number, sd: number, k = 0.7): void => {
        if (q <= 0 || q >= 1) return; const gy = G(x, z);
        for (let i = 0; i < Math.ceil(n * n3); i++) { const a = hash(i, sd) * TAU, r = R * (0.3 + 0.75 * hash(i, sd + 1)) * (0.45 + 0.55 * smooth(q * 1.8)), s = R * (0.55 + 0.5 * hash(i, sd + 2)) * (0.6 + 0.7 * q); cloud.add(x + Math.cos(a) * r, gy + s * 0.32 + q * R * 0.45 * hash(i, sd + 3), z + Math.sin(a) * r, s, i % 3 ? SNOW : SHADE, k * Math.min(1, q * 9) * (1 - q) ** 1.3, a + q); }
      };

      /* 도끼 */
      let ai = 0;
      for (const who of OWNERS) {
        const m = axeMech(st, who); if (!m) continue;
        const h = heroUnit(st, who);
        for (const a of axesOf(st, who)) {
          const v = axes[ai]; if (!v) break;
          const x = a.x * S, z = a.y * S, gy = G(x, z), k = 2.35, slot = ai++;
          v.o.visible = true; v.o.scale.setScalar(k);
          if (a.phase === 'fly') {
            const dir = Math.atan2(a.ty - a.fy, a.tx - a.fx), q = Math.min(1, (t - a.start) / Math.max(0.01, a.at - a.start)), y = 2.8 + Math.sin(q * Math.PI) * 4.5 - q * 0.6, sp = t * 17;
            v.o.position.set(x, gy + y, z); v.o.rotation.set(0, -dir, 0); v.spin.rotation.set(0, 0, -sp); v.spin.position.set(0, 0, 0);
            swirlUp.add(x, gy + y, z, 7.5, PALE, 0.5, -sp);
            for (let i = 1; i < 5; i++) { const b = q - i * 0.05, c = b - 0.05; if (c < 0) break; const px = (a.fx + (a.tx - a.fx) * b) * S, pz = (a.fy + (a.ty - a.fy) * b) * S, qx = (a.fx + (a.tx - a.fx) * c) * S, qz = (a.fy + (a.ty - a.fy) * c) * S; beams.add(qx, gy + 2.8 + Math.sin(c * Math.PI) * 4.5, qz, px, gy + 2.8 + Math.sin(b * Math.PI) * 4.5, pz, 1.7 * (1 - i / 5), ICE, 0.7 * (1 - i / 5)); }
          } else if (a.phase === 'set') {
            const age = t - a.start, sh = age < 0.35 ? Math.sin(age * 60) * 0.12 * (1 - age / 0.35) : 0, R = fieldRadius(st, m, who) * S, dir = Math.atan2(a.ty - a.fy, a.tx - a.fx), g = smooth(age / 0.5);
            // 날이 땅에 박히고 자루가 위로 비스듬히 선다
            v.o.position.set(x, gy + 0.1, z); v.o.rotation.set(0, -dir, 0); v.spin.rotation.set(0, 0, Math.PI + 0.8 + sh); v.spin.position.set(-0.1, 0.84, 0);
            fields[slot].place(x, z, R * g, 0.4 + slot, 0.9 * g, G, 0.14);
            for (let i = 0; i < 16; i++) { const b = i / 16 * TAU + hash(i, 5) * 0.4, r = R * (0.28 + 0.62 * hash(i, 6)), s = smooth((age - 0.05 - r / R * 0.35) / 0.25), px = x + Math.cos(b) * r, pz = z + Math.sin(b) * r, sz = 0.5 + 0.7 * hash(i, 7); spike.put(px, G(px, pz) - 0.1, pz, sz * 0.75, sz * 2.3 * s, sz * 0.75, Math.sin(b) * 0.3, 0, -Math.cos(b) * 0.3); }
            if (Math.floor(t * 9) !== Math.floor((t - dt) * 9)) { const b = hash(Math.floor(t * 9), 1) * TAU, r = R * Math.sqrt(hash(Math.floor(t * 9), 2)); flakes.emit(x + Math.cos(b) * r, gy + 0.3, z + Math.sin(b) * r, 0.4, 1.6, 0.2, 1.5, 0.32, SNOW, 1, 0, 0.4); }
            glows.add(x, gy + 1.2, z, 4.4, ICE, 0.3 + 0.08 * Math.sin(t * 3));
            // 돌아올 길 (내 도끼만): 밝은 땅에서도 보이는 옅은 물빛 띠와 날 자국
            if (h && who === 'player') {
              const hx = h.pos.x * S, hz = h.pos.y * S, L = Math.hypot(hx - x, hz - z), n = Math.min(12, Math.floor(L / 3.2));
              for (let i = 0; i < n; i++) { const b = (i + (t * 1.1) % 1) / n, c = Math.min(1, b + 0.55 / n), px = x + (hx - x) * b, pz = z + (hz - z) * b, qx = x + (hx - x) * c, qz = z + (hz - z) * c; lines.add(px, G(px, pz) + 0.3, pz, qx, G(qx, qz) + 0.3, qz, 0.7, DEEP, 0.8); }
            }
          } else {
            const dir = Math.atan2(a.y - a.fy, a.x - a.fx), sp = t * 26;
            v.o.position.set(x, gy + 2.2, z); v.o.rotation.set(0, -dir, 0); v.spin.rotation.set(Math.PI / 2, 0, sp); v.spin.position.set(0, 0, 0);
            swirl.add(x, gy + 2.2, z, 9, PALE, 0.95, -sp); swirl.add(x, gy + 1.9, z, 6.4, ICE, 0.6, -sp - 1);
            const L = Math.hypot(a.x - a.fx, a.y - a.fy) * S, tail = Math.min(16, L), bx = x - Math.cos(dir) * tail, bz = z - Math.sin(dir) * tail;
            if (L > 1) { beams.add(bx, G(bx, bz) + 2, bz, x, gy + 2, z, m.width * S * 1.5, ICE, 0.5); lines.add(bx, G(bx, bz) + 0.3, bz, x, gy + 0.3, z, m.width * S * 0.9, SNOW, 0.6); }
            if (dt > 0) for (let i = 0; i < 3 * n3; i++) { const b = hash(Math.floor(t * 60), i) * TAU; sparks.emit(x, gy + 1.8, z, Math.cos(b) * 9, 3 + 4 * hash(i, 3), Math.sin(b) * 9, 0.5, 0.5, ICE, 1.6, 14, 1, 0.5); }
          }
        }
      }
      for (let i = ai; i < 4; i++) fields[i].place(0, 0, 0, 0, 0, G);
      for (let i = 0; i < ai; i++) { const all = OWNERS.flatMap((w) => (axeMech(st, w) ? axesOf(st, w) : [])); if (all[i]?.phase !== 'set') fields[i].place(0, 0, 0, 0, 0, G); }

      /* 짧은 그림 */
      for (const f of st.axeFx ?? []) {
        const age = t - f.at, x = f.x * S, z = f.y * S, gy = G(x, z), R = f.r * S, id = `${f.kind}:${f.at.toFixed(2)}:${Math.round(f.x)}`, sd = Math.floor(f.at * 10) % 97;
        if (age < 0) continue;
        if (f.kind === 'land') {
          if (once(id)) { vfx.kick = Math.max(vfx.kick, 0.07); toss(0, 14, x, gy + 0.4, z, 0.6, 9, 11, 1, sd); toss(2, 10, x, gy + 0.4, z, 0.6, 7, 8, 0.9, sd + 9); }
          if (age < 0.6) { rings.add(x, gy + 0.3, z, R * 2.3 * smooth(age / 0.45), PALE, 1.5 * (1 - age / 0.6)); glows.add(x, gy + 1, z, 9 * (1 - age / 0.6), PALE, 0.8 * (1 - age / 0.6)); }
          plume(x, z, age / 1.1, R * 0.75, 12, sd);
        } else if (f.kind === 'pull') {
          if (once(id)) toss(0, 9, x, gy + 0.4, z, 0.5, 6, 9, 0.8, sd);
          if (age < 0.4) rings.add(x, gy + 0.3, z, 9 * (1 - 0.6 * age / 0.4), ICE, 1.2 * (1 - age / 0.4));
          plume(x, z, age / 0.8, 2.6, 7, sd);
        } else if (f.kind === 'catch') {
          const u = st.units.find((q) => q.uid === f.uid), hx = (u?.pos.x ?? f.x) * S, hz = (u?.pos.y ?? f.y) * S, hy = G(hx, hz);
          if (age < 0.45) { const q = age / 0.45; hoops.add(hx, hy + 0.35, hz, 13 * (1 - 0.72 * smooth(q)), DEEP, 0.9 * (1 - q)); rings.add(hx, hy + 0.4, hz, 13 * (1 - 0.72 * smooth(q)), PALE, 1.5 * (1 - q)); glows.add(hx + 0.6, hy + 4.4, hz, 7 * (1 - q), PALE, 1.1 * (1 - q)); }
          // 나이테: 벤 만큼 안에서 밖으로 고리가 퍼진다
          for (let i = 0; i < Math.min(5, f.k ?? 0); i++) { const q = (age - 0.12 - i * 0.09) / 0.7; if (q > 0 && q < 1) hoops.add(hx, hy + 0.3, hz, 3 + (6 + i * 2.2) * smooth(q), WARM, 0.95 * (1 - q)); }
        } else if (f.kind === 'chop') {
          const big = !!f.k, n = big ? 20 : 13;
          if (once(id)) { vfx.kick = Math.max(vfx.kick, 0.1); toss(0, big ? 24 : 15, x, gy + 0.5, z, R * 0.4, 11, 14, 1.25, sd); if (!big) toss(1, 8, x, gy + 0.5, z, 1, 8, 9, 0.7, sd + 5); }
          if (age < 1.15) for (let i = 0; i < n; i++) { const b = i / n * TAU + hash(i, sd) * 0.5, r = R * (i % 3 ? 0.42 + 0.5 * hash(i, sd + 1) : 0.16), up = smooth((age - r / R * 0.1) / 0.09) * (1 - smooth((age - 0.62 - 0.2 * hash(i, sd + 2)) / 0.28)), px = x + Math.cos(b) * r, pz = z + Math.sin(b) * r, sz = (i % 3 ? 0.8 : 1.35) * (big ? 1.2 : 1); spike.put(px, G(px, pz) - 0.15, pz, sz, sz * 3.6 * up, sz, Math.sin(b) * 0.42, b, -Math.cos(b) * 0.42); }
          if (age < 0.5) { const q = age / 0.5; rings.add(x, gy + 0.3, z, R * 2.5 * smooth(q * 1.3), PALE, 1.7 * (1 - q)); hoops.add(x, gy + 0.28, z, R * 2.3 * smooth(q * 1.3), DEEP, 0.9 * (1 - q)); glows.add(x, gy + 1.6, z, 9 * (1 - q), ICE, 0.7 * (1 - q)); }
          plume(x, z, age / 1.2, R * 0.8, 14, sd);
        } else if (f.kind === 'roar') {
          const u = st.units.find((q) => q.uid === f.uid), hx = (u?.pos.x ?? f.x) * S, hz = (u?.pos.y ?? f.y) * S, hy = G(hx, hz);
          if (once(id)) { vfx.kick = Math.max(vfx.kick, 0.07); toss(2, 14, x, gy + 0.3, z, 2, 8, 6, 0.7, sd); }
          for (let i = 0; i < 4; i++) { const q = (age - i * 0.13) / 0.75; if (q <= 0 || q >= 1) continue; hoops.add(x, gy + 0.35 + i * 0.05, z, R * 2 * smooth(q), i % 2 ? DEEP : SNOW, 0.95 * (1 - q)); rings.add(x, gy + 0.5, z, R * 2 * smooth(q), PALE, 1.2 * (1 - q)); }
          // 차가운 입김이 사방으로 밀려 나간다
          if (age < 1.1) for (let i = 0; i < 64 * n3; i++) { const b = i / (64 * n3) * TAU, q = age / 1.1, r = R * (0.25 + 0.7 * smooth(q * 1.3)) * (0.86 + 0.2 * hash(i, 4)), px = x + Math.cos(b) * r, pz = z + Math.sin(b) * r; cloud.add(px, G(px, pz) + 1 + q, pz, 5.5 + 4 * q, i % 3 ? SNOW : SHADE, 0.34 * Math.min(1, q * 6) * (1 - q), b + q); }
          // 버티는 동안 발밑에 서릿발 고리가 남는다
          const left = (f.k ?? 0) - age; if (u && left > 0 && age > 0.3) for (let i = 0; i < 9; i++) { const b = i / 9 * TAU + 0.2, px = hx + Math.cos(b) * 3, pz = hz + Math.sin(b) * 3; spike.put(px, hy - 0.1, pz, 0.55, 1.7 * smooth((age - 0.3) / 0.25) * smooth(left / 0.4), 0.55, Math.sin(b) * 0.5, 0, -Math.cos(b) * 0.5); }
        }
      }

      /* 쓰러지는 나무 */
      let ti = 0;
      for (const tr of st.trees ?? []) {
        const v = trees[ti]; if (!v) break; ti++;
        const x = tr.x * S, z = tr.y * S, gy = G(x, z), L = tr.len * S, c = Math.cos(tr.dir), sn = Math.sin(tr.dir), wait = Math.max(0.1, tr.fall - tr.start), age = t - tr.start, id = `tree:${tr.start.toFixed(2)}:${Math.round(tr.x)}`, sd = Math.floor(tr.start * 10) % 89;
        const rise = smooth(age / (wait * 0.42)), drop = Math.max(0, (age - wait * 0.48) / (wait * 0.52)), since = t - tr.fall, end = t - tr.until;
        const ang = since >= 0 ? Math.PI / 2 - 0.02 - 0.05 * Math.abs(Math.sin(since * 13)) * Math.max(0, 1 - since * 2.6) : Math.min(1, drop) ** 2.3 * Math.PI / 2 - Math.sin(Math.min(1, age / (wait * 0.48)) * Math.PI) * 0.05;
        const sink = end > 0 ? smooth(end) : 0;
        v.o.visible = sink < 1; v.o.position.set(x, gy - (1 - rise) * L * 0.95 - sink * L * 0.13, z); v.o.rotation.set(0, -tr.dir, 0); v.tilt.rotation.set(0, 0, -ang); v.tilt.position.set(0, since >= 0 ? L * 0.035 : 0, 0);
        v.tilt.scale.set(L * 0.9, L, L * 0.9);
        if (age < wait) { const q = age / wait; pools.add(x + c * L / 2, G(x + c * L / 2, z + sn * L / 2) + 0.25, z + sn * L / 2, L * 1.05, DEEP, 0.3 * q, -tr.dir, tr.width * S * 1.5 / L); }
        if (once(`${id}:up`)) toss(2, 12, x, gy + 0.3, z, 0.8, 6, 9, 0.8, sd);
        plume(x, z, age / 0.9, 3, 8, sd);
        if (since >= 0) {
          if (once(id)) { vfx.kick = Math.max(vfx.kick, 0.13); for (let i = 0; i < 6; i++) { const d = (i + 0.5) / 6 * L, px = x + c * d, pz = z + sn * d; toss(i % 2 ? 0 : 2, 6, px, G(px, pz) + 0.5, pz, 1.4, 8, 9, 0.9, sd + i * 7); } }
          for (let i = 0; i < 7; i++) { const d = (i + 0.5) / 7 * L; plume(x + c * d, z + sn * d, since / 1.5, 3.4, 6, sd + i, 0.75); }
          if (since < 0.5) { const q = since / 0.5; for (const s of [-1, 1]) { const o = s * (tr.width * S * 0.5 + 7 * smooth(q)); lines.add(x - sn * o, gy + 0.4, z + c * o, x + c * L - sn * o, G(x + c * L, z + sn * L) + 0.4, z + sn * L + c * o, 1.1, DEEP, 0.7 * (1 - q)); beams.add(x - sn * o, gy + 0.5, z + c * o, x + c * L - sn * o, G(x + c * L, z + sn * L) + 0.5, z + sn * L + c * o, 1.6, ICE, 1.1 * (1 - q)); } }
        }
      }

      /* 궁극기 「천년목」 */
      if (run) {
        const age = t - run.start, x = run.x * S, z = run.y * S, gy = G(x, z), L = run.len * S, W = run.width * S, c = Math.cos(run.dir), sn = Math.sin(run.dir), id = `gt:${run.start}`, rise = smooth(age / 0.5);
        const fallQ = Math.max(0, Math.min(1, (age - TREE_FALL) / (TREE_LAND - TREE_FALL))), since = age - TREE_LAND;
        let shake = 0; for (const k of TREE_CHOPS) { const d = age - k; if (d > 0 && d < 0.4) shake += Math.sin(d * 46) * 0.012 * (1 - d / 0.4); }
        const ang = since >= 0 ? Math.PI / 2 - 0.018 * Math.abs(Math.sin(since * 11)) * Math.max(0, 1 - since * 2) : fallQ ** 2.6 * Math.PI / 2 + shake;
        giant.visible = true; giant.position.set(x, gy - (1 - rise) * L, z); giant.rotation.set(0, -run.dir, 0); giantTilt.rotation.set(0, 0, -ang); giantTilt.position.set(0, since >= 0 ? W * 0.16 : W * 0.16 * fallQ, 0); giantTilt.scale.set(L * 0.95, L, L * 0.95);
        // 쓰러질 자리: 땅에 짙은 그림자가 차오른다
        if (since < 0) { const q = smooth(age / TREE_LAND), mx = x + c * L / 2, mz = z + sn * L / 2; pools.add(mx, G(mx, mz) + 0.3, mz, L * 1.08, DEEP, 0.45 * q, -run.dir, W * 1.5 / L); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = i / 6 * L, b = (i + 0.6) / 6 * L, o = s * W / 2, px = x + c * a - sn * o, pz = z + sn * a + c * o, qx = x + c * b - sn * o, qz = z + sn * b + c * o; lines.add(px, G(px, pz) + 0.4, pz, qx, G(qx, qz) + 0.4, qz, 0.8, SNOW, 0.8 * q); } }
        if (once(`${id}:up`)) { vfx.kick = Math.max(vfx.kick, 0.12); toss(0, 24, x, gy + 0.4, z, 3, 12, 14, 1.6, 3); toss(2, 22, x, gy + 0.4, z, 3, 10, 12, 1.6, 8); }
        plume(x, z, age / 1.3, 9, 24, 5);
        // 세 번 찍기: 나뭇조각이 튀고, 위에서 눈이 쏟아진다
        for (let i = 0; i < 3; i++) {
          const d = age - TREE_CHOPS[i]; if (d < 0) continue;
          if (once(`${id}:c${i}`)) { vfx.kick = Math.max(vfx.kick, 0.12 + i * 0.05); toss(1, 20 + i * 6, x - c * 1.5, gy + 4, z - sn * 1.5, 0.8, 13, 11, 1.2, 20 + i * 9); toss(2, 16, x, gy + 26, z, 7, 4, 1, 1.7, 40 + i * 9); }
          if (d < 0.35) { const q = d / 0.35; glows.add(x - c * 2.4, gy + 4, z - sn * 2.4, 8 * (1 - q * 0.6), ICE, 0.75 * (1 - q)); rings.add(x, gy + 0.4, z, 30 * smooth(q), PALE, 1.5 * (1 - q)); hoops.add(x, gy + 0.36, z, 30 * smooth(q), DEEP, 0.8 * (1 - q)); beams.add(x - c * 5 - sn * 4, gy + 6.5, z - sn * 5 + c * 4, x - c * 1.2 + sn * 3, gy + 3, z - sn * 1.2 - c * 3, 2.4 * (1 - q), PALE, 1.6 * (1 - q)); }
        }
        if (since >= 0) {
          if (once(`${id}:land`)) { vfx.kick = Math.max(vfx.kick, 0.5); for (let i = 0; i < 9; i++) { const d = (i + 0.5) / 9 * L, px = x + c * d, pz = z + sn * d; toss(i % 2 ? 0 : 2, 13, px, G(px, pz) + 0.8, pz, W * 0.35, 15, 16, 1.9, 60 + i * 7); } }
          for (let i = 0; i < 11; i++) { const d = (i + 0.5) / 11 * L; for (const s of [-1, 1]) plume(x + c * d - sn * s * W * 0.4, z + sn * d + c * s * W * 0.4, since / 2, W * 0.5, 7, 70 + i * 3 + s, 0.8); }
          if (since < 0.7) { const q = since / 0.7; for (const s of [-1, 1]) { const o = s * (W * 0.4 + 26 * smooth(q)), ex = x + c * L - sn * o, ez = z + sn * L + c * o; beams.add(x - sn * o, gy + 0.8, z + c * o, ex, G(ex, ez) + 0.8, ez, 1.1, ICE, 0.9 * (1 - q)); lines.add(x - sn * o, gy + 0.5, z + c * o, ex, G(ex, ez) + 0.5, ez, 0.9, DEEP, 0.6 * (1 - q)); } }
        }
        // 토막이 밑동부터 터진다
        for (let i = 0; i < N; i++) {
          const d = age - TREE_BREAK.from - i * TREE_BREAK.every, seg = segs[i]; seg.visible = d < 0;
          const m = (i + 0.5) / N * L, px = x + c * m, pz = z + sn * m, py = G(px, pz);
          if (d < 0) { if (d > -0.35 && since > 0) glows.add(px, py + W * 0.25, pz, W * 1.3, ICE, 0.7 * (1 + d / 0.35)); continue; }
          if (once(`${id}:b${i}`)) { vfx.kick = Math.max(vfx.kick, 0.14); toss(0, 22, px, py + W * 0.2, pz, W * 0.3, 16, 17, 2.4, 100 + i * 11); toss(1, 14, px, py + W * 0.2, pz, W * 0.25, 14, 14, 2, 104 + i * 11); toss(2, 10, px, py + W * 0.2, pz, W * 0.3, 12, 12, 1.8, 108 + i * 11); }
          if (d < 0.45) { const q = d / 0.45; glows.add(px, py + W * 0.25, pz, W * 1.7 * (1 - q * 0.6), ICE, 0.75 * (1 - q)); rings.add(px, py + 0.5, pz, W * 2.8 * smooth(q), PALE, 1.5 * (1 - q)); hoops.add(px, py + 0.45, pz, W * 2.8 * smooth(q), DEEP, 0.8 * (1 - q)); }
          if (d < 1.3) for (let j = 0; j < 9; j++) { const b = j / 9 * TAU + i, r = W * (0.18 + 0.36 * hash(j, i)), up = smooth(d / 0.1) * (1 - smooth((d - 0.7) / 0.5)), qx = px + Math.cos(b) * r, qz = pz + Math.sin(b) * r; spike.put(qx, G(qx, qz) - 0.2, qz, 1.9, 7 * up * (0.6 + 0.6 * hash(j, i + 3)), 1.9, Math.sin(b) * 0.4, b, -Math.cos(b) * 0.4); }
          plume(px, pz, d / 1.4, W * 0.7, 10, 130 + i, 0.75);
        }
      }

      /* 튀는 조각 */
      bits = bits.filter((b) => t >= b.at && t - b.at < b.life);
      for (const b of bits) { const a = t - b.at, x = b.x + b.vx * a, z = b.z + b.vz * a, y = Math.max(G(x, z) + b.size * 0.2, b.y + b.vy * a - 15 * a * a), s = b.size * (1 - smooth((a - b.life * 0.7) / (b.life * 0.3))); (b.kind === 0 ? chunk : b.kind === 1 ? chip : clump).put(x, y, z, s, s, s, b.sp * a, b.sp, b.sp * a * 0.7); }
      if (burst.size > 300) burst.clear();
      for (const p of props) p.end(); for (const p of sprites) p.end(); lines.end(); beams.end(); sparks.tick(dt, ctx.camera); flakes.tick(dt, ctx.camera);
    },
    dispose(): void {
      for (const p of props) p.dispose(); for (const p of sprites) p.dispose(); for (const f of fields) f.dispose(); lines.dispose(); beams.dispose(); sparks.dispose(); flakes.dispose();
      for (const g of [axeProto, treeProto, ...segs]) g.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
      for (const m of [...Object.values(am), ...Object.values(tm)]) m.dispose();
      disposeTex(dot, ringT, hoopT, band, puffT, frostT, swirlT);
    },
  };
  return vfx;
}
