/**
 * 지도별 3D 분위기 (2.5.0): 안개·햇빛·땅 재질 비율·흩뿌릴 식물/결정.
 * 기본은 같은 재질 네 장(흙·바위·모래·그을음)을 비율과 색감만 바꿔 쓴다.
 * 3.38~3.39: 임무 지도 여덟 곳은 모두 고유 재질(tex)을 쓰고, 화면 색감의 주황 안개·햇빛을 덮어쓰지 않는다.
 */
import type { Biome } from '../engine/types';
import type { DressDef } from './field/dress';
import type { GroundLook } from './terrain3d';
import { type GroundPaint, airOut } from './field/outland';

export interface BiomeDef {
  fog: number; fogK: number;
  sun: { color: number; k: number; dir: [number, number, number] };
  hemi: { sky: number; ground: number; k: number };
  exposure: number; env: number;
  /** 5.89 폭발·포구 불빛이 땅을 밝히는 세기. 땅이 밝은 지형은 조금만 비춰도 하얗게 타므로 낮춘다 (없으면 1) */
  flash?: number;
  /** 땅 재질 비율 보정 (+면 늘림) */
  sand: number; rock: number; burn: number;
  /** 땅 색 곱 */
  tint: [number, number, number];
  /** 5.74 마지막 색 보정: 그늘 색·밝은 곳 색(곱)·진하기·명암(화면 방향 값에 곱) */
  grade: { cool?: number; lo: [number, number, number]; hi: [number, number, number]; sat: number; con: number };
  flora: { count: number; color: number };
  crystals: number;
  trees: number;
  /** 땅 재질 넷 [바닥, 비탈 바위, 모래, 넷째] — 없으면 기본 황무지 재질 */
  tex?: [string, string, string, string];
  /** 땅 사진을 반으로 줄인 것(tex/half)으로 쓴다. 멀리서 내려다보는 외전 아레나의 전장은 이걸로도 같은 그림이 나온다 (scripts/arena/ground.py) */
  half?: boolean;
  /** 넷째 재질 틈의 빛 (선형 RGB) */
  glow?: [number, number, number];
  /** 바위 모델 색 (회색조로 바꾼 뒤 곱한다) — 없으면 원래 사암색 */
  rockTint?: [number, number, number];
  /** 하늘 빛(반사·주변광) 사진 hdri/<이름>_1k.hdr — 없으면 마른 호수 */
  hdri?: string;
  /** 4.37 유닛만 밝히는 세기 (어두운 지도일수록 크게) */
  unitLift?: number;
  /** 5.45 맵 바깥과 골짜기가 산·바닥이 아니라 별이 보이는 허공이다 */
  airy?: boolean;
  /** 5.46 바위 언덕 대신 집이 들어선 도시. 켠 거울탑만큼 밝아진다 */
  city?: boolean;
  /** 외전 아레나의 도시: 켠 거울탑을 세지 않고 이만큼(0~1)만 창과 거울이 빛나는 채로 둔다 */
  dusk?: number;
  /** 5.47 선주의 기록 회당과 문. 깨운 기록·문의 힘만큼 밝아진다 */
  hall?: boolean;
  /** 5.48 검은 유리 벌판. 돌려준 빛만큼 해가 뜬다 */
  plain?: boolean;
  /** 5.42 새 전장 꾸미기 (절벽·풀·나무·자원지). 있는 지형만 새 모습으로 그린다 */
  dress?: DressDef;
  /** 외전 아레나의 바닥: 넓은 얼룩과 큰 판석 (terrain3d 의 GroundLook). 본편 지형에는 없다 */
  ground?: GroundLook;
  /** 외전 아레나의 땅 빛깔 (field/outland.ts). 본편 지형에는 없다 */
  paint?: GroundPaint;
}

const BASE: BiomeDef = {
  fog: 0x9a96a0, fogK: 1,
  sun: { color: 0xffeedd, k: 4.4, dir: [-130, 62, 40] },
  hemi: { sky: 0xb0c0d8, ground: 0x4a4040, k: 0.24 },
  exposure: 0.95, env: 0.34,
  sand: 0, rock: 0, burn: 0, tint: [1, 1, 1],
  grade: { lo: [0.93, 0.98, 1.04], hi: [1.05, 1, 0.92], sat: 1, con: 1 },
  flora: { count: 0, color: 0xb46cff }, crystals: 0, trees: 1,
};

