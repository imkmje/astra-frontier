/**
 * 세실리아 고유 장치 「거울판」 · 스킬 · 궁극기 「만화경」 입체 연출 (그림만)
 * 읽는 값: 거울판 병력(u.mirror: 금 수), state.mirrorFx (반사·튕김·만화경 튕김·빛 모으기·깨짐·닦기·눈부심),
 *          state.ultRuns 의 만화경.
 *
 *  · 거울판   : 바닥에 지키는 범위의 옅은 푸른 고리. 금이 갈수록 판 위에 빛이 새는 금 줄이 늘어난다(금 하나에 줄 둘).
 *  · 반사     : 거울판에서 쏜 적에게 곧은 흰 빛줄기. 튕김은 푸른 빛줄기, 성상의 세 갈래도 같다.
 *  · 빛 모으기: 판마다 빛이 모이다가(작아지는 고리) 터질 때 흰 고리와 빛 기둥.
 *  · 깨짐     : 은빛 조각이 사방으로 튄다.
 *  · 빛 울타리: (교리) 이어진 거울판 사이에 가슴 높이로 일렁이는 푸른 흰 빛줄기.
 *  · 만화경   : 하늘 높이 크게 도는 만화경 무늬(여섯 겹 대칭 꽃잎 고리), 적 사이를 튀는 빛줄기.
 * 글자는 쓰지 않는다.
 */
import * as THREE from 'three';
import type { BattleState, UltRun } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Sprites, Beams, softDot, bandTex, hash, smooth, disposeTex, lookPoint } from './kitB';
import { Clock, Sparks } from './sparks';
import { thinRing } from './fKit';
import { FENCE_RANGE } from '../../engine/ceciliaDoc';

const WHITE = new THREE.Color(1.8, 1.9, 2.0);
const BLUE = new THREE.Color(0xcfe6ff);
const BLUE_HOT = new THREE.Color(0.9, 1.4, 2.2);
const GOLD = new THREE.Color(1.6, 1.25, 0.6);
const SILVER = new THREE.Color(0xe4ecf6);
const CRACK = new THREE.Color(1.2, 1.6, 2.2);
const LIFE = 0.45;

type KaleRun = Extract<UltRun, { kind: 'kaleidoscope' }>;
type Fx = NonNullable<BattleState['mirrorFx']>[number];

