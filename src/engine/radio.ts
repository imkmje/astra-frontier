/**
 * 무전 자막 (0.12.0): 전투 중 중요한 일을 짧은 말로 알려 준다.
 * 엔진이 상태에 적어 두고(되감기·이어 하기에도 그대로), 화면은 최근 몇 초 것만 보여 준다.
 */
import { waveFrom } from './waveFrom';
import { unitById } from '../data/roster';
import type { BattleCtx } from './combat';
import { sound } from './fx';
import type { BattleState, MapPointDef, RadioLine, Vec2, WaveDef } from './types';

const KEEP = 12;
export const RADIO_SHOW_SECONDS = 6;
/** 이만큼 조용했다가 다시 맞으면 새 공격으로 보고 또 알린다 (초) */
export const ALARM_QUIET = 20;
/** 마지막으로 맞은 뒤 경보 단추를 띄워 두는 시간 (초) */
export const ALARM_SHOW = 5;

/** 본기지가 지금 공격받고 있으면 남은 내구 비율과 자리 (아니면 null) */
export function baseAlarmOf(s: BattleState, ctx: BattleCtx): { ratio: number; pos: Vec2 } | null {
  if (!s.baseAlarm || s.time - s.baseAlarm.hitAt > ALARM_SHOW) return null;
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  const hp = base && s.points[base.id]?.hp;
  return base && base.hp && hp ? { ratio: hp / base.hp, pos: base.pos } : null;
}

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
  const at = waveFrom(ctx, w), from = at.direction ? `${DIR[at.direction]}${at.under ? ' 땅속' : ''}에서 ` : '';
  const boss = w.groups.some((g) => (unitById.get(g.unitId)?.stats.maxHp ?? 0) >= 2500);
  if (boss) radio(s, '관제', `대형 적 신호 포착! ${from}${w.label} 접근 중입니다.`, 'warn');
  else radio(s, '관제', `${w.label}, ${from}들어옵니다.`, 'warn');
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
    // 5.124 기지 경보: 한동안 조용하다가 맞으면 바로 알린다 (전에는 내구 절반에야 처음 알렸다)
    if (!base.bare) {
      const a = (s.baseAlarm ??= { hp: st.hp, hitAt: -999, raised: 0 });
      if (st.hp < a.hp - 0.01) {
        if (s.time - a.hitAt > ALARM_QUIET && r > 0.5) {
          a.raised += 1;
          sound(s, 'warn');
        }
        a.hitAt = s.time;
      }
      a.hp = st.hp;
    }
    if (r <= 0.5) radioOnce(s, 'base50', '기지', '기지 내구도 절반 아래! 병력을 돌려 주십시오.', 'warn');
    if (r <= 0.25) radioOnce(s, 'base25', '기지', '기지가 무너지기 직전입니다!', 'warn');
  }
}
