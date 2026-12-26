/**
 * 토니카 고유 장치 「박자」 · 스킬 · 궁극기 「레퀴엠」 입체 연출 (그림만)
 * 읽는 값: state.tempoFx (음파·휩쓸기·북·포르티시모·쉼표·음표·돌림노래가 울린 자리),
 *          state.effects 의 크레셴도 구역(겹 수는 박 수), state.ultRuns 의 레퀴엠(음표 자리).
 *
 *  · 음파     : 합창 망령 앞으로 뻗는 청록 빛 띠. 끝으로 갈수록 가늘어진다.
 *  · 휩쓸기   : 현의 기사 앞쪽 반원을 도는 빛 줄 셋.
 *  · 북       : 떨어진 자리에서 땅을 타고 퍼지는 두 겹 고리.
 *  · 포르티시모·레퀴엠 박 : 크게 퍼지는 고리와 위로 튀는 빛 알갱이.
 *  · 쉼표     : 구역 위에 내려앉는 흐린 고리, 안쪽 빛이 꺼진다.
 *  · 크레셴도 : 박마다 한 겹씩 늘어나는 땅의 고리.
 *  · 레퀴엠   : 하늘이 흐려지고, 쓰러진 적 자리에서 금빛 음표 모양 빛이 떠올라 흩어진다.
 * 글자는 쓰지 않는다. 바닥 그림은 모두 둥근 빛이라 네모 그림자가 생기지 않는다.
 */
import * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { BEAT_SEC } from '../../engine/tempo';
import { S } from '../terrain3d';
import { Beams, Sprites, canvasTex, softDot, smooth, hash, disposeTex } from './kitB';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Pool } from './skillProps';
import { Clock, Sparks } from './sparks';
import { thinRing } from './fKit';

const TEAL = new THREE.Color(0x7fe0d0);
const TEAL_HOT = new THREE.Color(1.2, 1.9, 1.7);
const PALE = new THREE.Color(0xe6fff8);
const GOLD = new THREE.Color(0xffe6a0);
const GOLD_HOT = new THREE.Color(1.9, 1.6, 0.9);
const GREY = new THREE.Color(0x8a9aa6);
const SHOW = 0.7;
const MAX = 160;

/** 넋의 파이프: 입술 홈이 파인 오르간 관. 밑이 y=0, 높이 1 */
function pipeGeo(): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry([[0.05, 0], [0.09, 0.02], [0.2, 0.2], [0.21, 0.23], [0.2, 0.25], [0.2, 0.93], [0.24, 0.95], [0.24, 1], [0.17, 1], [0.16, 0.8]].map(([x, y]) => new THREE.Vector2(x, y)), 10).toNonIndexed(), p = g.attributes.position, a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 3) {
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, mouth = y > 0.25 && y < 0.7 && z > 0.12 && Math.abs(x) < 0.09, rim = y > 0.93 || (y > 0.19 && y < 0.26);
    for (let k = 0; k < 3; k++) a.set(mouth ? [0.3, 1.9, 1.7] : rim ? [0.75, 0.6, 0.32] : [0.36, 0.44, 0.52], (i + k) * 3);
  }
  g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}

