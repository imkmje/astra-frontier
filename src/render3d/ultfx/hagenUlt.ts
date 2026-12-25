/**
 * 하겐 「훈장 수여」 · 구령 · 집중 사격 · 응급 처치 · 궁극기 「전원 차렷」 입체 연출 (그림만, 5.107)
 * 읽는 값: 병사의 rank, state.rankFx (짧은 그림), state.ultRuns 의 rollCall.
 *
 *  · 계급장   : 진급한 병사 머리 위의 황동 갈매기 (상병 하나 · 하사 둘 · 상사 셋과 별). 상사는 발밑에 옅은 금빛 테.
 *  · 진급     : 커다란 훈장이 돌며 내려와 가슴에 닿고, 「하사 도윤」처럼 이름이 잠깐 뜬다.
 *  · 구령     : 둘레에 확성기 기둥 넷이 솟고 소리가 고리로 퍼진다.  · 집중 사격: 사방에서 예광탄이 한 점으로 모이고 탄피가 튄다.
 *  · 응급 처치: 구급 상자가 떨어져 열린다.  · 전원 차렷: 둘레에 깃발 열둘이 차례로 꽂히고, 하늘에서 황동 갈매기가 내려온다.
 */
import * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import { RANKS } from '../../engine/medal';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, Sprites, bandTex, canvasTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { thinRing } from './fKit';

const GOLD = new THREE.Color(0xffc25a), DUST = new THREE.Color(0x5a5044), PALE = new THREE.Color(1.5, 1.3, 0.9), GREEN = new THREE.Color(0x9fe3a6), WHITE = new THREE.Color(1, 1, 1), DARK = new THREE.Color(0x14110a), TAU = Math.PI * 2;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const std = (color: number, r: number, mt: number, em = 0, ei = 0) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: mt, emissive: em, emissiveIntensity: ei, flatShading: true, side: THREE.DoubleSide });

class Prop {
  readonly mesh: THREE.InstancedMesh; private n = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private readonly max: number, shadow = true) { this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.count = 0; }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, sx: number, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0): void { if (this.n >= this.max || sx < 0.02 || sy < 0.02) return; this.mesh.setMatrixAt(this.n++, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz))); }
  end(): void { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
const extrude = (pts: Array<[number, number]>, d: number): THREE.BufferGeometry => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }).translate(0, 0, -d / 2); };
const starPts = (R: number, r: number, n = 5): Array<[number, number]> => Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI / 2 + i / (n * 2) * TAU, q = i % 2 ? r : R; return [Math.cos(a) * q, Math.sin(a) * q]; });
const chevron: Array<[number, number]> = [[-1, -0.35], [0, 0.25], [1, -0.35], [1, 0.05], [0, 0.65], [-1, 0.05]];

/** 머리 위 계급장 (황동 갈매기 + 어두운 테) */
const badgeTex = (lv: number): THREE.Texture | null => canvasTex(128, (g, c) => {
  g.lineJoin = 'round';
  const draw = (path: () => void) => { path(); g.strokeStyle = '#1c1509'; g.lineWidth = 13; g.stroke(); g.fillStyle = '#ffc84e'; g.fill(); g.strokeStyle = '#fff0bd'; g.lineWidth = 2; g.stroke(); };
  const base = lv === 3 ? 60 : lv === 2 ? 44 : 54;
  for (let i = 0; i < lv; i++) { const y = base + i * 19; draw(() => { g.beginPath(); g.moveTo(c - 38, y + 18); g.lineTo(c, y); g.lineTo(c + 38, y + 18); g.lineTo(c + 38, y + 29); g.lineTo(c, y + 11); g.lineTo(c - 38, y + 29); g.closePath(); }); }
  if (lv === 3) draw(() => { g.beginPath(); starPts(22, 9).forEach(([x, y], i) => (i ? g.lineTo(c + x, 28 - y) : g.moveTo(c + x, 28 - y))); g.closePath(); });
});

