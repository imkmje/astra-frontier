/** 전투 화면: 캔버스 + 상단 HUD + 부대 지휘 버튼. 엔진 루프를 소유한다 */
import { useEffect, useMemo, useReducer, useRef, useState, type CSSProperties } from 'react';
import { commanderById, skillById, unitById } from '../data/registry';
import { GameLoop } from '../engine/loop';
import {
  canCast, cancelProduction, castSkill, commandProduce, countClearedWaves, createBattle, endlessReward,
  forecastWaves, skillEtherCost,
} from '../engine/simulation';
import type { GameSpeed, Loadout, MissionDef } from '../engine/types';
import { BattlefieldCanvas } from './BattlefieldCanvas';
import { CommandDock } from './CommandDock';
import { UpgradePanel } from './UpgradePanel';
import { cancelUpgrade, commandUpgrade, objectiveStatus } from '../engine/objectives';
import { Num } from './Num';
import { sfx } from '../audio/sfx';
import { loadAutoPrefs, saveAutoPrefs } from './autoPrefs';
import { type BattleSummary, ConfirmExit, ResultScreen } from './ResultModal';
import { fmtTime, TopBar } from './TopBar';

const ENEMY_COLOR = '#ff5c5c';

export interface FinishResult {
  reward: BattleSummary['reward'];
  levelUps: Array<{ name: string; from: number; to: number }>;
}

interface Props {
  mission: MissionDef;
  loadout: Loadout;
  defaultSpeed: 1 | 2;
  commanderLevel: number;
  unlockAll: boolean;
  /** 결과 확정(보상 반영). 반환값 = 실제 지급된 보상 + 레벨업 목록 */
  onFinish: (summary: BattleSummary) => FinishResult;
  onExit: () => void;
}

