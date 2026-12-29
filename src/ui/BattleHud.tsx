/**
 * 전투 화면 보조 HUD 묶음.
 *  - SquadPad      : 왼쪽 아래 지휘 패드 ([전체][전열][후열] / [후퇴][집결지][업그레이드] + 오른쪽 세로 [공격 이동])
 *  - WaveEdgeMarks : 화면 밖에서 곧 올 공세를 화면 가장자리 화살표 + 남은 시간으로
 *  - ObjectiveTracker : 왼쪽 위 주 목표 + 보너스 목표
 */
import { loadTapAttack } from './movePrefs';
import { Icon } from './Icon';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { skillById, unitById } from '../data/registry';
import { HoldButton } from './HoldButton';
import { SkillIcon } from './SkillIcon';
import { UnitThumb } from './CommandDock';
import { Portrait } from './Portrait';
import type { Fact } from './cardFacts';
import { roleOf } from '../engine/difficulty';
import type { GameLoop } from '../engine/loop';
import { KeyHint } from './KeyHint';
import { goalMarch } from '../engine/goalMarch';
import { bonusProgress, objectiveStatus } from '../engine/objectives';
import type { SkillDef, UnitDef, UnitState, WaveForecast } from '../engine/types';

/* ───────────── 지휘 패드 ───────────── */

export type Group = 'all' | 'front' | 'back';

export function groupUnits(units: UnitState[], g: Group): UnitState[] {
  if (g === 'all') return units;
  return units.filter((u) => roleOf(unitById.get(u.defId)) === g);
}

interface PadProps {
  units: UnitState[];
  /** 상한에 드는 병력 수와 상한 (4.51.2 영웅형은 상한이 낮다) */
  army: number;
  cap: number;
  selected: ReadonlySet<number>;
  rallyMode: boolean;
  rallySet: boolean;
  /** 5.8.1 [공격 이동]을 켠 상태 (다음 땅 탭이 공격 이동) */
  attackMoving: boolean;
  onAttackMove: () => void;
  upgradesOpen: boolean;
  research: number | null; // 0~1 연구 진행
  /** 5.181 자재가 넉넉한데 연구가 놀고 있다 → 단추를 밝힌다 */
  upgradeReady: boolean;
  onGroup: (g: Group) => void;
  onRetreat: () => void;
  onRally: () => void;
  onUpgrades: () => void;
  /** 길게 눌렀을 때: 설명 */
  onInfo: (key: PadKey) => void;
}

export type PadKey = Group | 'retreat' | 'rally' | 'upgrade' | 'attackMove';

export const PAD_HELP: Record<PadKey, { title: string; text: string }> = {
  all: { title: '전체 선택', text: '내 병력을 모두 선택합니다. 한 번 더 누르면 그 부대가 있는 곳으로 화면이 이동합니다.' },
  front: { title: '전열 선택', text: '앞줄에서 버티는 근접·방어 병종(사거리 200 미만)만 선택합니다. 이동 명령을 내리면 전열이 앞쪽에 자리 잡습니다.' },
  back: { title: '후열 선택', text: '뒤에서 쏘는 사격·지원 병종(사거리 200 이상)만 선택합니다. 이동 명령을 내리면 후열이 뒤쪽에 자리 잡습니다.' },
  attackMove: { title: '공격 이동', text: '누른 뒤 지도를 누르면, 선택한 부대가 그곳으로 가면서 가는 길에 만난 적과 싸웁니다(붉은 표시). 그냥 땅을 누르면 적을 무시하고 이동만 합니다(초록 표시). 도착한 뒤에는 둘 다 다가오는 적과 싸웁니다.' },
  retreat: { title: '후퇴', text: '싸우지 않고 집결지(없으면 기지 앞)로 물러납니다. 선택한 부대가 있으면 그 부대만, 없으면 전군이 물러납니다.' },
  rally: { title: '집결지', text: '누른 뒤 지도를 누르면 깃발을 꽂습니다. 새로 나온 병력은 그곳으로 가며, 가는 길에 만난 적과는 싸웁니다. 다시 눌러 [기지 앞으로]를 고르면 해제됩니다.' },
  upgrade: { title: '업그레이드', text: '자재·에테르로 이번 전투에서만 유지되는 강화를 연구합니다. 연구는 한 번에 하나씩이고, 연구 중에 다른 카드를 누르면 3개까지 예약됩니다(비용은 예약할 때 내고, 취소하면 전액 환불). 진행 막대가 버튼 아래에 보입니다. 자재가 넉넉한데 연구가 비어 있으면 버튼 테두리가 밝아집니다.' },
};

