/** 아레나 한 판: 만들기와 한 걸음(1/30초) */
import { slipping } from './surge';
import { josa } from '../engine/josa';
import { loadoutKey } from './originals';
import { chasePace } from './trait';
import { inLine } from './row';
import { RUSH, rushMul } from './rush';
import { TURRET } from './rules';
import { RULES, type RuleKey } from './modes';
import { sieged } from './phase';
import { GENESIS, drifting } from './writ';
import { AIR, airborne, rooted } from './links';
import { feared, fleeDir, shelled } from './dread';
import { breathing } from './elements';
import { sentryStep } from './outpost';
import { CREEPING, creeping, damOf, nestStep, tauntOf } from './hatch';
import { covering, lordOf, rising, rummage } from './relic';
import { whirling } from './rove';
import { createBattle, STEP } from '../engine/simulation';
import { emit, sound, updateParticles } from '../engine/fx';
import { blockedAt, clearLine, findPath, navOf } from '../engine/nav';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { autoUpgrade } from './grade';
import { cue } from './audio';
import { CRAWL, crawlPos, crawling } from './gatecrawl';
import { riseStep, stirring, toRoad, willRise } from './risen';
import { rand } from '../engine/rng';
import { HEROES, HERO_KEYS, type HeroKey } from './heroes';
import { towerName, HAVEN_BLOCKS, ARENA_MISSION, BASE_NAME, CAMPS, CORE_POS, CORE_RADIUS, MAP, MAP_H, MAP_W, POSTS, RUIN_GATE, TOWER_POS, dirOf, drillMap, enterMap, laneY, type MapId } from './map';
import { pickTarget, think, shun } from './ai';
import { drillStep, isDummy, newDrill } from './practice';
import { plantStep, railMul } from './ground';
import { callMul } from './muster';
import { towPace } from './tow';
import { lureFor } from './brood';
import { tapeStep } from './tape';
import { diaryStep, enter, newDiary, act } from './diary';
import { boonBlasts, boonTroops } from './boons';
import { GIANT, gateStep, openGate, stands, waveGap, waveMul, type GateStart } from './gate';
import { mirrorsStep, newMirrors } from './mirrors';
import { marchDir, newSkyway, skywayStep, syncSkyway } from './skyway';
import { PURSE,
  BEASTS, FALLEN_KEEP, foeSkill, flood, addUnit, atFountain, resting, trespass, REST_HOME, look, seen, tend, autoBuy, canShop, bodyOf, d2, dist, give, guarded, hurt, heroOf, inReach, inSky, kindOf, living, newHero, other, say, spawnHero, strike, stunned, unitOf, updateFx, updateShots, updateSwings,
  type ArenaState, type Level, type Kind, type UnitInfo,
  heal,
  xpNeed,
} from './rules';

export { STEP };
export const THEME = { player: '#3fb4ff', enemy: '#ff5a3c' };
export const WAVE_FIRST = 6;
export const WAVE_EVERY = 26;
const SIDES: Side[] = ['player', 'enemy'];

/** 병사: 모습은 원작 병력, 수치는 양쪽이 똑같다 */
export const TROOPS: Record<'melee' | 'ranged' | 'siege', { def: Record<Side, string>; hp: number; atk: number; cd: number; range: number; speed: number; body: number; armor: number; xp: number; gold: number; splash: number }> = {
  melee: { def: { player: 'lgn_bulwarkGuard', enemy: 'ug_shield' }, hp: 440, atk: 15, cd: 1, range: 46, speed: 84, body: 12, armor: 10, xp: 24, gold: 34, splash: 0 },
  ranged: { def: { player: 'v07_shockRifleman', enemy: 'ug_guard' }, hp: 290, atk: 21, cd: 1.1, range: 165, speed: 84, body: 10, armor: 0, xp: 20, gold: 28, splash: 0 },
  siege: { def: { player: 'icl_siegeWalker', enemy: 'ug_lancer' }, hp: 900, atk: 42, cd: 1.9, range: 215, speed: 78, body: 17, armor: 22, xp: 46, gold: 72, splash: 40 },
};
/** 포탑 모습: 멀리서도 편이 갈리게 서로 다른 것을 쓴다 */
const TOWER_LOOK: Record<Side, string> = { player: 'df_turret', enemy: 'un_deckBattery' };
export const TOWER = { hp: 3750, atk: 200, cd: 0.95, range: 255, body: 26 };
/** 바깥, 안쪽, 본진 앞 */
export const TOWERS = [TOWER, { ...TOWER, hp: 3950, atk: 215 }, { ...TOWER, hp: 4400, atk: 240, range: 275, body: 32 }];
/** 본진도 싸운다: 포탑보다 멀리, 터지는 불덩이로 */
/** 본진 수리: 이만큼(초) 맞지 않으면 초마다 최대 체력의 이 비율씩 찬다 */
export const CORE_MEND = { wait: 8, rate: 0.004 };
export const CORE = { hp: 6900, atk: 140, cd: 1.15, range: 330 };
/** 불덩이가 터지는 넓이 */
export const CORE_SPLASH = 80;

