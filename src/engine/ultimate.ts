/**
 * 4.48 궁극기 — 사령관마다 하나, 한 판에 2~3번 쓰는 절정 기술.
 *
 * - 사령관 ULT_UNLOCK 레벨에 열린다 (AI 아군도 그 사령관 레벨이 되어야 쓴다).
 * - 게이지는 시간이 지나면 조금씩(ULT_TIME_FILL 초면 가득), 적이 쓰러질 때마다 더 (최대 체력에 비례, 한 기당 상한).
 *   시간만으로 채우면 기다리기 게임, 처치만으로 채우면 지는 판에서 영영 못 쓰므로 둘을 섞는다.
 * - 효과는 스킬 효과(Effect)를 그대로 쓴다. 궁극기에서 나온 효과는 보스에게 피해 절반, 얼리기는 0.4배(effects.ts).
 * - AI 아군은 가득 차면 적이 많이 몰린 곳(또는 사령관 유닛 곁)에 쓴다.
 */
import { sortieOnUlt } from './sortieFx';
import { commanderById, unitById } from '../data/roster';
import { dropDive, holdDive, rayInside, startUltRun, updateDiveHold, updateUltRuns } from './ultRun';
import { scaleEffect, scaleSpecialArea } from './areaScale';
import { startEffect } from './effects';
import { emit, sound } from './fx';
import { heroDefOf, heroUnit } from './hero';
import { releaseStasis, ultSpecial } from './mechanics';
import type { BattleCtx } from './combat';
import { resolveGlobal } from './stats';
import { inUltOf, isDamageUlt, scaleUltEffect, scaleUltSpecial, ultMulOf, ultPowerOf } from './ultPower';
import { ULT_BURST_S, ULT_UNLOCK } from './types';
import type { BattleState, CommanderDef, MechanicOwner, UltState, UltimateDef, UnitState, Vec2 } from './types';
import { banishable } from './rift';

export { ULT_UNLOCK };
/** 조준 중인 '칸' 번호: 고유 장치(-1)·방어 시설(-10 이하)과 겹치지 않게 */
export const ULT_SLOT = -2;
/** 시간만으로 가득 차는 데 드는 초 */
export const ULT_TIME_FILL = 300;
/** 적 처치: 최대 체력 ÷ ULT_KILL_HP 만큼, 한 기당 ULT_KILL_CAP 까지 */
export const ULT_KILL_HP = 16000;
export const ULT_KILL_CAP = 0.04;
/** 첫 판 시작 때 이미 차 있는 양 (첫 공세 무렵 쓸 수 있게) */
export const ULT_START = 0.25;
export const ULT_COLOR = '#ffd36b';
/** 망자의 행렬이 기억하는 적 수: 설명과 자료의 14기를 채워야 한다 (예전엔 12라 둘이 모자랐다) */
export const FALLEN_MAX = 14;

export type UltCastResult = { ok: true } | { ok: false; reason: 'locked' | 'charge' | 'hero' | 'range' | 'empty'; /** 화면에 보여 줄 까닭 (empty) */ why?: string };

/** 전투 시작 때 게이지를 만든다 (해금이 안 됐거나 궁극기가 없으면 만들지 않는다) */
export function initUlt(main: CommanderDef, level: number, ally: CommanderDef | null, allyLevel: number): BattleState['ult'] {
  const out: NonNullable<BattleState['ult']> = {};
  const fresh = (c: CommanderDef, lv: number): UltState => ({ commanderId: c.id, charge: ULT_START, uses: 0, level: lv });
  if (main.ultimate && level >= ULT_UNLOCK) out.player = fresh(main, level);
  if (ally?.ultimate && allyLevel >= ULT_UNLOCK) out.allyAI = fresh(ally, allyLevel);
  return out.player || out.allyAI ? out : undefined;
}

export function ultDefOf(s: BattleState, who: MechanicOwner): UltimateDef | undefined {
  const st = s.ult?.[who];
  return st ? commanderById.get(st.commanderId)?.ultimate : undefined;
}

export function ultReady(s: BattleState, who: MechanicOwner): boolean {
  return (s.ult?.[who]?.charge ?? 0) >= 1;
}

