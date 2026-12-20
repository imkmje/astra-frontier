/**
 * 에반 궁극기 「포자 폭풍의 기억」 입체 연출 (그림만. 읽는 값: state.corrodeStorm.until, 적의 corrode {n, at})
 *
 *  · 여는 순간 : 내 병력 한가운데에서 누런 녹색 포자 벽이 바닥을 쓸며 둥글게 밀려 나간다.
 *  · 내내     : 화면이 보는 곳 둘레 전체에 낮게 깔린 병든 녹갈색 포자 구름이 바람을 타고 굴러간다 (천천히 돌며 흘러간다).
 *               구름 속에서 희미한 녹색 빛이 일렁이고, 호박빛 포자 알갱이가 바람결로 비스듬히 날린다.
 *               잠식이 쌓인 적마다 몸에서 호박빛 수액 물집이 맥박치며 부푼다 (겹이 많을수록 크고 밝다).
 *  · 끝       : 폭풍이 그치는 순간 물집이 있던 적마다 호박빛 결정 섬광이 터지고, 구름이 흩어지며 걷힌다.
 * 전장을 가리지 않게 구름은 낮고 옅게, 알갱이는 작게 둔다.
 */
import * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { GroundDecal, Sprites, canvasTex, softDot, smooth, hash, lookPoint, disposeTex } from './kitB';

const MURK = new THREE.Color(0x58602a);
const SICK = new THREE.Color(0x9fd34a);
const AMBER = new THREE.Color(0xffb347);
const SAP = new THREE.Color(0xffd27a);
const CLOUD_MAX = 64;
const MOTE_MAX = 180;
const BLISTER_MAX = 90;
const BURST_MAX = 60;
/** 구름이 덮는 네모 (m): 카메라가 보는 곳 둘레로 이어 붙는다 */
const BX = 130, BZ = 95;
const WIND_X = 4.2, WIND_Z = 1.6;
const OPEN = 1.8;
const CLOSE = 1.8;

