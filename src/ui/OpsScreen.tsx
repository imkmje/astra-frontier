/**
 * 4.5: 작전 고르기 (출격 흐름 2단계: 사령관 → 작전 → 출격 준비).
 * 왼쪽 = 작전 목록(특수 작전, 장별 이야기 작전), 오른쪽 = 고른 작전의 설명. 오른쪽 아래 「출격 준비」.
 * 지도 대신 목록을 쓰는 까닭: 이름·진행·권장 레벨을 한눈에 훑고, 손가락으로 줄을 누르는 편이 빠르다.
 */
import { difficultyOf } from '../engine/difficulty';
import { FieldPhoto } from './FieldPhoto';
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { ScreenHeader } from './ScreenHeader';
import { missionBosses, missionFactions, missionTypeLabel } from './missionTags';
import { CHAPTERS, PHASES, SIDE_CHAPTER, SPECIAL_CHAPTER, chapterLocked, chapterOf, phaseLocked, phaseOf } from '../data/chapters';
import type { CommanderDef, Difficulty, MissionDef, SaveData } from '../engine/types';
import { MissionDetail, type MissionFlag } from './MissionDetail';
import { Portrait } from './Portrait';

export type OpsKind = 'story' | 'daily' | 'weekly' | 'random' | 'endless' | 'expedition' | 'abyss' | 'frontier';

/** (4.17.2) 원정·심연 등반: 목록의 칸, 오른쪽에 보일 카드, 다음 작전, 아래 큰 단추 */
interface LongRun { sub: string; tag: string; alert?: boolean; locked?: boolean; card: ReactNode; next?: MissionDef; difficulty?: Difficulty; cta: { label: string; disabled: boolean; onClick: () => void } }

interface Props {
  missions: MissionDef[];
  save: SaveData;
  difficulty: Difficulty;
  mission: MissionDef;
  kind: OpsKind;
  nextMissionId?: string;
  main?: CommanderDef;
  flags: MissionFlag[];
  daily?: { missionName: string; twistName: string; done: boolean } | null;
  weekly?: { missionName: string; ruleCount: number; bonusPct: number; done: boolean } | null;
  random: { name?: string; bonusPct: number };
  /** (4.17.2) 원정: 목록의 칸, 오른쪽에 보일 카드, 다음 작전, 아래 큰 단추 */
  expedition: LongRun;
  /** 심연 등반: 원정과 같은 꼴 */
  abyss: LongRun;
  /** 5.20 개척 지도 */
  frontier: LongRun;
  onPick: (kind: OpsKind, missionId?: string) => void;
  onBack: () => void;
  onNext: () => void;
  disabled?: boolean;
}

/** 받침이 있으면 '을', 없으면 '를' */
const objParticle = (w: string) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? '을' : '를'; };

