import { describe, expect, it } from 'vitest';
import { commanders, enemyUnits, missions } from '../src/data/registry';
import { aimHits, aimSide, insideAim } from '../src/engine/aimHits';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { mechanicAimSide, mechanicAimTally, mechanicAimTargets, mechanicOf } from '../src/engine/mechanics';
import { spawnUnit } from '../src/engine/spawn';

const mission = missions.find((m) => m.id === 'outpost_dawn') ?? missions[0];
const start = (id: string) => createBattle({ mission, loadout: { mainCommanderId: id } as never, theme: { player: '#4fd1e8', enemy: '#ff5c5c' } });
const foeId = enemyUnits.find((u) => u.stats.maxHp > 300 && !u.tags.includes('boss') && !u.tags.includes('structure'))!.id;

describe('겨눈 곳에 든 상대 세기 (5.160)', () => {
  it('원·줄·부채꼴 안팎을 가린다', () => {
    const o = { x: 100, y: 100 };
    expect(insideAim({ type: 'point', previewRadius: 50 }, o, 0, { x: 158, y: 100 }, 10)).toBe(true);
    expect(insideAim({ type: 'point', previewRadius: 50 }, o, 0, { x: 162, y: 100 }, 10)).toBe(false);
    expect(insideAim({ type: 'line', length: 200, width: 40 }, o, 0, { x: 250, y: 125 }, 10)).toBe(true);
    expect(insideAim({ type: 'line', length: 200, width: 40 }, o, 0, { x: 250, y: 140 }, 10)).toBe(false);
    expect(insideAim({ type: 'line', length: 200, width: 40 }, o, 0, { x: 60, y: 100 }, 10)).toBe(false);
    expect(insideAim({ type: 'line', length: 200, width: 40, arc: 30 }, o, Math.PI, { x: 0, y: 130 }, 5)).toBe(true);
    expect(insideAim({ type: 'line', length: 200, width: 40, arc: 30 }, o, Math.PI, { x: 200, y: 100 }, 5)).toBe(false);
  });
  it('공격 스킬은 적을, 회복 스킬은 아군을 센다', () => {
    for (const c of commanders) for (const k of [...c.skills, c.deputy.skill]) {
      if (k.targeting.type === 'global') continue;
      if (k.effects.every((e) => e.kind === 'heal' || e.kind === 'buff')) expect(aimSide(k), k.name).toBe('ally');
      if (k.effects.some((e) => e.kind === 'damageArea')) expect(aimSide(k), k.name).toBe('foe');
    }
  });
  it('숨은 적은 세지 않고, 세는 일은 전투를 바꾸지 않는다', () => {
    const { state: s } = start('valkyrie07');
    const a = spawnUnit(s, foeId, 'enemy', 'enemyAI', { x: 900, y: 700 })!, b = spawnUnit(s, foeId, 'enemy', 'enemyAI', { x: 910, y: 700 })!;
    const aim = { pos: { x: 900, y: 700 }, dir: 0, targeting: { type: 'point' as const, previewRadius: 80 } };
    const rng = s.rngState;
    expect(aimHits(s, aim, 'foe').map((u) => u.uid)).toEqual([a.uid, b.uid]);
    b.veiledUntil = s.time + 5;
    expect(aimHits(s, aim, 'foe').map((u) => u.uid)).toEqual([a.uid]);
    expect(s.rngState).toBe(rng);
  });
  it('즉시 터지는 스킬: 센 적은 실제로 맞고, 세지 않은 적은 맞지 않는다', () => {
    let n = 0;
    for (const c of commanders) for (let i = 0; i < c.skills.length; i++) {
      const k = c.skills[i];
      if (k.fromHero || k.targeting.type !== 'point' || k.effects.length !== 1) continue;
      const e = k.effects[0];
      if (e.kind !== 'damageArea' || e.radius !== k.targeting.previewRadius) continue;
      const { state: s, ctx } = start(c.id);
      const slot = s.skills.findIndex((q) => q.skillId === k.id);
      if (slot < 0) continue;
      s.resources.ether = 999; s.skills[slot].cooldownLeft = 0;
      const at = { x: 1000, y: 700 }, R = e.radius;
      const list = [0, 0.7, 1.02, 1.6].map((q, j) => spawnUnit(s, foeId, 'enemy', 'enemyAI', { x: at.x + Math.cos(j) * R * q, y: at.y + Math.sin(j) * R * q })!);
      for (const u of list) { u.stats.moveSpeed = 0; }
      const hit = new Set(aimHits(s, { pos: at, dir: 0, targeting: k.targeting }, 'foe').map((u) => u.uid));
      const hp = list.map((u) => u.hp);
      if (!castSkill(s, ctx, slot, at, 0).ok) continue;
      const until = s.time + (e.delay ?? 0) + 0.1;
      while (s.time < until) { for (const u of list) { u.vel.x = 0; u.vel.y = 0; } step(s, ctx, 1 / 30); }
      list.forEach((u, j) => { if (j !== 2) expect(u.hp < hp[j], `${c.name} ${k.name} ${j}`).toBe(hit.has(u.uid)); });
      n++;
    }
    expect(n).toBeGreaterThan(2);
  });
});

