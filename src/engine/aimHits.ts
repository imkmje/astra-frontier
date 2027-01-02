/**
 * 겨누는 동안 원(줄·부채꼴) 안에 든 상대를 센다 (5.160).
 * 공격 스킬은 적을, 회복·강화 스킬은 내 병력을 센다. 부르는 스킬처럼 셀 상대가 없는 것은 undefined.
 * 화면 표시만을 위한 것이라 전투 상태를 바꾸지 않는다.
 */
import type { BattleState, Effect, SkillTargeting, UltSpecial, UnitState, Vec2 } from './types';

const FOE = new Set<Effect['kind']>(['damageArea', 'bombardment', 'beam', 'zone', 'freeze', 'shove', 'mark', 'fear', 'tremor', 'cone', 'evidence', 'crescendo', 'hush', 'chop', 'treeFall',
  'maskToss', 'lasso', 'podDrop', 'sneeze', 'icicleFall', 'rubbing', 'waterFall', 'shallows', 'brimming', 'presentArms', 'relief', 'blindLight', 'coolant', 'shoutOut', 'stillness', 'underline', 'boulder', 'notate', 'stomp', 'furrow', 'boltCall', 'javelin', 'boltStep', 'harpoonRain', 'twister', 'whiteNight', 'staffFall', 'volleyFire', 'gravPress', 'gravPull', 'noonFlare', 'whisper', 'skyFall', 'diceThrow', 'wager',
  'starHammer', 'snowDrift', 'sendBack', 'daze', 'banish', 'web', 'strip', 'glare', 'ruSnare']);
const ALLY = new Set<Effect['kind']>(['heal', 'giveBack', 'buff', 'ward', 'equalize', 'quench', 'tailwind', 'hotKettle', 'spring', 'leadLight', 'drillOrder', 'fieldKit', 'gravLight', 'awning', 'sweetRest',
  'warmSteam', 'layerSwap', 'refuge', 'shedArea']);
const FOE_ULT = new Set<UltSpecial['kind']>(['stasis', 'bloodTrail', 'verdictReading', 'longNight', 'twelveNoons', 'threeFalls', 'wokenPeak', 'lowSky', 'stormFront', 'gateWalk', 'replySky', 'meteorDive', 'maelstrom', 'rift']);

export type AimSide = 'foe' | 'ally';

/** 이 스킬이 겨누는 쪽. 하나만 골라 맞히는 스킬과 부르기만 하는 스킬은 세지 않는다 */
export function aimSide(sk: { targeting: SkillTargeting; effects: readonly Effect[]; special?: UltSpecial }): AimSide | undefined {
  if (sk.targeting.type === 'global' || (sk.targeting.type === 'point' && sk.targeting.fixed)) return undefined;
  if (sk.effects.some((e) => e.kind === 'harpoon' || e.kind === 'longShot' || (e.kind === 'mark' && e.single && sk.effects.length === 1))) return undefined;
  if (sk.effects.some((e) => FOE.has(e.kind)) || (sk.special && FOE_ULT.has(sk.special.kind))) return 'foe';
  return sk.effects.some((e) => ALLY.has(e.kind)) ? 'ally' : undefined;
}

/** 조준 모양 안에 (몸이 조금이라도) 드는가 */
export function insideAim(t: SkillTargeting, at: Vec2, dir: number, p: Vec2, r: number): boolean {
  const dx = p.x - at.x, dy = p.y - at.y, d = Math.hypot(dx, dy);
  if (t.type === 'point') return d <= t.previewRadius + r;
  if (t.type !== 'line') return false;
  const along = dx * Math.cos(dir) + dy * Math.sin(dir), off = Math.abs(dy * Math.cos(dir) - dx * Math.sin(dir));
  if (t.arc) {
    if (d > t.length + r) return false;
    return d <= r || Math.abs(Math.atan2(off, along)) <= (t.arc * Math.PI) / 180 + Math.asin(Math.min(1, r / d));
  }
  const over = Math.max(0, -along, along - t.length);
  return Math.hypot(over, off) <= t.width / 2 + r;
}

/** 숨어 있는 적은 세지 않는다 (숫자로 자리를 들키지 않게) */
export const seen = (s: BattleState, u: UnitState) => !u.burrowed && !u.riftHeld
  && !((u.veiledUntil ?? 0) > s.time && !((u.exposedUntil ?? 0) > s.time));

export function aimHits(s: BattleState, aim: { pos: Vec2; dir: number; targeting: SkillTargeting }, side: AimSide): UnitState[] {
  return s.units.filter((u) => u.hp > 0 && (side === 'foe' ? u.side === 'enemy' && seen(s, u) : u.side === 'player' && u.controller !== 'defense')
    && insideAim(aim.targeting, aim.pos, aim.dir, u.pos, u.radius));
}
