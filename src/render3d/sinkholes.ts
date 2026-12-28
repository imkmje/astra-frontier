/**
 * 5.187 무너진 구덩이: 땅에 난 구멍 속이 실제로 들여다보인다.
 * 땅 위에 덮은 둥근 판 한 장이, 보는 방향으로 땅속까지 눈길을 따라 내려가 벽과 바닥을 찾아 그린다
 * (땅을 정말로 파지 않으므로 지형과 부딪침 계산은 그대로다). 둘레에는 깨져 기운 땅 조각이 놓인다.
 */
import * as THREE from 'three';
import type { BattleState, TunnelDef } from '../engine/types';
import { PIT_MAX, plantU } from './field/plantWeather';

const S = 0.1, RINGS = 12, SEG = 40, CHUNKS = 30;
/** 열리는 데, 다시 메워지는 데 걸리는 시간(초) */
const OPEN = 0.45, CLOSE = 1.4;
/** 구덩이 깊이(m)를 반지름으로 나눈 값 */
const DEEP = 0.85;

const NOISE = /* glsl */ `
  float shHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float shNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(shHash(i), shHash(i + vec2(1, 0)), f.x), mix(shHash(i + vec2(0, 1)), shHash(i + vec2(1, 1)), f.x), f.y); }
  // 들쭉날쭉한 테두리: 방향마다 다른 반지름 (0.84 ~ 1.0)
  float shEdge(vec2 d) { return 0.84 + 0.11 * shNoise(d * 2.6 + shSeed) + 0.05 * shNoise(d * 9.0 + shSeed); }`;

interface Pit { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; u: { shC: { value: THREE.Vector3 }; shR: { value: number }; shK: { value: number }; shSeed: { value: number } }; chunks: THREE.InstancedMesh; key: number }

