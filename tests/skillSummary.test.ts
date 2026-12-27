/** 5.157.2 출격 준비 부관 카드의 짧은 요약: 영어 이름·0 같은 뜻 없는 값이 없고, 일부에게만 드는 효과는 누구인지 적는다 */
import { expect, it } from 'vitest';
import { commanders, deputyOptions } from '../src/data/registry';
import { passiveSummary, skillSummary } from '../src/ui/effectSummary';

it('부관 요약에 영어·빈칸·0 짜리 효과가 없다', () => {
  for (const d of deputyOptions) for (const t of [skillSummary(d.skill), passiveSummary(d.passive)]) {
    expect(t, d.name).not.toMatch(/[A-Za-z]|NaN|undefined|(^|[^\d.])[+-]?0(%|초|$| )/);
    expect(t.trim().length, d.name).toBeGreaterThan(0);
  }
});
it('보병에게만 드는 패시브는 보병이라고 적는다', () => {
  const only = deputyOptions.filter((d) => d.passive.modifiers.some((m) => m.filter?.tagsAny?.includes('infantry')));
  expect(only.length).toBeGreaterThan(0);
  for (const d of only) expect(passiveSummary(d.passive), d.name).toContain('보병');
});
it('피해를 주는 스킬은 설명에 피해량이 적혀 있다', () => {
  for (const c of commanders) for (const k of [...c.skills, c.deputy.skill]) for (const e of k.effects) {
    if (e.kind === 'damageArea' && e.damage > 0) expect(k.description, `${c.name} ${k.name}`).toMatch(/\d/);
  }
});
it('궁극기의 피해량은 설명에 적힌 숫자와 같다', () => {
  for (const c of commanders) {
    const u = c.ultimate; if (!u) continue;
    const nums = [...u.description.matchAll(/\d+(?:\.\d+)?/g)].map((m) => +m[0]);
    for (const e of u.effects) {
      const need = e.kind === 'damageArea' ? [e.damage] : e.kind === 'bombardment' ? [e.damagePerShell] : e.kind === 'zone' && e.damagePerTick ? [e.damagePerTick, e.damagePerTick / e.tickInterval] : [];
      if (need.length && need[0] > 0) expect(need.some((n) => nums.some((x) => Math.abs(x - n) < 0.06)), `${c.name} ${u.name} ${need}`).toBe(true);
    }
  }
});
