/**
 * 그리다 고유 장치 「눈사태」 · 스킬 · 궁극기 「대눈사태」 입체 연출 (그림만)
 * 읽는 값: state.snowballs (굴러가는 눈덩이), state.snowFx (부서짐·터짐·차기·풀려남·보스에 막힘·멈춤),
 *          state.effects 의 눈더미 구역, state.ultRuns 의 대눈사태(눈 벽).
 *
 *  · 눈덩이   : 하얀 공이 굴러가는 쪽으로 돌며 커진다. 뒤로 눈가루가 날린다. 말린 적은 엔진이 공 겉에 붙여 두므로 반쯤 박혀 보인다.
 *  · 부서짐   : 흰 고리와 눈가루가 사방으로 튄다. 급속 동결은 푸른 얼음 고리가 더해진다.
 *  · 눈더미   : 구역 바닥에 옅은 흰 고리와 눈송이가 내린다.
 *  · 대눈사태 : 내 군대 뒤에서 넓은 흰 눈 벽이 밀려 나가고, 앞에는 눈가루 구름, 지나간 자리에는 서리가 남는다.
 * 글자는 쓰지 않는다.
 */
import * as THREE from 'three';
import type { BattleState, UltRun } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Sprites, softDot, hash, smooth, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { thinRing } from './fKit';
import { Pool } from './skillProps';
import { snowTex } from '../puffs';
import { ballRadius, wallFront } from '../../engine/avalanche';

const SNOW = new THREE.Color(0xf4f8ff);
const SNOW_HOT = new THREE.Color(1.6, 1.7, 1.8);
const ICE = new THREE.Color(0xbfe8ff);
const ICE_HOT = new THREE.Color(0.9, 1.5, 2.2);
const FROST = new THREE.Color(0x9fd8ff);
/** 눈 벽 아래쪽 그늘 */
const SHADE = new THREE.Color(0xb4c8e0);
const WALL = new THREE.Color(0xe8f2ff);
const wallCol = new THREE.Color();
const MAX_BALLS = 48;
const SHOW = 0.9;
/** 그림 공 반지름 / 엔진 반지름 */
const VIS = 0.62;

type WallRun = Extract<UltRun, { kind: 'avalancheWall' }>;

/** 바람에 쌓인 눈 둔덕: 한쪽은 완만하고 다른 쪽은 처마처럼 가파르다. 바닥 y=0, 높이 1 */
function moundGeo(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x + 0.45 * y * y + (x < 0 ? x * 0.35 : 0), y * (0.88 + 0.12 * Math.sin(z * 5 + x * 3)), z * (1 - 0.18 * Math.max(0, x))); }
  g.computeVertexNormals(); return g;
}

/** 부서진 눈 조각: 울퉁불퉁하고 한쪽이 뜯긴 덩이 */
function lumpGeo(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 9, 7), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.16 * Math.sin(x * 4 + y * 5) + 0.12 * Math.sin(z * 6 - y * 3); p.setXYZ(i, x * k * 1.15, Math.max(-0.55, y * k), z * k * 0.9); }
  g.computeVertexNormals(); return g;
}

