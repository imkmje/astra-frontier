import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { Actor } from '../src/arena/hero/actor';
import { DESIGNS } from '../src/arena/hero/index';
import { reshape } from '../src/arena/hero/physique';
import { figureOf, readRig } from '../src/arena/hero/rig';
import { HEROES } from '../src/arena/heroes';
import '../src/arena/born';
import { unitById } from '../src/data/roster';

const b = readFileSync('public/assets3d/arena/rig.bin'), R = readRig(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
const blank = (): THREE.BufferGeometry => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 0, 0.1, 1, 0, 0, 1.1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Array(12).fill(0), 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4)); return g; };
const HZ = 60;
const stage = (key: string) => {
  const H = HEROES[key as keyof typeof HEROES], D = DESIGNS[H.unitId]!, M = D.moves, B = reshape(R, D.frame, D.shape!, figureOf(R, D.frame), blank(), M), a = new Actor(R, { ...B, habit: D.habit, stand: D.stand, mats: () => [new THREE.MeshBasicMaterial()], tris: 1 }, M);
  const place = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, tall: B.top }, u = { uid: 1, cooldown: 9, recoil: 0, targetUid: null as number | null, cast: null, hp: 1, hitFlash: 0, slowUntil: 0, swingAt: 0, stats: { maxHp: 1, attackCooldown: H.atkCd } }; const S = { t: 100, pace: 0 };
  const step = (): void => { S.t += 1 / HZ; place.x += S.pace / HZ; u.recoil = Math.max(0, u.recoil - 4 / HZ); u.cooldown = Math.max(0, u.cooldown - 1 / HZ); a.update(u as never, place, S.t, S.t); a.doll.root.updateMatrixWorld(true); };
  const strike = (): void => { u.targetUid = 2; u.cooldown = H.atkCd; u.recoil = 1; if (melee(key)) u.swingAt = S.t; };
  const at = (n: string) => new THREE.Vector3().setFromMatrixPosition(a.doll.root.getObjectByName(n)!.matrixWorld);
  for (let i = 0; i < HZ; i++) step(); return { H, M, a, u, S, place, step, strike, at, tall: B.top };
};
const melee = (k: string) => { const p = unitById.get(HEROES[k as keyof typeof HEROES].unitId)!.projectile; return !!p.cleave || (p.speed <= 0 && p.style !== 'beam'); }, keys = Object.keys(HEROES);

it('원거리 평타는 쏘는 순간 탄이 나가는 자리가 몸 앞에 있다', () => {
  const off: string[] = []; let n = 0;
  for (const key of keys.filter((k) => !melee(k))) {
    const Z = stage(key), r = Z.a.doll.root, N = Z.M.attacks.length, W = (o: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).sub(r.position);
    for (let k = 0; k < N * 2; k++) { Z.strike(); Z.step(); if (k >= N) { n++; const d = r.userData, one = (d.muzzle ?? d.from ?? d.tip) as THREE.Object3D | undefined, l = one ? [W(one)] : [W(r.getObjectByName('hand_r')!), W(r.getObjectByName('hand_l')!)], p = l.sort((x, y) => Math.hypot(y.x, y.z) - Math.hypot(x.x, x.z))[0]; if (p.x < 0.05 * Z.tall) off.push(`${key} ${k - N} ${(p.x / Z.tall).toFixed(2)}`); } while (Z.u.cooldown > 1e-6) Z.step(); }
    Z.a.dispose();
  }
  expect(n).toBeGreaterThan(40); expect(off).toEqual([]);
}, 60000);

it('긴 무기를 든 원거리 영웅은 탄이 손이 아니라 무기 끝에서 나간다', () => {
  for (const key of ['aster', 'linnea', 'valkyrie07', 'bran', 'meridia']) { const Z = stage(key), d = Z.a.doll.root.userData, o = (d.muzzle ?? d.tip) as THREE.Object3D | undefined; expect(o, key).toBeTruthy(); Z.strike(); Z.step(); while (Z.u.cooldown > 1e-6) Z.step(); Z.strike(); Z.step(); expect(new THREE.Vector3().setFromMatrixPosition(o!.matrixWorld).distanceTo(Z.at('hand_r')) / Z.tall, key).toBeGreaterThan(0.07); Z.a.dispose(); }
}, 60000);

it('걸으며 쳐도 허리가 깊이 접히지 않는다', () => {
  const off: string[] = [];
  for (const key of keys) {
    const Z = stage(key); Z.S.pace = Z.H.speed * 0.1 / DESIGNS[Z.H.unitId]!.tall * Z.tall; let most = 0, plain = 0; const bow = () => { const v = Z.at('neck_01').sub(Z.at('pelvis')); return Math.atan2(v.x, v.y); }; for (let i = 0; i < HZ * 1.5; i++) { Z.step(); if (i > HZ / 2) plain = Math.max(plain, bow()); }
    for (const k of [...Z.M.attacks, ...Z.M.attacks].keys()) { const act = Z.M.attacks[k % Z.M.attacks.length]; Z.strike(); while (Z.u.cooldown > 1e-6) { Z.step(); if (k < Z.M.attacks.length || act.whole) continue; most = Math.max(most, bow()); } }
    if (most > 0.62) off.push(`${key} ${most.toFixed(2)} (걷기만 ${plain.toFixed(2)})`); Z.a.dispose();
  }
  expect(off).toEqual([]);
}, 90000);

it('케흐트가 쓰러질 때 자세가 껑충 바뀌지 않는다', () => {
  const Z = stage('kecht'), names = ['Head', 'hand_r', 'hand_l', 'foot_r', 'foot_l']; let was: THREE.Vector3[] | null = null, most = 0;
  for (let d = 1 / HZ; d < 1.9; d += 1 / HZ) { Z.S.t += 1 / HZ; Z.a.update(null, Z.place, Z.S.t, Z.S.t, { dead: d }); Z.a.doll.root.updateMatrixWorld(true); const now = names.map(Z.at); if (was && d > 0.9) now.forEach((p, i) => { most = Math.max(most, p.distanceTo(was![i]) * HZ / Z.tall); }); was = now; }
  expect(most).toBeLessThan(2.6); Z.a.dispose();
});
