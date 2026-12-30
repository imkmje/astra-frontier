/**
 * 맞은 몸의 흰 번쩍임. 처음 맞을 때는 그대로 번쩍이고, 쉬지 않고 맞으면 차츰 옅어진다.
 * 후반 3대3에서는 내 몸이 내내 하얗게 떠서 어디 있는지, 무엇을 하는지 알아보기 어렵기 때문이다.
 */
/** tire 이만큼(초) 내리 번쩍이면 다 옅어진다 · rest 이만큼 쉬면 처음으로 돌아온다 · least 아무리 옅어도 남는 몫
 *  plain 평타는 닿은 자국(basicfx)이 따로 있어 몸은 이만큼만 번쩍인다. 스킬에 맞으면 다 번쩍여 둘이 구별된다 */
export const BLINK = { tire: 0.3, rest: 0.7, least: 0.3, plain: 0.35 };
export class Blink {
  private worn = 0; private last = -1;
  /** want 바라는 짙기 0~, t 화면의 때(초). 그릴 짙기를 돌려준다 */
  step(want: number, t: number): number {
    const dt = this.last < 0 ? 0 : Math.min(0.1, Math.max(0, t - this.last)), k = Math.min(1, want); this.last = t;
    const out = k * (1 - (1 - BLINK.least) * this.worn); this.worn = Math.max(0, Math.min(1, this.worn + (k > 0.05 ? dt * k / BLINK.tire : -dt / BLINK.rest))); return out;
  }
}
