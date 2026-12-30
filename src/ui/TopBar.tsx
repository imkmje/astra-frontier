/**
 * 상단 HUD — 궤도 사령부 콘솔.
 * 왼쪽: 자원 계기 / 가운데: 위협 방위 다이얼(다음 공세 방향·남은 시간) / 오른쪽: 상단 패널 스킬 · 배속
 * 강조색은 주력 사령관 색(--accent)을 따른다.
 */
import { Icon } from './Icon';
import { KeyHint } from './KeyHint';
import type { KeyAction } from './keybinds';
import type { CSSProperties, ReactNode } from 'react';
import { Num } from './Num';
import { HoldButton } from './HoldButton';
import { SkillIcon, paintedIcon } from './SkillIcon';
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

interface SkillProps {
  skills: SkillSlotState[];
  skillCost: (slot: number) => number;
  aimingSlot: number | null;
  onSkill: (slot: number) => void;
  /** 자동으로 쓰도록 지정한 스킬 id */
  autoSkills: string[];
  /** 길게 눌렀을 때: 설명 카드 */
  onSkillInfo: (slot: number) => void;
  /** (4.24) 스킬 자동 사용 한 번에 켜기/끄기 */
  onAutoAll?: () => void;
}

interface Props {
  time: number;
  resources: ResourceCost;
  forecast: WaveForecast[];
  speed: GameSpeed;
  onSpeed: (s: GameSpeed) => void;
  /** 초당 수입 (자재·에테르) */
  rates: { alloy: number; ether: number };
  /** 자원 칸을 누르면: 수입 내역 */
  onIncome: () => void;
  onExit: () => void;
}

export function TopBar(p: Props) {
  return (
    <div style={S.bar} data-hud>
      <Resources resources={p.resources} rates={p.rates} onIncome={p.onIncome} />
      <ThreatDial forecast={p.forecast} />
      <div className="cut hud-panel hud-seg" style={S.speedGroup} role="group" aria-label="게임 속도">
        {([0, 1, 2] as GameSpeed[]).map((sp) => (
          <button key={sp} className="cbtn tnum" style={S.speedBtn} aria-pressed={p.speed === sp}
            onClick={() => p.onSpeed(sp)} aria-label={sp === 0 ? '일시정지' : `${sp}배속`}>
            {sp === 0 ? <PauseGlyph /> : `${sp}x`}
            {sp !== 1 && <KeyHint action={sp === 0 ? 'pause' : 'speed'} style={{ right: 1, bottom: 1, fontSize: 9, lineHeight: '12px', minWidth: 12 }} />}
          </button>
        ))}
      </div>
      <button className="cbtn cut" style={S.exit} onClick={p.onExit} aria-label="나가기"><Icon name="close" size={20} /></button>
    </div>
  );
}

/* ───────────── 자원 계기 ───────────── */

function Resources({ resources, rates, onIncome }: { resources: ResourceCost; rates: { alloy: number; ether: number }; onIncome: () => void }) {
  return (
    <HoldButton className="cbtn cut" style={S.res} onTap={onIncome} onHold={onIncome} ariaLabel="자원, 눌러서 수입 내역 보기">
      <Meter glyph={<svg width="16" height="16" viewBox="0 0 16 16"><path d="M8 1 14 4.5v7L8 15 2 11.5v-7Z" fill="var(--alloy)" /></svg>}
        label="자재" value={Math.floor(resources.alloy)} color="var(--alloy)" rate={rates.alloy} />
      <Meter glyph={<svg width="16" height="16" viewBox="0 0 16 16"><path d="M8 1 14 8 8 15 2 8Z" fill="var(--ether)" /></svg>}
        label="에테르" value={Math.floor(resources.ether)} color="var(--ether)" rate={rates.ether} />
    </HoldButton>
  );
}

function Meter({ glyph, label, value, color, rate }: { glyph: ReactNode; label: string; value: number; color: string; rate: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 66 }}>
      {glyph}
      <div style={{ display: 'grid', lineHeight: 1.1 }}>
        <span style={{ ...S.small, whiteSpace: 'nowrap' }}>{label} <span className="tnum" style={{ color }}>+{rate.toFixed(1)}/초</span></span>
        <Num style={{ fontSize: 18, fontWeight: 700, color }}>{value}</Num>
      </div>
    </div>
  );
}

/* ───────────── 위협 방위 다이얼 ───────────── */