export function makeEvanUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const cloudTex = canvasTex(256, (g, c) => {
    // 뭉게구름 한 덩이: 겹친 둥근 빛 여러 개 (가장자리 흐릿)
    for (let i = 0; i < 26; i++) {
      const a = hash(i, 1) * Math.PI * 2, r = c * 0.42 * Math.sqrt(hash(i, 2));
      const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r * 0.8, R = c * (0.22 + hash(i, 3) * 0.3);
      const gr = g.createRadialGradient(x, y, 0, x, y, R);
      gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
    }
  });
  const dot = softDot();
  const blisterTex = canvasTex(128, (g, c) => {
    // 물집 덩이: 크고 작은 방울 몇 개 + 둘레 빛
    const gr = g.createRadialGradient(c, c, 0, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
    for (let i = 0; i < 7; i++) {
      const a = hash(i, 7) * Math.PI * 2, r = c * 0.35 * hash(i, 8), R = c * (0.12 + hash(i, 9) * 0.16);
      const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r;
      const b = g.createRadialGradient(x - R * 0.3, y - R * 0.3, 0, x, y, R);
      b.addColorStop(0, 'rgba(255,255,255,1)'); b.addColorStop(0.7, 'rgba(255,255,255,0.7)'); b.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = b; g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill();
    }
  });
  const wallTex = canvasTex(256, (g, c) => {
    // 바닥을 쓰는 포자 벽: 두꺼운 흐린 고리 + 뭉게 가장자리
    const gr = g.createRadialGradient(c, c, c * 0.55, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
  });
  const shardTex = canvasTex(128, (g, c) => {
    // 결정 섬광: 날카로운 가시 여덟 개
    g.fillStyle = '#fff';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + hash(i) * 0.3, L = c * (i % 2 ? 0.6 : 0.95);
      g.beginPath(); g.moveTo(c + Math.cos(a) * L, c + Math.sin(a) * L);
      g.lineTo(c + Math.cos(a + 0.12) * c * 0.15, c + Math.sin(a + 0.12) * c * 0.15);
      g.lineTo(c + Math.cos(a - 0.12) * c * 0.15, c + Math.sin(a - 0.12) * c * 0.15); g.closePath(); g.fill();
    }
    const gr = g.createRadialGradient(c, c, 0, c, c, c * 0.4);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
  });

  // 어두운 구름은 보통 섞기 (한 벌 투명도), 속 빛은 더하기
  const clouds = new Sprites(CLOUD_MAX, cloudTex, false, false, 4);
  const inner = new Sprites(CLOUD_MAX, cloudTex, false, true, 4);
  const motes = new Sprites(MOTE_MAX, dot, false, true, 6);
  const blisters = new Sprites(BLISTER_MAX, blisterTex, false, true, 8);
  const bursts = new Sprites(BURST_MAX * 2, shardTex, false, true, 8);
  const wall = new GroundDecal(wallTex, MURK, false, 40, 4);
  group.add(wall.mesh, clouds.mesh, inner.mesh, motes.mesh, blisters.mesh, bursts.mesh);

  let until = -1, startAt = -1, endAt = -1, ox = 0, oz = 0;
  const focus = new THREE.Vector3();
  // 끝날 때 터질 자리 (마지막으로 본 물집들)
  const bx = new Float32Array(BURST_MAX), by = new Float32Array(BURST_MAX), bz = new Float32Array(BURST_MAX), bs = new Float32Array(BURST_MAX);
  let nb = 0;
  const wrap = (v: number, c: number, span: number) => c + ((((v - c) % span) + span * 1.5) % span) - span / 2;

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const st = state.corrodeStorm;
      const t = state.time;
      const live = !!st && t < st.until;
      if (!live && startAt < 0) { if (group.visible) group.visible = false; return; }
      if (live && st!.until !== until) {
        if (startAt < 0 || endAt >= 0) {
          startAt = t; vfx.kick = 0.2;
          let x = 0, z = 0, n = 0;
          for (const u of state.units) if (u.controller === 'player' && u.hp > 0) { x += u.pos.x; z += u.pos.y; n++; }
          if (n) { ox = (x / n) * S; oz = (z / n) * S; } else { lookPoint(ctx.camera, focus); ox = focus.x; oz = focus.z; }
        }
        until = st!.until; endAt = -1;
      }
      if (!live && endAt < 0) { endAt = t; vfx.kick = 0.3; }
      if (endAt >= 0 && t - endAt > CLOSE) { startAt = endAt = until = -1; nb = 0; wall.hide(); group.visible = false; return; }
      group.visible = true;
      if (t < startAt) startAt = t;   // 전투 시간이 되감기면(다시 시작 등) 그때부터 센다
      const age = t - startAt;
      const open = smooth(age / OPEN);
      const close = endAt >= 0 ? smooth((t - endAt) / CLOSE) : 0;
      const fade = 1 - close;
      lookPoint(ctx.camera, focus);
      const fx = focus.x, fz = focus.z;
      const lite = !ctx.heavy;

      // 여는 포자 벽
      if (age < 2.4) {
        const w = age / 2.4;
        wall.place(ox, oz, 5 + 75 * (1 - (1 - w) ** 2), 0, 0.8 * (1 - w) * Math.min(1, age / 0.2), ctx.ground, 0.5);
      } else wall.hide();

      // 구름: 네모 안에 흩어 두고 바람 따라 흘려 이어 붙인다. 여는 동안은 벽 바깥 구름은 아직 안 보인다
      clouds.begin(ctx.camera); inner.begin(ctx.camera);
      const nc = lite ? 40 : CLOUD_MAX;
      const wallR = age < 2.4 ? 5 + 75 * (1 - (1 - age / 2.4) ** 2) : 1e9;
      clouds.opacity = 0.45 * fade;
      for (let i = 0; i < nc; i++) {
        const x = wrap(hash(i, 1) * BX + t * WIND_X * (0.8 + 0.4 * hash(i, 5)), fx, BX);
        const z = wrap(hash(i, 2) * BZ + t * WIND_Z, fz, BZ);
        if (Math.hypot(x - ox, z - oz) > wallR) continue;
        const size = (16 + hash(i, 3) * 18) * (0.6 + 0.4 * open) * (1 + close * 0.6);
        const y = ctx.ground(x, z) + 2.5 + hash(i, 4) * 3.5 + close * 3;
        const rot = hash(i, 6) * 6.28 + t * 0.12 * (i % 2 ? 1 : -1);
        clouds.add(x, y, z, size, MURK, 1, rot, 0.75);
        // 속에서 일렁이는 녹색 빛 (구름 셋 중 하나)
        if (i % 3 === 0) {
          const flick = 0.5 + 0.5 * Math.sin(t * 2.3 + i * 1.7);
          inner.add(x, y + 0.5, z, size * 0.6, SICK, 0.5 * flick * fade * open, -rot);
        }
      }
      clouds.end(); inner.end();

      // 포자 알갱이: 바람결로 비스듬히 (길쭉하게)
      motes.begin(ctx.camera);
      const nm = lite ? MOTE_MAX / 2 : MOTE_MAX;
      const span = 80;
      for (let i = 0; i < nm; i++) {
        const sp = 1.5 + hash(i, 11) * 1.5;
        const x = wrap(hash(i, 12) * span + t * WIND_X * sp * 1.8, fx, span);
        const z = wrap(hash(i, 13) * span * 0.75 + t * WIND_Z * sp * 1.8, fz, span * 0.75);
        if (Math.hypot(x - ox, z - oz) > wallR) continue;
        const y = ctx.ground(x, z) + 0.6 + ((hash(i, 14) * 6 + t * 0.6 * sp) % 6);
        const tw = 0.6 + 0.4 * Math.sin(t * 5 + i);
        motes.add(x, y, z, 0.35 + hash(i, 15) * 0.3, i % 4 ? AMBER : SICK, 1.6 * tw * fade * open);
      }

      // 물집: 잠식된 적마다 (끝날 때 터뜨릴 자리도 적어 둔다)
      blisters.begin(ctx.camera);
      if (live) nb = 0;
      let nbl = 0;
      for (const u of state.units) {
        const c = u.corrode;
        if (!c || c.n <= 0 || u.hp <= 0 || u.side !== 'enemy' || t - c.at > 8) continue;
        if (nbl >= BLISTER_MAX) break;
        const x = u.pos.x * S, z = u.pos.y * S, y = ctx.ground(x, z) + ctx.topOf(u) * 0.55;
        const k = Math.min(1, c.n / 10);
        const beat = 0.8 + 0.2 * Math.sin(t * (4 + 6 * k) + u.uid);
        const size = (0.8 + u.radius * S * 0.9) * (0.6 + 0.8 * k) * beat;
        blisters.add(x, y, z, size, k >= 1 ? SAP : AMBER, (0.45 + 0.9 * k) * fade, u.uid);
        nbl++;
        if (live && nb < BURST_MAX) { bx[nb] = x; by[nb] = y; bz[nb] = z; bs[nb] = size; nb++; }
      }
      blisters.end();

      // 끝: 결정 섬광
      bursts.begin(ctx.camera);
      if (endAt >= 0) {
        const a = t - endAt;
        if (a < 0.7) {
          const k = a / 0.7;
          for (let i = 0; i < nb; i++) {
            bursts.add(bx[i], by[i], bz[i], (bs[i] * 2.5 + 3) * (0.4 + 1.2 * smooth(k * 1.5)), SAP, 3 * (1 - k) * (1 - k), hash(i, 21) * 6.28);
            bursts.add(bx[i], by[i], bz[i], (bs[i] + 2) * (1.6 - k), AMBER, 2 * (1 - k), hash(i, 22) * 6.28 + 0.4);
          }
        }
        // 걷히는 포자: 위로 날린다
        for (let i = 0; i < (lite ? 20 : 40); i++) {
          const x = ox + (hash(i, 31) - 0.5) * 60, z = oz + (hash(i, 32) - 0.5) * 40;
          motes.add(x, ctx.ground(x, z) + 1 + a * (4 + hash(i, 33) * 6), z, 0.5, AMBER, 1.5 * fade);
        }
      }
      bursts.end(); motes.end();
    },
    dispose(): void {
      for (const sp of [clouds, inner, motes, blisters, bursts]) sp.dispose();
      wall.dispose();
      disposeTex(cloudTex, dot, blisterTex, wallTex, shardTex);
    },
  };
  return vfx;
}