describe('고유 장치를 겨눌 때 세기 (5.161)', () => {
  it('공격 장치는 적만, 돕는 장치는 아군만 센다', () => {
    let n = 0;
    for (const c of commanders) {
      const { state: s } = start(c.id), side = mechanicAimSide(s);
      const base = s.units.find((u) => u.controller === 'player');
      if (!side || !base) continue;
      spawnUnit(s, foeId, 'enemy', 'enemyAI', { x: base.pos.x + 10, y: base.pos.y });
      const list = mechanicAimTargets(s, base.pos);
      expect(list.every((u) => (u.side === 'enemy') === (side === 'foe')), c.name).toBe(true);
      if (side === 'foe' && mechanicOf(s)?.type !== 'hostTakeover') expect(list.length, c.name).toBeGreaterThan(0);
      expect(mechanicAimTally(s, base.pos), c.name).toBeGreaterThanOrEqual(list.length);
      n++;
    }
    expect(n).toBeGreaterThan(12);
  });
  it('베스파: 넘어올 수 있는 적만, 한 번에 넘어오는 수까지만 센다', () => {
    const { state: s } = start('vespa'), m = mechanicOf(s);
    if (m?.type !== 'hostTakeover') throw new Error('장치가 바뀌었다');
    const boss = enemyUnits.find((u) => u.tags.includes('boss'))!.id, at = { x: 1200, y: 800 };
    spawnUnit(s, boss, 'enemy', 'enemyAI', at);
    expect(mechanicAimTargets(s, at)).toHaveLength(0);
    for (let i = 0; i < m.maxUnits + 2; i++) spawnUnit(s, enemyUnits.find((u) => u.stats.maxHp <= m.hpCap && !u.tags.includes('boss') && !u.tags.includes('structure') && !u.tags.includes('train'))!.id, 'enemy', 'enemyAI', at);
    expect(mechanicAimTargets(s, at)).toHaveLength(m.maxUnits);
  });
  it('교리가 받는 쪽을 바꾸면 세는 쪽도 바뀐다', () => {
    const side = (cm: string, doc?: string) => { const { state: s } = start(cm); s.loadout = { ...s.loadout, doctrineId: doc }; return mechanicAimSide(s); };
    expect(side('helia')).toBe('ally'); expect(side('helia', 'hel_docHalo')).toBe('foe');
    expect(side('exmachina')).toBe('foe'); expect(side('exmachina', 'exm_docChoir')).toBe('ally');
    expect(side('magna')).toBeUndefined(); expect(side('magna', 'mag_docForge')).toBe('foe');
  });
});
