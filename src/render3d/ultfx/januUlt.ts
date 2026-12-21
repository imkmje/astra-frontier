/**
 * 야누 고유 장치 「층 바꾸기」 · 스킬 · 궁극기 「두 세계의 행군」 입체 연출 (그림만)
 * 읽는 값: state.januFx (층 바꾸기·위상 파열·겹침·피신·돌아옴·쌍둥이 등장·한쪽 쓰러짐이 일어난 자리),
 *          state.units 의 겹친 그림자(echo)·피신(jnRefuge)·밖으로 나온 쌍둥이(jnOutOf), state.ultRuns 의 두 세계의 행군.
 *
 *  · 층 바꾸기  : 병력 자리에서 청록·자홍 고리 두 개가 서로 비껴 겹쳤다가 벌어진다. 바뀐 층의 색이 더 밝다.
 *  · 위상 파열  : 맞은 적 자리에 가는 자홍 금이 번쩍.
 *  · 겹침       : 구역에 두 겹 고리, 겹친 그림자 병력 발밑에 옅은 자홍 빛.
 *  · 피신       : 사라진 자리에 비껴 겹친 빈 고리가 남고(돌아올 자리), 돌아올 때 빛이 한 번.
 *  · 한쪽 쓰러짐: 남은 몸이 나타나는 자리에서 반대 색 고리가 퍼진다.
 *  · 두 세계의 행군: 하늘에 청록·자홍 빛 막 두 겹이 서로 비껴 드리우고, 쌍둥이가 나올 때 두 윤곽 고리가 겹친다.
 *                  밖에 나온 쌍둥이 발밑에는 자홍 고리, 끝날 때 쌍둥이 자리에서 빛이 빨려 들어간다.
 * 글자는 쓰지 않는다. 바닥 그림은 모두 둥근 빛이다.
 */
import * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, Sprites, canvasTex, softDot, smooth, hash, lookPoint, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { thinRing } from './fKit';

const CYAN = new THREE.Color(0x7fe9ff);
const CYAN_HOT = new THREE.Color(0.9, 2.0, 2.3);
const MAGENTA = new THREE.Color(0xff6ad5);
const MAGENTA_HOT = new THREE.Color(2.2, 0.8, 1.9);
const PALE = new THREE.Color(1.8, 1.9, 2.1);
const MAX = 240;