export interface ArenaSetup { hero: HeroKey; seed?: number; /** 시험용: 내 영웅도 컴퓨터가 움직인다 */ auto?: boolean; level?: Level; /** 모의전용: 양쪽 구성을 따로 정한다 */ teams?: Record<Side, HeroKey[]>; /** 연습 판 */ practice?: boolean; /** 특별 규칙 */ rule?: RuleKey; /** 전장. 연습 판이 열리는 곳은 drillMap */ map?: MapId; /** 관문 돌파의 관문 하나. 전장과 규칙은 관문을 따른다 */ gate?: GateStart }

export function createArena(setup: ArenaSetup): ArenaState {
  enterMap(setup.practice ? drillMap(setup.map) : setup.gate?.plan.map ?? setup.map ?? 'horizon');
  const { state: b, ctx } = createBattle({ mission: ARENA_MISSION, loadout: { mainCommanderId: loadoutKey(setup.hero), deputyId: '' }, theme: THEME, seed: setup.seed } as Parameters<typeof createBattle>[0]);
  // 원작이 깔아 둔 시작 병력·사령관 특성은 걷어 낸다 (아레나는 모두 같은 조건)
  b.units = []; b.skills = []; b.radio = []; b.sounds = []; b.buildable = [];
  b.modifiers = { player: [], allyAI: [], enemyAI: [], defense: [] };
  b.ult = undefined;
  const a = { b, ctx, rule: setup.practice ? 'std' : setup.gate ? 'gate' : setup.rule ?? 'std', heroes: [], deeds: { got: new Set(), lastKill: -99, chain: 0, low: 1 }, info: new Map(), fx: new Map(), swings: [], runs: [], props: [], fields: [], dim: false, clouds: [], traps: [], mouths: [], flights: [], webs: [], bells: [], glades: [], elems: [], posts: [],
    orbits: [],
    roves: [], treks: [], vigils: [], musters: [], errands: [], fates: [], hunts: [], bounds: [], dusks: [], tows: [], gusts: [], annals: [], fronts: [], rows: [], surges: [], bolts: [],
    hatch: [], nests: [], relics: [], scraps: [], tides: [], husks: 0, thralls: 0, cues: [], aggro: new Map(), fallen: [], popups: [], feed: [], calls: [], nextWave: WAVE_FIRST, wave: 0, firstBlood: false, winner: null, vis: { player: new Set(), enemy: new Set() }, visAt: 0, camps: CAMPS.map((c) => ({ left: 0, at: BEASTS[c.kind].first })), level: setup.level ?? 'normal' } as unknown as ArenaState;
  // 나머지 자리는 무작위. 적은 우리 편(skip)을 뽑지 않는다: 같은 얼굴이 양쪽에 서면 헷갈린다.
  // 앞에 설 영웅과 멀리서 싸울 영웅이 적어도 하나씩은 들게 한다
  const draw = (first: HeroKey[], skip: HeroKey[] = []): HeroKey[] => {
    for (let n = 0; ; n++) {
      const pool = HERO_KEYS.filter((k) => !first.includes(k)), out = [...first];
      while (out.length < 3) { const [k] = pool.splice(Math.floor(rand(b) * pool.length), 1); if (!skip.includes(k)) out.push(k); }
      const kinds = new Set(out.map((k) => HEROES[k].cls)).size; // 병과가 서로 달라야 손발이 맞는다
      if (n > 60 || ((kinds === 3 || n > 40) && out.some((k) => HEROES[k].hp >= 1050) && out.some((k) => !HEROES[k].melee))) return out;
    }
  };
  // 적은 우리 편 셋 가운데 누구도 뽑지 않는다
  const ours = setup.teams?.player ?? draw([setup.hero]), team = (s: Side) => s === 'player' ? ours : setup.teams?.enemy ?? draw([], ours);
  a.heroes = team('player').map((k, i) => newHero(i, k, 'player', i === 0, (i > 0 && !setup.practice) || !!setup.auto))
    .concat(team('enemy').map((k, i) => newHero(i + 3, k, 'enemy', false, !setup.practice)));
  if (setup.practice) { a.drill = newDrill(); a.heroes[0].gold = 3000; }
  const cores = {} as ArenaState['cores'];
  for (const side of SIDES) {
    const ctl = side === 'player' ? 'defense' as const : 'enemyAI' as const;
    TOWER_POS[side].forEach((spot) => {
      if (setup.gate && !stands(setup.gate.plan.kind, side, spot)) return;
      const { x, y, tier, road } = spot;
      const t = addUnit(a, TOWER_LOOK[side], side, ctl, { x, y }, { kind: 'tower', hero: null, armor: 40, xp: 0, gold: 0, splash: 0, tier, road, ramp: 0 }, { ...TOWERS[tier], speed: 0 });
      t.facing = t.turretAngle = side === 'player' ? 0 : Math.PI;
    });
    const c = addUnit(a, 'df_turret', side, ctl, CORE_POS[side], { kind: 'core', hero: null, armor: 40, xp: 0, gold: 0, splash: CORE_SPLASH, ramp: 0 }, { ...CORE, speed: 0, body: CORE_RADIUS });
    b.units.pop();
    cores[side] = c;
    const pt = b.points[side === 'player' ? 'coreBlue' : 'coreRed'];
    pt.hp = c.hp;
  }
  a.cores = cores;
  const R = RULES[a.rule];
  for (const h of a.heroes) { spawnHero(a, h); h.gold += R.purse; while (h.level < R.level) give(a, h, xpNeed(h.level) / R.xp, 0); }
  if (MAP.skyway) a.skyway = newSkyway(!!a.drill); if (MAP.mirrors) a.mirrors = newMirrors(!!a.drill);
  if (a.drill) drillStep(a);
  if (setup.gate) { openGate(a, setup.gate); a.diary = newDiary(a.heroes[0].gold); look(a); return a; }
  if (!a.drill) a.diary = newDiary(a.heroes[0].gold);
  look(a);
  say(a, a.drill ? '허수아비를 상대로 마음껏 시험해 보세요' : R.kills ? `적 영웅을 먼저 ${R.kills}번 쓰러뜨리면 승리합니다` : `적의 본진 ${BASE_NAME.enemy}을 무너뜨리면 승리합니다`, null);
  return a;
}

