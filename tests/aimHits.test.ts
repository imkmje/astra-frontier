import { describe, expect, it } from 'vitest';
import { commanders, enemyUnits, missions } from '../src/data/registry';
import { aimHits, aimSide, insideAim } from '../src/engine/aimHits';
import { castSkill, createBattle, step } from '../src/engine/simulation';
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