export function BattleScreen({ mission, loadout, defaultSpeed, commanderLevel, unlockAll, onFinish, onExit }: Props) {
  const themeColor = commanderById.get(loadout.mainCommanderId)?.themeColor ?? '#4fd1e8';
  const loop = useMemo(() => {
    const { state, ctx } = createBattle({
      mission, loadout, theme: { player: themeColor, enemy: ENEMY_COLOR }, commanderLevel, unlockAll,
    });
    const l = new GameLoop(state, ctx);
    l.speed = defaultSpeed;
    const pref = loadAutoPrefs();
    state.auto.skills = pref.skills;
    state.auto.produce = pref.produce;
    state.auto.produceSet = pref.produceSet.filter((id) => state.buildable.includes(id));
    if (!state.auto.produceSet.length && state.buildable[0]) state.auto.produceSet = [state.buildable[0]];
    return l;
  }, [mission, loadout, themeColor, defaultSpeed, commanderLevel, unlockAll]);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<{ summary: BattleSummary; levelUps: Array<{ name: string; from: number; to: number }> } | null>(null);
  const endless = mission.mode === 'endless';

  const [, rerender] = useReducer((x: number) => x + 1, 0);
  const [aimingSlot, setAimingSlot] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showUpgrades, setShowUpgrades] = useState(false);

  useEffect(() => loop.subscribe(rerender), [loop]);
  // 소리: 매 프레임 엔진이 쌓아 둔 소리를 꺼내 재생, 배경음은 전투 동안만
  useEffect(() => {
    loop.onFrame = (l) => {
      const ev = l.state.sounds;
      if (!ev.length) return;
      sfx.playEvents(ev, { x: l.camera.x, y: l.camera.y, halfWidth: l.viewport.width / 2 / l.camera.zoom });
      ev.length = 0;
    };
    sfx.startMusic();
    return () => { loop.onFrame = null; sfx.stopMusic(); };
  }, [loop]);
  // 배경음 세기: 살아 있는 적이 많을수록 (30기면 최대)
  useEffect(() => {
    sfx.setIntensity(loop.state.units.filter((u) => u.side === 'enemy').length / 30);
  });
  useEffect(() => {
    if (loop.state.outcome !== 'running') { sfx.stopMusic(); sfx.jingle(loop.state.outcome === 'victory'); }
  }, [loop.state.outcome]);
  // 시험용: 주소에 ?debug 가 있을 때만 전투 상태를 밖에서 볼 수 있게 한다
  useEffect(() => {
    if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { __loop: loop, __sfx: sfx, __produce: (id: string) => commandProduce(loop.state, id) });
  }, [loop]);

  // 앱이 백그라운드로 가면 자동 일시정지 (태블릿 알림·홈 버튼 대비)
  useEffect(() => {
    const onVis = () => { if (document.hidden) loop.setSpeed(0); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [loop]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 1600);
    return () => clearTimeout(t);
  }, [toast]);

  const s = loop.state;
  /** 끝낸 목표 수 + 지금 목표의 진행 정도 → 0~1 */
  const missionProgress = (): number => {
    const st = objectiveStatus(s, loop.ctx);
    if (!st) return 0;
    const done = Math.min(s.objectiveIndex, st.total);
    const cur = done < st.total ? Math.max(0, Math.min(1, st.progress ?? 0)) : 0;
    return Math.min(1, (done + cur) / st.total);
  };
  const makeSummary = (outcome: BattleSummary['outcome']): BattleSummary => {
    const waves = endless ? countClearedWaves(s) : 0;
    return {
      outcome, endless, time: s.time, kills: s.kills, wavesCleared: waves,
      reward: endless ? endlessReward(mission, waves) : { commanderExp: 0, frontierData: 0 },
      noReward: unlockAll,
      reason: outcome === 'defeat' ? s.endReason : null,
      progress: endless ? undefined : missionProgress(),
    };
  };
  const finish = (outcome: BattleSummary['outcome']) => {
    if (result) return; // 보상은 한 번만
    loop.setSpeed(0);
    const summary = makeSummary(outcome);
    const r = onFinish(summary);
    setResult({ summary: { ...summary, reward: r.reward }, levelUps: r.levelUps });
  };
  // 기지 함락 등 엔진이 판정한 종료
  // (HUD 가 초당 10번 다시 그려지므로, 결과가 바뀔 때만 타이머를 건다. 매번 걸면 타이머가 계속 초기화돼 결과창이 안 뜬다)
  const finishRef = useRef(finish);
  finishRef.current = finish;
  useEffect(() => {
    if (s.outcome === 'running' || result) return;
    const t = setTimeout(() => finishRef.current(s.outcome === 'victory' ? 'victory' : 'defeat'), 1200);
    return () => clearTimeout(t);
  }, [s.outcome, result]);
  const sel = loop.overlay.selected as Set<number>;
  // 죽은 유닛은 선택에서 제외
  for (const uid of sel) if (!s.units.some((u) => u.uid === uid)) sel.delete(uid);
  const playerUnits = s.units.filter((u) => u.controller === 'player');

  const onSkill = (slot: number) => {
    if (aimingSlot === slot) { setAimingSlot(null); return; }
    const r = canCast(s, slot);
    if (!r.ok) {
      setToast(r.reason === 'cooldown' ? '재사용 대기 중입니다' : r.reason === 'ether' ? '에테르가 부족합니다' : '사용할 수 없습니다');
      return;
    }
    const sk = skillById.get(s.skills[slot].skillId);
    if (sk?.targeting.type === 'global') {
      // 전역 스킬은 조준 없이 즉시
      castSkill(s, loop.ctx, slot, { x: 0, y: 0 }, 0);
      rerender();
      return;
    }
    setAimingSlot(slot);
  };

  const saveAuto = () => saveAutoPrefs({ produce: s.auto.produce, skills: s.auto.skills, produceSet: s.auto.produceSet });
  const toggleAutoSkills = () => {
    s.auto.skills = !s.auto.skills;
    if (s.auto.skills) { setAimingSlot(null); setToast('자동 스킬: 상황에 맞춰 스킬을 알아서 씁니다'); }
    saveAuto(); rerender();
  };
  const toggleAutoProduce = () => {
    s.auto.produce = !s.auto.produce;
    if (s.auto.produce) setToast('자동 생산: 카드를 눌러 생산할 병종을 고르세요 (여러 개 가능)');
    saveAuto(); rerender();
  };

  const selectAll = () => {
    sel.clear();
    playerUnits.forEach((u) => sel.add(u.uid));
    rerender();
  };

  const aimingSkill = aimingSlot !== null ? skillById.get(s.skills[aimingSlot]?.skillId ?? '') : undefined;

  // 선택 요약: 병종별 수
  const summary = new Map<string, number>();
  for (const u of playerUnits) if (sel.has(u.uid)) summary.set(u.defId, (summary.get(u.defId) ?? 0) + 1);

  return (
    <div style={{ ...S.root, ['--accent' as string]: themeColor }}>
      <BattlefieldCanvas
        loop={loop}
        aimingSlot={aimingSlot}
        onAimDone={(r) => {
          setAimingSlot(null);
          if (r === 'fail') setToast('그 지점에는 사용할 수 없습니다');
        }}
        onSelectionChange={rerender}
      />

      <TopBar
        time={s.time}
        resources={s.resources}
        forecast={forecastWaves(s, loop.ctx)}
        skills={s.skills}
        skillCost={(i) => skillEtherCost(s, i)}
        aimingSlot={aimingSlot}
        speed={loop.speed}
        onSkill={onSkill}
        autoSkills={s.auto.skills}
        onAutoSkills={toggleAutoSkills}
        onSpeed={(sp: GameSpeed) => loop.setSpeed(sp)}
        onExit={() => { loop.setSpeed(0); setConfirming(true); }}
      />

      <div style={S.leftStack}>
        <BaseStatus loop={loop} endless={endless} wavesCleared={endless ? countClearedWaves(s) : 0} />
        <ObjectivePanel loop={loop} />
      </div>

      {loop.speed === 0 && <div className="cut" style={S.paused}>전술 일시정지 중에도 명령과 스킬 조준을 할 수 있습니다</div>}

      {aimingSkill && (
        <div className="cut" style={S.aimBar}>
          <span style={{ color: 'var(--accent)', fontSize: 22 }}>{aimingSkill.glyph}</span>
          <span>
            <b>{aimingSkill.name}</b>
            <span style={{ color: 'var(--ink-dim)', marginLeft: 10 }}>
              {aimingSkill.targeting.type === 'line' ? '시작점을 누르고 방향으로 끈 뒤 손을 떼면 발사합니다' : '지도를 누른 채 위치를 맞추고 손을 떼면 발동합니다'}
            </span>
          </span>
          <button className="cbtn cut" style={{ minWidth: 96 }} onClick={() => setAimingSlot(null)}>조준 취소</button>
        </div>
      )}

      <div style={S.dock}>
        <button className="cbtn cut" style={S.dockBtn} onClick={selectAll}>
          전군 선택 <span className="tnum" style={{ color: 'var(--ink-dim)', marginLeft: 6 }}>{playerUnits.length}</span>
        </button>
        <button className="cbtn cut" style={S.dockBtn} disabled={!sel.size} onClick={() => { sel.clear(); rerender(); }}>선택 해제</button>
        <button className="cbtn cut" style={{ ...S.dockBtn, position: 'relative', overflow: 'hidden' }} aria-pressed={showUpgrades}
          onClick={() => setShowUpgrades((v) => !v)}>
          업그레이드
          {s.upgradeResearch && <span style={{ position: 'absolute', left: 0, bottom: 0, height: 4, background: 'var(--accent)', width: `${(1 - s.upgradeResearch.timeLeft / s.upgradeResearch.total) * 100}%` }} />}
        </button>
        <div className="cut sel-info" style={S.selInfo}>
          {sel.size === 0 ? <span style={{ color: 'var(--ink-dim)' }}>아군을 누르거나 끌어서 선택</span>
            : [...summary].map(([id, n]) => (
              <span key={id} style={{ whiteSpace: 'nowrap' }}>{unitById.get(id)?.name} <b className="tnum" style={{ color: 'var(--accent)' }}>{n}</b></span>
            ))}
        </div>
        <CommandDock
          state={s}
          onToggleAuto={toggleAutoProduce}
          onProduce={(id) => {
            if (s.auto.produce) {
              // 자동 생산 중에는 카드가 "자동 목록에 넣기/빼기" 스위치
              const set = s.auto.produceSet;
              if (set.includes(id)) { if (set.length > 1) s.auto.produceSet = set.filter((x) => x !== id); else setToast('최소 한 병종은 골라야 합니다'); }
              else s.auto.produceSet = [...set, id];
              saveAuto(); rerender();
              return;
            }
            const r = commandProduce(s, id);
            if (!r.ok) setToast({ alloy: '합금이 부족합니다', ether: '에테르가 부족합니다', queue: '생산 대기열이 가득 찼습니다', locked: '아직 해금되지 않은 병종입니다' }[r.reason]);
            rerender();
          }}
          onCancel={(i) => { cancelProduction(s, i); rerender(); }}
        />
      </div>

      {showUpgrades && (
        <UpgradePanel state={s} onClose={() => setShowUpgrades(false)} onCancel={() => { cancelUpgrade(s); rerender(); }}
          onBuy={(id) => {
            const r = commandUpgrade(s, id);
            if (!r.ok) setToast({ busy: '다른 업그레이드를 연구 중입니다', max: '이미 최대 단계입니다', alloy: '합금이 부족합니다', ether: '에테르가 부족합니다' }[r.reason]);
            rerender();
          }} />
      )}

      {confirming && !result && (
        <ConfirmExit summary={makeSummary('retreat')}
          onCancel={() => { setConfirming(false); loop.setSpeed(defaultSpeed); }}
          onConfirm={() => {
            setConfirming(false);
            finish('retreat'); // 일반 미션도 진행한 만큼 보상
          }} />
      )}
      {result && <ResultScreen summary={result.summary} levelUps={result.levelUps} onDone={onExit} />}

      {toast && <div className="cut" style={S.toast} role="alert">{toast}</div>}
    </div>
  );
}