/** 입체 음표: 기운 머리, 기둥, 휘어 내린 꼬리 (높이 2) */
function noteGeo(): THREE.BufferGeometry {
  const flag = new THREE.Shape(); flag.moveTo(0, 2); flag.quadraticCurveTo(0.12, 1.55, 0.55, 1.3); flag.quadraticCurveTo(0.75, 1.05, 0.52, 0.7); flag.quadraticCurveTo(0.6, 1.05, 0, 1.3);
  const parts = [new THREE.SphereGeometry(0.4, 12, 8).scale(1.15, 0.78, 0.7).rotateZ(0.4).translate(-0.36, 0.3, 0), new THREE.CylinderGeometry(0.07, 0.07, 1.7, 6).translate(0, 1.15, 0), new THREE.ExtrudeGeometry(flag, { depth: 0.14, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -0.07)];
  return mergeGeometries(parts.map((g) => { const o = g.index ? g.toNonIndexed() : g; o.deleteAttribute('uv'); return o; }))!;
}

export function makeTonicaUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const ring = thinRing(0.07);
  const dot = softDot();
  const band = canvasTex(64, (g, c) => {
    const gr = g.createLinearGradient(0, 0, c * 2, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
  });
  // 음표 모양 (글자가 아닌 그림): 기운 타원 머리 + 기둥 + 깃발
  const noteTex = canvasTex(128, (g, c) => {
    g.fillStyle = '#fff'; g.strokeStyle = '#fff';
    g.save(); g.translate(c * 0.78, c * 1.45); g.rotate(-0.4);
    g.beginPath(); g.ellipse(0, 0, c * 0.3, c * 0.21, 0, 0, Math.PI * 2); g.fill(); g.restore();
    g.lineWidth = c * 0.09; g.beginPath(); g.moveTo(c * 1.04, c * 1.36); g.lineTo(c * 1.04, c * 0.3); g.stroke();
    g.beginPath(); g.moveTo(c * 1.04, c * 0.3); g.quadraticCurveTo(c * 1.5, c * 0.55, c * 1.38, c * 0.95); g.quadraticCurveTo(c * 1.3, c * 0.7, c * 1.04, c * 0.62); g.fill();
  });

  const rings = new Sprites(MAX, ring, true, true, 6);
  const glows = new Sprites(MAX, dot, false, true, 8);
  const notes = new Sprites(96, noteTex, false, true, 9);
  const beams = new Beams(MAX, band, true, 8);
  const sparks = new Sparks(500, dot, true);
  // 5.111 크레셴도: 박마다 한 겹씩, 바깥으로 갈수록 높은 관이 선다
  const pipes = new Pool(pipeGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.6 }), 170);
  const tunes = new Pool(noteGeo(), new THREE.MeshStandardMaterial({ color: 0xe9b84c, roughness: 0.35, metalness: 0.55, emissive: 0x6a4208, emissiveIntensity: 0.6 }), 40);
  const armed = new Map<string, { at: number; x: number; z: number; end: number }>();
  group.add(tunes.mesh, pipes.mesh, rings.mesh, beams.mesh, glows.mesh, notes.mesh, sparks.mesh);

  const clock = new Clock();
  const burst = new Set<string>();

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time;
      const dt = clock.step(t);
      const list = state.tempoFx;
      const req = state.ultRuns?.find((r) => r.kind === 'requiem' && t < r.until + 1.5);
      const cresc = state.effects.filter((e) => e.effect.kind === 'crescendo' && !e.done);
      if (!list?.length && !req && !cresc.length && !state.roundArm?.player && !state.roundArm?.allyAI && !armed.size && sparks.live === 0) {
        if (group.visible) group.visible = false;
        return;
      }
      group.visible = true;
      pipes.begin(); tunes.begin(); rings.begin(ctx.camera); glows.begin(ctx.camera); notes.begin(ctx.camera); beams.begin(ctx.camera);

      if (list) for (const f of list) {
        const age = t - f.at;
        if (age < 0 || age > SHOW) continue;
        const x = f.x * S, z = f.y * S, g = ctx.ground(x, z), R = f.r * S;
        const k = 1 - age / SHOW, grow = smooth(age / SHOW);
        const key = `${f.kind}:${f.at}:${f.x | 0}:${f.y | 0}`;
        switch (f.kind) {
          case 'wave': {
            const len = (f.len ?? 200) * S, d = f.dir ?? 0;
            const ex = x + Math.cos(d) * len * Math.min(1, age / 0.18), ez = z + Math.sin(d) * len * Math.min(1, age / 0.18);
            beams.add(x, g + 1.1, z, ex, ctx.ground(ex, ez) + 1.1, ez, Math.max(0.5, R * 0.6) * k, TEAL, 1.1 * k);
            beams.add(x, g + 1.1, z, ex, ctx.ground(ex, ez) + 1.1, ez, 0.2, PALE, 1.6 * k);
            break;
          }
          case 'sweep': {
            const d = f.dir ?? 0;
            for (let i = 0; i < 3; i++) {
              const a0 = d - Math.PI / 2 + (Math.PI * (grow + i * 0.08)) - 0.1, a1 = a0 + 0.35;
              const rr = R * (0.7 + i * 0.15);
              beams.add(x + Math.cos(a0) * rr, g + 0.8, z + Math.sin(a0) * rr, x + Math.cos(a1) * rr, g + 0.8, z + Math.sin(a1) * rr, 0.35, i ? TEAL : PALE, 1.3 * k);
            }
            break;
          }
          case 'drum':
            rings.add(x, g + 0.12, z, R * 2 * (0.4 + grow), TEAL, 1.3 * k, 0);
            rings.add(x, g + 0.14, z, R * 2 * (0.2 + grow * 0.6), PALE, 0.9 * k, 0);
            if (age < 0.2) glows.add(x, g + 0.8, z, R * 1.2, TEAL_HOT, 1.2 * (1 - age / 0.2));
            if (!burst.has(key)) { burst.add(key); vfx.kick = Math.max(vfx.kick, 0.03); }
            break;
          case 'ff':
            rings.add(x, g + 0.15, z, R * 2 * (0.3 + grow * 0.8), TEAL, 1.0 * k, 0);
            if (!burst.has(key)) {
              burst.add(key);
              const cnt = 10 * (ctx.heavy ? 1 : 0.5);
              for (let j = 0; j < cnt; j++) {
                const a = hash(j, f.at * 7) * Math.PI * 2, sp = 3 + hash(f.at, j) * 4;
                sparks.emit(x + Math.cos(a) * R * 0.5, g + 0.4, z + Math.sin(a) * R * 0.5, Math.cos(a) * sp, 3 + hash(j, 3) * 4, Math.sin(a) * sp, 0.4, 0.3, TEAL_HOT, 1, 10, 0.6, 0.7);
              }
            }
            break;
          case 'hush':
            rings.add(x, g + 0.12, z, R * 2 * (1.3 - 0.3 * grow), GREY, 0.9 * k, 0);
            glows.add(x, g + 0.6, z, R * 1.6, GREY, 0.25 * k);
            // 둘러선 관이 한꺼번에 땅으로 잠긴다: 소리가 끊긴다
            for (let w = 0; w < 3; w++) { const m = 7 + w * 7; for (let j = 0; j < m; j++) { const a = j / m * Math.PI * 2 + w * 0.4, rr = R * (0.3 + w * 0.31), px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr, hh = 2.6 + w * 0.7 + hash(j, w); pipes.put(px, ctx.ground(px, pz) - hh * 1.05 * smooth(Math.max(0, (age / SHOW - 0.3 - (2 - w) * 0.1) / 0.45)), pz, 1.7, hh * smooth(Math.min(1, age / 0.12)), 1.7, 0, -a, 0); } }
            break;
          case 'note':
            notes.add(x, g + 1.5 + grow * 3, z, 2.2, GOLD_HOT, 1.6 * k, Math.sin(age * 6) * 0.2);
            rings.add(x, g + 0.12, z, R * 2 * grow, GOLD, 0.6 * k, 0);
            break;
          case 'round':
            rings.add(x, g + 0.2, z, R * 2 * (0.5 + grow), PALE, 1.0 * k, 0);
            rings.add(x, g + 0.22, z, R * 1.4 * (0.5 + grow), TEAL, 0.8 * k, 0);
            break;
        }
      }
      if (burst.size > 256) burst.clear();

      // 크레셴도: 박마다 한 겹씩 고리가 는다 (겹 수 = 지난 박 수, 최대 12)
      for (const e of cresc) {
        const eff = e.effect;
        if (eff.kind !== 'crescendo') continue;
        const x = e.pos.x * S, z = e.pos.y * S, g = ctx.ground(x, z), R = eff.radius * e.scale * S;
        const n = Math.min(12, Math.floor(e.elapsed / BEAT_SEC));
        const pulse = 1 - ((e.elapsed / BEAT_SEC) % 1);
        rings.add(x, g + 0.1, z, R * 2, TEAL, 0.7, 0);
        for (let i = 0; i < n; i++) rings.add(x, g + 0.11 + i * 0.01, z, R * 2 * (0.2 + 0.065 * i), i === n - 1 ? TEAL_HOT : TEAL, i === n - 1 ? 0.2 + 0.4 * pulse : 0.14, 0);
        const sink = smooth(Math.min(1, Math.max(0, (e.elapsed - eff.duration + 0.5) / 0.5)));
        for (let i = 0; i < n; i++) {
          const cnt = 5 + i, rr = R * (0.16 + 0.07 * i), born = Math.min(1, (e.elapsed / BEAT_SEC - i - 1) * 3), hop = i === n - 1 ? pulse * 0.25 : 0;
          for (let j = 0; j < cnt; j++) {
            const a = (j / cnt) * Math.PI * 2 + i * 0.7, px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr, hh = (1.5 + i * 0.24) * (0.82 + 0.3 * hash(i, j)), w = 1.1 + i * 0.09;
            pipes.put(px, ctx.ground(px, pz) - 0.1 - (1 - smooth(born) + sink) * hh * 1.1 + hop, pz, w, hh * (1 + hop * 0.4), w, 0, hash(j, i) - 0.5, 0);
          }
        }
      }

      // 레퀴엠: 쓰러진 적 자리의 음표가 떠오른다 + 박마다 화면 살짝 울림
      if (req && req.kind === 'requiem') {
        for (const nt of req.notes) {
          const age = t - nt.at;
          if (age < 0 || age > 2.2) continue;
          const x = nt.x * S, z = nt.y * S, g = ctx.ground(x, z);
          const k = 1 - age / 2.2;
          notes.add(x + Math.sin(age * 3 + nt.x) * 0.5, g + 1.6 + age * 2.4, z, 2.4, GOLD_HOT, 1.5 * k, Math.sin(age * 4) * 0.25);
          glows.add(x, g + 1.4 + age * 2.4, z, 2.6, GOLD, 0.4 * k);
        }
        if (t < req.until && req.lastAt > 0 && t - req.lastAt < 0.05) vfx.kick = Math.max(vfx.kick, 0.04);
      }

      // 돌림노래 준비: 다음 스킬을 쓸 때까지 내 병력 위에서 음표가 줄지어 돈다. 쓰는 순간 솟아올라 사라진다
      for (const who of ['player', 'allyAI'] as const) {
        const arm = state.roundArm?.[who]; let a = armed.get(who);
        if (a && (a.at > t || t - a.end > 6)) { armed.delete(who); a = undefined; }
        if (arm) {
          let sx = 0, sz = 0, n = 0;
          for (const u of state.units) if (u.controller === who && u.hp > 0) { sx += u.pos.x; sz += u.pos.y; n++; }
          if (n) {
            const tx = sx / n * S, tz = sz / n * S;
            if (!a || a.at !== arm.at) armed.set(who, a = { at: arm.at, x: tx, z: tz, end: t });
            const f = 1 - Math.exp(-dt * 2); a.x += (tx - a.x) * f; a.z += (tz - a.z) * f; a.end = t;
          }
        }
        if (!a) continue;
        const gone = arm ? 0 : t - a.end;
        if (gone > 0.7) { armed.delete(who); continue; }
        const born = smooth(Math.min(1, (t - a.at) / 0.5)), out = 1 - smooth(gone / 0.7), g = ctx.ground(a.x, a.z);
        for (let i = 0; i < 7; i++) {
          const c = i * 0.52 + t * 1.1, rr = 6 * (0.4 + 0.6 * born) + gone * 5, hop = Math.abs(Math.sin((t / BEAT_SEC) * Math.PI - i * 0.35)), sz = 1.15 * born * out;
          tunes.put(a.x + Math.cos(c) * rr, g + 7 + hop * 1.1 + gone * 7, a.z + Math.sin(c) * rr, sz, sz, sz, 0, Math.sin(t + i) * 0.35, Math.sin(t * 3 + i) * 0.18);
        }
      }

      pipes.end(); tunes.end(); rings.end(); glows.end(); notes.end(); beams.end();
      sparks.tick(dt, ctx.camera);
    },
    dispose(): void {
      for (const sp of [rings, glows, notes]) sp.dispose();
      beams.dispose(); sparks.dispose(); pipes.dispose(); tunes.dispose();
      disposeTex(ring, dot, band, noteTex);
    },
  };
  return vfx;
}
