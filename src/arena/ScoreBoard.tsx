/** 판을 하는 도중의 점수판. 판은 멈추지 않는다. 위쪽 점수 칸을 누르거나, 컴퓨터에서는 Tab 을 누르고 있는 동안 보인다 */
import { SkillIcon } from '../ui/SkillIcon';
import { SLOTS, itemById } from './items';
import { face } from './pics';
import { bodyOf, type ArenaState, type HeroSt } from './rules';
import { towersLeft } from './sim';
import './records.css';

const Chevron = () => <svg viewBox="0 0 12 8" width="10" height="7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M2 2l4 4 4-4" /></svg>;
/** 점수 칸 가운데의 이름표 */
export const BoardHint = () => <small>점수판<Chevron /></small>;
/** 점수 칸을 덮는 누르는 자리 */
export const BoardTap = ({ on, flip, mark }: { on: boolean; flip: () => void; mark?: boolean }) => <button className="sb-tap" aria-label="점수판" aria-expanded={on} onClick={flip}>{mark && <Chevron />}<kbd>Tab</kbd></button>;

export function ScoreBoard({ a, onHero, onClose }: { a: ArenaState; /** 영웅 줄을 눌렀다 */ onHero: (h: HeroSt) => void; onClose: () => void }) {
  const row = (h: HeroSt, us: boolean) => {
    const up = !!bodyOf(a, h), left = Math.max(0, Math.ceil(h.respawnAt - a.b.time));
    return (
      <tr key={h.id} className={`${h.me ? 'me' : ''}${up ? '' : ' down'}`}>
        <td><button className="sb-who" aria-label={`${h.def.name} 알아보기`} onClick={() => onHero(h)}><span><img src={face(h.def.key)} alt="" draggable={false} /><u aria-label={`레벨 ${h.level}`}>{h.level}</u></span><span>{h.def.name}{h.me ? ' (나)' : ''}{!up && <small>{Number.isFinite(left) ? `${left}초 뒤 나옴` : '돌아오지 않음'}</small>}</span></button></td>
        <td>{h.kills} / {h.deaths} / {h.assists}</td><td>{h.cs}</td>
        <td className={us ? 'gold' : 'hid'}>{us ? Math.floor(h.gold).toLocaleString('en-US') : '숨김'}</td>
        <td><div className="ar-bag">{Array.from({ length: SLOTS }, (_, k) => { const it = itemById.get(h.items[k] ?? ''); return <span key={k} title={it?.name}>{it && <SkillIcon id={it.icon} size={32} />}</span>; })}</div></td>
      </tr>
    );
  };
  const side = (us: boolean) => {
    const s = us ? 'player' : 'enemy';
    return <tbody className={us ? 'us' : 'them'}><tr><th scope="col">{us ? '아군' : '적군'}{a.gate ? '' : `, 남은 포탑 ${towersLeft(a, s)}`}</th><th scope="col">처치 / 쓰러짐 / 도움</th><th scope="col">병사</th><th scope="col">골드</th><th scope="col" className="it">{us ? '' : '아이템'}</th></tr>{a.heroes.filter((h) => h.side === s).map((h) => row(h, us))}</tbody>;
  };
  return <section className="sb" aria-label="점수판"><table>{side(true)}{side(false)}</table><p className="sb-hint">영웅을 누르면 스킬과 상대하는 법이 나옵니다.</p><button onClick={onClose}>닫기</button></section>;
}
