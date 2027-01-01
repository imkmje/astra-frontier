import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { Actor, SWING, type Act } from '../src/arena/hero/actor';
import { hew } from '../src/arena/hero/hew';
import { DESIGNS } from '../src/arena/hero/index';
import { reshape } from '../src/arena/hero/physique';
import { figureOf, readRig } from '../src/arena/hero/rig';
import { HEROES } from '../src/arena/heroes';
import '../src/arena/born';
import { unitById } from '../src/data/roster';

const b = readFileSync('public/assets3d/arena/rig.bin'), R = readRig(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
const blank = (): THREE.BufferGeometry => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 0, 0.1, 1, 0, 0, 1.1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4)); g.setIndex([0, 1, 2]); return g; };
const HZ = 120, LIMBS = ['hand_r', 'hand_l', 'foot_r', 'foot_l'];
type Seen = { s: number; at: Record<string, THREE.Vector3> };
/** 평타를 차례로 한 번씩 치게 하고, 친 뒤 0.45초 동안 무기 끝과 손발의 자리를 적는다 (앞은 +x) */
const strikes = (key: string): Seen[][] => {
  const H = HEROES[key as keyof typeof HEROES], D = DESIGNS[H.unitId]!, M = D.moves, B = reshape(R, D.frame, D.shape!, figureOf(R, D.frame), blank(), M), a = new Actor(R, { ...B, habit: D.habit, stand: D.stand, mats: () => [new THREE.MeshBasicMaterial()], tris: 1 }, M);
  const place = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, tall: B.top }, u = { uid: 1, cooldown: 9, recoil: 0, targetUid: null as number | null, cast: null, hp: 1, hitFlash: 0, slowUntil: 0, swingAt: 0, stats: { maxHp: 1, attackCooldown: H.atkCd } }; let t = 100;
  const step = (): void => { t += 1 / HZ; u.recoil = Math.max(0, u.recoil - 4 / HZ); u.cooldown = Math.max(0, u.cooldown - 1 / HZ); a.update(u as never, place, t, t); a.doll.root.updateMatrixWorld(true); };
  for (let i = 0; i < 120; i++) step(); u.targetUid = 2; u.cooldown = 0.4; for (let i = 0; i < 48; i++) step();
  const out = M.attacks.map(() => { u.cooldown = H.atkCd; u.recoil = 1; u.swingAt = t; const seen: Seen[] = []; for (let i = 1; i <= Math.round(H.atkCd * HZ); i++) { step(); if (i > 0.45 * HZ) continue; const at: Seen['at'] = {}; M.blade?.forEach((w, q) => { at[`w${q}`] = new THREE.Vector3(...w.b).applyMatrix4(a.bindTo(w.bone)); }); for (const n of LIMBS) at[n] = new THREE.Vector3().setFromMatrixPosition(a.doll.bones.find((o) => o.name === n)!.matrixWorld); seen.push({ s: i / HZ, at }); } return seen; });
  a.dispose(); return out;
};
const melee = Object.keys(HEROES).filter((k) => { const p = unitById.get(HEROES[k as keyof typeof HEROES].unitId)!.projectile; return !!p.cleave || (p.speed <= 0 && p.style !== 'beam'); });

it('근접 평타는 피해가 들어가는 순간 무기나 손발이 앞을 지난다', () => {
  expect(melee.length).toBeGreaterThan(10); const off: string[] = [];
  for (const key of melee) strikes(key).forEach((seen, k) => {
    const names = Object.keys(seen[0].at), far = Math.max(...names.map((n) => Math.max(...seen.map((z) => z.at[n].x))));
    const near = seen.filter((z) => z.s > SWING - 0.045 && z.s < SWING + 0.025);
    const ok = near.some((z) => names.some((n) => { const p = z.at[n]; return p.x >= 0.7 * far && Math.abs(Math.atan2(-p.z, p.x)) < 0.61; }));
    if (!ok) off.push(`${key} ${k}`);
  });
  expect(off).toEqual([]);
}, 60000);

it('머리 위에서 내려치는 동작은 위에서 아래로 떨어진다', () => {
  const keys = hew(0, 0.17, 0.3, 0.46); expect(keys.filter((k) => Math.abs(k[0] - 0.2) < 1e-4).map((k) => k[2])).toEqual([0.97, 0]);
  const off: string[] = [];
  for (const [key, id] of [['fornax', 0], ['loco', 1], ['grida', 0], ['hagen', 2], ['viator', 1]] as const) {
    // 평타는 한 바퀴를 돌므로 무기 끝이 가장 높은 데서 닿는 높이까지 가장 많이 떨어지는 평타가 내려치기다
    const drop = Math.max(...strikes(key).map((seen) => { const at = seen.filter((z) => z.s <= 0.225), top = Math.max(...at.map((z) => z.at.w0.y)), end = at.at(-1)!.at.w0.y; return top - end; }));
    if (drop < 0.5) off.push(`${key} ${id} ${drop.toFixed(2)}`);
  }
  expect(off).toEqual([]);
}, 60000);

it('동작 자료를 짧은 틈에 크게 건너뛰거나 되감지 않는다', () => {
  // 같은 자료의 두 열쇠 사이가 한 장면(1/30초)보다 짧은데 0.3초 넘게 떨어져 있으면, 그 틈에 걸린 장면만 엉뚱한 자세로 튄다. 이을 때는 SNAP 만 벌린다
  const off: string[] = [], look = (who: string, act: Act): void => act.keys.forEach((k, i) => { const n = act.keys[i + 1]; if (n && n[1] === k[1] && n[0] - k[0] > 1e-4 && n[0] - k[0] < 1 / 30 && Math.abs(n[2] - k[2]) > 0.3) off.push(`${who} ${k[0]}`); });
  for (const H of Object.values(HEROES)) { const M = DESIGNS[H.unitId]!.moves; M.attacks.forEach((a, i) => look(`${H.key} 평타${i}`, a)); for (const [n, a] of Object.entries(M.casts)) look(`${H.key} ${n}`, a); if (M.death) look(`${H.key} 쓰러짐`, M.death); }
  expect(off).toEqual([]);
});