/** 외계 밀림 */
const JUNGLE: BiomeDef = { ...BASE, flash: 0.55, grade: { cool: 1, lo: [0.76, 0.98, 1.1], hi: [1.05, 1.03, 0.88], sat: 1, con: 1 }, unitLift: 0.2, hdri: 'mossy_forest', tex: ['forest_leaves_02', 'mossy_rock', 'brown_mud_leaves_01', 'leafy_grass'], fog: 0x6e8a78, fogK: 1.35, sun: { color: 0xfff2d0, k: 3.9, dir: [-110, 66, 50] }, hemi: { sky: 0xa8d8c0, ground: 0x2c3c28, k: 0.34 }, sand: 0.2, burn: 0.4, tint: [0.62, 0.82, 0.6], flora: { count: 90, color: 0x4dffc8 }, crystals: 0, trees: 2.6, rockTint: [0.46, 0.58, 0.42], dress: {
    rock: { cuts: 9, strata: 0.2, cracks: 0.5 }, rockTint: [1.05, 1.15, 0.95], cap: [0.09, 0.14, 0.045], capK: 0.75,
    grass: { root: 0x1e3a1c, tips: [0x4c7a34, 0x5e8a3a, 0x3e6c3c, 0x78984a], density: 2.3 },
    leaves: { root: 0x142a16, tints: [0x3e6a34, 0x4a7a3a, 0x2e5a3a, 0x5a7a34], bushes: 0.42, trees: 130, thicket: 70 },
    caps: { color: 0x4a6a78, glow: 0x3fe8b8, count: 40, size: 2.2 }, detile: true, soft: 0.35,
    trail: { tint: [1.5, 1.35, 1.2], slot: 2 }, motes: { color: 0xa8ffd8, count: 170, size: 0.17, fall: -0.1, drift: 0.4 },
  } };

