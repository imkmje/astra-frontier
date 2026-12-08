// 3.0 시안 — 지형: 높이 함수, 재질 섞기(흙·바위·모래·그을음), 미니맵용 음영 그림
import * as THREE from 'three';

export const W = 340; // 동서 길이(m)
export const D = 230; // 남북 길이(m)

// ---- 값 잡음(value noise) ----
function hash(x: number, y: number) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x: number, y: number, oct = 5) {
  let s = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += amp * vnoise(x * f, y * f); f *= 2.03; amp *= 0.5; }
  return s;
}
const smooth = (a: number, b: number, t: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

// 진지 위치: 아군 기지(남서), 군체 둥지(북동), 포탄 구덩이
export const PLAYER_BASE = new THREE.Vector2(-80, 40);
export const HIVE = new THREE.Vector2(72, -46);
const CRATERS: [number, number, number][] = [[6, -2, 9], [-14, 10, 5], [24, 14, 4.5], [38, -20, 6], [-30, -18, 4]];

/** 높이(m). x: 동서, z: 남북(+z 가 남쪽, 화면 아래) */
export function heightAt(x: number, z: number) {
  let h = (fbm(x * 0.012 + 3.1, z * 0.012 - 7.4) - 0.5) * 22;
  h += (fbm(x * 0.05, z * 0.05, 3) - 0.5) * 3.4;
  h += (fbm(x * 0.16, z * 0.16, 2) - 0.5) * 0.7;
  // 대각선 능선(북서→남동)과 가운데 고개
  const t = (x * 0.55 + z * 0.84);
  const ridge = Math.exp(-((t + 6) ** 2) / 260) * 19 * (0.55 + 0.45 * fbm(x * 0.03, z * 0.03));
  const pass = 1 - 0.85 * Math.exp(-((x - 4) ** 2 + (z - 2) ** 2) / 900);
  h += ridge * pass;
  // 동쪽 고원
  h += smooth(60, 120, x) * smooth(40, -60, z) * 5;
  // 구덩이
  for (const [cx, cz, r] of CRATERS) {
    const d = Math.hypot(x - cx, z - cz) / r;
    if (d < 1.6) h += -Math.exp(-d * d * 2.2) * r * 0.45 + Math.exp(-((d - 1) ** 2) * 14) * r * 0.12;
  }
  // 기지 터는 평평하게
  for (const p of [PLAYER_BASE, HIVE]) {
    const d = Math.hypot(x - p.x, z - p.y);
    const k = smooth(34, 18, d);
    h = h * (1 - k) + (p === HIVE ? 3.5 : 0.6) * k;
  }
  return h;
}

/** 지형 메쉬 + 섞기 재질 */
export function buildTerrain(tex: TerrainTextures) {
  const segX = 340, segZ = 230;
  const geo = new THREE.PlaneGeometry(W, D, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const n = pos.count;
  const splat = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  const nor = geo.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i);
    const slope = 1 - nor.getY(i);
    const nz = fbm(x * 0.04 + 11, z * 0.04 - 5, 4);
    let rock = smooth(0.06, 0.2, slope + (nz - 0.5) * 0.12) + smooth(7, 11, y) * 0.6;
    let sand = smooth(-1.5, -5, y + (nz - 0.5) * 3) + smooth(0.55, 0.75, fbm(x * 0.02 - 40, z * 0.02 + 9, 3)) * 0.8;
    let burn = 0;
    for (const [cx, cz, r] of CRATERS) burn = Math.max(burn, smooth(r * 1.9, r * 0.6, Math.hypot(x - cx, z - cz) + (nz - 0.5) * 4));
    const dh = Math.hypot(x - HIVE.x, z - HIVE.y);
    burn = Math.max(burn, smooth(42, 20, dh + (nz - 0.5) * 14) * 0.9);
    rock = Math.min(1, rock); sand = Math.min(1, sand) * (1 - rock);
    const dirt = Math.max(0, 1 - rock - sand) + 0.05;
    splat.set([dirt, rock, sand, burn * 1.6], i * 4);
  }
  geo.setAttribute('splat', new THREE.BufferAttribute(splat, 4));

  const mat = new THREE.MeshStandardMaterial({
    map: tex.diff[0], normalMap: tex.nor[0], roughnessMap: tex.arm[0], aoMap: tex.arm[0],
    normalScale: new THREE.Vector2(1.1, 1.1), roughness: 1, metalness: 0, aoMapIntensity: 0.9,
  });
  mat.onBeforeCompile = (sh) => {
    tex.diff.forEach((t, i) => { sh.uniforms['tD' + i] = { value: t }; });
    tex.nor.forEach((t, i) => { sh.uniforms['tN' + i] = { value: t }; });
    tex.arm.forEach((t, i) => { sh.uniforms['tA' + i] = { value: t }; });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 splat;\nvarying vec4 vSplat;\nvarying vec2 vWorldXZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSplat = splat;\nvWorldXZ = position.xz;');
    const decl = [0, 1, 2, 3].map((i) => `uniform sampler2D tD${i}; uniform sampler2D tN${i}; uniform sampler2D tA${i};`).join('\n');
    // 섞기: 각 재질의 '높이'(밝기)를 더해 경계가 자갈 틈으로 스며들게 한다
    const weights = /* glsl */ `
      vec2 tuv = vMapUv;
      vec2 tuv2 = tuv * 0.37 + vec2(0.31, 0.17); // 반복 무늬 깨기용 두 번째 크기
      float macro = texture2D(tD0, vWorldXZ * 0.0021).g;
      vec4 hgt = vec4(texture2D(tA0, tuv).r, texture2D(tA1, tuv).r, texture2D(tA2, tuv).r, texture2D(tA3, tuv).r);
      vec4 sw = vSplat + hgt * 0.45;
      float mx = max(max(sw.x, sw.y), max(sw.z, sw.w)) - 0.28;
      vec4 w = max(sw - mx, 0.0); w /= (w.x + w.y + w.z + w.w + 1e-4);
    `;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vSplat;\nvarying vec2 vWorldXZ;\n' + decl)
      .replace('#include <map_fragment>', weights + /* glsl */ `
      vec3 c0 = mix(texture2D(tD0, tuv).rgb, texture2D(tD0, tuv2).rgb, 0.35);
      vec3 c1 = mix(texture2D(tD1, tuv).rgb, texture2D(tD1, tuv2).rgb, 0.3);
      vec3 c2 = texture2D(tD2, tuv).rgb;
      vec3 c3 = texture2D(tD3, tuv).rgb * vec3(0.9, 0.86, 0.84);
      vec3 col = c0 * w.x + c1 * w.y + c2 * w.z + c3 * w.w;
      col *= mix(0.8, 1.12, macro);
      col = mix(vec3(dot(col, vec3(0.3, 0.55, 0.15))), col, 0.62) * vec3(0.98, 0.97, 1.0); // 주황기 빼기
      diffuseColor.rgb *= col;
    `)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `
      float roughnessFactor = dot(vec4(texture2D(tA0, tuv).g, texture2D(tA1, tuv).g, texture2D(tA2, tuv).g, texture2D(tA3, tuv).g), w);
    `)
      .replace('#include <normal_fragment_maps>', /* glsl */ `
      vec3 mapN = (texture2D(tN0, tuv).xyz * w.x + texture2D(tN1, tuv).xyz * w.y + texture2D(tN2, tuv).xyz * w.z + texture2D(tN3, tuv).xyz * w.w) * 2.0 - 1.0;
      mapN.xy *= normalScale;
      normal = normalize( tbn * mapN );
    `);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

export interface TerrainTextures { diff: THREE.Texture[]; nor: THREE.Texture[]; arm: THREE.Texture[] }

export async function loadTerrainTextures(base: string): Promise<TerrainTextures> {
  const names = ['dry_ground_rocks', 'aerial_rocks_02', 'gravelly_sand', 'burned_ground_01'];
  const loader = new THREE.TextureLoader();
  const ld = (f: string, srgb: boolean) => loader.loadAsync(`${base}tex/${f}`).then((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(W / 9, D / 9); // 9m 마다 한 장
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
  const [diff, nor, arm] = await Promise.all([
    Promise.all(names.map((n) => ld(`${n}_diff.jpg`, true))),
    Promise.all(names.map((n) => ld(`${n}_nor.jpg`, false))),
    Promise.all(names.map((n) => ld(`${n}_arm.jpg`, false))),
  ]);
  return { diff, nor, arm };
}

/** 미니맵·브리핑 지도용 음영 지형도 */
export function drawTopo(cv: HTMLCanvasElement, opts: { contours?: boolean; tint?: string } = {}) {
  const w = cv.width, h = cv.height;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const H = (px: number, py: number) => heightAt((px / w - 0.5) * W, (py / h - 0.5) * D);
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const x = (px / w - 0.5) * W, z = (py / h - 0.5) * D;
    const e = heightAt(x, z);
    const dx = H(px + 1, py) - H(px - 1, py), dz = H(px, py + 1) - H(px, py - 1);
    const shade = Math.max(0, Math.min(1, 0.62 - dx * 0.09 - dz * 0.06));
    let r = 92 + e * 3.2, g = 86 + e * 2.8, b = 70 + e * 2;
    if (opts.contours) {
      const c = Math.abs(((e + 40) / 2.5) % 1 - 0.5);
      if (c > 0.46) { r += 30; g += 30; b += 26; }
    }
    const i = (py * w + px) * 4;
    img.data[i] = r * shade * 1.5; img.data[i + 1] = g * shade * 1.5; img.data[i + 2] = b * shade * 1.5; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}
