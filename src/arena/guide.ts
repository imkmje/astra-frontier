/**
 * 첫판 안내: 판을 멈추지 않고, 지금 할 일을 하나씩만 짚어 준다.
 * 해 보면 저절로 다음으로 넘어가고, 이미 해 본 것은 건너뛴다. 규칙에는 손대지 않는다.
 */
import { SKYWAY } from './skyway';
import { MIRRORS } from './mirrors';
import { UNLOCK } from './heroes';
import { POINTS_AT, pointsLeft } from './grade';
import { priceOf } from './items';
import { BASE_NAME, CAMPS, MAP, bushAt, TOWER_POS } from './map';
import { RECALL, atFountain, buyNext, bodyOf, kindOf, living, type ArenaState } from './rules';
import { towersLeft } from './sim';
import { isPhone } from './phone';

const KEY = 'astra-frontier.arena.guide';
/** 켜고 끔. 한 번도 고르지 않았으면 전적이 없는 사람에게만 켠다 */
export const guideOn = (played: number): boolean => { try { const v = localStorage.getItem(KEY); return v === '1' || (v !== '0' && played === 0); } catch { return false; } };
export const setGuide = (on: boolean): void => { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* 저장이 막힌 곳 */ } };

/** 반짝일 자리 */
export type Spot = 'stick' | 'attack' | 'skill' | 'ult' | 'home' | 'shop' | 'map' | 'sign' | 'grade';
export interface Step {
  id: string; title: string; text: (pc: boolean) => string; spot?: Spot;
  /** 이때가 되어야 보여 준다 */ when?: (a: ArenaState, g: Guide) => boolean;
  /** 해냈나. 없으면 읽을거리: sec 초 동안 보여 주고 넘어간다. done 과 sec 가 다 있으면 그동안 안 해도 넘어간다 */ done?: (a: ArenaState, g: Guide) => boolean;
  sec?: number;
  /** 저절로 되기를 기다리는 단계. 지금 겪는 일의 안내가 있으면 바로 자리를 내준다 */ idle?: boolean;
  /** 읽을거리인데 이때가 되면 곧바로 거둔다 */ gone?: (a: ArenaState) => boolean;
}
const rich = (a: ArenaState): boolean => { const h = a.heroes[0], n = buyNext(a, h); return !!n && h.gold >= priceOf(h.items, n).cost; };
const me = (a: ArenaState) => bodyOf(a, a.heroes[0]);
const near = (a: ArenaState, p: { x: number; y: number }, r: number): boolean => { const u = me(a); return !!u && Math.hypot(u.pos.x - p.x, u.pos.y - p.y) < r; };
const foeTower = (a: ArenaState, r: number): boolean => a.b.units.some((t) => t.side === 'enemy' && t.hp > 0 && kindOf(a, t) === 'tower' && near(a, t.pos, r));

