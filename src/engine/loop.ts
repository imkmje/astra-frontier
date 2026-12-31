/**
 * 게임 루프: 실제 시간 → 고정 간격 시뮬레이션 + 매 프레임 렌더링.
 * React 바깥에서 돈다. HUD 는 subscribe 로 초당 10회 스냅샷만 받는다.
 */
import { clampCamera, fitZoom } from './camera';
import type { BattleCtx } from './combat';
import { STEP, scrubInvalid, step } from './simulation';
import type { BattleState, Camera, GameSpeed, RenderOverlay, UnitState, Vec2, Viewport } from './types';

/** 3D 전장 (2.3.0). render3d 를 엔진이 직접 불러오지 않도록 모양만 정한다 */
export interface View3D {
  readonly canvas: HTMLCanvasElement;
  render(state: BattleState, cam: Camera, vp: Viewport, overlay: RenderOverlay, theme: { player: string; enemy: string }, realTime: number, top: CanvasRenderingContext2D | null): void;
  resize(width: number, height: number, dpr: number): void;
  toWorld(sx: number, sy: number, cam?: Camera, vp?: Viewport): Vec2;
  toScreen(p: Vec2, cam?: Camera, vp?: Viewport): Vec2;
  /** 유닛 몸통 가운데의 화면 위치 (공중 유닛은 높이 떠 있다) */
  anchorOf?(u: UnitState): Vec2;
  /** 이 화면에서 허용하는 최대 확대 (모델이 버티는 거리까지만) */
  readonly maxZoom?: number;
  /** 같은 zoom 에서 2D 보다 몇 배 당겨 보이는가 */
  readonly viewMag?: number;
  /** 일부러 한 장 걸렀다고 알린다 */
  skipped?(): void;
  dispose(): void;
}

/** 이번 장을 그릴까. 결과 화면이 전장을 덮은 동안은 그리지 않고, 멈춘 채 화면도 그대로면 두 번에 한 번만 그린다 (배터리·발열) */
export function drawNow(o: { covered: boolean; paused: boolean; stirred: boolean; tick: number }): boolean {
  if (o.covered) return false;
  return !o.paused || o.stirred || o.tick % 2 === 0;
}

const MAX_STEPS_PER_FRAME = 8; // 느린 기기에서 따라잡기 폭주 방지
/** (4.53) 궁극기 느린 연출 길이 (실제 초) */
const ULT_SLOW_S = 0.9;
/** 4.77 히트스톱: 묵직한 일격(대맥동)이 들어간 순간 이 실제 시간(초) 동안 거의 멈춘다 */
const HIT_STOP_S = 0.16;
const HUD_INTERVAL = 0.1;

export class GameLoop {
  camera: Camera;
  viewport: Viewport = { width: 1, height: 1, dpr: 1 };
  overlay: RenderOverlay = { selected: new Set(), dragBox: null, aim: null, markers: [] };
  speed: GameSpeed = 1;
  /** 매 프레임(시뮬레이션 진행 직후) 호출. 소리 재생용 */
  onFrame: ((loop: GameLoop) => void) | null = null;
  /** 전투 계산 중 오류가 나면 멈추고 여기에 내용을 남긴다 (화면이 안내 창을 띄움) */
  fault: string | null = null;
  private renderFails = 0;
  /** 화면 해상도 상한 (절전이면 낮춘다) */
  maxDpr = 2;
  /** 3D 전장 층. 2D 캔버스는 그 위의 투명한 덧그림 층 (3.44 부터 2D 전장은 없다) */
  view3d: View3D | null = null;
  /** 4.5.1: 3D 전장을 준비하는 동안은 게임 시간을 멈춘다 (불러오는 사이 공세 시간이 흐르지 않게) */
  hold = false;
  /** 5.3.1 3D 예열 중에는 불러오기 화면 뒤의 전장을 그리지 않는다 (예열이 더 빨리 끝나게) */
  renderPaused = false;
  /** 결과 화면이 전장을 덮었다: 마지막 장을 남겨 두고 더 그리지 않는다 */
  covered = false;
  private ticks = 0;
  private camSeen: Camera | null = null;
  /** 3D 가 오류로 꺼졌을 때 (화면이 3D 캔버스를 치운다) */
  onView3DLost: (() => void) | null = null;

  private raf = 0;
  private last = 0;
  private acc = 0;
  /** (4.53) 궁극기를 쓴 순간 잠깐 느려지는 연출: 마지막으로 본 궁극기 시각, 느림이 시작된 실제 시각 */
  private ultSeen: number | undefined | null = null;
  private slowFrom = -1;
  private stopSeen: number | undefined | null = null;
  private stopFrom = -1;
  private hudAcc = 0;
  private realTime = 0;
  private canvas: HTMLCanvasElement | null = null;
  private g: CanvasRenderingContext2D | null = null;
  private listeners = new Set<() => void>();
  private fitted = false;
  private frameDt = 1 / 60;
  /** 초당 그린 장면 수 (이동 평균) — 설정에서 켜면 화면에 보인다 */
  get fps(): number { return 1 / Math.max(0.001, this.frameDt); }
  /** 브라우저가 그리라고 부르는 횟수(초당) — 우리가 건너뛰는 것과 무관. 30 에 묶이면 브라우저·기기 절전 탓 */
  get rafRate(): number { return 1 / Math.max(0.001, this.rafDt); }
  /** 한 장면에 우리 코드(계산+그리기 명령)가 쓴 시간(ms). 그래픽 칩이 실제로 그리는 시간은 빠진다 */
  get workMs(): number { return this.workEma; }
  private rafDt = 1 / 60;
  private workEma = 0;
  private lastRaf = 0;

