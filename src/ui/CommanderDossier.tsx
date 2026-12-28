/**
 * 사령부(첫 화면) 오른쪽: 고른 주력 사령관의 신상 기록.
 * 4.86: 초상을 판 전체에 깔고, 그 위 아래쪽에 이름 · 능력 단추 줄 · 고른 능력 설명 · 세력 특성을 올린다.
 * 능력 단추: 스킬 셋 · 고유 장치 · 궁극기(그림), 그 옆 글자 단추: 고유 능력(교리) · 병력 · 사연.
 * 아직 레벨이 안 된 스킬·병종·교리는 흐리게, 몇 레벨에 풀리는지 적는다.
 */
import { skillLine } from './cardFacts';
import { ultPowerNote } from '../engine/ultPower';
import { ARMY_CAP, HERO_ARMY_PENALTY, ULT_UNLOCK } from '../engine/types';
import { Fragment, useState, type ReactNode } from 'react';
import { SkillIcon, paintedIcon } from './SkillIcon';
import type { CommanderDef } from '../engine/types';
import { PHOTO, Portrait } from './Portrait';
import { ORIGINS, originOf, originName } from '../data/origins';
import { APEX_TITLE, isApex } from '../data/levelsBeyond';
import { COMMANDER_STORIES } from '../data/lore/commanderStories';
import type { MedalTier } from '../data/medals';
import { abyssTierOf } from '../data/abyssClimb';

type Pane = { key: string; kind: 'icon' | 'text'; label: string; icon?: ReactNode; meta?: string; locked?: boolean; body: ReactNode };

const MechGlyph = () => (
  <svg viewBox="0 0 24 24" width="62%" height="62%" aria-hidden><path d="M12 2.5l8 4.7v9.6l-8 4.7-8-4.7V7.2z" fill="none" stroke="currentColor" strokeWidth="1.8" /><circle cx="12" cy="12" r="3.4" fill="currentColor" /></svg>
);
const UltGlyph = () => (
  <svg viewBox="0 0 24 24" width="64%" height="64%" aria-hidden><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.2 5.8 20.9l1.6-7L2 9.2l7.1-.6z" fill="#f0b43c" /></svg>
);
/** 고유 장치·궁극기 그림 (src/assets/icons/mech_<id>.webp · ult_<id>.webp). 없으면 기호로 */
function AbilityArt({ id, fallback }: { id: string; fallback: ReactNode }) {
  const url = paintedIcon(id);
  return url ? <img src={url} alt="" draggable={false} /> : <>{fallback}</>;
}