export const STEPS: Step[] = [
  { id: 'buy', title: '첫 아이템 사기', spot: 'shop', when: (a) => atFountain(a, a.heroes[0]) && rich(a) && !a.heroes[0].items.length, done: (a) => a.heroes[0].items.length > 0,
    text: (pc) => `${pc ? 'P를 누르거나 아래 상점 단추를' : '오른쪽의 밝은 상점 단추를'} 눌러 보세요. 영웅에게 맞는 아이템을 골라 둡니다. 본진 뒤쪽 쉼터에서만 살 수 있습니다.` },
  { id: 'walk', title: '앞으로 걷기', spot: 'stick', when: (a) => !!me(a), done: (_, g) => g.walked > 420,
    text: (pc) => (pc ? '갈 곳을 오른쪽 클릭하거나 화살표를 누르세요. 적은 오른쪽에 있습니다.' : '화면 왼쪽 아무 데나 누른 채 오른쪽으로 끌어 보세요. 적은 오른쪽에 있습니다.') + (MAP.roads.length > 1 ? ' 길이 갈라지면 우리 병사를 따라가세요.' : '') },
  { id: 'fight', title: '적 병사 쓰러뜨리기', spot: 'attack', when: (a) => { for (const u of living(a, 'enemy')) { const k = kindOf(a, u); if ((k === 'melee' || k === 'ranged') && near(a, u.pos, 520)) return true; } return false; }, done: (a) => a.heroes[0].cs > 0,
    text: (pc) => `${pc ? '왼쪽 클릭이나 스페이스를 누르고 있으면' : '오른쪽 아래 큰 단추를 누르고 있으면'} 계속 공격합니다. 직접 쓰러뜨리면 골드를 더 많이 받습니다.` },
  { id: 'skill', title: '스킬 쓰기', spot: 'skill', when: (a, g) => g.did('fight') && a.heroes[0].cds[0] <= 0, done: (a) => a.heroes[0].cds.some((c) => c > 0),
    text: (pc) => (pc ? 'Q를 누르면 알아서 적을 노립니다. 단추에 마우스를 올리면 설명이 나옵니다.' : '금빛 테두리가 켜진 스킬을 짧게 누르면 알아서 적을 노립니다. 누른 채 끌면 직접 겨눕니다.') },
  { id: 'level', title: '레벨 올리기', idle: true, when: (_, g) => g.did('skill'), done: (a) => a.heroes[0].level >= 2,
    text: () => `적이 쓰러질 때 곁에 있기만 해도 경험치가 들어옵니다. 레벨 ${UNLOCK[1]}와 ${UNLOCK[2]}에 새 스킬이, 레벨 ${UNLOCK[3]}에 궁극기가 열립니다. 레벨 ${POINTS_AT[0]}부터는 스킬을 하나씩 골라 강화합니다.` },
  { id: 'grade', title: '스킬 강화하기', spot: 'grade', when: (a) => !a.heroes[0].auto && pointsLeft(a.heroes[0]) > 0, done: (a) => a.heroes[0].picks.length > 0,
    text: (pc) => `스킬 곁의 「강화」${pc ? '나 Shift와 Q, W, E' : ''}를 눌러 하나를 고르세요. 그 스킬이 세지고 대기 시간이 줄어듭니다. 스킬을 ${pc ? '가리키면' : '꾹 누르면'} 얼마나 느는지 나옵니다.` },
  { id: 'tower', title: '포탑은 병사와 함께', when: (a) => foeTower(a, 760), sec: 11,
    text: () => '포탑은 같은 영웅을 이어 때릴수록 피해가 커집니다. 우리 병사가 앞에 설 때 치세요. 우리 병사가 없으면 포탑은 거의 부서지지 않고, 나는 피해를 더 크게 입습니다.' },
  { id: 'home', title: '쉼터로 돌아가기', spot: 'home', when: (a) => { const u = me(a); return !!u && !atFountain(a, a.heroes[0]) && a.heroes[0].level >= 2 && (rich(a) || u.hp < u.stats.maxHp * 0.4); }, done: (_, g) => g.recalled,
    text: (pc) => `체력이 줄었거나 골드가 모이면 ${pc ? 'B로' : '귀환을 눌러'} 돌아갑니다. ${RECALL}초 동안 가만히 서 있어야 하니 적에게서 물러난 뒤에 누르세요.` },
  { id: 'dead', title: '쓰러졌을 때', when: (a) => a.heroes[0].uid === null, sec: 7, gone: (a) => a.heroes[0].uid !== null,
    text: (pc) => `잠시 뒤 본진 쉼터에서 다시 나옵니다. 기다리는 동안에도 ${pc ? 'P로 ' : ''}상점을 열 수 있습니다.`, spot: 'shop' },
  { id: 'bush', title: '수풀에 숨기', when: (a) => { const u = me(a); return !!u && bushAt(u.pos) >= 0; }, sec: 8,
    text: () => '수풀 안에 있으면 적에게 보이지 않습니다. 공격하거나 스킬을 쓰면 잠깐 드러납니다.' },
  { id: 'beast', title: '괴수 사냥', when: (a) => CAMPS.some((c, i) => a.camps[i].left > 0 && near(a, c.pos, 430)), sec: 9,
    text: () => '괴수를 쓰러뜨리면 한동안 힘을 얻습니다. 얻은 힘은 내 정보 칸 위에 뜨고, 누르면 설명이 나옵니다.' },
  { id: 'skyway', title: '별다리 놓기', spot: 'map', when: (a) => !!a.skyway && a.skyway.phase === 'awake' && !a.skyway.laid[0] && !!me(a), sec: 12,
    text: () => `전장 한가운데 장치가 깨어났습니다. 적 영웅 없이 둘레에 ${SKYWAY.hold}초 서 있으면, 적의 포탑 뒤로 가는 다리가 놓이고 병사가 건너갑니다.` },
  { id: 'mirrors', title: '거울탑 켜기', spot: 'map', when: (a) => !!a.mirrors && a.mirrors.m.some((s) => s.phase === 'awake') && !a.mirrors.laid[0] && !!me(a), sec: 12,
    text: () => `윗골목과 아랫골목의 거울탑이 깨어났습니다. 적 영웅 없이 둘레에 ${MIRRORS.hold}초 서 있으면 켜집니다. 큰길에 놓인 빛의 길에서 우리 편은 체력이 차고 적은 느려집니다.` },
  { id: 'sign', title: '동료에게 신호 보내기', spot: 'sign', when: (a) => a.b.time > 100 && !!me(a) && !a.drill, done: (a) => !!a.order, sec: 15,
    text: (pc) => `${pc ? '왼쪽 위' : '스킬 위쪽'} 신호를 누르면 동료 둘을 부르거나, 함께 밀거나, 고른 자리로 보낼 수 있습니다.${pc ? ' G, Z, X, C, V로도 보냅니다.' : ''}` },
  { id: 'ult', title: '궁극기 쓰기', spot: 'ult', when: (a) => a.heroes[0].level >= UNLOCK[3] && a.heroes[0].cds[3] <= 0, done: (a) => a.heroes[0].cds[3] > 0,
    text: (pc) => `궁극기가 열렸습니다. 여럿이 뒤엉킨 싸움에서 ${pc ? 'R을' : isPhone() ? '빛나는 큰 단추를' : '맨 위 큰 단추를'} 누르세요. 다시 쓰려면 오래 기다려야 합니다.` },
  { id: 'goal', title: '이기는 조건', spot: 'map', when: (a) => towersLeft(a, 'enemy') < TOWER_POS.enemy.length, sec: 10,
    text: () => `포탑이 무너졌습니다. 남은 포탑을 차례로 부수면 적의 본진 ${BASE_NAME.enemy}을 칠 수 있습니다. 작은 지도에서 남은 포탑을 확인하세요.` },
];
/** 이것만 다 하면 안내가 끝난 것으로 친다 (나머지는 그런 일이 생길 때만 나온다) */
export const CORE = ['walk', 'fight', 'skill', 'level', 'home', 'ult'];

