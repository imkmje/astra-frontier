/**
 * 5.99 강화 스킬을 받은 병력 표시 (그림만). 읽는 값: units[].buffs 의 from(건 스킬)·until.
 *
 *  · 걸리는 순간 : 발밑으로 고리가 모여들고 빛기둥이 솟는다 (0.6초)
 *  · 걸린 동안   : 그 스킬 색의 가는 고리와 천천히 오르는 불티. 끝나기 0.6초 전부터 옅어진다
 *  · 적에게 찍힌 표식(더 아프게 맞음)은 고리가 숨 쉬듯 조이고 네 점이 둘레를 돈다
 *  · 여러 강화가 겹치면 가장 나중 것 하나만 그린다 (발밑이 어지럽지 않게)
 */
import * as THREE from 'three';
import type { BattleState, UnitState } from '../../engine/types';
import { skillById } from '../../data/registry';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Sprites, disposeTex, softDot } from './kitB';
import { thinRing } from './fKit';

const MAX = 80, IN = 0.6, OUT = 0.6;
const colors = new Map<string, THREE.Color | null>();
/** 스킬 색. 너무 어두운 색은 어두운 땅에서도 보이게 밝힌다 */
function colorFor(id: string): THREE.Color | null {
  let c = colors.get(id);
  if (c === undefined) {
    const hex = skillById.get(id)?.fx?.color;
    c = hex ? new THREE.Color(hex) : null;
    if (c) { const m = Math.max(c.r, c.g, c.b); if (m < 0.8) c.multiplyScalar(0.8 / Math.max(0.05, m)); }
    colors.set(id, c);
  }
  return c;
}

/** 지금 걸려 있는 강화 스킬 가운데 가장 나중에 걸린 것 */
export function shownBuff(u: Pick<UnitState, 'buffs' | 'hp'>, now: number): { from: string; until: number } | null {
  if (u.hp <= 0) return null;
  for (let i = u.buffs.length - 1; i >= 0; i--) { const b = u.buffs[i]; if (b.from && b.until > now) return { from: b.from, until: b.until }; }
  return null;
}

export function makeBuffVfx(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const dot = softDot(), ringTex = thinRing(0.07);
  const rings = new Sprites(MAX * 2, ringTex, true, true, 5), glows = new Sprites(MAX * 5, dot, false, true, 8);
  group.add(rings.mesh, glows.mesh);
  /** 언제부터 걸려 있었나 (uid → 스킬·끝·처음 본 때) */
  const seen = new Map<number, { from: string; until: number; at: number }>();
  let last = -1;
  return {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time; if (t < last) seen.clear(); last = t;
      let n = 0;
      rings.begin(ctx.camera); glows.begin(ctx.camera);
      for (const u of state.units) {
        const b = u.buffs.length ? shownBuff(u, t) : null, col = b && colorFor(b.from);
        if (!b || !col) { if (seen.size) seen.delete(u.uid); continue; }
        if (n >= MAX) break;
        n++;
        let k = seen.get(u.uid);
        if (!k || k.from !== b.from || b.until > k.until + 0.05) { k = { from: b.from, until: b.until, at: t }; seen.set(u.uid, k); }
        const age = t - k.at, inn = Math.min(1, age / IN), hold = Math.min(1, (b.until - t) / OUT);
        const x = u.pos.x * S, z = u.pos.y * S, g = ctx.ground(x, z), D = Math.max(2.2, u.radius * S * 4), H = Math.max(1.6, u.radius * S * 2.4);
        rings.add(x, g + 0.2, z, D, col, 0.6 * inn * hold, t * 0.7);
        if (inn < 1) {
          const e = 1 - (1 - inn) ** 2;
          rings.add(x, g + 0.24, z, D * (2.3 - 1.3 * e), col, 1.1 * (1 - inn * 0.5));
          glows.add(x, g + H * (0.4 + 0.8 * e), z, D * 0.7, col, 0.5 * (1 - inn), 0, 2.6);
        }
        if (u.side === 'enemy') {
          rings.add(x, g + 0.22, z, D * (0.78 + 0.08 * Math.sin(t * 6)), col, 0.7 * inn * hold, -t);
          for (let i = 0; i < 4; i++) { const an = t * 1.6 + i * Math.PI / 2; glows.add(x + Math.cos(an) * D * 0.48, g + 0.4, z + Math.sin(an) * D * 0.48, 0.9, col, inn * hold); }
          continue;
        }
        for (let i = 0; i < 3; i++) {
          const q = (t * 0.55 + i / 3 + u.uid * 0.37) % 1, an = u.uid * 2.4 + i * 2.1 + t * 0.9;
          glows.add(x + Math.cos(an) * D * 0.42, g + 0.3 + q * H, z + Math.sin(an) * D * 0.42, 0.5, col, Math.sin(q * Math.PI) * 0.9 * hold * inn);
        }
      }
      if (seen.size > MAX * 2) { const live = new Set(state.units.map((u) => u.uid)); for (const id of seen.keys()) if (!live.has(id)) seen.delete(id); }
      rings.end(); glows.end();
      group.visible = n > 0;
    },
    dispose(): void { rings.dispose(); glows.dispose(); disposeTex(dot, ringTex); },
  };
}
