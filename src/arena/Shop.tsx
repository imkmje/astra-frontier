/** 상점. 판은 멈추지 않는다. 본진 밖에서는 구경만 할 수 있다.
 *  왼쪽은 물건: 추천 순서대로 여섯, 재료 여섯, 나머지 완성품. 오른쪽은 고른 것 하나. 아래는 가방과 사기.
 *  여섯 칸이 완성품으로 차면 가진 물건을 골라 벼린다 (items.ts HONE). 그 앞에는 가진 물건 밑에 한 줄만 적는다.
 *  열면 지금 추천하는 것이 골라져 있고, 사면 다음 추천으로 넘어가므로 「사기」만 이어 눌러도 된다 */
import { coin, glue } from './glue';
import { useState } from 'react';
import { sfx } from '../audio/sfx';
import { josa } from '../engine/josa';
import { buyAuto, setBuyAuto } from './GradeBits';
import { ItemPic } from './ItemPic';
import { HONE, ITEMS, SLOTS, TRAIT_TEXT, itemById, itemName, priceOf, sellPrice, statText, type Item } from './items';
import { Pop } from './motion';
import { Panel } from './Panel';
import { buy, canHone, canShop, hone, honeReady, nextUp, planOf, sell, unbuy, type ArenaState } from './rules';
import { FOR, SORTS, SORT_KEYS, alikes, gains, honeGains, makes, nextGoal, sortsOf, whyNot, whyNotHone, type SortKey } from './shoptalk';
import './shop.css';

const RAW = ITEMS.filter((x) => !x.from), WHOLE = ITEMS.filter((x) => x.from);

