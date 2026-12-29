/**
 * 5.76 한 장면을 화면에 올리는 순서. 예전에는 그늘·빛 번짐·밝기 맞춤·색보정이 저마다 화면 전체를 한 번씩 다시 그렸고,
 * 가장자리 다듬기(MSAA)도 그때마다 걸렸다. 이제는
 *  ① 전장만 다듬기를 걸어 그리고 → ② 그늘·번짐은 작은 그림으로 따로 재고 → ③ 마지막 한 번에 모두 합친다.
 */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ContactShade } from './contactShade';

const DIR_X = new THREE.Vector2(1, 0), DIR_Y = new THREE.Vector2(0, 1);

/** 빛 번짐: 번진 빛만 작은 그림으로 만든다 (원래 화면에는 손대지 않는다) */
class BloomOnly extends UnrealBloomPass {
  constructor(private readonly part: number) {
    super(new THREE.Vector2(256, 256), 0.42, 0.55, 0.92);
    // 5.43 안전장치: 계산 불능 점 하나가 빛 번짐을 타고 온 화면으로 퍼지지 않게 밝은 곳을 고르기 전에 지운다
    const hp = this.materialHighPassFilter;
    hp.fragmentShader = hp.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = texture2D( tDiffuse, vUv ); if (!(dot(texel.rgb, vec3(1.0)) < 1e4)) texel = vec4(0.0); if (cap > 0.0) { float peak = max(texel.r, max(texel.g, texel.b)); texel.rgb *= 1.0 - 0.24 * clamp((min(texel.g, texel.b) - texel.r) / max(peak, 0.001) * 1.6, 0.0, 1.0); peak = max(texel.r, max(texel.g, texel.b)); texel.rgb *= peak > cap * 0.5 ? cap * (1.0 - 0.5 * exp(1.0 - 2.0 * peak / cap)) / peak : 1.0; }').replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse; uniform float cap;');
    hp.uniforms.cap = { value: 0 };
  }
  /** 5.89 번질 빛의 상한 (본편). 상한의 절반부터 부드럽게 눌러, 폭발이 겹쳐도 화면 전체가 하얗게 덮이지 않는다 */
  // 5.171 푸른빛·청록빛은 눈의 밝기 셈에서 금빛보다 밝게 나와 훨씬 많이 번진다. 그만큼 눌러 병력의 모양이 빛에 묻히지 않게 한다 (본편만: cap > 0)
  ease(max: number): void { this.materialHighPassFilter.uniforms.cap.value = max; }
  /** 번질 빛의 밝기에 상한을 둔다 (아레나만 쓴다): 폭발 하나가 화면을 하얗게 덮거나 번짐의 네모난 끝이 드러나지 않는다 */
  cap(max: number, strength: number): void {
    const hp = this.materialHighPassFilter; this.strength = strength;
    hp.fragmentShader = hp.fragmentShader.replace('texel = vec4(0.0);', `texel = vec4(0.0); texel.rgb *= ${max.toFixed(2)} / max(${max.toFixed(2)}, max(texel.r, max(texel.g, texel.b)));`); hp.needsUpdate = true;
  }
  /** 빛 번짐은 흐릿해도 티가 안 나므로 낮은 해상도로 계산한다 */
  setSize(w: number, h: number): void { super.setSize(Math.max(1, Math.round(w * this.part)), Math.max(1, Math.round(h * this.part))); }
  private readonly fs = new FullScreenQuad();
  private draw(r: THREE.WebGLRenderer, m: THREE.Material, to: THREE.WebGLRenderTarget): void {
    r.setRenderTarget(to); r.clear(); this.fs.material = m; this.fs.render(r);
  }
  make(r: THREE.WebGLRenderer, from: THREE.Texture): THREE.Texture {
    const hp = this.materialHighPassFilter.uniforms;
    hp.tDiffuse.value = from; hp.luminosityThreshold.value = this.threshold;
    this.draw(r, this.materialHighPassFilter, this.renderTargetBright);
    let src = this.renderTargetBright;
    for (let i = 0; i < this.nMips; i++) {
      const m = this.separableBlurMaterials[i];
      m.uniforms.colorTexture.value = src.texture; m.uniforms.direction.value = DIR_X;
      this.draw(r, m, this.renderTargetsHorizontal[i]);
      m.uniforms.colorTexture.value = this.renderTargetsHorizontal[i].texture; m.uniforms.direction.value = DIR_Y;
      this.draw(r, m, this.renderTargetsVertical[i]);
      src = this.renderTargetsVertical[i];
    }
    const c = this.compositeMaterial.uniforms;
    c.bloomStrength.value = this.strength; c.bloomRadius.value = this.radius;
    this.draw(r, this.compositeMaterial, this.renderTargetsHorizontal[0]);
    return this.renderTargetsHorizontal[0].texture;
  }
  dispose(): void { super.dispose(); this.fs.dispose(); }
}

