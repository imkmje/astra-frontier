/**
 * 정비 화면의 원정 카드 (4.15).
 * - 원정이 없으면: 설명과 "원정 시작" (깬 작전이 3개 이상일 때)
 * - 진행 중이면: 세 작전의 진행, 기지 내구·데려갈 병력, 그리고 보급 고르기 또는 다음 작전 출격
 */
import { FieldStrip } from './FieldPhoto';
import { useState, type ReactNode } from 'react';
import { EXPEDITION_BONUS, EXPEDITION_LEN, supplyChoices } from '../data/expedition';
import { EXPEDITION_SUPPLY_MUL, sortieSupplyById } from '../data/sortieSupplies';
import { SupplyPicker } from './SupplyPicker';
import { difficultyOf } from '../engine/difficulty';
import type { Difficulty, MissionDef, SaveData } from '../engine/types';

interface Props {
  save: SaveData;
  missions: MissionDef[];
  /** 원정에 나올 수 있는 작전 수 (이미 깬 이야기 작전) */
  poolSize: number;
  commanderName: (id: string) => string;
  mainName: string;
  difficulty: Difficulty;
  disabled?: boolean;
  onStart: () => void;
  onSupply: (id: string) => void;
  onLaunch: () => void;
  onAbandon: () => void;
  /** 5.23.1 출격 전 부관·AI 아군 고르기 줄 */
  squad?: ReactNode;
  /** (4.17.2) 작전 고르기 화면 안에서: 시작·출격은 화면 아래 큰 단추가 맡는다 */
  inOps?: boolean;
  /** (4.21) 원정 시작 때 살 출격 보급품 */
  supplies?: string[];
  onSupplies?: (ids: string[]) => void;
}

