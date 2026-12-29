/**
 * 작전 고르기 화면의 심연 등반 카드.
 * - 잠겨 있으면: 여는 조건
 * - 등반이 없으면: 규칙 설명과 최고 기록 (시작은 화면 아래 큰 단추)
 * - 등반 중이면: 이번 층 카드(적 강화·작전 변수·보스), 이어 가는 병력·기지, 가진 유물 한 줄, 유물 고르기 또는 등반 끝내기
 */
import { FieldStrip } from './FieldPhoto';
import { useState, type ReactNode } from 'react';
import {
  ABYSS_BASE_MEND, ABYSS_BOSS_EVERY, ABYSS_DMG_STEP, ABYSS_HP_STEP, ABYSS_RULE_EVERY, ABYSS_TIERS, ABYSS_UNLOCK_TEXT,
  abyssBonus, abyssRelicById, floorScale, isBossFloor, relicChoices, ruleCountAt, rulesAt, type AbyssRelic,
} from '../data/abyssClimb';
import { difficultyOf } from '../engine/difficulty';
import type { Difficulty, MissionDef, SaveData } from '../engine/types';
import { paintedIcon } from './SkillIcon';

/** 유물 그림: 그려 둔 그림(src/assets/icons/<id>.webp)이 있으면 그림, 없으면 글자 기호 */
function RelicMark({ r }: { r: AbyssRelic }) {
  const url = paintedIcon(r.id);
  return <i aria-hidden className={url ? 'relic-art' : undefined}>{url ? <img src={url} alt="" draggable={false} /> : r.glyph}</i>;
}

interface Props {
  save: SaveData;
  missions: MissionDef[];
  unlocked: boolean;
  mainName: string;
  difficulty: Difficulty;
  commanderName: (id: string) => string;
  onPickRelic: (id: string) => void;
  onAbandon: () => void;
  /** 5.23.1 출격 전 부관·AI 아군 고르기 줄 */
  squad?: ReactNode;
}

const pct = (k: number) => `+${Math.round((k - 1) * 100)}%`;

/** 가진 유물 한 줄 (같은 유물을 여러 번 가졌으면 ×n) */
export function RelicRow({ relics, label = '가진 유물' }: { relics: string[]; label?: string }) {
  const counts = new Map<string, number>();
  for (const id of relics) counts.set(id, (counts.get(id) ?? 0) + 1);
  const list = [...counts.entries()].map(([id, n]) => ({ r: abyssRelicById.get(id), n })).filter((x): x is { r: AbyssRelic; n: number } => !!x.r);
  return (
    <div className="abyss-owned" aria-label={label}>
      <span className="abyss-owned-h">{label} <b className="tnum">{relics.length}</b></span>
      {list.length ? (
        <ul>
          {list.map(({ r, n }) => (
            <li key={r.id} title={r.text}><RelicMark r={r} />{r.name}{n > 1 && <b className="tnum"> ×{n}</b>}</li>
          ))}
        </ul>
      ) : <span className="abyss-owned-none">아직 없음. 층을 넘을 때마다 하나씩 고릅니다.</span>}
    </div>
  );
}

