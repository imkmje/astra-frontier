/**
 * 루엔 고유 장치 「씨앗 심기」 · 스킬 · 궁극기 「한철」 입체 연출 (그림만)
 * 읽는 값: state.units 의 식물(ruPlant)·꽃가루 묻은 적(ruPollen)·뿌리 내린 고목(ruRoot),
 *          state.ruFx (심음·자람·시듦·고목 쓰러짐·덩굴 그물·옮겨 심기·꽃 핌·열매), state.ultRuns 의 한철(꽃가루 폭풍).
 *
 *  · 싹·나무   : 둘레(회복 반경)에 옅은 호박빛 원 하나. 나무 위로는 꽃가루가 조금씩 떠오른다.
 *  · 덤불     : 둘레(가시 반경)에 짙은 가시빛 원, 원 위로 가시 점이 천천히 돈다.
 *  · 꽃가루   : 맞은 적 머리 위에 작은 호박빛 점 (받는 피해가 늘어난 적을 한눈에).
 *  · 뿌리     : 멈춰 뿌리 내린 고목 발밑에 흙빛 고리.
 *  · 한철     : 화면 가득 호박빛 꽃가루가 흩날리고, 모든 식물에서 한꺼번에 꽃이 터진다.
 * 글자는 쓰지 않는다.
 */
import * as THREE from 'three';
import type { BattleState, UltRun } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Sprites, softDot, hash, smooth, disposeTex, lookPoint } from './kitB';
import { Clock, Sparks } from './sparks';
import { thinRing, puffTex } from './fKit';
import { Pool } from './skillProps';
import { POLLEN_KEY, ROOT_KEY, stageOf } from '../../engine/garden';

const AMBER = new THREE.Color(0xffc24a);
const AMBER_HOT = new THREE.Color(1.9, 1.35, 0.45);
const HEAL = new THREE.Color(0xffe2a0);
const THORN = new THREE.Color(0xc9a46a);
const LEAF = new THREE.Color(0x6f9a46);
const SOIL = new THREE.Color(0x8a6a44);
const DUST = new THREE.Color(0xffd27a);

const CLOD = new THREE.Color(0x5b4128);
const GREENS = [new THREE.Color(0x5f8f3a), new THREE.Color(0x86b04c), new THREE.Color(0xb9b45a)];

