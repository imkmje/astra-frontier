/**
 * 귀로 듣는 위험: 내 영웅이 적의 위험한 자리에 막 들어섰을 때(또는 발밑에 깔렸을 때) 짧은 경고음을 한 번 낸다.
 * 스킬 소리는 대개 닿는 순간이 가장 커서, 그 전의 예고는 싸움 소리에 묻힌다. 규칙은 읽기만 한다.
 */
import { dangers, gapTo, type Zone } from './danger';
import { inView } from './groundfx';
import { bodyOf, type ArenaState } from './rules';
import { signOf } from './signfx';

/** wait 다시 울리기까지(초) · left 닿기까지 이만큼은 남아야 알린다(초). 피할 틈이 없으면 소리만 어지럽다 */
export const ALARM = { wait: 1.5, left: 0.2 };

/** 지금 내 영웅이 적의 위험한 자리 안에 있는가. 스스로 톱니 테를 두르는 스킬(signfx)은 dangers 가 빼므로 여기서 더한다 */
export function inPeril(a: ArenaState, out: Zone[] = []): boolean {
  const u = bodyOf(a, a.heroes[0]); if (!u || u.hp <= 0) return false;
  for (const e of a.b.effects) { const f = e.effect; if (e.side === 'enemy' && f.kind === 'damageArea' && signOf(e) && (f.delay ?? 0) - e.elapsed >= ALARM.left && Math.hypot(e.pos.x - u.pos.x, e.pos.y - u.pos.y) < f.radius + u.radius && inView(a, { side: e.side, pos: e.pos, r: f.radius })) return true; }
  return dangers(a, u.pos, out).some((z) => gapTo(z, u.pos) < u.radius);
}

export class Alarm {
  private was = false; private at = -1e9; private readonly out: Zone[] = [];
  /** 화면마다 한 번. 이번에 울려야 하면 참 */
  step(a: ArenaState): boolean {
    const now = a.b.time; if (now < this.at) this.at = -1e9; // 판을 되돌렸다
    const is = inPeril(a, this.out), ring = is && !this.was && now - this.at >= ALARM.wait; this.was = is; if (ring) this.at = now; return ring;
  }
}
