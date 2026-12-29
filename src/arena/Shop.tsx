/** 상점. 판은 멈추지 않는다. 본진 밖에서는 구경만 할 수 있다 */
import { useState } from 'react';
import { sfx } from '../audio/sfx';
import { SkillIcon } from '../ui/SkillIcon';
import { buyAuto, setBuyAuto } from './GradeBits';
import { ITEMS, SELL, SLOTS, TRAIT_TEXT, itemById, priceOf, statText, type Item } from './items';
import { Pop } from './motion';
import { buy, buyNext, canShop, planOf, sell, unbuy, type ArenaState } from './rules';
import { FOR, SORTS, SORT_KEYS, changes, makes, nextGoal, sortsOf, whyNot, type SortKey } from './shoptalk';
import './shop.css';

const Pic = ({ it }: { it: Item }) => <SkillIcon key={it.id} id={it.icon} size={86} />;
const Tick = () => <svg className="sh-tick" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="8" /><path d="M4.4 8.3l2.5 2.5 4.8-5.2" /></svg>;

export function Shop({ a, pc, onClose }: { a: ArenaState; pc: boolean; onClose: () => void }) {
  const h = a.heroes[0], open = canShop(a, h), rec = buyNext(a, h), plan = planOf(a, h), goal = nextGoal(h.items, plan.list);
  const [pick, setPick] = useState<string | null>(null), [mine, setMine] = useState<number | null>(null), [sort, setSort] = useState<SortKey | null>(null), [auto, setAuto] = useState(buyAuto);
  const held = mine !== null ? itemById.get(h.items[mine] ?? '') ?? null : null;
  const it = held ?? itemById.get(pick ?? '') ?? rec ?? goal ?? ITEMS[0], { cost } = priceOf(h.items, it), why = whyNot(h, it, open);
  const see = (id: string) => { sfx.ui('select'); setMine(null); setPick(id); };
  const take = (x: Item) => { if (buy(a, h, x)) { sfx.ui('buy'); setPick(null); setMine(null); } };
  const flip = () => { sfx.ui('select'); setBuyAuto(!auto, h); setAuto(!auto); };
  const tile = (x: Item) => {
    const price = priceOf(h.items, x).cost, n = h.items.filter((id) => id === x.id).length, got = !!x.from && n > 0;
    return (
      <button key={x.id} className={`ar-tile${x.from ? ' whole' : ''}${it === x && !held ? ' on' : ''}${!got && h.gold >= price ? ' can' : ''}`} aria-pressed={it === x && !held} onClick={() => see(x.id)} onDoubleClick={pc ? () => take(x) : undefined}>
        <Pic it={x} /><span><b>{x.name}</b>{x.from && <i>{FOR[x.id]}</i>}<small>{got ? '가짐' : price}{!got && price < x.cost && <s>{x.cost}</s>}</small></span>
        {x === rec ? <em>추천</em> : !x.from && n > 0 && <u>{n}개</u>}
      </button>
    );
  };
  const link = (x: Item, k: number, has: boolean) => <button key={k} className={has ? 'has' : ''} aria-label={`${x.name}${has ? ', 가짐' : ''}`} onClick={() => see(x.id)}><Pic it={x} />{has && <Tick />}<small>{x.name}</small></button>;
  // 재료 둘이 같은 물건이면 가진 수만큼만 표시한다
  const parts = (it.from ?? []).map((id, k, all) => ({ x: itemById.get(id)!, has: h.items.filter((q) => q === id).length > all.slice(0, k).filter((q) => q === id).length }));
  const deal = held
    ? <button className="ar-btn" disabled={!open} onClick={() => { if (sell(a, h, mine!)) { sfx.ui('buy'); setMine(null); } }}>{Math.round(held.cost * SELL)} 골드에 팔기</button>
    : <button className="ar-btn main" disabled={!!why} onClick={() => take(it)}>{cost} 골드에 사기</button>;
  const back = h.undo[h.undo.length - 1];
  const wares = ITEMS.filter((x) => x.from && (!sort || sortsOf(x).includes(sort)));
  return (
    <div className="ar-modal ar-shopbg" onClick={onClose}><div className="ar-shop" role="dialog" aria-label="상점" onClick={(e) => e.stopPropagation()}>
      <header>
        <h2>상점</h2><span className="gold"><Pop v={h.gold} up={24} down={24}>{Math.floor(h.gold)} 골드</Pop></span>
        {!open && <p className="ar-shop-note" role="note">지금은 구경만 됩니다. 본진 쉼터에 있거나 쓰러져 있을 때 살 수 있습니다.</p>}
        {h.uid === null && Number.isFinite(h.respawnAt) && <span className="ar-shop-wait">{Math.max(0, Math.ceil(h.respawnAt - a.b.time))}초 뒤 나옴</span>}
        <button className="sh-auto" role="switch" aria-checked={auto} onClick={flip}>추천 아이템 자동 구매<i /></button>
        {pc && <button className="ar-btn" onClick={onClose}>닫기</button>}
      </header>
      <section className="sh-plan" aria-label="추천 순서"><h3>추천 순서{plan.why && <small>{plan.why}</small>}</h3>
        <ol>{plan.list.map((id) => { const x = itemById.get(id)!, has = h.items.includes(id), next = x === goal; return (
          <li key={id} className={has ? 'has' : next ? 'next' : ''}><button aria-pressed={it === x && !held} onClick={() => see(id)}><Pic it={x} />{has && <Tick />}<span><b>{x.name}</b><small>{has ? '갖춤' : next ? `다음 목표 ${priceOf(h.items, x).cost}` : priceOf(h.items, x).cost}</small></span></button></li>); })}</ol>
      </section>
      <div className="ar-goods">
        <h3>재료</h3><div className="sh-raw">{ITEMS.filter((x) => !x.from).map(tile)}</div>
        <div className="sh-sort" role="group" aria-label="쓰임새로 골라 보기"><h3>완성품</h3>{([null, ...SORT_KEYS] as const).map((k) => <button key={k ?? 'all'} aria-pressed={sort === k} onClick={() => { sfx.ui('select'); setSort(k); }}>{k ? SORTS[k] : '모두'}</button>)}</div>
        <div className="sh-whole">{wares.map(tile)}</div>
      </div>
      <aside>
        <div className="sh-see">
          <div className="ar-one"><Pic it={it} /><div><h3>{it.name}</h3>{it.from && <small>{FOR[it.id]}</small>}</div></div>
          <p>{statText(it.stats)}</p>
          {it.trait && <p className="trait">{TRAIT_TEXT[it.trait]}</p>}
          {!held && !(it.from && h.items.includes(it.id)) && <dl className="sh-diff" aria-label="사면 달라지는 내 능력치">{changes(h, it).map((c) => <div key={c.name}><dt>{c.name}</dt><dd>{c.now} <i aria-label="에서">→</i> <b className={c.up ? '' : 'down'}>{c.next}</b></dd></div>)}</dl>}
          {it.from ? <div className="sh-tree"><h4>재료</h4><div>{parts.map((p, k) => link(p.x, k, p.has))}</div></div>
            : <div className="sh-tree"><h4>이것으로 만드는 완성품</h4><div className="many">{makes(it).map((x, k) => link(x, k, h.items.includes(x.id)))}</div></div>}
        </div>
        <div className="ar-mybag"><div className="sh-bag"><h3>가방</h3>{back && open && !auto && <button onClick={() => { if (unbuy(a, h)) { sfx.ui('back'); setMine(null); setPick(back.id); } }}>{back.sold ? '판 것' : '산 것'} 되돌리기</button>}</div>
          <div className="ar-bag big">{Array.from({ length: SLOTS }, (_, k) => { const x = itemById.get(h.items[k] ?? ''); return <button key={k} disabled={!x} className={mine === k ? 'on' : ''} aria-label={x ? x.name : '빈 칸'} onClick={() => { sfx.ui('select'); setMine(k); }}>{x && <Pic it={x} />}</button>; })}</div></div>
        {!held && why && <p className="sh-why">{why}</p>}
        {pc ? deal : <div className="ar-buy"><button className="ar-btn" onClick={onClose}>닫기</button>{deal}</div>}
      </aside>
    </div></div>
  );
}
