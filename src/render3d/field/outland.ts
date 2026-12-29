/**
 * 외전 아레나의 세 벌판(붉은 협곡 dusk · 깊은 숲 grove · 빙원 floe)의 땅 모양과 땅 빛깔.
 *  - 땅 모양: 싸움터 바깥만 손댄다. 붉은 협곡의 북쪽은 층진 절벽 두 단과 그 위의 턱이 된다
 *  - 땅 빛깔: 땅 재질(terrain3d)의 색이 정해진 뒤에 끼워 넣는 셰이더 조각. 여기 적힌 지형만 켜진다
 * 본편의 지형은 이 파일의 어떤 것도 쓰지 않는다.
 */

import type { Biome, TerrainDef, Vec2 } from '../../engine/types';
import type { BiomeDef } from '../biomes';

/** 땅 재질에 끼워 넣는 조각. body 는 calm(0~1: 돌 무늬 요철을 남기는 정도)을 꼭 정한다 */
export interface GroundPaint { id: string; pars: string; body: (w: number, d: number) => string }

/* ───────────── 땅 모양 ───────────── */

const ramp = (a: number, b: number, t: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

/** 붉은 협곡 북쪽 절벽 두 단의 높이 (m) */
export const SCARP = [8, 9] as const;
/** 절벽 밑동이 싸움터 북쪽 끝에서 물러난 거리 (m). 별문 뒤는 넉넉히 비운다 */
export function scarpAt(tier: 0 | 1, x: number): number {
  const near = 10.5 + 2.6 * Math.sin(x * 0.047 + 1.1) + 1.7 * Math.sin(x * 0.121 + 0.4) + 0.9 * Math.sin(x * 0.29);
  return tier ? near + 14 + 3.4 * Math.sin(x * 0.036 + 4) + 1.6 * Math.sin(x * 0.17 + 2) : near;
}

/** 싸움터 바깥의 땅 높이를 다시 빚는다. out: 가장자리에서 바깥으로 나간 거리 (안쪽이면 음수), h: 원래 높이 */
export function outland(biome: string | undefined, x: number, z: number, w: number, out: number, h: number): number {
  if (biome !== 'dusk' || out <= 0) return h;
  // 바깥 산을 낮은 모래 언덕으로 눕히고, 바람결을 따라 길게 물결치게 한다
  const wave = Math.sin(x * 0.11 + z * 0.19 + 1.6 * Math.sin(x * 0.031)) * 0.5 + 0.5;
  let low = Math.min(h, 3.4) + Math.max(0, h - 3.4) * 0.1 + wave * wave * 1.7 * ramp(2, 12, out);
  if (z < 0) for (const t of [0, 1] as const) low += SCARP[t] * ramp(1.2, 3.4, -z - scarpAt(t, x));
  else if (x < 0 || x > w) low += 6 * ramp(26, 32, out + 4 * Math.sin(z * 0.09));
  return h + (low - h) * ramp(0, 5, out);
}

/** 풀숲 바로 앞(남쪽)의 언덕은 이만큼만 솟는다 (비율) */
export const SHY_LIFT = 0.3;
/** 이 바위 언덕이 숨는 풀숲을 화면에서 가리는가. 내려다보는 각도에서 1m 는 북쪽으로 14px 를 가린다 */
export const shyHill = (t: Pick<TerrainDef, 'covers'>, poly: Vec2[]): boolean => {
  if (!t.covers?.length) return false;
  const xs = poly.map((v) => v.x), top = Math.min(...poly.map((v) => v.y)), x0 = Math.min(...xs), x1 = Math.max(...xs);
  return t.covers.some((b) => b.x + b.rx > x0 && b.x - b.rx < x1 && b.y < top && top - b.y < 110);
};

/* ───────────── 땅 빛깔 ───────────── */

const NOISE = /* glsl */ `
float olH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float olN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(olH(i), olH(i + vec2(1.0, 0.0)), f.x), mix(olH(i + vec2(0.0, 1.0)), olH(i + vec2(1.0, 1.0)), f.x), f.y); }
`;
const OUT = (w: number, d: number) => `float olOut = max(max(-vWorldXZ.x, vWorldXZ.x - ${w.toFixed(1)}), max(-vWorldXZ.y, vWorldXZ.y - ${d.toFixed(1)}));
      float olUp = dot(normalize(vNormal), viewMatrix[1].xyz), olL = dot(col, LUM);`;

export const PAINTS: Record<'dusk' | 'grove' | 'floe', GroundPaint> = {
  // 이른 아침 숲: 잎 사이로 든 볕은 따뜻하게 밝고, 나무 그늘은 푸르다
  grove: {
    id: 'grove', pars: NOISE,
    body: (w, d) => /* glsl */ `
      ${OUT(w, d)}
      float calm = 1.0;
      vec2 olP = vWorldXZ + vec2(sin(vWorldXZ.y * 0.31), sin(vWorldXZ.x * 0.27)) * 1.1;
      float olBig = olN(olP * 0.07 + 3.0), olLeaf = olN(vec2(olP.x * 0.34 + olP.y * 0.16, olP.y * 0.42) + fieldTime * vec2(0.03, 0.018));
      float olSun = smoothstep(0.5, 0.68, olBig * 0.62 + olLeaf * 0.42);
      float olDeep = smoothstep(2.0, 16.0, olOut);
      col = mix(col, vec3(olL) * vec3(0.8, 1.12, 0.58), 0.55); // 갈색 낙엽을 이끼 빛으로 누른다
      col *= mix(mix(vec3(0.66, 0.84, 0.98), vec3(1.34, 1.3, 0.86), olSun), vec3(0.6, 0.8, 0.8), olDeep * 0.85);`,
  },
  // 빙원: 바람이 쓸고 간 눈결, 눈이 벗겨진 자리의 푸른 얼음, 눈 덮인 산비탈
  floe: {
    id: 'floe', pars: NOISE,
    body: (w, d) => /* glsl */ `
      ${OUT(w, d)}
      float olRock = clamp(vSplat.y * 1.4, 0.0, 1.0);
      // 바위 비탈에도 눈이 앉는다. 가파른 자리에만 푸른 바위가 줄지어 드러난다
      float olBare = smoothstep(0.2, 0.42, 1.0 - olUp + (olN(vWorldXZ * 0.35) - 0.5) * 0.22) * olRock;
      vec3 olSnow = vec3(0.47, 0.53, 0.62);
      col = mix(col, mix(olSnow * (0.86 + olL * 0.5), vec3(olL) * vec3(0.72, 0.9, 1.25) + vec3(0.02, 0.04, 0.09), olBare), olRock);
      // 눈결: 바람을 따라 길게 누운 잔물결. 넓은 자리마다 세기가 다르다
      vec2 olW = vec2(vWorldXZ.x * 0.92 - vWorldXZ.y * 0.38, vWorldXZ.x * 0.38 + vWorldXZ.y * 0.92);
      float olBend = olN(olW * vec2(0.05, 0.11)), olLine = sin(olW.y * 1.55 + olBend * 15.0 + sin(olW.x * 0.16) * 1.3);
      float olDrift = olN(olW * vec2(0.035, 0.09) + 9.0);
      col *= 1.0 + (olLine * 0.5 + 0.5 * olLine * abs(olLine)) * 0.13 * smoothstep(0.3, 0.62, olDrift) * (1.0 - olBare);
      col = mix(col, col * vec3(0.76, 0.89, 1.05), smoothstep(0.6, 0.3, olDrift) * 0.85);
      // 눈이 벗겨진 자리: 결을 따라 길쭉하게 비치는 푸른 얼음
      float olIce = smoothstep(0.72, 0.86, olN(olW * vec2(0.055, 0.15) + 31.0) * 0.86 + olN(olW * vec2(0.5, 0.9)) * 0.14) * (1.0 - olRock) * smoothstep(3.0, -3.0, olOut);
      float olVein = smoothstep(0.045, 0.0, abs(olN(vWorldXZ * 0.33 + 4.0) - 0.5)) * 0.6;
      col = mix(col, mix(vec3(0.16, 0.3, 0.4), vec3(0.42, 0.55, 0.65), olVein * 0.6), olIce * 0.6);
      float calm = mix(1.0, 0.25 + 0.75 * olBare, olRock) * (1.0 - olIce * 0.7);`,
  },
  // 붉은 협곡: 바깥은 주황빛 모래 물결, 가파른 자리는 층진 붉은 바위
  dusk: {
    id: 'dusk', pars: NOISE,
    body: (w, d) => /* glsl */ `
      ${OUT(w, d)}
      float calm = 1.0;
      if (olOut > -9.0 || vSplat.y > 0.05) {
        float olY = cameraPosition.y - dot(viewMatrix[1].xyz, vViewPosition);
        float olK = max(smoothstep(-8.0, 1.0, olOut + (olN(vWorldXZ * 0.16) - 0.5) * 9.0) , clamp(vSplat.y * 1.3, 0.0, 1.0));
        float olSteep = smoothstep(0.1, 0.32, 1.0 - olUp);
        // 모래 물결: 언덕을 따라 휘는 잔줄. 가까운 곳만 또렷하다
        float olBend = olN(vWorldXZ * 0.045), olRip = sin(vWorldXZ.x * 0.95 + vWorldXZ.y * 1.7 + olBend * 22.0);
        vec3 olSand = mix(vec3(0.33, 0.17, 0.092), vec3(0.45, 0.255, 0.14), smoothstep(0.25, 0.75, olN(vWorldXZ * 0.07 + 5.0))) * (0.82 + olL * 0.75) * (1.0 + olRip * 0.07);
        // 층: 굵은 띠와 얇은 띠가 번갈아 난다
        float olS = olY + (olN(vWorldXZ * 0.12) - 0.5) * 0.9, olBand = sin(olS * 2.1) * 0.6 + sin(olS * 5.3 + 1.0) * 0.4;
        vec3 olCliff = mix(vec3(0.25, 0.085, 0.045), vec3(0.47, 0.22, 0.12), smoothstep(-0.5, 0.6, olBand)) * (0.7 + olL * 1.1);
        col = mix(col, mix(olSand, olCliff, olSteep), olK);
        calm = mix(1.0, 0.45 + 0.55 * olSteep, olK);
      }`,
  },
};

/** 땅 재질의 조각(fragment)에 빛깔을 끼워 넣는다 */
export function paintGround(glsl: string, p: GroundPaint, w: number, d: number): string {
  return glsl
    .replace('#include <common>', `#include <common>\n${p.pars}`)
    .replace('diffuseColor.rgb *= col * groundTint;', `${p.body(w, d)}\n      diffuseColor.rgb *= col * groundTint;`)
    .replace('normal = normalize( tbn * mapN );', 'mapN.xy *= calm; normal = normalize( tbn * mapN );');
}

/* ───────────── 빛과 공기 ───────────── */

/** 세 전장의 빛·공기·흩뿌리는 양. 지형 정보(biomes.ts)의 값을 여기 적힌 것만 덮는다 */
type Air = Partial<Omit<BiomeDef, 'dress'>> & { dress?: Partial<NonNullable<BiomeDef['dress']>> };
const AIR: Partial<Record<Biome, Air>> = {
  grove: {
    grade: { lo: [0.84, 0.97, 1.12], hi: [1.12, 1.04, 0.84], sat: 1.02, con: 1.04 }, fog: 0x86a8a0, fogK: 1.1,
    sun: { color: 0xffe0a0, k: 4.5, dir: [-90, 70, 60] }, hemi: { sky: 0x9cc4dc, ground: 0x34382a, k: 0.42 }, exposure: 0.92, tint: [0.62, 0.7, 0.5],
    // 나무와 덤불은 아레나가 따로 심는다 (arena/land.ts)
    dress: { leaves: undefined, caps: undefined, cap: [0.1, 0.17, 0.05], rockTint: [1.2, 1.22, 1.04], grass: { root: 0x1c3a20, tips: [0x4a7a38, 0x5c8a3e, 0x3c6c40, 0x74934a], density: 0.8 }, motes: { color: 0xfff0b0, count: 260, size: 0.2, fall: -0.1, drift: 0.5 } },
  },
  floe: { sand: -0.15, burn: 0, dress: { leaves: undefined, spires: { color: 0x9adcff, glow: 0.3, count: 22, size: 2.1 } } },
  dusk: {},
};
export function airOut(all: Record<Biome, BiomeDef>): Record<Biome, BiomeDef> {
  for (const [k, a] of Object.entries(AIR) as Array<[Biome, Air]>) all[k] = { ...all[k], ...a, paint: PAINTS[k as keyof typeof PAINTS], dress: { ...all[k].dress!, ...a.dress } };
  return all;
}