export function CommanderDossier({ c, level, doctrineId, expRatio, medal, abyssBest = 0 }: { c: CommanderDef; level: number; doctrineId?: string; expRatio?: number; medal?: MedalTier | null; /** 이 사령관이 심연 등반에서 돌파한 가장 높은 층 */ abyssBest?: number }) {
  const abyss = abyssTierOf(abyssBest);
  const doctrine = c.doctrines?.find((d) => d.id === doctrineId && level >= d.unlockLevel);
  const ability = doctrine ?? c.passive;
  const story = COMMANDER_STORIES[c.id];
  const units = [...c.units].filter((u) => u.side === 'player').sort((a, b) => a.unlockLevel - b.unlockLevel);
  const origin = ORIGINS[originOf(c)];
  /** 5.3.1 처음엔 아무 설명도 펼치지 않는다(초상을 가리지 않게). 같은 것을 다시 누르면 접는다 */
  const [sel, setSel] = useState<number | null>(null);

  const panes: Pane[] = [
    ...c.skills.map((s): Pane => {
      const locked = level < s.unlockLevel;
      return { key: s.id, kind: 'icon', label: s.name, locked, icon: <SkillIcon id={s.id} glyph={s.glyph} size={44} muted={locked} />,
        meta: locked ? `스킬 · ${s.unlockLevel}레벨에 해금` : `스킬 · ${skillLine(s, c, level)}`, body: s.description };
    }),
    ...(c.mechanic ? [{ key: 'mech', kind: 'icon', label: c.mechanic.name, icon: <AbilityArt id={`mech_${c.id}`} fallback={<MechGlyph />} />,
      meta: '고유 장치', body: c.mechanic.description } as Pane] : []),
    ...(c.ultimate ? [{ key: 'ult', kind: 'icon', label: c.ultimate.name, locked: level < ULT_UNLOCK, icon: <AbilityArt id={`ult_${c.id}`} fallback={<UltGlyph />} />,
      meta: level < ULT_UNLOCK ? `궁극기 · ${ULT_UNLOCK}레벨에 해금` : '궁극기 · 게이지가 차면 한 판에 두세 번', body: `${c.ultimate.description} ${ultPowerNote(c.ultimate, level)}` } as Pane] : []),
    { key: 'passive', kind: 'text', label: doctrine ? '교리' : '고유 능력', meta: doctrine ? `교리 · ${ability.name}` : `고유 능력 · ${ability.name}`,
      body: <>
        <p>{ability.description}</p>
        {c.doctrines && c.doctrines.length > 0 && (
          <ul className="rows">
            {c.doctrines.map((d) => {
              const locked = level < d.unlockLevel;
              return (
                <li key={d.id} className={locked ? 'locked' : d.id === doctrine?.id ? 'on' : ''}>
                  <b>{d.name}</b><em>{locked ? `${d.unlockLevel}레벨에 해금` : d.id === doctrine?.id ? '사용 중' : '해금됨'}</em><span>{d.description}</span>
                </li>
              );
            })}
          </ul>
        )}
        {c.doctrines && c.doctrines.length > 0 && <small className="dos-note">교리는 출격 준비에서 하나를 골라 고유 능력 대신 씁니다.</small>}
        {origin && <p className="dos-trait"><b>세력 특성 · {origin.trait.name}</b> {origin.trait.description}</p>}
      </> },
    { key: 'units', kind: 'text', label: '병력', meta: c.hero ? `병력 · 사령관이 직접 출전해 상한 ${ARMY_CAP - HERO_ARMY_PENALTY}기 (보통 ${ARMY_CAP}기)` : `병력 · 상한 ${ARMY_CAP}기`,
      body: (
        <ul className="chips dos-units">
          {units.map((u) => {
            const locked = level < u.unlockLevel;
            return (
              <li key={u.id} className={locked ? 'locked' : ''} title={u.description}>
                <img src={`./units/${u.id}.webp`} alt="" width={60} height={60} draggable={false} />
                <b>{u.name}</b><em>{locked ? `${u.unlockLevel}레벨` : `자재 ${u.cost.alloy ?? 0}${u.cost.ether ? `, 에테르 ${u.cost.ether}` : ''}`}</em>
              </li>
            );
          })}
        </ul>
      ) },
    { key: 'story', kind: 'text', label: story ? '사연' : '소개', meta: story ? '사연' : '소개', body: <>
      {story && <p className="dossier-quote">“{story.quote}”</p>}
      {(!story || !c.description.startsWith('“')) && <p>{c.description}</p>}
      {story && <p>{story.bio}</p>}
    </> },
  ];
  const cur = sel === null ? null : panes[Math.min(sel, panes.length - 1)];
  /** 글이 많은 칸(고유 능력·병력·사연, 긴 설명)을 열면 초상을 조금 어둡게 눌러 글이 잘 읽히게 */
  const dense = !!cur && (cur.kind === 'text' || (typeof cur.body === 'string' && cur.body.length > 90));

  return (
    <section className={`dossier cut${isApex(level) ? ' apex' : ''}${dense ? ' dense' : ''}`} style={{ ['--cmdr' as string]: c.themeColor }} aria-label={`${c.name} 사령관 정보`}>
      <div className="dossier-hero" aria-hidden>
        {PHOTO.has(c.id)
          ? <>
              <img className="dossier-photo-bg" src={`./portraits/${c.id}.webp`} alt="" draggable={false} />
              <img className="dossier-photo" src={`./portraits/${c.id}.webp`} alt="" draggable={false} />
            </>
          : <span className="dossier-drawn"><Portrait id={c.id} color={c.themeColor} size={220} apex={isApex(level)} /></span>}
        {isApex(level) && <span className="apex-frame" style={medal ? { boxShadow: `inset 0 0 0 2px ${medal.color}, inset 0 0 28px ${medal.color}55` } : undefined} />}
        {/* 심연 등반 10·20·30층 테두리: 금테(정점) 안쪽에 한 겹 더 */}
        {abyss && <span className="abyss-frame" style={{ ['--abyss' as string]: abyss.color }} />}
      </div>
      <div className="dossier-over">
        <div className="dossier-name">
          <span className="origin">{originName(c.origin)} · {c.title}</span>
          <div className="dos-name-row"><h2>{c.name}
            {isApex(level) && <span className="apex-badge" title="20레벨에 닿은 사령관">{APEX_TITLE}</span>}
            {medal && <span className="apex-badge medal-badge" style={{ background: medal.color }} title="숙련을 다 채운 뒤 쌓은 경험치로 받은 훈장">{medal.name}</span>}
            {abyss ? <span className="apex-badge abyss-badge" style={{ background: abyss.color }} title={`심연 등반 최고 ${abyssBest}층 돌파`}>{abyss.title} · {abyssBest}층</span>
              : abyssBest > 0 ? <span className="apex-badge abyss-badge dim" title="심연 등반에서 돌파한 가장 높은 층">심연 {abyssBest}층</span> : null}
          </h2>
          <span className="lv tnum">Lv.{level}{expRatio !== undefined && <i aria-label={`다음 레벨까지 ${Math.round(expRatio * 100)}%`}><i style={{ width: `${expRatio * 100}%` }} /></i>}</span></div>
        </div>
        <div className="dos-tabs" role="tablist" aria-label="능력">
          {panes.map((x, i) => (<Fragment key={x.key}>
            {x.kind === 'text' && panes[i - 1]?.kind === 'icon' && <span className="dos-break" aria-hidden />}
            <button role="tab" aria-selected={cur === x} className={`${x.kind === 'icon' ? 'dos-ic' : 'dos-tx'}${x.locked ? ' locked' : ''}`}
              aria-label={x.kind === 'icon' ? `${x.meta?.split(' · ')[0]} ${x.label}` : undefined} title={x.kind === 'icon' ? x.label : undefined} onClick={() => setSel(cur === x ? null : i)}>
              {x.kind === 'icon' ? <span className="dos-ic-in">{x.icon}</span> : x.label}
            </button>
          </Fragment>))}
        </div>
        {cur ? <div className="dos-detail" role="tabpanel" key={cur.key}>
          {(() => {
            const head = cur.kind === 'icon' ? cur.label : cur.meta?.split(' · ').slice(1).join(' · ') || cur.label;
            const sub = cur.kind === 'icon' ? cur.meta : cur.label;
            /* 제목과 보조 글이 같으면(예: 사연) 한 번만 */
            return <div className="dos-detail-h"><b>{head}</b>{sub && sub !== head && <em>{sub}</em>}</div>;
          })()}
          <div className="dos-detail-b">{typeof cur.body === 'string' ? <p>{cur.body}</p> : cur.body}</div>
        </div> : null}
      </div>
    </section>
  );
}
