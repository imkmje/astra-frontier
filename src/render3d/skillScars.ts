/**
 * 5.91 스킬·궁극기가 땅에 남기는 자국.
 * 엔진 효과(state.effects)를 읽기만 해서, 맞는 순간 흔적 지도(scars.ts)에 도장을 찍는다.
 *   불·햇빛·포격·고철 = 그을음과 구덩이 · 땅울림 = 깨져 파인 자리 · 얼음 = 하얀 서리 · 포자·균열 = 옅은 얼룩
 *   물·소리와 우리 편을 돕는 스킬은 남기지 않는다.
 */
import type { ActiveEffectState, BattleState } from '../engine/types';
import { lookOf, type SkillLook } from '../data/skillLooks';
import type { Stamp } from './scars';

/** 장면 단위로 바꾸는 배율은 부르는 쪽이 준다 */
const LOOK: Record<SkillLook, { soot: number; pit: number; frost: number } | null> = {
  tech: { soot: 0.95, pit: 0.6, frost: 0 }, scrap: { soot: 0.7, pit: 0.65, frost: 0 },
  flame: { soot: 1.1, pit: 0.12, frost: 0 }, solar: { soot: 1, pit: 0.2, frost: 0 },
  quake: { soot: 0.25, pit: 0.85, frost: 0 }, ice: { soot: 0, pit: 0, frost: 0.9 },
  spore: { soot: 0.5, pit: 0, frost: 0 }, rift: { soot: 0.55, pit: 0.2, frost: 0 },
  water: null, echo: null,
};
const MAX_R = 22;
/** 그을음은 가장자리로 갈수록 빨리 옅어지므로 스킬 범위보다 넓게 찍어야 눈에는 범위만큼 보인다 */
const WIDE_SOOT = 1.45;

/** 한 자리를 때리는 스킬 */
export function strikeStamps(x: number, z: number, R: number, look: SkillLook): Stamp[] {
  const k = LOOK[look]; if (!k) return [];
  const r = Math.min(MAX_R, R * (k.frost ? 1.05 : WIDE_SOOT)), out: Stamp[] = [{ x, z, r, ...k }];
  // 넓은 타격은 가운데 하나로는 허전하다: 둘레에 작은 자국을 흩는다
  const n = k.frost ? 0 : Math.min(6, Math.floor(R / 1.6));
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + x * 0.7, d = R * (0.45 + 0.35 * ((i * 0.618) % 1)), s = R * (0.28 + 0.18 * ((i * 0.377) % 1));
    out.push({ x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, r: s, soot: k.soot * 0.5, pit: k.pit * 0.7, frost: 0 });
  }
  return out;
}

interface Track { e: ActiveEffectState; struck: boolean; next: number; n: number; seen: boolean }

export class SkillScars {
  private live = new Map<number, Track>();
  constructor(private readonly k: number, private readonly add: (s: Stamp) => void) {}

  update(s: BattleState): void {
    if (!s.effects.length && !this.live.size) return;
    for (const t of this.live.values()) t.seen = false;
    for (const e of s.effects) {
      const kind = e.effect.kind;
      if (kind !== 'damageArea' && kind !== 'zone' && kind !== 'beam') continue;
      let t = this.live.get(e.id);
      if (!t) { t = { e, struck: false, next: 0.12, n: 0, seen: true }; this.live.set(e.id, t); }
      t.e = e; t.seen = true;
      this.step(t);
    }
    for (const [id, t] of this.live) {
      if (t.seen) continue;
      // 화면이 보기 전에 맞고 사라진 타격도 놓치지 않는다
      if (!t.struck && t.e.effect.kind === 'damageArea') this.strike(t);
      this.live.delete(id);
    }
  }

  private step(t: Track): void {
    const e = t.e, fx = e.effect, K = this.k;
    if (fx.kind === 'damageArea') { if (!t.struck && e.elapsed >= (fx.delay ?? 0)) this.strike(t); return; }
    const look = this.look(e), k = LOOK[look]; if (!k) return;
    if (fx.kind === 'zone') {
      if (fx.spin) return;
      // 장판: 머무는 동안 조금씩 짙어진다 (세 번에 나눠 찍는다)
      if (t.n >= 3 || e.elapsed < fx.duration * (0.15 + t.n * 0.3)) return;
      t.n++;
      const burn = fx.burn || fx.ignite, m = burn ? 0.34 : 0.22;
      this.add({ x: e.pos.x * K, z: e.pos.y * K, r: Math.min(MAX_R, fx.radius * K * (burn || !k.frost ? WIDE_SOOT : 1.05)), soot: (burn ? 1 : k.soot) * m, pit: 0, frost: burn ? 0 : k.frost * m });
    } else if (fx.kind === 'beam' && !fx.wave) {
      // 광선: 훑고 지나간 줄을 따라 그을린다
      if (e.elapsed < t.next || t.n >= 40) return;
      t.next = e.elapsed + 0.07;
      const d = fx.length * K * ((t.n++ * 0.618 + 0.2) % 1), r = Math.max(1, Math.min(5, fx.width * K * 1.1));
      this.add({ x: e.pos.x * K + Math.cos(e.dir) * d, z: e.pos.y * K + Math.sin(e.dir) * d, r, soot: k.soot * 0.42, pit: 0, frost: k.frost * 0.5 });
    }
  }

  /** 계열을 모르는 효과(적의 포격 등)는 기계로 본다 */
  private look(e: ActiveEffectState): SkillLook { return lookOf(e.sourceSkillId ?? e.drawId) ?? 'tech'; }

  private strike(t: Track): void {
    t.struck = true;
    const fx = t.e.effect; if (fx.kind !== 'damageArea') return;
    for (const s of strikeStamps(t.e.pos.x * this.k, t.e.pos.y * this.k, fx.radius * this.k, this.look(t.e))) this.add(s);
  }
}
