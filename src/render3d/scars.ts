/**
 * 5.81 전투 흔적: 폭발이 남긴 그을음과 파인 자국.
 *
 * 지도 전체를 덮는 작은 그림 한 장(흔적 지도)에 폭발마다 도장을 찍고, 땅 셰이더가 그 그림을 읽어 어둡게 그을리고 움푹 파이게 한다.
 * 폭발이 아무리 많아도 전장에 놓이는 물체는 늘지 않는다. 찍는 일도 그래픽 칩 안에서 끝나 그림을 다시 올리지 않는다.
 *   빨강 = 그을음 · 초록 = 파인 깊이 · 파랑 = 밀려 올라온 흙 테두리 · 투명도 칸 = 서리 (5.91)
 * 자국은 조금씩 옅어져 LIFE 초쯤이면 사라진다.
 */
import * as THREE from 'three';

/** 한 프레임에 찍는 도장 수 (넘치면 다음 프레임으로 미룬다) */
const BATCH = 16;
/** 가장 짙은 자국이 다 사라지는 데 걸리는 초 */
export const LIFE = 100;
const STEP = 2 / 255;

export interface Stamp { x: number; z: number; r: number; soot: number; pit: number; /** 5.91 하얗게 언 자리 */ frost?: number }

/** 폭발 크기와 땅에서 뜬 높이로 자국의 크기·짙기를 정한다. 공중 폭발은 남지 않는다 */
export function stampOf(x: number, z: number, size: number, above: number): Stamp | null {
  const near = 1 - Math.max(0, Math.min(1, (above - size * 0.6) / (2 + size * 2)));
  if (near <= 0.05 || size < 0.35) return null;
  const big = Math.min(1, Math.max(0, (size - 0.8) / 1.8)); // 작은 폭발은 그을리기만, 큰 폭발은 땅이 파인다
  return { x, z, r: 1.6 + Math.min(4, size) * 2.1, soot: near * (0.42 + 0.4 * Math.min(1, size / 2)), pit: near * big * 0.8 };
}

export class ScarMap {
  readonly target: THREE.WebGLRenderTarget;
  readonly rect: THREE.Vector4;
  private queue: Stamp[] = [];
  private scene = new THREE.Scene(); private cam = new THREE.Camera();
  private geo: THREE.InstancedBufferGeometry; private a: THREE.InstancedBufferAttribute; private b: THREE.InstancedBufferAttribute;
  private stamp: THREE.Mesh; private fade: THREE.Mesh;
  private born = false; private wait = 0; private left = 0;

