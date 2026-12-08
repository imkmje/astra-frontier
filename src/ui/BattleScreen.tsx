/** 전투 화면: 캔버스 + 상단 HUD + 부대 지휘 버튼. 엔진 루프를 소유한다 */
import { useEffect, useMemo, useReducer, useState, type CSSProperties } from 'react';
import { commanderById, skillById, unitById } from '../data/registry';
import { GameLoop } from '../engine/loop';
import { canCast, castSkill, createBattle, forecastWaves, skillEtherCost } from '../engine/simulation';
import type { GameSpeed, Loadout, MissionDef } from '../engine/types';
import { BattlefieldCanvas } from './BattlefieldCanvas';
import { TopBar } from './TopBar';

const ENEMY_COLOR = '#ff5c5c';

interface Props {
  mission: MissionDef;
  loadout: Loadout;
  defaultSpeed: 1 | 2;
  onExit: () => void;
}

export function BattleScreen({ mission, loadout, defaultSpeed, onExit }: Props) {
  const themeColor = commanderById.get(loadout.mainCommanderId)?.themeColor ?? '#4fd1e8';
  const loop = useMemo(() => {
    const { state, ctx } = createBattle({ mission, loadout, theme: { player: themeColor, enemy: ENEMY_COLOR } });
    const l = new GameLoop(state, ctx);
    l.speed = defaultSpeed;
    return l;
  }, [mission, loadout, themeColor, defaultSpeed]);

  const [, rerender] = useReducer((x: number) => x + 1, 0);
  const [aimingSlot, setAimingSlot] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => loop.subscribe(rerender), [loop]);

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
    <div style={S.root}>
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
        themeColor={themeColor}
        onSkill={onSkill}
        onSpeed={(sp: GameSpeed) => loop.setSpeed(sp)}
        onExit={onExit}
      />

      {loop.speed === 0 && <div style={S.paused}>전술 일시정지 — 명령과 스킬 조준은 계속 가능합니다</div>}

      {aimingSkill && (
        <div style={S.aimBar}>
          <span>
            <b>{aimingSkill.name}</b> — {aimingSkill.targeting.type === 'line' ? '시작점을 누르고 방향으로 끈 뒤 떼세요' : '목표 지점을 누른 채 위치를 맞추고 떼세요'}
          </span>
          <button style={S.btnBig} onClick={() => setAimingSlot(null)}>취소</button>
        </div>
      )}

      <div style={S.dock}>
        <button style={S.btnBig} onClick={selectAll}>전군 선택 ({playerUnits.length})</button>
        <button style={{ ...S.btnBig, opacity: sel.size ? 1 : 0.5 }} disabled={!sel.size}
          onClick={() => { sel.clear(); rerender(); }}>선택 해제</button>
        <div style={S.selInfo}>
          {sel.size === 0 ? <span style={{ color: '#7d8a98' }}>아군을 누르거나 끌어서 선택</span>
            : [...summary].map(([id, n]) => <span key={id}>{unitById.get(id)?.name} ×{n}</span>)}
        </div>
      </div>

      {toast && <div style={S.toast}>{toast}</div>}
    </div>
  );
}

const S = {
  root: { position: 'relative', width: '100%', height: '100%', overflow: 'hidden', background: '#0f1620' },
  paused: { position: 'absolute', top: 92, left: '50%', transform: 'translateX(-50%)', padding: '8px 16px', background: '#2a2416dd', border: '1px solid #5c4b22', borderRadius: 10, fontSize: 15, pointerEvents: 'none' },
  aimBar: { position: 'absolute', bottom: 92, left: '50%', transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 16, padding: '6px 6px 6px 18px', background: '#16263aee', border: '1px solid #4b6a8c', borderRadius: 12, fontSize: 16 },
  dock: { position: 'absolute', left: 10, bottom: 10, right: 10, display: 'flex', alignItems: 'center', gap: 10, pointerEvents: 'none' },
  btnBig: { pointerEvents: 'auto', minHeight: 60, minWidth: 96, padding: '0 18px', fontSize: 16, fontWeight: 600, background: '#17222fee', color: '#d8e2ec', border: '1px solid #33475e', borderRadius: 12, font: 'inherit' },
  selInfo: { display: 'flex', gap: 14, padding: '8px 14px', background: '#0d141ccc', borderRadius: 10, fontSize: 15 },
  toast: { position: 'absolute', top: '42%', left: '50%', transform: 'translate(-50%,-50%)', padding: '12px 22px', background: '#000c', borderRadius: 12, fontSize: 18, pointerEvents: 'none' },
} satisfies Record<string, CSSProperties>;
