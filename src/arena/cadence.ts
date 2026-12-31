/**
 * 그리는 박자와 쉬는 때. 기기가 뜨거워지는 것은 그린 장 수에 달렸으므로, 눈에 보이지 않는 장은 그리지 않는다. 규칙은 건드리지 않는다.
 *  · Cadence: 화면이 1초에 몇 번 바뀌는지 재어 고르게 건너뛴다 (120번 화면은 두 번에 한 번, 60번 화면은 한 번도 거르지 않는다)
 *  · Rest: 멈춤 창이나 결과 화면처럼 그림이 바뀌지 않는 동안에는 마지막 장을 남겨 두고 아예 쉰다
 *  · beyond: 화면에서 아주 먼 병력은 자리와 옷자락도 셈하지 않는다
 *  · slit: 상점이 화면을 거의 덮은 동안 남은 틈만 그린다
 */
/** least: 1초에 이만큼은 꼭 그린다 (화면이 이것의 두 배보다 빠르면 한 번 거른다) · keep: 화면 간격을 재는 데 쓰는 최근 수 */
export const BEAT = { least: 56, keep: 24 };

export class Cadence {
  /** 화면이 한 번 바뀌는 데 걸리는 시간 (1000분의 1초). 아직 모르면 0 */ period = 0;
  private gaps: number[] = []; private n = 0; private seen = NaN; private drawn = NaN;
  /** 몇 번에 한 번 그리나 */
  get stride(): number { return this.period > 0 ? Math.max(1, Math.floor(1000 / this.period / BEAT.least)) : 1; }
  /** 화면이 바뀔 때마다 한 번. 이번에 그리면 지난번에 그린 뒤 흐른 시간, 거르면 0 */
  step(now: number): number {
    const gap = now - this.seen; if (gap < 1) return 0; this.seen = now; // 같은 때에 두 번 불리면 한 번만
    if (gap > 0) this.learn(gap);
    const since = now - this.drawn;
    // 때가 조금 이르게 적혀 와도 거르지 않게 반 칸의 틈을 둔다. 화면 빠르기를 알기 전에는 1초에 70장을 넘지 않게만 한다
    if (since < (this.period ? (this.stride - 0.5) * this.period : 1000 / 70)) return 0;
    this.drawn = now; return since || 1000 / 60;
  }
  /** 쉬었다가 다시 그린다. 쉰 시간은 흐르지 않은 것으로 친다 */
  resume(): void { this.seen = this.drawn = NaN; }
  private learn(gap: number): void {
    if (gap > 100) return; const g = this.gaps; g[this.n++ % BEAT.keep] = gap; if (g.length < 12 || this.n % 6) return;
    // 셈이 밀려 한두 칸 건너뛴 간격은 빼고, 흔들림은 평균으로 지운다
    const l = [...g].sort((a, b) => a - b), low = l[l.length >> 2] * 1.5; let s = 0, k = 0; for (const x of l) if (x <= low) { s += x; k++; } this.period = s / k;
  }
}

/** 저전력 모드는 화면을 1초 30번에 묶는다. 겉으로는 느린 기기와 같아서, 선명도 조절기는 쉬는 때가 끝날 때마다 화면을 흐리게 낮춰 보고 되돌리기를 되풀이한다.
 *  한 번 낮춰 보아 나아지지 않았고 장면 간격이 자로 잰 듯 30번에 맞으면 묶인 것으로 보고, 더 빠른 간격이 다시 보일 때까지 낮춰 보지 않는다.
 *  keep: 지켜보는 최근 장면 수 · lo~hi: 30번에 맞는 간격 (1000분의 1초) · even: 이만큼은 맞아야 한다 · quick: 이보다 짧은 간격이 · few: 이만큼 보이면 풀렸다 */
export const LOCK = { keep: 90, lo: 30, hi: 37, even: 0.9, quick: 25, few: 6 };
export class Lock {
  /** 묶여 있다 */ on = false; private g: number[] = []; private n = 0;
  /** 그릴 때마다 한 번. ms: 지난번에 그린 뒤 흐른 시간 · futile: 선명도를 낮춰 보아도 나아지지 않았다 */
  step(ms: number, futile: boolean): boolean {
    if (ms > 200) return this.on; const { g } = this; g[this.n++ % LOCK.keep] = ms; if (g.length < LOCK.keep || this.n % 15) return this.on;
    let even = 0, quick = 0; for (const x of g) { if (x < LOCK.quick) quick++; else if (x >= LOCK.lo && x <= LOCK.hi) even++; }
    if (this.on) this.on = quick < LOCK.few && even > LOCK.keep / 2; else this.on = futile && !quick && even >= LOCK.keep * LOCK.even; return this.on;
  }
}
/** 다음 판에서도 처음부터 다시 낮춰 보지 않게 판과 판 사이에 이어 쓴다 */
export const lock = new Lock();

/** 그림이 멎은 뒤에도 몇 장은 더 그린다: 그림자와 바닥 표시는 몇 장에 한 번씩만 새로 그리므로, 모두 제자리에 온 장을 남긴다 · most: 덜 끝난 준비가 있어도 이보다 오래 기다리지는 않는다 */
export const SETTLE = { frames: 6, most: 900 };
export class Rest {
  private n = 0;
  /** 무언가 바뀌었다 */ stir(): void { this.n = 0; }
  /** 그린 뒤 한 번. still: 바뀔 것이 없다 */
  drew(still: boolean): void { this.n = still ? this.n + 1 : 0; }
  /** 마지막 장까지 그렸다. 더 그리지 않는다 */ get settled(): boolean { return this.n >= SETTLE.frames; }
  /** 그리지 않은 채 한 번 지났다. busy: 조용할 때 마쳐 둘 준비가 남았다. 이제 고리까지 멈춰도 되면 true */
  pass(busy: boolean): boolean { return ++this.n >= (busy ? SETTLE.most : SETTLE.frames); }
}
/** 결과 화면은 전장을 빈틈없이 덮는다. 뜨는 움직임까지 끝나는 때 (본진이 무너진 뒤 초) */
export const COVERED = 3.5;

/** 화면 끝에서 이만큼(m) 넘게 떨어지면 셈하지 않는다. 가장 긴 그림자와, 쓰러진 몸이 남아 있는 동안 걸어갈 수 있는 거리보다 길다 */
export const FAR = 55;
/** 새로 나온 몸은 멀리 있어도 처음 몇 장은 세워 둔다. 그래야 그림 장치에 미리 올라가, 화면에 들어올 때 멈칫하지 않는다 */
export class Beyond {
  private met = new Map<number, number>();
  /** far 이고 이미 몇 장 그려 본 몸이면 true */
  skip(uid: number, far: boolean): boolean { const n = this.met.get(uid) ?? 0; if (n < 4) { this.met.set(uid, n + 1); return false; } return far; }
  /** 사라진 병력의 번호를 버린다 */
  tidy(alive: ReadonlyArray<{ uid: number }>): void { if (this.met.size <= alive.length * 2 + 64) return; const on = new Set(alive.map((u) => u.uid)); for (const k of this.met.keys()) if (!on.has(k)) this.met.delete(k); }
}

/** 창 왼쪽에 남는 틈의 너비(px). 비스듬한 모서리와, 옆에서 번져 오는 빛의 몫을 더한다. 틈이 화면의 85%를 넘으면 0 (다 그린다) */
export function slit(left: number, lean: number, width: number): number { const w = Math.ceil(left + lean + 48); return w > 0 && w < width * 0.85 ? w : 0; }
