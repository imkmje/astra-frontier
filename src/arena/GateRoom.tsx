/** 관문 돌파의 화면: 관문 사이(축복 고르기, 다음 관문 알림, 지닌 축복), 도전의 끝, 싸우는 동안의 위쪽 띠, 고르기 화면의 카드 */
import { useEffect, useState, type ReactNode } from 'react';
import { josa } from '../engine/josa';
import { sfx } from '../audio/sfx';
import { SkillIcon } from '../ui/SkillIcon';
import { bust, face } from './pics';
import { BOONS, type BoonId } from './boons';
import { useCalm } from './calm';
import { DiaryCopy } from './DiaryCopy';
import { lastDiary } from './diarytext';
import { Sure } from './DrillPanel';
import { GATES, LAST_FALLS, type GatePlan } from './gate';
import { gainRun } from './gatekeep';
import { giantWord, whyOf, whyText } from './gatewhy';
import { GATE_FALLS, bestOf, choose, cleared, loadRun, planNow, plansOf, daySeed, saveRun, today, type GateBest, type GateRun } from './gates';
import type { ArenaLog } from '../engine/types';
import { HEROES, type HeroKey } from './heroes';
import { Gain } from './Honors';
import { MAPS } from './map';
import { Show } from './motion';
import { readArenaLogs, syncArena } from './record';
import { LogMark, Records } from './Records';
import { Roads } from './Roads';
import { LEVELS, bodyOf, type ArenaState } from './rules';
import './gate.css';

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const long = (t: number) => { const n = Math.round(t), m = Math.floor(n / 60), s = n % 60; return [m ? `${m}분` : '', s || !m ? `${s}초` : ''].filter(Boolean).join(' '); };
/** 진 관문의 까닭 */
const lostWhy = (r: GateRun, x: GateRun['log'][number]): string => { const p = r.plans[x.n - 1]; return p ? whyText(p.kind, x.why, x.us, x.them) : ''; };
export const dayWord = (day: string): string => { const [, m, d] = day.split('-').map(Number); return `${m}월 ${d}일`; };
export const gateTitle = (r: GateRun): string => (r.day ? `${r.day === today() ? '오늘의 관문' : '지난 관문'}, ${dayWord(r.day)}` : '관문 돌파');

