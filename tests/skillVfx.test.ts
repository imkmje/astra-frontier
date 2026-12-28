/* 4.42: 스킬 입체 연출 — 효과가 생기면 연출이 붙고, 끝나면 정리된다. 헬리아 렌즈는 하늘에서 내려온다 */
import { describe, it, expect } from 'vitest';
import { createBattle, castSkill, step } from '../src/engine/simulation';
import { mstate } from '../src/engine/mechanics';
import { SkillVfx } from '../src/render3d/skillVfx';
import { missions, skillById } from '../src/data/registry';

const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
const battle = (cmd: string, commanderLevel = 1) => createBattle({
  mission, loadout: { mainCommanderId: cmd, deputyId: undefined } as never,
  theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel,
});
const flat = () => 0;

describe('스킬 입체 연출 (4.42)', () => {
  it('5.172 부채꼴 스킬(마르타 문짝 후려치기·테레스 뼈 산탄)도 연출이 붙고, 곧 정리된다', () => {
    for (const [cmd, id] of [['marta', 'mta_bash'], ['teres', 'tr_scatter']]) {
      const { state: s, ctx } = battle(cmd, 20);
      for (let i = 0; i < 30; i++) step(s, ctx);
      const slot = s.skills.findIndex((k) => k.skillId === id);
      s.resources.ether = 9999; s.skills[slot].cooldownLeft = 0;
      const vfx = new SkillVfx();
      const base = mission.map.points.find((p) => p.kind === 'playerBase')!.pos;
      expect(castSkill(s, ctx, slot, base, 0).ok).toBe(true);
      step(s, ctx); vfx.update(s, flat, () => null);
      const n = vfx.group.children.length;
      expect(n).toBeGreaterThan(0);
      for (let i = 0; i < 90; i++) { step(s, ctx); vfx.update(s, flat, () => null); }
      expect(vfx.group.children.length).toBeLessThan(n);
    }
  });
  it('스킬마다 연출이 붙었다가 효과가 끝나면 사라진다', () => {
    for (const cmd of ['helia', 'borea', 'logan']) {
      const { state: s, ctx } = battle(cmd);
      s.resources.ether = 9999;
      const vfx = new SkillVfx();
      const base = mission.map.points.find((p) => p.kind === 'playerBase')!.pos;
      s.skills.forEach((sl, i) => { sl.cooldownLeft = 0; castSkill(s, ctx, i, { x: base.x + 200 + i * 40, y: base.y }, 0); });
      expect(s.effects.length).toBeGreaterThan(0);
      vfx.update(s, flat, () => null);
      const drawn = s.effects.some((e) => ['damageArea', 'beam', 'zone', 'barrier'].includes(e.effect.kind));
      if (drawn) expect(vfx.group.children.length).toBeGreaterThan(0);
      for (let i = 0; i < 40 * 20; i++) { step(s, ctx); if (i % 4 === 0) vfx.update(s, flat, () => null); }
      expect(skillById.size).toBeGreaterThan(0);
      // 20초 뒤엔 짧은 효과들이 다 끝나 연출도 정리되어 있어야 한다
      const live = s.effects.filter((e) => !e.done).length;
      if (live === 0) expect(vfx.group.children.length).toBe(0);
    }
  });
  it('헬리아 렌즈는 하늘 높은 곳에서 작게 시작해 내려오며 커지고, 옮기면 옛 렌즈가 접힌다', () => {
    const { state: s } = battle('helia');
    const L = { x: 400, y: 400 };
    mstate(s, 'player').lens = L;
    const vfx = new SkillVfx();
    s.time = 0; vfx.update(s, flat, () => 200);
    expect(vfx.group.children.length).toBe(1);
    const lensRoot = vfx.group.children[0] as unknown as { children: { position: { y: number }; scale: { x: number } }[] };
    s.time = 0.1; vfx.update(s, flat, () => 200);
    const y0 = lensRoot.children[0].position.y, s0 = lensRoot.children[0].scale.x;
    for (let t = 0.2; t < 2; t += 0.1) { s.time = t; vfx.update(s, flat, () => 200); }
    expect(lensRoot.children[0].position.y).toBeLessThan(y0);
    expect(lensRoot.children[0].scale.x).toBeGreaterThan(s0);
    mstate(s, 'player').lens = { x: L.x + 300, y: L.y };
    s.time = 2.1; vfx.update(s, flat, () => 200);
    expect(vfx.group.children.length).toBe(2);   // 새 렌즈 + 접히는 옛 렌즈
    for (let t = 2.2; t < 3.5; t += 0.1) { s.time = t; vfx.update(s, flat, () => 200); }
    expect(vfx.group.children.length).toBe(1);
  });
});
