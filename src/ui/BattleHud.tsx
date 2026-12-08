/**
 * 전투 화면 보조 HUD 묶음.
 *  - SquadPad      : 왼쪽 아래 지휘 패드 ([전체][전열][후열] / [후퇴][집결지][업그레이드])
 *  - WaveEdgeMarks : 화면 밖에서 곧 올 공세를 화면 가장자리 화살표 + 남은 시간으로
 *  - ObjectiveTracker : 왼쪽 위 주 목표 + 보너스 목표
 */
import type { CSSProperties } from 'react';
import { unitById } from '../data/registry';
import { worldToScreen } from '../engine/camera';
import { roleOf } from '../engine/difficulty';
import type { GameLoop } from '../engine/loop';
import { bonusProgress, objectiveStatus } from '../engine/objectives';
import type { UnitState, WaveForecast } from '../engine/types';
import { fmtTime } from './TopBar';

/* ───────────── 지휘 패드 ───────────── */

export type Group = 'all' | 'front' | 'back';

export function groupUnits(units: UnitState[], g: Group): UnitState[] {
  if (g === 'all') return units;
  return units.filter((u) => roleOf(unitById.get(u.defId)) === g);
}

interface PadProps {
  units: UnitState[];
  selected: ReadonlySet<number>;
  rallyMode: boolean;
  rallySet: boolean;
  upgradesOpen: boolean;
  research: number | null; // 0~1 연구 진행
  onGroup: (g: Group) => void;
  onRetreat: () => void;
  onRally: () => void;
  onUpgrades: () => void;
}

const GROUP_LABEL: Record<Group, string> = { all: '전체', front: '전열', back: '후열' };

export function SquadPad(p: PadProps) {
  const same = (list: UnitState[]) => list.length > 0 && list.length === p.selected.size && list.every((u) => p.selected.has(u.uid));
  return (
    <div style={S.pad} role="group" aria-label="부대 지휘">
      {(['all', 'front', 'back'] as Group[]).map((g) => {
        const list = groupUnits(p.units, g);
        const on = same(list);
        return (
          <button key={g} className="cbtn cut" style={{ ...S.padBtn, boxShadow: on ? 'inset 0 0 0 2px #7dffb0' : undefined }}
            aria-pressed={on} disabled={!list.length} onClick={() => p.onGroup(g)}
            aria-label={`${GROUP_LABEL[g]} 선택, ${list.length}기`}>
            <span>{GROUP_LABEL[g]}</span>
            <b className="tnum" style={{ color: on ? '#7dffb0' : 'var(--ink-dim)', fontSize: 14 }}>{list.length}</b>
          </button>
        );
      })}
      <button className="cbtn cut" style={{ ...S.padBtn, boxShadow: 'inset 0 0 0 1px #6b5524' }} disabled={!p.units.length} onClick={p.onRetreat}
        aria-label={p.selected.size ? '선택한 부대 후퇴' : '전군 후퇴'}>
        <span>후퇴</span>
        <span style={S.sub}>{p.selected.size ? '선택' : '전군'}</span>
      </button>
      <button className="cbtn cut" style={{ ...S.padBtn, boxShadow: p.rallyMode ? 'inset 0 0 0 2px #fff' : p.rallySet ? 'inset 0 0 0 2px var(--accent)' : undefined }}
        aria-pressed={p.rallyMode} onClick={p.onRally} aria-label="집결지 지정">
        <span>집결지</span>
        <span style={S.sub}>{p.rallySet ? '지정됨' : '기지 앞'}</span>
      </button>
      <button className="cbtn cut" style={{ ...S.padBtn, position: 'relative', overflow: 'hidden' }} aria-pressed={p.upgradesOpen} onClick={p.onUpgrades}>
        <span>업그레이드</span>
        {p.research !== null && <span style={{ position: 'absolute', left: 0, bottom: 0, height: 4, background: 'var(--accent)', width: `${p.research * 100}%` }} />}
      </button>
    </div>
  );
}

/* ───────────── 화면 가장자리 공세 표시 ───────────── */

const EDGE_WINDOW = 45; // 이 시간 안에 올 공세만 표시

/** 화면 안 안전 구역 (상단 바·하단 독을 피해서) */
export interface SafeRect { left: number; top: number; right: number; bottom: number; leftColumn: { width: number; height: number } }

