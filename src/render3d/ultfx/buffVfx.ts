/**
 * 5.99 강화 스킬을 받은 병력 표시 (그림만). 읽는 값: units[].buffs 의 from(건 스킬)·until.
 *
 *  · 걸리는 순간 : 발밑으로 고리가 모여들고 빛기둥이 솟는다 (0.6초)
 *  · 걸린 동안   : 그 스킬 색의 가는 고리와 천천히 오르는 불티. 끝나기 0.6초 전부터 옅어진다
 *  · 적에게 찍힌 표식(더 아프게 맞음)은 고리가 숨 쉬듯 조이고 네 점이 둘레를 돈다
 *  · 5.111 걸리는 순간 그림자 지는 표식이 솟는다: 공격 = 칼날, 빠르기 = 겹화살표, 버티기 = 육각 판(걸린 동안 작게 돈다), 적의 약화 = 아래로 꽂히는 화살표
 *  · 여러 강화가 겹치면 가장 나중 것 하나만 그린다 (발밑이 어지럽지 않게)
 */
import * as THREE from 'three';
import type { BattleState, UnitState } from '../../engine/types';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { skillById } from '../../data/roster';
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

/** 5.172 강화 묶음이 아니라 제 규칙으로 걸리는 스킬: 붙는 이름 → 스킬 (전에는 써도 병력에 아무 표시가 없었다) */
const KEYED: Record<string, string> = { slSpur: 'sl_spur', slCocoon: 'sl_cocoonWrap' };
const KEYED_KIND: Record<string, Kind> = { sl_spur: 'fast', sl_cocoonWrap: 'hard' };

/** 어떤 강화인가: 스킬의 첫 강화 수치로 가른다 */
type Kind = 'atk' | 'fast' | 'hard';
const kinds = new Map<string, Kind>();
export function buffKind(id: string): Kind {
  let k = kinds.get(id) ?? KEYED_KIND[id];
  if (!k) {
    const st = (skillById.get(id)?.effects ?? []).flatMap((e) => (e.kind === 'buff' || e.kind === 'zone' ? (e as { modifiers?: Array<{ stat: string }> }).modifiers ?? [] : [])).map((m) => m.stat);
    k = st.length === 0 || st[0] === 'attackDamage' ? 'atk' : /[cC]ooldown|[sS]peed|range/i.test(st[0]) ? 'fast' : 'hard';
    kinds.set(id, k);
  }
  return k;
}
const extrude = (pts: Array<[number, number]>, d: number): THREE.BufferGeometry => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: d, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }).translate(0, 0, -d / 2);
/** 겹화살표 (위로, 너비 1) */
const chevGeo = (): THREE.BufferGeometry => mergeGeometries([0, 0.42].map((y) => extrude([[-0.5, y - 0.3], [0, y + 0.08], [0.5, y - 0.3], [0.5, y - 0.04], [0, y + 0.36], [-0.5, y - 0.04]], 0.1)), false)!;
/** 칼날 (위로, 길이 1.5) */
const bladeGeo = (): THREE.BufferGeometry => mergeGeometries([extrude([[-0.13, -0.3], [0.13, -0.3], [0.13, 0.6], [0, 0.9], [-0.13, 0.6]], 0.05), extrude([[-0.34, -0.42], [0.34, -0.42], [0.34, -0.3], [-0.34, -0.3]], 0.1), extrude([[-0.05, -0.68], [0.05, -0.68], [0.05, -0.42], [-0.05, -0.42]], 0.07)], false)!;
/** 육각 판 (너비 1) */
const plateGeo = (): THREE.BufferGeometry => extrude([0, 1, 2, 3, 4, 5].map((i) => [Math.cos(i / 6 * Math.PI * 2 + Math.PI / 6) * 0.5, Math.sin(i / 6 * Math.PI * 2 + Math.PI / 6) * 0.58] as [number, number]), 0.07);

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _h = { h: 0, s: 0, l: 0 };
class Marks {
  readonly mesh: THREE.InstancedMesh; private n = 0;
  constructor(geo: THREE.BufferGeometry, private readonly max: number) {
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.1, side: THREE.DoubleSide }), max);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
    this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.mesh.count = 0;
  }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, s: number, ry: number, rx: number, col: THREE.Color): void {
    if (this.n >= this.max || s < 0.03) return;
    this.mesh.setMatrixAt(this.n, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, 0, 'YXZ')), _s.setScalar(s)));
    this.mesh.setColorAt(this.n++, col);
  }
  end(): void { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true; } }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}

/** 지금 걸려 있는 강화 스킬 가운데 가장 나중에 걸린 것 */
export function shownBuff(u: Pick<UnitState, 'buffs' | 'hp'>, now: number): { from: string; until: number } | null {
  if (u.hp <= 0) return null;
  for (let i = u.buffs.length - 1; i >= 0; i--) { const b = u.buffs[i], from = b.from ?? (b.key ? KEYED[b.key] : undefined); if (from && b.until > now) return { from, until: b.until }; }
  return null;
}

