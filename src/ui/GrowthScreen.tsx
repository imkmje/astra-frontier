/**
 * 성장 화면: 궤도 연구(개척 데이터로 사는 계정 공용 영구 강화), 사령관 레벨 보상 미리보기, 지휘 숙련(3.20).
 * 연구는 모든 사령관에게 적용되고, 레벨 보상은 그 사령관이 주력일 때만 적용된다.
 */
import { ULT_UNLOCK } from '../engine/types';
import { CountUp } from './CountUp';
import { Toast, toast, type ToastMsg } from './Toast';
import { APEX_LEVEL, APEX_TITLE, isApex } from '../data/levelsBeyond';
import { ScreenHeader } from './ScreenHeader';
import { Portrait } from './Portrait';
import { useState, type CSSProperties } from 'react';
import { commanders, missionById, progression, researchNodes, skillById, unitById } from '../data/registry';
import type { CommanderLevelDef, SaveData } from '../engine/types';
import { levelFromExp, purchaseResearch, trainCommander, trainCost, buyUnitColor, TRAIN_EXP } from '../store/saveManager';
import { UNIT_COLORS } from '../data/cosmetics';
import { MasteryTab } from './MasteryTab';
import { freeMastery } from '../data/mastery';

type Tab = 'research' | 'levels' | 'mastery' | 'train';

interface Props {
  save: SaveData;
  initialCommanderId: string;
  onCommit: (next: SaveData) => void;
  onBack: () => void;
}