/** 울퉁불퉁한 흙덩이 */
function clodGeo(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 8, 6), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.2 * Math.sin(x * 5 + y * 4) + 0.14 * Math.sin(z * 6 - y * 3); p.setXYZ(i, x * k * 1.2, y * k * 0.8, z * k); }
  g.computeVertexNormals(); return g;
}
/** 가운데 잎맥에서 살짝 접힌 잎 한 장 (길이 2) */
function leafGeo(): THREE.BufferGeometry {
  const pts: number[] = [], idx: number[] = [], n = 6;
  for (let i = 0; i <= n; i++) { const k = i / n, w = Math.sin(Math.PI * Math.pow(k, 0.8)) * 0.42, x = k * 2 - 1, d = -0.25 * x * x; pts.push(x, d + w * 0.35, -w, x, d, 0, x, d + w * 0.35, w); }
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

type SeasonRun = Extract<UltRun, { kind: 'fullSeason' }>;

export function makeRuenUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const ring = thinRing(0.06);
  const dot = softDot();
  const puff = puffTex(5);

  const rings = new Sprites(220, ring, true, true, 6);
  const pads = new Sprites(420, dot, true, true, 5); // 산울타리 교리의 울타리 줄까지
  const glows = new Sprites(260, dot, false, true, 8);
  const haze = new Sprites(90, puff, false, true, 7);
  const sparks = new Sparks(1400, dot, true);
  const clods = new Pool(clodGeo(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), 160);
  const leaves = new Pool(leafGeo(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, side: THREE.DoubleSide }), 200);
  group.add(clods.mesh, leaves.mesh, pads.mesh, rings.mesh, haze.mesh, glows.mesh, sparks.mesh);

  const clock = new Clock();
  const burst = new Set<string>();
  const look = new THREE.Vector3();

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time;
      const dt = clock.step(t);
      const plants = state.units.filter((u) => u.ruPlant && u.hp > 0);
      const fxs = state.ruFx ?? [];
      const season = (state.ultRuns ?? []).find((r): r is SeasonRun => r.kind === 'fullSeason' && t < r.until + 1.5);
      let marked = false;
      for (const u of state.units) if (u.hp > 0 && u.buffs.length && u.buffs.some((b) => b.key === POLLEN_KEY || b.key === ROOT_KEY)) { marked = true; break; }
      if (!plants.length && !fxs.length && !season && !marked && sparks.live === 0) {
        if (group.visible) group.visible = false;
        if (burst.size > 300) burst.clear();
        return;
      }
      group.visible = true;
      for (const sp of [rings, pads, glows, haze]) sp.begin(ctx.camera);
      clods.begin(); leaves.begin();

      // ── 식물 둘레 ──
      for (const p of plants) {
        const st = stageOf(state, p);
        const x = p.pos.x * S, z = p.pos.y * S, g = ctx.ground(x, z);
        if (st === 1) {
          const R = 180 * S;
          rings.add(x, g + 0.18, z, R * 2, THORN, 0.4, t * 0.15);
          pads.add(x, g + 0.08, z, R * 2, THORN, 0.07);
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2 + t * 0.25;
            pads.add(x + Math.cos(a) * R, g + 0.12, z + Math.sin(a) * R, 0.9, THORN, 0.45);
          }
        } else {
          const R = 160 * S;
          const pulse = 0.5 + 0.5 * Math.sin(t * 2 + p.uid);
          rings.add(x, g + 0.16, z, R * 2, HEAL, 0.16 + 0.08 * pulse, t * 0.1);
          pads.add(x, g + 0.07, z, R * 2, HEAL, 0.03);
          const rate = (st === 2 ? 0.5 : 0.2) * (ctx.heavy ? 1 : 0.5);
          if (hash(Math.floor(t * 30), p.uid) < rate) {
            const a = hash(t * 7, p.uid) * Math.PI * 2, rr = Math.sqrt(hash(p.uid, t * 3)) * (st === 2 ? 4 : 1.5);
            sparks.emit(x + Math.cos(a) * rr, g + (st === 2 ? 5 : 1) + hash(t, p.uid) * 2, z + Math.sin(a) * rr,
              Math.cos(a) * 0.4, 0.6 + hash(t * 2, p.uid) * 0.8, Math.sin(a) * 0.4, 2.2, 0.32, DUST, 1, -0.1, 0.3, 0);
          }
        }
      }

      // ── 산울타리 교리: 이어진 덤불 사이의 가시 울타리 (흙빛 띠 위로 가시 점이 줄지어 선다) ──
      if (state.ruHedges?.length) {
        for (const [ua, ub] of state.ruHedges) {
          const a = plants.find((p) => p.uid === ua), b = plants.find((p) => p.uid === ub);
          if (!a || !b) continue;
          const ax = a.pos.x * S, az = a.pos.y * S, bx = b.pos.x * S, bz = b.pos.y * S;
          const len = Math.hypot(bx - ax, bz - az);
          const rot = Math.atan2(bz - az, bx - ax);
          const n = Math.max(2, Math.ceil(len / 1.5));
          for (let i = 1; i < n; i++) {
            const k = i / n, x = ax + (bx - ax) * k, z = az + (bz - az) * k, g = ctx.ground(x, z);
            pads.add(x, g + 0.09, z, 2.6, SOIL, 0.22, rot, 2.2);
            const wob = Math.sin(i * 1.7 + ua) * 0.5;
            pads.add(x - Math.sin(rot) * wob, g + 0.13, z + Math.cos(rot) * wob, 0.9, THORN, 0.55 + 0.2 * Math.sin(t * 2 + i), rot + i, 1.8);
            if (i % 3 === 0) pads.add(x, g + 0.14, z, 0.7, LEAF, 0.6, rot);
          }
        }
      }

      // ── 꽃가루 묻은 적 · 뿌리 내린 고목 ──
      for (const u of state.units) {
        if (u.hp <= 0 || !u.buffs.length) continue;
        const pol = u.side === 'enemy' && u.buffs.some((b) => b.key === POLLEN_KEY);
        const root = u.side !== 'enemy' && u.buffs.some((b) => b.key === ROOT_KEY);
        if (!pol && !root) continue;
        const x = u.pos.x * S, z = u.pos.y * S, g = ctx.ground(x, z);
        if (pol) {
          const h = ctx.topOf(u) + 0.6 + Math.sin(t * 4 + u.uid) * 0.15;
          glows.add(x, h, z, 1.2, AMBER_HOT, 0.85);
          glows.add(x, h, z, 2.6, AMBER, 0.25);
        }
        if (root) {
          const R = u.radius * S * 2.6;
          rings.add(x, g + 0.15, z, R * 2, SOIL, 0.9, 0);
          rings.add(x, g + 0.17, z, R * 1.4, LEAF, 0.5, 0);
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + u.uid;
            pads.add(x + Math.cos(a) * R * 0.85, g + 0.1, z + Math.sin(a) * R * 0.85, R * 0.5, SOIL, 0.35, a, 2.4);
          }
        }
      }

      // ── 일어난 일 ──
      for (const f of fxs) {
        const age = t - f.at;
        if (age < 0 || age > 2) continue;
        const x = f.x * S, z = f.y * S, g = ctx.ground(x, z), R = Math.max(1.2, f.r * S);
        const k = 1 - age / 2, grow = smooth(Math.min(1, age / 0.45));
        if (f.kind === 'plant' || f.kind === 'move') {
          rings.add(x, g + 0.2, z, R * 2 * (0.4 + 0.6 * grow), f.kind === 'plant' ? LEAF : SOIL, 1.1 * k, 0);
        } else if (f.kind === 'grow') {
          rings.add(x, g + 0.2, z, R * 2 * (0.3 + grow), AMBER, 1.3 * k, 0);
          if (age < 0.4) glows.add(x, g + 2, z, R * 1.4, AMBER_HOT, 0.8 * (1 - age / 0.4));
        } else if (f.kind === 'wither') {
          pads.add(x, g + 0.08, z, R * 2, SOIL, 0.4 * k);
        } else if (f.kind === 'fall') {
          rings.add(x, g + 0.2, z, R * 2 * grow, SOIL, 1.2 * k, 0);
          rings.add(x, g + 0.22, z, R * 1.2 * grow, LEAF, 0.9 * k, 0);
        } else if (f.kind === 'snare') {
          rings.add(x, g + 0.2, z, R * 2 * (0.6 + 0.4 * grow), LEAF, 1.4 * k, t * 0.4);
          rings.add(x, g + 0.22, z, R * 1.6 * grow, SOIL, 0.9 * k, -t * 0.3);
          pads.add(x, g + 0.08, z, R * 2, LEAF, 0.3 * k);
        } else if (f.kind === 'bloom') {
          rings.add(x, g + 0.25, z, R * 2.4 * grow, AMBER_HOT, 1.0 * k, 0);
          if (age < 0.6) glows.add(x, g + 4, z, R * 1.2, AMBER_HOT, 0.6 * (1 - age / 0.6));
        } else if (f.kind === 'fruit') {
          rings.add(x, g + 0.2, z, R * 2 * grow, AMBER, 1.2 * k, 0);
        }
        // 흙덩이가 튀어 올랐다 떨어지고, 잎이 솟았다가 흔들리며 내려앉는다
        const dig = f.kind === 'plant' ? 7 : f.kind === 'move' || f.kind === 'grow' ? 12 : f.kind === 'fall' ? 16 : 0;
        const sheds = f.kind === 'grow' ? 16 : f.kind === 'move' ? 12 : f.kind === 'fall' || f.kind === 'bloom' ? 18 : f.kind === 'wither' ? 8 : 0;
        const gone = 1 - smooth(Math.max(0, Math.min(1, (age - 1.4) / 0.6)));
        for (let j = 0; j < dig; j++) {
          const a = hash(j, f.at + 1) * Math.PI * 2, sp = 2.5 + hash(f.at, j + 7) * 4, up = 7 + hash(j, 31) * 6, sz = (0.32 + hash(j, 5) * 0.4) * gone;
          const land = up / 11, tt = Math.min(age, land), d = R * 0.35 + sp * tt;
          const cx = x + Math.cos(a) * d, cz = z + Math.sin(a) * d;
          clods.put(cx, ctx.ground(cx, cz) + 0.2 + Math.max(0, up * tt - 11 * tt * tt), cz, sz, sz, sz, tt * 6 + j, a, tt * 4, CLOD);
        }
        for (let j = 0; j < sheds; j++) {
          const a = hash(j, f.at + 3) * Math.PI * 2, rise = 1 - Math.exp(-age * 5), d = R * (0.3 + 0.7 * hash(j, 9)) * rise + age * 0.8;
          const top = 3 + hash(j, 13) * 4, cx = x + Math.cos(a + age * 0.8) * d, cz = z + Math.sin(a + age * 0.8) * d;
          const h = f.kind === 'wither' ? 3 - age * 2.2 : top * rise - Math.max(0, age - 0.35) * (1.6 + hash(j, 17) * 1.6), sz = (0.6 + hash(j, 19) * 0.45) * gone;
          leaves.put(cx, ctx.ground(cx, cz) + Math.max(0.12, h), cz, sz, sz, sz, Math.sin(age * 5 + j) * 0.7, a + age * 2, Math.cos(age * 4 + j * 2) * 0.5, f.kind === 'wither' ? CLOD : GREENS[j % 3]);
        }
        const key = `${f.kind}:${f.at}:${f.x | 0}:${f.y | 0}`;
        if (!burst.has(key)) {
          burst.add(key);
          const big = f.kind === 'bloom' || f.kind === 'fall' || f.kind === 'snare';
          if (f.kind === 'fall') vfx.kick = Math.max(vfx.kick, 0.15);
          const col = f.kind === 'wither' || f.kind === 'fall' || f.kind === 'move' ? SOIL : f.kind === 'snare' || f.kind === 'plant' ? LEAF : DUST;
          const cnt = (big ? 40 : 14) * (ctx.heavy ? 1 : 0.5);
          for (let j = 0; j < cnt; j++) {
            const a = hash(j, f.at) * Math.PI * 2, sp = (big ? 4 : 2) + hash(f.at, j) * (big ? 6 : 3);
            const up = f.kind === 'wither' ? 0.5 : 2 + hash(j, 3) * (big ? 6 : 3);
            sparks.emit(x, g + (f.kind === 'wither' ? 2 : 0.8), z, Math.cos(a) * sp, up, Math.sin(a) * sp, f.kind === 'wither' ? 1.6 : 1.1,
              big ? 0.55 : 0.4, col, 1, f.kind === 'wither' ? 1.2 : 6, 0.8, 0.2);
          }
        }
      }

      // ── 한철: 화면 가득 꽃가루 폭풍 ──
      if (season) {
        const age = t - season.start;
        const fade = t > season.until ? Math.max(0, 1 - (t - season.until) / 1.5) : Math.min(1, age / 0.6);
        lookPoint(ctx.camera, look);
        const span = 70;
        const n = ctx.heavy ? 60 : 30;
        for (let i = 0; i < n; i++) {
          // 바람에 실려 한쪽으로 흘러가는 꽃가루 무리 (자리는 시간에 따라 돌아 들어온다)
          const u0 = hash(i, 1), v0 = hash(i, 2);
          const px = look.x + ((((u0 * span + t * (3 + hash(i, 5) * 3)) % span) + span) % span) - span / 2;
          const pz = look.z + ((((v0 * span + t * 1.2) % span) + span) % span) - span / 2;
          const py = ctx.ground(px, pz) + 1.5 + hash(i, 3) * 9 + Math.sin(t * 1.5 + i) * 0.6;
          glows.add(px, py, pz, 0.5 + hash(i, 4) * 0.6, AMBER_HOT, 0.7 * fade);
        }
        for (let i = 0; i < 16; i++) {
          const px = look.x + (hash(i, 11) - 0.5) * span, pz = look.z + (hash(i, 12) - 0.5) * span;
          haze.add(px, ctx.ground(px, pz) + 3 + hash(i, 13) * 4, pz, 16 + hash(i, 14) * 10, AMBER, 0.03 * fade, t * 0.05 + i);
        }
        if (hash(Math.floor(t * 30), 77) < (ctx.heavy ? 0.9 : 0.45)) {
          for (let j = 0; j < 3; j++) {
            const px = look.x + (hash(t * 13, j) - 0.5) * span, pz = look.z + (hash(j, t * 7) - 0.5) * span;
            sparks.emit(px, ctx.ground(px, pz) + 0.5, pz, 2 + hash(j, t) * 2, 1.5 + hash(t, j) * 2, 0.6, 3, 0.35, DUST, 1, -0.2, 0.2, 0);
          }
        }
        const key = `season:${season.start}`;
        if (!burst.has(key)) { burst.add(key); vfx.kick = Math.max(vfx.kick, 0.25); }
      }

      for (const sp of [rings, pads, glows, haze]) sp.end();
      clods.end(); leaves.end();
      sparks.tick(dt, ctx.camera);
    },
    dispose(): void {
      for (const sp of [rings, pads, glows, haze]) sp.dispose();
      clods.dispose(); leaves.dispose();
      sparks.dispose();
      disposeTex(ring, dot, puff);
    },
  };
  return vfx;
}