export function WaveEdgeMarks({ loop, forecast, safe }: { loop: GameLoop; forecast: WaveForecast[]; safe: SafeRect }) {
  const vp = loop.viewport;
  const marks = forecast.filter((f) => f.pos && f.secondsUntil <= EDGE_WINDOW);
  if (!marks.length || vp.width < 10) return null;
  const cx = vp.width / 2, cy = vp.height / 2;
  return (
    <>
      {marks.map((f) => {
        const p = worldToScreen(f.pos!, loop.camera, vp);
        const inside = p.x >= safe.left && p.x <= vp.width - safe.right && p.y >= safe.top && p.y <= vp.height - safe.bottom;
        let x = p.x, y = p.y;
        if (!inside) {
          // 화면 중심 → 등장 지점 방향 직선이 안전 구역 테두리와 만나는 곳
          const dx = p.x - cx, dy = p.y - cy;
          const tx = dx > 0 ? (vp.width - safe.right - cx) / dx : dx < 0 ? (safe.left - cx) / dx : Infinity;
          const ty = dy > 0 ? (vp.height - safe.bottom - cy) / dy : dy < 0 ? (safe.top - cy) / dy : Infinity;
          const t = Math.min(tx, ty);
          x = cx + dx * t; y = cy + dy * t;
        }
        // 표시 상자(약 90×44)가 화면 밖으로 잘리지 않게
        x = Math.max(safe.left + 46, Math.min(vp.width - safe.right - 46, x));
        y = Math.max(safe.top + 22, Math.min(vp.height - safe.bottom - 22, y));
        // 아래쪽은 왼쪽 미니맵·지휘 패드, 오른쪽 생산 독 위로 올린다
        if (x < safe.leftColumn.width + 50) y = Math.min(y, vp.height - safe.leftColumn.height - 26);
        const ang = Math.atan2(p.y - cy, p.x - cx);
        const urgent = f.secondsUntil <= 15;
        const col = urgent ? 'var(--threat)' : '#f0b45a';
        return (
          <button key={f.waveId} className="cbtn" aria-label={`${f.label} ${Math.ceil(f.secondsUntil)}초 후, 눌러서 화면 이동`}
            onClick={() => loop.setCamera({ ...loop.camera, x: f.pos!.x, y: f.pos!.y })}
            style={{ ...S.edge, left: x, top: y, color: col, boxShadow: `inset 0 0 0 1px ${col}` }}>
            {!inside && (
              <svg width="18" height="18" viewBox="-9 -9 18 18" aria-hidden style={{ transform: `rotate(${ang}rad)`, flex: 'none' }}>
                <path d="M8 0-5 6-2 0-5-6Z" fill="currentColor" />
              </svg>
            )}
            {inside && <span aria-hidden style={{ fontSize: 14 }}>▼</span>}
            <b className="tnum" style={{ fontSize: 15 }}>{fmtTime(f.secondsUntil)}</b>
          </button>
        );
      })}
    </>
  );
}

/* ───────────── 목표 추적기 ───────────── */

const MARK = { active: '◇', done: '✓', failed: '✕' } as const;

export function ObjectiveTracker({ loop }: { loop: GameLoop }) {
  const s = loop.state;
  const st = objectiveStatus(s, loop.ctx);
  const bonus = loop.ctx.mission.bonusObjectives ?? [];
  if (!st && !bonus.length) return null;
  const allDone = st ? s.objectiveIndex >= st.total : false;
  return (
    <div className="cut" style={S.obj} role="status">
      {st && (
        <>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span style={{ fontSize: 13, color: '#f0b45a', whiteSpace: 'nowrap' }}>목표 {st.index + 1}/{st.total}</span>
            <b style={{ fontSize: 16 }}>{allDone ? '모든 목표 달성' : st.label}</b>
          </div>
          {st.progress !== null && (
            <span style={{ height: 6, background: 'var(--bg)' }}>
              <span style={{ display: 'block', height: '100%', width: `${Math.max(0, Math.min(1, st.progress)) * 100}%`, background: '#f0b45a' }} />
            </span>
          )}
          {st.detail && <span style={{ fontSize: 13, color: 'var(--ink-dim)' }}>{st.detail}</span>}
        </>
      )}
      {bonus.length > 0 && (
        <div style={{ display: 'grid', gap: 2, paddingTop: st ? 6 : 0, borderTop: st ? '1px solid var(--line)' : undefined }}>
          <span style={{ fontSize: 12, color: 'var(--ink-dim)' }}>보너스</span>
          {bonus.map((b) => {
            const status = s.bonus[b.id] ?? 'active';
            const prog = status === 'active' ? bonusProgress(s, b) : null;
            const col = status === 'done' ? 'var(--accent)' : status === 'failed' ? 'var(--ink-dim)' : 'var(--ink)';
            return (
              <div key={b.id} style={{ display: 'flex', gap: 6, fontSize: 13, color: col, textDecoration: status === 'failed' ? 'line-through' : undefined }}>
                <span aria-hidden style={{ width: 12, flex: 'none' }}>{MARK[status]}</span>
                <span style={{ flex: 1, minWidth: 0 }}>{b.label}</span>
                {prog && <span className="tnum" style={{ color: 'var(--ink-dim)', whiteSpace: 'nowrap' }}>{prog}</span>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const S = {
  pad: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6, width: 'clamp(240px, 22vw, 276px)', pointerEvents: 'auto' },
  padBtn: { minHeight: 52, minWidth: 0, padding: '0 4px', display: 'grid', justifyItems: 'center', alignContent: 'center', gap: 0, lineHeight: 1.2, fontSize: 15 },
  sub: { fontSize: 12, color: 'var(--ink-dim)' },
  edge: {
    position: 'absolute', transform: 'translate(-50%, -50%)', display: 'flex', alignItems: 'center', gap: 4,
    minHeight: 44, minWidth: 0, padding: '0 10px', background: 'rgba(13,20,28,0.88)', zIndex: 3,
  },
  obj: { display: 'grid', gap: 5, padding: '8px 14px', width: 'clamp(240px, 24vw, 320px)', background: 'rgba(19,29,40,0.9)', boxShadow: 'inset 0 0 0 1px #6b5524', pointerEvents: 'none' },
} satisfies Record<string, CSSProperties>;
