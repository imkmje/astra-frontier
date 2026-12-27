/** 5.156 노리는 포격: 두 발에 한 발은 구역 안의 적을 노린다 */
import { describe, expect, it } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { BARRAGE_AIM_MAX } from '../src/engine/effects';
import { spawnUnit } from '../src/engine/spawn';
import { commanders, missions, unitById } from '../src/data/registry';
import type { Effect } from '../src/engine/types';

type Barrage = Extract<Effect, { kind: 'bombardment' }>;
// 능력치는 병력 표에서 다시 셈하므로 표를 바꿔 허수아비로 만든다 (이 파일 안에서만)
const dummy = unitById.get('en_crusher')!;
(dummy as { stats: typeof dummy.stats }).stats = { ...dummy.stats, maxHp: 1e5, armor: 0, moveSpeed: 0 };

/** 작전 안에서 적 n 기를 구역에 세우고 포격을 한 번 쓴다. 적마다 깎인 체력을 돌려준다 */
function shoot(aim: boolean, n: number, seed: number, side = 80): { hurt: number[]; aimed: number } {
  const { state: s, ctx } = createBattle({ mission: missions.find((m) => m.id !== 'tutorial' && m.map)!, loadout: { mainCommanderId: 'borea', deputyId: 'dp_hana', allyId: null } as never, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 20, allyLevel: 20 });
  s.auto.produceSet = []; s.auto.skillSet = [];
  s.units = []; s.resources.ether = 500; s.rngState = seed * 7919 + 13;
  const at = { x: 1500, y: 700 };
  const foes = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, u = spawnUnit(s, 'en_crusher', 'enemy', 'enemyAI', { x: at.x + (n > 1 ? Math.cos(a) * side : 0), y: at.y + (n > 1 ? Math.sin(a) * side : 0) }, { type: 'idle' })!;
    if (!s.units.includes(u)) s.units.push(u);
    return u;
  });
  const k = s.skills.findIndex((x) => x.skillId === commanders.find((c) => c.id === 'borea')!.skills.find((q) => q.name === '우박 폭풍')!.id);
  s.skills[k].cooldownLeft = 0;
  expect(castSkill(s, ctx, k, at, 0).ok).toBe(true);
  for (const fx of s.effects) if (fx.effect.kind === 'bombardment') { const e: Barrage = { ...fx.effect }; if (!aim) delete e.aim; fx.effect = e; }
  let aimed = 0;
  for (let i = 0; i < 120; i++) { step(s, ctx); for (const fx of s.effects) aimed = Math.max(aimed, fx.aimed?.length ?? 0); }
  return { hurt: foes.map((f) => 1e5 - f.hp), aimed };
}

describe('노리는 포격', () => {
  it('구역 안에 흩어진 적 여섯이 저마다 맞는 일이 훨씬 잦다', () => {
    // 우박 한 덩이가 40이므로 30도 못 깎였으면 안 맞은 것이다 (둘레 포탑의 잔 피해는 뺀다)
    const missed = (aim: boolean) => { let n = 0; for (let q = 1; q <= 12; q++) n += shoot(aim, 6, q).hurt.filter((x) => x < 30).length; return n; };
    const seek = missed(true), blind = missed(false);
    expect(blind).toBeGreaterThan(0);
    expect(seek).toBeLessThan(blind / 2);
  });
  it('적이 하나뿐이면 세 발까지만, 여럿이면 두 발에 한 발만 겨눈다', () => {
    expect(shoot(true, 1, 1).aimed).toBe(BARRAGE_AIM_MAX);
    expect(shoot(true, 6, 1).aimed).toBe(5);
    expect(shoot(false, 6, 1).aimed).toBe(0);
  });
  it('설명에 노린다고 적은 스킬만 노린다', () => {
    for (const c of commanders) for (const k of [...c.skills, ...(c.deputy.skills ?? [])]) {
      const b = k.effects.find((e): e is Barrage => e.kind === 'bombardment'); if (!b) continue;
      expect(!!b.aim, k.name).toBe(/절반은 구역 안의 적을/.test(k.description));
    }
  });
});