/** 이름표 하나: 글자가 바뀔 때만 다시 그린다 */
class Plate {
  readonly sprite: THREE.Sprite; private readonly cv: HTMLCanvasElement | null; private readonly tex: THREE.CanvasTexture | null; key = '';
  constructor() {
    this.cv = typeof document === 'undefined' ? null : document.createElement('canvas');
    if (this.cv) { this.cv.width = 384; this.cv.height = 96; }
    this.tex = this.cv ? new THREE.CanvasTexture(this.cv) : null; if (this.tex) this.tex.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); this.sprite.renderOrder = 30; this.sprite.visible = false;
  }
  write(key: string, text: string): void {
    if (key === this.key) return; this.key = key;
    const g = this.cv?.getContext('2d'); if (!g || !this.tex) return;
    g.clearRect(0, 0, 384, 96); g.font = '700 50px "Pretendard Variable", Pretendard, "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(18,13,4,0.92)'; g.lineWidth = 12; g.strokeText(text, 192, 50); g.fillStyle = '#ffe3a0'; g.fillText(text, 192, 50);
    this.tex.needsUpdate = true;
  }
  dispose(): void { this.tex?.dispose(); this.sprite.material.dispose(); }
}

export function makeHagenUlt(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const dot = softDot(), ringT = thinRing(0.06), band = bandTex(), badges = [1, 2, 3].map(badgeTex);
  const rings = new Sprites(60, ringT, true, true, 6), glows = new Sprites(90, dot, false, true, 9), shade = new Sprites(40, dot, true, false, 4), beams = new Beams(90, band, true, 8), sparks = new Sparks(260, dot, true);
  const pins = badges.map((t) => new Sprites(80, t, false, false, 12));
  const brass = () => std(0xd9a53c, 0.32, 0.85, 0x5a3a08, 0.35);
  const medal = new Prop(extrude(starPts(1, 0.62, 8), 0.16), brass(), 8), core = new Prop(new THREE.CylinderGeometry(0.42, 0.42, 0.34, 16).rotateX(Math.PI / 2), std(0x8c1f22, 0.5, 0.2, 0x3a0608, 0.4), 8), ribbon = new Prop(extrude([[-0.42, 0.7], [0.42, 0.7], [0.55, 2], [-0.55, 2]], 0.05), std(0x9c2c2a, 0.85, 0), 8);
  const chev = new Prop(extrude(chevron, 0.22), brass(), 40);
  const pole = new Prop(new THREE.CylinderGeometry(0.5, 0.5, 1, 6).translate(0, 0.5, 0), std(0x4c5052, 0.5, 0.7), 40), horn = new Prop(new THREE.CylinderGeometry(1, 0.22, 1.5, 12, 1, true).rotateZ(-Math.PI / 2).translate(0.9, 0, 0), brass(), 20);
  // 깃발: 물결치는 천 (칸마다 다른 위상은 돌리기로 흉내 낸다)
  const flagGeo = new THREE.PlaneGeometry(1, 1, 8, 2).translate(0.5, 0, 0); { const p = flagGeo.getAttribute('position'); for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 6) * 0.09 * x); } flagGeo.computeVertexNormals(); }
  const flag = new Prop(flagGeo, std(0xb8862c, 0.9, 0, 0x4a3208, 0.35), 16), kit = new Prop(new THREE.BoxGeometry(1.7, 1, 1.2).translate(0, 0.5, 0), std(0xe9e5d8, 0.8, 0.05), 4), cross = new Prop(extrude([[-0.14, -0.4], [0.14, -0.4], [0.14, -0.14], [0.4, -0.14], [0.4, 0.14], [0.14, 0.14], [0.14, 0.4], [-0.14, 0.4], [-0.14, 0.14], [-0.4, 0.14], [-0.4, -0.14], [-0.14, -0.14]], 0.06), std(0x3f9a55, 0.6, 0, 0x1c5a2c, 0.6), 12), shellCase = new Prop(new THREE.CylinderGeometry(0.09, 0.09, 0.42, 6), brass(), 60, false);
  const props = [medal, core, ribbon, chev, pole, horn, flag, kit, cross, shellCase], plates = Array.from({ length: 5 }, () => new Plate()), sprites = [rings, glows, shade, ...pins];
  group.add(...props.map((p) => p.mesh), ...sprites.map((p) => p.mesh), beams.mesh, sparks.mesh, ...plates.map((p) => p.sprite));
  const clock = new Clock(), burst = new Set<string>();

  const vfx: UltVfx = {
    group, kick: 0,
    update(st: BattleState, ctx: VfxCtx): void {
      const t = st.time, dt = clock.step(t), run = st.ultRuns?.find((r) => r.kind === 'rollCall'), any = st.units.some((u) => u.rank);
      if (!any && !run && !st.rankFx?.length && sparks.live === 0) { if (group.visible) group.visible = false; return; }
      group.visible = true;
      for (const p of props) p.begin(); for (const p of sprites) p.begin(ctx.camera); beams.begin(ctx.camera); for (const p of plates) p.sprite.visible = false;
      const G = ctx.ground, n3 = ctx.heavy ? 1 : 0.5, once = (k: string): boolean => { if (burst.has(k)) return false; burst.add(k); return true; };

      for (const u of st.units) {
        if (u.hp <= 0 || !u.rank) continue;
        const x = u.pos.x * S, z = u.pos.y * S, g = G(x, z), age = t - u.rank.at, pop = age < 0.9 ? smooth((age - 0.5) / 0.25) * (1 + 0.5 * Math.max(0, 1 - Math.abs(age - 0.75) / 0.15)) : 1;
        pins[Math.min(2, u.rank.lv - 1)].add(x, g + ctx.topOf(u) + 1.15, z, 2 * pop, WHITE, 1);
        if (u.rank.lv >= 3) rings.add(x, g + 0.16, z, 4.6 + 0.3 * Math.sin(t * 3 + u.uid), GOLD, 0.55, 0);
        if (u.rollCall !== undefined && run) glows.add(x, g + 1.4, z, 3.2, GOLD, 0.22 + 0.08 * Math.sin(t * 5 + u.uid));
      }

      let np = 0;
      for (const f of st.rankFx ?? []) {
        const age = t - f.at; if (age < 0) continue;
        const u = f.uid === undefined ? undefined : st.units.find((q) => q.uid === f.uid), x = (u?.pos.x ?? f.x) * S, z = (u?.pos.y ?? f.y) * S, y = G(x, z), R = f.r * S, key = `${f.kind}:${f.at}:${f.uid ?? f.x | 0}`;
        if (f.kind === 'promote') {
          const top = y + (u ? ctx.topOf(u) : 3), out = run && t - run.start < 1.2;
          if (age < 1.45 && !out) { // 훈장이 돌며 내려와 머리 위에서 번쩍이고, 가슴으로 스며든다
            const q = smooth(age / 0.5), sink = smooth((age - 1.1) / 0.35), s = 1.45 * smooth(age / 0.12) * (1 - 0.95 * sink), h = top + 7.5 - 5.4 * q - 3 * sink, a = (1 - q) * 7 + 0.35 * Math.sin(age * 5);
            medal.put(x, h, z, s, s, s, 0, a); core.put(x, h, z, s, s, s, 0, a); ribbon.put(x, h, z, s, s, s, 0, a); glows.add(x, h, z, 5 + 3 * Math.max(0, 1 - Math.abs(age - 0.55) / 0.2), GOLD, 0.55 * (1 - sink));
          }
          if (age > 0.48 && once(key)) for (let j = 0; j < Math.ceil(18 * n3); j++) { const a = hash(j, f.at) * TAU, v = 4 + hash(j, 3) * 5; sparks.emit(x, top - 0.6, z, Math.cos(a) * v, 3 + hash(j, 5) * 6, Math.sin(a) * v, 0.4 + hash(j, 7) * 0.4, 0.55, j % 3 ? GOLD : PALE, 1, 14, 0.6, 0.7); }
          if (age > 0.48 && age < 1.1) { const q = (age - 0.48) / 0.62; rings.add(x, y + 0.18, z, 3 + 6 * smooth(q), GOLD, 1.3 * (1 - q), 0); beams.add(x, y, z, x, y + 12 * (1 - q * 0.4), z, 2.2 * (1 - q), GOLD, 0.8 * (1 - q)); }
          if (age > 0.5 && age < 2.7 && u?.rank && np < plates.length) { const p = plates[np++], k = smooth((age - 0.5) / 0.15) * (1 - smooth((age - 2.3) / 0.4)); p.write(`${RANKS[f.k]} ${u.rank.name}`, `${RANKS[f.k]} ${u.rank.name}`); p.sprite.visible = true; p.sprite.position.set(x, top + 5.4 + age * 0.3 - 2 * smooth((age - 1.1) / 0.4), z); p.sprite.scale.set(7.2, 1.8, 1); p.sprite.material.opacity = k; }
        } else if (f.kind === 'stand') {
          if (age < 1.5) { const k = 1 - age / 1.5; rings.add(x, y + 0.2, z, 6 * smooth(age / 0.2), PALE, 1.2 * k, 0); glows.add(x, y + 1.6, z, 6, GOLD, 0.8 * k); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * 2; chev.put(x + Math.cos(a) * 2.3, y + 1.6, z + Math.sin(a) * 2.3, 0.5 * k, 0.5 * k, 0.5 * k, 0, -a + Math.PI / 2); } }
        } else if (f.kind === 'name') {
          if (age < 1.8) { const k = 1 - age / 1.8; for (let i = 0; i < 2; i++) rings.add(x, y + 0.18, z, R * 2 * smooth(age / 0.9 - i * 0.25), i ? GOLD : PALE, 0.9 * k, 0); chev.put(x, y + 1 + age * 3.4, z, 1.1 * Math.min(1, k * 2.5), 1.1 * Math.min(1, k * 2.5), 1, 0, t * 2); }
        } else if (f.kind === 'order') {
          if (age < 2) {
            const k = smooth(age / 0.18) * (1 - smooth((age - 1.6) / 0.4)), H = 5.4 * k;
            pole.put(x, y, z, 0.42, H, 0.42); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.6, b = 1 + 0.12 * Math.sin(age * 34); horn.put(x, y + H, z, 1.15 * k * b, 1.15 * k * b, 1.15 * k * b, 0, -a); }
            for (let i = 0; i < 4; i++) { const q = age / 0.9 - i * 0.28; if (q > 0 && q < 1) rings.add(x, y + 0.2 + (1 - q) * 1.5, z, R * 2 * smooth(q), i % 2 ? GOLD : PALE, 1.1 * (1 - q), 0); }
          }
        } else if (f.kind === 'volley') {
          if (age < 1.15) { const n = Math.round(66 * n3); for (let j = 0; j < n; j++) { const q = age / 0.16 - hash(j, 2) * 1.5 - (j % 3) * 2.1; if (q < 0 || q > 1) { // 5.108.1 세 차례 일제 사격: 떨어진 자리마다 불꽃과 흙먼지
              if (q > 1 && q < 2.6) { const hx = x + (hash(j, 4) - 0.5) * R, hz = z + (hash(j, 6) - 0.5) * R, e = 1 - (q - 1) / 1.6; glows.add(hx, y + 0.5, hz, 2.6 * e, GOLD, 0.9 * e); shade.add(hx, y + 0.5 + (1 - e) * 1.2, hz, 1.2 + 1.8 * (1 - e), DUST, 0.45 * e); } continue; } const a = j * 2.4, r0 = R * 2.6, ex = x + (hash(j, 4) - 0.5) * R, ez = z + (hash(j, 6) - 0.5) * R, sx = x + Math.cos(a) * r0, sz = z + Math.sin(a) * r0, p = (v: number): [number, number, number] => [sx + (ex - sx) * v, y + 3.4 * (1 - v) + 0.4, sz + (ez - sz) * v]; beams.add(...p(Math.max(0, q - 0.35)), ...p(q), 0.75, j % 3 ? GOLD : PALE, 1.4); } }
          if (age > 0.1 && once(key)) { vfx.kick = Math.max(vfx.kick, 0.025); for (let j = 0; j < Math.ceil((22 + 20 * f.k) * n3); j++) { const a = hash(j, f.x) * TAU, v = 6 + hash(j, 3) * 10; sparks.emit(x + Math.cos(a) * R * 0.4, y + 0.5, z + Math.sin(a) * R * 0.4, Math.cos(a) * v, 5 + hash(j, 5) * 9, Math.sin(a) * v, 0.4 + hash(j, 8) * 0.4, 0.6, j % 3 ? GOLD : PALE, 1, 18, 0.6, 0.8); } }
          if (age > 0.08 && age < 0.8) { const q = (age - 0.08) / 0.72; rings.add(x, y + 0.18, z, R * 2.1 * smooth(q * 2), PALE, 1.3 * (1 - q), 0); glows.add(x, y + 1, z, R * 1.7, GOLD, 0.75 * (1 - q) ** 2); shade.add(x, y + 0.12, z, R * 2, DARK, 0.45 * (1 - q)); }
          if (age < 1.6) for (let j = 0; j < Math.round(26 * n3); j++) { const d = age - hash(j, 9) * 0.25; if (d < 0) continue; const a = hash(j, 1) * TAU, v = 3 + hash(j, 2) * 5, r = R * 0.35 + v * Math.min(d, 0.9), h = Math.max(0.1, 0.6 + 8 * d - 13 * d * d), s = 1.5 * (1 - smooth((age - 1.2) / 0.4)); shellCase.put(x + Math.cos(a) * r, y + h, z + Math.sin(a) * r, s, s, s, h > 0.11 ? d * 14 + j : Math.PI / 2, j, h > 0.11 ? d * 9 : j); }
        } else if (f.kind === 'kit') {
          if (age < 2) {
            const q = Math.min(1, age / 0.22), s = 1.7 * (1 - smooth((age - 1.6) / 0.4)), h = 14 * (1 - q * q), sq = age > 0.22 && age < 0.36 ? 0.82 : 1;
            kit.put(x, y + h, z, s / sq, s * sq, s / sq, 0, 0.5); const c = Math.cos(0.5), n = Math.sin(0.5); cross.put(x + n * 0.62 * s, y + h + 0.5 * s, z + c * 0.62 * s, s * 0.9, s * 0.9, s, 0, 0.5);
            if (age > 0.22) { rings.add(x, y + 0.18, z, R * 2 * smooth((age - 0.22) / 0.5), GREEN, 1 - (age - 0.22) / 1.78, 0); let m = 0; for (const a of st.units) { if (a.side !== 'player' || a.hp <= 0 || a.stats.moveSpeed <= 0 || (a.pos.x - f.x) ** 2 + (a.pos.y - f.y) ** 2 > f.r ** 2) continue; if (++m > 10) break; const ax = a.pos.x * S, az = a.pos.y * S, k = smooth((age - 0.3) / 0.2) * (1 - smooth((age - 1.3) / 0.5)); cross.put(ax, G(ax, az) + ctx.topOf(a) * 0.8 + age * 1.4, az, 1.3 * k, 1.3 * k, 1.3 * k, 0, t * 2.4 + m); } }
          }
        }
      }

      if (run) {
        const age = t - run.start, left = run.until - t, x = run.x * S, z = run.y * S, y = G(x, z), R = 21;
        // 깃발 열둘이 차례로 꽂히고 끝까지 나부낀다
        for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R, q = Math.min(1, Math.max(0, age - i * 0.05) / 0.16), out = smooth((0.7 - left) / 0.7), H = 6.6; if (q <= 0) continue; const g = G(px, pz) + 16 * (1 - q * q) - out * (H + 3); pole.put(px, g - 0.4, pz, 0.26, H, 0.26); flag.put(px, g + H - 1.6, pz, 3.6, 2.1, 1 + 0.6 * Math.sin(t * 5 + i), 0, Math.sin(t * 3.2 + i) * 0.16 + 0.5); }
        // 처음 한 번: 큰 황동 갈매기 셋이 하늘에서 차례로 내려와 겹친다
        if (age < 2.2) for (let i = 0; i < 3; i++) { const q = smooth((age - 0.15 - i * 0.16) / 0.28), k = q * (1 - smooth((age - 1.7) / 0.5)); if (q > 0) { chev.put(x, y + 10 + i * 2.5 + 18 * (1 - q), z, 5 * k, 3.4 * k, 3 * k, 0, 0.7); glows.add(x, y + 10.5 + i * 2.5, z, 13 * k, GOLD, 0.25 * k); } }
        if (age < 1.2) for (let i = 0; i < 3; i++) rings.add(x, y + 0.2, z, 90 * smooth(age / 1.2 - i * 0.12), i ? GOLD : PALE, 1.1 * (1 - age / 1.2), 0);
        if (once(`roll:${run.start}`)) vfx.kick = Math.max(vfx.kick, 0.06);
        rings.add(x, y + 0.18, z, R * 2, GOLD, 0.35 * Math.min(1, left), 0);
      }
      if (burst.size > 256) burst.clear();
      for (const p of props) p.end(); for (const p of sprites) p.end(); beams.end(); sparks.tick(dt, ctx.camera);
    },
    dispose(): void { for (const p of props) p.dispose(); for (const p of sprites) p.dispose(); for (const p of plates) p.dispose(); beams.dispose(); sparks.dispose(); disposeTex(dot, ringT, band, ...badges); },
  };
  return vfx;
}
