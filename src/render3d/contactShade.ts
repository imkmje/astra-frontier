/**
 * 5.72 맞닿은 곳 그늘: 물체가 땅에 닿는 곳과 틈새를 옅게 어둡게 한다.
 * 화면의 깊이 그림만 보고 계산하므로 병력이 늘어도 비용이 같다.
 *  ① 절반 해상도에서 점마다 둘레를 살펴 얼마나 가려졌는지 잰다
 *  ② 거리가 비슷한 이웃끼리만 섞어 얼룩을 없앤다
 *  ③ 원래 화면에 곱한다 (빛나는 효과는 어두워지지 않게 덜 곱한다)
 */
import * as THREE from 'three';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const MEASURE = /* glsl */ `
  uniform sampler2D tDepth; uniform vec2 px; uniform vec2 tanHalf; uniform float near; uniform float far; uniform float radius; uniform float gain; uniform vec2 full; varying vec2 vUv;
  float lin(vec2 uv){ float d = texture2D(tDepth, uv).x; return near * far / (far - d * (far - near)); }
  // 깊이 그림의 칸 한가운데로 맞춘다 (경계를 짚으면 가로줄이 생긴다)
  vec3 at(vec2 uv){ uv = (floor(uv * full) + 0.5) / full; float z = lin(uv); return vec3((uv * 2.0 - 1.0) * tanHalf * z, -z); }
  void main(){
    vec3 p = at(vUv); float z = -p.z;
    if (z > far * 0.5) { gl_FragColor = vec4(1.0, z, 0.0, 1.0); return; }
    // 가장자리에서 면 방향이 틀어지지 않게, 양옆 가운데 거리가 가까운 쪽을 쓴다
    vec3 l = p - at(vUv - vec2(px.x, 0.0)), r = at(vUv + vec2(px.x, 0.0)) - p;
    vec3 d = p - at(vUv - vec2(0.0, px.y)), u = at(vUv + vec2(0.0, px.y)) - p;
    vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
    // 4x4 칸마다 도는 각도를 달리한다 (②에서 4x4 로 섞으면 사라진다)
    vec2 c = mod(floor(gl_FragCoord.xy), 4.0);
    float turn = mod(c.x * 5.0 + c.y * 7.0 + c.x * c.y * 3.0, 16.0) / 16.0;
    vec2 span = radius / (tanHalf * z * 2.0);
    float sum = 0.0;
    for (int i = 0; i < TAPS; i++) {
      float k = (float(i) + 0.5 + turn * 0.5) / float(TAPS);
      float a = (float(i) * 2.3999632 + turn * 6.2831853);
      vec3 v = at(vUv + vec2(cos(a), sin(a)) * span * k) - p;
      float q = dot(v, v);
      // 0.5 보다 낮은 것(풀포기)은 그늘을 만들지 않는다
      float fall = max(0.0, 1.0 - q / (radius * radius));
      sum += fall * max(0.0, dot(v, n) - 0.5) / sqrt(q + 0.05);
    }
    gl_FragColor = vec4(clamp(1.0 - sum * gain / float(TAPS), 0.0, 1.0), z, 0.0, 1.0);
  }`;

const SMOOTH = /* glsl */ `
  uniform sampler2D tAo; uniform vec2 px; uniform float radius; varying vec2 vUv;
  void main(){
    vec2 c = texture2D(tAo, vUv).xy; float s = 0.0, w = 0.0;
    for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
      vec2 t = texture2D(tAo, vUv + (vec2(float(x), float(y)) - 1.5) * px).xy;
      float k = max(0.001, 1.0 - abs(t.y - c.y) / (radius * 0.5));
      s += t.x * k; w += k;
    }
    gl_FragColor = vec4(s / w, c.y, 0.0, 1.0);
  }`;

const APPLY = /* glsl */ `
  uniform sampler2D tDiffuse; uniform sampler2D tAo; uniform float strength; uniform bool only; varying vec2 vUv;
  void main(){
    vec4 c = texture2D(tDiffuse, vUv);
    float ao = texture2D(tAo, vUv).x;
    float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
    float k = strength * (1.0 - smoothstep(0.8, 1.8, lum));
    // 완전한 검정 대신 푸른 기가 도는 그늘
    c.rgb *= mix(vec3(1.0), mix(vec3(0.10, 0.12, 0.18), vec3(1.0), ao), k);
    gl_FragColor = only ? vec4(vec3(ao), 1.0) : c;
  }`;

export class ContactShadePass extends Pass {
  private measure: THREE.ShaderMaterial;
  private smooth: THREE.ShaderMaterial;
  private apply: THREE.ShaderMaterial;
  private quad = new FullScreenQuad();
  private a: THREE.WebGLRenderTarget;
  private b: THREE.WebGLRenderTarget;

  /** radius: 둘레를 살피는 거리(전장 단위), strength: 0~1 */
  constructor(private camera: THREE.PerspectiveCamera, radius: number, strength: number, taps = 10, only = false) {
    super();
    const rt = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.a = rt(); this.b = rt();
    const mat = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines = {}) =>
      new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false });
    this.measure = mat(MEASURE, { tDepth: { value: null }, px: { value: new THREE.Vector2() }, tanHalf: { value: new THREE.Vector2() }, near: { value: 1 }, far: { value: 100 }, radius: { value: radius }, gain: { value: 12 }, full: { value: new THREE.Vector2(1, 1) } }, { TAPS: taps });
    this.smooth = mat(SMOOTH, { tAo: { value: this.a.texture }, px: { value: new THREE.Vector2() }, radius: { value: radius } });
    this.apply = mat(APPLY, { tDiffuse: { value: null }, tAo: { value: this.b.texture }, strength: { value: strength }, only: { value: only } });
  }

  setSize(w: number, h: number): void {
    const hw = Math.max(1, Math.round(w / 2)), hh = Math.max(1, Math.round(h / 2));
    this.a.setSize(hw, hh); this.b.setSize(hw, hh);
    this.measure.uniforms.full.value.set(w, h);
    this.measure.uniforms.px.value.set(1 / hw, 1 / hh); this.smooth.uniforms.px.value.set(1 / hw, 1 / hh);
  }

  private draw(renderer: THREE.WebGLRenderer, m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): void {
    this.quad.material = m; renderer.setRenderTarget(to); this.quad.render(renderer);
  }

  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget): void {
    const u = this.measure.uniforms, t = Math.tan((this.camera.fov * Math.PI) / 360);
    u.tDepth.value = readBuffer.depthTexture; u.near.value = this.camera.near; u.far.value = this.camera.far; u.tanHalf.value.set(t * this.camera.aspect, t);
    this.draw(renderer, this.measure, this.a);
    this.draw(renderer, this.smooth, this.b);
    this.apply.uniforms.tDiffuse.value = readBuffer.texture;
    this.draw(renderer, this.apply, this.renderToScreen ? null : writeBuffer);
  }

  dispose(): void { this.a.dispose(); this.b.dispose(); this.measure.dispose(); this.smooth.dispose(); this.apply.dispose(); this.quad.dispose(); }
}
