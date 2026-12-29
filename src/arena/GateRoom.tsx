/** 관문 돌파의 화면: 관문 사이(축복 고르기, 다음 관문 알림, 지닌 축복), 도전의 끝, 싸우는 동안의 위쪽 띠, 판 고르기 창의 소개 */
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { josa } from '../engine/josa';
import { sfx } from '../audio/sfx';
import { SkillIcon } from '../ui/SkillIcon';
import { bust, face, land, scene } from './pics';
import { BOONS, type BoonId } from './boons';
import { useCalm } from './calm';
import { DiaryCopy } from './DiaryCopy';
import { lastDiary } from './diarytext';
import { FOE_TIPS } from './foetips';
import { GATES, LAST_FALLS, type GatePlan } from './gate';
import { gainRun } from './gatekeep';
import { giantWord, whyOf, whyText } from './gatewhy';
import { GATE_FALLS, bestOf, choose, cleared, loadRun, planNow, plansOf, daySeed, saveRun, today, type GateBest, type GateRun } from './gates';
import type { ArenaLog } from '../engine/types';
import { FACE_X } from './faces';
import { HEROES, type HeroKey } from './heroes';
import { Gain } from './Honors';
import { MAPS } from './map';
import { Show } from './motion';
import { readArenaLogs, syncArena } from './record';
import { Records } from './Records';
import { Ranks } from './Ranks';
import { LEVELS, bodyOf, type ArenaState } from './rules';
import './gate.css';

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const long = (t: number) => { const n = Math.round(t), m = Math.floor(n / 60), s = n % 60; return [m ? `${m}분` : '', s || !m ? `${s}초` : ''].filter(Boolean).join(' '); };
/** 진 관문의 까닭 */
const lostWhy = (r: GateRun, x: GateRun['log'][number]): string => { const p = r.plans[x.n - 1]; return p ? whyText(p.kind, x.why, x.us, x.them) : ''; };
export const dayWord = (day: string): string => { const [, m, d] = day.split('-').map(Number); return `${m}월 ${d}일`; };
export const gateTitle = (r: GateRun): string => (r.day ? `${r.day === today() ? '오늘의 관문' : '지난 관문'}, ${dayWord(r.day)}` : '관문 돌파');

/**
 * 관문 다섯이 난 벽. 문마다 그 관문이 열리는 전장이 내다보인다. 깬 문은 밑으로 해가 들고, 지금 문은 넓게 열려 있고, 아직 못 간 문은 어둡다.
 * n: 지금 관문. 도전이 끝났거나 구경만 할 때는 0
 */
