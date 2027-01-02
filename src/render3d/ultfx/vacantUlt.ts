/**
 * 바칸트 「입혀 주기」 · 받들어 창 · 근무 교대 · 거울 닦기 · 궁극기 「돌아온 의장대」 입체 연출 (그림만, 6.4)
 * 읽는 값: state.wearFx, 병력의 worn·vcGoal·reliefUntil·glareUntil·dress, ultRuns 의 guardReturn.
 *
 *  · 입은 갑옷    : 병력 둘레에 금빛 판 넷과 머리 위 부챗살 볏이 떠서 몸을 따라다닌다. 갑옷 체력이 줄면 판이 하나씩 떨어지고, 맞으면 번쩍인다.
 *  · 입기 / 벗기  : 판이 밖에서 날아와 맞물린다 / 밖으로 벌어지며 내려앉는다. 부서지면 금빛 조각이 튄다.
 *  · 받들어 창    : 창날 미늘창의 줄이 앞으로 누우며 차례로 내지른다.
 *  · 근무 교대    : 아군마다 앞에 속이 빈 빛의 갑옷이 내려서서 막는다.
 *  · 거울 닦기    : 둘레에 둥근 거울 여덟이 서서 한가운데로 빛을 모았다가 터뜨린다. 눈부신 적의 머리 위에는 십자 빛이 돈다.
 *  · 돌아온 의장대 : 무리 뒤에 커다란 거울 문이 열리고, 빛의 갑옷이 나와 병력마다 겹쳐 선다. 끝나면 빛의 판으로 터진다.
 */