export function makeGridaUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const ring = thinRing(0.08);
  const dot = softDot();
  const puff = snowTex(1), puff2 = snowTex(2);

  // 눈덩이: 울퉁불퉁한 공 하나를 여러 개 찍는다
  const ballGeo = new THREE.IcosahedronGeometry(1, 2);
  const pos = ballGeo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const k = 1 + (hash(i, 7) - 0.5) * 0.12;
    pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
  }
  ballGeo.computeVertexNormals();
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xd6e2ee, roughness: 0.9, metalness: 0, emissive: 0x4a6a88, emissiveIntensity: 0.12, flatShading: true });
  const balls = new THREE.InstancedMesh(ballGeo, ballMat, MAX_BALLS);
  balls.count = 0; balls.frustumCulled = false; balls.castShadow = true;

  const rings = new Sprites(160, ring, true, true, 6);
  const frost = new Sprites(400, dot, true, true, 5);
  const clouds = new Sprites(160, puff, false, false, 7);
  const clouds2 = new Sprites(160, puff2, false, false, 7);
  const glows = new Sprites(80, dot, false, true, 8);
  const sparks = new Sparks(900, dot, true);
  const mounds = new Pool(moundGeo(), new THREE.MeshStandardMaterial({ color: 0x9fb2cc, roughness: 1 }), 90);
  // 5.120 터진 눈덩이 조각과, 급속 동결로 땅에서 솟는 얼음
  const chunks = new Pool(lumpGeo(), new THREE.MeshStandardMaterial({ color: 0xb9c9de, roughness: 1 }), 160);
  const spikes = new Pool(new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x5fa4d4, roughness: 0.25, emissive: 0x174a72, emissiveIntensity: 0.5, flatShading: true }), 120);
  group.add(chunks.mesh, spikes.mesh, mounds.mesh, balls, frost.mesh, rings.mesh, clouds.mesh, clouds2.mesh, glows.mesh, sparks.mesh);

  const clock = new Clock();
  const burst = new Set<string>();
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const axis = new THREE.Vector3();
  const p3 = new THREE.Vector3();
  const sc = new THREE.Vector3();

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time;
      const dt = clock.step(t);
      const list = state.snowballs ?? [];
      const fxs = state.snowFx ?? [];
      const walls = (state.ultRuns ?? []).filter((r): r is WallRun => r.kind === 'avalancheWall');
      const zones = state.effects.filter((e) => e.effect.kind === 'snowDrift' && !e.done);
      if (!list.length && !fxs.length && !walls.length && !zones.length && sparks.live === 0) {
        if (group.visible) group.visible = false;
        if (burst.size > 200) burst.clear();
        return;
      }
      group.visible = true;
      mounds.begin(); chunks.begin(); spikes.begin();
      for (const sp of [rings, frost, clouds, clouds2, glows]) sp.begin(ctx.camera);

      // ── 눈덩이 ──
      let n = 0;
      for (const b of list) {
        if (n >= MAX_BALLS) break;
        // 말린 적이 공 가운데에서 0.55r 에 붙으므로, 그림 공은 조금 작게 그려 겉에 반쯤 박혀 보이게 한다
        const r = ballRadius(b) * S * VIS;
        const x = b.x * S, z = b.y * S, g = ctx.ground(x, z);
        const dx = Math.cos(b.dir), dz = Math.sin(b.dir);
        // 굴러가는 쪽의 옆을 축으로 돈다
        axis.set(dz, 0, -dx).normalize();
        q.setFromAxisAngle(axis, -(b.rolled * S) / Math.max(0.2, r));
        m4.compose(p3.set(x, g + r * 0.92, z), q, sc.set(r, r, r));
        balls.setMatrixAt(n++, m4);
        // 바닥 그림자 겸 눈 자국
        frost.add(x, g + 0.08, z, r * 2.6, FROST, 0.2);
        // 눈가루 꼬리
        const rate = (b.kind === 'small' ? 0.35 : 0.8) * (ctx.heavy ? 1 : 0.5);
        if (hash(Math.floor(t * 60), b.id) < rate) {
          const a = hash(t * 17, b.id) * Math.PI * 2, sp = 1 + hash(b.id, t * 5) * 2.5;
          sparks.emit(x - dx * r * 0.9 + Math.cos(a) * r * 0.4, g + r * (0.2 + hash(t, b.id) * 0.8), z - dz * r * 0.9 + Math.sin(a) * r * 0.4,
            -dx * 3 + Math.cos(a) * sp, 1.5 + hash(t * 3, b.id) * 2.5, -dz * 3 + Math.sin(a) * sp, 0.8, 0.35 + r * 0.15, SNOW, 1, -1.5, 1.2, 0);
        }
        if (b.held.length) glows.add(x, g + r, z, r * 2.2, ICE, 0.12);
      }
      balls.count = n;
      balls.instanceMatrix.needsUpdate = true;

      // ── 일어난 일 ──
      for (const f of fxs) {
        const age = t - f.at;
        if (age < 0 || age > 1.6) continue;
        const x = f.x * S, z = f.y * S, g = ctx.ground(x, z), R = Math.max(1, f.r * S);
        const k = 1 - age / 1.6, grow = smooth(Math.min(1, age / 0.5));
        const big = f.kind === 'crash' || f.kind === 'burst' || f.kind === 'boss';
        if (f.kind === 'kick') {
          rings.add(x, g + 0.2, z, R * 1.2 * (0.5 + grow), SNOW_HOT, 1.1 * k, 0);
        } else if (f.kind === 'release' || f.kind === 'stop') {
          rings.add(x, g + 0.2, z, R * 2 * (0.4 + 0.6 * grow), ICE, 0.9 * k, 0);
        } else {
          rings.add(x, g + 0.2, z, R * 2 * grow, SNOW, 0.8 * k, 0);
          frost.add(x, g + 0.1, z, R * 2.2, FROST, 0.45 * k);
          if (age < 0.2) glows.add(x, g + 1.5, z, R * 0.8, SNOW_HOT, 0.7 * (1 - age / 0.2));
          // 눈덩이 조각: 포물선으로 튀어 나가 떨어진 자리에서 작아진다
          const cn = ctx.heavy ? 26 : 14, spread = Math.min(R, 16);
          for (let j = 0; j < cn; j++) {
            const a = j * 2.39996 + f.at, far = spread * (0.35 + 0.65 * hash(j, f.at)), air = 0.55 + 0.45 * hash(f.at, j), u = Math.min(1, age / air);
            const w = (0.45 + 0.75 * hash(j, 5)) * (age > air ? Math.max(0, 1 - (age - air) / Math.max(0.1, 1.55 - air)) : 1);
            if (w <= 0) continue;
            const o = far * (1 - (1 - u) * (1 - u) * 0.6 - 0.4 * (1 - u)), cx = x + Math.cos(a) * o, cz = z + Math.sin(a) * o;
            chunks.put(cx, ctx.ground(cx, cz) + w * 0.4 + 4 * u * (1 - u) * (3 + 5 * hash(j, 9)), cz, w, w * 0.8, w * 0.9, u * 7 * hash(j, 2), a, u * 6 * hash(j, 3));
          }
          // 눈보라: 가운데에서 바깥으로 밀려나며 옅어진다
          const pn = ctx.heavy ? 14 : 8, pk = Math.max(0, 1 - age / 1.1);
          if (pk > 0) for (let j = 0; j < pn; j++) {
            const a = j * 2.39996 + f.at * 3, o = spread * (0.15 + 0.7 * grow) * (0.4 + 0.6 * hash(j, 8)), cx = x + Math.cos(a) * o, cz = z + Math.sin(a) * o;
            (j % 2 ? clouds : clouds2).add(cx, ctx.ground(cx, cz) + 1.1 + age * 1.6 * hash(j, 4), cz, 4.5 + 4 * grow, WALL, 0.62 * pk, a);
          }
          if (f.kind === 'burst') {
            const sn = ctx.heavy ? 22 : 13, up = smooth(Math.min(1, Math.max(0, age - 0.08) / 0.22)) * smooth(Math.min(1, Math.max(0, 1.6 - age) / 0.4));
            for (let j = 0; j < sn; j++) {
              const a = (j / sn) * Math.PI * 2 + hash(j, 6) * 0.3, o = spread * (0.5 + 0.35 * hash(j, 12)), cx = x + Math.cos(a) * o, cz = z + Math.sin(a) * o, h = (1.8 + 2.2 * hash(j, 13)) * up;
              spikes.put(cx, ctx.ground(cx, cz) - 0.2, cz, 0.55 * up, h, 0.55 * up, Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22);
            }
          }
        }
        const key = `${f.kind}:${f.at}:${f.x | 0}:${f.y | 0}`;
        if (!burst.has(key)) {
          burst.add(key);
          if (big) vfx.kick = Math.max(vfx.kick, f.kind === 'boss' ? 0.3 : 0.18);
          const cnt = (big ? 60 : 18) * (ctx.heavy ? 1 : 0.5);
          for (let j = 0; j < cnt; j++) {
            const a = hash(j, f.at) * Math.PI * 2, sp = (big ? 6 : 3) + hash(f.at, j) * (big ? 12 : 5);
            sparks.emit(x, g + 1, z, Math.cos(a) * sp, 3 + hash(j, 3) * (big ? 10 : 5), Math.sin(a) * sp, 1.0, big ? 0.7 : 0.45,
              j % 3 ? SNOW : ICE_HOT, 1, 12, 0.8, 0.4);
          }
        }
      }

      // ── 눈더미 구역 ──
      for (const e of zones) {
        const fx = e.effect as Extract<typeof e.effect, { kind: 'snowDrift' }>;
        const x = e.pos.x * S, z = e.pos.y * S, g = ctx.ground(x, z), R = fx.radius * S;
        rings.add(x, g + 0.15, z, R * 2, SNOW, 0.5, t * 0.2);
        // 5.111 쌓인 눈: 바람 받는 쪽이 완만한 둔덕이 솟았다가 끝나면 꺼진다
        {
          const up = smooth(Math.min(1, e.elapsed / 0.8)) * smooth(Math.min(1, Math.max(0, (fx.duration - e.elapsed) / 1))), n = Math.max(10, Math.min(40, Math.round(R * 1.7)));
          for (let i = 0; i < n; i++) {
            const a = i * 2.39996 + e.id, o = R * 0.93 * Math.sqrt((i + 0.6) / n), bx = x + Math.cos(a) * o, bz = z + Math.sin(a) * o, w = 1.0 + 1.5 * hash(i, 4);
            mounds.put(bx, ctx.ground(bx, bz) - 0.15, bz, w * 1.15 * up, w * (0.4 + 0.35 * hash(i, 9)) * up, w * 0.8 * up, 0, 0.5 + (hash(i, 7) - 0.5) * 0.8, 0);
          }
        }
        frost.add(x, g + 0.08, z, R * 2.1, FROST, 0.3);
        if (e.sourceSkillId === 'gd_mound') {
          // 그리다 「눈 둔덕」 교리: 가장자리에 낮게 쌓인 눈 둔덕 (무너지기 직전 옅어진다)
          const left = fx.duration - e.elapsed, fade = Math.min(1, left / 1.5) * Math.min(1, e.elapsed / 0.4);
          const n = ctx.heavy ? 12 : 8;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + e.id, bx = x + Math.cos(a) * R * 0.85, bz = z + Math.sin(a) * R * 0.85;
            clouds.add(bx, ctx.ground(bx, bz) + 0.6, bz, R * 0.4, SNOW, 0.9 * fade, Math.sin(a * 3) * 0.4);
          }
          frost.add(x, g + 0.1, z, R * 1.7, SNOW, 0.35 * fade);
        }
        if (hash(Math.floor(t * 30), e.id) < (ctx.heavy ? 0.7 : 0.35)) {
          const a = hash(t * 11, 1) * Math.PI * 2, rr = Math.sqrt(hash(t * 5, 2)) * R;
          sparks.emit(x + Math.cos(a) * rr, g + 6 + hash(t, 4) * 4, z + Math.sin(a) * rr, 0.4, -2.5, 0.3, 2.2, 0.35, SNOW, 1, 0, 0.2, 0);
        }
      }

      // ── 대눈사태: 흰 눈 벽 ──
      for (const w of walls) {
        const age = t - w.start;
        const front = wallFront(state, w);
        const dx = Math.cos(w.dir), dz = Math.sin(w.dir);
        const nx = -dz, nz = dx;
        const fade = t > w.until ? Math.max(0, 1 - (t - w.until) / SHOW) : Math.min(1, age / 0.3);
        if (fade <= 0) continue;
        const half = (w.width / 2) * S;
        const cx = (w.from.x + Math.cos(w.dir) * front) * S, cz = (w.from.y + Math.sin(w.dir) * front) * S;
        const steps = ctx.heavy ? 22 : 13;
        for (let i = 0; i <= steps; i++) {
          const off = (i / steps - 0.5) * 2 * half;
          const x = cx + nx * off, z = cz + nz * off, g = ctx.ground(x, z);
          const wob = Math.sin(t * 3 + i * 1.7);
          // 벽 몸통: 아래는 그늘진 푸른 눈, 위로 갈수록 밝다. 덩이마다 크기·자리를 흩어 고른 띠로 보이지 않게 한다
          for (let h = 3; h >= 0; h--) {
            const j1 = hash(i, h + 11) - 0.5, j2 = hash(h + 5, i) - 0.5;
            const size = 4.2 + h * 0.9 + hash(i, h) * 3.2;
            wallCol.copy(SHADE).lerp(WALL, Math.min(1, 0.12 + h * 0.27 + hash(h, i + 3) * 0.2));
            ((i + h) % 2 ? clouds : clouds2).add(x - dx * (h * 1.1 + j2 * 2) + nx * j1 * 3, g + 0.9 + h * 1.35 + j2 + wob * 0.25, z - dz * (h * 1.1 + j2 * 2) + nz * j1 * 3,
              size * 1.25, wallCol, 0.95 * fade, Math.sin(t * 2.2 + i * 2.3 + h) * 0.45);
          }
          // 앞쪽 눈가루: 옅고 크게 퍼진다
          const j3 = hash(i, 21);
          clouds.add(x + dx * (2 + j3 * 3), g + 0.8 + j3, z + dz * (2 + j3 * 3), 4.5 + j3 * 3 + wob * 0.4, WALL, 0.32 * fade, Math.sin(t * 1.7 + i) * 0.4);
          // 지나간 자리 서리 (뒤로 길게)
          // 간격을 고정해야 멀리 가도 줄무늬로 갈라지지 않는다. 옆으로는 한 칸 걸러 놓고 크게 겹친다
          if (i % 2 === 0) for (let j = 1; j <= 28; j++) {
            const back = j * 4.2 + hash(i, j) * 1.6;
            if (back > front * S) break;
            const fxx = x - dx * back, fzz = z - dz * back;
            frost.add(fxx, ctx.ground(fxx, fzz) + 0.07, fzz, 8.5 + hash(j, i) * 3, FROST, 0.2 * fade * (1 - j / 36), i + j);
          }
          if (hash(Math.floor(t * 40), i) < (ctx.heavy ? 0.5 : 0.25)) {
            sparks.emit(x + dx * 2, g + 2 + hash(t, i) * 5, z + dz * 2, dx * (6 + hash(i, t) * 6), 2 + hash(t * 2, i) * 4, dz * (6 + hash(i, t) * 6), 0.9, 0.6, SNOW, 1, 4, 0.6, 0.3);
          }
        }
        const key = `wall:${w.start}`;
        if (!burst.has(key)) { burst.add(key); vfx.kick = Math.max(vfx.kick, 0.4); }
        else if (age < 6) vfx.kick = Math.max(vfx.kick, 0.08);
      }

      mounds.end(); chunks.end(); spikes.end();
      for (const sp of [rings, frost, clouds, clouds2, glows]) sp.end();
      sparks.tick(dt, ctx.camera);
    },
    dispose(): void {
      for (const sp of [rings, frost, clouds, clouds2, glows]) sp.dispose();
      sparks.dispose(); mounds.dispose(); chunks.dispose(); spikes.dispose();
      ballGeo.dispose(); ballMat.dispose(); balls.dispose();
      disposeTex(ring, dot, puff, puff2);
    },
  };
  return vfx;
}