export function Shop({ a, pc, onClose }: { a: ArenaState; pc: boolean; /** 닫기. 소리는 창이 낸다 */ onClose: () => void }) {
  const h = a.heroes[0], open = canShop(a, h), rec = nextUp(a, h), plan = planOf(a, h), goal = nextGoal(h.items, plan.list);
  const [pick, setPick] = useState<string | null>(null), [mine, setMine] = useState<number | null>(null), [sort, setSort] = useState<SortKey | null>(null), [auto, setAuto] = useState(buyAuto);
  const held = mine !== null ? itemById.get(h.items[mine] ?? '') ?? null : null;
  const it = held ?? itemById.get(pick ?? '') ?? rec ?? goal ?? ITEMS[0], { cost } = priceOf(h.items, it), own = !!it.from && h.items.includes(it.id), why = own && canHone(a) ? whyNotHone(h, it, open) : whyNot(h, it, open);
  const full = honeReady(a, h), sharp = own && !!h.honed?.includes(it.id), can = own && full && !sharp; // 여섯 칸이 찼나 · 벼린 것인가 · 벼릴 것인가
  const pic = (x: Item) => <ItemPic key={x.id} id={x.id} honed={h.honed} />;
  const see = (id: string) => { sfx.ui('select'); setMine(null); setPick(id); };
  const take = (x: Item) => { if (buy(a, h, x)) { sfx.ui('buy'); setPick(null); setMine(null); } };
  const forge = () => { if (hone(a, h, it.id)) { sfx.ui('buy'); setPick(null); setMine(null); } };
  const drop = () => { if (sell(a, h, mine!)) { sfx.ui('buy'); setMine(null); } };
  const flip = () => { sfx.ui('select'); setBuyAuto(!auto, h); setAuto(!auto); };
  const kin = (x: Item) => !!it.from?.includes(x.id) || !!x.from?.includes(it.id); // 고른 것의 재료이거나, 고른 것으로 만드는 것
  const tile = (x: Item) => {
    const price = priceOf(h.items, x).cost, n = h.items.filter((id) => id === x.id).length, got = !!x.from && n > 0, keen = got && !!h.honed?.includes(x.id), word = keen ? '벼림' : got && full ? `벼리기 ${coin(HONE.cost)}` : got ? '가짐' : null, on = it === x && !held;
    return (
      <button key={x.id} className={`one sh-it${got && (keen || !full) ? ' got' : h.gold >= (got ? HONE.cost : price) ? ' can' : got ? ' mine' : ''}${!on && kin(x) ? ' kin' : ''}`} aria-pressed={on} aria-label={`${x.name}, ${word ? (word === '가짐' ? word : `가짐, ${word}`) : `${coin(price)} 골드`}${n && !got ? `, ${n}개 가짐` : ''}${x === rec ? ', 지금 추천' : ''}`} onClick={() => see(x.id)} onDoubleClick={pc && !got ? () => take(x) : undefined}>
        {pic(x)}<b>{x.name}</b>{x.from && <i>{FOR[x.id]}</i>}<small>{word ?? <>{x === goal && '다음 '}{coin(price)}{n > 0 && <i>{n}개 가짐</i>}</>}</small>
      </button>
    );
  };
  // 재료 둘이 같은 물건이면 가진 수만큼만 가진 것으로 친다
  const parts = (it.from ?? []).map((id, k, all) => ({ x: itemById.get(id)!, has: h.items.filter((q) => q === id).length > all.slice(0, k).filter((q) => q === id).length }));
  /** 한 줄에 하나: 그림, 이름, 값(가졌으면 「가짐」), 그 밑에 한마디 */
  const line = (x: Item, k: number, word: string, has = false) => <button key={k} className={has ? 'has' : h.gold >= priceOf(h.items, x).cost ? 'can' : ''} aria-label={`${x.name}, ${word}, ${has ? '가짐' : `${coin(x.cost)} 골드`}`} onClick={() => see(x.id)}>{pic(x)}<b>{x.name}</b><i>{has ? '가짐' : coin(x.cost)}</i><small>{word}</small></button>;
  const back = h.undo[h.undo.length - 1], wait = h.uid === null && Number.isFinite(h.respawnAt) ? Math.max(0, Math.ceil(h.respawnAt - a.b.time)) : null;
  const rest = sort ? WHOLE.filter((x) => sortsOf(x).includes(sort)) : WHOLE.filter((x) => !plan.list.includes(x.id));
  const bag = (
    <div className="sh-bag" aria-label="가방" role="group">
      {Array.from({ length: SLOTS }, (_, k) => { const x = itemById.get(h.items[k] ?? ''); return <button key={k} className="one" disabled={!x} aria-pressed={mine === k} aria-label={x ? `가방의 ${itemName(x, h.honed)}` : '빈 칸'} onClick={() => { sfx.ui('select'); setMine(k); }}>{x && pic(x)}</button>; })}
      {back && open && <button className="ar-btn low" onClick={() => { if (unbuy(a, h)) { sfx.ui('back'); setMine(null); setPick(back.id); } }}>{back.hone ? '벼린 것' : back.sold ? '판 것' : '산 것'} 되돌리기</button>}
    </div>
  );
  return (
    <Panel title="상점" width={820} className="ar-shop" onClose={onClose} side={bag}
      main={can ? <button className="ar-btn main" disabled={!!why} onClick={forge}>{coin(HONE.cost)} 골드에 벼리기</button> : held ? <button className="ar-btn sh-sell" disabled={!open} onClick={drop}>{coin(sellPrice(held.id, h.honed))} 골드에 팔기</button> : <button className="ar-btn main" disabled={!!why} onClick={() => take(it)}>{coin(cost)} 골드에 사기</button>}
      top={<div className="sh-top">
        <span className="gold"><Pop v={h.gold} up={24} down={24}>{coin(h.gold)} 골드</Pop></span>
        {wait !== null ? <p>{wait}초 뒤 나옴</p> : !open && <p>본진 쉼터에 있거나 쓰러졌을 때 살 수 있습니다</p>}
        {auto && h.shopHold && <p>되돌려서 자동 구매를 잠시 쉽니다. 다음에 쉼터에 오면 다시 삽니다</p>}
        <button className="sh-auto" role="switch" aria-checked={auto} onClick={flip}>추천 아이템 자동 구매<i /></button>
      </div>}>
      <div className="sh-goods">
        <h3>추천 순서{plan.why && <small>{plan.why}</small>}{rec && (it !== rec || held) && <button className="ar-btn low" onClick={() => { sfx.ui('select'); setMine(null); setPick(null); }}>{full ? '지금 벼릴 것 보기' : '지금 살 것 보기'}</button>}</h3>
        <div className="sh-row plan">{plan.list.map((id) => tile(itemById.get(id)!))}</div>
        <h3>재료</h3><div className="sh-row">{RAW.map(tile)}</div>
        <div className="sh-sort" role="group" aria-label="쓰임새로 골라 보기"><h3>{sort ? '완성품' : '다른 완성품'}</h3>{([null, ...SORT_KEYS] as const).map((k) => <button key={k ?? 'all'} className="one" aria-pressed={sort === k} onClick={() => { sfx.ui('select'); setSort(k); }}>{k ? SORTS[k] : '모두'}</button>)}</div>
        <div className="sh-row rest">{rest.map(tile)}</div>
      </div>
      <div className="sh-see" key={it.id}>
        <div className="sh-head">{pic(it)}<div><h3>{own ? itemName(it, h.honed) : it.name}</h3><p>{it.from ? FOR[it.id] : it === rec && goal?.from?.includes(it.id) ? `추천: ${josa(goal.name, '을/를')} 만들 재료` : '재료'}</p></div></div>
        <dl>{(can ? honeGains(h, it) : gains(h, it, own || !!held)).map((r) => <div key={r.name}><dt>{r.name}{r.add && ` ${r.add}`}</dt>{r.next && <dd aria-label={`${r.now}에서 ${r.next}로`}>{r.now} <i>→</i> <b className={r.up ? '' : 'down'}>{r.next}</b></dd>}{can && !r.next && <dd>더 늘지 않음</dd>}</div>)}</dl>
        {it.trait && <p>{glue(TRAIT_TEXT[it.trait])}{can && ' 벼려도 이 효과는 그대로입니다.'}</p>}
        {(open || own && !can && canHone(a)) && (!held || can) && why && <p className="sh-why">{why}</p>}
        {can && held && <button className="ar-btn low sh-part" disabled={!open} onClick={drop}>{coin(sellPrice(held.id, h.honed))} 골드에 팔기</button>}
        {it.from && !own && <><h4>만드는 재료{parts.some((p) => !p.has) && <small>먼저 사 두면 완성할 때 그만큼 싸집니다</small>}</h4><div className="sh-makes parts">{parts.map((p, k) => line(p.x, k, statText(p.x.stats), p.has))}</div></>}
        {it.from ? <><h4>쓰임새가 비슷한 것</h4><div className="sh-makes">{alikes(it).map((x, k) => line(x, k, FOR[x.id], h.items.includes(x.id)))}</div></>
          : <><h4>이것으로 만드는 것</h4><div className="sh-makes">{makes(it).map((x, k) => line(x, k, FOR[x.id]))}</div></>}
      </div>
    </Panel>
  );
}