/** 5.11 설정에서 땅 누르기 기본을 공격 이동으로 바꿨을 때 같은 버튼의 설명 */
export const PLAIN_MOVE_HELP = { title: '이동', text: '설정에서 땅 누르기 기본을 「공격 이동」으로 해 두었습니다. 그래서 그냥 땅을 누르면 가는 길의 적과 싸우며 갑니다(붉은 표시). 이 버튼을 누른 뒤 지도를 누르면 그때 한 번만 적을 무시하고 이동합니다(초록 표시). 적 사이를 빠져나가거나 물러날 때 쓰세요.' };

const GROUP_LABEL: Record<Group, string> = { all: '전체', front: '전열', back: '후열' };
/** 4.76 왼쪽 지휘 패드에도 단축키 표시 (HoldButton 이 왼쪽 위 구석에 그린다) */
const PAD_KEY = { all: 'groupAll', front: 'groupFront', back: 'groupBack' } as const;

export function SquadPad(p: PadProps) {
  const same = (list: UnitState[]) => list.length > 0 && list.length === p.selected.size && list.every((u) => p.selected.has(u.uid));
  return (
    <div className="hud-pad" style={S.pad} role="group" aria-label="부대 지휘">
      {(['all', 'front', 'back'] as Group[]).map((g) => {
        const list = groupUnits(p.units, g);
        const on = same(list);
        return (
          <HoldButton key={g} className="cbtn cut" style={{ ...S.padBtn, opacity: list.length ? 1 : 0.45 }} state={on ? 'sel' : undefined}
            keyId={PAD_KEY[g]}
            ariaPressed={on} onTap={() => list.length && p.onGroup(g)} onHold={() => p.onInfo(g)}
            ariaLabel={`${GROUP_LABEL[g]} 선택, ${list.length}기`}>
            <span>{GROUP_LABEL[g]}</span>
            <b className="tnum" style={{ color: g === 'all' && p.army >= p.cap - 5 ? '#f0c03c' : on ? '#7dffb0' : 'var(--ink-dim)', fontSize: 14 }}>
              {g === 'all' && p.army >= p.cap - 10 ? `${p.army}/${p.cap}` : list.length}
            </b>
          </HoldButton>
        );
      })}
      <HoldButton className="cbtn cut" style={{ ...S.padBtn, opacity: p.units.length ? 1 : 0.45 }} keyId="retreat"
        onTap={() => p.units.length && p.onRetreat()} onHold={() => p.onInfo('retreat')}
        ariaLabel={p.selected.size ? '선택한 부대 후퇴' : '전군 후퇴'}>
        <span>후퇴</span>
        <span style={S.sub}>{p.selected.size ? '선택' : '전군'}</span>
      </HoldButton>
      <HoldButton className="cbtn cut" style={S.padBtn} state={p.rallyMode ? 'aim' : p.rallySet ? 'on' : undefined} keyId="rally"
        ariaPressed={p.rallyMode} onTap={p.onRally} onHold={() => p.onInfo('rally')} ariaLabel="집결지 지정">
        <span>집결지</span>
        <span style={S.sub}>{p.rallySet ? '지정됨' : '기지 앞'}</span>
      </HoldButton>
      {/* 5.11 기본이 공격 이동이면 이 버튼은 [이동]이 된다 (다음 한 번만 기본의 반대) */}
      <HoldButton className="cbtn cut" style={{ ...S.padBtn, gridColumn: 4, gridRow: '1 / span 2', opacity: p.selected.size ? 1 : 0.45 }} state={p.attackMoving ? 'aim' : undefined} keyId="attackMove"
        ariaPressed={p.attackMoving} onTap={p.onAttackMove} onHold={() => p.onInfo('attackMove')} ariaLabel={loadTapAttack() ? '이동' : '공격 이동'}>
        {loadTapAttack() ? (
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" style={{ color: p.attackMoving ? '#7be08a' : 'currentColor' }}>
            <path d="M3 10 L15 10 M11 6 L15 10 L11 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" style={{ color: p.attackMoving ? '#ff7a6a' : 'currentColor' }}>
            <path d="M3 17 L14 6 M10 5 L15 5 L15 10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M4 9 L11 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        )}
        {!loadTapAttack() && <span style={{ fontSize: 13, letterSpacing: '-0.03em' }}>공격</span>}
        <span style={{ fontSize: 13, letterSpacing: '-0.03em' }}>이동</span>
      </HoldButton>
      <HoldButton className={`cbtn cut${p.upgradeReady && !p.upgradesOpen ? ' up-ready' : ''}`} style={S.padBtn} keyId="upgrade" ariaPressed={p.upgradesOpen} onTap={p.onUpgrades} onHold={() => p.onInfo('upgrade')} ariaLabel={p.upgradeReady ? '업그레이드 (지금 살 수 있음)' : '업그레이드'}>
        <span style={{ whiteSpace: 'nowrap', fontSize: 13, letterSpacing: '-0.03em' }}>업그레이드</span>
        {p.research !== null && <span className="hud-bar" style={{ position: 'absolute', left: 0, bottom: 0, height: 3, background: 'var(--accent)', width: `${p.research * 100}%` }} />}
      </HoldButton>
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
  // 5.196 지도 이름표가 공세 표시 밑에 깔리지 않게 자리를 알려 준다
  const boxes: NonNullable<GameLoop['overlay']['marks']> = [];
  loop.overlay.marks = boxes;
  if (!marks.length || vp.width < 10) return null;
  const cx = vp.width / 2, cy = vp.height / 2;
  return (
    <>
      {marks.map((f) => {
        const p = loop.toScreen(f.pos!);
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
        // 화면 정보 창(목표·기지 내구도 등)에 걸리면 창 아래로, 아래가 막히면 창 오른쪽으로 비킨다
        for (const r of loop.overlay.hud ?? []) {
          if (!(x - 46 < r.x1 && x + 46 > r.x0 && y - 22 < r.y1 && y + 22 > r.y0)) continue;
          if (r.y1 + 26 < vp.height - safe.bottom) y = r.y1 + 26; else x = r.x1 + 50;
        }
        boxes.push({ x0: x - 46, y0: y - 24, x1: x + 46, y1: y + 24 });
        const ang = Math.atan2(p.y - cy, p.x - cx);
        const urgent = f.secondsUntil <= 15;
        const col = urgent ? 'var(--threat)' : '#ffb39a';
        return (
          <button key={f.waveId} className="cbtn" aria-label={`${f.label} ${Math.ceil(f.secondsUntil)}초 후, 눌러서 화면 이동`}
            onClick={() => loop.setCamera({ ...loop.camera, x: f.pos!.x, y: f.pos!.y })}
            style={{ ...S.edge, left: x, top: y, color: col, boxShadow: `inset 0 0 0 1px ${col}` }}>
            {!inside && (
              <svg width="18" height="18" viewBox="-9 -9 18 18" aria-hidden style={{ transform: `rotate(${ang}rad)`, flex: 'none' }}>
                <path d="M8 0-5 6-2 0-5-6Z" fill="currentColor" />
              </svg>
            )}
            {inside && <Icon name="down" size={14} />}
            {/* 4.4: 남은 시간은 위쪽 공세 예고판이 보여 준다. 여기서는 방향만, 마지막 15초에만 초를 함께 */}
            {urgent ? <b className="tnum" style={{ fontSize: 15 }}>{Math.ceil(f.secondsUntil)}초</b> : <span style={{ fontSize: 13 }}>{f.label.includes('정예') ? '정예 공세' : '공세'}</span>}
          </button>
        );
      })}
    </>
  );
}

/* ───────────── 목표 추적기 ───────────── */

const MARK = { active: 'goal', done: 'check', failed: 'close' } as const;

const OBJ_KEY = 'astra.objectiveOpen';

/** 5.134 목표 아래 줄: 목표 자리 보기 · 쉬는 병력 보내기. 갈 곳이 없는 목표(버티기 등)에서는 나오지 않는다 */
export function GoalRow({ loop, onLook, onSend }: { loop: GameLoop; onLook: () => void; onSend: () => void }) {
  const m = goalMarch(loop.state, loop.ctx);
  if (!m) return null;
  const n = m.units.length;
  return (
    <div style={S.goalRow}>
      <button type="button" className="cbtn cut" style={S.goalBtn} onClick={onLook}>목표 보기<KeyHint action="seeGoal" style={{ position: 'static' }} /></button>
      {m.spot.send && (
        <button type="button" className="cbtn cut" style={{ ...S.goalBtn, flex: 1.5, ...(n ? { color: 'var(--accent)' } : { color: 'var(--ink-dim)' }) }} disabled={!n} onClick={onSend}>
          {n ? `병력 ${n}기 보내기` : '쉬는 병력 없음'}<KeyHint action="toGoal" style={{ position: 'static' }} />
        </button>
      )}
    </div>
  );
}

/** 4.4: 평소에는 한 줄(목표 + 진행 막대)만. 누르면 설명과 보너스 목록을 펼친다.
 *  목표가 바뀌면 6초 동안 저절로 펼쳐 새 목표를 알려 준다. 펼침 여부는 기억한다. */
export function ObjectiveTracker({ loop }: { loop: GameLoop }) {
  const s = loop.state;
  const st = objectiveStatus(s, loop.ctx);
  const bonus = loop.ctx.mission.bonusObjectives ?? [];
  const [pinned, setPinned] = useState(() => { try { return localStorage.getItem(OBJ_KEY) === '1'; } catch { return false; } });
  const [peek, setPeek] = useState(false);
  const lastIndex = useRef(-2); // 전투 시작 때도 한 번 펼쳐 보인다
  const index = st?.index ?? -1;
  useEffect(() => {
    if (index === lastIndex.current) return;
    lastIndex.current = index;
    setPeek(true);
    const id = setTimeout(() => setPeek(false), 6000);
    return () => clearTimeout(id);
  }, [index]);
  if (!st && !bonus.length) return null;
  const open = pinned || peek;
  const toggle = () => {
    const next = !open;
    setPeek(false); setPinned(next);
    try { localStorage.setItem(OBJ_KEY, next ? '1' : '0'); } catch { /* 저장 못 해도 진행 */ }
  };
  const allDone = st ? s.objectiveIndex >= st.total : false;
  const bonusDone = bonus.filter((b) => s.bonus[b.id] === 'done').length;
  return (
    <button type="button" className="cbtn cut" style={{ ...S.obj, width: open ? S.obj.width : 'clamp(220px, 21vw, 280px)' }}
      onClick={toggle} aria-expanded={open} aria-label={open ? '목표 접기' : '목표 펼치기'}>
      {st && (
        <>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
            <span style={{ fontSize: 13, color: 'var(--accent)', whiteSpace: 'nowrap' }}>목표 {Math.min(st.index + 1, st.total)}/{st.total}</span>
            <b style={{ fontSize: open ? 16 : 14, flex: 1, minWidth: 0, textAlign: 'left', wordBreak: 'keep-all', lineHeight: 1.3 }}>{allDone ? '모든 목표 달성' : st.label}</b>
            <Icon name="down" size={14} style={{ flex: 'none', alignSelf: 'center', color: 'var(--ink-dim)', transform: open ? 'rotate(180deg)' : undefined, transition: 'transform 0.2s' }} />
          </div>
          {st.progress !== null && (
            <span style={{ height: 6, background: 'var(--bg)' }}>
              <span className="hud-bar" style={{ display: 'block', height: '100%', width: `${Math.max(0, Math.min(1, st.progress)) * 100}%`, background: 'var(--accent)' }} />
            </span>
          )}
          {st.tug && !allDone && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
              <span style={{ flex: 'none', color: 'var(--ink-dim)' }}>우리</span>
              {/* 수레 자리: 왼쪽 끝이 우리 식당, 오른쪽 끝이 상대 식당. 우리 색이 길어질수록 이기고 있다 */}
              <span style={{ flex: 1, height: 10, background: 'var(--bg)', position: 'relative' }}>
                <span className="hud-bar" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${st.tug.t * 100}%`, background: loop.ctx.theme.player, opacity: 0.7 }} />
                <span className="hud-bar" style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: `${(1 - st.tug.t) * 100}%`, background: '#ff5c5c', opacity: 0.7 }} />
                <span aria-hidden style={{ position: 'absolute', left: '50%', top: -2, bottom: -2, width: 2, marginLeft: -1, background: 'var(--ink-dim)' }} />
                <span aria-hidden className="hud-bar" style={{ position: 'absolute', left: `${st.tug.t * 100}%`, top: -3, bottom: -3, width: 10, marginLeft: -5, background: '#f3f5f8', borderRadius: 3, boxShadow: '0 0 0 1px #14110d' }} />
              </span>
              <span style={{ flex: 'none', color: 'var(--ink-dim)' }}>상대</span>
            </span>
          )}
          {st.versus && !allDone && ([['우리', st.versus.mine, loop.ctx.theme.player], ['상대', st.versus.theirs, '#ff5c5c']] as const).map(([who, n, col]) => (
            <span key={who} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
              <span style={{ width: 26, flex: 'none', color: 'var(--ink-dim)' }}>{who}</span>
              <span style={{ flex: 1, height: 8, background: 'var(--bg)', position: 'relative' }}>
                <span className="hud-bar" style={{ display: 'block', height: '100%', width: `${(n / st.versus!.goal) * 100}%`, background: col }} />
                {/* 막판이 시작되는 자리 */}
                <span aria-hidden style={{ position: 'absolute', left: '80%', top: -2, bottom: -2, width: 2, background: 'var(--ink-dim)' }} />
              </span>
              <b className="tnum" style={{ width: 30, flex: 'none', textAlign: 'right' }}>{n}</b>
            </span>
          ))}
          {(open || !!loop.ctx.mission.timeLimit || st.pin) && st.detail && !allDone && (
            <span className="tnum" style={{ fontSize: 13, color: st.warn ? '#ff7a5c' : 'var(--ink-dim)', fontWeight: st.warn ? 700 : undefined, textAlign: 'left' }}>{st.detail}</span>
          )}
        </>
      )}
      {bonus.length > 0 && !open && (
        <span style={{ fontSize: 12, color: 'var(--ink-dim)', textAlign: 'left' }}>보너스 {bonusDone}/{bonus.length} 달성, 눌러서 보기</span>
      )}
      {bonus.length > 0 && open && (
        <div style={{ display: 'grid', gap: 2, paddingTop: st ? 6 : 0, borderTop: st ? '1px solid var(--line)' : undefined, textAlign: 'left' }}>
          <span style={{ fontSize: 12, color: 'var(--ink-dim)' }}>보너스</span>
          {bonus.map((b) => {
            const status = s.bonus[b.id] ?? 'active';
            const prog = status === 'active' ? bonusProgress(s, b) : null;
            const col = status === 'done' ? 'var(--accent)' : status === 'failed' ? 'var(--ink-dim)' : 'var(--ink)';
            return (
              <div key={b.id} style={{ display: 'flex', gap: 6, fontSize: 13, color: col, textDecoration: status === 'failed' ? 'line-through' : undefined }}>
                <span aria-hidden style={{ width: 12, flex: 'none', display: 'inline-grid' }}><Icon name={MARK[status]} size={12} /></span>
                <span style={{ flex: 1, minWidth: 0 }}>{b.label}</span>
                {prog && <span className="tnum" style={{ color: 'var(--ink-dim)', whiteSpace: 'nowrap' }}>{prog}</span>}
              </div>
            );
          })}
        </div>
      )}
    </button>
  );
}

/** 5.4 외전 진드기 대축제: 연속 처치 수. 끊기기 전까지 남은 시간을 막대로 */
export function ComboMeter({ loop }: { loop: GameLoop }) {
  const w = loop.ctx.mission.combo?.window;
  if (!w) return null;
  const s = loop.state;
  const c = s.combo;
  const n = c?.n ?? 0;
  const left = c && n > 0 ? Math.max(0, 1 - (s.time - c.lastAt) / w) : 0;
  const hot = n >= 30 ? '#ff6b9a' : n >= 10 ? 'var(--accent)' : 'var(--ink)';
  return (
    <div className="cut hud-panel" style={{ display: 'grid', gap: 3, padding: '6px 10px', minWidth: 150 }} aria-live="off">
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span style={{ fontSize: 12, color: 'var(--ink-dim)' }}>연속 처치</span>
        <b className="tnum" style={{ fontSize: n >= 10 ? 24 : 20, color: hot, lineHeight: 1 }}>{n}</b>
        <span className="tnum" style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--ink-dim)' }}>최고 {c?.best ?? 0}</span>
      </div>
      <span style={{ height: 4, background: 'var(--bg)' }}>
        <span style={{ display: 'block', height: '100%', width: `${left * 100}%`, background: hot }} />
      </span>
    </div>
  );
}

/* ───────────── 설명 카드 (길게 누르기) ───────────── */

const TARGET_TEXT = { point: '지도의 한 지점', line: '직선 방향', global: '전장 전체 (조준 없음)' } as const;

export type InfoTarget =
  | { kind: 'skill'; slot: number; cost: number; auto: boolean; cooldown: Fact; /** 지금 피해와 크기 */ power: Fact[] }
  | { kind: 'unit'; id: string; cost: { alloy: number; ether: number }; auto: boolean; facts: Fact[] }
  | { kind: 'pad'; key: PadKey }
  | { kind: 'mechanic'; title: string; body: string; how: string; auto?: boolean; art?: string; /** 지금 수치 */ facts?: Fact[] }
  | { kind: 'hero'; title: string; body: string; how: string; facts: Fact[]; face: string }
  | { kind: 'income'; alloy: { base: number; nodes: number; total: number }; ether: number;
      earned: { base: number; nodes: number; salvage: number; waves: number }; nodesOwned: number; nodesTotal: number };

/** 위치: 스킬 = 오른쪽 아래(스킬 줄 위), 병종 = 오른쪽 아래, 지휘 패드 = 왼쪽 아래 */
export function InfoCard({ target, skillIdAt, onToggleAuto, onClose }: {
  target: InfoTarget; skillIdAt: (slot: number) => string | undefined; onToggleAuto: () => void; onClose: () => void;
}) {
  let title = '', body: ReactNode = null, facts: Fact[] = [], autoLabel: string | null = null, auto = false;
  let pos: CSSProperties = {};
  let icon: ReactNode = null;
  if (target.kind === 'skill') {
    const sk: SkillDef | undefined = skillById.get(skillIdAt(target.slot) ?? '');
    if (!sk) return null;
    title = sk.name;
    icon = <span style={{ color: 'var(--accent)' }}><SkillIcon id={sk.id} glyph={sk.glyph} size={44} /></span>;
    body = sk.description;
    facts = [...target.power, ['에테르', `${target.cost}`], target.cooldown, ['조준', TARGET_TEXT[sk.targeting.type]]];
    autoLabel = '자동 사용'; auto = target.auto;
    pos = { bottom: 220, right: 8 };
  } else if (target.kind === 'unit') {
    const u: UnitDef | undefined = unitById.get(target.id);
    if (!u) return null;
    title = u.name;
    icon = <span style={S.art}><UnitThumb id={u.id} shape={u.visual.hull} size={50} /></span>;
    body = u.description;
    facts = [
      ['비용', `자재 ${target.cost.alloy}${target.cost.ether ? ` · 에테르 ${target.cost.ether}` : ''}`],
      ['역할', roleOf(u) === 'front' ? '전열' : '후열'],
      ...target.facts,
    ];
    autoLabel = '자동 생산'; auto = target.auto;
    pos = { bottom: 160, right: 8 };
  } else if (target.kind === 'income') {
    const e = target.earned;
    const r = (n: number) => Math.round(n);
    title = '자원 수입';
    body = (
      <>
        자재는 네 가지 길로 들어옵니다. <b>기지 보급</b>과 <b>자재 광맥</b>(점령)은 초당 계속 들어오고 '채굴기 증설'로 늘어납니다.
        적을 잡으면 떨어지는 <b>잔해</b>는 아군이 근처를 지나가야 주워지며 30초 뒤 사라집니다. 공세 하나를 끝까지 막으면 <b>격퇴 보급</b>을 한 번에 받습니다.
      </>
    );
    facts = [
      ['지금 자재 수입', `초당 ${target.alloy.total.toFixed(1)}`],
      ['기지 보급', `초당 ${target.alloy.base.toFixed(1)}`],
      ['자재 광맥', `초당 ${target.alloy.nodes.toFixed(1)} (${target.nodesOwned}/${target.nodesTotal}곳)`],
      ['에테르 수입', `초당 ${target.ether.toFixed(1)}`],
      ['이번 전투 번 자재', `${r(e.base + e.nodes + e.salvage + e.waves)}`],
      ['└ 기지·광맥', `${r(e.base)} · ${r(e.nodes)}`],
      ['└ 잔해·격퇴 보급', `${r(e.salvage)} · ${r(e.waves)}`],
    ];
    pos = { top: 92, left: 8 };
  } else if (target.kind === 'mechanic') {
    title = target.title; body = target.body;
    if (target.art) icon = <img src={target.art} alt="" aria-hidden draggable={false} style={S.artImg} />;
    facts = [...(target.facts ?? []), ['쓰는 법', target.how]];
    if (target.auto !== undefined) { autoLabel = '자동 사용'; auto = target.auto; }
    pos = { bottom: 156, left: 'clamp(256px, 23vw, 292px)' };
  } else if (target.kind === 'hero') {
    title = target.title; body = target.body;
    icon = <span style={{ lineHeight: 0 }}><Portrait id={target.face} color="var(--accent)" size={48} /></span>;
    facts = [...target.facts, ['쓰는 법', target.how]];
    pos = { bottom: 156, left: 'clamp(256px, 23vw, 292px)' };
  } else {
    const h = target.key === 'attackMove' && loadTapAttack() ? PLAIN_MOVE_HELP : PAD_HELP[target.key];
    title = h.title; body = h.text;
    pos = { bottom: 156, left: 'clamp(256px, 23vw, 292px)' };
  }
  return (
    <div className="cut" style={{ ...S.info, ...pos, maxHeight: `calc(100dvh - ${Number(pos.bottom ?? pos.top) + 10}px)` }} role="dialog" aria-label={`${title} 설명`}>
      {/* 긴 설명은 카드 안에서 밀어 읽는다. 제목과 닫기는 늘 위에 남는다 */}
      <div style={S.infoHead}>
        {icon}
        <b style={{ fontSize: 18, flex: 1 }}>{title}</b>
        <button className="cbtn" style={{ minWidth: 48, minHeight: 48, padding: 0 }} onClick={onClose} aria-label="설명 닫기"><Icon name="close" size={18} /></button>
      </div>
      <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, whiteSpace: 'pre-line' }}>{body}</p>
      {facts.length > 0 && target.kind === 'income' && (
        <div style={{ display: 'grid', gap: 2, padding: '8px 10px', background: 'var(--bg)' }}>
          {facts.map(([k, v]) => (
            <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 14, color: k.startsWith('└') ? 'var(--ink-dim)' : 'var(--ink)', paddingLeft: k.startsWith('└') ? 10 : 0 }}>
              <span>{k.replace('└ ', '')}</span><span className="tnum">{v}</span>
            </div>
          ))}
        </div>
      )}
      {facts.length > 0 && target.kind !== 'income' && (
        <div style={S.facts}>
          {facts.map(([k, v, base]) => (
            <div key={k} style={{ display: 'grid', lineHeight: 1.25, gridColumn: k === '비용' || k === '쓰는 법' ? '1 / -1' : undefined }}>
              <span style={{ fontSize: 12, color: 'var(--ink-dim)' }}>{k}</span>
              <span className="tnum" style={{ fontSize: 14, color: base ? 'var(--accent)' : undefined }}>{v}</span>
              {base && <span className="tnum" style={{ fontSize: 12, color: 'var(--ink-dim)' }}>기본 {base}</span>}
            </div>
          ))}
        </div>
      )}
      {autoLabel && (
        <button className="cbtn cut" aria-pressed={auto} onClick={onToggleAuto}
          style={{ minHeight: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 16px', boxShadow: auto ? 'inset 0 0 0 2px var(--accent)' : 'inset 0 0 0 1px var(--line)' }}>
          <span>{autoLabel}</span>
          <b style={{ color: auto ? 'var(--accent)' : 'var(--ink-dim)' }}>{auto ? '켜짐' : '꺼짐'}</b>
        </button>
      )}
      {autoLabel && (
        <span style={{ fontSize: 13, color: 'var(--ink-dim)', lineHeight: 1.45 }}>
          {target.kind === 'skill'
            ? '켜 두면 상황을 보고 알아서 씁니다 (적이 몰렸을 때 공격, 아군이 다쳤을 때 회복 등).'
            : target.kind === 'mechanic'
            ? 'AI 아군 사령관과 같은 판단으로 1초마다 살펴 씁니다 (병력이 적과 맞붙었을 때, 충전이 다 찼을 때 등). 직접 눌러 써도 됩니다.'
            : '켜 둔 병종들을 번갈아 생산해 대기열을 2칸으로 유지합니다. 스킬용 에테르 30은 남겨 둡니다.'}
        </span>
      )}
    </div>
  );
}

const S = {
  pad: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr)) minmax(0, 0.8fr)', gridAutoRows: '1fr', gridAutoFlow: 'row dense', gap: 2, height: '100%', width: 'clamp(244px, 21vw, 282px)', pointerEvents: 'auto' },
  padBtn: { minHeight: 44, minWidth: 0, padding: '0 2px', display: 'grid', justifyItems: 'center', alignContent: 'center', gap: 0, lineHeight: 1.15, fontSize: 14 },
  sub: { fontSize: 12, color: 'var(--ink-dim)' },
  edge: {
    position: 'absolute', transform: 'translate(-50%, -50%)', display: 'flex', alignItems: 'center', gap: 4,
    minHeight: 44, minWidth: 0, padding: '0 10px', background: 'rgba(16,23,34,0.88)', zIndex: 3,
  },
  infoHead: { display: 'flex', alignItems: 'center', gap: 10, position: 'sticky', top: -12, margin: '-12px -14px 0', padding: '12px 14px 6px', background: 'rgb(16,23,34)', zIndex: 1 },
  info: { position: 'absolute', overflowY: 'auto', overscrollBehavior: 'contain', wordBreak: 'keep-all', zIndex: 8, width: 'min(360px, 40vw)', display: 'grid', gap: 10, padding: '12px 14px', background: 'rgba(16,23,34,0.97)', outline: '1px solid var(--accent)', outlineOffset: -1, pointerEvents: 'auto' },
  art: { width: 50, height: 50, overflow: 'hidden', background: 'var(--bg)', lineHeight: 0 },
  artImg: { width: 48, height: 48, borderRadius: 6 },
  facts: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: '6px 10px', padding: '8px 10px', background: 'var(--bg)' },
  goalRow: { display: 'flex', gap: 4, padding: '0 6px 6px', pointerEvents: 'auto' },
  goalBtn: { position: 'relative', flex: 1, minWidth: 0, minHeight: 44, padding: '0 6px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, fontSize: 13, whiteSpace: 'nowrap' },
  obj: { display: 'grid', gap: 5, padding: '8px 14px', width: 'clamp(240px, 24vw, 320px)', minHeight: 48, pointerEvents: 'auto', color: 'var(--ink)', font: 'inherit' },
} satisfies Record<string, CSSProperties>;