function addCharge(st: UltState | undefined, v: number, s?: BattleState, who?: MechanicOwner): void {
  if (!st || st.charge >= 1) return;
  // 4.85 궁극기 축전기 연구
  const k = s && who ? resolveGlobal('ultCharge', 1, s.modifiers[who] ?? []) : 1;
  st.charge = Math.min(1, st.charge + v * k * (st.chargeMul ?? 1));
}

/** 매 틱: 시간으로 조금씩 채우고, AI 아군은 가득 차면 쓴다 */
export function updateUlt(s: BattleState, ctx: BattleCtx, dt: number): void {
  if (!s.ult) return;
  releaseStasis(s, ctx);
  updateUltRuns(s, ctx);
  updateDiveHold(s);
  for (const who of ['player', 'allyAI'] as const) {
    const st = s.ult[who];
    if (!st) continue;
    const before = st.charge;
    addCharge(st, dt / ULT_TIME_FILL, s, who);
    if (who === 'player' && before < 1 && st.charge >= 1) sound(s, 'ready');
    if (who === 'allyAI' && st.charge >= 1) aiUlt(s, ctx);
  }
}

/** 적이 쓰러질 때 (누가 잡았든 양쪽 게이지가 함께 찬다: 같이 싸우는 전장) */
export function ultOnKill(s: BattleState, victim: UnitState): void {
  if (!s.ult || victim.side !== 'enemy' || victim.echo) return;
  const def = unitById.get(victim.defId);
  const hp = def?.stats.maxHp ?? victim.stats.maxHp;
  // 망자의 행렬용: 가장 강했던 적 기록 (보스·건물·열차 제외)
  if (def && !def.tags.some((t) => t === 'boss' || t === 'structure' || t === 'train')) {
    const f = (s.ultFallen ??= []);
    if (f.length < FALLEN_MAX || hp > f[f.length - 1].hp) {
      f.push({ defId: victim.defId, hp });
      f.sort((a, b) => b.hp - a.hp);
      if (f.length > FALLEN_MAX) f.length = FALLEN_MAX;
    }
  }
  const me = s.ult.player;
  if (me?.lastAt !== undefined && s.time - me.lastAt <= ULT_BURST_S) {
    me.burst = (me.burst ?? 0) + 1;
    me.bestBurst = Math.max(me.bestBurst ?? 0, me.burst);
  }
  const v = Math.min(ULT_KILL_CAP, hp / ULT_KILL_HP);
  addCharge(s.ult.player, v, s, 'player');
  addCharge(s.ult.allyAI, v, s, 'allyAI');
}

/** 쓰는 자리: 영웅형은 사령관 유닛 자리, 전역은 기지, 나머지는 누른 곳 */
function castAt(s: BattleState, ctx: BattleCtx, who: MechanicOwner, ult: UltimateDef, pos: Vec2): Vec2 | 'hero' | 'range' {
  if (ult.atHero) {
    const h = heroUnit(s, who);
    return h && h.hp > 0 ? { ...h.pos } : 'hero';
  }
  if (ult.targeting.type === 'global') return ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos ?? { x: 0, y: 0 };
  const { width, height } = ctx.mission.map;
  if (pos.x < 0 || pos.y < 0 || pos.x > width || pos.y > height) return 'range';
  return pos;
}

export function canUlt(s: BattleState, who: MechanicOwner = 'player'): UltCastResult {
  const st = s.ult?.[who];
  const ult = ultDefOf(s, who);
  if (!st || !ult) return { ok: false, reason: 'locked' };
  if (st.charge < 1) return { ok: false, reason: 'charge' };
  if (ult.atHero || ult.special?.kind === 'meteorDive' || ult.special?.kind === 'greatTree' || ult.special?.kind === 'twelveCross' || ult.special?.kind === 'abyssShot') { const h = heroUnit(s, who); if (!h || h.hp <= 0) return { ok: false, reason: 'hero' }; }
  // (4.68) 레녹스 비행 포격: 둘레에 적이 하나도 없으면 10초 동안 아무것도 못 쏘고 게이지만 날린다 → 막는다
  if (ult.special?.kind === 'skyStrike') {
    const h = heroUnit(s, who);
    const R = ult.special.radius;
    if (h && !s.units.some((u) => u.side === 'enemy' && u.hp > 0 && (u.pos.x - h.pos.x) ** 2 + (u.pos.y - h.pos.y) ** 2 <= R * R)) return { ok: false, reason: 'empty' };
  }
  // 5.157 일으킬 넋이 없으면 게이지만 날린다 → 막는다
  const sp = ult.special;
  if (sp?.kind === 'deadMarch' && !(s.graves ?? []).some((g) => g.who === who && g.at >= s.time - sp.window)) return { ok: false, reason: 'empty', why: `최근 ${sp.window}초 안에 쓰러진 내 병력이 없습니다 (게이지는 그대로입니다)` };
  if (sp?.kind === 'procession' && !s.ultFallen?.length) return { ok: false, reason: 'empty', why: '아직 쓰러진 적이 없습니다 (게이지는 그대로입니다)' };
  return { ok: true };
}