import * as THREE from 'three';
import type { BattleState, UnitState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, Sprites, bandTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { thinRing } from './fKit';

const C = (h: number) => new THREE.Color(h), TAU = Math.PI * 2;
const GOLD = C(0xffb02e), PALE = C(0xffe9b0), DEEP = C(0xc06a10), DARK = C(0x2a1c08);
const _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _b = new THREE.Matrix4();
class Prop {
  readonly mesh: THREE.InstancedMesh; private n = 0; private readonly local = new THREE.Matrix4();
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private readonly max: number, order = 2) { this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = order; }
  begin(): void { this.n = 0; }
  at(base: THREE.Matrix4, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0): void {
    if (this.n >= this.max || Math.abs(sx * sy * sz) < 1e-7) return; this.mesh.setMatrixAt(this.n++, this.local.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)).premultiply(base));
  }
  end(): void { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
const std = (c: number, r: number, m: number, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, flatShading: true, side: THREE.DoubleSide, emissive: e, emissiveIntensity: 0.5 });
const light = (c: number, k: number, o: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
/** 배가 부른 방패꼴 판: 앞이 +x, 높이 1 · 너비 1 */
function plateGeo(): THREE.BufferGeometry {
  const sh = new THREE.Shape([[-0.42, 0.5], [0.42, 0.5], [0.5, 0.2], [0.34, -0.25], [0, -0.55], [-0.34, -0.25], [-0.5, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.03, bevelSegments: 1 }); const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - p.getX(i) ** 2 * 0.7); g.rotateY(Math.PI / 2); g.computeVertexNormals(); return g;
}
/** 부챗살 한 장: 아래가 원점, 높이 1 */
function bladeGeo(): THREE.BufferGeometry { const g = new THREE.ExtrudeGeometry(new THREE.Shape([[-0.06, 0.25], [0.06, 0.25], [0.15, 0.94], [0, 1.05], [-0.15, 0.94]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.05, bevelEnabled: false }); g.translate(0, 0, -0.025); return g; }
/** 미늘창 머리: +x 로 길이 1 */
function axeGeo(): THREE.BufferGeometry { const g = new THREE.ExtrudeGeometry(new THREE.Shape([[0, -0.04], [0.3, -0.05], [0.44, -0.3], [0.2, -0.46], [0.02, -0.36], [0.1, -0.16]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.05, bevelEnabled: false }); g.translate(0, 0, -0.025); return g; }

export function makeVacantUlt(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const dot = softDot(), ringT = thinRing(0.07), band = bandTex();
  const rings = new Sprites(160, ringT, true, true, 6), glows = new Sprites(260, dot, false, true, 9), pools = new Sprites(120, dot, true, false, 4);
  const beams = new Beams(900, band, true, 9), sparks = new Sparks(420, dot, true);
  const goldM = std(0xc99a45, 0.35, 0.65, 0x3a2204), dark = std(0x1c1b24, 0.4, 0.6), steel = std(0xc9ced6, 0.25, 0.8), glass = new THREE.MeshStandardMaterial({ color: 0xeaf2fa, roughness: 0.06, metalness: 0.95, side: THREE.DoubleSide, emissive: 0x6a5a30, emissiveIntensity: 0.6 });
  const plateG = plateGeo(), bladeG = bladeGeo();
  const plate = new Prop(plateG, goldM, 420), plate2 = new Prop(plateG.clone(), dark, 420), blade = new Prop(bladeG, goldM.clone(), 560), blade2 = new Prop(bladeG.clone(), dark.clone(), 420), axe = new Prop(axeGeo(), steel, 40), pole = new Prop(new THREE.CylinderGeometry(0.5, 0.5, 1, 7).rotateZ(Math.PI / 2), dark.clone(), 120), tip = new Prop(new THREE.ConeGeometry(0.5, 1, 4).rotateZ(-Math.PI / 2), steel.clone(), 40);
  const frame = new Prop(new THREE.TorusGeometry(1, 0.09, 6, 28).rotateY(Math.PI / 2), goldM.clone(), 30), disc = new Prop(new THREE.CircleGeometry(1, 28).rotateY(Math.PI / 2), glass, 30), box = new Prop(new THREE.BoxGeometry(1, 1, 1), goldM.clone(), 60), pane = new Prop(new THREE.BoxGeometry(1, 1, 1), glass.clone(), 12);
  const LM = light(0xffb840, 0.9, 0.3), LB = light(0xffd070, 1.3, 0.5);
  const gPlate = new Prop(plateG.clone(), LM, 900, 7), gBlade = new Prop(bladeG.clone(), LB, 900, 7), gHelm = new Prop(new THREE.CylinderGeometry(0.5, 0.44, 1, 12, 1, true, Math.PI / 2 + 0.8, TAU - 1.6), LM.clone(), 140, 7), gTorso = new Prop(new THREE.CylinderGeometry(0.5, 0.32, 1, 10, 1, true), LM.clone(), 140, 7);
  const props = [plate, plate2, blade, blade2, axe, pole, tip, frame, disc, box, pane, gPlate, gBlade, gHelm, gTorso], sprites = [rings, glows, pools];
  group.add(...props.map((p) => p.mesh), ...sprites.map((p) => p.mesh), beams.mesh, sparks.mesh);
  const clock = new Clock(), burst = new Set<string>();
  /** 높이 h 만큼 떠서 facing 을 보는 틀 */
  const base = (x: number, y: number, z: number, face: number, sc: number): THREE.Matrix4 => _b.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, -face, 0)), _s.set(sc, sc, sc)).clone();
  /** 부챗살 볏 */
  const fan = (B: THREE.Matrix4, x: number, y: number, n: number, L: number, open: number, a: Prop, b: Prop, yaw = Math.PI / 2) => { for (let i = 0; i < n; i++) { const q = (i / (n - 1) - 0.5) * 2.4 * open; (i % 2 ? b : a).at(B, x, y, 0, L, L, L, 0, yaw, 0 - q); } };
  /** 속이 빈 빛의 갑옷: 키 2.6, 앞이 +x */
  const ghost = (B: THREE.Matrix4, k: number) => {
    if (k < 0.03) return; const o = (v: number) => v * (0.9 + 0.1 * k); gTorso.at(B, 0, 1.35, 0, 0.85 * k, 0.8, 1.1 * k); gHelm.at(B, 0, 2.15, 0, 0.56 * k, 0.56, 0.52 * k); fan(B, 0, 2.3, 7, 0.75 * k, k, gBlade, gBlade);
    for (const s of [-1, 1]) { gPlate.at(B, 0.05, o(1.72), s * 0.66, 0.5 * k, 0.5, 0.6, 0, -s * 1.2, 0.3); gPlate.at(B, 0.08, 0.55, s * 0.26, 0.5 * k, 0.95, 0.4); } gPlate.at(B, 0.42, 1.42, 0, 0.6 * k, 0.8, 0.8);
  };

  const vfx: UltVfx = {
    group, kick: 0,
    update(st: BattleState, ctx: VfxCtx): void {
      const t = st.time, dt = clock.step(t), run = st.ultRuns?.find((r) => r.kind === 'guardReturn');
      const held = !!st.worn?.length || st.units.some((u) => u.vcGoal || (u.reliefUntil ?? 0) > t || (u.glareUntil ?? 0) > t || u.dress);
      if (!st.wearFx?.length && !run && !held && sparks.live === 0) { group.visible = false; return; }
      group.visible = true; for (const p of props) p.begin(); for (const p of sprites) p.begin(ctx.camera); beams.begin(ctx.camera);
      const G = ctx.ground, n3 = ctx.heavy ? 1 : 0.55, once = (k: string): boolean => { if (burst.has(k)) return false; burst.add(k); return true; };
      const chips = (key: string, x: number, y: number, z: number, n: number, sp: number, size = 0.24) => { if (once(key)) for (let i = 0; i < n * n3; i++) { const a = hash(i, x) * TAU, v = sp * (0.4 + hash(i, 2)); sparks.emit(x, y, z, Math.cos(a) * v, 2 + hash(i, 4) * sp * 0.8, Math.sin(a) * v, 0.4 + hash(i, 6) * 0.5, size, i % 3 ? GOLD : PALE, 1.5, 9, 0.6, 0.06); } };
      const top = (u: UnitState) => 1.5 + u.radius * S * 1.5;

      for (const u of st.units) {
        if (u.hp <= 0) continue; const x = u.pos.x * S, z = u.pos.y * S, y = G(x, z), r = u.radius * S, H = top(u);
        // 달려가는 빈 갑옷: 뒤로 끌리는 빛줄기
        if (u.vcGoal) { const c = Math.cos(u.facing), n = Math.sin(u.facing); for (let i = 0; i < 4; i++) { const o = (i - 1.5) * 0.3, yy = y + 0.5 + i * 0.32; beams.add(x - n * o, yy, z + c * o, x - n * o - c * (2.4 + hash(i, 1)), yy, z + c * o - n * (2.4 + hash(i, 1)), 0.2, i % 2 ? GOLD : PALE, 0.8); } rings.add(x, y + 0.14, z, r * 2 + 1, GOLD, 0.7, 0); }
        // 입은 갑옷
        const w = u.worn?.[u.worn.length - 1];
        if (w) {
          const q = smooth((t - w.at) / 0.4), far = (1 - q) * 2.4, hit = Math.max(0, 1 - (t - (w.hitAt ?? -9)) / 0.18), left = Math.ceil(w.hp / w.maxHp * 4), sc = 0.72 + r * 0.72, two = (u.worn?.length ?? 1) > 1, sway = Math.sin(t * 2.1 + u.uid) * 0.04;
          const B = base(x, y, z, u.turretAngle ?? u.facing, 1), R = r + 0.42 + hit * 0.16 + far;
          for (let i = 0; i < 4; i++) { const a = [0.62, -0.62, 2.3, -2.3][i], up = H * (i < 2 ? 0.52 : 0.56) + sway + far * 0.5; if (i < left || i === 0) { plate.at(B, Math.cos(a) * R, up, Math.sin(a) * R, 1, sc * 1.05, sc * 0.95, 0, -a, 0.1); plate2.at(B, Math.cos(a) * (R + 0.07), up + sc * 0.06, Math.sin(a) * (R + 0.07), 0.8, sc * 0.55, sc * 0.48, 0, -a, 0.1); } }
          for (const s of [-1, 1]) plate.at(B, 0, H * 0.86 + sway + far, s * (R - 0.02), 1, sc * 0.55, sc * 0.75, 0, -s * Math.PI / 2, 0.75);
          fan(B, -0.05, H + 0.12 + sway + far, two ? 11 : 7, sc * 0.85, q, blade, blade2);
          rings.add(x, y + 0.13, z, (r + 0.55) * 2, GOLD, 0.55, 0); if (two) rings.add(x, y + 0.15, z, (r + 0.85) * 2, PALE, 0.45, 0); if (hit > 0) glows.add(x, y + H * 0.55, z, 1.6 + r * 2, PALE, 0.55 * hit);
        }
        // 근무 교대: 앞에 선 빛의 갑옷
        const g = (u.reliefUntil ?? 0) - t; if (g > 0) { const k = smooth(g / 0.35) * smooth((t - (st.wearFx?.find((f) => f.kind === 'relief' && Math.abs(f.at + (f.sec ?? 0) - u.reliefUntil!) < 0.1)?.at ?? t - 1)) / 0.35), a = u.turretAngle ?? u.facing, R = r + 0.85; ghost(base(x + Math.cos(a) * R, y + (1 - k) * 3.2, z + Math.sin(a) * R, a, 0.62 + r * 0.45), k); rings.add(x + Math.cos(a) * R, y + 0.14, z + Math.sin(a) * R, 1.3 + r, GOLD, 0.6 * k, 0); }
        // 눈부심: 머리 위에서 도는 십자 빛
        const e = (u.glareUntil ?? 0) - t; if (e > 0) { const k = smooth(e / 0.3), yy = y + H + 0.5, a = t * 3 + u.uid, L = 0.75 + 0.15 * Math.sin(t * 11 + u.uid); for (let i = 0; i < 2; i++) { const b = a + i * Math.PI / 2; beams.add(x - Math.cos(b) * L, yy, z - Math.sin(b) * L, x + Math.cos(b) * L, yy, z + Math.sin(b) * L, 0.24, PALE, k); } beams.add(x, yy - L, z, x, yy + L, z, 0.2, GOLD, k); glows.add(x, yy, z, 0.9, PALE, k); }
        // 돌아온 의장대: 병력에 겹쳐 선 빛의 갑옷
        const d = u.dress; if (d && d.left > 0 && run) { const k = smooth((t - run.start - 0.35) / 0.5) * smooth((d.until - t) / 0.1), hit = Math.max(0, 1 - (t - (d.hitAt ?? -9)) / 0.2); ghost(base(x - Math.cos(u.facing) * 0.15, y, z - Math.sin(u.facing) * 0.15, u.turretAngle ?? u.facing, (0.78 + r * 0.72) * (1 + hit * 0.06)), k * (0.6 + 0.4 * d.left / d.max)); rings.add(x, y + 0.14, z, (r + 0.6) * 2, GOLD, 0.6 * k, 0); if (hit > 0) glows.add(x, y + H * 0.6, z, 2 + r * 2, PALE, 0.5 * hit); }
      }

      for (const f of st.wearFx ?? []) {
        const age = t - f.at; if (age < 0) continue; const x = f.x * S, z = f.y * S, y = G(x, z), R = f.r * S, id = `${f.kind}:${f.at}:${f.x}`;
        if (f.kind === 'call' && age < 0.8) { const k = 1 - smooth(age / 0.8), q = smooth(age / 0.45); for (let j = 0; j < 2; j++) rings.add(x, y + 0.16, z, (R + 0.5) * 2 + (1 - q) * (3 + j * 2), j ? PALE : GOLD, 0.9 * k, 0); beams.add(x, y + 0.2, z, x, y + 5 * q, z, 0.7, GOLD, k); }
        else if (f.kind === 'on' && age < 0.8) { const k = 1 - smooth((age - 0.25) / 0.5); if (age > 0.3) chips(id, x, y + 1.4, z, 16, 4, 0.2); rings.add(x, y + 0.2, z, (R + 0.4) * 2 + smooth((age - 0.3) / 0.4) * 2.4, PALE, k, 0); glows.add(x, y + 1.3, z, 2.2 + R * 2, GOLD, 0.8 * k * smooth(age / 0.3)); }
        else if (f.kind === 'off' && age < 0.7) { const q = smooth(age / 0.5), k = 1 - q, B = base(x, y, z, 0, 1); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, d = R + 0.4 + q * 1.5; gPlate.at(B, Math.cos(a) * d, 1.3 - q * 0.9, Math.sin(a) * d, 1, 0.9 * k, 0.9 * k, 0, -a, 0); } rings.add(x, y + 0.15, z, (R + 0.5 + q * 1.6) * 2, GOLD, 0.8 * k, 0); }
        else if (f.kind === 'break' && age < 1.1) {
          chips(id, x, y + 1.4, z, 30, 7, 0.28); const B = base(x, y, z, 0, 1), k = 1 - smooth((age - 0.7) / 0.4);
          for (let i = 0; i < 9; i++) { const a = i * 2.4 + f.at, v = 3.2 + hash(i, 1) * 3, h = Math.max(0.12, 1.3 + (3.4 + hash(i, 3) * 2) * age - 8 * age * age); (i % 3 ? plate : plate2).at(B, Math.cos(a) * v * Math.min(age, 0.8), h, Math.sin(a) * v * Math.min(age, 0.8), 0.7, 0.42 * k, 0.38 * k, age * 9 * (h > 0.13 ? 1 : 0) + i, i, age * 7); } rings.add(x, y + 0.2, z, (R + 0.5 + smooth(age / 0.4) * 2.2) * 2, GOLD, 0.9 * (1 - smooth(age / 0.5)), 0); glows.add(x, y + 1.3, z, 3.4, PALE, 1 - smooth(age / 0.3));
        } else if (f.kind === 'guard' && age < 1) { const q = smooth(age / 0.25), k = 1 - smooth((age - 0.55) / 0.45), B = base(x, y, z, 0, 1); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; gPlate.at(B, Math.cos(a) * (R + 0.55), 1.1 * q, Math.sin(a) * (R + 0.55), 1, 1.5 * q * k, 1 * k, 0, -a, 0); } rings.add(x, y + 0.15, z, (R + 0.7) * 2, GOLD, 0.8 * k, 0); }
        else if (f.kind === 'lances' && age < 1.5) {
          // 한 줄로 선 미늘창이 세워졌다가(0.18초) 앞으로 눕고 내지른다
          const dir = f.dir ?? 0, L = (f.len ?? 300) * S, c = Math.cos(dir), n = Math.sin(dir), N = 9, k = smooth(age / 0.12) * (1 - smooth((age - 0.95) / 0.45));
          for (let i = 0; i < N; i++) {
            const o = (i / (N - 1) - 0.5) * R * 1.8, late = Math.abs(i - (N - 1) / 2) * 0.03, down = smooth((age - 0.14 - late) / 0.14), q = smooth((age - 0.26 - late) / 0.2), d = q * (L - 3) + 0.6, px = x - n * o + c * d, pz = z + c * o + n * d, yy = G(px, pz) + 1.15 + (1 - down) * 1.3, tilt = (1 - down) * 1.45, B = base(px, yy, pz, dir, 1);
            pole.at(B, Math.cos(tilt) * 0.4, Math.sin(tilt) * 0.4, 0, 4.2 * k, 0.13, 0.13, 0, 0, tilt); const hx = Math.cos(tilt) * 2.2, hy = Math.sin(tilt) * 2.2; axe.at(B, hx, hy, 0, 1.9 * k, 1.9 * k, 1.9, 0, 0, tilt); tip.at(B, Math.cos(tilt) * 3.1, Math.sin(tilt) * 3.1, 0, 1.3 * k, 0.24 * k, 0.24, 0, 0, tilt);
            if (q > 0.02) { const tail = Math.min(d, 7) * (1 - smooth((age - 0.5) / 0.4)); beams.add(px + c * 2.6, yy, pz + n * 2.6, px + c * (2.6 - tail), yy, pz + n * (2.6 - tail), 0.55, i % 2 ? GOLD : PALE, 0.95 * k); }
          }
          const q = smooth((age - 0.26) / 0.24); if (q > 0 && age < 1) for (let j = 0; j < 4; j++) { const d = L * q * (1 - j * 0.14), cx = x + c * d, cz = z + n * d, yy = G(cx, cz) + 0.3; beams.add(cx - n * R, yy, cz + c * R, cx + n * R, yy, cz - c * R, 0.6 - j * 0.1, j ? GOLD : PALE, (1 - smooth((age - 0.45) / 0.4)) * (1 - j * 0.22)); }
          if (age > 0.4 && once(id)) { vfx.kick = Math.max(vfx.kick, 0.09); for (let i = 0; i < 44 * n3; i++) { const d = L * hash(i, 1), o = (hash(i, 2) - 0.5) * 2 * R, px = x + c * d - n * o, pz = z + n * d + c * o; sparks.emit(px, G(px, pz) + 0.5, pz, c * 7, 2 + hash(i, 3) * 4, n * 7, 0.4 + hash(i, 4) * 0.4, 0.24, i % 2 ? GOLD : PALE, 1.5, 9, 0.5, 0.08); } }
          for (let j = 0; j < 5; j++) { const d = L * (j + 0.5) / 5, px = x + c * d, pz = z + n * d; pools.add(px, G(px, pz) + 0.06, pz, R * 2.3, DARK, 0.3 * smooth((age - 0.3) / 0.1) * (1 - smooth((age - 0.9) / 0.6))); }
        } else if (f.kind === 'relief' && age < 1.1) { const q = smooth(age / 0.45), k = 1 - smooth((age - 0.4) / 0.7); rings.add(x, y + 0.2, z, R * 2 * q, GOLD, 0.9 * k, 0); rings.add(x, y + 0.22, z, R * 1.5 * q, PALE, 0.6 * k, 0); pools.add(x, y + 0.06, z, R * 2.1, DEEP, 0.28 * k); const B = base(x, y, z, 0, 1); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; gBlade.at(B, Math.cos(a) * R * q, 0.1, Math.sin(a) * R * q, 1.5 * k, 1.9 * k, 1, 0, -a + Math.PI / 2, 0); } chips(id, x, y + 0.6, z, 18, 6); }
        else if (f.kind === 'glare') {
          const sec = f.sec ?? 4; if (age > 1.9) continue; const up = smooth(age / 0.25) * (1 - smooth((age - 1.35) / 0.45)), fire = age - 0.35, N = 8;
          for (let i = 0; i < N; i++) { const a = i / N * TAU + 0.2, px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R, gy = G(px, pz), B = base(px, gy - (1 - up) * 2.5, pz, a + Math.PI, 1), m = 1.05 * up; frame.at(B, 0, 1.75, 0, 1, m, m, 0, 0, 0.14); disc.at(B, 0.03, 1.75, 0, 1, m * 0.95, m * 0.95, 0, 0, 0.14); pole.at(B, 0, 0.45, 0, 1, 0.16, 0.16, 0, 0, Math.PI / 2); for (let j = 0; j < 6; j++) { const b = j / 6 * TAU; blade.at(B, -0.05, 1.75 + Math.cos(b) * m * 0.75, Math.sin(b) * m * 0.75, 0.7 * up, 0.75 * up, 0.7, b, Math.PI / 2, 0); } if (fire > -0.15 && fire < 0.9) { const k = 1 - smooth((fire - 0.35) / 0.5); beams.add(px, gy + 1.75, pz, x, y + 1.6, z, 0.75, i % 2 ? GOLD : PALE, k); glows.add(px, gy + 1.75, pz, 1.9, PALE, 0.7 * k); } }
          if (fire > 0) { const k = 1 - smooth(fire / 0.7), q = smooth(fire / 0.4); glows.add(x, y + 1.6, z, 3 + R * q, PALE, 0.65 * k); for (let j = 0; j < 14; j++) { const a = j / 14 * TAU + 0.1, l = R * 1.05 * q; beams.add(x, y + 1.2, z, x + Math.cos(a) * l, y + 0.9, z + Math.sin(a) * l, 0.5, j % 2 ? GOLD : PALE, 0.9 * k); } rings.add(x, y + 0.2, z, R * 2 * q, GOLD, 0.9 * k, 0); if (once(id)) vfx.kick = Math.max(vfx.kick, 0.06); } void sec;
        } else if (f.kind === 'burst' && age < 1) {
          const q = smooth(age / 0.4), k = 1 - smooth((age - 0.2) / 0.6), B = base(x, y, z, 0, 1); chips(id, x, y + 1.2, z, 12, 8, 0.28); rings.add(x, y + 0.2, z, R * 2 * q, GOLD, 0.8 * k, 0); glows.add(x, y + 1.2, z, 3.4, PALE, 0.7 * (1 - smooth(age / 0.35)));
          for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + f.x, d = R * q; gPlate.at(B, Math.cos(a) * d, 1.2 + Math.sin(q * Math.PI) * 0.7, Math.sin(a) * d, 1, 1.1 * k, 1 * k, 0, -a, age * 4); } for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + f.y; beams.add(x, y + 1, z, x + Math.cos(a) * R * q, y + 0.5, z + Math.sin(a) * R * q, 0.45, GOLD, k * 0.8); } if (once(`k:${f.at}`)) vfx.kick = Math.max(vfx.kick, 0.16);
        }
      }

      if (run && run.kind === 'guardReturn') {
        // 무리 뒤(화면 안쪽)에 거울 문이 서고 두 짝이 열린다
        const age = t - run.start, x = run.x * S, z = run.y * S, cam = ctx.camera.position, a = Math.atan2(cam.z - z, cam.x - x), px = x - Math.cos(a) * 7, pz = z - Math.sin(a) * 7, y = G(px, pz), up = smooth(age / 0.35) * (1 - smooth((age - 2.3) / 0.6)), open = smooth((age - 0.35) / 0.5), B = base(px, y - (1 - up) * 8, pz, a, 1);
        if (up > 0.01) {
          for (const s of [-1, 1]) { box.at(B, 0, 3.6, s * 2.9, 0.5, 7.2, 0.5); plate.at(B, 0.3, 5.9, s * 2.9, 1, 1.1, 1); const w = 2.4, th = open * 1.75; for (let j = 0; j < 1; j++) { const cx = Math.sin(th) * w / 2, cz = s * (2.55 - Math.cos(th) * w / 2); pane.at(B, cx, 3.5, cz, 0.1, 6.4, w, 0, s * th, 0); box.at(B, cx, 6.75, cz, 0.18, 0.2, w, 0, s * th, 0); box.at(B, cx, 0.3, cz, 0.18, 0.2, w, 0, s * th, 0); } }
          box.at(B, 0, 7.2, 0, 0.6, 0.45, 6.4); fan(B, 0.1, 7.2, 13, 2.6, 1, blade, blade2, Math.PI / 2);
          const k = open * up; glows.add(px + Math.cos(a) * 0.5, y + 3.4, pz + Math.sin(a) * 0.5, 7, GOLD, 0.6 * k); for (let i = 0; i < 9; i++) { const o = (i - 4) * 0.52, l = 9 + 3 * hash(i, 2); beams.add(px - Math.sin(a) * o, y + 5.5 - Math.abs(i - 4) * 0.3, pz + Math.cos(a) * o, px - Math.sin(a) * o * 2.4 + Math.cos(a) * l, y + 0.2, pz + Math.cos(a) * o * 2.4 + Math.sin(a) * l, 0.8, i % 2 ? GOLD : PALE, 0.5 * k); }
          // 문에서 걸어 나오는 빛의 갑옷 다섯
          for (let i = 0; i < 5; i++) { const q = (age - 0.45 - i * 0.12) / 0.9; if (q < 0 || q > 1) continue; const o = (i - 2) * 1.7 * (0.4 + 0.6 * q), d = q * 7.5, gx = px + Math.cos(a) * d - Math.sin(a) * o, gz = pz + Math.sin(a) * d + Math.cos(a) * o; ghost(base(gx, G(gx, gz), gz, a, 1.35), Math.sin(Math.min(1, q * 1.3) * Math.PI) * 0.9 + 0.05); }
        }
        const k = smooth(age / 0.4) * smooth((run.until - t) / 0.5); pools.add(x, G(x, z) + 0.06, z, 20, DEEP, 0.16 * k); if (age < 1) rings.add(x, G(x, z) + 0.2, z, 22 * smooth(age / 0.7), GOLD, 0.9 * (1 - smooth(age)), 0); if (age > 0.3 && once(`g:${run.start}`)) vfx.kick = Math.max(vfx.kick, 0.16);
      }
      if (burst.size > 300) burst.clear();
      sparks.tick(dt, ctx.camera); for (const p of props) p.end(); for (const p of sprites) p.end(); beams.end();
    },
    dispose(): void { for (const p of props) p.dispose(); for (const o of [...sprites, beams, sparks]) o.dispose(); disposeTex(dot, ringT, band); },
  };
  return vfx;
}