/** 해낸 뒤 '잘했습니다'를 보여 주는 시간 */
const CHEER = 1.4;
/** 이만큼 지나도 안 하면, 기다리는 다른 안내에 자리를 내준다 · 물러난 안내가 다시 나올 때까지 */
const PATIENT = 20, REST = 30;
export class Guide {
  /** 지금까지 걸은 거리 */ walked = 0;
  /** 귀환으로 본진에 돌아온 적이 있다 */ recalled = false; private calling = false;
  now: Step | null = null;
  /** 방금 해낸 단계 (잠깐 보여 준다) */ cheer: Step | null = null;
  private past = new Set<string>(); private rest = new Map<string, number>(); private at = 0; private cheerAt = -9; private spot: { x: number; y: number } | null = null;
  did(id: string): boolean { return this.past.has(id); }
  /** 꼭 해 볼 것을 다 했나 */
  get over(): boolean { return CORE.every((k) => this.past.has(k)); }
  /** 지금 단계를 건너뛴다 */
  skip(): void { if (this.now) { this.past.add(this.now.id); this.now = null; } this.cheer = null; }
  /** 화면을 다시 그릴 때마다 한 번 */
  tick(a: ArenaState): void {
    const t = a.b.time, u = bodyOf(a, a.heroes[0]);
    // 본진으로 옮겨진 것(귀환·되살아남)은 걸은 것이 아니다
    if (u) { const d = this.spot ? Math.hypot(u.pos.x - this.spot.x, u.pos.y - this.spot.y) : 0; if (d < 200) this.walked += d; else if (this.calling) this.recalled = true; this.spot = { x: u.pos.x, y: u.pos.y }; } else this.spot = null;
    this.calling = a.heroes[0].recallAt > 0;
    if (this.cheer) { if (t - this.cheerAt < CHEER) return; this.cheer = null; }
    const s = this.now;
    if (s) {
      const ok = !!s.done?.(a, this);
      if (ok || s.gone?.(a) || (!s.done || s.sec) && t - this.at >= (s.sec ?? 8)) { this.past.add(s.id); this.now = null; if (ok) { this.cheer = s; this.cheerAt = t; return; } }
      else if (s.done && s.when && t - this.at > 3 && !s.when(a, this)) this.now = null; // 때가 지나갔으면 거두고, 다시 때가 되면 보여 준다
      else if (t - this.at < PATIENT && !(s.idle && t - this.at > 4 && STEPS.some((n) => n !== s && n.when && !this.past.has(n.id) && (this.rest.get(n.id) ?? 0) <= t && !n.done?.(a, this) && n.when(a, this)))) return;
      else this.rest.set(s.id, t + REST);
    }
    for (const n of STEPS) {
      if (this.past.has(n.id) || (this.rest.get(n.id) ?? 0) > t) continue;
      if (n.done?.(a, this)) { this.past.add(n.id); continue; } // 안내보다 먼저 해 본 것
      if (n.when && !n.when(a, this)) continue;
      this.now = n; this.at = t; return;
    }
  }
}
