/**
 * 포르낙스 고유 장치 「별의 용광로」 · 스킬 · 궁극기 「초신성 단조」 입체 연출 (그림만)
 * 읽는 값: state.forgeFx (벼리기·별 조각·플레어·망치·담금질·불씨 나누기·태양핵이 일어난 자리),
 *          state.units 의 벼림 단계(forgeEff · forgeTier · forgeUntil), state.effects 의 담금질·별똥 망치,
 *          state.ultRuns 의 초신성 단조(터진 자리).
 *
 *  · 벼리기     : 병력 자리에서 쇳물 기둥이 솟고 불티가 튄다(2초). 끝나면 흰 빛이 한 번 번쩍.
 *  · 벼림 단계  : 병력 머리 위에 별. 다섯 단계마다 큰 별 하나, 나머지는 작은 별 (예: 12단계 = 큰 별 둘 + 작은 별 둘).
 *                 발밑에는 단계가 오를수록 커지고 밝아지는 쇳물 빛.
 *  · 별 조각    : 쓰러진 적 자리에서 작은 금빛 알갱이가 떠올라 흩어진다.
 *  · 플레어     : 맞은 곳에서 작은 불꽃 고리.
 *  · 별똥 망치  : 하늘에서 달군 쇳덩이가 떨어지고(빛 꼬리), 닿으면 쇳물 고리와 불티.
 *  · 담금질     : 구역 바닥에 흰 김 고리가 일렁이고, 끝날 때 주황 불길 고리가 퍼진다.
 *  · 불씨 나누기: 벼린 병력에서 금빛 고리가 퍼진다.
 *  · 초신성 단조: 내 병력 발밑마다 금빛이 차오르고, 끝나는 순간 가장 높은 병력에서 흰 빛 → 금빛 큰 고리 → 불티가 터진다.
 * 글자는 쓰지 않는다. 바닥 그림은 모두 둥근 빛이라 네모 그림자가 생기지 않는다.
 */
import * as THREE from 'three';
import type { BattleState, UnitState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, Sprites, canvasTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { thinRing, puffTex } from './fKit';
import { Pool } from './skillProps';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const GOLD = new THREE.Color(0xffc85a);
const GOLD_HOT = new THREE.Color(2.0, 1.5, 0.6);
const MOLTEN = new THREE.Color(0xff7a2a);
const MOLTEN_HOT = new THREE.Color(2.2, 1.0, 0.35);
const WHITE_HOT = new THREE.Color(2.2, 2.0, 1.6);
const STEAM = new THREE.Color(0xdfe8f0);
const BAR_HOT = new THREE.Color(3.4, 0.85, 0.16), BAR_COLD = new THREE.Color(0.42, 0.45, 0.52);
const SOOT = new THREE.Color(0x4a3f3a), HAM = 4.6;
const SHOW = 0.8;
const MAX = 220;

/** 별똥 망치: 모난 쇠머리(달궈진 때림면)에 굵은 자루. 때림면이 아래(y=0), 높이 약 2 */
function hammerGeo(): THREE.BufferGeometry {
  const paint = (q: THREE.BufferGeometry, hot: (y: number) => number): THREE.BufferGeometry => {
    const o = q.index ? q.toNonIndexed() : q, p = o.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color(), cold = new THREE.Color(0x2b2624), red = new THREE.Color(3.2, 0.75, 0.12), white = new THREE.Color(5, 3, 1.1);
    for (let i = 0; i < p.count; i++) { const h = hot(p.getY(i)); c.copy(cold).lerp(red, Math.min(1, h * 1.6)).lerp(white, Math.max(0, h * 2 - 1)); a.set([c.r, c.g, c.b], i * 3); }
    o.deleteAttribute('uv'); o.setAttribute('color', new THREE.BufferAttribute(a, 3)); return o;
  };
  const face = (y: number): number => Math.max(0, 1 - y / 0.55), none = (): number => 0;
  const g = mergeGeometries([
    paint(new THREE.CylinderGeometry(0.46, 0.56, 0.26, 8, 2).translate(0, 0.13, 0), face), paint(new THREE.CylinderGeometry(0.4, 0.4, 0.5, 8, 3).translate(0, 0.5, 0), face), paint(new THREE.CylinderGeometry(0.52, 0.44, 0.24, 8).translate(0, 0.86, 0), none),
    paint(new THREE.TorusGeometry(0.42, 0.05, 5, 8).rotateX(Math.PI / 2).translate(0, 0.62, 0), () => 0.35), paint(new THREE.CylinderGeometry(0.1, 0.12, 1.5, 7).rotateZ(Math.PI / 2).translate(0.85, 0.55, 0), none), paint(new THREE.SphereGeometry(0.17, 8, 6).translate(1.62, 0.55, 0), none),
  ], false)!;
  g.computeVertexNormals(); return g;
}

/** 담금질하는 칼날: 끝이 위로 뾰족하고 가운데 등이 선 검신. 높이 1 */
function barGeo(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.2, 0.24, 0.8, 4).translate(0, 0.4, 0), tip = new THREE.ConeGeometry(0.2, 0.2, 4).translate(0, 0.9, 0);
  return mergeGeometries([g.toNonIndexed(), tip.toNonIndexed()], false)!.scale(1, 1, 0.32);
}