export function castUlt(s: BattleState, ctx: BattleCtx, who: MechanicOwner, pos: Vec2, dir = 0, /** 5.24 선 궁극기를 이보다 짧게 (폭주 기관차: 끝점을 맞추려고) */ len?: number): UltCastResult {
  const check = canUlt(s, who);
  if (!check.ok) return check;
  const st = s.ult![who]!;
  const ult = ultDefOf(s, who)!;
  const at = castAt(s, ctx, who, ult, pos);
  if (at === 'hero' || at === 'range') return { ok: false, reason: at };
  st.charge = 0;
  st.uses++;
  st.lastAt = s.time;
  st.burst = 0;
  const caster = heroUnit(s, who);
  if (caster) caster.cast = { id: 'ult', at: s.time };
  const k = s.areaMul?.[who] ?? 1;
  // 5.2 소환·강화·조종형은 레벨만큼 키운다 (피해형은 비례 피해가 맡는다: ultPower.ts)
  const mul = ultMulOf(s, who);
  const power = ultPowerOf(s, who);
  const grow = !isDamageUlt(ult);
  inUltOf(s, who, () => {
    for (const e of ult.effects) {
      const fx = startEffect(s, scaleEffect(grow ? scaleUltEffect(e, mul, power) : e, k), 'player', at, dir, 1, `ult_${st.commanderId}`);
      fx.ult = true;
      fx.owner = who;
    }
    const lv = ult.special && grow ? scaleUltSpecial(ult.special, mul) : ult.special;
    const sp = lv && scaleSpecialArea(lv, k);
    if (sp && !startUltRun(s, ctx, sp, at, dir, who, ult.targeting.type === 'line' ? Math.min(ult.targeting.length, len ?? Infinity) : 0)) ultSpecial(s, ctx, sp, at, who);
  });
  if (who === 'player' && s.sortieFx) sortieOnUlt(s); // 출격 보급품 「궁극 고양」
  sound(s, 'ult');
  emit(s, 'ring', at, ULT_COLOR, { life: 0.9, size: 260 });
  s.shake = Math.min(1, s.shake + (ult.fx?.shake ?? 0.4));
  if (ult.fx?.flash) s.flash = Math.max(s.flash, 0.5);
  return { ok: true };
}

/**
 * 4.76.2 궁극기 버튼을 눌러 조준을 시작할 때의 「먼저 움직이기」: 지금은 유성락(영웅이 먼저 하늘로 뛰어오름)만.
 * 게이지가 찼을 때만. 조준을 그만두면 ultAimEnd 로 되돌린다.
 */
export function ultAimStart(s: BattleState, who: MechanicOwner = 'player'): boolean {
  if (!canUlt(s, who).ok) return false;
  const sp = ultDefOf(s, who)?.special;
  if (sp?.kind === 'meteorDive') return holdDive(s, who, sp.rise);
  return false;
}
/** 조준을 끝냈는데 쓰지 않았으면(취소) 떠 있던 영웅을 내려놓는다. 이미 썼으면 아무 일도 없다 */
export function ultAimEnd(s: BattleState, who: MechanicOwner = 'player'): void {
  dropDive(s, who);
}

/* ───────────── AI 아군 ───────────── */

/** 궁극기 범위(가장 큰 효과 반지름) */
export function ultRadius(ult: UltimateDef): number {
  let r = ult.targeting.type === 'point' ? ult.targeting.previewRadius : 0;
  for (const e of ult.effects) if ('radius' in e && typeof e.radius === 'number') r = Math.max(r, e.radius);
  return r || 200;
}