export function ExpeditionCard({ save, missions, poolSize, commanderName, mainName, difficulty, disabled, onStart, onSupply, onLaunch, onAbandon, inOps, supplies, onSupplies, squad }: Props) {
  const [arm, setArm] = useState(false);
  const exp = save.expedition;
  const best = save.records?.expeditionBest ?? 0;
  const done = save.records?.expeditionsDone ?? 0;

  if (!exp && inOps) {
    const ready = poolSize >= EXPEDITION_LEN;
    return (
      <section className="hq-exp ops-exp" aria-label="원정">
        <FieldStrip ids={['siegeRing', 'frostLanding', 'cradleHeart']} />
        <h3>원정 <small>{done ? `완수 ${done}번, ` : ''}{best ? `최고 ${best}/${EXPEDITION_LEN}` : '아직 기록 없음'}</small></h3>
        <p>이미 깬 작전 {EXPEDITION_LEN}개를 무작위로 골라 이어서 치릅니다. 주력 사령관과 난이도는 시작할 때 정한 대로 끝까지 갑니다.</p>
        <ul className="ops-exp-rules">
          <li>이기면 살아남은 병력(최대 20기)과 깎인 기지 내구가 다음 작전으로 이어집니다. 이어 온 병력이 처음 병력을 대신하고, 처음 병력보다 적게 살아남았으면 모자란 만큼만 채워 줍니다.</li>
          <li>작전 사이에 보급 하나를 고릅니다: 기지 수리, 자재 수송, 에테르 저장고, 야전 정비 가운데 셋이 나옵니다. 시작할 때 산 원정 보급품은 세 작전 내내 씁니다.</li>
          <li>지거나 물러나면 원정은 거기서 끝납니다. 재도전은 없습니다.</li>
          <li>셋을 모두 이기면 개척 데이터 +{EXPEDITION_BONUS}. 작전마다 받는 보상은 평소와 같습니다.</li>
        </ul>
        {ready && supplies && onSupplies && (
          <SupplyPicker noReward supplies={supplies} onSupplies={onSupplies} data={save.account.frontierData} mul={EXPEDITION_SUPPLY_MUL}
            h3Style={{ margin: '4px 0 0', fontSize: 16 }}
            title="원정 보급품" sub={`세 작전 내내, 값 ${EXPEDITION_SUPPLY_MUL}배, 환불 없음`} />
        )}
        <p className="ops-exp-who">{ready ? `${mainName}, ${difficultyOf(difficulty).label} 난이도로 시작합니다. 사령관과 난이도는 이전 화면에서 바꿉니다.` : `작전을 ${EXPEDITION_LEN - poolSize}개 더 깨면 열립니다.`}</p>
      </section>
    );
  }

  if (!exp) {
    const ready = poolSize >= EXPEDITION_LEN;
    return (
      <section className="hq-exp idle" aria-label="원정">
        <div>
          <h3>원정 <small>{done ? `완수 ${done}번` : best ? `최고 ${best}/${EXPEDITION_LEN}` : `완수하면 데이터 +${EXPEDITION_BONUS}`}</small></h3>
          <p>깬 작전 {EXPEDITION_LEN}개를 이어서. 병력과 기지 피해가 다음 작전으로 이어집니다.</p>
        </div>
        <button className="hq-exp-go" disabled={!ready || disabled} onClick={onStart}
          aria-label={ready ? `${mainName}, ${difficultyOf(difficulty).label} 난이도로 원정 시작` : undefined}>
          {ready ? '원정 시작' : `작전 ${EXPEDITION_LEN - poolSize}개 더`}
        </button>
      </section>
    );
  }

  const ms = exp.missionIds.map((id) => missions.find((m) => m.id === id));
  const next = ms[exp.stage];
  const choices = exp.awaitingSupply ? supplyChoices(exp) : [];
  return (
    <section className="hq-exp" aria-label="원정 진행 중">
      <h3>원정 {exp.stage + 1}/{exp.missionIds.length} <small>{commanderName(exp.commanderId)}, {difficultyOf(exp.difficulty).label}</small>{exp.awaitingSupply && <em>보급을 하나 고르세요</em>}</h3>
      <ol className="hq-exp-steps">
        {ms.map((m, i) => (
          <li key={i} className={i < exp.stage ? 'done' : i === exp.stage ? 'now' : undefined}>
            <span>{m?.name ?? '알 수 없는 작전'}</span>
          </li>
        ))}
      </ol>
      <p className="hq-exp-carry">
        기지 내구 <b className="tnum">{Math.round(exp.carry.baseHp * 100)}%</b>, 데려갈 병력 <b className="tnum">{exp.carry.units.length}</b>기
        {exp.carry.alloy ? <>, 자재 +<b className="tnum">{exp.carry.alloy}</b></> : null}
        {exp.carry.ether ? <>, 에테르 +<b className="tnum">{exp.carry.ether}</b></> : null}
        {exp.sortie?.length ? <>, 보급품 {exp.sortie.map((id) => sortieSupplyById(id)?.name ?? id).join('·')}</> : null}
      </p>
      {exp.awaitingSupply ? (
        <div className="hq-exp-supply" role="group" aria-label="보급 하나 고르기">
          {choices.map((c) => (
            <button key={c.id} onClick={() => onSupply(c.id)}>
              <b>{c.name}</b><small>{c.short}</small>
            </button>
          ))}
        </div>
      ) : (<>
        {squad}
        <div className="hq-exp-act">
          {!inOps && <button className="hq-exp-go" disabled={!next || disabled} onClick={onLaunch}>{next ? `「${next.name}」 출격` : '작전을 찾을 수 없습니다'}</button>}
          {inOps && <span className="ops-exp-next">다음 작전: <b>{next?.name ?? '알 수 없음'}</b></span>}
          <button className={arm ? 'hq-exp-quit armed' : 'hq-exp-quit'} onClick={() => { if (arm) { setArm(false); onAbandon(); } else setArm(true); }}>
            {arm ? '정말 포기' : '포기'}
          </button>
        </div>
      </>)}
    </section>
  );
}