export function OpsScreen(p: Props) {
  const { missions, save, mission: m, kind } = p;
  const accent = p.main?.themeColor ?? '#4fd1e8';
  const listRef = useRef<HTMLDivElement>(null);
  const chapters = [...new Set(missions.map(chapterOf).filter((c) => c > 0))].sort((a, b) => a - b);
  const endless = missions.filter((x) => x.mode === 'endless');
  const clearsOf = (id: string) => save.missions[id]?.clears ?? 0;
  // 5.0.1 장 탭: 「특별」 + 열린 장. 처음에는 고른 작전의 장을 연다
  // 5.13 잠긴 페이즈 안내는 한 줄로 줄이고, 누르면 자세히
  const [phHint, setPhHint] = useState<number | null>(null);
  const [tab, setTab] = useState<number>(() => (kind === 'story' && chapterOf(m) > 0 ? chapterOf(m) : 0));
  // 4.72 무작위 전장을 고르면 뽑힌 작전의 줄을 함께 골라 보여 준다 (그 장 탭으로 옮긴다)
  const randomRow = kind === 'random' ? m.id : null;
  // 5.67 장을 누르면 그 장의 작전 하나도 함께 골라, 오른쪽 지도가 다른 작전으로 남아 있지 않게 한다
  const openChapter = (ch: number) => {
    setTab(ch);
    if (kind === 'story' && chapterOf(m) === ch) return;
    if (chapterLocked(ch, missions, clearsOf)) return;
    const ms = missions.filter((x) => chapterOf(x) === ch).sort((a, b) => a.order - b.order);
    const to = ms.find((x) => x.id === p.nextMissionId) ?? ms.find((x) => clearsOf(x.id) <= 0) ?? ms[0];
    if (to) p.onPick('story', to.id);
  };
  useEffect(() => { if (randomRow) setTab(chapterOf(m)); }, [randomRow]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [tab]);
  const special = (k: OpsKind, id: string | undefined, title: string, sub: string, tag: string, tone?: string, wide?: boolean) => (
    <button key={k + (id ?? '')} role="radio" aria-checked={kind === k && (!id || id === m.id)} className="ops-sp" data-tone={tone} data-wide={wide || undefined}
      data-sfx="select" onClick={() => p.onPick(k, id)}>
      <b>{title}</b><span>{sub}</span><em>{tag}</em>
    </button>
  );
  // 5.11 작전이 하나도 없는 페이즈(준비 중)는 탭에 띄우지 않는다
  const groups = [...PHASES.map((ph) => ({ ph, chs: chapters.filter((c) => phaseOf(c)?.id === ph.id) })), { ph: undefined, chs: chapters.filter((c) => !phaseOf(c)) }]
    .filter((g) => !g.ph || g.chs.length > 0);
  const chName = (ch: number) => (CHAPTERS[ch]?.name ?? `${ch}장`).split(' · ');
  const curPh = tab ? phaseOf(tab) : undefined;
  const list = tab ? missions.filter((x) => chapterOf(x) === tab).sort((a, b) => a.order - b.order) : [];
  // 5.12 장 잠금: 앞 장 마지막 작전을 깨기 전에는 이 장 작전을 고를 수 없다 (보기만 한다)
  const tabShut = tab > 0 && chapterLocked(tab, missions, clearsOf);
  const prevLast = tabShut ? missions.filter((x) => chapterOf(x) === tab - 1).sort((a, b) => b.order - a.order)[0] : undefined;
  return (
    <div className="ops screen-in" style={{ ['--cmdr' as string]: accent }}>
      <ScreenHeader title="작전 고르기" onBack={p.onBack}
        right={p.main && <span className="ops-who"><Portrait id={p.main.id} color={p.main.themeColor} size={30} />주력 <b style={{ color: p.main.themeColor }}>{p.main.name}</b></span>} />
      <main className="ops-main">
        <nav className="ops-tabs" aria-label="장">
          <button aria-pressed={tab === 0} onClick={() => setTab(0)}><span>특별</span><small>상시</small></button>
          {groups.map(({ ph, chs }) => {
            const shut = phaseLocked(ph, clearsOf);
            return (
              <Fragment key={ph?.id ?? 'etc'}>
                {ph && <span className="ops-tabs-ph" data-locked={shut || undefined}>{ph.name.split(' · ')[1]}</span>}
                {shut ? <button className="ops-tabs-lock" aria-expanded={phHint === ph?.id} title={ph?.lockedHint}
                    onClick={() => setPhHint((v) => (v === ph?.id ? null : ph?.id ?? null))}>
                    <Icon name="lock" size={13} />{phHint === ph?.id ? ph?.lockedHint : `${ph?.lockedHint?.split(' ')[0] ?? ''} 끝나면`}</button>
                  : chs.map((ch) => {
                    const ms = missions.filter((x) => chapterOf(x) === ch);
                    const done = ms.filter((x) => clearsOf(x.id) > 0).length;
                    const [num, name] = chName(ch);
                    const label = ch === SPECIAL_CHAPTER ? '특수' : ch === SIDE_CHAPTER ? '외전' : num;
                    const chShut = chapterLocked(ch, missions, clearsOf);
                    return (
                      <button key={ch} aria-pressed={tab === ch} title={chShut ? `${name} · 앞 장을 끝내면 열립니다` : name} onClick={() => openChapter(ch)} data-locked={chShut || undefined} data-next={ms.some((x) => x.id === p.nextMissionId) || undefined}>
                        <span>{chShut ? <Icon name="lock" size={13} /> : null}{label}</span><small className="tnum">{done}/{ms.length}</small>
                      </button>
                    );
                  })}
              </Fragment>
            );
          })}
        </nav>
        <div className="ops-list" ref={listRef} role="radiogroup" aria-label="작전" key={tab}>
          {tab === 0 ? (
            <section>
              <h3>특수 작전<small>이야기 밖에서 늘 열려 있습니다</small></h3>
              <div className="ops-sps">
                {p.daily && special('daily', undefined, '오늘의 작전', `${p.daily.missionName}, ${p.daily.twistName}`, p.daily.done ? '오늘 보상 받음' : '첫 승리 1.5배')}
                {p.weekly && special('weekly', undefined, '작전 변수', `${p.weekly.missionName}, 규칙 ${p.weekly.ruleCount}개`, p.weekly.done ? '이번 주 보상 받음' : `첫 승리 +${p.weekly.bonusPct}%`, 'rule')}
                {special('expedition', undefined, '원정', p.expedition.sub, p.expedition.tag, p.expedition.alert ? 'alert' : undefined, true)}
                {special('abyss', undefined, '심연 등반', p.abyss.sub, p.abyss.tag, p.abyss.alert ? 'alert' : p.abyss.locked ? 'locked' : 'abyss', true)}
                {special('frontier', undefined, '개척 지도', p.frontier.sub, p.frontier.tag, p.frontier.alert ? 'alert' : p.frontier.locked ? 'locked' : 'frontier', true)}
                {special('random', undefined, '무작위 전장', p.random.name ?? '하나를 뽑습니다', `보상 +${p.random.bonusPct}%`)}
                {endless.map((x) => special('endless', x.id, x.name, `최고 ${save.missions[x.id]?.bestWaves ?? 0}웨이브`, '연습'))}
              </div>
            </section>
          ) : (
            <section>
              {curPh && (() => {
                const [pnum, pname] = curPh.name.split(' · ');
                return <header className="ops-phase"><small>{curPh.saga} · {pnum} {pname}</small><span>{curPh.blurb}</span></header>;
              })()}
              <h3 className="ops-ch" data-photo={(list[0] && !tabShut) || undefined}>
                {list[0] && !tabShut && <FieldPhoto id={list[0].id} />}
                <span><small>{tab === SPECIAL_CHAPTER ? '특수' : tab === SIDE_CHAPTER ? '외전' : chName(tab)[0]}</small>{chName(tab)[1] ?? chName(tab)[0]}</span>
                <small className="tnum">{list.filter((x) => clearsOf(x.id) > 0).length}/{list.length}</small>
              </h3>
              {CHAPTERS[tab]?.blurb && <p className="ops-blurb">{CHAPTERS[tab]!.blurb}</p>}
              {tabShut && <p className="ops-blurb ops-chlock"><Icon name="lock" size={14} />{chName(tab - 1)[0]} 마지막 작전 「{prevLast?.name}」{objParticle(prevLast?.name ?? '')} 끝내면 열립니다</p>}
              <ol>
                {list.map((x) => {
                  const clears = clearsOf(x.id);
                  const next = x.id === p.nextMissionId;
                  return (
                    <li key={x.id}>
                      <button role="radio" aria-checked={(kind === 'story' || kind === 'random') && x.id === m.id} className="ops-row" data-sfx="select" data-mission={x.id}
                        disabled={tabShut && clears <= 0} data-locked={(tabShut && clears <= 0) || undefined}
                        onClick={() => p.onPick('story', x.id)}>
                        {tabShut && clears <= 0 ? <span className="fphoto" aria-hidden /> : <FieldPhoto id={x.id} />}
                        <span className="ops-mark tnum" data-done={clears > 0 || undefined}>{clears > 0 ? <Icon name="check" size={16} /> : x.order}</span>
                        <span className="ops-name"><span className="ops-nm">{x.name}</span>
                          {(() => { const t = missionTypeLabel(x); const boss = missionBosses(x).length > 0; return (t || boss) ? (
                            <span className="ops-tags">{t && <i>{t}</i>}{boss && t !== '보스 연전' && <i data-boss>보스</i>}</span>) : null; })()}
                        </span>
                        <span className="ops-meta tnum">
                          {randomRow === x.id ? <em>무작위로 뽑힘</em> : next ? <em>다음 이야기</em> : clears > 0 ? (() => { const d = save.missions[x.id]?.bestDifficulty; return d ? <span data-top={d === 'extreme' || undefined}>{difficultyOf(d).label}</span> : `${clears}회 성공`; })() : '첫 도전'}
                          <small>Lv.{x.recommendedLevel}</small>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              {/* 5.13 장 요약: 이 장에서 만나는 적과 보스 (넓은 화면에서 목록 아래 빈자리를 채운다) */}
              {(() => {
                const fs = [...new Set(list.flatMap(missionFactions))];
                const bs = [...new Set(list.flatMap(missionBosses))];
                return fs.length ? (
                  <dl className="ops-chsum">
                    <div><dt>만나는 적</dt><dd>{fs.join(', ')}</dd></div>
                    {bs.length > 0 && <div><dt>보스</dt><dd>{bs.join(', ')}</dd></div>}
                  </dl>
                ) : null;
              })()}
            </section>
          )}
        </div>
        {kind === 'expedition' || kind === 'abyss' || kind === 'frontier' ? (() => {
          const lr = kind === 'abyss' ? p.abyss : kind === 'frontier' ? p.frontier : p.expedition;
          return (
            <div className="ops-side">
              <div className="ops-detail" key={kind}>
                {lr.card}
                {lr.next && <div className="ops-exp-mission"><MissionDetail mission={lr.next} save={save} difficulty={lr.difficulty ?? p.difficulty} accent={accent} flags={[]} /></div>}
              </div>
              <button className="cta" data-sfx="open" disabled={p.disabled || lr.cta.disabled} onClick={lr.cta.onClick}>{lr.cta.label}</button>
            </div>
          );
        })() : (
          <div className="ops-side">
            <div className="ops-detail" key={`${m.id}-${kind}`}>
              <MissionDetail mission={m} save={save} difficulty={p.difficulty} accent={accent} flags={p.flags} />
            </div>
            <button className="cta" data-sfx="open" disabled={p.disabled} onClick={p.onNext}>출격 준비</button>
          </div>
        )}
      </main>
    </div>
  );
}
