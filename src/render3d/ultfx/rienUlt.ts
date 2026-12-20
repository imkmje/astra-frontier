/**
 * 리엔 궁극기 「천의 잔상」 입체 연출 (그림만)
 * 읽는 값: state.ult[쪽] {commanderId:'rien', lastAt}, 그 순간 생긴 분신(echo · spawnedAt === lastAt · controller === 쪽),
 *          분신이 떨어져 나온 본체(같은 병종·같은 주인·분신 아닌 것 가운데 가장 가까운 것), 분신 expireAt.
 *
 *  · 여는 순간 : 내 병력마다 몸에서 보랏빛 잔상이 '벗겨져' 나온다 — 본체 자리에 작은 고리가 일고,
 *               보랏빛 윤곽이 빛 꼬리를 끌며 분신 자리로 미끄러진 뒤 그 자리에서 번쩍인다 (병력마다 조금씩 늦게).
 *  · 내내     : 분신 발밑에 옅은 보랏빛 고리 (본체와 가려 보이게). 3초 아래로 남으면 깜빡인다.
 *               분신 몸빛은 units3d 의 echoTint 가 이미 그린다 — 여기서는 몸을 다시 그리지 않는다.
 *  · 끝       : 분신이 사라지는 자리에서 보랏빛 조각이 흩어져 날아오른다 (쓰러져도 같다).
 */
