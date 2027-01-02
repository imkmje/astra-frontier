/**
 * 5.76 화면 선명도 자동 조절: 장면 간격을 보고 3D 해상도 배율을 정한다.
 *  · 목표(초당 52장)에 못 미치면 모자란 만큼 낮춘다
 *  · 낮춰도 나아지지 않으면 해상도 탓이 아니다(기기의 절전 제한 등) → 되돌리고 한동안 건드리지 않는다
 *  · 넉넉하면 조금씩 되돌리되, 되돌렸다가 다시 느려진 배율은 한동안 다시 시도하지 않는다
 */
export const PACE = { want: 52, easy: 57, slowWait: 1.2, fastWait: 6, floor: 0.6, rest: 60 };
export type Pace = typeof PACE;

export class Pacer {
  scale: number;
  /** 장면 간격(초)의 부드러운 평균 */
  dt = 1 / 60;
  private slowFor = 0;
  private fastFor = 0;
  /** 이 배율 위로는 아직 올리지 않는다 · 남은 시간 */
  private cap = 1;
  private capLeft = 0;
  /** 해상도 탓이 아니라고 판단한 뒤 쉬는 시간 */
  private rest = 0;
  /** 잇달아 낮추기 시작한 때의 배율과 빠르기 */
  private from: { scale: number; fps: number; cuts: number } | null = null;
  private raised = false;
  /** 화면이 1초 30번에 묶인 것을 알아냈다. 해상도를 다시 낮춰 보지 않는다 (본편 frameLock.ts · 외전 arena/cadence.ts) */
  hold = false;

  /** 외전 아레나는 화면 크기에 맞춘 문턱을 따로 쓴다 (arena/sharp.ts) */
  pace: Pace = PACE;

  constructor(start = 1) { this.scale = Math.max(this.pace.floor, Math.min(1, start || 1)); }

  get fps(): number { return 1 / Math.max(0.001, this.dt); }
  /** 해상도로는 더 할 것이 없다: 바닥까지 낮췄거나, 해상도 탓이 아니라고 보고 쉬는 중 */
  get stuck(): boolean { return this.scale <= this.pace.floor + 1e-6 || this.rest > 0; }

  /** 장면 하나가 지났다. 배율이 바뀌면 true */
  tick(raw: number): boolean {
    const dt = Math.min(0.25, raw);
    this.dt += (dt - this.dt) * 0.05;
    this.rest = Math.max(0, this.rest - dt);
    if (this.capLeft > 0 && (this.capLeft -= dt) <= 0) this.cap = 1;
    const fps = this.fps;
    if (fps < this.pace.want) { this.slowFor += dt; this.fastFor = 0; }
    else {
      this.slowFor = 0; this.from = null;
      this.fastFor = fps > this.pace.easy ? this.fastFor + dt : 0;
    }
    if (this.slowFor > this.pace.slowWait && this.rest <= 0 && !this.hold) return this.lower(fps);
    if (this.fastFor > this.pace.fastWait && this.scale < this.cap - 1e-6) {
      this.fastFor = 0; this.raised = true;
      return this.set(Math.min(this.cap, this.scale + 0.08));
    }
    return false;
  }

  private lower(fps: number): boolean {
    this.slowFor = 0;
    if (this.from && this.from.cuts >= 2 && fps < this.from.fps * 1.06) {
      const back = this.from.scale; this.from = null; this.rest = this.pace.rest;
      return this.set(back);
    }
    if (this.scale <= this.pace.floor + 1e-6) return false;
    if (this.raised) { this.raised = false; this.cap = Math.max(this.pace.floor, this.scale - 0.08); this.capLeft = this.pace.rest * 1.5; }
    this.from ??= { scale: this.scale, fps, cuts: 0 };
    this.from.cuts++;
    // 그릴 점의 수는 배율의 제곱에 비례한다
    return this.set(this.scale * Math.max(0.8, Math.min(0.95, Math.sqrt(fps / (this.pace.want + 3)))));
  }

  private set(v: number): boolean {
    const next = Math.max(this.pace.floor, Math.min(1, v)), changed = Math.abs(next - this.scale) > 1e-4;
    this.scale = next; return changed;
  }
}
