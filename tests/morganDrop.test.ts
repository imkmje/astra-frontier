/** 5.149.2 모르간 「자동 포탑 투하」: 처음엔 3기, 4레벨부터 4기 */
import { expect, it } from 'vitest';
import { castSkill } from '../src/engine/simulation';
import { runBot, startBot } from './bot';

it.each([[1, 3], [4, 4], [20, 4]])('%i레벨이면 포탑 %i기가 떨어진다', (level, n) => {
  const { s, ctx } = startBot({ missionId: 'cartPush', main: 'morgan', deputy: 'dp_hana', level, seed: 3 });
  s.auto.skillSet = [];
  const i = s.skills.findIndex((k) => k.skillId === 'mrg_dropTurrets');
  s.skills[i].cooldownLeft = 0; s.resources.ether = 20;
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')!.pos;
  expect(castSkill(s, ctx, i, { x: base.x + 150, y: base.y }).ok).toBe(true);
  runBot(s, ctx, 2);
  expect(s.units.filter((u) => u.defId === 'mrg_autoTurret' && u.hp > 0).length).toBe(n);
});
