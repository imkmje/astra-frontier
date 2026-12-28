/**
 * 4.81 점령형 중립 시설. 맵 가운데나 옆 갈림길에 놓이고, 병력을 세워 두면 점령된다 (광맥과 같은 점령 규칙).
 * 가진 쪽(아군이든 적이든)이 혜택을 받으므로 빼앗기지 않게 지켜야 한다.
 *  - 고대 에테르 추출기: 가진 쪽 전 병력 공격력 +8%, 아군이 가지면 에테르 +1.2/초
 *  - 자동 포탑 제어소: 시설 자체가 포탑이 되어 둘레의 상대를 쏜다 (지점 방어포 규칙)
 *  - 궤도 레이더: 30초마다 상대가 가장 많이 모인 곳에 궤도 포격 4발
 */
import { unitById } from '../data/roster';
import { startEffect } from './effects';
import { emit } from './fx';
import { josa } from './josa';
import { radio } from './radio';
import { refreshUnitStats } from './stats';
import type { BattleCtx } from './combat';
import type { BattleState, MapPointDef, RelicKind, Side, StatModifier, Vec2 } from './types';

export interface RelicSpec { name: string; short: string; color: string; desc: string }
export const RELICS: Record<RelicKind, RelicSpec> = {
  extractor: { name: '고대 에테르 추출기', short: '추출기', color: '#b48cff',
    desc: '가진 쪽 모든 병력의 공격력 +8%. 아군이 가지면 에테르가 초당 1.2 더 들어옵니다.' },
  turretControl: { name: '자동 포탑 제어소', short: '포탑 제어소', color: '#7fd8ff',
    desc: '시설이 포탑이 되어 둘레(300)의 상대를 0.6초마다 쏩니다(한 발 30).' },
  radar: { name: '궤도 레이더', short: '레이더', color: '#ffd36b',
    desc: '30초마다 상대가 가장 많이 모인 곳에 궤도 포격 4발(한 발 둘레 70, 피해 80)을 떨어뜨립니다.' },
  mirror: { name: '거울탑', short: '거울탑', color: '#ffe6a0',
    desc: '이어진 거울탑 둘을 한쪽이 모두 가지면 사이에 빛길이 놓입니다. 빛길 위에서 가진 쪽 병력은 초당 체력 2%를 회복하고, 상대는 30% 느려집니다(보스 제외).' },
  bridgeControl: { name: '다리 장치', short: '다리 장치', color: '#8fe0c8',
    desc: '아군이 차지하면 끊긴 다리가 이어집니다. 적이 빼앗으면 3초 뒤 다시 끊깁니다.' },
  record: { name: '기록석', short: '기록석', color: '#9fc4ff',
    desc: '선주의 기록을 담은 돌. 처음 차지하면 선주의 메아리가 우리 편으로 나옵니다.' },
  handhold: { name: '붙드는 자리', short: '붙드는 자리', color: '#ffd9a0',
    desc: '문을 함께 붙드는 자리입니다. 많이 지킬수록 문이 버티는 힘이 차고, 모자라면 빠집니다.' },
  hearth: { name: '화톳불 자리', short: '화톳불', color: '#ffb35a',
    desc: '차지하면 해의 불씨를 옮겨 붙여 둘레를 덥힙니다. 온기 안에서는 내 병력이 회복하고 적의 장갑이 낮아집니다.' },
  flag: { name: '깃발', short: '깃발', color: '#f2f2f2',
    desc: '차지하고 있는 동안 초당 1점씩 점수가 오릅니다. 막판에는 두 배입니다.' },
};

export const RELIC_BUFF_KEY = 'relicExtractor';
const EXTRACTOR_MODS: StatModifier[] = [{ stat: 'attackDamage', op: 'mul', value: 0.08 }];
export const EXTRACTOR_ETHER = 1.2;
export const RADAR_EVERY = 30;
export const RELIC_TURRET = { damage: 30, cooldown: 0.6, range: 300 };

const relicsOf = (ctx: BattleCtx) => ctx.mission.map.points.filter((p): p is MapPointDef & { relic: RelicKind } => p.kind === 'relic' && !!p.relic);

/** 아군이 가진 추출기의 에테르 (objectives.nodeEtherPerSecond 에 더한다) */
export function relicEtherPerSecond(s: BattleState, ctx: BattleCtx): number {
  let n = 0;
  for (const p of relicsOf(ctx)) if (p.relic === 'extractor' && s.points[p.id]?.owner === 'player') n += EXTRACTOR_ETHER;
  return n;
}

