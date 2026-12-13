/**
 * 사령부(첫 화면) 오른쪽: 고른 주력 사령관의 신상 기록.
 * 큰 초상 · 기원/칭호 · 소개 · 고유 능력(교리) · 전용 장치 · 스킬 · 병종 · 교리 목록.
 * 아직 레벨이 안 된 스킬·병종·교리는 흐리게, 몇 레벨에 풀리는지 적는다.
 */
import { ARMY_CAP, HERO_ARMY_PENALTY, ULT_UNLOCK } from '../engine/types';
import { SkillIcon } from './SkillIcon';
import type { CommanderDef } from '../engine/types';
import { PHOTO, Portrait } from './Portrait';
import { ORIGINS, originOf, originName } from '../data/origins';
import { APEX_TITLE, isApex } from '../data/levelsBeyond';
import { COMMANDER_STORIES } from '../data/lore/commanderStories';
import type { MedalTier } from '../data/medals';

export function CommanderDossier({ c, level, doctrineId, expRatio, medal }: { c: CommanderDef; level: number; doctrineId?: string; expRatio?: number; medal?: MedalTier | null }) {
  const doctrine = c.doctrines?.find((d) => d.id === doctrineId && level >= d.unlockLevel);
  const ability = doctrine ?? c.passive;
  const story = COMMANDER_STORIES[c.id];
  const units = [...c.units].filter((u) => u.side === 'player').sort((a, b) => a.unlockLevel - b.unlockLevel);
  return (
    <section className={`dossier cut${isApex(level) ? ' apex' : ''}`} style={{ ['--cmdr' as string]: c.themeColor }} aria-label={`${c.name} 사령관 정보`}>
      <div className="dossier-hero">
        {PHOTO.has(c.id)
          ? <>
              {/* 4.23.2: 오른쪽에 초상 전체(흉부까지), 남는 자리는 같은 그림을 흐리게 깔아 채운다 */}
              <img className="dossier-photo-bg" src={`./portraits/${c.id}.webp`} alt="" draggable={false} />
              <img className="dossier-photo" src={`./portraits/${c.id}.webp`} alt="" draggable={false} />
            </>
          : <Portrait id={c.id} color={c.themeColor} size={180} apex={isApex(level)} />}
        {isApex(level) && <span className="apex-frame" aria-hidden style={medal ? { boxShadow: `inset 0 0 0 2px ${medal.color}, inset 0 0 28px ${medal.color}55` } : undefined} />}
        <div className="dossier-name">
          <span className="origin">{originName(c.origin)}</span>
          <h2>{c.name}</h2>
          <span className="title">{c.title}</span>
          {isApex(level) && <span className="apex-badge" title="20레벨에 닿은 사령관">{APEX_TITLE}</span>}
          {medal && <span className="apex-badge medal-badge" style={{ background: medal.color }} title="숙련을 다 채운 뒤 쌓은 경험치로 받은 훈장">{medal.name}</span>}
          <span className="lv tnum">Lv.{level}{expRatio !== undefined && <i aria-label={`다음 레벨까지 ${Math.round(expRatio * 100)}%`}><i style={{ width: `${expRatio * 100}%` }} /></i>}</span>
        </div>
      </div>
      <div className="dossier-body">
        {story && !c.description.startsWith("“") && <p className="dossier-quote">“{story.quote}”</p>}
        <p className="desc">{c.description}</p>
        {story && <details className="dossier-story"><summary>사연</summary><p>{story.bio}</p></details>}

        <h3>{doctrine ? '교리' : '고유 능력'}</h3>
        <div className="trait"><b>{ability.name}</b><span>{ability.description}</span></div>
        {ORIGINS[originOf(c)] && (
          <div className="trait"><b>세력 특성 · {ORIGINS[originOf(c)]!.trait.name}</b><span>{ORIGINS[originOf(c)]!.trait.description} ({originName(originOf(c))} 공통)</span></div>
        )}
        {c.mechanic && (
          <div className="trait"><b>전용 장치 · {c.mechanic.name}</b><span>{c.mechanic.description}</span></div>
        )}

        <h3>스킬</h3>
        <ul className="rows">
          {c.skills.map((s) => {
            const locked = level < s.unlockLevel;
            return (
              <li key={s.id} className={locked ? 'locked' : ''}>
                <b style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ color: c.themeColor }}><SkillIcon id={s.id} glyph={s.glyph} size={26} /></span>{s.name}</b>
                <em>{locked ? `${s.unlockLevel}레벨에 해금` : `에테르 ${s.etherCost} · ${s.cooldown}초`}</em>
                <span>{s.description}</span>
              </li>
            );
          })}
        </ul>

        <h3>병력{c.hero && <small> — 사령관이 직접 출전하는 대신 병력 상한 {ARMY_CAP - HERO_ARMY_PENALTY}기 (보통 {ARMY_CAP}기)</small>}</h3>
        <ul className="chips">
          {units.map((u) => {
            const locked = level < u.unlockLevel;
            return (
              <li key={u.id} className={locked ? 'locked' : ''} title={u.description}>
                <b>{u.name}</b>
                <em>{locked ? `${u.unlockLevel}레벨` : `자재 ${u.cost.alloy ?? 0}${u.cost.ether ? ` · 에테르 ${u.cost.ether}` : ''}`}</em>
              </li>
            );
          })}
        </ul>

        {c.ultimate && (
          <>
            <h3>궁극기 <small>— 게이지가 차면 한 판에 두세 번 쓰는 절정 기술</small></h3>
            <ul className="rows">
              <li className={level < ULT_UNLOCK ? 'locked' : 'on'}>
                <b>{c.ultimate.name}</b>
                <em>{level < ULT_UNLOCK ? `${ULT_UNLOCK}레벨에 해금` : '해금됨'}</em>
                <span>{c.ultimate.description}</span>
              </li>
            </ul>
          </>
        )}

        {c.doctrines && c.doctrines.length > 0 && (
          <>
            <h3>교리 <small>— 출격 준비에서 하나를 골라 고유 능력 대신 씁니다</small></h3>
            <ul className="rows">
              {c.doctrines.map((d) => {
                const locked = level < d.unlockLevel;
                return (
                  <li key={d.id} className={locked ? 'locked' : d.id === doctrine?.id ? 'on' : ''}>
                    <b>{d.name}</b>
                    <em>{locked ? `${d.unlockLevel}레벨에 해금` : d.id === doctrine?.id ? '사용 중' : '해금됨'}</em>
                    <span>{d.description}</span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
