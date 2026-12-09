// 3.0 시안 — 효과: 연기·불·섬광·흙먼지(점 입자), 예광탄(선), 파편, 순간 조명
import * as THREE from 'three';
import { fbm } from './terrain';

function puffTexture(fire: boolean) {
  const s = 128; const cv = document.createElement('canvas'); cv.width = cv.height = s;
  const ctx = cv.getContext('2d')!; const img = ctx.createImageData(s, s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const dx = x / s - 0.5, dy = y / s - 0.5; const d = Math.hypot(dx, dy) * 2;
    const n = fbm(x * 0.06 + (fire ? 40 : 0), y * 0.06, 5);
    let a = Math.max(0, 1 - d) ** 1.3 * (0.35 + n * 1.1);
    a = Math.max(0, Math.min(1, a * (fire ? 1.4 : 1.25) - (fire ? 0.1 : 0.06)));
    const i = (y * s + x) * 4; const v = fire ? 255 : 170 + n * 85;
    img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = a * 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); return t;
}

interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; s0: number; s1: number; r: number; g: number; b: number; a: number; rot: number; drag: number; rise: number }

/** 점 입자 묶음. additive=true 면 빛(불·섬광), false 면 연기·먼지 */
class Particles {
  readonly points: THREE.Points;
  private list: P[] = [];
  private pos: Float32Array; private col: Float32Array; private size: Float32Array; private rot: Float32Array;
  private geo = new THREE.BufferGeometry();
  constructor(private max: number, additive: boolean, viewH: { value: number }) {
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max); this.rot = new Float32Array(max);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('pcolor', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('psize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('prot', new THREE.BufferAttribute(this.rot, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      uniforms: { tex: { value: puffTexture(additive) }, viewH, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute vec4 pcolor; attribute float psize; attribute float prot;
        varying vec4 vC; varying float vR; varying float vFog;
        uniform float viewH; uniform float fogDensity;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position,1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = psize * viewH * projectionMatrix[1][1] / -mv.z * 0.5;
          vC = pcolor; vR = prot;
          float d = -mv.z; vFog = 1.0 - exp(-fogDensity*fogDensity*d*d);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tex; uniform vec3 fogColor;
        varying vec4 vC; varying float vR; varying float vFog;
        void main(){
          vec2 p = gl_PointCoord - 0.5; float c = cos(vR), s = sin(vR);
          p = mat2(c,-s,s,c) * p + 0.5;
          vec4 t = texture2D(tex, p);
          ${additive ? 'gl_FragColor = vec4(vC.rgb * t.a * vC.a * (1.0 - vFog), 1.0);' : 'gl_FragColor = vec4(mix(vC.rgb * (0.75 + 0.35 * t.r), fogColor, vFog), t.a * vC.a);'}
        }`,
      transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(this.geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 3 : 2;
  }
  setFog(f: THREE.FogExp2) { const u = (this.points.material as THREE.ShaderMaterial).uniforms; u.fogColor.value.copy(f.color); u.fogDensity.value = f.density; }
  add(p: Partial<P> & { x: number; y: number; z: number }) {
    if (this.list.length >= this.max) this.list.shift();
    this.list.push({ vx: 0, vy: 0, vz: 0, age: 0, life: 1, s0: 1, s1: 2, r: 1, g: 1, b: 1, a: 1, rot: Math.random() * 6.28, drag: 0.6, rise: 0, ...p });
  }
  update(dt: number, wind: THREE.Vector2) {
    const L = this.list; let w = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; p.age += dt; if (p.age >= p.life) continue;
      const k = Math.exp(-p.drag * dt);
      p.vx = p.vx * k + wind.x * dt * 0.6; p.vz = p.vz * k + wind.y * dt * 0.6; p.vy = p.vy * k + p.rise * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += dt * 0.15;
      L[w++] = p;
    }
    L.length = w;
    for (let i = 0; i < w; i++) {
      const p = L[i]; const t = p.age / p.life;
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      const fade = Math.min(1, t * 8) * (1 - t) ** 1.2;
      this.col[i * 4] = p.r; this.col[i * 4 + 1] = p.g; this.col[i * 4 + 2] = p.b; this.col[i * 4 + 3] = p.a * fade;
      this.size[i] = p.s0 + (p.s1 - p.s0) * Math.sqrt(t); this.rot[i] = p.rot;
    }
    this.geo.setDrawRange(0, w);
    for (const k of ['position', 'pcolor', 'psize', 'prot']) (this.geo.attributes[k] as THREE.BufferAttribute).needsUpdate = true;
  }
}

interface Tracer { a: THREE.Vector3; b: THREE.Vector3; t: number; dur: number; len: number; color: THREE.Color }
interface Chunk { m: THREE.Matrix4; p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; age: number; s: number }

export class FX {
  readonly group = new THREE.Group();
  readonly viewH = { value: 900 };
  readonly smoke: Particles; readonly glow: Particles;
  private tracers: Tracer[] = [];
  private beams: { a: THREE.Vector3; b: THREE.Vector3; t: number; dur: number; color: THREE.Color }[] = [];
  private tracerGeo = new THREE.BufferGeometry(); private tracerPos = new Float32Array(400 * 6); private tracerCol = new Float32Array(400 * 6);
  private lights: { l: THREE.PointLight; t: number; dur: number; k: number }[] = [];
  private chunks: Chunk[] = []; private chunkMesh: THREE.InstancedMesh;
  wind = new THREE.Vector2(1.6, -0.6);
  constructor(private ground: (x: number, z: number) => number, nLights = 4) {
    this.smoke = new Particles(1400, false, this.viewH); this.glow = new Particles(700, true, this.viewH);
    this.group.add(this.smoke.points, this.glow.points);
    this.tracerGeo.setAttribute('position', new THREE.BufferAttribute(this.tracerPos, 3).setUsage(THREE.DynamicDrawUsage));
    this.tracerGeo.setAttribute('color', new THREE.BufferAttribute(this.tracerCol, 3).setUsage(THREE.DynamicDrawUsage));
    const tl = new THREE.LineSegments(this.tracerGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    tl.frustumCulled = false; this.group.add(tl);
    for (let i = 0; i < nLights; i++) { const l = new THREE.PointLight(0xffa860, 0, 40, 1.6); this.group.add(l); this.lights.push({ l, t: 0, dur: 0, k: 0 }); }
    this.chunkMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.25, 0), new THREE.MeshStandardMaterial({ color: 0x2b2724, roughness: 0.9 }), 300);
    this.chunkMesh.castShadow = true; this.chunkMesh.count = 0; this.group.add(this.chunkMesh);
  }
  setFog(f: THREE.FogExp2) { this.smoke.setFog(f); this.glow.setFog(f); }

  flash(p: THREE.Vector3, k: number, dur = 0.12, color = 0xffa860) {
    const s = this.lights.reduce((a, b) => (a.t / a.dur > b.t / b.dur || a.dur === 0 ? a : b));
    s.l.position.copy(p); s.l.color.setHex(color); s.t = 0; s.dur = dur; s.k = k;
  }
  muzzle(p: THREE.Vector3, dir: THREE.Vector3, big: boolean, color = 0xffb860) {
    const k = big ? 1 : 0.55; const c = new THREE.Color(color);
    if (!big) this.glow.add({ x: p.x, y: p.y, z: p.z, life: 0.05, s0: 2.2, s1: 1.2, r: 1, g: 0.95, b: 0.8, a: 1.6 }); // 작은 총도 하얀 심지가 번쩍
    for (let i = 0; i < (big ? 6 : 3); i++) this.glow.add({ x: p.x + dir.x * i * 0.5 * k, y: p.y + dir.y * i * 0.5 * k, z: p.z + dir.z * i * 0.5 * k, life: 0.07 + Math.random() * 0.05, s0: 2.6 * k, s1: 3.4 * k, r: c.r, g: c.g, b: c.b, a: 1.3 });
    if (big) {
      this.flash(p, 60, 0.12, color);
      for (let i = 0; i < 10; i++) this.smoke.add({ x: p.x, y: p.y, z: p.z, vx: dir.x * 9 + (Math.random() - 0.5) * 3, vy: 1 + Math.random(), vz: dir.z * 9 + (Math.random() - 0.5) * 3, drag: 2.4, life: 1.6 + Math.random(), s0: 1.2, s1: 4.5, r: 0.62, g: 0.6, b: 0.56, a: 0.55, rise: 0.6 });
      // 포구 폭풍에 날리는 흙먼지
      for (let i = 0; i < 6; i++) { const a = Math.random() * 6.28; this.smoke.add({ x: p.x, y: this.ground(p.x, p.z) + 0.3, z: p.z, vx: Math.cos(a) * 6, vy: 0.4, vz: Math.sin(a) * 6, drag: 2.5, life: 1.8, s0: 1.5, s1: 5, r: 0.55, g: 0.48, b: 0.38, a: 0.4 }); }
    }
  }
  /** 순간 광선(레일건): 바로 나타나 서서히 사라지고, 길을 따라 옅은 연기를 남긴다 */
  beam(a: THREE.Vector3, b: THREE.Vector3, color = 0xbfefff, dur = 0.45) {
    this.beams.push({ a: a.clone(), b: b.clone(), t: 0, dur, color: new THREE.Color(color) });
    const n = Math.min(14, Math.ceil(a.distanceTo(b) / 4));
    for (let i = 1; i < n; i++) { const q = a.clone().lerp(b, i / n); this.smoke.add({ x: q.x, y: q.y, z: q.z, vy: 0.3, drag: 1, life: 1.4 + Math.random() * 0.6, s0: 0.5, s1: 2.2, r: 0.75, g: 0.8, b: 0.86, a: 0.28 }); }
  }
  /** 에너지 무기 명중 불꽃 */
  spark(p: THREE.Vector3, color = 0x9fe8ff) {
    const c = new THREE.Color(color); this.flash(p, 50, 0.15, color);
    for (let i = 0; i < 10; i++) { const a = Math.random() * 6.28; this.glow.add({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * 9, vy: 2 + Math.random() * 6, vz: Math.sin(a) * 9, drag: 4, life: 0.25 + Math.random() * 0.2, s0: 1.4, s1: 0.3, r: c.r, g: c.g, b: c.b, a: 1.4 }); }
  }
  tracer(a: THREE.Vector3, b: THREE.Vector3, speed: number, color = 0xffc070, len = 6) {
    this.tracers.push({ a: a.clone(), b: b.clone(), t: 0, dur: a.distanceTo(b) / speed, len, color: new THREE.Color(color) });
  }
  explosion(p: THREE.Vector3, size = 1) {
    this.flash(p.clone().setY(p.y + 2), 140 * size, 0.35);
    for (let i = 0; i < 14 * size; i++) {
      const a = Math.random() * 6.28, u = Math.random();
      this.glow.add({ x: p.x, y: p.y + 0.6, z: p.z, vx: Math.cos(a) * 7 * u * size, vy: 3 + Math.random() * 6 * size, vz: Math.sin(a) * 7 * u * size, drag: 3, life: 0.35 + Math.random() * 0.35, s0: 2.5 * size, s1: 6 * size, r: 1, g: 0.55 + Math.random() * 0.2, b: 0.22, a: 1.1 });
    }
    for (let i = 0; i < 22 * size; i++) {
      const a = Math.random() * 6.28, u = Math.random();
      const dark = Math.random() < 0.6;
      this.smoke.add({ x: p.x, y: p.y + 0.5, z: p.z, vx: Math.cos(a) * 6 * u * size, vy: 2 + Math.random() * 7 * size, vz: Math.sin(a) * 6 * u * size, drag: 1.8, rise: 0.8, life: 2.4 + Math.random() * 2.5, s0: 2 * size, s1: (7 + Math.random() * 5) * size, r: dark ? 0.2 : 0.5, g: dark ? 0.19 : 0.45, b: dark ? 0.18 : 0.36, a: 0.75 });
    }
    for (let i = 0; i < 12 * size; i++) {
      const a = Math.random() * 6.28;
      this.chunks.push({ m: new THREE.Matrix4(), p: p.clone().setY(p.y + 0.5), v: new THREE.Vector3(Math.cos(a) * (4 + Math.random() * 8), 6 + Math.random() * 10, Math.sin(a) * (4 + Math.random() * 8)).multiplyScalar(Math.sqrt(size)), r: new THREE.Euler(), w: new THREE.Vector3(Math.random() * 9, Math.random() * 9, 0), age: 0, s: 0.6 + Math.random() * 1.4 });
    }
    if (this.chunks.length > 300) this.chunks.splice(0, this.chunks.length - 300);
  }
  /** 고인 불길(잔해) */
  fire(p: THREE.Vector3, dt: number, k = 1) {
    if (Math.random() < 12 * dt * k) this.glow.add({ x: p.x + (Math.random() - 0.5) * 1.6, y: p.y, z: p.z + (Math.random() - 0.5) * 1.6, vy: 2.5, drag: 0.5, life: 0.6 + Math.random() * 0.4, s0: 2.2 * k, s1: 0.8, r: 1, g: 0.5, b: 0.18, a: 0.9 });
    if (Math.random() < 7 * dt * k) this.smoke.add({ x: p.x, y: p.y + 1.5, z: p.z, vx: 0, vy: 3.2, drag: 0.35, rise: 0.4, life: 6 + Math.random() * 3, s0: 2.5, s1: 13, r: 0.13, g: 0.12, b: 0.12, a: 0.55 });
  }
  dust(p: THREE.Vector3, dt: number, rate = 8) {
    if (Math.random() < rate * dt) this.smoke.add({ x: p.x + (Math.random() - 0.5) * 2, y: p.y + 0.4, z: p.z + (Math.random() - 0.5) * 2, vy: 0.6, drag: 1, life: 2.2, s0: 1.5, s1: 5.5, r: 0.56, g: 0.49, b: 0.39, a: 0.32 });
  }

  update(dt: number) {
    this.smoke.update(dt, this.wind); this.glow.update(dt, this.wind);
    // 예광탄
    let n = 0; const keep: Tracer[] = [];
    const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
    for (const t of this.tracers) {
      t.t += dt; const u = t.t / t.dur; if (u > 1) continue; keep.push(t);
      const total = t.a.distanceTo(t.b);
      tmpA.lerpVectors(t.a, t.b, u); tmpB.lerpVectors(t.a, t.b, Math.max(0, u - t.len / total));
      if (n < 400) {
        this.tracerPos.set([tmpA.x, tmpA.y, tmpA.z, tmpB.x, tmpB.y, tmpB.z], n * 6);
        this.tracerCol.set([t.color.r * 3, t.color.g * 3, t.color.b * 3, 0, 0, 0], n * 6); n++;
      }
    }
    this.tracers = keep;
    this.beams = this.beams.filter((b) => (b.t += dt) < b.dur);
    for (const b of this.beams) {
      if (n >= 400) break; const k = (1 - b.t / b.dur) ** 2 * 4;
      this.tracerPos.set([b.a.x, b.a.y, b.a.z, b.b.x, b.b.y, b.b.z], n * 6);
      this.tracerCol.set([b.color.r * k, b.color.g * k, b.color.b * k, b.color.r * k, b.color.g * k, b.color.b * k], n * 6); n++;
    }
    this.tracerGeo.setDrawRange(0, n * 2);
    (this.tracerGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.tracerGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    for (const s of this.lights) { if (s.dur === 0) continue; s.t += dt; const u = s.t / s.dur; s.l.intensity = u < 1 ? s.k * (1 - u) ** 2 : 0; }
    // 파편
    const q = new THREE.Quaternion(), sc = new THREE.Vector3();
    let c = 0;
    for (const ch of this.chunks) {
      ch.age += dt;
      const g = this.ground(ch.p.x, ch.p.z);
      if (ch.p.y > g + 0.1) { ch.v.y -= 22 * dt; ch.p.addScaledVector(ch.v, dt); ch.r.x += ch.w.x * dt; ch.r.y += ch.w.y * dt; }
      else { ch.p.y = g + 0.1; ch.v.set(0, 0, 0); }
      if (ch.age > 9) continue;
      sc.setScalar(ch.s * Math.min(1, (9 - ch.age) / 2));
      ch.m.compose(ch.p, q.setFromEuler(ch.r), sc);
      this.chunkMesh.setMatrixAt(c++, ch.m);
    }
    this.chunks = this.chunks.filter((ch) => ch.age <= 9);
    this.chunkMesh.count = c; this.chunkMesh.instanceMatrix.needsUpdate = true;
  }
}
