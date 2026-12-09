import { missions } from '../src/data/registry';
import { spawnUnit } from '../src/engine/spawn';
import { startBot } from './bot';
/** 성능 측정용 큰 전투: 가운데에서 n/2 대 n/2 */
export function bigBattle(n: number) {
  const r = startBot({ missionId: missions[0].id, main: 'ironclad', deputy: 'dp_hana', level: 5 });
  r.s.auto.produceSet = []; r.s.auto.skillSet = [];
  const { s } = r;
  const W = r.ctx.mission.map.width, H = r.ctx.mission.map.height;
  const cx = W / 2, cy = H / 2;
  const mine = s.buildable;
  const foes = ['en_mite', 'en_spitter', 'en_carapace', 'en_infantry'];
  for (let i = 0; i < n / 2; i++) {
    spawnUnit(s, mine[i % mine.length], 'player', 'player', { x: cx - 200 - (i % 10) * 18, y: cy - 200 + Math.floor(i / 10) * 18 }, { type: 'attackMove', pos: { x: cx + 300, y: cy } });
    spawnUnit(s, foes[i % foes.length], 'enemy', 'enemyAI', { x: cx + 200 + (i % 10) * 18, y: cy - 200 + Math.floor(i / 10) * 18 }, { type: 'attackMove', pos: { x: cx - 300, y: cy } });
  }
  return r;
}