function spawnWave(a: ArenaState): void {
  a.wave++;
  const grown = 1 + 0.055 * (a.wave - 1), grow = grown + (a.wave > 16 ? 0.12 * (a.wave - 16) : 0); // 오래 끌수록 병사가 세져 판이 끝난다. 뒤에 더 붙는 몫은 영웅의 피해가 따라가지 않는다
  const n = MAP.roads.length, two = n > 1; // 길이 여럿이면 병사를 나누어 보낸다
  const list: Array<'melee' | 'ranged' | 'siege'> = [...(n > 2 ? ['melee', 'melee', 'ranged'] as const : two ? ['melee', 'melee', 'ranged', 'ranged'] as const : ['melee', 'melee', 'melee', 'ranged', 'ranged', 'ranged'] as const), ...(a.wave % (a.wave > 12 ? 1 : 3) === 0 ? ['siege' as const] : [])];
  for (const side of SIDES) {
    const horde = RULES[a.rule].horde * (a.gate ? waveMul(a, side) * boonTroops(a, side) : 1); if (!horde) continue;
    // 적 포탑을 무너뜨린 쪽은 병사가 20%씩 세진다: 앞선 쪽이 판을 끝낼 수 있게
    const all = TOWER_POS[side].length, edge = 1 + 0.6 * (all - towersLeft(a, other(side))) / all;
    const might = a.heroes.some((h) => h.side === side && h.buffs.giant) ? 1.35 : 1; // 거수의 힘
    MAP.roads.forEach((off, road) => list.forEach((k, i) => {
      const t = TROOPS[k], col = k === 'melee' ? 0 : k === 'ranged' ? 1 : 2, row = k === 'siege' ? 0 : two ? (i % 2) - 0.5 : (i % 3) - 1;
      const lane = row * 46;
      const info: UnitInfo = { kind: k, hero: null, armor: t.armor, xp: t.xp, gold: t.gold, splash: t.splash, lane, road, grown };
      addUnit(a, t.def[side], side, side === 'player' ? 'allyAI' : 'enemyAI', { x: CORE_POS[side].x + dirOf(side) * (150 - col * 46), y: CORE_POS[side].y + Math.sign(off) * 70 + lane }, info,
        { hp: t.hp * grow * edge * might * horde, atk: t.atk * grow * edge * might * horde, cd: t.cd, range: t.range, speed: t.speed, body: t.body });
    }));
  }
}

/* ───────────── 움직임 ───────────── */

const solid = (k: Kind) => k === 'tower' || k === 'core';

function walk(u: UnitState, vx: number, vy: number, dt: number): void {
  const nav = navOf(ARENA_MISSION);
  const free = (x: number, y: number) => x > 30 && y > 40 && x < MAP_W - 30 && y < MAP_H - 40 && !(nav && blockedAt(nav, { x, y }));
  const ox = u.pos.x, oy = u.pos.y;
  let nx = ox + vx * dt, ny = oy + vy * dt;
  if (!free(nx, ny)) { if (free(nx, oy)) ny = oy; else if (free(ox, ny)) nx = ox; else if (free(ox, oy)) { nx = ox; ny = oy; } }
  u.pos.x = nx; u.pos.y = ny;
  u.vel.x = (nx - ox) / dt; u.vel.y = (ny - oy) / dt;
}

/** 본진을 나선 뒤 이만큼(초) 동안 이만큼 빨리 달린다. 적에게 맞거나 때리면 풀린다 */
const speedOf = (a: ArenaState, u: UnitState): number => { if (rooted(a, u)) return 0; const h = heroOf(a, u); return u.stats.moveSpeed * (h ? rushMul(a, h) : 1) * (a.b.time < u.slowUntil ? u.slowFactor : 1) * railMul(a, u) * (h ? chasePace(a, h, u) : callMul(a, a.info.get(u.uid))) * (h && a.tows.length ? towPace(a, h) : 1) * (h && airborne(a, h) ? 1 + AIR.speed : 1) * (h && a.nests.length && creeping(a, u) ? 1 + CREEPING.speed : 1); };
const turn = (from: number, to: number, max: number): number => { let d = to - from; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return from + Math.max(-max, Math.min(max, d)); };