function ThreatDial({ forecast }: { forecast: WaveForecast[] }) {
  const next = forecast[0];
  const after = forecast[1];
  if (!next) {
    return <div className="cut hud-panel" style={{ ...S.threat, flex: 'none', minHeight: 44, padding: '4px 16px', color: 'var(--ink-dim)' }}>예고된 공세가 없습니다</div>;
  }
  const dir = next.direction ? DIR[next.direction] : undefined;
  const urgent = next.secondsUntil <= URGENT;
  const tone = urgent ? 'var(--threat)' : 'var(--ink)';
  const frac = Math.min(1, next.secondsUntil / DIAL_WINDOW);
  const R = 22;
  const C = 2 * Math.PI * R;
  return (
    <div className="cut hud-panel" style={S.threat} data-st={urgent ? 'warn' : undefined}
      role="status" aria-label={`다음 공세 ${dir?.label ?? ''}${next.under ? ' 땅속' : ''} ${Math.ceil(next.secondsUntil)}초 후`}>
      <svg className="tb-compass" width="56" height="56" viewBox="-28 -28 56 56" aria-hidden style={{ flex: 'none' }}>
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
      <div style={{ display: 'grid', lineHeight: 1.2, minWidth: 0, overflow: 'hidden' }}>
        <span style={{ ...S.small, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>다음: {next.label}</span>
        <span style={{ fontSize: 16, fontWeight: 700, color: tone, whiteSpace: 'nowrap' }}>{dir ? `${dir.label}${next.under ? ' 땅속' : ''}에서` : '방향을 모릅니다'}</span>
        {after && <span style={{ ...S.small, whiteSpace: 'nowrap', display: 'flex', gap: 4, minWidth: 0 }}><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>그다음 {after.direction ? DIR[after.direction]?.label : ''}</span><span className="tnum" style={{ flex: 'none' }}><Num>{fmtTime(after.secondsUntil)}</Num></span></span>}
      </div>
      <strong className="tnum tb-clock" style={{ marginLeft: 'auto', paddingLeft: 8, color: urgent ? 'var(--threat)' : 'var(--ink)' }}>
        <Num>{fmtTime(next.secondsUntil)}</Num>
      </strong>
    </div>
  );
}

/* ───────────── 스킬 줄 (4.4: 엄지가 닿는 오른쪽 아래, 생산 카드 위) ───────────── */

export function SkillBar(p: SkillProps & { ether: number }) {
  return (
    <div style={S.skills} data-hud aria-label="스킬">
      {p.onAutoAll && p.skills.length > 0 && (() => {
        const n = p.skills.filter((k) => p.autoSkills.includes(k.skillId)).length;
        const on = n > 0;
        return (
          <button className="cbtn cut" style={{ ...S.skillAuto, color: on ? 'var(--accent)' : 'var(--ink-dim)' }} data-st={on ? 'on' : undefined}
            onClick={p.onAutoAll} aria-pressed={on}
            aria-label={on ? `스킬 자동 사용 켜짐 (${n}개). 누르면 끔` : '스킬 자동 사용 꺼짐. 누르면 모든 스킬 자동 사용'}>
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 4v4h-4" />{on && <path d="M9 12l2 2 4-4" />}
            </svg>
            <span style={{ fontSize: 12, fontWeight: 700, lineHeight: 1.1, textAlign: 'center', wordBreak: 'keep-all' }}>{on ? (n === p.skills.length ? '자동' : `자동 ${n}`) : '자동 끔'}</span>
            <KeyHint action="autoSkill" style={{ top: 2, left: 2, right: 'auto', bottom: 'auto', fontSize: 10, lineHeight: '13px', minWidth: 14 }} />
          </button>
        );
      })()}
      {p.skills.map((slot, i) => (
        <SkillButton key={slot.skillId} slot={slot} cost={p.skillCost(i)} ether={p.ether}
          aiming={p.aimingSlot === i} auto={p.autoSkills.includes(slot.skillId)} index={i}
          onPress={() => p.onSkill(i)} onHold={() => p.onSkillInfo(i)} />
      ))}
    </div>
  );
}

/* ───────────── 스킬 버튼 ───────────── */

function SkillButton({ slot, cost, ether, aiming, auto, index, onPress, onHold }: {
  slot: SkillSlotState; cost: number; ether: number; aiming: boolean; auto: boolean; index: number; onPress: () => void; onHold: () => void;
}) {
  const sk = skillById.get(slot.skillId);
  if (!sk) return null;
  const cd = slot.cooldownLeft;
  const frac = cd > 0 ? Math.min(1, cd / (slot.cooldownTotal ?? sk.cooldown)) : 0;
  const noEther = ether < cost;
  const ready = cd <= 0 && !noEther;
  return (
    <HoldButton className="cbtn cut sk-btn" ariaPressed={aiming} onTap={onPress} onHold={onHold}
      ariaLabel={`${sk.name} 스킬${auto ? ', 자동 사용 중' : ''}. 길게 누르면 설명`}
      style={S.skill} state={aiming ? 'aim' : ready ? 'ready' : undefined}>
      {auto && <span style={S.autoTag}>자동</span>}
      {index < 4 && <KeyHint action={`skill${index + 1}` as KeyAction} style={{ top: 2, left: 2, right: 'auto', bottom: 'auto' }} />}
      {/* 4.3 다시 쓸 수 있게 된 순간 한 번 반짝 */}
      {ready && <span key="ready" className="skill-ready" aria-hidden />}
      {/* 쿨타임: 시계 방향으로 걷히는 부채꼴 덮개 */}
      {frac > 0 && <span style={{ ...S.sweep, background: `conic-gradient(rgba(8,12,19,0.72) ${frac * 360}deg, transparent 0)` }} />}
      {/* 4.58: 그림만 크게. 비용은 오른쪽 위 작은 숫자, 재사용 대기는 가운데 숫자. 이름은 길게 눌러 설명에서 */}
      <span style={{ position: 'relative', color: ready ? 'var(--accent)' : 'var(--ink-dim)', opacity: cd > 0 ? 0.45 : 1 }}><SkillIcon id={sk.id} glyph={sk.glyph} size={paintedIcon(sk.id) ? 36 : 28} muted={!ready} /></span>
      {cd > 0 && <b className="tnum" style={S.cdNum}><Num>{Math.ceil(cd)}</Num></b>}
      {cost > 0 && <span className="tnum" style={{ ...S.cost, color: noEther ? 'var(--threat)' : 'var(--ether)' }}>{cost}</span>}
    </HoldButton>
  );
}

function PauseGlyph() {
  return <svg width="14" height="16" viewBox="0 0 14 16" aria-hidden><rect x="1" y="1" width="4" height="14" fill="currentColor" /><rect x="9" y="1" width="4" height="14" fill="currentColor" /></svg>;
}

const S = {
  bar: { position: 'absolute', top: 0, left: 0, right: 0, display: 'flex', alignItems: 'stretch', gap: 8, padding: 8, zIndex: 5, pointerEvents: 'none' },
  res: { flex: 'none', display: 'flex', alignItems: 'center', gap: 12, padding: '6px 12px', textAlign: 'left', pointerEvents: 'auto' },
  small: { fontSize: 13, color: 'var(--ink-dim)' },
  threat: { display: 'flex', alignItems: 'center', gap: 10, padding: '4px 14px 4px 8px', minWidth: 0, maxWidth: 380, flex: '1 1 380px', marginRight: 'auto', pointerEvents: 'auto' },
  skills: { flex: 'none', display: 'flex', gap: 8, pointerEvents: 'auto' },
  skillAuto: { position: 'relative', flex: 'none', display: 'grid', placeItems: 'center', alignContent: 'center', gap: 1, width: 48, minWidth: 48, minHeight: 52, padding: '2px' },
  skill: { flex: 'none', position: 'relative', overflow: 'hidden', display: 'grid', placeItems: 'center', width: 56, minWidth: 56, minHeight: 52, height: 52, padding: 0 },
  cost: { position: 'absolute', top: 2, right: 4, fontSize: 12, fontWeight: 700, lineHeight: 1, textShadow: '0 1px 2px #000' },
  cdNum: { position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 18, color: '#fff', textShadow: '0 1px 3px #000' },
  sweep: { position: 'absolute', inset: 0 },
  autoTag: { position: 'absolute', bottom: 2, right: 4, zIndex: 1, fontSize: 12, fontWeight: 700, color: 'var(--accent)' },
  speedGroup: { flex: 'none', display: 'flex', gap: 2, padding: 3, pointerEvents: 'auto' },
  speedBtn: { position: 'relative', flex: 'none', width: 'clamp(46px, 4.6vw, 52px)', minWidth: 46, padding: 0, fontSize: 16, display: 'grid', placeItems: 'center' },
  exit: { flex: 'none', width: 'clamp(46px, 4.6vw, 52px)', minWidth: 46, padding: 0, fontSize: 18, pointerEvents: 'auto' },
} satisfies Record<string, CSSProperties>;
