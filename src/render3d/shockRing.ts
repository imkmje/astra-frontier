/**
 * 5.90 폭발 충격파: 땅 높낮이를 따라 퍼지는 고리.
 * 앞쪽 가장자리는 얇고 뜨겁게, 그 뒤로는 흙먼지가 끌려가며 옅어진다. 방향마다 짙기가 달라 매끈한 판처럼 보이지 않는다.
 */
import * as THREE from 'three';

const SEG = 48;
/** 고리를 이루는 겹 (반지름 비율). 안쪽은 먼지 꼬리, 바깥은 뜨거운 앞날 */
const LOOPS = [0.34, 0.62, 0.84, 1];

let shader: THREE.ShaderMaterial | null = null;
function material(soil: THREE.Color, fog: THREE.FogExp2): THREE.ShaderMaterial {
  shader ??= new THREE.ShaderMaterial({
    uniforms: { u: { value: 1 }, seed: { value: 0 }, soil: { value: new THREE.Color() }, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 p; varying float fogK; uniform float fogDensity;
      void main() { p = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = -mv.z; fogK = 1.0 - exp(-fogDensity * fogDensity * d * d); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `varying vec2 p; varying float fogK; uniform float u, seed; uniform vec3 soil, fogColor;
      float h(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7)) + seed) * 43758.5453); }
      float n(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
      void main() {
        float d = length(p); vec2 a = p / max(d, 1e-3);
        float ray = n(a * 3.0 + 7.0) * 0.55 + n(a * 9.0) * 0.45, puff = n(p * 7.0 - a * u * 3.0) * 0.6 + n(p * 17.0) * 0.4;
        float k = (d - 0.34) / 0.66 - (ray - 0.5) * 0.12;                         // 0 = 꼬리 끝, 1 = 앞날
        float tail = smoothstep(0.0, 0.8, k) * (1.0 - smoothstep(0.86, 0.97, k)); // 먼지
        float edge = smoothstep(0.62, 0.86, k) * (1.0 - smoothstep(0.86, 0.96, k)); // 뜨거운 앞날
        float left = 1.0 - u;
        float dust = tail * (0.25 + 0.95 * puff) * (0.45 + 0.75 * ray) * left * min(1.0, u * 5.0) * 0.62;
        vec3 heat = mix(vec3(1.0, 0.36, 0.1), vec3(1.0, 0.82, 0.52), left * left) * edge * (0.35 + 0.9 * ray) * left * left * left * 1.5;
        gl_FragColor = vec4((mix(soil * (0.7 + 0.5 * puff), fogColor, fogK) * dust) + heat * (1.0 - fogK), dust);
      }`,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const m = shader.clone();
  m.uniforms.soil.value = soil; m.uniforms.fogColor.value = fog.color; m.uniforms.fogDensity.value = fog.density;
  return m;
}

export class ShockRing {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** 진행 0~1. 1 이면 쉬는 고리 */
  get done(): number { return this.t / this.dur; }
  private t = 1; private dur = 1; private r = 1; private x = 0; private z = 0;
  private pos: THREE.BufferAttribute;

  constructor(private ground: (x: number, z: number) => number, soil: THREE.Color, fog: THREE.FogExp2) {
    const g = new THREE.BufferGeometry(), uv: number[] = [], ix: number[] = [], W = SEG + 1;
    for (const k of LOOPS) for (let i = 0; i <= SEG; i++) { const a = (i / SEG) * Math.PI * 2; uv.push(Math.cos(a) * k, Math.sin(a) * k); }
    for (let l = 0; l < LOOPS.length - 1; l++) for (let i = 0; i < SEG; i++) { const a = l * W + i, b = a + W; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    this.pos = new THREE.BufferAttribute(new Float32Array(LOOPS.length * W * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
    this.mesh = new THREE.Mesh(g, material(soil, fog));
    this.mesh.visible = false; this.mesh.renderOrder = 1; // 연기·불꽃보다 먼저 그린다
  }

  start(x: number, z: number, size: number): void {
    this.x = x; this.z = z; this.t = 0; this.dur = 0.5 + size * 0.18; this.r = 5 + size * 7;
    this.mesh.material.uniforms.seed.value = Math.random() * 50;
    this.mesh.visible = true; this.lay(0);
  }

  update(dt: number): void {
    if (!this.mesh.visible) return;
    this.t += dt;
    if (this.t >= this.dur) { this.mesh.visible = false; return; }
    this.lay(this.t / this.dur);
  }

  /** 지금 반지름에 맞춰 꼭짓점을 땅 위에 얹는다 */
  private lay(u: number): void {
    const R = 0.4 + (1 - (1 - u) ** 3) * this.r, a = this.pos.array as Float32Array, uv = this.mesh.geometry.attributes.uv.array;
    for (let i = 0, n = this.pos.count; i < n; i++) {
      const x = this.x + uv[i * 2] * R, z = this.z + uv[i * 2 + 1] * R;
      a[i * 3] = x; a[i * 3 + 1] = this.ground(x, z) + 0.22; a[i * 3 + 2] = z;
    }
    this.pos.needsUpdate = true;
    const s = this.mesh.geometry.boundingSphere!; s.center.set(this.x, this.ground(this.x, this.z), this.z); s.radius = R + 6;
    this.mesh.material.uniforms.u.value = u;
  }
}
