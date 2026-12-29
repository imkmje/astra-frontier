/** 정비 화면의 일일 목표 (4.12): 오늘 목표 3개와 진행. 다 채운 목표는 전투가 끝날 때 바로 보상을 준다. 5.197부터 위쪽 단추를 눌러 펼친다. */
import { useEffect, useRef, useState } from 'react';
import { dailyGoals, todayProgress, type OriginRef } from '../data/dailyGoals';
import type { SaveData } from '../engine/types';

export function DailyGoalsCard({ save, date, origins }: { save: SaveData; date: string; origins: OriginRef[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  const goals = dailyGoals(date, origins);
  const p = todayProgress(save, date);
  const left = goals.filter((g) => !p.done.includes(g.id)).length;
  return (
    <div className="hq-goals" ref={box}>
      <button aria-expanded={open} data-sfx="open" onClick={() => setOpen(!open)}>오늘의 목표<span className="tnum hq-count">{goals.length - left}/{goals.length}</span></button>
      {open && <section className="hq-daily" aria-label="오늘의 목표">
        <h3>오늘의 목표 <small>{left ? `${left}개 남음, 날이 바뀌면 새로` : '모두 이뤘습니다. 내일 새 목표'}</small></h3>
        <ul>
          {goals.map((g) => {
            const done = p.done.includes(g.id);
            const n = done ? g.target : p.progress[g.id] ?? 0;
            return (
              <li key={g.id} className={done ? 'done' : undefined}>
                <span className="hq-daily-t">{g.text}</span>
                <span className="tnum hq-daily-n">{g.target > 1 ? `${n}/${g.target}` : done ? '완료' : '0/1'}</span>
                <span className="tnum hq-daily-r">+{g.reward}</span>
                <i aria-hidden style={{ ['--p' as string]: `${Math.round((n / g.target) * 100)}%` }} />
              </li>
            );
          })}
        </ul>
      </section>}
    </div>
  );
}