export interface GradeValues { /** 1: 밝고 차가운 색(얼음·물·푸른 빛)에는 밝은 곳 색조를 입히지 않는다 */ cool?: number; sat: number; contrast: number; lo: [number, number, number]; hi: [number, number, number] }

/** 합치기: 그늘 → 번진 빛 → 밝기 맞춤 → 색보정·주변부 어둡게·필름 낟알 */
const FINAL = /* glsl */ `
  uniform sampler2D tScene; uniform sampler2D tAo; uniform sampler2D tBloom; uniform float shade; uniform float bloom;
  #ifdef VEIL
    uniform sampler2D tVeil; uniform sampler2D tDepth; uniform mat4 unproj; uniform vec4 veilBox;
  #endif
  uniform float time; uniform float sat; uniform float contrast; uniform vec3 lo; uniform vec3 hi; uniform float cool; varying vec2 vUv;
  float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time) * 43758.5453); }
  void main(){
    gl_FragColor = vec4(texture2D(tScene, vUv).rgb, 1.0);
    #ifdef SHADE
      float ao = texture2D(tAo, vUv).x;
      // 빛나는 효과는 어두워지지 않게 덜 곱하고, 완전한 검정 대신 푸른 기가 도는 그늘을 쓴다
      float glow = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
      gl_FragColor.rgb *= mix(vec3(1.0), mix(vec3(0.10, 0.12, 0.18), vec3(1.0), ao), shade * (1.0 - smoothstep(0.8, 1.8, glow)));
    #endif
    #ifdef BLOOM
      gl_FragColor.rgb += texture2D(tBloom, vUv).rgb * bloom;
    #endif
    #ifdef VEIL
      // 점마다 깊이로 제 땅을 찾아, 우리 눈에 안 보이는 땅이면 푸르스름하게 어둡게 한다
      vec4 wp = unproj * vec4(vec3(vUv, texture2D(tDepth, vUv).x) * 2.0 - 1.0, 1.0);
      float sight = texture2D(tVeil, clamp((wp.xz / wp.w - veilBox.xy) / veilBox.zw, 0.0, 1.0)).x;
      #ifdef VEIL_OPEN
        sight = mix(sight, 0.72, smoothstep(-6.0, -16.0, wp.y / wp.w)); // 땅 아래의 별 하늘에는 안개가 지지 않는다
      #endif
      gl_FragColor.rgb = mix(mix(vec3(dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11))), gl_FragColor.rgb, 0.45) * vec3(0.25, 0.31, 0.42), gl_FragColor.rgb, smoothstep(0.0, 1.0, sight));
    #endif
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #ifdef GRADE
      vec3 c = gl_FragColor.rgb;
      float l = dot(c, vec3(0.299,0.587,0.114));
      c = mix(vec3(l), c, sat);
      // 5.95 화산처럼 노을빛을 입히는 전장에서 얼음까지 모래색이 되지 않게 한다
      vec3 h2 = mix(hi, vec3(dot(hi, vec3(0.299,0.587,0.114))), cool * smoothstep(-0.08, 0.04, c.b - c.r) * smoothstep(0.3, 0.55, l));
      c = mix(c * lo, c * h2, smoothstep(0.2,0.8,l));
      // 가운데 기울기는 contrast 그대로, 아주 밝거나 어두운 곳은 부드럽게 눌러 하얗게·까맣게 날아가지 않게 한다
      float k = sqrt(max(0.03, 3.0 * (contrast - 1.0)));
      c = 0.5 + 0.5 * tanh((clamp(c, 0.0, 1.2) * 2.0 - 1.0) * k) / tanh(k);
      vec2 d = vUv - 0.5; c *= 1.0 - dot(d,d) * 0.6;
      c += (rnd(vUv * 731.0) - 0.5) * 0.012;
      gl_FragColor = vec4(clamp(c,0.0,1.0), 1.0);
    #endif
  }`;

