/** 포탑: 병사 없이 몰래 부수기, 우리 영웅을 친 적부터 노리기, 몸으로 버티기 */
import { describe, expect, it } from 'vitest';
import { bodyOf, hurt, towersOf, turretBite, TURRET, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';

const ready = (level: 'easy' | 'normal' = 'normal') => {
  const a = createArena({ hero: 'velo', seed: 5, level, teams: { player: ['velo', 'lennox', 'ion'], enemy: ['halvar', 'lennox', 'ion'] } }); a.nextWave = 1e9; a.b.units = a.b.units.filter((u) => a.info.get(u.uid)!.kind === 'hero' || a.info.get(u.uid)!.kind === 'tower');
  for (const h of a.heroes) { h.ai = false; h.auto = false; bodyOf(a, h)!.pos = h.side === 'player' ? { x: 300, y: 300 + h.id * 60 } : { x: 5000, y: 300 + h.id * 60 }; }
  const t = towersOf(a, 'enemy').find((x) => a.info.get(x.uid)!.tier === 0)!; return { a, t, h: a.heroes[0], u: bodyOf(a, a.heroes[0])! };
};
const beside = (a: ArenaState, t: { pos: { x: number; y: number } }, i: number, dx = -150) => { const u = bodyOf(a, a.heroes[i])!; u.pos = { x: t.pos.x + dx, y: t.pos.y }; u.hp = u.stats.maxHp = 1e6; return u; };
/** 우리 병사 하나를 포탑 곁에 세운다 */
const escort = (a: ArenaState, t: { pos: { x: number; y: number } }) => { a.nextWave = 0; for (let i = 0; i < 400 && !a.b.units.some((u) => u.side === 'player' && a.info.get(u.uid)!.kind === 'melee'); i++) stepArena(a); const m = a.b.units.find((u) => u.side === 'player' && a.info.get(u.uid)!.kind === 'melee')!; a.b.units = a.b.units.filter((u) => { const k = a.info.get(u.uid)!.kind; return k === 'hero' || k === 'tower' || u === m; }); m.pos = { x: t.pos.x - 80, y: t.pos.y }; m.hp = m.stats.maxHp = 1e6; return m; };

describe('포탑', () => {
  it('우리 병사가 곁에 없으면 거의 부서지지 않고, 판이 길어져도 그대로다', () => {
    const { a, t, h, u } = ready(), hit = () => { t.hp = t.stats.maxHp; return hurt(a, t, 100, { hero: h.id, uid: u.uid, basic: true }); };
    const alone = hit(); a.b.time = 900; expect(hit()).toBeCloseTo(alone); a.b.time = 0; escort(a, t); a.b.time = 0; expect(alone / hit()).toBeCloseTo(TURRET.alone);
  });
  it('병사 없이 들어온 영웅에게는 더 세게 쏘고, 시간이 흐르면 더 세진다', () => {
    const { a, t } = ready(); a.b.time = 0; expect(turretBite(a, t)).toBeCloseTo(TURRET.bite); a.b.time = 300; expect(turretBite(a, t)).toBeCloseTo(TURRET.bite * (1 + TURRET.grow * 5)); a.b.time = 6000; expect(turretBite(a, t)).toBeCloseTo(TURRET.bite * (1 + TURRET.most)); escort(a, t); a.b.time = 0; expect(turretBite(a, t)).toBeCloseTo(1);
  });
  it('쏘던 병사도, 먼저 노리던 영웅도 두고 우리 영웅을 친 적부터 노린다', () => {
    const { a, t } = ready(), m = escort(a, t); for (let i = 0; i < 6; i++) stepArena(a); expect(t.targetUid).toBe(m.uid); const u = beside(a, t, 0), v = beside(a, t, 1, 120), foe = beside(a, t, 3, 200); for (let i = 0; i < 6; i++) stepArena(a); t.targetUid = v.uid; stepArena(a); expect(t.targetUid).toBe(v.uid);
    hurt(a, foe, 10, { hero: 0, uid: u.uid, basic: true }); stepArena(a); expect(t.targetUid).toBe(u.uid); hurt(a, foe, 10, { hero: 1, uid: v.uid, basic: true }); stepArena(a); expect(t.targetUid).toBe(u.uid); // 이미 그런 영웅을 노리면 바꾸지 않는다
  });
  it('몸으로 버티면 아프다: 1레벨 영웅은 병사 없이 네댓 발이면 쓰러지고, 난이도가 낮다고 봐주지 않는다', () => {
    const shots = (level: 'easy' | 'normal') => { const { a, t, u } = ready(level); u.pos = { x: t.pos.x - 120, y: t.pos.y }; const full = u.hp; let n = 0, was = u.hp; for (let i = 0; i < 200 && u.hp > 0; i++) { stepArena(a); if (u.hp < was - 20) n++; was = u.hp; } return { n, full }; };
    const s = shots('normal'); expect(s.n).toBeGreaterThanOrEqual(3); expect(s.n).toBeLessThanOrEqual(6); expect(shots('easy').n).toBeGreaterThanOrEqual(s.n);
  });
});
