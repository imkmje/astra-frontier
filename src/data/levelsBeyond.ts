/**
 * 11~20레벨 보상 (4.25). 사령관 파일마다 따로 쓰지 않고 여기서 같은 틀로 채운다.
 * - 수치 강화는 "그 사령관의 병력"에만 건다 (부관·AI 아군 병력에는 걸리지 않음).
 * - 15레벨: 새 교리 하나 (교리 자체는 사령관 파일의 doctrines 에 있다).
 * - 20레벨: 마지막 스킬 [강화판] — 효과 +30%, 재사용 -15%. 초상 금테와 칭호 「정점」.
 * 사령관 파일이 그 레벨을 이미 정의했으면 건드리지 않는다.
 */
import type { CommanderDef, CommanderLevelDef, LevelPerk } from '../engine/types';

export const APEX_LEVEL = 20;
export const APEX_TITLE = '정점';
export const ULT_EFFECT_SCALE = 1.3;
export const ULT_COOLDOWN_MUL = 0.85;

export function extendedLevels(c: CommanderDef): CommanderLevelDef[] {
  const mine = { unitIds: c.units.map((u) => u.id) };
  const ult = c.skills[c.skills.length - 1];
  const mod = (stat: Parameters<typeof m>[0], op: 'add' | 'mul', value: number, label: string, own = true): LevelPerk =>
    m(stat, op, value, label, own ? mine : undefined);
  const plan: Array<[number, LevelPerk[]]> = [
    [11, [mod('startAlloy', 'add', 30, '시작 자재 +30', false)]],
    [12, [mod('maxHp', 'mul', 0.04, `${c.name}의 병력 최대 체력 +4%`)]],
    [13, [mod('startEther', 'add', 20, '시작 에테르 +20', false)]],
    [14, [mod('attackDamage', 'mul', 0.04, `${c.name}의 병력 공격력 +4%`)]],
    [15, [mod('alloyIncome', 'mul', 0.03, '자재 수입 +3%', false)]],
    [16, [mod('skillCooldown', 'mul', -0.05, '모든 스킬 재사용 -5%', false)]],
    [17, [mod('unitCost', 'mul', -0.04, `${c.name}의 병력 비용 -4%`)]],
    [18, [mod('maxHp', 'mul', 0.04, `${c.name}의 병력 최대 체력 +4%`)]],
    [19, [mod('attackDamage', 'mul', 0.04, `${c.name}의 병력 공격력 +4%`)]],
    [20, ult ? [{ type: 'skillTweak', skillId: ult.id, effectScale: ULT_EFFECT_SCALE, cooldownMul: ULT_COOLDOWN_MUL,
      label: `[강화판] ${ult.name} 효과 +${Math.round((ULT_EFFECT_SCALE - 1) * 100)}%, 재사용 -${Math.round((1 - ULT_COOLDOWN_MUL) * 100)}%` }] : []],
  ];
  const have = new Set(c.levels.map((l) => l.level));
  return [...c.levels, ...plan.filter(([lv]) => !have.has(lv)).map(([level, perks]) => ({ level, perks }))];
}

function m(stat: import('../engine/types').StatKey, op: 'add' | 'mul', value: number, label: string, filter?: { unitIds: string[] }): LevelPerk {
  return { type: 'modifier', modifier: { stat, op, value, ...(filter ? { filter } : {}) }, label };
}

/** 20레벨(정점)에 닿았는지 */
export const isApex = (level: number) => level >= APEX_LEVEL;
