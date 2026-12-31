/**
 * 6.0.8 화면이 1초 30번에 묶였는지 알아낸다 (기기의 저전력 모드).
 * 겉으로는 느린 기기와 같아서, 해상도 조절기(pacer.ts)가 쉬는 때가 끝날 때마다 화면을 흐리게 낮춰 보고 되돌리기를 되풀이했다.
 * 한 번 낮춰 보아 나아지지 않았고 장면 간격이 고르게 30번에 맞으면 묶인 것으로 본다. 더 빠른 간격이 다시 보이면 푼다.
 * 외전 아레나는 같은 일을 제 박자기(arena/cadence.ts)에서 한다.
 */
export const FRAME_LOCK = { /** 지켜보는 최근 장면 수 */ keep: 90, /** 30번에 맞는 간격 (1000분의 1초) */ lo: 30, hi: 37, /** 이만큼은 맞아야 한다 */ even: 0.9, /** 이보다 짧은 간격이 */ quick: 25, /** 이만큼 보이면 풀렸다 */ few: 6 };

export class FrameLock {
  on = false;
  private gaps: number[] = [];
  private n = 0;

  /** 장면마다 한 번. ms: 지난 장면부터 흐른 시간 · futile: 해상도를 낮춰 보아도 나아지지 않았다 */
  step(ms: number, futile: boolean): boolean {
    if (ms > 200) return this.on; // 멈췄다 돌아온 틈
    this.gaps[this.n++ % FRAME_LOCK.keep] = ms;
    if (this.gaps.length < FRAME_LOCK.keep || this.n % 15) return this.on;
    let even = 0, quick = 0;
    for (const g of this.gaps) { if (g < FRAME_LOCK.quick) quick++; else if (g >= FRAME_LOCK.lo && g <= FRAME_LOCK.hi) even++; }
    this.on = this.on ? quick < FRAME_LOCK.few && even > FRAME_LOCK.keep / 2 : futile && !quick && even >= FRAME_LOCK.keep * FRAME_LOCK.even;
    return this.on;
  }
}

/** 다음 전투에서도 처음부터 다시 낮춰 보지 않게 이어 쓴다 */
export const frameLock = new FrameLock();