function Road({ plans, n = 0, log = [] }: { plans: GatePlan[]; n?: number; log?: GateRun['log'] }) {
  return (
    <ol className="gt-road">{plans.map((p, i) => {
      const k = i + 1, won = log.find((x) => x.n === k && x.w), lost = !won && log.some((x) => x.n === k), now = k === n, where = MAPS[p.map].mission.name;
      return <li key={k} className={won ? 'won' : now ? 'now' : lost ? 'lost' : ''} aria-current={now ? 'step' : undefined}>
        <img src={now ? land(p.map) : scene(p.map)} alt="" draggable={false} />
        <p><b>{GATES[p.kind].name}</b><small>{won ? `${clock(won.t)}에 돌파` : lost && !now ? '여기서 멈춤' : where}</small></p>
      </li>;
    })}</ol>
  );
}
/** 다음 관문: 이길 조건과 맞붙을 여섯 */
function Next({ r, p, n, lead }: { r: GateRun; p: GatePlan; n: number; /** 앞에서 졌을 때의 까닭 따위 */ lead: string }) {
  const G = GATES[p.kind], chief = p.kind === 'chief' ? p.foes[p.pick % 3] : null;
  return (
    <section className="gt-next" aria-label={`${n}관문`}>
      <h2>{G.goal}</h2>
      <p>{chief ? `이번 적장은 「${HEROES[chief].name}」입니다. ` : ''}{G.note} {n}관문은 {MAPS[p.map].mission.name}에서 {long(G.limit)} 동안 싸웁니다.</p>
      <div className="gt-face"><Ranks list={[...r.mates, r.hero]} me={r.hero} />{lead && <p className="gt-lead">{lead}</p>}<Ranks foe list={p.foes} chief={chief} under={(k) => <>{FOE_TIPS[k].watch}<em>{FOE_TIPS[k].counter}</em></>} /></div>
    </section>
  );
}
/** 축복을 고르는 동안 보는 다음 관문: 이길 조건 한 줄과 적 셋 */
const Peek = ({ p }: { p: GatePlan }) => (
  <section className="gt-peek" aria-label="다음 관문"><h3>다음은 {GATES[p.kind].goal}</h3>
    <ul aria-label="적군">{p.foes.map((k, i) => <li key={k}><img src={face(k)} alt="" draggable={false} /><p><b>{HEROES[k].name}{p.kind === 'chief' && i === p.pick % 3 ? ', 적장' : ''}</b>{FOE_TIPS[k].watch}</p></li>)}</ul>
  </section>
);
/** 지닌 축복 */
export function Boons({ list, empty }: { list: BoonId[]; empty?: string }) {
  return <ul className="gt-boons">{list.map((b) => <li key={b}><SkillIcon id={BOONS[b].icon} size={48} /><span><b>{BOONS[b].name}</b><small>{BOONS[b].desc}</small></span></li>)}{!list.length && empty && <li className="none">{empty}</li>}</ul>;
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
        <h1>{gateTitle(r)}</h1><p>{HEROES[r.hero].name}, {LEVELS[r.level].name}</p>
        {!over && <p className={chances > 1 ? 'gt-left' : 'gt-left last'}>{chances > 1 ? '한 번 져도 다시 할 수 있습니다' : '이제 지면 끝납니다'}</p>}
      </header>
      <Road plans={r.plans} n={over ? 0 : n} log={r.log} />
      {over ? <End r={r} /> : r.stage === 'pick' ? (
        <div className={r.boons.length ? 'gt-pick held' : 'gt-pick'}>
          <h2>{r.n}관문을 깼습니다</h2><p className="gt-lead">축복을 하나 고르세요. 남은 관문 내내 갑니다.</p>
          <div className="gt-cards" role="radiogroup" aria-label="축복 고르기">{r.offer.map((b) => <button key={b} className="one" role="radio" aria-checked={pick === b} onClick={() => { sfx.ui('select'); setPick(b); }}><SkillIcon id={BOONS[b].icon} size={128} /><span><b>{BOONS[b].name}</b>{BOONS[b].desc}</span></button>)}</div>
          {r.boons.length > 0 && <aside><h3>지닌 축복</h3><Boons list={r.boons} /></aside>}
          <Peek p={r.plans[r.n]} />
        </div>
      ) : (
        <div className={r.boons.length ? 'gt-main held' : 'gt-main'}>
          <Next r={r} p={planNow(r)} n={n} lead={last && !last.w ? `앞에서 ${long(last.t)} 만에 졌습니다. ${lostWhy(r, last)} 가진 아이템과 골드는 관문에 들어가기 전으로 돌아갔습니다.` : r.log.length ? '' : '관문을 깰 때마다 축복을 하나 고릅니다. 산 아이템과 남은 골드는 다음 관문으로 이어집니다.'} />
          {r.boons.length > 0 && <section className="gt-held" aria-label="지닌 축복"><Boons list={r.boons} /></section>}
        </div>
      )}
      <footer className={r.log.length ? calm : ''}>{over
        ? <><button className="ar-btn low" onClick={() => { sfx.ui('open'); setBook(true); }}>전적</button><button className="ar-btn low" onClick={() => { sfx.ui('back'); saveRun(null); onLeave(); }}>영웅 고르기로</button><button className="ar-btn main" onClick={() => { sfx.ui('confirm'); onAgain(r); }}>{r.day ? '같은 관문에 다시 도전' : `${josa(HEROES[r.hero].name, '으로/로')} 새 도전`}</button></>
        : <><small>나가도 여기서 이어할 수 있습니다</small><button className="ar-btn low" onClick={() => { sfx.ui('back'); onLeave(); }}>영웅 고르기로</button><button className="ar-btn main" disabled={r.stage === 'pick' && !pick} onClick={go}>{r.stage === 'pick' ? (pick ? `이 축복을 받고 ${n}관문으로` : '축복을 먼저 고르세요') : `${n}관문 ${last && !last.w ? '다시 ' : ''}시작`}</button></>}</footer>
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
    <div className={win ? 'gt-fin' : 'gt-fin off'}>
      <Art k={r.hero} />
      <h2>{win ? '관문 다섯을 모두 깼습니다' : `${r.n}관문에서 멈췄습니다`}</h2>
      <p className="gt-lead">{win ? `${josa(HEROES[r.hero].name, '이/가')} ${r.falls ? '한 번 지고도 끝까지 갔습니다.' : '한 번도 지지 않고 끝까지 갔습니다.'}` : `「${GATES[planNow(r).kind].goal}」에서 두 번째로 져 여기서 끝납니다. ${last ? lostWhy(r, last) : ''}`}{rec && was.runs > 0 ? ' 가장 좋은 기록입니다.' : ''}</p>
      <Tell list={[['걸린 시간', clock(r.sum.t)], ['처치', r.sum.k], ['쓰러짐', r.sum.d], ['도움', r.sum.s], [r.day ? '이날의 최고' : '최고 기록', bestWord(bestOf(g.logs, r.day))]]} />
      {r.logged && <Gain before={g.before} log={g.log} />}
      <section className="gt-got" aria-label="고른 축복"><h3>고른 축복</h3><Boons list={r.boons} empty="고른 축복이 없습니다." /></section>
      <p className="gt-note"><span role="status">{note}</span>{diary && <DiaryCopy className="ar-btn low" text={() => diary} say={setNote} />}</p>
    </div>
  );
}
/** 도전을 마친 영웅의 가로 그림. 없으면 세로 초상 */
function Art({ k }: { k: HeroKey }) {
  const [tall, setTall] = useState(false);
  return <img className={tall ? 'gt-art tall' : 'gt-art'} src={tall ? bust(k) : `./portraits/wide/${k}.webp`} alt="" draggable={false} onError={() => setTall(true)} style={{ '--x': FACE_X[k] ?? 0.6 } as CSSProperties} />;
}
/** 기록 한 줄: 작은 이름과 값이 나란히 */
const Tell = ({ list }: { list: Array<[string, string | number]> }) => <dl className="gt-tell">{list.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
const bestWord = (b: GateBest): string => (b.t !== null ? `다 깸, ${clock(b.t)}` : b.runs ? (b.n ? `${b.n}관문까지` : '깬 관문 없음') : '아직 없음');

/* ───────────── 고르기 화면 ───────────── */

/** 판 고르기 창에서 관문 돌파를 골랐을 때: 어떤 도전인지와 지난 기록 */
export function GateAbout({ day }: { day: boolean }) {
  const t = today(), [logs] = useState(readArenaLogs), b = bestOf(logs, day ? t : undefined);
  return (
    <div className="gt-about">
      <p>짧은 관문 다섯을 이어서 깹니다. 관문마다 이기는 조건과 전장, 적이 다릅니다. 관문을 깰 때마다 축복을 하나 골라 점점 세집니다. 한 번은 져도 다시 할 수 있고, 두 번 지면 끝납니다.</p>
      {day ? <><h3>{dayWord(t)}의 관문</h3><Road plans={plansOf(daySeed(t))} /><p className="ar-setup-note">하루 동안은 누가 몇 번을 해도 같은 관문이 나옵니다. 날짜는 이 기기를 따릅니다.</p></>
        : <p className="ar-setup-note">시작할 때마다 관문을 새로 뽑습니다.</p>}
      <Tell list={[[day ? '오늘의 최고' : '최고 기록', bestWord(b)], ['도전', `${b.runs}번`], ['다 깬 영웅', b.heroes.length ? `${b.heroes.length}명` : '아직 없음']]} />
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
  if (!l.length) return <p>아직 치른 관문이 없습니다. 첫 화면의 「방식과 규칙 바꾸기」에서 관문 돌파를 고르면 시작할 수 있습니다.</p>;
  return (
    <div className="gt-logs">
      <Tell list={[['최고 기록', bestWord(b)], ['오늘의 관문', bestWord(d)], ['도전', `${b.runs}번`]]} />
      <h3>다 깬 영웅</h3>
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