export function AbyssCard({ save, missions, unlocked, mainName, difficulty, commanderName, onPickRelic, onAbandon, squad }: Props) {
  const [arm, setArm] = useState(false);
  const run = save.abyss;
  const best = save.records?.abyssBest ?? 0;
  const runs = save.records?.abyssRuns ?? 0;
  const by = save.records?.abyssBestBy ?? {};

  if (!run) {
    const tops = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 4);
    return (
      <section className="hq-exp ops-exp abyss" aria-label="심연 등반">
        <FieldStrip ids={['firstTunnel', 'abyssRise', 'deepestDoor']} />
        <h3>심연 등반 <small>{best ? `최고 ${best}층, 등반 ${runs}번` : '아직 기록 없음'}</small></h3>
        <p>깬 작전을 한 층씩 이어 오르는 끝없는 도전입니다. 오를수록 적이 강해지고, 층 사이에 고른 유물이 쌓여 내 부대도 강해집니다.</p>
        <ul className="ops-exp-rules">
          <li>층마다 적 체력 +{Math.round(ABYSS_HP_STEP * 100)}%, 공격력 +{Math.round(ABYSS_DMG_STEP * 100)}%씩 곱해서 오릅니다. {ABYSS_RULE_EVERY}층마다 작전 변수가 하나씩 더 붙고, {ABYSS_BOSS_EVERY}층마다 보스가 나옵니다.</li>
          <li>층을 넘으면 유물 셋 가운데 하나를 고릅니다. 유물은 등반이 끝날 때까지 쌓입니다.</li>
          <li>살아남은 병력(최대 20기)과 기지 내구가 다음 층으로 이어집니다. 층 사이에 기지를 {Math.round(ABYSS_BASE_MEND * 100)}% 고칩니다.</li>
          <li>지거나 물러나면 등반이 끝납니다. 끝날 때 돌파한 층만큼 개척 데이터를 더 받습니다 (10층 +{abyssBonus(10)}, 20층 +{abyssBonus(20)}). 층마다 받는 보상은 평소와 같습니다.</li>
          <li>사령관이 {ABYSS_TIERS.map((t) => `${t.floor}층`).join('·')}을 돌파하면 칭호와 초상 테두리를 받습니다.</li>
        </ul>
        {tops.length > 0 && (
          <p className="abyss-tops">사령관별 최고: {tops.map(([id, n]) => `${commanderName(id)} ${n}층`).join(', ')}</p>
        )}
        <p className="ops-exp-who">{unlocked ? `${mainName}, ${difficultyOf(difficulty).label} 난이도로 시작합니다. 사령관과 난이도는 이전 화면에서 바꿉니다.` : ABYSS_UNLOCK_TEXT}</p>
      </section>
    );
  }

  const m = missions.find((x) => x.id === run.missionId);
  const sc = floorScale(run.floor);
  const rules = rulesAt(run.seed, run.floor);
  const nextAt = run.floor + (ABYSS_RULE_EVERY - ((run.floor - 1) % ABYSS_RULE_EVERY));
  const nextRuleAt = ruleCountAt(nextAt) > ruleCountAt(run.floor) ? nextAt : null;
  const cleared = run.floor - 1;
  const choices = run.awaitingRelic ? relicChoices(run) : [];
  const boss = isBossFloor(run.floor);
  return (
    <section className="hq-exp ops-exp abyss" aria-label="심연 등반 진행 중">
      <h3>심연 등반 <span className="abyss-floor tnum">{run.floor}층</span>{boss && <span className="abyss-boss">보스 층</span>}
        <small>{commanderName(run.commanderId)}, {difficultyOf(run.difficulty).label}</small>
        {run.awaitingRelic && <em>유물을 하나 고르세요</em>}</h3>
      <div className="abyss-card">
        <p className="abyss-card-m">이번 층: <b>{m?.name ?? '알 수 없는 작전'}</b></p>
        <p className="tnum">{run.floor > 1 ? <>적 체력 <b>{pct(sc.hp)}</b>, 공격력 <b>{pct(sc.dmg)}</b></> : '첫 층이라 적 강화 없음'}{nextRuleAt ? `, ${nextRuleAt}층부터 작전 변수 하나 더` : ''}</p>
        {rules.length > 0 ? (
          <ul className="abyss-rules" aria-label="이번 층 작전 변수">
            {rules.map((r) => <li key={r.id}><b>{r.name}</b><span>{r.description}</span></li>)}
          </ul>
        ) : <p>작전 변수 없음</p>}
      </div>
      <p className="hq-exp-carry">
        {run.floor > 1
          ? <>돌파 <b className="tnum">{cleared}</b>층, 기지 내구 <b className="tnum">{Math.round(run.carry.baseHp * 100)}%</b>, 데려갈 병력 <b className="tnum">{run.carry.units.length}</b>기</>
          : <>처음 병력과 온전한 기지로 출발합니다.</>}
      </p>
      <RelicRow relics={run.relics} />
      {run.awaitingRelic ? (
        <div className="abyss-pick" role="group" aria-label="유물 하나 고르기">
          {choices.map((c) => (
            <button key={c.id} onClick={() => onPickRelic(c.id)}>
              <RelicMark r={c} /><b>{c.name}</b><small>{c.short}</small>
            </button>
          ))}
        </div>
      ) : null}
      {!run.awaitingRelic && squad}
      <div className="hq-exp-act">
        <span className="ops-exp-next">{run.awaitingRelic ? '유물을 고르면 다음 층으로 갈 수 있습니다.' : `지금 끝내면 개척 데이터 +${abyssBonus(cleared)}`}</span>
        <button className={arm ? 'hq-exp-quit armed' : 'hq-exp-quit'} onClick={() => { if (arm) { setArm(false); onAbandon(); } else setArm(true); }}>
          {arm ? '정말 끝내기' : '등반 끝내기'}
        </button>
      </div>
    </section>
  );
}