/** 관문 다섯의 줄. 깬 것과 진 것, 지금 것을 나타낸다 */
function Track({ r }: { r: GateRun }) {
  return (
    <ol className="gt-track">{r.plans.map((p, i) => {
      const n = i + 1, won = r.log.find((x) => x.n === n && x.w), lost = r.log.filter((x) => x.n === n && !x.w).length, now = !won && n === (r.stage === 'pick' ? r.n + 1 : r.n) && r.stage !== 'over' && r.stage !== 'clear';
      return <li key={n} className={won ? 'won' : now ? 'now' : lost ? 'lost' : ''} aria-current={now ? 'step' : undefined}>
        <i>{won ? <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 13l4.5 4.5L19 7" /></svg> : n}</i>
        <b>{GATES[p.kind].name}</b><small>{won ? `${clock(won.t)}에 돌파` : lost && !now ? '여기서 멈춤' : lost ? '한 번 졌음' : MAPS[p.map].mission.name}</small>
      </li>;
    })}</ol>
  );
}
const Faces = ({ title, list, foe, me }: { title: string; list: HeroKey[]; foe?: boolean; me?: HeroKey }) => (
  <div className={foe ? 'gt-team them' : 'gt-team us'}><h4>{title}</h4>{list.map((k) => <span key={k}><img src={bust(k)} alt="" draggable={false} /><b>{HEROES[k].name}{k === me ? ' (나)' : ''}</b></span>)}</div>
);
/** 다음 관문 알림 */
function Next({ r, p, n, small }: { r: GateRun; p: GatePlan; n: number; small?: boolean }) {
  const G = GATES[p.kind], chief = p.kind === 'chief' ? p.foes[p.pick % 3] : null;
  return (
    <section className={small ? 'gt-next small' : 'gt-next'} aria-label={`${n}관문`}>
      <Roads m={MAPS[p.map]} />
      <div className="gt-say"><small>{n}관문, {MAPS[p.map].mission.name}, {G.limit % 60 ? long(G.limit) : `${G.limit / 60}분`}</small><h3>{G.goal}</h3><p>{chief ? `이번 적장은 「${HEROES[chief].name}」입니다. ` : ''}{G.note}</p></div>
      <div className="gt-teams">{!small && <Faces title="아군" list={[r.hero, ...r.mates]} me={r.hero} />}<Faces title="적군" list={p.foes} foe /></div>
    </section>
  );
}
/** 지닌 축복 */
export function Boons({ list, empty }: { list: BoonId[]; empty?: string }) {
  return <ul className="gt-boons">{list.map((b) => <li key={b}><SkillIcon id={BOONS[b].icon} size={44} /><span><b>{BOONS[b].name}</b><small>{BOONS[b].desc}</small></span></li>)}{!list.length && empty && <li className="none">{empty}</li>}</ul>;
}

const PICK_KEY = 'astra-arena.gate.pick', r0 = loadRun;
export function GateRoom({ onFight, onAgain, onLeave }: { onFight: (r: GateRun) => void; /** 같은 영웅으로 새 도전 */ onAgain: (r: GateRun) => void; onLeave: () => void }) {
  // 눌러 둔 축복은 나갔다 와도 남는다 (같은 도전, 같은 관문에서만)
  const [r] = useState(loadRun), [pick, pickNow] = useState<BoonId | null>(() => { try { const [id, n, b] = (localStorage.getItem(PICK_KEY) ?? '').split('|'); return r0() && id === r0()!.id && Number(n) === r0()!.n && r0()!.offer.includes(b as BoonId) ? b as BoonId : null; } catch { return null; } });
  const setPick = (b: BoonId) => { pickNow(b); try { if (r) localStorage.setItem(PICK_KEY, `${r.id}|${r.n}|${b}`); } catch { /* 이번만 */ } };
  useEffect(() => { sfx.startMenuMusic(); return () => sfx.stopMenuMusic(); }, []);
  useEffect(() => { if (!r) onLeave(); }, [r, onLeave]);
  const [book, setBook] = useState(false), calm = useCalm();
  if (!r) return null;
  const over = r.stage === 'over' || r.stage === 'clear', chances = Math.max(0, GATE_FALLS - r.falls), last = r.log[r.log.length - 1], n = r.stage === 'pick' ? r.n + 1 : r.n;
  const go = () => { let next = r; if (r.stage === 'pick') { if (!pick) return; next = choose(r, pick); saveRun(next); } sfx.ui('confirm'); onFight(next); };
  return (
    <main className="gt-room">
      <header>
        <img src={face(r.hero)} alt="" draggable={false} />
        <div><h1>{gateTitle(r)}</h1><p>{HEROES[r.hero].name}, {LEVELS[r.level].name}</p></div>
        {!over && <p className="gt-left" role="img" aria-label={chances > 1 ? '한 번 져도 다시 할 수 있습니다' : '이제 지면 끝납니다'}><span>{chances > 1 ? '한 번 져도 다시 할 수 있습니다' : '이제 지면 끝납니다'}</span>{Array.from({ length: GATE_FALLS }, (_, i) => <i key={i} className={i < chances ? 'on' : ''} />)}</p>}
      </header>
      <Track r={r} />
      {over ? <End r={r} /> : (
        <div className="gt-body">
          <div className="gt-main">
            {r.stage === 'pick' ? <>
              <h2>{r.n}관문을 깼습니다</h2><p className="gt-lead">축복을 하나 고르세요. 남은 관문 내내 갑니다.</p>
              <div className="gt-cards" role="radiogroup" aria-label="축복 고르기">{r.offer.map((b) => <button key={b} role="radio" aria-checked={pick === b} onClick={() => { sfx.ui('select'); setPick(b); }}><SkillIcon id={BOONS[b].icon} size={88} /><b>{BOONS[b].name}</b><span>{BOONS[b].desc}</span></button>)}</div>
              <Next r={r} p={r.plans[r.n]} n={n} small />
            </> : <>
              <h2>{last && !last.w ? `${n}관문에 다시 도전합니다` : `${n}관문`}</h2>
              <p className="gt-lead">{last && !last.w ? `앞에서 ${long(last.t)} 만에 졌습니다. ${lostWhy(r, last)} 가진 아이템과 골드는 관문에 들어가기 전으로 돌아갔습니다.` : r.log.length ? '준비가 되면 들어가세요.' : '관문을 깰 때마다 축복을 하나 고릅니다. 산 아이템과 남은 골드는 다음 관문으로 이어집니다.'}</p>
              <Next r={r} p={planNow(r)} n={n} />
            </>}
          </div>
          <aside><h3>지닌 축복</h3><Boons list={r.boons} empty="아직 없습니다. 관문을 깨면 하나씩 늘어납니다." /></aside>
        </div>
      )}
      <footer className={r.log.length ? calm : ''}>{over
        ? <><button className="ar-btn rc-btn" onClick={() => { sfx.ui('open'); setBook(true); }}><LogMark size={20} />전적</button><button className="ar-btn" onClick={() => { sfx.ui('back'); saveRun(null); onLeave(); }}>영웅 고르기로</button><button className="ar-btn main" onClick={() => { sfx.ui('confirm'); onAgain(r); }}>{r.day ? '같은 관문에 다시 도전' : `${josa(HEROES[r.hero].name, '으로/로')} 새 도전`}</button></>
        : <><button className="ar-btn" onClick={() => { sfx.ui('back'); onLeave(); }}>나갔다가 나중에 이어하기</button><button className="ar-btn main" disabled={r.stage === 'pick' && !pick} onClick={go}>{r.stage === 'pick' ? (pick ? `이 축복을 받고 ${n}관문으로` : '축복을 먼저 고르세요') : `${n}관문 ${last && !last.w ? '다시 ' : ''}시작`}</button></>}</footer>
      <Show>{book && <Records onClose={() => setBook(false)} />}</Show>
    </main>
  );
}

/** 도전이 끝났다 */
/** 이 도전의 마지막 관문을 적은 판 기록. 그 뒤에 다른 판을 했으면 없다 */
export function diaryOf(r: GateRun): string | null {
  const l = lastDiary(), g = r.log[r.log.length - 1]; if (!l || !g) return null;
  // 도전의 시간은 반올림이고 판 기록의 시간은 버림이라 1초까지 다를 수 있다
  const ends = g.w ? ['승리'] : ['패배', '끝내지 않음'], where = `${HEROES[r.hero].name}, ${MAPS[r.plans[g.n - 1].map].mission.name}`;
  return ends.some((e) => [g.t, g.t - 1].some((t) => l.head === `${where}, ${e}, ${clock(Math.max(0, t))}`)) ? l.text : null;
}
function End({ r }: { r: GateRun }) {
  const win = r.stage === 'clear', n = cleared(r), last = r.log[r.log.length - 1], [g] = useState(() => gainRun(r)), [note, setNote] = useState(''), [diary] = useState(() => diaryOf(r));
  const was = bestOf(g.before, r.day), rec = n > was.n || win && (was.t === null || r.sum.t < was.t);
  useEffect(() => {
    if (r.auto) return; if (!r.logged) { setNote('전적을 저장하지 못했습니다.'); return; } setNote('전적을 저장했습니다.');
    void syncArena().then((x) => { if (x === 'ok') setNote('전적을 저장하고 다른 기기와 맞췄습니다.'); else if (x === 'error') setNote('전적은 이 기기에 저장했습니다. 다른 기기와는 다음에 다시 맞춥니다.'); });
  }, [r]);
  return (
    <div className="gt-body">
      <div className="gt-main gt-fin">
        <img src={bust(r.hero)} alt="" draggable={false} className={win ? '' : 'off'} />
        <h2 className={win ? 'win' : 'lose'}>{win ? '관문 다섯을 모두 깼습니다' : `${r.n}관문에서 멈췄습니다`}</h2>
        <p className="gt-lead">{win ? `${josa(HEROES[r.hero].name, '이/가')} ${r.falls ? '한 번 지고도 끝까지 갔습니다.' : '한 번도 지지 않고 끝까지 갔습니다.'}` : `${r.n}관문 「${GATES[planNow(r).kind].goal}」에서 졌습니다. 이번 도전의 두 번째 패배라 여기서 끝납니다. ${last ? lostWhy(r, last) : ''}`}{rec && was.runs > 0 ? ' 가장 좋은 기록입니다.' : ''}</p>
        <dl className="gt-sum"><div><dt>깬 관문</dt><dd>{n} / {r.plans.length}</dd></div><div><dt>걸린 시간</dt><dd>{clock(r.sum.t)}</dd></div><div><dt>처치 / 쓰러짐 / 도움</dt><dd>{r.sum.k} / {r.sum.d} / {r.sum.s}</dd></div><div><dt>{r.day ? '이날의 최고' : '최고 기록'}</dt><dd>{bestWord(bestOf(g.logs, r.day))}</dd></div></dl>
        {r.logged && <Gain before={g.before} log={g.log} />}
        <p className="gt-note" role="status">{note}</p>
        {diary && <DiaryCopy text={() => diary} say={setNote} />}
      </div>
      <aside><h3>고른 축복</h3><Boons list={r.boons} empty="고른 축복이 없습니다." /></aside>
    </div>
  );
}
const bestWord = (b: GateBest): string => (b.t !== null ? `다 깸, ${clock(b.t)}` : b.runs ? (b.n ? `${b.n}관문까지` : '깬 관문 없음') : '아직 없음');

/* ───────────── 고르기 화면 ───────────── */

/** 하던 도전 */
export function GateCard({ r, onGo, onDrop }: { r: GateRun; onGo: () => void; onDrop: () => void }) {
  const p = r.plans[r.stage === 'pick' ? r.n : r.n - 1], n = r.stage === 'pick' ? r.n + 1 : r.n;
  return (
    <section className="ar-back" aria-label="하던 관문 돌파">
      <img src={face(r.hero)} alt="" draggable={false} />
      <p><b>{gateTitle(r)} 도중입니다</b><span>{HEROES[r.hero].name}, {n}관문 {GATES[p.kind].name}, {LEVELS[r.level].name}</span></p>
      <dl><div><dt>깬 관문</dt><dd>{cleared(r)} / {r.plans.length}</dd></div><div><dt>축복</dt><dd>{r.boons.length}개</dd></div><div><dt>더 질 수 있는 횟수</dt><dd>{GATE_FALLS - 1 - r.falls}번</dd></div></dl>
      <Sure className="ar-btn" label="그만두기" ask="여기서 끝낼까요?" onYes={() => { sfx.ui('back'); onDrop(); }} /><button className="ar-btn main" onClick={onGo}>관문 이어하기</button>
    </section>
  );
}
/** 판 고르기 창에서 관문 돌파를 골랐을 때: 어떤 도전인지와 지난 기록 */
export function GateAbout({ day }: { day: boolean }) {
  const t = today(), [logs] = useState(readArenaLogs), b = bestOf(logs, day ? t : undefined);
  return (
    <div className="gt-about">
      <p>짧은 관문 다섯을 이어서 깹니다. 관문마다 이기는 조건과 전장, 적이 다릅니다. 관문을 깰 때마다 축복을 하나 골라 점점 세집니다. 한 번은 져도 다시 할 수 있고, 두 번 지면 끝납니다.</p>
      {day ? <><h3>{dayWord(t)}의 관문</h3><ol className="gt-list">{plansOf(daySeed(t)).map((p, i) => <li key={i}><i>{i + 1}</i><b>{GATES[p.kind].name}</b><small>{MAPS[p.map].mission.name}</small></li>)}</ol><p className="ar-setup-note">하루 동안은 누가 몇 번을 해도 같은 관문이 나옵니다. 날짜는 이 기기를 따릅니다.</p></>
        : <p className="ar-setup-note">시작할 때마다 관문을 새로 뽑습니다.</p>}
      <dl className="gt-sum"><div><dt>{day ? '오늘의 최고' : '최고 기록'}</dt><dd>{bestWord(b)}</dd></div><div><dt>도전</dt><dd>{b.runs}번</dd></div><div><dt>다 깬 영웅</dt><dd>{b.heroes.length ? `${b.heroes.length}명` : '아직 없음'}</dd></div></dl>
    </div>
  );
}
/** 기록 창의 관문 갈래 */
/** 한 번에 보이는 도전 수 */
const PAGE = 50;
export function GateLogs({ logs }: { logs: ArenaLog[] }) {
  const [n, more] = useState(PAGE), l = logs.filter((x) => x.r === 'gate' && x.q), b = bestOf(logs), d = bestOf(logs, today());
  // 축복 그림을 누르면 그 이름과 풀이를 표 위에 적는다 (손가락으로는 마우스처럼 올려 볼 수 없다)
  const [told, tell] = useState<BoonId | null>(null);
  if (!l.length) return <p>아직 치른 관문이 없습니다. 「판 고르기」에서 관문 돌파를 고르면 시작할 수 있습니다.</p>;
  return (
    <div className="gt-logs">
      <dl className="gt-sum"><div><dt>최고 기록</dt><dd>{bestWord(b)}</dd></div><div><dt>오늘의 관문</dt><dd>{bestWord(d)}</dd></div><div><dt>도전</dt><dd>{b.runs}번</dd></div></dl>
      <h3>다 깬 영웅 {b.heroes.length}</h3>
      {b.heroes.length ? <ul className="gt-heroes">{b.heroes.map((k) => <li key={k}><img src={face(k)} alt="" /><span>{HEROES[k].name}</span></li>)}</ul> : <p>아직 없습니다.</p>}
      <h3>지난 도전</h3>
      <p className="gt-told">{told ? <><b>{BOONS[told].name}</b> {BOONS[told].desc}</> : '축복 그림을 누르면 무엇인지 나옵니다.'}</p>
      <table><thead><tr><th>영웅</th><th>난이도</th><th>깬 관문</th><th>시간</th><th>축복</th><th>날짜</th></tr></thead><tbody>{l.slice(0, n).map((x) => <tr key={x.at + x.c}><td><div className="ar-who"><img src={face(x.c)} alt="" /><span>{HEROES[x.c as HeroKey]?.name ?? x.c}</span></div></td><td>{LEVELS[x.g ?? 'normal'].name}{x.q!.day && <small>오늘의 관문</small>}</td><td className={x.w ? 'win' : ''}>{x.w ? '다 깸' : `${x.q!.n} / 5`}</td><td>{clock(x.t)}</td><td className="gt-icons">{(x.q!.b ?? []).filter((b) => b in BOONS).map((b) => <button key={b} title={BOONS[b as BoonId].name} aria-label={BOONS[b as BoonId].name} aria-pressed={told === b} onClick={() => { sfx.ui('select'); tell(told === b ? null : b as BoonId); }}><SkillIcon id={BOONS[b as BoonId].icon} size={26} /></button>)}</td><td>{new Date(x.at).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })}</td></tr>)}</tbody></table>
      {l.length > n && <button className="rc-more" onClick={() => { sfx.ui('select'); more(n + PAGE); }}>지난 도전 더 보기 ({l.length - n}번 남음)</button>}
    </div>
  );
}

