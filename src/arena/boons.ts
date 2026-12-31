/**
 * 관문 돌파의 축복. 내 영웅에게만 붙고, 남은 관문 내내 간다.
 * 이름과 설명, 어느 영웅에게 내놓을지와 싸움에서 하는 일을 모두 여기에 적는다. rules.ts 는 관문일 때만 아래의 갈고리를 부른다.
 */
import type { Side, UnitState } from '../engine/types';
import { emit, sound } from '../engine/fx';
import { cue } from './audio';
import { HEROES, frontline, type HeroKey } from './heroes';
import { BUILD } from './items';
import { cocoonOf } from './links';
import type { GateKind } from './gate';
import { doing } from './diary';
import { blast, boost, bodyOf, d2, guarded, heal, hurt, kindOf, living, other, say, slow, type ArenaState, type HeroSt, type HitFrom, type UnitInfo } from './rules';

export type BoonId = 'twice' | 'chain' | 'frost' | 'quick' | 'execute' | 'burst' | 'third' | 'encore' | 'hunter' | 'feast' | 'vault' | 'revive' | 'shell' | 'thorns' | 'edge' | 'brink' | 'side' | 'march';

/** 숫자는 여기에만 둔다. 설명 글도 이 숫자에서 만든다 */
export const BOON = {
  twice: { sec: 5, k: 1 }, chain: { every: 3, n: 3, r: 270, k: 0.8 }, frost: { by: 0.25, sec: 1.2 }, quick: { cd: 0.6 }, execute: { below: 0.14 },
  burst: { wait: 1.2, r: 130, dmg: 50, up: 14, again: 4 }, third: { every: 3, cut: 0.75 }, encore: {}, hunter: { cut: 0.5 }, feast: { heal: 0.35 },
  vault: { sec: 3, taken: 0.35 }, revive: { hp: 0.5 }, shell: { calm: 5, k: 0.2, sec: 20 }, thorns: { k: 0.25 }, edge: { dealt: 0.25, taken: 0.08 },
  brink: { below: 0.4, aspd: 0.45, steal: 0.2 }, side: { r: 380, dealt: 0.12, taken: 0.1 }, march: { k: 0.5 },
} as const;
const B = BOON, pc = (n: number): string => `${Math.round(n * 100)}%`;

/** 스킬의 쓰임이 뛰어들기인 영웅 */
const leaps = (k: HeroKey): boolean => HEROES[k].skills.some((s) => s.use === 'dash');
/** 평타로 싸우는 영웅: 추천 아이템이 평타 쪽이다 */
const strikes = (k: HeroKey): boolean => { const l = BUILD[k].slice(0, 3); return l.includes('starblade') || l.includes('bloodsaw') || l.includes('repeater'); };
/** 피해를 주는 보통 스킬의 수 (켜고 끄는 대기 짧은 것은 뺀다) */
const arts = (k: HeroKey): number => HEROES[k].skills.slice(0, 3).filter((s) => s.dmg > 0 && s.cd >= 4).length;
/** 대기 시간이 줄면 이로운 보통 스킬의 수 */
const longs = (k: HeroKey): number => HEROES[k].skills.slice(0, 3).filter((s) => s.cd >= 4).length;
/** 앞에 서서 맞는 영웅 */
const front = frontline;

