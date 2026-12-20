/**
 * 출격 보급품 고르기 (4.19 출격 준비 화면 → 4.21 원정 시작에도 같이 쓴다).
 * mul: 값 배수 (원정은 세 작전 내내 쓰므로 2배)
 *
 * 5.28.1 배치 개편 — 위에서 아래로:
 *  1. 고른 보급품 세 칸 (이름·등급·값, 빼기 단추)
 *  2. 자세히 보기: 누른 보급품의 일반·고급·최상급 효과와 값을 나란히 놓고, 등급을 눌러 담는다. 못 담으면 이유를 적는다.
 *  3. 갈래 단추 (공격·생존·기지·스킬·장치·자원·보상·특수)
 *  4. 그 갈래의 카드 목록. 카드는 누르면 자세히 보기에 뜰 뿐 펼쳐지지 않으므로 배치가 흔들리지 않는다.
 */
import { useState, type CSSProperties } from 'react';
import {
  SORTIE_SUPPLIES, SORTIE_SUPPLY_MAX, SUPPLY_GROUPS, SUPPLY_TIER_NAMES,
  parseSupplyId, sortieSupplyById, supplyIdOf, tierable, type SortieSupplyDef, type SupplyTier,
} from '../data/sortieSupplies';

interface Props {
  supplies: string[];
  onSupplies: (ids: string[]) => void;
  data: number;
  mul?: number;
  title: string;
  /** 제목 옆 작은 설명 (짧게) */
  sub: string;
  h3Style?: CSSProperties;
  /** 5.12 보상형 보급품을 숨긴다 (원정: 보상이 작전 결과와 따로 정산된다) */
  noReward?: boolean;
}

const dim: CSSProperties = { color: 'var(--ink-dim)', fontSize: 13, fontWeight: 400 };
const byId = new Map(SORTIE_SUPPLIES.map((x) => [x.id, x]));

/** 한 등급의 이름·효과·값 */
function tierInfo(x: SortieSupplyDef, t: SupplyTier) {
  if (t === 1 || !x.tiers) return { title: '', short: x.short, text: x.text, price: x.price };
  const d = x.tiers[t];
  return { title: d.title, short: d.short, text: d.text, price: d.price };
}

