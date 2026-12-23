/* 5.82 교리를 끼워도 숙련이 헛일이 되지 않는다: 교리가 따로 정한 수치에도 숙련 몫이 얹힌다 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mstate, useDuel, useMechanicAt } from '../src/engine/mechanics';
import { heroUnit } from '../src/engine/hero';
import { keyedBuff } from '../src/engine/fear';
import { addEvidence, markOf } from '../src/engine/verdict';
import { AUTO_GAP, AUTO_PCT } from '../src/engine/canonDoc';
import { CLEAR_HEAL } from '../src/engine/marenDoc';
import { GOLEM_LIFE, GOLEM_MASTERY, PULL_MASTERY, pullDamage, scrapMountain } from '../src/engine/magnaDoc';
import { GUARD_REDUCE } from '../src/engine/veloDoc';
import { commanders, missions } from '../src/data/registry';
import { MASTERY_TRACKS, masteryTreeOf } from '../src/data/mastery';
import type { BattleState, UnitState } from '../src/engine/types';

type M = { troops?: number; command?: number; signature?: number };
function setup(cmd: string, doctrineId: string, m: M = {}) {
  const mission = missions.find((x) => x.id === 'relayCapture')!;
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: cmd, doctrineId } as never, theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 20,
    mastery: { main: { troops: 0, command: 0, signature: 0, ...m } },
  });
  step(s, ctx);
  s.units = s.units.filter((u) => u.uid === heroUnit(s)?.uid); s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  return { s, ctx, at: { x: base.pos.x + 420, y: base.pos.y } };
}
type O = ReturnType<typeof setup>;
const run = (o: O, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(o.s, o.ctx); };
const pin = (s: BattleState, u: UnitState) => { keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]); return u; };
const mine = (o: O, id: string, dx = 0) => pin(o.s, spawnUnit(o.s, id, 'player', 'player', { x: o.at.x + dx, y: o.at.y }, { type: 'idle' })!);
const foe = (o: O, dx: number) => {
  const u = pin(o.s, spawnUnit(o.s, 'en_infantry', 'enemy', 'enemyAI', { x: o.at.x + dx, y: o.at.y }, { type: 'idle' })!);
  keyedBuff(o.s, u, 'hp', 1e6, [{ stat: 'maxHp', op: 'add', value: 5000 - u.stats.maxHp }]); u.hp = 5000; return u;
};
const cast = (o: O) => { o.s.mechanic.charge = 1; expect(useMechanicAt(o.s, o.ctx, o.at).ok).toBe(true); };

describe('교리 속의 숙련 (5.82)', () => {
  it('카논 즉결 심판: 무거운 판결은 깎는 체력을, 빠른 기입은 판결 사이 간격을 바꾼다', () => {
    const go = (m: M) => {
      const o = setup('canon', 'cn_docEvidence', m);
      mine(o, 'cn_warden');
      const a = foe(o, 200), b = foe(o, 230);
      addEvidence(o.s, a, 5); addEvidence(o.s, b, 5);
      run(o, 0.5);
      const pct = [a, b].map((f) => markOf(o.s, f)?.pct).find((x) => x !== undefined)!;
      return { pct, gap: mstate(o.s).autoVerdictNext! - o.s.time };
    };
    const x = go({}), y = go({ troops: 10, command: 10 });
    expect(x.pct).toBeCloseTo(AUTO_PCT, 4);
    expect(y.pct).toBeCloseTo(AUTO_PCT * 1.3, 4);
    expect(x.gap - y.gap).toBeCloseTo(AUTO_GAP * 0.3, 1);
  });

  it('테레스 말뚝 울타리·짐승 굴: 깊은 떨림 몫만큼은 말뚝 곁 적이 더 아프게 맞는다', () => {
    for (const doc of ['tr_docBurrow', 'tr_docPack']) for (const n of [0, 10]) {
      const o = setup('teres', doc, { signature: n });
      mine(o, 'tr_slinger', -60);
      const e = foe(o, 40);
      cast(o); run(o, 0.3);
      expect(e.stakeVuln ?? 0, `${doc} ${n}`).toBeCloseTo(0.01 * n, 5);
    }
  });

  it('마렌 맑은 샘: 센 물살이 고치는 양을 늘린다', () => {
    const heal = (n: number) => {
      const o = setup('maren', 'mar_docCurrent', { signature: n });
      const u = mine(o, 'mar_diver'); u.hp = u.stats.maxHp * 0.3;
      cast(o);
      const h0 = u.hp; run(o, 0.7);
      return (u.hp - h0) / u.stats.maxHp;
    };
    expect(heal(0)).toBeCloseTo(CLEAR_HEAL, 3);
    expect(heal(10)).toBeCloseTo(CLEAR_HEAL * 1.5, 3);
  });

  it('헬리아 타오르는 초점: 광휘 증폭이 태우는 피해를 늘린다', () => {
    const burn = (n: number) => {
      const o = setup('helia', 'hel_docHalo', { signature: n });
      mine(o, 'hel_ray'); const e = foe(o, 30);
      cast(o); const h0 = e.hp; run(o, 3);
      return h0 - e.hp;
    };
    expect(burn(10) / burn(0)).toBeCloseTo(1.5, 1);
  });

  it('마그나: 고철 산이 끌어모으기 피해와 거인이 버티는 시간을 늘린다', () => {
    const p = setup('magna', 'mag_docForge', { signature: 9 });
    mine(p, 'mag_tow', -60); const e = foe(p, 100);
    cast(p);
    expect(5000 - e.hp).toBeGreaterThan(pullDamage(0) * (1 + PULL_MASTERY * 3) - 5);
    const g = setup('magna', 'mag_docMagnet', { signature: 9 });
    mine(g, 'mag_tow', -60); cast(g);
    const golem = g.s.units.find((u) => u.defId === 'mag_golem')!;
    expect(golem.expireAt! - g.s.time).toBeCloseTo(GOLEM_LIFE + GOLEM_MASTERY * 3, 1);
    expect(scrapMountain(0)).toBe(0);
  });

  it('벨로 방패 서약: 일격의 무게가 도발하는 동안 받는 피해를 더 줄인다', () => {
    const o = setup('velo', 'vlo_docRetinue', { signature: 10 });
    const h = heroUnit(o.s)!; h.pos = { ...o.at };
    foe(o, 60);
    const t0 = h.stats.damageTaken ?? 1;
    expect(useDuel(o.s).ok).toBe(true);
    expect((h.stats.damageTaken ?? 1) / t0).toBeCloseTo(1 - GUARD_REDUCE * 1.3, 2);
  });

  it('숙련 화면의 교리별 안내는 실제 있는 교리만 가리킨다', () => {
    for (const c of commanders) for (const k of MASTERY_TRACKS) for (const id of Object.keys(masteryTreeOf(c)[k].underDoctrine ?? {})) {
      expect(c.doctrines?.some((d) => d.id === id), `${c.id} ${id}`).toBe(true);
    }
  });
});
