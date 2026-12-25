/**
 * 4.86 사령부 왼쪽: 사령관 고르기.
 * 세로 탭(최근 · 전체 · 기원별)으로 묶음을 고르고, 큰 카드로 사령관을 고른다.
 * 처음엔 지금 고른 사령관의 기원 탭이 열린다. 전체 탭은 기원별 제목을 달아 한꺼번에 보여 준다.
 */
import { useEffect, useRef, useState } from 'react';
import type { CommanderDef, Origin } from '../engine/types';
import { groupByOrigin, originName, originOf } from '../data/origins';
import { isApex } from '../data/levelsBeyond';
import { Portrait } from './Portrait';

type Tab = 'recent' | 'all' | Origin;

export interface PickerProps {
  commanders: CommanderDef[];
  selectedId: string;
  /** 무작위 사령관이 켜져 있으면 카드 대신 주사위 칸이 골라진 것으로 보인다 */
  randomOn: boolean;
  randomId: string;
  randomBonus: number;
  /** 최근에 출격한 사령관 id (최근 것부터, 겹치지 않게) */
  recentIds: string[];
  levelOf: (id: string) => number;
  freeOf: (id: string) => number;
  /** 5.8 승천 레벨 (승천하는 사령관만 0보다 큼) */
  ascOf?: (id: string) => number;
  /** 심연 등반에서 돌파한 가장 높은 층 (없으면 0) */
  abyssOf?: (id: string) => number;
  onPick: (id: string) => void;
  onRoll: () => void;
}

export function CommanderPicker(p: PickerProps) {
  const groups = groupByOrigin(p.commanders);
  const selected = p.commanders.find((c) => c.id === p.selectedId);
  const [tab, setTab] = useState<Tab>(() => (selected ? originOf(selected) : 'all'));
  const recent = p.recentIds.map((id) => p.commanders.find((c) => c.id === id)).filter((c): c is CommanderDef => !!c).slice(0, 8);

  const card = (c: CommanderDef) => {
    const lv = p.levelOf(c.id);
    const free = p.freeOf(c.id);
    return (
      <button key={c.id} className="cp-card" role="radio" aria-checked={!p.randomOn && p.selectedId === c.id}
        aria-label={`${c.name}, ${c.title}, ${lv}레벨`} style={{ ['--cmdr' as string]: c.themeColor }} onClick={() => p.onPick(c.id)}>
        <Portrait id={c.id} color={c.themeColor} size={120} apex={isApex(lv)} />
        <span className="cp-card-txt"><b>{c.name}</b><span>{c.title}</span></span>
        <span className="cp-lv tnum">Lv.{lv}{(p.ascOf?.(c.id) ?? 0) > 0 && <> · 승천 {p.ascOf!(c.id)}</>}{(p.abyssOf?.(c.id) ?? 0) > 0 && <> · 심연 {p.abyssOf!(c.id)}층</>}</span>
        {free > 0 && <i className="mastery-badge tnum" aria-label={`숙련 점수 ${free}점 남음`}>+{free}</i>}
      </button>
    );
  };
  const dice = (
    <button key="dice" className="cp-card cp-dice" role="radio" aria-checked={p.randomOn} style={{ ['--cmdr' as string]: '#7fd1ff' }}
      aria-label={p.randomId ? '무작위 사령관 (뽑힌 사령관으로, 치를 때까지 고정)' : `무작위 사령관 뽑기 (보상 +${p.randomBonus}%)`} onClick={p.onRoll}>
      {p.randomId
        ? <Portrait id={p.randomId} color={p.commanders.find((c) => c.id === p.randomId)?.themeColor ?? '#7fd1ff'} size={120} />
        : <i aria-hidden>?</i>}
      <span className="cp-card-txt"><b>{p.randomId ? p.commanders.find((c) => c.id === p.randomId)?.name ?? '뽑음' : '무작위'}</b><span>보상 +{p.randomBonus}%</span></span>
    </button>
  );

  const tabs: Array<{ id: Tab; label: string; n: number }> = [
    ...(recent.length ? [{ id: 'recent' as Tab, label: '최근', n: recent.length }] : []),
    { id: 'all', label: '전체', n: p.commanders.length },
    ...groups.map((g) => ({ id: g.origin as Tab, label: originName(g.origin), n: g.items.length })),
  ];
  const list = useRef<HTMLDivElement>(null);
  /* 5.111 고른 사령관의 카드가 아래쪽에 있으면 이름까지 다 보이게 목록을 굴려 둔다 */
  useEffect(() => { list.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.scrollIntoView({ block: 'nearest' }); }, [tab, p.selectedId]);
  const cur: Tab = tab === 'recent' && !recent.length ? 'all' : tab;
  const curLabel = tabs.find((t) => t.id === cur)?.label ?? '';

  return (
    <div className="cp">
      <nav className="cp-tabs" aria-label="사령관 묶음">
        {tabs.map((t) => (
          <button key={t.id} aria-pressed={cur === t.id} onClick={() => setTab(t.id)}>
            <span>{t.label}</span><small className="tnum">{t.n}</small>
          </button>
        ))}
      </nav>
      <div ref={list} className="cp-list" role="radiogroup" aria-label={`주력 사령관 고르기: ${curLabel}`}>
        {cur === 'all'
          ? <>
              {groups.map((g) => (
                <section key={g.origin} className="cp-group" aria-label={originName(g.origin)}>
                  <h3>{originName(g.origin)}<small className="tnum">{g.items.length}명</small></h3>
                  <div className="cp-grid">{g.items.map(card)}</div>
                </section>
              ))}
              <section className="cp-group" aria-label="무작위 사령관">
                <h3>무작위</h3>
                <div className="cp-grid">{dice}</div>
              </section>
            </>
          : <section className="cp-group" aria-label={curLabel}>
              <h3>{curLabel}{cur === 'recent' && <small>최근에 출격한 순서</small>}</h3>
              <div className="cp-grid">
                {(cur === 'recent' ? recent : groups.find((g) => g.origin === cur)?.items ?? []).map(card)}
                {cur === 'recent' && dice}
              </div>
            </section>}
      </div>
    </div>
  );
}
