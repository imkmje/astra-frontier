/**
 * 실라 궁극기 「전 군체 동기화」 입체 연출 (그림만. 읽는 값: state.nerve[쪽].syncUntil · edges(이어진 실 uid 짝))
 *
 *  · 여는 순간 : 모든 병력 몸에서 진주빛 신경 마디가 크게 번쩍이고, 실이 마디에서 마디로 0.7초 동안 자라 나가 온 군체를 잇는다.
 *               실라(없으면 병력 한가운데)에서 진주빛 물결 고리가 바닥을 훑으며 퍼진다.
 *  · 내내     : 엔진이 이은 실마다 위로 살짝 휜 진주빛 신경 실(굵은 빛 띠 + 흰 심지)이 걸리고,
 *               빛 알갱이가 실을 따라 이쪽저쪽으로 흘러간다 (군체가 서로 신호를 주고받는 모습).
 *               실 위로 이따금 금빛 번개가 지지직 튄다 (실이 번개가 되어 적을 태운다는 뜻).
 *               병력마다 가슴 높이에 진주빛 신경 마디가 숨 쉬듯 밝아졌다 흐려진다.
 *  · 끝       : 실이 흐려지며 풀린다.
 */
import * as THREE from 'three';
import type { BattleState, MechanicOwner, UnitState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, GroundDecal, Sprites, bandTex, canvasTex, softDot, smooth, hash, disposeTex } from './kitB';

const PEARL = new THREE.Color(0xf2ecdc);
const PEARL_HOT = new THREE.Color(0xfff6e0);
const GOLD = new THREE.Color(0xffd890);
const LILAC = new THREE.Color(0xd8c8ff);
/** 실 마디 수 (휜 줄을 이만큼 토막으로) */
const SEG = 4;
const EDGE_MAX = 160;
const OPEN = 0.7;
const CLOSE = 0.8;
const OWNERS: MechanicOwner[] = ['player', 'allyAI'];

interface Side { startAt: number; endAt: number; until: number; ox: number; oz: number }

