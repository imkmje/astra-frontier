/**
 * 소리 섞기: 제 소리가 있는 스킬에는 규칙이 붙이는 똑같은 폭발음을 겹치지 않는다.
 * 엔진은 떨어지는 스킬이면 무엇이든 끝날 때 폭발음을 낸다. 거미줄이 펴져도, 종이 울려도, 쉼표를 찍어도 폭탄처럼 들려서 저마다의 소리가 그 밑에 묻혔다.
 * 규칙은 읽기만 하고, 소리 목록에서 빼기만 한다.
 */
import type { ActiveEffectState, SoundEvent, Vec2 } from '../engine/types';

/** 터지는 것이 아닌 스킬 (원작 스킬 이름). 닿는 순간의 소리는 audio.ts 의 SKILL_SOUND 가 낸다 */
export const OWN_HIT: ReadonlySet<string> = new Set(['cha_toll', 'cha_chains', 'cha_ashfall', 'hlv_sweep', 'ion_mark', 'ska_shardStorm', 'ksh_lure', 'ru_vineNet', 'ves_sporeBurst', 'ves_broodRain', 'sl_webThrow', 'lc_whistle', 'cc_glare', 'tn_round', 'tn_rest', 'urs_drag', 'urs_coil', 'cn_evidence', 'cn_noTolerance', 'nox_rain']);
/** 시전자를 따라다니는 자리는 한 화면 사이에 이만큼 움직일 수 있다 */
const NEAR = 40;

export class OwnHits {
  private live = new Map<number, Vec2>();
  /** 화면마다 한 번: 방금 끝난 자리에서 난 폭발음을 하나씩 뺀다 */
  take(effects: readonly ActiveEffectState[], sounds: SoundEvent[]): SoundEvent[] {
    const now = new Map<number, Vec2>(); for (const e of effects) if (e.effect.kind === 'damageArea' && OWN_HIT.has(e.sourceSkillId ?? '')) now.set(e.id, { ...e.pos });
    let out = sounds;
    for (const [id, p] of this.live) { if (now.has(id)) continue; const i = out.findIndex((s) => (s.kind === 'boomBig' || s.kind === 'boomSmall') && s.pos && Math.hypot(s.pos.x - p.x, s.pos.y - p.y) < NEAR); if (i >= 0) out = out.filter((_, k) => k !== i); }
    this.live = now; return out;
  }
}