  /** w·h: 장면 단위 지도 크기 */
  constructor(w: number, h: number, wide = 1024) {
    this.rect = new THREE.Vector4(0, 0, w, h);
    this.target = new THREE.WebGLRenderTarget(wide, Math.max(64, Math.round((wide * h) / w)), { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    const g = this.geo = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aS', this.a = new THREE.InstancedBufferAttribute(new Float32Array(BATCH * 4), 4)); g.setAttribute('aK', this.b = new THREE.InstancedBufferAttribute(new Float32Array(BATCH * 3), 3));
    this.a.setUsage(THREE.DynamicDrawUsage); this.b.setUsage(THREE.DynamicDrawUsage);
    const common = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } as const;
    this.stamp = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...common, blendEquation: THREE.AddEquation, uniforms: { rect: { value: this.rect } },
      vertexShader: /* glsl */ `attribute vec4 aS; attribute vec3 aK; uniform vec4 rect; varying vec2 p; varying vec4 k;
        void main() { p = position.xy * 1.15; k = vec4(aK.xy, aS.w, aK.z); gl_Position = vec4((aS.xy + p * aS.z - rect.xy) / rect.zw * 2.0 - 1.0, 0.0, 1.0); }`,
      fragmentShader: /* glsl */ `varying vec2 p; varying vec4 k;
        float h(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7)) + k.z * 7.0) * 43758.5453); }
        float n(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
        void main() {
          float d = length(p); vec2 u = p / max(d, 1e-3);
          // 바깥으로 튄 재: 방향마다 길이가 다르고, 덩어리로 끊긴다
          float ray = n(u * 5.0 + 9.0) * 0.6 + n(u * 13.0) * 0.4, spot = n(p * 6.0) * 0.6 + n(p * 14.0) * 0.4;
          float soot = smoothstep(0.55 + ray * 0.6, 0.1, d + (spot - 0.5) * 0.35) * (0.72 + spot * 0.4);
          float e = d + (n(u * 3.0 + 4.0) - 0.5) * 0.12 + (spot - 0.5) * 0.08;
          float pit = 1.0 - smoothstep(0.08, 0.42, e), rim = smoothstep(0.3, 0.44, e) * (1.0 - smoothstep(0.46, 0.66, e)) * (0.6 + spot * 0.7);
          float ice = smoothstep(0.98, 0.5, d + (ray - 0.5) * 0.4 + (spot - 0.5) * 0.35) * (0.55 + spot * 0.7);
          gl_FragColor = vec4(soot * k.x, pit * k.y, rim * k.y, ice * k.w);
        }`,
    }));
    this.fade = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      ...common, blendEquation: THREE.ReverseSubtractEquation,
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `void main() { gl_FragColor = vec4(${STEP.toFixed(6)}); }`,
    }));
    for (const m of [this.stamp, this.fade]) { m.frustumCulled = false; this.scene.add(m); }
  }

  add(s: Stamp | null): void { if (s && this.queue.length < 200) this.queue.push(s); }

  /** 예열: 전장 밖에 빈 도장을 찍고 한 번 지워, 첫 폭발 때 셰이더를 만드느라 멈칫하지 않게 한다. 아직 자국이 없을 때 부른다 */
  warm(r: THREE.WebGLRenderer): void { if (this.born) return; this.add({ x: -1e5, z: -1e5, r: 1, soot: 0, pit: 0 }); this.left = 1; this.wait = LIFE * STEP; this.update(r, 0); this.left = this.wait = 0; }

  /** 새 도장을 찍고 옛 자국을 옅게 한다. 할 일이 없으면 아무것도 그리지 않는다 */
  update(r: THREE.WebGLRenderer, dt: number): void {
    this.wait += dt; this.left -= dt;
    const n = Math.min(BATCH, this.queue.length), dim = this.left > 0 && this.wait >= LIFE * STEP;
    if (this.born && !n && !dim) return;
    if (n) this.left = LIFE + 5;
    for (let i = 0; i < n; i++) { const s = this.queue[i]; this.a.setXYZW(i, s.x, s.z, s.r, (s.x * 0.37 + s.z * 0.73) % 6.28); this.b.setXYZ(i, s.soot, s.pit, s.frost ?? 0); }
    this.queue.splice(0, n);
    this.a.needsUpdate = this.b.needsUpdate = n > 0; this.geo.instanceCount = n;
    this.stamp.visible = n > 0; this.fade.visible = dim; if (dim) this.wait = 0;
    const to = r.getRenderTarget(), auto = r.autoClear;
    r.setRenderTarget(this.target); r.autoClear = false;
    if (!this.born) { const c = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(); r.setClearColor(0x000000, 0); r.clear(true, false, false); r.setClearColor(c, al); this.born = true; }
    if (n || dim) r.render(this.scene, this.cam);
    r.autoClear = auto; r.setRenderTarget(to);
  }

  dispose(): void { this.target.dispose(); this.geo.dispose(); this.fade.geometry.dispose(); (this.stamp.material as THREE.Material).dispose(); (this.fade.material as THREE.Material).dispose(); }
}

/** 땅 셰이더 조각: 색을 칠한 뒤 */
export const SCAR_COLOR = /* glsl */ `
      vec2 scuv = (vWorldXZ - scarRect.xy) / scarRect.zw;
      vec4 scar = textureLod(scarTex, scuv, 0.0);
      if (scar.r + scar.g > 0.01) {
        float grit = clamp(dot(hgt, w) * 1.6, 0.0, 1.0);
        float sk = smoothstep(0.04, 0.95, scar.r * (1.25 - grit * 0.55));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.022, 0.019, 0.017) + diffuseColor.rgb * 0.1, sk * 0.76);
        diffuseColor.rgb *= 1.0 - min(1.0, scar.g) * 0.35;
        diffuseColor.rgb += diffuseColor.rgb * min(1.0, scar.b) * 0.55;
      }
      if (scar.a > 0.01) {
        float fk = smoothstep(0.02, 0.8, scar.a * (0.7 + clamp(dot(hgt, w) * 1.6, 0.0, 1.0) * 0.6));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.62, 0.74), fk * 0.72);
      }`;
/** 땅 셰이더 조각: 요철. 깊이 차이로 법선을 기울여 햇빛이 구덩이 안쪽 벽에 걸리게 한다 */
export const SCAR_NORMAL = /* glsl */ `
      if (scar.g + scar.b > 0.01) {
        vec2 sd = scarStep * 1.5;
        vec4 sx = textureLod(scarTex, scuv + vec2(sd.x, 0.0), 0.0), sz = textureLod(scarTex, scuv + vec2(0.0, sd.y), 0.0);
        vec2 slope = vec2((sx.b - sx.g) - (scar.b - scar.g), (sz.b - sz.g) - (scar.b - scar.g)) * 2.6;
        normal = normalize(normal - (viewMatrix * vec4(slope.x, 0.0, slope.y, 0.0)).xyz);
      }`;
