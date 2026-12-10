/**
 * 성장 화면: 궤도 연구(개척 데이터로 사는 계정 공용 영구 강화), 사령관 레벨 보상 미리보기, 지휘 숙련(3.20).
 * 연구는 모든 사령관에게 적용되고, 레벨 보상은 그 사령관이 주력일 때만 적용된다.
 */
import { ScreenHeader } from './ScreenHeader';
import { Portrait } from './Portrait';
import { useState, type CSSProperties } from 'react';
import { commanders, progression, researchNodes, skillById, unitById } from '../data/registry';
import type { CommanderLevelDef, SaveData } from '../engine/types';
import { levelFromExp, purchaseResearch } from '../store/saveManager';
import { MasteryTab } from './MasteryTab';

type Tab = 'research' | 'levels' | 'mastery';

interface Props {
  save: SaveData;
  initialCommanderId: string;
  onCommit: (next: SaveData) => void;
  onBack: () => void;
}

export function GrowthScreen({ save, initialCommanderId, onCommit, onBack }: Props) {
  const [tab, setTab] = useState<Tab>('research');
  const [cmdId, setCmdId] = useState(initialCommanderId);
  const [msg, setMsg] = useState<string | null>(null);
  const [bought, setBought] = useState<{ id: string; n: number } | null>(null);
  const data = save.account.frontierData;

  const buy = (id: string) => {
    const node = researchNodes.find((n) => n.id === id);
    if (!node) return;
    const r = purchaseResearch(save, node);
    if (!r.ok) { setMsg(r.message); return; }
    onCommit(r.save);
    setBought((b) => ({ id, n: (b?.n ?? 0) + 1 }));
    setMsg(`${node.name} ${(save.account.research[id] ?? 0) + 1}단계 연구 완료`);
  };

  const spent = researchNodes.reduce((a, n) => a + n.costPerRank.slice(0, save.account.research[n.id] ?? 0).reduce((x, y) => x + y, 0), 0);

  return (
    <div className="screen-in" style={S.root}>
      <ScreenHeader title="성장" onBack={onBack} tab={tab} onTab={setTab}
        tabs={[['research', '궤도 연구'], ['levels', '레벨 보상'], ['mastery', '지휘 숙련']]}
        right={<>개척 데이터 <b className="tnum">{data}</b></>} />

      {msg && (
        <div style={S.msg} role="status">
          <span>{msg}</span>
          <button className="cbtn" style={{ minHeight: 44, minWidth: 64 }} onClick={() => setMsg(null)}>확인</button>
        </div>
      )}

      {tab === 'research' ? (
        <main style={S.body}>
          <p className="gr-lead">
            궤도 연구는 모든 사령관에게 영구히 적용된다. 개척 데이터는 작전 성공, 보너스 목표, 연습에서 얻는다.
            {spent > 0 && <span className="tnum"> 지금까지 연구에 {spent}을 썼다.</span>}
          </p>
          <ul className="gr-list">
            {researchNodes.map((n) => {
              const rank = save.account.research[n.id] ?? 0;
              const max = rank >= n.maxRank;
              const cost = n.costPerRank[rank];
              const missing = (n.requires ?? []).filter((r) => (save.account.research[r.nodeId] ?? 0) < r.rank);
              const can = !max && !missing.length && cost !== undefined && data >= cost;
              return (
                <li key={bought?.id === n.id ? `${n.id}-${bought.n}` : n.id} className={[max ? 'max' : missing.length ? 'locked' : '', bought?.id === n.id ? 'just' : ''].join(' ').trim() || undefined}>
                  <div className="gr-name">
                    <b>{n.name}</b>
                    <span className="gr-pips" aria-label={`${rank}/${n.maxRank}단계`}>
                      {Array.from({ length: n.maxRank }, (_, i) => <i key={i} className={i < rank ? 'on' : undefined} />)}
                    </span>
                  </div>
                  <p>
                    {n.description.replace(/\s*\(.*필요\)$/, '')}
                    {missing.length > 0 && (
                      <em>먼저 {missing.map((r) => `${researchNodes.find((x) => x.id === r.nodeId)?.name ?? r.nodeId} ${r.rank}단계`).join(', ')}</em>
                    )}
                  </p>
                  <button className={can ? 'can' : undefined} data-sfx="buy" disabled={!can} onClick={() => buy(n.id)}
                    aria-label={max ? `${n.name} 최대 단계` : `${n.name} ${rank + 1}단계 연구, 데이터 ${cost}`}>
                    {max ? '완료' : <><span>{rank + 1}단계</span><b className="tnum">{cost}</b></>}
                  </button>
                </li>
              );
            })}
          </ul>
        </main>
      ) : tab === 'levels' ? (
        <LevelTab save={save} cmdId={cmdId} setCmdId={setCmdId} />
      ) : (
        <MasteryTab save={save} cmdId={cmdId} setCmdId={setCmdId} onCommit={onCommit} />
      )}
    </div>
  );
}

