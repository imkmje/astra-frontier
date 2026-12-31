/**
 * 0.1.0 임시 첫 화면 — "데이터 점검 · 편성" 화면.
 * (옛 설명) 전투 화면(BattlefieldCanvas)이 붙기 전까지, 데이터가 제대로 읽히는지와
 * 주력/부관 편성 · 세이브 · 업데이트 기록이 동작하는지 확인하는 용도.
 */
import { ascensionOf } from '../data/ascension';
import { CountUp } from './CountUp';
import { originName } from '../data/origins';
import { Icon } from './Icon';
import { Suspense, lazy, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { chapterOf, isSideOp, missionOpen } from '../data/chapters';
import { applyBattleRecords } from '../store/records';
import { colorUnlocked, unitColorById } from '../data/cosmetics';
import { doctrineOf } from '../engine/doctrine';
import {
  commanderById, commanders, deputyOptions, missions, researchNodes, progression, validateRegistry,
} from '../data/registry';
import { APP_VERSION, compareSemver } from '../engine/version';
import {
  loadSave, writeSave, downloadSaveFile, importSaveJson, reconcileSave, markChangelogSeen,
  levelFromExp, expRecipients, applyEndlessResult, applyMissionResult, type LoadResult, type MissionResultOutput,
  partialRewardRatio, pushRestorePoint, masteryFor, ascFor, listRestorePoints, readRestorePoint, spendFrontierData,
} from '../store/saveManager';
import { EXPEDITION_SUPPLY_MUL, affordableSupplies, suppliesPrice, supplyRewardMul } from '../data/sortieSupplies';
import type { BattleState, Difficulty, Loadout, MissionDef, SaveData } from '../engine/types';
import { difficultyOf, suggestDifficulty } from '../engine/difficulty';
import { BriefingScreen, loadDifficulty, saveDifficulty, stopSuggest, suggestOff } from './BriefingScreen';
import { DAILY_REWARD_MUL, dailyOperation, todayKey } from '../data/daily';
import { applyDailyGoals } from '../data/dailyGoals';
import { DailyGoalsCard } from './DailyGoalsCard';
import { combineRules, MAX_PICKED_RULES, mutatorById, rulesBonus, weekKey, weeklyOperation, type Mutator } from '../data/weekly';
import { EXPEDITION_BONUS, EXPEDITION_LEN, afterExpeditionBattle, closeExpedition, expeditionPool, pickSupply, startExpedition } from '../data/expedition';
import { ExpeditionCard } from './ExpeditionCard';
import { AbyssCard } from './AbyssCard';
import { abyssBonus, abyssPool, abyssUnlocked, afterAbyssBattle, closeAbyss, isBossFloor, pickRelic, recordAbyssFloor, startAbyss } from '../data/abyssClimb';
import type { AbyssBattle } from './BattleScreen';
import { FrontierCard } from './FrontierCard';
import { FrontierScreen, frontierNodeName } from './FrontierScreen';
import { FRONTIER_CONQUEST_BONUS, afterFrontierBattle, attackable as frontierAttackable, capturedCount, closeFrontier, frontierPool, frontierUnlocked, ownedKinds, startFrontier, type FrontierBattle } from '../data/frontierMap';
import type { CarryIn } from '../engine/simulation';
import { MASTERY_MAX_POINTS, expToNextPoint, freeMastery as freeMasteryOf, masteryPoints, type MasteryAlloc } from '../data/mastery';
import { medalOf, medalsGained } from '../data/medals';
import { RANDOM_REWARD_MUL, pickRandomMission, randomPool, readRandomPick, writeRandomPick } from '../data/randomOp';
import { MARKED_NAME, MARKED_REWARD_MUL, MARKED_TEXT, markedEligible, readMarkedOff, writeMarkedOff } from '../data/marked';
import { RANDOM_CMDR_MUL, pickRandomCommander, randomCmdrActive, readRandomCmdr, writeRandomCmdr } from '../data/randomCommander';

const DAILY_KEY = 'astra-frontier.dailyDone';
const readDailyDone = () => { try { return localStorage.getItem(DAILY_KEY) ?? ''; } catch { return ''; } };
const WEEKLY_KEY = 'astra-frontier.weeklyDone';
/** (4.84) 출격 준비에서 고른 작전 변수 (다음 출격에도 그대로 남는다) */
const PICKED_RULES_KEY = 'astra-frontier.pickedRules';
function readPickedRules(): string[] {
  try { const v = JSON.parse(localStorage.getItem(PICKED_RULES_KEY) ?? '[]'); return Array.isArray(v) ? v.filter((id) => mutatorById.has(id)).slice(0, MAX_PICKED_RULES) : []; } catch { return []; }
}
function writePickedRules(ids: string[]) { try { localStorage.setItem(PICKED_RULES_KEY, JSON.stringify(ids)); } catch { /* 무시 */ } }
const readWeeklyDone = () => { try { return localStorage.getItem(WEEKLY_KEY) ?? ''; } catch { return ''; } };
import { saveCtx } from '../store/saveCtx';
import { BackupCode, SyncPanel, useCloudSync } from './SyncPanel';
import { SoundPanel } from './SoundPanel';
import { SquadPicker } from './SquadPicker';
import { KeyBindPanel } from './KeyBindPanel';
import { CommanderDossier } from './CommanderDossier';
import { CommanderPicker } from './CommanderPicker';
import { LOOKS, currentLook, saveLook, type Look3D } from '../render3d/looks';
import { loadTapAttack, saveTapAttack } from './movePrefs';
import { GFX_LABEL, loadFpsMeter, loadGfx, loadHideFullHp, saveFpsMeter, saveGfx, saveHideFullHp, type GfxQuality } from '../store/gfx';
import { setHideFullHp } from '../engine/renderer';
import type { FinishResult } from './BattleScreen';
import { sfx, type UiSound } from '../audio/sfx';
import { ScreenLoading } from './ScreenLoading';
import { OpsScreen } from './OpsScreen';
import { BattleLoading } from './BattleLoading';
import { missionFlags } from './MissionDetail';

// 첫 화면에 꼭 필요하지 않은 화면은 쓸 때 받아 온다 (첫 접속 파일을 가볍게)
const BattleScreen = lazy(() => import('./BattleScreen').then((m) => ({ default: m.BattleScreen })));
const ArchiveScreen = lazy(() => import('./ArchiveScreen').then((m) => ({ default: m.ArchiveScreen })));
const RecordsScreen = lazy(() => import('./RecordsScreen').then((m) => ({ default: m.RecordsScreen })));
const GrowthScreen = lazy(() => import('./GrowthScreen').then((m) => ({ default: m.GrowthScreen })));
const ChangelogModal = lazy(() => import('./ChangelogModal').then((m) => ({ default: m.ChangelogModal })));
/** 전투 화면을 미리 받아 두기 (작전 개요를 여는 순간 부른다) */
export const preloadBattle = (m?: MissionDef) => {
  void import('./BattleScreen');
  // 4.7: 3D 전장 코드와 그 작전의 자원도 미리 받아 둔다
  void import('../render3d/battle3d');
  if (m) void import('../render3d/prefetch').then((p) => p.prefetchBattle(m));
};
import { setTutorialDone, tutorialDone } from './TutorialCoach';
import { resetMechanicTried } from './mechanicHint';
import { KeepBattleAsk } from './KeepBattleAsk';
import { clearBattleSnapshot, loadBattleSnapshot, stillOnRun, type BattleSnapshot } from '../store/battleSnapshot';
import { decodeBugReport } from '../store/bugReport';
import { UpdateBanner, useLatestVersion } from './UpdateBanner';
import type { BattleSummary } from './ResultModal';
import { TitleScreen } from './TitleScreen';
import { changelog } from '../data/changelog';

const commanderIds = commanders.map((c) => c.id);
/** (4.12) 일일 목표에 쓰는 기원 목록 (사령관이 있는 기원만) */
const ORIGIN_REFS = [...new Set(commanders.map((c) => c.origin).filter((o): o is NonNullable<typeof o> => !!o))].map((id) => ({ id: id as string, name: originName(id) }));
/** 고른 부대 색 (도전 과제를 이뤘거나 샀을 때만) */
const activeUnitColor = (save: SaveData) => {
  const c = unitColorById(save.settings.unitColor);
  return c && colorUnlocked(c, save.achievements, save.account.ownedColors) ? c.color : undefined;
};
const chapterMissionIds: Record<number, string[]> = {};
for (const m of missions) { const ch = chapterOf(m); if (ch > 0) (chapterMissionIds[ch] ??= []).push(m.id); }
const ctx = saveCtx;

export default function App() {
  const [initial] = useState<LoadResult>(() => loadSave(ctx));
  const [save, setSave] = useState<SaveData>(initial.save);
  const [notice, setNotice] = useState<string | undefined>(initial.message);
  const [showLog, setShowLog] = useState(false);
  // 처음 열면 '다음 작전'(아직 깨지 않은 첫 작전)을 골라 둔다. 다 깼으면 첫 작전
  const [missionId, setMissionId] = useState(() => {
    const s0 = initial.save;
    return missions.find((m) => m.mode !== 'endless' && chapterOf(m) > 0 && !isSideOp(m) && !(s0.missions[m.id]?.clears))?.id ?? missions[0]?.id ?? '';
  });
  // 출격 시점의 편성을 고정한다: 전투 중에 기기 연동으로 세이브가 바뀌어도 전투가 다시 시작되지 않게
  const [battle, setBattle] = useState<{ mission: MissionDef; loadout: Loadout; level: number; unlockAll: boolean; speed: 1 | 2; difficulty: Difficulty; run: number; research: Record<string, number>; allyLevel: number; resume?: BattleState; resumeOld?: boolean; daily?: { date: string; twistId: string }; random?: boolean; randomCmdr?: boolean; marked?: boolean; weekly?: { week: string; ruleIds: string[] }; mastery?: { main?: MasteryAlloc; ally?: MasteryAlloc }; ascension?: { main?: number; ally?: number }; expedition?: boolean; carry?: CarryIn; supplies?: string[]; abyss?: AbyssBattle; frontier?: FrontierBattle } | null>(null);
  const [snapshot, setSnapshot] = useState<BattleSnapshot | null>(loadBattleSnapshot);
  // 3.43: 전투 밖(메뉴·편성·브리핑·성장)에서는 메뉴 배경음
  const inBattle = !!battle;
  useEffect(() => {
    if (inBattle) sfx.stopMenuMusic(); else sfx.startMenuMusic();
  }, [inBattle]);
  // 4.2: 전투 밖 화면에서 버튼을 누르면 짧은 소리. data-sfx 로 종류를 정하고, 없으면 고르기/보통
  useEffect(() => {
    if (inBattle) return;
    const onClick = (e: MouseEvent) => {
      const el = e.target instanceof Element ? e.target.closest<HTMLElement | SVGElement>('button, [role=button], [role=tab], [role=radio]') : null;
      if (!el || (el as HTMLButtonElement).disabled) return;
      const kind = el.getAttribute('data-sfx') as UiSound | null;
      const picks = el.getAttribute('role') === 'radio' || el.getAttribute('role') === 'tab' || el.hasAttribute('aria-pressed');
      sfx.ui(kind ?? (picks ? 'select' : 'tap'));
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [inBattle]);
  // 개발용(?debug): 문제 신고 코드로 그 순간의 전투를 '이어 하기' 칸에 넣는다. which='earlier' 면 약 30초 전부터
  useEffect(() => {
    if (!new URLSearchParams(location.search).has('debug')) return;
    Object.assign(window, {
      __loadBug: async (code: string, which: 'state' | 'earlier' = 'state') => {
        const r = await decodeBugReport(code);
        const st = which === 'earlier' && r.earlier ? r.earlier : r.state;
        const snap: BattleSnapshot = { gameVersion: APP_VERSION, savedAt: r.createdAt, setup: r.setup, state: st };
        localStorage.setItem('astra-frontier.battle', JSON.stringify(snap));
        setSnapshot(snap);
        return { note: r.note, version: r.gameVersion, device: r.device, time: st.time };
      },
      // 시험용: 지도·사령관을 골라 바로 출격 (화면 점검 자동화)
      __startBattle: (missionId: string, mainCommanderId: string, allyId?: string, real?: boolean) => {
        const m = missions.find((q) => q.id === missionId);
        if (!m) return false;
        const deputyId = commanders.find((c) => c.id !== mainCommanderId && c.id !== allyId)?.id ?? mainCommanderId;
        setBattle({ mission: m, loadout: { mainCommanderId, deputyId, allyId }, level: 20, unlockAll: !real, speed: 1, difficulty: 'normal', run: 0, research: {}, allyLevel: 20 });
        return true;
      },
    });
  }, []);
  const [briefing, setBriefing] = useState(false);
  const [dailyMode, setDailyMode] = useState(false);
  const [weeklyMode, setWeeklyMode] = useState(false);
  const [weeklyDone, setWeeklyDone] = useState(readWeeklyDone);
  const [randomMode, setRandomMode] = useState(false);
  /** (4.17.2) 작전 고르기에서 원정 칸을 골랐다 */
  const [expMode, setExpMode] = useState(false);
  /** 작전 고르기에서 심연 등반 칸을 골랐다 */
  const [abyssMode, setAbyssMode] = useState(false);
  /** 5.20 작전 고르기에서 개척 지도 칸을 골랐다 / 지도 화면을 열었다 */
  const [frontierMode, setFrontierMode] = useState(false);
  const [frontierMap, setFrontierMap] = useState(false);
  const [randomPick, setRandomPick] = useState(readRandomPick);
  const [randomCmdr, setRandomCmdr] = useState(readRandomCmdr);
  const [markedOff, setMarkedOff] = useState(readMarkedOff);
  const [pickedRules, setPickedRules] = useState(readPickedRules);
  const [armDiscard, setArmDiscard] = useState(false);
  const [gfx, setGfx] = useState<GfxQuality>(loadGfx);
  const [fpsMeter, setFpsMeter] = useState<boolean>(loadFpsMeter);
  const [hideHp, setHideHp] = useState<boolean>(() => { const v = loadHideFullHp(); setHideFullHp(v); return v; });
  const pickHideHp = (on: boolean) => { setHideHp(on); saveHideFullHp(on); setHideFullHp(on); };
  const [tapAttack, setTapAttack] = useState<boolean>(loadTapAttack);
  const [dailyDone, setDailyDone] = useState(readDailyDone);
  const [growth, setGrowth] = useState(false);
  const [records, setRecords] = useState(false);
  const [archive, setArchive] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [pickOps, setPickOps] = useState(false);
  const [look, setLook] = useState<Look3D>(currentLook);
  const [difficulty, setDifficulty] = useState<Difficulty>(loadDifficulty);
  /** (4.19) 출격 보급품 고른 것: 다음 출격에도 남겨 두되, 데이터가 모자라면 앞에서부터 살 수 있는 만큼만 */
  const [supplyPick, setSupplyPick] = useState<string[]>([]);
  const supplyOk = affordableSupplies(supplyPick, save.account.frontierData);
  /** (4.21) 원정을 시작할 때는 두 배 값으로 세 작전 내내 */
  const expSupplyOk = affordableSupplies(supplyPick, save.account.frontierData, EXPEDITION_SUPPLY_MUL);
  // 테스트 옵션: 레벨과 무관하게 모든 병종·스킬 해금. 켜면 보상 없음 (세이브에 저장하지 않음)
  const [unlockAll, setUnlockAll] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const issues = useMemo(() => validateRegistry(), []);

  const hasNewUpdate = save.lastSeenGameVersion === null || compareSemver(APP_VERSION, save.lastSeenGameVersion) > 0;

  /** 5.1 게임 초기 화면: 켤 때 한 번. 점검용 주소(?debug·?unlock·?notitle)로 열면 건너뛴다 */
  const [title, setTitle] = useState(() => !/[?&](debug|unlock|notitle)\b/.test(location.search));
  const latest = useLatestVersion();
  const saveRef = useRef(save);
  const sync = useCloudSync(saveRef, (merged) => commit(merged, true), (s) => reconcileSave(s, ctx));

  /** 세이브 반영. fromSync 가 아니면 잠시 뒤 다른 기기와 동기화 */
  function commit(next: SaveData, fromSync = false) {
    const r = writeSave(next);
    const saved = r.ok ? r.save : next;
    saveRef.current = saved;
    setSave(saved);
    if (!r.ok) setNotice(r.error);
    if (!fromSync) sync.schedule();
  }

  const pick = (role: 'main' | 'deputy' | 'ally' | 'doctrine', id: string) => {
    if (role === 'doctrine') {
      const cid = save.loadout.mainCommanderId;
      const cur = save.commanders[cid] ?? { level: 1, exp: 0 };
      const next = { ...cur };
      if (id) next.doctrine = id; else delete next.doctrine;
      commit({ ...save, commanders: { ...save.commanders, [cid]: next } });
      return;
    }
    const lo = { ...save.loadout };
    if (role === 'main') {
      lo.mainCommanderId = id;
      if (lo.deputyId === id) lo.deputyId = deputyOptions.find((d) => d.id !== id)?.id ?? '';
      if (lo.allyId === id) delete lo.allyId;
    } else if (role === 'ally') {
      if (id === '' || id === lo.mainCommanderId) delete lo.allyId; else lo.allyId = id;
    } else if (id !== lo.mainCommanderId) {
      lo.deputyId = id;
    }
    commit({ ...save, loadout: lo });
  };

  /** 5.23.1 편성 정리: 원정·심연에서 고른 부관·AI 아군이 일반 출격의 주력과 같으면 비켜 준다 */
function soundLoadout(lo: Loadout): Loadout {
  const m = lo.mainCommanderId;
  const out = { ...lo };
  if (out.deputyId === m) out.deputyId = deputyOptions.find((d) => d.id !== m)?.id ?? '';
  if (out.allyId === m) delete out.allyId;
  return out;
}

/** 5.23.1 원정·심연·개척 지도의 편성 줄: 그 판의 주력(편성의 주력과 다를 수 있다)만 피해서 부관·AI 아군을 바꾼다 */
  const pickSquad = (role: 'deputy' | 'ally', id: string) => {
    const lo = { ...save.loadout };
    if (role === 'ally') { if (id) lo.allyId = id; else delete lo.allyId; } else lo.deputyId = id;
    commit({ ...save, loadout: lo });
  };

  const openLog = () => {
    setShowLog(true);
    // 여기서는 아직 저장하지 않는다: 창을 닫을 때 저장해야 NEW 표시가 열린 동안 유지된다
  };
  const closeLog = () => {
    setShowLog(false);
    commit(markChangelogSeen(save, APP_VERSION));
  };

  const onImport = async (file: File) => {
    const r = importSaveJson(await file.text(), { maxLevel: progression.maxCommanderLevel });
    if (!r.ok) return setNotice(r.error);
    // 6.0.3: 묻지도 않고 덮어써서, 파일을 잘못 고르면 키운 것을 모두 잃을 수 있었다
    if (!confirm('지금 진행을 이 파일의 진행으로 바꿀까요? 지금 진행은 되돌리기 지점에 남겨 둡니다.')) return;
    pushRestorePoint(save, '파일에서 불러오기 직전');
    commit(reconcileSave(r.data, ctx));
    setNotice('파일의 진행으로 바꿨습니다. 되돌리려면 설정의 「되돌리기 지점」을 쓰세요.');
  };

  const errors = issues.filter((i) => i.level === 'error');
  const mission = missions.find((m) => m.id === missionId);

  const mainLevel = levelFromExp(save.commanders[save.loadout.mainCommanderId]?.exp ?? 0, progression);
  const today = todayKey();
  // 5.12 장 잠금: 오늘의 작전·작전 변수·무작위 전장도 아직 열리지 않은 장의 작전은 뽑지 않는다
  const clearsOfId = (id: string) => save.missions[id]?.clears ?? 0;
  const openMissions = unlockAll ? missions : missions.filter((m) => missionOpen(m, missions, clearsOfId));
  const daily = dailyOperation(today, openMissions, mainLevel);
  const dailyActive = dailyMode && !!daily && daily.mission.id === missionId;
  const thisWeek = weekKey();
  const weekly = weeklyOperation(thisWeek, openMissions, mainLevel);
  const weeklyActive = weeklyMode && !dailyActive && !!weekly && weekly.mission.id === missionId;
  const weeklyBonusPct = weekly ? Math.round((combineRules(weekly.rules).rewardMul - 1) * 100) : 0;
  const randomActive = randomMode && !dailyActive && !weeklyActive && !!randomPick && randomPick === missionId;
  /** 무작위 전장: 뽑아 둔 작전이 있으면 그것, 없으면 새로 뽑는다 */
  const rollRandom = () => {
    const pool = randomPool(openMissions, mainLevel, clearsOfId, unlockAll);
    let id = randomPick && pool.some((m) => m.id === randomPick) ? randomPick : '';
    if (!id) { id = pickRandomMission(pool, Math.random(), missionId)?.id ?? ''; writeRandomPick(id); setRandomPick(id); }
    if (!id) return;
    setMissionId(id); setDailyMode(false); setWeeklyMode(false); setRandomMode(true);
  };

  const randomCmdrOn = randomCmdrActive(randomCmdr, save.loadout.mainCommanderId);
  /** (4.77) 표적 지휘관: 주력 20레벨이면 걸린다. 출격 준비에서 끌 수 있다 */
  const markedCan = !!mission && markedEligible(mainLevel, mission);
  const markedOn = markedCan && !markedOff;
  /** (4.84) 작전 변수 고르기: 이번 주 작전(규칙이 정해져 있음)·끝없는 전선이 아니면 어느 작전이든 */
  const rulesCan = !!mission && mission.mode !== 'endless' && !weeklyActive;
  const pickedList = rulesCan ? pickedRules.map((id) => mutatorById.get(id)).filter((r): r is Mutator => !!r) : [];
  const togglePickedRule = (id: string) => {
    const next = pickedRules.includes(id) ? pickedRules.filter((x) => x !== id) : pickedRules.length >= MAX_PICKED_RULES ? pickedRules : [...pickedRules, id];
    setPickedRules(next); writePickedRules(next);
  };
  /** 무작위 사령관: 뽑아 둔 사령관이 있으면 그것으로 돌아가고, 없으면 새로 뽑는다 */
  const rollCommander = () => {
    let id = randomCmdr && commanderIds.includes(randomCmdr) ? randomCmdr : '';
    if (!id) { id = pickRandomCommander(commanderIds, Math.random(), save.loadout.mainCommanderId); writeRandomCmdr(id); setRandomCmdr(id); }
    if (id && id !== save.loadout.mainCommanderId) pick('main', id);
  };

  /** 같은 편성으로 다시. 레벨은 방금 오른 것을 반영 */
  const retry = (to?: Difficulty) => {
    if (!battle) return;
    const lv = levelFromExp(saveRef.current.commanders[battle.loadout.mainCommanderId]?.exp ?? 0, progression);
    clearBattleSnapshot();
    setBattle({ ...battle, difficulty: to ?? battle.difficulty, level: lv, run: battle.run + 1, research: saveRef.current.account.research, resume: undefined, supplies: undefined });
  };

  /** 5.196 방금 이야기 작전을 이겼나: 정비로 돌아가면 다음 이야기 작전을 골라 둔다 */
  const wonStory = useRef(false);
  const onFinish = (summary: BattleSummary): FinishResult => {
    wonStory.current = summary.outcome === 'victory';
    const mission = battle?.mission;
    const save = saveRef.current;
    if (!mission || !battle) return { reward: summary.reward, levelUps: [] };
    // 부관이 사령관이기도 하면 50%, AI 협동 사령관도 50% (3.36.1)
    const ids = expRecipients(battle.loadout, commanderIds).map((r) => r.id);
    const expBefore = new Map(ids.map((id) => [id, save.commanders[id]?.exp ?? 0]));
    let out: MissionResultOutput;
    let reward = summary.reward;
    if (summary.endless) {
      out = applyEndlessResult(save, {
        missionId: mission.id, commanderIds: ids, wavesCleared: summary.wavesCleared,
        reward: summary.reward, progression, noReward: summary.noReward,
      });
    } else if (summary.noReward) {
      return { reward: { commanderExp: 0, frontierData: 0 }, levelUps: [] };
    } else {
      const before = save.commanders[ids[0]]?.exp ?? 0;
      // 오늘의 작전: 그날 처음 승리하면 1.5배
      const dailyBonus = !!battle.daily && summary.outcome === 'victory' && readDailyDone() !== battle.daily.date;
      if (battle.random) { writeRandomPick(''); setRandomPick(''); }
      if (battle.randomCmdr) { writeRandomCmdr(''); setRandomCmdr(''); }
      if (dailyBonus) { try { localStorage.setItem(DAILY_KEY, battle.daily!.date); } catch { /* 무시 */ } setDailyDone(battle.daily!.date); }
      // 작전 변수: 그 주에 처음 승리하면 규칙 보상 합만큼 더
      // (4.84) 직접 고른 작전 변수(week 가 빈 값): 이기면 매번 규칙 보상 합 + 개수 덤
      const pickedWin = !!battle.weekly && battle.weekly.week === '' && summary.outcome === 'victory';
      const pickedMul = pickedWin ? combineRules(battle.weekly!.ruleIds.map((id) => mutatorById.get(id)).filter((r): r is Mutator => !!r)).rewardMul : 1;
      const weeklyBonus = !!battle.weekly && battle.weekly.week !== '' && summary.outcome === 'victory' && readWeeklyDone() !== battle.weekly.week;
      const weeklyMul = (weeklyBonus ? combineRules(weekly?.week === battle.weekly!.week ? weekly.rules : []).rewardMul : 1) * pickedMul;
      if (weeklyBonus) { try { localStorage.setItem(WEEKLY_KEY, battle.weekly!.week); } catch { /* 무시 */ } setWeeklyDone(battle.weekly!.week); }
      out = applyMissionResult(save, {
        missionId: mission.id, commanderIds: ids, rewards: mission.rewards, clearTimeSec: summary.time,
        victory: summary.outcome === 'victory', difficulty: battle.difficulty, progression,
        ratio: summary.outcome === 'victory' ? 1 : partialRewardRatio(summary.outcome, summary.progress ?? 0),
        rewardMul: difficultyOf(battle.difficulty).rewardMul * (dailyBonus ? DAILY_REWARD_MUL : 1) * weeklyMul * (battle.random ? RANDOM_REWARD_MUL : 1) * (battle.randomCmdr ? RANDOM_CMDR_MUL : 1) * (battle.marked ? MARKED_REWARD_MUL : 1),
        bonus: summary.bonusReward,
        supplyMul: battle.expedition ? undefined : supplyRewardMul(battle.supplies),
      });
      reward = { commanderExp: (out.save.commanders[ids[0]]?.exp ?? 0) - before, frontierData: out.gainedFrontierData };
    }
    // 심연 등반: 이기면 다음 층(병력·기지 이어짐, 유물 고를 차례), 지거나 물러나면 끝.
    // 도전 과제(심연 n층)가 이번 판에 바로 잡히도록 기록보다 먼저 반영한다
    let afterOut = out.save;
    let abyssEnd = 0;
    // 남겨 둔 전투를 이어 한 사이에 도전이 새로 시작됐으면 그 도전에는 적지 않는다
    const onRun = stillOnRun({ ...battle, missionId: mission.id }, save);
    let abyssRes: FinishResult['abyss'];
    if (onRun && battle.abyss && afterOut.abyss && !summary.noReward) {
      const run = afterOut.abyss;
      const pool = abyssPool(missions, (id) => afterOut.missions[id]?.clears ?? 0);
      const st = afterAbyssBattle(run, pool, { victory: summary.outcome === 'victory', carry: summary.carry ?? { baseHp: 1, units: [] } });
      if (st.kind === 'continue') {
        afterOut = recordAbyssFloor({ ...afterOut, abyss: st.run }, run.commanderId, st.cleared);
        abyssRes = { cleared: st.cleared, ended: false, bonus: abyssBonus(st.cleared) };
      } else {
        const c = closeAbyss(afterOut, st.cleared);
        afterOut = c.save; abyssEnd = c.bonus;
        abyssRes = { cleared: st.cleared, ended: true, bonus: c.bonus };
      }
    }
    // 5.20 개척 지도: 이기면 점령, 지면 신호 하나. 정복하거나 신호를 다 잃으면 끝.
    // 도전 과제(정복)가 이번 판에 바로 잡히도록 기록보다 먼저 반영한다
    let frontierEnd = 0;
    let frontierRes: FinishResult['frontier'];
    if (onRun && battle.frontier && afterOut.frontier && !summary.noReward) {
      const fid = battle.frontier.nodeId;
      const kindOf = afterOut.frontier.nodes.find((n) => n.id === fid)?.kind;
      const st = afterFrontierBattle(afterOut.frontier, fid, summary.outcome === 'victory');
      if (st.kind === 'continue') {
        afterOut = { ...afterOut, frontier: st.run };
        frontierRes = st.captured
          ? { ended: false, good: true, text: `${frontierNodeName(fid, kindOf)} 점령. 이제 ${capturedCount(st.run)}곳을 가졌습니다` }
          : { ended: false, good: false, text: `점령 실패. 보급 신호 ${st.run.signals}개 남음` };
      } else {
        const c = closeFrontier(afterOut, st.run, st.kind === 'conquered');
        afterOut = c.save; frontierEnd = c.bonus;
        frontierRes = st.kind === 'conquered'
          ? { ended: true, good: true, text: `거점 점령, 개척 지도 정복! 지도 보상 개척 데이터 +${c.bonus}` }
          : { ended: true, good: false, text: `보급 신호가 다 떨어져 개척 지도가 끝났습니다. ${capturedCount(st.run)}곳 점령, 지도 보상 +${c.bonus}` };
      }
    }
    // (1.5) 누적 기록·도전 과제
    const last = summary.timeline?.[summary.timeline.length - 1];
    const rec = applyBattleRecords(afterOut, {
      missionId: mission.id, victory: summary.outcome === 'victory', difficulty: battle.difficulty, time: summary.time, kills: summary.kills,
      baseHpRatio: last?.baseHp ?? 1, allBonus: (summary.bonus?.length ?? 0) > 0 && summary.bonus!.every((b) => b.status === 'done'),
      daily: !!battle.daily, endless: summary.endless,
      doctrine: !!commanderById.get(battle.loadout.mainCommanderId) && !!doctrineOf(commanderById.get(battle.loadout.mainCommanderId)!, battle.loadout.doctrineId, battle.unlockAll ? 99 : battle.level),
      chapterMissions: chapterMissionIds, commanderIds, mainCommanderId: battle.loadout.mainCommanderId, noReward: summary.noReward,
      outcome: summary.outcome, allyId: battle.loadout.allyId || undefined, mechanicUses: summary.mechanicUses ?? 0, random: !!battle.random, marked: !!battle.marked,
      ultUses: summary.ultUses ?? 0, ultBestBurst: summary.ultBestBurst ?? 0,
    });
    // (4.12) 일일 목표: 보상 없는 출격(테스트 해금)은 세지 않는다
    const dg = summary.noReward ? { save: rec.save, completed: [] }
      : applyDailyGoals(rec.save, {
        victory: summary.outcome === 'victory', difficulty: battle.difficulty, kills: summary.kills, mechanicUses: summary.mechanicUses ?? 0,
        origin: commanderById.get(battle.loadout.mainCommanderId)?.origin, endless: summary.endless,
        bonusDone: summary.bonus?.filter((b) => b.status === 'done').length ?? 0,
      }, todayKey(), ORIGIN_REFS);
    // (4.15) 원정: 이기면 다음 작전으로(병력·기지 이어짐), 지거나 물러나면 끝
    let final = dg.save;
    const expNotes: string[] = [];
    let expBonus = 0;
    if (onRun && battle.expedition && final.expedition && !summary.noReward) {
      const st = afterExpeditionBattle(final.expedition, { victory: summary.outcome === 'victory', carry: summary.carry ?? { baseHp: 1, units: [] } });
      if (st.kind === 'continue') {
        final = { ...final, expedition: st.exp };
        expNotes.push(`원정 ${st.wins}/${st.exp.missionIds.length} 통과, 작전 고르기 › 원정에서 보급을 고르세요`);
      } else {
        final = closeExpedition(final, st.wins, st.kind === 'complete');
        if (st.kind === 'complete') { expBonus = EXPEDITION_BONUS; expNotes.push(`원정 완수 +${EXPEDITION_BONUS}`); }
        else expNotes.push(`원정 끝, ${st.wins}개 작전 통과`);
      }
    }
    if (final !== save) commit(final);
    // 4.46 숙련 점수: 만렙을 넘긴 사령관만 — 얻은 점수와 지금 점수, 다음 점수까지 남은 경험치
    const mastery = summary.noReward ? [] : ids.flatMap((id) => {
      const b = expBefore.get(id) ?? 0, a = final.commanders[id]?.exp ?? b;
      const total = masteryPoints(a, progression);
      if (total <= 0 && expToNextPoint(a, progression) > 500) return [];
      const md = medalOf(a, progression);
      return [{ name: commanders.find((c) => c.id === id)?.name ?? id, gained: total - masteryPoints(b, progression), total, max: MASTERY_MAX_POINTS, toNext: expToNextPoint(a, progression),
        medal: md.open ? { name: md.tier?.name, next: md.next?.name, toNext: md.toNext, gained: medalsGained(b, a, progression).map((t) => t.name) } : undefined }];
    });
    // 5.131 난이도 권하기: 이야기 작전에서만. 특별 규칙이 걸린 판은 난이도 탓인지 알 수 없어 권하지 않는다
    const lowestBase = Math.min(1, ...(summary.timeline ?? []).map((t) => t.baseHp));
    const plain = !summary.endless && !summary.noReward && !battle.expedition && !battle.abyss && !battle.frontier && !battle.marked && !battle.weekly && !battle.daily
      && mission.map.points.some((p) => p.kind === 'playerBase' && p.hp);
    const sg = plain ? suggestDifficulty({ outcome: summary.outcome, difficulty: battle.difficulty, lowestBase, cleared: Object.values(final.missions).filter((r) => r.clears > 0).length }) : undefined;
    const suggest = sg && !(sg.up && (difficulty !== battle.difficulty || suggestOff(battle.difficulty))) ? {
      up: sg.up, label: sg.to.label, rewardPct: Math.round(sg.to.rewardMul * 100),
      onAccept: () => { setDifficulty(sg.to.id); saveDifficulty(sg.to.id); if (!sg.up) retry(sg.to.id); },
      onNever: sg.up ? () => stopSuggest(battle.difficulty) : undefined,
    } : undefined;
    return {
      mastery,
      suggest,
      abyss: abyssRes,
      frontier: frontierRes,
      reward: { ...reward, frontierData: reward.frontierData + expBonus + abyssEnd + frontierEnd + dg.completed.reduce((a, g) => a + g.reward, 0) + (rec.awards ?? []).reduce((a, x) => a + x.data, 0) },
      // 6.0.4: 일일 목표·칭호·원정 소식까지 모두 「도전 과제 … 달성」으로 적히던 것을 갈래마다 제 이름으로
      news: [
        ...rec.unlocked.map((a) => ({ tag: '도전 과제', text: a.name })),
        ...(rec.title ? [{ tag: '새 칭호', text: `「${rec.title}」` }] : []),
        ...(rec.awards ?? []).map((x) => ({ tag: commanders.find((c) => c.id === x.commanderId)?.name ?? '', text: x.name, data: x.data })),
        ...dg.completed.map((g) => ({ tag: '일일 목표', text: g.text, data: g.reward })),
        ...expNotes.map((text) => ({ tag: '', text })),
      ],
      levelUps: out.levelUps.map((l) => ({ id: l.commanderId, name: commanders.find((c) => c.id === l.commanderId)?.name ?? l.commanderId, from: l.from, to: l.to })),
    };
  };

  const resumeBattle = () => {
    const snap = snapshot;
    const m = snap && missions.find((x) => x.id === snap.setup.missionId);
    setSnapshot(null);
    if (!snap || !m) { clearBattleSnapshot(); return; }
    const st = snap.setup;
    setBattle({ mission: m, loadout: st.loadout, level: st.level, unlockAll: st.unlockAll, speed: st.speed, difficulty: st.difficulty, run: 0, research: st.research, allyLevel: st.allyLevel ?? 1, resume: snap.state, resumeOld: snap.gameVersion !== APP_VERSION, daily: st.daily, random: st.random, randomCmdr: st.randomCmdr, marked: st.marked, weekly: st.weekly, mastery: st.mastery, expedition: st.expedition, supplies: st.supplies, abyss: st.abyss, frontier: st.frontier,
      ascension: ascFor(save, st.loadout.mainCommanderId, st.loadout.allyId, progression) }); // 이어 한 뒤 다시 도전해도 승천이 남게
  };
  const discardSnapshot = () => { clearBattleSnapshot(); setSnapshot(null); };
  /** 하던 전투가 남아 있으면 바로 지우지 않고 한 번 묻는다 */
  const [askLaunch, setAskLaunch] = useState<(() => void) | null>(null);
  const keepAsk = (go: () => void) => { if (snapshot && errors.length === 0) setAskLaunch(() => go); else go(); };

  const launch = () => {
    if (!mission || errors.length) return;
    pushRestorePoint(save, `${mission.name} 출격 직전`);
    // (4.19) 보급품 값 치르기
    const paid = spendFrontierData(save, suppliesPrice(supplyOk));
    const supplies = paid.ok && supplyOk.length ? supplyOk : undefined;
    if (paid.ok && supplies) commit(paid.save);
    discardSnapshot();
    setBriefing(false); setPickOps(false);
    setBattle({ mission, supplies, loadout: { ...soundLoadout(save.loadout), doctrineId: save.commanders[save.loadout.mainCommanderId]?.doctrine }, level: mainLevel, unlockAll, speed: save.settings.defaultSpeed, difficulty, run: 0, research: save.account.research,
      allyLevel: levelFromExp(save.commanders[save.loadout.allyId ?? '']?.exp ?? 0, progression),
      daily: dailyActive && daily ? { date: daily.date, twistId: daily.twist.id } : undefined, random: randomActive || undefined, randomCmdr: randomCmdrOn || undefined, marked: markedOn || undefined,
      weekly: weeklyActive && weekly ? { week: weekly.week, ruleIds: weekly.rules.map((r) => r.id) } : pickedList.length ? { week: '', ruleIds: pickedList.map((r) => r.id) } : undefined,
      mastery: { main: masteryFor(save, save.loadout.mainCommanderId, progression), ally: masteryFor(save, save.loadout.allyId, progression) },
      ascension: ascFor(save, save.loadout.mainCommanderId, save.loadout.allyId, progression) });
  };

  /* ── (4.15) 원정 ── */
  const expPool = expeditionPool(missions, (id) => save.missions[id]?.clears ?? 0);
  const startExp = () => {
    const exp = startExpedition(expPool, Math.floor(Math.random() * 2 ** 31), save.loadout.mainCommanderId, difficulty);
    if (!exp) return;
    const paid = spendFrontierData(save, suppliesPrice(expSupplyOk) * EXPEDITION_SUPPLY_MUL);
    if (paid.ok && expSupplyOk.length) commit({ ...paid.save, expedition: { ...exp, sortie: expSupplyOk } });
    else commit({ ...save, expedition: exp });
  };
  const launchExp = () => {
    const exp = save.expedition;
    const m = exp && missions.find((x) => x.id === exp.missionIds[exp.stage]);
    if (!exp || !m || exp.awaitingSupply || errors.length) return;
    const main = exp.commanderId;
    const deputyId = save.loadout.deputyId && save.loadout.deputyId !== main ? save.loadout.deputyId : deputyOptions.find((d) => d.id !== main)?.id ?? '';
    const allyId = save.loadout.allyId && save.loadout.allyId !== main ? save.loadout.allyId : undefined;
    pushRestorePoint(save, `원정 ${exp.stage + 1}번째, ${m.name} 출격 직전`);
    discardSnapshot();
    setBriefing(false); setPickOps(false);
    setBattle({ mission: m, loadout: { mainCommanderId: main, deputyId, allyId, doctrineId: save.commanders[main]?.doctrine },
      level: levelFromExp(save.commanders[main]?.exp ?? 0, progression), unlockAll: false, speed: save.settings.defaultSpeed, difficulty: exp.difficulty, run: 0,
      research: save.account.research, allyLevel: levelFromExp(save.commanders[allyId ?? '']?.exp ?? 0, progression),
      mastery: { main: masteryFor(save, main, progression), ally: masteryFor(save, allyId, progression) },
      ascension: ascFor(save, main, allyId, progression),
      expedition: true, carry: exp.carry, supplies: exp.sortie?.length ? exp.sortie : undefined });
  };

  /* ── 심연 등반 ── */
  const clearsOf = (id: string) => save.missions[id]?.clears ?? 0;
  const abyssOpen = abyssUnlocked(clearsOf);
  const abyssMissions = abyssPool(missions, clearsOf);
  const startAbyssRun = () => {
    if (!abyssOpen || save.abyss) return;
    const run = startAbyss(abyssMissions, Math.floor(Math.random() * 2 ** 31), save.loadout.mainCommanderId, difficulty);
    if (run) commit({ ...save, abyss: run });
  };
  const launchAbyss = () => {
    const run = save.abyss;
    const m = run && missions.find((x) => x.id === run.missionId);
    if (!run || !m || run.awaitingRelic || errors.length) return;
    const main = run.commanderId;
    const deputyId = save.loadout.deputyId && save.loadout.deputyId !== main ? save.loadout.deputyId : deputyOptions.find((d) => d.id !== main)?.id ?? '';
    const allyId = save.loadout.allyId && save.loadout.allyId !== main ? save.loadout.allyId : undefined;
    pushRestorePoint(save, `심연 ${run.floor}층, ${m.name} 출격 직전`);
    discardSnapshot();
    setBriefing(false); setPickOps(false);
    setBattle({ mission: m, loadout: { mainCommanderId: main, deputyId, allyId, doctrineId: save.commanders[main]?.doctrine },
      level: levelFromExp(save.commanders[main]?.exp ?? 0, progression), unlockAll: false, speed: save.settings.defaultSpeed, difficulty: run.difficulty, run: 0,
      research: save.account.research, allyLevel: levelFromExp(save.commanders[allyId ?? '']?.exp ?? 0, progression),
      mastery: { main: masteryFor(save, main, progression), ally: masteryFor(save, allyId, progression) },
      ascension: ascFor(save, main, allyId, progression),
      carry: run.floor > 1 ? run.carry : undefined, abyss: { floor: run.floor, seed: run.seed, relics: [...run.relics] } });
  };
  const endAbyss = () => {
    const cur = saveRef.current;
    if (!cur.abyss) return;
    const cleared = cur.abyss.floor - 1;
    const c = closeAbyss(cur, cleared);
    commit(c.save);
    setNotice(`심연 등반을 끝냈습니다. ${cleared}층 돌파, 개척 데이터 +${c.bonus}`);
  };

  /* ── 5.20 개척 지도 ── */
  const frontierOpen = frontierUnlocked(clearsOf);
  const frontierMissions = frontierPool(missions, clearsOf);
  const startFrontierRun = () => {
    if (!frontierOpen || save.frontier) return;
    const run = startFrontier(frontierMissions, Math.floor(Math.random() * 2 ** 31), difficulty);
    if (run) { commit({ ...save, frontier: run }); setFrontierMap(true); }
  };
  const launchFrontier = (nodeId: string) => {
    const run = save.frontier;
    const node = run?.nodes.find((n) => n.id === nodeId);
    const m = node && missions.find((x) => x.id === node.missionId);
    if (!run || !node || !m || errors.length || !frontierAttackable(run).includes(nodeId)) return;
    const main = save.loadout.mainCommanderId;
    const deputyId = save.loadout.deputyId && save.loadout.deputyId !== main ? save.loadout.deputyId : deputyOptions.find((d) => d.id !== main)?.id ?? '';
    const allyId = save.loadout.allyId && save.loadout.allyId !== main ? save.loadout.allyId : undefined;
    commit({ ...save, frontier: { ...run, target: nodeId } });
    pushRestorePoint(save, `개척 지도 ${frontierNodeName(nodeId, node.kind)}, ${m.name} 출격 직전`);
    discardSnapshot();
    setBriefing(false); setPickOps(false); setFrontierMap(false);
    setBattle({ mission: m, loadout: { mainCommanderId: main, deputyId, allyId, doctrineId: save.commanders[main]?.doctrine },
      level: levelFromExp(save.commanders[main]?.exp ?? 0, progression), unlockAll: false, speed: save.settings.defaultSpeed, difficulty: run.difficulty, run: 0,
      research: save.account.research, allyLevel: levelFromExp(save.commanders[allyId ?? '']?.exp ?? 0, progression),
      mastery: { main: masteryFor(save, main, progression), ally: masteryFor(save, allyId, progression) },
      ascension: ascFor(save, main, allyId, progression),
      frontier: { nodeId, kinds: ownedKinds(run) } });
  };
  const endFrontier = () => {
    const cur = saveRef.current;
    if (!cur.frontier) return;
    const n = capturedCount(cur.frontier);
    const c = closeFrontier(cur, cur.frontier, false);
    commit(c.save);
    setFrontierMap(false);
    setNotice(`개척 지도를 끝냈습니다. ${n}곳 점령, 개척 데이터 +${c.bonus}`);
  };

  if (title) return <TitleScreen version={APP_VERSION} news={changelog[0]?.title} isNew={hasNewUpdate} onStart={() => setTitle(false)} />;

  // 아직 깨지 않은 작전 중 첫 번째 = 다음 작전
  const nextMissionId = missions.find((m) => m.mode !== 'endless' && chapterOf(m) > 0 && !isSideOp(m) && !(save.missions[m.id]?.clears))?.id;
  // 5.196 이야기 작전을 이기면 결과 화면에서 다음 이야기 작전의 출격 준비로 바로 간다 (특별 규칙이 걸린 판·따로 이어지는 도전은 제외)
  const storyBattle = !!battle && battle.mission.mode !== 'endless' && chapterOf(battle.mission) > 0 && !isSideOp(battle.mission)
    && !battle.expedition && !battle.abyss && !battle.frontier && !battle.daily && !battle.weekly && !battle.random;
  const nextStory = storyBattle && nextMissionId !== battle.mission.id ? missions.find((m) => m.id === nextMissionId && missionOpen(m, missions, (id) => save.missions[id]?.clears ?? 0)) : undefined;
  const goNextStory = () => {
    if (!nextStory) return;
    clearBattleSnapshot(); setBattle(null);
    setMissionId(nextStory.id); setDailyMode(false); setWeeklyMode(false); setRandomMode(false); setExpMode(false); setAbyssMode(false); setFrontierMode(false);
    setPickOps(true); setBriefing(true);
  };

  if (battle) {
    return <Suspense fallback={<BattleLoading mission={battle.mission} commanderId={battle.loadout.mainCommanderId} deputyId={battle.loadout.deputyId} allyId={battle.loadout.allyId} />}><BattleScreen key={battle.run} unitColor={activeUnitColor(save)} mission={battle.mission} loadout={battle.loadout} difficulty={battle.difficulty} defaultSpeed={battle.speed}
      commanderLevel={battle.level} unlockAll={battle.unlockAll} research={battle.research} allyLevel={battle.allyLevel} resume={battle.resume} resumeOld={battle.resumeOld} daily={battle.daily} random={battle.random} randomCmdr={battle.randomCmdr} marked={battle.marked} weekly={battle.weekly} mastery={battle.mastery} ascension={battle.ascension} expedition={battle.expedition} carry={battle.carry} supplies={battle.supplies} abyss={battle.abyss} frontier={battle.frontier}
      onFrontierBack={() => { clearBattleSnapshot(); setBattle(null); setExpMode(false); setAbyssMode(false); setFrontierMode(true); setPickOps(true); setFrontierMap(true); }}
      onAbyssContinue={() => { clearBattleSnapshot(); setBattle(null); setExpMode(false); setAbyssMode(true); setPickOps(true); }}
      onAbyssEnd={() => { clearBattleSnapshot(); setBattle(null); endAbyss(); }}
      prevBestWaves={saveRef.current.missions[battle.mission.id]?.bestWaves ?? 0}
      onFinish={(sum) => { clearBattleSnapshot(); return onFinish(sum); }}
      onRetry={battle.expedition || battle.abyss || battle.frontier ? undefined : () => retry()}
      onNext={nextStory ? { name: nextStory.name, go: goNextStory } : undefined}
      onRegroup={battle.expedition || battle.abyss || battle.frontier ? undefined : () => {
        clearBattleSnapshot(); setBattle(null);
        setMissionId(battle.mission.id); // 오늘의 작전·주간 작전·무작위는 고른 상태가 그대로 남아 있다
        setPickOps(true); setBriefing(true);
      }}
      onExit={() => { clearBattleSnapshot(); setBattle(null); if (wonStory.current && nextStory) setMissionId(nextStory.id); }} /></Suspense>;
  }

  const mainCmdr = commanderById.get(save.loadout.mainCommanderId);
  /* 5.197 화면 전체의 강조색 = 고른 사령관의 색 (look.css 의 --mc) */
  document.documentElement.style.setProperty('--mc', mainCmdr?.themeColor ?? '#4fd1e8');
  const flags = missionFlags({
    daily: dailyActive && daily ? { name: daily.twist.name, description: daily.twist.description, done: dailyDone === today } : null,
    weekly: weeklyActive && weekly ? { rules: weekly.rules, bonus: weeklyBonusPct, done: weeklyDone === weekly.week } : null,
    picked: pickedList.length ? { rules: pickedList, bonus: Math.round(rulesBonus(pickedList) * 100) } : null,
    randomBonus: randomActive ? Math.round((RANDOM_REWARD_MUL - 1) * 100) : undefined,
    randomCmdrBonus: randomCmdrOn ? Math.round((RANDOM_CMDR_MUL - 1) * 100) : undefined,
    marked: markedOn ? { name: MARKED_NAME, bonus: Math.round((MARKED_REWARD_MUL - 1) * 100), text: MARKED_TEXT } : undefined,
  });

  const heldName = snapshot && (() => {
    const t = Math.floor(snapshot.state.time);
    return `${missions.find((x) => x.id === snapshot.setup.missionId)?.name ?? '알 수 없는 작전'}, ${commanderById.get(snapshot.setup.loadout.mainCommanderId)?.name ?? ''}, ${Math.floor(t / 60)}분 ${t % 60}초 진행`;
  })();
  const askBox = askLaunch && heldName ? <KeepBattleAsk what={heldName} onClose={() => setAskLaunch(null)}
    onLaunch={() => { setAskLaunch(null); askLaunch(); }}
    onResume={() => { setAskLaunch(null); setBriefing(false); setPickOps(false); setFrontierMap(false); resumeBattle(); }} /> : null;

  if (briefing && mission) {
    preloadBattle(mission);
    return <>{askBox}<BriefingScreen mission={mission} save={save} difficulty={difficulty} unlockAll={unlockAll}
      onPick={pick} onDifficulty={(d) => { setDifficulty(d); saveDifficulty(d); }}
      onBack={() => setBriefing(false)} onLaunch={() => keepAsk(launch)} flags={flags}
      supplies={supplyOk} onSupplies={setSupplyPick}
      marked={markedCan ? { on: markedOn, toggle: () => { writeMarkedOff(markedOn); setMarkedOff(markedOn); } } : undefined}
      rules={rulesCan ? { picked: pickedList.map((r) => r.id), toggle: togglePickedRule, clear: () => { setPickedRules([]); writePickedRules([]); } } : undefined} /></>;
  }

  if (pickOps && frontierMap && save.frontier) {
    return <>{askBox}<FrontierScreen run={save.frontier} missions={missions} mainId={mainCmdr?.id} mainName={mainCmdr?.name ?? ''} accent={mainCmdr?.themeColor ?? '#4fd1e8'} disabled={errors.length > 0}
      onBack={() => setFrontierMap(false)} onAttack={(id) => keepAsk(() => launchFrontier(id))} onAbandon={endFrontier}
      squad={<SquadPicker save={save} mainId={save.loadout.mainCommanderId} onPick={pickSquad} />} /></>;
  }

  if (pickOps && mission) {
    preloadBattle(mission);
    return <>{askBox}<OpsScreen missions={missions} save={save} difficulty={difficulty} mission={mission}
      kind={frontierMode ? 'frontier' : abyssMode ? 'abyss' : expMode ? 'expedition' : dailyActive ? 'daily' : weeklyActive ? 'weekly' : randomActive ? 'random' : mission.mode === 'endless' ? 'endless' : 'story'}
      nextMissionId={nextMissionId} main={mainCmdr} flags={flags} disabled={errors.length > 0 || (!unlockAll && !missionOpen(mission, missions, clearsOfId))}
      daily={daily ? { missionName: daily.mission.name, twistName: daily.twist.name, done: dailyDone === today } : null}
      weekly={weekly ? { missionName: weekly.mission.name, ruleCount: weekly.rules.length, bonusPct: weeklyBonusPct, done: weeklyDone === weekly.week } : null}
      random={{ name: randomPick ? missions.find((m) => m.id === randomPick)?.name : undefined, bonusPct: Math.round((RANDOM_REWARD_MUL - 1) * 100) }}
      expedition={(() => {
        const ex = save.expedition;
        const next = ex ? missions.find((x) => x.id === ex.missionIds[ex.stage]) : undefined;
        const ready = expPool.length >= EXPEDITION_LEN;
        return {
          sub: ex ? `${ex.stage + 1}/${ex.missionIds.length}번째, ${next?.name ?? ''}` : ready ? '깬 작전 셋을 이어서' : `작전 ${EXPEDITION_LEN - expPool.length}개 더 깨면 열림`,
          tag: ex ? (ex.awaitingSupply ? '보급을 고를 차례' : '진행 중') : `완수 +${EXPEDITION_BONUS}`,
          alert: !!ex?.awaitingSupply,
          next, difficulty: ex?.difficulty,
          card: <ExpeditionCard inOps save={save} missions={missions} poolSize={expPool.length} difficulty={difficulty} disabled={errors.length > 0}
            supplies={expSupplyOk} onSupplies={setSupplyPick}
            mainName={mainCmdr?.name ?? ''} commanderName={(id) => commanderById.get(id)?.name ?? id}
            onStart={startExp} onLaunch={() => keepAsk(launchExp)}
            onSupply={(id) => save.expedition && commit({ ...save, expedition: pickSupply(save.expedition, id) })}
            onAbandon={() => save.expedition && commit(closeExpedition(save, save.expedition.stage, false))}
            squad={ex ? <SquadPicker save={save} mainId={ex.commanderId} onPick={pickSquad} /> : undefined} />,
          cta: !ex ? { label: ready ? (expSupplyOk.length ? `원정 시작 (데이터 -${suppliesPrice(expSupplyOk) * EXPEDITION_SUPPLY_MUL})` : '원정 시작') : '아직 열리지 않음', disabled: !ready, onClick: startExp }
            : ex.awaitingSupply ? { label: '보급을 먼저 고르세요', disabled: true, onClick: () => {} }
            : { label: `「${next?.name ?? ''}」 출격`, disabled: !next, onClick: () => keepAsk(launchExp) },
        };
      })()}
      abyss={(() => {
        const run = save.abyss;
        const next = run ? missions.find((x) => x.id === run.missionId) : undefined;
        return {
          sub: run ? `${run.floor}층, ${next?.name ?? ''}` : abyssOpen ? (save.records?.abyssBest ? `최고 ${save.records.abyssBest}층` : '아직 기록 없음') : '3장을 끝내면 열림',
          tag: run ? (run.awaitingRelic ? '유물을 고를 차례' : isBossFloor(run.floor) ? '보스 층' : '등반 중') : abyssOpen ? '끝없는 도전' : `10층 +${abyssBonus(10)}`,
          alert: !!run?.awaitingRelic, locked: !abyssOpen,
          next, difficulty: run?.difficulty,
          card: <AbyssCard save={save} missions={missions} unlocked={abyssOpen} difficulty={difficulty}
            mainName={mainCmdr?.name ?? ''} commanderName={(id) => commanderById.get(id)?.name ?? id}
            onPickRelic={(id) => save.abyss && commit({ ...save, abyss: pickRelic(save.abyss, id) })}
            onAbandon={endAbyss}
            squad={run ? <SquadPicker save={save} mainId={run.commanderId} onPick={pickSquad} /> : undefined} />,
          cta: !run ? { label: abyssOpen ? '등반 시작' : '아직 열리지 않음', disabled: !abyssOpen || abyssMissions.length === 0, onClick: startAbyssRun }
            : run.awaitingRelic ? { label: '유물을 먼저 고르세요', disabled: true, onClick: () => {} }
            : { label: `${run.floor}층 「${next?.name ?? ''}」 출격`, disabled: !next, onClick: () => keepAsk(launchAbyss) },
        };
      })()}
      frontier={(() => {
        const run = save.frontier;
        return {
          sub: run ? `${capturedCount(run)}곳 점령, 신호 ${run.signals}` : frontierOpen ? (save.records?.frontierConquests ? `정복 ${save.records.frontierConquests}번` : '지역을 점령해 거점까지') : '5장을 끝내면 열림',
          tag: run ? '진행 중' : frontierOpen ? '긴 도전' : `정복 +${FRONTIER_CONQUEST_BONUS}`,
          locked: !frontierOpen,
          card: <FrontierCard save={save} unlocked={frontierOpen} difficulty={difficulty} poolSize={frontierMissions.length} />,
          cta: run ? { label: '지도 열기', disabled: false, onClick: () => setFrontierMap(true) }
            : { label: frontierOpen ? '새 지도 만들기' : '아직 열리지 않음', disabled: !frontierOpen || frontierMissions.length === 0, onClick: startFrontierRun },
        };
      })()}
      onPick={(kind, id) => {
        if (kind === 'frontier') { setFrontierMode(true); setAbyssMode(false); setExpMode(false); return; }
        setFrontierMode(false);
        if (kind === 'abyss') { setAbyssMode(true); setExpMode(false); return; }
        setAbyssMode(false);
        if (kind === 'expedition') { setExpMode(true); return; }
        setExpMode(false);
        if (kind === 'random') { rollRandom(); return; }
        if (kind === 'daily' && daily) { setMissionId(daily.mission.id); setDailyMode(true); setWeeklyMode(false); setRandomMode(false); return; }
        if (kind === 'weekly' && weekly) { setMissionId(weekly.mission.id); setWeeklyMode(true); setDailyMode(false); setRandomMode(false); return; }
        if (id) { setMissionId(id); setDailyMode(false); setWeeklyMode(false); setRandomMode(false); }
      }}
      onBack={() => setPickOps(false)} onNext={() => setBriefing(true)} /></>;
  }

  if (archive) {
    return <Suspense fallback={<ScreenLoading label="기록 보관소를 여는 중" />}><ArchiveScreen save={save} onBack={() => setArchive(false)} /></Suspense>;
  }
  if (records) {
    return <Suspense fallback={<ScreenLoading label="기록을 불러오는 중" />}><RecordsScreen save={save} onBack={() => setRecords(false)} /></Suspense>;
  }

  if (growth) {
    return <Suspense fallback={<ScreenLoading label="성장 화면을 불러오는 중" />}><GrowthScreen save={save} initialCommanderId={save.loadout.mainCommanderId} onCommit={(n) => commit(n)} onBack={() => setGrowth(false)} /></Suspense>;
  }

  // 5.196 바로 출격: 한 번이라도 싸워 본 뒤에는, 지금 고른 작전으로 지난 편성 그대로 나간다. 따로 이어지는 도전은 제 화면에서 출격한다
  const canQuick = !!mission && !errors.length && !snapshot && (save.records?.battles ?? 0) > 0 && !frontierMode && !abyssMode && !expMode
    && !supplyOk.length && (unlockAll || missionOpen(mission, missions, clearsOfId));
  // 처음 하는 작전은 출격 전 교신을 놓치지 않게 출격 준비 화면으로 보낸다
  const quickKnown = !!mission && clearsOfId(mission.id) > 0;
  const quickSquad = [difficultyOf(difficulty).label, deputyOptions.find((d) => d.id === save.loadout.deputyId)?.name, commanderById.get(save.loadout.allyId ?? '')?.name ?? '단독'].filter(Boolean).join(', ');

  // 지금 살 수 있는 연구가 있으면 성장 버튼에 점 표시
  const canResearch = researchNodes.some((n) => {
    const r = save.account.research[n.id] ?? 0;
    return r < n.maxRank && (n.costPerRank[r] ?? Infinity) <= save.account.frontierData
      && (n.requires ?? []).every((q) => (save.account.research[q.nodeId] ?? 0) >= q.rank)
      && (!n.requiresMission || (save.missions[n.requiresMission]?.clears ?? 0) > 0);
  });
  // 3.20 안 쓴 숙련 점수가 있으면 점 표시 (4.67: 주력뿐 아니라 어느 사령관이든)
  const freeOf = (id: string) => { const p = save.commanders[id]; return p ? freeMasteryOf(p.exp, p.mastery, progression) : 0; };
  const freeMastery = commanders.reduce((n, c) => n + freeOf(c.id), 0);

  return (
    <div className="hq">
      <header className="hq-top">
        <h1 className="hq-brand" aria-label="포르타 아스트라"><span className="brand-logo">PORTA ASTRA</span></h1>
        <span className="hq-fund" aria-label={`개척 데이터 ${save.account.frontierData}`}><CountUp value={save.account.frontierData} />개척 데이터</span>
        <nav className="hq-nav">
          <DailyGoalsCard save={save} date={today} origins={ORIGIN_REFS} />
          <button data-sfx="open" onClick={() => setGrowth(true)}>성장{(canResearch || freeMastery > 0) && <i className="hq-dot" aria-label={canResearch ? '연구 가능' : '숙련 점수 남음'} />}</button>
          <button data-sfx="open" onClick={() => setArchive(true)}>보관소</button>
          <button data-sfx="open" onClick={() => setRecords(true)}>기록{(save.achievements && Object.keys(save.achievements).length) ? <span className="tnum hq-count">{Object.keys(save.achievements).length}</span> : null}</button>
          <button data-sfx="open" onClick={openLog}>v{APP_VERSION}{hasNewUpdate && <i className="hq-dot" aria-label="새 업데이트" />}</button>
          <button data-sfx="open" aria-label="설정" onClick={() => setShowSettings(true)}><Icon name="gear" size={20} /></button>
        </nav>
      </header>

      <div className="hq-left">
      {latest && <UpdateBanner latest={latest} />}

      {askBox}
      {heldName && (
          <div style={{ ...S.notice, borderColor: 'var(--accent)' }} role="status">
            <span>
              <b style={{ display: 'block' }}>끝내지 못한 작전이 있습니다.</b>{heldName}
            </span>
            <span style={{ display: 'flex', gap: 8 }}>
              <button style={{ ...S.btnSm, background: 'var(--accent)', color: 'var(--accent-ink)' }} onClick={resumeBattle}>이어 하기</button>
              <button style={{ ...S.btnSm, ...(armDiscard ? { borderColor: '#ff6b6b', color: '#ff6b6b' } : {}) }}
                onClick={() => { if (armDiscard) { setArmDiscard(false); discardSnapshot(); } else { setArmDiscard(true); setTimeout(() => setArmDiscard(false), 2500); } }}>
                {armDiscard ? '한 번 더 누르면 버림' : '버리기'}
              </button>
            </span>
          </div>
      )}

      {notice && (
        <div style={S.notice}>
          <span>{notice}</span>
          <button style={S.btnSm} onClick={() => setNotice(undefined)}>확인</button>
        </div>
      )}

      {errors.length > 0 && <div style={{ ...S.notice, borderColor: '#ff6b6b' }} role="alert"><span>데이터 오류가 있어 출격할 수 없습니다. 설정 창에서 내용을 확인하세요.</span></div>}

        <CommanderPicker commanders={commanders} selectedId={save.loadout.mainCommanderId} randomOn={randomCmdrOn} randomId={randomCmdr}
          randomBonus={Math.round((RANDOM_CMDR_MUL - 1) * 100)} recentIds={[...new Set((save.records?.history ?? []).map((h) => h.c))]}
          levelOf={(id) => levelFromExp(save.commanders[id]?.exp ?? 0, progression)} freeOf={freeOf} ascOf={(id) => ascensionOf(id, save.commanders[id]?.exp ?? 0, progression)} abyssOf={(id) => save.records?.abyssBestBy?.[id] ?? 0} onPick={(id) => pick('main', id)} onRoll={rollCommander} />
      </div>

      <div className="hq-right">
        {mainCmdr && (() => {
          const exp = save.commanders[mainCmdr.id]?.exp ?? 0;
          const a = progression.expToReachLevel[mainLevel] ?? 0, b = progression.expToReachLevel[mainLevel + 1];
          const ratio = b === undefined ? 1 : Math.max(0, Math.min(1, (exp - a) / Math.max(1, b - a)));
          return <CommanderDossier key={mainCmdr.id} c={mainCmdr} level={mainLevel} doctrineId={save.commanders[mainCmdr.id]?.doctrine} expRatio={b === undefined ? undefined : ratio} medal={medalOf(save.commanders[mainCmdr.id]?.exp ?? 0, progression).tier} abyssBest={save.records?.abyssBestBy?.[mainCmdr.id] ?? 0} />;
        })()}
      </div>

      {mission && (
        <div className="hq-pick">
          <ol className="hq-steps" aria-label="출격 순서">
            <li aria-current="step"><b>사령관</b><span>{randomCmdrOn ? `무작위, 보상 +${Math.round((RANDOM_CMDR_MUL - 1) * 100)}%` : mainCmdr?.name ?? ''}</span></li>
            <li><b>작전</b><span>{frontierMode && save.frontier ? `개척 지도, ${capturedCount(save.frontier)}곳 점령` : abyssMode && save.abyss ? `심연 등반 ${save.abyss.floor}층${save.abyss.awaitingRelic ? ', 유물을 고를 차례' : ''}` : save.expedition?.awaitingSupply ? '원정: 보급을 고를 차례' : expMode && save.expedition ? `원정 ${save.expedition.stage + 1}/${save.expedition.missionIds.length}` : mission.name}</span></li>
            <li><b>출격 준비</b><span>{canQuick ? quickSquad : '부관, 아군, 난이도'}</span></li>
          </ol>
          {canQuick && <button className="hq-quick" data-sfx="confirm" onClick={() => { if (quickKnown) keepAsk(launch); else { setPickOps(true); setBriefing(true); } }}><span>{quickKnown ? '바로 출격' : '출격 준비로'}</span><small>{mission.name}</small></button>}
          <button className="cta" data-sfx="open" disabled={errors.length > 0} onClick={() => setPickOps(true)}>작전 고르기</button>
        </div>
      )}

      {showSettings && (
        <div className="modal-back" onClick={() => setShowSettings(false)}>
          <div className="modal set-modal" role="dialog" aria-label="설정" onClick={(e) => e.stopPropagation()}>
            <header><b>설정</b><button className="ghost" data-sfx="back" onClick={() => setShowSettings(false)}>닫기</button></header>
            <div className="modal-body">
          {issues.length > 0 && (
            <div style={S.issues} role="alert">
              <b style={{ color: errors.length ? '#ff6b6b' : '#f0c03c' }}>데이터 점검: 오류 {errors.length}, 경고 {issues.length - errors.length}</b>
              {issues.map((i, k) => (
                <div key={k} style={{ color: i.level === 'error' ? '#ff6b6b' : '#f0c03c', fontSize: 14 }}>
                  [{i.where}] {i.message}
                </div>
              ))}
            </div>
          )}

          <h3 className="set-h">화면</h3>
          <div className="set-row">
            <div><b>그래픽 품질</b><span>{{ high: '3D 화면을 가장 곱게 그립니다. 기기가 뜨거워지면 낮춥니다.', normal: '화질과 속도의 균형. 권장.', saver: '그림자와 빛 효과를 줄이고 해상도를 낮춰 발열과 배터리를 아낍니다.' }[gfx]} 이 기기에만, 다음 전투부터.</span></div>
            <div className="seg" role="radiogroup" aria-label="그래픽 품질">
              {(['high', 'normal', 'saver'] as GfxQuality[]).map((q) => (
                <button key={q} role="radio" aria-checked={gfx === q} onClick={() => { setGfx(q); saveGfx(q); }}>{GFX_LABEL[q]}</button>
              ))}
            </div>
          </div>
          <div className="set-row set-col">
            <div><b>3D 화면 방향</b><span>{({ frontier: '황토 평원, 3D 중계탑, 푸른 아군. 기본.', base: '예전 화면.', clean: '실사 3D를 살리고 아군(파랑), 적(주황), 목표 빛기둥을 뚜렷하게.', night: '어둠 속에 유닛, 목표, 포격만 빛납니다.', paint: '먹선 윤곽으로 그린 그림처럼.' } as Record<Look3D, string>)[look]} 다음 전투부터.</span></div>
            <div className="seg" role="radiogroup" aria-label="3D 화면 방향">
              {(Object.keys(LOOKS) as Look3D[]).map((k) => (
                <button key={k} role="radio" aria-checked={look === k} onClick={() => { setLook(k); saveLook(k); }}>{LOOKS[k].label}</button>
              ))}
            </div>
          </div>
          <div className="set-row">
            <div><b>초당 장면 수 표시</b><span>전투 화면 구석에 화면이 1초에 몇 번 그려지는지 띄웁니다. 느려질 때 원인을 찾는 용도.</span></div>
            <div className="seg" role="radiogroup" aria-label="초당 장면 수 표시">
              <button role="radio" aria-checked={!fpsMeter} onClick={() => { setFpsMeter(false); saveFpsMeter(false); }}>끔</button>
              <button role="radio" aria-checked={fpsMeter} onClick={() => { setFpsMeter(true); saveFpsMeter(true); }}>켬</button>
            </div>
          </div>
          <div className="set-row">
            <div><b>가득 찬 체력 막대</b><span>{hideHp ? '체력이 가득 찬 병력은 골라 놓아도 체력 막대를 숨깁니다. 다치면 바로 나타납니다.' : '골라 놓은 병력은 체력이 가득 차 있어도 체력 막대를 보여 줍니다.'} 이 기기에만, 바로 적용.</span></div>
            <div className="seg" role="radiogroup" aria-label="가득 찬 체력 막대">
              <button role="radio" aria-checked={!hideHp} onClick={() => pickHideHp(false)}>보이기</button>
              <button role="radio" aria-checked={hideHp} onClick={() => pickHideHp(true)}>숨기기</button>
            </div>
          </div>
          <h3 className="set-h">조작</h3>
          <div className="set-row">
            <div><b>땅 누르기 기본</b><span>{tapAttack ? '빈 땅을 누르면 가는 길의 적과 싸우며 갑니다. 적을 무시하고 가거나 물러날 때는 왼쪽 아래 [이동]이나 [후퇴]를 쓰세요.' : '빈 땅을 누르면 적을 무시하고 그곳으로 갑니다. 싸우며 가려면 왼쪽 아래 [공격 이동]을 누른 뒤 땅을 누르세요.'} 이 기기에만, 바로 적용.</span></div>
            <div className="seg" role="radiogroup" aria-label="땅 누르기 기본">
              <button role="radio" aria-checked={!tapAttack} onClick={() => { setTapAttack(false); saveTapAttack(false); }}>이동</button>
              <button role="radio" aria-checked={tapAttack} onClick={() => { setTapAttack(true); saveTapAttack(true); }}>공격 이동</button>
            </div>
          </div>
          <h3 className="set-h">안내</h3>
          <div className="set-row">
            <div><b>첫 미션 안내</b><span>작전 1에서 조작법을 차례로 알려 줍니다. 켜면 사령관 고유 장치 안내도 다시 나옵니다.</span></div>
            <div className="seg" role="radiogroup" aria-label="첫 미션 안내">
              <button role="radio" aria-checked={!tutorialDone()} onClick={() => { if (tutorialDone()) { setTutorialDone(false); resetMechanicTried(); setNotice('다음에 작전 1을 시작하면 첫 미션 안내가 나옵니다. 사령관 고유 장치 안내도 다시 나옵니다.'); } }}>켬</button>
              <button role="radio" aria-checked={tutorialDone()} onClick={() => { if (!tutorialDone()) { setTutorialDone(true); setNotice('첫 미션 안내를 껐습니다.'); } }}>끔</button>
            </div>
          </div>
          <SoundPanel />
          <h3 className="set-h">조작</h3>
          <KeyBindPanel />
          <SyncPanel sync={sync} />

          <h3 className="set-h">진행 백업</h3>
          <span style={S.dim}>진행을 파일이나 글자 코드로 따로 보관합니다. 연동 없이 다른 기기로 옮길 때도 씁니다.</span>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button style={S.btn} onClick={() => downloadSaveFile(save)}>파일로 저장</button>
            <button style={S.btn} onClick={() => fileRef.current?.click()}>파일에서 불러오기</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void onImport(f); e.target.value = ''; }} />
          </div>
          <BackupCode save={save} onRestore={(text) => {
            const r = importSaveJson(text, { maxLevel: progression.maxCommanderLevel });
            if (!r.ok) return r.error;
            pushRestorePoint(save, '백업 코드로 되살리기 직전');
            commit(reconcileSave(r.data, ctx));
            setNotice('백업 코드의 진행으로 바꿨습니다. 되돌리려면 설정의 「되돌리기 지점」을 쓰세요.');
            return null;
          }} />
          <RestorePoints onRestore={(i) => {
            const r = readRestorePoint(i, { maxLevel: progression.maxCommanderLevel });
            if (!r.ok) { setNotice(r.error); return; }
            pushRestorePoint(save, '되돌리기 직전');
            commit(reconcileSave(r.data, ctx));
            setNotice('선택한 지점으로 진행을 되돌렸습니다. 되돌리기 직전 상태도 지점으로 남겨 두었습니다.');
          }} />
          <label style={{ ...S.toggle, borderColor: unlockAll ? '#f0c03c' : '#2c3848' }}>
            <input type="checkbox" checked={unlockAll} onChange={(e) => setUnlockAll(e.target.checked)}
              style={{ width: 26, height: 26, accentColor: '#f0c03c' }} />
            <span>
              테스트: 모든 병종·스킬 해금
              <span style={{ ...S.dim, display: 'block' }}>
                {unlockAll ? '켜짐. 이번 출격은 보상이 없습니다' : `현재 주력 사령관 ${mainLevel}레벨 기준으로 해금`}
              </span>
            </span>
          </label>
          <ScreenInfo />
            </div>
          </div>
        </div>
      )}

      {showLog && <Suspense fallback={null}><ChangelogModal lastSeenVersion={save.lastSeenGameVersion} onClose={closeLog} /></Suspense>}
    </div>
  );
}

/** (2.0) 되돌리기 지점: 출격 직전 세이브 최근 5개. 잘못 누르지 않게 두 번 눌러야 되돌린다 */
function RestorePoints({ onRestore }: { onRestore: (i: number) => void }) {
  const [armed, setArmed] = useState<number | null>(null);
  const list = listRestorePoints();
  if (list.length === 0) return null;
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      <b style={{ fontSize: 16 }}>되돌리기 지점</b>
      <span style={S.dim}>출격하거나 진행을 바꾸기 직전의 상태를 최근 5개까지 남깁니다.</span>
      {list.map((p, i) => (
        <div key={p.at + i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ flex: 1, fontSize: 14 }}>{p.label}<br /><span style={S.dim}>{new Date(p.at).toLocaleString('ko-KR')}</span></span>
          <button style={{ ...S.btn, minHeight: 48, borderColor: armed === i ? '#f0c03c' : '#2c3848' }}
            onClick={() => { if (armed === i) { setArmed(null); onRestore(i); } else setArmed(i); }}>
            {armed === i ? '한 번 더 눌러 되돌리기' : '되돌리기'}
          </button>
        </div>
      ))}
    </div>
  );
}

