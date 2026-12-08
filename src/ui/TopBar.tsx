/**
 * 상단 HUD — 궤도 사령부 콘솔.
 * 왼쪽: 자원 계기 / 가운데: 위협 방위 다이얼(다음 공세 방향·남은 시간) / 오른쪽: 상단 패널 스킬 · 배속
 * 강조색은 주력 사령관 색(--accent)을 따른다.
 */
import type { CSSProperties, ReactNode } from 'react';
import { skillById } from '../data/registry';
import type { GameSpeed, ResourceCost, SkillSlotState, WaveForecast } from '../engine/types';

const DIR: Record<string, { label: string; deg: number }> = {
  north: { label: '북쪽', deg: 0 }, northEast: { label: '북동쪽', deg: 45 },
  east: { label: '동쪽', deg: 90 }, southEast: { label: '남동쪽', deg: 135 },
  south: { label: '남쪽', deg: 180 }, southWest: { label: '남서쪽', deg: 225 },
  west: { label: '서쪽', deg: 270 }, northWest: { label: '북서쪽', deg: 315 },
};

/** 다이얼 링이 줄어들기 시작하는 시점(초). 이보다 멀면 링이 가득 찬 상태 */
const DIAL_WINDOW = 60;
const URGENT = 15;

export const fmtTime = (sec: number) => {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

interface Props {
  time: number;
  resources: ResourceCost;
  forecast: WaveForecast[];
  skills: SkillSlotState[];
  skillCost: (slot: number) => number;
  aimingSlot: number | null;
  speed: GameSpeed;
  onSkill: (slot: number) => void;
  onSpeed: (s: GameSpeed) => void;
  onExit: () => void;
}

export function TopBar(p: Props) {
  return (
    <div style={S.bar}>
      <Resources resources={p.resources} time={p.time} />
      <ThreatDial forecast={p.forecast} />
      <div style={S.skills}>
        {p.skills.map((slot, i) => (
          <SkillButton key={slot.skillId} slot={slot} cost={p.skillCost(i)} ether={p.resources.ether}
            aiming={p.aimingSlot === i} onPress={() => p.onSkill(i)} />
        ))}
      </div>
      <div className="cut" style={S.speedGroup} role="group" aria-label="게임 속도">
        {([0, 1, 2] as GameSpeed[]).map((sp) => (
          <button key={sp} className="cbtn tnum" style={S.speedBtn} aria-pressed={p.speed === sp}
            onClick={() => p.onSpeed(sp)} aria-label={sp === 0 ? '일시정지' : `${sp}배속`}>
            {sp === 0 ? <PauseGlyph /> : `${sp}x`}
          </button>
        ))}
      </div>
      <button className="cbtn cut" style={S.exit} onClick={p.onExit} aria-label="나가기">✕</button>
    </div>
  );
}

/* ───────────── 자원 계기 ───────────── */

function Resources({ resources, time }: { resources: ResourceCost; time: number }) {
  return (
    <div className="cut" style={S.res}>
      <Meter glyph={<svg width="16" height="16" viewBox="0 0 16 16"><path d="M8 1 14 4.5v7L8 15 2 11.5v-7Z" fill="var(--alloy)" /></svg>}
        label="합금" value={Math.floor(resources.alloy)} color="var(--alloy)" />
      <Meter glyph={<svg width="16" height="16" viewBox="0 0 16 16"><path d="M8 1 14 8 8 15 2 8Z" fill="var(--ether)" /></svg>}
        label="에테르" value={Math.floor(resources.ether)} color="var(--ether)" />
      <div style={{ display: 'grid', lineHeight: 1.1, paddingLeft: 12, borderLeft: '1px solid var(--line)' }}>
        <span style={S.small}>작전 시간</span>
        <span className="tnum" style={{ fontSize: 18, fontWeight: 600 }}>{fmtTime(time)}</span>
      </div>
    </div>
  );
}

function Meter({ glyph, label, value, color }: { glyph: ReactNode; label: string; value: number; color: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 92 }}>
      {glyph}
      <div style={{ display: 'grid', lineHeight: 1.1 }}>
        <span style={S.small}>{label}</span>
        <span className="tnum" style={{ fontSize: 18, fontWeight: 700, color }}>{value}</span>
      </div>
    </div>
  );
}

/* ───────────── 위협 방위 다이얼 ───────────── */