export function makeBuffVfx(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const dot = softDot(), ringTex = thinRing(0.07);
  const rings = new Sprites(MAX * 3, ringTex, true, false, 5), glows = new Sprites(MAX * 5, dot, false, true, 8);
  const chev = new Marks(chevGeo(), MAX * 3), blade = new Marks(bladeGeo(), MAX * 3), plate = new Marks(plateGeo(), MAX * 3), marks = [chev, blade, plate];
  group.add(rings.mesh, glows.mesh, ...marks.map((m) => m.mesh));
  /** 언제부터 걸려 있었나 (uid → 스킬·끝·처음 본 때) */
  const seen = new Map<number, { from: string; until: number; at: number }>();
  let last = -1;
  /** 5.172 지금 막 걸린 병력 수 (앞 그림 기준). 많을수록 모여드는 고리를 작고 옅게 → 부대 전체에 걸어도 고리끼리 뒤엉키지 않는다 */
  let fresh = 0;
  return {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time; if (t < last) seen.clear(); last = t;
      let n = 0, now = 0;
      const crowd = Math.max(0, Math.min(1, (fresh - 3) / 7));
      rings.begin(ctx.camera); glows.begin(ctx.camera); for (const m of marks) m.begin();
      const face = Math.atan2(ctx.camera.matrixWorld.elements[8], ctx.camera.matrixWorld.elements[10]); // 카메라 쪽으로 돌린 각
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
          now++;
          const e = 1 - (1 - inn) ** 2;
          rings.add(x, g + 0.24, z, D * (1 + (1.3 - 0.95 * crowd) * (1 - e)), col, 1.1 * (1 - inn * 0.5) * (1 - 0.45 * crowd));
          glows.add(x, g + H * (0.4 + 0.8 * e), z, D * 0.7, col, 0.5 * (1 - inn), 0, 2.6);
        }
        const foe = u.side === 'enemy', kind = foe ? 'fast' : buffKind(b.from), pop = age / 1.15, top = Math.max(H, ctx.topOf(u)), ms = Math.min(2.6, 1.05 + u.radius * S * 0.45);
        col.getHSL(_h); _c.setHSL(_h.h, Math.min(1, _h.s * 1.25), Math.min(0.5, _h.l)); // 흰 땅에서 뜨지 않게 진하게
        if (kind === 'hard') {
          // 판 셋이 크게 나타나 몸에 붙듯 조여든 뒤, 걸린 동안 작게 돈다
          const e = 1 - (1 - Math.min(1, pop)) ** 3, sz = ms * (1.15 - 0.5 * e) * Math.min(1, pop * 5) * hold, rr = D * (0.85 - 0.3 * e);
          for (let i = 0; i < 3; i++) { const an = i / 3 * Math.PI * 2 + t * 1.1 + u.uid; plate.put(x + Math.sin(an) * rr, g + top * 0.5, z + Math.cos(an) * rr, sz, an, -0.12, _c); }
        } else if (pop < 1) {
          const sz = ms * Math.min(1, pop * 6) * Math.min(1, (1 - pop) * 4), e = 1 - (1 - pop) ** 2;
          if (foe) chev.put(x, g + top * (1.55 - 0.45 * e), z, sz * 1.1, face, Math.PI, _c);
          else if (kind === 'fast') for (let i = 0; i < 2; i++) chev.put(x + (i ? 0.62 : -0.62) * D * 0.55 * Math.cos(face), g + 0.4 + top * (0.95 * e + i * 0.12), z - (i ? 0.62 : -0.62) * D * 0.55 * Math.sin(face), sz, face, 0, _c);
          else blade.put(x, g + top * (0.7 + 0.6 * e), z, sz * 1.2, face + (1 - e) * 5, 0, _c);
        }
        if (foe) {
          rings.add(x, g + 0.22, z, D * (0.78 + 0.08 * Math.sin(t * 6)), col, 0.7 * inn * hold, -t);
          for (let i = 0; i < 4; i++) { const an = t * 1.6 + i * Math.PI / 2; glows.add(x + Math.cos(an) * D * 0.48, g + 0.4, z + Math.sin(an) * D * 0.48, 0.9, col, inn * hold); }
          continue;
        }
        for (let i = 0; i < 3; i++) {
          const q = (t * 0.55 + i / 3 + u.uid * 0.37) % 1, an = u.uid * 2.4 + i * 2.1 + t * 0.9;
          glows.add(x + Math.cos(an) * D * 0.42, g + 0.3 + q * H, z + Math.sin(an) * D * 0.42, 0.5, col, Math.sin(q * Math.PI) * 0.9 * hold * inn);
        }
      }
      fresh = now;
      if (seen.size > MAX * 2) { const live = new Set(state.units.map((u) => u.uid)); for (const id of seen.keys()) if (!live.has(id)) seen.delete(id); }
      rings.end(); glows.end(); for (const m of marks) m.end();
      group.visible = n > 0;
    },
    dispose(): void { rings.dispose(); glows.dispose(); for (const m of marks) m.dispose(); disposeTex(dot, ringTex); },
  };
}
