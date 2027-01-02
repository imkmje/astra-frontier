/** 4.48 궁극기: 해금 · 게이지 · 쓰기 · 보스 절반 · 얼리기 · 영웅형 · AI 아군 */
import { describe, expect, it } from 'vitest';
import { commanders, missions, unitById } from '../src/data/registry';
import { damageArea } from '../src/engine/combat';
import { startEffect, updateEffects } from '../src/engine/effects';
import { heroUnit } from '../src/engine/hero';
import { createBattle, step } from '../src/engine/simulation';
import { MUTATION_KEY, inCocoon } from '../src/engine/types';
import { ULT_SURGE_KEY } from '../src/engine/mechanics';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_KILL_CAP, ULT_START, ULT_TIME_FILL, ULT_UNLOCK, canUlt, castUlt, ultOnKill, updateUlt } from '../src/engine/ultimate';

function battle(main = 'helia', level = ULT_UNLOCK, ally?: string) {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: main, deputyId: 'dp_hana', ...(ally ? { allyId: ally } : {}) },
    theme: { player: '#fff', enemy: '#f00' }, commanderLevel: level, allyLevel: level,
  });
  step(s, ctx);
  s.units = s.units.filter((u) => u.side !== 'enemy');
  return { s, ctx };
}
const center = (s: ReturnType<typeof battle>['s']) => {
  const b = s.units.find((u) => u.side === 'player')!;
  return { x: b.pos.x + 300, y: b.pos.y };
};

