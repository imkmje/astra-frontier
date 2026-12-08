/**
 * GPU 빛 층 (0.13.0, PixiJS).
 *
 * 전장 그림(Canvas 2D) 위에 투명한 WebGL 캔버스를 한 장 더 겹쳐, 빛 번짐·불꽃·섬광·총구 화염을 GPU 로 그린다.
 * 그리기 코드(renderer.ts)가 그 프레임에 모아 둔 lightQueue(화면 좌표)를 그대로 읽어 스프라이트로 찍는다.
 * → 위치가 전장 그림과 정확히 일치하고, 이 층이 꺼져도(절전·WebGL 없음) 전장 그림은 원래대로 빛을 그린다.
 *
 * 품질 높음: 기기 해상도 그대로 + 넓고 옅은 번짐(halo) 한 겹 더. 보통: 해상도 1배, 번짐 없음.
 */
import { Application, Sprite, Texture } from 'pixi.js';
import type { LightItem } from '../engine/renderer';

export type LightQuality = 'high' | 'normal';

function glowTexture(): Texture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.2, 'rgba(255,255,255,0.6)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.18)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return Texture.from(cv);
}

function streakTexture(): Texture {
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 16;
  const g = cv.getContext('2d')!;
  const v = g.createLinearGradient(0, 0, 0, 16);
  v.addColorStop(0, 'rgba(255,255,255,0)');
  v.addColorStop(0.5, 'rgba(255,255,255,1)');
  v.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = v;
  g.fillRect(0, 0, 64, 16);
  // 양 끝을 둥글게 흐리게
  g.globalCompositeOperation = 'destination-in';
  const h = g.createLinearGradient(0, 0, 64, 0);
  h.addColorStop(0, 'rgba(0,0,0,0.2)'); h.addColorStop(0.15, 'rgba(0,0,0,1)');
  h.addColorStop(0.85, 'rgba(0,0,0,1)'); h.addColorStop(1, 'rgba(0,0,0,0.6)');
  g.fillStyle = h;
  g.fillRect(0, 0, 64, 16);
  return Texture.from(cv);
}

const tintCache = new Map<string, number>();
function tintOf(c: string): number {
  let t = tintCache.get(c);
  if (t === undefined) {
    const h = c.replace('#', '');
    const full = h.length === 3 ? h.split('').map((x) => x + x).join('') : h.slice(0, 6);
    t = parseInt(full, 16);
    if (!Number.isFinite(t)) t = 0xffffff;
    tintCache.set(c, t);
  }
  return t;
}

export class LightLayer {
  private app = new Application();
  private pool: Sprite[] = [];
  private glow: Texture | null = null;
  private streak: Texture | null = null;
  private ready = false;
  private dead = false;
  private quality: LightQuality = 'normal';

  /** 성공하면 true. WebGL 을 못 쓰면 false (그러면 Canvas 2D 가 빛까지 그린다) */
  async init(below: HTMLElement, width: number, height: number, quality: LightQuality): Promise<boolean> {
    this.quality = quality;
    try {
      await this.app.init({
        width, height, backgroundAlpha: 0, antialias: false, autoDensity: true,
        resolution: quality === 'high' ? Math.min(2, devicePixelRatio || 1) : 1,
        preference: 'webgl', powerPreference: 'low-power', autoStart: false, sharedTicker: false,
      });
    } catch {
      return false;
    }
    if (this.dead) { this.app.destroy(true); return false; }
    this.app.ticker.stop();
    const cv = this.app.canvas;
    Object.assign(cv.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
    cv.setAttribute('aria-hidden', 'true');
    // 전장 캔버스 바로 위(HUD 보다 아래)에 끼운다
    below.after(cv);
    this.glow = glowTexture();
    this.streak = streakTexture();
    this.ready = true;
    return true;
  }

  resize(width: number, height: number): void {
    if (this.ready) this.app.renderer.resize(width, height);
  }

  private sprite(i: number): Sprite {
    let sp = this.pool[i];
    if (!sp) {
      sp = new Sprite(this.glow!);
      sp.blendMode = 'add';
      this.pool[i] = sp;
      this.app.stage.addChild(sp);
    }
    sp.visible = true;
    return sp;
  }

  render(items: LightItem[], count: number): void {
    if (!this.ready) return;
    const halo = this.quality === 'high';
    let k = 0;
    for (let i = 0; i < count; i++) {
      const it = items[i];
      const tint = tintOf(it.color);
      if (it.kind === 0) {
        // 색 번짐 + 하얀 심지
        let sp = this.sprite(k++);
        sp.texture = this.glow!; sp.anchor.set(0.5); sp.rotation = 0;
        sp.position.set(it.x, it.y); sp.width = sp.height = it.r * 2; sp.tint = tint; sp.alpha = Math.min(1, it.alpha);
        sp = this.sprite(k++);
        sp.texture = this.glow!; sp.anchor.set(0.5); sp.rotation = 0;
        sp.position.set(it.x, it.y); sp.width = sp.height = it.r * 0.7; sp.tint = 0xffffff; sp.alpha = Math.min(1, it.alpha * 0.8);
        if (halo && it.r > 6) {
          sp = this.sprite(k++);
          sp.texture = this.glow!; sp.anchor.set(0.5); sp.rotation = 0;
          sp.position.set(it.x, it.y); sp.width = sp.height = it.r * 4.4; sp.tint = tint; sp.alpha = Math.min(1, it.alpha * 0.22);
        }
      } else {
        const dx = it.x2 - it.x, dy = it.y2 - it.y;
        const len = Math.hypot(dx, dy);
        if (len < 0.5) continue;
        const sp = this.sprite(k++);
        sp.texture = this.streak!; sp.anchor.set(0, 0.5);
        sp.position.set(it.x, it.y); sp.rotation = Math.atan2(dy, dx);
        sp.width = len; sp.height = Math.max(2, it.r * 2); sp.tint = tint; sp.alpha = Math.min(1, it.alpha);
      }
    }
    for (let i = k; i < this.pool.length; i++) this.pool[i].visible = false;
    this.app.render();
  }

  destroy(): void {
    this.dead = true;
    if (this.ready) { this.ready = false; this.app.canvas.remove(); this.app.destroy(true, { children: true, texture: true }); }
  }
}