export function makeJanuUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const ring = thinRing(0.07);
  const dot = softDot();
  // 세로로 옅어지는 빛 막 (위아래 끝이 흐리다)
  const curtain = canvasTex(64, (g, c) => {
    const gr = g.createLinearGradient(0, 0, c * 2, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
  });

  const rings = new Sprites(MAX, ring, true, true, 6);
  const glows = new Sprites(MAX, dot, false, true, 8);
  const beams = new Beams(160, curtain, true, 7);
  const sparks = new Sparks(400, dot, true);
  group.add(rings.mesh, beams.mesh, glows.mesh, sparks.mesh);

  const clock = new Clock();
  const burst = new Set<string>();
  const look = new THREE.Vector3();
  const right = new THREE.Vector3();

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time;
      const dt = clock.step(t);
      const list = state.januFx;
      const run = state.ultRuns?.find((r) => r.kind === 'twoWorlds');
      let special = false;
      if (state.januOn) for (const u of state.units) if (u.hp > 0 && (u.jnOutOf !== undefined || u.jnRefuge || (u.echo && u.defId.startsWith('jn_')))) { special = true; break; }
      if (!list?.length && !run && !special && sparks.live === 0) {
        if (group.visible) group.visible = false;
        return;
      }
      group.visible = true;
      rings.begin(ctx.camera); glows.begin(ctx.camera); beams.begin(ctx.camera);
      right.setFromMatrixColumn(ctx.camera.matrixWorld, 0).setY(0);
      if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
      right.normalize();

      // ── 병력: 겹친 그림자 · 피신 자리 · 밖에 나온 쌍둥이
      if (special) for (const u of state.units) {
        if (u.hp <= 0) continue;
        const x = u.pos.x * S, z = u.pos.y * S, g = ctx.ground(x, z), R = u.radius * S;
        if (u.jnRefuge) {
          const left = Math.max(0, u.jnRefuge.until - t);
          const k = 0.5 + 0.2 * Math.sin(t * 4 + u.uid);
          rings.add(x - right.x * 0.25, g + 0.1, z - right.z * 0.25, R * 3 + 1, CYAN, k, t * 0.5);
          rings.add(x + right.x * 0.25, g + 0.11, z + right.z * 0.25, R * 3 + 1, MAGENTA, k, -t * 0.5);
          if (left < 0.6) glows.add(x, g + 0.8, z, R * 3 + 1.5, PALE, 0.8 * (1 - left / 0.6));
          continue;
        }
        if (u.echo && u.defId.startsWith('jn_')) {
          glows.add(x, g + 0.4, z, R * 3 + 1, MAGENTA, 0.25);
          rings.add(x, g + 0.08, z, R * 2.4 + 0.8, MAGENTA, 0.35, t);
        } else if (u.jnOutOf !== undefined) {
          rings.add(x + right.x * 0.2, g + 0.09, z + right.z * 0.2, R * 2.6 + 1, MAGENTA, 0.55, t * 0.6);
          rings.add(x - right.x * 0.2, g + 0.1, z - right.z * 0.2, R * 2.6 + 1, CYAN, 0.35, -t * 0.6);
        }
      }

      // ── 짧은 사건들
      if (list) for (const f of list) {
        const age = t - f.at;
        if (age < 0) continue;
        const x = f.x * S, z = f.y * S, g = ctx.ground(x, z), R = Math.max(0.5, f.r * S);
        const key = `${f.kind}:${f.at}:${f.x | 0}:${f.y | 0}`;
        const main = f.layer === 'shade' ? MAGENTA : CYAN, other = f.layer === 'shade' ? CYAN : MAGENTA;
        switch (f.kind) {
          case 'swap': case 'twin': {
            const life = f.kind === 'twin' ? 1.0 : 0.7;
            if (age > life) break;
            const p = age / life, k = 1 - p, off = 0.6 * smooth(p) + 0.1;
            rings.add(x - right.x * off, g + 0.12, z - right.z * off, R * 2 * (0.6 + 0.5 * p), main, 1.4 * k, 0);
            rings.add(x + right.x * off, g + 0.13, z + right.z * off, R * 2 * (0.6 + 0.5 * p), other, 0.7 * k, 0);
            if (age < 0.18) glows.add(x, g + 0.9, z, R * 1.4, f.layer === 'shade' ? MAGENTA_HOT : CYAN_HOT, 0.9 * (1 - age / 0.18));
            if (f.kind === 'twin' && age < 0.5) beams.add(x, g, z, x, g + 5 * (1 - p), z, R * 0.8, main, 0.8 * k);
            break;
          }
          case 'burst': {
            if (age > 0.4) break;
            const k = 1 - age / 0.4;
            rings.add(x, g + 0.15, z, R * 2 * (0.3 + smooth(age / 0.4) * 0.8), MAGENTA, 1.2 * k, 0);
            if (!burst.has(key)) {
              burst.add(key);
              const cnt = 6 * (ctx.heavy ? 1 : 0.5);
              for (let j = 0; j < cnt; j++) {
                const a = hash(j, f.at) * Math.PI * 2, sp = 2 + hash(f.at, j) * 4;
                sparks.emit(x, g + 0.6, z, Math.cos(a) * sp, 1 + hash(j, 3) * 3, Math.sin(a) * sp, 0.35, 0.25, MAGENTA_HOT, 1, 6, 1.5, 1);
              }
            }
            break;
          }
          case 'overlap': {
            if (age > 1.0) break;
            const k = 1 - age, grow = smooth(age);
            rings.add(x - right.x * 0.4, g + 0.12, z - right.z * 0.4, R * 2 * (0.3 + 0.7 * grow), CYAN, 1.1 * k, 0);
            rings.add(x + right.x * 0.4, g + 0.13, z + right.z * 0.4, R * 2 * (0.3 + 0.7 * grow), MAGENTA, 1.1 * k, 0);
            break;
          }
          case 'refuge': case 'back': {
            if (age > 0.6) break;
            const k = 1 - age / 0.6;
            glows.add(x, g + 0.8, z, R * 1.6, PALE, 0.9 * k);
            rings.add(x, g + 0.12, z, R * 2 * (f.kind === 'refuge' ? 1 - 0.6 * smooth(age / 0.6) : 0.3 + 0.8 * smooth(age / 0.6)), CYAN, 1.0 * k, 0);
            break;
          }
          case 'fall': {
            if (age > 0.9) break;
            const k = 1 - age / 0.9;
            rings.add(x, g + 0.14, z, R * 2 * (0.4 + smooth(age / 0.9)), main, 1.3 * k, 0);
            if (age < 0.25) glows.add(x, g + 1, z, R * 1.5, PALE, 1.0 * (1 - age / 0.25));
            break;
          }
        }
      }
      if (burst.size > 256) burst.clear();

      // ── 두 세계의 행군: 하늘의 두 겹 빛 막
      if (run && run.kind === 'twoWorlds') {
        const fadeIn = Math.min(1, (t - run.start) / 1.2);
        const left = run.until - t;
        const live = left > 0 ? fadeIn * Math.min(1, left / 1.2) : 0;
        if (live > 0) {
          lookPoint(ctx.camera, look);
          const g = ctx.ground(look.x, look.z);
          const span = 70, n = 14;
          for (let layer = 0; layer < 2; layer++) {
            const col = layer ? MAGENTA : CYAN;
            const off = layer ? 3.5 : -3.5, back = layer ? 6 : 0;
            for (let i = 0; i < n; i++) {
              const u = (i / (n - 1) - 0.5) * span;
              const sway = Math.sin(t * 0.7 + i * 0.9 + layer * 1.7) * 2.5;
              const bx = look.x + right.x * (u + off) - right.z * (30 + back) * -1;
              const bz = look.z + right.z * (u + off) + right.x * (30 + back) * -1;
              const top = g + 34 + 4 * hash(i, layer), bot = g + 14 + 3 * Math.sin(t + i);
              const w = 5 + 2 * hash(layer, i);
              const k = live * (0.22 + 0.12 * Math.sin(t * 1.3 + i * 0.6 + layer));
              beams.add(bx + right.x * sway, bot, bz + right.z * sway, bx + right.x * sway * 0.4, top, bz + right.z * sway * 0.4, w, col, k);
            }
          }
          if (t - run.start < 0.6 && !burst.has(`tw:${run.start}`)) { burst.add(`tw:${run.start}`); vfx.kick = Math.max(vfx.kick, 0.15); }
        }
        // 끝: 쌍둥이 자리에서 빛이 빨려 들어간다
        if (left <= 0 && left > -1.0 && run.out) {
          const k = 1 + left;
          for (const o of run.out) {
            const u = state.units.find((v) => v.uid === o.p);
            if (!u || u.hp <= 0) continue;
            const x = u.pos.x * S, z = u.pos.y * S, g = ctx.ground(x, z);
            rings.add(x, g + 0.12, z, (u.radius * S * 3 + 1) * (0.3 + 0.7 * k), MAGENTA, 1.0 * k, 0);
          }
        }
      }

      rings.end(); glows.end(); beams.end();
      sparks.tick(dt, ctx.camera);
    },
    dispose(): void {
      rings.dispose(); glows.dispose(); beams.dispose(); sparks.dispose();
      disposeTex(ring, dot, curtain);
    },
  };
  return vfx;
}