import * as THREE from 'three';
import type { BattleState, MechanicOwner, UnitState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, Sprites, bandTex, canvasTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { CastWatch, aliveMap, thinRing } from './fKit';

const VIOLET = new THREE.Color(0xb9a6ff);
const LILAC = new THREE.Color(0xe4dbff);
const DEEP = new THREE.Color(0x7a5cff);
const P_VIOLET = new THREE.Color(0.75, 0.42, 1.9);
const P_LILAC = new THREE.Color(1.3, 1.1, 1.9);
const SHADE = new THREE.Color(0x5a2fd0);
const MAX = 64;
const PEEL = 0.5;
const STAGGER = 0.5;

interface Clone {
  uid: number; who: MechanicOwner; born: number; delay: number;
  sx: number; sz: number; x: number; z: number; top: number; w: number;
  gone: number;
}

export function makeRienUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const dot = softDot();
  const band = bandTex();
  const ring = thinRing(0.1);
  const bodyTex = canvasTex(128, (g, c) => {
    // 서 있는 사람 꼴의 흐린 윤곽 (머리 + 몸통), 가장자리가 빛난다
    g.filter = 'blur(3px)';
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.beginPath(); g.ellipse(c, c * 1.15, c * 0.42, c * 0.75, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(c, c * 0.38, c * 0.24, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,1)'; g.lineWidth = 6;
    g.beginPath(); g.ellipse(c, c * 1.15, c * 0.42, c * 0.75, 0, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(c, c * 0.38, c * 0.24, 0, Math.PI * 2); g.stroke();
  });
  const shardTex = canvasTex(32, (g, c) => {
    g.fillStyle = '#fff';
    g.beginPath(); g.moveTo(c, 0); g.lineTo(c * 1.45, c); g.lineTo(c, c * 2); g.lineTo(c * 0.55, c); g.closePath(); g.fill();
  });

  const bodies = new Sprites(MAX * 2, bodyTex, false, true, 8);
  // 밝은 바닥(눈밭)에서도 보이게 짙은 보랏빛 윤곽을 보통 섞기로 한 겹 더 깐다
  const shades = new Sprites(MAX, bodyTex, false, false, 7);
  shades.opacity = 0.5;
  const trails = new Beams(MAX * 2, band, true, 7);
  const rings = new Sprites(MAX * 3, ring, true, true, 5, true);
  const glows = new Sprites(MAX * 2, dot, false, true, 8);
  // 조각은 보통 섞기 (눈밭에서도 보랏빛이 남는다)
  const shards = new Sparks(MAX * 12, shardTex, false);
  group.add(rings.mesh, trails.mesh, shades.mesh, bodies.mesh, glows.mesh, shards.mesh);

  const watch = new CastWatch('rien');
  const clones: Clone[] = [];
  const alive = new Map<number, UnitState>();
  const clock = new Clock();
  const tmp = new THREE.Color();

  const burst = (c: Clone, y: number, heavy: boolean): void => {
    const n = heavy ? 12 : 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + hash(c.uid, i) * 0.8;
      const sp = 2.5 + hash(i, c.uid) * 3;
      shards.emit(c.x + Math.cos(a) * c.w * 0.3, y + c.top * (0.2 + 0.6 * hash(c.uid, i + 9)), c.z + Math.sin(a) * c.w * 0.3,
        Math.cos(a) * sp, 2 + hash(i, 3) * 4, Math.sin(a) * sp, 0.7 + hash(i, c.uid + 1) * 0.5, 0.35 + hash(i, 5) * 0.3,
        i % 3 ? P_VIOLET : P_LILAC, 1, -1.5, 1.5, 0.6);
    }
  };

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time;
      watch.poll(state, (who, at) => {
        const fresh = state.units.filter((u) => u.echo && u.hp > 0 && u.controller === who && u.spawnedAt === at);
        let i = 0;
        for (const u of fresh) {
          if (clones.length >= MAX) clones.shift();
          // 떨어져 나온 본체: 같은 병종 · 같은 주인 · 분신 아닌 것 가운데 가장 가까운 것
          let src: UnitState | undefined, best = Infinity;
          for (const o of state.units) {
            if (o.echo || o.hp <= 0 || o.controller !== who || o.defId !== u.defId) continue;
            const d = (o.pos.x - u.pos.x) ** 2 + (o.pos.y - u.pos.y) ** 2;
            if (d < best) { best = d; src = o; }
          }
          const sx = (src ?? u).pos.x * S, sz = (src ?? u).pos.y * S;
          clones.push({
            uid: u.uid, who, born: t, delay: 0.1 + (fresh.length > 1 ? (i / (fresh.length - 1)) * STAGGER : 0),
            sx: src ? sx : sx - 1, sz, x: u.pos.x * S, z: u.pos.y * S, top: ctx.topOf(u), w: u.radius * S * 2 + 0.8, gone: -1,
          });
          i++;
        }
        if (fresh.length) vfx.kick = Math.max(vfx.kick, 0.2);
      });
      const dt = clock.step(t);
      if (!clones.length && shards.live === 0) { if (group.visible) group.visible = false; return; }
      group.visible = true;
      aliveMap(state, alive, (u) => !!u.echo);
      bodies.begin(ctx.camera); shades.begin(ctx.camera); trails.begin(ctx.camera); rings.begin(ctx.camera); glows.begin(ctx.camera);
      for (let i = clones.length - 1; i >= 0; i--) {
        const c = clones[i];
        if (t < c.born) c.born = t;   // 전투 시간이 되감기면 그때부터
        const u = alive.get(c.uid);
        if (u && c.gone < 0) { c.x = u.pos.x * S; c.z = u.pos.y * S; c.top = ctx.topOf(u); }
        const g = ctx.ground(c.x, c.z);
        if (!u && c.gone < 0) { c.gone = t; burst(c, g, ctx.heavy); }
        if (c.gone >= 0) {
          // 흩어지는 자리: 바닥 고리 한 번 퍼지고 끝
          const a = (t - c.gone) / 0.6;
          if (a >= 1) { clones.splice(i, 1); continue; }
          rings.add(c.x, g + 0.12, c.z, c.w * (1.2 + 2.2 * smooth(a)), VIOLET, 1.6 * (1 - a), 0);
          glows.add(c.x, g + c.top * 0.5, c.z, c.w * 2.2 * (1 - a * 0.5), LILAC, 1.4 * (1 - a) * (1 - a));
          continue;
        }
        const a = t - c.born - c.delay;
        if (a < 0) {
          // 본체 몸에 잔상이 막 차오르는 빛
          glows.add(c.sx, ctx.ground(c.sx, c.sz) + c.top * 0.5, c.sz, c.w * 1.6, VIOLET, 0.8 * smooth(1 + a / Math.max(0.1, c.delay)));
          continue;
        }
        if (a < PEEL) {
          const k = smooth(a / PEEL);
          const gs = ctx.ground(c.sx, c.sz);
          const px = c.sx + (c.x - c.sx) * k, pz = c.sz + (c.z - c.sz) * k, py = gs + (g - gs) * k;
          const h = c.top * 1.1 + 0.4;
          // 벗겨지는 윤곽 (두 겹: 바깥은 흐리게 크게)
          bodies.add(px, py + h * 0.5, pz, h * 0.62, VIOLET, 1.5 * (1 - 0.4 * k), 0, 1.6);
          bodies.add(px, py + h * 0.5, pz, h * 0.8, DEEP, 0.7 * (1 - k), 0, 1.5);
          shades.add(px, py + h * 0.5, pz, h * 0.6 * (1 - 0.5 * k), SHADE, 1, 0, 1.6);
          // 빛 꼬리: 본체에서 윤곽까지
          const tx = c.sx + (c.x - c.sx) * Math.max(0, k - 0.6), tz = c.sz + (c.z - c.sz) * Math.max(0, k - 0.6);
          trails.add(tx, py + h * 0.45, tz, px, py + h * 0.45, pz, h * 0.5, VIOLET, 1.2 * (1 - k * 0.7));
          // 본체 자리: 벗겨지는 고리
          rings.add(c.sx, gs + 0.12, c.sz, c.w * (1 + 1.6 * k), LILAC, 1.4 * (1 - k), 0);
        }
        if (a > PEEL * 0.8 && a < PEEL + 0.5) {
          // 도착 섬광
          const k = (a - PEEL * 0.8) / 0.6;
          glows.add(c.x, g + c.top * 0.55, c.z, c.w * (1.5 + 2 * k), LILAC, 2 * (1 - k));
          rings.add(c.x, g + 0.12, c.z, c.w * (1.2 + 2.4 * smooth(k)), VIOLET, 1.8 * (1 - k), 0);
        }
        // 내내: 옅은 발밑 고리 (남은 3초는 깜빡)
        if (a > PEEL) {
          const left = u?.expireAt !== undefined ? u.expireAt - t : 99;
          const blink = left < 3 ? 0.35 + 0.65 * Math.abs(Math.cos(t * (6 + (3 - Math.max(0, left)) * 3))) : 1;
          const on = smooth((a - PEEL) / 0.4);
          rings.add(c.x, g + 0.1, c.z, c.w * 1.5, tmp.copy(VIOLET), 0.55 * on * blink, t * 0.5 + c.uid);
        }
      }
      bodies.end(); shades.end(); trails.end(); rings.end(); glows.end();
      shards.tick(dt, ctx.camera);
    },
    dispose(): void {
      for (const sp of [bodies, shades, rings, glows]) sp.dispose();
      trails.dispose(); shards.dispose();
      disposeTex(dot, band, ring, bodyTex, shardTex);
    },
  };
  return vfx;
}
