/** 리코의 손에 든 패 (화면의 단추 곁). 규칙은 fate.ts */
import { CARD_NAME, HAND, broken, playMul, type Card } from './fate';
import type { ArenaState, HeroSt } from './rules';

/** 패의 무늬 (24×24) */
const MARK: Record<Card, [string, string]> = {
  blade: ['#2f5f86', 'M12 2 L15 6 V14 H9 V6 Z M6 14 H18 V16.5 H6 Z M10.7 16.5 H13.3 V22 H10.7 Z'],
  boots: ['#3b6b34', 'M8 3 H15 V13 L20 16.5 V21 H6 V13 Z'],
  heart: ['#b5332a', 'M12 21 C3 14 2 10 4 6.5 C6 3.5 10 4 12 7.5 C14 4 18 3.5 20 6.5 C22 10 21 14 12 21 Z'],
  bomb: ['#241c18', 'M12 8 A7 7 0 1 0 12.01 8 Z M11 4 H13.5 V9 H11 Z M13.5 4 C15 1.5 18 2 19.5 4.5 L17.8 5.3 C16.8 3.8 15 3.7 13.5 6 Z'],
};
export function HandStrip({ a, h }: { a: ArenaState; h: HeroSt }) {
  const l = h.fate.hand, bad = broken(l), fresh = a.b.time - h.fate.got < 0.4;
  return (
    <div className={`ar-hand${bad ? ' bad' : ''}`} role="img" aria-label={`손에 든 패: ${l.length ? l.map((c) => CARD_NAME[c]).join(', ') : '없음'}${bad ? ' (겹침)' : ''}`}>
      {l.length > 0 && <b>{bad ? `겹침 ×${+playMul(l).toFixed(2)}` : `×${playMul(l)}`}</b>}
      {Array.from({ length: HAND.max }, (_, i) => { const c = l[i]; return <i key={i} className={c ? `on${fresh && i === l.length - 1 ? ' new' : ''}${l.indexOf(c) < i ? ' twin' : ''}` : undefined}>{c && <svg viewBox="0 0 24 24" width="24" height="24" fill={MARK[c][0]} aria-hidden><path d={MARK[c][1]} /></svg>}</i>; })}
    </div>
  );
}