export function GrowthScreen({ save, initialCommanderId, onCommit, onBack }: Props) {
  const [tab, setTab] = useState<Tab>('research');
  const [cmdId, setCmdId] = useState(initialCommanderId);
  const [msg, setMsgRaw] = useState<ToastMsg | null>(null);
  const setMsg = (text: string, tone: ToastMsg['tone'] = 'ok') => setMsgRaw(toast(text, tone));
  const [bought, setBought] = useState<{ id: string; n: number } | null>(null);
  const data = save.account.frontierData;

  const buy = (id: string) => {
    const node = researchNodes.find((n) => n.id === id);
    if (!node) return;
    const r = purchaseResearch(save, node);
    if (!r.ok) { setMsg(r.message, 'bad'); return; }
    onCommit(r.save);
    setBought((b) => ({ id, n: (b?.n ?? 0) + 1 }));
    setMsg(`${node.name} ${(save.account.research[id] ?? 0) + 1}단계 연구 완료`);
  };

  const freeTotal = commanders.reduce((n, c) => { const p = save.commanders[c.id]; return n + (p ? freeMastery(p.exp, p.mastery, progression) : 0); }, 0);
  const spent = researchNodes.reduce((a, n) => a + n.costPerRank.slice(0, save.account.research[n.id] ?? 0).reduce((x, y) => x + y, 0), 0);

  return (
    <div className="screen-in" style={S.root}>
      <ScreenHeader title="성장" onBack={onBack} tab={tab} onTab={setTab}
        tabs={[['research', '궤도 연구'], ['train', '훈련소'], ['levels', '레벨 보상'], ['mastery', '지휘 숙련', freeTotal > 0 ? <i className="mastery-badge inline tnum" aria-label={`숙련 점수 ${freeTotal}점 남음`}>+{freeTotal}</i> : null]]}
        right={<>개척 데이터 <CountUp value={data} /></>} />

      <Toast msg={msg} onDone={() => setMsgRaw(null)} />

      {tab === 'research' ? (
        <main className="tab-body" style={S.body}>
          <p className="gr-lead">
            궤도 연구는 모든 사령관에게 영구히 적용된다. 개척 데이터는 작전 성공, 보너스 목표, 연습에서 얻는다.
            {spent > 0 && <span className="tnum"> 지금까지 연구에 {spent}을 썼다.</span>}
          </p>
          {[researchNodes.filter((n) => !n.requiresMission), researchNodes.filter((n) => n.requiresMission)].map((list, tier) => {
            if (!list.length) return null;
            const gate = list[0].requiresMission;
            const open = !gate || (save.missions[gate]?.clears ?? 0) > 0;
            const gateName = gate ? missionById.get(gate)?.name ?? gate : '';
            return (
              <section key={tier} style={{ display: 'grid', gap: 8 }}>
                {tier > 0 && (
                  <h3 style={{ margin: '14px 0 0', fontSize: 17 }}>2단계 연구 {open
                    ? <small style={{ color: 'var(--ink-dim)', fontWeight: 400, fontSize: 13 }}>더 비싸지만 더 깊이 들어가는 연구</small>
                    : <small style={{ color: 'var(--threat)', fontWeight: 400, fontSize: 13 }}>「{gateName}」을 이기면 열린다</small>}</h3>
                )}
                <ul className="gr-list">
            {list.map((n) => {
              const rank = save.account.research[n.id] ?? 0;
              const max = rank >= n.maxRank;
              const cost = n.costPerRank[rank];
              const missing = (n.requires ?? []).filter((r) => (save.account.research[r.nodeId] ?? 0) < r.rank);
              const shut = !open;
              const can = !shut && !max && !missing.length && cost !== undefined && data >= cost;
              return (
                <li key={bought?.id === n.id ? `${n.id}-${bought.n}` : n.id} className={[max ? 'max' : missing.length || shut ? 'locked' : '', bought?.id === n.id ? 'just' : ''].join(' ').trim() || undefined}>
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
              </section>
            );
          })}
        </main>
      ) : tab === 'train' ? (
        <TrainTab save={save} cmdId={cmdId} setCmdId={setCmdId} onCommit={onCommit} setMsg={setMsg} />
      ) : tab === 'levels' ? (
        <LevelTab save={save} cmdId={cmdId} setCmdId={setCmdId} />
      ) : (
        <MasteryTab save={save} cmdId={cmdId} setCmdId={setCmdId} onCommit={onCommit} />
      )}
    </div>
  );
}

/** (4.10) 사령관 훈련소 + 부대 색 가게: 남는 개척 데이터를 쓰는 곳 */
function TrainTab({ save, cmdId, setCmdId, onCommit, setMsg }: { save: SaveData; cmdId: string; setCmdId: (id: string) => void; onCommit: (s: SaveData) => void; setMsg: (m: string, tone?: ToastMsg['tone']) => void }) {
  const data = save.account.frontierData;
  const max = progression.maxCommanderLevel;
  const c = commanders.find((x) => x.id === cmdId) ?? commanders[0];
  const exp = save.commanders[c.id]?.exp ?? 0;
  const lv = levelFromExp(exp, progression);
  const full = lv >= max;
  const cost = trainCost(lv);
  const need = full ? 0 : (progression.expToReachLevel[lv + 1] ?? 0) - exp;
  const [pops, setPops] = useState<{ n: number; up: boolean; id: string }>({ n: 0, up: false, id: '' });
  const mine = pops.id === c.id;
  const lo = progression.expToReachLevel[lv] ?? 0;
  const hi = progression.expToReachLevel[lv + 1] ?? lo;
  const pct = full ? 100 : Math.max(0, Math.min(100, ((exp - lo) / Math.max(1, hi - lo)) * 100));
  const train = () => {
    const r = trainCommander(save, c.id, progression);
    if (!r.ok) { setMsg(r.message, 'bad'); return; }
    onCommit(r.save);
    const nl = levelFromExp(r.save.commanders[c.id].exp, progression);
    setPops((p) => ({ n: p.n + 1, up: nl > lv, id: c.id }));
    setMsg(nl > lv ? `${c.name} 훈련 완료 — Lv.${nl} 달성` : `${c.name} 훈련 완료 — 경험치 +${r.gained}`);
  };
  const owned = save.account.ownedColors ?? [];
  const shop = UNIT_COLORS.filter((x) => x.price !== undefined);
  const buy = (id: string, price: number, name: string) => {
    const r = buyUnitColor(save, id, price);
    if (!r.ok) { setMsg(r.message, 'bad'); return; }
    onCommit(r.save);
    setMsg(`부대 색 「${name}」을 샀다. 기록 화면에서 고를 수 있다.`);
  };
  return (
    <main className="tab-body" style={{ ...S.body, display: 'grid', gridTemplateColumns: '220px minmax(0, 1fr)', gap: 20 }}>
      <div style={{ display: 'grid', alignContent: 'start', gap: 2 }}>
        {commanders.map((x) => {
          const l = levelFromExp(save.commanders[x.id]?.exp ?? 0, progression);
          return (
            <button key={x.id} className="gr-cmdr" aria-pressed={x.id === c.id} onClick={() => setCmdId(x.id)} style={{ ['--cmdr' as string]: x.themeColor }}>
              <Portrait id={x.id} color={x.themeColor} size={40} apex={isApex(l)} />
              <b>{x.name}</b>
              <span className="tnum">Lv.{l}</span>
            </button>
          );
        })}
      </div>
      <div style={{ display: 'grid', alignContent: 'start', gap: 14 }}>
        <p className="gr-lead">
          훈련소에서는 개척 데이터로 아무 사령관에게나 경험치를 줄 수 있다. 레벨이 높을수록 비싸고, 최대 레벨(Lv.{max})까지만 오른다.
          작전에 직접 나가는 편이 더 효율이 좋다.
        </p>
        <ul className="gr-list">
          <li className={`train-row${full ? ' max' : ''}`} style={{ ['--cmdr' as string]: c.themeColor }}>
            <div className="gr-name">
              <b style={{ color: c.themeColor }}>{c.name}</b>
              <span key={`lv${lv}`} className={`tnum${mine && pops.up ? ' lv-pop' : ''}`} style={S.dim}>Lv.{lv}</span>
              <i className="exp-bar" aria-hidden><i style={{ width: `${pct}%` }} /></i>
            </div>
            <p className="tnum">{full ? '이미 최대 레벨이다. 이 뒤의 경험치(지휘 숙련)는 작전에서만 얻는다.' : <>훈련 한 번에 경험치 +{TRAIN_EXP}. 다음 레벨까지 {need} 남음.</>}</p>
            <button className={!full && data >= cost ? 'can' : undefined} data-sfx="buy" disabled={full || data < cost} onClick={train}
              aria-label={full ? `${c.name} 최대 레벨` : `${c.name} 훈련, 데이터 ${cost}`}>
              {full ? '최대' : <><span>훈련</span><b className="tnum">{cost}</b></>}
              {mine && pops.n > 0 && <span key={pops.n} className={`float-up${pops.up ? ' big' : ''}`} aria-hidden>{pops.up ? 'LEVEL UP' : `+${TRAIN_EXP}`}</span>}
            </button>
          </li>
        </ul>
        <h3 style={{ margin: '8px 0 0', fontSize: 17 }}>부대 색 <small style={S.dim}>순전히 겉모습만 바뀐다. 산 색은 기록 화면에서 고른다.</small></h3>
        <ul className="gr-list">
          {shop.map((x) => {
            const has = owned.includes(x.id);
            const price = x.price ?? 0;
            const can = !has && data >= price;
            return (
              <li key={x.id} className={has ? 'max' : undefined}>
                <div className="gr-name" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span aria-hidden style={{ width: 26, height: 26, borderRadius: '50%', background: x.color, flex: 'none' }} />
                  <b>{x.name}</b>
                </div>
                <p>{has ? '가지고 있다.' : '전장에서 내 병력을 이 색으로 그린다.'}</p>
                <button className={can ? 'can' : undefined} data-sfx="buy" disabled={!can} onClick={() => buy(x.id, price, x.name)}
                  aria-label={has ? `${x.name} 보유` : `${x.name} 구매, 데이터 ${price}`}>
                  {has ? '보유' : <><span>구매</span><b className="tnum">{price}</b></>}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </main>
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
    <main className="tab-body" style={{ ...S.body, display: 'grid', gridTemplateColumns: '220px minmax(0, 1fr)', gap: 20 }}>
      <div style={{ display: 'grid', alignContent: 'start', gap: 2 }}>
        {commanders.map((x) => {
          const l = levelFromExp(save.commanders[x.id]?.exp ?? 0, progression);
          const on = x.id === c.id;
          return (
            <button key={x.id} className="gr-cmdr" aria-pressed={on} onClick={() => setCmdId(x.id)} style={{ ['--cmdr' as string]: x.themeColor }}>
              <Portrait id={x.id} color={x.themeColor} size={40} apex={isApex(l)} />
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
                {(c.doctrines ?? []).filter((d) => d.unlockLevel === l.level).map((d) => (
                  <li key={d.id} style={{ fontSize: 15, lineHeight: 1.45, color: 'var(--ink)' }}>교리 해금: {d.name}</li>
                ))}
                {l.level === ULT_UNLOCK && c.ultimate && <li style={{ fontSize: 15, lineHeight: 1.45, color: '#ffd36b' }}>궁극기 해금: {c.ultimate.name}</li>}
                {l.level === APEX_LEVEL && <li style={{ fontSize: 15, lineHeight: 1.45, color: '#ffd166' }}>초상 금테 · 칭호 「{APEX_TITLE}」</li>}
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
} satisfies Record<string, CSSProperties>;