/** 전장을 담을 그림의 형식: 투명도가 필요 없으므로, 기기가 되면 절반 크기 형식을 쓴다 */
function sceneFormat(r: THREE.WebGLRenderer, samples: number): { format?: THREE.PixelFormat; type: THREE.TextureDataType } {
  const gl = r.getContext() as WebGL2RenderingContext, full = { type: THREE.HalfFloatType };
  try {
    if (!gl.getExtension('EXT_color_buffer_float')) return full;
    if (samples > 0) {
      const ok = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES) as Int32Array | null;
      if (!ok || !Array.from(ok).some((n) => n >= samples)) return full;
    }
    return { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type };
  } catch { return full; }
}

/** 맞닿은 그늘의 짙기를 켜고 끄는 쪽으로 조금씩 옮긴다. 한순간에 끄면 풀과 바위가 갑자기 밝아진다. 처음(-1)에는 곧바로 맞춘다 */
export const easeShade = (now: number, on: boolean, sec: number): number => (now < 0 ? (on ? 1 : 0) : on ? Math.min(1, now + sec / 0.8) : Math.max(0, now - sec / 0.8));

export class FramePipe {
  private deep = -1; private shadeAt = 0;
  readonly target: THREE.WebGLRenderTarget;
  readonly shade: ContactShade | null;
  readonly bloom: BloomOnly | null;
  readonly final: THREE.ShaderMaterial;
  /** 만화풍 화면의 윤곽선 (그 화면을 고른 때만) */
  private readonly ink: { mat: THREE.ShaderMaterial; to: THREE.WebGLRenderTarget } | null;
  private readonly quad = new FullScreenQuad();

  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly scene: THREE.Scene, private readonly camera: THREE.PerspectiveCamera, o: { samples: number; shadeTaps: number; bloom: number; grade: GradeValues | null; ink?: THREE.ShaderMaterial | null; lean?: boolean }) {
    this.target = new THREE.WebGLRenderTarget(1, 1, { ...(o.lean === false ? { type: THREE.HalfFloatType } : sceneFormat(renderer, o.samples)), samples: o.samples, resolveDepthBuffer: o.shadeTaps > 0 || !!o.ink });
    if (o.shadeTaps > 0 || o.ink) this.target.depthTexture = new THREE.DepthTexture(1, 1);
    this.shade = o.shadeTaps > 0 ? new ContactShade(camera, 4.2, 1, o.shadeTaps) : null;
    this.bloom = o.bloom > 0 ? new BloomOnly(o.bloom) : null;
    this.ink = o.ink ? { mat: o.ink, to: new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }) } : null;
    const g = o.grade;
    this.final = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: FINAL,
      defines: { ...(this.bloom ? { BLOOM: 1 } : {}), ...(g ? { GRADE: 1 } : {}) },
      uniforms: {
        tScene: { value: (this.ink?.to ?? this.target).texture }, tAo: { value: null }, tBloom: { value: null }, shade: { value: 1 }, bloom: { value: 1 }, time: { value: 0 },
        sat: { value: g?.sat ?? 1 }, cool: { value: g?.cool ?? 0 }, contrast: { value: g?.contrast ?? 1 }, lo: { value: new THREE.Vector3(...(g?.lo ?? [1, 1, 1])) }, hi: { value: new THREE.Vector3(...(g?.hi ?? [1, 1, 1])) },
      },
      depthTest: false, depthWrite: false,
    });
  }

  /** 전장의 안개 (아레나만 쓴다). tex 는 땅의 밝기, box 는 그 그림이 덮는 땅 (x, z, 너비, 길이). 첫 그림을 그리기 전에 부른다 */
  veil(tex: THREE.Texture, box: THREE.Vector4, open = false): void {
    if (!this.target.depthTexture) { this.target.depthTexture = new THREE.DepthTexture(1, 1); this.target.resolveDepthBuffer = true; }
    Object.assign(this.final.uniforms, { tVeil: { value: tex }, tDepth: { value: this.target.depthTexture }, unproj: { value: new THREE.Matrix4() }, veilBox: { value: box } });
    this.final.defines.VEIL = 1; if (open) this.final.defines.VEIL_OPEN = 1; this.final.needsUpdate = true;
  }

  setSize(w: number, h: number): void {
    this.target.setSize(w, h); this.shade?.setSize(w, h); this.bloom?.setSize(w, h);
    if (this.ink) { this.ink.to.setSize(w, h); this.ink.mat.uniforms.texel.value.set(1.6 / Math.max(1, w), 1.6 / Math.max(1, h)); }
  }

  /** 예열 중: 전장의 모든 물체를 그리되 화면 한 점만 칠한다. 셰이더 준비와 그림 올리기는 그대로 끝나고 칠하는 시간만 준다 */
  dab(on: boolean): void { this.target.scissorTest = on; if (on) this.target.scissor.set(this.target.width >> 1, this.target.height >> 1, 1, 1); else this.target.scissor.set(0, 0, this.target.width, this.target.height); }

  /** 맞닿은 그늘을 켠 마무리와 끈 마무리를 둘 다 준비한다. 버거워서 그늘을 끄는 바로 그때 새로 만들지 않게 (한 장면 이상 그린 뒤에 부른다) */
  spare(): void {
    if (!this.shade) return; const f = this.final, r = this.renderer, was = r.getRenderTarget(); this.quad.material = f; r.setRenderTarget(null);
    for (let i = 0; i < 2; i++) { if (f.defines.SHADE) delete f.defines.SHADE; else f.defines.SHADE = 1; f.needsUpdate = true; this.quad.render(r); }
    r.setRenderTarget(was);
  }

  render(time: number): void {
    const r = this.renderer, f = this.final, u = f.uniforms, t = performance.now();
    this.deep = easeShade(this.deep, !!this.shade?.enabled, Math.min(0.1, (t - this.shadeAt) / 1000)); this.shadeAt = t; const shade = !!this.shade && this.deep > 0;
    r.setRenderTarget(this.target); r.render(this.scene, this.camera);
    if (this.ink) {
      const k = this.ink.mat.uniforms; k.tDiffuse.value = this.target.texture; k.tDepth.value = this.target.depthTexture; k.near.value = this.camera.near; k.far.value = this.camera.far;
      this.quad.material = this.ink.mat; r.setRenderTarget(this.ink.to); this.quad.render(r);
    }
    if (shade) { u.tAo.value = this.shade!.measureFrom(r, this.target.depthTexture!); u.shade.value = this.shade!.strength * this.deep; }
    if (!!f.defines.SHADE !== shade) { if (shade) f.defines.SHADE = 1; else delete f.defines.SHADE; f.needsUpdate = true; }
    if (this.bloom) { u.tBloom.value = this.bloom.make(r, u.tScene.value); u.bloom.value = this.bloom.enabled ? 1 : 0; }
    u.time.value = time;
    if (u.unproj) (u.unproj.value as THREE.Matrix4).multiplyMatrices(this.camera.matrixWorld, this.camera.projectionMatrixInverse);
    this.quad.material = f; r.setRenderTarget(null); this.quad.render(r);
  }

  dispose(): void { this.target.dispose(); this.shade?.dispose(); this.bloom?.dispose(); this.ink?.to.dispose(); this.ink?.mat.dispose(); this.final.dispose(); this.quad.dispose(); }
}
