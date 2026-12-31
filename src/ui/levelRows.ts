/** 레벨 하나에 붙는 보상 줄. 성장 화면과 결과 화면이 같이 쓴다 (6.0.4) */
import { skillById, unitById } from '../data/registry';
import type { CommanderDef, CommanderLevelDef } from '../engine/types';
import { ULT_UNLOCK } from '../engine/types';
import { APEX_LEVEL, APEX_TITLE } from '../data/levelsBeyond';

export type LevelRow = { key: string; icon: 'unit' | 'skill' | 'ult' | 'doctrine' | 'apex' | 'stat'; id?: string; kind: string; name: string; text: string; big: boolean };

export function rowsOf(c: CommanderDef, l: CommanderLevelDef): LevelRow[] {
  const open = (key: string, icon: LevelRow['icon'], kind: string, name: string, id?: string): LevelRow => ({ key, icon, id, kind, name, text: `${kind} 해금 · ${name}`, big: true });
  const out: LevelRow[] = l.perks.map((p, i): LevelRow => {
    if (p.type === 'unlockUnit') return open(`u${i}`, 'unit', '병종', unitById.get(p.unitId)?.name ?? p.unitId, p.unitId);
    if (p.type === 'unlockSkill') return open(`s${i}`, 'skill', '스킬', skillById.get(p.skillId)?.name ?? p.skillId, p.skillId);
    return { key: `m${i}`, icon: 'stat', kind: '', name: p.label, text: p.label, big: false };
  });
  for (const d of c.doctrines ?? []) if (d.unlockLevel === l.level) out.push(open(d.id, 'doctrine', '교리', d.name));
  if (l.level === ULT_UNLOCK && c.ultimate) out.push(open('ult', 'ult', '궁극기', c.ultimate.name));
  if (l.level === APEX_LEVEL) out.push({ key: 'apex', icon: 'apex', kind: '칭호', name: APEX_TITLE, text: `초상 금테 · 칭호 「${APEX_TITLE}」`, big: true });
  return out;
}

/** from 레벨에서 to 레벨로 오르며 받은 것 (from 은 빼고 to 는 넣는다). 새로 열린 것이 먼저, 능력치는 뒤 */
export function gainedBetween(c: CommanderDef, from: number, to: number): LevelRow[] {
  const rows = c.levels.filter((l) => l.level > from && l.level <= to).sort((a, b) => a.level - b.level).flatMap((l) => rowsOf(c, l));
  return [...rows.filter((r) => r.big), ...rows.filter((r) => !r.big)];
}