describe('궁극기 (4.48)', () => {
  it(`${ULT_UNLOCK}레벨에 열리고, 처음엔 조금 차 있다`, () => {
    expect(battle('helia', ULT_UNLOCK - 1).s.ult).toBeUndefined();
    const { s } = battle('helia', ULT_UNLOCK);
    expect(s.ult?.player?.commanderId).toBe('helia');
    expect(s.ult!.player!.charge).toBeGreaterThanOrEqual(ULT_START);
    expect(s.ult!.player!.charge).toBeLessThan(ULT_START + 0.01);
  });

  it('궁극기가 없는 사령관은 게이지도 없다', () => {
    const none = commanders.find((c) => !c.ultimate);
    if (none) expect(battle(none.id).s.ult).toBeUndefined();
  });

  it('게이지: 시간으로 천천히, 적을 잡으면 더 (한 기당 상한)', () => {
    const { s, ctx } = battle();
    const st = s.ult!.player!;
    st.charge = 0;
    updateUlt(s, ctx, 60);
    expect(st.charge).toBeCloseTo(60 / ULT_TIME_FILL, 5);
    const c0 = st.charge;
    const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', center(s));
    ultOnKill(s, boss);
    expect(st.charge - c0).toBeCloseTo(ULT_KILL_CAP, 5);
    const mite = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', center(s));
    const c1 = st.charge;
    ultOnKill(s, mite);
    expect(st.charge - c1).toBeGreaterThan(0);
    expect(st.charge - c1).toBeLessThan(ULT_KILL_CAP);
    updateUlt(s, ctx, ULT_TIME_FILL * 2);
    expect(st.charge).toBe(1);
  });

  it('덜 찼으면 못 쓰고, 다 차면 쓰고 게이지가 비며 효과가 궁극기 표시를 단다', () => {
    const { s, ctx } = battle();
    expect(castUlt(s, ctx, 'player', center(s))).toEqual({ ok: false, reason: 'charge' });
    s.ult!.player!.charge = 1;
    const n0 = s.effects.length;
    expect(castUlt(s, ctx, 'player', center(s)).ok).toBe(true);
    expect(s.ult!.player!.charge).toBe(0);
    expect(s.ult!.player!.uses).toBe(1);
    const added = s.effects.slice(n0);
    expect(added.length).toBeGreaterThan(0);
    expect(added.every((e) => e.ult && e.sourceSkillId === 'ult_helia')).toBe(true);
  });

  it('지도 밖은 고를 수 없다', () => {
    const { s, ctx } = battle();
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', { x: -50, y: 10 })).toEqual({ ok: false, reason: 'range' });
    expect(s.ult!.player!.charge).toBe(1);
  });

  it('궁극기 피해는 보스에게 절반만', () => {
    const { s, ctx } = battle();
    const p = center(s);
    const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', p);
    boss.stats.armor = 0; boss.stats.maxShield = 0; boss.shield = 0;
    const h0 = boss.hp;
    damageArea(s, ctx, 'player', p, 80, 400, 1, null, 999, 0.5);
    const half = h0 - boss.hp;
    const h1 = boss.hp;
    damageArea(s, ctx, 'player', p, 80, 400, 1, null, 999);
    const full = h1 - boss.hp;
    expect(half).toBeGreaterThan(0);
    expect(half / full).toBeCloseTo(0.5, 1);
  });

  it('얼리기: 지연 뒤 안의 적을 멈춰 세우고, 보스는 짧게', () => {
    const { s, ctx } = battle();
    const p = center(s);
    const mite = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', p);
    const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: p.x + 40, y: p.y });
    const far = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: p.x + 900, y: p.y });
    startEffect(s, { kind: 'freeze', radius: 200, seconds: 3, delay: 1 }, 'player', p, 0, 1);
    updateEffects(s, ctx, 0.5, () => 'player');
    expect(mite.slowUntil ?? 0).toBeLessThan(s.time + 1);
    updateEffects(s, ctx, 0.6, () => 'player');
    expect(mite.slowFactor).toBe(0);
    expect(mite.slowUntil - s.time).toBeCloseTo(3, 1);
    expect(boss.slowUntil - s.time).toBeCloseTo(1.2, 1);
    expect(far.slowUntil ?? 0).toBeLessThan(s.time + 1);
  });

  it('벨로 · 항성 낙인: 기사 자리에서 쓰고, 기사가 쓰러져 있으면 못 쓴다', () => {
    const { s, ctx } = battle('velo');
    const h = heroUnit(s)!;
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', { x: 0, y: 0 }).ok).toBe(true);
    const zone = s.effects.find((e) => e.ult && e.effect.kind === 'zone')!;
    expect(zone.pos).toEqual(h.pos);
    s.ult!.player!.charge = 1;
    h.hp = 0;
    expect(canUlt(s, 'player')).toEqual({ ok: false, reason: 'hero' });
  });

  it('AI 아군: 가득 차면 적이 많이 몰린 곳에 쓴다 (적이 적으면 아낀다)', () => {
    const { s, ctx } = battle('ironclad', ULT_UNLOCK, 'helia');
    const a = s.ult!.allyAI!;
    expect(a.commanderId).toBe('helia');
    a.charge = 1;
    const p = center(s);
    spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', p);
    updateUlt(s, ctx, 0.01);
    expect(a.uses).toBe(0);
    for (let i = 0; i < 12; i++) spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: p.x + (i % 4) * 20, y: p.y + Math.floor(i / 4) * 20 });
    updateUlt(s, ctx, 0.01);
    expect(a.uses).toBe(1);
    expect(a.charge).toBe(0);
  });

  it('데이터: 궁극기가 부르는 병종은 모두 있고, 지정형은 미리보기 반지름이 있다', () => {
    for (const c of commanders) {
      const u = c.ultimate;
      if (!u) continue;
      for (const e of u.effects) if (e.kind === 'spawnUnits') expect(unitById.get(e.unitId), `${c.id} ${e.unitId}`).toBeTruthy();
      if (u.targeting.type === 'point') expect(u.targeting.previewRadius).toBeGreaterThan(0);
      if (u.atHero) expect(c.hero, c.id).toBeTruthy();
    }
    expect(commanders.filter((c) => c.ultimate).map((c) => c.id).sort()).toEqual(
      ['anaphora', 'arche', 'aster', 'aurea', 'borea', 'bran', 'calix', 'canon', 'cecilia', 'charon', 'dor', 'echo', 'edict', 'evan', 'exmachina', 'fornax', 'grida', 'grit', 'hagen', 'halvar', 'helia', 'igna', 'ion', 'irma', 'ironclad', 'ivar', 'janu', 'kaya', 'kecht', 'kshir', 'lennox', 'lethe', 'linnea', 'loco', 'logan', 'magna', 'maren', 'marta', 'meridia', 'miro', 'morgan', 'mos', 'muyoung', 'nadir', 'nox', 'nubi', 'odra', 'orr', 'oyeon', 'pluvia', 'rael', 'rahun', 'rien', 'riko', 'ruen', 'selin', 'seraph', 'sigur', 'silla', 'skadi', 'tamar', 'teres', 'tonica', 'ursha', 'vacant', 'valkyrie07', 'veil', 'velken', 'velo', 'vespa', 'viator', 'volkova', 'yoram', 'zarkan']);
    // 4.52 궁극기가 없는 사령관이 없다
    expect(commanders.filter((c) => !c.ultimate).map((c) => c.id)).toEqual([]);
    // 고유 장치를 빌려 쓰는 궁극기는 그 사령관의 고유 장치가 맞아야 한다
    const need: Record<string, string> = { mutate: 'biomass', takeover: 'hostTakeover', echoAll: 'echoClone', eclipse: 'eclipse', hunt: 'iceHunt', nest: 'spawnNest', heartbeat: 'brawl', greatBurrow: 'burrowNet', tentacles: 'tentacle', greatTree: 'axeThrow', lastLine: 'writ', valleyChoir: 'mimic', allRise: 'coldRoom', guardReturn: 'wear', oneSea: 'pour' };
    const free = new Set(['beforeAll', 'openBook', 'gateWalk', 'twelveCross', 'skyPick', 'stormFront', 'maskStage', 'highNoon', 'replySky', 'lowSky', 'endlessParade', 'rollCall', 'threeFalls', 'twelveNoons', 'longNight', 'wokenPeak', 'poleStar', 'abyssShot', 'siegeAll', 'procession', 'stasis', 'carrierPass', 'skyStrike', 'rampage', 'scrapGiant', 'rift', 'phaseStorm', 'deadMarch', 'meteorDive', 'maelstrom', 'firestorm', 'bloodTrail', 'genesis', 'lastScales', 'runawayTrain', 'verdictReading', 'requiem', 'supernova', 'twoWorlds', 'avalancheWall', 'greatShed', 'kaleidoscope', 'fullSeason', 'eleventh', 'allIn']); // 고유 장치 없이도 도는 것
    for (const c of commanders) if (c.ultimate?.special && !free.has(c.ultimate.special.kind)) expect(c.mechanic?.type, c.id).toBe(need[c.ultimate.special.kind]);
  });

  describe('4.49 궁극기 2차', () => {
    const cast = (main: string, at?: { x: number; y: number }) => {
      const b = battle(main);
      b.s.ult!.player!.charge = 1;
      return { ...b, go: (p = at ?? center(b.s)) => castUlt(b.s, b.ctx, 'player', p) };
    };
    const runFor = (s: Parameters<typeof step>[0], ctx: Parameters<typeof step>[1], sec: number) => { const end = s.time + sec; while (s.time < end) step(s, ctx); };

    it('리엔(5.3): 궁극기 분신은 본체보다 공격력이 8% 세다', () => {
      const { s, go } = cast('rien');
      go();
      const c = s.units.find((u) => u.echo && u.controller === 'player')!;
      const src = s.units.find((u) => !u.echo && u.controller === 'player' && u.defId === c.defId)!;
      expect(c.stats.attackDamage).toBeCloseTo(src.stats.attackDamage * 1.08, 1);
      expect(c.expireAt! - s.time).toBeCloseTo(20, 1);
    });

    it('로건: 기지 둘레 방벽 + 받는 피해 감소', () => {
      const { s, go } = cast('logan');
      expect(go().ok).toBe(true);
      expect(s.effects.some((e) => e.ult && e.effect.kind === 'barrier')).toBe(true);
    });

    it('모르간: 포탑 4기가 내려오고 40초 뒤 사라진다', () => {
      const { s, ctx, go } = cast('morgan');
      const n0 = s.units.filter((u) => u.defId === 'mrg_autoTurret').length;
      go();
      runFor(s, ctx, 1.2);
      const t = s.units.filter((u) => u.defId === 'mrg_autoTurret' && u.hp > 0);
      expect(t.length - n0).toBe(4);
      expect(t.every((u) => u.expireAt !== undefined)).toBe(true);
    });

    it('셀린: 둘레 생체 병력이 생체량 없이 모두 변이', () => {
      const { s, go } = cast('selin');
      const bio = s.units.filter((u) => u.controller === 'player' && u.hp > 0 && u.defId.startsWith('sel_'));
      expect(bio.length).toBeGreaterThan(0);
      const p = bio[0].pos;
      go({ x: p.x, y: p.y });
      expect(bio.every((u) => u.buffs.some((b) => b.key === MUTATION_KEY))).toBe(true);
    });

    it('셀린(5.4 대변이): 멀리 있는 생체 병력도 고치 없이 바로 변이하고, 이미 변이한 병력은 체력을 채우고 20초 강화', () => {
      const { s, ctx, go } = cast('selin');
      const bio = s.units.filter((u) => u.controller === 'player' && u.hp > 0 && u.defId.startsWith('sel_'));
      expect(bio.length).toBeGreaterThan(1);
      // 하나는 미리 변이시켜 두고 체력을 깎아 둔다
      const old = bio[0];
      old.buffs.push({ key: MUTATION_KEY, until: 1e9, since: -10, modifiers: [] });
      old.hp = 1;
      // 병력에서 멀리 떨어진 지도 반대편에 쓴다 (둘레 600 밖)
      const { width, height } = ctx.mission.map;
      const far = { x: bio[0].pos.x < width / 2 ? width - 10 : 10, y: bio[0].pos.y < height / 2 ? height - 10 : 10 };
      expect(Math.hypot(far.x - bio[0].pos.x, far.y - bio[0].pos.y)).toBeGreaterThan(600);
      expect(go(far).ok).toBe(true);
      expect(bio.every((u) => u.buffs.some((b) => b.key === MUTATION_KEY))).toBe(true);
      expect(bio.some((u) => inCocoon(u, s.time))).toBe(false);
      expect(old.buffs.some((b) => b.key === ULT_SURGE_KEY && Math.abs(b.until - s.time - 20) < 0.01)).toBe(true);
      expect(old.hp).toBe(old.stats.maxHp);
      expect(s.effects.some((e) => e.ult && e.effect.kind === 'zone')).toBe(true);
    });

    it('베스파: 큰 적(체력 900 넘음)도 3기까지 빼앗지만 보스는 못 빼앗는다', () => {
      const { s, go } = cast('vespa');
      const p = center(s);
      const big = unitById.get('en_hiveMother')!;
      expect(big.tags).toContain('boss');
      spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', p);
      const heavy = [...unitById.values()].find((d) => d.side === 'enemy' && d.stats.maxHp > 900 && d.stats.maxHp <= 3500 && !d.tags.includes('boss') && !d.tags.includes('structure') && !d.tags.includes('train'))!;
      for (let i = 0; i < 4; i++) spawnUnit(s, heavy.id, 'enemy', 'enemyAI', { x: p.x + i * 30, y: p.y });
      go(p);
      expect(s.units.filter((u) => u.controller === 'player' && u.infested && u.hp > 0).length).toBe(3);
      expect(s.units.some((u) => u.defId === 'en_hiveMother' && u.side === 'enemy' && u.hp > 0)).toBe(true);
    });

    it('리엔: 지도 위 내 병력마다 분신 (거리 상관없이)', () => {
      const { s, go } = cast('rien');
      const mine = s.units.filter((u) => u.controller === 'player' && u.hp > 0 && !u.echo).length;
      go();
      expect(s.units.filter((u) => u.echo && u.controller === 'player').length).toBe(Math.min(30, mine));
    });

    it('녹스: 지도 전체 일식 — 먼 적도 사거리가 줄고, 고유 장치 일식과 겹친다', () => {
      const { s, ctx, go } = cast('nox');
      const far = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: ctx.mission.map.width - 40, y: 40 });
      const r0 = far.stats.attackRange;
      go();
      runFor(s, ctx, 0.5);
      expect(far.stats.attackRange).toBeLessThan(r0);
      runFor(s, ctx, 22);
      expect(far.stats.attackRange).toBeCloseTo(r0, 5);
    });

    it('스카디: 지도 전체 얼음판 — 먼 적도 느려진다', () => {
      const { s, ctx, go } = cast('skadi');
      const far = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: ctx.mission.map.width - 40, y: 40 });
      go();
      runFor(s, ctx, 0.5);
      expect(far.slowUntil).toBeGreaterThan(s.time);
      expect(far.slowFactor).toBeLessThan(1);
    });

    it('아르케: 둥지가 솟고 둥지 수 상한(2)에 들지 않는다', () => {
      const { s, ctx, go } = cast('arche');
      const p = center(s);
      go(p);
      const nests = s.units.filter((u) => u.defId === 'arc_nest' && u.hp > 0);
      expect(nests.length).toBe(1);
      expect(nests[0].expireAt).toBeCloseTo(s.time + 40, 1);
      runFor(s, ctx, 2);
      expect(s.units.filter((u) => u.defId === 'arc_spawnling' && u.hp > 0).length).toBeGreaterThanOrEqual(6);
    });

    it('AI 아군 궁극기로 부른 병력은 AI 아군 것이다', () => {
      const { s, ctx } = battle('ironclad', ULT_UNLOCK, 'valkyrie07');
      s.ult!.allyAI!.charge = 1;
      expect(castUlt(s, ctx, 'allyAI', center(s)).ok).toBe(true);
      runFor(s, ctx, 3);
      const drops = s.units.filter((u) => u.defId === 'v07_heavyDropper' && u.expireAt !== undefined);
      expect(drops.length).toBeGreaterThan(0);
      expect(drops.every((u) => u.controller === 'allyAI')).toBe(true);
    });
  });
  describe('4.50 궁극기 3차', () => {
    const cast = (main: string) => {
      const b = battle(main);
      b.s.ult!.player!.charge = 1;
      return { ...b, go: (p = center(b.s)) => castUlt(b.s, b.ctx, 'player', p) };
    };
    const runFor = (s: Parameters<typeof step>[0], ctx: Parameters<typeof step>[1], sec: number) => { const end = s.time + sec; while (s.time < end) step(s, ctx); };
    const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

    it('밀쳐 내기 효과: 음수는 끌어당기고(가운데를 넘지 않음), 보스는 움직이지 않는다', () => {
      const { s, ctx } = battle('magna');
      const p = center(s);
      const a = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: p.x + 200, y: p.y });
      const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: p.x - 150, y: p.y });
      const b0 = { ...boss.pos };
      startEffect(s, { kind: 'shove', radius: 300, distance: -500, stun: 2 }, 'player', p, 0, 1);
      updateEffects(s, ctx, 0.05, () => 'player');
      expect(d(a.pos, p)).toBeLessThan(200);
      expect(a.pos.x).toBeGreaterThanOrEqual(p.x - 1);
      expect(boss.pos).toEqual(b0);
      expect(a.slowUntil).toBeGreaterThan(s.time + 1.5);
      expect(boss.slowUntil - s.time).toBeLessThan(1.5);
      startEffect(s, { kind: 'shove', radius: 300, distance: 150 }, 'player', p, 0, 1);
      const before = d(a.pos, p);
      updateEffects(s, ctx, 0.05, () => 'player');
      expect(d(a.pos, p)).toBeGreaterThan(before + 100);
    });

    it('마그나: 끌어당긴 뒤 3초 뒤 튕겨 낸다', () => {
      const { s, ctx, go } = cast('magna');
      const p = center(s);
      const heavy = [...unitById.values()].find((u) => u.side === 'enemy' && u.stats.maxHp > 900 && u.stats.moveSpeed > 0 && !u.tags.includes('boss') && !u.tags.includes('structure') && !u.tags.includes('train'))!;
      const a = spawnUnit(s, heavy.id, 'enemy', 'enemyAI', { x: p.x + 280, y: p.y });
      go(p);
      runFor(s, ctx, 0.3);
      const pulled = d(a.pos, p);
      expect(pulled).toBeLessThan(120);
      runFor(s, ctx, 3.2);
      expect(d(a.pos, p)).toBeGreaterThan(pulled + 100);
    });

    it('아이언클레드: 공성 병기가 모두 공성 모드로 선다', () => {
      const { s, ctx, go } = cast('ironclad');
      const p = center(s);
      const far = spawnUnit(s, 'icl_siegeWalker', 'player', 'player', { x: p.x - 600, y: p.y });
      const t = spawnUnit(s, 'icl_railTank', 'player', 'player', { x: p.x - 500, y: p.y + 40 });
      go(p);
      expect(far.siegeState).toBe('deploying');
      expect(t.siegeState).toBe('deploying');
      runFor(s, ctx, 6);
      expect(far.siegeState).toBe('sieged');
    });

    it('5.198.4 에코: 설명에 적힌 수만큼 모두 일어난다', () => {
      const { s, ctx, go } = cast('echo');
      const p = center(s), want = (commanders.find((c) => c.id === 'echo')!.ultimate!.special as { count: number }).count;
      for (let i = 0; i < want + 6; i++) ultOnKill(s, spawnUnit(s, 'en_crusher', 'enemy', 'enemyAI', p)!);
      s.units = s.units.filter((u) => u.side !== 'enemy');
      expect(go(p).ok).toBe(true);
      runFor(s, ctx, 3);
      expect(s.units.filter((u) => u.controller === 'player' && u.defId === 'en_crusher').length).toBe(want);
    });

    it('에코: 쓰러진 강한 적이 행렬로 일어나고, 망령 상한에 들지 않는다', () => {
      const { s, ctx, go } = cast('echo');
      const p = center(s);
      const ids = ['en_mite', 'en_hiveMother'];
      for (const id of ids) {
        const e = spawnUnit(s, id, 'enemy', 'enemyAI', { x: p.x + 50, y: p.y });
        ultOnKill(s, e);
      }
      // 보스는 기록되지 않는다
      expect((s.ultFallen ?? []).map((f) => f.defId)).toEqual(['en_mite']);
      for (let i = 0; i < 3; i++) ultOnKill(s, spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', p));
      const n = go(p);
      expect(n.ok).toBe(true);
      const risen = s.units.filter((u) => u.controller === 'player' && u.defId === 'en_mite' && u.hp > 0);
      expect(risen.length).toBe(4);
      expect(risen[0].hp).toBeCloseTo(risen[0].stats.maxHp * 0.6, 0);
      expect(risen[0].buffs.some((b) => b.key === 'raised')).toBe(false);
      runFor(s, ctx, 26);
      expect(s.units.filter((u) => u.controller === 'player' && u.defId === 'en_mite' && u.hp > 0).length).toBe(0);
    });

    it('오르: 멈춘 적은 움직이지 않고, 받은 피해는 풀릴 때 한꺼번에 들어간다', () => {
      const { s, ctx, go } = cast('orr');
      const p = center(s);
      const a = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: p.x + 40, y: p.y });
      a.hp = a.stats.maxHp = 5000;
      const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: p.x - 60, y: p.y });
      go(p);
      expect(a.stasisUntil).toBeCloseTo(s.time + 8, 3);
      expect(boss.stasisUntil).toBeCloseTo(s.time + 4, 3);
      const pos0 = { ...a.pos };
      damageArea(s, ctx, 'player', a.pos, 10, 1200, 1, null, 999);
      expect(a.hp).toBe(5000);
      expect(a.stasisBank).toBeGreaterThan(0);
      runFor(s, ctx, 2);
      expect(d(a.pos, pos0)).toBeLessThan(1);
      runFor(s, ctx, 6.3);
      expect(a.stasisUntil).toBeUndefined();
      expect(a.hp).toBeLessThan(5000 - 500);
    });

    it('오르 (4.78): 풀릴 때 1.4배, 넘친 피해는 곁의 적에게, 원 안의 내 병력은 공격 속도 +30%', () => {
      const { s, ctx, go } = cast('orr');
      const p = center(s);
      const mine = spawnUnit(s, 'orr_shard', 'player', 'player', { x: p.x, y: p.y + 30 });
      const cd0 = mine.stats.attackCooldown;
      const big = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: p.x + 40, y: p.y });
      big.hp = big.stats.maxHp = 5000; big.stats.armor = 0; big.shield = 0;
      const victim = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: p.x - 40, y: p.y });
      victim.stats.armor = 0; victim.shield = 0;
      const side = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: p.x - 40, y: p.y + 60 });
      side.hp = side.stats.maxHp = 5000; side.stats.armor = 0; side.shield = 0;
      go(p);
      expect(mine.stats.attackCooldown).toBeCloseTo(cd0 / 1.3, 3);
      big.stasisBank = 1000;
      victim.stasisBank = victim.hp + 1000; // 1.4배 → 넘친 피해가 곁(side)으로
      s.units = s.units.filter((u) => u === mine || u === big || u === victim || u === side || u.side === 'player');
      for (const u of [big, victim, side]) { u.stasisUntil = s.time; }
      side.stasisUntil = undefined; side.stasisBank = undefined;
      updateUlt(s, ctx, 0);
      expect(5000 - big.hp).toBeGreaterThan(1300);
      expect(victim.hp).toBeLessThanOrEqual(0);
      expect(side.hp).toBeLessThan(5000 - 300);
    });
  });
  describe('4.51 궁극기 4차-가', () => {
    const cast = (main: string) => {
      const b = battle(main);
      b.s.ult!.player!.charge = 1;
      return { ...b, go: (p = center(b.s), dir = 0) => castUlt(b.s, b.ctx, 'player', p, dir) };
    };
    const runFor = (s: Parameters<typeof step>[0], ctx: Parameters<typeof step>[1], sec: number) => { const end = s.time + sec; while (s.time < end) step(s, ctx); };

    it('세라프: 모함이 선을 따라 지나가며 드론 36기를 떨구고, 드론은 25초 뒤 사라진다', () => {
      const { s, ctx, go } = cast('seraph');
      const p = center(s);
      const before = s.units.filter((u) => u.defId === 'srp_wasp').length;
      expect(go({ x: p.x - 300, y: p.y }, 0).ok).toBe(true);
      const carrier = s.units.find((u) => u.defId === 'srp_carrier' && u.expireAt !== undefined)!;
      expect(carrier).toBeTruthy();
      runFor(s, ctx, 3);
      expect(carrier.pos.x).toBeGreaterThan(p.x - 300 + 300);
      const mid = s.units.filter((u) => u.defId === 'srp_wasp' && u.expireAt !== undefined).length;
      expect(mid).toBeGreaterThan(8);
      expect(mid).toBeLessThan(25);
      runFor(s, ctx, 3.2);
      const drops = s.units.filter((u) => u.defId === 'srp_wasp' && u.expireAt !== undefined);
      expect(drops.length).toBeGreaterThanOrEqual(34);
      expect(s.units.filter((u) => u.defId === 'srp_wasp').length - before).toBeLessThanOrEqual(36);
      runFor(s, ctx, 1); // 소환물 정리는 주기적으로 (STAT_REFRESH)
      expect(s.units.some((u) => u.uid === carrier.uid && u.hp > 0)).toBe(false);
      runFor(s, ctx, 25);
      expect(s.units.filter((u) => u.defId === 'srp_wasp' && u.expireAt !== undefined && u.hp > 0).length).toBe(0);
    });

    it('AI 아군 세라프: 적이 몰린 곳을 가운데 두고 지나간다', () => {
      const { s, ctx } = battle('helia', ULT_UNLOCK, 'seraph');
      const p = center(s);
      for (let i = 0; i < 12; i++) spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: p.x + (i % 4) * 12, y: p.y + Math.floor(i / 4) * 12 });
      s.ult!.allyAI!.charge = 1;
      updateUlt(s, ctx, 0.016);
      expect(s.ult!.allyAI!.uses).toBe(1);
      runFor(s, ctx, 6.1);
      const drops = s.units.filter((u) => u.defId === 'srp_wasp' && u.expireAt !== undefined);
      expect(drops.length).toBeGreaterThanOrEqual(28);
      expect(drops.every((u) => u.controller === 'allyAI')).toBe(true);
    });

    it('레녹스: 떠 있는 동안 맞지 않고, 둘레의 적을 잇달아 쏜다', () => {
      const { s, ctx, go } = cast('lennox');
      const h = heroUnit(s)!;
      const foe = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: h.pos.x + 150, y: h.pos.y })!;
      foe.hp = foe.stats.maxHp = 100000;
      expect(go().ok).toBe(true);
      const hp0 = h.hp;
      damageArea(s, ctx, 'enemy', h.pos, 30, 5000, 1, null, 999);
      expect(h.hp).toBe(hp0);
      // 4.67: 쏠 때마다 레녹스에서 적까지 광선이 그어진다 (그림 전용, 높이 띄워서)
      let ray = false;
      for (const end = s.time + 1; s.time < end && !ray;) { step(s, ctx); ray = s.projectiles.some((p) => p.ownerUid === h.uid && (p.def.fromY ?? 0) > 3); }
      expect(ray).toBe(true);
      runFor(s, ctx, 2);
      expect(foe.hp).toBeLessThan(100000 - 70 * 5);
      expect(h.skyUntil).toBeGreaterThan(s.time);
      runFor(s, ctx, 7.5);
      damageArea(s, ctx, 'enemy', h.pos, 30, 50, 1, null, 999);
      expect(h.hp).toBeLessThan(hp0);
    });

    it('레녹스(4.68): 둘레에 적이 없으면 궁극기를 막고 게이지를 남긴다', () => {
      const { s, go } = cast('lennox');
      const h = heroUnit(s)!;
      for (const u of s.units) if (u.side === 'enemy' && (u.pos.x - h.pos.x) ** 2 + (u.pos.y - h.pos.y) ** 2 <= 400 * 400) u.hp = 0;
      const r = go();
      expect(r.ok).toBe(false);
      expect(r.ok ? '' : r.reason).toBe('empty');
      expect(s.ult!.player!.charge).toBe(1);
      spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: h.pos.x + 150, y: h.pos.y });
      expect(go().ok).toBe(true);
    });

    it('브란: 거신이 커지고 닿은 적을 밀쳐 내며, 끝나면 원래 크기로', () => {
      const { s, ctx, go } = cast('bran');
      const h = heroUnit(s)!;
      const r0 = h.radius;
      const heavy = [...unitById.values()].find((u) => u.side === 'enemy' && u.stats.maxHp > 900 && u.stats.moveSpeed > 0 && !u.tags.includes('boss') && !u.tags.includes('structure') && !u.tags.includes('train'))!;
      const foe = spawnUnit(s, heavy.id, 'enemy', 'enemyAI', { x: h.pos.x + r0 * 1.7 + 20, y: h.pos.y })!;
      const d0 = Math.hypot(foe.pos.x - h.pos.x, foe.pos.y - h.pos.y);
      expect(go().ok).toBe(true);
      expect(h.radius).toBeCloseTo(r0 * 1.7, 5);
      runFor(s, ctx, 0.1);
      expect(Math.hypot(foe.pos.x - h.pos.x, foe.pos.y - h.pos.y)).toBeGreaterThan(d0 + 40);
      expect(foe.hp).toBeLessThan(foe.stats.maxHp);
      runFor(s, ctx, 15.2);
      expect(h.radius).toBeCloseTo(r0, 5);
    });
  });
  describe('4.52 궁극기 4차-나', () => {
    const cast = (main: string) => {
      const b = battle(main);
      b.s.ult!.player!.charge = 1;
      return { ...b, go: (p = center(b.s)) => castUlt(b.s, b.ctx, 'player', p) };
    };
    const runFor = (s: Parameters<typeof step>[0], ctx: Parameters<typeof step>[1], sec: number) => { const end = s.time + sec; while (s.time < end) step(s, ctx); };
    const giant = (s: Parameters<typeof step>[0]) => s.units.find((u) => u.defId === 'grt_hulk' && u.expireAt !== undefined)!;

    it('그릿: 잔해가 많을수록 큰 거인, 잔해는 모두 쓰인다', () => {
      const a = cast('grit');
      a.go();
      const small = giant(a.s);
      const b = cast('grit');
      const p = center(b.s);
      b.s.mechanic.wrecks = Array.from({ length: 10 }, (_, i) => ({ defId: 'grt_scrapper', pos: { x: p.x + i * 10, y: p.y + 200 }, at: b.s.time }));
      b.go(p);
      const big = giant(b.s);
      expect(b.s.mechanic.wrecks).toEqual([]);
      expect(big.stats.maxHp).toBeGreaterThan(small.stats.maxHp * 2);
      expect(big.radius).toBeGreaterThan(small.radius);
      expect(big.hp).toBeCloseTo(big.stats.maxHp, 3);
      expect(big.expireAt! - b.s.time).toBeCloseTo(35, 1);
    });

    it('베일: 틈에 들어온 적은 멀리 튕겨 나가 묶이고, 보스는 피해만', () => {
      const { s, ctx, go } = cast('veil');
      const p = center(s);
      const a = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: p.x + 20, y: p.y })!;
      a.hp = a.stats.maxHp = 5000;
      const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: p.x - 30, y: p.y })!;
      const b0 = { ...boss.pos }, bh = boss.hp;
      expect(go(p).ok).toBe(true);
      runFor(s, ctx, 0.2);
      expect(Math.hypot(a.pos.x - p.x, a.pos.y - p.y)).toBeGreaterThan(150);
      expect(a.hp).toBeLessThan(5000);
      expect(a.slowUntil).toBeGreaterThan(s.time + 1);
      expect(Math.hypot(boss.pos.x - b0.x, boss.pos.y - b0.y)).toBeLessThan(40);
      expect(boss.hp).toBeLessThan(bh);
      runFor(s, ctx, 15.2);
      expect((s.ultRuns ?? []).length).toBe(0);
    });

    it('린네아: 성벽 + 회복 + 수호상 2기', () => {
      const { s, ctx, go } = cast('linnea');
      const p = center(s);
      const ally = spawnUnit(s, s.buildable[0], 'player', 'player', { x: p.x + 30, y: p.y })!;
      ally.hp = 1;
      go(p);
      runFor(s, ctx, 1);
      expect(ally.hp).toBeGreaterThan(200);
      expect(s.effects.some((e) => e.effect.kind === 'barrier' && e.ult)).toBe(true);
      expect(s.units.filter((u) => u.defId === 'lin_spire' && u.expireAt !== undefined).length).toBe(2);
    });
  });
});

