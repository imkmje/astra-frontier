/**
 * 요람 「냉동실」 · 등불 · 냉각수 · 비상 격벽 · 이름 부르기 · 궁극기 「전원 기상」 입체 연출 (그림만, 6.3)
 * 읽는 값: state.coldFx, walls(붙든 사람이 없는 free 벽), 병력의 lampAt·yrWoken, ultRuns 의 allRise.
 *
 *  차가운 푸른빛은 잠, 따뜻한 호박빛은 깨어남. 둘이 만나는 순간이 요람의 그림이다.
 *  · 잠들기     : 쓰러진 자리에서 침대가 솟아 병력을 담고 뚜껑이 닫힌 채 하늘로 실려 간다.
 *  · 깨우기     : 침대가 떨어져 서고 뚜껑이 앞으로 열리며 등불이 켜진다.
 *  · 냉각수     : 통이 터지며 물보라가 퍼지고, 얼음 가시가 돋고, 바닥에 서리가 남는다.
 *  · 비상 격벽   : 바닥에서 두 짝 격벽이 솟아 맞물린다. 체력이 줄면 경고등이 깜박이고, 끝나면 도로 내려간다.
 *  · 이름 부르기 : 병력 머리 위에 이름표가 내려와 등불 고리가 번진다.
 *  · 전원 기상   : 여덟 침대가 둥글게 떨어져 서고 가운데에서 해가 뜨듯 호박빛이 오른 뒤 한꺼번에 열린다.
 */
import * as THREE from 'three';
import type { BattleState, BulkWall } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, Sprites, bandTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { thinRing } from './fKit';
import { OPEN_AT } from '../../engine/coldRoom';

const C = (h: number) => new THREE.Color(h), TAU = Math.PI * 2;
const AMBER = C(0xff8318), WARM = C(0xffdca0), ICE = C(0x3fb4ff), PALE = C(0xbfeaff), RED = C(0xff4a22);
const _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3();
class Prop {
  readonly mesh: THREE.InstancedMesh; private n = 0; private readonly local = new THREE.Matrix4();
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private readonly max: number, order = 2) { this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = order; }
  begin(): void { this.n = 0; }
  /** base 좌표계 안의 상자 하나 */
  at(base: THREE.Matrix4, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0): void {
    if (this.n >= this.max || Math.abs(sx * sy * sz) < 1e-7) return; this.mesh.setMatrixAt(this.n++, this.local.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)).premultiply(base));
  }
  end(): void { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
const std = (c: number, r: number, m: number) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, flatShading: true });
const glow = (c: number, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });

