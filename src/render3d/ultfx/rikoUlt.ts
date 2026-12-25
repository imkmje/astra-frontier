/**
 * 리코 「패 돌리기」 · 주사위 폭탄 · 판돈 걸기 · 당첨 · 궁극기 「올인」 입체 연출 (그림만, 5.101)
 * 읽는 값: state.cardFx (편 패·깨진 판·주사위·판돈·당첨 자리), 유닛의 wager(판돈이 걸린 적).
 *
 *  · 패 펴기   : 내 병력 한가운데 위로 편 패가 부채꼴로 떠올랐다가 빛 알갱이로 흩어진다. 장수가 많을수록 크게 편다.
 *  · 밑장 빼기 : 뽑은 패가 한 장씩 빙글 돌며 튀어 올라 앞면을 보이고 멈춘다.
 *  · 판 깨짐   : 같은 부채꼴이 붉게 갈라져 떨어진다.
 *  · 주사위    : 눈이 새겨진 진짜 주사위가 구르며 떨어진다. 멈추면 나온 눈이 위를 본다.
 *  · 판돈      : 바닥에 금빛 고리, 걸린 적의 머리 위에 도는 금화.
 *  · 당첨      : 전차 위로 금화가 튄다.
 */
import * as THREE from 'three';
import type { BattleState, CardKind } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Sprites, canvasTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { thinRing } from './fKit';

const GOLD = new THREE.Color(0xffcf5a);
const GOLD_HOT = new THREE.Color(1.9, 1.45, 0.6);
const RED = new THREE.Color(0xff5a48);
const WHITE = new THREE.Color(1, 1, 1);
const TINT: Record<CardKind, string> = { sword: '#d9503f', shield: '#4f8fe0', boot: '#d9a92e', heart: '#46b566', coin: '#e08a2a', bomb: '#9a60dd' };
const HOT: Record<CardKind, THREE.Color> = Object.fromEntries(Object.entries(TINT).map(([k, v]) => [k, new THREE.Color(v).multiplyScalar(1.6)])) as Record<CardKind, THREE.Color>;
const KINDS = Object.keys(TINT) as CardKind[];
/** CardGlyph 와 같은 그림 (12 × 12) */
const PATH: Record<CardKind, string> = {
  sword: 'M9 1h2l1 1-5 7 1 1-1 1-1-1-2 2-1-1 2-2-1-1 1-1 1 1z', shield: 'M6 1l5 1.6V6c0 3-2.2 4.8-5 6-2.8-1.2-5-3-5-6V2.6z',
  boot: 'M3 1h4v5.2l3.6 1.6c.6.3.9.8.9 1.4V11H3z', heart: 'M6 11.4L1.6 6.8a2.7 2.7 0 0 1 3.8-3.8L6 3.7l.6-.7a2.7 2.7 0 0 1 3.8 3.8z',
  coin: 'M6 1.2a4.8 4.8 0 1 0 0 9.6 4.8 4.8 0 0 0 0-9.6zM5 3.8h2v4.4H5z', bomb: 'M7.4 3.4l1.2-1.2 1.1 1.1-1.2 1.2A4.2 4.2 0 1 1 7.4 3.4zM9.6 1.6l1.6-1 .4.6-1.4 1.2z',
};
/** 눈의 자리 (-1~1) */
const PIPS: Array<Array<[number, number]>> = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];
/** 상자 면 순서(+x -x +y -y +z -z)에 새긴 눈. 마주 보는 면의 합은 7 */
const FACE = [2, 5, 1, 6, 3, 4];
const NORMAL = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)];
const UP = new THREE.Vector3(0, 1, 0);
const REST = FACE.map((_, i) => new THREE.Quaternion().setFromUnitVectors(NORMAL[FACE.indexOf(i + 1)], UP));
const DICE = 16;
/** 멈춘 주사위가 보이는 시간 */
const LIE = 1.0;
const SHOW = 1.5;

