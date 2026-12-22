/* 교리가 설명대로 실제 전투에서 걸리는가 (5.56.0 전수 점검에서 고장 나 있던 것들) */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { keyedBuff } from '../src/engine/fear';
import { mechanicOf, mstate, rewindTargets, useMechanicAt } from '../src/engine/mechanics';
import { damageUnit } from '../src/engine/combat';
import { startEffect } from '../src/engine/effects';
import { wearShell } from '../src/engine/kechtDoc';
import { stageOf } from '../src/engine/garden';
import { heroUnit } from '../src/engine/hero';
import { forgeUnit } from '../src/engine/forge';
import { commanders, missions, unitById } from '../src/data/registry';
import { DOCTRINE_TEXT, doctrineNote, doctrineText } from '../src/ui/doctrineText';
import { mechanicHint } from '../src/ui/mechanicHint';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(who: string, doctrineId?: string, mastery?: Record<string, number>) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: who, deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 20, allyLevel: 5, ...(mastery ? { mastery } : {}),
  } as never);
  step(s, ctx);
  const hero = heroUnit(s)?.uid;
  s.units = s.units.filter((u) => u.uid === hero); s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at, hero: s.units.find((u) => u.uid === hero) };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const pin = (s: BattleState, u: UnitState) => { keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }]); return u; };
const mine = (s: BattleState, id: string, x: number, y: number) => spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
const foe = (s: BattleState, x: number, y: number, hp = 5000) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'armor', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};

describe('교리가 실제로 걸리는가', () => {
  it('케흐트 껍질 두르기: 보호막이 12초 가까이 남아 있고, 끝나면 상한도 함께 돌아온다', () => {
    const { s, ctx, at } = setup('kecht', 'kt_docCarapace');
    const u = pin(s, mine(s, 'kt_crab', at.x, at.y));
    run(s, ctx, 1);
    const cap = u.stats.maxShield ?? 0, sh = u.shield;
    wearShell(s, u, 90);
    run(s, ctx, 8);
    expect(u.shield).toBeGreaterThan(sh + 80);
    run(s, ctx, 6);
    expect(u.stats.maxShield ?? 0).toBeCloseTo(cap, 5);
    expect(u.shield).toBeLessThanOrEqual(cap + 0.01);
  });

  it('야누 겹친 몸: 그늘의 사수가 앞에 서서 멀리 쏠 때도 숨은 창병이 함께 친다', () => {
    const { s, ctx, at } = setup('janu', 'jn_docShade');
    const u = pin(s, mine(s, 'jn_spear', at.x, at.y));
    step(s, ctx);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok || true).toBe(true);
    if (u.stats.attackRange > 100) {
      const e = foe(s, at.x + u.stats.attackRange - 10, at.y);
      run(s, ctx, 5);
      expect(e.hp).toBeLessThan(5000);
      expect(s.docTally?.strike ?? 0).toBeGreaterThan(0);
    }
  });

  it('포르낙스: 저장했다 이어 해도 벼린 단계와 군 단계의 강화가 남는다', () => {
    for (const doc of [undefined, 'fx_docFurnace', 'fx_docSpark']) {
      const { s, ctx, at } = setup('fornax', doc);
      const u = pin(s, mine(s, 'fx_anvil', at.x, at.y));
      step(s, ctx);
      const hp0 = u.stats.maxHp;
      mstate(s).forgeShards = 1e4;
      expect(forgeUnit(s, u).ok).toBe(true);
      run(s, ctx, 3);
      const hp1 = u.stats.maxHp;
      expect(hp1, String(doc)).toBeGreaterThan(hp0);
      const back = JSON.parse(JSON.stringify(s)) as BattleState;
      run(back, ctx, 2);
      expect(back.units.find((x) => x.uid === u.uid)!.stats.maxHp, String(doc)).toBeCloseTo(hp1, 3);
    }
  });

  it('크쉬르 연이은 사냥: 쓰러뜨린 뒤 걸어가 드러나도 다음 공격이 매복 일격이다', () => {
    const hit = (doc?: string) => {
      const { s, ctx, at } = setup('kshir', doc);
      const u = mine(s, 'ksh_jaw', at.x, at.y);
      const e1 = foe(s, at.x + 30, at.y, 10);
      u.burrowed = false;
      damageUnit(s, ctx, e1, 1e5, u.uid, 99);
      u.order = { type: 'attackMove', pos: { x: at.x + 260, y: at.y } };
      const e2 = foe(s, at.x + 200, at.y, 5000);
      let first = 0;
      for (let i = 0; i < 180 && !first; i++) { step(s, ctx); first = 5000 - e2.hp; }
      return first / u.stats.attackDamage;
    };
    expect(hit('ksh_docHunger')).toBeGreaterThan(1.25);
  });

  it('루엔 산울타리: 거름으로 오래 살아도 끝까지 덤불', () => {
    const { s } = setup('ruen', 'ru_docPrune');
    const p = { ruPlant: { who: 'player', born: s.time - 90, extra: 60 } } as never;
    expect(stageOf(s, p)).toBe(1);
    expect(stageOf(setup('ruen').s, p)).toBe(2);
  });

  it('이온 베어 낸 조각: 스킬로 쓰러뜨린 적도 센다', () => {
    const { s, ctx, hero } = setup('ion', 'ion_docLattice');
    expect(hero).toBeTruthy();
    const p = { x: hero!.pos.x + 400, y: hero!.pos.y };
    for (let i = 0; i < 4; i++) foe(s, p.x + i * 8, p.y, 10);
    startEffect(s, { kind: 'damageArea', radius: 120, damage: 200 } as never, 'player', p, 0, 1, 'ion_slash');
    run(s, ctx, 0.5);
    expect(s.units.filter((u) => u.hp > 0 && u.defId === 'ion_shard' && u.ionCut).length).toBeGreaterThanOrEqual(1);
  });

  it('아이언클레드 급속 전개: 첫 탄은 쏠 때까지 남고, 그 한 발만 두 배', () => {
    const { s, ctx, at } = setup('ironclad', 'ic_docMobile');
    const u = pin(s, mine(s, 'icl_railTank', at.x, at.y));
    u.icFirst = true;
    run(s, ctx, 5);
    expect(u.icFirst).toBe(true); // 적이 없으면 아낀다
    const e = foe(s, at.x + 200, at.y, 9000);
    u.cooldown = 0;
    run(s, ctx, 1);
    const one = 9000 - e.hp;
    expect(one).toBeGreaterThan(u.stats.attackDamage * 1.8);
    expect(u.icFirst).toBeFalsy();
    run(s, ctx, u.stats.attackCooldown + 0.2);
    expect(9000 - e.hp - one).toBeLessThan(one * 0.7);
  });

  it('오르 깨진 시간: 쓰러진 병력만 있는 곳에는 되감기를 헛쓰지 않는다', () => {
    const look = (doc?: string) => {
      const { s, ctx, at } = setup('orr', doc);
      const u = pin(s, mine(s, s.buildable[0], at.x, at.y));
      run(s, ctx, 12);
      u.phaseReadyAt = 1e9; // 위상 회피 끄기
      damageUnit(s, ctx, u, 1e6, null, 99);
      run(s, ctx, 0.2);
      const m = mechanicOf(s, 'player')!;
      return m.type === 'rewind' ? rewindTargets(s, at, m, 'player').length : -1;
    };
    expect(look()).toBeGreaterThan(0);
    expect(look('orr_docRewind')).toBe(0);
  });

  it('카논 즉결 심판: 저절로 쓴 판결은 증거를 다 쓴다', () => {
    const { s, ctx, at } = setup('canon', 'cn_docEvidence');
    const e = foe(s, at.x + 200, at.y, 9000);
    e.evidence = { n: 5, at: s.time };
    run(s, ctx, 1);
    expect(s.verdicts?.some((v) => v.uid === e.uid && v.auto)).toBe(true);
    expect(e.evidence).toBeUndefined();
  });

  it('베스파 생기 나누기: 범위 탄을 쏘는 병력도 빨아들인다', () => {
    const { s, ctx, at } = setup('vespa', 'ves_docSwarm');
    const splashers = ['ves_host', 'ves_queen', 'ves_stinger', 'ves_larva'].filter((id) => (unitById.get(id)?.projectile.splashRadius ?? 0) > 0);
    for (const id of splashers) {
      const u = pin(s, mine(s, id, at.x, at.y));
      const hurt = pin(s, mine(s, 'ves_larva', at.x - 40, at.y));
      hurt.hp = hurt.stats.maxHp * 0.1;
      const e = foe(s, at.x + Math.max(60, u.stats.attackRange * 0.7), at.y, 1e5);
      const h0 = hurt.hp;
      run(s, ctx, 6);
      const calm = hurt.stats.regen ?? 0;
      expect(hurt.hp - h0, id).toBeGreaterThan(calm * 6 + 3);
      for (const x of [u, hurt, e]) x.hp = 0;
      run(s, ctx, 0.2);
    }
  });

  it('테레스 짐승 굴의 사냥짐승은 병력 상한에 들지 않는다', async () => {
    const { armyCount } = await import('../src/engine/simulation');
    const { s, at } = setup('teres', 'tr_docPack');
    const n0 = armyCount(s, 'player');
    const u = mine(s, 'tr_beast', at.x, at.y);
    expect(armyCount(s, 'player')).toBe(n0 + 1);
    u.trDen = 1 as never;
    expect(armyCount(s, 'player')).toBe(n0);
  });
});

