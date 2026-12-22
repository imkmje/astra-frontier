import { describe, expect, test } from 'vitest';
import { COMMANDER_MODELS as BASE_MODELS } from '../src/render3d/commanderModels';
import { MODELS as ZARKAN_MODELS } from '../src/render3d/models/zarkan';
import { MODELS as EXM_MODELS } from '../src/render3d/models/exmachina';
import { MODELS as BRAN_MODELS } from '../src/render3d/models/bran_colossus';
import { MODELS as RUEN_MODELS } from '../src/render3d/models/ruen';
import { ATTACK_POSE, ATTACK_STEPS, IDLE_POSE, IDLE_STEPS, swingAt } from '../src/render3d/frontierModels';
import { ATTACK_DUR, ATTACK_UNITS, IDLE_UNITS } from '../src/render3d/knightModel';

/** 4.77: 고도화 모델 파일(models/*.ts)에 든 영웅도 함께 본다 */
const COMMANDER_MODELS = { ...BASE_MODELS, ...ZARKAN_MODELS, ...EXM_MODELS, ...BRAN_MODELS, ...RUEN_MODELS };

describe('4.67 영웅 동작', () => {
  test('공격 흐름: 뒤로 감았다가 끝까지 휘두르고 제자리로', () => {
    const steps = Array.from({ length: ATTACK_STEPS }, (_, i) => swingAt(i / ATTACK_STEPS));
    expect(steps[0].sw).toBeLessThan(0);
    expect(Math.max(...steps.map((s) => s.arc))).toBe(1);
    for (let i = 1; i < steps.length; i++) expect(steps[i].sw).toBeGreaterThanOrEqual(steps[i - 1].sw);
    expect(steps[steps.length - 1].rest).toBeGreaterThan(0.5);
  });
  test('공격·숨쉬기 영웅은 모든 자세로 모델을 지을 수 있다', () => {
    for (const id of new Set([...ATTACK_UNITS, ...IDLE_UNITS])) {
      const build = COMMANDER_MODELS[id];
      expect(build, id).toBeTypeOf('function');
      expect(ATTACK_DUR[id], id).toBeGreaterThan(0);
      for (let i = 0; i < ATTACK_STEPS; i++) expect(build(ATTACK_POSE + i / ATTACK_STEPS).children.length, id).toBeGreaterThan(0);
      for (let i = 0; i < IDLE_STEPS; i++) expect(build(IDLE_POSE + i / IDLE_STEPS).children.length, id).toBeGreaterThan(0);
    }
  });
});