export function makeYoramUlt(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const dot = softDot(), ringT = thinRing(0.07), band = bandTex();
  const rings = new Sprites(120, ringT, true, true, 6), glows = new Sprites(220, dot, false, true, 9), pools = new Sprites(90, dot, true, false, 4);
  const light = new Beams(420, band, true, 9), sparks = new Sparks(520, dot, true);
  const box = () => new THREE.BoxGeometry(1, 1, 1);
  const shell = new Prop(box(), std(0xcfccc0, 0.6, 0.2), 420), navy = new Prop(box(), std(0x2f4560, 0.6, 0.3), 420), iron = new Prop(box(), std(0x565c60, 0.5, 0.65), 420);
  const ice = new Prop(box(), glow(0x6fd0ff, 1.25), 200), lamp = new Prop(new THREE.SphereGeometry(0.5, 10, 7), glow(0xffb64e, 1.7), 200), warn = new Prop(box(), glow(0xff5a2a, 1.6), 120);
  const spike = new Prop(new THREE.ConeGeometry(0.5, 1, 5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x9fdcff, emissive: 0x1a5f96, emissiveIntensity: 0.9, roughness: 0.25, metalness: 0.1, flatShading: true }), 320);
  const props = [shell, navy, iron, ice, lamp, warn, spike], sprites = [rings, glows, pools];
  group.add(...props.map((p) => p.mesh), ...sprites.map((p) => p.mesh), light.mesh, sparks.mesh);
  const clock = new Clock(), burst = new Set<string>(), B = new THREE.Matrix4();
  let live: BulkWall[] = [], gone: Array<{ w: BulkWall; at: number }> = [];

  const once = (k: string): boolean => { if (burst.has(k)) return false; burst.add(k); return true; };
  const base = (x: number, y: number, z: number, yaw: number, k = 1, tilt = 0) => B.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, yaw, tilt)), _s.setScalar(k));
  /** 얼음 침대: 서 있는 통. open 0=닫힘 1=뚜껑이 앞으로 누웠다. 앞이 +x */
  const bed = (x: number, y: number, z: number, yaw: number, k: number, open: number, tilt = 0) => {
    const m = base(x, y, z, yaw, k, tilt);
    navy.at(m, -0.28, 1.05, 0, 0.16, 2.1, 1.05); shell.at(m, -0.02, 1.05, 0.5, 0.56, 2.1, 0.14); shell.at(m, -0.02, 1.05, -0.5, 0.56, 2.1, 0.14); shell.at(m, -0.02, 2.14, 0, 0.62, 0.16, 1.14); iron.at(m, 0, 0.09, 0, 0.74, 0.18, 1.2);
    ice.at(m, -0.16, 1.1, 0, 0.05, 1.75, 0.72); for (const s of [-1, 1]) iron.at(m, -0.4, 1.2, s * 0.3, 0.14, 1.5, 0.14); lamp.at(m, 0.12, 2.32, 0, 0.26, 0.26, 0.26);
    // 뚜껑: 아래 경첩으로 앞으로 눕는다
    const a = -open * 1.5, L = 1, cx = 0.3 + Math.sin(-a) * L, cy = 0.15 + Math.cos(a) * L; shell.at(m, cx, cy, 0, 0.1, 1.95, 0.86, 0, 0, a); ice.at(m, cx + Math.cos(a) * 0.06, cy + Math.sin(a) * 0.06, 0, 0.03, 0.9, 0.5, 0, 0, a); navy.at(m, cx + Math.cos(a) * 0.05, cy - Math.cos(a) * 0.68, 0, 0.05, 0.12, 0.7, 0, 0, a);
  };
  /** 격벽 한 장: 두 짝이 가운데에서 맞물린다 */
  const gate = (w: BulkWall, t: number, ctx: VfxCtx, sink: number) => {
    const age = t - w.start, up = smooth(age / 0.3) * (1 - sink), shut = smooth((age - 0.16) / 0.22), x = w.pos.x * S, z = w.pos.y * S, y = ctx.ground(x, z) - 0.2, W = w.half * S, H = 3.9, hpK = w.maxHp ? Math.max(0, (w.hp ?? 0) / w.maxHp) : 1;
    const jolt = w.blocked > 0 && t - (w.hitAt ?? -9) < 0.12 ? 0.05 : 0, m = base(x - Math.cos(w.dir) * jolt, y - H * (1 - up), z - Math.sin(w.dir) * jolt, -w.dir); if (up < 0.02) return;
    for (const s of [-1, 1]) {
      const off = (1 - shut) * W * 0.3; navy.at(m, 0, H / 2, s * (W + 0.1), 0.95, H + 0.3, 0.55); iron.at(m, 0, H + 0.25, s * (W + 0.1), 1.05, 0.22, 0.68);
      const n = 3, pw = W / n; for (let i = 0; i < n; i++) { const c = s * (pw * (i + 0.5) + off); shell.at(m, (i % 2) * 0.05, H / 2, c, 0.42, H * 0.94, pw * 0.95); navy.at(m, 0.22 + (i % 2) * 0.05, H * 0.36, c, 0.06, H * 0.34, pw * 0.66); navy.at(m, -0.22 + (i % 2) * 0.05, H * 0.36, c, 0.06, H * 0.34, pw * 0.66); iron.at(m, -0.24, H * 0.74, c, 0.08, 0.1, pw * 0.8); iron.at(m, 0.24, H * 0.74, c, 0.08, 0.1, pw * 0.8); iron.at(m, 0.24, H * 0.12, c, 0.1, 0.16, pw * 0.9); }
      // 경고등: 체력이 줄수록 빠르게 깜박인다
      const blink = hpK > 0.5 ? 1 : 0.35 + 0.65 * Math.abs(Math.sin(t * (4 + (1 - hpK) * 8))), col = hpK > 0.35 ? AMBER : RED; for (const e of [-1, 1]) (hpK > 0.35 ? lamp : warn).at(m, e * 0.5, H - 0.25, s * (W + 0.1), 0.34, 0.34, 0.34); _p.set(0.6, H - 0.25, s * (W + 0.1)).applyMatrix4(m); glows.add(_p.x, _p.y, _p.z, 1.8 * blink, col, 0.9 * up * blink);
    }
    iron.at(m, 0, H + 0.05, 0, 0.56, 0.2, W * 2 * shut); for (const h of [0.3, 0.55, 0.8]) iron.at(m, 0.27, H * h, 0, 0.12, 0.2, 0.5 * shut); // 맞물린 빗장
    // 맞은 자리에 불꽃
    const fl = 1 - (t - (w.hitAt ?? -9)) / 0.2; if (fl > 0 && fl <= 1) { const o = (hash(Math.floor((w.hitAt ?? 0) * 30), 2) - 0.5) * W * 1.6; _p.set(0.5, H * 0.45, o).applyMatrix4(m); glows.add(_p.x, _p.y, _p.z, 1.7, WARM, fl * 0.9); }
  };
  const mist = (key: string, x: number, y: number, z: number, n: number, col: THREE.Color, sp: number, up: number, heavy: boolean) => { if (!once(key)) return; for (let i = 0; i < n * (heavy ? 1 : 0.5); i++) { const a = hash(i, x) * TAU, v = sp * (0.4 + 0.6 * hash(i, z)); sparks.emit(x, y, z, Math.cos(a) * v, up * (0.4 + hash(i, 5)), Math.sin(a) * v, 0.5 + 0.5 * hash(i, 7), 0.28, col, 1.1, up * 1.4, 1.2); } };

  const vfx: UltVfx = {
    group, kick: 0,
    update(st: BattleState, ctx: VfxCtx): void {
      const t = st.time, dt = clock.step(t), runs = st.ultRuns?.filter((r) => r.kind === 'allRise') ?? [], walls = st.walls?.filter((w) => w.free) ?? [];
      for (const w of live) if (!walls.includes(w)) gone.push({ w, at: t }); live = walls; gone = gone.filter((g) => t >= g.at && t - g.at < 0.45);
      const lit = st.units.some((u) => u.hp > 0 && (t - (u.lampAt ?? -9) < 0.3 || (u.coldUntil ?? 0) > t && u.buffs.some((b) => b.key === 'yrWoken' && b.until > t)));
      if (!st.coldFx?.length && !runs.length && !walls.length && !gone.length && !lit && sparks.live === 0) { group.visible = false; return; }
      group.visible = true; for (const p of props) p.begin(); for (const p of sprites) p.begin(ctx.camera); light.begin(ctx.camera);
      const G = ctx.ground, camYaw = (x: number, z: number) => -Math.atan2(ctx.camera.position.z - z, ctx.camera.position.x - x);
      const rise = runs[0]?.kind === 'allRise' ? runs[0] : undefined;

      for (const f of st.coldFx ?? []) {
        const age = t - f.at; if (age < 0) continue; const x = f.x * S, z = f.y * S, y = G(x, z), R = f.r * S, k0 = 0.85 + Math.min(1.1, R * 0.75), yaw = camYaw(x, z) + 0.35, id = `${f.kind}${f.at}:${f.x}`;
        if (f.kind === 'sleep' && age < 1.5) {
          // 솟은 침대가 닫히고, 푸른 빛줄기를 타고 실려 간다
          const up = smooth(age / 0.18), shut = smooth((age - 0.18) / 0.25), fly = Math.max(0, age - 0.6), h = fly * fly * 26; bed(x, y - 2 * (1 - up) * k0 + h, z, yaw + fly * 1.5, k0, 1 - shut);
          light.add(x, y, z, x, y + 13, z, 1.5 * k0, ICE, 0.8 * smooth((age - 0.35) / 0.2) * (1 - smooth((age - 0.95) / 0.5))); glows.add(x, y + 1 + h, z, 3.4 * k0, ICE, 0.7 * (1 - smooth((age - 1) / 0.5))); rings.add(x, y + 0.15, z, 3.2 * k0 * smooth(age / 0.3), PALE, 0.9 * (1 - smooth((age - 0.3) / 0.5)), 0); pools.add(x, y + 0.06, z, 4 * k0, C(0x9fd4ee), 0.35 * (1 - smooth((age - 0.8) / 0.7)));
          mist(id, x, y + 0.4, z, 12, PALE, 2.6, 2, ctx.heavy);
        } else if (f.kind === 'wake' && age < 1.9) {
          const big = rise && f.at >= rise.start + OPEN_AT - 0.05; if (big) continue; // 전원 기상은 따로 그린 침대가 연다
          const drop = (1 - smooth(age / 0.16)) * 9, open = smooth((age - 0.2) / 0.25), sink = smooth((age - 1.25) / 0.6), bx = x - Math.cos(-yaw) * 1.35 * k0, bz = z - Math.sin(-yaw) * 1.35 * k0; bed(bx, y + drop - sink * 2.7 * k0, bz, yaw, k0, open);
          const k = smooth((age - 0.2) / 0.15) * (1 - smooth((age - 0.8) / 0.8)); light.add(x, y, z, x, y + 7 * k, z, 1.5 * k0, AMBER, 0.75 * k); glows.add(x, y + 1.2, z, 4.2 * k0, WARM, 0.75 * k); rings.add(x, y + 0.16, z, 4.4 * k0 * smooth((age - 0.18) / 0.4), AMBER, 1.1 * k, 0);
          if (age > 0.15) mist(id, x, y + 0.5, z, 10, PALE, 3, 1.5, ctx.heavy); if (age > 0.22) mist(`${id}w`, x, y + 0.8, z, 9, WARM, 2.2, 4, ctx.heavy);
        } else if (f.kind === 'bell' && age < 1.6) {
          for (let j = 0; j < 3; j++) { const b = age - j * 0.16; if (b > 0) rings.add(x, y + 0.2, z, R * (0.6 + 3.4 * smooth(b / 0.8)), j ? AMBER : WARM, (1 - smooth((b - 0.2) / 0.8)) * 0.95, 0); } light.add(x, y, z, x, y + 15, z, 2.6, AMBER, 0.8 * (1 - smooth(age / 1))); glows.add(x, y + 2, z, 9, AMBER, 0.55 * (1 - smooth(age / 1.1))); if (once(id)) vfx.kick = Math.max(vfx.kick, 0.12);
        } else if (f.kind === 'coolant') {
          const sec = f.sec ?? 4; if (age > sec + 0.5) continue; const q = smooth(age / 0.32), fade = 1 - smooth((age - sec + 0.2) / 0.7), pop = 1 - smooth((age - 0.1) / 0.5);
          pools.add(x, y + 0.06, z, R * 2.15 * q, C(0xa9dcf2), 0.5 * fade); pools.add(x, y + 0.07, z, R * 1.2 * q, C(0xe2f6ff), 0.45 * fade); rings.add(x, y + 0.16, z, R * 2 * q, ICE, 0.35 * fade + pop * 0.8, 0); rings.add(x, y + 0.3, z, R * 2 * smooth(age / 0.5), PALE, pop, 0); glows.add(x, y + 1, z, 8, PALE, pop * 0.9);
          // 물줄기가 호를 그리며 사방으로 튄다
          if (age < 0.6) for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + hash(i, 1) * 0.3, D = R * (0.55 + 0.45 * hash(i, 2)), p = Math.min(1, age / 0.42), arc = (v: number): [number, number, number] => [x + Math.cos(a) * D * v, y + 0.3 + Math.sin(Math.PI * v) * (1.6 + 2.2 * hash(i, 3)), z + Math.sin(a) * D * v]; for (let j = 0; j < 4; j++) { const u0 = p - j * 0.08, u1 = u0 - 0.09; if (u1 > 0) light.add(...arc(u0), ...arc(u1), 0.34 - j * 0.06, j ? ICE : PALE, (1 - smooth((age - 0.35) / 0.25)) * (1 - j * 0.18)); } }
          // 얼음 가시: 바깥으로 기운 채 돋았다가 녹는다
          const n = ctx.heavy ? 46 : 26; for (let i = 0; i < n; i++) { const a = i * 2.39996, d = R * 0.94 * Math.sqrt((i + 0.6) / n), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, g = smooth((age - 0.08 - d / R * 0.22) / 0.16) * (1 - smooth((age - sec + 0.5 - hash(i, 9) * 0.5) / 0.5)), h = (0.9 + 1.9 * hash(i, 4)) * g; if (g > 0.03) { const m = base(px, G(px, pz) - 0.05, pz, -a); spike.at(m, 0, 0, 0, 0.5 + 0.4 * hash(i, 5), h, 0.5 + 0.4 * hash(i, 6), 0, i, -0.15 - 0.35 * hash(i, 7)); } }
          mist(id, x, y + 0.6, z, 44, PALE, 9, 5, ctx.heavy); if (age < sec) for (let i = 0; i < 6; i++) { const w = (t * 0.4 + i / 6) % 1, a = i * 2.1, px = x + Math.cos(a) * R * 0.6, pz = z + Math.sin(a) * R * 0.6; glows.add(px + w, y + 0.5 + w * 1.5, pz, 3 + w * 2, C(0x7fb9d6), 0.16 * Math.sin(w * Math.PI) * fade); }
          if (once(`${id}k`)) vfx.kick = Math.max(vfx.kick, 0.12);
        } else if (f.kind === 'name' && age < 1.6) {
          const u = st.units.find((v) => v.uid === f.uid), px = (u?.pos.x ?? f.x) * S, pz = (u?.pos.y ?? f.y) * S, py = G(px, pz), q = smooth(age / 0.3), k = 1 - smooth((age - 1) / 0.55), h = py + 3 + R * 3.4 + (1 - q) * 2.5, m = base(px, h, pz, camYaw(px, pz) + Math.sin(t * 3) * 0.35, k0 * 1.6 * k);
          // 이름표: 쇠판 · 줄 셋 · 고리
          iron.at(m, 0, 0, 0, 0.08, 0.62, 1.1); navy.at(m, 0.05, 0, 0, 0.03, 0.5, 0.96); for (let i = 0; i < 3; i++) lamp.at(m, 0.075, 0.14 - i * 0.14, -0.05 * i, 0.03, 0.07, 0.74 - i * 0.16); lamp.at(m, 0.02, 0.45, 0, 0.18, 0.18, 0.18);
          glows.add(px, h, pz, 2.6, AMBER, 0.5 * k * q); for (let j = 0; j < 3; j++) { const b = age - 0.25 - j * 0.18; if (b > 0) rings.add(px, py + 0.2 + j * 0.7, pz, (1.6 + 3.6 * smooth(b / 0.6)) * k0, j ? AMBER : WARM, 1.1 * (1 - smooth((b - 0.1) / 0.6)), 0); } light.add(px, py, pz, px, h, pz, 1.3 * k0, AMBER, 0.6 * smooth((age - 0.2) / 0.15) * k); if (age > 0.25) mist(id, px, py + 0.6, pz, 12, WARM, 1.6, 4.5, ctx.heavy);
        }
      }

      for (const w of walls) { gate(w, t, ctx, 0); if (once(`g${w.start}:${w.pos.x}`)) { vfx.kick = Math.max(vfx.kick, 0.16); for (let i = 0; i < 26; i++) { const o = (i / 25 * 2 - 1) * w.half * S, px = w.pos.x * S - Math.sin(w.dir) * o, pz = w.pos.y * S + Math.cos(w.dir) * o; sparks.emit(px, G(px, pz) + 0.3, pz, Math.cos(w.dir) * (hash(i, 1) - 0.5) * 6, 3 + 3 * hash(i, 2), Math.sin(w.dir) * (hash(i, 3) - 0.5) * 6, 0.5, 0.22, AMBER, 1.2, 9, 0.8, 1.5); } } }
      for (const g of gone) gate(g.w, Math.max(t, g.w.start + 0.5), ctx, smooth((t - g.at) / 0.45));

      // 등불로 쉬는 병력의 작은 등, 막 깨어난 병력의 호박빛 테
      for (const u of st.units) {
        if (u.hp <= 0) continue; const woke = (u.coldUntil ?? 0) > t ? u.buffs.find((b) => b.key === 'yrWoken' && b.until > t) : undefined, rest = t - (u.lampAt ?? -9) < 0.3; if (!woke && !rest) continue;
        const x = u.pos.x * S, z = u.pos.y * S, y = G(x, z), r = u.radius * S; if (rest) { const h = y + 2 + r * 1.6 + Math.sin(t * 2 + u.uid) * 0.1, a = t * 0.8 + u.uid; glows.add(x + Math.cos(a) * 0.5, h, z + Math.sin(a) * 0.5, 0.9, AMBER, 0.75); glows.add(x + Math.cos(a) * 0.5, h, z + Math.sin(a) * 0.5, 0.35, WARM, 1); }
        if (woke) { const k = smooth((woke.until - t) / 0.5); rings.add(x, y + 0.15, z, (r + 0.55) * 2.3, AMBER, 0.85 * k, 0); for (let i = 0; i < 3; i++) { const w = (t * 1.1 + i / 3 + u.uid * 0.17) % 1, a = i * 2.1 + u.uid; light.add(x + Math.cos(a) * r, y + w * 2, z + Math.sin(a) * r, x + Math.cos(a) * r, y + w * 2 + 0.6, z + Math.sin(a) * r, 0.14, WARM, 0.8 * Math.sin(w * Math.PI) * k); } }
      }

      if (rise) {
        const age = t - rise.start, x = rise.x * S, z = rise.y * S, y = G(x, z), N = 8, RR = 8, oa = age - OPEN_AT, dawn = smooth((age - 0.45) / 0.45), fade = 1 - smooth((oa - 1.6) / 1.4);
        for (let i = 0; i < N; i++) {
          const a = i / N * TAU + 0.2, px = x + Math.cos(a) * RR, pz = z + Math.sin(a) * RR, py = G(px, pz), q = (age - i * 0.05) / 0.28, drop = q < 1 ? (1 - Math.max(0, q)) ** 2 * 22 : 0, sink = smooth((oa - 1.6) / 0.8); if (q <= 0) continue;
          bed(px, py + drop - sink * 6, pz, -a + Math.PI, 2.1, smooth((oa + 0.06) / 0.22)); if (drop > 0) light.add(px, py + drop + 2, pz, px, py + drop + 11, pz, 1.1, ICE, 0.8); const hit = 1 - smooth((q - 1) / 1.2); if (q >= 1) { rings.add(px, py + 0.2, pz, 4.5 * (1 - hit * 0.7), PALE, hit, 0); mist(`r${rise.start}:${i}`, px, py + 0.3, pz, 12, PALE, 5, 2.5, ctx.heavy); }
          if (oa > 0) { const k = (1 - smooth((oa - 0.2) / 1)) * 0.9; light.add(px, py + 1.3, pz, x + Math.cos(a) * 1.2, y + 1.1, z + Math.sin(a) * 1.2, 1.5, AMBER, k); glows.add(px, py + 1.6, pz, 3.6, WARM, k); }
        }
        // 해돋이: 낮은 반원의 빛살이 부채처럼 선다
        const g = camYaw(x, z), ux = Math.sin(-g), uz = -Math.cos(-g), pulse = oa > 0 ? 1 - smooth(oa / 0.9) * 0.55 : dawn * 0.65; for (let i = 0; i <= 14; i++) { const b = i / 14 * Math.PI, L = (9 + 6 * (i % 2)) * dawn * (1 + (oa > 0 ? 0.35 * smooth(oa / 0.3) : 0)), c = Math.cos(b), s = Math.sin(b); light.add(x + ux * c * 1.8, y + 0.3 + s * 1.8, z + uz * c * 1.8, x + ux * c * L, y + 0.3 + s * L, z + uz * c * L, 1.5, i % 2 ? WARM : AMBER, 1 * pulse * fade); }
        glows.add(x, y + 1.2, z, 11 * dawn, WARM, 1 * pulse * fade); glows.add(x, y + 2, z, 26 * dawn, AMBER, 0.5 * pulse * fade); pools.add(x, y + 0.06, z, 26, C(0x5a2c08), 0.45 * dawn * fade);
        if (oa > 0) { for (let j = 0; j < 3; j++) { const b = oa - j * 0.14; if (b > 0) rings.add(x, y + 0.22, z, 6 + 30 * smooth(b / 0.75), j ? AMBER : WARM, 0.9 * (1 - smooth((b - 0.15) / 0.7)), 0); } if (once(`R${rise.start}`)) { vfx.kick = Math.max(vfx.kick, 0.45); for (let i = 0; i < 80 * (ctx.heavy ? 1 : 0.5); i++) { const a = hash(i, 1) * TAU, v = 3 + 8 * hash(i, 2); sparks.emit(x, y + 1, z, Math.cos(a) * v, 4 + 7 * hash(i, 3), Math.sin(a) * v, 0.9 + 0.7 * hash(i, 4), 0.32, i % 3 ? AMBER : WARM, 1.3, 5, 0.9, 1.4); } } }
      }
      if (burst.size > 400) burst.clear();
      sparks.tick(dt, ctx.camera); for (const p of props) p.end(); for (const p of sprites) p.end(); light.end();
    },
    dispose(): void { for (const p of props) p.dispose(); for (const o of [...sprites, light, sparks]) o.dispose(); disposeTex(dot, ringT, band); },
  };
  return vfx;
}
