/**
 * 무전 자막 (0.12.0): 전투 중 중요한 일을 짧은 말로 알려 준다.
 * 엔진이 상태에 적어 두고(되감기·이어 하기에도 그대로), 화면은 최근 몇 초 것만 보여 준다.
 */
import { unitById } from '../data/registry';
import type { BattleCtx } from './combat';
import type { BattleState, MapPointDef, RadioLine, WaveDef } from './types';

const KEEP = 12;
export const RADIO_SHOW_SECONDS = 6;

export function radio(s: BattleState, who: string, text: string, tone: RadioLine['tone'] = 'info'): void {
  s.radio.push({ at: s.time, who, text, tone });
  if (s.radio.length > KEEP) s.radio.splice(0, s.radio.length - KEEP);
}

/** 같은 일을 두 번 알리지 않도록 */
export function radioOnce(s: BattleState, key: string, who: string, text: string, tone: RadioLine['tone'] = 'info'): void {
  if (s.radioFlags[key]) return;
  s.radioFlags[key] = true;
  radio(s, who, text, tone);
}

const DIR: Record<NonNullable<MapPointDef['direction']>, string> = {
  north: '북쪽', northEast: '북동쪽', east: '동쪽', southEast: '남동쪽', south: '남쪽', southWest: '남서쪽', west: '서쪽', northWest: '북서쪽',
};

export function radioWave(s: BattleState, ctx: BattleCtx, w: WaveDef): void {
  const dir = ctx.pointDefs.get(w.spawnPointId)?.direction;
  const boss = w.groups.some((g) => (unitById.get(g.unitId)?.stats.maxHp ?? 0) >= 2500);
  if (boss) radio(s, '관제', `대형 적 신호 포착! ${dir ? DIR[dir] + '에서 ' : ''}${w.label} 접근 중입니다.`, 'warn');
  else radio(s, '관제', `${w.label}, ${dir ? DIR[dir] + '에서 ' : ''}들어옵니다.`, 'warn');
}

/** 매 틱: 목표 진행·기지 위험 같은 상태 변화 감지 */
export function radioWatch(s: BattleState, ctx: BattleCtx, prevObjective: number): void {
  if (s.objectiveIndex > prevObjective) {
    const next = ctx.mission.objectives[s.objectiveIndex];
    if (next) radio(s, '본부', `목표 달성. 다음 목표: ${next.label}`, 'good');
  }
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  const st = base && s.points[base.id];
  if (base && st && st.hp !== null && base.hp) {
    const r = st.hp / base.hp;
    if (r <= 0.5) radioOnce(s, 'base50', '기지', '기지 내구도 절반 아래! 병력을 돌려 주십시오.', 'warn');
    if (r <= 0.25) radioOnce(s, 'base25', '기지', '기지가 무너지기 직전입니다!', 'warn');
  }
}
