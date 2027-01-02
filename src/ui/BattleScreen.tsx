/** 전투 화면: 캔버스 + 상단 HUD + 왼쪽 지휘 패드·미니맵 + 오른쪽 생산 독. 엔진 루프를 소유한다 */
import { coldOf } from '../engine/coldRoom';
import { heardName, lastHeard, mimicPower } from '../engine/mimic';
import { ACT_LABEL, AIM_LABEL, WRIT_ACTS, WRIT_AIMS, setWrit, writOf, writOpen, writStack, writWait } from '../engine/writ'
import { swapsLeft } from '../engine/swap';
import { castArmedNote, castIdle } from '../engine/castReady';
import { doctrineText } from './doctrineText';
import { loadTapAttack } from './movePrefs';
import { outroWithCommander } from '../data/lore/commanderLines';
import { MARKED_NAME, markedEnemyMods, markedWaveMods } from '../data/marked';
import { useEffect, useMemo, useReducer, useRef, useState, type CSSProperties } from 'react';
import { HeroButton } from './HeroButton';
import { heroInfo, mechanicFacts, skillCooldownFact, slotFacts, ultFacts, unitFacts, withFacts } from './cardFacts';
import { heroDefOf } from '../engine/hero';
import { josa } from '../engine/josa';
import { endDot } from './endDot';
import { commandDodge } from '../engine/dodge';
import { commandGoal, goalMarch } from '../engine/goalMarch';
import { BaseAlarm, StrikeAlarm } from './BaseAlarm';
import { EtherHint } from './EtherHint';
import { fleeStep, victorySpot } from '../engine/victoryScene';
import { battleNotes } from '../engine/afterAction';
import { fxDoctrine } from '../engine/fornaxDoc';
import { commanderById, skillById, unitById } from '../data/registry';
import { GameLoop } from '../engine/loop';
import {
  canCast, heroBoundSlot, cancelProduction, unitCostOf, castSkill, commandMove, commandProduce, commandDefendBase, commandRetreat, countClearedWaves, createBattle, endlessReward,
  forecastWaves, setRally, skillEtherCost,
  timelineSample,
  armyCap, armyCount,
  carryOut,
  type CarryIn,
} from '../engine/simulation';
import type { BattleState, Difficulty, GameSpeed, HudRect, Loadout, MissionDef } from '../engine/types';
import { fillFrom, writeBattleSnapshot } from '../store/battleSnapshot';
import { useAwake } from '../arena/awake';
import { makeBugReport } from '../store/bugReport';
import { BugReportModal } from './BugReportModal';
import { BattleInfo } from './BattleInfo';
import { difficultyOf } from '../engine/difficulty';
import { BattlefieldCanvas } from './BattlefieldCanvas';
import { CommandDock, ProductionQueue } from './CommandDock';
import { upgradeReady } from '../engine/upgradeHint';
import { UpgradePanel } from './UpgradePanel';
import { BuildButton } from './BuildButton';
import { RadioFeed } from './RadioFeed';
import { radio } from '../engine/radio';
import { dailyTwistById } from '../data/daily';
import { combineRules, mutatorById, type Mutator } from '../data/weekly';
import { abyssBattleMods, floorScale, rulesAt } from '../data/abyssClimb';
import { frontierBattleMods, frontierKindById, nodeScale, BOSS_ID, type FrontierBattle } from '../data/frontierMap';
import type { MasteryAlloc } from '../data/mastery';
import { defenseAt, defenseSlot } from '../engine/defenses';
import { bonusReward, cancelUpgrade, commandUpgrade, nodeEtherPerSecond, objectiveStatus } from '../engine/objectives';
import { alloyPerSecond } from '../engine/economy';
import { resolveGlobal } from '../engine/stats';
import { Num } from './Num';
import { sfx } from '../audio/sfx';
import { loadAutoPrefs, saveAutoPrefs, toggleIn } from './autoPrefs';
import { MechanicButton, mechanicAutoable, mechanicInfo } from './MechanicButton';
import { UltButton, UltCutIn, ultInfo } from './UltButton';
import { ULT_SLOT, castUlt, ultAimEnd, ultAimStart, ultDefOf } from '../engine/ultimate';
import { AllyButton } from './AllyButton';
import { TutorialCoach, tutorialDone } from './TutorialCoach';
import { MechanicCoach, useMechanicCoach } from './MechanicCoach';
import { actionFor, keys, markKeyboard, typingTarget, type KeyAction } from './keybinds';
import { MOVEMENT_LABEL, fortissimoReady, movementOf, playFortissimo, switchMovement } from '../engine/tempo';
import { MECHANIC_SLOT, SHIP_ACTIONS, SHIP_LABEL, clearBeacon, mechanicOf, setShipPick, shipOf, shipPickOf, toggleSiege, useMechanicAt } from '../engine/mechanics';
import { verdictCharges } from '../engine/verdict';
import { snowCharges } from '../engine/avalanche';
import { gdReach } from '../engine/gridaDoc';
import { liveHusks, shedCharges } from '../engine/shed';
import { mirrorCharges } from '../engine/mirror';
import { ventCharges, ventsOf } from '../engine/vents';
import { songCharges } from '../engine/dreams';
import { dialCharges, dialOf } from '../engine/sundial';
import { gravCharges, heldOf } from '../engine/weight';
import { medalCount } from '../engine/medal';
import { wayCharges } from '../engine/pilgrim';
import { auroraCharges } from '../engine/aurora';
import { deadeyeOpen, deadeyeReady } from '../engine/bounty';
import { maxStars, starCharges, starsOf } from '../engine/stars';
import { plantsOf, seedCharges } from '../engine/garden';
import { autoForge, autoForgeTarget, forgeCostOf, shardsOf } from '../engine/forge';
import { spawnUnit } from '../engine/spawn';
import { missionKicker } from './MissionDetail';
import { type AbyssResult, type BattleSummary, type DifficultySuggest, type FrontierResult, type LevelUp, type ResultNews, ConfirmExit, ResultScreen } from './ResultModal';
import { EndingScreen } from './EndingScreen';
import { ENDING_MISSION, PHASE2_ENDING_MISSION, PHASE3_ENDING_MISSION, PHASE4_ENDING_MISSION } from '../data/lore/ending';
import { fmtTime, SkillBar, TopBar } from './TopBar';
import { Minimap } from './Minimap';
import { SkillIcon } from './SkillIcon';
import { Portrait } from './Portrait';
import { ComboMeter, GoalRow, type Group, groupUnits, InfoCard, type InfoTarget, ObjectiveTracker, type PadKey, SquadPad, WaveEdgeMarks } from './BattleHud';

const ENEMY_COLOR = '#ff5c5c';

export interface FinishResult {
  reward: BattleSummary['reward'];
  levelUps: LevelUp[];
  /** (1.5) 이번에 새로 이룬 도전 과제 이름 */
  news?: ResultNews[];
  /** 4.46 숙련: 만렙 사령관이 이번에 얻은 숙련 점수와 지금 점수, 다음 점수까지 남은 경험치 */
  mastery?: MasteryGain[];
  /** 심연 등반 층 결과 */
  abyss?: Omit<AbyssResult, 'onContinue' | 'onEnd'>;
  /** 5.20 개척 지도 지역 결과 */
  frontier?: Omit<FrontierResult, 'onBack'>;
  /** 5.131 난이도 권하기 */
  suggest?: DifficultySuggest;
}
export interface MasteryGain { name: string; gained: number; total: number; max: number; toNext: number }

interface Props {
  mission: MissionDef;
  loadout: Loadout;
  difficulty: Difficulty;
  defaultSpeed: 1 | 2;
  commanderLevel: number;
  unlockAll: boolean;
  research: Record<string, number>;
  /** AI 아군 사령관 레벨 (loadout.allyId 가 있을 때) */
  allyLevel: number;
  /** 이어 하기: 저장해 둔 전투 상태에서 시작 */
  resume?: BattleState;
  /** 다른 판에서 저장한 전투인가 */
  resumeOld?: boolean;
  /** 오늘의 작전 (날짜, 특수 조건 id) */
  daily?: { date: string; twistId: string };
  /** 3.19 무작위 전장 (이어 하기에도 남긴다) */
  random?: boolean;
  /** 3.44 무작위 사령관 */
  randomCmdr?: boolean;
  /** 4.77 표적 지휘관 */
  marked?: boolean;
  /** 3.48 작전 변수 (주, 규칙 id) */
  weekly?: { week: string; ruleIds: string[] };
  /** 3.20 지휘 숙련 배분 */
  mastery?: { main?: MasteryAlloc; ally?: MasteryAlloc };
  /** 5.8 승천 레벨 */
  ascension?: { main?: number; ally?: number };
  /** 3.36.4 끝없는 전선: 이번 판 전까지의 최고 웨이브 */
  prevBestWaves?: number;
  /** (4.15) 원정 작전: 결과에 살아남은 병력을 담고, 재도전 단추를 숨긴다 */
  expedition?: boolean;
  /** (4.15) 원정에서 이어 온 병력·기지 내구·자원 (새로 시작할 때만) */
  carry?: CarryIn;
  /** (4.19) 출격 보급품 (이 판에만, 이어 하기에는 상태에 이미 들어 있다) */
  supplies?: string[];
  /** 심연 등반 층: 층·난수(작전 변수)·가진 유물. 적 강화와 유물 효과를 얹는다 */
  abyss?: AbyssBattle;
  /** 심연 등반 층을 이긴 뒤 결과 화면 단추: 다음 층으로 / 등반 끝내기 */
  onAbyssContinue?: () => void;
  onAbyssEnd?: () => void;
  /** 5.20 개척 지도 지역 전투: 지역 id·가진 지역 종류. 적 강화와 지역 이점을 얹는다 */
  frontier?: FrontierBattle;
  /** 개척 지도 지역 결과 화면의 「개척 지도로」 */
  onFrontierBack?: () => void;
  /** 결과 확정(보상 반영). 반환값 = 실제 지급된 보상 + 레벨업 목록 */
  onFinish: (summary: BattleSummary) => FinishResult;
  /** (1.5) 부대 색. 생략 = 사령관 색 */
  unitColor?: string;
  onRetry?: () => void;
  /** 졌을 때: 같은 작전의 출격 준비로 */
  onRegroup?: () => void;
  onNext?: { name: string; go: () => void };
  onExit: () => void;
}

type Toast = { text: string; ms: number };
export interface AbyssBattle { floor: number; seed: number; relics: string[] }

function heroCard(s: BattleState): InfoTarget | null {
  const h = heroInfo(s);
  return h && { kind: 'hero', ...h, face: s.loadout.mainCommanderId };
}

/** 본기지가 무너지는 모습을 보여 주는 시간 (ms) */
const FALL_SHOW = 3200;
/** 이긴 뒤 적이 달아나는 모습을 보여 주는 시간 (ms) */
const WIN_SHOW = 2800;

