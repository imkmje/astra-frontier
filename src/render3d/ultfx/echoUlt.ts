/**
 * 에코 궁극기 「망자의 행렬」 입체 연출 (그림만)
 * 읽는 값: state.ult[쪽] {commanderId:'echo', lastAt}, 그 순간 일어난 망령(echo · spawnedAt === lastAt · controller === 쪽),
 *          망령들의 한가운데(= 고른 곳, 엔진이 고른 곳 둘레에 나선으로 세운다), 망령 expireAt.
 *
 *  · 여는 순간 : 고른 곳 땅에 청록 무덤 문(겹친 고리와 비석 눈금)이 열린다. 가운데는 어두운 구멍.
 *  · 일어남   : 망령마다 차례로 땅에서 청록 빛줄기와 잿빛 연기 기둥이 솟는다 (하나씩, 0.1초 간격).
 *  · 내내     : 문은 3.5초 뒤 스르르 닫히고, 망령 발밑에 작은 청록 넋불이 맴돈다.
 *  · 끝       : 망령이 사라지는(25초 끝 또는 쓰러짐) 자리에서 넋이 청록 빛으로 하늘로 흩어져 오른다.
 * 망령 몸빛은 units3d 의 echoTint 가 그린다.
 */
import * as THREE from 'three';
import type { BattleState, MechanicOwner, UnitState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, GroundDecal, Sprites, bandTex, canvasTex, softDot, smooth, hash, disposeTex } from './kitB';
import { CastWatch, aliveMap, puffTex } from './fKit';

const TEAL = new THREE.Color(0x8fe0cf);
const TEAL_HOT = new THREE.Color(0xd8fff6);
const ASH = new THREE.Color(0x2c4644);
const HOLE = new THREE.Color(0x061412);
const CAST_MAX = 3;
const GHOST_MAX = 40;
const PUFFS = 5;
const GATE_LIFE = 3.5;
const RISE = 1.4;
/** 고른 곳 미리보기 반경 (엔진 px) */
const GATE_PX = 160;

interface Ghost { uid: number; i: number; x: number; z: number; top: number; w: number; gone: number }
interface Cast { slot: number; who: MechanicOwner; at: number; x: number; z: number; R: number; ghosts: Ghost[] }