/** 겹친 몸을 밀어내고 건물을 비켜 간다 */
function separate(a: ArenaState): void {
  const nav = navOf(ARENA_MISSION);
  // 밀려서 바위 속이나 싸움터 밖으로 들어가지는 않는다. 이미 바위에 걸린 몸은 빠져나오게 그대로 민다
  const shut = (x: number, y: number) => x < 30 || y < 40 || x > MAP_W - 30 || y > MAP_H - 40 || !!(nav && blockedAt(nav, { x, y }));
  const shove = (u: UnitState, dx: number, dy: number) => {
    const { x, y } = u.pos;
    if (!shut(x + dx, y + dy) || shut(x, y)) { u.pos.x = x + dx; u.pos.y = y + dy; } else if (!shut(x + dx, y)) u.pos.x = x + dx; else if (!shut(x, y + dy)) u.pos.y = y + dy;
  };
  const us = inTurn(a, a.b.units).filter((u) => { const k = kindOf(a, u); return u.hp > 0 && !inSky(a, u) && !slipping(a, u) && !solid(k) && k !== 'plant' && k !== 'decor' && k !== 'husk' && !crawling(a, a.info.get(u.uid)!); }); // 식물·기관차·허물은 밀리지도 막지도 않는다
  for (let i = 0; i < us.length; i++) for (let j = i + 1; j < us.length; j++) {
    const p = us[i], q = us[j], r = (p.radius + q.radius) * 0.85, dd = d2(p.pos, q.pos);
    if (dd >= r * r) continue;
    const l = Math.sqrt(dd) || 0.01, k = (r - l) * 0.25, x = dd < 1e-4 ? 0 : (q.pos.x - p.pos.x) / l, y = dd < 1e-4 ? 1 : (q.pos.y - p.pos.y) / l;
    // 영웅은 병사에게 덜 밀린다
    const hp = kindOf(a, p) === 'hero', hq = kindOf(a, q) === 'hero', wp = hp && !hq ? 0.3 : 1, wq = hq && !hp ? 0.3 : 1;
    shove(p, -x * k * wp, -y * k * wp); shove(q, x * k * wq, y * k * wq);
  }
  const blocks = [...a.b.units.filter((u) => u.hp > 0 && kindOf(a, u) === 'tower'), a.cores.player, a.cores.enemy].filter((c) => c.hp > 0).map((c) => ({ pos: c.pos, radius: c.radius })).concat(POSTS.map((pos) => ({ pos, radius: 5 })), HAVEN_BLOCKS);
  for (const u of us) for (const t of blocks) {
    const r = t.radius + u.radius + 4, l = dist(u.pos, t.pos);
    if (l >= r) continue;
    // 바로 앞에서 막히면 옆으로 비켜 돌게 조금 비틀어 민다
    const side = u.pos.y >= t.pos.y ? 1 : -1, ang = Math.atan2(u.pos.y - t.pos.y, u.pos.x - t.pos.x);
    const p = { x: t.pos.x + Math.cos(ang) * r, y: t.pos.y + Math.sin(ang) * r + side * 1.4 };
    if (!shut(p.x, p.y)) { u.pos.x = p.x; u.pos.y = p.y; }
  }
}

/** 공포: 제 걸음으로 소리에서 달아난다 */
function flee(a: ArenaState, u: UnitState, dt: number): void {
  const w = fleeDir(a, u, dt), h = heroOf(a, u), sp = h && (sieged(a, h) || a.b.time < (u.leapAt ?? -9) + 0.4) ? 0 : speedOf(a, u);
  walk(u, Math.cos(w) * sp, Math.sin(w) * sp, dt); if (h && sp > 0) h.movedAt = a.b.time;
  u.turretAngle = u.facing = turn(u.facing, w, 12 * dt);
}

/** 도발: 마르타에게 다가가 마르타만 친다 */
function lured(a: ArenaState, u: UnitState, t: UnitState, dt: number): void {
  const h = heroOf(a, u), w = Math.atan2(t.pos.y - u.pos.y, t.pos.x - u.pos.x); u.targetUid = t.uid; u.turretAngle = u.facing = turn(u.facing, w, 12 * dt);
  if (inReach(u, t)) { strike(a, u, t); return; }
  const sp = h && (sieged(a, h) || a.b.time < (u.leapAt ?? -9) + 0.4) ? 0 : speedOf(a, u); walk(u, Math.cos(w) * sp, Math.sin(w) * sp, dt); if (h && sp > 0) h.movedAt = a.b.time;
}

/** 저절로 다가갈 때 디딜 다음 자리: 바위가 가로막으면 돌아가는 길의 첫 모퉁이 */
function detour(from: Vec2, to: Vec2): Vec2 { const nav = navOf(ARENA_MISSION); return nav && !clearLine(nav, from, to) ? findPath(nav, from, to)?.find((p) => dist(p, from) > 24) ?? to : to; }

