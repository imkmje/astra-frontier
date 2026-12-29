/** 스킬 강화의 화면: 강화 단추, 단계 점, 설명 창의 표, 설정 */
import { coachOn, setCoach } from './coach';
import { useEffect, useReducer, useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import { POINTS_AT, ULT_AT, ULT_UP, UP, canUpgrade, pointsLeft, rankOf, topOf, upgrade } from './grade';
import { growRows, upText } from './gradeinfo';
import { skillNow } from './dread';
import type { ArenaState, HeroSt } from './rules';
import './grade.css';

const KEY = 'astra-frontier.arena.autoGrade', pct = (v: number): string => `${Math.round(v * 100)}%`;
/** 강화를 알아서 고르게 두었나 (처음에는 직접 고른다) */
export const gradeAuto = (): boolean => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
const saveAuto = (on: boolean): void => { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* 저장이 막힌 곳 */ } };

/** 강화의 규칙을 글로 (영웅 고르기 화면) */
export const GRADE_NOTE = `레벨 ${POINTS_AT.join(', ')}에 스킬을 하나씩 강화합니다. 점수가 생기면 스킬 곁의 + 단추로 고르고, 설정에서 「스킬 강화 자동」을 켜면 저절로 고릅니다. 한 번 강화할 때마다 피해와 회복, 보호막이 ${pct(UP.dmg)}, 묶는 시간과 이어지는 시간이 ${pct(UP.fx)} 늘고 대기 시간이 ${pct(UP.cd)} 줄어듭니다. 궁극기는 레벨 ${ULT_AT}에 저절로 2단계가 되어 피해가 ${pct(ULT_UP.dmg)} 늘고 대기 시간이 ${pct(ULT_UP.cd)} 줄어듭니다. 스킬 설명 글의 시간과 비율은 1단계 값입니다.`;

/** 설정 「스킬 강화 자동」. 판을 하는 중이면 h 에도 곧바로 듣는다 */
export function GradeSetting({ h }: { h?: HeroSt }) {
  const [on, set] = useState(gradeAuto);
  const flip = () => { sfx.ui('select'); saveAuto(!on); set(!on); if (h) h.auto = !on; };
  return <button role="switch" aria-checked={on} className="ar-switch" onClick={flip}><span><b>스킬 강화 자동</b><small>{on ? '점수가 생기면 영웅에게 맞는 차례로 저절로 강화합니다.' : '점수가 생기면 스킬 곁에 뜨는 + 단추로 고릅니다.'}</small></span><i /></button>;
}

const BUY_KEY = 'astra-frontier.arena.autoBuy';
/** 추천 아이템을 알아서 사게 두었나 (처음에는 직접 산다) */
export const buyAuto = (): boolean => { try { return localStorage.getItem(BUY_KEY) === '1'; } catch { return false; } };
export const setBuyAuto = (on: boolean, h?: HeroSt): void => { try { localStorage.setItem(BUY_KEY, on ? '1' : '0'); } catch { /* 저장이 막힌 곳 */ } if (h) h.shopAuto = on; };
/** 설정 「추천 아이템 자동 구매」. 판을 하는 중이면 h 에도 곧바로 듣는다 */
export function BuySetting({ h }: { h?: HeroSt }) {
  const [on, set] = useState(buyAuto);
  const flip = () => { sfx.ui('select'); setBuyAuto(!on, h); set(!on); };
  return <button role="switch" aria-checked={on} className="ar-switch" onClick={flip}><span><b>추천 아이템 자동 구매</b><small>{on ? '쉼터에 돌아가거나 쓰러졌을 때, 골드가 닿는 만큼 추천 아이템을 저절로 삽니다.' : '상점에서 직접 삽니다.'}</small></span><i /></button>;
}

/** 설정 「싸움 조언」 */
export function CoachSetting() {
  const [on, set] = useState(coachOn);
  return <button role="switch" aria-checked={on} className="ar-switch" onClick={() => { sfx.ui('select'); setCoach(!on); set(!on); }}><span><b>싸움 조언</b><small>{on ? '돌아가 쉴 때 귀환 단추가 빛나고, 홀로 여럿에게 몰리면 알려 줍니다.' : '조언을 띄우지 않습니다.'}</small></span><i /></button>;
}

/** 스킬 단추 안쪽 아래의 단계 점 */
export function Pips({ h, i }: { h: HeroSt; i: number }) {
  const n = rankOf(h, i); if (!n) return null;
  return <span className="ar-pips" aria-hidden>{Array.from({ length: topOf(i) }, (_, k) => <span key={k} className={k < n ? 'on' : ''} />)}</span>;
}

/** 강화할 수 있는 스킬 곁의 단추. 조준하는 동안에는 거둔다. 단계가 오르면 어떻게 올랐든 그 스킬이 한 번 빛난다 */
export function GradeMarks({ a, h, hide, pc }: { a: ArenaState; h: HeroSt; hide: boolean; pc: boolean }) {
  const now = [0, 1, 2, 3].map((i) => rankOf(h, i)), was = useRef(now), [lit, setLit] = useState<Array<{ i: number; key: number }>>([]), [, again] = useReducer((n: number) => n + 1, 0);
  const sum = now.join();
  useEffect(() => {
    const up = now.flatMap((n, i) => (n > 1 && n > was.current[i] ? [{ i, key: performance.now() + i }] : [])); was.current = now; if (!up.length) return;
    setLit(up); sfx.ui('confirm'); const t = window.setTimeout(() => setLit([]), 700); return () => clearTimeout(t);
  }, [sum]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {lit.map((x) => <span key={x.key} className={`ar-lit s${x.i}`} aria-hidden />)}
      {!hide && !a.winner && !h.auto && !h.ai && [0, 1, 2].filter((i) => canUpgrade(h, i)).map((i) => (
        <button key={i} className={`ar-up s${i}`} aria-label={upText(h, i)} onClick={() => { if (upgrade(a, h, i)) again(); }}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 4v16M4 12h16" /></svg>강화{pc && <kbd>Shift {'QWE'[i]}</kbd>}
        </button>
      ))}
    </>
  );
}

/** 꾹 누른 설명 창: 지금 값과 다음 단계의 값 */
export function GrowTable({ a, h, i }: { a: ArenaState; h: HeroSt; i: number }) {
  const n = rankOf(h, i), top = topOf(i), rows = growRows(a, h, i, skillNow(a, h, i)), more = n > 0 && n < top;
  return (
    <>
      <dl className="ar-grow">{rows.map((r) => <div key={r.label}><dt>{r.label}</dt><dd>{r.now}{more && r.next && r.next !== r.now && <><i aria-label="다음 단계">→</i><b>{r.next}</b></>}</dd></div>)}</dl>
      {n > 0 && <p className="ar-grow-end">{n >= top ? `${n}단계입니다. 더 강화할 수 없습니다.` : i === 3 ? `지금 ${n}단계입니다. 레벨 ${ULT_AT}에 저절로 ${n + 1}단계가 됩니다.` : `지금 ${n}단계입니다. ${pointsLeft(h) ? '강화하면' : '다음에 강화하면'} ${n + 1}단계가 됩니다.`}</p>}
    </>
  );
}