/** 기지 내구도 + (무한 모드) 막은 웨이브 */
function BaseStatus({ loop, endless, wavesCleared }: { loop: GameLoop; endless: boolean; wavesCleared: number }) {
  const base = loop.ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  const hp = base ? loop.state.points[base.id]?.hp ?? 0 : 0;
  const max = base?.hp ?? 1;
  const ratio = Math.max(0, hp / max);
  const low = ratio < 0.3;
  return (
    <div className="cut" style={S.base}>
      <div style={{ display: 'grid', gap: 4, minWidth: 150 }}>
        <span style={{ fontSize: 13, color: 'var(--ink-dim)' }}>기지 내구도 <b style={{ color: low ? 'var(--threat)' : 'var(--ink)' }}><Num>{Math.ceil(hp)}</Num></b></span>
        <span style={{ height: 6, background: 'var(--bg)' }}>
          <span style={{ display: 'block', height: '100%', width: `${ratio * 100}%`, background: low ? 'var(--threat)' : 'var(--accent)' }} />
        </span>
      </div>
      <div style={{ display: 'grid', lineHeight: 1.1, paddingLeft: 12, borderLeft: '1px solid var(--line)' }}>
        <span style={{ fontSize: 13, color: 'var(--ink-dim)', whiteSpace: 'nowrap' }}>작전 시간</span>
        <b style={{ fontSize: 20 }}><Num>{fmtTime(loop.state.time)}</Num></b>
      </div>
      {endless && (
        <div style={{ display: 'grid', lineHeight: 1.1, paddingLeft: 12, borderLeft: '1px solid var(--line)' }}>
          <span style={{ fontSize: 13, color: 'var(--ink-dim)' }}>막은 웨이브</span>
          <b className="tnum" style={{ fontSize: 20 }}>{wavesCleared}</b>
        </div>
      )}
    </div>
  );
}

