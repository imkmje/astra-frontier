/**
 * 5.4.1 전투 중 정보 창 (일시정지 → [정보]).
 * 내 사령관 · 부관 · AI 아군 · 이번 작전의 적을 탭으로 나눠 보여 준다.
 * 사령관 화면(CommanderDossier)과 달리 초상은 작게 두고, 설명은 누르지 않아도 다 펼쳐 둔다.
 */
import { skillLine } from './cardFacts';
import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { commanderById, deputyById, unitById } from '../data/registry';
import { ULT_UNLOCK, type BattleState, type CommanderDef, type Loadout, type MissionDef, type UnitDef, type UnitTag } from '../engine/types';
import { fieldNotes } from '../engine/fieldWorks';
import { ultPowerNote } from '../engine/ultPower';
import { originName } from '../data/origins';
import { Portrait } from './Portrait';
import { SkillIcon, paintedIcon } from './SkillIcon';
import { Icon } from './Icon';
import { abyssRelicById, floorScale, isBossFloor, rulesAt } from '../data/abyssClimb';

type Tab = 'main' | 'deputy' | 'ally' | 'enemy' | 'abyss' | 'field';

interface Props {
  state: BattleState;
  mission: MissionDef;
  loadout: Loadout;
  commanderLevel: number;
  allyLevel: number;
  /** 심연 등반 층이면: 층·난수·가진 유물 (유물 탭을 연다) */
  abyss?: { floor: number; seed: number; relics: string[] };
  onClose: () => void;
}

const TAG: Partial<Record<UnitTag, string>> = {
  infantry: '보병', vehicle: '차량', mech: '보행 기갑', drone: '드론', structure: '구조물',
  light: '경장갑', armored: '중장갑', heavy: '초중량', support: '지원', boss: '보스', train: '열차',
};

export function BattleInfo({ state, mission, loadout, commanderLevel, allyLevel, abyss, onClose }: Props) {
  const main = commanderById.get(loadout.mainCommanderId);
  const ally = loadout.allyId ? commanderById.get(loadout.allyId) : undefined;
  const dep = deputyById.get(loadout.deputyId);
  const [tab, setTab] = useState<Tab>(abyss ? 'abyss' : 'main');
  const notes = fieldNotes(mission); // 5.44 다리·거울탑·벽·바람
  const tips = mission.notes ?? [];     // 5.183 알아 둘 것
  const tabs: Array<{ key: Tab; label: string }> = [
    ...(abyss ? [{ key: 'abyss' as Tab, label: `심연 ${abyss.floor}층` }] : []),
    { key: 'main', label: '내 사령관' },
    ...(dep ? [{ key: 'deputy' as Tab, label: '부관' }] : []),
    ...(ally ? [{ key: 'ally' as Tab, label: 'AI 아군' }] : []),
    ...(notes.length || tips.length ? [{ key: 'field' as Tab, label: '작전 규칙' }] : []),
    { key: 'enemy', label: '이번 작전의 적' },
  ];

  return (
    <div className="modal-back" style={S.back} onPointerDown={onClose}>
      <div className="modal cut" style={S.panel} role="dialog" aria-label="전투 정보" onPointerDown={(e) => e.stopPropagation()}>
        <header style={S.head}>
          <div role="tablist" aria-label="정보 종류" style={S.tabs}>
            {tabs.map((t) => (
              <button key={t.key} role="tab" aria-selected={tab === t.key} className="cbtn cut"
                style={{ ...S.tab, ...(tab === t.key ? S.tabOn : null) }} onClick={() => setTab(t.key)}>{t.label}</button>
            ))}
          </div>
          <button className="cbtn cut" style={S.close} data-sfx="back" onClick={onClose} aria-label="닫기"><Icon name="close" size={18} /></button>
        </header>
        <div style={S.body}>
          {tab === 'main' && main && <CommanderPage c={main} level={commanderLevel} doctrineId={loadout.doctrineId} />}
          {tab === 'ally' && ally && <CommanderPage c={ally} level={allyLevel} note="AI 아군이 알아서 쓰는 능력입니다." />}
          {tab === 'deputy' && dep && (
            <>
              <Who id={dep.id} color={dep.themeColor} name={dep.name} sub={`${dep.origin ? `${originName(dep.origin)} · ` : ''}${dep.title} · 부관`} />
              <Row icon={<SkillIcon id={dep.skill.id} glyph={dep.skill.glyph} size={40} />} name={dep.skill.name}
                meta={`부관 스킬 · ${skillLine(dep.skill)}`} text={dep.skill.description} />
              <Row name={dep.passive.name} meta="부관 지원 능력" text={dep.passive.description} />
            </>
          )}
          {tab === 'field' && tips.length > 0 && <Row name="알아 둘 것" meta={mission.name} text={<ul className="bi-notes">{tips.map((n) => <li key={n}>{n}</li>)}</ul>} />}
          {tab === 'field' && notes.map((n) => <Row key={n.name} name={n.name} meta="이 전장의 특징" text={n.desc} />)}
          {tab === 'enemy' && <EnemyPage state={state} mission={mission} />}
          {tab === 'abyss' && abyss && <AbyssPage abyss={abyss} />}
        </div>
      </div>
    </div>
  );
}

