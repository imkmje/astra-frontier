/** 5.198.2 궁극기 설명이 말하는 「보스는 피해를 N%」가 실제 전투와 같은가: 같은 적을 보스로 바꿔 가며 궁극기를 써 보고 비율을 잰다 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { commanders, missions, unitById } from '../src/data/registry';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { castUlt } from '../src/engine/ultimate';
import { isDamageUlt, ultBossRate, ultPowerNote, ultTuning } from '../src/engine/ultPower';

const HP = 1e6;
/** 움직이지 않는 허수아비 하나에게 궁극기를 쓰고 22초 동안 받은 피해. 매 틱 체력을 채워 쓰러지지 않게 한다 */
function taken(id: string, boss: boolean, cast: boolean): number {
  const def = unitById.get('en_crusher')!, tags = def.tags, stats = def.stats;
  if (boss) def.tags = [...tags, 'boss'];
  def.stats = { ...stats, maxHp: HP, armor: 0, damage: 0 };
  try {
    const { state: s, ctx } = createBattle({
      mission: { ...missions[0], waves: [] }, loadout: { mainCommanderId: id, deputyId: 'dp_hana' },
      theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 12, seed: 3,
    });
    for (let i = 0; i < 30; i++) step(s, ctx);
    s.units = s.units.filter((u) => u.side !== 'enemy');
    const me = s.units.find((u) => u.controller === 'player' && u.stats.moveSpeed > 0) ?? s.units[0];
    const at = { x: me.pos.x + 90, y: me.pos.y };
    const e = spawnUnit(s, 'en_crusher', 'enemy', 'enemyAI', at, { type: 'idle' })!;
    const hold = () => {
      e.pos = { ...at }; e.hp = HP; e.cooldown = 9; e.buffs = [];
      e.stats.armor = 0; e.stats.maxHp = HP; e.stats.damageTaken = 1; e.stats.damage = 0;
      for (const u of s.units) if (u.side === 'player') u.cooldown = 9;
      s.units = s.units.filter((u) => u.side === 'player' || u.uid === e.uid);
    };
    hold();
    s.ult!.player!.charge = 1;
    if (cast) expect(castUlt(s, ctx, 'player', at, 0).ok).toBe(true);
    let sum = 0;
    for (let i = 0; i < 30 * 22; i++) { hold(); step(s, ctx); sum += HP - Math.max(0, e.hp); }
    return sum;
  } finally { def.tags = tags; def.stats = stats; }
}

/** 병력 수·받은 피해에 달려 있어 허수아비 하나로는 잴 수 없는 것 */
const UNMEASURED = new Set(['bran', 'aurea']);
const list = commanders.filter((c) => c.ultimate && isDamageUlt(c.ultimate));

describe('궁극기가 보스에게 주는 피해', () => {
  beforeAll(() => { ultTuning.pct = false; });
  afterAll(() => { ultTuning.pct = true; });

  for (const c of list) {
    const rate = ultBossRate(c.ultimate!);
    if (rate === null || UNMEASURED.has(c.id)) continue;
    it(`${c.name}: 설명은 ${Math.round(rate * 100)}%`, () => {
      const real = (taken(c.id, true, true) - taken(c.id, true, false)) / (taken(c.id, false, true) - taken(c.id, false, false));
      expect(Math.abs(real - rate), `실제 ${real.toFixed(3)}`).toBeLessThan(0.045);
    });
  }

  it('보스가 받는 피해를 두 번 적지 않는다', () => {
    for (const c of list) {
      const r = ultBossRate(c.ultimate!);
      if (r === null) expect(c.ultimate!.description, c.id).toMatch(/보스/);
      else {
        expect(c.ultimate!.description, c.id).not.toMatch(/보스[^.)]*(피해[^.)]*(절반|\d%)|\d%만)/);
        if (r < 1) expect(ultPowerNote(c.ultimate!, 12)).toContain(`${Math.round(r * 100)}%만`);
      }
    }
  });
});
