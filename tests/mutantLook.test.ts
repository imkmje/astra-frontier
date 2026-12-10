/* 3.43: 변이체가 변이 전과 한눈에 구분되는가, 메뉴 배경음 파일 */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { mutantLook } from '../src/render3d/units3d';
import { MORPH_TIME, MUTATION_KEY } from '../src/engine/types';
import { MUTANT_SCALE, morphPose } from '../src/engine/morph';

const unit = (since?: number) => ({ buffs: since === undefined ? [] : [{ key: MUTATION_KEY, since }] }) as never;

describe('변이체 모양', () => {
  it('고치가 갈라지기 전에는 예전 모양, 갈라진 뒤부터 변이체 모양', () => {
    expect(mutantLook(unit(), 10)).toBe(false);
    expect(mutantLook(unit(10), 10 + MORPH_TIME * 0.3)).toBe(false);   // 고치 속
    expect(mutantLook(unit(10), 10 + MORPH_TIME * 0.8)).toBe(true);    // 탈피 중
    expect(mutantLook(unit(10), 10 + MORPH_TIME * 5)).toBe(true);      // 다 자람
  });
  it('변이체 몸집은 1.2배 이상', () => {
    expect(MUTANT_SCALE).toBeGreaterThanOrEqual(1.2);
    expect(morphPose(1).body).toBe(MUTANT_SCALE);
  });
});

describe('메뉴 배경음', () => {
  it('곡 파일이 있고(4MB 이하), 출처 기록에 적혀 있다', () => {
    const f = 'public/audio/menu_theme.mp3';
    expect(existsSync(f)).toBe(true);
    expect(statSync(f).size).toBeLessThan(4 * 1024 * 1024);
    expect(readFileSync('CREDITS.md', 'utf8')).toContain('audio/menu_theme.mp3');
  });
});