describe('궁극기 도전 과제 기록 (4.53)', () => {
  it('궁극기 직후 5초 안의 처치만 세고, 다음 궁극기에서 다시 센다', async () => {
    const { ACHIEVEMENTS: achievements } = await import('../src/data/achievements');
    const { s, ctx } = battle('helia');
    const kill = () => { const m = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', center(s)); m.hp = 0; ultOnKill(s, m); };
    kill();                                                   // 궁극기 전 처치는 세지 않는다
    expect(s.ult!.player!.bestBurst ?? 0).toBe(0);
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', center(s)).ok).toBe(true);
    for (let i = 0; i < 3; i++) kill();
    expect(s.ult!.player!.burst).toBe(3);
    s.time += 6; kill();                                      // 5초가 지나면 세지 않는다
    expect(s.ult!.player!.burst).toBe(3);
    expect(s.ult!.player!.bestBurst).toBe(3);
    const ach = (id: string) => achievements.find((a) => a.id === id)!;
    const facts = { missionId: 'm', victory: true, difficulty: 'normal', time: 300, kills: 30, baseHpRatio: 1, allBonus: false, daily: false, doctrine: false, endless: false, chapterMissions: {}, commanderIds: [] } as const;
    const save = {} as Parameters<ReturnType<typeof ach>['check']>[0];
    expect(ach('ach_ultFirst').check(save, { ...facts, ultUses: 1 })).toBe(true);
    expect(ach('ach_ultFirst').check(save, { ...facts })).toBe(false);
    expect(ach('ach_ultMany').check(save, { ...facts, ultUses: 4 })).toBe(true);
    expect(ach('ach_ultMany').check(save, { ...facts, victory: false, ultUses: 4 })).toBe(false);
    expect(ach('ach_ultBurst').check(save, { ...facts, ultBestBurst: 25 })).toBe(true);
    expect(ach('ach_ultBurst').check(save, { ...facts, ultBestBurst: 24 })).toBe(false);
  });
});

describe('자동 궁극기: 영웅형 (4.53)', () => {
  it('브란 폭주는 효과 반경(60)이 작아도, 거신 둘레 250 안에 적이 몰리면 자동으로 쓴다', async () => {
    const { aiUlt } = await import('../src/engine/ultimate');
    const { s, ctx } = battle('bran');
    const h = heroUnit(s)!;
    s.ult!.player!.charge = 1;
    for (let i = 0; i < 8; i++) spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: h.pos.x + 150, y: h.pos.y + (i - 4) * 20 });
    aiUlt(s, ctx, 'player');
    expect(s.ult!.player!.uses).toBe(1);
  });
  it('멀리 있는 적만 있으면 아낀다', async () => {
    const { aiUlt } = await import('../src/engine/ultimate');
    const { s, ctx } = battle('bran');
    const h = heroUnit(s)!;
    s.ult!.player!.charge = 1;
    for (let i = 0; i < 8; i++) spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: h.pos.x + 600, y: h.pos.y + (i - 4) * 20 });
    aiUlt(s, ctx, 'player');
    expect(s.ult!.player!.uses).toBe(0);
  });
});
