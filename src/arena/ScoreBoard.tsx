/** 판을 하는 도중의 점수판. 판은 멈추지 않는다. 위쪽 점수 칸을 누르거나, 컴퓨터에서는 Tab 을 누르고 있는 동안 보인다. 내 영웅을 가리지 않게 여섯을 좌우 세 줄로 얇게 세운다 */
import { useRef } from 'react';
import { ItemPic } from './ItemPic';
import { SLOTS, itemById, itemName } from './items';
import { useEsc } from './Panel';
import { face } from './pics';
import { bodyOf, type ArenaState, type HeroSt } from './rules';
import { towersLeft } from './sim';
import { useTapOut } from './tapout';

const Chevron = () => <svg viewBox="0 0 12 8" width="10" height="7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M2 2l4 4 4-4" /></svg>;
/** 점수 칸 가운데의 이름표 */
export const BoardHint = () => <small>점수판<Chevron /></small>;
/** 점수 칸을 덮는 누르는 자리 */
export const BoardTap = ({ on, flip, mark }: { on: boolean; flip: () => void; mark?: boolean }) => <button className="sb-tap" aria-label="점수판" aria-expanded={on} onClick={flip}>{mark && <Chevron />}<kbd>Tab</kbd></button>;

export function ScoreBoard({ a, onHero, onClose }: { a: ArenaState; /** 영웅 칸을 눌렀다 */ onHero: (h: HeroSt) => void; onClose: () => void }) {
  const box = useRef<HTMLElement>(null); useTapOut(box, onClose); useEsc(onClose);
  const cell = (h: HeroSt, us: boolean) => {
    const up = !!bodyOf(a, h), left = Math.max(0, Math.ceil(h.respawnAt - a.b.time));
    return (
      <li key={h.id} className={`${h.me ? 'me' : ''}${up ? '' : ' down'}`}><button className="sb-who" aria-label={`${h.def.name} 알아보기`} onClick={() => onHero(h)}>
        <span className="sb-pic"><img src={face(h.def.key)} alt="" draggable={false} /><u aria-label={`레벨 ${h.level}`}>{h.level}</u></span>
        <span className="sb-name">{h.def.name}{h.me ? ' (나)' : ''}</span><span className="sb-kda">{h.kills} / {h.deaths} / {h.assists}</span>
        <span className="ar-bag">{Array.from({ length: SLOTS }, (_, k) => { const it = itemById.get(h.items[k] ?? ''); return <span key={k} title={it && itemName(it, h.honed)}>{it && <ItemPic id={it.id} honed={h.honed} size={24} />}</span>; })}</span>
        {!up ? <small>{Number.isFinite(left) ? `${left}초 뒤 나옴` : '돌아오지 않음'}</small> : us && <span className="gold">{Math.floor(h.gold).toLocaleString('en-US')} 골드</span>}
      </button></li>
    );
  };
  const side = (us: boolean) => {
    const s = us ? 'player' : 'enemy';
    return <div className={us ? 'us' : 'them'}><h3>{us ? '아군' : '적군'}{a.gate ? '' : `, 남은 포탑 ${towersLeft(a, s)}`}<small>처치 / 쓰러짐 / 도움</small></h3><ul>{a.heroes.filter((h) => h.side === s).map((h) => cell(h, us))}</ul></div>;
  };
  return <section className="sb" ref={box} aria-label="점수판"><div className="sb-sides">{side(true)}{side(false)}<footer><p>영웅을 누르면 상대하는 법이 나옵니다</p><button className="ar-btn" onClick={onClose}>닫기</button></footer></div></section>;
}
