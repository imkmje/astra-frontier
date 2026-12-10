/**
 * 0.1.0 임시 첫 화면 — "데이터 점검 · 편성" 화면.
 * (옛 설명) 전투 화면(BattlefieldCanvas)이 붙기 전까지, 데이터가 제대로 읽히는지와
 * 주력/부관 편성 · 세이브 · 업데이트 기록이 동작하는지 확인하는 용도.
 */
import { originName } from '../data/origins';
import { Icon } from './Icon';
import { groupByOrigin } from '../data/origins';
import { Suspense, lazy, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { CHAPTERS, chapterOf } from '../data/chapters';
import { applyBattleRecords } from '../store/records';
import { unitColorById } from '../data/cosmetics';
import { doctrineOf } from '../engine/doctrine';
import {
  commanderById, commanders, deputyOptions, missions, researchNodes, progression, validateRegistry,
} from '../data/registry';
import { APP_VERSION, compareSemver } from '../engine/version';
import {
  loadSave, writeSave, downloadSaveFile, importSaveJson, reconcileSave, markChangelogSeen,
  levelFromExp, expRecipients, applyEndlessResult, applyMissionResult, type LoadResult, type MissionResultOutput,
  partialRewardRatio, pushRestorePoint, masteryFor, listRestorePoints, readRestorePoint,
} from '../store/saveManager';
import type { BattleState, Difficulty, Loadout, MissionDef, SaveData } from '../engine/types';
import { difficultyOf } from '../engine/difficulty';
import { BriefingScreen, loadDifficulty, saveDifficulty } from './BriefingScreen';
import { DAILY_REWARD_MUL, dailyOperation, todayKey } from '../data/daily';
import { combineRules, weekKey, weeklyOperation } from '../data/weekly';
import { masteryPoints, masteryUsed, type MasteryAlloc } from '../data/mastery';
import { RANDOM_REWARD_MUL, pickRandomMission, randomPool, readRandomPick, writeRandomPick } from '../data/randomOp';
import { RANDOM_CMDR_MUL, pickRandomCommander, randomCmdrActive, readRandomCmdr, writeRandomCmdr } from '../data/randomCommander';

const DAILY_KEY = 'astra-frontier.dailyDone';
const readDailyDone = () => { try { return localStorage.getItem(DAILY_KEY) ?? ''; } catch { return ''; } };
const WEEKLY_KEY = 'astra-frontier.weeklyDone';
const readWeeklyDone = () => { try { return localStorage.getItem(WEEKLY_KEY) ?? ''; } catch { return ''; } };
import { BackupCode, SyncPanel, useCloudSync } from './SyncPanel';
import { SoundPanel } from './SoundPanel';
import { Portrait } from './Portrait';
import { CommanderDossier } from './CommanderDossier';
import { LOOKS, currentLook, saveLook, type Look3D } from '../render3d/looks';
import { GFX_LABEL, loadFpsMeter, loadGfx, saveFpsMeter, saveGfx, type GfxQuality } from '../store/gfx';
import type { FinishResult } from './BattleScreen';
import { sfx, type UiSound } from '../audio/sfx';
import { ScreenLoading } from './ScreenLoading';
import { CampaignMap } from './CampaignMap';

// 첫 화면에 꼭 필요하지 않은 화면은 쓸 때 받아 온다 (첫 접속 파일을 가볍게)
const BattleScreen = lazy(() => import('./BattleScreen').then((m) => ({ default: m.BattleScreen })));
const RecordsScreen = lazy(() => import('./RecordsScreen').then((m) => ({ default: m.RecordsScreen })));
const GrowthScreen = lazy(() => import('./GrowthScreen').then((m) => ({ default: m.GrowthScreen })));
const ChangelogModal = lazy(() => import('./ChangelogModal').then((m) => ({ default: m.ChangelogModal })));
/** 전투 화면을 미리 받아 두기 (작전 개요를 여는 순간 부른다) */
export const preloadBattle = () => { void import('./BattleScreen'); };
import { setTutorialDone, tutorialDone } from './TutorialCoach';
import { resetMechanicTried } from './mechanicHint';
import { clearBattleSnapshot, loadBattleSnapshot, type BattleSnapshot } from '../store/battleSnapshot';
import { decodeBugReport } from '../store/bugReport';
import { UpdateBanner, useLatestVersion } from './UpdateBanner';
import type { BattleSummary } from './ResultModal';

const commanderIds = commanders.map((c) => c.id);
/** 고른 부대 색 (도전 과제를 이뤘을 때만) */
const activeUnitColor = (save: SaveData) => {
  const c = unitColorById(save.settings.unitColor);
  return c && (!c.achievement || save.achievements?.[c.achievement]) ? c.color : undefined;
};
const chapterMissionIds: Record<number, string[]> = {};
for (const m of missions) { const ch = chapterOf(m); if (ch > 0) (chapterMissionIds[ch] ??= []).push(m.id); }
const ctx = {
  commanderIds,
  researchNodeIds: researchNodes.map((r) => r.id),
  extraDeputyIds: deputyOptions.map((d) => d.id).filter((id) => !commanderIds.includes(id)),
  mainCommanderId: commanderIds[0] ?? '',
  deputyId: deputyOptions.find((d) => d.id !== commanderIds[0])?.id ?? '',
  maxLevel: progression.maxCommanderLevel,
};

export default function App() {
  const [initial] = useState<LoadResult>(() => loadSave(ctx));
  const [save, setSave] = useState<SaveData>(initial.save);
  const [notice, setNotice] = useState<string | undefined>(initial.message);
  const [showLog, setShowLog] = useState(false);
  // 처음 열면 '다음 작전'(아직 깨지 않은 첫 작전)을 골라 둔다. 다 깼으면 첫 작전
  const [missionId, setMissionId] = useState(() => {
    const s0 = initial.save;
    return missions.find((m) => m.mode !== 'endless' && chapterOf(m) > 0 && !(s0.missions[m.id]?.clears))?.id ?? missions[0]?.id ?? '';
  });
  // 출격 시점의 편성을 고정한다: 전투 중에 기기 연동으로 세이브가 바뀌어도 전투가 다시 시작되지 않게
  const [battle, setBattle] = useState<{ mission: MissionDef; loadout: Loadout; level: number; unlockAll: boolean; speed: 1 | 2; difficulty: Difficulty; run: number; research: Record<string, number>; allyLevel: number; resume?: BattleState; daily?: { date: string; twistId: string }; random?: boolean; randomCmdr?: boolean; weekly?: { week: string; ruleIds: string[] }; mastery?: { main?: MasteryAlloc; ally?: MasteryAlloc } } | null>(null);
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
      __startBattle: (missionId: string, mainCommanderId: string, allyId?: string) => {
        const m = missions.find((q) => q.id === missionId);
        if (!m) return false;
        const deputyId = commanders.find((c) => c.id !== mainCommanderId && c.id !== allyId)?.id ?? mainCommanderId;
        setBattle({ mission: m, loadout: { mainCommanderId, deputyId, allyId }, level: 10, unlockAll: true, speed: 1, difficulty: 'normal', run: 0, research: {}, allyLevel: 10 });
        return true;
      },
    });
  }, []);
  const [briefing, setBriefing] = useState(false);
  const [dailyMode, setDailyMode] = useState(false);
  const [weeklyMode, setWeeklyMode] = useState(false);
  const [weeklyDone, setWeeklyDone] = useState(readWeeklyDone);
  const [randomMode, setRandomMode] = useState(false);
  const [randomPick, setRandomPick] = useState(readRandomPick);
  const [randomCmdr, setRandomCmdr] = useState(readRandomCmdr);
  const [armDiscard, setArmDiscard] = useState(false);
  const [gfx, setGfx] = useState<GfxQuality>(loadGfx);
  const [fpsMeter, setFpsMeter] = useState<boolean>(loadFpsMeter);
  const [dailyDone, setDailyDone] = useState(readDailyDone);
  const [growth, setGrowth] = useState(false);
  const [records, setRecords] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [pickOps, setPickOps] = useState(false);
  const [look, setLook] = useState<Look3D>(currentLook);
  const [difficulty, setDifficulty] = useState<Difficulty>(loadDifficulty);
  // 테스트 옵션: 레벨과 무관하게 모든 병종·스킬 해금. 켜면 보상 없음 (세이브에 저장하지 않음)
  const [unlockAll, setUnlockAll] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const issues = useMemo(() => validateRegistry(), []);

  const hasNewUpdate = save.lastSeenGameVersion === null || compareSemver(APP_VERSION, save.lastSeenGameVersion) > 0;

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
    commit(reconcileSave(r.data, ctx));
    setNotice('세이브를 불러왔습니다.');
  };

  const errors = issues.filter((i) => i.level === 'error');
  const mission = missions.find((m) => m.id === missionId);

  const mainLevel = levelFromExp(save.commanders[save.loadout.mainCommanderId]?.exp ?? 0, progression);
  const today = todayKey();
  const daily = dailyOperation(today, missions, mainLevel);
  const dailyActive = dailyMode && !!daily && daily.mission.id === missionId;
  const thisWeek = weekKey();
  const weekly = weeklyOperation(thisWeek, missions, mainLevel);
  const weeklyActive = weeklyMode && !dailyActive && !!weekly && weekly.mission.id === missionId;
  const weeklyBonusPct = weekly ? Math.round((combineRules(weekly.rules).rewardMul - 1) * 100) : 0;
  const randomActive = randomMode && !dailyActive && !weeklyActive && !!randomPick && randomPick === missionId;
  /** 무작위 전장: 뽑아 둔 작전이 있으면 그것, 없으면 새로 뽑는다 */
  const rollRandom = () => {
    const pool = randomPool(missions, mainLevel, (id) => save.missions[id]?.clears ?? 0, unlockAll);
    let id = randomPick && pool.some((m) => m.id === randomPick) ? randomPick : '';
    if (!id) { id = pickRandomMission(pool, Math.random(), missionId)?.id ?? ''; writeRandomPick(id); setRandomPick(id); }
    if (!id) return;
    setMissionId(id); setDailyMode(false); setWeeklyMode(false); setRandomMode(true);
  };

  const randomCmdrOn = randomCmdrActive(randomCmdr, save.loadout.mainCommanderId);
  /** 무작위 사령관: 뽑아 둔 사령관이 있으면 그것으로 돌아가고, 없으면 새로 뽑는다 */
  const rollCommander = () => {
    let id = randomCmdr && commanderIds.includes(randomCmdr) ? randomCmdr : '';
    if (!id) { id = pickRandomCommander(commanderIds, Math.random(), save.loadout.mainCommanderId); writeRandomCmdr(id); setRandomCmdr(id); }
    if (id && id !== save.loadout.mainCommanderId) pick('main', id);
  };

  const onFinish = (summary: BattleSummary): FinishResult => {
    const mission = battle?.mission;
    const save = saveRef.current;
    if (!mission || !battle) return { reward: summary.reward, levelUps: [] };
    // 부관이 사령관이기도 하면 50%, AI 협동 사령관도 50% (3.36.1)
    const ids = expRecipients(battle.loadout, commanderIds).map((r) => r.id);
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
      const weeklyBonus = !!battle.weekly && summary.outcome === 'victory' && readWeeklyDone() !== battle.weekly.week;
      const weeklyMul = weeklyBonus ? combineRules(weekly?.week === battle.weekly!.week ? weekly.rules : []).rewardMul : 1;
      if (weeklyBonus) { try { localStorage.setItem(WEEKLY_KEY, battle.weekly!.week); } catch { /* 무시 */ } setWeeklyDone(battle.weekly!.week); }
      out = applyMissionResult(save, {
        missionId: mission.id, commanderIds: ids, rewards: mission.rewards, clearTimeSec: summary.time,
        victory: summary.outcome === 'victory', progression,
        ratio: summary.outcome === 'victory' ? 1 : partialRewardRatio(summary.outcome, summary.progress ?? 0),
        rewardMul: difficultyOf(battle.difficulty).rewardMul * (dailyBonus ? DAILY_REWARD_MUL : 1) * weeklyMul * (battle.random ? RANDOM_REWARD_MUL : 1) * (battle.randomCmdr ? RANDOM_CMDR_MUL : 1),
        bonus: summary.bonusReward,
      });
      reward = { commanderExp: (out.save.commanders[ids[0]]?.exp ?? 0) - before, frontierData: out.gainedFrontierData };
    }
    // (1.5) 누적 기록·도전 과제
    const last = summary.timeline?.[summary.timeline.length - 1];
    const rec = applyBattleRecords(out.save, {
      missionId: mission.id, victory: summary.outcome === 'victory', difficulty: battle.difficulty, time: summary.time, kills: summary.kills,
      baseHpRatio: last?.baseHp ?? 1, allBonus: (summary.bonus?.length ?? 0) > 0 && summary.bonus!.every((b) => b.status === 'done'),
      daily: !!battle.daily, endless: summary.endless,
      doctrine: !!commanderById.get(battle.loadout.mainCommanderId) && !!doctrineOf(commanderById.get(battle.loadout.mainCommanderId)!, battle.loadout.doctrineId, battle.unlockAll ? 99 : battle.level),
      chapterMissions: chapterMissionIds, commanderIds, mainCommanderId: battle.loadout.mainCommanderId, noReward: summary.noReward,
      outcome: summary.outcome, allyId: battle.loadout.allyId || undefined, mechanicUses: summary.mechanicUses ?? 0, random: !!battle.random,
    });
    if (rec.save !== save) commit(rec.save);
    return {
      reward,
      achievements: rec.unlocked.map((a) => a.name),
      levelUps: out.levelUps.map((l) => ({ name: commanders.find((c) => c.id === l.commanderId)?.name ?? l.commanderId, from: l.from, to: l.to })),
    };
  };

  const resumeBattle = () => {
    const snap = snapshot;
    const m = snap && missions.find((x) => x.id === snap.setup.missionId);
    setSnapshot(null);
    if (!snap || !m) { clearBattleSnapshot(); return; }
    const st = snap.setup;
    setBattle({ mission: m, loadout: st.loadout, level: st.level, unlockAll: st.unlockAll, speed: st.speed, difficulty: st.difficulty, run: 0, research: st.research, allyLevel: st.allyLevel ?? 1, resume: snap.state, daily: st.daily, random: st.random, randomCmdr: st.randomCmdr, weekly: st.weekly, mastery: st.mastery });
  };
  const discardSnapshot = () => { clearBattleSnapshot(); setSnapshot(null); };

  const launch = () => {
    if (!mission || errors.length) return;
    pushRestorePoint(save, `${mission.name} 출격 직전`);
    discardSnapshot();
    setBriefing(false);
    setBattle({ mission, loadout: { ...save.loadout, doctrineId: save.commanders[save.loadout.mainCommanderId]?.doctrine }, level: mainLevel, unlockAll, speed: save.settings.defaultSpeed, difficulty, run: 0, research: save.account.research,
      allyLevel: levelFromExp(save.commanders[save.loadout.allyId ?? '']?.exp ?? 0, progression),
      daily: dailyActive && daily ? { date: daily.date, twistId: daily.twist.id } : undefined, random: randomActive || undefined, randomCmdr: randomCmdrOn || undefined,
      weekly: weeklyActive && weekly ? { week: weekly.week, ruleIds: weekly.rules.map((r) => r.id) } : undefined,
      mastery: { main: masteryFor(save, save.loadout.mainCommanderId, progression), ally: masteryFor(save, save.loadout.allyId, progression) } });
  };

  if (battle) {
    return <Suspense fallback={<ScreenLoading label="전장을 불러오는 중" />}><BattleScreen key={battle.run} unitColor={activeUnitColor(save)} mission={battle.mission} loadout={battle.loadout} difficulty={battle.difficulty} defaultSpeed={battle.speed}
      commanderLevel={battle.level} unlockAll={battle.unlockAll} research={battle.research} allyLevel={battle.allyLevel} resume={battle.resume} daily={battle.daily} random={battle.random} randomCmdr={battle.randomCmdr} weekly={battle.weekly} mastery={battle.mastery}
      prevBestWaves={saveRef.current.missions[battle.mission.id]?.bestWaves ?? 0}
      onFinish={(sum) => { clearBattleSnapshot(); return onFinish(sum); }}
      onRetry={() => {
        // 같은 편성·난이도로 다시. 레벨은 방금 오른 것을 반영
        const lv = levelFromExp(saveRef.current.commanders[battle.loadout.mainCommanderId]?.exp ?? 0, progression);
        clearBattleSnapshot();
        setBattle({ ...battle, level: lv, run: battle.run + 1, research: saveRef.current.account.research, resume: undefined });
      }}
      onExit={() => { clearBattleSnapshot(); setBattle(null); }} /></Suspense>;
  }

  if (briefing && mission) {
    preloadBattle();
    return <BriefingScreen mission={mission} save={save} difficulty={difficulty} unlockAll={unlockAll}
      onPick={pick} onDifficulty={(d) => { setDifficulty(d); saveDifficulty(d); }}
      onBack={() => setBriefing(false)} onLaunch={launch}
      daily={dailyActive && daily ? { name: daily.twist.name, description: daily.twist.description, done: dailyDone === today } : null}
      weekly={weeklyActive && weekly ? { rules: weekly.rules, bonus: weeklyBonusPct, done: weeklyDone === weekly.week } : null}
      randomBonus={randomActive ? Math.round((RANDOM_REWARD_MUL - 1) * 100) : undefined}
      randomCmdrBonus={randomCmdrOn ? Math.round((RANDOM_CMDR_MUL - 1) * 100) : undefined} />;
  }

  if (records) {
    return <Suspense fallback={<ScreenLoading label="기록을 불러오는 중" />}><RecordsScreen save={save} onCommit={(n) => commit(n)} onBack={() => setRecords(false)} /></Suspense>;
  }

  if (growth) {
    return <Suspense fallback={<ScreenLoading label="성장 화면을 불러오는 중" />}><GrowthScreen save={save} initialCommanderId={save.loadout.mainCommanderId} onCommit={(n) => commit(n)} onBack={() => setGrowth(false)} /></Suspense>;
  }

  const mainCmdr = commanderById.get(save.loadout.mainCommanderId);
  // 아직 깨지 않은 작전 중 첫 번째 = 다음 작전
  const nextMissionId = missions.find((m) => m.mode !== 'endless' && chapterOf(m) > 0 && !(save.missions[m.id]?.clears))?.id;
  // 지금 살 수 있는 연구가 있으면 성장 버튼에 점 표시
  const canResearch = researchNodes.some((n) => {
    const r = save.account.research[n.id] ?? 0;
    return r < n.maxRank && (n.costPerRank[r] ?? Infinity) <= save.account.frontierData
      && (n.requires ?? []).every((q) => (save.account.research[q.nodeId] ?? 0) >= q.rank);
  });
  // 3.20 주력 사령관에게 안 쓴 숙련 점수가 있어도 점 표시
  const mainProg = save.commanders[save.loadout.mainCommanderId];
  const freeMastery = mainProg ? masteryPoints(mainProg.exp, progression) - masteryUsed(mainProg.mastery) : 0;

  return (
    <div className="hq">
      <header className="hq-top">
        <h1 className="hq-brand">아스트라 개척 전선<small>제7개척 방위대</small></h1>
        <span className="hq-fund" aria-label={`개척 데이터 ${save.account.frontierData}`}><b className="tnum">{save.account.frontierData}</b>개척 데이터</span>
        <nav className="hq-nav">
          <button data-sfx="open" onClick={() => setGrowth(true)}>성장{(canResearch || freeMastery > 0) && <i className="hq-dot" aria-label={canResearch ? '연구 가능' : '숙련 점수 남음'} />}</button>
          <button data-sfx="open" onClick={() => setRecords(true)}>기록{(save.achievements && Object.keys(save.achievements).length) ? <span className="tnum hq-count">{Object.keys(save.achievements).length}</span> : null}</button>
          <button data-sfx="open" onClick={openLog}>v{APP_VERSION}{hasNewUpdate && <i className="hq-dot" aria-label="새 업데이트" />}</button>
          <button data-sfx="open" aria-label="설정" onClick={() => setShowSettings(true)}><Icon name="gear" size={20} /></button>
        </nav>
      </header>

      <div className="hq-left">
      {latest && <UpdateBanner latest={latest} />}

      {snapshot && (() => {
        const m = missions.find((x) => x.id === snapshot.setup.missionId);
        const cmd = commanders.find((c) => c.id === snapshot.setup.loadout.mainCommanderId);
        const t = Math.floor(snapshot.state.time);
        return (
          <div style={{ ...S.notice, background: '#262219', borderColor: '#e4a83c' }} role="status">
            <span>
              <b>끝내지 못한 작전이 있습니다.</b> {m?.name ?? '알 수 없는 작전'}, {cmd?.name ?? ''}, {Math.floor(t / 60)}분 {t % 60}초 진행
            </span>
            <span style={{ display: 'flex', gap: 8 }}>
              <button style={{ ...S.btnSm, background: '#e4a83c', color: '#22190a' }} onClick={resumeBattle}>이어 하기</button>
              <button style={{ ...S.btnSm, ...(armDiscard ? { borderColor: '#ff6b6b', color: '#ff6b6b' } : {}) }}
                onClick={() => { if (armDiscard) { setArmDiscard(false); discardSnapshot(); } else { setArmDiscard(true); setTimeout(() => setArmDiscard(false), 2500); } }}>
                {armDiscard ? '한 번 더 누르면 버림' : '버리기'}
              </button>
            </span>
          </div>
        );
      })()}

      {notice && (
        <div style={S.notice}>
          <span>{notice}</span>
          <button style={S.btnSm} onClick={() => setNotice(undefined)}>확인</button>
        </div>
      )}

      {errors.length > 0 && <div style={{ ...S.notice, borderColor: '#ff6b6b' }} role="alert"><span>데이터 오류가 있어 출격할 수 없습니다. 설정 창에서 내용을 확인하세요.</span></div>}

        <div className="hq-gallery"><div className="hq-gallery-in" role="radiogroup" aria-label="주력 사령관 고르기">
          {groupByOrigin(commanders).map((g) => (
            <section key={g.origin} className="hq-gal-group" role="group" aria-label={originName(g.origin)}>
              <h3>{originName(g.origin)}</h3>
              <div>
                {g.items.map((c) => {
                  const lv = levelFromExp(save.commanders[c.id]?.exp ?? 0, progression);
                  return (
                    <button key={c.id} role="radio" aria-checked={!randomCmdrOn && save.loadout.mainCommanderId === c.id} aria-label={`${c.name}, ${c.title}, ${lv}레벨`}
                      style={{ ['--cmdr' as string]: c.themeColor }} onClick={() => pick('main', c.id)}>
                      <Portrait id={c.id} color={c.themeColor} size={76} />
                      <b>{c.name}</b>
                      <span className="tnum">Lv.{lv}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
          <section className="hq-gal-group" role="group" aria-label="무작위 사령관">
            <h3>무작위</h3>
            <div>
              <button role="radio" aria-checked={randomCmdrOn} className="hq-dice" style={{ ['--cmdr' as string]: '#7fd1ff' }}
                aria-label={randomCmdr ? '무작위 사령관 (뽑힌 사령관으로, 치를 때까지 고정)' : `무작위 사령관 뽑기 (보상 +${Math.round((RANDOM_CMDR_MUL - 1) * 100)}%)`} onClick={rollCommander}>
                {randomCmdr ? <Portrait id={randomCmdr} color={commanderById.get(randomCmdr)?.themeColor ?? '#7fd1ff'} size={76} /> : <i>?</i>}
                <b>{randomCmdr ? commanderById.get(randomCmdr)?.name ?? '뽑음' : '뽑기'}</b>
                <span>보상 +{Math.round((RANDOM_CMDR_MUL - 1) * 100)}%</span>
              </button>
            </div>
          </section>
        </div></div>
      </div>

      <div className="hq-right">
        {mainCmdr && (() => {
          const exp = save.commanders[mainCmdr.id]?.exp ?? 0;
          const a = progression.expToReachLevel[mainLevel] ?? 0, b = progression.expToReachLevel[mainLevel + 1];
          const ratio = b === undefined ? 1 : Math.max(0, Math.min(1, (exp - a) / Math.max(1, b - a)));
          return <CommanderDossier key={mainCmdr.id} c={mainCmdr} level={mainLevel} doctrineId={save.commanders[mainCmdr.id]?.doctrine} expRatio={b === undefined ? undefined : ratio} />;
        })()}
      </div>

      {mission && (
        <div className="hq-pick">
          <button key={`${mission.id}-${dailyActive ? 'd' : weeklyActive ? 'w' : randomActive ? 'r' : 'n'}`} className="hq-pick-text" data-sfx="open" onClick={() => setPickOps(true)} aria-label={`작전 바꾸기. 지금 작전: ${mission.name}`}>
            <span className="hq-pick-mode" data-tone={weeklyActive ? 'rule' : dailyActive ? 'daily' : randomActive ? 'random' : undefined}>
              {dailyActive && daily ? `오늘의 작전: ${daily.twist.name}`
                : weeklyActive && weekly ? `작전 변수: ${weekly.rules.map((r) => r.name).join(', ')}`
                : randomActive ? `무작위 전장, 보상 +${Math.round((RANDOM_REWARD_MUL - 1) * 100)}%`
                : chapterOf(mission) === 0 ? '상시 작전' : `${CHAPTERS[chapterOf(mission)]?.name.split(' · ')[0] ?? ''} 작전 ${mission.order}${mission.id === nextMissionId ? ', 다음 이야기' : ''}`}
              {randomCmdrOn ? `, 무작위 사령관 +${Math.round((RANDOM_CMDR_MUL - 1) * 100)}%` : ''}
            </span>
            <h2>{mission.name}</h2>
            <p className="tnum">
              권장 <b>Lv.{mission.recommendedLevel}</b>
              {mission.mode === 'endless'
                ? <> 최고 <b>{save.missions[mission.id]?.bestWaves ?? 0}웨이브</b></>
                : <> 보상 <b>경험치 {mission.rewards.commanderExp}</b> <b>데이터 {mission.rewards.frontierData}</b> {save.missions[mission.id]?.clears ? <>성공 <b>{save.missions[mission.id]!.clears}회</b></> : <b className="first">첫 도전</b>}</>}
            </p>
          </button>
          <button className="hq-change" data-sfx="open" onClick={() => setPickOps(true)}>작전 바꾸기</button>
          <button className="cta" data-sfx="open" disabled={errors.length > 0 || !mission} onClick={() => setBriefing(true)}>출격 준비</button>
        </div>
      )}

      {pickOps && (
        <div className="modal-back" onClick={() => setPickOps(false)}>
          <div className="modal ops-modal" role="dialog" aria-label="작전 고르기" onClick={(e) => e.stopPropagation()}>
            <header><b>작전 고르기</b><button className="ghost" data-sfx="back" onClick={() => setPickOps(false)}>닫기</button></header>
            <div className="ops-body">
              <div className="hq-mapwrap">
                <CampaignMap
                  nodes={missions.filter((m) => chapterOf(m) > 0).map((m) => ({ mission: m, clears: save.missions[m.id]?.clears ?? 0 }))}
                  selectedId={!dailyActive && !weeklyActive && !randomActive ? missionId : undefined} nextId={nextMissionId}
                  onPick={(id) => { setMissionId(id); setDailyMode(false); setWeeklyMode(false); setRandomMode(false); setPickOps(false); }} />
              </div>
              <div className="hq-special" role="group" aria-label="특수 작전">
                {daily && (
                  <button aria-pressed={dailyActive} onClick={() => { setMissionId(daily.mission.id); setDailyMode(true); setWeeklyMode(false); setRandomMode(false); setPickOps(false); }}>
                    <b>오늘의 작전</b>
                    <span>{daily.mission.name}, {daily.twist.name}</span>
                    <em>{dailyDone === today ? '오늘 보상 받음' : '첫 승리 1.5배'}</em>
                  </button>
                )}
                {weekly && (
                  <button aria-pressed={weeklyActive} className="tone-rule" onClick={() => { setMissionId(weekly.mission.id); setWeeklyMode(true); setDailyMode(false); setRandomMode(false); setPickOps(false); }}>
                    <b>작전 변수</b>
                    <span>{weekly.mission.name}, 규칙 {weekly.rules.length}개</span>
                    <em>{weeklyDone === weekly.week ? '이번 주 보상 받음' : `첫 승리 +${weeklyBonusPct}%`}</em>
                  </button>
                )}
                <button aria-pressed={randomActive} onClick={() => { rollRandom(); setPickOps(false); }}>
                  <b>무작위 전장</b>
                  <span>{randomPick ? missions.find((m) => m.id === randomPick)?.name ?? '' : '하나를 뽑는다'}</span>
                  <em>보상 +{Math.round((RANDOM_REWARD_MUL - 1) * 100)}%</em>
                </button>
                {missions.filter((m) => m.mode === 'endless').map((m) => (
                  <button key={m.id} aria-pressed={m.id === missionId && !dailyActive && !weeklyActive && !randomActive} onClick={() => { setMissionId(m.id); setDailyMode(false); setWeeklyMode(false); setRandomMode(false); setPickOps(false); }}>
                    <b>{m.name}</b>
                    <span>최고 {save.missions[m.id]?.bestWaves ?? 0}웨이브</span>
                    <em>연습</em>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {showSettings && (
        <div className="modal-back" onClick={() => setShowSettings(false)}>
          <div className="modal cut" role="dialog" aria-label="설정" onClick={(e) => e.stopPropagation()}>
            <header><b>설정</b><button className="ghost cut" data-sfx="back" onClick={() => setShowSettings(false)}>닫기</button></header>
            <div className="modal-body">
          {issues.length > 0 && (
            <div style={S.issues} role="alert">
              <b style={{ color: errors.length ? '#ff6b6b' : '#f0c03c' }}>데이터 점검: 오류 {errors.length} · 경고 {issues.length - errors.length}</b>
              {issues.map((i, k) => (
                <div key={k} style={{ color: i.level === 'error' ? '#ff6b6b' : '#f0c03c', fontSize: 14 }}>
                  [{i.where}] {i.message}
                </div>
              ))}
            </div>
          )}

          <button style={{ ...S.btn, flexShrink: 0 }} onClick={() => { setTutorialDone(!tutorialDone()); if (!tutorialDone()) resetMechanicTried(); setNotice(tutorialDone() ? '첫 미션 안내를 껐습니다.' : '다음에 작전 1을 시작하면 첫 미션 안내가 나옵니다. 사령관 고유 장치 안내도 다시 나옵니다.'); }}>
            첫 미션 안내 {tutorialDone() ? '다시 켜기' : '끄기'}
          </button>
          <div style={{ display: 'grid', gap: 6, flexShrink: 0 }}>
            <span style={{ fontWeight: 700 }}>그래픽 품질 <small style={S.dim}>— 이 기기에만 저장, 다음 전투부터</small></span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }} role="radiogroup" aria-label="그래픽 품질">
              {(['high', 'normal', 'saver'] as GfxQuality[]).map((q) => (
                <button key={q} role="radio" aria-checked={gfx === q}
                  style={{ ...S.btn, minHeight: 48, padding: '0 6px', borderColor: gfx === q ? '#e4a83c' : '#3d3c34', background: gfx === q ? '#3a2f1a' : S.btn.background }}
                  onClick={() => { setGfx(q); saveGfx(q); }}>{GFX_LABEL[q]}</button>
              ))}
            </div>
            <span style={S.dim}>{{ high: '3D 화면을 가장 곱게. 기기가 뜨거워지면 낮추세요.', normal: '화질과 속도의 균형. 권장.', saver: '그림자·빛 효과를 줄이고 해상도를 낮춰 발열과 배터리를 아낍니다.' }[gfx]}</span>
          </div>
          {(
            <div style={{ display: 'grid', gap: 6, flexShrink: 0 }}>
              <span style={{ fontWeight: 700 }}>3D 화면 방향 <small style={S.dim}>— 개편 시안, 다음 전투부터</small></span>
              <div role="radiogroup" aria-label="3D 화면 방향" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 }}>
                {(Object.keys(LOOKS) as Look3D[]).map((k) => (
                  <button key={k} role="radio" aria-checked={look === k}
                    style={{ ...S.btn, minHeight: 48, borderColor: look === k ? '#e4a83c' : '#3d3c34', background: look === k ? '#3a2f1a' : S.btn.background }}
                    onClick={() => { setLook(k); saveLook(k); }}>{LOOKS[k].label}</button>
                ))}
              </div>
              <span style={S.dim}>개척 전선: 황토 평원·3D 중계탑·푸른 아군(기본). 정돈: 실사 3D 를 살리고 아군(파랑)·적(주황)·목표 빛기둥을 뚜렷하게. 야간 SF: 어둠 속에 유닛·목표·포격만 빛나게. 삽화: 먹선 윤곽으로 그린 그림처럼.</span>
            </div>
          )}
          <button role="switch" aria-checked={fpsMeter} style={{ ...S.btn, flexShrink: 0, borderColor: fpsMeter ? '#e4a83c' : '#3d3c34' }}
            onClick={() => { setFpsMeter(!fpsMeter); saveFpsMeter(!fpsMeter); }}>
            전투 화면에 초당 장면 수 표시 {fpsMeter ? '끄기' : '켜기'}
          </button>
          <SoundPanel />
          <SyncPanel sync={sync} />
          <BackupCode save={save} onRestore={(text) => {
            const r = importSaveJson(text, { maxLevel: progression.maxCommanderLevel });
            if (!r.ok) return r.error;
            commit(reconcileSave(r.data, ctx));
            setNotice('세이브 코드로 진행을 되살렸습니다.');
            return null;
          }} />
          <ScreenInfo />

          <h3 style={S.h3}>세이브 <small style={S.dim}>saveVersion {save.saveVersion}</small></h3>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button style={S.btn} onClick={() => downloadSaveFile(save)}>JSON 내보내기</button>
            <button style={S.btn} onClick={() => fileRef.current?.click()}>JSON 불러오기</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void onImport(f); e.target.value = ''; }} />
          </div>
          <RestorePoints onRestore={(i) => {
            const r = readRestorePoint(i, { maxLevel: progression.maxCommanderLevel });
            if (!r.ok) { setNotice(r.error); return; }
            pushRestorePoint(save, '되돌리기 직전');
            commit(reconcileSave(r.data, ctx));
            setNotice('선택한 지점으로 진행을 되돌렸습니다. 되돌리기 직전 상태도 지점으로 남겨 두었습니다.');
          }} />
          <label style={{ ...S.toggle, borderColor: unlockAll ? '#f0c03c' : '#3d3c34' }}>
            <input type="checkbox" checked={unlockAll} onChange={(e) => setUnlockAll(e.target.checked)}
              style={{ width: 26, height: 26, accentColor: '#f0c03c' }} />
            <span>
              테스트: 모든 병종·스킬 해금
              <span style={{ ...S.dim, display: 'block' }}>
                {unlockAll ? '켜짐 — 이번 출격은 보상이 없습니다' : `현재 주력 사령관 ${mainLevel}레벨 기준으로 해금`}
              </span>
            </span>
          </label>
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
      <span style={S.dim}>되돌리기 지점 — 출격할 때마다 직전 상태를 5개까지 남깁니다</span>
      {list.map((p, i) => (
        <div key={p.at + i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ flex: 1, fontSize: 14 }}>{p.label}<br /><span style={S.dim}>{new Date(p.at).toLocaleString('ko-KR')}</span></span>
          <button style={{ ...S.btn, minHeight: 48, borderColor: armed === i ? '#f0c03c' : '#3d3c34' }}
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
  top: { display: 'flex', alignItems: 'center', gap: 18, padding: '8px 18px', borderBottom: '1px solid #2a2a24', background: '#1b1a15' },
  main: { flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 18, padding: 18, overflow: 'hidden' },
  col: { display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto', touchAction: 'pan-y' },
  h3: { margin: '6px 0 2px', fontSize: 17 },
  dim: { color: '#8f897b', fontSize: 14, fontWeight: 400 },
  small: { fontSize: 14, color: '#c9c2b0', lineHeight: 1.4 },
  btn: { minHeight: 52, padding: '0 18px', fontSize: 16, background: '#272721', color: '#ebe5d5', border: '1px solid #3d3c34', borderRadius: 4, font: 'inherit' },
  btnSm: { minHeight: 48, minWidth: 72, background: '#37362f', color: '#ebe5d5', border: 'none', borderRadius: 4, font: 'inherit' },
  toggle: { flexShrink: 0, display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, padding: '8px 14px', background: '#1a1b17', border: '2px solid', borderRadius: 4, fontSize: 15 },
  dot: { position: 'absolute', top: 6, right: 6, width: 10, height: 10, borderRadius: 5, background: '#ff6b6b' },
  notice: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, margin: '10px 18px 0', padding: '6px 6px 6px 14px', background: '#2a2416', border: '1px solid #5c4b22', borderRadius: 4 },
  mission: { display: 'grid', gap: 2, padding: '10px 14px', background: '#1a1b17', border: '1px solid #32312b', borderRadius: 4 },
  issues: { display: 'grid', gap: 4, padding: 12, background: '#151612', borderRadius: 4, maxHeight: 260, overflowY: 'auto', flexShrink: 0 },
} satisfies Record<string, CSSProperties>;
