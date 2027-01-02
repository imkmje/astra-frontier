/**
 * 마르타 고유 장치 「격벽 내리기」 · 궁극기 「열하루째」 입체 연출 (그림만).
 * 읽는 값: state.walls (자리·방향·폭·막아 낸 피해·밀고 나감·던진 문짝), state.ultRuns 의 열하루째.
 *
 *  · 격벽   : 마르타 양옆으로 쇠판이 차례로 땅에 내리꽂힌다. 위쪽 띠의 비상등이 남은 시간만큼 켜져 있고, 맞으면 맞은 쪽이 번쩍인다.
 *  · 밀기   : 벽째 앞으로 나아가며 발치에서 불꽃이 튄다. 끝나면 쇠판이 앞으로 넘어지며 가라앉는다.
 *  · 던지기 : (교리) 문짝 하나가 돌면서 날아간다.
 *  · 붙어 서!: 마르타 어깨에서 비상등 두 줄기가 돌고 호박빛 테가 240까지 번진다. 보호막을 얻은 아군은 발밑에 테가 남은 시간만큼 켜져 있다.
 *  · 열하루째: 마르타 둘레에 호박빛 고리 열한 토막. 1초마다 하나씩 켜지고, 끝날 때 넓은 충격 고리가 번진다.
 */
import * as THREE from 'three';
import type { BattleState, BulkWall, UltRun, UnitState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Sprites, disposeTex, softDot, smooth } from './kitB';
import { Clock, Sparks } from './sparks';
import { thinRing } from './fKit';

const AMBER = new THREE.Color(1.9, 1.05, 0.42), HOT = new THREE.Color(2.2, 1.7, 1.0), DIM = new THREE.Color(0xf0964a);
/** 쇠판 하나의 폭(m) · 높이 · 두께 */
const PW = 2.6, PH = 3.6, PD = 0.5, MAX = 40;
type Run = Extract<UltRun, { kind: 'eleventh' }>;

const BRACE_R = 240;
/** 「붙어 서!」 보호막을 두르고 있는 내 병력과 끝나는 때 */
export function braced(state: BattleState): Array<{ u: UnitState; until: number }> {
  const out: Array<{ u: UnitState; until: number }> = [];
  for (const u of state.units) {
    if (u.hp <= 0 || !u.buffs?.length) continue;
    const b = u.buffs.find((k) => k.key === 'mtaBrace');
    if (b && b.until > state.time) out.push({ u, until: b.until });
  }
  return out;
}

