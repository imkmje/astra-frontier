/** 상단 HUD: 자원 · 공세 예고 · 상단 패널 스킬 · 배속 */
import type { CSSProperties } from 'react';
import { skillById } from '../data/registry';
import type { GameSpeed, ResourceCost, SkillSlotState, WaveForecast } from '../engine/types';

const DIR: Record<string, { label: string; arrow: string }> = {
  north: { label: '북쪽', arrow: '↑' }, northEast: { label: '북동쪽', arrow: '↗' },
  east: { label: '동쪽', arrow: '→' }, southEast: { label: '남동쪽', arrow: '↘' },
  south: { label: '남쪽', arrow: '↓' }, southWest: { label: '남서쪽', arrow: '↙' },
  west: { label: '서쪽', arrow: '←' }, northWest: { label: '북서쪽', arrow: '↖' },
};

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
  themeColor: string;
  onSkill: (slot: number) => void;
  onSpeed: (s: GameSpeed) => void;
  onExit: () => void;
}

export function TopBar(p: Props) {
  const next = p.forecast[0];
  const dir = next?.direction ? DIR[next.direction] : undefined;
  const urgent = next && next.secondsUntil <= 15;
  return (
    <div style={S.bar}>
      <div style={S.group}>
        <span style={S.res}><b style={{ color: '#c9d4df' }}>합금</b> {Math.floor(p.resources.alloy)}</span>
        <span style={S.res}><b style={{ color: '#b07cff' }}>에테르</b> {Math.floor(p.resources.ether)}</span>
        <span style={{ ...S.res, color: '#7d8a98' }}>⏱ {fmtTime(p.time)}</span>
      </div>

      <div style={{ ...S.forecast, borderColor: urgent ? '#ff6b6b' : '#2b3a4c' }}>
        {next ? (
          <>
            <span style={{ fontSize: 26, color: urgent ? '#ff6b6b' : '#f0a03c', width: 26, textAlign: 'center' }}>{dir?.arrow ?? '!'}</span>
            <div style={{ display: 'grid', lineHeight: 1.2 }}>
              <span style={{ fontSize: 13, color: '#9aa7b4' }}>다음 공세 · {dir?.label ?? '미상'}</span>
              <span style={{ fontSize: 15 }}>{next.label}</span>
            </div>
            <strong style={{ fontSize: 22, marginLeft: 8, color: urgent ? '#ff6b6b' : '#d8e2ec', fontVariantNumeric: 'tabular-nums' }}>
              {fmtTime(next.secondsUntil)}
            </strong>
          </>
        ) : <span style={{ color: '#7d8a98' }}>예고된 공세 없음</span>}
      </div>

      <div style={S.group}>
        {p.skills.map((slot, i) => {
          const sk = skillById.get(slot.skillId);
          if (!sk) return null;
          const cost = p.skillCost(i);
          const cd = slot.cooldownLeft;
          const noEther = p.resources.ether < cost;
          const ready = cd <= 0 && !noEther;
          const aiming = p.aimingSlot === i;
          const frac = cd > 0 ? cd / sk.cooldown : 0;
          return (
            <button key={slot.skillId} style={{
              ...S.skill,
              borderColor: aiming ? '#ffffff' : ready ? p.themeColor : '#33475e',
              background: aiming ? '#2a3d52' : '#17222f',
              opacity: ready || aiming ? 1 : 0.75,
            }} onClick={() => p.onSkill(i)} aria-label={`${sk.name} 스킬`}>
              {/* 쿨타임: 아래에서 위로 차오르는 대신 위에서 아래로 줄어드는 덮개 */}
              {frac > 0 && <span style={{ ...S.cdCover, height: `${frac * 100}%` }} />}
              <span style={{ fontSize: 22, position: 'relative' }}>{sk.glyph}</span>
              <span style={{ fontSize: 12, position: 'relative', whiteSpace: 'nowrap' }}>{sk.name}</span>
              <span style={{ fontSize: 12, position: 'relative', color: noEther ? '#ff6b6b' : '#b07cff' }}>
                {cd > 0 ? `${Math.ceil(cd)}초` : `에테르 ${cost}`}
              </span>
            </button>
          );
        })}
      </div>

      <div style={S.group}>
        {([0, 1, 2] as GameSpeed[]).map((sp) => (
          <button key={sp} style={{ ...S.speed, ...(p.speed === sp ? S.speedOn : null) }} onClick={() => p.onSpeed(sp)}
            aria-label={sp === 0 ? '일시정지' : `${sp}배속`}>
            {sp === 0 ? '❚❚' : `${sp}x`}
          </button>
        ))}
        <button style={S.speed} onClick={p.onExit} aria-label="나가기">✕</button>
      </div>
    </div>
  );
}

const S = {
  bar: { position: 'absolute', top: 0, left: 0, right: 0, display: 'flex', alignItems: 'center', gap: 12, padding: '8px 10px', background: 'linear-gradient(#0d141cee, #0d141c99)', borderBottom: '1px solid #223040', zIndex: 5 },
  group: { display: 'flex', alignItems: 'center', gap: 8 },
  res: { fontSize: 16, fontVariantNumeric: 'tabular-nums', minWidth: 74 },
  forecast: { display: 'flex', alignItems: 'center', gap: 10, padding: '4px 14px', minHeight: 52, border: '1px solid', borderRadius: 10, background: '#121b25', marginRight: 'auto' },
  skill: { position: 'relative', overflow: 'hidden', display: 'grid', justifyItems: 'center', alignContent: 'center', gap: 1, minWidth: 92, minHeight: 64, padding: '4px 8px', color: '#d8e2ec', border: '2px solid', borderRadius: 12, font: 'inherit' },
  cdCover: { position: 'absolute', left: 0, right: 0, top: 0, background: 'rgba(5,9,14,0.65)' },
  speed: { minWidth: 56, minHeight: 56, fontSize: 17, fontWeight: 700, background: '#17222f', color: '#d8e2ec', border: '1px solid #33475e', borderRadius: 10, font: 'inherit' },
  speedOn: { background: '#2f4a63', borderColor: '#7fc8ff', color: '#ffffff' },
} satisfies Record<string, CSSProperties>;