/** 5.21 접힌 저편 자동 사용: 기지에서 이만큼 안의 적 떼는 더 쳐 준다 */
const BANISH_HOME_R = 600;
/** 이 정도는 몰려 있어야 아낀 궁극기를 쓴다 (보스·중장갑은 4기로 친다) */
export const ULT_AI_MIN = 10;
/** 영웅형 궁극기를 쓸지 볼 때 영웅 둘레 반경 */
export const ULT_AI_HERO_R = 250;
const weight = (u: UnitState): number => {
  const t = unitById.get(u.defId)?.tags ?? [];
  return t.includes('boss') || t.includes('heavy') ? 4 : 1;
};

/** 자동 궁극기: 적이 충분히 몰렸으면 그곳에 쓴다 (AI 아군, 그리고 시험용 봇이 'player' 로 쓴다) */
export function aiUlt(s: BattleState, ctx: BattleCtx, who: MechanicOwner = 'allyAI'): void {
  const ult = ultDefOf(s, who);
  if (!ult) return;
  const foes = s.units.filter((u) => u.side === 'enemy' && u.hp > 0);
  // (4.53) 영웅형은 효과 반경이 작아도(브란 폭주 60) 영웅이 싸움판 한가운데 있으면 쓴다: 적이 250 안에 몰렸는지 본다
  const R = ult.atHero ? Math.max(ultRadius(ult), ULT_AI_HERO_R) : ultRadius(ult);
  if (ult.atHero) {
    const h = heroUnit(s, who);
    if (!h || h.hp <= 0) return;
    const n = foes.reduce((a, f) => a + ((f.pos.x - h.pos.x) ** 2 + (f.pos.y - h.pos.y) ** 2 <= R * R ? weight(f) : 0), 0);
    // 4.77 대맥동(한 놈을 노리는 일격): 곁에 보스가 있으면 몰리지 않아도 쓴다
    const sp = ult.special;
    const bossNear = sp?.kind === 'heartbeat' && foes.some((f) => (unitById.get(f.defId)?.tags ?? []).includes('boss') && (f.pos.x - h.pos.x) ** 2 + (f.pos.y - h.pos.y) ** 2 <= sp.pickRadius ** 2);
    if (n >= ULT_AI_MIN * 0.6 || bossNear) castUlt(s, ctx, who, h.pos);
    return;
  }
  // 5.14 천 길 아래의 화살 (테레스): 테레스에서 지도 끝까지 한 줄 — 그 줄에 가장 많이(보스는 4기로) 걸리는 방향
  if (ult.special?.kind === 'abyssShot') {
    const h = heroUnit(s, who);
    if (!h || h.hp <= 0) return;
    const aim = abyssAim(h.pos, ult.special.width, foes);
    if (aim && (aim.score >= ULT_AI_MIN * 0.6 || aim.boss)) castUlt(s, ctx, who, { x: h.pos.x + Math.cos(aim.dir) * 200, y: h.pos.y + Math.sin(aim.dir) * 200 }, aim.dir);
    return;
  }
  // 5.21 접힌 저편 (미로): 보낼 수 있는 적이 가장 많은 곳 (한 번에 보내는 수까지만 세고, 큰 적·보스는 2기로). 이미 보내진 적은 세지 않는다.
  // 기지에 달라붙은 적 떼는 더 쳐 주고(1.5배) 적어도 쓴다: 보내 두면 기지가 숨 돌리고, 돌아올 땐 출구(내 병력 곁)로 나온다
  const ban = ult.effects.find((e) => e.kind === 'banish');
  if (ban?.kind === 'banish') {
    const r = ban.radius * (s.areaMul?.[who] ?? 1);
    const home = ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos;
    let at: Vec2 | null = null, top = 0, need = ULT_AI_MIN * 0.7;
    for (const c of foes) {
      if (c.riftHeld) continue;
      const b = banishable(s, c.pos, r);
      const nearHome = !!home && (c.pos.x - home.x) ** 2 + (c.pos.y - home.y) ** 2 < BANISH_HOME_R * BANISH_HOME_R;
      const sc = (Math.min(b.n, ban.max) + b.big * 2) * (nearHome ? 1.5 : 1);
      if (sc > top) { top = sc; at = c.pos; need = nearHome ? ULT_AI_MIN * 0.6 : ULT_AI_MIN * 0.7; }
    }
    if (at && top >= need) castUlt(s, ctx, who, at);
    return;
  }
  // 5.36 한철 (루엔): 지도 전체 꽃가루 폭풍 — 내 병력 곁(350)에 적이 넉넉히(보스·중장갑은 4기로) 몰렸을 때
  if (ult.special?.kind === 'fullSeason') {
    const mine = s.units.filter((u) => u.controller === who && u.hp > 0 && u.stats.moveSpeed > 0);
    const near = foes.reduce((a, f) => a + (!unitById.get(f.defId)?.tags.includes('structure') && mine.some((u) => (u.pos.x - f.pos.x) ** 2 + (u.pos.y - f.pos.y) ** 2 <= 350 * 350) ? weight(f) : 0), 0);
    if (near >= ULT_AI_MIN * 1.2) castUlt(s, ctx, who, { x: 0, y: 0 });
    return;
  }
  // 5.32 레퀴엠 (토니카): 지도 위 적 모두에게 울린다 — 지도 위 적이 넉넉히(보스·중장갑은 4기로) 있으면
  if (ult.special?.kind === 'requiem') {
    const total = foes.reduce((a, f) => a + (unitById.get(f.defId)?.tags.includes('structure') ? 0 : weight(f)), 0);
    if (total >= ULT_AI_MIN * 1.5) castUlt(s, ctx, who, { x: 0, y: 0 });
    return;
  }
  // 5.34 두 세계의 행군 (야누): 숨은 쌍둥이가 함께 나온다 — 맞붙은 내 병력이 여섯 이상이거나, 싸움판(내 병력 곁 300)에 적이 넉넉히 있으면
  if (ult.special?.kind === 'twoWorlds') {
    const mine = s.units.filter((u) => u.controller === who && u.hp > 0 && !u.echo && !unitById.get(u.defId)?.tags.includes('structure'));
    const near = foes.filter((f) => mine.some((u) => (u.pos.x - f.pos.x) ** 2 + (u.pos.y - f.pos.y) ** 2 <= 300 * 300));
    const fighting = mine.filter((u) => near.some((f) => (u.pos.x - f.pos.x) ** 2 + (u.pos.y - f.pos.y) ** 2 <= 300 * 300)).length;
    const total = near.reduce((a, f) => a + weight(f), 0);
    if (fighting >= 6 || total >= ULT_AI_MIN) castUlt(s, ctx, who, { x: 0, y: 0 });
    return;
  }
  // 5.37 만화경 (세실리아): 내 편 공격이 모두 튄다 — 맞붙은 내 병력이 여섯 이상이거나, 싸움판(내 병력 곁 300)에 적이 넉넉히 있으면
  if (ult.special?.kind === 'kaleidoscope') {
    const mine = s.units.filter((u) => u.controller === who && u.hp > 0 && !u.echo && !unitById.get(u.defId)?.tags.includes('structure'));
    const near = foes.filter((f) => mine.some((u) => (u.pos.x - f.pos.x) ** 2 + (u.pos.y - f.pos.y) ** 2 <= 300 * 300));
    const fighting = mine.filter((u) => near.some((f) => (u.pos.x - f.pos.x) ** 2 + (u.pos.y - f.pos.y) ** 2 <= 300 * 300)).length;
    const total = near.reduce((a, f) => a + weight(f), 0);
    if (fighting >= 6 || total >= ULT_AI_MIN) castUlt(s, ctx, who, { x: 0, y: 0 });
    return;
  }
  // 5.33 초신성 단조 (포르낙스): 내 병력 모두 강해진다 — 맞붙은 내 병력이 여섯 이상이거나, 싸움판(내 병력 곁 300)에 적이 넉넉히 있으면
  if (ult.special?.kind === 'supernova' || ult.special?.kind === 'allIn' || ult.special?.kind === 'poleStar') {
    const mine = s.units.filter((u) => u.controller === who && u.hp > 0 && !unitById.get(u.defId)?.tags.includes('structure'));
    const near = foes.filter((f) => mine.some((u) => (u.pos.x - f.pos.x) ** 2 + (u.pos.y - f.pos.y) ** 2 <= 300 * 300));
    const fighting = mine.filter((u) => near.some((f) => (u.pos.x - f.pos.x) ** 2 + (u.pos.y - f.pos.y) ** 2 <= 300 * 300)).length;
    const total = near.reduce((a, f) => a + weight(f), 0);
    if (fighting >= 6 || total >= ULT_AI_MIN) castUlt(s, ctx, who, { x: 0, y: 0 });
    return;
  }
  // 적이 가장 많이 몰린 곳 (후보는 적 자리)
  let best: Vec2 | null = null, bestN = 0;
  for (const c of foes) {
    let n = 0;
    for (const f of foes) if ((f.pos.x - c.pos.x) ** 2 + (f.pos.y - c.pos.y) ** 2 <= R * R) n += weight(f);
    if (n > bestN) { bestN = n; best = c.pos; }
  }
  if (!best || bestN < ULT_AI_MIN) return;
  if (ult.targeting.type === 'line' && ult.special?.kind === 'runawayTrain') {
    // 5.24 폭주 기관차 (로코): 기지 쪽에서 달려와 몰린 곳에서 터지게 (끝점 = 몰린 곳)
    const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos ?? best;
    // 들이받을 적이 가장 많은 쪽에서 달려오게 (16방향, 기지 쪽을 조금 더 쳐준다). 달릴 길이 300 이상만
    const { width, height } = ctx.mission.map;
    const toBase = Math.atan2(best.y - base.y, best.x - base.x);
    const half = ult.special.width / 2;
    let pick: { dir: number; L: number; sc: number } | null = null;
    for (let i = 0; i < 16; i++) {
      const dir = toBase + (i * Math.PI) / 8;
      const L = Math.min(ult.targeting.length, rayInside(best, dir + Math.PI, width, height));
      if (L < 300) continue;
      const ux = Math.cos(dir), uy = Math.sin(dir), fx = best.x - ux * L, fy = best.y - uy * L;
      let sc = (i === 0 ? 2 : 0) + L / 300;
      for (const f of foes) {
        const px = f.pos.x - fx, py = f.pos.y - fy, al = px * ux + py * uy;
        if (al >= 0 && al <= L && Math.abs(px * -uy + py * ux) <= half + f.radius) sc += weight(f);
      }
      if (!pick || sc > pick.sc) pick = { dir, L, sc };
    }
    if (!pick) return;
    castUlt(s, ctx, who, { x: best.x - Math.cos(pick.dir) * pick.L, y: best.y - Math.sin(pick.dir) * pick.L }, pick.dir, pick.L);
    return;
  }
  if (ult.targeting.type === 'line') {
    // 선 궁극기: 기지 → 몰린 곳 방향으로, 그곳을 가운데 두고 지나간다
    const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos ?? best;
    const dir = Math.atan2(best.y - base.y, best.x - base.x), half = ult.targeting.length / 2;
    castUlt(s, ctx, who, { x: best.x - Math.cos(dir) * half, y: best.y - Math.sin(dir) * half }, dir);
    return;
  }
  castUlt(s, ctx, who, best);
}