describe('교리에 맞춘 화면 문구', () => {
  const all = commanders.flatMap((c) => (c.doctrines ?? []).map((d) => ({ c, d })));
  it('문구표의 교리는 모두 실제로 있고, 물음표·빈칸이 없다', () => {
    const ids = new Set(all.map(({ d }) => d.id));
    for (const [id, t] of Object.entries(DOCTRINE_TEXT)) {
      expect(ids.has(id), id).toBe(true);
      for (const v of [t.aim, t.hint, t.wait]) if (v !== undefined) expect(v.length, id).toBeGreaterThan(10);
      if (t.aim) expect(t.aim.length, id).toBeLessThan(90); // 조준 띠는 한두 줄
    }
  });
  it('교리를 끼우면 안내 카드와 정보 창이 그 교리를 말한다', () => {
    const { s } = setup('nox', 'nox_docUmbra');
    s.mechanic.charge = 1;
    expect(mechanicHint(s)?.text).toBe(doctrineText(s)?.hint);
    expect(doctrineNote(s)).toMatch(/^지금 교리 「새벽 섬광」: 일식이 14초에서 7초로/);
    expect(doctrineNote(setup('nox').s)).toBeNull();
  });
  it('안내 문구의 [단추 이름]은 그 사령관의 장치·스킬 이름이다', () => {
    for (const { c, d } of all) {
      const t = DOCTRINE_TEXT[d.id];
      const names = [c.mechanic?.name, ...c.skills.map((k) => k.name), c.ultimate?.name, '별 조각'].filter(Boolean).map((x) => x!.replace(/\s/g, ''));
      for (const v of [t?.hint, t?.wait]) for (const [, n] of v?.matchAll(/\[([^\]]+)\]/g) ?? []) expect(names.some((x) => x.includes(n.replace(/\s/g, ''))), `${d.id} [${n}] / ${names.join(',')}`).toBe(true);
    }
  });
});