function pitMaterial(u: Pit['u'], soil: THREE.Color): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, { shSoil: { value: soil } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 shW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nshW = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 shW; uniform vec3 shC; uniform float shR, shK, shSeed; uniform vec3 shSoil;\n${NOISE}`)
      .replace('#include <map_fragment>', /* glsl */ `
        vec2 q0 = (shW.xz - shC.xz) / shR;
        float r0 = length(q0), e0 = shEdge(q0 / max(r0, 1e-3)) * shK;
        if (r0 > e0) discard;
        vec3 vd = normalize(shW - cameraPosition);
        vec3 st = vec3(vd.x, 1.0, vd.z) / max(0.12, -vd.y);          // 한 단위 내려갈 때의 옆걸음
        float D = ${DEEP.toFixed(2)} * shK, dep = 0.0, stepD = D / 14.0, wall = 0.0;
        vec2 q = q0;
        for (int i = 0; i < 14; i++) {
          float nd = dep + stepD; vec2 nq = q0 + st.xz * nd; float rr = length(nq);
          // 벽은 아래로 갈수록 좁아지고, 층마다 조금씩 턱이 진다
          float lim = shEdge(nq / max(rr, 1e-3)) * shK * (1.0 - 0.34 * nd / D) - 0.035 * step(0.5, fract(nd * 7.0 + shNoise(nq * 5.0) * 0.6));
          if (rr > lim) { wall = 1.0; float a = 0.0, b = stepD;
            for (int j = 0; j < 4; j++) { float c = (a + b) * 0.5; vec2 cq = q0 + st.xz * (dep + c); float cr = length(cq); if (cr > shEdge(cq / max(cr, 1e-3)) * shK * (1.0 - 0.34 * (dep + c) / D)) b = c; else a = c; }
            dep += a; q = q0 + st.xz * dep; break; }
          dep = nd; q = nq;
        }
        float ang = atan(q.y, q.x), k = dep / D;
        // 겉흙 → 자갈 섞인 흙 → 검은 바위. 층의 경계는 물결친다
        float lay = k + (shNoise(vec2(ang * 4.0, k * 3.0) + shSeed) - 0.5) * 0.16;
        vec3 soil = mix(shSoil, shSoil * vec3(0.62, 0.55, 0.50), smoothstep(0.08, 0.16, lay));
        soil = mix(soil, vec3(0.085, 0.075, 0.075), smoothstep(0.38, 0.52, lay));
        float grain = shNoise(vec2(ang * 22.0, dep * 26.0)) * 0.6 + shNoise(vec2(ang * 60.0, dep * 60.0)) * 0.4;
        if (wall < 0.5) { soil = vec3(0.075, 0.062, 0.058); grain = shNoise(q * 14.0) * 0.6 + shNoise(q * 34.0) * 0.4; }
        soil *= 0.55 + grain * 0.9;
        float dark = exp(-3.1 * k) * 0.95 + 0.05;                       // 깊을수록 빛이 닿지 않는다
        dark *= mix(0.72, 1.0, smoothstep(0.0, 0.05, dep));             // 턱 바로 밑 그늘
        diffuseColor.rgb = soil * dark;
        vec3 shN = wall > 0.5 ? normalize(vec3(-q.x, 0.55 * length(q) + (grain - 0.5) * 0.3, -q.y)) : normalize(vec3((shNoise(q * 9.0) - 0.5) * 0.9, 1.0, (shNoise(q * 9.0 + 7.0) - 0.5) * 0.9));
        // 바닥 갈라진 틈에만 아주 옅은 불씨
        float vein = 1.0 - abs(shNoise(q * 6.0 + shSeed) * 2.0 - 1.0);
        float ember = (1.0 - wall) * smoothstep(0.86, 1.0, vein) * smoothstep(0.35, 0.75, shNoise(q * 2.2 + shSeed + 3.0));`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(shN, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(0.30, 0.05, 0.02) * ember * shK;');
  };
  m.customProgramCacheKey = () => 'sinkhole';
  return m;
}

export class Sinkholes {
  readonly group = new THREE.Group();
  private readonly pits: Pit[] = [];
  private readonly soil: THREE.Color;
  private readonly rock: THREE.MeshStandardMaterial;
  private readonly chunk: THREE.BufferGeometry;

  constructor(tint: [number, number, number], private readonly ground: (x: number, z: number) => number, private readonly swallow?: (x: number, z: number, r: number) => void) {
    plantU.pitN.value = 0;
    this.soil = new THREE.Color(0.27 * tint[0], 0.2 * tint[1], 0.145 * tint[2]);
    this.rock = new THREE.MeshStandardMaterial({ color: this.soil.clone().multiplyScalar(0.95), roughness: 1, flatShading: true });
    this.chunk = new THREE.DodecahedronGeometry(1, 0);
    // 반듯한 다면체로 보이지 않게 꼭짓점을 어긋나게 한다 (같은 자리의 꼭짓점은 같은 만큼)
    const v = this.chunk.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < v.count; i++) { const h = Math.sin(Math.round(v.getX(i) * 50) * 12.9 + Math.round(v.getY(i) * 50) * 78.2 + Math.round(v.getZ(i) * 50) * 37.7) * 43758.5, k = 0.72 + (h - Math.floor(h)) * 0.5; v.setXYZ(i, v.getX(i) * k, v.getY(i) * k, v.getZ(i) * k); }
    this.chunk.computeVertexNormals();
    this.group.userData.noShadow = true;
    // 하나는 미리 땅 밑에 두어, 첫 구덩이가 열릴 때 셰이더를 만드느라 멈칫하지 않게 한다
    const p = this.make(); this.pits.push(p);
    p.mesh.position.set(0, -60, 0); p.chunks.position.set(0, -60, 0);
  }

  private make(): Pit {
    const geo = new THREE.BufferGeometry(), n = RINGS * SEG + 1, ix: number[] = [];
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const nor = new Float32Array(n * 3); for (let i = 0; i < n; i++) nor[i * 3 + 1] = 1; geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    for (let s = 0; s < SEG; s++) { const t = (s + 1) % SEG; ix.push(0, 1 + t, 1 + s); for (let r = 0; r < RINGS - 1; r++) { const a = 1 + r * SEG + s, b = 1 + r * SEG + t, c = a + SEG, d = b + SEG; ix.push(a, b, c, b, d, c); } }
    geo.setIndex(ix);
    const u = { shC: { value: new THREE.Vector3() }, shR: { value: 1 }, shK: { value: 1 }, shSeed: { value: 0 } };
    const mat = pitMaterial(u, this.soil), mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.frustumCulled = false;
    const chunks = new THREE.InstancedMesh(this.chunk, this.rock, CHUNKS); chunks.frustumCulled = false; chunks.castShadow = chunks.receiveShadow = true;
    this.group.add(mesh, chunks);
    return { mesh, mat, u, chunks, key: -1 };
  }

  /** 땅속 길 입구: 늘 열려 있는 작은 굴. 아직 닫힌 입구는 돌무더기로 막혀 있다가, 열리면 돌이 둘레로 치워지고 굴이 드러난다 */
  private mouths: Array<{ p: Pit; tn: TunnelDef; x: number; z: number; r: number; k: number }> = [];
  addMouths(list: readonly TunnelDef[]): void {
    for (const tn of list) for (const at of [tn.a, tn.b]) {
      const p = this.make(), r = tn.radius * 0.48; p.key = Infinity;
      this.lay(p, at.x * S, at.y * S, r * S, (at.x * 0.37 + at.y * 0.73) % 17, !!tn.openAfter); this.swallow?.(at.x * S, at.y * S, r * S);
      this.mouths.push({ p, tn, x: at.x, z: at.y, r, k: tn.openAfter ? 0 : 1 });
      p.mesh.visible = !tn.openAfter;
    }
  }

  /** 구덩이 자리에 맞춰 판과 둘레 조각을 땅 모양대로 얹는다 */
  private lay(p: Pit, x: number, z: number, R: number, seed: number, heap = false): void {
    const a = p.mesh.geometry.getAttribute('position') as THREE.BufferAttribute, y0 = this.ground(x, z);
    a.setXYZ(0, x, y0 + 0.05, z);
    for (let r = 0; r < RINGS; r++) for (let s = 0; s < SEG; s++) { const q = s / SEG * Math.PI * 2, d = (r + 1) / RINGS * R, px = x + Math.cos(q) * d, pz = z + Math.sin(q) * d; a.setXYZ(1 + r * SEG + s, px, this.ground(px, pz) + 0.05, pz); }
    a.needsUpdate = true;
    p.mesh.position.set(0, 0, 0); p.chunks.position.set(0, 0, 0);
    p.u.shC.value.set(x, y0, z); p.u.shR.value = R; p.u.shSeed.value = seed;
    let k = Math.floor(Math.abs(seed) * 977) + 13; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
    const o = new THREE.Object3D();
    for (let i = 0; i < CHUNKS; i++) {
      const q = heap ? i * 2.4 : (i + rnd() * 0.7) / CHUNKS * Math.PI * 2, d = heap ? R * Math.sqrt(i / CHUNKS) * 0.9 : R * (0.93 + rnd() * 0.17), px = x + Math.cos(q) * d, pz = z + Math.sin(q) * d, big = R * (heap ? 0.24 - 0.13 * (d / R) + rnd() * 0.07 : 0.035 + rnd() * rnd() * 0.085);
      o.position.set(px, this.ground(px, pz) + (heap ? R * 0.2 * (1 - d / R) : -big * 0.12), pz);
      o.rotation.set(rnd() * 0.5, -q, 0.35 + rnd() * 0.5); // 바깥으로 들린 땅 조각
      if (heap) { o.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); o.scale.set(big, big * 0.8, big * (0.8 + rnd() * 0.4)); } else o.scale.set(big * 1.5, big * 0.55, big * (1 + rnd()));
      o.updateMatrix(); p.chunks.setMatrixAt(i, o.matrix);
    }
    p.chunks.instanceMatrix.needsUpdate = true;
  }

  update(state: BattleState): void {
    for (const m of this.mouths) {
      if (m.k >= 1 || state.objectiveCompletedAt[m.tn.openAfter!] === undefined) continue;
      if (m.k === 0) { this.lay(m.p, m.x * S, m.z * S, m.r * S, m.p.u.shSeed.value); m.p.mesh.visible = true; }
      m.k = Math.min(1, m.k + 0.03); m.p.u.shK.value = Math.max(0.05, 1 - (1 - m.k) ** 3);
    }
    const live = state.p3?.holes.filter((h) => h.hit && h.openUntil > h.hitAt && state.time < h.openUntil) ?? [];
    if (!live.length && !this.pits.some((p) => p.key >= 0)) { this.mow(0); return; }
    const keyOf = (h: { pos: { x: number; y: number }; hitAt: number }) => h.hitAt + h.pos.x * 1e-5 + h.pos.y * 1e-9;
    for (const p of this.pits) if (p.key >= 0 && !live.some((h) => keyOf(h) === p.key)) { p.key = -1; p.mesh.visible = p.chunks.visible = false; }
    let n = 0;
    for (const h of live) {
      const key = keyOf(h);
      let p = this.pits.find((q) => q.key === key);
      if (!p) {
        p = this.pits.find((q) => q.key < 0) ?? (this.pits.push(this.make()), this.pits[this.pits.length - 1]);
        p.key = key; this.lay(p, h.pos.x * S, h.pos.y * S, h.radius * S, (h.pos.x * 0.37 + h.pos.y * 0.73) % 17);
        this.swallow?.(h.pos.x * S, h.pos.y * S, h.radius * S);
      }
      const inn = Math.min(1, (state.time - h.hitAt) / OPEN), out = Math.min(1, (h.openUntil - state.time) / CLOSE);
      const k = (1 - (1 - inn) ** 3) * out * out * (3 - 2 * out);
      p.u.shK.value = Math.max(0.02, k); p.mesh.visible = k > 0.03;
      p.chunks.visible = k > 0.12;
      if (n < PIT_MAX) plantU.pitAt.value[n++].set(h.pos.x * S, h.pos.y * S, h.radius * S * 0.95 * k);
    }
    this.mow(n);
  }

  /** 굴 입구 둘레의 풀도 치운다 (구덩이 n 개 뒤에 이어 적는다) */
  private mow(n: number): void {
    for (const m of this.mouths) if (n < PIT_MAX) plantU.pitAt.value[n++].set(m.x * S, m.z * S, m.r * S * 0.95 * (1 - (1 - m.k) ** 3));
    plantU.pitN.value = n;
  }

  dispose(): void { plantU.pitN.value = 0; for (const p of [...this.pits, ...this.mouths.map((m) => m.p)]) { p.mesh.geometry.dispose(); p.mat.dispose(); p.chunks.dispose(); } this.rock.dispose(); this.chunk.dispose(); }
}
