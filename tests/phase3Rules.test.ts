/* 5.11 페이즈 3 「땅 밑」 규칙: 땅속 길 · 무너지는 굴 · 뿌리 번짐 + 미친 심층 무리 · 뿌리 보스 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { enemyUnits, missionById, unitById } from '../src/data/registry';
import { CHAPTERS, PHASES, phaseLocked, phaseOf } from '../src/data/chapters';
import { damageUnit, findNearestEnemy, killUnit } from '../src/engine/combat';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { PASSAGE_REUSE, TUNNEL_TRAVEL, creepAt, holeAt } from '../src/engine/phase3Rules';
import { DEEP_MODELS } from '../src/render3d/deepModels';
import { blockedAt, findPath, navOf, navWithHoles } from '../src/engine/nav';
import type { BattleState, CollapseDef, MissionDef, TunnelDef, UnitState, Vec2, WaveDef } from '../src/engine/types';
import type { BattleCtx } from '../src/engine/combat';

const A: Vec2 = { x: 500, y: 700 }, B: Vec2 = { x: 1300, y: 420 };

/** 시험용 작전: 「궤도 중계탑 탈환」 지도에서 웨이브·수비대·대본을 지우고 땅 밑 규칙만 얹는다 */
function testMission(extra: Partial<MissionDef> = {}): MissionDef {
  const base = missionById.get('relayCapture')!;
  return {
    ...base,
    id: 'testDeep',
    waves: [],
    radioScript: [],
    supplies: [],
    bonusObjectives: [],
    dialogue: undefined,
    timeLimit: undefined,
    objectives: [{ id: 'gate', type: 'holdOut', duration: 9999, label: '버티기' }],
    map: { ...base.map, points: base.map.points.map((p) => ({ ...p, garrison: undefined })) },
    ...extra,
  };
}

function battle(extra: Partial<MissionDef> = {}): { s: BattleState; ctx: BattleCtx } {
  const { state: s, ctx } = createBattle({
    mission: testMission(extra), loadout: { mainCommanderId: 'ironclad', deputyId: 'dp_hana' },
    theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 18, seed: 3,
  });
  step(s, ctx);
  return { s, ctx };
}

const run = (s: BattleState, ctx: BattleCtx, sec: number) => { for (let i = 0; i < Math.round(sec * 30) && s.outcome === 'running'; i++) step(s, ctx); };
const d = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
/** 그 자리에 붙잡아 둔다 */
const hold = (u: UnitState, pos: Vec2) => { u.pos = { ...pos }; u.order = { type: 'move', pos: { ...pos } }; };
/** 싸우지 않게 한다 (규칙이 준 피해·회복만 보려고) */
const calm = (...us: UnitState[]) => { for (const u of us) u.cooldown = 1e9; };
const tunnel = (o: Partial<TunnelDef> = {}): TunnelDef => ({ id: 'tn', a: A, b: B, radius: 70, ...o });