  constructor(public state: BattleState, public ctx: BattleCtx) {
    const m = ctx.mission.map;
    this.camera = { x: m.width / 2, y: m.height / 2, zoom: 0.5 };
  }

  attach(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.g = canvas.getContext('2d', { alpha: true });
    this.last = performance.now();
    const frame = (now: number) => {
      this.raf = requestAnimationFrame(frame);
      if (this.lastRaf > 0) this.rafDt += (Math.min(0.25, (now - this.lastRaf) / 1000) - this.rafDt) * 0.05;
      this.lastRaf = now;
      // 120Hz 화면에서도 3D 는 초당 60장까지만 그린다 (그래픽 칩 부담 절반)
      if (this.view3d && now - this.last < 1000 / 64) return;
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.frameDt += (dt - this.frameDt) * 0.05;
      const w0 = performance.now();
      this.tick(dt);
      this.workEma += (performance.now() - w0 - this.workEma) * 0.05;
      this.last = now;
    };
    this.raf = requestAnimationFrame(frame);
  }

  detach(): void {
    cancelAnimationFrame(this.raf);
    this.view3d?.dispose(); this.view3d = null;
    this.canvas = null;
    this.g = null;
  }

  /** 캔버스 CSS 크기·DPR 변경 시 호출. DPR 은 2 로 제한(태블릿 발열·성능) */
  resize(width: number, height: number, dpr: number): void {
    const d = Math.min(this.maxDpr, dpr || 1);
    this.viewport = { width, height, dpr: d };
    if (this.canvas) {
      this.canvas.width = Math.round(width * d);
      this.canvas.height = Math.round(height * d);
    }
    const m = this.ctx.mission.map;
    if (!this.fitted) { this.fitStart(); this.fitted = true; }
    this.camera = clampCamera(this.camera, m.width, m.height, this.viewport, this.maxZoom, this.view3d?.viewMag ?? 1);
    this.view3d?.resize(width, height, d);
  }

  /** 첫 화면: 기지를 왼쪽에 두고 앞쪽 전장을 보여 준다 (3D 는 같은 zoom 에서 더 당겨 보이므로 그만큼 나눠 맞춘다) */
  private fitStart(): void {
    const m = this.ctx.mission.map, width = this.viewport.width;
    const mag = this.view3d?.viewMag ?? 1;
    // 맵 전체를 맞추면 유닛이 손가락보다 작아진다 → 최소 0.8배로 기지 쪽을 보여 준다
    // 3D 는 모델이 입체라 같은 넓이면 작아 보인다 → 2D 보다 1.25배 당겨서 시작 (예전 1.6배에서 줄임: 더 넓게 보이게)
    const zoom = (Math.max(fitZoom(m.width, m.height, this.viewport), 0.8) * (mag > 1 ? 1.25 : 1)) / mag;
    const eff = zoom * mag;
    const base = m.points.find((p) => p.kind === 'playerBase')?.pos ?? { x: m.width / 2, y: m.height / 2 };
    this.camera = { x: base.x + width / 2 / eff - (mag > 1 ? 320 : 120) / eff, y: base.y, zoom };
  }

  setView3D(v: View3D | null): void {
    const before = this.view3d?.viewMag ?? 1;
    this.view3d?.dispose();
    this.view3d = v;
    if (v) v.resize(this.viewport.width, this.viewport.height, this.viewport.dpr);
    // 2D ↔ 3D 를 바꿔도 보이는 넓이가 그대로이도록 (전투 시작 직후면 첫 화면을 다시 맞춘다)
    const after = v?.viewMag ?? 1;
    if (this.state.time < 0.5) this.fitStart();
    else this.camera = { ...this.camera, zoom: (this.camera.zoom * before) / after };
    const m = this.ctx.mission.map;
    this.camera = clampCamera(this.camera, m.width, m.height, this.viewport, this.maxZoom, this.view3d?.viewMag ?? 1);
  }

  private get maxZoom(): number { return this.view3d?.maxZoom ?? 2.5; }

  /** 화면 CSS px → 월드 px. cam 을 주면 그 카메라 기준 (3D 는 지면과 만나는 곳) */
  toWorld(p: Vec2, cam: Camera = this.camera): Vec2 {
    if (this.view3d) return this.view3d.toWorld(p.x, p.y, cam, this.viewport);
    const vp = this.viewport;
    return { x: cam.x + (p.x - vp.width / 2) / cam.zoom, y: cam.y + (p.y - vp.height / 2) / cam.zoom };
  }

