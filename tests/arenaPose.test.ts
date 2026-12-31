import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Actor } from '../src/arena/hero/actor';
import { BEAST_LOOKS, leastOf } from '../src/arena/hero/beasts';
import { DESIGNS, tailor } from '../src/arena/hero/index';
import { pine } from '../src/arena/hero/pine';
import { readRig } from '../src/arena/hero/rig';

const b = readFileSync('public/assets3d/arena/rig.bin'), R = readRig(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer), DEG = 180 / Math.PI;

describe('아레나: 영웅이 서고 걷는 자세', () => {
  // 영웅이 늘 때마다 길어지므로 여섯 묶음으로 나눠 센다
  it.each([0, 1, 2, 3, 4, 5])('등을 심하게 굽히거나 고개를 떨군 채 서고 걷는 영웅이 없다 (묶음 %i)', (part) => {
    for (const [id, D] of Object.entries(DESIGNS).filter((_, i) => i % 6 === part)) {
      const s = tailor(R, id, 0.2), a = new Actor(R, s, D.moves), f = s.fig, p = new THREE.Vector3(), q = new THREE.Vector3(); let t = 0, z = 0;
      const u = { uid: 1, cooldown: 9, recoil: 0, targetUid: null, cast: null, hp: 1, hitFlash: 0, stats: { maxHp: 1, attackCooldown: 1.15 } } as never;
      const go = (v: number) => { t += 1 / 60; z += v / 60; a.update(u, { x: 0, y: 0, z, yaw: -Math.PI / 2, pitch: 0, roll: 0, tall: 1.83 }, t, t); };
      /** [허리에서 목까지 앞으로 기운 각, 얼굴이 아래를 보는 각] 의 평균 */
      const mean = (v: number): [number, number] => { let lean = 0, nod = 0; for (let i = 0; i < 60; i++) { go(v); a.doll.root.updateMatrixWorld(true); const B = a.doll.bones; p.setFromMatrixPosition(B[f.id('pelvis')].matrixWorld); q.setFromMatrixPosition(B[f.id('neck_01')].matrixWorld).sub(p); lean += Math.atan2(q.z, q.y); nod += Math.asin(-p.set(0, 0, 1).transformDirection(B[f.id('Head')].matrixWorld.clone().multiply(f.inv[f.id('Head')])).y); } return [lean / 60 * DEG, nod / 60 * DEG]; };
      for (let i = 0; i < 60; i++) go(0); const still = mean(0); for (let i = 0; i < 40; i++) go(2); const walk = mean(2), fly = D.moves.hover || D.moves.run === 'idle';
      expect(still[0], `${id} 서기: 허리`).toBeLessThan(32); expect(still[1], `${id} 서기: 고개`).toBeLessThan(28);
      expect(walk[0], `${id} 걷기: 허리`).toBeLessThan(fly ? 45 : 37); expect(walk[1], `${id} 걷기: 고개`).toBeLessThan(30); a.dispose();
    }
  }, 120000);
  it('자락을 매다는 점은 몸을 따라 차례로 이어진다 (되돌아가면 천이 꼬여 틈이 벌어진다)', () => {
    for (const [id, D] of Object.entries(DESIGNS)) for (const c of D.moves.cloth ?? []) for (let i = 2; i < c.top.length; i++) {
      const [p, q, r] = [c.top[i - 2], c.top[i - 1], c.top[i]].map((v) => new THREE.Vector3(...v)), a = q.clone().sub(p).normalize(), b = r.clone().sub(q).normalize();
      expect(a.dot(b), `${id} ${c.bone} ${i}`).toBeGreaterThan(-0.3);
    }
  });
});

describe('아레나: 괴수의 다리와 천년목', () => {
  it('다리는 두 마디가 엇갈릴 만큼 접히지 않고, 서 있는 자세에는 손대지 않는다', () => {
    for (const [id, B] of Object.entries(BEAST_LOOKS)) for (const L of B.legs) {
      const [h, k, f] = L.map((v) => new THREE.Vector3(...v)), l1 = h.distanceTo(k), l2 = k.distanceTo(f), d = leastOf(l1, l2, h.distanceTo(f));
      expect(d, id).toBeGreaterThan(Math.abs(l1 - l2) * 1.05); expect(d, id).toBeLessThan(h.distanceTo(f));
    }
  });
  it('천년목의 줄기 끝은 뾰족하게 닫히고, 맨 위까지 가지가 덮는다', () => {
    const P = pine(5, 22, 0.027, 0.145, 0.27).attributes.position; let tip = 0, leaf = 0;
    for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (i < 12 * 19) { if (y > 0.999) tip = Math.max(tip, Math.hypot(P.getX(i) - P.getX(i ^ 1), P.getZ(i) - P.getZ(i ^ 1))); } else leaf = Math.max(leaf, y); }
    expect(tip).toBeLessThan(0.001); expect(leaf).toBeGreaterThan(0.965);
  });
});