/* ───────────── 싸우는 동안 ───────────── */

/** 위쪽 띠: 이길 조건, 채운 만큼, 남은 시간 */
export function GateBar({ a, tap }: { a: ArenaState; /** 점수판을 여는 자리 */ tap?: ReactNode }) {
  const g = a.gate!, G = GATES[g.kind], left = Math.max(0, Math.ceil(g.limit - a.b.time)), us = Math.floor(g.us), them = Math.floor(g.them);
  const core = a.cores.player, chief = g.chief !== undefined ? a.heroes[g.chief] : null;
  const L = g.kind === 'hunt' || g.kind === 'giant' ? <>아군 <b>{us} / {g.need}</b></> : g.kind === 'siege' ? <>포탑 <b>{us} / {g.need}</b></> : g.kind === 'zone' ? <>아군 <b>{us} / {g.need}</b>초</> : g.kind === 'chief' ? <>적장 <b>{us} / {g.need}</b></> : g.kind === 'last' ? <>쓰러진 적 <b>{us} / {g.need}</b></> : <>본진 <b>{Math.ceil(core.hp / core.stats.maxHp * 100)}%</b></>;
  const R = g.kind === 'hunt' || g.kind === 'giant' ? <><b>{them} / {g.need}</b> 적군</> : g.kind === 'zone' ? <><b>{them} / {g.need}</b>초 적군</> : g.kind === 'last' ? <>쓰러진 아군 <b>{them} / {LAST_FALLS}</b></> : chief ? <span className="gt-chief"><img src={face(chief.def.key)} alt="" />{chief.def.name}{bodyOf(a, chief) ? '' : ` ${Math.max(1, Math.ceil(chief.respawnAt - a.b.time))}초 뒤 나옴`}</span> : <small>{g.kind === 'siege' ? '시간이 다 되면 짐' : '무너지면 짐'}</small>;
  return (
    <div className="gt-bar">
      {tap}
      <p><b>{g.n}관문</b>{G.goal}</p>
      <div><span className="us">{L}</span><time className={left <= 15 ? 'last' : left <= 60 ? 'soon' : ''} aria-label={`남은 시간 ${left}초`}><small>남은 시간</small>{clock(left)}</time><span className="them">{R}</span></div>
      {g.kind === 'giant' && <em>{giantWord(a)}</em>}
      {g.kind === 'zone' && <em className={g.held ?? ''}>{g.held === 'player' ? '우리 편이 차지하는 중' : g.held === 'enemy' ? '적이 차지하는 중' : g.held === 'both' ? '서로 다투는 중' : '자리가 비어 있음'}</em>}
    </div>
  );
}
/** 관문이 끝난 순간. 잠깐 보인 뒤 관문 사이 화면으로 넘어간다 */
export function GateEnd({ a, late, onDone }: { a: ArenaState; late: boolean; onDone: () => void }) {
  const g = a.gate!, win = a.winner === 'player', us = Math.floor(g.us), them = Math.floor(g.them),
    // 시간이 다 되어 이긴 때에도 까닭을 적는다 (먼저 쓰러뜨리기 · 자리 차지하기)
    why = win ? (g.need > 0 && g.us < g.need && (g.kind === 'hunt' || g.kind === 'zone') ? `시간이 다 되었습니다. 우리 편 ${us}${g.kind === 'zone' ? '초' : '번'}, 적 ${them}${g.kind === 'zone' ? '초로' : '번으로'} 앞서 이겼습니다.` : '') : whyText(g.kind, whyOf(a), us, them);
  useEffect(() => { if (late) onDone(); }, [late, onDone]);
  return <div className={`gt-end ${win ? 'win' : 'lose'}`} role="status"><div><b>{g.n}관문 {win ? '돌파' : '실패'}</b>{why && <p>{why}</p>}</div></div>;
}