export function makeMartaUlt(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const steel = new THREE.MeshStandardMaterial({ color: 0x76818a, roughness: 0.55, metalness: 0.6, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: 0x272e35, roughness: 0.6, metalness: 0.55, flatShading: true });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const inst = (geo: THREE.BufferGeometry, m: THREE.Material) => {
    const k = new THREE.InstancedMesh(geo, m, MAX); k.count = 0; k.frustumCulled = false; k.castShadow = true; k.receiveShadow = true; group.add(k); return k;
  };
  // 판: 위 모서리를 깎은 쇠판 (앞이 +x, 폭이 z)
  const sh = new THREE.Shape(); const a = PW / 2 - 0.06, c = 0.45;
  sh.moveTo(-a, 0); sh.lineTo(a, 0); sh.lineTo(a, PH - c); sh.lineTo(a - c, PH); sh.lineTo(-a + c, PH); sh.lineTo(-a, PH - c); sh.closePath();
  const plateGeo = new THREE.ExtrudeGeometry(sh, { depth: PD, bevelEnabled: false }).translate(0, 0, -PD / 2).rotateY(Math.PI / 2);
  const plates = inst(plateGeo, steel);
  // 앞면 보강대: 가로 둘
  const ribs = inst(new THREE.BoxGeometry(0.22, 0.34, PW * 0.86), dark), ribs2 = inst(new THREE.BoxGeometry(0.22, 0.34, PW * 0.86), dark);
  const lamps = inst(new THREE.BoxGeometry(0.16, 0.16, PW * 0.6), lamp); lamps.castShadow = false;
  lamps.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);

  const dot = softDot(), ringTex = thinRing(0.07);
  const rings = new Sprites(60, ringTex, true, true, 6), floor = new Sprites(420, dot, true, true, 5), glows = new Sprites(160, dot, false, true, 8);
  const sparks = new Sparks(500, dot, true);
  group.add(floor.mesh, rings.mesh, glows.mesh, sparks.mesh);

  const clock = new Clock();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
  /** 끝난 벽: 잠시 앞으로 넘어지며 가라앉는다 */
  let gone: Array<{ w: BulkWall; at: number }> = [], live: BulkWall[] = [], lastRuns: Run[] = [], ends: Array<{ x: number; z: number; r: number; at: number }> = [];
  let n = 0;
  /** 붙어 서!: 보호막이 새로 걸린 순간과 그 자리 */
  let brace: { at: number; until: number } | null = null;

  const slab = (x: number, y: number, z: number, dir: number, tilt: number, light: number, flash: number, spin = 0) => {
    if (n >= MAX) return;
    e.set(0, -dir + spin, -tilt, 'YXZ'); q.setFromEuler(e);
    m4.compose(p.set(x, y, z), q, one); plates.setMatrixAt(n, m4);
    const put = (k: THREE.InstancedMesh, fy: number, fx: number) => { p.set(fx, fy, 0).applyQuaternion(q); m4.compose(p.set(p.x + x, p.y + y, p.z + z), q, one); k.setMatrixAt(n, m4); };
    put(ribs, 0.8, PD / 2 + 0.08); put(ribs2, 2.1, PD / 2 + 0.08); put(lamps, PH - 0.55, PD / 2 + 0.06);
    col.copy(AMBER).multiplyScalar(0.12 + light * 0.9 + flash * 1.4); lamps.setColorAt(n, col);
    n++;
  };

  /** 땅 높이를 따라가는 둥근 띠 (넓은 판 한 장은 울퉁불퉁한 땅에 파묻힌다) */
  const band = (ctx: VfxCtx, x: number, z: number, R: number, w: number, c: THREE.Color, k: number, rot = 0) => {
    const cnt = Math.max(16, Math.min(90, Math.round(R * Math.PI * 2 / (w * 0.5))));
    for (let i = 0; i < cnt; i++) { const an = rot + i / cnt * Math.PI * 2, px = x + Math.cos(an) * R, pz = z + Math.sin(an) * R; floor.add(px, ctx.ground(px, pz) + 0.25, pz, w * 1.5, c, k); }
  };

  const drawWall = (w: BulkWall, t: number, ctx: VfxCtx, sink: number, first: boolean) => {
    const cx = w.pos.x * S, cz = w.pos.y * S, fx = Math.cos(w.dir), fz = Math.sin(w.dir), half = w.half * S;
    if (w.thrown) {
      const y = ctx.ground(cx, cz) + 0.6 - sink * 2;
      slab(cx, y, cz, w.dir, 0, 1, 0.4, t * 16);
      if (sink === 0) sparks.emit(cx, y + 0.4, cz, -fx * 4, 3, -fz * 4, 0.4, 0.5, HOT, 1, 9, 0.6, 0.6);
      return;
    }
    const count = Math.max(2, Math.round((half * 2) / PW));
    const total = Math.max(0.1, w.until - w.start), left = w.push ? 1 : Math.max(0, Math.min(1, (w.until - t) / total));
    const flash = w.hitAt !== undefined ? Math.max(0, 1 - (t - w.hitAt) / 0.25) : 0;
    for (let i = 0; i < count; i++) {
      const o = (i + 0.5) / count * 2 - 1, sx = cx - fz * o * half, sz = cz + fx * o * half;
      // 가운데부터 바깥으로 차례로 내리꽂힌다
      const d = Math.min(1, Math.max(0, (t - w.start - Math.abs(o) * 0.18) / 0.16)), drop = (1 - d * d) * 9;
      const y = ctx.ground(sx, sz) - 0.35 + drop - sink * 2.6;
      if (drop > 8.9) continue;
      slab(sx, y, sz, w.dir, sink * 1.1 + (w.push ? 0.12 : 0), Math.abs(o) <= left ? 1 : 0, flash);
      if (first && d > 0 && d < 1) for (let k = 0; k < 3; k++) sparks.emit(sx + fx * 0.4, y + 0.3, sz + fz * 0.4, (Math.random() - 0.5) * 7, 2 + Math.random() * 4, (Math.random() - 0.5) * 7, 0.45, 0.4, HOT, 1, 9, 0.6, 0.6);
      if (w.push && sink === 0) { sparks.emit(sx + fx * 0.6, y + 0.4, sz + fz * 0.6, fx * 5 + (Math.random() - 0.5) * 4, 1.5 + Math.random() * 3, fz * 5 + (Math.random() - 0.5) * 4, 0.35, 0.4, HOT, 1, 9, 0.6, 0.6); }
      if (sink < 0.3) glows.add(sx + fx * 0.45, y + PH - 0.5, sz + fz * 0.45, 1.5, DIM, (Math.abs(o) <= left ? 0.35 : 0.05) + flash * 0.4);
    }
  };

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time, dt = clock.step(t);
      const walls = state.walls?.filter((w) => !w.free) ?? []; // 요람의 격벽은 yoramUlt 가 그린다
      const runs = (state.ultRuns ?? []).filter((r): r is Run => r.kind === 'eleventh');
      for (const w of live) if (!walls.includes(w)) gone.push({ w, at: t });
      for (const w of walls) if (!live.includes(w) && !w.thrown) vfx.kick = Math.max(vfx.kick, 0.35);
      live = walls.slice();
      for (const r of lastRuns) if (!runs.includes(r) && t >= r.until - 0.2) {
        const h = state.units.find((u) => u.uid === r.uid);
        if (h) { ends.push({ x: h.pos.x * S, z: h.pos.y * S, r: r.radius * S * 1.5, at: t }); vfx.kick = 0.8; }
      }
      lastRuns = runs;
      gone = gone.filter((k) => t - k.at < 0.5 && t >= k.at); ends = ends.filter((k) => t - k.at < 0.9 && t >= k.at);
      const held = braced(state);
      if (!held.length || (brace && t < brace.at)) brace = null;
      if (held.length) { const until = Math.max(...held.map((k) => k.until)); if (!brace || until > brace.until + 0.2) brace = { at: t, until }; }
      if (!held.length && !walls.length && !runs.length && !gone.length && !ends.length && sparks.live === 0) { group.visible = false; return; }
      group.visible = true; n = 0;
      for (const k of [rings, floor, glows]) k.begin(ctx.camera);
      for (const w of walls) drawWall(w, t, ctx, 0, dt > 0);
      for (const k of gone) drawWall(k.w, t, ctx, Math.min(1, (t - k.at) / 0.5), false);
      for (const r of runs) {
        const h = state.units.find((u) => u.uid === r.uid); if (!h) continue;
        const x = h.pos.x * S, z = h.pos.y * S, g = ctx.ground(x, z), R = r.radius * S, prog = (t - r.start) / (r.until - r.start) * 11;
        band(ctx, x, z, R, 1.6, DIM, 0.5 + 0.12 * Math.sin(t * 5), t * 0.1);
        rings.add(x, g + 0.3, z, 5 + 0.4 * Math.sin(t * 5), AMBER, 0.5, 0);
        for (let i = 0; i < 11; i++) {
          const an = i / 11 * Math.PI * 2 - Math.PI / 2, px = x + Math.cos(an) * R, pz = z + Math.sin(an) * R, on = i < prog;
          const gy = ctx.ground(px, pz);
          glows.add(px, gy + 1.2, pz, on ? 2.4 : 1.1, on ? AMBER : DIM, on ? 1 : 0.35);
          if (on) glows.add(px, gy + 3, pz, 1.4, DIM, 0.4);
        }
        // 버티고 있는 아군: 발밑에 호박빛
        for (const u of state.units) if (u.side === 'player' && u.hp > 0 && u.hp <= 1.5 && (u.pos.x - h.pos.x) ** 2 + (u.pos.y - h.pos.y) ** 2 <= r.radius ** 2) {
          const ux = u.pos.x * S, uz = u.pos.y * S; rings.add(ux, ctx.ground(ux, uz) + 0.2, uz, u.radius * S * 3.4, AMBER, 0.9, -t);
        }
      }
      if (brace) {
        const age = t - brace.at, h = state.units.find((u) => u.defId === 'mta_hero' && u.side === 'player' && u.hp > 0);
        for (const { u, until } of held) {
          const ux = u.pos.x * S, uz = u.pos.y * S, k = Math.min(1, (until - t) / 0.6) * Math.min(1, age / 0.2);
          rings.add(ux, ctx.ground(ux, uz) + 0.22, uz, u.radius * S * 4, AMBER, k, t * 0.8);
          glows.add(ux, ctx.ground(ux, uz) + 0.5, uz, u.radius * S * 3.2, DIM, 0.28 * k);
        }
        if (h && age < 1.6) {
          const x = h.pos.x * S, z = h.pos.y * S, g = ctx.ground(x, z), out = 1 - age / 1.6, f = Math.min(1, age / 0.6);
          if (f < 1) { band(ctx, x, z, BRACE_R * S * smooth(f), 2, DIM, 0.45 * (1 - f * 0.3)); }
          else band(ctx, x, z, BRACE_R * S, 2, DIM, 0.35 * out);
          // 비상등: 마주 보는 두 줄기가 땅을 훑으며 돈다
          glows.add(x, g + 3.2, z, 2.6, AMBER, out);
          for (const s of [0, Math.PI]) for (let i = 1; i <= 16; i++) {
            const d = i / 16 * BRACE_R * S * 0.9, an = age * 7 + s, px = x + Math.cos(an) * d, pz = z + Math.sin(an) * d;
            floor.add(px, ctx.ground(px, pz) + 0.28, pz, 1.2 + d * 0.32, DIM, 0.3 * out * (1 - i / 20));
          }
        }
      }
      for (const k of ends) {
        const f = (t - k.at) / 0.9, g = ctx.ground(k.x, k.z), grow = smooth(Math.min(1, f * 1.3));
        band(ctx, k.x, k.z, k.r * grow, 3.2, HOT, 0.9 * (1 - f)); band(ctx, k.x, k.z, k.r * 0.78 * grow, 4, AMBER, 0.6 * (1 - f));
        glows.add(k.x, g + 2, k.z, 9 * (1 - f), HOT, 0.4 * (1 - f));
        if (f < 0.1 && dt > 0) for (let i = 0; i < 14; i++) { const an = Math.random() * Math.PI * 2, v = 10 + Math.random() * 12; sparks.emit(k.x, g + 1, k.z, Math.cos(an) * v, 3 + Math.random() * 6, Math.sin(an) * v, 0.7, 0.55, HOT, 1, 9, 0.6, 0.6); }
      }
      for (const k of [plates, ribs, ribs2, lamps]) { k.count = n; k.instanceMatrix.needsUpdate = true; }
      if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
      for (const k of [rings, floor, glows]) k.end();
      sparks.tick(dt, ctx.camera);
    },
    dispose(): void {
      for (const k of [plates, ribs, ribs2, lamps]) { k.geometry.dispose(); k.dispose(); }
      steel.dispose(); dark.dispose(); lamp.dispose();
      rings.dispose(); floor.dispose(); glows.dispose(); sparks.dispose(); disposeTex(dot, ringTex);
    },
  };
  return vfx;
}
