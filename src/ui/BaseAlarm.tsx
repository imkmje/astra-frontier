/**
 * 5.124 기지 경보: 본기지가 맞는 동안 위쪽 가운데에 뜬다.
 * 왼쪽을 누르면 화면이 기지로 옮겨 가고, [전군 방어]를 누르면 병력이 모두 기지로 돌아와 싸운다.
 * 5.129 [일부만 방어]: 기지에 가까운 병력부터 막기에 충분한 만큼만 돌아온다. 나머지는 하던 일을 계속한다.
 * 5.132 포격 경보: 내 병력이 붉은 예고 원 안에 있으면 그 아래에 뜬다. [피하기]를 누르면 원 밖으로 물러났다가 돌아온다.
 */
import type { CSSProperties } from 'react';
import type { BattleCtx } from '../engine/combat';
import { baseAlarmOf } from '../engine/radio';
import { strikeAlarmOf } from '../engine/dodge';
import { KeyHint } from './KeyHint';
import type { BattleState, Vec2 } from '../engine/types';

export function BaseAlarm({ state: s, ctx, onLook, onDefend }: { state: BattleState; ctx: BattleCtx; onLook: (p: Vec2) => void; onDefend: (some: boolean) => void }) {
  const a = baseAlarmOf(s, ctx);
  if (!a) return null;
  return (
    <div className="cut" style={S.wrap} role="alert" data-hud>
      <button className="cbtn cut" style={S.look} onClick={() => onLook(a.pos)} aria-label="기지로 화면 옮기기">
        <b>기지 공격받는 중</b>
        <span style={S.hp}>내구 {Math.max(1, Math.round(a.ratio * 100))}%</span>
      </button>
      <button className="cbtn cut" data-st="alarm" style={S.defend} onClick={() => onDefend(false)}>전군 방어<KeyHint action="defendBase" style={{ right: 6, bottom: 16 }} /></button>
      <button className="cbtn cut" style={{ ...S.defend, ...S.some }} onClick={() => onDefend(true)}>일부만 방어<KeyHint action="defendSome" style={{ right: 6, bottom: 16 }} /></button>
    </div>
  );
}

export function StrikeAlarm({ state: s, onLook, onDodge }: { state: BattleState; onLook: (p: Vec2) => void; onDodge: () => void }) {
  const a = strikeAlarmOf(s);
  if (!a) return null;
  return (
    <div className="cut" style={S.wrap} role="alert" data-hud>
      <button className="cbtn cut" style={S.look} onClick={() => onLook(a.pos)} aria-label="포격이 떨어질 곳으로 화면 옮기기">
        <b>포격 {Math.ceil(a.left)}초 전</b>
        <span style={S.hp}>위험한 병력 {a.count}기</span>
      </button>
      <button className="cbtn cut" data-st="alarm" style={S.defend} onClick={onDodge}>피하기<KeyHint action="dodge" style={{ right: 6, bottom: 16 }} /></button>
    </div>
  );
}

const S = {
  wrap: { display: 'flex', gap: 6, padding: 4, background: 'rgba(40,12,8,0.88)', border: '1px solid #ff6a4a', borderRadius: 6, pointerEvents: 'auto', zIndex: 4 },
  look: { minHeight: 48, padding: '0 14px', display: 'flex', alignItems: 'center', gap: 10, color: '#ffd2c4', whiteSpace: 'nowrap', fontSize: 15 },
  hp: { fontVariantNumeric: 'tabular-nums', color: '#ff9a7c' },
  defend: { position: 'relative', minHeight: 48, minWidth: 96, padding: '0 30px 0 14px', fontWeight: 700, color: '#1a0d08', background: '#ff9a5c', whiteSpace: 'nowrap', fontSize: 15 },
  some: { color: '#ffd2c4', background: 'rgba(255,154,92,0.18)' },
} satisfies Record<string, CSSProperties>;
