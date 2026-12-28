/**
 * 5.125 전투 되짚기: 진 전투가 끝난 순간의 상태를 보고, 바꿔 볼 만한 점을 몇 가지 짚어 준다.
 * 상태에서 바로 확인되는 사실만 말한다 (짐작으로 원인을 지어내지 않는다). 상태는 바꾸지 않는다.
 */
import { heldBy, raceFlags } from './race';
import { haulName } from './sideOps';
import type { BattleCtx } from './combat';
import { etherDry } from './etherAdvice';
import { availableUpgrades } from './objectives';
import { armyCap, armyCount } from './simulation';
import { josa } from './josa';
import type { BattleState } from './types';

export interface BattleNote { id: 'away' | 'crates' | 'alloy' | 'ult' | 'skills' | 'nodes' | 'outnumbered' | 'flags' | 'cart' | 'torch' | 'ether' | 'upgrade'; fact: string; tip: string }

/** 기지에서 이보다 멀면 바로 도우러 올 수 없다고 본다 */
const FAR = 900;
export const MAX_NOTES = 3;

export function battleNotes(s: BattleState, ctx: BattleCtx): BattleNote[] {
  if (s.outcome !== 'defeat') return [];
  const out: BattleNote[] = [];
  const pts = ctx.mission.map.points;
  const base = pts.find((p) => p.kind === 'playerBase');
  const mine = s.units.filter((u) => u.controller === 'player' && u.hp > 0 && u.stats.moveSpeed > 0);
  const foes = s.units.filter((u) => u.side === 'enemy' && u.hp > 0).length;

  if (base && s.points[base.id]?.hp === 0 && mine.length >= 4) {
    const far = mine.filter((u) => Math.hypot(u.pos.x - base.pos.x, u.pos.y - base.pos.y) > FAR).length;
    if (far >= mine.length * 0.6) out.push({
      id: 'away', fact: far === mine.length ? `본기지가 무너질 때 병력 ${mine.length}기가 모두 멀리 나가 있었습니다.` : `본기지가 무너질 때 병력 ${mine.length}기 가운데 ${far}기가 멀리 나가 있었습니다.`,
      tip: '기지 경보가 뜨면 [전군 방어]나 [일부만 방어]를 눌러 병력을 불러들이세요.',
    });
  }
  const goal = ctx.mission.objectives[s.objectiveIndex], missed = Math.round((s.haulLost ?? 0) + (s.crates ?? []).reduce((t, c) => t + c.amount, 0));
  if (goal?.type === 'haul' && missed >= 200) out.push({
    id: 'crates', fact: `떨어진 ${haulName(ctx)} ${josa(missed.toLocaleString('ko-KR'), '을/를')} 줍지 못했습니다.`,
    tip: '떨어진 것은 40초 뒤에 사라집니다. 병력 몇 기를 따로 떼어 주우러 보내세요.',
  });
  if (ctx.mission.race && s.race && s.race.theirs >= ctx.mission.race.goal) out.push({
    id: 'flags', fact: `끝났을 때 깃발 ${raceFlags(ctx).length}개 가운데 ${heldBy(s, ctx, 'player')}개를 가지고 있었습니다.`,
    tip: '두 곳만 꾸준히 지켜도 점수에서 앞섭니다. 지킬 병력과 빼앗을 병력을 나눠 보세요.',
  });
  if (ctx.mission.torch && s.torch && s.torch.until <= s.time) out.push({
    id: 'torch', fact: `봉화 ${ctx.mission.torch.need}곳 가운데 ${s.torch.lit}곳을 켜고 시간이 다 됐습니다.`,
    tip: '목표 창에 그다음 봉화가 미리 나옵니다. 병력 몇 기를 먼저 보내 두면 걷는 시간이 줄어듭니다.',
  });
  if (ctx.mission.push && s.push && s.push.t <= 0) out.push({
    id: 'cart', fact: `끝났을 때 수레 곁의 힘은 우리 ${s.push.mine}, 상대 ${s.push.theirs}였습니다.`,
    tip: '수레는 곁에 선 병력이 많은 쪽으로 구릅니다. 싸우러 흩어진 병력을 수레 둘레의 원 안으로 불러 모으세요.',
  });
  const left = Math.floor(s.resources.alloy);
  const eth = pts.filter((p) => p.kind === 'etherNode');
  if (left >= 500 && s.time >= 60 && eth.length && etherDry(s, ctx)) out.push({
    id: 'ether', fact: `자재는 ${josa(left.toLocaleString('ko-KR'), '이/가')} 남았는데 에테르가 떨어져 상위 병력을 만들지 못했습니다.`,
    tip: `에테르 거점 ${eth.length}곳을 하나도 차지하지 않은 상태였습니다. 가까운 곳부터 차지해 두세요.`,
  });
  // 5.181 업그레이드를 한 단계도 하지 않은 채 자재가 남았다
  else if (left >= 500 && s.time >= 120 && !s.auto.upgrade && !s.upgradeResearch && !Object.values(s.battleUpgrades).some((n) => n > 0) && availableUpgrades(s).length) out.push({
    id: 'upgrade', fact: `자재 ${josa(left.toLocaleString('ko-KR'), '이/가')} 남았는데 전투 업그레이드를 한 번도 하지 않았습니다.`,
    tip: '[업그레이드] 창의 [자동]을 켜 두면 남는 자재로 알아서 병력을 강화합니다. 한 번 켜 두면 다음 전투에도 이어집니다.',
  });
  else if (left >= 500 && s.time >= 60) {
    const full = armyCount(s) >= armyCap(s) - 1;
    out.push({
      id: 'alloy', fact: `자재 ${josa(left.toLocaleString('ko-KR'), '을/를')} 쓰지 않고 남겼습니다.`,
      tip: full ? '병력이 가득 찼을 때는 업그레이드나 방어 시설에 쓰면 좋습니다.'
        : s.auto.produceSet.length ? '자동 생산만으로는 다 쓰지 못합니다. 남는 자재는 업그레이드나 방어 시설에 쓰세요.' : '[자동]을 켜 두면 자재가 모이는 대로 병력을 생산합니다.',
    });
  }
  const ult = s.ult?.player;
  if (ult && ult.uses === 0 && ult.charge >= 1) out.push({
    id: 'ult', fact: '궁극기가 가득 찼는데 한 번도 쓰지 않았습니다.', tip: '큰 공세가 몰려올 때 아껴 두지 말고 쓰세요.',
  });
  const uses = s.skillUses ?? 0;
  if (s.skills.length && s.time >= 120 && uses < s.time / 60) out.push({
    id: 'skills', fact: uses ? `스킬을 ${Math.floor(s.time / 60)}분 동안 ${uses}번만 썼습니다.` : '스킬을 한 번도 쓰지 않았습니다.',
    tip: s.auto.skillSet.length ? '자동은 알맞은 적이 있을 때만 씁니다. 큰 공세 앞에서는 직접 눌러 쓰세요.' : '스킬 옆의 자동 단추를 켜면 알맞은 때에 알아서 씁니다.',
  });
  const nodes = pts.filter((p) => p.kind === 'alloyNode');
  const held = nodes.filter((p) => s.points[p.id]?.owner === 'player').length;
  if (nodes.length >= 2 && s.time >= 120 && held < nodes.length / 2) out.push({
    id: 'nodes', fact: held ? `자재 광맥 ${nodes.length}곳 가운데 ${held}곳만 차지하고 있었습니다.` : `자재 광맥 ${nodes.length}곳을 하나도 차지하지 못했습니다.`,
    tip: '초반에 가까운 광맥부터 차지하면 병력을 더 빨리 모을 수 있습니다.',
  });
  if (!out.length && foes >= 10 && foes > armyCount(s) * 2) out.push({
    id: 'outnumbered', fact: `마지막에 내 병력은 ${armyCount(s)}기, 적은 ${foes}기였습니다.`,
    tip: '성장 화면에서 연구를 더 올리거나, 부관을 바꾸거나, 난이도를 낮춰 보세요.',
  });
  return out.slice(0, MAX_NOTES);
}