function heroStep(a: ArenaState, u: UnitState, dt: number): void {
  const h = heroOf(a, u), b = a.b;
  if (!h) return;
  u.vel.x = u.vel.y = 0;
  if (feared(a, u) && !stunned(a, u) && !inSky(a, u) && !a.winner && !shelled(h)) { flee(a, u, dt); return; }
  if (drifting(a, h) && !a.winner) { const k = Math.hypot(h.move.x, h.move.y); if (k > 0.08) walk(u, h.move.x / Math.max(1, k) * speedOf(a, u) * GENESIS.drift, h.move.y / Math.max(1, k) * speedOf(a, u) * GENESIS.drift, dt); return; } // 제네시스: 떠서 천천히 움직인다
  if (stunned(a, u) || inSky(a, u) || a.winner || b.time < h.holdUntil || isDummy(a, h) && !tauntOf(a, u)) return;
  const bait = tauntOf(a, u); if (bait && !shelled(h)) { lured(a, u, bait, dt); return; }
  if (h.recallAt) { u.turretAngle = u.facing; return; }
  let mx = h.move.x, my = h.move.y;
  const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
  const still = l < 0.08;
  // 사람: 공격을 누르면 조금 먼 적에게도 다가간다. 가만히 서 있으면 닿는 적을 알아서 친다. 발이 묶였거나 공성 모드면 걸을 수 없으니 닿는 적만 본다
  const t = h.attack || (still && !h.ai && h.hideUntil <= a.b.time) ? pickTarget(a, h, u, h.attack && still && (h.ai || !sieged(a, h) && speedOf(a, u) > 0) ? 170 : 0) : null;
  let hitting = false;
  if (t) {
    if (inReach(u, t)) { if (u.cooldown <= 0 && b.time >= h.beamUntil && !breathing(h) && !covering(a, h) && !whirling(a, h)) strike(a, u, t); hitting = true; }
    else if (h.attack && still) { const to = h.ai ? t.pos : detour(u.pos, t.pos), d = dist(to, u.pos) || 1; mx = (to.x - u.pos.x) / d; my = (to.y - u.pos.y) / d; }
  }
  let sp = speedOf(a, u);
  if (sieged(a, h)) sp = 0;
  if (b.time < h.beamUntil) sp *= 0.45;
  if (hitting && u.cooldown > u.stats.attackCooldown - 0.22 && !slipping(a, u)) sp *= 0.35; // 휘두르는 순간엔 발이 느려진다. 질주하는 라훈은 달리면서 찌른다
  if (b.time < (u.leapAt ?? -9) + 0.4) sp = 0;
  if (mx || my) {
    if (sp > 0) h.movedAt = b.time;
    walk(u, mx * sp, my * sp, dt);
    if (b.time >= h.beamUntil && !(hitting && u.cooldown > u.stats.attackCooldown - 0.35)) u.facing = turn(u.facing, Math.atan2(my, mx), 14 * dt);
  }
  if (!hitting) u.turretAngle = u.facing;
}

/** 내가 멀리 있거나 쓰러져 있을 때 공격받는 우리 포탑의 체력이 절반 아래로 내려가면 한 번 글로 알린다 */
export const ALARM = { below: 0.5, far: 800 };
function alarm(a: ArenaState): void {
  const me = bodyOf(a, a.heroes[0]);
  for (const u of a.b.units) {
    if (u.side !== 'player' || u.hp <= 0 || u.hp >= u.stats.maxHp * ALARM.below || a.b.time - (u.hurtAt ?? -9) > 0.2) continue;
    const i = a.info.get(u.uid); if (i?.kind !== 'tower' || i.told || (me && Math.hypot(me.pos.x - u.pos.x, me.pos.y - u.pos.y) <= ALARM.far)) continue;
    i.told = true; say(a, `우리 ${josa(towerName(i.tier ?? 0, i.road), '이/가')} 위험합니다`, 'enemy', true);
  }
}

/** 괴수가 나올 때가 되면 자리에 세운다 */
function camps(a: ArenaState, dt: number): void {
  a.camps.forEach((c, n) => {
    const { kind, pos } = CAMPS[n], warn = c.at - CRAWL.warn;
    if (kind === 'giant' && c.left <= 0 && a.b.time >= warn && a.b.time - dt < warn) { say(a, `옛 별문이 깨어납니다. 곧 ${josa(BEASTS.giant.name, '이/가')} 나옵니다`, null, true); sound(a.b, 'thrust', RUIN_GATE); }
    if (c.left > 0 || a.b.time < c.at) return;
    const B = BEASTS[kind], min = a.b.time / 60;
    c.left = B.n; const tough = a.gate && kind === 'giant' ? GIANT.hp : 1;
    for (let k = 0; k < B.n; k++) {
      const u = addUnit(a, B.def, 'enemy', 'enemyAI', { x: pos.x + (k - (B.n - 1) / 2) * 56, y: pos.y }, { kind: 'beast', hero: null, armor: B.armor, xp: B.xp, gold: B.gold, splash: 0, camp: n, rage: null },
        { hp: (B.hp + B.hpMin * min) * tough, atk: B.atk * (1 + 0.05 * min), cd: B.cd, range: B.range, speed: 110, body: B.body });
      u.facing = u.turretAngle = Math.PI / 2;
    }
    if (kind === 'giant') {
      const u = a.b.units[a.b.units.length - 1]; a.info.get(u.uid)!.crawl = a.b.time; u.pos = crawlPos(pos, 0);
      say(a, `${josa(B.name, '이/가')} 나왔습니다${a.gate ? '' : '.' + (willRise(a) ? ' 쓰러뜨린 편으로 다시 일어섭니다' : ' 잡으면 우리 편 모두 강해집니다')}`, null, true); cue(a, 'giant'); emit(a.b, 'ring', RUIN_GATE, '#ff7ac0', { life: 1, size: 220 }); emit(a.b, 'ember', RUIN_GATE, '#ff7ac0', { count: 26, speed: 150, life: 1.2, size: 3.4 });
    }
  });
}
/** 괴수: 맞기 전에는 가만있고, 자리에서 멀어지면 돌아가 회복한다 */
function beastStep(a: ArenaState, u: UnitState, i: UnitInfo, dt: number): void {
  u.vel.x = u.vel.y = 0;
  if (crawling(a, i)) {
    const sec = a.b.time - i.crawl!; u.pos = crawlPos(CAMPS[i.camp!].pos, sec); u.facing = u.turretAngle = Math.PI / 2;
    if (Math.floor(sec / 0.55) !== Math.floor((sec - dt) / 0.55)) { emit(a.b, 'debris', { x: u.pos.x, y: u.pos.y + 20 }, '#a8835a', { count: 7, speed: 130, life: 0.6, size: 3 }); a.b.shake = Math.max(a.b.shake, 0.08); }
    return;
  }
  if (stunned(a, u) || a.winner) return;
  const home = CAMPS[i.camp!].pos, off = dist(u.pos, home), sp = speedOf(a, u);
  let t = unitOf(a, i.rage ?? null);
  if (t && (off > 230 || dist(t.pos, home) > 380 || inSky(a, t))) t = null;
  // 때리던 상대가 달아나면 곁의 다른 영웅에게
  if (!t && i.rage != null) for (const h of a.heroes) { const e = bodyOf(a, h); if (e && off < 230 && dist(e.pos, u.pos) < 170 && !inSky(a, e)) { t = e; break; } }
  // 싸우는 중에 곁에 허물이 서면 그것부터 친다. 한 마리가 한 번만 속는다
  if (t && !i.fooled && kindOf(a, t) !== 'husk') { const husk = lureFor(a, u); if (husk && dist(husk.pos, home) < 380) { t = husk; i.fooled = true; } }
  i.rage = t?.uid ?? null;
  if (t) {
    for (const e of a.b.units) { const j = a.info.get(e.uid); if (j?.kind === 'beast' && j.camp === i.camp) j.rage ??= t.uid; }
    if (inReach(u, t)) { strike(a, u, t); u.turretAngle = u.facing = turn(u.facing, Math.atan2(t.pos.y - u.pos.y, t.pos.x - u.pos.x), 10 * dt); return; }
    const d = dist(t.pos, u.pos); walk(u, (t.pos.x - u.pos.x) / d * sp, (t.pos.y - u.pos.y) / d * sp, dt);
  } else {
    heal(a, u, u.stats.maxHp * 0.12 * dt);
    if (off > 40) walk(u, (home.x - u.pos.x) / off * sp * 1.4, (home.y - u.pos.y) / off * sp * 1.4, dt);
  }
  if (u.vel.x || u.vel.y) u.turretAngle = u.facing = turn(u.facing, Math.atan2(u.vel.y, u.vel.x), 10 * dt);
}

