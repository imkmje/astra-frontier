/* 5.49 가까이서 싸우는 병력의 공격 동작: 부품 수가 늘 같고, 감은 자세와 친 자세가 뚜렷이 다르며, 칠 때 앞으로 나간다 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ATTACK_POSE, ATTACK_STEPS } from '../src/render3d/frontierModels';
import { ATTACK_DUR, ATTACK_UNITS, CLOSE_UNITS, KNIGHT_STRIDE } from '../src/render3d/knightModel';
import { AIM_UNITS } from '../src/data/attackMotion';
import { strikeOf } from '../src/render3d/strike';
import { COMMANDER_MODELS, genMotionOf, unitLook } from '../src/render3d/units3d';
import { unitById } from '../src/data/registry';

const pts = (g: THREE.Object3D): number[] => {
  const out: number[] = [], v = new THREE.Vector3(); g.updateMatrixWorld(true);
  g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); out.push(v.x, v.y, v.z); } });
  return out;
};
const front = (p: number[]) => p.reduce((m, v, i) => (i % 3 === 0 ? Math.max(m, v) : m), -9);

describe('5.49 근접 공격 동작', () => {
  it('공격이 아니면 평소 값을 그대로 돌려준다', () => {
    for (const ph of [-1, 0, 0.4]) { const k = strikeOf(ph); expect([k.ph, k.on, k.n(3, 1, 9)]).toEqual([ph, 0, 3]); }
    expect(strikeOf(ATTACK_POSE).n(0, -1, 1)).toBeCloseTo(-1); // 첫 단계는 끝까지 감은 자세
    expect(strikeOf(ATTACK_POSE + 3 / ATTACK_STEPS).n(0, -1, 1)).toBeCloseTo(1);
    expect(Math.abs(strikeOf(ATTACK_POSE + 5 / ATTACK_STEPS).n(0, -1, 1))).toBeLessThan(0.25); // 끝은 거의 제자리
  });
  for (const id of Object.keys(CLOSE_UNITS)) it(`${id}`, () => {
    expect(unitById.has(id)).toBe(true); expect(ATTACK_UNITS.has(id)).toBe(true); expect(ATTACK_DUR[id]).toBe(CLOSE_UNITS[id]);
    const f = COMMANDER_MODELS[id], rest = pts(f(-1)), hit = Array.from({ length: ATTACK_STEPS }, (_, i) => pts(f(ATTACK_POSE + i / ATTACK_STEPS)));
    for (const p of [...hit, pts(f(0.3))]) { expect(p.length).toBe(rest.length); expect(p.every(Number.isFinite)).toBe(true); }
    // 감은 자세 → 친 자세: 어느 한 점은 0.4 넘게 움직이고, 칠 때가 감을 때보다 앞에 나가 있다
    let far = 0; for (let i = 0; i < rest.length; i += 3) far = Math.max(far, Math.hypot(hit[0][i] - hit[3][i], hit[0][i + 1] - hit[3][i + 1], hit[0][i + 2] - hit[3][i + 2]));
    // 5.108.1 쏘는 병력은 겨눈 채 반동만 받으니 움직임 기준이 낮고, 앞으로 나갈 필요가 없다
    expect(far).toBeGreaterThan(id in AIM_UNITS ? 0.2 : 0.4); if (id !== 'tn_timpani' && !(id in AIM_UNITS)) expect(front(hit[3])).toBeGreaterThan(front(hit[0]) + 0.05); // 팀파니 주자는 앞에 놓인 북을 위에서 내려친다
    // 거두고 나면 평소 자세에 가깝다 → 뚝 끊기지 않는다
    let gap = 0; for (let i = 0; i < rest.length; i++) gap += Math.abs(rest[i] - hit[5][i]); const tall = rest.reduce((m, v, i) => (i % 3 === 1 ? Math.max(m, v) : m), 0); expect(gap / rest.length).toBeLessThan(Math.max(0.12, tall * 0.045)); // 큰 몸은 키에 견주어
  });
  it('숨쉬기는 그대로 받는다', () => { unitLook.frontier = true; expect(genMotionOf('soldier', 'hlv_spear')).toBe(1); expect(genMotionOf('soldier', 'ion_hero')).toBe(0); unitLook.frontier = false; });
  it('다시 지은 고철 둘의 보폭 값이 있다', () => { expect(KNIGHT_STRIDE.mag_crab).toBeGreaterThan(0); expect(KNIGHT_STRIDE.mag_golem).toBeGreaterThan(0); });
  it('5.50 적 보병·보행기는 저마다 제 모양이 있고, 걸을 때 부품 수가 같다', () => {
    const ids = ['en_infantry', 'un_rifle', 'un_shield', 'un_spotter', 'ug_guard', 'ug_shield', 'ot_rifle', 'en_crusher', 'en_bulwark', 'en_lancer', 'en_artillery', 'un_walker', 'ot_walker', 'en_colossus', 'en_juggernaut', 'ug_bulwark', 'un_governor'];
    const seen = new Set<unknown>();
    for (const id of ids) {
      expect(unitById.has(id), id).toBe(true); const f = COMMANDER_MODELS[id]; expect(f, id).toBeTypeOf('function'); expect(seen.has(f), id).toBe(false); seen.add(f);
      const n = pts(f(-1)); for (const ph of [0, 0.25, 0.6]) { const p = pts(f(ph)); expect(p.length, id).toBe(n.length); expect(p.every(Number.isFinite), id).toBe(true); expect(p.some((v, i) => Math.abs(v - n[i]) > 0.05), id).toBe(true); }
    }
  });
  it('5.52 차량: 포탑이 따로 돌고, 바퀴·궤도가 굴러도 부품 수가 같고, 한 바퀴 뒤에는 제 모양으로 이어진다', () => {
    const ids = ['en_raider', 'un_tanker', 'un_howitzer', 'ug_lancer', 'un_shuttle', 'en_escortCar', 'en_cargoCar', 'en_turretCar', 'cv_hauler', 'cv_evac', 'en_obelisk'];
    for (const id of ids) {
      expect(unitById.has(id), id).toBe(true); const f = COMMANDER_MODELS[id], g = f(-1);
      const tur = g.userData.turret as THREE.Object3D, muz = g.userData.muzzle as THREE.Object3D; expect(tur, id).toBeTruthy();
      g.updateMatrixWorld(true); const a = new THREE.Vector3().setFromMatrixPosition(tur.matrixWorld), b = new THREE.Vector3().setFromMatrixPosition(muz.matrixWorld); expect(b.x, id).toBeGreaterThan(a.x);
      if (id === 'un_shuttle') continue; // 바퀴 없는 부양선
      const n = pts(f(0)); expect(KNIGHT_STRIDE[id], id).toBeGreaterThan(0);
      for (const ph of [0.3, 0.7]) { const p = pts(f(ph)); expect(p.length, id).toBe(n.length); expect(p.some((v, i) => Math.abs(v - n[i]) > 0.05), id).toBe(true); }
    }
  });
  it('5.53 큰 적: 포탑이 따로 돌고, 내리치는 팔이 땅속으로 파묻히지 않는다', () => {
    for (const id of ['un_bridgehead', 'un_ironwall', 'ug_hawkeye']) { const g = COMMANDER_MODELS[id](-1); expect(g.userData.turret, id).toBeTruthy(); expect(g.userData.muzzle, id).toBeTruthy(); }
    for (const id of ['ug_hammer', 'en_archon', 'mr_warden', 'ion_warden', 'cha_ossuary', 'au_weight']) for (let i = 0; i < 6; i++) {
      const low = new THREE.Box3().setFromObject(COMMANDER_MODELS[id](3 + i / 6)).min.y; expect(low, `${id} ${i}`).toBeGreaterThan(-0.25);
    }
  });
  it('5.54 포대·포차: 포신이 겨눈 쪽으로 돌고, 자세마다 꼭짓점 수가 같다', () => {
    for (const id of ['bor_mortar', 'mrg_battery', 'mrg_autoTurret', 'mrg_mobileBattery', 'mag_coil', 'mag_junkTurret', 'brn_mortar']) { const g = COMMANDER_MODELS[id](-1); expect(g.userData.turret, id).toBeTruthy(); expect(g.userData.muzzle, id).toBeTruthy(); }
    for (const id of ['bor_mortar', 'mrg_mobileBattery', 'mag_coil', 'brn_mortar', 'brn_pod', 'lc_signal', 'en_rammer', 'mrg_depot']) { const n = pts(COMMANDER_MODELS[id](-1)).length; for (const ph of [0, 0.3, 0.7]) expect(pts(COMMANDER_MODELS[id](ph)).length, id).toBe(n); }
  });
  it('5.55 드론과 고정 장치: 서로 다른 모양이고 포신이 겨눈 쪽으로 돈다', () => {
    for (const id of ['un_battery', 'un_deckBattery', 'un_flagship', 'un_drill', 'un_thirst', 'ska_lance', 'ska_sled']) { const g = COMMANDER_MODELS[id](-1); expect(g.userData.turret, id).toBeTruthy(); expect(g.userData.muzzle, id).toBeTruthy(); }
    const all = ['en_mender', 'en_swarmDrone', 'un_siphon', 'un_battery', 'un_deckBattery', 'un_flagship', 'un_drill', 'un_thirst', 'un_gateEngine', 'ska_lance', 'ska_sled'];
    const sizes = all.map((id) => { const n = pts(COMMANDER_MODELS[id](-1)).length; for (const ph of [0, 0.3, 0.7]) expect(pts(COMMANDER_MODELS[id](ph)).length, id).toBe(n); return n; });
    expect(new Set(sizes).size).toBe(all.length);
  });
});
