/** 관문에서 진 까닭과, 싸우는 동안 기다려야 하는 때를 짧은 글로 */
import { GATES, LAST_FALLS, type GateKind } from './gate';
import { CAMPS } from './map';
import type { ArenaState } from './rules';

/** 본진이 무너짐 · 적이 먼저 채움(마지막 결전은 우리가 너무 쓰러짐) · 시간이 다 됨 · 포기함 */
export type Why = 'core' | 'them' | 'time' | 'quit';
export function whyOf(a: ArenaState): Why | null {
  const g = a.gate; if (!g || a.winner !== 'enemy') return null;
  if (a.cores.player.hp <= 0) return 'core';
  if (g.kind === 'last' ? g.them >= LAST_FALLS : g.need > 0 && g.them >= g.need) return 'them';
  return a.b.time >= g.limit ? 'time' : 'quit';
}

/** us·them: 우리와 적이 채운 만큼. 예전에 저장한 도전에는 까닭이 없어 빈 글을 준다 */
export function whyText(kind: GateKind, why: Why | null | undefined, us: number, them: number): string {
  const need = GATES[kind].need;
  if (why === 'core') return '우리 본진이 무너졌습니다.';
  if (why === 'quit') return '관문을 포기했습니다.';
  if (why === 'them') switch (kind) {
    case 'hunt': return `적이 먼저 ${need}번 쓰러뜨렸습니다. 우리 편은 ${us}번이었습니다.`;
    case 'giant': return `적이 대턱 거수를 먼저 ${need}마리 잡았습니다. 우리 편은 ${us}마리였습니다.`;
    case 'zone': return `적이 먼저 ${need}초를 채웠습니다. 우리 편은 ${us}초였습니다.`;
    case 'last': return `우리 편이 모두 합쳐 ${LAST_FALLS}번 쓰러졌습니다. 쓰러뜨린 적은 ${need}명 가운데 ${us}명입니다.`;
    default: return '';
  }
  if (why === 'time') switch (kind) {
    case 'hunt': return `시간이 다 되었습니다. 우리 편은 ${us}번, 적은 ${them}번 쓰러뜨렸습니다.`;
    case 'siege': return `시간이 다 되었습니다. 무너뜨린 포탑은 ${need}개 가운데 ${us}개입니다.`;
    case 'giant': return `시간이 다 되었습니다. 잡은 대턱 거수는 ${need}마리 가운데 ${us}마리입니다.`;
    case 'zone': return `시간이 다 되었습니다. 우리 편은 ${us}초, 적은 ${them}초 차지했습니다.`;
    case 'chief': return `시간이 다 되었습니다. 적장은 ${need}번 가운데 ${us}번 쓰러뜨렸습니다.`;
    case 'last': return `시간이 다 되었습니다. 쓰러뜨린 적은 ${need}명 가운데 ${us}명입니다.`;
    default: return '';
  }
  return '';
}

/** 이길 조건을 얼마나 채웠나. them 은 적도 함께 채우는 관문에만 있다 */
export function gateTally(a: ArenaState): { name: string; us: string; them: string | null } {
  const g = a.gate!, us = `${Math.floor(g.us)} / ${g.need}`, them = `${Math.floor(g.them)} / ${g.kind === 'last' ? LAST_FALLS : g.need}`, c = a.cores.player;
  switch (g.kind) {
    case 'hunt': return { name: '쓰러뜨린 횟수', us, them };
    case 'giant': return { name: '잡은 거수', us, them };
    case 'zone': return { name: '차지한 시간(초)', us, them };
    case 'last': return { name: '쓰러진 적과 아군', us, them };
    case 'chief': return { name: '적장을 쓰러뜨린 횟수', us, them: null };
    case 'siege': return { name: '무너뜨린 포탑', us, them: null };
    case 'hold': return { name: '우리 본진', us: `${Math.ceil(c.hp / c.stats.maxHp * 100)}%`, them: null };
  }
}

/** 거수 사냥: 거수가 나와 있나, 아니면 언제 나오나 */
export function giantWord(a: ArenaState): string {
  const i = CAMPS.findIndex((c) => c.kind === 'giant'), c = a.camps[i]; if (!c) return '';
  return c.left > 0 ? '대턱 거수가 나와 있습니다' : `대턱 거수가 ${Math.max(1, Math.ceil(c.at - a.b.time))}초 뒤에 나옵니다`;
}