function ThreatDial({ forecast }: { forecast: WaveForecast[] }) {
  const next = forecast[0];
  const after = forecast[1];
  if (!next) {
    return <div className="cut" style={{ ...S.threat, color: 'var(--ink-dim)' }}>예고된 공세가 없습니다</div>;
  }
  const dir = next.direction ? DIR[next.direction] : undefined;
  const urgent = next.secondsUntil <= URGENT;
  const tone = urgent ? 'var(--threat)' : '#f0b45a';
  const frac = Math.min(1, next.secondsUntil / DIAL_WINDOW);
  const R = 22;
  const C = 2 * Math.PI * R;
  return (
    <div className="cut" style={{ ...S.threat, boxShadow: `inset 0 0 0 1px ${urgent ? 'var(--threat)' : 'var(--line)'}` }}
      role="status" aria-label={`다음 공세 ${dir?.label ?? ''} ${Math.ceil(next.secondsUntil)}초 후`}>
      <svg width="56" height="56" viewBox="-28 -28 56 56" aria-hidden>
        <circle r={R} fill="none" stroke="var(--line)" strokeWidth="4" />
        {/* 남은 시간 링: 12시 방향에서 시계 방향으로 줄어든다 */}
        <circle r={R} fill="none" stroke={tone} strokeWidth="4" strokeLinecap="butt"
          strokeDasharray={`${C * frac} ${C}`} transform="rotate(-90)" />
        {[0, 90, 180, 270].map((d) => (
          <line key={d} x1="0" y1={-R + 7} x2="0" y2={-R + 11} stroke="var(--ink-dim)" strokeWidth="1.5" transform={`rotate(${d})`} />
        ))}
        {/* 방위 바늘: 적이 오는 방향을 가리킨다 (지도 위쪽 = 북) */}
        <g transform={`rotate(${dir?.deg ?? 0})`}>
          <path d="M0 -15 L5 2 L0 -1 L-5 2 Z" fill={tone} />
        </g>
        <circle r="2.5" fill="var(--ink)" />
      </svg>
      <div style={{ display: 'grid', lineHeight: 1.2, minWidth: 0 }}>
        <span style={S.small}>다음 공세는 {dir?.label ?? '방향 미상'}에서</span>
        <span style={{ fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{next.label}</span>
        {after && <span style={{ ...S.small, whiteSpace: 'nowrap' }}>그다음 {after.direction ? DIR[after.direction]?.label : ''} {fmtTime(after.secondsUntil)}</span>}
      </div>
      <strong className="tnum" style={{ fontSize: 24, marginLeft: 'auto', paddingLeft: 10, color: urgent ? 'var(--threat)' : 'var(--ink)' }}>
        {fmtTime(next.secondsUntil)}
      </strong>
    </div>
  );
}

/* ───────────── 스킬 버튼 ───────────── */

function SkillButton({ slot, cost, ether, aiming, onPress }: {
  slot: SkillSlotState; cost: number; ether: number; aiming: boolean; onPress: () => void;
}) {
  const sk = skillById.get(slot.skillId);
  if (!sk) return null;
  const cd = slot.cooldownLeft;
  const frac = cd > 0 ? cd / sk.cooldown : 0;
  const noEther = ether < cost;
  const ready = cd <= 0 && !noEther;
  return (
    <button className="cbtn cut" aria-pressed={aiming} onClick={onPress} aria-label={`${sk.name} 스킬`}
      style={{ ...S.skill, boxShadow: aiming ? 'inset 0 0 0 2px #fff' : ready ? 'inset 0 0 0 2px var(--accent)' : 'inset 0 0 0 1px var(--line)' }}>
      {/* 쿨타임: 시계 방향으로 걷히는 부채꼴 덮개 */}
      {frac > 0 && <span style={{ ...S.sweep, background: `conic-gradient(rgba(6,10,15,0.72) ${frac * 360}deg, transparent 0)` }} />}
      <span style={{ fontSize: 22, position: 'relative', color: ready ? 'var(--accent)' : 'var(--ink-dim)' }}>{sk.glyph}</span>
      <span style={{ fontSize: 13, position: 'relative', whiteSpace: 'nowrap' }}>{sk.name}</span>
      <span className="tnum" style={{ fontSize: 13, position: 'relative', color: cd > 0 ? 'var(--ink)' : noEther ? 'var(--threat)' : 'var(--ether)' }}>
        {cd > 0 ? `${Math.ceil(cd)}초` : `에테르 ${cost}`}
      </span>
    </button>
  );
}

function PauseGlyph() {
  return <svg width="14" height="16" viewBox="0 0 14 16" aria-hidden><rect x="1" y="1" width="4" height="14" fill="currentColor" /><rect x="9" y="1" width="4" height="14" fill="currentColor" /></svg>;
}

const S = {
  bar: { position: 'absolute', top: 0, left: 0, right: 0, display: 'flex', alignItems: 'stretch', gap: 8, padding: 8, zIndex: 5, pointerEvents: 'none' },
  res: { display: 'flex', alignItems: 'center', gap: 14, padding: '6px 14px', background: 'rgba(19,29,40,0.92)', pointerEvents: 'auto' },
  small: { fontSize: 13, color: 'var(--ink-dim)' },
  threat: { display: 'flex', alignItems: 'center', gap: 10, padding: '4px 14px 4px 8px', minWidth: 300, maxWidth: 380, flex: '0 1 380px', marginRight: 'auto', background: 'rgba(19,29,40,0.92)', pointerEvents: 'auto' },
  skills: { display: 'flex', gap: 8, pointerEvents: 'auto' },
  skill: { position: 'relative', overflow: 'hidden', display: 'grid', justifyItems: 'center', alignContent: 'center', gap: 1, minWidth: 96, minHeight: 68, padding: '4px 10px' },
  sweep: { position: 'absolute', inset: 0 },
  speedGroup: { display: 'flex', background: 'var(--panel)', pointerEvents: 'auto' },
  speedBtn: { minWidth: 58, padding: 0, fontSize: 17, display: 'grid', placeItems: 'center' },
  exit: { minWidth: 58, padding: 0, fontSize: 18, pointerEvents: 'auto' },
} satisfies Record<string, CSSProperties>;