function Who({ id, color, name, sub, level }: { id: string; color: string; name: string; sub: string; level?: number }) {
  return (
    <div style={S.who}>
      <Portrait id={id} color={color} size={64} />
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 13, color: 'var(--ink-dim)' }}>{sub}</div>
        <div style={{ fontSize: 22, fontWeight: 700, color }}>{name}{level !== undefined && <span className="tnum" style={{ fontSize: 15, color: 'var(--ink-dim)', marginLeft: 10 }}>Lv.{level}</span>}</div>
      </div>
    </div>
  );
}

function Row({ icon, name, meta, text, locked }: { icon?: ReactNode; name: string; meta: string; text: ReactNode; locked?: boolean }) {
  return (
    <div style={{ ...S.row, opacity: locked ? 0.5 : 1 }}>
      {icon !== undefined && <span style={S.ic}>{icon}</span>}
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={S.rowHead}><b>{name}</b><em style={S.meta}>{meta}</em></div>
        <div style={S.text}>{text}</div>
      </div>
    </div>
  );
}

function Art({ id, mark }: { id: string; mark: string }) {
  const url = paintedIcon(id);
  return url ? <img src={url} alt="" draggable={false} style={{ width: 40, height: 40, borderRadius: 6, display: 'block' }} /> : <span style={{ fontSize: 22 }}>{mark}</span>;
}

function CommanderPage({ c, level, doctrineId, note }: { c: CommanderDef; level: number; doctrineId?: string; note?: string }) {
  const doctrine = c.doctrines?.find((d) => d.id === doctrineId && level >= d.unlockLevel);
  const ability = doctrine ?? c.passive;
  const units = c.units.filter((u) => u.side === 'player' && level >= u.unlockLevel).sort((a, b) => a.unlockLevel - b.unlockLevel);
  return (
    <>
      <Who id={c.id} color={c.themeColor} name={c.name} sub={`${originName(c.origin)} · ${c.title}`} level={level} />
      {note && <p style={{ ...S.text, margin: '0 0 8px' }}>{note}</p>}
      {c.skills.map((s) => {
        const locked = level < s.unlockLevel;
        return <Row key={s.id} locked={locked} icon={<SkillIcon id={s.id} glyph={s.glyph} size={40} muted={locked} />} name={s.name}
          meta={locked ? `스킬 · ${s.unlockLevel}레벨에 해금` : `스킬 · ${skillLine(s, c, level)}`} text={s.description} />;
      })}
      {c.mechanic && <Row icon={<Art id={`mech_${c.id}`} mark="⬡" />} name={c.mechanic.name} meta="고유 장치" text={c.mechanic.description} />}
      {c.ultimate && <Row locked={level < ULT_UNLOCK} icon={<Art id={`ult_${c.id}`} mark="★" />} name={c.ultimate.name}
        meta={level < ULT_UNLOCK ? `궁극기 · ${ULT_UNLOCK}레벨에 해금` : '궁극기'} text={`${c.ultimate.description} ${ultPowerNote(c.ultimate, level)}`} />}
      <Row name={ability.name} meta={doctrine ? '교리' : '고유 능력'} text={ability.description} />
      <div style={S.rowHead}><b style={{ fontSize: 15 }}>지금 뽑을 수 있는 병력</b></div>
      <div style={S.chips}>
        {units.map((u) => <span key={u.id} style={S.chip} title={u.description}><b>{u.name}</b> <em style={S.meta}>{u.description}</em></span>)}
      </div>
    </>
  );
}