/** 지금 목표: 순서 · 이름 · 진행 막대 · 보조 설명 */
function ObjectivePanel({ loop }: { loop: GameLoop }) {
  const st = objectiveStatus(loop.state, loop.ctx);
  if (!st) return null;
  const done = loop.state.objectiveIndex >= st.total;
  return (
    <div className="cut" style={S.objective} role="status" aria-label={`목표 ${st.index + 1}/${st.total} ${st.label}`}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span style={{ fontSize: 13, color: '#f0b45a', whiteSpace: 'nowrap' }}>목표 {st.index + 1}/{st.total}</span>
        <b style={{ fontSize: 16 }}>{done ? '모든 목표 달성' : st.label}</b>
      </div>
      {st.progress !== null && (
        <span style={{ height: 6, background: 'var(--bg)' }}>
          <span style={{ display: 'block', height: '100%', width: `${Math.max(0, Math.min(1, st.progress)) * 100}%`, background: '#f0b45a' }} />
        </span>
      )}
      {st.detail && <span style={{ fontSize: 13, color: 'var(--ink-dim)' }}>{st.detail}</span>}
    </div>
  );
}

const S = {
  leftStack: { position: 'absolute', top: 92, left: 8, display: 'grid', gap: 6, justifyItems: 'start', pointerEvents: 'none' },
  objective: { display: 'grid', gap: 5, padding: '8px 14px', minWidth: 260, maxWidth: 340, background: 'rgba(19,29,40,0.9)', boxShadow: 'inset 0 0 0 1px #6b5524' },
  base: { display: 'flex', alignItems: 'center', gap: 12, padding: '8px 14px', background: 'rgba(19,29,40,0.9)', pointerEvents: 'none' },
  root: { position: 'relative', width: '100%', height: '100%', overflow: 'hidden', background: 'var(--bg)' },
  paused: { position: 'absolute', top: 92, left: '50%', transform: 'translateX(-50%)', padding: '8px 18px', background: 'rgba(42,36,22,0.92)', boxShadow: 'inset 0 0 0 1px #6b5524', fontSize: 15, pointerEvents: 'none', whiteSpace: 'nowrap' },
  aimBar: { position: 'absolute', bottom: 92, left: '50%', transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 14, padding: '6px 6px 6px 16px', background: 'rgba(19,29,40,0.95)', boxShadow: 'inset 0 0 0 1px var(--accent)', fontSize: 15, whiteSpace: 'nowrap' },
  dock: { position: 'absolute', left: 8, bottom: 8, right: 8, display: 'flex', alignItems: 'stretch', gap: 8, pointerEvents: 'none' },
  dockBtn: { flex: 'none', pointerEvents: 'auto', minHeight: 60, minWidth: 112 },
  selInfo: { display: 'flex', alignItems: 'center', gap: 12, padding: '0 14px', background: 'rgba(13,20,28,0.85)', fontSize: 14, flex: '0 1 260px', minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap' },
  toast: { position: 'absolute', top: '40%', left: '50%', transform: 'translate(-50%,-50%)', padding: '12px 24px', background: 'rgba(6,10,15,0.9)', boxShadow: 'inset 0 0 0 1px var(--threat)', fontSize: 17, pointerEvents: 'none' },
} satisfies Record<string, CSSProperties>;