export function makeRikoUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const ring = thinRing(0.07), dot = softDot();
  const cardTex = KINDS.map((k) => canvasTex(128, (g, c) => {
    const w = c * 1.2, h = c * 1.8, x = c - w / 2, y = c - h / 2;
    g.fillStyle = '#2a1c14'; g.beginPath(); g.roundRect(x, y, w, h, 12); g.fill();
    g.fillStyle = '#efe3c6'; g.beginPath(); g.roundRect(x + 5, y + 5, w - 10, h - 10, 8); g.fill();
    g.strokeStyle = '#b98a3a'; g.lineWidth = 3; g.strokeRect(x + 12, y + 12, w - 24, h - 24);
    g.save(); g.translate(c - c * 0.42, c - c * 0.43); g.scale(c * 0.07, c * 0.07); g.fillStyle = TINT[k]; g.fill(new Path2D(PATH[k]), 'evenodd'); g.restore();
  }));
  const coinTex = canvasTex(64, (g, c) => {
    g.fillStyle = '#ffd873'; g.beginPath(); g.arc(c, c, c * 0.86, 0, 7); g.fill();
    g.strokeStyle = '#9a6a1c'; g.lineWidth = c * 0.12; g.beginPath(); g.arc(c, c, c * 0.68, 0, 7); g.stroke();
    g.fillStyle = '#9a6a1c'; g.fillRect(c * 0.88, c * 0.58, c * 0.24, c * 0.84);
  });
  const faceTex = FACE.map((n) => canvasTex(128, (g, c) => {
    g.fillStyle = '#d9cba8'; g.fillRect(0, 0, c * 2, c * 2);
    g.strokeStyle = '#6e4630'; g.lineWidth = 12; g.strokeRect(0, 0, c * 2, c * 2);
    for (const [px, py] of PIPS[n]) { g.fillStyle = n === 1 || n === 6 ? '#b3261a' : '#2a1c14'; g.beginPath(); g.arc(c + px * c * 0.5, c + py * c * 0.5, c * (n === 1 ? 0.26 : 0.17), 0, 7); g.fill(); }
  }));
  const dieGeo = new THREE.BoxGeometry(1, 1, 1);
  const dieMat = faceTex.map((map) => new THREE.MeshStandardMaterial({ map, roughness: 0.55, metalness: 0.1, emissive: 0x3a2a10, emissiveIntensity: 0.5 }));
  const dice = Array.from({ length: DICE }, () => { const d = new THREE.Mesh(dieGeo, dieMat); d.castShadow = true; d.visible = false; group.add(d); return d; });

  const rings = new Sprites(64, ring, true, true, 6);
  const glows = new Sprites(96, dot, false, true, 8);
  const cards = cardTex.map((t, i) => new Sprites(12, t, false, false, 10 + i));
  const coins = new Sprites(96, coinTex, false, false, 9);
  const sparks = new Sparks(400, dot, true);
  group.add(rings.mesh, glows.mesh, coins.mesh, sparks.mesh, ...cards.map((c) => c.mesh));

  const clock = new Clock();
  const burst = new Set<string>();
  const right = new THREE.Vector3(), spin = new THREE.Quaternion(), axis = new THREE.Vector3();
  let wagerTill = -1;

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time, dt = clock.step(t), list = state.cardFx;
      if (list) for (const f of list) if (f.kind === 'wager') wagerTill = Math.max(wagerTill, f.at + 30);
      if (t < wagerTill - 60) wagerTill = -1; // 새 전투
      if (!list?.length && t > wagerTill && sparks.live === 0) { if (group.visible) group.visible = false; return; }
      group.visible = true;
      rings.begin(ctx.camera); glows.begin(ctx.camera); coins.begin(ctx.camera); for (const c of cards) c.begin(ctx.camera);
      right.setFromMatrixColumn(ctx.camera.matrixWorld, 0);
      let nd = 0;
      const once = (key: string): boolean => { if (burst.has(key)) return false; burst.add(key); return true; };
      const spray = (x: number, y: number, z: number, n: number, c: THREE.Color, sp: number, up: number, size = 0.4): void => {
        const cnt = Math.ceil(n * (ctx.heavy ? 1 : 0.5));
        for (let j = 0; j < cnt; j++) { const a = hash(j, x + z) * Math.PI * 2, q = sp * (0.5 + hash(z, j)); sparks.emit(x, y, z, Math.cos(a) * q, up * (0.5 + hash(j, 5)), Math.sin(a) * q, size, 0.5, c, 1, 10, 0.6, 0.8); }
      };

      if (list) for (const f of list) {
        const age = t - f.at;
        if (age < 0) continue;
        const x = f.x * S, z = f.y * S, g = ctx.ground(x, z), R = f.r * S;
        const key = `${f.kind}:${f.at}:${f.x | 0}:${f.y | 0}`;
        if (f.kind === 'play' || f.kind === 'bust') {
          if (age > SHOW) continue;
          const bad = f.kind === 'bust', hand = f.cards ?? [], n = hand.length, k = 1 - age / SHOW;
          const rise = smooth(age / 0.28), out = bad ? Math.max(0, age - 0.45) : 0;
          const size = 3.4 + Math.min(3, n * 0.35);
          hand.forEach((c, i) => {
            const q = n > 1 ? (i / (n - 1) - 0.5) : 0;
            const wide = Math.min(1.5, 0.28 * n) * rise, a = q * wide * 2, arc = 4.6 + n * 0.45;
            const px = Math.sin(a) * arc + (bad ? q * out * 9 : 0), py = 3.4 + Math.cos(a) * arc - (1 - rise) * 3 - (bad ? out * out * 9 : 0) + (bad ? 0 : Math.max(0, age - 1) * 3);
            const sz = size * (0.5 + 0.5 * rise) * (bad ? 1 : 1 - 0.75 * smooth((age - 1.05) / 0.45));
            cards[KINDS.indexOf(c)].add(x + right.x * px, g + py, z + right.z * px, sz, bad ? RED : WHITE, bad ? k * 1.4 : Math.min(1, k * 4), -a + (bad ? q * out * 5 : 0));
            if (!bad) glows.add(x + right.x * px, g + py, z + right.z * px, sz * 1.7, HOT[c], 0.35 * k);
            if (!bad && age > 1.05 && once(`${key}:${i}`)) spray(x + right.x * px, g + py, z + right.z * px, 7, HOT[c], 3, 2);
          });
          const col = bad ? RED : GOLD;
          rings.add(x, g + 0.13, z, R * 2 * (0.25 + 0.75 * smooth(age / 0.6)), col, 1.1 * k, 0);
          if (!bad && n >= 4) rings.add(x, g + 0.15, z, R * 1.4 * smooth(age / 0.5), GOLD_HOT, 0.9 * k, 0);
          if (once(key)) { spray(x, g + 1, z, 4 + n * 3, bad ? RED : GOLD_HOT, 5, 5); if (!bad && n >= 5) vfx.kick = Math.max(vfx.kick, 0.03); }
        } else if (f.kind === 'slip') {
          if (age > SHOW) continue;
          const got = f.cards ?? [], k = 1 - age / SHOW;
          rings.add(x, g + 0.13, z, R * 2 * (0.3 + 0.7 * smooth(age / 0.5)), GOLD, 1.1 * k, 0);
          if (once(key)) spray(x, g + 1.5, z, 10, GOLD_HOT, 4, 6);
          got.forEach((c, i) => {
            const a = age - i * 0.16;
            if (a < 0) return;
            const up = smooth(a / 0.4), px = (i - (got.length - 1) / 2) * 4.4 * up, py = 1.2 + 5.2 * up + Math.sin(a * 4 + i) * 0.12;
            const sz = 5 * (0.35 + 0.65 * up) * (1 - 0.8 * smooth((age - 1.15) / 0.35)), turn = (1 - up) * 9;
            cards[KINDS.indexOf(c)].add(x + right.x * px, g + py, z + right.z * px, sz, WHITE, Math.min(1, k * 5), turn + (i ? -0.12 : 0.12));
            glows.add(x + right.x * px, g + py, z + right.z * px, sz * 1.8, HOT[c], 0.5 * k);
            if (a > 0.4 && once(`${key}:${i}`)) spray(x + right.x * px, g + py, z + right.z * px, 8, HOT[c], 4, 3);
          });
        } else if (f.kind === 'die' || f.kind === 'bigDie') {
          const land = f.land ?? 0.6, big = f.kind === 'bigDie';
          if (age > land + LIE) continue;
          const fall = Math.min(1, age / land), size = big ? Math.max(3.6, R * 0.42) : Math.max(1.5, R * 0.24);
          // 떨어질 자리를 미리 보인다
          rings.add(x, g + 0.12, z, R * 2, GOLD, (big ? 0.7 : 0.45) * (0.4 + 0.6 * fall) * (age < land ? 1 : Math.max(0, 1 - (age - land) / 0.25)), 0);
          if (nd < DICE) {
            const d = dice[nd++], n = Math.max(1, Math.min(6, f.n ?? 1));
            const after = Math.max(0, age - land), hop = after < 0.26 ? Math.sin((after / 0.26) * Math.PI) * size * 0.28 : 0;
            const h = big ? 26 : 13, side = (1 - fall) * (big ? 7 : 11);
            d.position.set(x - right.x * side, g + size * 0.5 + (1 - fall * fall) * h + hop, z - right.z * side);
            axis.set(0.6 + hash(f.at, 1), 0.3, 0.8 - hash(f.at, 2)).normalize();
            spin.setFromAxisAngle(axis, (1 - fall) * (big ? 9 : 13));
            d.quaternion.copy(spin).multiply(REST[n - 1]);
            const gone = smooth((after - LIE + 0.25) / 0.25);
            d.scale.setScalar(size * Math.max(0.01, 1 - gone)); d.visible = true;
          }
          if (age >= land && once(key)) {
            spray(x, g + 0.6, z, big ? 26 : 12, GOLD_HOT, big ? 9 : 6, big ? 8 : 5, big ? 0.55 : 0.4);
            vfx.kick = Math.max(vfx.kick, big ? 0.05 + 0.01 * (f.n ?? 1) : 0.025);
          }
          const hit = age - land;
          if (hit >= 0 && hit < 0.4) { glows.add(x, g + 1, z, R * 2, GOLD_HOT, 1.1 * (1 - hit / 0.4)); rings.add(x, g + 0.16, z, R * 2.2 * smooth(hit / 0.4), GOLD_HOT, 1.3 * (1 - hit / 0.4), 0); }
        } else if (f.kind === 'wager') {
          if (age > SHOW) continue;
          const k = 1 - age / SHOW;
          rings.add(x, g + 0.12, z, R * 2 * (0.6 + 0.4 * smooth(age / 0.35)), GOLD, 1.3 * k, 0);
          rings.add(x, g + 0.14, z, R * 1.5 * (0.6 + 0.4 * smooth(age / 0.5)), GOLD, 0.6 * k, 0);
          for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + age * 0.8, q = Math.min(1, age / 0.35); coins.add(x + Math.cos(a) * R * q, g + 0.7 + Math.sin(q * Math.PI) * 3, z + Math.sin(a) * R * q, 1.1, WHITE, Math.min(1, k * 3), age * 5 + i); }
        } else if (f.kind === 'jackpot') {
          if (age > 1.1) continue;
          const k = 1 - age / 1.1;
          for (let i = 0; i < 9; i++) { const a = hash(i, f.at) * Math.PI * 2, q = (1.5 + hash(f.at, i) * 3) * age; coins.add(x + Math.cos(a) * q, g + 2.6 + (7 + 4 * hash(i, 3)) * age - 13 * age * age, z + Math.sin(a) * q, 0.85, WHITE, Math.min(1, k * 3), age * 9 + i); }
          glows.add(x, g + 2.6, z, 5, GOLD_HOT, 0.9 * k);
        }
      }
      for (let i = nd; i < DICE; i++) dice[i].visible = false;
      if (burst.size > 256) burst.clear();

      // 판돈이 걸린 적: 머리 위에 금화 (좌우로 납작해졌다 펴지는 대신 천천히 오르내린다)
      if (t <= wagerTill) for (const u of state.units) {
        if (!u.wager || t > u.wager.until || u.hp <= 0) continue;
        const x = u.pos.x * S, z = u.pos.y * S, g = ctx.ground(x, z), top = u.radius * S * 2.1 + 1.6 + Math.sin(t * 3 + u.uid) * 0.18;
        coins.add(x, g + top, z, 1.15, WHITE, Math.min(1, (u.wager.until - t) * 2), Math.sin(t * 2 + u.uid) * 0.3);
        glows.add(x, g + top, z, 2.2, GOLD, 0.3);
      }

      rings.end(); glows.end(); coins.end(); for (const c of cards) c.end();
      sparks.tick(dt, ctx.camera);
    },
    dispose(): void {
      for (const sp of [rings, glows, coins, ...cards]) sp.dispose();
      sparks.dispose(); dieGeo.dispose(); for (const m of dieMat) m.dispose();
      disposeTex(ring, dot, coinTex, ...cardTex, ...faceTex);
    },
  };
  return vfx;
}
