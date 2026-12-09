/** 3.24.0: 모든 스킬(사령관·부관)에 전용 아이콘이 있다 */
import { describe, expect, it } from 'vitest';
import { skillById } from '../src/data/registry';
import { hasSkillIcon } from '../src/ui/SkillIcon';

describe('3.24 스킬 아이콘', () => {
  it('기본 기호로 떨어지는 스킬이 없다', () => {
    const missing = [...skillById.keys()].filter((id) => !hasSkillIcon(id));
    expect(missing).toEqual([]);
  });
});
