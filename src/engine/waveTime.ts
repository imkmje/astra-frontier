/** 공세가 언제 시작하는가 (전투 진행·예고·목표 안내가 함께 쓴다) */
import { MARKED_WAVE_GAP } from '../data/marked';
import type { BattleState, WaveDef } from './types';

/** 웨이브의 시작 시각을 계산 (아직 알 수 없으면 null) */
export function waveStartTime(s: BattleState, w: WaveDef): number | null {
  // 5.11 무너지는 굴에서 솟는 웨이브는 스스로 시작하지 않는다
  if (w.fromCollapse) return s.waveStartedAt[w.id] ?? null;
  const k = s.waveMods?.time ?? 1; // 작전 변수: 공세가 더 일찍(1 미만) 온다
  let at: number | null;
  if (w.trigger.type === 'time') at = w.trigger.at * k;
  else {
    const done = s.objectiveCompletedAt[w.trigger.objectiveId];
    at = done === undefined ? null : done + w.trigger.delay * k;
  }
  // (4.82) 표적 지휘관: 앞 공세와 MARKED_WAVE_GAP 초 이상 떨어뜨린다 (간격이 줄어 공세 2~3개가 한꺼번에 기지에 붙던 문제)
  if (at !== null && s.marked && !w.allied && !s.dynamicWaves.length && s.waveStartedAt[w.id] === undefined) {
    let last = -Infinity;
    for (const t of Object.values(s.waveStartedAt)) if (t > last) last = t;
    if (last > -Infinity) at = Math.max(at, last + (s.markedWaveGap ?? MARKED_WAVE_GAP));
  }
  return at;
}