/** 5.14 한 줄 궁극기가 가장 많이 맞히는 방향 (후보: 적마다 그쪽 방향). 보스가 걸리면 boss */
export function abyssAim(from: Vec2, width: number, foes: UnitState[]): { dir: number; score: number; boss: boolean } | null {
  let best: { dir: number; score: number; boss: boolean } | null = null;
  for (const c of foes) {
    const dir = Math.atan2(c.pos.y - from.y, c.pos.x - from.x);
    const cx = Math.cos(dir), cy = Math.sin(dir);
    let score = 0, boss = false;
    for (const f of foes) {
      const fx = f.pos.x - from.x, fy = f.pos.y - from.y;
      if (fx * cx + fy * cy < -f.radius) continue;
      if (Math.abs(fx * -cy + fy * cx) > width / 2 + f.radius) continue;
      score += weight(f);
      if ((unitById.get(f.defId)?.tags ?? []).includes('boss')) boss = true;
    }
    if (!best || score > best.score) best = { dir, score, boss };
  }
  return best;
}

/** 화면 안내: 해금 레벨 미만이면 잠김, 궁극기가 없는 사령관은 없음 */
export function ultLockedFor(c: CommanderDef, level: number): boolean {
  return !!c.ultimate && level < ULT_UNLOCK;
}

/** 영웅형 사령관인지 (UI 에서 '기사가 쓰러져 못 씀' 안내용) */
export const ultNeedsHero = (s: BattleState, who: MechanicOwner = 'player'): boolean =>
  !!ultDefOf(s, who)?.atHero && !!heroDefOf(s);
