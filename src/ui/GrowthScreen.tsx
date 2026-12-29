/**
 * 성장 화면 (4.76 개편): 사령관 한 명 = 한 페이지(레벨 길·훈련·지휘 숙련), 궤도 연구(계정 공용 영구 강화), 부대 색.
 * 연구는 모든 사령관에게 적용되고, 레벨 보상은 그 사령관이 주력일 때만 적용된다.
 */
import { CountUp } from './CountUp';
import { Toast, toast, type ToastMsg } from './Toast';
import { ScreenHeader } from './ScreenHeader';
import { useState, type CSSProperties } from 'react';
import { commanders, missionById, progression, researchNodes } from '../data/registry';
import type { SaveData } from '../engine/types';
import { purchaseResearch, purchaseDeepResearch, buyUnitColor } from '../store/saveManager';
import { DEEP_MAX_LEVEL, DEEP_RESEARCH, deepCost, deepEffectLabel, deepOpen, deepSpent } from '../data/deepResearch';
import { UNIT_COLORS, colorUnlocked } from '../data/cosmetics';
import { ACHIEVEMENTS } from '../data/achievements';
import { CommanderGrowth } from './CommanderGrowth';
import { freeMastery } from '../data/mastery';
import { SkillIcon, paintedIcon } from './SkillIcon';

type Tab = 'cmdr' | 'research' | 'shop';

interface Props {
  save: SaveData;
  initialCommanderId: string;
  onCommit: (next: SaveData) => void;
  onBack: () => void;
}

