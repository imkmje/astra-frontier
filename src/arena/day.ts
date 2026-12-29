/** 이 기기의 날짜가 바뀌는 때. 첫 화면을 켜 둔 채 자정을 넘기거나 재웠다 켜도 오늘의 관문이 어제 것으로 남아 있지 않게 한다 */
import { useEffect, useState } from 'react';
import { today } from './gates';

/** 다음 자정까지 (ms) */
export const nextDay = (d = new Date()): number => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() - d.getTime();
/** 날짜가 바뀌면 새 날을 알린다. 기기가 자는 동안에는 시계가 울리지 않으므로 돌아올 때에도 본다. 돌려주는 것을 부르면 그만둔다 */
export function onNewDay(tell: (day: string) => void): () => void {
  let day = today(), t: ReturnType<typeof setTimeout>;
  const look = () => { clearTimeout(t); t = setTimeout(look, nextDay() + 50); const now = today(); if (now !== day) { day = now; tell(now); } };
  look(); document.addEventListener('visibilitychange', look);
  return () => { clearTimeout(t); document.removeEventListener('visibilitychange', look); };
}
export function useToday(): string { const [day, set] = useState(() => today()); useEffect(() => onNewDay(set), []); return day; }