export function SupplyPicker({ supplies, onSupplies, data, mul = 1, title, sub, h3Style, noReward }: Props) {
  const groups = SUPPLY_GROUPS.filter((g) => !(noReward && g.id === 'reward'));
  const price = (id: string) => (sortieSupplyById(id)?.price ?? 0) * mul;
  const used = supplies.reduce((t, id) => t + price(id), 0);
  const left = data - used;
  const full = supplies.length >= SORTIE_SUPPLY_MAX;
  const pickedOf = (base: string) => supplies.find((id) => parseSupplyId(id).base === base);
  const rewardTaken = supplies.some((id) => sortieSupplyById(id)?.reward);
  const specialTaken = supplies.some((id) => sortieSupplyById(id)?.special);

  const [groupId, setGroupId] = useState(groups[0].id);
  const [focusId, setFocusId] = useState<string>(() => (supplies[0] ? parseSupplyId(supplies[0]).base : groups[0].ids[0]));
  const group = groups.find((g) => g.id === groupId) ?? groups[0];
  const focus = byId.get(focusId) ?? byId.get(group.ids[0])!;
  const focusPicked = pickedOf(focus.id);
  const focusTier = focusPicked ? parseSupplyId(focusPicked).tier : 0;

  /** 이 보급품을 이 등급으로 담을 수 없는 이유 (담을 수 있으면 빈 문자열) */
  const blockOf = (x: SortieSupplyDef, t: SupplyTier): string => {
    const picked = pickedOf(x.id);
    const cost = tierInfo(x, t).price * mul;
    if (picked) {
      const short = cost - price(picked) - left;
      return short > 0 ? `데이터가 ${short} 모자랍니다.` : '';
    }
    if (full) return `보급품 ${SORTIE_SUPPLY_MAX}개가 꽉 찼습니다. 위에서 하나를 빼세요.`;
    if (x.reward && rewardTaken) return '보상형 보급품은 하나만 고를 수 있습니다.';
    if (x.special && specialTaken) return '특수 보급품은 하나만 고를 수 있습니다.';
    if (cost > left) return `데이터가 ${cost - left} 모자랍니다.`;
    return '';
  };
  const put = (x: SortieSupplyDef, t: SupplyTier) => {
    const picked = pickedOf(x.id);
    const id = supplyIdOf(x.id, t);
    onSupplies(picked ? supplies.map((i) => (i === picked ? id : i)) : [...supplies, id]);
  };
  const remove = (base: string) => onSupplies(supplies.filter((i) => parseSupplyId(i).base !== base));
  const open = (base: string) => {
    setFocusId(base);
    const g = groups.find((gg) => gg.ids.includes(base));
    if (g) setGroupId(g.id);
  };

  const tiers: SupplyTier[] = tierable(focus) ? [1, 2, 3] : [1];
  return (
    <div className="sp">
      <h3 style={{ ...h3Style, display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span>{title} <small style={dim}>{sub}</small></span>
        <small className="tnum" style={{ ...dim, marginLeft: 'auto', whiteSpace: 'nowrap' }}>
          남은 데이터 <b style={{ color: used ? 'var(--accent)' : 'var(--ink)' }}>{left}</b>{used ? ` (-${used})` : ''}
        </small>
      </h3>

      {/* 1. 고른 보급품 세 칸 */}
      <div className="sp-slots" role="list" aria-label={`고른 ${title}`}>
        {Array.from({ length: SORTIE_SUPPLY_MAX }, (_, i) => {
          const id = supplies[i];
          const d = id ? sortieSupplyById(id) : undefined;
          if (!id || !d) return <div key={i} role="listitem" className="sp-slot" data-empty>빈 칸</div>;
          const { base, tier } = parseSupplyId(id);
          const x = byId.get(base);
          return (
            <div key={i} role="listitem" className="sp-slot" data-tier={tier} data-special={x?.special || undefined} data-reward={x?.reward ? true : undefined}>
              <button className="sp-slot-open" onClick={() => open(base)} aria-label={`${d.name} 자세히 보기`}>
                <b>{x?.name ?? d.name}</b>
                <span className="tnum">{x && tierable(x) ? SUPPLY_TIER_NAMES[tier] : x?.special ? '특수' : '보상형'} · ◆{price(id)}</span>
              </button>
              <button className="sp-slot-x" onClick={() => remove(base)} aria-label={`${x?.name ?? d.name} 빼기`}>×</button>
            </div>
          );
        })}
      </div>

      {/* 2. 자세히 보기 */}
      <section className="sp-detail" aria-label={`${focus.name} 자세히`} data-special={focus.special || undefined}>
        <div className="sp-detail-head">
          <b>{focus.name}</b>
          <small>{focus.special ? '특수, 판을 크게 바꿈, 한 번에 하나만' : focus.reward ? '보상형, 전투는 그대로이고 이번 판 보상만 늘림, 한 번에 하나만' : '등급마다 효과가 다릅니다'}</small>
          {focusPicked && <button className="sp-remove" onClick={() => remove(focus.id)}>빼기</button>}
        </div>
        {!focusPicked && full && <p className="sp-why">보급품 {SORTIE_SUPPLY_MAX}개가 꽉 찼습니다. 위 칸에서 하나를 빼면 담을 수 있습니다.</p>}
        <div className="sp-tiers" data-n={tiers.length}>
          {tiers.map((t) => {
            const info = tierInfo(focus, t);
            const on = focusTier === t;
            const block = on ? '' : blockOf(focus, t);
            return (
              <button key={t} className="sp-tier" data-tier={tiers.length > 1 ? t : undefined} aria-pressed={on} aria-disabled={!!block || undefined}
                onClick={() => { if (!on && !block) put(focus, t); }}>
                <span className="sp-tier-top">
                  {tiers.length > 1 && <span className="sp-tier-name">{SUPPLY_TIER_NAMES[t]}</span>}
                  <span className="sp-tier-price tnum">◆{info.price * mul}</span>
                </span>
                {info.title && <span className="sp-tier-title">{info.title}</span>}
                <span className="sp-tier-text">{info.text}</span>
                <span className="sp-tier-act">{on ? '✓ 담음' : !focusPicked && full ? '담을 칸 없음' : block ? block : focusPicked ? '이 등급으로 바꾸기' : '담기'}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. 갈래 단추 */}
      <div className="sp-groups" role="tablist" aria-label={`${title} 갈래`}>
        {groups.map((g) => {
          const n = supplies.filter((id) => g.ids.includes(parseSupplyId(id).base)).length;
          return (
            <button key={g.id} role="tab" aria-selected={g.id === group.id} data-group={g.id}
              onClick={() => { setGroupId(g.id); if (!g.ids.includes(focus.id)) setFocusId(g.ids[0]); }}>
              {g.name}{n > 0 && <span className="sp-dot tnum">{n}</span>}
            </button>
          );
        })}
      </div>

      {/* 4. 그 갈래의 카드 */}
      <div className="sp-grid" role="group" aria-label={`${title}, ${group.name}`}>
        {group.ids.map((base) => {
          const x = byId.get(base);
          if (!x) return null;
          const picked = pickedOf(base);
          const tier = picked ? parseSupplyId(picked).tier : 1;
          const cur = picked ? tierInfo(x, tier) : tierInfo(x, 1);
          const can = !!picked || !blockOf(x, 1);
          return (
            <button key={base} className="sp-card" aria-pressed={!!picked} data-focus={focus.id === base || undefined}
              data-dim={!can || undefined} data-special={x.special || undefined} data-reward={x.reward ? true : undefined}
              onClick={() => setFocusId(base)}>
              <span className="sp-card-txt">
                <b>{picked ? '✓ ' : ''}{x.name}</b>
                <span>{cur.short}</span>
              </span>
              <span className="sp-card-price tnum" data-tier={picked && tierable(x) ? tier : undefined}>
                {picked && tierable(x) ? SUPPLY_TIER_NAMES[tier] : `◆${x.price * mul}`}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
