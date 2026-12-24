// 3.0 시안 — 효과: 연기·불·섬광·흙먼지(점 입자), 예광탄(선), 파편, 순간 조명
import * as THREE from 'three';
import { CELL, puffMaterial } from '../render3d/puffs';
import { upload } from '../render3d/lean';

interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; s0: number; s1: number; r: number; g: number; b: number; a: number; rot: number; drag: number; rise: number; /** 그림 칸 (puffs.ts) */ cell: number; /** 줄일 차례 0~1 */ turn?: number; /** 뜨거움 0~1: 연기는 속에서 불빛이 비치다 식고, 빛은 불꽃으로 그린다 */ heat: number; spin: number }

/** 점 입자 묶음. additive=true 면 빛(불·섬광), false 면 연기·먼지 */
class Particles {
  readonly points: THREE.Points;
  private list: P[] = [];
  /** 넓은 조각을 이 몫만큼만 남긴다 (1 = 그대로). 줄어드는 조각은 스르르 작아진다 */
  share = 1; private made = 0;
  private pos: Float32Array; private col: Float32Array; private size: Float32Array; private rot: Float32Array; private ext: Float32Array;
  private geo = new THREE.BufferGeometry();
  constructor(private max: number, private additive: boolean, viewH: { value: number }) {
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max); this.rot = new Float32Array(max); this.ext = new Float32Array(max * 3);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('pcolor', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('psize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('prot', new THREE.BufferAttribute(this.rot, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('pext', new THREE.BufferAttribute(this.ext, 3).setUsage(THREE.DynamicDrawUsage));
    const mat = puffMaterial(additive, viewH);
    this.points = new THREE.Points(this.geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 3 : 2;
  }
  setFog(f: THREE.FogExp2) { const u = (this.points.material as THREE.ShaderMaterial).uniforms; u.fogColor.value.copy(f.color); u.fogDensity.value = f.density; }
  setSun(d: THREE.Vector3) { (this.points.material as THREE.ShaderMaterial).uniforms.sunDir.value.copy(d).normalize(); }
  /** 살아 있는 조각들이 칠하는 넓이의 합 (부담 점검용, 제곱미터) */
  get area(): number { let n = 0; for (const p of this.list) n += (p.s0 + (p.s1 - p.s0) * Math.sqrt(p.age / p.life)) ** 2; return n; }
  add(p: Partial<P> & { x: number; y: number; z: number }) {
    if (this.list.length >= this.max) this.list.shift();
    this.list.push({ vx: 0, vy: 0, vz: 0, age: 0, life: 1, s0: 1, s1: 2, r: 1, g: 1, b: 1, a: 1, rot: Math.random() * 6.28, drag: 0.6, rise: 0, heat: 0, spin: Math.random() * 0.5 - 0.25, cell: this.additive ? CELL.soft : Math.floor(Math.random() * CELL.puffs), ...p });
  }
  update(dt: number, wind: THREE.Vector2) {
    const L = this.list; let w = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; p.age += dt; if (p.age >= p.life) continue;
      const k = Math.exp(-p.drag * dt);
      p.vx = p.vx * k + wind.x * dt * 0.6; p.vz = p.vz * k + wind.y * dt * 0.6; p.vy = p.vy * k + p.rise * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += dt * p.spin;
      L[w++] = p;
    }
    L.length = w;
    for (let i = 0; i < w; i++) {
      const p = L[i]; const t = p.age / p.life;
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      const fade = Math.min(1, t * 8) * (1 - t) ** 1.2;
      this.col[i * 4] = p.r; this.col[i * 4 + 1] = p.g; this.col[i * 4 + 2] = p.b; this.col[i * 4 + 3] = p.a * fade;
      this.size[i] = p.s0 + (p.s1 - p.s0) * Math.sqrt(t); if (this.share < 1 && this.size[i] > 2.2) this.size[i] *= Math.min(1, Math.max(0, (this.share - (p.turn ??= (this.made++ * 0.7548776662) % 1) * 0.88) / 0.12)); this.rot[i] = p.rot;
      // 불꽃은 끝까지 밝다가 가장자리부터 꺼지고, 연기는 앞쪽 3분의 1 동안 식는다
      this.ext[i * 3] = p.cell; this.ext[i * 3 + 1] = t; this.ext[i * 3 + 2] = this.additive ? p.heat : p.heat * Math.max(0, 1 - t * 3);
      if (this.additive && p.heat > 0) this.col[i * 4 + 3] = p.a * Math.min(1, t * 10) * (1 - t * t);
    }
    this.geo.setDrawRange(0, w);
    for (const k of ['position', 'pcolor', 'psize', 'prot', 'pext']) upload(this.geo.attributes[k] as THREE.BufferAttribute, w);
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
  setSun(d: THREE.Vector3) { this.smoke.setSun(d); }
  /** 지형의 흙빛: 폭발이 걷어 올리는 먼지 색 */
  readonly soil = new THREE.Color(0.5, 0.45, 0.36);
  private tongue(): number { return CELL.tongue + Math.floor(Math.random() * CELL.tongues); }

  /** 5.89 순간 조명의 세기 (밝은 땅에서는 낮춘다) */
  flashK = 1;
  /** 5.89 켜져 있는 순간 조명이 많을수록 새 조명을 줄인다: 여럿이 한꺼번에 터져도 땅이 하얗게 타지 않는다 */
  flashShare = false;

  flash(p: THREE.Vector3, k: number, dur = 0.12, color = 0xffa860) {
    k *= this.flashK;
    if (this.flashShare) { let on = 0; for (const s of this.lights) if (s.t < s.dur) on += s.l.intensity * Math.exp(-s.l.position.distanceTo(p) / 25); k /= 1 + on / 60; }
    const s = this.lights.reduce((a, b) => (a.t / a.dur > b.t / b.dur || a.dur === 0 ? a : b));
    s.l.position.copy(p); s.l.color.setHex(color); s.t = 0; s.dur = dur; s.k = k;
  }
  muzzle(p: THREE.Vector3, dir: THREE.Vector3, big: boolean, color = 0xffb860) {
    const k = big ? 1 : 0.55; const c = new THREE.Color(color);
    if (!big) this.glow.add({ x: p.x, y: p.y, z: p.z, life: 0.05, s0: 2.2, s1: 1.2, r: 1, g: 0.95, b: 0.8, a: 1.6 }); // 작은 총도 하얀 심지가 번쩍
    for (let i = 0; i < (big ? 6 : 3); i++) this.glow.add({ x: p.x + dir.x * i * 0.5 * k, y: p.y + dir.y * i * 0.5 * k, z: p.z + dir.z * i * 0.5 * k, life: 0.07 + Math.random() * 0.05, s0: 2.6 * k, s1: 3.4 * k, r: c.r, g: c.g, b: c.b, a: 1.3 });
    if (big) {
      this.flash(p, 60, 0.12, color);
      for (let i = 0; i < 6; i++) this.smoke.add({ heat: 0.7, x: p.x, y: p.y, z: p.z, vx: dir.x * 9 + (Math.random() - 0.5) * 3, vy: 1 + Math.random(), vz: dir.z * 9 + (Math.random() - 0.5) * 3, drag: 2.4, life: 1.6 + Math.random(), s0: 1.2, s1: 4.5, r: 0.62, g: 0.6, b: 0.56, a: 0.55, rise: 0.6 });
      // 포구 폭풍에 날리는 흙먼지
      for (let i = 0; i < 4; i++) { const a = Math.random() * 6.28; this.smoke.add({ x: p.x, y: this.ground(p.x, p.z) + 0.3, z: p.z, vx: Math.cos(a) * 6, vy: 0.4, vz: Math.sin(a) * 6, drag: 2.5, life: 1.8, s0: 1.5, s1: 5, r: this.soil.r, g: this.soil.g, b: this.soil.b, a: 0.45 }); }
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
    // 5.78 불덩이 → 속이 붉은 검은 연기 → 식으며 뜯겨 흩어지는 연기. 땅에서는 흙먼지가 낮게 퍼진다
    const add = (k: number, f: (a: number, u: number) => void): void => { for (let i = 0; i < k; i++) f(Math.random() * 6.28, Math.sqrt(Math.random())); };
    // 5.98 아홉 장이 한 점에서 겹쳐 하얀 공이 되던 것: 처음부터 흩어 놓고, 하얗게 달아오르는 속은 몇 장만
    add(9 * size, (a, u) => this.glow.add({ cell: Math.floor(Math.random() * CELL.puffs), heat: Math.random() ** 2, x: p.x + Math.cos(a) * 1.5 * u * size, y: p.y + 0.6 + Math.random() * 1.2 * size, z: p.z + Math.sin(a) * 1.5 * u * size, vx: Math.cos(a) * 7 * u * size, vy: 3 + Math.random() * 6 * size, vz: Math.sin(a) * 7 * u * size, drag: 3, life: 0.4 + Math.random() * 0.4, s0: 2.2 * size, s1: 5.4 * size, r: 1, g: 0.34 + Math.random() * 0.14, b: 0.06, a: 0.42 }));
    add(10 * size, (a, u) => { const v = 0.13 + Math.random() ** 2 * 0.2; this.smoke.add({ heat: 0.55 + Math.random() * 0.45, x: p.x, y: p.y + 0.8, z: p.z, vx: Math.cos(a) * 5 * u * size, vy: 3 + Math.random() * 7 * size, vz: Math.sin(a) * 5 * u * size, drag: 1.7, rise: 0.9, life: 2.4 + Math.random() * 2.4, s0: 2.2 * size, s1: (7.5 + Math.random() * 5) * size, r: v, g: v * 0.96, b: v * 0.93, a: 0.85 }); });
    add(5 * size, (a) => this.smoke.add({ x: p.x, y: p.y + 0.3, z: p.z, vx: Math.cos(a) * 11 * size, vy: 0.6, vz: Math.sin(a) * 11 * size, drag: 2.6, rise: 0.2, life: 1.6 + Math.random() * 1.2, s0: 1.8 * size, s1: 6.5 * size, r: this.soil.r, g: this.soil.g, b: this.soil.b, a: 0.55 }));
    for (let i = 0; i < 12 * size; i++) {
      const a = Math.random() * 6.28;
      this.chunks.push({ m: new THREE.Matrix4(), p: p.clone().setY(p.y + 0.5), v: new THREE.Vector3(Math.cos(a) * (4 + Math.random() * 8), 6 + Math.random() * 10, Math.sin(a) * (4 + Math.random() * 8)).multiplyScalar(Math.sqrt(size)), r: new THREE.Euler(), w: new THREE.Vector3(Math.random() * 9, Math.random() * 9, 0), age: 0, s: 0.6 + Math.random() * 1.4 });
    }
    if (this.chunks.length > 300) this.chunks.splice(0, this.chunks.length - 300);
  }
  /** 고인 불길(잔해): 위로 핥는 불꽃 혀 몇 가닥과, 밑동이 붉은 굵은 연기 기둥 */
  fire(p: THREE.Vector3, dt: number, k = 1) {
    // 낮고 넓은 불 바닥 위로 크고 작은 혀가 겹쳐 오른다
    if (Math.random() < 20 * dt * k) { const z0 = (1.1 + Math.random() ** 2 * 1.7) * k, r = Math.random() * 6.28, d = Math.sqrt(Math.random()) * 1.5 * k; this.glow.add({ cell: this.tongue(), heat: 1, rot: Math.random() * 0.7 - 0.35, spin: 0, x: p.x + Math.cos(r) * d, y: p.y + z0 * 0.35, z: p.z + Math.sin(r) * d, vy: 1.8, drag: 0.5, life: 0.35 + Math.random() * 0.4, s0: z0, s1: z0 * 1.5, r: 1, g: 0.38, b: 0.08, a: 0.8 }); }
    if (Math.random() < 5 * dt * k) this.glow.add({ x: p.x, y: p.y + 0.4, z: p.z, life: 0.6, s0: 3.4 * k, s1: 4.2 * k, r: 1, g: 0.36, b: 0.08, a: 0.3 });
    if (Math.random() < 1.5 * dt * k) this.glow.add({ x: p.x, y: p.y + 1, z: p.z, vx: Math.random() * 3 - 1.5, vy: 4 + Math.random() * 3, vz: Math.random() * 3 - 1.5, drag: 0.4, life: 1.4, s0: 0.5, s1: 0.15, r: 1, g: 0.6, b: 0.25, a: 1.3 }); // 불티
    this.smolder(p, dt, k, 4.5, 0.8);
  }
  /** 불은 없이 피어오르는 연기: 포탄 자리, 꺼져 가는 잔해 */
  smolder(p: THREE.Vector3, dt: number, k = 1, rate = 3, heat = 0) {
    if (Math.random() < rate * dt * k) this.smoke.add({ heat, x: p.x + (Math.random() - 0.5) * k, y: p.y + 1.2, z: p.z + (Math.random() - 0.5) * k, vy: 3.2, drag: 0.35, rise: 0.4, life: (heat ? 5 : 3) + Math.random() * 2, s0: 1.8 * k, s1: (heat ? 11 : 6) * k, r: 0.17, g: 0.16, b: 0.155, a: heat ? 0.62 : 0.38 });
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
