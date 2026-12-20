/* 5.29: 브란 교리 — 짓밟기 · 긴급 탈출 · 어미의 방패. 교리가 없으면 조종석 직결 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { keyedBuff } from '../src/engine/fear';
import { damageUnit } from '../src/engine/combat';
import { heroState, heroUnit } from '../src/engine/hero';
import {
  BRN_POD, CHARGE_EVERY, EJECT_KEEP, EJECT_SURVIVE, SHIELD_R, SHIELD_SHARE, STOMP_AGAIN, STOMP_DMG, brnDoctrine, livePod,
} from '../src/engine/branDoc';
import { commanderById, missions } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(doctrineId?: string) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'bran', deputyId: 'dp_hana', doctrineId } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 20,
  });
  s.auto.produceSet = []; s.auto.skillSet = [];
  step(s, ctx);
  const h = heroUnit(s)!;
  // 거신만 남기고 비운다
  s.units = s.units.filter((u) => u.uid === h.uid);
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  // 기지 포탑·기지 곁 판정에서 멀리
  h.pos = { x: base.pos.x + 900, y: base.pos.y }; h.order = { type: 'idle' };
  step(s, ctx);
  return { s, ctx, h, base };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const still = [{ stat: 'attackDamage' as const, op: 'mul' as const, value: -1 }, { stat: 'moveSpeed' as const, op: 'mul' as const, value: -1 }];
const tough = (s: BattleState, u: UnitState, hp = 50000) => {
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, ...still]);
  u.hp = u.stats.maxHp; return u;
};
const foe = (s: BattleState, x: number, y: number, id = 'en_infantry') => tough(s, spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!);
const muteHero = (s: BattleState, h: UnitState) => keyedBuff(s, h, 'mute', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -1 }]);

describe('브란 교리 (5.29)', () => {
  it('데이터: 이름·레벨이 바뀌고 id 는 그대로, 설명은 "조종석 직결 대신:"', () => {
    const c = commanderById.get('bran')!;
    expect(c.doctrines?.map((d) => d.id)).toEqual(['brn_docCrew', 'brn_docRampage', 'brn_docBond']);
    expect(c.doctrines?.map((d) => d.name)).toEqual(['짓밟기 교리', '긴급 탈출 교리', '어미의 방패 교리']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    for (const d of c.doctrines ?? []) expect(d.description.startsWith('조종석 직결 대신:'), d.id).toBe(true);
  });

  it('교리 없음: 조종석 직결(거신 받는 피해 -10%, 스스로 고침), 밟지도 탈출하지도 나눠 맞지도 않는다', () => {
    const { s, ctx, h } = setup();
    expect(brnDoctrine(s)).toBeNull();
    expect(h.stats.damageTaken).toBeCloseTo(0.9, 5);
    expect(h.stats.regen ?? 0).toBeGreaterThan(0);
    muteHero(s, h);
    // 걸어서 적 사이를 지나도 밟지 않는다
    const e = foe(s, h.pos.x + 60, h.pos.y);
    h.order = { type: 'move', pos: { x: h.pos.x + 200, y: h.pos.y } };
    run(s, ctx, 2);
    expect(e.hp).toBe(e.stats.maxHp);
    // 곁의 병력이 맞아도 거신은 그대로
    const r = spawnUnit(s, 'brn_rigger', 'player', 'player', { x: h.pos.x + 40, y: h.pos.y }, { type: 'idle' })!;
    const hh = h.hp; damageUnit(s, ctx, r, 100, null);
    expect(h.hp).toBe(hh);
    // 쓰러지면 조종사가 나오지 않는다
    h.hp = 0; run(s, ctx, 0.2);
    expect(s.units.some((u) => u.defId === BRN_POD)).toBe(false);
  });

  it('짓밟기: 걸어가는 거신 발밑의 작은 적은 밟혀 피해·넘어짐, 큰 적은 밟지 않는다. 서 있으면 밟지 않는다', () => {
    const { s, ctx, h } = setup('brn_docCrew');
    expect(brnDoctrine(s)).toBe('stomp');
    expect(h.stats.damageTaken).toBeCloseTo(1, 5);          // 조종석 직결이 꺼졌다
    muteHero(s, h);
    const small = foe(s, h.pos.x + 70, h.pos.y + 10);
    const big = foe(s, h.pos.x + 70, h.pos.y - 10, 'en_juggernaut');
    // 서 있으면 (적이 한 기뿐이라 돌진도 없다)
    run(s, ctx, 1);
    expect(small.hp).toBe(small.stats.maxHp);
    h.order = { type: 'move', pos: { x: h.pos.x + 300, y: h.pos.y } };
    let hit = false;
    for (let i = 0; i < 90 && !hit; i++) { step(s, ctx); hit = small.hp < small.stats.maxHp; }
    expect(hit).toBe(true);
    expect(small.stats.maxHp - small.hp).toBeCloseTo(STOMP_DMG, 0);
    expect(small.slowFactor).toBe(0);
    expect(small.slowUntil).toBeGreaterThan(s.time);
    expect(big.hp).toBe(big.stats.maxHp);
    // 같은 적은 STOMP_AGAIN 초 안에 다시 밟히지 않는다
    expect(s.brnDoc!.hit[small.uid]).toBeGreaterThan(s.time - STOMP_AGAIN);
  });

  it('짓밟기: 싸우는 중 곁에 작은 적이 모이면 그쪽으로 내디디며 밟는다 (CHARGE_EVERY 초마다)', () => {
    const { s, ctx, h } = setup('brn_docCrew');
    muteHero(s, h);
    const x0 = h.pos.x;
    const a = foe(s, h.pos.x + 110, h.pos.y + 20), b = foe(s, h.pos.x + 120, h.pos.y - 20);
    h.order = { type: 'idle' };
    run(s, ctx, 0.2);
    expect(h.pos.x).toBeGreaterThan(x0 + 40);
    expect(a.hp).toBeLessThan(a.stats.maxHp);
    expect(b.hp).toBeLessThan(b.stats.maxHp);
    expect(s.brnDoc!.charges).toBe(1);
    run(s, ctx, CHARGE_EVERY - 0.5);
    expect(s.brnDoc!.charges).toBe(1);
  });

  it('긴급 탈출: 거신이 쓰러지면 조종사가 튀어나와 기지로 달리고, 버티면 남은 부활 대기가 줄어든다', () => {
    const { s, ctx, h } = setup('brn_docRampage');
    expect(brnDoctrine(s)).toBe('eject');
    expect(h.stats.damageTaken).toBeCloseTo(1, 5);
    h.hp = 0;
    run(s, ctx, 0.1);
    const pod = livePod(s)!;
    expect(pod?.defId).toBe(BRN_POD);
    expect(pod.order.type).toBe('move');
    const st = heroState(s)!;
    const wait0 = st.respawnAt! - s.time;
    // 엉뚱한 곳으로 보내도 다시 기지로
    pod.order = { type: 'attackMove', pos: { x: 0, y: 0 } };
    step(s, ctx);
    expect(pod.order.type).toBe('move');
    // 발을 묶어 기지에 닿지 못하게 하고 버틴다
    keyedBuff(s, pod, 'test', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }]);
    run(s, ctx, EJECT_SURVIVE);
    expect(livePod(s)).toBeUndefined();
    expect(s.brnDoc!.saved).toBe(1);
    const left = st.respawnAt! - s.time;
    expect(left).toBeLessThan(wait0 - EJECT_SURVIVE);
    expect(left).toBeCloseTo((wait0 - EJECT_SURVIVE) * EJECT_KEEP, 0);
  });

  it('긴급 탈출: 기지에 닿으면 곧바로 살아 돌아간다', () => {
    const { s, ctx, h } = setup('brn_docRampage');
    h.hp = 0;
    run(s, ctx, 0.1);
    expect(livePod(s)).toBeTruthy();
    let t = 0;
    while (livePod(s) && t < EJECT_SURVIVE * 30) { step(s, ctx); t++; }
    expect(s.brnDoc!.saved).toBe(1);
    expect(t / 30).toBeLessThan(EJECT_SURVIVE - 0.2);          // 버티는 시간보다 먼저 닿았다
  });

  it('긴급 탈출: 조종사가 부서지면 평소대로 기다린다', () => {
    const { s, ctx, h } = setup('brn_docRampage');
    h.hp = 0;
    run(s, ctx, 0.1);
    const st = heroState(s)!;
    const at = st.respawnAt!;
    const pod = livePod(s)!;
    run(s, ctx, 1.2); // 튀어나온 직후 무적이 풀릴 때까지
    damageUnit(s, ctx, pod, 1e6, null);
    run(s, ctx, 0.2);
    expect(s.brnDoc!.pod).toBeUndefined();
    expect(s.brnDoc!.saved).toBe(0);
    expect(st.respawnAt).toBe(at);
  });

  it('어미의 방패: 거신 곁의 내 병력이 받는 피해 일부를 거신이 대신 받는다 (멀면 그대로)', () => {
    const { s, ctx, h } = setup('brn_docBond');
    expect(brnDoctrine(s)).toBe('shield');
    expect(s.brnShieldOn).toBe(true);
    const near = spawnUnit(s, 'brn_rigger', 'player', 'player', { x: h.pos.x + 60, y: h.pos.y }, { type: 'idle' })!;
    const far = spawnUnit(s, 'brn_rigger', 'player', 'player', { x: h.pos.x + SHIELD_R + 200, y: h.pos.y }, { type: 'idle' })!;
    const raw = 100;
    const [hh, hn, hf] = [h.hp, near.hp, far.hp];
    damageUnit(s, ctx, near, raw, null);
    const armor = (u: UnitState, d: number) => Math.max(d - Math.max(0, u.stats.armor), d * 0.2);
    expect(hn - near.hp).toBeCloseTo(armor(near, raw * (1 - SHIELD_SHARE)), 3);
    expect(hh - h.hp).toBeCloseTo(raw * SHIELD_SHARE * (h.stats.damageTaken ?? 1), 3); // 거신 장갑은 통하지 않는다
    const hh2 = h.hp;
    damageUnit(s, ctx, far, raw, null);
    expect(hf - far.hp).toBeCloseTo(armor(far, raw), 3);
    expect(h.hp).toBe(hh2);
    // 거신 자신이 맞을 때는 나누지 않는다
    const h3 = h.hp; damageUnit(s, ctx, h, raw, null);
    expect(h3 - h.hp).toBeCloseTo(armor(h, raw * (h.stats.damageTaken ?? 1)), 3);
  });
});
