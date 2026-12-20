/* 5.28: 에반 교리 — 표적 감염 · 포자 폭발 · 숙주화 (교리가 없으면 잠식 탄 그대로) */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit } from '../src/engine/combat';
import { keyedBuff } from '../src/engine/fear';
import {
  CORRODE_MAX, SHELL_DELAY, SHELL_HP, SHELL_LIFE, SHELL_MAX, SPORE_FLAT, SPORE_PCT, SPRAY_PASS, SPRAY_SWITCH,
  corrodeStacks, hostUnits, sprayMark,
} from '../src/engine/corrode';
import { missions, commanderById } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(doc?: string) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'evan', doctrineId: doc } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 20,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const tough = (s: BattleState, u: UnitState, hp = 5000) => { keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }]); u.hp = u.stats.maxHp; u.stats.attackDamage = 0; return u; };
const foe = (s: BattleState, x: number, y: number, id = 'en_infantry') => tough(s, spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!);
const shooter = (s: BattleState, x: number, y: number) => { const u = spawnUnit(s, 'ev_rifle', 'player', 'player', { x, y }, { type: 'idle' })!; u.stats.attackRange = 0; return u; };

describe('에반 교리 (5.28)', () => {
  it('데이터: 이름·레벨이 바뀌고 id 는 그대로, 모두 잠식이 쌓인다', () => {
    const c = commanderById.get('evan')!;
    expect(c.doctrines?.map((d) => d.id)).toEqual(['ev_docSpray', 'ev_docSpore', 'ev_docShell']);
    expect(c.doctrines?.map((d) => d.name)).toEqual(['표적 감염 교리', '포자 폭발 교리', '숙주화 교리']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    for (const d of c.doctrines ?? []) expect(d.description.startsWith('잠식 탄 대신:'), d.id).toBe(true);
  });

  it('교리 없음: 여러 적에게 1겹씩, 가득 차면 +15%, 쓰러져도 옮지 않고 일어나지 않는다', () => {
    const { s, ctx, at } = setup();
    const me = shooter(s, at.x, at.y);
    expect(me.stats.corrode).toBe(1);
    const a = foe(s, at.x + 1200, at.y), b = foe(s, at.x + 1200, at.y + 60), c = foe(s, at.x + 1260, at.y);
    for (let i = 0; i < CORRODE_MAX; i++) { damageUnit(s, ctx, a, 1, me.uid); damageUnit(s, ctx, b, 1, me.uid); }
    expect(corrodeStacks(s, a)).toBe(10);
    expect(corrodeStacks(s, b)).toBe(10);
    expect(s.evMark).toBeUndefined();
    const h = c.hp; damageUnit(s, ctx, c, 200, null);
    const plain = h - c.hp;
    const ha = a.hp; damageUnit(s, ctx, a, 200, null);
    expect((ha - a.hp) / plain).toBeGreaterThan(1.1);
    damageUnit(s, ctx, a, 1e7, me.uid);
    expect(corrodeStacks(s, c)).toBe(0);
    run(s, ctx, SHELL_DELAY + 0.5);
    expect(hostUnits(s).length).toBe(0);
  });

  it('표적 감염: 한 대에 2겹, 한 번에 한 적에게만. 가득 차거나 쉬면 표적이 옮는다', () => {
    const { s, ctx, at } = setup('ev_docSpray');
    const me = shooter(s, at.x, at.y);
    expect(me.stats.corrode).toBe(2);
    const a = foe(s, at.x + 1200, at.y), b = foe(s, at.x + 1200, at.y + 300);
    damageUnit(s, ctx, a, 1, me.uid);
    damageUnit(s, ctx, b, 1, me.uid);
    expect(corrodeStacks(s, a)).toBe(2);
    expect(corrodeStacks(s, b)).toBe(0);           // 표적이 아니라 쌓이지 않는다
    expect(sprayMark(s)).toBe(a);
    for (let i = 0; i < 4; i++) damageUnit(s, ctx, a, 1, me.uid);
    expect(corrodeStacks(s, a)).toBe(10);
    damageUnit(s, ctx, b, 1, me.uid);              // 표적이 가득 찼으니 b 로 옮긴다
    expect(corrodeStacks(s, b)).toBe(2);
    expect(corrodeStacks(s, a)).toBe(10);          // a 는 그대로 남는다
    // 표적에게 한동안 쌓지 못하면 다음 적으로 옮긴다
    const c = foe(s, at.x + 1200, at.y + 600);
    damageUnit(s, ctx, c, 1, me.uid);
    expect(corrodeStacks(s, c)).toBe(0);
    run(s, ctx, SPRAY_SWITCH + 0.2);
    damageUnit(s, ctx, c, 1, me.uid);
    expect(corrodeStacks(s, c)).toBe(2);
  });

  it('표적 감염: 가득 찬 적이 쓰러지면 가까운 적 3기에게 5겹씩 옮는다', () => {
    const { s, ctx, at } = setup('ev_docSpray');
    const me = shooter(s, at.x, at.y);
    const a = foe(s, at.x + 1200, at.y);
    const near = [foe(s, at.x + 1240, at.y), foe(s, at.x + 1200, at.y + 50), foe(s, at.x + 1160, at.y + 30)];
    const far = foe(s, at.x + 1200, at.y + 150);   // 넷째로 가깝다
    for (let i = 0; i < 5; i++) damageUnit(s, ctx, a, 1, me.uid);
    expect(corrodeStacks(s, a)).toBe(10);
    damageUnit(s, ctx, a, 1e7, null);
    for (const e of near) expect(corrodeStacks(s, e)).toBe(SPRAY_PASS);
    expect(corrodeStacks(s, far)).toBe(0);
    expect(s.evMark).toBeUndefined();
  });

  it('포자 폭발: 10겹이 차면 그 적과 둘레가 터지고 잠식은 0, +15% 는 없다', () => {
    const { s, ctx, at } = setup('ev_docSpore');
    const me = shooter(s, at.x, at.y);
    expect(me.stats.corrode).toBe(1);
    const a = foe(s, at.x + 1200, at.y), b = foe(s, at.x + 1250, at.y), far = foe(s, at.x + 1200, at.y + 400);
    for (let i = 0; i < 9; i++) damageUnit(s, ctx, a, 0.001, me.uid);
    expect(corrodeStacks(s, a)).toBe(9);
    const [hb, hf] = [b.hp, far.hp];
    damageUnit(s, ctx, a, 0.001, me.uid);
    expect(corrodeStacks(s, a)).toBe(0);
    const want = SPORE_FLAT + SPORE_PCT * b.stats.maxHp;
    expect(hb - b.hp).toBeCloseTo(Math.max(want - Math.max(0, b.stats.armor - 4), want * 0.2), 3);
    expect(far.hp).toBe(hf);
    // 다른 적을 가득 채워도 더 아프게 맞지 않는다 (폭발은 맞힌 적이 0 으로 돌아가므로 직접 채운다)
    far.corrode = { n: 10, at: s.time };
    const h = far.hp; damageUnit(s, ctx, far, 200, null);
    const c = foe(s, at.x + 1200, at.y + 800);
    const h2 = c.hp; damageUnit(s, ctx, c, 200, null);
    expect(h - far.hp).toBeCloseTo(h2 - c.hp, 5);
  });

  it('포자 폭발: 보스는 비례 피해를 덜 받는다', () => {
    const { s, ctx, at } = setup('ev_docSpore');
    const me = shooter(s, at.x, at.y);
    const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: at.x + 1200, y: at.y }, { type: 'idle' })!;
    boss.stats.attackDamage = 0;
    const h = boss.hp;
    for (let i = 0; i < 10; i++) damageUnit(s, ctx, boss, 0.001, me.uid);
    expect(h - boss.hp).toBeLessThan(SPORE_FLAT + SPORE_PCT * boss.stats.maxHp * 0.5);
    expect(h - boss.hp).toBeGreaterThan(0);
  });

  it('숙주화: 가득 찬 채 쓰러진 적이 1초 뒤 내 편 감염 병사로 일어나 20초 뒤 사라진다', () => {
    const { s, ctx, at } = setup('ev_docShell');
    const me = shooter(s, at.x, at.y);
    const a = foe(s, at.x + 1200, at.y), b = foe(s, at.x + 1200, at.y + 300);
    for (let i = 0; i < 10; i++) damageUnit(s, ctx, a, 1, me.uid);
    for (let i = 0; i < 9; i++) damageUnit(s, ctx, b, 1, me.uid);
    damageUnit(s, ctx, a, 1e7, null);
    damageUnit(s, ctx, b, 1e7, null);              // 9겹은 일어나지 않는다
    run(s, ctx, SHELL_DELAY + 0.2);
    const hs = hostUnits(s);
    expect(hs.length).toBe(1);
    const h = hs[0];
    expect(h.defId).toBe('en_infantry');
    expect(h.side).toBe('player');
    expect(h.infested && h.echo).toBe(true);
    expect(h.hp).toBeLessThanOrEqual(h.stats.maxHp * SHELL_HP + 1e-6);
    run(s, ctx, SHELL_LIFE + 0.5);
    expect(hostUnits(s).length).toBe(0);
  });

  it('숙주화: 동시에 6기까지, 보스는 일어나지 않는다', () => {
    const { s, ctx, at } = setup('ev_docShell');
    const me = shooter(s, at.x, at.y);
    for (let k = 0; k < SHELL_MAX + 2; k++) {
      const e = foe(s, at.x + 1200 + k * 40, at.y + 900);
      for (let i = 0; i < 10; i++) damageUnit(s, ctx, e, 1, me.uid);
      damageUnit(s, ctx, e, 1e7, null);
    }
    const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: at.x + 1200, y: at.y }, { type: 'idle' })!;
    for (let i = 0; i < 10; i++) damageUnit(s, ctx, boss, 1, me.uid);
    damageUnit(s, ctx, boss, 1e9, null, 999);
    run(s, ctx, SHELL_DELAY + 0.2);
    const hs = hostUnits(s);
    expect(hs.length).toBe(SHELL_MAX);
    expect(hs.some((u) => u.defId === 'en_hiveMother')).toBe(false);
  });
});