/** 상대가 가장 빽빽이 모인 자리 (둘레 160 안의 수) */
export function densest(s: BattleState, foeOf: Side): Vec2 | null {
  const foes = s.units.filter((u) => u.side !== foeOf && u.hp > 0 && u.stats.moveSpeed > 0);
  let best: Vec2 | null = null, bestN = 2;
  for (const a of foes) {
    let n = 0;
    for (const b of foes) if ((a.pos.x - b.pos.x) ** 2 + (a.pos.y - b.pos.y) ** 2 < 160 * 160) n += unitById.get(b.defId)?.tags.includes('boss') ? 3 : 1;
    if (n > bestN) { bestN = n; best = a.pos; }
  }
  return best ? { ...best } : null;
}

export function updateRelics(s: BattleState, ctx: BattleCtx): void {
  const list = relicsOf(ctx);
  if (!list.length) return;
  if (!s.relicOwner) {
    s.relicOwner = {};
    if (!list.every((p) => ['handhold', 'record', 'hearth', 'flag'].includes(p.relic))) radio(s, '작전 본부', `전장에 중립 시설이 있습니다: ${[...new Set(list.map((p) => RELICS[p.relic].name))].join(', ')}. 병력을 세워 점령하면 힘을 빌릴 수 있고, 적이 차지하면 적이 그 힘을 씁니다.`, 'info');
  }
  for (const p of list) {
    const owner = s.points[p.id]?.owner ?? null;
    const seen = (s.relicOwner ??= {});
    if ((seen[p.id] ?? null) !== owner) {
      const was = seen[p.id] ?? null;
      seen[p.id] = owner;
      if (ctx.mission.torch && p.relic === 'hearth') continue; // 봉화 이어달리기는 torch.ts 가 알린다
      const R = RELICS[p.relic];
      if (p.relic === 'flag') { // 짧게: 어느 깃발인지만
        const n = p.label ?? R.name;
        if (owner === 'player') radio(s, '관제', `${n}에 우리 깃발을 올렸습니다.`, 'good');
        else if (owner === 'enemy') radio(s, '관제', `${josa(n, '이/가')} 상대에게 넘어갔습니다.`, 'warn');
        continue;
      }
      if (owner === 'player') radio(s, R.name, `확보했습니다. ${R.desc}`, 'good');
      else if (owner === 'enemy') radio(s, R.name, p.relic === 'handhold' ? '적이 자리를 차지했습니다. 되찾아야 문의 무게를 다시 나눌 수 있습니다.' : p.relic === 'hearth' ? '화톳불이 꺼졌습니다. 되찾으면 다시 지필 수 있습니다.' : p.relic === 'record' ? '적이 기록석을 덮으려 합니다. 되찾으십시오.' : p.relic === 'bridgeControl' ? '적에게 넘어갔습니다. 되찾으면 다리를 다시 이을 수 있습니다.' : `적에게 넘어갔습니다. 이제 적이 이 시설의 힘을 씁니다. 되찾으십시오.`, 'warn');
      else if (was === 'player') radio(s, R.name, '빼앗기고 있습니다. 시설의 힘이 끊겼습니다.', 'warn');
    }
    if (!owner) continue;
    if (p.relic === 'extractor') {
      // 가진 쪽 병력에 1초짜리 버프를 계속 덧대 준다 → 빼앗기면 1초 안에 사라진다
      for (const u of s.units) {
        if (u.side !== owner || u.hp <= 0) continue;
        const b = u.buffs.find((x) => x.key === RELIC_BUFF_KEY);
        if (b) { b.until = s.time + 1; continue; }
        u.buffs.push({ key: RELIC_BUFF_KEY, until: s.time + 1, modifiers: EXTRACTOR_MODS });
        const def = unitById.get(u.defId);
        if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
      }
    } else if (p.relic === 'radar') {
      const next = (s.relicNext ??= {});
      if (next[p.id] === undefined) { next[p.id] = s.time + RADAR_EVERY * 0.5; continue; }
      if (s.time < next[p.id]) continue;
      const at = densest(s, owner);
      if (!at) { next[p.id] = s.time + 3; continue; }
      next[p.id] = s.time + RADAR_EVERY;
      startEffect(s, { kind: 'bombardment', shells: 4, interval: 0.3, spread: 80, shellRadius: 70, damagePerShell: 80 }, owner, at, 0, 1);
      emit(s, 'ring', p.pos, RELICS.radar.color, { life: 1, size: p.radius * 2.6 });
      if (owner === 'player') radio(s, '궤도 레이더', '표적 확인. 궤도 포격 내려갑니다.', 'good');
    }
  }
}