function troopStep(a: ArenaState, u: UnitState, i: UnitInfo, dt: number): void {
  const b = a.b, dir = dirOf(u.side);
  u.vel.x = u.vel.y = 0;
  if (stunned(a, u) || a.winner || rising(a, i) || stirring(a, i)) return;
  if (inLine(a, u)) return; // 도르의 줄에 섰다: 걸음은 row.ts 가 옮긴다
  if (feared(a, u)) { flee(a, u, dt); return; }
  const bait = tauntOf(a, u); if (bait) { lured(a, u, bait, dt); return; }
  let t = unitOf(a, u.targetUid);
  const see = i.march?.via ? 120 : Math.max(230, u.stats.attackRange + 60);
  if (t && (guarded(a, t) || !seen(a, u.side, t) || dist(t.pos, u.pos) > see + 90 + t.radius)) t = null;
  if (!t || b.time >= u.retargetAt) {
    u.retargetAt = b.time + 0.5;
    // 가까운 병사 → 영웅 → 건물. 붙잡고 있던 상대가 닿는 거리면 그대로
    if (!t || !inReach(u, t)) {
      let best: UnitState | null = null, score = Infinity;
      for (const e of living(a, other(u.side))) {
        if (guarded(a, e) || !seen(a, u.side, e)) continue;
        const d = dist(e.pos, u.pos) - e.radius; if (d > see) continue;
        const k = kindOf(a, e), s = d + (k === 'hero' ? 90 : solid(k) ? 60 : k === 'plant' ? 50 : 0); if (k === 'husk') continue; // 허물은 끄는 거리 안에서만 (아래)
        if (s < score) { score = s; best = e; }
      }
      t = best;
    }
    // 곁에 적의 허물이 서 있으면 그것부터 친다 (미끼)
    const husk = lureFor(a, u); if (husk) t = husk;
    u.targetUid = t?.uid ?? null;
  }
  const sp = speedOf(a, u); let to: Vec2 | null = null;
  if (t) {
    if (inReach(u, t)) { strike(a, u, t); u.turretAngle = u.facing = turn(u.facing, Math.atan2(t.pos.y - u.pos.y, t.pos.x - u.pos.x), 10 * dt); return; }
    const d = dist(t.pos, u.pos); walk(u, (t.pos.x - u.pos.x) / d * sp, (t.pos.y - u.pos.y) / d * sp, dt);
  } else if (damOf(a, i)) { // 새끼와 모체는 칠 적이 없으면 아르케를 따라다닌다
    const m = damOf(a, i)!, d = dist(m.pos, u.pos), k = d > 70 ? Math.min(1, (d - 50) / 60) : 0; walk(u, (m.pos.x - u.pos.x) / (d || 1) * sp * k, (m.pos.y - u.pos.y) / (d || 1) * sp * k, dt);
  } else if (lordOf(a, i)) { // 망령과 고철 거인도 칠 적이 없으면 주인을 따라다닌다
    const m = lordOf(a, i)!, d = dist(m.pos, u.pos), k = d > 80 ? Math.min(1, (d - 60) / 60) : 0; walk(u, (m.pos.x - u.pos.x) / (d || 1) * sp * k, (m.pos.y - u.pos.y) / (d || 1) * sp * k, dt);
  } else if (i.risen && !i.risen.on && (to = toRoad(u, i))) { // 일어선 거수는 먼저 길로 내려온다
    walk(u, to.x * sp, to.y * sp, dt);
  } else if ((a.skyway || a.mirrors) && !!(to = marchDir(a, u, i))) { // 별다리를 건너 적의 포탑 뒤로. 골목으로 밀려난 병사는 큰길로
    walk(u, to.x * sp, to.y * sp, dt);
  } else {
    const y = laneY(i.road ?? 0, u.pos.x), gap = y + (i.lane ?? 0) - u.pos.y, vy = Math.max(-0.5, Math.min(0.5, gap / 60)), vx = Math.sqrt(1 - vy * vy);
    // 길이 휘는 만큼 돌려 걷는다
    const bend = (laneY(i.road ?? 0, u.pos.x + dir * 40) - y) / 40, l = Math.hypot(1, bend);
    walk(u, dir * (vx - vy * bend) / l * sp, (vy + vx * bend) / l * sp, dt);
  }
  if (u.vel.x || u.vel.y) u.turretAngle = u.facing = turn(u.facing, Math.atan2(u.vel.y, u.vel.x), 10 * dt);
}