export function BattleScreen({ mission, loadout, difficulty, defaultSpeed, commanderLevel, unlockAll, research, allyLevel, resume, resumeOld, daily, random, randomCmdr, marked, weekly, mastery, ascension, prevBestWaves, expedition, carry, supplies, abyss, onAbyssContinue, onAbyssEnd, frontier, onFrontierBack, onFinish, onRetry, onRegroup, onNext, onExit, unitColor }: Props) {
  const themeColor = commanderById.get(loadout.mainCommanderId)?.themeColor ?? '#4fd1e8';
  const twist = daily ? dailyTwistById.get(daily.twistId) : undefined;
  const weeklyKey = weekly ? `${weekly.week}:${weekly.ruleIds.join(',')}` : '';
  const abyssKey = abyss ? `${abyss.floor}:${abyss.seed}:${abyss.relics.join(',')}` : '';
  const frontierKey = frontier ? `${frontier.nodeId}:${JSON.stringify(frontier.kinds)}` : '';
  const loop = useMemo(() => {
    const rules = weeklyKey ? weeklyKey.split(':')[1].split(',').map((id) => mutatorById.get(id)).filter((r): r is Mutator => !!r) : [];
    const wk = rules.length ? combineRules(rules) : null;
    // 심연 등반: 층 강화·쌓인 작전 변수(적), 유물(내 쪽)
    const ab = abyss ? abyssBattleMods(abyss) : null;
    // 개척 지도: 열에 따른 적 강화(적), 점령한 지역 이점(내 쪽)
    const fr = frontier ? frontierBattleMods(frontier) : null;
    const waves = fr?.waveMods ?? ab?.waveMods ?? wk?.waveMods;
    const { state, ctx } = createBattle({
      mission, loadout, theme: { player: unitColor ?? themeColor, enemy: ENEMY_COLOR }, commanderLevel, unlockAll, difficulty, research, allyLevel, mastery, ascension,
      extraModifiers: twist || wk || marked || ab || fr ? {
        player: [...(twist?.player ?? []), ...(wk?.extraModifiers.player ?? []), ...(ab?.player ?? []), ...(fr?.player ?? [])],
        enemyAI: [...(twist?.enemyAI ?? []), ...(wk?.extraModifiers.enemyAI ?? []), ...(marked ? markedEnemyMods() : []), ...(ab?.enemyAI ?? []), ...(fr?.enemyAI ?? [])],
      } : undefined,
      waveMods: marked ? markedWaveMods(waves) : waves,
      marked,
      carry: resume ? undefined : carry,
      supplies: resume ? undefined : supplies,
    });
    if (twist && !resume) radio(state, '본부', `오늘의 작전, ${twist.name}: ${twist.description}`, 'info');
    if (marked && !resume) radio(state, '본부', `${MARKED_NAME}: 적이 사령관을 알아봤습니다. 공세가 커지고, ◆\u00a0표시 공세에는 정예가 섞여 옵니다.`, 'warn');
    if (rules.length && !resume) radio(state, '본부', `작전 변수: ${rules.map((r) => r.name).join(', ')}`, 'warn');
    if (abyss && !resume) {
      const sc = floorScale(abyss.floor);
      const ar = rulesAt(abyss.seed, abyss.floor);
      radio(state, '본부', `심연 ${abyss.floor}층: 적 체력 +${Math.round((sc.hp - 1) * 100)}%, 공격력 +${Math.round((sc.dmg - 1) * 100)}%${ar.length ? `. 작전 변수: ${ar.map((r) => r.name).join(', ')}` : ''}`, 'warn');
    }
    if (frontier && !resume) {
      const sc = nodeScale(frontier.nodeId);
      const got = Object.entries(frontier.kinds).filter(([, n]) => (n ?? 0) > 0).map(([k, n]) => `${frontierKindById.get(k as never)?.name ?? k} ${n}`);
      const head = frontier.nodeId === BOSS_ID ? '개척 지도 거점' : '개척 지도';
      const foe = sc.hp > 1 ? `적 체력 +${Math.round((sc.hp - 1) * 100)}%, 공격력 +${Math.round((sc.dmg - 1) * 100)}%` : '적 강화 없음';
      radio(state, '본부', `${head}: ${foe}${got.length ? `. 점령지 이점: ${got.join(', ')}` : ''}`, sc.hp > 1 ? 'warn' : 'info');
    }
    if (resume) {
      // 이어 하기: 일시정지 상태로 열어 숨 고를 틈을 준다
      const l = new GameLoop(resumeOld ? fillFrom(resume, state, (id) => unitById.has(id)) : resume, ctx);
      l.speed = 0;
      return l;
    }
    const l = new GameLoop(state, ctx);
    l.speed = defaultSpeed;
    const pref = loadAutoPrefs();
    state.auto.produceSet = pref.produceAll ? [...state.buildable] : pref.produceSet.filter((id) => state.buildable.includes(id));
    state.auto.skillSet = pref.skillSet.filter((id) => state.skills.some((k) => k.skillId === id));
    state.auto.mechanic = pref.mechanic === true && mechanicAutoable(state);
    state.auto.upgrade = pref.upgrade === true;
    return l;
  }, [mission, loadout, themeColor, unitColor, defaultSpeed, commanderLevel, unlockAll, difficulty, research, allyLevel, resume, twist, weeklyKey, marked, mastery, ascension, carry, supplies, abyssKey, frontierKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const [confirming, setConfirming] = useState(false);
  /** 결과가 확정되면 이어 하기 저장을 멈춘다 (보상 두 번 받기 방지) */
  const ended = useRef(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const [reporting, setReporting] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  // 첫 미션 안내: 작전 1번, 처음 하는 사람, 이어 하기가 아닐 때
  const [coach, setCoach] = useState(() => mission.order === 1 && !resume && !tutorialDone());
  /** 문제 신고용: 15초마다 찍어 둔 지난 상태 (최근 3개, [0] 이 약 30~45초 전) */
  const history = useRef<BattleState[]>([]);
  const [result, setResult] = useState<{ summary: BattleSummary; levelUps: LevelUp[]; mastery?: MasteryGain[]; abyss?: FinishResult['abyss']; frontier?: FinishResult['frontier']; suggest?: DifficultySuggest } | null>(null);
  const [ending, setEnding] = useState(false);
  const endless = mission.mode === 'endless';
  const diff = difficultyOf(difficulty);

  const [, rerender] = useReducer((x: number) => x + 1, 0);
  // 고유 장치 처음 써 보기 안내 (3.4.0): 첫 미션 안내가 떠 있을 땐 기다린다
  const mechCoach = useMechanicCoach(loop.state, !coach && !result);
  const [aimingSlot, setAimingSlot] = useState<number | null>(null);
  const lastSpeed = useRef<GameSpeed>(1);
  const [slowHint, setSlowHint] = useState(false);
  // 5.141 한 번 읽으면 되는 안내라 15초 뒤에 스스로 닫힌다
  useEffect(() => { if (!slowHint) return; const t = setTimeout(() => setSlowHint(false), 15000); return () => clearTimeout(t); }, [slowHint]);
  const [rallyMode, setRallyMode] = useState(false);
  const [attackMoving, setAttackMoving] = useState(false);
  useEffect(() => { if (aimingSlot !== null) setAttackMoving(false); }, [aimingSlot]);
  const [toast, setToastState] = useState<Toast | null>(null);
  const setToast = (text: string, ms = 1600) => setToastState({ text, ms });
  const [showUpgrades, setShowUpgrades] = useState(false);
  const [showBuild, setShowBuild] = useState(false);
  /** 길게 눌러 연 설명 카드 */
  const [info, setInfo] = useState<{ kind: 'skill'; slot: number } | { kind: 'unit'; id: string } | { kind: 'pad'; key: PadKey } | { kind: 'income' } | { kind: 'mechanic' } | { kind: 'ult' } | { kind: 'hero' } | null>(null);

  useEffect(() => loop.subscribe(rerender), [loop]);
  // 4.76.2 궁극기 버튼을 누르면 조준보다 먼저 움직인다 (유성락: 영웅이 곧장 하늘로 뛰어오름). 취소하면 되돌린다
  useEffect(() => {
    if (aimingSlot !== ULT_SLOT) return;
    ultAimStart(loop.state, 'player');
    return () => ultAimEnd(loop.state, 'player');
  }, [aimingSlot, loop]);
  // 소리: 매 프레임 엔진이 쌓아 둔 소리를 꺼내 재생, 배경음은 전투 동안만
  useEffect(() => {
    loop.onFrame = (l) => {
      const ev = l.state.sounds;
      if (!ev.length) return;
      sfx.playEvents(ev, { x: l.camera.x, y: l.camera.y, halfWidth: l.viewport.width / 2 / l.camera.zoom });
      ev.length = 0;
    };
    sfx.startMusic();
    return () => { loop.onFrame = null; sfx.stopMusic(); };
  }, [loop]);
  // 배경음 세기: 살아 있는 적이 많을수록 (30기면 최대)
  useEffect(() => {
    sfx.setIntensity(loop.state.units.filter((u) => u.side === 'enemy').length / 30);
  });
  useEffect(() => {
    if (loop.state.outcome !== 'running') { sfx.stopMusic(); sfx.jingle(loop.state.outcome === 'victory'); }
  }, [loop.state.outcome]);
  // 시험용: 주소에 ?debug 가 있을 때만 전투 상태를 밖에서 볼 수 있게 한다
  useEffect(() => {
    if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { __loop: loop, __sfx: sfx, __produce: (id: string) => commandProduce(loop.state, id), __cast: (slot: number, x: number, y: number) => castSkill(loop.state, loop.ctx, slot, { x, y }, 0), __move: (x: number, y: number) => commandMove(loop.state, loop.state.units.filter((u) => u.controller === 'player' && u.hp > 0).map((u) => u.uid), { x, y }, true), __mech: (x: number, y: number) => useMechanicAt(loop.state, loop.ctx, { x, y }), __ult: (x: number, y: number) => castUlt(loop.state, loop.ctx, 'player', { x, y }),
      // 성능 측정용: 병력을 한꺼번에 세운다
      __spawn: (id: string, enemy: boolean, x: number, y: number, tx: number, ty: number) => !!spawnUnit(loop.state, id, enemy ? 'enemy' : 'player', enemy ? 'enemyAI' : 'player', { x, y }, { type: 'attackMove', pos: { x: tx, y: ty } }) });
  }, [loop]);
  // 첫 안내: 자동을 하나도 안 켰다면 길게 누르는 법을 알려 준다
  useEffect(() => {
    const a = loop.state.auto;
    if (!coach && !a.produceSet.length && !a.skillSet.length) setToast('버튼을 길게 누르면 설명이 나옵니다. 병종·스킬은 설명 창에서 자동 생산·자동 사용을 켤 수 있습니다', 4600);
  }, [loop]);

  // 이어 하기용 자동 저장: 5초마다, 그리고 앱이 백그라운드로 갈 때
  useEffect(() => {
    const setup = { missionId: mission.id, loadout, level: commanderLevel, allyLevel, unlockAll, speed: defaultSpeed, difficulty, research, daily, random, randomCmdr, marked, weekly, mastery, expedition, supplies, abyss, frontier };
    const snap = () => { if (!ended.current) writeBattleSnapshot(setup, loop.state); };
    const t = setInterval(snap, 5000);
    const h = setInterval(() => {
      if (loop.state.outcome !== 'running') return;
      history.current = [...history.current.slice(-2), structuredClone({ ...loop.state, particles: [], sounds: [], floatTexts: [] })];
    }, 15000);
    window.addEventListener('pagehide', snap);
    return () => { clearInterval(t); clearInterval(h); window.removeEventListener('pagehide', snap); };
  }, [loop, mission.id, loadout, commanderLevel, allyLevel, unlockAll, defaultSpeed, difficulty, research]);

  // 앱이 백그라운드로 가면 자동 일시정지 (태블릿 알림·홈 버튼 대비) + 그 자리 저장
  useEffect(() => {
    const onVis = () => {
      if (!document.hidden) return;
      loop.setSpeed(0);
      if (!ended.current) writeBattleSnapshot({ missionId: mission.id, loadout, level: commanderLevel, allyLevel, unlockAll, speed: defaultSpeed, difficulty, research, daily, random, randomCmdr, marked, weekly, mastery, expedition, supplies, abyss, frontier }, loop.state);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [loop, mission.id, loadout, commanderLevel, allyLevel, unlockAll, defaultSpeed, difficulty, research]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToastState(null), toast.ms);
    return () => clearTimeout(t);
  }, [toast]);

  const s = loop.state;
  /** 끝낸 목표 수 + 지금 목표의 진행 정도 → 0~1 */
  const missionProgress = (): number => {
    const st = objectiveStatus(s, loop.ctx);
    if (!st) return 0;
    const done = Math.min(s.objectiveIndex, st.total);
    const cur = done < st.total ? Math.max(0, Math.min(1, st.progress ?? 0)) : 0;
    return Math.min(1, (done + cur) / st.total);
  };
  const makeSummary = (outcome: BattleSummary['outcome']): BattleSummary => {
    const waves = endless ? countClearedWaves(s) : 0;
    const bonus = bonusReward(s, loop.ctx);
    const base = endless ? endlessReward(mission, waves) : { commanderExp: 0, frontierData: 0 };
    return {
      outcome, endless, time: s.time, kills: s.kills, wavesCleared: waves, mechanicUses: s.mechanic.uses ?? 0, ultUses: s.ult?.player?.uses ?? 0, ultBestBurst: s.ult?.player?.bestBurst ?? 0,
      // 무한 모드: 막은 웨이브 보상 × 난이도 + 보너스 목표 (일반 미션 보상은 App 이 세이브에 반영하며 계산)
      reward: endless
        ? { commanderExp: Math.round(base.commanderExp * diff.rewardMul) + bonus.commanderExp, frontierData: Math.round(base.frontierData * diff.rewardMul) + bonus.frontierData }
        : base,
      noReward: unlockAll,
      reason: outcome === 'defeat' ? s.endReason : null,
      notes: outcome === 'defeat' ? battleNotes(s, loop.ctx) : [],
      progress: endless ? undefined : missionProgress(),
      difficulty,
      bonus: (mission.bonusObjectives ?? []).map((b) => ({ label: b.label, status: s.bonus[b.id] ?? 'active', reward: b.reward })),
      bonusReward: bonus,
      timeline: [{ t: 0, army: 0, foes: 0, alloy: 0, kills: 0, baseHp: 1, ...(mission.push ? { tug: 0.5 } : {}), ...(mission.race ? { score: { mine: 0, theirs: 0 } } : {}) }, ...s.timeline, timelineSample(s, loop.ctx)],
      contestGoal: mission.race?.goal,
      outro: outroWithCommander(mission, commanderById.get(loadout.mainCommanderId)),
      prevBestWaves: endless ? prevBestWaves ?? 0 : undefined,
      ...(expedition || abyss ? { carry: carryOut(s, loop.ctx) } : {}),
    };
  };
  /** 5.141 이긴 순간의 성적. 그 뒤로는 적이 달아나는 장면이라 전장이 바뀐다 */
  const won = useRef<BattleSummary | null>(null);
  const finish = (outcome: BattleSummary['outcome']) => {
    if (result) return; // 보상은 한 번만
    ended.current = true;
    loop.setSpeed(0);
    const summary = won.current ?? makeSummary(outcome);
    const r = onFinish(summary);
    setResult({ summary: { ...summary, reward: r.reward, news: r.news }, levelUps: r.levelUps, mastery: r.mastery, abyss: r.abyss, frontier: r.frontier, suggest: r.suggest });
  };
  // 기지 함락 등 엔진이 판정한 종료
  // (HUD 가 초당 10번 다시 그려지므로, 결과가 바뀔 때만 타이머를 건다. 매번 걸면 타이머가 계속 초기화돼 결과창이 안 뜬다)
  const finishRef = useRef(finish);
  finishRef.current = finish;
  useEffect(() => {
    if (s.outcome === 'running' || result) return;
    // 5.140 본기지가 부서졌으면 화면을 기지로 옮겨 무너지는 모습을 보여 준 뒤 결과를 띄운다
    const base = loop.ctx.mission.map.points.find((p) => p.kind === 'playerBase'), fell = s.outcome === 'defeat' && !!base && (s.points[base.id]?.hp ?? 1) <= 0;
    // 5.141 이겼으면 결정타가 난 자리를 비추고, 남은 적이 달아나는 모습을 보여 준다
    const win = s.outcome === 'victory', spot = fell ? base!.pos : win ? victorySpot(s, loop.ctx) : null;
    if (win) won.current ??= makeSummary('victory');
    const t = setTimeout(() => finishRef.current(win ? 'victory' : 'defeat'), fell ? FALL_SHOW : win ? WIN_SHOW : 1200);
    if (!spot && !win) return () => clearTimeout(t);
    const from = { ...loop.camera }, t0 = performance.now();
    let last = t0;
    let raf = requestAnimationFrame(function pan() {
      const now = performance.now(), k = Math.min(1, (now - t0) / 600), e = 1 - (1 - k) ** 3;
      if (spot && last - t0 < 600) loop.setCamera({ ...loop.camera, x: from.x + (spot.x - from.x) * e, y: from.y + (spot.y - from.y) * e });
      if (win) fleeStep(s, loop.ctx, Math.min(0.05, (now - last) / 1000));
      last = now;
      if (k < 1 || win) raf = requestAnimationFrame(pan);
    });
    return () => { clearTimeout(t); cancelAnimationFrame(raf); };
  }, [s.outcome, result]);
  useAwake(loop.speed > 0 && !result); // 싸우는 동안에는 화면이 저절로 꺼지지 않게
  // 결과 화면이 전장을 덮으면 뒤에서 더 그리지 않는다 (뜨는 움직임이 끝난 뒤부터)
  useEffect(() => {
    if (!result) return;
    const t = setTimeout(() => { loop.covered = true; }, 700);
    return () => { clearTimeout(t); loop.covered = false; };
  }, [loop, !!result]);
  const sel = loop.overlay.selected as Set<number>;
  // 죽은 유닛은 선택에서 제외
  for (const uid of sel) if (!s.units.some((u) => u.uid === uid)) sel.delete(uid);
  const playerUnits = s.units.filter((u) => u.controller === 'player' && u.hp > 0);

  const onSkill = (slot: number) => {
    setRallyMode(false);
    setInfo(null);
    if (aimingSlot === slot) { setAimingSlot(null); return; }
    const r = canCast(s, slot);
    if (!r.ok) {
      setToast(r.reason === 'cooldown' ? '재사용 대기 중입니다' : r.reason === 'ether' ? '에테르가 부족합니다'
        : r.reason === 'hero' ? '사령관이 다시 출격할 때까지 주력 스킬을 쓸 수 없습니다' : '사용할 수 없습니다');
      return;
    }
    const sk = skillById.get(s.skills[slot].skillId);
    if (sk?.targeting.type === 'global') {
      // 전역 스킬은 조준 없이 즉시
      const c = castSkill(s, loop.ctx, slot, { x: 0, y: 0 }, 0);
      if (!c.ok) setToast(c.why ?? '사용할 수 없습니다');
      else if (c.ok) { const n = castArmedNote(sk); if (n) setToast(n); }
      rerender();
      return;
    }
    // 5.157 어디를 골라도 헛쓸 스킬은 조준하기 전에 까닭을 알려 준다
    const idle = sk && castIdle(s, sk);
    if (idle) { setToast(idle); return; }
    setAimingSlot(slot);
  };

  const alloyRate = alloyPerSecond(s, loop.ctx);
  const etherRate = (mission.baseEtherPerSecond ?? 0) * resolveGlobal('etherIncome', 1, s.modifiers.player) + nodeEtherPerSecond(s, loop.ctx);
  const saveAuto = (produceAll = s.buildable.length > 0 && s.buildable.every((id) => s.auto.produceSet.includes(id))) => saveAutoPrefs({ produceSet: s.auto.produceSet, skillSet: s.auto.skillSet, produceAll, mechanic: !!s.auto.mechanic, upgrade: !!s.auto.upgrade });
  /** (3.27) 자동 생산 한 번에 켜기/끄기 */
  const toggleAutoAll = () => {
    const on = s.auto.produceSet.length === 0;
    s.auto.produceSet = on ? [...s.buildable] : [];
    saveAuto(on); rerender();
    setToast(on ? '모든 병종 자동 생산 켬 (카드를 길게 눌러 병종별로 뺄 수 있습니다)' : '자동 생산 끔', 2600);
  };
  /** (4.24) 스킬 자동 사용 한 번에 켜기/끄기 */
  const toggleAutoSkillAll = () => {
    const on = s.auto.skillSet.length === 0;
    s.auto.skillSet = on ? s.skills.map((k) => k.skillId) : [];
    // (4.26) 고유 장치도 함께 켜고 끈다
    const mech = mechanicAutoable(s);
    if (mech) s.auto.mechanic = on;
    if (on) setAimingSlot(null);
    saveAuto(); rerender();
    setToast(on ? `모든 스킬${mech ? '과 고유 장치' : ''} 자동 사용 켬 (길게 눌러 하나씩 끌 수 있습니다)` : `스킬${mech ? '·고유 장치' : ''} 자동 사용 끔`, 2600);
  };
  // 5.112 정조준: 쓰러뜨리면 조준이 저절로 이어지고, 더 쏠 수 없으면 조준을 거둔다
  const shotOver = aimingSlot === MECHANIC_SLOT && mechanicOf(s)?.type === 'deadeye' && !s.mechanic.deadeye?.aim && !deadeyeReady(s);
  useEffect(() => { if (shotOver) setAimingSlot((cur) => (cur === MECHANIC_SLOT ? null : cur)); }, [shotOver]);
  /** (4.26) 고유 장치 자동 사용 켜기/끄기 */
  const toggleAutoMechanic = () => {
    s.auto.mechanic = !s.auto.mechanic;
    if (s.auto.mechanic) setAimingSlot((cur) => (cur === MECHANIC_SLOT ? null : cur));
    saveAuto(); rerender();
  };
  const toggleAutoSkill = (slot: number) => {
    const id = s.skills[slot]?.skillId;
    if (!id) return;
    s.auto.skillSet = toggleIn(s.auto.skillSet, id);
    if (s.auto.skillSet.includes(id) && aimingSlot === slot) setAimingSlot(null);
    saveAuto(); rerender();
  };
  const toggleAutoProduce = (id: string) => {
    s.auto.produceSet = toggleIn(s.auto.produceSet, id);
    saveAuto(); rerender();
  };
  const infoTarget: InfoTarget | null = !info ? null
    : info.kind === 'skill' ? { kind: 'skill', slot: info.slot, cost: skillEtherCost(s, info.slot), auto: s.auto.skillSet.includes(s.skills[info.slot]?.skillId ?? ''), cooldown: skillCooldownFact(s, info.slot), power: slotFacts(s, info.slot) }
      : info.kind === 'unit' ? { kind: 'unit', id: info.id, cost: unitCostOf(s, info.id), auto: s.auto.produceSet.includes(info.id), facts: unitFacts(s, info.id) }
        : info.kind === 'income' ? {
          kind: 'income', alloy: alloyRate, ether: etherRate, earned: s.earned,
          nodesOwned: mission.map.points.filter((p) => p.kind === 'alloyNode' && s.points[p.id]?.owner === 'player').length,
          nodesTotal: mission.map.points.filter((p) => p.kind === 'alloyNode').length,
        }
          : info.kind === 'mechanic' ? withFacts(mechanicInfo(s, mechanicAutoable(s) ? !!s.auto.mechanic : undefined), mechanicFacts(s))
          : info.kind === 'ult' ? withFacts(ultInfo(s), ultFacts(s))
          : info.kind === 'hero' ? heroCard(s)
          : info;

  const onGroup = (g: Group) => {
    const list = groupUnits(playerUnits, g);
    const already = list.length === sel.size && list.every((u) => sel.has(u.uid));
    if (already && list.length) {
      // 같은 버튼을 한 번 더 누르면 그 부대로 화면 이동
      const cx = list.reduce((a, u) => a + u.pos.x, 0) / list.length;
      const cy = list.reduce((a, u) => a + u.pos.y, 0) / list.length;
      loop.setCamera({ ...loop.camera, x: cx, y: cy });
    }
    sel.clear();
    list.forEach((u) => sel.add(u.uid));
    rerender();
  };
  const onRetreat = () => {
    const n = commandRetreat(s, loop.ctx, sel);
    if (n) setToast(`${n}기가 싸우지 않고 ${s.rally ? '집결지' : '기지 앞'}로 물러납니다.`);
    rerender();
  };
  const onDefendBase = (some = false) => {
    const n = commandDefendBase(s, loop.ctx, some);
    setToast(n ? `병력 ${n}기가 기지를 지키러 돌아갑니다.` : '돌려보낼 병력이 없습니다.');
    rerender();
  };
  const onDodge = () => {
    const n = commandDodge(s, loop.ctx);
    setToast(n ? `병력 ${n}기가 붉은 원 밖으로 피합니다. 포격이 끝나면 하던 일로 돌아갑니다.` : '지금은 피할 포격이 없습니다.');
    rerender();
  };
  const onSeeGoal = () => {
    const at = goalMarch(s, loop.ctx)?.spot.pos;
    if (at) loop.setCamera({ ...loop.camera, x: at.x, y: at.y });
    else setToast('지금 목표에는 정해진 자리가 없습니다.');
    rerender();
  };
  const onToGoal = () => {
    const n = commandGoal(s, loop.ctx);
    setToast(n ? `쉬던 병력 ${n}기가 싸우며 목표로 갑니다.` : '지금 보낼 병력이 없습니다.');
    rerender();
  };
  const onRally = () => {
    setAimingSlot(null);
    setAttackMoving(false);
    setRallyMode((v) => !v);
  };
  // 5.8.1 [공격 이동]: 켠 뒤 다음 땅 탭이 공격 이동이 된다 (그냥 탭은 적을 무시하고 이동)
  const onAttackMove = () => {
    if (!attackMoving && !sel.size) { setToast('먼저 움직일 부대를 고르세요'); return; }
    setAimingSlot(null); setRallyMode(false);
    setAttackMoving((v) => !v);
  };

  const aimingSkill = aimingSlot !== null && aimingSlot >= 0 ? skillById.get(s.skills[aimingSlot]?.skillId ?? '') : undefined;
  const mech = mechanicOf(s);
  const aimingMechanic = aimingSlot === MECHANIC_SLOT && mech;
  const aimingDefenseId = defenseAt(aimingSlot, s);
  const aimingDefense = aimingDefenseId ? unitById.get(aimingDefenseId) : undefined;
  const forecast = s.outcome === 'running' ? forecastWaves(s, loop.ctx, 3) : []; // 끝난 뒤에는 더 올 공세가 없다
  // 화면 정보 창들의 자리를 엔진에 알려 준다 (지도 이름표·공세 예고가 그 밑으로 파고들지 않게)
  useEffect(() => {
    const measure = () => {
      const root = rootRef.current; if (!root) return;
      const o = root.getBoundingClientRect();
      const out: HudRect[] = [];
      root.querySelectorAll('[data-hud]').forEach((el) => {
        for (const c of (el as HTMLElement).dataset.hud === 'self' ? [el] : Array.from(el.children)) {
          const r = c.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) out.push({ x0: r.left - o.left - 4, y0: r.top - o.top - 4, x1: r.right - o.left + 4, y1: r.bottom - o.top + 4 });
        }
      });
      loop.overlay.hud = out;
    };
    measure();
    const id = window.setInterval(measure, 400);
    return () => window.clearInterval(id);
  }, [loop]);
  const objective = objectiveStatus(s, loop.ctx);
  const produce = (id: string) => {
    const r = commandProduce(s, id);
    if (!r.ok) setToast({ alloy: '자재가 부족합니다', ether: '에테르가 부족합니다', queue: '생산 대기열이 가득 찼습니다', locked: '아직 해금되지 않은 병종입니다', limit: '이 병기는 전장에 1기만 둘 수 있습니다', cap: `병력이 가득 찼습니다 (최대 ${armyCap(s)}기)` }[r.reason]);
    rerender();
  };
  /** 4.46 키보드 단축키: 버튼과 같은 처리로 보낸다 */
  const onKeyAction = (a: KeyAction) => {
    const click = (k: string) => (rootRef.current?.querySelector(`[data-key="${k}"]`) as HTMLElement | null)?.click();
    const pan = (dx: number, dy: number) => {
      const step = loop.viewport.width * 0.22 / loop.camera.zoom;
      loop.setCamera({ ...loop.camera, x: loop.camera.x + dx * step, y: loop.camera.y + dy * step });
    };
    switch (a) {
      case 'skill1': case 'skill2': case 'skill3': case 'skill4': {
        const i = Number(a.slice(5)) - 1;
        if (s.skills[i]) onSkill(i);
        return;
      }
      case 'unit1': case 'unit2': case 'unit3': case 'unit4': case 'unit5': case 'unit6': {
        const id = s.buildable[Number(a.slice(4)) - 1];
        if (id) produce(id);
        return;
      }
      case 'mechanic': case 'ultimate': case 'hero': case 'heroRecall': case 'ally': case 'build': click(a); return;
      case 'upgrade': setShowBuild(false); setShowUpgrades((v) => !v); return;
      case 'autoProduce': toggleAutoAll(); return;
      case 'autoSkill': if (s.skills.length) toggleAutoSkillAll(); return;
      case 'groupAll': onGroup('all'); return;
      case 'groupFront': onGroup('front'); return;
      case 'groupBack': onGroup('back'); return;
      case 'retreat': onRetreat(); return;
      case 'defendBase': onDefendBase(); return;
      case 'defendSome': onDefendBase(true); return;
      case 'dodge': onDodge(); return;
      case 'toGoal': onToGoal(); return;
      case 'seeGoal': onSeeGoal(); return;
      case 'rally': onRally(); return;
      case 'attackMove': onAttackMove(); return;
      case 'pause': loop.setSpeed(loop.speed === 0 ? (lastSpeed.current || 1) : 0); rerender(); return;
      case 'speed': loop.setSpeed(loop.speed === 2 ? 1 : 2); rerender(); return;
      case 'panUp': pan(0, -1); return;
      case 'panDown': pan(0, 1); return;
      case 'panLeft': pan(-1, 0); return;
      case 'panRight': pan(1, 0); return;
      case 'cancel': setAimingSlot(null); setRallyMode(false); setAttackMoving(false); setInfo(null); setShowBuild(false); setShowUpgrades(false); return;
    }
  };
  const keyRef = useRef(onKeyAction);
  keyRef.current = onKeyAction;
  if (loop.speed !== 0) lastSpeed.current = loop.speed;
  const blockKeys = !!result || confirming;
  const blockRef = useRef(blockKeys);
  blockRef.current = blockKeys;
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || typingTarget(e.target)) return;
      markKeyboard();
      if (blockRef.current) return;
      const a = actionFor(keys(), e.code);
      if (!a) return;
      e.preventDefault();
      // 화면 이동은 누르고 있으면 계속, 나머지는 한 번만
      if (e.repeat && !a.startsWith('pan')) return;
      keyRef.current(a);
    };
    window.addEventListener('keydown', onDown);
    return () => window.removeEventListener('keydown', onDown);
  }, []);

  return (
    <div ref={rootRef} className="bt" style={{ ...S.root, ['--cmdr' as string]: themeColor }}>
      {/* 4.76.2 궁극기를 조준하는 동안: 화면 가장자리로 그 궁극기 빛이 차오르며 맥박친다 (기 모으기) */}
      {aimingSlot === ULT_SLOT && <div className="ult-charge" aria-hidden style={{ ['--ultc' as string]: ultDefOf(s, 'player')?.fx?.color ?? '#ffd36b' }} />}
      <BattlefieldCanvas
        loop={loop}
        onSlow={() => setSlowHint(true)}
        aimingSlot={aimingSlot}
        onAimDone={(r, why) => {
          const wasUlt = aimingSlot === ULT_SLOT;
          const wasMechanic = aimingSlot === MECHANIC_SLOT;
          const wasDefense = defenseAt(aimingSlot, s) !== null;
          setAimingSlot(null);
          if (r !== 'fail') { if (wasDefense) setToast('건설을 시작했습니다. 다 지어지면 무전으로 알려 드립니다.'); return; }
          if (why) { setToast(why); return; }
          if (wasUlt) { setToast('지도 안쪽을 골라야 합니다'); return; }
          setToast(wasDefense ? '기지나 아군 지점 근처의 빈 땅에만, 다른 시설과 조금 떨어뜨려 지을 수 있습니다'
            : !wasMechanic ? (heroDefOf(s) && aimingSlot !== null && heroBoundSlot(s, aimingSlot)
              ? '주력 스킬은 사령관 곁(노란 원 안)에서만 쓸 수 있습니다'
              : '그 지점에는 사용할 수 없습니다')
            : mech?.type === 'rewind' && s.loadout.doctrineId === 'orr_docRewind' ? '되돌릴 다친 병력이 있는 곳을 골라야 합니다 (쓰러진 병력은 되살리지 못합니다)'
            : mech?.type === 'forge' && s.loadout.doctrineId === 'fx_docFurnace' ? '내 병력을 바로 눌러야 하고, 군 전체를 벼릴 별 조각이 있어야 합니다 (1단계 30, 2단계 60, …)'
            : mech?.type === 'orbitalShip' ? (shipPickOf(s) === 'barrage' ? '동력이 모자랍니다. 막대가 더 차면 다시 부르세요'
              : `${josa(SHIP_LABEL[shipPickOf(s)], '은/는')} 아군 병력이나 아군 지점 근처(빛 원 안)에만 내릴 수 있습니다`)
            : mech?.type === 'pour' ? '같은 병력이 주변 220 안에 모자랍니다. 잔이나 물동이가 모인 곳을 누르세요'
            : mech?.type === 'wear' ? '아군 병력을 바로 눌러야 하고, 600 안에 빈 갑옷이 있어야 합니다'
            : mech?.type === 'coldRoom' ? '아군 병력에서 500 안쪽에만 깨울 수 있습니다'
            : mech?.type === 'mimic' ? (s.mechanic.charge < 1 ? '아직 목소리가 모이지 않았습니다' : '지도 안쪽을 누르세요')
            : mech?.type === 'writ' ? '명령문은 위쪽 띠의 단추로 고릅니다'
            : mech?.type === 'tempo' ? '악장은 위쪽 띠의 단추로 고릅니다. 충전이 다 차야 바꿀 수 있습니다'
            : mech?.type === 'forge' ? '벼릴 내 병력을 바로 눌러야 합니다. 별 조각이 모자라면 벼릴 수 없습니다 (n 단계 값은 10 × n)'
            : mech?.type === 'dropBeacon' ? '신호기는 아군 병력이나 아군 지점 근처에만 놓을 수 있습니다'
            : mech?.type === 'biomass' ? '아직 변이하지 않은 생체 병력이 있는 곳을 골라야 합니다'
            : mech?.type === 'phaseGate' ? '관문은 아군 병력이나 아군 지점 근처의 빈 땅에만 세울 수 있습니다'
            : mech?.type === 'reassemble' ? '내 병력 잔해(주황 표시)가 있는 곳을 골라야 합니다'
            : mech?.type === 'solarLens' ? '렌즈는 아군 병력이나 아군 지점 근처에만 비출 수 있습니다'
            : mech?.type === 'magnet' ? '내 병력이나 확보한 지점 가까이, 지나갈 수 있는 땅을 골라야 합니다'
            : mech?.type === 'eclipse' ? '일식은 아군 병력이나 아군 지점 근처에만 드리울 수 있습니다'
            : mech?.type === 'blizzard' ? '눈보라는 아군 병력이나 아군 지점 근처에만 부를 수 있습니다'
            : mech?.type === 'frostSanctum' ? '성소는 아군 병력이나 아군 지점 근처에만 세울 수 있습니다'
            : mech?.type === 'tideSpring' ? '샘은 아군 병력이나 아군 지점 근처에만 터뜨릴 수 있습니다'
            : mech?.type === 'furnace' ? '용광로는 아군 병력이나 아군 지점 근처에만 세울 수 있습니다'
            : mech?.type === 'phaseDash' ? `${heroDefOf(s)?.callName ?? '이온'} 곁(빛 원 안)의 땅을 골라야 합니다. ${josa(heroDefOf(s)?.callName ?? '이온', '이/가')} 살아 있어야 하고, 너무 가까운 곳은 안 됩니다`
            : mech?.type === 'descent' ? '엑스마키나 곁(빛 원 안)의 지나갈 수 있는 땅을 골라야 합니다. 엑스마키나가 살아 있어야 합니다'
            : mech?.type === 'soulHarvest' ? (s.loadout.doctrineId === 'cha_docBone' ? '카론 곁(빛 원 안)을 골라야 하고, 거둔 넋이 3개 이상 있어야 합니다' : '카론 곁(빛 원 안)에서, 바칠 내 병력(카론·망령 제외)이 있는 곳을 골라야 합니다')
            : mech?.type === 'hostTakeover' ? '내 병력 곁에서, 빼앗을 수 있는 적(보스·시설·아주 큰 적 제외)이 있는 곳을 골라야 합니다'
            : mech?.type === 'iceHunt' ? '사냥터는 아군 병력이나 아군 지점 근처에만 펼칠 수 있습니다'
            : mech?.type === 'rewind' ? '되돌릴 병력(다쳤거나 쓰러진 병력)이 있는 곳을 골라야 합니다'
            : mech?.type === 'spawnNest' ? '둥지는 아군 병력이나 아군 지점 근처의 빈 땅에만 심을 수 있습니다'
            : mech?.type === 'echoClone' ? '분신을 낼 내 병력이 있는 곳을 골라야 합니다'
            : mech?.type === 'burrowNet' ? '굴 입구는 내 병력 곁(빛 원 안)의 지나갈 수 있는 땅에만 팔 수 있습니다'
            : mech?.type === 'ambushMark' ? '매복 구역은 내 병력 곁(빛 원 안)에, 숨길 내 병력이 있는 곳을 골라야 합니다'
            : mech?.type === 'axeThrow' ? '도끼는 시구르 곁(빛 원 안)에만 꽂을 수 있습니다. 시구르가 살아 있어야 합니다'
            : mech?.type === 'bulkhead' ? '벽은 마르타 곁(빛 원 안)의 지나갈 수 있는 땅에만 세울 수 있습니다. 마르타가 살아 있어야 합니다'
            : mech?.type === 'echoStake' ? '울림 말뚝은 내 병력 곁(빛 원 안)의 지나갈 수 있는 땅에만 박을 수 있습니다'
            : mech?.type === 'riftTrap' ? '덫과 출구는 내 병력 곁(빛 원 안)의 지나갈 수 있는 땅에만 놓을 수 있습니다'
            : mech?.type === 'wailingBell' ? '흐느끼는 종은 내 병력 곁(빛 원 안)의 지나갈 수 있는 땅에만 세울 수 있습니다'
            : mech?.type === 'tentacle' ? '심연 촉수는 내 병력 곁(빛 원 안)의 땅에만 솟게 할 수 있습니다'
            : mech?.type === 'railway' ? (s.mechanic.railFrom ? '선로가 너무 짧습니다. 시작점에서 조금 더 먼 곳을 고르세요' : `선로의 첫 점은 내 병력 곁(빛 원 안, ${mech.maxDistance} 안)의 지나갈 수 있는 땅이어야 합니다`)
            : mech?.type === 'shed' ? (shedCharges(s) < 1 ? '모아 둔 탈피가 없습니다. 탈피 칸이 차면 다시 쓰세요' : `빛 원(${Math.round(mech.radius)}) 안에 체력 절반 아래인 내 병력이 없습니다. 다친 병력이 모인 곳을 누르세요`)
            : mech?.type === 'deadeye' ? (deadeyeReady(s) ? '겨눌 적을 바로 눌러야 합니다 (카야 곁의 빛 원 안). 카야가 살아 있어야 합니다' : '아직 정조준이 충전되지 않았습니다')
            : mech?.type === 'sporeFlock' ? '너무 멉니다. 내 병력이나 거점 가까운 곳을 누르세요'
            : mech?.type === 'boltRod' ? (s.mechanic.charge < 1 ? '아직 피뢰침이 준비되지 않았습니다' : '너무 멉니다. 내 병력이나 거점 가까운 곳을 누르세요')
            : mech?.type === 'placeSwap' ? (swapsLeft(s) < 1 ? '아직 자리를 바꿀 수 없습니다' : '자리를 바꿀 아군을 바로 눌러야 합니다. 모스가 전장에 있어야 합니다')
            : mech?.type === 'study' ? (s.mechanic.charge < 1 ? '아직 읽는 중입니다' : '익힐 적을 바로 눌러야 합니다')
            : mech?.type === 'phalanx' ? (s.mechanic.charge < 1 ? '아직 줄을 다시 세울 수 없습니다' : '너무 멉니다. 내 병력 가까운 곳을 누르세요')
            : mech?.type === 'windCall' ? (s.mechanic.charge < 1 ? '아직 바람이 모이지 않았습니다' : '너무 멉니다. 내 병력이나 거점 가까운 곳을 누르세요')
            : mech?.type === 'aurora' ? (auroraCharges(s) < 1 ? '아직 오로라가 모이지 않았습니다' : '너무 멉니다. 내 병력이나 거점 가까운 곳을 누르세요')
            : mech?.type === 'pilgrimage' ? (wayCharges(s) < 1 ? '아직 이정표가 없습니다' : '걸어갈 무리가 없습니다. 내 병력에게서 조금 떨어진 땅을 누르세요')
            : mech?.type === 'medals' ? (medalCount(s) < 1 ? '아직 훈장이 없습니다' : '진급할 수 있는 내 병사를 누르세요 (상사는 더 오르지 않습니다)')
            : mech?.type === 'gravity' ? (heldOf(s) ? `띄운 자리에서 ${mech.reach} 안에만 던질 수 있습니다` : gravCharges(s) < 1 ? '아직 힘을 모으는 중입니다' : `내 병력 곁(빛 원 안, ${mech.maxDistance})의 적이 있는 자리를 누르세요`)
            : mech?.type === 'sundial' ? (dialCharges(s) < 1 ? '아직 모인 볕이 없습니다' : `해시계는 내 병력 곁(빛 원 안, ${mech.maxDistance})에만 세울 수 있습니다`)
            : mech?.type === 'lullaby' ? (songCharges(s) < 1 ? '아직 부를 자장가가 없습니다' : `자장가는 내 병력 곁(빛 원 안, ${mech.maxDistance})에만 부를 수 있습니다`)
            : mech?.type === 'vents' ? (ventCharges(s) < 1 ? '화구를 틀 힘이 없습니다. 4분의 1 넘게 찬 화구를 누르면 터집니다' : `화구는 내 병력 곁(빛 원 안, ${mech.maxDistance})에만 틀 수 있습니다. 갓 튼 화구는 4분의 1이 차야 터집니다`)
            : mech?.type === 'stars' ? (starCharges(s) < 1 ? '모아 둔 별이 없습니다. 별 칸이 차면 다시 띄우세요' : `별은 내 병력 곁(빛 원 안, ${mech.maxDistance})에만 띄울 수 있습니다`)
            : mech?.type === 'mirror' ? (mirrorCharges(s) < 1 ? '모아 둔 거울판이 없습니다. 거울판 칸이 차면 다시 세우세요' : `거울판은 내 병력 곁(빛 원 안, ${mech.maxDistance} 안)의 지나갈 수 있는 땅에만 세울 수 있습니다`)
            : mech?.type === 'garden' ? (seedCharges(s) < 1 ? '모아 둔 씨앗이 없습니다. 씨앗 칸이 차면 다시 심으세요' : '씨앗은 내 병력 곁(빛 원 안)의 지나갈 수 있는 땅에만 심을 수 있습니다')
            : mech?.type === 'avalanche' ? (snowCharges(s) < 1 ? '모아 둔 눈덩이가 없습니다. 눈덩이 칸이 차면 다시 굴리세요' : '눈덩이를 굴릴 내 병력이 없습니다. 병력을 먼저 내보내세요')
            : mech?.type === 'verdict' ? (verdictCharges(s) < 1 ? '모아 둔 판결이 없습니다. 판결 칸이 차면 다시 쓰세요'
              : `판결을 쓸 적을 눌러야 합니다 (내 병력 곁 ${mech.maxDistance} 안의 적, 시설 제외). 이미 판결이 기입된 적에게는 다시 쓸 수 없습니다`)
            : mech?.type === 'droneSwarm' ? '드론은 내 병력 곁(빛 원 안)의 지나갈 수 있는 땅에만 모을 수 있습니다 (이미 모여 있으면 흩어진 뒤에)'
            : mech?.type === 'fieldBuild' ? '포대 비계는 내 병력 곁(빛 원 안)의 땅에, 전투 공병이 있을 때만 세울 수 있습니다 (짓는 중인 비계가 있으면 다 지은 뒤에)'
            : '거대 병기의 사거리 안을 골라야 합니다');
        }}
        onSelectionChange={rerender}
        onSiegeHeld={() => setToast('공성 전개 중에는 움직이지 않습니다. [공성 해제]를 먼저 누르세요', 2400)}
        picking={rallyMode}
        attackMoving={attackMoving}
        onAttackMoveDone={() => setAttackMoving(false)}
        onPick={(pos) => {
          setRally(s, pos);
          setRallyMode(false);
          setToast('집결지를 정했습니다. 새로 나온 병력이 이곳으로 모입니다.');
        }}
      />

      <div className="bt-shade" aria-hidden />
      <WaveEdgeMarks loop={loop} forecast={forecast}
        safe={{ left: 24, right: 24, top: 120, bottom: 150, leftColumn: { width: 0, height: 0 } }} />

      <TopBar
        time={s.time}
        resources={s.resources}
        forecast={forecast}
        speed={loop.speed}
        onSpeed={(sp: GameSpeed) => loop.setSpeed(sp)}
        rates={{ alloy: alloyRate.total, ether: etherRate }}
        onIncome={() => setInfo((v) => (v?.kind === 'income' ? null : { kind: 'income' }))}
        onExit={() => { loop.setSpeed(0); setConfirming(true); }}
      />

      {/* 4.58: 기지 내구도와 목표를 한 판에 */}
      <div style={S.leftStack} data-hud>
        <div className="cut hud-panel hud-merge" style={S.merged}>
          <CommanderTag id={loadout.mainCommanderId} />
          <BaseStatus loop={loop} endless={endless} wavesCleared={endless ? countClearedWaves(s) : 0} difficulty={diff.label} />
          <ObjectiveTracker loop={loop} />
          {!result && <GoalRow loop={loop} onLook={onSeeGoal} onSend={onToGoal} />}
        </div>
        <ComboMeter loop={loop} />
        <AllyButton state={s} onToast={setToast} onChanged={rerender} />
      </div>

      {/* 4.58: 가운데 위 — 조준 안내·일시정지·처음 안내·무전을 한 줄기로 쌓는다 (전장 한가운데는 비운다) */}
      <div style={S.topCenter}>

      {aimingDefense ? (
        <div className="cut" style={S.aimBar}>
          <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
            <b style={{ color: 'var(--accent)' }}>{aimingDefense.name}</b>
            <span style={{ color: 'var(--ink-dim)', marginLeft: 10 }}>점선 구역 안을 누르면 그 자리에 짓습니다</span>
          </span>
          <button className="cbtn cut" style={{ minWidth: 96 }} onClick={() => setAimingSlot(null)}>건설 취소</button>
        </div>
      ) : aimingMechanic && mech.type === 'writ' ? (() => {
        /* 6.1 에딕트 명령문: 누구를 · 어떻게. 누르는 즉시 바뀌고, 3초 안에는 이어서 더 고칠 수 있다 (땅은 누르지 않는다) */
        const w = writOf(s), open = writOpen(s), st = writStack(s, mech, 'player'), doc = s.loadout.doctrineId, k = doc === 'ed_docBoth' ? 0.6 : 1, pc = (v: number) => `${Math.round(v * k * 100)}%`;
        const note = { shoot: `사거리 +${pc(mech.shoot)}`, guard: `피해 -${pc(mech.guard)}`, chase: `이동 +${pc(mech.chase)}`, near: '눈앞의 적', big: '체력 많은 적', hurt: '쓰러질 적' } as const;
        const pick = (r: ReturnType<typeof setWrit>) => { if (!r.ok && r.reason === 'charge') setToast(`명령문은 ${Math.ceil(writWait(s))}초 뒤에 바꿀 수 있습니다`); rerender(); };
        const btn = (key: keyof typeof note, label: string, on: boolean, act: () => void) => (
          <button key={key} className="cbtn cut" disabled={!open && !on} aria-pressed={on}
            style={{ minWidth: 0, minHeight: 48, flex: '1 1 0', padding: '4px 2px', display: 'grid', justifyItems: 'center', alignContent: 'center', gap: 1, opacity: open || on ? 1 : 0.45, boxShadow: on ? 'inset 0 0 0 2px var(--accent)' : undefined }} onClick={act}>
            <span style={{ fontSize: 14, fontWeight: 700, color: on ? 'var(--accent)' : undefined }}>{label}</span>
            <span className="tnum" style={{ fontSize: 12, color: 'var(--ink-dim)', whiteSpace: 'nowrap' }}>{note[key]}</span>
          </button>
        );
        return (
          <div className="cut" data-writ style={{ ...S.aimBar, flexDirection: 'column', alignItems: 'stretch', gap: 6, padding: '8px 8px 8px 14px', whiteSpace: 'normal' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <b style={{ color: 'var(--accent)' }}>{AIM_LABEL[w.aim]}을 {w.acts.map((a) => ACT_LABEL[a]).join(' · ')}</b>
              <span className="tnum" style={{ color: 'var(--ink-dim)', flex: 1 }}>{!open ? `${Math.ceil(writWait(s))}초 뒤에 바꿀 수 있습니다` : st.max > 0 ? `지켜서 쌓인 공격력 +${Math.round(st.now * 100)}% (바꾸면 다시 쌓입니다)` : '바꿀 때마다 공격이 빨라집니다'}</span>
              <button className="cbtn cut" style={{ minWidth: 80, minHeight: 48 }} onClick={() => setAimingSlot(null)}>닫기</button>
            </span>
            <span style={{ display: 'flex', gap: 14 }}>
              <span style={{ display: 'flex', gap: 6, flex: '1 1 0' }}>{WRIT_AIMS.map((a) => btn(a, AIM_LABEL[a], w.aim === a, () => pick(setWrit(s, { aim: a }))))}</span>
              <span style={{ display: 'flex', gap: 6, flex: '1 1 0' }}>{WRIT_ACTS.map((a) => btn(a, ACT_LABEL[a], w.acts.includes(a), () => pick(setWrit(s, { act: a }))))}</span>
            </span>
          </div>
        );
      })() : aimingMechanic && mech.type === 'tempo' ? (
        /* 5.32 토니카 악장 바꾸기: 알레그로 · 아다지오 · 포르티시모 중 하나를 누른다 (땅은 누르지 않는다) */
        <div className="cut" style={{ ...S.aimBar, flexDirection: 'column', alignItems: 'stretch', gap: 6, padding: '8px 8px 8px 14px', whiteSpace: 'normal' }}>
          <span style={{ minWidth: 0 }}>
            <b style={{ color: 'var(--accent)' }}>악장 바꾸기 · 지금 {MOVEMENT_LABEL[movementOf(s, 'player')]}</b>
            <span style={{ color: 'var(--ink-dim)', marginLeft: 10 }}>{s.loadout.doctrineId === 'tn_docAccent' ? '알레그로로 고정됩니다(점점 빠르게 교리). 포르티시모만 울릴 수 있습니다'
              : s.loadout.doctrineId === 'tn_docForte' ? '몰아칠 때는 알레그로, 버틸 때는 아다지오. 포르티시모는 적을 쓰러뜨려 채우면 자동으로 울립니다' : '몰아칠 때는 알레그로, 버틸 때는 아다지오. 포르티시모는 막대가 다 차야 울립니다'}</span>
          </span>
          <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'stretch' }}>
            {(['allegro', 'adagio', 'fortissimo'] as const).map((k) => {
              const cur = movementOf(s, 'player');
              const can = k === 'fortissimo' ? fortissimoReady(s, 'player') : s.mechanic.charge >= 1 && cur !== k && !(k === 'adagio' && s.loadout.doctrineId === 'tn_docAccent'); // 「점점 빠르게」 교리: 알레그로 고정
              const note = k === 'allegro' ? `공격 속도 +${Math.round(mech.allegro.attackSpeed * 100)}% · 받는 피해 +${Math.round(mech.allegro.taken * 100)}%`
                : k === 'adagio' ? (s.loadout.doctrineId === 'tn_docAccent' ? '점점 빠르게 교리: 쓸 수 없음' : `받는 피해 -${Math.round(mech.adagio.taken * 100)}% · 느려짐 · 회복`)
                : fortissimoReady(s, 'player') ? `${mech.fortissimo.beats}박 동안 곁의 적에게 피해` : `충전 ${Math.floor((s.mechanic.tempoFf ?? 0) * 100)}%`;
              return (
                <button key={k} className="cbtn cut" disabled={!can} aria-pressed={cur === k}
                  style={{ minWidth: 112, minHeight: 48, flex: '1 1 0', display: 'grid', justifyItems: 'center', alignContent: 'center', gap: 1, opacity: can ? 1 : 0.45,
                    boxShadow: cur === k ? 'inset 0 0 0 2px var(--accent)' : undefined }}
                  onClick={() => {
                    const ok = (k === 'fortissimo' ? playFortissimo(s, 'player') : switchMovement(s, k, 'player')).ok;
                    setAimingSlot(null);
                    if (!ok) setToast('지금은 고를 수 없습니다');
                  }}>
                  <span style={{ fontSize: 14, fontWeight: 700, color: cur === k ? 'var(--accent)' : undefined }}>{k === 'fortissimo' ? '포르티시모' : MOVEMENT_LABEL[k]}</span>
                  <span className="tnum" style={{ fontSize: 12, color: 'var(--ink-dim)' }}>{note}</span>
                </button>
              );
            })}
            <button className="cbtn cut" style={{ minWidth: 96, minHeight: 48 }} onClick={() => setAimingSlot(null)}>취소</button>
          </span>
        </div>
      ) : aimingMechanic && mech.type === 'orbitalShip' ? (
        /* 4.71 트와일라잇: 지원 고르기 + 무엇을 누르면 되는지 */
        <div className="cut" style={{ ...S.aimBar, flexDirection: 'column', alignItems: 'stretch', gap: 6, padding: '8px 8px 8px 14px', whiteSpace: 'normal' }}>
          <span style={{ minWidth: 0 }}>
            <b style={{ color: 'var(--accent)' }}>트와일라잇 · {SHIP_LABEL[shipPickOf(s)]}</b>
            <span style={{ color: 'var(--ink-dim)', marginLeft: 10 }}>
              {shipPickOf(s) === 'barrage' ? `포탄 ${mech.barrage.shells}발이 떨어질 곳을 누르세요 (어디든). ${mech.barrage.delay}초 뒤 붉은 원 안에 떨어집니다`
                : shipPickOf(s) === 'supply' ? `보급 상자를 내릴 곳을 누르세요 (아군 곁만). 원 안의 내 병력이 회복하고 자재 ${mech.supply.alloy}·에테르 ${josa(String(mech.supply.ether), '을/를')} 받습니다`
                : `방어막을 씌울 곳을 누르세요 (아군 곁만). ${mech.shield.duration}초 동안 적의 탄을 막고 적을 밀어냅니다`}
            </span>
          </span>
          <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'stretch' }}>
            {SHIP_ACTIONS.map((k) => {
              const cost = mech[k].cost, can = (shipOf(s)?.power ?? 0) >= cost, on = shipPickOf(s) === k;
              return (
                <button key={k} className="cbtn cut" disabled={!can} aria-pressed={on}
                  style={{ minWidth: 112, minHeight: 48, flex: '1 1 0', display: 'grid', justifyItems: 'center', alignContent: 'center', gap: 1, opacity: can ? 1 : 0.45,
                    boxShadow: on ? 'inset 0 0 0 2px var(--accent)' : undefined }}
                  onClick={() => { setShipPick(s, k); rerender(); }}>
                  <span style={{ fontSize: 14, fontWeight: 700, color: on ? 'var(--accent)' : undefined }}>{SHIP_LABEL[k]}</span>
                  <span className="tnum" style={{ fontSize: 12, color: 'var(--ink-dim)' }}>동력 {cost}</span>
                </button>
              );
            })}
            <button className="cbtn cut" style={{ minWidth: 96, minHeight: 48 }} onClick={() => setAimingSlot(null)}>취소</button>
          </span>
        </div>
      ) : aimingMechanic ? (
        <div className="cut" style={S.aimBar}>
          <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
            <b style={{ color: 'var(--accent)' }}>{mech.name}</b>
            <span style={{ color: 'var(--ink-dim)', marginLeft: 10 }}>
              {doctrineText(s)?.aim ? doctrineText(s)!.aim
                : mech.type === 'dropBeacon' ? '강하 부대가 떨어질 곳을 누르세요 (아군 근처만)'
                : mech.type === 'biomass' ? '변이시킬 생체 병력이 모인 곳을 누르세요'
                : mech.type === 'phaseGate' ? '전선 관문을 세울 곳을 누르세요 (아군 근처만). 기지 앞 관문과 이어집니다'
                : mech.type === 'reassemble' ? '다시 세울 잔해가 모인 곳을 누르세요 (주황 표시)'
                : mech.type === 'solarLens' ? '빛을 비출 곳을 누르세요 (아군 근처만). 원 안의 내 병력이 강해집니다'
                : mech.type === 'magnet' ? '자석을 내릴 곳을 누르세요. 노란 테의 쇳덩이로 고철 포탑·벽을 세우고, 주변의 적 중장갑을 끌어옵니다'
                : mech.type === 'eclipse' ? '어둠을 드리울 곳을 누르세요 (아군 근처만). 안의 적은 사거리가 짧아지고 내 병력은 숨습니다'
                : mech.type === 'blizzard' ? `눈보라를 부를 곳을 누르세요 (아군 근처만). 안의 적은 느려지고, ${s.loadout.doctrineId === 'bor_docAvalanche' ? '내 병력을 따라다니며 맞붙은 적을 덮습니다' : s.loadout.doctrineId === 'bor_docWinter' ? '공격도 굼떠집니다' : '끝날 때 남은 적은 얼어붙습니다'}`
                : mech.type === 'frostSanctum' ? '성소를 세울 곳을 누르세요 (아군 근처만). 안의 내 병력은 덜 다치고 회복합니다'
                : mech.type === 'tideSpring' ? '샘을 터뜨릴 곳을 누르세요 (아군 근처만). 안의 내 병력은 빨라지고, 적은 물보라에 밀려납니다'
                : mech.type === 'furnace' ? '용광로를 세울 곳을 누르세요 (아군 근처만). 주변 내 병력은 화상을 더 쌓고, 적은 열기에 달아오릅니다'
                : mech.type === 'phaseDash' ? (mech.chill ? `${josa(heroDefOf(s)?.callName ?? '케일', '이/가')} 내달릴 곳을 누르세요. 길 위의 적이 꿰뚫리고 잠깐 얼어붙습니다. 멀면 걸어가서 내달립니다` : '이온이 건너뛸 곳을 누르세요. 길 위의 적이 베이고 잠깐 묶입니다. 멀면 걸어가서 건너뜁니다')
                : mech.type === 'descent' ? '내려앉을 곳을 누르세요 (엑스마키나 곁의 빛 원 안). 주변의 적은 멈추고 아군은 회복합니다'
                : mech.type === 'soulHarvest' ? (s.loadout.doctrineId === 'cha_docBone' ? '넋을 쏟을 적 무리를 누르세요 (카론 곁만). 거둔 넋이 모두 넋 탄환이 되어 날아가고, 카론은 작아집니다' : `바칠 병력이 있는 곳을 누르세요 (카론 곁만). 체력이 적은 것부터 ${mech.maxUnits}기가 넋이 되어 카론을 채우고 적에게 날아갑니다`)
                : mech.type === 'hostTakeover' ? '빼앗을 적이 모인 곳을 누르세요 (아군 근처만). 큰 적부터 잠시 내 병력이 됩니다'
                : mech.type === 'iceHunt' ? '얼음판을 깔 곳을 누르세요 (아군 근처만). 위의 내 병력은 빨라지고 적은 느려집니다'
                : mech.type === 'rewind' ? '되감을 곳을 누르세요. 그 안의 병력이 몇 초 전 자리·체력으로 돌아갑니다 (하늘색 점)'
                : mech.type === 'spawnNest' ? '둥지를 심을 곳을 누르세요 (아군 근처만). 점막 위의 내 병력이 빨라지고 회복합니다'
                : mech.type === 'echoClone' ? '분신을 불러낼 내 병력이 모인 곳을 누르세요'
                : mech.type === 'burrowNet' ? '굴 입구를 팔 곳을 누르세요 (내 병력 곁만). 입구가 둘 이상이면 병력이 땅속으로 오갑니다'
                : mech.type === 'ambushMark' ? '매복할 구역을 누르세요 (내 병력 곁만). 안의 내 병력이 땅속에 숨어 첫 공격이 강해집니다'
                : mech.type === 'axeThrow' ? '도끼를 꽂을 곳을 누르세요 (시구르 곁의 빛 원 안). 적 무리 너머에 꽂으면 돌아올 때 많이 벱니다'
                : mech.type === 'bulkhead' ? '벽을 세울 곳을 누르세요 (마르타 곁의 빛 원 안). 벽은 적이 있는 쪽을 막습니다'
                : mech.type === 'echoStake' ? `말뚝을 박을 곳을 누르세요 (내 병력 곁만, 최대 ${mech.maxStakes}개). 주변의 적은 더 큰 피해를 받고 숨지 못합니다`
                : mech.type === 'riftTrap' ? (s.mechanic.riftExitMode
                  ? `출구를 놓을 곳을 누르세요. 삼킨 적이 여기로 굴러 나와 ${mech.daze}초 어지럽습니다. 옮기면 ${mech.lock}초 잠깁니다`
                  : `덫을 놓을 곳을 누르세요 (내 병력 곁만, 최대 ${mech.maxTraps}개). 적이 지나갈 길목이 좋습니다`)
                : mech.type === 'wailingBell' ? `종을 세울 곳을 누르세요 (내 병력 곁만, 최대 ${mech.maxBells}개). 세운 종을 누르면 울려 주변의 적이 달아납니다`
                : mech.type === 'tentacle' ? '촉수를 솟게 할 곳을 누르세요 (내 병력 곁만). 곁의 가장 큰 적을 감아 묶습니다'
                : mech.type === 'railway' ? (s.mechanic.railFrom
                  ? `선로가 끝날 곳을 누르세요 (${Math.round(mech.maxLength)}까지, 더 멀면 잘림). 무장 열차가 그 사이를 오갑니다`
                  : '선로가 시작될 곳을 누르세요 (내 병력 곁만). 끌어서 두 점을 한 번에 고를 수도 있습니다')
                : mech.type === 'forge' ? (fxDoctrine(s) === 'army' ? `내 병력 가운데 아무나 누르면 군 전체가 한 단계 벼려집니다 (별 조각 ${Math.floor(shardsOf(s))})` : `벼릴 내 병력을 누르세요 (별 조각 ${Math.floor(shardsOf(s))}). ${fxDoctrine(s) === 'last' ? '바로 벼려집니다' : '2초 동안 벼려집니다'}`)
                : mech.type === 'shed' ? `허물을 벗길 곳을 누르세요 (남은 탈피 ${shedCharges(s)}, 지도 위 허물 ${liveHusks(s).length}). 빛 원 안의 체력 절반 아래 내 병력이 체력 ${Math.round(mech.healTo * 100)}%로 일어서고, 그 자리에 적을 끄는 허물이 남습니다`
                : mech.type === 'deadeye' ? (s.mechanic.deadeye?.aim ? '겨누는 중…' : deadeyeOpen(s) ? `한 발 더! 다음 적을 누르세요 (남은 총알 ${s.mechanic.deadeye!.left}, ${Math.max(0, s.mechanic.deadeye!.openUntil - s.time).toFixed(1)}초)` : '쏠 적을 누르세요. 과녁 표시가 뜬 적은 한 발에 쓰러지고, 쓰러뜨리면 이어서 쏠 수 있습니다')
                : mech.type === 'sporeFlock' ? '홀씨 떼를 보낼 곳을 누르세요. 적 위에서 꽃가루를 모으고, 아군에게 부르면 나눠 줍니다'
                : mech.type === 'boltRod' ? '피뢰침을 세울 땅을 누르세요. 원 안에서 튄 번개를 모아 벼락을 부릅니다'
                : mech.type === 'placeSwap' ? '자리를 바꿀 아군을 누르세요. 모스가 그 자리에 서며 주변의 적을 기절시킵니다'
                : mech.type === 'study' ? '익힐 적을 누르세요. 그 종류에게 더 강해지고, 둘레의 같은 종류가 잠깐 멈칫합니다'
                : mech.type === 'pour' ? '합칠 잔이나 물동이를 누르세요. 큰 몸을 누르면 나뉩니다'
                : mech.type === 'wear' ? '갑옷을 입힐 아군을 누르세요. 이미 입은 병력을 누르면 갑옷이 내립니다'
                : mech.type === 'coldRoom' ? `병력을 깨울 곳을 누르세요 (아군 주변). 잠든 ${coldOf(s).beds.length}기가 한꺼번에 깨어납니다`
                : mech.type === 'mimic' ? `「${heardName(lastHeard(s))}」을 따라 할 곳을 누르세요 (세기 ${Math.round(mimicPower(s, mech, 'player') * 100)}%). 에테르는 들지 않습니다`
                : mech.type === 'phalanx' ? '밀고 나갈 쪽을 누르세요. 가까운 병력이 줄지어 서서 그쪽으로 적을 밀어냅니다'
                : mech.type === 'windCall' ? '바람을 보낼 쪽을 누르세요. 가장 가까운 내 병력에게서 그쪽으로 바람길이 열립니다'
                : mech.type === 'aurora' ? `내 병력과 적 사이를 누르세요. 장막이 자동으로 적 쪽을 가로막습니다 (오로라 ${auroraCharges(s)}개)`
                : mech.type === 'pilgrimage' ? `걸어갈 곳을 누르세요. 가장 가까운 무리가 싸우지 않고 그곳까지 걸어갑니다 (이정표 ${wayCharges(s)}개)`
                : mech.type === 'medals' ? `진급시킬 내 병사를 누르세요. 다친 병사는 체력도 회복합니다 (훈장 ${medalCount(s)}개)`
                : mech.type === 'gravity' ? (heldOf(s) ? '떨어뜨릴 곳을 누르세요. 다른 적 무리 위라면 양쪽 모두 피해를 받습니다' : `띄울 적 무리를 누르세요. 많이 띄울수록 무겁게 떨어집니다 (남은 횟수 ${gravCharges(s)})`)
                : mech.type === 'sundial' ? (dialOf(s) ? `해시계 안을 누르면 볕이 그쪽에 멈추고, 밖을 누르면 해시계를 옮깁니다 (남은 볕 ${dialCharges(s)})` : `해시계를 세울 땅을 누르세요. 볕이 시곗바늘처럼 돌며 적을 태웁니다 (남은 볕 ${dialCharges(s)})`)
                : mech.type === 'lullaby' ? `적이 모인 땅을 누르세요. 자장가 안에 1초 머문 적이 잠듭니다 (남은 자장가 ${songCharges(s)})`
                : mech.type === 'vents' ? `빈 땅을 누르면 화구가 트이고(남은 힘 ${ventCharges(s)}), 튼 화구를 누르면 터집니다${ventsOf(s).length ? ` (압력 ${ventsOf(s).map((v) => `${Math.floor(v.p * 100)}%`).join(', ')})` : ''}`
                : mech.type === 'stars' ? `별을 띄울 곳을 누르세요 (내 병력 곁, 남은 별 ${starCharges(s)}, 뜬 별 ${starsOf(s).length}/${maxStars(s, mech, 'player')}). 싸움터를 세 별로 감싸면 별자리가 이어집니다`
                : mech.type === 'mirror' ? `거울판을 세울 곳을 누르세요 (내 병력 곁, 남은 ${mirrorCharges(s)}). 적 궁수·포병 쪽 아군 바로 앞이 좋습니다`
                : mech.type === 'garden' ? `씨앗을 심을 곳을 누르세요 (내 병력 곁만, 남은 씨앗 ${seedCharges(s)}, 식물 ${plantsOf(s, 'player', false).length}/${mech.maxPlants}). 아군 전열 바로 뒤에 심으면 싹이 회복시키고, 덤불이 적을 붙잡고, 나무가 열매를 던집니다`
                : mech.type === 'avalanche' ? `눈덩이를 굴릴 쪽을 누르세요 (남은 눈덩이 ${snowCharges(s)}${s.mechanic.snowSplit ? ', 경보: 셋으로 갈라짐' : ''}). 그쪽에 가장 가까운 내 병력 앞에서 ${Math.round(gdReach(s, 'player', mech.reach))}까지 굴러가며 커집니다. 적이 몰린 길로 굴리세요`
                : mech.type === 'verdict' ? `판결을 쓸 적을 누르세요 (내 병력 곁만, 남은 판결 ${verdictCharges(s)}). ${mech.duration}초 뒤 최대 체력의 ${Math.round(mech.pct * 100)}%를 잃습니다. 체력 많은 적에게 쓰세요`
                : mech.type === 'droneSwarm' ? `드론을 모을 곳을 누르세요 (내 병력 곁만). ${mech.duration}초 동안 드론 떼 구조체가 그곳에서 싸웁니다`
                : mech.type === 'fieldBuild' ? '포대를 지을 곳을 누르세요 (내 병력 곁만). 가까운 공병이 걸어가 짓습니다'
                : '포탄을 떨어뜨릴 곳을 누르세요 (사거리 안만)'}
            </span>
          </span>
          {mech.type === 'forge' && (() => {
            // 5.33 알아서 고르기: 단계가 가장 높은 병력, 없으면 가장 비싼 병력 (버튼을 길게 눌러도 같다)
            const u = autoForgeTarget(s, 'player');
            const cost = u ? forgeCostOf(s, 'player', mech, u) : 0;
            const can = !!u && shardsOf(s) + 1e-9 >= cost;
            return (
              <button className="cbtn cut" style={{ minWidth: 112, opacity: can ? 1 : 0.5 }} disabled={!can}
                onClick={() => { const r = autoForge(s, 'player'); setAimingSlot(null); setToast(r.ok ? `${josa(unitById.get(u!.defId)?.name ?? '병력', '을/를')} 벼립니다 (${(u!.forgeTier ?? 0) + 1}단계)` : '지금은 벼릴 수 없습니다'); }}>
                알아서 고르기{u ? ` (${cost})` : ''}
              </button>
            );
          })()}
          {mech.type === 'riftTrap' && (s.mechanic.riftExitMode ? s.mechanic.charge >= 1 : true) && (
            <button className="cbtn cut" style={{ minWidth: 112 }} onClick={() => { s.mechanic.riftExitMode = !s.mechanic.riftExitMode; rerender(); }}>{s.mechanic.riftExitMode ? '덫 놓기로' : '출구 옮기기'}</button>
          )}
          {mech.type === 'dropBeacon' && s.mechanic.beacon && (
            <button className="cbtn cut" style={{ minWidth: 120 }} onClick={() => { clearBeacon(s); setAimingSlot(null); setToast('강하 부대가 다시 기지에서 나옵니다'); }}>기지로 되돌리기</button>
          )}
          <button className="cbtn cut" style={{ minWidth: 96, flex: 'none', whiteSpace: 'nowrap' }} onClick={() => setAimingSlot(null)}>조준 취소</button>
        </div>
      ) : aimingSlot === ULT_SLOT && ultDefOf(s, 'player') ? (
        /* 4.69.1: 위치를 고르는 궁극기 — 무엇을 하면 되는지 위쪽에 띄운다 */
        <div className="cut" style={{ ...S.aimBar, boxShadow: 'inset 0 0 0 1.5px #ffd166' }}>
          <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
            <b style={{ color: '#ffd166' }}>궁극기 · {ultDefOf(s, 'player')!.name}</b>
            <span style={{ color: 'var(--ink-dim)', marginLeft: 10 }}>
              {ultDefOf(s, 'player')!.special?.kind === 'abyssShot' ? '쏠 쪽을 누른 채 맞추고 손을 떼세요. 3초 동안 겨눈 뒤 쏩니다' : ultDefOf(s, 'player')!.special?.kind === 'runawayTrain' ? '터뜨릴 곳을 누르면 기지 쪽에서 달려옵니다. 끌면 끈 곳에서 그 방향으로 달립니다' : ultDefOf(s, 'player')!.special?.kind === 'verdictReading' ? '판결문을 읽을 곳을 맞추고 손을 떼세요. 원 안의 적이 모두 판결을 받습니다' : ultDefOf(s, 'player')!.targeting.type === 'line' ? '시작점을 누르고 쓸 쪽으로 끈 뒤 손을 떼세요' : '지도에서 쓸 곳을 누른 채 맞추고 손을 떼세요'}
            </span>
          </span>
          <button className="cbtn cut" style={{ minWidth: 96, flex: 'none', whiteSpace: 'nowrap' }} onClick={() => setAimingSlot(null)}>조준 취소</button>
        </div>
      ) : (aimingSkill || rallyMode || attackMoving) ? (
        <div className="cut" style={S.aimBar}>
          {attackMoving && !aimingSkill && !rallyMode ? (
            <>
              <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {loadTapAttack() ? <b style={{ color: '#7be08a' }}>이동</b> : <b style={{ color: '#ff7a6a' }}>공격 이동</b>}
                <span style={{ color: 'var(--ink-dim)', marginLeft: 10 }}>{loadTapAttack() ? '지도를 누르면 적을 무시하고 그곳으로 갑니다' : '지도를 누르면 가는 길의 적과 싸우며 그곳으로 갑니다'}</span>
              </span>
              <button className="cbtn cut" style={{ minWidth: 72 }} onClick={() => setAttackMoving(false)}>취소</button>
            </>
          ) : aimingSkill ? (
            <>
              <span style={{ color: 'var(--accent)' }}><SkillIcon id={aimingSkill.id} glyph={aimingSkill.glyph} size={26} /></span>
              <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                <b>{aimingSkill.name}</b>
                <span style={{ color: 'var(--ink-dim)', marginLeft: 10 }}>
                  {aimingSkill.fromHero ? '쏠 쪽을 누른 채 맞추고 손을 떼세요' : aimingSkill.targeting.type === 'line' ? '시작점을 누르고 쏠 쪽으로 끈 뒤 손을 떼세요' : '지도를 누른 채 위치를 맞추고 손을 떼세요'}
                </span>
              </span>
              <button className="cbtn cut" style={{ minWidth: 96, flex: 'none', whiteSpace: 'nowrap' }} onClick={() => setAimingSlot(null)}>조준 취소</button>
            </>
          ) : (
            <>
              <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                <b>집결지</b>
                <span style={{ color: 'var(--ink-dim)', marginLeft: 10 }}>지도를 누르면 새 병력이 그곳으로 모입니다</span>
              </span>
              {s.rally && <button className="cbtn cut" style={{ minWidth: 96 }} onClick={() => { setRally(s, null); setRallyMode(false); setToast('집결지를 풀었습니다. 새 병력은 기지 앞에서 기다립니다.'); }}>기지 앞으로</button>}
              <button className="cbtn cut" style={{ minWidth: 72 }} onClick={() => setRallyMode(false)}>취소</button>
            </>
          )}
        </div>
      ) : loop.speed === 0 && !result && !confirming && !info && (
        <div className="cut" style={S.paused}>
          <span style={{ pointerEvents: 'none' }}>일시정지 중. 멈춘 채로 명령과 스킬을 쓸 수 있습니다.</span>
          <button className="cbtn cut" style={S.infoBtn} onClick={() => setShowInfo(true)}>정보</button>
        </div>
      )}
        {mechCoach.visible && mechCoach.hint && !info && aimingSlot === null && <MechanicCoach title={mechCoach.hint.title} text={mechCoach.hint.text} now={mechCoach.hint.now} onClose={mechCoach.close} />}
        {/* 4.69.1: 알림(병력 가득 등)은 가운데가 아니라 위쪽 안내 줄에 작게 */}
        {toast && <div className="cut" style={S.toast} role="alert">{endDot(toast.text)}</div>}
        {!result && <BaseAlarm state={s} ctx={loop.ctx} onLook={(p) => { loop.setCamera({ ...loop.camera, x: p.x, y: p.y }); rerender(); }} onDefend={onDefendBase} />}
        {!result && <StrikeAlarm state={s} onLook={(p) => { loop.setCamera({ ...loop.camera, x: p.x, y: p.y }); rerender(); }} onDodge={onDodge} />}
        {/* 5.129: 다른 안내 상자 뒤에 겹쳐 가려지던 것을 같은 줄에 차례로 세운다 */}
        {!coach && !result && <EtherHint state={s} ctx={loop.ctx} onLook={(p) => { loop.setCamera({ ...loop.camera, x: p.x, y: p.y }); rerender(); }} />}
        {slowHint && !result && (
          <button className="cbtn cut" style={S.slow} data-hud="self" onClick={() => setSlowHint(false)}>
            이 기기에서는 3D 화면이 버거워 보입니다. 끊김이 심하면 설정의 그래픽 품질에서 「절전」을 고르세요. (눌러서 닫기)
          </button>
        )}
        <RadioFeed state={s} />
      </div>

      {/* 4.58: 미니맵은 오른쪽 위(배속 버튼 아래)로. 아래 띠를 낮추고 전장을 넓게 쓴다 */}
      <div style={S.mini} data-hud>
        <Minimap loop={loop} forecast={forecast} objectivePointId={objective?.pointId ?? null} />
      </div>

      {/* 4.58: 아래 띠 하나 — 왼쪽 지휘 패드 / 가운데 윗줄(건설·장치·스킬) + 아랫줄(생산) / 오른쪽 둥근 궁극기 */}
      <div className="hud-dock" style={S.dock}>
        {/* 4.4: 설명 카드가 열려 있으면 안내 상자는 잠시 숨긴다 (단계 진행은 그대로). 4.58: 조준 중에도 숨긴다 */}
        {/* 6.0.1: 위쪽 가운데에 두면 안내가 누르라는 중계탑 A 를 덮는다 → 비어 있는 오른쪽 아래 */}
        {coach && !result && <div style={{ display: info || aimingSlot !== null || rallyMode ? 'none' : 'contents' }}><TutorialCoach loop={loop} onClose={() => setCoach(false)} /></div>}
        <div style={S.padWrap} data-hud>
          <SquadPad units={playerUnits} army={armyCount(s)} cap={armyCap(s)} selected={sel} rallyMode={rallyMode} rallySet={!!s.rally}
            attackMoving={attackMoving} onAttackMove={onAttackMove}
            upgradesOpen={showUpgrades} upgradeReady={upgradeReady(s)} research={s.upgradeResearch ? 1 - s.upgradeResearch.timeLeft / s.upgradeResearch.total : null}
            onGroup={onGroup} onRetreat={onRetreat} onRally={onRally} onUpgrades={() => { setShowBuild(false); setShowUpgrades((v) => !v); }}
            onInfo={(key) => setInfo({ kind: 'pad', key })} />
        </div>
        <div style={S.mainCol}>
          <div style={S.row1}>
            <div style={S.actions}>
              <BuildButton state={s} open={showBuild} aimingId={aimingDefenseId} onToast={setToast}
                onToggle={() => { setShowUpgrades(false); if (aimingDefenseId) setAimingSlot(null); setShowBuild((v) => !v); }}
                onPick={(i) => { setShowBuild(false); setRallyMode(false); setAimingSlot(defenseSlot(i)); }} />
              <MechanicButton state={s} ctx={loop.ctx} selected={sel} aiming={aimingSlot === MECHANIC_SLOT} hint={!!mechCoach.hint?.now}
                onAim={() => { setRallyMode(false); setAimingSlot((cur) => (cur === MECHANIC_SLOT ? null : MECHANIC_SLOT)); }}
                onToggleSiege={() => { toggleSiege(s, sel); rerender(); }}
                onToast={setToast}
                onInfo={() => { setAimingSlot((cur) => (cur === MECHANIC_SLOT ? null : cur)); setInfo((v) => (v?.kind === 'mechanic' ? null : { kind: 'mechanic' })); }} />
            </div>
            <div style={S.skillSide}>
              <ProductionQueue state={s} onCancel={(i) => { cancelProduction(s, i); rerender(); }} />
              <SkillBar
                skills={s.skills}
                ether={s.resources.ether}
                skillCost={(i) => skillEtherCost(s, i)}
                aimingSlot={aimingSlot}
                onSkill={onSkill}
                autoSkills={s.auto.skillSet}
                onAutoAll={toggleAutoSkillAll}
                onSkillInfo={(slot) => { setAimingSlot(null); setInfo({ kind: 'skill', slot }); }}
              />
            </div>
          </div>
          {/* 4.58: 영웅형 사령관 버튼은 아랫줄 왼쪽 (영웅형은 생산 병종이 적어 자리가 남는다) */}
          <div style={S.row2}>
              <HeroButton state={s} ctx={loop.ctx} onToast={setToast} onInfo={() => setInfo((v) => (v?.kind === 'hero' ? null : { kind: 'hero' }))} onRecall={rerender} onFocus={(uid) => {
                const h = s.units.find((u) => u.uid === uid);
                if (!h) return;
                sel.clear(); sel.add(uid);
                loop.setCamera({ ...loop.camera, x: h.pos.x, y: h.pos.y });
                rerender();
              }} />
            <CommandDock
            state={s}
            onInfo={(id) => setInfo({ kind: 'unit', id })}
            onAutoAll={toggleAutoAll}
            onProduce={produce}
          />
          </div>
        </div>
        <div style={S.ultWrap} data-hud>
          <UltButton state={s} aiming={aimingSlot === ULT_SLOT} onToast={setToast}
            onInfo={() => { setAimingSlot((cur) => (cur === ULT_SLOT ? null : cur)); setInfo((v) => (v?.kind === 'ult' ? null : { kind: 'ult' })); }}
            onUse={() => {
              setRallyMode(false); setInfo(null);
              const u = ultDefOf(s, 'player');
              if (u && (u.atHero || u.targeting.type === 'global')) { castUlt(s, loop.ctx, 'player', { x: 0, y: 0 }); rerender(); return; }
              setAimingSlot((cur) => (cur === ULT_SLOT ? null : ULT_SLOT));
            }} />
        </div>
      </div>

      {infoTarget && (
        <InfoCard target={infoTarget} skillIdAt={(i) => s.skills[i]?.skillId} onClose={() => setInfo(null)}
          onToggleAuto={() => {
            // 스위치를 누르면 바로 닫고, 바뀐 결과는 짧은 안내로 알려 준다
            if (infoTarget.kind === 'skill') {
              toggleAutoSkill(infoTarget.slot);
              const id = s.skills[infoTarget.slot]?.skillId ?? '';
              setToast(`${skillById.get(id)?.name}: 자동 사용 ${s.auto.skillSet.includes(id) ? '켬' : '끔'}`);
            } else if (infoTarget.kind === 'unit') {
              toggleAutoProduce(infoTarget.id);
              const n = s.auto.produceSet.length;
              setToast(`${unitById.get(infoTarget.id)?.name}: 자동 생산 ${s.auto.produceSet.includes(infoTarget.id) ? `켬${n > 1 ? ` (${n}종 번갈아)` : ''}` : '끔'}`);
            } else if (infoTarget.kind === 'mechanic') {
              toggleAutoMechanic();
              setToast(`${mechanicOf(s)?.name ?? '고유 장치'}: 자동 사용 ${s.auto.mechanic ? '켬' : '끔'}`);
            }
            setInfo(null);
          }} />
      )}

      {showUpgrades && (
        <UpgradePanel state={s} onClose={() => setShowUpgrades(false)}
          onAuto={() => { s.auto.upgrade = !s.auto.upgrade; saveAuto(); setToast(`자동 업그레이드 ${s.auto.upgrade ? '켬: 연구가 비면 덜 올린 것부터 알아서 삽니다 (자재 150은 남김)' : '끔'}`); rerender(); }} onCancel={(i) => { cancelUpgrade(s, i); rerender(); }}
          onBuy={(id) => {
            const r = commandUpgrade(s, id);
            if (!r.ok) setToast({ busy: '예약이 가득 찼습니다 (최대 3개)', max: '최대 단계까지 이미 연구·예약했습니다', alloy: '자재가 부족합니다', ether: '에테르가 부족합니다' }[r.reason]);
            else if (r.queued) setToast('예약했습니다. 지금 연구가 끝나면 이어서 시작합니다.');
            rerender();
          }} />
      )}

      {confirming && !result && (
        <ConfirmExit summary={makeSummary('retreat')}
          onCancel={() => { setConfirming(false); loop.setSpeed(defaultSpeed); }}
          onConfirm={() => {
            setConfirming(false);
            finish('retreat'); // 일반 미션도 진행한 만큼 보상
          }}
          onReport={() => setReporting(true)} />
      )}
      {showInfo && loop.speed === 0 && (
        <BattleInfo state={s} mission={mission} loadout={loadout} abyss={abyss}
          commanderLevel={unlockAll ? 99 : commanderLevel} allyLevel={unlockAll ? 99 : allyLevel} onClose={() => setShowInfo(false)} />
      )}
      {reporting && (
        <BugReportModal onClose={() => setReporting(false)}
          make={(note) => makeBugReport(
            { missionId: mission.id, loadout, level: commanderLevel, allyLevel, unlockAll, speed: defaultSpeed, difficulty, research, daily, random, randomCmdr, marked, weekly, mastery },
            loop.state, history.current[0] ?? null, loop.fault ? `${note}\n[자동 기록된 오류]\n${loop.fault}` : note,
          )} />
      )}
      {loop.fault && !reporting && !result && (
        <div style={S.faultBack}>
          <div className="cut" style={S.fault} role="alertdialog" aria-label="전투가 멈췄습니다">
            <b style={{ fontSize: 20, color: 'var(--threat)' }}>전투 계산 중 문제가 생겨 멈췄습니다</b>
            <p style={{ margin: 0, lineHeight: 1.5 }}>진행 상황은 그대로 남아 있습니다. [문제 신고 코드 만들기]로 코드를 보내 주시면 이 순간을 그대로 되살려 고칠 수 있습니다.</p>
            <code style={{ fontSize: 12, color: 'var(--ink-dim)', maxHeight: 60, overflow: 'hidden' }}>{loop.fault.split('\n')[0]}</code>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button className="cbtn cut" style={{ minHeight: 52, minWidth: 150 }} onClick={() => setReporting(true)}>문제 신고 코드 만들기</button>
              <button className="cbtn cut" style={{ minHeight: 52, minWidth: 120 }} onClick={() => loop.clearFault()}>계속 시도</button>
              <button className="cbtn cut" style={{ minHeight: 52, minWidth: 120, boxShadow: 'inset 0 0 0 2px var(--threat)' }} onClick={() => finish('retreat')}>작전 종료</button>
            </div>
          </div>
        </div>
      )}
      {result && <ResultScreen summary={result.summary} suggest={result.suggest} levelUps={result.levelUps} mastery={result.mastery} onRetry={expedition || abyss || frontier ? undefined : onRetry} onRegroup={onRegroup} onNext={result.summary.outcome === 'victory' ? onNext : undefined} onDone={onExit}
        abyss={result.abyss ? { ...result.abyss, onContinue: onAbyssContinue, onEnd: onAbyssEnd } : undefined}
        frontier={result.frontier ? { ...result.frontier, onBack: onFrontierBack } : undefined}
        onEnding={!endless && (mission.id === ENDING_MISSION || mission.id === PHASE2_ENDING_MISSION || mission.id === PHASE3_ENDING_MISSION || mission.id === PHASE4_ENDING_MISSION) && result.summary.outcome === 'victory' ? () => setEnding(true) : undefined} ctx={{
        missionName: mission.name, kicker: endless ? '상시 작전' : abyss ? `심연 등반 ${abyss.floor}층` : frontier ? (frontier.nodeId === BOSS_ID ? '개척 지도 거점' : '개척 지도') : missionKicker(mission),
        commander: { id: loadout.mainCommanderId, name: commanderById.get(loadout.mainCommanderId)?.name ?? '', color: themeColor },
      }} />}

      {ending && <EndingScreen commanderId={loadout.mainCommanderId} phase={mission.id === PHASE4_ENDING_MISSION ? 4 : mission.id === PHASE3_ENDING_MISSION ? 3 : mission.id === PHASE2_ENDING_MISSION ? 2 : 1} onClose={() => setEnding(false)} />}
      <UltCutIn state={s} />
    </div>
  );
}

