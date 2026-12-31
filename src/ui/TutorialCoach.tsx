/**
 * 첫 미션 안내: 처음 하는 사람에게 한 단계씩 조작을 알려 준다.
 * 각 단계는 실제로 그 조작을 하면 저절로 넘어간다 (읽고 [다음]을 누를 필요 없음).
 * 언제든 [안내 끄기]. 한 번 끝내거나 끄면 다시 나오지 않는다 (정비 화면 설정에서 다시 켤 수 있음).
 */
import { loadTapAttack } from './movePrefs';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { GameLoop } from '../engine/loop';

const KEY = 'astra-frontier.tutorialDone';

export function tutorialDone(): boolean {
  try { return localStorage.getItem(KEY) === '1'; } catch { return true; }
}
export function setTutorialDone(done: boolean): void {
  try { if (done) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* 무시 */ }
}

interface Step {
  title: string;
  text: string;
  /** 이 조건이 참이 되면 다음 단계로 */
  done: (loop: GameLoop, start: Snapshot) => boolean;
}
interface Snapshot { queue: number; casts: number; objective: number; moved: number }

const castCount = (loop: GameLoop) => loop.state.skills.filter((k) => k.cooldownLeft > 0).length;

const STEPS: Step[] = [
  {
    title: '1. 부대 고르기',
    text: '왼쪽 아래 [전체]를 누르거나, 지도에서 아군 위를 손가락으로 끌어 네모를 그리세요. 고른 부대는 밝게 표시됩니다.',
    done: (l) => (l.overlay.selected as Set<number>).size > 0,
  },
  {
    title: '2. 이동·공격',
    get text() { return loadTapAttack() ? '부대를 고른 채 지도의 빈 곳을 누르면 그리로 가면서 가는 길의 적과 싸웁니다(설정: 공격 이동). 적을 무시하고 가려면 왼쪽 아래 [이동]을 누른 뒤 땅을 누르세요. 중계탑 A(위쪽 원) 쪽을 눌러 보세요.' : '부대를 고른 채 지도의 빈 곳을 누르면 그리로 갑니다(적을 무시하고 이동). 가는 길의 적과 싸우며 가려면 왼쪽 아래 [공격 이동]을 누른 뒤 땅을 누르세요. 중계탑 A(위쪽 원) 쪽을 눌러 보세요.'; },
    done: (l, st) => l.state.units.filter((u) => u.controller === 'player' && u.order.type !== 'idle').length > st.moved,
  },
  {
    title: '3. 병력 생산',
    text: '오른쪽 아래 카드를 누르면 자재를 써서 병력을 뽑습니다. 카드를 길게 누르면 설명과 [자동 생산] 스위치가 나옵니다.',
    done: (l, st) => l.state.productionQueue.length > st.queue || l.state.auto.produceSet.length > 0,
  },
  {
    title: '4. 스킬',
    text: '오른쪽 아래 스킬 버튼을 누른 뒤 지도를 누르면 그 자리에 씁니다. 에테르가 들고, 쓰고 나면 다시 차오를 때까지 기다려야 합니다.',
    done: (l, st) => castCount(l) > st.casts || l.state.auto.skillSet.length > 0,
  },
  {
    title: '5. 목표',
    text: '왼쪽 위에 지금 목표가 있습니다. 중계탑은 원 안에 아군을 세워 두면 차츰 점령됩니다. 화면 가장자리의 빨간 표시는 곧 공세가 올 방향과 남은 시간입니다.',
    done: (l, st) => l.state.objectiveIndex > st.objective,
  },
  {
    title: '잘하셨습니다',
    text: '일시정지(Ⅱ) 중에도 명령과 스킬을 쓸 수 있습니다. 헷갈리는 버튼은 길게 눌러 설명을 보세요. 이제 남은 목표를 직접 해결해 보세요.',
    done: () => false,
  },
];

export function TutorialCoach({ loop, onClose }: { loop: GameLoop; onClose: () => void }) {
  const [i, setI] = useState(0);
  const start = useRef<Snapshot>({ queue: 0, casts: 0, objective: 0, moved: 0 });
  const remember = () => {
    const s = loop.state;
    start.current = {
      queue: s.productionQueue.length, casts: castCount(loop), objective: s.objectiveIndex,
      moved: s.units.filter((u) => u.controller === 'player' && u.order.type !== 'idle').length,
    };
  };
  useEffect(remember, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 화면이 초당 10번 다시 그려질 때마다 조건 확인
  const step = STEPS[i];
  useEffect(() => {
    if (step && step.done(loop, start.current)) { remember(); setI((x) => x + 1); }
  });
  const last = i >= STEPS.length - 1;
  // 전투 화면이 초당 10번 다시 그려지며 onClose 도 새로 온다. 그것에 매달면 시계가 늘 처음부터 다시 돌아 닫히지 않는다
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!last) return;
    setTutorialDone(true);
    const t = setTimeout(() => closeRef.current(), 9000);
    return () => clearTimeout(t);
  }, [last]);
  if (!step) return null;

  return (
    <div className="cut" style={S.box} role="status" aria-live="polite" data-hud="self">
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
        <b style={{ fontSize: 16, color: 'var(--accent)' }}>{step.title}</b>
        <span className="tnum" style={{ marginLeft: 'auto', fontSize: 13, color: 'var(--ink-dim)' }}>{Math.min(i + 1, STEPS.length - 1)}/{STEPS.length - 1}</span>
      </div>
      <p style={S.p}>{step.text}</p>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        {!last && <button className="cbtn" style={S.btn} onClick={() => { remember(); setI(i + 1); }}>다음</button>}
        <button className="cbtn" style={S.btn} onClick={() => { setTutorialDone(true); onClose(); }}>{last ? '닫기' : '안내 끄기'}</button>
      </div>
    </div>
  );
}

const S = {
  box: {
    position: 'absolute', right: 0, bottom: 'calc(100% + 12px)', width: 'min(440px, 42vw)', pointerEvents: 'auto',
    display: 'grid', gap: 8, padding: '12px 16px', background: 'rgba(13,19,29,0.94)', boxShadow: 'inset 0 0 0 1px var(--accent)', zIndex: 20,
  },
  p: { margin: 0, fontSize: 15, lineHeight: 1.55 },
  btn: { minHeight: 48, minWidth: 96, fontSize: 15 },
} satisfies Record<string, CSSProperties>;