export const BIOMES: Record<Biome, BiomeDef> = {
  // 마른 호수 바닥: 거북등처럼 갈라진 흰 소금기 진흙, 밝고 흐린 하늘 (포위망 사수)
  dust: { ...BASE, flash: 0.35, grade: { cool: 1, lo: [0.95, 0.97, 1.04], hi: [1.07, 1, 0.93], sat: 0.98, con: 1 }, tex: ['mud_cracked_dry_03', 'rock_boulder_dry', 'aerial_sand', 'dry_mud_field_001'], fog: 0xc8c0b8, fogK: 0.85, sun: { color: 0xfff6ea, k: 4.2, dir: [-120, 66, 40] }, hemi: { sky: 0xc0cce0, ground: 0x807468, k: 0.36 }, exposure: 0.8, sand: 0.15, burn: 0.15, tint: [0.9, 0.89, 0.9], trees: 0.4, rockTint: [0.74, 0.72, 0.7], dress: {
    rock: { cuts: 9, strata: 0.3, cracks: 0.6 }, rockTint: [1.75, 1.6, 1.4], cap: [0.42, 0.35, 0.26], capK: 0.6,
    grass: { root: 0x6e5c34, tips: [0xb09a5c, 0xc2ac6c, 0x9a8a50], density: 0.55 }, bare: { color: 0x6a5a48, count: 26 },
    trail: { tint: [2.5, 2.35, 2.1] }, motes: { color: 0xfff0d8, count: 130, size: 0.13, fall: 0.05, drift: 2.6 },
  } },
  // 초원: 누런 풀과 자갈길, 맑은 하늘 (열차/수송 궤도 방어)
  steppe: { ...BASE, flash: 0.4, grade: { cool: 1, lo: [0.9, 1, 1.02], hi: [1.07, 1.03, 0.86], sat: 1.06, con: 1 }, hdri: 'mpumalanga_veld', tex: ['rocky_terrain_02', 'rock_ground', 'aerial_grass_rock', 'gravel_road'], fog: 0xa8b8b0, sun: { color: 0xfff2d8, k: 4.5, dir: [-120, 70, 50] }, hemi: { sky: 0xb0d0e8, ground: 0x4a5038, k: 0.3 }, sand: 0.45, burn: 0.25, tint: [0.76, 0.84, 0.66], flora: { count: 0, color: 0xb46cff }, trees: 1.6, rockTint: [0.6, 0.6, 0.56] , dress: {
    rock: { cuts: 9, strata: 0.35, cracks: 0.5 }, rockTint: [1.4, 1.34, 1.24], cap: [0.13, 0.165, 0.045], capK: 0.7,
    grass: { root: 0x48521e, tips: [0x76893a, 0x8d9a42, 0xaaa254, 0x648036], density: 2.1 },
    leaves: { root: 0x25300f, tints: [0x5c6c34, 0x6f7840, 0x4e6034, 0x80804a], bushes: 0.12, trees: 90 },
    trail: { tint: [1.42, 1.34, 1.2] }, motes: { color: 0xfff2c4, count: 150, size: 0.16, fall: 0.12, drift: 0.9 },
  } },
  // 붉은 협곡: 붉은 흙과 밝은 사암 절벽, 낮고 뜨거운 해 (협곡 돌파)
  canyon: { ...BASE, flash: 0.5, grade: { cool: 1, lo: [0.88, 0.94, 1.12], hi: [1.1, 1, 0.84], sat: 1.03, con: 1 }, tex: ['red_laterite_soil_stones', 'sandstone_cracks', 'red_dirt_mud_01', 'brown_mud_rocks_01'], fog: 0xb08a70, fogK: 1.05, sun: { color: 0xffd8b0, k: 4.6, dir: [-140, 48, 30] }, hemi: { sky: 0xc8b8b0, ground: 0x4a2c20, k: 0.28 }, rock: 0.22, sand: 0.15, burn: 0.15, tint: [1.05, 0.98, 0.94], trees: 0.5, rockTint: [0.78, 0.46, 0.32], dress: {
    rock: { cuts: 7, strata: 1, cracks: 0.45 }, rockTint: [1.95, 1.02, 0.62], cap: [0.3, 0.13, 0.07], capK: 0.55,
    grass: { root: 0x5e4422, tips: [0x9a8660, 0xa8946a, 0x867450], density: 0.5 }, leaves: { root: 0x3a3618, tints: [0x7a7440, 0x8a7c44, 0x6a6a3a], bushes: 0.16, trees: 0 }, bare: { color: 0x5a4030, count: 22 },
    trail: { tint: [2.3, 1.75, 1.5] }, motes: { color: 0xffd0a0, count: 140, size: 0.13, fall: 0.05, drift: 3.0 },
  } },
  // 결정 평원: 잿빛 고운 먼지 벌판, 차가운 청보랏빛 공기, 결정 무리가 곳곳에 솟았다
  crystal: { ...BASE, flash: 0.45, grade: { lo: [0.9, 0.93, 1.16], hi: [0.98, 1.03, 1.06], sat: 1.05, con: 1 }, hdri: 'kloofendal_misty_morning', tex: ['moon_01', 'gray_rocks', 'moon_dusted_01', 'moon_meteor_01'], fog: 0x9aa6c4, fogK: 0.9, sun: { color: 0xe6ecff, k: 4.0, dir: [-110, 70, 60] }, hemi: { sky: 0xb8c8f0, ground: 0x3c3c58, k: 0.34 }, sand: 0.25, burn: 0.12, tint: [0.86, 0.9, 1.08], flora: { count: 14, color: 0x7fe8ff }, crystals: 46, trees: 0, rockTint: [0.62, 0.64, 0.78], dress: {
    rock: { cuts: 13, strata: 0.1, cracks: 0.5 }, rockTint: [1.05, 1.1, 1.42], cap: [0.3, 0.32, 0.42], capK: 0.6,
    spires: { color: 0x7fe0f4, glow: 0.5, count: 30, size: 2.1 },
    trail: { tint: [0.66, 0.68, 0.76] }, motes: { color: 0xbfeaff, count: 150, size: 0.16, fall: -0.15, drift: 0.5 },
  } },
  // 얼음 행성: 눈밭과 회색 바위, 희고 푸른 공기
  ice: { ...BASE, flash: 0.35, grade: { lo: [0.84, 0.95, 1.16], hi: [1.03, 1.03, 1.02], sat: 0.94, con: 1.04 }, hdri: 'horn-koppe_snow', tex: ['snow_02', 'gray_rocks', 'snow_field_aerial', 'snow_03'], fog: 0xc4d2e2, fogK: 1.15, sun: { color: 0xf0f6ff, k: 3.6, dir: [-120, 50, 60] }, hemi: { sky: 0xc8dcf4, ground: 0x7888a0, k: 0.4 }, exposure: 0.9, env: 0.3, sand: 0.1, rock: 0.12, burn: 0.2, tint: [1.02, 1.08, 1.16], flora: { count: 0, color: 0x9fe0ff }, crystals: 10, trees: 0.25, rockTint: [0.78, 0.84, 0.94], dress: {
    rock: { cuts: 11, strata: 0.2, cracks: 0.6 }, rockTint: [0.95, 1.05, 1.22], cap: [0.62, 0.68, 0.76], capK: 1,
    leaves: { root: 0x24383a, tints: [0x9fb4b8, 0xb8c8cc, 0x86a0a4], bushes: 0, trees: 70, pine: true },
    spires: { color: 0xa8e0f8, glow: 0.22, count: 12, size: 1.9 },
    soft: 0.8, trail: { tint: [0.6, 0.65, 0.72] }, motes: { color: 0xffffff, count: 420, size: 0.17, fall: 1.7, drift: 1.6 },
  } },
  // 외계 밀림: 낙엽·이끼 바위·진흙, 습한 청록 안개, 빛나는 외계 식물이 빽빽하다
  jungle: JUNGLE,
  // 외전 아레나의 숲: 밀림에서 푸른 버섯을 덜어 낸다 (아군 병사의 파란색과 헷갈린다)
  grove: { ...JUNGLE, ground: { wide: 0.26, warm: [1.16, 1.06, 0.8], cool: [0.86, 1.02, 0.98] }, grade: { lo: [0.7, 1, 1.06], hi: [1.04, 1.06, 0.88], sat: 1.08, con: 1.05 }, half: true, tex: ['forest_leaves_02', 'mossy_rock', 'brown_mud_leaves_01', 'leafy_grass'], fog: 0x3c6258, fogK: 1.8, sun: { color: 0xffe6b0, k: 3.7, dir: [-90, 70, 60] }, hemi: { sky: 0x86c0a8, ground: 0x241c14, k: 0.36 }, exposure: 0.86, tint: [0.5, 0.64, 0.52], rockTint: [0.34, 0.46, 0.32], dress: { ...JUNGLE.dress!, cap: [0.05, 0.1, 0.03], capK: 0.95,
    grass: { root: 0x14301c, tips: [0x2f5c34, 0x3c6c3a, 0x28543c, 0x4a7040], density: 0.8 }, leaves: { root: 0x0e2214, tints: [0x2c5a34, 0x386a38, 0x24503a, 0x4c6c30], bushes: 0.5, trees: 150, thicket: 60 },
    caps: { color: 0x6e4a3a, glow: 0xf0b050, count: 34, size: 1.9 }, trail: { tint: [1.1, 0.95, 0.8], slot: 2 }, motes: { color: 0xffe6a0, count: 260, size: 0.17, fall: -0.1, drift: 0.4 } } },
  // 외전 아레나의 노을 협곡: 붉은 흙과 층진 사암, 지평선에 걸린 해
  dusk: { ...BASE, ground: { wide: 0.24, warm: [1.14, 1.02, 0.84], cool: [0.92, 0.95, 1.06] }, grade: { lo: [0.88, 0.86, 1.12], hi: [1.16, 1, 0.8], sat: 0.94, con: 1.02 }, half: true, tex: ['red_laterite_soil_stones', 'sandstone_cracks', 'red_dirt_mud_01', 'brown_mud_rocks_01'], fog: 0xb4785c, fogK: 1.05, sun: { color: 0xffc48a, k: 4.8, dir: [-150, 42, 34] }, hemi: { sky: 0xb0a4c8, ground: 0x4a2c20, k: 0.3 }, rock: 0.22, sand: 0.2, burn: 0.12, tint: [1.3, 1.36, 1.3], trees: 0.4, rockTint: [0.84, 0.46, 0.3], dress: {
    rock: { cuts: 7, strata: 1, cracks: 0.45 }, rockTint: [2.05, 1.02, 0.6], cap: [0.32, 0.14, 0.07], capK: 0.5,
    grass: { root: 0x5e4422, tips: [0xb0925c, 0xc0a060, 0x967c4c], density: 0.35 }, leaves: { root: 0x3a3018, tints: [0x8a7440, 0x9a7c44, 0x74643a], bushes: 0.1, trees: 0 }, bare: { color: 0x4e3428, count: 34 },
    trail: { tint: [2.3, 1.7, 1.4] }, motes: { color: 0xffc88a, count: 190, size: 0.14, fall: 0.05, drift: 3.2 },
  } },
  // 외전 아레나의 빙원: 푸른 얼음과 눈보라, 낮게 뜬 찬 해
  floe: { ...BASE, ground: { wide: 0.16, warm: [1.04, 1.02, 0.98], cool: [0.9, 0.98, 1.05] }, grade: { lo: [0.88, 0.97, 1.08], hi: [1.05, 1.03, 0.98], sat: 0.88, con: 1.05 }, hdri: 'horn-koppe_snow', half: true, tex: ['snow_02', 'gray_rocks', 'snow_field_aerial', 'snow_03'], fog: 0x9cbade, fogK: 1.35, sun: { color: 0xe4f0ff, k: 3.3, dir: [-130, 46, 60] }, hemi: { sky: 0xb4d0ec, ground: 0x68809c, k: 0.46 }, exposure: 0.8, env: 0.3, sand: 0.1, rock: 0.12, burn: 0.1, tint: [0.98, 1.04, 1.1], flora: { count: 0, color: 0x9fe0ff }, crystals: 10, trees: 0.25, rockTint: [0.6, 0.74, 0.96], dress: {
    rock: { cuts: 13, strata: 0.1, cracks: 0.7 }, rockTint: [0.62, 0.86, 1.3], cap: [0.62, 0.7, 0.8], capK: 1,
    leaves: { root: 0x1c3438, tints: [0x8fa8b4, 0xb8ccd8, 0x7894a0], bushes: 0, trees: 110, pine: true }, spires: { color: 0x9adcff, glow: 0.3, count: 40, size: 2.3 },
    soft: 0.8, trail: { tint: [0.6, 0.68, 0.8] }, motes: { color: 0xffffff, count: 700, size: 0.18, fall: 1.9, drift: 3 },
  } },
  // 화산 지대: 그을린 검은 바위와 잿빛 땅, 틈마다 용암이 빛난다
  volcano: { ...BASE, grade: { cool: 1, lo: [0.98, 0.86, 0.92], hi: [1.14, 0.98, 0.8], sat: 1.05, con: 1.05 }, unitLift: 0.5, hdri: 'industrial_sunset_02', tex: ['burned_ground_01', 'gray_rocks', 'ground_grey', 'red_mud_stones'], glow: [3.2, 0.62, 0.06], fog: 0x5a4642, fogK: 1.3, sun: { color: 0xffc090, k: 3.4, dir: [-140, 44, 40] }, hemi: { sky: 0x907070, ground: 0x301810, k: 0.3 }, exposure: 0.92, env: 0.26, rock: 0.15, burn: 0.55, tint: [1.5, 1.42, 1.44], flora: { count: 0, color: 0xff7040 }, crystals: 0, trees: 1.2, rockTint: [0.27, 0.25, 0.26], dress: {
    rock: { cuts: 6, strata: 0, cracks: 1 }, rockTint: [0.62, 0.6, 0.64], cap: [0.1, 0.085, 0.08], capK: 0.7,
    bare: { color: 0x2a2220, count: 46 }, detile: true, soft: 0.3,
    trail: { tint: [0.44, 0.44, 0.47], slot: 2 }, motes: { color: 0xff8a3c, count: 240, size: 0.15, fall: -1.1, drift: 0.8 },
  } },
  // 하늘문 회랑 (5.45, 17장): 별 사이 허공에 뜬 닳은 돌길. 맵 바깥은 산이 아니라 별이 보이는 허공이다
  corridor: { ...BASE, grade: { cool: 1, lo: [0.92, 0.97, 1.1], hi: [1.02, 1.02, 1], sat: 0.9, con: 1 }, airy: true, unitLift: 0.4, hdri: 'kiara_9_dusk', tex: ['concrete_pavers_02', 'dark_rock', 'moon_dusted_01', 'floor_pavement'], fog: 0x1a2040, fogK: 0.8, sun: { color: 0xdfe6ff, k: 3.9, dir: [-120, 62, 60] }, hemi: { sky: 0x90a4e8, ground: 0x282c48, k: 0.5 }, exposure: 0.95, env: 0.32, sand: -0.1, rock: 0, burn: 0.1, tint: [0.84, 0.95, 1.3], flora: { count: 0, color: 0x9fb8ff }, crystals: 0, trees: 0, rockTint: [0.5, 0.55, 0.74], dress: {
    rock: { cuts: 10, strata: 0.35, cracks: 0.6 }, rockTint: [0.62, 0.64, 0.82], cap: [0.15, 0.16, 0.22], capK: 0.55,
    spires: { color: 0xffdf9a, glow: 0.35, count: 8, size: 1.3 }, soft: 0.25,
    trail: { tint: [1.35, 1.3, 1.15], slot: 3 }, motes: { color: 0xcfdcff, count: 170, size: 0.13, fall: -0.2, drift: 0.5 },
  } },
  // 외전 아레나의 허공 다리: 회랑의 돌길을 바탕으로, 바닥은 맑은 남빛 판석이고 홈의 금빛이 또렷하다
  skyway: { ...BASE, ground: { rock: [0.86, 0.9, 1.06], wide: 0.2, warm: [1.1, 1, 0.94], cool: [0.88, 0.98, 1.08], slab: { size: [13, 9.5], tone: 0.12, stud: [0.95, 0.72, 0.36] } }, grade: { cool: 1, lo: [0.9, 0.95, 1.14], hi: [1.06, 1.02, 0.96], sat: 1, con: 1.03 }, airy: true, unitLift: 0.42, hdri: 'kiara_9_dusk', half: true, tex: ['concrete_pavers_02', 'dark_rock', 'moon_dusted_01', 'floor_pavement'], fog: 0x161c3e, fogK: 0.7, sun: { color: 0xe4eaff, k: 4.1, dir: [-120, 62, 60] }, hemi: { sky: 0x98a8f0, ground: 0x2c2c50, k: 0.5 }, exposure: 0.95, env: 0.32, sand: -0.1, rock: 0, burn: 0.05, tint: [0.98, 1, 1.16], flora: { count: 0, color: 0x9fb8ff }, crystals: 0, trees: 0, rockTint: [0.5, 0.55, 0.78], dress: {
    rock: { cuts: 10, strata: 0.35, cracks: 0.6 }, rockTint: [0.62, 0.65, 0.9], cap: [0.15, 0.16, 0.24], capK: 0.55, soft: 0.25,
    trail: { tint: [1.4, 1.3, 1.1], slot: 3 }, motes: { color: 0xcfdcff, count: 200, size: 0.13, fall: -0.35, drift: 0.5 },
  } },
  // 5.46 거울 도시 폐허: 해가 꺼진 금빛 도시. 처음엔 어둡고 푸르다가, 거울탑을 켤수록 금빛으로 밝아진다 (battle3d 의 day)
  suncity: { ...BASE, grade: { cool: 1, lo: [1.02, 0.97, 0.9], hi: [1.14, 1.03, 0.8], sat: 1.03, con: 1 }, city: true, unitLift: 0.42, hdri: 'kiara_9_dusk', tex: ['floor_pavement', 'sandstone_cracks', 'aerial_sand', 'concrete_pavers_02'], fog: 0x2a2c3c, fogK: 0.7, sun: { color: 0xffd592, k: 4.4, dir: [-120, 58, 56] }, hemi: { sky: 0x8a9cd0, ground: 0x4a3c28, k: 0.5 }, exposure: 0.95, env: 0.34, sand: 0.12, rock: -0.1, burn: 0.05, tint: [1.22, 1.06, 0.8], flora: { count: 0, color: 0xffd98a }, crystals: 0, trees: 0, rockTint: [0.72, 0.62, 0.44], dress: {
    rock: { cuts: 9, strata: 0.3, cracks: 0.5 }, rockTint: [1.3, 1.1, 0.78], cap: [0.3, 0.25, 0.16], capK: 0.5, soft: 0.2,
    trail: { tint: [1.3, 1.16, 0.92], slot: 3 }, motes: { color: 0xffe2a6, count: 160, size: 0.12, fall: 0.06, drift: 0.7 },
  } },
  // 외전 아레나의 거울 도시 광장: 해가 꺼진 뒤의 어스름. 바닥 판석은 바랜 금빛이고, 그늘은 푸르다
  plaza: { ...BASE, ground: { wide: 0.22, warm: [1.1, 1.02, 0.86], cool: [0.92, 0.95, 1.06], slab: { size: [5.6, 4], tone: 0.16, bond: true } }, grade: { cool: 1, lo: [0.96, 0.97, 1.06], hi: [1.14, 1.03, 0.82], sat: 1.03, con: 1.03 }, city: true, dusk: 0.42, unitLift: 0.42, hdri: 'kiara_9_dusk', half: true, tex: ['floor_pavement', 'sandstone_cracks', 'aerial_sand', 'concrete_pavers_02'], fog: 0x2c2a3c, fogK: 0.75, sun: { color: 0xffc884, k: 3.5, dir: [-130, 60, 58] }, hemi: { sky: 0x8ea2bc, ground: 0x4a3e34, k: 0.56 }, exposure: 0.8, env: 0.32, sand: 0.02, rock: -0.1, burn: 0.03, tint: [1.12, 0.95, 0.62], flora: { count: 0, color: 0xffd98a }, crystals: 0, trees: 0, rockTint: [0.72, 0.62, 0.44], dress: {
    rock: { cuts: 9, strata: 0.3, cracks: 0.5 }, rockTint: [1.3, 1.1, 0.78], cap: [0.3, 0.25, 0.16], capK: 0.5, soft: 0.2,
    trail: { tint: [1.3, 1.16, 0.92], slot: 3 }, motes: { color: 0xffe2a6, count: 150, size: 0.12, fall: 0.06, drift: 0.7 },
  } },
  // 5.47 회랑 깊은 곳: 글줄이 빛나는 비석과 거대한 문. 짙은 쪽빛 어둠, 바닥 홈은 모두 문으로 모인다
  deepgate: { ...BASE, grade: { cool: 1, lo: [0.92, 0.97, 1.08], hi: [1.07, 1.02, 0.92], sat: 0.96, con: 1 }, hall: true, unitLift: 0.46, hdri: 'kiara_9_dusk', tex: ['large_floor_tiles_02', 'dark_rock', 'moon_dusted_01', 'concrete_pavers_02'], fog: 0x161c34, fogK: 0.75, sun: { color: 0xe6e6f2, k: 3.5, dir: [-90, 70, 76] }, hemi: { sky: 0x9aa6cc, ground: 0x34303a, k: 0.42 }, exposure: 0.9, env: 0.26, sand: -0.1, rock: -0.2, burn: 0, tint: [0.72, 0.74, 0.86], flora: { count: 0, color: 0x9fb8ff }, crystals: 0, trees: 0, rockTint: [0.5, 0.55, 0.74], dress: {
    rock: { cuts: 9, strata: 0.3, cracks: 0.5 }, rockTint: [0.7, 0.74, 0.9], cap: [0.15, 0.16, 0.22], capK: 0.5, soft: 0.2,
    trail: { tint: [1.28, 1.24, 1.16], slot: 3 }, motes: { color: 0xffe6b8, count: 170, size: 0.12, fall: -0.18, drift: 0.4 },
  } },
  // 5.48 검은 유리 벌판: 모래가 녹아 굳은 땅. 차고 어두운 밤이다가, 빛을 돌려줄수록 동이 튼다 (battle3d 의 dawn)
  glassplain: { ...BASE, grade: { cool: 1, lo: [0.92, 0.9, 1.12], hi: [1.1, 1, 0.86], sat: 1.04, con: 1 }, plain: true, unitLift: 0.5, hdri: 'kiara_9_dusk', tex: ['mud_cracked_dry_riverbed_002', 'dark_rock', 'moon_dusted_01', 'dark_rock_02'], fog: 0x14141f, fogK: 0.75, sun: { color: 0xaebcf0, k: 3.4, dir: [-90, 66, 70] }, hemi: { sky: 0x7a86b8, ground: 0x2a2226, k: 0.46 }, exposure: 0.92, env: 0.36, sand: -0.05, rock: -0.2, burn: 0, tint: [0.42, 0.4, 0.48], flora: { count: 0, color: 0xffb070 }, crystals: 0, trees: 0, rockTint: [0.4, 0.38, 0.46], glow: [0.5, 0.14, 0.03], dress: {
    rock: { cuts: 11, strata: 0, cracks: 0.6 }, rockTint: [0.42, 0.38, 0.4], cap: [0.08, 0.07, 0.09], capK: 0.5, soft: 0.2,
    trail: { tint: [1.5, 1.4, 1.3], slot: 3 }, motes: { color: 0xffc890, count: 170, size: 0.12, fall: -0.25, drift: 0.5 },
  } },
  // 군체 둥지: 그을린 땅, 보랏빛 식물, 붉은 안개
  hive: { ...BASE, flash: 0.8, grade: { cool: 1, lo: [0.98, 0.88, 1.08], hi: [1.06, 0.98, 0.92], sat: 1.04, con: 1 }, unitLift: 0.26, fog: 0x8a7480, fogK: 1.25, sun: { color: 0xffd0c0, k: 3.8, dir: [-120, 55, 70] }, burn: 0.35, tint: [0.96, 0.88, 0.9], flora: { count: 34, color: 0xb46cff }, trees: 1.4, dress: {
    rock: { cuts: 9, strata: 0.1, cracks: 0.7 }, rockTint: [0.95, 0.7, 0.74], cap: [0.16, 0.07, 0.12], capK: 0.6,
    grass: { root: 0x3a2030, tips: [0x7a4a68, 0x8a5474, 0x6a4a5c], density: 1 }, caps: { color: 0x6a4458, glow: 0xc070ff, count: 20, size: 1.6 }, bare: { color: 0x4a3038, count: 30 }, detile: true,
    trail: { tint: [1.7, 1.4, 1.4] }, motes: { color: 0xe0a0ff, count: 150, size: 0.16, fall: -0.1, drift: 0.5 },
  } },
  // 그림자 협곡: 검은 바위 협곡, 해 질 녘 푸른 공기 (그림자 협곡 구조)
  shadow: { ...BASE, grade: { cool: 1, lo: [0.84, 0.92, 1.2], hi: [1.08, 1, 0.9], sat: 1, con: 1 }, unitLift: 0.42, hdri: 'kiara_9_dusk', tex: ['dark_rock_02', 'dark_rock', 'rocky_trail', 'rock_ground'], fog: 0x5a6078, fogK: 1.2, sun: { color: 0xffc8a0, k: 3.2, dir: [-160, 36, 70] }, hemi: { sky: 0x8898c8, ground: 0x2a2830, k: 0.42 }, exposure: 0.92, env: 0.3, rock: 0.12, sand: 0.3, burn: 0.1, tint: [1.25, 1.3, 1.45], flora: { count: 12, color: 0x7f9cff }, trees: 0.8, rockTint: [0.3, 0.32, 0.4], dress: {
    rock: { cuts: 12, strata: 0.15, cracks: 0.7 }, rockTint: [0.62, 0.66, 0.86], cap: [0.09, 0.1, 0.16], capK: 0.6,
    grass: { root: 0x1c2234, tips: [0x5e6472, 0x6c7280, 0x525a68], density: 0.7 }, caps: { color: 0x4c5270, glow: 0x7f9cff, count: 16, size: 1.3 }, bare: { color: 0x3a3844, count: 50 },
    trail: { tint: [0.62, 0.64, 0.72] }, motes: { color: 0xb0c0ff, count: 130, size: 0.14, fall: 0.03, drift: 0.7 },
  } },
  // 잿빛 고원 (4.0, 3장): 화산재가 덮인 회색 자갈 벌판과 검은 바위, 흐린 잿빛 하늘. 땅 틈에 불씨가 희미하게 빛난다
  ash: { ...BASE, flash: 0.7, grade: { cool: 1, lo: [0.9, 0.95, 1.06], hi: [1.06, 0.99, 0.9], sat: 0.9, con: 1.03 }, unitLift: 0.36, hdri: 'industrial_sunset_02', tex: ['gravelly_sand', 'dark_rock', 'ground_grey', 'burned_ground_01'], glow: [0.9, 0.22, 0.04], fog: 0x8a8480, fogK: 1.15, sun: { color: 0xf2e6da, k: 3.8, dir: [-120, 58, 40] }, hemi: { sky: 0xa8a8b0, ground: 0x3a3634, k: 0.32 }, exposure: 0.9, env: 0.28, rock: 0.15, sand: 0.2, burn: 0.3, tint: [0.66, 0.74, 0.88], flora: { count: 0, color: 0xff7040 }, crystals: 0, trees: 0.6, rockTint: [0.32, 0.3, 0.32], dress: {
    rock: { cuts: 10, strata: 0.25, cracks: 0.7 }, rockTint: [0.66, 0.64, 0.67], cap: [0.24, 0.23, 0.23], capK: 0.9,
    bare: { color: 0x35302e, count: 56 }, detile: true,
    trail: { tint: [0.92, 0.88, 0.84], slot: 2 }, motes: { color: 0xd8d4d0, count: 300, size: 0.15, fall: 0.8, drift: 1.2 },
  } },
};
// 외전 아레나의 숲·빙원·협곡은 빛과 공기를 outland.ts 에서 다시 맞춘다 (본편 지형은 그대로)
airOut(BIOMES);
