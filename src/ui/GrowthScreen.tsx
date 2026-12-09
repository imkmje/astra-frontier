/**
 * 성장 화면: 궤도 연구(개척 데이터로 사는 계정 공용 영구 강화), 사령관 레벨 보상 미리보기, 지휘 숙련(3.20).
 * 연구는 모든 사령관에게 적용되고, 레벨 보상은 그 사령관이 주력일 때만 적용된다.
 */
import { Icon } from './Icon';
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
  const data = save.account.frontierData;

  const buy = (id: string) => {
    const node = researchNodes.find((n) => n.id === id);
    if (!node) return;
    const r = purchaseResearch(save, node);
    if (!r.ok) { setMsg(r.message); return; }
    onCommit(r.save);
    setMsg(`${node.name} ${(save.account.research[id] ?? 0) + 1}단계 연구 완료`);
  };

  const spent = researchNodes.reduce((a, n) => a + n.costPerRank.slice(0, save.account.research[n.id] ?? 0).reduce((x, y) => x + y, 0), 0);

  return (
    <div style={S.root}>
      <header style={S.head}>
        <button className="cbtn cut" style={{ minWidth: 112 }} onClick={onBack}><Icon name="back" size={16} /> 정비로</button>
        <strong style={{ fontSize: 24 }}>성장</strong>
        <div role="tablist" style={{ display: 'flex', gap: 8 }}>
          {(['research', 'levels', 'mastery'] as const).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className="cbtn cut" onClick={() => setTab(t)}
              style={{ minWidth: 140, boxShadow: tab === t ? 'inset 0 0 0 2px var(--accent)' : undefined }}>
              {t === 'research' ? '궤도 연구' : t === 'levels' ? '사령관 레벨 보상' : '지휘 숙련'}
            </button>
          ))}
        </div>
        <span className="tnum" style={{ marginLeft: 'auto', fontSize: 18 }}>
          개척 데이터 <b style={{ color: '#7fe8ff' }}>{data}</b>
        </span>
      </header>

      {msg && (
        <div style={S.msg} role="status">
          <span>{msg}</span>
          <button className="cbtn" style={{ minHeight: 44, minWidth: 64 }} onClick={() => setMsg(null)}>확인</button>
        </div>
      )}

      {tab === 'research' ? (
        <main style={S.body}>
          <p style={S.note}>
            궤도 연구는 <b>모든 사령관</b>에게 영구 적용됩니다. 개척 데이터는 미션 성공·보너스 목표·연습 모드에서 얻습니다.
            <span className="tnum" style={S.dim}> 지금까지 연구에 쓴 데이터 {spent}</span>
          </p>
          <div style={S.grid}>
            {researchNodes.map((n) => {
              const rank = save.account.research[n.id] ?? 0;
              const max = rank >= n.maxRank;
              const cost = n.costPerRank[rank];
              const missing = (n.requires ?? []).filter((r) => (save.account.research[r.nodeId] ?? 0) < r.rank);
              const can = !max && !missing.length && cost !== undefined && data >= cost;
              return (
                <div key={n.id} className="cut" style={S.card}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                    <b style={{ fontSize: 17 }}>{n.name}</b>
                    <span className="tnum" style={{ ...S.dim, marginLeft: 'auto' }}>{rank}/{n.maxRank}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 4 }} aria-hidden>
                    {Array.from({ length: n.maxRank }, (_, i) => (
                      <span key={i} style={{ flex: 1, height: 6, background: i < rank ? 'var(--accent)' : 'var(--line)' }} />
                    ))}
                  </div>
                  <span style={S.desc}>{n.description.replace(/\s*\(.*필요\)$/, '')}</span>
                  {missing.length > 0 && (
                    <span style={{ ...S.desc, color: 'var(--threat)' }}>
                      먼저 필요: {missing.map((r) => `${researchNodes.find((x) => x.id === r.nodeId)?.name ?? r.nodeId} ${r.rank}단계`).join(', ')}
                    </span>
                  )}
                  <button className="cbtn cut" disabled={!can} onClick={() => buy(n.id)}
                    aria-label={max ? `${n.name} 최대 단계` : `${n.name} ${rank + 1}단계 연구, 데이터 ${cost}`}
                    style={{ minHeight: 52, marginTop: 'auto', opacity: can ? 1 : 0.55, boxShadow: can ? 'inset 0 0 0 2px var(--accent)' : undefined }}>
                    {max ? '최대 단계' : <span className="tnum">{rank + 1}단계 연구 · 데이터 {cost}</span>}
                  </button>
                </div>
              );
            })}
          </div>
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
    <main style={{ ...S.body, display: 'grid', gridTemplateColumns: '240px minmax(0, 1fr)', gap: 16 }}>
      <div style={{ display: 'grid', alignContent: 'start', gap: 8 }}>
        {commanders.map((x) => {
          const l = levelFromExp(save.commanders[x.id]?.exp ?? 0, progression);
          const on = x.id === c.id;
          return (
            <button key={x.id} className="cbtn cut" aria-pressed={on} onClick={() => setCmdId(x.id)}
              style={{ display: 'grid', justifyItems: 'start', minHeight: 64, padding: '8px 14px', boxShadow: on ? `inset 0 0 0 2px ${x.themeColor}` : undefined }}>
              <b style={{ color: x.themeColor }}>{x.name}</b>
              <span style={S.dim}>Lv.{l} · {x.title}</span>
            </button>
          );
        })}
        <p style={{ ...S.desc, marginTop: 6 }}>레벨 보상은 그 사령관이 <b>주력</b>일 때만 적용됩니다.</p>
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
  body: { flex: 1, minHeight: 0, overflowY: 'auto', touchAction: 'pan-y', padding: 16 },
  note: { margin: '0 0 12px', fontSize: 15, lineHeight: 1.6 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 12 },
  card: { display: 'flex', flexDirection: 'column', gap: 8, padding: '14px 16px', background: 'var(--panel)', minHeight: 200 },
  desc: { fontSize: 14, lineHeight: 1.5, color: 'var(--ink-dim)' },
  dim: { color: 'var(--ink-dim)', fontSize: 13 },
  level: { display: 'flex', gap: 14, alignItems: 'flex-start', padding: '10px 14px', background: 'var(--panel)' },
  msg: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, margin: '10px 18px 0', padding: '4px 4px 4px 14px', background: 'var(--panel)', boxShadow: 'inset 0 0 0 1px var(--accent)' },
} satisfies Record<string, CSSProperties>;
