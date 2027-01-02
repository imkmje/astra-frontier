/**
 * 5.100 헛쓰지 않게: 지금 써도 아무 일도 없는 스킬은 쓰지 않는다 (에테르와 대기 시간이 그대로 남는다).
 * 스킬의 모든 효과가 헛돌 때만 막는다. 하나라도 할 일이 있으면 쓴다.
 */
import { calledUnits } from './coldRoom';
import { underTarget } from './writ';
import { unitById } from '../data/roster';
import { settleReady } from './aurea';
import { ballsOf } from './avalanche';
import { liveMouths } from './deep';
import { shareTier } from './forge';
import { plantsOf } from './garden';
import { canSlip } from './cards';
import { ventsOf } from './vents';
import { sleepers } from './dreams';
import { dialOf } from './sundial';
import { starsOf } from './stars';
import { mstate } from './mechanics';
import { platesOf } from './mirror';
import { matchesFilter } from './stats';
import { dist2 } from './combat';
import { rodsOf } from './rod';
import type { BattleState, Effect, SkillDef, Vec2 } from './types';

/** 이 효과가 지금 헛도는 까닭. 할 일이 있으면 null */
function idleWhy(s: BattleState, e: Effect): string | null {
  switch (e.kind) {
    case 'mirrorFlare': case 'mirrorPolish':
      return platesOf(s, 'player').length ? null : '세워 둔 거울판이 없습니다';
    case 'snowBurst':
      return ballsOf(s, 'player').some((b) => b.reach >= 0) ? null : '굴러가는 눈덩이가 없습니다';
    case 'settle':
      return settleReady(s, 'player', e.min) ? null : `천칭 접시가 덜 찼습니다 (${Math.round(e.min * 100)}% 부터)`;
    case 'callName':
      return calledUnits(s, 1).length ? null : '다친 병력이 없습니다';
    case 'huskBurst':
      return (s.husks ?? []).some((h) => h.who === 'player') ? null : '터뜨릴 허물이 없습니다';
    case 'nerveSpur':
      return s.units.some((u) => u.controller === 'player' && u.hp > 0 && u.nerveLinks) ? null : '신경 실로 이어진 병력이 없습니다';
    case 'cocoonWrap':
      return s.units.some((u) => u.controller === 'player' && u.hp > 0 && !unitById.get(u.defId)?.tags.includes('structure')) ? null : '감쌀 병력이 없습니다';
    case 'ruFertilize': case 'ruTransplant':
      return plantsOf(s, 'player').length ? null : '심어 둔 식물이 없습니다';
    case 'forgeShare':
      return s.units.some((u) => u.controller === 'player' && u.hp > 0 && shareTier(s, 'player', u) >= 2) ? null : '2단계 이상 벼린 병력이 없습니다';
    case 'rodBurst':
      return rodsOf(s, 'player').length ? null : '세워 둔 피뢰침이 없습니다';
    case 'windDial':
      return dialOf(s) ? null : '세워 둔 해시계가 없습니다';
    case 'tearDreams':
      return sleepers(s).length ? null : '잠든 적이 없습니다';
    case 'ventStoke': case 'warmSteam':
      return ventsOf(s).length ? null : '튼 화구가 없습니다';
    case 'starShower': case 'starMove':
      return starsOf(s).length ? null : '떠 있는 별이 없습니다';
    case 'cardSlip':
      return canSlip(s) ? null : '이미 여섯 패를 모두 쥐었습니다';
    // 5.157 공성으로 고정된 포대가 없으면 아무도 쏘지 않고, 굴 입구가 없으면 아무도 옮겨 가지 않는다
    case 'siegeVolley':
      return s.units.some((u) => u.side === 'player' && u.hp > 0 && u.siegeState === 'sieged') ? null : '공성 모드로 고정된 포대가 없습니다';
    case 'tunnelRecall':
      return liveMouths(s, 'player').length ? null : '파 둔 굴 입구가 없습니다';
    case 'mechCharge':
      return mstate(s, 'player').charge < 1 ? null : '고유 장치가 이미 다 찼습니다';
    case 'buff': {
      if (e.radius !== undefined) return null; // 자리를 고르는 스킬은 막지 않는다
      const any = s.units.some((u) => {
        const def = u.side === 'player' && u.hp > 0 ? unitById.get(u.defId) : undefined;
        return !!def && e.modifiers.some((m) => matchesFilter(def, m.filter));
      });
      return any ? null : '강화할 병력이 없습니다';
    }
    default: return null;
  }
}

/** 이 스킬을 지금 쓰면 헛쓰는가. 까닭을 돌려준다 (쓸모가 있으면 null) */
export function castIdle(s: BattleState, skill: SkillDef): string | null {
  let first: string | null = null;
  for (const e of skill.effects) {
    const w = idleWhy(s, e);
    if (!w) return null;
    first ??= w;
  }
  return first;
}

/** 5.157 누른 자리 때문에 헛쓰는가: 일제 사격은 포대가 닿는 곳이어야 한다 */
export function castMiss(s: BattleState, skill: SkillDef, at: Vec2): string | null {
  const ul = skill.effects.find((e) => e.kind === 'underline'); // 6.1 밑줄: 곁에 적이 있어야 한다
  if (ul?.kind === 'underline') return underTarget(s, at, ul.pick) ? null : '밑줄 그을 적이 없습니다. 적 가까이를 고르세요';
  const v = skill.effects.find((e) => e.kind === 'siegeVolley');
  if (v?.kind !== 'siegeVolley' || skill.effects.length > 1) return null;
  const reach = s.units.some((u) => u.side === 'player' && u.hp > 0 && u.siegeState === 'sieged' && dist2(u.pos, at) <= (u.stats.attackRange * v.rangeMul) ** 2);
  return reach ? null : '포대가 닿지 않는 곳입니다. 더 가까운 곳을 고르세요';
}

/** 쓰는 순간에는 아무 일도 없고 다음 행동에 걸리는 스킬: 무엇을 기다리는지 알려 준다 */
export function castArmedNote(skill: SkillDef): string | null {
  if (skill.effects.some((e) => e.kind === 'snowSplit')) return '준비됨: 다음 눈사태가 여러 갈래로 갈라집니다';
  if (skill.effects.some((e) => e.kind === 'round')) return '준비됨: 다음에 쓰는 스킬이 한 번 더 울립니다';
  return null;
}