/** 심연 등반: 이번 층의 적 강화·작전 변수와 가진 유물 */
function AbyssPage({ abyss }: { abyss: { floor: number; seed: number; relics: string[] } }) {
  const sc = floorScale(abyss.floor);
  const rules = rulesAt(abyss.seed, abyss.floor);
  const counts = new Map<string, number>();
  for (const id of abyss.relics) counts.set(id, (counts.get(id) ?? 0) + 1);
  return (
    <>
      <p style={{ ...S.text, margin: '0 0 4px' }}>
        {abyss.floor}층{isBossFloor(abyss.floor) ? ' (보스 층)' : ''}. 적 체력 +{Math.round((sc.hp - 1) * 100)}%, 공격력 +{Math.round((sc.dmg - 1) * 100)}%.
      </p>
      {rules.map((r) => <Row key={r.id} name={r.name} meta="작전 변수" text={r.description} />)}
      <div style={S.rowHead}><b style={{ fontSize: 15 }}>가진 유물 {abyss.relics.length}개</b></div>
      {counts.size === 0 && <p style={S.text}>아직 유물이 없습니다. 층을 넘을 때마다 하나씩 고릅니다.</p>}
      {[...counts.entries()].map(([id, n]) => {
        const r = abyssRelicById.get(id);
        return r ? <Row key={id} icon={<span style={{ fontSize: 22, color: '#c9a8ff' }}>{r.glyph}</span>} name={n > 1 ? `${r.name} ×${n}` : r.name} meta={r.short} text={r.text} /> : null;
      })}
    </>
  );
}

function EnemyPage({ state, mission }: { state: BattleState; mission: MissionDef }) {
  const list = useMemo(() => {
    const ids = new Set<string>();
    for (const w of mission.waves ?? []) for (const g of w.groups) ids.add(g.unitId);
    for (const p of mission.endless?.pool ?? []) ids.add(p.unitId);
    for (const u of state.units) if (u.side === 'enemy') ids.add(u.defId);
    const defs = [...ids].map((id) => unitById.get(id)).filter((d): d is UnitDef => !!d && d.side === 'enemy');
    return defs.sort((a, b) => Number(b.tags.includes('boss')) - Number(a.tags.includes('boss')) || b.stats.maxHp - a.stats.maxHp);
    // 판 중에 새로 나타난 적도 넣으려면 state.units 를 따라가야 하지만, 창을 열 때 한 번이면 충분하다
  }, [mission, state]);
  const alive = new Map<string, number>();
  const seen = new Set<string>();
  for (const u of state.units) if (u.side === 'enemy') { seen.add(u.defId); if (u.hp > 0) alive.set(u.defId, (alive.get(u.defId) ?? 0) + 1); }
  if (!list.length) return <p style={S.text}>이 작전에 나오는 적 정보가 없습니다.</p>;
  return (
    <>
      <p style={{ ...S.text, margin: '0 0 8px' }}>보스와 체력이 높은 적부터 적었습니다. 아직 나오지 않은 적은 흐리게 보입니다.</p>
      {list.map((d) => {
        const tags = d.tags.map((t) => TAG[t]).filter(Boolean).join(' · ');
        const n = alive.get(d.id) ?? 0;
        const meta = [tags, `체력 ${d.stats.maxHp}${d.stats.armor ? ` · 장갑 ${d.stats.armor}` : ''}`, n ? `지금 ${n}기` : ''].filter(Boolean).join(' · ');
        return <Row key={d.id} locked={!seen.has(d.id)} name={d.name} meta={meta} text={d.description} />;
      })}
    </>
  );
}

const S: Record<string, CSSProperties> = {
  back: { position: 'fixed', inset: 0, background: 'rgba(11,11,9,0.62)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 60 },
  panel: { width: 'min(820px, 92vw)', height: 'min(640px, 86vh)', background: 'var(--panel)', boxShadow: 'inset 0 0 0 1px var(--line-strong), 0 20px 60px rgba(0,0,0,.5)', display: 'flex', flexDirection: 'column', overflow: 'hidden' },
  head: { display: 'flex', alignItems: 'center', gap: 8, padding: '10px 10px 10px 14px', borderBottom: '1px solid #37362f' },
  tabs: { display: 'flex', gap: 6, flex: 1, minWidth: 0, flexWrap: 'wrap' },
  tab: { minHeight: 48, minWidth: 96, padding: '0 14px', fontSize: 15 },
  tabOn: { boxShadow: 'inset 0 0 0 2px var(--accent)', color: 'var(--accent)' },
  close: { minWidth: 48, minHeight: 48 },
  body: { overflowY: 'auto', padding: '14px 18px 18px', display: 'flex', flexDirection: 'column', gap: 8 },
  who: { display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 },
  row: { display: 'flex', gap: 12, alignItems: 'flex-start', padding: '8px 10px', background: 'rgba(255,255,255,0.03)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.06)' },
  ic: { flex: 'none', width: 40, height: 40, display: 'grid', placeItems: 'center', color: 'var(--accent)' },
  rowHead: { display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', fontSize: 16 },
  meta: { fontStyle: 'normal', fontSize: 13, color: 'var(--ink-dim)' },
  text: { fontSize: 14, lineHeight: 1.55, color: 'var(--ink)', marginTop: 2 },
  chips: { display: 'flex', flexDirection: 'column', gap: 4 },
  chip: { fontSize: 14, padding: '6px 10px', background: 'rgba(255,255,255,0.03)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.06)', lineHeight: 1.45 },
};