export function makeCeciliaUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const ring = thinRing(0.07);
  const dot = softDot();
  const band = bandTex();

  const rings = new Sprites(220, ring, true, true, 6);
  const floor = new Sprites(120, dot, true, true, 5);
  const glows = new Sprites(160, dot, false, true, 8);
  const sky = new Sprites(160, ring, true, true, 9);
  const beams = new Beams(320, band, true, 8);
  const sparks = new Sparks(700, dot, true);
  group.add(floor.mesh, rings.mesh, sky.mesh, beams.mesh, glows.mesh, sparks.mesh);

  const clock = new Clock();
  const burst = new Set<string>();
  const look = new THREE.Vector3();
  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), camP = new THREE.Vector3();

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time;
      const dt = clock.step(t);
      const fxs: Fx[] = state.mirrorFx ?? [];
      const runs = (state.ultRuns ?? []).filter((r): r is KaleRun => r.kind === 'kaleidoscope');
      const plates = state.mirrorOn ? state.units.filter((u) => u.mirror && u.hp > 0) : [];
      if (!plates.length && !fxs.length && !runs.length && sparks.live === 0) {
        if (group.visible) group.visible = false;
        if (burst.size > 300) burst.clear();
        return;
      }
      group.visible = true;
      for (const sp of [rings, floor, glows, sky]) sp.begin(ctx.camera);
      beams.begin(ctx.camera);

      // ── 거울판: 지키는 범위 · 금 간 무늬 · 빛 모으는 중 ──
      for (const u of plates) {
        const m = u.mirror!;
        const x = u.pos.x * S, z = u.pos.y * S, g = ctx.ground(x, z);
        const top = Math.max(1.2, ctx.topOf(u) - g);
        rings.add(x, g + 0.12, z, m.guard * 2 * S, BLUE, 0.28, t * 0.15);
        floor.add(x, g + 0.08, z, m.guard * 1.4 * S, BLUE, 0.08);
        // 판의 앞면: 모형(models/cecilia.ts plate)의 판은 가운데에서 0.3 뒤, 높이 0.16~1.66, 폭 ±0.28, 위로 갈수록 0.06 젖혀 섰다
        // 모형 배율 = (머리 높이 - 0.6) / 모형 키 2.12 (땅 밑에 숨긴 문장 받침 0.31 을 포함한 키)
        const k = Math.max(0.3, (top - 0.6) / 2.12);
        const f = u.facing, nx = Math.cos(f), nz = Math.sin(f), wx = -Math.sin(f), wz = Math.cos(f);
        const at = (ly: number, lz: number, out: THREE.Vector3) => {
          const off = (-0.3 + 0.03 - 0.06 * ly) * k;
          return out.set(x + nx * off + wx * lz * k, g + (0.16 + ly) * k, z + nz * off + wz * lz * k);
        };
        // 금 하나마다 갈라지는 빛 줄 둘: 한 점에서 뻗는다 (자리는 병력 번호로 고정)
        const cracks = Math.min(m.max, m.cracks);
        for (let i = 0; i < cracks; i++) {
          const cy = 0.25 + hash(u.uid, i) * 0.9, cw = (hash(i, u.uid) - 0.5) * 0.4;
          at(cy, cw, pa);
          for (let j = 0; j < 2; j++) {
            const ang = hash(u.uid * 3 + i, j) * Math.PI * 2, L = 0.18 + hash(j, u.uid + i) * 0.25;
            at(Math.max(0.05, Math.min(1.35, cy + Math.sin(ang) * L)), Math.max(-0.27, Math.min(0.27, cw + Math.cos(ang) * L)), pb);
            beams.add(pa.x, pa.y, pa.z, pb.x, pb.y, pb.z, 0.06, CRACK, 0.9);
          }
        }
        // 빛 모으기 대기: 판 둘레로 작아지는 고리 + 판 위 빛
        if (m.flareAt !== undefined && m.flare && t < m.flareAt) {
          const left = Math.max(0, m.flareAt - t), k2 = 1 - left / 3;
          rings.add(x, g + 0.2, z, m.flare.radius * 2 * S * (1 - k2 * 0.8), WHITE, 0.6 + k2, -t);
          at(0.8, 0, pa);
          glows.add(pa.x + nx * 0.2, pa.y, pa.z + nz * 0.2, 1.5 + k2 * 3, BLUE_HOT, 0.4 + k2 * 0.8);
        }
      }

      // ── 세실리아 「빛 울타리」 교리: 이어진 거울판 사이의 빛줄기 (판 가슴 높이, 가늘게 일렁인다) ──
      const fence = plates.filter((u) => u.mirror!.fence);
      for (let i = 0; i < fence.length; i++) for (let j = i + 1; j < fence.length; j++) {
        const a = fence[i], b = fence[j];
        if ((a.pos.x - b.pos.x) ** 2 + (a.pos.y - b.pos.y) ** 2 > FENCE_RANGE * FENCE_RANGE) continue;
        const ax = a.pos.x * S, az = a.pos.y * S, bx = b.pos.x * S, bz = b.pos.y * S;
        const ya = ctx.ground(ax, az) + 1.4, yb = ctx.ground(bx, bz) + 1.4;
        const wob = 0.8 + 0.2 * Math.sin(t * 9 + a.uid + b.uid);
        beams.add(ax, ya, az, bx, yb, bz, 0.42 * wob, BLUE_HOT, 0.9);
        beams.add(ax, ya, az, bx, yb, bz, 0.12, WHITE, 1.1);
      }

      // ── 일어난 일 ──
      for (const fx of fxs) {
        const age = t - fx.at;
        if (age < 0 || age > 1.4) continue;
        const ax = fx.ax * S, az = fx.ay * S, bx = fx.bx * S, bz = fx.by * S;
        const ga = ctx.ground(ax, az), gb = ctx.ground(bx, bz);
        if (fx.kind === 'reflect' || fx.kind === 'bounce' || fx.kind === 'kaleido') {
          if (age > LIFE) continue;
          const k = 1 - age / LIFE;
          const col = fx.kind === 'reflect' ? WHITE : fx.kind === 'kaleido' ? GOLD : BLUE_HOT;
          const ya = ga + (fx.kind === 'kaleido' ? 1.2 : 2.2), yb = gb + 1.2;
          beams.add(ax, ya, az, bx, yb, bz, fx.kind === 'reflect' ? 0.5 : 0.38, col, 1.3 * k);
          beams.add(ax, ya, az, bx, yb, bz, 0.14, WHITE, 1.2 * k);
          if (age < 0.12) { glows.add(ax, ya, az, 1.6, col, 1.2); glows.add(bx, yb, bz, 1.3, col, 1); }
          continue;
        }
        const R = Math.max(1, fx.r * S), grow = smooth(Math.min(1, age / 0.4)), k = 1 - age / 1.4;
        const key = `${fx.kind}:${fx.at}:${fx.ax | 0}:${fx.ay | 0}`;
        const first = !burst.has(key);
        if (first) burst.add(key);
        if (fx.kind === 'flare') {
          rings.add(ax, ga + 0.2, az, R * 2 * grow, WHITE, 1.5 * k, 0);
          rings.add(ax, ga + 0.22, az, R * 1.5 * grow, BLUE_HOT, 1.1 * k, 0);
          if (age < 0.35) beams.add(ax, ga, az, ax, ga + 14, az, 1.4 * (1 - age / 0.35), WHITE, 1.4);
          if (first) {
            vfx.kick = Math.max(vfx.kick, 0.15);
            const cnt = ctx.heavy ? 30 : 14;
            for (let j = 0; j < cnt; j++) {
              const a = hash(j, fx.at) * Math.PI * 2, sp = 5 + hash(fx.at, j) * 9;
              sparks.emit(ax, ga + 1.5, az, Math.cos(a) * sp, 2 + hash(j, 5) * 5, Math.sin(a) * sp, 0.7, 0.45, j % 2 ? WHITE : BLUE_HOT, 1, 4, 1, 0.5);
            }
          }
        } else if (fx.kind === 'shatter') {
          rings.add(ax, ga + 0.2, az, R * 1.6 * grow, SILVER, 1.2 * k, 0);
          if (first) {
            vfx.kick = Math.max(vfx.kick, 0.1);
            const cnt = ctx.heavy ? 26 : 12;
            for (let j = 0; j < cnt; j++) {
              const a = hash(j, fx.at + 1) * Math.PI * 2, sp = 3 + hash(fx.at, j + 9) * 6;
              sparks.emit(ax, ga + 1 + hash(j, 2) * 2, az, Math.cos(a) * sp, 2 + hash(j, 7) * 4, Math.sin(a) * sp, 0.9, 0.35, SILVER, 1.4, 14, 0.4, 0);
            }
          }
        } else if (fx.kind === 'polish' || fx.kind === 'charge') {
          rings.add(ax, ga + 0.15, az, R * 2 * (0.3 + 0.7 * grow), fx.kind === 'charge' ? GOLD : BLUE, 0.8 * k, 0);
          if (age < 0.5) glows.add(ax, ga + 1.8, az, 2.5, BLUE_HOT, 1 - age / 0.5);
        } else if (fx.kind === 'glare') {
          rings.add(ax, ga + 0.2, az, R * 2 * grow, GOLD, 1.3 * k, 0);
          floor.add(ax, ga + 0.1, az, R * 2.1, GOLD, 0.35 * k);
          if (age < 0.25) glows.add(ax, ga + 3, az, R * 0.9, WHITE, 1.2 * (1 - age / 0.25));
        } else if (fx.kind === 'dazzle') {
          if (age < 0.6) glows.add(ax, ga + 2, az, 2.2, WHITE, 1 - age / 0.6);
          if (age < 0.6) beams.add(ax, ga + 2, az, bx, gb + 1.4, bz, 0.3, WHITE, 1 - age / 0.6);
        }
      }

      // ── 만화경: 하늘에 크게 도는 대칭 무늬 ──
      for (const r of runs) {
        const age = t - r.start;
        const fade0 = t > r.until ? Math.max(0, 1 - (t - r.until) / 0.8) : Math.min(1, age / 0.6);
        if (fade0 <= 0) continue;
        lookPoint(ctx.camera, look);
        const cx = look.x, cz = look.z, cy = ctx.ground(cx, cz) + 26;
        // 가까이 당겨 보면 무늬가 화면을 덮으니 옅게 (멀리서 볼 때 가장 또렷하다)
        ctx.camera.getWorldPosition(camP);
        const fade = fade0 * (0.25 + 0.75 * smooth((camP.distanceTo(look.set(cx, cy, cz)) - 20) / 40));
        const spin = t * 0.25;
        const R = 22 * (0.6 + 0.4 * smooth(Math.min(1, age / 1.2)));
        // 가운데 고리 셋 (안 · 가운데 · 바깥)
        sky.add(cx, cy, cz, R * 2, GOLD, 0.6 * fade, spin);
        sky.add(cx, cy, cz, R * 1.35, BLUE_HOT, 0.5 * fade, -spin);
        sky.add(cx, cy, cz, R * 0.6, WHITE, 0.5 * fade, spin * 2);
        // 여섯 겹 꽃잎 고리 두 겹 (서로 반대로 돈다)
        for (let i = 0; i < 6; i++) {
          const a = spin + (i / 6) * Math.PI * 2;
          sky.add(cx + Math.cos(a) * R * 0.5, cy, cz + Math.sin(a) * R * 0.5, R, BLUE, 0.4 * fade, a);
          const b = -spin * 1.4 + (i / 6 + 1 / 12) * Math.PI * 2;
          sky.add(cx + Math.cos(b) * R * 0.78, cy - 0.3, cz + Math.sin(b) * R * 0.78, R * 0.45, GOLD, 0.45 * fade, b);
          // 무늬의 살: 가운데에서 바깥 고리까지
          beams.add(cx, cy, cz, cx + Math.cos(a) * R, cy, cz + Math.sin(a) * R, 0.35, WHITE, 0.45 * fade);
        }
        floor.add(cx, ctx.ground(cx, cz) + 0.2, cz, R * 2.2, BLUE, 0.1 * fade);
        // 바닥으로 떨어지는 빛 가루
        if (hash(Math.floor(t * 40), 3) < (ctx.heavy ? 0.8 : 0.4)) {
          const a = hash(t * 13, 1) * Math.PI * 2, rr = Math.sqrt(hash(t * 7, 2)) * R;
          sparks.emit(cx + Math.cos(a) * rr, cy - 1, cz + Math.sin(a) * rr, 0, -6, 0, 1.8, 0.4, hash(t, 5) < 0.5 ? GOLD : BLUE_HOT, 1, 0, 0.1, 0.4);
        }
        const key = `kale:${r.start}`;
        if (!burst.has(key)) { burst.add(key); vfx.kick = Math.max(vfx.kick, 0.3); }
      }

      for (const sp of [rings, floor, glows, sky]) sp.end();
      beams.end();
      sparks.tick(dt, ctx.camera);
    },
    dispose(): void {
      for (const sp of [rings, floor, glows, sky]) sp.dispose();
      beams.dispose(); sparks.dispose();
      disposeTex(ring, dot, band);
    },
  };
  return vfx;
}