/** 포탑·핵: 우리 영웅을 때린 적 영웅 → 가까운 병사 → 영웅 */
function towerStep(a: ArenaState, u: UnitState): void {
  if (a.winner) return;
  const b = a.b, now = unitOf(a, u.targetUid);
  let t = now && now.side !== u.side && inReach(u, now) && !guarded(a, now) && seen(a, u.side, now) ? now : null;
  let bully: UnitState | null = null, last = b.time - TURRET.hold;
  for (const e of living(a, other(u.side))) {
    if (!inReach(u, e) || kindOf(a, e) !== 'hero' || guarded(a, e) || !seen(a, u.side, e)) continue;
    const at = a.aggro.get(e.uid) ?? -99; if (at > last || at === last && e === now) { last = at; bully = e; }
  }
  if (bully && !(t && b.time - (a.aggro.get(t.uid) ?? -99) < TURRET.hold)) t = bully; // 이미 그런 영웅을 노리고 있으면 바꾸지 않는다
  if (!t) {
    let score = Infinity;
    for (const e of living(a, other(u.side))) {
      if (!inReach(u, e) || guarded(a, e) || !seen(a, u.side, e) || kindOf(a, e) === 'husk') continue; // 포탑과 본진은 허물에 속지 않는다
      const s = dist(e.pos, u.pos) + (kindOf(a, e) === 'hero' ? 1000 : 0);
      if (s < score) { score = s; t = e; }
    }
  }
  // 포탑이 나를 노리기 시작하면 경고한다
  if (t && t.uid !== u.targetUid && t.uid === a.heroes[0].uid) cue(a, 'aimed', undefined, true);
  u.targetUid = t?.uid ?? null;
  if (t) strike(a, u, t);
}

/* ───────────── 한 걸음 ───────────── */

/**
 * 쓰러진 병력의 정보(a.info)를 치운다: 그러지 않으면 병사 하나하나의 것이 판이 끝날 때까지 남아 이어하기 저장이 갈수록 커진다.
 * 날아가던 포탄과 남은 불이 쏜 이를 몇 초 뒤까지 찾아보므로(재어 보니 4초쯤) 넉넉히 기다렸다가 지운다. 살아 있는 몸과 본진의 것은 지우지 않는다.
 */
export const FORGET = { every: 10, wait: 60 };
function forget(a: ArenaState, dt: number): void {
  const t = a.b.time; if (Math.floor(t / FORGET.every) === Math.floor((t - dt) / FORGET.every)) return;
  const up = new Set(a.b.units.map((u) => u.uid)); for (const side of SIDES) up.add(a.cores[side].uid); for (const h of a.heroes) if (h.uid !== null) up.add(h.uid);
  for (const [uid, i] of a.info) { if (up.has(uid)) { if (i.goneAt !== undefined) delete i.goneAt; continue; } if (i.goneAt === undefined) i.goneAt = t; else if (t - i.goneAt >= FORGET.wait) a.info.delete(uid); }
}

/**
 * 한 걸음 안에서 누가 먼저 움직이나. 늘 같은 차례로 돌리면 앞에 적힌 우리 편이 같은 때의 맞대결에서 조금씩 이긴다
 * (먼저 친 쪽이 쓰러뜨리면 상대의 주먹은 헛나간다). 그래서 걸음의 절반은 차례를 거꾸로 한다.
 */
export const backward = (a: ArenaState): boolean => Math.imul(Math.round(a.b.time / STEP), 0x9e3779b1) < 0;
const inTurn = <T>(a: ArenaState, l: readonly T[]): T[] => (backward(a) ? [...l].reverse() : [...l]);