export function makeEchoUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const gateTex = canvasTex(512, (g, c) => {
    // 무덤 문: 바깥 두 겹 고리 + 비석 모양 눈금 열두 개 + 안쪽 룬 고리
    g.strokeStyle = '#fff'; g.fillStyle = '#fff';
    g.lineWidth = 7; g.beginPath(); g.arc(c, c, c * 0.94, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.arc(c, c, c * 0.84, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.save(); g.translate(c + Math.cos(a) * c * 0.89, c + Math.sin(a) * c * 0.89); g.rotate(a + Math.PI / 2);
      g.beginPath(); g.moveTo(-9, 12); g.lineTo(-9, -4); g.arc(0, -4, 9, Math.PI, 0); g.lineTo(9, 12); g.closePath(); g.fill();
      g.restore();
    }
    g.lineWidth = 2.5; g.setLineDash([14, 10]); g.beginPath(); g.arc(c, c, c * 0.66, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    g.globalAlpha = 0.6;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      g.beginPath(); g.moveTo(c + Math.cos(a) * c * 0.7, c + Math.sin(a) * c * 0.7); g.lineTo(c + Math.cos(a) * c * 0.78, c + Math.sin(a) * c * 0.78); g.stroke();
    }
  });
  const holeTex = canvasTex(256, (g, c) => {
    const gr = g.createRadialGradient(c, c, 0, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
  });
  const dot = softDot();
  const band = bandTex();
  const puff = puffTex(3);

  const holes: GroundDecal[] = [], gates: GroundDecal[] = [];
  for (let i = 0; i < CAST_MAX; i++) { holes.push(new GroundDecal(holeTex, HOLE, false, 24, 4)); gates.push(new GroundDecal(gateTex, TEAL.clone().multiplyScalar(1.5), true, 24, 5)); }
  const smoke = new Sprites(CAST_MAX * GHOST_MAX * PUFFS, puff, false, false, 7);
  const beams = new Beams(CAST_MAX * GHOST_MAX * 2, band, true, 7);
  const glows = new Sprites(CAST_MAX * GHOST_MAX * 4, dot, false, true, 8);
  group.add(...holes.map((d) => d.mesh), ...gates.map((d) => d.mesh), smoke.mesh, beams.mesh, glows.mesh);

  const watch = new CastWatch('echo');
  const casts: Cast[] = [];
  const alive = new Map<number, UnitState>();

  const hideSlot = (i: number) => { holes[i].hide(); gates[i].hide(); };

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time;
      watch.poll(state, (who, at) => {
        const ups = state.units.filter((u) => u.echo && u.hp > 0 && u.controller === who && u.spawnedAt === at && u.buffs.some((b) => b.key === 'ult_procession'));
        if (!ups.length) return;
        let x = 0, z = 0;
        for (const u of ups) { x += u.pos.x; z += u.pos.y; }
        x = (x / ups.length) * S; z = (z / ups.length) * S;
        let far = 0;
        for (const u of ups) far = Math.max(far, Math.hypot(u.pos.x * S - x, u.pos.y * S - z));
        if (casts.length >= CAST_MAX) { hideSlot(casts[0].slot); casts.shift(); }
        let slot = 0;
        while (casts.some((k) => k.slot === slot)) slot++;
        casts.push({
          slot, who, at: t, x, z, R: Math.max(GATE_PX * S * 0.7, far + 2.5),
          ghosts: ups.slice(0, GHOST_MAX).map((u, i) => ({ uid: u.uid, i, x: u.pos.x * S, z: u.pos.y * S, top: ctx.topOf(u), w: u.radius * S * 2 + 0.8, gone: -1 })),
        });
        vfx.kick = Math.max(vfx.kick, 0.3);
      });
      if (!casts.length) { if (group.visible) { group.visible = false; for (let i = 0; i < CAST_MAX; i++) hideSlot(i); } return; }
      group.visible = true;
      aliveMap(state, alive, (u) => !!u.echo);
      smoke.begin(ctx.camera); beams.begin(ctx.camera); glows.begin(ctx.camera);
      smoke.opacity = 0.55;
      for (let ci = casts.length - 1; ci >= 0; ci--) {
        const c = casts[ci];
        if (t < c.at) c.at = t;
        const age = t - c.at;
        // 무덤 문
        if (age < GATE_LIFE) {
          const open = 1 - (1 - smooth(age / 0.7)) ** 2;
          const close = smooth((age - (GATE_LIFE - 1)) / 1);
          const pulse = 0.85 + 0.15 * Math.sin(age * 7);
          holes[c.slot].place(c.x, c.z, c.R * 0.8 * open, 0, 0.6 * (1 - close), ctx.ground, 0.18);
          gates[c.slot].place(c.x, c.z, c.R * open, age * 0.35, Math.min(1, (age < 0.5 ? 1.3 : 1) * pulse) * (1 - close), ctx.ground, 0.24);
          // 문 가운데에서 솟는 옅은 빛
          glows.add(c.x, ctx.ground(c.x, c.z) + 1.5, c.z, c.R * 1.2 * open, TEAL, 0.2 * (1 - close));
        } else hideSlot(c.slot);
        let live = 0;
        for (const gh of c.ghosts) {
          const u = alive.get(gh.uid);
          if (u && gh.gone < 0) { gh.x = u.pos.x * S; gh.z = u.pos.y * S; gh.top = ctx.topOf(u); }
          if (!u && gh.gone < 0) gh.gone = t;
          const g = ctx.ground(gh.x, gh.z);
          if (gh.gone >= 0) {
            // 넋이 하늘로: 빛 알갱이가 꼬리를 끌며 오른다
            const a = (t - gh.gone) / 1.8;
            if (a >= 1) continue;
            live++;
            const y0 = g + gh.top * 0.6, rise = 14 * smooth(a) + a * 4;
            const sway = Math.sin(a * 6 + gh.uid) * 0.6;
            beams.add(gh.x, y0 + rise * 0.55, gh.z, gh.x + sway, y0 + rise, gh.z, 0.7 * (1 - a), TEAL, 1.6 * (1 - a));
            glows.add(gh.x + sway, y0 + rise, gh.z, 1.6 * (1 - a * 0.5), TEAL_HOT, 2.4 * (1 - a));
            if (a < 0.3) glows.add(gh.x, y0, gh.z, gh.w * 2.2, TEAL, 1.5 * (1 - a / 0.3));
            for (let j = 0; j < (ctx.heavy ? 3 : 1); j++) {
              const b = Math.min(1, a * (1.2 + j * 0.25));
              glows.add(gh.x + Math.sin(gh.uid + j * 2.1) * (1 + b * 2), y0 + rise * (0.4 + 0.2 * j), gh.z + Math.cos(gh.uid + j * 2.1) * (1 + b * 2), 0.5, TEAL, 1.6 * (1 - b));
            }
            continue;
          }
          live++;
          // 하나씩 땅에서 솟는다
          const a = age - 0.15 - gh.i * 0.1;
          if (a > -0.15 && a < RISE) {
            const k = Math.max(0, a) / RISE;
            const shoot = smooth(Math.max(0, a) / 0.25);
            beams.add(gh.x, g, gh.z, gh.x, g + 9 * shoot * (1 - k * 0.5), gh.z, gh.w * 1.1 * (1 - k), TEAL, 1.4 * (1 - k) * (a < 0 ? 0 : 1));
            beams.add(gh.x, g, gh.z, gh.x, g + 6 * shoot, gh.z, gh.w * 0.35 * (1 - k), TEAL_HOT, 1.8 * (1 - k) * (a < 0 ? 0 : 1));
            glows.add(gh.x, g + 0.3, gh.z, gh.w * (a < 0 ? 1.5 : 2.6) * (1 - k * 0.6), TEAL, 0.9 * (1 - k));
            const np = ctx.heavy ? PUFFS : 3;
            for (let j = 0; j < np; j++) {
              const p = (Math.max(0, a) - j * 0.07) / (RISE - j * 0.07);
              if (p <= 0 || p >= 1) continue;
              const y = g + 0.6 + p * (5 + j * 1.2);
              const sx = (hash(gh.uid, j) - 0.5) * 0.8 * p * 3, sz = (hash(j, gh.uid) - 0.5) * 0.8 * p * 3;
              smoke.add(gh.x + sx, y, gh.z + sz, gh.w * (0.9 + p * 2.2) * Math.min(1, (1 - p) * 4, p * 8), ASH, 1, hash(gh.uid, j + 7) * 6.28 + p, 1.2 - p * 0.3);
            }
          }
          // 발밑 넋불 하나 맴돌기
          const on = smooth((age - 0.4 - gh.i * 0.1) / 0.6);
          if (on > 0 && u) {
            const left = (u.expireAt ?? t + 99) - t;
            const fade = left < 3 ? 0.4 + 0.6 * Math.abs(Math.cos(t * 8)) : 1;
            const ang = t * 2.2 + gh.uid;
            const r = gh.w * 0.75;
            glows.add(gh.x + Math.cos(ang) * r, g + 0.5 + 0.25 * Math.sin(t * 3 + gh.uid), gh.z + Math.sin(ang) * r, 0.7, TEAL_HOT, 1.4 * on * fade);
          }
        }
        if (!live && age > GATE_LIFE) { hideSlot(c.slot); casts.splice(ci, 1); }
      }
      smoke.end(); beams.end(); glows.end();
    },
    dispose(): void {
      for (const sp of [smoke, glows]) sp.dispose();
      beams.dispose();
      for (const d of [...holes, ...gates]) d.dispose();
      disposeTex(gateTex, holeTex, dot, band, puff);
    },
  };
  return vfx;
}
