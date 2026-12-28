/**
 * 4.5.1: 전장 불러오기 화면. 전투 화면 코드와 3D 전장을 준비하는 동안 전투 버튼들을 모두 덮는다.
 * 오른쪽 = 주력 사령관 사진, 왼쪽 = 작전 이름·개요, 아래 = 도움말 한 줄과 진행 막대.
 * 진행 정도는 알 수 없으므로 막대는 오가는 모양(가짜 퍼센트를 보여 주지 않는다).
 */
import { useEffect, useState } from 'react';
import { commanderById, deputyById } from '../data/registry';
import { missionFactions } from './missionTags';
import type { MissionDef } from '../engine/types';
import { missionKicker } from './MissionDetail';
import { OriginTag } from './OriginTag';
import { PHOTO, Portrait, WIDE } from './Portrait';

/** 실제 조작과 맞는 것만 */
export const BATTLE_TIPS = [
  '병종 카드나 스킬 버튼을 길게 누르면 설명이 나오고, 그 안에서 자동 생산·자동 사용을 켤 수 있습니다.',
  '위쪽 자원 칸을 누르면 자재가 어디서 얼마나 들어오는지 볼 수 있습니다.',
  '적이 떨어뜨린 잔해는 아군이 근처를 지나가야 주워지고, 30초 뒤 사라집니다.',
  '집결지를 정하면 새로 나온 병력이 기지 앞 대신 그곳으로 모입니다.',
  '일시정지 중에도 명령과 스킬을 쓸 수 있습니다. 급할 때는 멈추고 생각하세요.',
  '두 손가락으로 벌리거나 오므리면 지도를 확대하고 줄입니다.',
  '왼쪽 목표 칸을 누르면 목표 설명과 보너스 목표를 펼쳐 볼 수 있습니다.',
  '공세 하나를 끝까지 막으면 격퇴 보급으로 자재를 한 번에 받습니다.',
];

export function BattleLoading({ mission, commanderId, failText, deputyId, allyId }: { mission: MissionDef; commanderId: string; failText?: string; deputyId?: string; allyId?: string }) {
  const c = commanderById.get(commanderId);
  const dep = deputyId ? deputyById.get(deputyId) : undefined;
  const ally = allyId ? commanderById.get(allyId) : undefined;
  // 5.13 주 목표 순서 (목표 이름만 짧게) · 적 세력
  const goals = mission.mode === 'endless' ? [] : mission.objectives.map((o) => o.label).slice(0, 5);
  const foes = missionFactions(mission);
  const [tip, setTip] = useState(() => Math.floor(Math.random() * BATTLE_TIPS.length));
  useEffect(() => {
    if (failText) return;
    const id = setInterval(() => setTip((t) => (t + 1) % BATTLE_TIPS.length), 5000);
    return () => clearInterval(id);
  }, [failText]);
  const color = c?.themeColor ?? '#4fd1e8';
  return (
    <div className="bl" role="status" aria-live="polite" style={{ ['--cmdr' as string]: color }}>
      {c && (
        <div className={`bl-art${WIDE.has(c.id) ? ' wide' : ''}`} aria-hidden>
          {WIDE.has(c.id) ? <img src={`./portraits/wide/${c.id}.webp`} alt="" draggable={false} />
            : PHOTO.has(c.id) ? <img src={`./portraits/${c.id}.webp`} alt="" draggable={false} /> : <Portrait id={c.id} color={color} size={420} />}
        </div>
      )}
      <div className="bl-text">
        <span className="bl-kicker">{missionKicker(mission)}</span>
        <h1>{mission.name}</h1>
        <p>{mission.briefing}</p>
        {goals.length > 0 && (
          <ol className="bl-goals" aria-label="주 목표">{goals.map((g, i) => <li key={i}>{g}</li>)}</ol>
        )}
        {!!mission.notes?.length && <ul className="bl-notes" aria-label="알아 둘 것">{mission.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
        {foes.length > 0 && <span className="bl-foes"><em>맞서는 적</em>{foes.join(', ')}</span>}
        {c && <span className="bl-cmdr">지휘 <b>{c.name}</b> <OriginTag origin={c.origin} color={c.themeColor} />{c.title}</span>}
        {(dep || ally) && (
          <span className="bl-team">
            {dep && <span><Portrait id={dep.id} color={dep.themeColor} size={28} /><em>부관</em><b style={{ color: dep.themeColor }}>{dep.name}</b></span>}
            {ally && <span><Portrait id={ally.id} color={ally.themeColor} size={28} /><em>아군</em><b style={{ color: ally.themeColor }}>{ally.name}</b></span>}
          </span>
        )}
      </div>
      <div className="bl-foot">
        {failText
          ? <p className="bl-fail">{failText}</p>
          : <>
              <p key={tip} className="bl-tip"><b>도움말</b>{BATTLE_TIPS[tip]}</p>
              <div className="bl-bar" aria-label="전장을 불러오는 중"><i /></div>
            </>}
      </div>
    </div>
  );
}