/** 화면 문제 신고용: 실제 보이는 화면 크기·배율·브라우저 */
function ScreenInfo() {
  const [, tick] = useState(0);
  useEffect(() => {
    const on = () => tick((x) => x + 1);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  const vv = window.visualViewport;
  const ua = navigator.userAgent;
  const browser = /SamsungBrowser/.test(ua) ? '삼성 인터넷' : /CriOS|Chrome/.test(ua) ? '크롬'
    : /Safari/.test(ua) ? '사파리' : '기타';
  const standalone = window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  return (
    <div style={{ ...S.dim, fontSize: 13 }}>
      화면 {Math.round(vv?.width ?? innerWidth)}×{Math.round(vv?.height ?? innerHeight)} · 배율 {devicePixelRatio} · {browser}{standalone ? ' (홈 화면 앱)' : ''}
      <br />화면이 잘리면 이 줄과 함께 스크린샷을 보내 주세요
    </div>
  );
}



const S = {
  root: { height: '100%', display: 'flex', flexDirection: 'column' },
  top: { display: 'flex', alignItems: 'center', gap: 18, padding: '8px 18px', borderBottom: '1px solid #202a38', background: '#121924' },
  main: { flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 18, padding: 18, overflow: 'hidden' },
  col: { display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto', touchAction: 'pan-y' },
  h3: { margin: '6px 0 2px', fontSize: 16 },
  dim: { color: '#8a95a5', fontSize: 14, fontWeight: 400 },
  small: { fontSize: 14, color: '#c3ccd8', lineHeight: 1.4 },
  btn: { minHeight: 52, padding: '0 18px', fontSize: 16, background: 'transparent', color: '#f3f5f8', border: '1px solid rgba(214, 224, 232, 0.3)', borderRadius: 3, font: 'inherit' },
  btnSm: { minHeight: 48, minWidth: 72, background: 'rgba(255,255,255,0.1)', color: 'var(--ink)', border: 'none', font: 'inherit' },
  toggle: { flexShrink: 0, display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, padding: '8px 14px', background: '#121924', border: '2px solid', borderRadius: 3, fontSize: 15 },
  dot: { position: 'absolute', top: 6, right: 6, width: 10, height: 10, borderRadius: 6, background: '#ff6b6b' },
  notice: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, margin: '10px 0 0', padding: '6px 6px 6px 14px', background: 'rgba(16,24,36,0.92)', border: '1px solid var(--line-strong)' },
  mission: { display: 'grid', gap: 2, padding: '10px 14px', background: '#121924', border: '1px solid #263141', borderRadius: 3 },
  issues: { display: 'grid', gap: 4, padding: 12, background: '#101722', borderRadius: 3, maxHeight: 260, overflowY: 'auto', flexShrink: 0 },
} satisfies Record<string, CSSProperties>;