export function makeFornaxUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const ring = thinRing(0.08);
  const dot = softDot();
  const band = canvasTex(64, (g, c) => {
    const gr = g.createLinearGradient(0, 0, c * 2, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
  });
  // 다섯 갈래 별 (글자가 아닌 그림)
  const starTex = canvasTex(64, (g, c) => {
    g.fillStyle = '#fff';
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? c * 0.42 : c * 0.95;
      const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r;
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.closePath(); g.fill();
  });

  const rings = new Sprites(MAX, ring, true, true, 6);
  const glows = new Sprites(MAX, dot, false, true, 8);
  const stars = new Sprites(MAX, starTex, false, true, 9);
  const beams = new Beams(96, band, true, 8);
  const sparks = new Sparks(600, dot, true);
  // 5.111 밝은 땅에서도 보이는 실물: 망치, 튀는 쇳조각, 담금질 김
  const hammers = new Pool(hammerGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.45, flatShading: true }), 6);
  const chips = new Pool(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x2f2522, roughness: 0.9, emissive: 0xff8a30, emissiveIntensity: 0.22, flatShading: true }), 96);
  const bars = new Pool(barGeo(), new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.35, flatShading: true }), 40), heat = new THREE.Color();
  const steamTex = puffTex(3), steam = new Sprites(220, steamTex, false, false, 7);
  group.add(bars.mesh, hammers.mesh, chips.mesh, steam.mesh, rings.mesh, beams.mesh, glows.mesh, stars.mesh, sparks.mesh);

  const clock = new Clock();
  const burst = new Set<string>();
  const right = new THREE.Vector3();

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time;
      const dt = clock.step(t);
      const list = state.forgeFx;
      const nova = state.ultRuns?.find((r) => r.kind === 'supernova');
      const zones = state.effects.filter((e) => (e.effect.kind === 'quench' || e.effect.kind === 'starHammer') && !e.done);
      let forged = false;
      for (const u of state.units) if (u.hp > 0 && (u.forgeEff || u.forgeUntil !== undefined)) { forged = true; break; }
      if (!list?.length && !nova && !zones.length && !forged && sparks.live === 0) {
        if (group.visible) group.visible = false;
        return;
      }
      group.visible = true;
      bars.begin(); hammers.begin(); chips.begin(); steam.begin(ctx.camera); rings.begin(ctx.camera); glows.begin(ctx.camera); stars.begin(ctx.camera); beams.begin(ctx.camera);
      right.setFromMatrixColumn(ctx.camera.matrixWorld, 0).setY(0);
      if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
      right.normalize();

      // ── 병력: 벼리는 중 기둥 · 단계 별 · 발밑 쇳물 빛
      for (const u of state.units) {
        if (u.hp <= 0 || u.riftHeld) continue;
        const x = u.pos.x * S, z = u.pos.y * S, g = ctx.ground(x, z);
        if (u.forgeUntil !== undefined && t < u.forgeUntil) drawForging(u, x, z, g, t);
        const n = u.forgeEff ?? 0;
        if (n <= 0) continue;
        const k = Math.min(1, n / 10);
        // 몸에 붙는 벼림 부품(units3d)이 단계를 보여 주므로 발밑 빛은 옅게 (화면이 하얗게 번지지 않게)
        glows.add(x, g + 0.4, z, 2.2 + 1.6 * k + u.radius * S * 1.4, MOLTEN, 0.12 + 0.22 * k);
        rings.add(x, g + 0.08, z, (u.radius * S * 2.6 + 1.2) * (1 + 0.05 * Math.min(n, 15)), GOLD, 0.25 + 0.35 * k + 0.1 * Math.sin(t * 3 + u.uid), t * 0.4);
        drawStars(u, x, z, ctx.topOf(u) + 0.9, n);
      }

      // ── 짧은 사건들
      if (list) for (const f of list) {
        const age = t - f.at;
        if (age < 0) continue;
        const x = f.x * S, z = f.y * S, g = ctx.ground(x, z), R = f.r * S;
        const key = `${f.kind}:${f.at}:${f.x | 0}:${f.y | 0}`;
        switch (f.kind) {
          case 'shard': {
            if (age > 1.4) break;
            const k = 1 - age / 1.4, cnt = Math.min(6, 1 + Math.floor((f.n ?? 1) / 2));
            for (let j = 0; j < cnt; j++) {
              const a = hash(j, f.at) * Math.PI * 2, rr = 0.6 + hash(f.at, j) * 0.8;
              glows.add(x + Math.cos(a) * rr * (0.3 + age), g + 0.8 + age * 2.2 + j * 0.1, z + Math.sin(a) * rr * (0.3 + age), 0.7, GOLD_HOT, 1.2 * k);
            }
            break;
          }
          case 'flare': {
            if (age > 0.45) break;
            const k = 1 - age / 0.45;
            rings.add(x, g + 0.15, z, R * 2 * (0.3 + smooth(age / 0.45) * 0.9), MOLTEN, 1.2 * k, 0);
            if (age < 0.15) glows.add(x, g + 0.7, z, R * 1.2, MOLTEN_HOT, 1.0 * (1 - age / 0.15));
            break;
          }
          case 'hammer': {
            if (age > SHOW) break;
            const k = 1 - age / SHOW, grow = smooth(age / SHOW);
            rings.add(x, g + 0.12, z, R * 2 * (0.3 + grow), MOLTEN, 1.4 * k, 0);
            rings.add(x, g + 0.14, z, R * 2 * (0.15 + grow * 0.6), GOLD, 1.0 * k, 0);
            if (age < 0.25) glows.add(x, g + 1, z, R * 1.6, WHITE_HOT, 1.3 * (1 - age / 0.25));
            hammers.put(x, g - 0.8 - smooth(Math.max(0, (age - 0.55) / 0.25)) * 8, z, HAM, HAM, HAM, 0.12, 0.5, 0.1);
            for (let j = 0; j < 22; j++) { const a = (j + hash(j, 7)) / 22 * Math.PI * 2, o = R * (0.35 + 0.5 * hash(j, 3)) * (0.25 + 0.75 * Math.min(1, age / 0.6)), s = (0.25 + 0.55 * hash(j, 11) ** 2) * Math.min(1, (SHOW - age) / 0.2); chips.put(x + Math.cos(a) * o, g + Math.max(0.05, (6 + 6 * hash(j, 5)) * age - 17 * age * age), z + Math.sin(a) * o, s * 1.3, s * 0.8, s, age * 9 + j, age * 6, j); }
            for (let j = 0; j < 12; j++) { const a = j * 0.52 + 0.3, o = R * (0.2 + 0.7 * smooth(age / SHOW)); steam.add(x + Math.cos(a) * o, g + 0.6 + age * 1.5, z + Math.sin(a) * o, 3 + 4 * grow, SOOT, 0.4 * k); }
            if (!burst.has(key)) {
              burst.add(key); vfx.kick = Math.max(vfx.kick, 0.08);
              const cnt = 24 * (ctx.heavy ? 1 : 0.5);
              for (let j = 0; j < cnt; j++) {
                const a = hash(j, f.at * 3) * Math.PI * 2, sp = 4 + hash(f.at, j) * 8;
                sparks.emit(x, g + 0.4, z, Math.cos(a) * sp, 4 + hash(j, 5) * 7, Math.sin(a) * sp, 0.6, 0.35, MOLTEN_HOT, 1, 14, 0.5, 0.8);
              }
            }
            break;
          }
          case 'quench': {
            if (age > SHOW) break;
            const k = 1 - age / SHOW, grow = smooth(age / SHOW);
            rings.add(x, g + 0.15, z, R * 2 * (0.5 + grow * 0.6), MOLTEN, 1.3 * k, 0);
            glows.add(x, g + 0.8, z, R * 1.5, MOLTEN, 0.4 * k);
            break;
          }
          case 'share': {
            if (age > 1.0) break;
            const k = 1 - age, grow = smooth(age);
            rings.add(x, g + 0.18, z, R * 2 * (0.2 + grow), GOLD, 1.3 * k, 0);
            rings.add(x, g + 0.2, z, R * 1.4 * (0.2 + grow), GOLD_HOT, 0.8 * k, 0);
            break;
          }
          case 'core': {
            if (age > 0.7) break;
            const k = 1 - age / 0.7;
            glows.add(x, g + 1.2, z, R * 1.2 + 2, WHITE_HOT, 1.2 * k);
            rings.add(x, g + 0.15, z, (R * 2 + 2) * (0.4 + smooth(age / 0.7)), GOLD, 1.2 * k, 0);
            if (!burst.has(key)) {
              burst.add(key);
              const cnt = 14 * (ctx.heavy ? 1 : 0.5);
              for (let j = 0; j < cnt; j++) {
                const a = hash(j, f.at * 5) * Math.PI * 2, sp = 2 + hash(f.at, j) * 4;
                sparks.emit(x, g + 1, z, Math.cos(a) * sp, 3 + hash(j, 9) * 5, Math.sin(a) * sp, 0.6, 0.3, GOLD_HOT, 1, 10, 0.6, 0.6);
              }
            }
            break;
          }
          case 'forge': break; // 기둥은 병력 쪽에서 그린다 (병력을 따라간다)
        }
      }
      if (burst.size > 256) burst.clear();

      // ── 담금질 구역 · 떨어지는 망치
      for (const e of zones) {
        const eff = e.effect;
        const x = e.pos.x * S, z = e.pos.y * S, g = ctx.ground(x, z);
        if (eff.kind === 'quench') {
          const R = eff.radius * S;
          rings.add(x, g + 0.1, z, R * 2, STEAM, 0.45 + 0.15 * Math.sin(t * 4), 0);
          rings.add(x, g + 0.12, z, R * 2 * (0.6 + 0.4 * ((t * 0.5) % 1)), STEAM, 0.35 * (1 - ((t * 0.5) % 1)), 0);
          // 벌겋게 단 칼날이 줄지어 꽂혀 식어 가고, 저마다 김을 뿜는다
          const n = Math.max(9, Math.min(18, Math.round(R * 0.9))), cool = Math.min(1, e.elapsed / Math.max(1, eff.duration * 0.8)), sink = smooth(Math.min(1, Math.max(0, (e.elapsed - eff.duration + 0.6) / 0.6)));
          heat.copy(BAR_HOT).lerp(BAR_COLD, smooth(cool));
          for (let j = 0; j < n; j++) {
            const a = j * 2.39996, o = R * 0.88 * Math.sqrt((j + 0.6) / n), px = x + Math.cos(a) * o, pz = z + Math.sin(a) * o, py = ctx.ground(px, pz), drop = Math.min(1, Math.max(0, (e.elapsed - j * 0.02) / 0.25)), hh = 3.4 + hash(j, 6);
            bars.put(px, py - 0.5 + (1 - drop * drop) * 9 - sink * hh, pz, 1.5, hh, 1.5, 0.12 * (hash(j, 8) - 0.5), a, 0.2 * (hash(j, 9) - 0.5), heat);
            if (drop >= 1) for (let i = 0; i < 6; i++) { const q = (t * 0.55 + hash(j, 2) + i / 6) % 1; steam.add(px + (hash(j, i) - 0.5) * (0.6 + q * 1.6) + q * 0.8, py + 0.5 + q * 4.2, pz + (hash(i, j) - 0.5) * (0.6 + q * 1.6), 1.1 + 2.6 * q, STEAM, 0.55 * Math.sin(Math.min(1, q * 1.3 + 0.1) * Math.PI) * (1 - 0.5 * cool)); }
          }
        } else if (eff.kind === 'starHammer') {
          const R = eff.radius * S, p = Math.min(1, e.elapsed / Math.max(0.05, eff.delay));
          rings.add(x, g + 0.1, z, R * 2 * (1.1 - 0.3 * p), MOLTEN, 0.5 + 0.5 * p, 0);
          const hy = g + 26 * (1 - p * p);
          // 빙글 돌며 내려오다 때림면을 아래로 하고 꽂힌다
          hammers.put(x, hy - 0.35, z, HAM, HAM, HAM, 0.12, 0.5 + (1 - p) * 9, 0.1 + (1 - p) * 0.9);
          glows.add(x, hy + 0.6, z, 4.5, MOLTEN, 0.5);
          for (let j = 1; j < 7; j++) steam.add(x + (hash(j, 2) - 0.5), hy + 3.5 + j * 1.7, z + (hash(j, 4) - 0.5), 2.4 + j * 0.4, SOOT, 0.42 * (1 - j / 7));
          beams.add(x, hy, z, x, hy + 8, z, 1.4, MOLTEN, 0.9);
        }
      }

      // ── 초신성 단조
      if (nova && nova.kind === 'supernova') {
        if (t < nova.until) {
          const k = Math.min(1, (t - nova.start) / 0.6) * (0.8 + 0.2 * Math.sin(t * 6));
          for (const u of state.units) {
            if (u.controller !== nova.who || u.hp <= 0) continue;
            const x = u.pos.x * S, z = u.pos.y * S, g = ctx.ground(x, z);
            glows.add(x, g + 0.5, z, 3 + u.radius * S * 2, GOLD, 0.35 * k);
          }
          // 끝 무렵: 가장 높은 병력 둘레가 조여든다 (앞으로 터질 자리)
          const left = nova.until - t;
          if (left < 3) {
            let best: UnitState | null = null;
            for (const u of state.units) if (u.controller === nova.who && u.hp > 0 && (!best || (u.forgeEff ?? 0) > (best.forgeEff ?? 0))) best = u;
            if (best) {
              const x = best.pos.x * S, z = best.pos.y * S, g = ctx.ground(x, z), R = nova.radius * S;
              rings.add(x, g + 0.2, z, R * 2 * (0.3 + left / 3 * 0.7), GOLD_HOT, 0.9 * (1 - left / 3), 0);
            }
          }
        } else if (nova.burst && nova.burst.uid >= 0) {
          const b = nova.burst, age = t - b.at;
          const x = b.x * S, z = b.y * S, g = ctx.ground(x, z), R = nova.radius * S;
          const key = `nova:${b.at}`;
          if (age < 1.8) {
            const k = 1 - age / 1.8, grow = smooth(Math.min(1, age / 0.9));
            if (age < 0.35) glows.add(x, g + 2, z, R * 1.6, WHITE_HOT, 1.6 * (1 - age / 0.35));
            rings.add(x, g + 0.2, z, R * 2 * grow, GOLD_HOT, 1.6 * k, 0);
            rings.add(x, g + 0.22, z, R * 2 * grow * 0.7, MOLTEN_HOT, 1.2 * k, 0);
            glows.add(x, g + 1.2, z, R * 0.9, MOLTEN, 0.6 * k);
          }
          if (!burst.has(key)) {
            burst.add(key); vfx.kick = Math.max(vfx.kick, 0.35);
            const cnt = 90 * (ctx.heavy ? 1 : 0.5);
            for (let j = 0; j < cnt; j++) {
              const a = hash(j, b.at) * Math.PI * 2, sp = 8 + hash(b.at, j) * 16;
              sparks.emit(x, g + 1, z, Math.cos(a) * sp, 5 + hash(j, 2) * 12, Math.sin(a) * sp, 0.9, 0.5, j % 3 ? GOLD_HOT : MOLTEN_HOT, 1, 16, 0.4, 1);
            }
          }
        }
      }

      bars.end(); hammers.end(); chips.end(); steam.end(); rings.end(); glows.end(); stars.end(); beams.end();
      sparks.tick(dt, ctx.camera);
    },
    dispose(): void {
      for (const sp of [rings, glows, stars]) sp.dispose();
      beams.dispose(); sparks.dispose(); bars.dispose(); hammers.dispose(); chips.dispose(); steam.dispose(); disposeTex(steamTex);
      disposeTex(ring, dot, band, starTex);
    },
  };

  /** 벼리는 중: 쇳물 기둥 + 위로 튀는 불티 + 발밑 고리 */
  function drawForging(u: UnitState, x: number, z: number, g: number, t: number): void {
    const p = Math.max(0, Math.min(1, 1 - ((u.forgeUntil ?? t) - t) / 2));
    const R = u.radius * S;
    const h = 6 + 6 * p;
    beams.add(x, g, z, x, g + h, z, (R * 1.6 + 0.8) * (0.7 + 0.3 * Math.sin(t * 20)), MOLTEN, 1.0);
    beams.add(x, g, z, x, g + h * 0.8, z, R * 0.6 + 0.3, WHITE_HOT, 0.9);
    rings.add(x, g + 0.12, z, R * 4 + 2, GOLD, 0.9, t * 2);
    glows.add(x, g + 1.2, z, R * 3 + 2, MOLTEN_HOT, 0.6 + 0.3 * p);
    if (hash(Math.floor(t * 30), u.uid) < 0.6) {
      const a = hash(t * 13, u.uid) * Math.PI * 2, sp = 2 + hash(u.uid, t * 7) * 3;
      sparks.emit(x, g + 0.5 + hash(t, 1) * h * 0.6, z, Math.cos(a) * sp, 3 + hash(t * 3, u.uid) * 5, Math.sin(a) * sp, 0.5, 0.25, GOLD_HOT, 1, 12, 0.5, 0.6);
    }
  }

  /** 머리 위 별: 다섯 단계마다 큰 별, 나머지는 작은 별. 화면 가로로 늘어선다 */
  function drawStars(u: UnitState, x: number, z: number, y: number, n: number): void {
    const big = Math.floor(n / 5), small = n % 5;
    const BIG = 1.1, SMALL = 0.62, GAP = 0.12;
    const w = big * BIG + small * SMALL + Math.max(0, big + small - 1) * GAP;
    let off = -w / 2;
    const tw = 0.85 + 0.15 * Math.sin(u.uid + x);
    for (let i = 0; i < big + small; i++) {
      const sz = i < big ? BIG : SMALL;
      const c = off + sz / 2;
      stars.add(x + right.x * c, y + (i < big ? 0.1 : 0), z + right.z * c, sz, i < big ? GOLD_HOT : GOLD, (i < big ? 1.4 : 1.1) * tw);
      off += sz + GAP;
    }
  }

  return vfx;
}