function perkText(p: CommanderLevelDef['perks'][number]): { text: string; kind: '해금' | '강화' } {
  switch (p.type) {
    case 'unlockUnit': return { text: `병종 해금: ${unitById.get(p.unitId)?.name ?? p.unitId}`, kind: '해금' };
    case 'unlockSkill': return { text: `스킬 해금: ${skillById.get(p.skillId)?.name ?? p.skillId}`, kind: '해금' };
    default: return { text: p.label, kind: '강화' };
  }
}

function LevelTab({ save, cmdId, setCmdId }: { save: SaveData; cmdId: string; setCmdId: (id: string) => void }) {
  const c = commanders.find((x) => x.id === cmdId) ?? commanders[0];
  const exp = save.commanders[c.id]?.exp ?? 0;
  const lv = levelFromExp(exp, progression);
  return (
    <main style={{ ...S.body, display: 'grid', gridTemplateColumns: '220px minmax(0, 1fr)', gap: 20 }}>
      <div style={{ display: 'grid', alignContent: 'start', gap: 2 }}>
        {commanders.map((x) => {
          const l = levelFromExp(save.commanders[x.id]?.exp ?? 0, progression);
          const on = x.id === c.id;
          return (
            <button key={x.id} className="gr-cmdr" aria-pressed={on} onClick={() => setCmdId(x.id)} style={{ ['--cmdr' as string]: x.themeColor }}>
              <Portrait id={x.id} color={x.themeColor} size={40} />
              <b>{x.name}</b>
              <span className="tnum">Lv.{l}</span>
            </button>
          );
        })}
        <p style={{ ...S.desc, marginTop: 8 }}>레벨 보상은 그 사령관이 주력일 때만 적용된다.</p>
      </div>
      <div style={{ display: 'grid', alignContent: 'start', gap: 6 }}>
        {c.levels.slice().sort((a, b) => a.level - b.level).map((l) => {
          const got = l.level <= lv;
          const next = l.level === lv + 1;
          const need = progression.expToReachLevel[l.level] ?? 0;
          return (
            <div key={l.level} className="cut" style={{
              ...S.level,
              opacity: got || next ? 1 : 0.6,
              boxShadow: next ? `inset 0 0 0 2px ${c.themeColor}` : got ? `inset 3px 0 0 ${c.themeColor}` : undefined,
            }}>
              <div style={{ display: 'grid', gap: 2, minWidth: 92 }}>
                <b style={{ fontSize: 18, color: got ? c.themeColor : undefined }}>Lv.{l.level}</b>
                <span className="tnum" style={S.dim}>
                  {got ? '달성' : next ? `${need - exp} 남음` : `경험치 ${need}`}
                </span>
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 2 }}>
                {l.perks.map((p, i) => {
                  const t = perkText(p);
                  return <li key={i} style={{ fontSize: 15, lineHeight: 1.45, color: t.kind === '해금' ? 'var(--ink)' : 'var(--ink-dim)' }}>{t.text}</li>;
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </main>
  );
}

const S = {
  root: { height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--bg)' },
  head: { display: 'flex', alignItems: 'center', gap: 16, padding: '10px 18px', background: 'var(--panel)', borderBottom: '1px solid var(--line)', flexWrap: 'wrap' },
  body: { flex: 1, minHeight: 0, overflowY: 'auto', touchAction: 'pan-y', padding: '14px 20px 20px' },
  note: { margin: '0 0 12px', fontSize: 15, lineHeight: 1.6 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 12 },
  card: { display: 'flex', flexDirection: 'column', gap: 8, padding: '14px 16px', background: 'var(--panel)', minHeight: 200 },
  desc: { fontSize: 14, lineHeight: 1.5, color: 'var(--ink-dim)' },
  dim: { color: 'var(--ink-dim)', fontSize: 13 },
  level: { display: 'flex', gap: 14, alignItems: 'flex-start', padding: '10px 14px', background: 'var(--panel)' },
  msg: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, margin: '10px 18px 0', padding: '4px 4px 4px 14px', background: 'var(--panel)', boxShadow: 'inset 0 0 0 1px var(--accent)' },
} satisfies Record<string, CSSProperties>;