export function makeSillaUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const band = bandTex();
  const dot = softDot();
  const ringTex = canvasTex(256, (g, c) => {
    // 신경 물결 고리: 굵은 테 + 안쪽으로 뻗은 가는 실 무늬
    const gr = g.createRadialGradient(c, c, c * 0.7, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1.5;
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2 + hash(i) * 0.1, r0 = c * (0.45 + hash(i, 2) * 0.3);
      g.beginPath(); g.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
      g.quadraticCurveTo(c + Math.cos(a + 0.08) * c * 0.8, c + Math.sin(a + 0.08) * c * 0.8, c + Math.cos(a) * c * 0.92, c + Math.sin(a) * c * 0.92); g.stroke();
    }
  });
  const threads = new Beams(EDGE_MAX * SEG, band, true, 6);
  const cores = new Beams(EDGE_MAX * SEG, band, true, 7);
  const bolts = new Beams(EDGE_MAX * 2, band, true, 7);
  const glows = new Sprites(EDGE_MAX * 4 + 120, dot, false, true, 8);
  const waves = [new GroundDecal(ringTex, PEARL.clone().multiplyScalar(1.1), true, 36), new GroundDecal(ringTex, LILAC.clone().multiplyScalar(1.1), true, 36)];
  let waveOwner: MechanicOwner | null = null;
  group.add(threads.mesh, cores.mesh, bolts.mesh, glows.mesh, waves[0].mesh, waves[1].mesh);

  const sides: Record<MechanicOwner, Side> = { player: { startAt: -1, endAt: -1, until: -1, ox: 0, oz: 0 }, allyAI: { startAt: -1, endAt: -1, until: -1, ox: 0, oz: 0 } };
  const byUid = new Map<number, UnitState>();
  // 한 실의 휜 점들 (다시 쓰는 칸)
  const px = new Float32Array(SEG + 1), py = new Float32Array(SEG + 1), pz = new Float32Array(SEG + 1);
  const pos = (u: UnitState, ctx: VfxCtx, out: { x: number; y: number; z: number }) => {
    out.x = u.pos.x * S; out.z = u.pos.y * S; out.y = ctx.ground(out.x, out.z) + Math.max(0.8, ctx.topOf(u) * 0.6);
  };
  const A = { x: 0, y: 0, z: 0 }, B = { x: 0, y: 0, z: 0 };
  /** p 자리(0~1)의 실 위 점 */
  const at = (p: number, o: { x: number; y: number; z: number }) => {
    const f = p * SEG, i = Math.min(SEG - 1, Math.floor(f)), k = f - i;
    o.x = px[i] + (px[i + 1] - px[i]) * k; o.y = py[i] + (py[i + 1] - py[i]) * k; o.z = pz[i] + (pz[i + 1] - pz[i]) * k;
  };
  const P = { x: 0, y: 0, z: 0 };

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time;
      let any = false;
      for (const who of OWNERS) {
        const net = state.nerve?.[who];
        const sd = sides[who];
        const live = !!net?.syncUntil && t < net.syncUntil;
        if (live && net!.syncUntil !== sd.until) {
          if (sd.startAt < 0 || sd.endAt >= 0) {
            sd.startAt = t; vfx.kick = Math.max(vfx.kick, 0.2);
            // 물결이 시작할 곳: 실라(영웅) 또는 병력 한가운데
            const hero = state.heroes?.[who]?.uid;
            const h = hero != null ? state.units.find((u) => u.uid === hero && u.hp > 0) : undefined;
            if (h) { sd.ox = h.pos.x * S; sd.oz = h.pos.y * S; }
            else {
              let x = 0, z = 0, n = 0;
              for (const u of state.units) if (u.controller === who && u.hp > 0) { x += u.pos.x; z += u.pos.y; n++; }
              if (n) { sd.ox = (x / n) * S; sd.oz = (z / n) * S; }
            }
          }
          sd.until = net!.syncUntil!; sd.endAt = -1;
        }
        if (!live && sd.startAt >= 0 && sd.endAt < 0) sd.endAt = t;
        if (sd.endAt >= 0 && t - sd.endAt > CLOSE) { sd.startAt = sd.endAt = sd.until = -1; }
        if (sd.startAt >= 0) any = true;
      }
      if (!any) { if (group.visible) group.visible = false; return; }
      group.visible = true;
      threads.begin(ctx.camera); cores.begin(ctx.camera); bolts.begin(ctx.camera); glows.begin(ctx.camera);
      let waved = false;
      const lite = !ctx.heavy;
      for (const who of OWNERS) {
        const sd = sides[who];
        if (sd.startAt < 0) continue;
        const net = state.nerve?.[who];
        if (t < sd.startAt) sd.startAt = t;
        const age = t - sd.startAt;
        const grow = smooth(age / OPEN);
        const fade = sd.endAt >= 0 ? 1 - smooth((t - sd.endAt) / CLOSE) : 1;
        byUid.clear();
        for (const u of state.units) if (u.controller === who && u.hp > 0) byUid.set(u.uid, u);

        // 여는 물결 (두 겹)
        if (!waved && (waveOwner === null || waveOwner === who) && age < 1.9) {
          waved = true; waveOwner = who;
          for (let k = 0; k < 2; k++) {
            const w = Math.max(0, Math.min(1, (age - k * 0.25) / 1.6));
            waves[k].place(sd.ox, sd.oz, 4 + 55 * (1 - (1 - w) ** 2), k * 0.7, age < k * 0.25 ? 0 : (1 - w) * (1 - w), ctx.ground, 0.3);
          }
        }

        // 신경 마디 (병력마다)
        for (const u of byUid.values()) {
          pos(u, ctx, A);
          const breath = 0.75 + 0.25 * Math.sin(t * 3.2 + u.uid * 1.3);
          const burst = age < 0.6 ? 1 + 1.5 * (1 - age / 0.6) : 1;
          glows.add(A.x, A.y, A.z, (0.9 + u.radius * S * 0.5) * breath * burst, PEARL_HOT, 1.1 * fade * breath);
        }

        // 실
        const edges = net?.edges;
        if (!edges) continue;
        const ne = Math.min(EDGE_MAX, edges.length / 2);
        for (let e = 0; e < ne; e++) {
          const ua = byUid.get(edges[e * 2]), ub = byUid.get(edges[e * 2 + 1]);
          if (!ua || !ub) continue;
          pos(ua, ctx, A); pos(ub, ctx, B);
          const dx = B.x - A.x, dz = B.z - A.z, len = Math.hypot(dx, dz);
          const arch = Math.min(3, 0.12 * len) * (1 + 0.15 * Math.sin(t * 2 + e));
          // 자라나기: 실마다 조금씩 늦게 (한쪽 끝에서 다른 끝으로)
          const g = smooth((grow * 1.6 - hash(e, 9) * 0.6));
          if (g <= 0) continue;
          for (let i = 0; i <= SEG; i++) {
            const p = (i / SEG) * g;
            px[i] = A.x + dx * p; pz[i] = A.z + dz * p;
            py[i] = A.y + (B.y - A.y) * p + arch * 4 * p * (1 - p);
          }
          const hot = 1 + (age < 1 ? 0.8 * (1 - age) : 0);
          for (let i = 0; i < SEG; i++) {
            threads.add(px[i], py[i], pz[i], px[i + 1], py[i + 1], pz[i + 1], 0.8, LILAC, 0.45 * fade * hot);
            cores.add(px[i], py[i], pz[i], px[i + 1], py[i + 1], pz[i + 1], 0.2, PEARL_HOT, 1.5 * fade * hot);
          }
          // 흐르는 신호 알갱이 (갈 때 둘, 올 때 하나)
          if (g >= 1) {
            const sp = 0.55 + hash(e, 3) * 0.4;
            const np = lite ? 1 : 3;
            for (let k = 0; k < np; k++) {
              let p = (t * sp + hash(e, k + 4)) % 1;
              if (k === 2) p = 1 - p;
              at(p, P);
              glows.add(P.x, P.y, P.z, 1.1, k === 2 ? LILAC : PEARL_HOT, 2.2 * fade * Math.sin(Math.PI * p));
            }
            // 금빛 번개: 0.09초 조각마다 실 다섯 가닥 중 하나 꼴로 지직
            const slot = Math.floor(t / 0.09);
            if (hash(e, slot) < 0.18) {
              const p0 = hash(e + 0.5, slot) * 0.6, p1 = p0 + 0.2 + hash(e, slot + 0.5) * 0.2;
              at(p0, A); at(p1, B);
              const mx = (A.x + B.x) / 2 + (hash(e, slot + 1) - 0.5) * 1.6, my = (A.y + B.y) / 2 + (hash(e, slot + 2) - 0.5) * 1.4, mz = (A.z + B.z) / 2 + (hash(e, slot + 3) - 0.5) * 1.6;
              bolts.add(A.x, A.y, A.z, mx, my, mz, 0.3, GOLD, 2.6 * fade);
              bolts.add(mx, my, mz, B.x, B.y, B.z, 0.3, GOLD, 2.6 * fade);
            }
          }
        }
      }
      threads.end(); cores.end(); bolts.end(); glows.end();
      if (!waved) { waves[0].hide(); waves[1].hide(); waveOwner = null; }
    },
    dispose(): void {
      threads.dispose(); cores.dispose(); bolts.dispose(); glows.dispose(); for (const w of waves) w.dispose();
      disposeTex(band, dot, ringTex);
    },
  };
  return vfx;
}