describe('땅속 길 (tunnel)', () => {
  it('입구로 보낸 병력이 사라졌다가 travel 초 뒤 짝 입구로 나오고, 곧바로 되돌아가지 않는다', () => {
    const { s, ctx } = battle({ tunnels: [tunnel()] });
    const u = spawnUnit(s, 'odr_worm', 'player', 'player', { x: A.x - 40, y: A.y }, { type: 'move', pos: { ...A } })!;
    run(s, ctx, 0.3);
    expect(u.tunnelTo).toBeTruthy();
    expect(u.passage).toBe(true);
    // 지나는 동안은 다치지도, 노려지지도 않는다
    const hp = u.hp;
    damageUnit(s, ctx, u, 500);
    expect(u.hp).toBe(hp);
    const foe = spawnUnit(s, 'cd_jaw', 'enemy', 'enemyAI', { x: u.pos.x + 30, y: u.pos.y })!;
    expect(findNearestEnemy(s, foe, 400)?.uid).not.toBe(u.uid);
    foe.hp = 0;
    run(s, ctx, TUNNEL_TRAVEL - 0.6);
    expect(u.tunnelTo).toBeTruthy(); // 아직 땅속
    run(s, ctx, 0.8);
    expect(u.tunnelTo).toBeUndefined();
    expect(u.passage).toBe(false);
    expect(d(u.pos, B)).toBeLessThan(70);
    expect(u.order.type).toBe('idle'); // 입구로 가라고 했으니 나와서 멈춘다
    // 나온 자리에서 가만히 있으면 되돌아가지 않는다. 다시 입구로 가라고 해도, 쉬는 시간 동안은 들어가지 않는다
    run(s, ctx, PASSAGE_REUSE + 1);
    expect(u.tunnelTo).toBeUndefined();
    const back = spawnUnit(s, 'odr_worm', 'player', 'player', { x: B.x + 40, y: B.y }, { type: 'move', pos: { ...B } })!;
    back.passageReadyAt = s.time + 10; // 방금 나온 것처럼
    run(s, ctx, 0.2);
    expect(back.tunnelTo).toBeUndefined();
    back.passageReadyAt = s.time;
    hold(back, { x: B.x + 40, y: B.y }); back.order = { type: 'move', pos: { ...B } };
    run(s, ctx, 0.2);
    expect(back.tunnelTo).toBeTruthy();
  });

  it('반대쪽으로 나가는 편이 훨씬 가까우면 하던 이동을 이어 간다 · 적 입구는 우리가 못 쓴다', () => {
    const { s, ctx } = battle({ tunnels: [tunnel(), tunnel({ id: 'foe', a: { x: 500, y: 1100 }, b: { x: 1700, y: 300 }, side: 'enemy' })] });
    const goal = { x: 1500, y: 400 };
    const u = spawnUnit(s, 'odr_worm', 'player', 'player', { x: A.x - 30, y: A.y }, { type: 'attackMove', pos: goal })!;
    const v = spawnUnit(s, 'odr_worm', 'player', 'player', { x: 500, y: 1080 }, { type: 'move', pos: { x: 1700, y: 300 } })!;
    run(s, ctx, 0.3);
    expect(u.tunnelTo).toBeTruthy();
    expect(v.tunnelTo).toBeUndefined();
    run(s, ctx, TUNNEL_TRAVEL + 0.3);
    expect(d(u.pos, B)).toBeLessThan(90);
    expect(u.order.type).toBe('attackMove');
  });

  it('openAfter 목표를 이루기 전에는 닫혀 있다', () => {
    const { s, ctx } = battle({ tunnels: [tunnel({ openAfter: 'gate' })] });
    const u = spawnUnit(s, 'odr_worm', 'player', 'player', { x: A.x - 40, y: A.y }, { type: 'move', pos: { ...A } })!;
    run(s, ctx, 0.5);
    expect(u.tunnelTo).toBeUndefined();
    s.objectiveCompletedAt.gate = s.time;
    hold(u, { x: A.x - 40, y: A.y }); u.order = { type: 'move', pos: { ...A } };
    run(s, ctx, 0.3);
    expect(u.tunnelTo).toBeTruthy();
  });

  it('웨이브가 땅속 길로 솟아 나온다 (tunnelId)', () => {
    const wave: WaveDef = { id: 'dig', label: '굴 기습', trigger: { type: 'time', at: 1 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 0,
      groups: [{ unitId: 'cd_worm', count: 3, spawnInterval: 0.1 }], tunnelId: 'tn' };
    const { s, ctx } = battle({ tunnels: [tunnel({ a: { x: 2200, y: 300 }, b: { x: 900, y: 700 }, side: 'enemy', travel: 2 })], waves: [wave] });
    run(s, ctx, 1.5);
    const foes = s.units.filter((u) => u.waveId === 'dig');
    expect(foes.length).toBe(3);
    expect(foes.every((u) => u.tunnelTo && u.passage)).toBe(true);
    run(s, ctx, 2);
    for (const u of s.units.filter((x) => x.waveId === 'dig')) {
      expect(u.tunnelTo).toBeUndefined();
      expect(d(u.pos, { x: 900, y: 700 })).toBeLessThan(140);
    }
  });
});

describe('무너지는 굴 (collapse)', () => {
  const C: CollapseDef = { id: 'c1', pos: { x: 800, y: 700 }, radius: 100, warn: 2, damage: 150, blockFor: 5, at: 1 };

  it('예고 뒤 양편을 다치게 하고, 한동안 그 자리를 막는다', () => {
    const { s, ctx } = battle({ collapses: [C] });
    const me = spawnUnit(s, 'odr_digger', 'player', 'player', { x: 800, y: 700 })!;
    const foe = spawnUnit(s, 'cd_maw', 'enemy', 'enemyAI', { x: 830, y: 700 })!;
    const away = spawnUnit(s, 'odr_digger', 'player', 'player', { x: 1100, y: 700 })!;
    calm(me, foe, away);
    const hp0 = [me.hp, foe.hp, away.hp];
    run(s, ctx, 1.2);
    expect(s.p3!.holes.length).toBe(1); // 예고 중
    expect(me.hp).toBe(hp0[0]);
    hold(me, { x: 800, y: 700 }); hold(foe, { x: 830, y: 700 });
    run(s, ctx, 2);
    expect(me.hp).toBeLessThan(hp0[0]);
    expect(foe.hp).toBeLessThan(hp0[1]);
    expect(away.hp).toBe(hp0[2]);
    // 구멍 안의 병력은 밖으로 밀려나고, 들어가려 해도 가장자리에 머문다
    expect(holeAt(s, { x: 800, y: 700 })).toBe(true);
    hold(me, { x: 800, y: 700 });
    run(s, ctx, 0.5);
    expect(d(me.pos, { x: 800, y: 700 })).toBeGreaterThanOrEqual(99);
    // blockFor 가 지나면 다시 지나갈 수 있다
    run(s, ctx, 4.6);
    expect(holeAt(s, { x: 800, y: 700 })).toBe(false);
    hold(me, { x: 800, y: 700 });
    run(s, ctx, 3);
    expect(d(me.pos, { x: 800, y: 700 })).toBeLessThan(20);
  });

  it('every 로 되풀이하고, 구멍에서 fromCollapse 웨이브가 솟는다 (스스로는 시작하지 않는다)', () => {
    const wave: WaveDef = { id: 'hole', label: '구멍', trigger: { type: 'time', at: 0 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 0,
      groups: [{ unitId: 'cd_worm', count: 2 }], fromCollapse: true };
    const { s, ctx } = battle({ collapses: [{ ...C, at: undefined, every: 4, spawnWave: 'hole' }], waves: [wave] });
    run(s, ctx, 3);
    expect(s.units.some((u) => u.waveId === 'hole')).toBe(false);
    run(s, ctx, 3.1); // 4초에 예고 → 6초에 무너짐
    const out = s.units.filter((u) => u.waveId === 'hole');
    expect(out.length).toBe(2);
    for (const u of out) expect(d(u.pos, { x: 800, y: 700 })).toBeLessThan(150);
    run(s, ctx, 4.2); // 8초 예고 → 10초에 또
    expect(s.units.filter((u) => u.waveId === 'hole').length).toBeGreaterThanOrEqual(3);
  });

  it('5.198.7 spawnTimes 를 채우면 땅은 계속 무너지지만 더는 솟지 않는다', () => {
    const wave: WaveDef = { id: 'hole', label: '구멍', trigger: { type: 'time', at: 0 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 0,
      groups: [{ unitId: 'cd_worm', count: 2 }], fromCollapse: true };
    const { s, ctx } = battle({ collapses: [{ ...C, at: 1, every: 4, spawnWave: 'hole', spawnTimes: 2 }], waves: [wave] });
    const born = new Set<number>(); let falls = 0;
    for (let i = 0; i < 24 * 30; i++) { const before = s.p3?.holes.filter((h) => h.hit).length ?? 0; step(s, ctx); if ((s.p3?.holes.filter((h) => h.hit).length ?? 0) > before) falls++; for (const u of s.units) if (u.waveId === 'hole') born.add(u.uid); }
    expect(born.size).toBe(4);
    expect(falls).toBeGreaterThanOrEqual(5);
  });
});

describe('(5.12) 길찾기는 무너져 열린 구멍을 바위처럼 돌아간다', () => {
  const C: CollapseDef = { id: 'c1', pos: { x: 800, y: 700 }, radius: 110, warn: 0.2, damage: 0, blockFor: 20, at: 0.2 };
  const segDist = (p: Vec2, a: Vec2, b: Vec2) => {
    const vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy || 1;
    const k = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / l2));
    return Math.hypot(p.x - (a.x + vx * k), p.y - (a.y + vy * k));
  };

  it('구멍 길판: 구멍 칸만 막히고, 바위 길판은 그대로, 구멍마다 표지가 다르다', () => {
    const m = testMission();
    const base = navOf(m)!;
    const n = navWithHoles(m, [{ pos: C.pos as Vec2, radius: 110 }])!;
    expect(n).not.toBe(base);
    expect(blockedAt(n, { x: 800, y: 700 })).toBe(true);
    expect(blockedAt(base, { x: 800, y: 700 })).toBe(false);
    expect(blockedAt(n, { x: 800, y: 900 })).toBe(false);
    expect(navWithHoles(m, [])).toBe(base);
    expect(navWithHoles(m, [{ pos: { x: 600, y: 700 }, radius: 110 }])!.key).not.toBe(n.key);
    // 막힌 칸을 지나지 않는 길: 꺾이는 점을 이은 선이 구멍 가운데에서 반지름만큼 떨어져 지나간다
    const from = { x: 560, y: 700 }, to = { x: 1040, y: 700 };
    const pts = findPath(n, from, to)!;
    expect(pts.length).toBeGreaterThan(1);
    let prev = from;
    for (const q of pts) { expect(segDist({ x: 800, y: 700 }, prev, q)).toBeGreaterThan(100); prev = q; }
  });

  it('구멍 너머로 보낸 병력은 구멍에 부딪히지 않고 돌아가 닿으며, 구멍이 메워지면 다시 곧장 간다', () => {
    const { s, ctx } = battle({ collapses: [C] });
    run(s, ctx, 0.6);
    expect(holeAt(s, { x: 800, y: 700 })).toBe(true);
    const goal = { x: 1040, y: 700 };
    const u = spawnUnit(s, 'ug_lancer', 'player', 'player', { x: 560, y: 700 }, { type: 'move', pos: goal })!;
    calm(u);
    let closest = Infinity;
    for (let i = 0; i < 30 * 20 && d(u.pos, goal) > 12; i++) { step(s, ctx); closest = Math.min(closest, d(u.pos, { x: 800, y: 700 })); }
    expect(d(u.pos, goal)).toBeLessThan(12);
    // 밀어내기(가장자리 = 반지름 + 몸집 0.6배)에 걸리지 않을 만큼 떨어져 돌아갔다
    expect(closest).toBeGreaterThan(110 + u.radius * 0.6 + 2);
    expect(holeAt(s, { x: 800, y: 700 })).toBe(true);
    // 구멍이 메워진 뒤: 같은 자리를 곧장 가로지른다
    run(s, ctx, 20);
    expect(holeAt(s, { x: 800, y: 700 })).toBe(false);
    u.pos = { x: 560, y: 700 }; u.order = { type: 'move', pos: goal }; u.path = undefined;
    let mid = Infinity;
    for (let i = 0; i < 30 * 20 && d(u.pos, goal) > 12; i++) { step(s, ctx); mid = Math.min(mid, d(u.pos, { x: 800, y: 700 })); }
    expect(d(u.pos, goal)).toBeLessThan(12);
    expect(mid).toBeLessThan(30);
  });
});

describe('뿌리 번짐 (root creep)', () => {
  it('마디 둘레가 자라 우리 병력을 빨고, 미친 무리를 회복시키며, 마디가 쓰러지면 걷힌다', () => {
    const { s, ctx } = battle();
    const node = spawnUnit(s, 'cd_rootNode', 'enemy', 'enemyAI', { x: 800, y: 700 })!;
    run(s, ctx, 2);
    const r1 = s.p3!.creeps[0].r;
    expect(r1).toBeGreaterThan(0);
    expect(r1).toBeLessThan(240);
    run(s, ctx, 18);
    expect(s.p3!.creeps[0].r).toBeCloseTo(240, 0);
    const me = spawnUnit(s, 'odr_digger', 'player', 'player', { x: 860, y: 700 })!;
    const rot = spawnUnit(s, 'cd_maw', 'enemy', 'enemyAI', { x: 760, y: 700 })!;
    const clean = spawnUnit(s, 'ug_lancer', 'enemy', 'enemyAI', { x: 760, y: 760 })!;
    for (const u of [rot, clean]) { u.hp = u.stats.maxHp * 0.5; u.order = { type: 'move', pos: { ...u.pos } }; }
    me.order = { type: 'move', pos: { ...me.pos } };
    calm(me, rot, clean);
    const [m0, r0, c0] = [me.hp, rot.hp, clean.hp];
    run(s, ctx, 2);
    // 초당 2% → 2초에 4% 안팎 (번짐 피해는 장갑을 무시한다)
    expect(m0 - me.hp).toBeGreaterThan(me.stats.maxHp * 0.03);
    expect(m0 - me.hp).toBeLessThan(me.stats.maxHp * 0.06);
    expect(rot.hp).toBeGreaterThan(r0);
    expect(clean.hp).toBe(c0);
    expect(creepAt(s, { x: 800, y: 700 })).toBe(true);
    killUnit(s, ctx, node);
    run(s, ctx, 2);
    expect(s.p3!.creeps[0].alive).toBe(false);
    expect(s.p3!.creeps[0].r).toBeLessThan(240);
    run(s, ctx, 3);
    expect(s.p3!.creeps.length).toBe(0);
    expect(creepAt(s, { x: 800, y: 700 })).toBe(false);
  });
});

describe('규칙이 없는 작전은 그대로', () => {
  it('땅속 길·무너지는 굴·번짐 원천이 없으면 p3 상태를 만들지 않는다', () => {
    const { s, ctx } = battle();
    run(s, ctx, 10);
    expect(s.p3).toBeUndefined();
    const real = createBattle({ mission: missionById.get('relayCapture')!, loadout: { mainCommanderId: 'ironclad', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 10, seed: 1 });
    run(real.state, real.ctx, 60);
    expect(real.state.p3).toBeUndefined();
  });
});

describe('미친 심층 무리 · 뿌리 보스', () => {
  const CD = enemyUnits.filter((u) => u.id.startsWith('cd_'));

  it('열네 병종 + 뿌리 구조물 둘 + 보스 넷, 모두 굶주림에 먹혔고 모양이 있다', () => {
    const deep = ['worm', 'spitter', 'digger', 'eggsac', 'mouth', 'jaw', 'thrower', 'trapper', 'maw', 'tendril', 'inker', 'bog', 'eye', 'tentacle'];
    for (const k of deep) expect(unitById.get(`cd_${k}`), k).toBeTruthy();
    for (const k of ['cd_rootNode', 'cd_rootCluster', 'cd_swallower', 'cd_blackMother', 'cd_tangle', 'cd_rootHeart']) expect(unitById.get(k), k).toBeTruthy();
    expect(CD.length).toBe(20);
    for (const u of CD) {
      expect(u.side).toBe('enemy');
      expect(u.tags, u.id).toContain('corrupted');
      expect(DEEP_MODELS[u.id], u.id).toBeTruthy();
    }
    expect(CD.filter((u) => u.tags.includes('boss')).map((u) => u.id).sort()).toEqual(['cd_blackMother', 'cd_rootHeart', 'cd_swallower', 'cd_tangle']);
  });

  it('미친 무리 모양은 자세가 바뀌어도 부품 수가 같고, 본래 모양과 색이 다르다', () => {
    const count = (o: THREE.Object3D) => { let n = 0, v = 0; o.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh) { n++; v += m.geometry.attributes.position.count; } }); return [n, v]; };
    for (const id of ['cd_worm', 'cd_maw', 'cd_tentacle', 'cd_swallower']) {
      expect(count(DEEP_MODELS[id](-1)), id).toEqual(count(DEEP_MODELS[id](0.5)));
    }
    const glowOf = (o: THREE.Object3D) => {
      let c: THREE.Color | null = null;
      o.traverse((x) => { const m = (x as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (!c && m?.emissiveIntensity > 1 && m.emissive.getHex()) c = m.emissive; });
      return c as THREE.Color | null;
    };
    const mine = glowOf(DEEP_MODELS.urs_tendril(-1))!, rot = glowOf(DEEP_MODELS.cd_tendril(-1))!;
    expect(mine.b).toBeGreaterThan(mine.r * 0.5); // 얼음빛
    expect(rot.r).toBeGreaterThan(rot.g * 4);     // 자홍빛: 붉고
    expect(rot.b).toBeGreaterThan(rot.g * 2);     //          푸른 기가 돈다
    // (5.12) 크쉬르의 잉걸불(주황: 초록 > 파랑)과 미친 무리의 자홍빛(파랑 > 초록)이 갈린다
    const ember = glowOf(DEEP_MODELS.ksh_jaw(-1))!, rotJaw = glowOf(DEEP_MODELS.cd_jaw(-1))!;
    expect(ember.g).toBeGreaterThan(ember.b);
    expect(rotJaw.b).toBeGreaterThan(rotJaw.g * 2);
    // 몸빛도: 미친 무리의 몸은 멍든 보랏빛(파랑 > 초록)으로 속에서 희미하게 빛난다
    const body = (o: THREE.Object3D) => {
      let c: THREE.MeshStandardMaterial | null = null;
      o.traverse((x) => { const m = (x as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (!c && m?.isMeshStandardMaterial && m.emissiveIntensity > 0 && m.emissiveIntensity < 1) c = m; });
      return c as THREE.MeshStandardMaterial | null;
    };
    const rotBody = body(DEEP_MODELS.cd_jaw(-1))!;
    expect(rotBody).toBeTruthy();
    expect(rotBody.color.b).toBeGreaterThan(rotBody.color.g);
    expect(rotBody.emissive.b).toBeGreaterThan(rotBody.emissive.g);
  });

  it('알집 운반자가 쓰러지면 미친 굴벌레가 쏟아진다', () => {
    const { s, ctx } = battle();
    const sac = spawnUnit(s, 'cd_eggsac', 'enemy', 'enemyAI', { x: 900, y: 700 }, { type: 'advance', pointId: 'playerBase' })!;
    killUnit(s, ctx, sac);
    const worms = s.units.filter((u) => u.defId === 'cd_worm' && u.hp > 0);
    expect(worms.length).toBe(4);
    expect(worms.every((u) => u.side === 'enemy' && u.order.type === 'advance')).toBe(true);
  });

  it('「삼킴」: 땅속에 잠기면 노릴 수 없고, 솟을 때 둘레를 무너뜨린다', () => {
    const { s, ctx } = battle();
    const w = spawnUnit(s, 'cd_swallower', 'enemy', 'enemyAI', { x: 900, y: 700 })!;
    w.order = { type: 'move', pos: { ...w.pos } };
    const def = unitById.get('cd_swallower')!.submerge!;
    run(s, ctx, def.every * 0.5 + 0.2);
    expect(w.submergedUntil).toBeDefined();
    const me = spawnUnit(s, 'odr_digger', 'player', 'player', { x: 960, y: 700 })!;
    me.order = { type: 'move', pos: { ...me.pos } };
    calm(me, w);
    expect(findNearestEnemy(s, me, 600)?.uid).not.toBe(w.uid);
    const hp = me.hp;
    run(s, ctx, def.under);
    expect(w.submergedUntil).toBeUndefined();
    expect(w.burrowed).toBe(false);
    expect(me.hp).toBeLessThan(hp);       // 솟는 자리가 무너졌다
    expect(w.hp).toBe(w.stats.maxHp);     // 제 무너뜨림에는 다치지 않는다
    expect(holeAt(s, w.pos)).toBe(true);
  });

  it('(5.12) 「삼킴」은 솟은 뒤 rest 초 동안 달아나지 않고 숨을 고른다 (느린 병력도 따라잡는다)', () => {
    const { s, ctx } = battle({ map: { ...testMission().map, paths: [{ id: 'flee', points: ['playerBase', 'spE'] }] } });
    const def = unitById.get('cd_swallower')!.submerge!;
    expect(def.rest).toBeGreaterThanOrEqual(5);
    const w = spawnUnit(s, 'cd_swallower', 'enemy', 'enemyAI', { x: 900, y: 700 }, { type: 'followPath', pathId: 'flee', index: 1, speed: 24 })!;
    // 잠길 때까지 → 솟을 때까지
    run(s, ctx, def.every * 0.5 + 0.2);
    expect(w.submergedUntil).toBeDefined();
    run(s, ctx, def.under);
    expect(w.submergedUntil).toBeUndefined();
    const at = { ...w.pos };
    run(s, ctx, def.rest! - 0.5);
    expect(d(w.pos, at)).toBeLessThan(1);  // 제자리
    run(s, ctx, 2);
    expect(d(w.pos, at)).toBeGreaterThan(20); // 다시 달아난다
  });

  it('「얽힘」은 체력 구간마다 뿌리 마디를 내뻗고, 「검은 젖줄」은 구간마다 번짐이 넓어진다', () => {
    const { s, ctx } = battle();
    const t = spawnUnit(s, 'cd_tangle', 'enemy', 'enemyAI', { x: 1200, y: 700 })!;
    run(s, ctx, 0.2);
    t.hp = t.stats.maxHp * 0.55; // 80%·60% 두 구간을 지났다
    run(s, ctx, 0.2);
    expect(s.units.filter((u) => u.sproutOf === t.uid && u.defId === 'cd_rootNode').length).toBe(4);
    const m = spawnUnit(s, 'cd_blackMother', 'enemy', 'enemyAI', { x: 600, y: 300 })!;
    m.order = { type: 'move', pos: { ...m.pos } };
    run(s, ctx, 3);
    const mine = () => s.p3!.creeps.find((e) => e.uid === m.uid);
    expect(mine()?.r ?? 0).toBe(0);
    m.hp = m.stats.maxHp * 0.5;
    run(s, ctx, 8);
    expect(mine()!.r).toBeCloseTo(190, 0);
  });

  it('뿌리 심장은 맥동으로 둘레의 우리 병력만 친다', () => {
    const { s, ctx } = battle();
    const h = spawnUnit(s, 'cd_rootHeart', 'enemy', 'enemyAI', { x: 1200, y: 700 })!;
    const p = unitById.get('cd_rootHeart')!.pulse!;
    const near = spawnUnit(s, 'odr_digger', 'player', 'player', { x: 1500, y: 700 })!;
    const far = spawnUnit(s, 'odr_digger', 'player', 'player', { x: 1700, y: 300 })!;
    const brood = spawnUnit(s, 'cd_maw', 'enemy', 'enemyAI', { x: 1300, y: 700 })!;
    for (const u of [near, far, brood]) u.order = { type: 'move', pos: { ...u.pos } };
    calm(h, near, far, brood);
    run(s, ctx, p.every * 0.6 + 0.1);
    expect(s.p3!.holes.some((x) => x.source === h.uid && !x.hit)).toBe(true);
    const [n0, f0] = [near.hp, far.hp];
    brood.hp = brood.stats.maxHp;
    run(s, ctx, p.warn + 0.1);
    expect(near.hp).toBeLessThan(n0);
    expect(far.hp).toBe(f0);
    expect(brood.hp).toBe(brood.stats.maxHp);
    expect(holeAt(s, h.pos)).toBe(false); // 맥동은 구멍을 남기지 않는다
  });
});

describe('페이즈 3 장', () => {
  it('13~16장 이름과 페이즈 3 「땅 밑」, 갈림길을 깨야 열린다', () => {
    expect(CHAPTERS[13].name).toBe('13장 · 땅울림');
    expect(CHAPTERS[14].name).toBe('14장 · 굴의 어미');
    expect(CHAPTERS[15].name).toBe('15장 · 놓지 않는 손');
    expect(CHAPTERS[16].name).toBe('16장 · 선주의 방');
    const ph = PHASES.find((p) => p.id === 3)!;
    expect(ph.name).toContain('땅 밑');
    expect(ph.chapters).toEqual([13, 14, 15, 16]);
    expect(phaseOf(14)?.id).toBe(3);
    expect(ph.unlockMission).toBe('theFork');
    expect(missionById.has('theFork')).toBe(true);
    expect(phaseLocked(ph, () => 0)).toBe(true);
    expect(phaseLocked(ph, (id) => (id === 'theFork' ? 1 : 0))).toBe(false);
  });
});
