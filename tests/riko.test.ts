/* 5.101: 리코 (고철 · 유랑단 노름꾼) — 패 돌리기 · 판 깨짐 · 교리 셋 · 밑장 빼기 · 주사위 폭탄 · 판돈 걸기 · 당첨 전차 · 올인 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { killUnit } from '../src/engine/combat';
import { mstate } from '../src/engine/mechanics';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { startEffect } from '../src/engine/effects';
import { CARD_KINDS, PAIR_MAX, bustChance, canSlip, cardMods, dealCard, handMech, handOf, layHand, shouldLay, slipCards, slotSpin } from '../src/engine/cards';
import { castIdle } from '../src/engine/castReady';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import type { BattleState, CardKind, UnitState } from '../src/engine/types';

function setup(level = 10, doctrineId?: string, main = 'riko') {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: main, deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#ffcf5a', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const still = (s: BattleState, u: UnitState) => { keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]); return u; };
const mine = (s: BattleState, x: number, y: number, id = 'rk_bouncer') => still(s, spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!);
const foe = (s: BattleState, x: number, y: number, hp = 5000, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
const give = (s: BattleState, ...k: CardKind[]) => { mstate(s).hand = [...k]; };
const card = (u: UnitState, k: CardKind) => u.buffs.find((b) => b.key === `card_${k}`);

describe('리코 (5.101)', () => {
  it('데이터: 고철 기원, 순서 51, 병력 셋, 패 돌리기, 올인', () => {
    const c = commanderById.get('riko')!;
    expect([c.name, c.title, c.origin, c.order]).toEqual(['리코', '유랑단 노름꾼', '고철', 51]);
    expect(c.units.map((u) => u.id)).toEqual(['rk_bouncer', 'rk_dealer', 'rk_slot']);
    expect(c.mechanic?.type).toBe('hand');
    expect(c.ultimate?.special?.kind).toBe('allIn');
    expect(c.skills.map((k) => k.id)).toEqual(['rk_slip', 'rk_dice', 'rk_wager']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    expect(pairOf('riko', 'loco')?.kind).toBe('전우');
  });

  it('패는 7초마다 한 장씩 저절로 들어오고, 빈손이면 펼 수 없다', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    expect(layHand(s, ctx)).toEqual({ ok: false, reason: 'charge' });
    run(s, ctx, 7.2);
    expect(handOf(s).length).toBe(1);
    expect(bustChance(s)).toBeCloseTo(1 / 6);
  });

  it('편 장수만큼 저마다 세진다: 칼 하나 +6%, 셋이면 +18%', () => {
    const { s, ctx, at } = setup();
    const u = mine(s, at.x, at.y), m = handMech(s, 'player')!;
    give(s, 'sword'); layHand(s, ctx);
    expect(card(u, 'sword')!.modifiers).toEqual(cardMods(m, 'sword', 1));
    give(s, 'sword', 'shield', 'boot');
    expect(layHand(s, ctx)).toEqual({ ok: true, n: 3 });
    // 새 패가 앞 패를 갈아 낸다
    expect(u.buffs.filter((b) => b.key === 'card_sword').length).toBe(1);
    expect(card(u, 'sword')!.modifiers[0].value).toBeCloseTo(m.attack * 3);
    expect(card(u, 'shield')!.modifiers[0].value).toBeCloseTo(-m.guard * 3);
    expect(card(u, 'boot')!.modifiers[0].value).toBeCloseTo(m.haste * 3);
    expect(handOf(s)).toEqual([]);
    run(s, ctx, m.duration + 0.8); // 만료는 스탯을 다시 셀 때 걸러진다
    expect([u.hp > 0, s.time > 12.1]).toEqual([true, true]);
    expect(card(u, 'sword')).toBeUndefined();
  });

  it('심장은 고치고, 동전은 자재를 주고, 폭탄은 내 병력 곁의 적만 친다', () => {
    const { s, ctx, at } = setup();
    const u = mine(s, at.x, at.y), m = handMech(s, 'player')!;
    const near = foe(s, at.x + 120, at.y), far = foe(s, at.x + 500, at.y);
    u.hp = u.stats.maxHp * 0.5;
    const hp = u.hp, alloy = s.resources.alloy;
    give(s, 'heart', 'coin', 'bomb'); layHand(s, ctx);
    expect(u.hp - hp).toBeCloseTo(u.stats.maxHp * m.heal * 3);
    expect(s.resources.alloy - alloy).toBe(m.coin * 3);
    expect(near.hp).toBeLessThan(near.stats.maxHp);
    expect(far.hp).toBe(far.stats.maxHp);
  });

  it('같은 패가 겹치면 판이 깨지고, 본전치기로 절반 세기만 펴진다', () => {
    const { s, ctx, at } = setup();
    const u = mine(s, at.x, at.y), m = handMech(s, 'player')!;
    let bust = false;
    for (let i = 0; i < 200 && !bust; i++) { give(s, 'sword', 'shield', 'boot', 'heart'); dealCard(s, ctx, m, 'player'); bust = handOf(s).length === 0; }
    expect(bust).toBe(true);
    expect(mstate(s).bustAt).toBe(s.time);
    expect(card(u, 'sword')!.modifiers[0].value).toBeCloseTo(m.attack * 4 * m.bustKeep);
  });

  it('여섯 장을 다 쥐면 더 들어오지 않는다', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    give(s, ...CARD_KINDS);
    run(s, ctx, 15);
    expect(handOf(s).length).toBe(6);
    expect(canSlip(s)).toBe(false);
  });

  it('큰판 교리: 한 장 더 편 셈이지만, 깨지면 아무것도 없다', () => {
    const { s, ctx, at } = setup(10, 'rk_docHigh');
    const u = mine(s, at.x, at.y), m = handMech(s, 'player')!;
    give(s, 'sword', 'shield'); layHand(s, ctx);
    expect(card(u, 'sword')!.modifiers[0].value).toBeCloseTo(m.attack * 3);
    u.buffs = u.buffs.filter((b) => !b.key?.startsWith('card_'));
    for (let i = 0; i < 200; i++) { give(s, 'sword', 'shield', 'boot', 'heart'); dealCard(s, ctx, m, 'player'); if (!handOf(s).length) break; }
    expect(handOf(s)).toEqual([]);
    expect(u.buffs.some((b) => b.key?.startsWith('card_'))).toBe(false);
  });

  it('쌍패 교리: 겹친 패는 두 배, 네 장이면 저절로 편다', () => {
    const { s, ctx, at } = setup(12, 'rk_docPair');
    const u = mine(s, at.x, at.y), m = handMech(s, 'player')!;
    expect(bustChance(s)).toBe(0);
    give(s, 'sword', 'sword'); layHand(s, ctx);
    expect(card(u, 'sword')!.modifiers[0].value).toBeCloseTo(m.attack * 2 * 2);
    give(s, 'sword', 'sword', 'shield');
    expect(PAIR_MAX).toBe(4);
    dealCard(s, ctx, m, 'player');
    expect(handOf(s)).toEqual([]);
    expect(mstate(s).handBest).toBe(4);
  });

  it('빠른 손 교리: 들어오는 대로 두 장 세기로 펴고, 펼 병력이 없으면 기다린다', () => {
    const { s, ctx, at } = setup(15, 'rk_docQuick');
    run(s, ctx, 8);
    expect(s.cardFx).toBeUndefined();
    mine(s, at.x, at.y);
    run(s, ctx, 0.1);
    expect(s.cardFx?.[0]).toMatchObject({ kind: 'play', n: 2 });
    expect(handOf(s)).toEqual([]);
  });

  it('밑장 빼기: 언제나 겹치지 않는 패를 준다. 다 쥐면 버튼이 쉰다', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    for (let i = 0; i < 6; i++) expect(slipCards(s, ctx, 'player', 1)).toBe(1);
    expect(new Set(handOf(s)).size).toBe(6);
    expect(slipCards(s, ctx, 'player', 1)).toBe(0);
    const sk = commanderById.get('riko')!.skills[0];
    expect(castIdle(s, sk)).toBeTruthy();
    give(s, 'sword');
    expect(castIdle(s, sk)).toBeFalsy();
  });

  it('밑장 빼기 단추: 실제로 써도 한 장이 는다', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y); s.resources.ether = 200;
    give(s, 'sword', 'heart');
    expect(castSkill(s, ctx, s.skills.findIndex((k) => k.skillId === 'rk_slip'), at, 0).ok).toBe(true);
    run(s, ctx, 0.1);
    expect(handOf(s).length).toBe(3);
  });

  it('주사위 폭탄: 나온 눈만큼 아프고, 세 눈이 같으면 세 배', () => {
    const { s, ctx, at } = setup();
    const e = foe(s, at.x, at.y, 90000);
    const fx = startEffect(s, { kind: 'diceThrow', radius: 80, dice: 3, perPip: 32, allSame: 3, spread: 0, delay: 0.7 }, 'player', at, 0, 1, 'rk_dice');
    step(s, ctx);
    expect(fx.dice!.length).toBe(3);
    fx.dice = [1, 2, 3]; run(s, ctx, 0.8);
    const a = e.stats.maxHp - e.hp;
    e.hp = e.stats.maxHp;
    const fx2 = startEffect(s, { kind: 'diceThrow', radius: 80, dice: 3, perPip: 32, allSame: 3, spread: 0, delay: 0.7 }, 'player', at, 0, 1, 'rk_dice');
    step(s, ctx); fx2.dice = [2, 2, 2]; run(s, ctx, 0.8);
    const b = e.stats.maxHp - e.hp;
    expect(a).toBeGreaterThan(0);
    expect(b / a).toBeGreaterThan(2.8);
  });

  it('판돈 걸기: 걸린 적이 쓰러지면 자재. 때가 지나면 없다', () => {
    const { s, ctx, at } = setup();
    const a = foe(s, at.x, at.y), b = foe(s, at.x + 20, at.y), c = foe(s, at.x + 900, at.y);
    const fx = startEffect(s, { kind: 'wager', radius: 170, duration: 10, taken: 0.2, alloy: 6 }, 'player', at, 0, 1, 'rk_wager');
    fx.owner = 'player'; step(s, ctx);
    expect([!!a.wager, !!b.wager, !!c.wager]).toEqual([true, true, false]);
    const kill = (u: UnitState) => { const was = s.resources.alloy; killUnit(s, ctx, u); return s.resources.alloy - was; };
    const plain = kill(c);
    expect(kill(a) - plain).toBe(6);
    s.time += 11;
    expect(kill(b) - plain).toBe(0);
  });

  it('당첨 전차: 오래 돌리면 여섯 번에 한 번꼴로 당첨', () => {
    const { s, at } = setup();
    const u = mine(s, at.x, at.y, 'rk_slot');
    let hit = 0; for (let i = 0; i < 3000; i++) if (slotSpin(s, u, { chance: 1 / 6, mul: 3, alloy: 0 }) === 3) hit++;
    expect(hit / 3000).toBeGreaterThan(0.14); expect(hit / 3000).toBeLessThan(0.195);
  });

  it('올인: 여섯 패를 다 펴고 주사위가 적에게 떨어진 뒤 끝난다', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    const u = mine(s, at.x, at.y), e = foe(s, at.x + 150, at.y, 60000);
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', at)).toBeTruthy();
    run(s, ctx, 0.2);
    expect(card(u, 'sword')!.modifiers[0].value).toBeCloseTo(handMech(s, 'player')!.attack * 6);
    const before = e.hp;
    run(s, ctx, 7);
    expect(e.hp).toBeLessThan(before);
    expect(s.ultRuns?.some((r) => r.kind === 'allIn') ?? false).toBe(false);
  });

  it('컴퓨터: 석 장이고 맞붙었을 때 편다. 멀리 있으면 아낀다', () => {
    const { s, at } = setup();
    for (let i = 0; i < 3; i++) mine(s, at.x, at.y + i * 20);
    give(s, 'sword', 'shield', 'boot');
    expect(shouldLay(s, 'player')).toBe(false);
    foe(s, at.x + 150, at.y);
    expect(shouldLay(s, 'player')).toBe(true);
    give(s, 'sword');
    expect(shouldLay(s, 'player')).toBe(false);
  });

  it('처음 안내: 두 장이 모이면 누르라고 알린다', () => {
    const { s } = setup();
    expect(mechanicHint(s)?.key).toBe('hand-charge');
    give(s, 'sword', 'heart');
    expect(mechanicHint(s)).toMatchObject({ key: 'hand-ready', now: true });
  });
});