export function stepArena(a: ArenaState, dt = STEP): void {
  const b = a.b;
  syncSkyway(a);
  b.time += dt;
  b.shake = Math.max(0, b.shake - dt * 2.2); b.flash = Math.max(0, b.flash - dt * 2.5);
  updateParticles(b, dt);
  if (!a.winner) {
    if (b.time >= a.visAt) look(a);
    camps(a, dt);
    if (b.time >= a.nextWave && (!a.drill || a.drill.waves)) { spawnWave(a); a.nextWave += a.gate ? waveGap(a, WAVE_EVERY) : WAVE_EVERY; }
    drillStep(a);
    if (a.gate) { gateStep(a, dt); boonBlasts(a, dt); }
    for (const h of inTurn(a, a.heroes)) {
      for (let i = 0; i < 4; i++) h.cds[i] = Math.max(0, h.cds[i] - dt);
      const u = bodyOf(a, h);
      give(a, h, 0, PURSE.sec * dt * (h.side === 'enemy' ? foeSkill(a).income : 1));
      if (!h.me || h.ai || h.auto) autoUpgrade(a, h);
      if (h.ai && !u) autoBuy(a, h);
      if ((h.undo.length || h.shopHold) && !canShop(a, h)) { h.undo = []; delete h.shopHold; }
      if (h.me && !h.ai && h.shopAuto && !h.shopHold && !a.drill && canShop(a, h)) { const got = autoBuy(a, h); if (got.length) { cue(a, 'gold', undefined, true); say(a, `자동 구매: ${got.join(', ')}`, 'player'); } }
      if (!u) { if (h.uid === null && b.time >= h.respawnAt) spawnHero(a, h); continue; }
      if (atFountain(a, h)) h.rushUntil = b.time + RUSH.sec; else if (b.time - h.lastHit < 0.2) h.rushUntil = 0;
      const rate = resting(a, h) ? REST_HOME.rate : b.time - h.lastHurt > 6 ? 0.008 + h.gear.regen : 0.002;
      heal(a, u, u.stats.maxHp * rate * dt);
      if (trespass(h.side, u.pos) && Math.floor(b.time * 2) !== Math.floor((b.time - dt) * 2)) { hurt(a, u, u.stats.maxHp * REST_HOME.burn, { hero: null, uid: null, pure: true }); if (u.hp <= 0) continue; }
      if (h.ai) think(a, h);
      if (h.ai) shun(h, u);
      if (h.ai) rummage(a, h, u);
      tend(a, h);
    }
  }
  for (const u of inTurn(a, b.units)) {
    if (u.hp <= 0) continue;
    const i = a.info.get(u.uid);
    if (!i) continue; enter(i.art); act(i.kind === 'hero' ? i.hero : i.plant?.owner ?? i.sentry?.owner ?? null);
    u.cooldown = Math.max(0, u.cooldown - dt); u.hitFlash = Math.max(0, u.hitFlash - dt);
    u.muzzleFlash = Math.max(0, u.muzzleFlash - dt); u.recoil = Math.max(0, u.recoil - dt * 4);
    if (u.expireAt !== undefined && b.time >= u.expireAt) { u.hp = 0; continue; }
    if (i.kind === 'hero') heroStep(a, u, dt);
    else if (i.kind === 'tower') towerStep(a, u);
    else if (i.kind === 'beast') beastStep(a, u, i, dt);
    else if (i.sentry) sentryStep(a, u, i);
    else if (i.nest) nestStep(a, u, i);
    else if (i.kind === 'plant') plantStep(a, u, i);
    else if (i.kind === 'decor' || i.kind === 'husk') continue;
    else troopStep(a, u, i, dt);
  }
  enter(); act();
  for (const side of inTurn(a, SIDES)) { const c = a.cores[side]; c.cooldown = Math.max(0, c.cooldown - dt); if (c.hp > 0) towerStep(a, c); if (c.hp > 0 && c.hp < c.stats.maxHp && b.time - (c.hurtAt ?? -99) >= CORE_MEND.wait) c.hp = Math.min(c.stats.maxHp, c.hp + c.stats.maxHp * CORE_MEND.rate * dt); const p = b.points[side === 'player' ? 'coreBlue' : 'coreRed']; p.hitFlash = Math.max(0, p.hitFlash - dt); }
  separate(a);
  skywayStep(a, dt); mirrorsStep(a, dt); riseStep(a); alarm(a);
  flood(a); updateSwings(a); updateShots(a, dt); updateFx(a, dt);
  if (b.ultRuns?.length) b.ultRuns = b.ultRuns.filter((r) => !('until' in r) || b.time < r.until + (r.kind === 'avalancheWall' ? 0.9 : 0)); // 눈 벽은 흩어지는 동안 더 보인다
  if (b.units.some((u) => u.hp <= 0)) { for (const u of b.units) if (u.hp <= 0) a.aggro.delete(u.uid); b.units = b.units.filter((u) => u.hp > 0); }
  forget(a, dt);
  a.fallen = a.fallen.filter((f) => b.time - f.at < FALLEN_KEEP);
  a.popups = a.popups.filter((p) => b.time - p.at < 1);
  a.calls = a.calls.filter((c) => b.time - c.at < 2.6);
  a.feed = a.feed.filter((f) => b.time - f.at < 6);
  tapeStep(a, dt);
  diaryStep(a, dt, a.heroes[0].uid !== null && atFountain(a, a.heroes[0]));
}

export const towersLeft = (a: ArenaState, side: Side): number => a.b.units.filter((u) => u.side === side && u.hp > 0 && kindOf(a, u) === 'tower').length;
export const heroPos = (a: ArenaState, id: number): Vec2 | null => bodyOf(a, a.heroes[id])?.pos ?? null;
