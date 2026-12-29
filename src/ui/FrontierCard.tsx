/**
 * 5.20 작전 고르기 화면의 개척 지도 카드.
 * - 잠겨 있으면: 여는 조건
 * - 지도가 없으면: 규칙 설명과 기록 (시작은 화면 아래 큰 단추)
 * - 진행 중이면: 점령한 지역·남은 보급 신호·모은 이점 (지도 열기는 화면 아래 큰 단추)
 */
import { FieldStrip } from './FieldPhoto';
import {
  FRONTIER_COLS, FRONTIER_CONQUEST_BONUS, FRONTIER_DMG_STEP, FRONTIER_HP_STEP, FRONTIER_KINDS, FRONTIER_PER_REGION, FRONTIER_SIGNALS, FRONTIER_UNLOCK_TEXT,
  capturedCount, ownedKinds,
} from '../data/frontierMap';
import { difficultyOf } from '../engine/difficulty';
import type { Difficulty, SaveData } from '../engine/types';

export function FrontierCard({ save, unlocked, difficulty, poolSize }: { save: SaveData; unlocked: boolean; difficulty: Difficulty; poolSize: number }) {
  const run = save.frontier;
  const rec = save.records;
  if (!run) {
    return (
      <section className="hq-exp ops-exp frontier-card" aria-label="개척 지도">
        <FieldStrip ids={['siegeRing', 'frostLanding', 'cradleWake', 'thirstTower', 'governorsKey']} />
        <h3>개척 지도 <small>{rec?.frontierRuns ? `지도 ${rec.frontierRuns}번, 정복 ${rec.frontierConquests ?? 0}번, 최다 점령 ${rec.frontierBest ?? 0}곳` : '아직 기록 없음'}</small></h3>
        <p>본진에서 출발해 지역을 하나씩 점령하며 맨 끝 거점까지 나아갑니다. 점령한 지역의 이점이 그 뒤 모든 전투에 붙습니다. 한 번에 다 하지 않아도 됩니다. 지도는 저장되고, 사령관은 전투마다 바꿀 수 있습니다.</p>
        <ul className="ops-exp-rules">
          <li>지역은 {FRONTIER_COLS}열 × 2줄. 내가 가진 지역과 길로 이어진 곳만 칠 수 있습니다. 거점까지 가장 짧게 가면 전투 {FRONTIER_COLS + 1}번.</li>
          <li>지역 전투는 이미 깬 이야기 작전입니다. 오른쪽 열일수록 어려운 작전이 나오고, 적 체력이 열마다 +{Math.round(FRONTIER_HP_STEP * 100)}%, 공격력 +{Math.round(FRONTIER_DMG_STEP * 100)}%씩 오릅니다.</li>
          <li>지역 종류: {FRONTIER_KINDS.map((k) => `${k.name}(${k.short})`).join(', ')}. 같은 종류는 쌓입니다.</li>
          <li>보급 신호 {FRONTIER_SIGNALS}개. 지거나 물러나면 하나 잃고, 다 잃으면 지도가 끝납니다.</li>
          <li>끝날 때 점령한 지역 하나에 개척 데이터 +{FRONTIER_PER_REGION}, 거점까지 정복하면 +{FRONTIER_CONQUEST_BONUS} 더. 전투마다 받는 보상은 평소와 같습니다.</li>
        </ul>
        <p className="ops-exp-who">{!unlocked ? FRONTIER_UNLOCK_TEXT : poolSize ? `${difficultyOf(difficulty).label} 난이도로 새 지도를 만듭니다. 난이도는 이전 화면에서 바꿉니다.` : '깬 이야기 작전이 있어야 지도를 만들 수 있습니다.'}</p>
      </section>
    );
  }
  const kinds = ownedKinds(run);
  const got = FRONTIER_KINDS.filter((k) => (kinds[k.id] ?? 0) > 0);
  return (
    <section className="hq-exp ops-exp frontier-card" aria-label="개척 지도 진행 중">
      <h3>개척 지도 <small>{difficultyOf(run.difficulty).label}, 전투 {run.battles}번</small></h3>
      <p className="hq-exp-carry">점령 <b className="tnum">{capturedCount(run)}</b>곳, 보급 신호 <b className="tnum">{run.signals}</b>개 남음</p>
      <p>{got.length ? `모은 이점: ${got.map((k) => `${k.name} ×${kinds[k.id]}`).join(', ')}` : '아직 점령한 지역이 없습니다. 본진 옆 두 지역부터 칠 수 있습니다.'}</p>
      <p className="ops-exp-who">지도를 열어 칠 지역을 고릅니다. 지금 고른 사령관으로 출격합니다.</p>
    </section>
  );
}
