import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { missions } from '../src/data/registry';
import { missionBosses, missionFactions, missionTypeLabel } from '../src/ui/missionTags';

describe('5.13 작전 꼬리표', () => {
  it('모든 작전에 적 세력 이름이 하나 이상 붙는다', () => {
    const rows = missions.map((m) => `${m.chapter ?? 1}-${m.order} ${m.name} | ${missionTypeLabel(m) ?? '-'} | ${missionBosses(m).join(',')} | ${missionFactions(m).join(',')}`);
    if (process.env.TAGS_OUT) writeFileSync(process.env.TAGS_OUT, rows.join('\n'));
    for (const m of missions.filter((x) => x.mode !== 'endless')) expect(missionFactions(m).length, m.id).toBeGreaterThan(0);
  });
  it('보스 연전 작전은 보스 이름과 「보스 연전」 꼬리표가 붙는다', () => {
    const rush = missions.filter((m) => m.objectives.some((o) => o.type === 'bossRush'));
    expect(rush.length).toBeGreaterThan(0);
    for (const m of rush) { expect(missionTypeLabel(m)).toBe('보스 연전'); expect(missionBosses(m).length, m.id).toBeGreaterThan(0); }
  });
});