export function GrowthScreen({ save, initialCommanderId, onCommit, onBack }: Props) {
  const [tab, setTab] = useState<Tab>('cmdr');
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
  const buyDeep = (id: string) => {
    const def = DEEP_RESEARCH.find((d) => d.id === id);
    if (!def) return;
    const r = purchaseDeepResearch(save, def);
    if (!r.ok) { setMsg(r.message, 'bad'); return; }
    onCommit(r.save);
    setBought((b) => ({ id, n: (b?.n ?? 0) + 1 }));
    setMsg(`${def.name} ${(save.account.research[id] ?? 0) + 1}단계 연구 완료`);
  };

  const freeTotal = commanders.reduce((n, c) => { const p = save.commanders[c.id]; return n + (p ? freeMastery(p.exp, p.mastery, progression) : 0); }, 0);
  const spent = researchNodes.reduce((a, n) => a + n.costPerRank.slice(0, save.account.research[n.id] ?? 0).reduce((x, y) => x + y, 0), 0)
    + deepSpent(save.account.research);

  return (
    <div className="screen-in" style={S.root}>
      <ScreenHeader title="성장" onBack={onBack} tab={tab} onTab={setTab}
        tabs={[['cmdr', '사령관', freeTotal > 0 ? <i className="mastery-badge inline tnum" aria-label={`숙련 점수 ${freeTotal}점 남음`}>+{freeTotal}</i> : null], ['research', '궤도 연구'], ['shop', '부대 색']]}
        right={<>개척 데이터 <CountUp value={data} /></>} />

      <Toast msg={msg} onDone={() => setMsgRaw(null)} />

      {tab === 'research' ? (
        <main className="tab-body" style={S.body}>
          <p className="gr-lead">
            궤도 연구는 모든 사령관에게 영구히 적용됩니다. 개척 데이터는 작전 성공, 보너스 목표, 연습에서 얻습니다.
            {spent > 0 && <span className="tnum"> 지금까지 연구에 {spent}을 썼습니다.</span>}
          </p>
          {[researchNodes.filter((n) => !n.requiresMission && !n.branch), researchNodes.filter((n) => n.requiresMission), researchNodes.filter((n) => n.branch === 'command')].map((list, tier) => {
            if (!list.length) return null;
            const gate = list[0].requiresMission;
            const open = !gate || (save.missions[gate]?.clears ?? 0) > 0;
            const gateName = gate ? missionById.get(gate)?.name ?? gate : '';
            return (
              <section key={tier} style={{ display: 'grid', gap: 8 }}>
                {tier === 2 && (
                  <h3 style={{ margin: '14px 0 0', fontSize: 16 }}>지휘 궤도 <small style={{ color: 'var(--ink-dim)', fontWeight: 400, fontSize: 13 }}>영웅·궁극기·고유 장치·보상을 키우는 연구</small></h3>
                )}
                {tier === 1 && (
                  <h3 style={{ margin: '14px 0 0', fontSize: 16 }}>2단계 연구 {open
                    ? <small style={{ color: 'var(--ink-dim)', fontWeight: 400, fontSize: 13 }}>더 비싸지만 더 깊이 들어가는 연구</small>
                    : <small style={{ color: 'var(--threat)', fontWeight: 400, fontSize: 13 }}>「{gateName}」을 이기면 열립니다</small>}</h3>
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
                  <div className="gr-name gr-name-ic">
                    {paintedIcon(n.id) ? <SkillIcon id={n.id} size={44} muted={!max && (missing.length > 0 || shut)} /> : <span className="gr-ic-empty" aria-hidden />}
                    <span className="gr-name-txt">
                      <b>{n.name}</b>
                      <span className="gr-pips" aria-label={`${rank}/${n.maxRank}단계`}>
                        {Array.from({ length: n.maxRank }, (_, i) => <i key={i} className={i < rank ? 'on' : undefined} />)}
                      </span>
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
          <section style={{ display: 'grid', gap: 8 }}>
            <h3 style={{ margin: '14px 0 0', fontSize: 16 }}>심화 연구 <small style={{ color: 'var(--ink-dim)', fontWeight: 400, fontSize: 13 }}>갈래를 끝까지 올리면 열립니다. 단계에 끝이 없고, 올릴수록 값은 오르고 오르는 폭은 줄어듭니다</small></h3>
            <ul className="gr-list">
              {DEEP_RESEARCH.map((d) => {
                const level = save.account.research[d.id] ?? 0;
                const max = level >= DEEP_MAX_LEVEL;
                const open = deepOpen(d, save.account.research);
                const cost = deepCost(level);
                const can = open && !max && data >= cost;
                const need = researchNodes.find((x) => x.id === d.requires.nodeId);
                return (
                  <li key={bought?.id === d.id ? `${d.id}-${bought.n}` : d.id} className={[max ? 'max' : !open ? 'locked' : '', bought?.id === d.id ? 'just' : ''].join(' ').trim() || undefined}>
                    <div className="gr-name gr-name-ic">
                      {(() => { const ic = paintedIcon(d.id) ? d.id : paintedIcon(d.requires.nodeId) ? d.requires.nodeId : null; return ic ? <SkillIcon id={ic} size={44} muted={!open} /> : <span className="gr-ic-empty" aria-hidden />; })()}
                      <span className="gr-name-txt">
                        <b>{d.name}</b>
                        <span className="gr-deep-lv tnum">{level > 0 ? `${level}단계` : '아직 0단계'}</span>
                      </span>
                    </div>
                    <p>
                      {d.text.replace('{v}', '')}{level > 0
                        ? <><b className="tnum" style={{ color: 'var(--accent)' }}>{deepEffectLabel(d, level)}</b>
                          {!max && <span className="tnum" style={{ color: 'var(--ink-dim)' }}>, 다음 단계 {deepEffectLabel(d, level + 1)}</span>}</>
                        : <span className="tnum">{deepEffectLabel(d, 1)} <span style={{ color: 'var(--ink-dim)' }}>(1단계)</span></span>}
                      {!open && <em>먼저 {need?.name ?? d.requires.nodeId} {d.requires.rank}단계</em>}
                    </p>
                    <button className={can ? 'can' : undefined} data-sfx="buy" disabled={!can} onClick={() => buyDeep(d.id)}
                      aria-label={max ? `${d.name} 최대 단계` : `${d.name} ${level + 1}단계 연구, 데이터 ${cost}`}>
                      {max ? '완료' : <><span>{level + 1}단계</span><b className="tnum">{cost}</b></>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </main>
      ) : tab === 'shop' ? (
        <ShopTab save={save} onCommit={onCommit} setMsg={setMsg} />
      ) : (
        <CommanderGrowth save={save} cmdId={cmdId} setCmdId={setCmdId} onCommit={onCommit} setMsg={setMsg} />
      )}
    </div>
  );
}

/** (4.10) 부대 색 가게: 남는 개척 데이터를 쓰는 곳 (4.76 훈련은 사령관 페이지로 옮김) */
function ShopTab({ save, onCommit, setMsg }: { save: SaveData; onCommit: (s: SaveData) => void; setMsg: (m: string, tone?: ToastMsg['tone']) => void }) {
  const data = save.account.frontierData;
  const owned = save.account.ownedColors ?? [];
  const shop = UNIT_COLORS.filter((x) => x.price !== undefined);
  const current = save.settings.unitColor;
  const lockedColor = (c: (typeof UNIT_COLORS)[number]) => !colorUnlocked(c, save.achievements ?? {}, save.account.ownedColors);
  const pickColor = (id: string | undefined) => {
    const settings = { ...save.settings };
    if (id) settings.unitColor = id; else delete settings.unitColor;
    onCommit({ ...save, settings });
  };
  const buy = (id: string, price: number, name: string) => {
    const r = buyUnitColor(save, id, price);
    if (!r.ok) { setMsg(r.message, 'bad'); return; }
    onCommit(r.save);
    setMsg(`부대 색 「${name}」을 샀습니다. 위에서 눌러 고르세요.`);
  };
  return (
    <main className="tab-body" style={S.body}>
      <p className="gr-lead">전장에서 내 병력을 그리는 색입니다. 겉모습만 바뀌고, 다음 전투부터 씁니다.</p>
      <div style={S.swatches} role="radiogroup" aria-label="부대 색">
        {[undefined, ...UNIT_COLORS.filter((c) => !lockedColor(c))].map((c) => {
          const on = c ? current === c.id : !current;
          return (
            <button key={c?.id ?? 'own'} className="cbtn cut" role="radio" aria-checked={on} onClick={() => pickColor(c?.id)}
              style={{ ...S.swatch, boxShadow: on ? `inset 0 0 0 2px ${c?.color ?? 'var(--accent)'}` : undefined }}>
              <span style={{ ...S.dot, background: c?.color ?? 'conic-gradient(#4fd1e8, #f0a040, #9fe870, #c08bff, #ffd166, #4fd1e8)' }} />
              <span>{c?.name ?? '사령관 색'}</span>
            </button>
          );
        })}
      </div>
      <LockedColors list={UNIT_COLORS.filter((c) => lockedColor(c) && c.price === undefined)} />
      <h3 className="gr-shop">개척 데이터로 사는 색</h3>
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
              <p>{has ? '가지고 있습니다.' : '전장에서 내 병력을 이 색으로 그립니다.'}</p>
              <button className={can ? 'can' : undefined} data-sfx="buy" disabled={!can} onClick={() => buy(x.id, price, x.name)}
                aria-label={has ? `${x.name} 보유` : `${x.name} 구매, 데이터 ${price}`}>
                {has ? '보유' : <><span>구매</span><b className="tnum">{price}</b></>}
              </button>
            </li>
          );
        })}
      </ul>
    </main>
  );
}

/** 5.89 아직 못 연 부대 색: 색칸만 모아 두고, 누르면 여는 방법을 한 줄로 알려 준다 */
function LockedColors({ list }: { list: readonly (typeof UNIT_COLORS)[number][] }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!list.length) return null;
  const c = list.find((x) => x.id === open);
  const need = c && ACHIEVEMENTS.find((a) => a.id === c.achievement);
  return (
    <div style={{ display: 'grid', gap: 4 }}>
      <p style={{ ...S.dim, margin: 0, minHeight: 20 }} aria-live="polite">
        {!c ? `아직 못 연 색 ${list.length}개. 누르면 여는 방법이 나옵니다.`
          : <><b style={{ color: 'var(--ink)' }}>{c.name}</b> {need ? `「${need.name}」 달성 시: ${need.description}` : ''}</>}
      </p>
      <div className="rec-locked">
        {list.map((x) => (
          <button key={x.id} aria-label={`${x.name}, 잠김`} aria-pressed={open === x.id} onClick={() => setOpen(open === x.id ? null : x.id)}>
            <span style={{ background: x.color }} />
          </button>
        ))}
      </div>
    </div>
  );
}

const S = {
  swatches: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8, marginBottom: 12 },
  swatch: { display: 'flex', alignItems: 'center', gap: 10, minHeight: 52, padding: '6px 10px', fontSize: 14 },
  dot: { width: 24, height: 24, borderRadius: 3, flex: 'none' },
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