export interface Boon { name: string; desc: string; icon: string; /** 이 영웅에게 쓸모가 있나 */ fit: (k: HeroKey, left: GateKind[]) => boolean }
export const BOONS: Record<BoonId, Boon> = {
  twice: { name: '겹쳐 치기', icon: 'zrk_palm', desc: `스킬을 쓰면 ${B.twice.sec}초 안의 다음 평타가 두 번 때립니다.`, fit: (k) => longs(k) >= 2 },
  chain: { name: '튀는 번개', icon: 'sl_spur', desc: `평타 ${B.chain.every}번마다 번개가 가까운 적 ${B.chain.n}명에게 튀어 평타 피해의 ${pc(B.chain.k)}를 줍니다.`, fit: strikes },
  frost: { name: '서리 손길', icon: 'ska_chase', desc: `내 평타에 맞은 적이 ${B.frost.sec}초 동안 ${pc(B.frost.by)} 느려집니다.`, fit: (k) => strikes(k) && k !== 'ursha' && k !== 'halvar' },
  quick: { name: '쉬지 않는 손', icon: 'rs3_rapidCycle', desc: `평타로 적 영웅을 때릴 때마다 모든 스킬의 대기 시간이 ${B.quick.cd}초씩 줄어듭니다.`, fit: (k) => strikes(k) && longs(k) >= 2 },
  execute: { name: '숨통 끊기', icon: 'ksh_rend', desc: `체력이 ${pc(B.execute.below)} 아래인 적 영웅을 평타로 때리면 바로 쓰러뜨립니다.`, fit: strikes },
  burst: { name: '뒤늦은 폭발', icon: 'ign_overheat', desc: `내 스킬에 맞은 적 영웅은 ${B.burst.wait}초 뒤 터져, 둘레의 적과 함께 ${B.burst.dmg}에 레벨마다 ${B.burst.up}을 더한 피해를 입습니다. 한 적에게 ${B.burst.again}초마다 한 번 일어납니다.`, fit: (k) => arts(k) >= 2 },
  third: { name: '셋째 박자', icon: 'boon_third', desc: `스킬을 세 번 쓸 때마다 그 셋째 스킬의 대기 시간이 ${pc(B.third.cut)} 짧아집니다.`, fit: (k) => longs(k) >= 2 },
  encore: { name: '다시 한 곡', icon: 'tn_crescendo', desc: '궁극기를 쓰면 나머지 스킬 셋을 바로 다시 쓸 수 있습니다.', fit: (k) => longs(k) >= 2 },
  hunter: { name: '사냥의 기억', icon: 'ksh_bloodScent', desc: `적 영웅을 쓰러뜨리거나 도우면 궁극기의 남은 대기 시간이 ${pc(B.hunter.cut)} 줄어듭니다.`, fit: () => true },
  feast: { name: '승리의 잔', icon: 'ves_feast', desc: `적 영웅을 쓰러뜨리거나 도우면 최대 체력의 ${pc(B.feast.heal)}를 회복합니다.`, fit: () => true },
  vault: { name: '바람을 탄 몸', icon: 'vlo_leap', desc: `뛰거나 옮겨 가는 스킬을 쓰면 ${B.vault.sec}초 동안 받는 피해가 ${pc(B.vault.taken)} 줄어듭니다.`, fit: leaps },
  revive: { name: '한 번 더 일어서기', icon: 'bu_exmHalo', desc: `관문마다 한 번, 쓰러질 때 그 자리에서 체력의 ${pc(B.revive.hp)}로 되살아나고, 그 뒤 2초 동안 받는 피해가 40% 줄어듭니다.`, fit: () => true },
  shell: { name: '고요한 껍질', icon: 'sl_cocoonWrap', desc: `${B.shell.calm}초 동안 맞지 않으면 최대 체력의 ${pc(B.shell.k)}만큼 피해를 막는 껍질을 두릅니다.`, fit: (k) => k !== 'silla' && k !== 'grit' },
  thorns: { name: '되받아치기', icon: 'bu_mirrorArray', desc: `적 영웅에게 받은 피해의 ${pc(B.thorns.k)}를 그대로 돌려줍니다.`, fit: front },
  edge: { name: '양날의 칼', icon: 'boon_edge', desc: `주는 피해가 ${pc(B.edge.dealt)} 늘지만, 받는 피해도 ${pc(B.edge.taken)} 늘어납니다.`, fit: () => true },
  brink: { name: '벼랑 끝의 힘', icon: 'brn_overdrive', desc: `체력이 ${pc(B.brink.below)} 아래면 공격 속도가 ${pc(B.brink.aspd)} 빨라지고 준 피해의 ${pc(B.brink.steal)}만큼 체력을 회복합니다.`, fit: strikes },
  side: { name: '어깨를 나란히', icon: 'mta_close', desc: `곁에 우리 영웅이 있으면 주는 피해가 ${pc(B.side.dealt)} 늘고 받는 피해가 ${pc(B.side.taken)} 줄어듭니다.`, fit: () => true },
  march: { name: '앞장선 병사들', icon: 'rs_assemblyLine', desc: `우리 병사의 체력과 공격력이 ${pc(B.march.k)} 늘어납니다. 포탑을 무너뜨릴 때 큰 힘이 됩니다.`, fit: (_, left) => left.includes('siege') },
};
export const BOON_IDS = Object.keys(BOONS) as BoonId[];