/** 4.72 지금 지휘하는 사령관 (초상·이름·칭호) */
function CommanderTag({ id }: { id: string }) {
  const c = commanderById.get(id);
  if (!c) return null;
  return (
    <div style={S.cmdr}>
      <Portrait id={c.id} color={c.themeColor} size={26} />
      <b style={{ color: c.themeColor, fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap' }}>{c.name}</b>
      <span style={{ fontSize: 12, color: 'var(--ink-dim)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{c.title}</span>
    </div>
  );
}

/** 기지 내구도 + (무한 모드) 막은 웨이브 */
function BaseStatus({ loop, endless, wavesCleared, difficulty }: { loop: GameLoop; endless: boolean; wavesCleared: number; difficulty: string }) {
  const base = loop.ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  const hp = base ? loop.state.points[base.id]?.hp ?? 0 : 0;
  const max = base?.hp ?? 1;
  const ratio = Math.max(0, hp / max);
  const low = ratio < 0.3;
  return (
    <div style={S.base}>
      <div style={{ display: 'grid', gap: 4, flex: 1, minWidth: 0 }}>
        <span style={{ fontSize: 13, color: 'var(--ink-dim)' }}>기지 내구도 <b style={{ color: low ? 'var(--threat)' : 'var(--ink)' }}><Num>{Math.ceil(hp)}</Num></b></span>
        <span style={{ height: 6, background: 'var(--bg)' }}>
          <span className="hud-bar" style={{ display: 'block', height: '100%', width: `${ratio * 100}%`, background: low ? 'var(--threat)' : 'var(--accent)' }} />
        </span>
      </div>
      {/* 4.4: 지난 시간은 작게. 큰 숫자 시계는 위쪽 공세 예고판 하나만 둔다 */}
      <div style={{ display: 'grid', lineHeight: 1.25, paddingLeft: 12, borderLeft: '1px solid var(--line)', fontSize: 13, color: 'var(--ink-dim)', whiteSpace: 'nowrap' }}>
        <Num style={{ color: 'var(--ink)' }}>{fmtTime(loop.state.time)}</Num>
        <b style={{ color: 'var(--ink)', fontWeight: 600 }}>{difficulty}</b>
      </div>
      {endless && (
        <div style={{ display: 'grid', lineHeight: 1.1, paddingLeft: 12, borderLeft: '1px solid var(--line)' }}>
          <span style={{ fontSize: 13, color: 'var(--ink-dim)' }}>막은 웨이브</span>
          <b className="tnum" style={{ fontSize: 20 }}>{wavesCleared}</b>
        </div>
      )}
    </div>
  );
}

const S = {
  leftStack: { position: 'absolute', top: 76, left: 8, display: 'grid', gap: 6, justifyItems: 'start', pointerEvents: 'none' },
  merged: { display: 'grid', gap: 0, width: 'clamp(240px, 24vw, 320px)', pointerEvents: 'none' },
  cmdr: { display: 'flex', alignItems: 'center', gap: 8, padding: '7px 14px 2px', pointerEvents: 'none', minWidth: 0 },
  base: { display: 'flex', alignItems: 'center', gap: 12, padding: '7px 14px 4px', pointerEvents: 'none' },
  root: { position: 'relative', width: '100%', height: '100%', overflow: 'hidden', background: 'var(--bg)' },
  topCenter: { position: 'absolute', top: 76, left: '50%', transform: 'translateX(-50%)', display: 'grid', gridTemplateColumns: 'minmax(0, max-content)', justifyContent: 'center', gap: 6, justifyItems: 'center', zIndex: 20, pointerEvents: 'none', width: 'max-content', maxWidth: 'calc(100vw - 2 * clamp(250px, 25vw, 330px))' },
  paused: { padding: '8px 18px', background: 'rgba(16,24,36,0.92)', boxShadow: 'inset 0 3px 0 var(--accent)', fontSize: 15, whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 12 },
  infoBtn: { minHeight: 44, minWidth: 72, padding: '0 14px', fontSize: 15, pointerEvents: 'auto' },
  faultBack: { position: 'absolute', inset: 0, background: 'rgba(8,12,19,0.6)', display: 'grid', placeItems: 'center', zIndex: 25 },
  fault: { width: 'min(560px, 90vw)', display: 'grid', gap: 12, padding: '20px 22px', background: 'var(--panel)', boxShadow: 'inset 0 0 0 1px var(--threat)' },
  aimBar: { maxWidth: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '6px 6px 6px 16px', background: 'rgba(16,23,34,0.95)', boxShadow: 'inset 0 0 0 1px var(--accent)', fontSize: 15, wordBreak: 'keep-all', lineHeight: 1.4, pointerEvents: 'auto' },
  mini: { position: 'absolute', top: 76, right: 'max(10px, env(safe-area-inset-right))', zIndex: 4, pointerEvents: 'auto' },
  // 3.31: 아이패드는 화면 모서리가 둥글어 가장자리 8px 은 가려질 수 있다 → 오른쪽·아래를 더 띄우고, 안전 영역도 존중
  // 4.58: 높이가 같은 한 줄 띠. 패드·궁극기는 두 줄 높이를 꽉 채운다
  dock: { position: 'absolute', left: 'max(10px, env(safe-area-inset-left))', bottom: 'max(12px, env(safe-area-inset-bottom))', right: 'max(18px, env(safe-area-inset-right))', display: 'flex', alignItems: 'stretch', gap: 8, pointerEvents: 'none' },
  padWrap: { flex: 'none', display: 'grid', pointerEvents: 'none' },
  mainCol: { flex: '1 1 auto', minWidth: 0, display: 'grid', gap: 6, alignContent: 'end', justifyItems: 'stretch', pointerEvents: 'none' },
  row1: { display: 'flex', alignItems: 'stretch', gap: 6, minWidth: 0, pointerEvents: 'none' },
  actions: { flex: '0 1 auto', minWidth: 0, display: 'flex', alignItems: 'stretch', gap: 6, pointerEvents: 'none' },
  skillSide: { position: 'relative', flex: 'none', marginLeft: 'auto', display: 'flex', alignItems: 'stretch', gap: 6, pointerEvents: 'none' },
  row2: { display: 'flex', alignItems: 'stretch', gap: 6, minWidth: 0, pointerEvents: 'none' },
  ultWrap: { flex: 'none', display: 'grid', alignItems: 'end', pointerEvents: 'none' },
  slow: { pointerEvents: 'auto', maxWidth: '100%', minHeight: 48, padding: '8px 16px', background: 'rgba(16,23,34,0.94)', boxShadow: 'inset 0 0 0 1px var(--accent)', color: 'var(--ink)', fontSize: 15, lineHeight: 1.4, whiteSpace: 'normal' },
  toast: { maxWidth: '100%', textAlign: 'center', padding: '6px 16px', background: 'rgba(8,12,19,0.86)', boxShadow: 'inset 0 0 0 1px var(--threat)', fontSize: 15, lineHeight: 1.4, pointerEvents: 'none', whiteSpace: 'normal' },
} satisfies Record<string, CSSProperties>;
