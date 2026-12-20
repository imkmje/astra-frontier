/**
 * 묶음 D(헬리아·보레아·벨로) 궁극기 연출이 함께 쓰는 작은 도구.
 *  · ZoneCasts : 엔진 effects 에서 그 사령관 궁극기의 zone(장판) 효과를 찾아 '한 번 쓴 궁극기' 단위로 따라간다.
 *                장판이 끝난 뒤에도 tail 초 동안 남겨 끝 연출(폭발·동결·식음)을 그릴 수 있게 한다.
 *                플레이어·AI 아군 궁극기 모두 effects 로 들어오므로 주인(owner)도 함께 적는다.
 *  · placeOnce : GroundDecal 은 땅 굴곡에 맞추느라 꼭짓점을 다시 계산한다 → 자리·크기·각이 바뀔 때만 다시 놓는다.
 * 엔진 상태는 읽기만 한다.
 */
import type { ActiveEffectState, BattleState, MechanicOwner } from '../../engine/types';
import { K } from '../skillVfx';
import type { GroundDecal } from './kitB';

export interface DCast {
  id: number;
  owner: MechanicOwner;
  /** 장면 좌표(m) */
  x: number; z: number;
  /** 장판 반지름(m) */
  R: number;
  /** 같은 궁극기의 끝 폭발 반지름(m, 없으면 0) */
  R2: number;
  dur: number;
  /** 전투 시간: 시작 · 장판이 끝난 때(살아 있으면 start+dur) */
  start: number; endAt: number;
  live: boolean;
  /** 0 또는 1: 미리 만든 그림 한 벌의 번호 */
  slot: number;
  /** 한 번만 일어나는 일 표시 (쿵 · 폭발 …) */
  once: Set<string>;
}

type ZoneE = Extract<ActiveEffectState['effect'], { kind: 'zone' }>;

export class ZoneCasts {
  readonly list: DCast[] = [];
  private used = [false, false];
  constructor(private readonly skillId: string, private readonly tail: number) {}

  /** 이번 프레임의 목록 (살아 있는 것 + 끝난 뒤 tail 안) */
  scan(s: BattleState): DCast[] {
    const t = s.time;
    for (const c of this.list) c.live = false;
    for (const e of s.effects) {
      if (!e.ult || e.done || e.sourceSkillId !== this.skillId || e.effect.kind !== 'zone') continue;
      let c = this.list.find((q) => q.id === e.id);
      if (!c) {
        const slot = this.used[0] ? (this.used[1] ? -1 : 1) : 0;
        if (slot < 0) continue;                                  // 동시에 셋은 그리지 않는다
        this.used[slot] = true;
        const z = e.effect as ZoneE;
        let R2 = 0;
        for (const f of s.effects) if (f.ult && f.sourceSkillId === this.skillId && f.effect.kind === 'damageArea' && Math.abs(f.pos.x - e.pos.x) < 1 && Math.abs(f.pos.y - e.pos.y) < 1) R2 = f.effect.radius * K;
        c = { id: e.id, owner: e.owner ?? 'player', x: e.pos.x * K, z: e.pos.y * K, R: z.radius * K, R2, dur: z.duration, start: t - e.elapsed, endAt: t - e.elapsed + z.duration, live: true, slot, once: new Set() };
        this.list.push(c);
      }
      c.live = true;
      c.start = t - e.elapsed;
      c.endAt = c.start + c.dur;
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i];
      if (!c.live && c.endAt > t) c.endAt = t;                    // 일찍 끝남
      if (t < c.start - 0.01 || (!c.live && t - c.endAt > this.tail)) { this.used[c.slot] = false; this.list.splice(i, 1); }
    }
    return this.list;
  }

  clear(): void { this.list.length = 0; this.used = [false, false]; }
}

/** GroundDecal 을 자리·크기·각이 바뀔 때만 다시 땅에 맞춰 놓는다. 투명도만 바뀌면 재질만 고친다 */
export function placeDecal(d: GroundDecal, key: { x: number; z: number; R: number; rot: number } | undefined, x: number, z: number, R: number, rot: number,
  opacity: number, ground: (x: number, z: number) => number, lift = 0.25): { x: number; z: number; R: number; rot: number } {
  if (opacity <= 0.003 || R <= 0.01) { d.hide(); return key ?? { x: NaN, z: NaN, R: NaN, rot: NaN }; }
  if (!key || key.x !== x || key.z !== z || Math.abs(key.R - R) > 0.02 || Math.abs(key.rot - rot) > 0.004) {
    d.place(x, z, R, rot, opacity, ground, lift);
    return { x, z, R, rot };
  }
  d.mesh.visible = true; d.mat.opacity = opacity;
  return key;
}