/** 내놓을 축복 셋: 이 영웅에게 쓸모 있고 아직 없는 것에서 뽑는다. left 는 남은 관문의 조건 */
export function offerOf(hero: HeroKey, own: BoonId[], left: GateKind[], rnd: () => number): BoonId[] {
  const pool = BOON_IDS.filter((b) => !own.includes(b) && BOONS[b].fit(hero, left)), out: BoonId[] = [];
  while (out.length < 3 && pool.length) out.push(...pool.splice(Math.floor(rnd() * pool.length), 1));
  return out;
}

/* ───────────── 싸움에서 하는 일. 모두 a.gate 가 있을 때만 불린다 ───────────── */

const has = (a: ArenaState, h: HeroSt | null, id: BoonId): h is HeroSt => h?.id === 0 && a.gate!.boons.includes(id);

/** 스킬을 쓴 바로 뒤 (대기 시간을 적은 다음) */
export function boonCast(a: ArenaState, h: HeroSt, i: number): void {
  if (h.id !== 0) return; const s = a.gate!.b, t = a.b.time;
  if (has(a, h, 'twice')) s.twice = t + B.twice.sec;
  if (has(a, h, 'third') && h.def.skills[i].cd >= 4 && ++s.casts % B.third.every === 0) h.cds[i] *= 1 - B.third.cut;
  if (has(a, h, 'encore') && i === 3) h.cds[0] = h.cds[1] = h.cds[2] = 0;
  if (has(a, h, 'vault') && h.def.skills[i].use === 'dash') boost(a, h, 'vault', B.vault.sec, { taken: B.vault.taken });
}
/** 평타를 휘두르거나 쏘는 순간. dmg 는 그 평타의 피해 */
export function boonStrike(a: ArenaState, h: HeroSt, u: UnitState, t: UnitState, dmg: number): void {
  if (h.id !== 0) return; const s = a.gate!.b, now = a.b.time;
  if (now < s.twice) { s.twice = 0; a.swings.push({ at: now + 0.3, uid: u.uid, target: t.uid, dmg: dmg * B.twice.k, twin: true }); }
  if (has(a, h, 'chain') && ++s.hits % B.chain.every === 0) {
    const l = [...living(a, other(h.side))].filter((e) => e !== t && !guarded(a, e) && a.vis[h.side].has(e.uid) && d2(e.pos, t.pos) < B.chain.r ** 2).sort((p, q) => +(kindOf(a, q) === 'hero') - +(kindOf(a, p) === 'hero') || d2(p.pos, t.pos) - d2(q.pos, t.pos)).slice(0, B.chain.n);
    for (const e of l) { for (let k = 1; k < 6; k++) emit(a.b, 'spark', { x: t.pos.x + (e.pos.x - t.pos.x) * k / 6, y: t.pos.y + (e.pos.y - t.pos.y) * k / 6 }, '#9fdcff', { count: 1, speed: 20, life: 0.3, size: 3 }); emit(a.b, 'flash', e.pos, '#9fdcff', { life: 0.15, size: 40 }); hurt(a, e, dmg * B.chain.k, { hero: h.id, uid: u.uid, echo: true }); }
  }
}
/** 주고받는 피해의 배수 */
export function boonMul(a: ArenaState, src: HeroSt | null, who: HeroSt | null): number {
  let k = 1;
  if (has(a, src, 'edge')) k *= 1 + B.edge.dealt; if (has(a, who, 'edge')) k *= 1 + B.edge.taken;
  if (has(a, src, 'side') && paired(a, src)) k *= 1 + B.side.dealt; if (has(a, who, 'side') && paired(a, who)) k *= 1 - B.side.taken;
  return k;
}
/** 곁에 우리 영웅이 있나 */
function paired(a: ArenaState, h: HeroSt): boolean { const u = bodyOf(a, h); return !!u && a.heroes.some((o) => { const v = o !== h && o.side === h.side ? bodyOf(a, o) : null; return !!v && d2(v.pos, u.pos) < B.side.r ** 2; }); }
/** 숨통 끊기: 이 평타로 바로 쓰러뜨리나 */
export const boonEnds = (a: ArenaState, src: HeroSt | null, t: UnitState, from: HitFrom): boolean => !!from.basic && has(a, src, 'execute') && t.hp < t.stats.maxHp * B.execute.below;
/** 적 영웅을 맞힌 뒤 */
export function boonHit(a: ArenaState, h: HeroSt, t: UnitState, from: HitFrom): void {
  if (h.id !== 0 || from.echo || from.burn || from.sear) return; const s = a.gate!.b, now = a.b.time;
  if (from.basic) {
    if (has(a, h, 'quick')) for (let i = 0; i < 4; i++) h.cds[i] = Math.max(0, h.cds[i] - B.quick.cd);
    if (has(a, h, 'frost') && t.hp > 0) slow(a, t, B.frost.by, B.frost.sec);
  } else if (has(a, h, 'burst') && t.hp > 0 && now >= (s.mark[t.uid] ?? 0)) { s.mark[t.uid] = now + B.burst.again; emit(a.b, 'ring', t.pos, '#ff9a4c', { life: B.burst.wait, size: 40 }); }
}
/** 쓰러질 만큼 맞았다. 되살아나면 true */
export function boonSave(a: ArenaState, h: HeroSt, t: UnitState): boolean {
  const s = a.gate!.b; if (s.up || !has(a, h, 'revive')) return false;
  s.up = true; t.hp = t.stats.maxHp * B.revive.hp; h.wardUntil = a.b.time + 2;
  emit(a.b, 'ring', t.pos, '#ffe9b0', { life: 0.9, size: 130 }); emit(a.b, 'ember', t.pos, '#ffe9b0', { count: 24, speed: 170, life: 0.9, size: 3 }); cue(a, 'respawn', undefined, true); say(a, '「한 번 더 일어서기」로 되살아났습니다', h.side);
  return true;
}
/** 내 영웅이 적 영웅을 쓰러뜨리거나 도왔다 */
export function boonKill(a: ArenaState): void {
  const h = a.heroes[0], u = bodyOf(a, h);
  if (has(a, h, 'hunter')) h.cds[3] *= 1 - B.hunter.cut;
  if (u && has(a, h, 'feast')) { doing(null, () => heal(a, u, u.stats.maxHp * B.feast.heal)); emit(a.b, 'ember', u.pos, '#8fe3a1', { count: 14, speed: 90, life: 0.8, size: 3 }); }
}
/** 받은 피해를 되돌리는 몫 */
export const boonThorns = (a: ArenaState, h: HeroSt): number => (has(a, h, 'thorns') ? B.thorns.k : 0);
/** 한 걸음마다 내 영웅에게 */
export function boonTend(a: ArenaState, h: HeroSt, u: UnitState, i: UnitInfo): void {
  const s = a.gate!.b, now = a.b.time;
  if (has(a, h, 'brink')) { const low = u.hp < u.stats.maxHp * B.brink.below, on = h.boosts.find((x) => x.id === 'brink'); if (low && (!on || on.until < now + 0.2)) boost(a, h, 'brink', 0.6, { aspd: B.brink.aspd, steal: B.brink.steal }); }
  if (has(a, h, 'shell') && now - h.lastHurt >= B.shell.calm && now >= s.shell && !cocoonOf(a, u)) { const hp = u.stats.maxHp * B.shell.k; i.cocoon = { hp, max: hp, at: now, until: now + B.shell.sec }; s.shell = now + B.shell.calm; }
}
/** 뒤늦은 폭발: 심은 지 wait 초가 되면 터진다 (한 걸음마다) */
export function boonBlasts(a: ArenaState, dt: number): void {
  const g = a.gate!, now = a.b.time, h = a.heroes[0]; if (!g.boons.includes('burst')) return;
  for (const k in g.b.mark) {
    const at = g.b.mark[k] - B.burst.again + B.burst.wait; if (now >= g.b.mark[k]) { delete g.b.mark[k]; continue; } if (now < at || now - dt >= at) continue;
    const t = a.b.units.find((x) => x.uid === +k && x.hp > 0); if (!t) continue;
    emit(a.b, 'flash', t.pos, '#ffb35a', { life: 0.2, size: B.burst.r }); emit(a.b, 'ring', t.pos, '#ff8a3c', { life: 0.4, size: B.burst.r * 2 }); emit(a.b, 'ember', t.pos, '#ffb35a', { count: 14, speed: 200, life: 0.6, size: 3 }); sound(a.b, 'boomSmall', t.pos);
    blast(a, h.side, t.pos, B.burst.r, (B.burst.dmg + B.burst.up * h.level) * (1 + h.gear.power), { hero: 0, uid: h.uid, echo: true });
  }
}
/** 우리 병사의 세기 */
export const boonTroops = (a: ArenaState, side: Side): number => (side === 'player' && a.gate!.boons.includes('march') ? 1 + B.march.k : 1);