  /** 월드 px → 화면 CSS px */
  toScreen(p: Vec2): Vec2 {
    if (this.view3d) return this.view3d.toScreen(p, this.camera, this.viewport);
    const vp = this.viewport, cam = this.camera;
    return { x: (p.x - cam.x) * cam.zoom + vp.width / 2, y: (p.y - cam.y) * cam.zoom + vp.height / 2 };
  }

  /** 유닛을 누를 때 기준이 되는 화면 위치 */
  anchorOf(u: UnitState): Vec2 {
    return this.view3d?.anchorOf ? this.view3d.anchorOf(u) : this.toScreen(u.pos);
  }

  setCamera(c: Camera): void {
    const m = this.ctx.mission.map;
    this.camera = clampCamera(c, m.width, m.height, this.viewport, this.maxZoom, this.view3d?.viewMag ?? 1);
  }

  setSpeed(sp: GameSpeed): void {
    if (this.fault && sp > 0) return;
    this.speed = sp;
    this.emit();
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** 오류 안내 창의 [계속 시도] */
  clearFault(): void {
    scrubInvalid(this.state); // 깨진 조각을 치우고 다시 돌려 본다
    this.fault = null;
    this.speed = 1;
    this.emit();
  }

  emit(): void {
    for (const fn of this.listeners) fn();
  }

  /** 시험용: 게임 시간을 seconds 초만큼 바로 진행 (화면 갱신 없이) */
  debugAdvance(seconds: number): void {
    const n = Math.round(seconds / STEP);
    for (let i = 0; i < n && this.state.outcome === 'running'; i++) step(this.state, this.ctx);
    this.emit();
  }

  private tick(realDt: number): void {
    this.realTime += realDt;
    // (4.53) 내 궁극기가 나간 순간: 0.25 배속으로 떨어졌다가 0.9초에 걸쳐 원래 속도로 돌아온다
    const lastUlt = this.state.ult?.player?.lastAt;
    if (this.ultSeen === null) this.ultSeen = lastUlt;           // 처음(이어하기 포함)은 이미 쓴 것으로 친다
    else if (lastUlt !== this.ultSeen) { this.ultSeen = lastUlt; this.slowFrom = this.realTime; }
    const since = this.realTime - this.slowFrom;
    let slow = this.slowFrom >= 0 && since < ULT_SLOW_S ? 0.25 + 0.75 * (since / ULT_SLOW_S) ** 2 : 1;
    const hs = this.state.hitStopAt;
    if (this.stopSeen === null) this.stopSeen = hs;
    else if (hs !== this.stopSeen) { this.stopSeen = hs; this.stopFrom = this.realTime; }
    if (this.stopFrom >= 0 && this.realTime - this.stopFrom < HIT_STOP_S) slow = 0.03;
    this.acc = this.hold ? 0 : this.acc + realDt * this.speed * slow;
    let n = 0;
    try {
      while (!this.fault && this.acc >= STEP && n < MAX_STEPS_PER_FRAME) {
        step(this.state, this.ctx);
        this.acc -= STEP;
        n++;
      }
    } catch (e) {
      // 계산이 터지면 화면이 굳지 않도록 멈추고 알린다 (상태는 그대로라 신고 코드로 재현 가능)
      this.fault = e instanceof Error ? `${e.message}\n${e.stack ?? ''}`.slice(0, 2000) : String(e);
      this.speed = 0;
      this.acc = 0;
      console.error('[loop] step 오류', e);
      this.emit();
    }
    if (n === MAX_STEPS_PER_FRAME) this.acc = 0;
    this.onFrame?.(this);
    // 일시정지 중에도 연출 표시물(마커)은 실제 시간으로 흐른다
    for (const mk of this.overlay.markers) mk.age += realDt;
    this.overlay.markers = this.overlay.markers.filter((mk) => mk.age < 0.8);

    if (this.g) {
      try {
        const o = this.overlay, stirred = this.camera !== this.camSeen || !!o.aim || !!o.dragBox || o.markers.length > 0;
        if (this.view3d && !this.renderPaused && !drawNow({ covered: this.covered, paused: this.speed === 0, stirred, tick: ++this.ticks })) this.view3d.skipped?.();
        else if (this.view3d && !this.renderPaused) {
          this.camSeen = this.camera;
          this.view3d.render(this.state, this.camera, this.viewport, this.overlay, this.ctx.theme, this.realTime, this.g);
        }
        // 3D 가 준비되기 전에는 아무것도 그리지 않는다 (화면이 '불러오는 중'을 띄운다)
        this.renderFails = 0;
      } catch (e) {
        // 그리기 오류는 한 프레임 건너뛴다. 계속 실패하면 3D 를 끄고 화면에 알린다
        if (++this.renderFails === 30 && this.view3d) {
          console.error('[loop] 3D 그리기 오류 반복', e);
          this.setView3D(null); this.renderFails = 0; this.onView3DLost?.();
        }
        this.g.setTransform(1, 0, 0, 1, 0, 0);
      }
    }
    this.hudAcc += realDt;
    if (this.hudAcc >= HUD_INTERVAL) { this.hudAcc = 0; this.emit(); }
  }
}
