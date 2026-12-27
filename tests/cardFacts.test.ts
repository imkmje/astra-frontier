/** 5.136 설명 카드: 기본값이 아니라 지금 실제로 나오는 병력의 수치를 적는다 */
import { describe, expect, it } from 'vitest';
import { commanders, missions, skillById, enemyUnits } from '../src/data/registry';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { rechargeSeconds } from '../src/engine/mechanics';
import { spawnUnit } from '../src/engine/spawn';
import { heroInfo, mechanicFacts, skillCooldownFact, skillFacts, skillLine, slotFacts, ultFacts, unitFacts } from '../src/ui/cardFacts';

const front = missions.find((m) => m.id === 'endlessFront')!;
const battle = (id: string, level: number) => createBattle({ mission: front, loadout: { mainCommanderId: id, deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: level }).state;

describe('설명 카드의 수치 (5.136)', () => {
  it.each(commanders.map((c) => [c.name, c.id]))('%s: 카드의 체력·사거리가 새로 나온 병력과 같다', (_, id) => {
    const s = battle(id, 20);
    for (const uid of s.buildable) {
      const u = spawnUnit(s, uid, 'player', 'player', { x: 300, y: 300 })!;
      const f = unitFacts(s, uid);
      expect(f.find((x) => x[0] === '체력')![1].split(' ')[0]).toBe(`${Math.round(u.stats.maxHp)}`);
      expect(f.find((x) => x[0] === '사거리')![1]).toBe(`${Math.round(u.stats.attackRange)}`);
      for (const [k, v, b] of f) { expect(`${k}${v}${b ?? ''}`).not.toMatch(/NaN|undefined/); expect(v).not.toBe(b); }
    }
    s.skills.forEach((_, i) => expect(skillCooldownFact(s, i)[1]).toMatch(/^[\d.]+초$/));
  });
  it('수정자가 붙으면 기본값을 곁에 적는다', () => {
    const s = battle('valkyrie07', 1), id = s.buildable[0];
    s.modifiers.player = [];
    expect(unitFacts(s, id).every((f) => f.length === 2)).toBe(true);
    s.modifiers.player = [{ stat: 'maxHp', op: 'mul', value: 0.5 }];
    expect(unitFacts(s, id)[0].length).toBe(3);
  });
  it('전장에 나오는 사령관만 카드가 있고, 문장이 온전하다', () => {
    const heroes = commanders.filter((c) => heroInfo(battle(c.id, 20)));
    expect(heroes.length).toBe(commanders.filter((c) => c.hero).length);
    for (const c of heroes) {
      const h = heroInfo(battle(c.id, 20))!;
      for (const line of h.body.split('\n')) expect(line).toMatch(/\.$/);
      expect(h.body + h.how).not.toMatch(/undefined|NaN|perRank/);
    }
  });
});

/** 스킬 한 번에 쓰러지지 않고 보호막·재생이 없는 적 */
const FAT = enemyUnits.find((u) => u.stats.maxHp >= 500 && !u.stats.maxShield && !u.tags.includes('boss') && !u.tags.includes('structure'))!;

describe('스킬 카드의 피해와 크기 (5.158)', () => {
  const all = commanders.flatMap((c) => c.skills.map((k) => [`${c.name} ${k.name}`, c, k] as const));
  it('정보 창의 한 줄은 레벨 보상으로 줄어든 재사용 시간을 적는다', () => {
    const c = commanders.find((x) => x.id === 'seraph')!, k = c.skills[0], s = battle('seraph', 20);
    const slot = s.skills.findIndex((x) => x.skillId === k.id);
    expect(skillLine(k, c, 20)).toContain(` ${Math.round(k.cooldown * (s.skills[slot].cooldownMul ?? 1) * 10) / 10}초`);
    expect(skillLine(k)).toContain(` ${k.cooldown}초`);
  });
  it('모든 스킬의 값이 온전하고, 기본값과 같으면 곁에 적지 않는다', () => {
    for (const [name, , k] of all) {
      expect(skillFacts(k).every((f) => f.length === 2), name).toBe(true);
      for (const f of skillFacts(k, 1.3, 1.2)) { expect(f.join(' '), name).not.toMatch(/NaN|undefined|Infinity/); expect(f[1], name).not.toBe(f[2]); }
    }
  });
  it.each(['helia', 'rien', 'veil'])('%s: 구역 피해 스킬은 카드에 적힌 만큼 적의 체력을 깎고, 적힌 반경까지 닿는다', (id) => {
    const s = battle(id, 20), ctx = createBattle({ mission: front, loadout: { mainCommanderId: id, deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 20 }).ctx;
    const slot = s.skills.findIndex((x) => skillById.get(x.skillId)!.effects.some((e) => e.kind === 'damageArea'));
    const sk = skillById.get(s.skills[slot].skillId)!, facts = slotFacts(s, slot);
    const dmg = +facts.find((f) => f[0] === '피해')![1], r = +facts.find((f) => f[0] === '반경')![1];
    const e = sk.effects.find((x) => x.kind === 'damageArea')!;
    expect(r).toBeGreaterThan(e.kind === 'damageArea' ? e.radius : 0); // 20레벨: 반경이 넓어져 있다
    const at = { x: 900, y: 500 };
    s.units = [];
    const inside = spawnUnit(s, FAT.id, 'enemy', 'enemyAI', { x: at.x + r - 4, y: at.y })!;
    const outside = spawnUnit(s, FAT.id, 'enemy', 'enemyAI', { x: at.x - r - 60, y: at.y })!;
    for (const u of [inside, outside]) { u.order = { type: 'idle' }; u.hp = u.stats.maxHp; u.shield = 0; }
    const full = outside.hp;
    s.resources.ether = 500; s.skills[slot].cooldownLeft = 0;
    expect(castSkill(s, ctx, slot, at, 0).ok).toBe(true);
    const before = inside.hp, hit = dmg - inside.stats.armor;
    for (let i = 0; i < 45; i++) step(s, ctx);
    expect(before - inside.hp).toBeGreaterThan(hit * 0.95);
    expect(before - inside.hp).toBeLessThan(hit * 1.3); // 기지 포탑이 함께 때려도 크게 어긋나지 않는다
    expect(outside.hp).toBe(full);
  });
});

describe('궁극기·고유 장치 카드의 지금 수치 (5.159)', () => {
  const make = (id: string, doctrineId?: string) => createBattle({ mission: front, loadout: { mainCommanderId: id, deputyId: 'dp_hana', ...(doctrineId ? { doctrineId } : {}) }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 20 });
  it.each(commanders.map((c) => [c.name, c.id]))('%s: 빈칸·0 이 없고, 적힌 충전 시간이 실제와 같다', (_, id) => {
    const c = commanders.find((x) => x.id === id)!;
    for (const doc of [undefined, ...c.doctrines.map((d) => d.id)]) {
      const { state: s, ctx } = make(id, doc);
      for (const [k, v, b] of [...ultFacts(s), ...mechanicFacts(s)]) {
        expect(`${k}${v}${b ?? ''}`).not.toMatch(/NaN|undefined|Infinity/);
        expect(v).not.toBe(b);
        if (k !== '게이지') expect(parseFloat(v), `${c.name} ${k}`).toBeGreaterThan(0);
      }
      const shown = rechargeSeconds(s);
      if (shown === null) continue;
      for (let i = 0; i < 5; i++) step(s, ctx, 1 / 30); // 첫 번만 빨리 차는 장치가 있어 몇 틱 흘린 뒤 잰다
      s.mechanic.charge = 0;
      for (let i = 0; i < 30; i++) step(s, ctx, 1 / 30);
      if (s.mechanic.charge > 0) expect(1 / s.mechanic.charge, `${c.name} ${doc ?? '기본'}`).toBeCloseTo(shown, 0);
    }
  });
  it('레벨이 오르면 부른 병력의 세기와 기본값을 함께 적는다', () => {
    const { state: s } = make('valkyrie07');
    expect(ultFacts(s).find((f) => f[0] === '반경')).toHaveLength(3);
    expect(ultFacts(make('nox').state).find((f) => f[0] === '지속')).toHaveLength(3);
  });
});
