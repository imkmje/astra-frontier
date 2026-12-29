/** 5.193.1 부관·AI 아군 고르는 판: 거르기에서 빠지는 부관이 없는지 */
import { describe, expect, it } from 'vitest';
import { deputyOptions } from '../src/data/registry';
import { DEPUTY_ROLES, deputyRoles } from '../src/ui/deputyRole';

describe('부관 쓰임새 거르기', () => {
  it('모든 부관이 한 갈래 이상에 든다', () => {
    expect(deputyOptions.filter((d) => deputyRoles(d.skill).length === 0).map((d) => `${d.id}: ${d.skill.effects.map((e) => e.kind)}`)).toEqual([]);
  });
  it('갈래마다 고를 부관이 넉넉하다', () => {
    for (const r of DEPUTY_ROLES) expect(deputyOptions.filter((d) => deputyRoles(d.skill).includes(r.id)).length, r.label).toBeGreaterThanOrEqual(8);
  });
  it('아이언클레드·로건은 보호, 발키리는 강화, 우르샤는 제압', () => {
    const of = (id: string) => deputyRoles(deputyOptions.find((d) => d.id === id)!.skill);
    expect(of('ironclad')).toEqual(['guard']);
    expect(of('logan')).toEqual(['guard']);
    expect(of('valkyrie07')).toEqual(['boost']);
    expect(of('ursha')).toEqual(['hold']);
  });
});
