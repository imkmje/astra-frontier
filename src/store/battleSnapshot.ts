/**
 * 전투 이어 하기: 진행 중인 전투 상태를 주기적으로 기기에 저장해 두었다가,
 * 사파리가 탭을 새로 불러오거나 앱이 꺼진 뒤 다시 열면 그 자리부터 잇는다.
 *
 * - 전투 상태(BattleState)는 순수 데이터라 JSON 그대로 저장한다. 연출용 조각(입자·소리)은 뺀다.
 * - 셋째 자리만 다른 판(고침·조정)에서는 이어 한다. 새 판에서 늘어난 칸은 fillFrom 이 채운다. 앞의 두 자리가 다르면 버린다 (규칙이 크게 바뀌었을 수 있으므로).
 * - 기기 연동(세이브 동기화)과는 별개: 이 기기에만 남는다.
 */
import type { MasteryAlloc } from '../data/mastery';
import { APP_VERSION } from '../engine/version';
import type { BattleState, Difficulty, Loadout, SaveData } from '../engine/types';

const KEY = 'astra-frontier.battle';

export interface BattleSnapshot {
  gameVersion: string;
  savedAt: string;
  setup: {
    missionId: string;
    loadout: Loadout;
    level: number;
    allyLevel?: number;
    unlockAll: boolean;
    speed: 1 | 2;
    difficulty: Difficulty;
    research: Record<string, number>;
    daily?: { date: string; twistId: string };
    random?: boolean;
    randomCmdr?: boolean;
    marked?: boolean;
    weekly?: { week: string; ruleIds: string[] };
    mastery?: { main?: MasteryAlloc; ally?: MasteryAlloc };
    /** (4.15) 원정 작전 */
    expedition?: boolean;
    /** 산 출격 보급품. 전투 효과는 state 에 들어 있고, 여기 것은 끝난 뒤 보상 배율에 쓴다 */
    supplies?: string[];
    /** 심연 등반 층 (층·난수·가진 유물) */
    abyss?: { floor: number; seed: number; relics: string[] };
    /** 5.20 개척 지도 지역 */
    frontier?: { nodeId: string; kinds: Partial<Record<'mine' | 'spring' | 'yard' | 'watch' | 'fort' | 'lab', number>> };
  };
  state: BattleState;
}

/**
 * 남겨 둔 전투가 지금 진행 중인 도전(원정·심연·개척 지도)의 전투가 맞나.
 * 그 사이 도전을 끝내고 새로 시작했다면 옛 전투의 승패를 새 도전에 적지 않는다
 */
export function stillOnRun(
  b: Pick<BattleSnapshot['setup'], 'missionId' | 'loadout' | 'expedition' | 'abyss' | 'frontier'>,
  save: Pick<SaveData, 'expedition' | 'abyss' | 'frontier'>,
): boolean {
  if (b.abyss) return !!save.abyss && !save.abyss.awaitingRelic && save.abyss.seed === b.abyss.seed && save.abyss.floor === b.abyss.floor;
  if (b.frontier) {
    const run = save.frontier, id = b.frontier.nodeId;
    return !!run && run.target === id && run.nodes.some((n) => n.id === id && n.missionId === b.missionId);
  }
  if (b.expedition) {
    const ex = save.expedition;
    return !!ex && !ex.awaitingSupply && ex.commanderId === b.loadout.mainCommanderId && ex.missionIds[ex.stage] === b.missionId;
  }
  return true;
}

/** 번호만 크게 오르고 전투 규칙은 그대로인 판: 뒤쪽을 앞쪽과 같은 판으로 본다 */
const SAME_RULES: Record<string, string> = { '6.0': '5.198' };
/** 하던 전투를 이어도 되는 판인가: 앞의 두 자리가 같으면 된다 */
export function samePlay(a: unknown, b: string): boolean {
  if (typeof a !== 'string') return false;
  const line = (v: string) => { const [x, y] = v.split('.'); return y ? SAME_RULES[`${x}.${y}`] ?? `${x}.${y}` : ''; };
  return !!line(a) && line(a) === line(b);
}

/** 다른 판에서 저장한 전투를 지금 판에 맞춘다. fresh: 같은 편성으로 방금 만든 전투. 없는 칸과 새로 생긴 지점은 거기서 가져오고, 사라진 병력은 뺀다 */
export function fillFrom(old: BattleState, fresh: BattleState, known: (defId: string) => boolean): BattleState {
  return { ...fresh, ...old, points: { ...fresh.points, ...old.points }, units: old.units.filter((u) => known(u.defId)) };
}

export function writeBattleSnapshot(setup: BattleSnapshot['setup'], s: BattleState): void {
  if (s.outcome !== 'running') return;
  const snap: BattleSnapshot = {
    gameVersion: APP_VERSION,
    savedAt: new Date().toISOString(),
    setup,
    state: { ...s, particles: [], sounds: [], floatTexts: [], shake: 0, flash: 0 },
  };
  try { localStorage.setItem(KEY, JSON.stringify(snap)); } catch { /* 저장 공간 부족 등: 이어 하기만 포기 */ }
}

export function loadBattleSnapshot(): BattleSnapshot | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw) as BattleSnapshot;
    if (!snap || !samePlay(snap.gameVersion, APP_VERSION) || !snap.state || snap.state.outcome !== 'running' || !snap.setup?.missionId) {
      clearBattleSnapshot();
      return null;
    }
    return snap;
  } catch {
    clearBattleSnapshot();
    return null;
  }
}

export function clearBattleSnapshot(): void {
  try { localStorage.removeItem(KEY); } catch { /* 무시 */ }
}
