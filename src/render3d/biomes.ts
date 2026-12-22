/**
 * 지도별 3D 분위기 (2.5.0): 안개·햇빛·땅 재질 비율·흩뿌릴 식물/결정.
 * 기본은 같은 재질 네 장(흙·바위·모래·그을음)을 비율과 색감만 바꿔 쓴다.
 * 3.38~3.39: 임무 지도 여덟 곳은 모두 고유 재질(tex)을 쓰고, 화면 색감의 주황 안개·햇빛을 덮어쓰지 않는다.
 */
import type { Biome } from '../engine/types';
import type { DressDef } from './field/dress';

export interface BiomeDef {
  fog: number; fogK: number;
  sun: { color: number; k: number; dir: [number, number, number] };
  hemi: { sky: number; ground: number; k: number };
  exposure: number; env: number;
  /** 땅 재질 비율 보정 (+면 늘림) */
  sand: number; rock: number; burn: number;
  /** 땅 색 곱 */
  tint: [number, number, number];
  flora: { count: number; color: number };
  crystals: number;
  trees: number;
  /** 땅 재질 넷 [바닥, 비탈 바위, 모래, 넷째] — 없으면 기본 황무지 재질 */
  tex?: [string, string, string, string];
  /** 넷째 재질 틈의 빛 (선형 RGB) */
  glow?: [number, number, number];
  /** 바위 모델 색 (회색조로 바꾼 뒤 곱한다) — 없으면 원래 사암색 */
  rockTint?: [number, number, number];
  /** 하늘 빛(반사·주변광) 사진 hdri/<이름>_1k.hdr — 없으면 마른 호수 */
  hdri?: string;
  /** 4.37 유닛만 밝히는 세기 (어두운 지도일수록 크게) */
  unitLift?: number;
  /** 5.42 새 전장 꾸미기 (절벽·풀·나무·자원지). 있는 지형만 새 모습으로 그린다 */
  dress?: DressDef;
}

const BASE: BiomeDef = {
  fog: 0x9a96a0, fogK: 1,
  sun: { color: 0xffeedd, k: 4.4, dir: [-130, 62, 40] },
  hemi: { sky: 0xb0c0d8, ground: 0x4a4040, k: 0.24 },
  exposure: 0.95, env: 0.34,
  sand: 0, rock: 0, burn: 0, tint: [1, 1, 1],
  flora: { count: 0, color: 0xb46cff }, crystals: 0, trees: 1,
};

export const BIOMES: Record<Biome, BiomeDef> = {
  // 마른 호수 바닥: 거북등처럼 갈라진 흰 소금기 진흙, 밝고 흐린 하늘 (포위망 사수)
  dust: { ...BASE, tex: ['mud_cracked_dry_03', 'rock_boulder_dry', 'aerial_sand', 'dry_mud_field_001'], fog: 0xc8c0b8, fogK: 0.85, sun: { color: 0xfff6ea, k: 4.2, dir: [-120, 66, 40] }, hemi: { sky: 0xc0cce0, ground: 0x807468, k: 0.36 }, exposure: 0.86, sand: 0.15, burn: 0.15, tint: [0.9, 0.89, 0.9], trees: 0.4, rockTint: [0.74, 0.72, 0.7] },
  // 초원: 누런 풀과 자갈길, 맑은 하늘 (열차/수송 궤도 방어)
  steppe: { ...BASE, hdri: 'mpumalanga_veld', tex: ['rocky_terrain_02', 'rock_ground', 'aerial_grass_rock', 'gravel_road'], fog: 0xa8b8b0, sun: { color: 0xfff2d8, k: 4.5, dir: [-120, 70, 50] }, hemi: { sky: 0xb0d0e8, ground: 0x4a5038, k: 0.3 }, sand: 0.45, burn: 0.25, tint: [1.3, 1.44, 1.12], flora: { count: 0, color: 0xb46cff }, trees: 1.6, rockTint: [0.6, 0.6, 0.56] , dress: {
    rock: { cuts: 9, strata: 0.35, cracks: 0.5 }, rockTint: [1.4, 1.34, 1.24], cap: [0.13, 0.165, 0.045], capK: 0.7,
    grass: { root: 0x48521e, tips: [0x76893a, 0x8d9a42, 0xaaa254, 0x648036], density: 2.1 },
    leaves: { root: 0x25300f, tints: [0x5c6c34, 0x6f7840, 0x4e6034, 0x80804a], bushes: 0.12, trees: 90 },
    motes: { color: 0xfff2c4, count: 150, size: 0.16, fall: 0.12, drift: 0.9 },
  } },
  // 붉은 협곡: 붉은 흙과 밝은 사암 절벽, 낮고 뜨거운 해 (협곡 돌파)
  canyon: { ...BASE, tex: ['red_laterite_soil_stones', 'sandstone_cracks', 'red_dirt_mud_01', 'brown_mud_rocks_01'], fog: 0xb08a70, fogK: 1.05, sun: { color: 0xffd8b0, k: 4.6, dir: [-140, 48, 30] }, hemi: { sky: 0xc8b8b0, ground: 0x4a2c20, k: 0.28 }, rock: 0.22, sand: 0.15, burn: 0.15, tint: [1.05, 0.98, 0.94], trees: 0.5, rockTint: [0.78, 0.46, 0.32] },
  // 결정 평원: 잿빛 고운 먼지 벌판, 차가운 청보랏빛 공기, 결정 무리가 곳곳에 솟았다
  crystal: { ...BASE, hdri: 'kloofendal_misty_morning', tex: ['moon_01', 'gray_rocks', 'moon_dusted_01', 'moon_meteor_01'], fog: 0x9aa6c4, fogK: 0.9, sun: { color: 0xe6ecff, k: 4.0, dir: [-110, 70, 60] }, hemi: { sky: 0xb8c8f0, ground: 0x3c3c58, k: 0.34 }, sand: 0.25, burn: 0.12, tint: [0.86, 0.9, 1.08], flora: { count: 14, color: 0x7fe8ff }, crystals: 46, trees: 0, rockTint: [0.62, 0.64, 0.78] },
  // 얼음 행성: 눈밭과 회색 바위, 희고 푸른 공기
  ice: { ...BASE, hdri: 'horn-koppe_snow', tex: ['snow_02', 'gray_rocks', 'snow_field_aerial', 'snow_03'], fog: 0xc4d2e2, fogK: 1.15, sun: { color: 0xf0f6ff, k: 3.6, dir: [-120, 50, 60] }, hemi: { sky: 0xc8dcf4, ground: 0x7888a0, k: 0.4 }, exposure: 0.9, env: 0.3, sand: 0.1, rock: 0.12, burn: 0.2, tint: [0.86, 0.92, 1.0], flora: { count: 0, color: 0x9fe0ff }, crystals: 10, trees: 0.25, rockTint: [0.78, 0.84, 0.94] },
  // 외계 밀림: 낙엽·이끼 바위·진흙, 습한 청록 안개, 빛나는 외계 식물이 빽빽하다
  jungle: { ...BASE, unitLift: 0.2, hdri: 'mossy_forest', tex: ['forest_leaves_02', 'mossy_rock', 'brown_mud_leaves_01', 'leafy_grass'], fog: 0x6e8a78, fogK: 1.35, sun: { color: 0xfff2d0, k: 3.9, dir: [-110, 66, 50] }, hemi: { sky: 0xa8d8c0, ground: 0x2c3c28, k: 0.34 }, sand: 0.2, burn: 0.4, tint: [0.92, 1.04, 0.94], flora: { count: 90, color: 0x4dffc8 }, crystals: 0, trees: 2.6, rockTint: [0.46, 0.58, 0.42] },
  // 화산 지대: 그을린 검은 바위와 잿빛 땅, 틈마다 용암이 빛난다
  volcano: { ...BASE, unitLift: 0.5, hdri: 'industrial_sunset_02', tex: ['burned_ground_01', 'gray_rocks', 'ground_grey', 'red_mud_stones'], glow: [2.2, 0.45, 0.05], fog: 0x5a4642, fogK: 1.3, sun: { color: 0xffc090, k: 3.4, dir: [-140, 44, 40] }, hemi: { sky: 0x907070, ground: 0x301810, k: 0.3 }, exposure: 0.92, env: 0.26, rock: 0.15, burn: 0.55, tint: [0.78, 0.74, 0.74], flora: { count: 0, color: 0xff7040 }, crystals: 0, trees: 1.2, rockTint: [0.27, 0.25, 0.26] },
  // 군체 둥지: 그을린 땅, 보랏빛 식물, 붉은 안개
  hive: { ...BASE, unitLift: 0.26, fog: 0x8a7480, fogK: 1.25, sun: { color: 0xffd0c0, k: 3.8, dir: [-120, 55, 70] }, burn: 0.35, tint: [0.96, 0.88, 0.9], flora: { count: 34, color: 0xb46cff }, trees: 1.4 },
  // 그림자 협곡: 검은 바위 협곡, 해 질 녘 푸른 공기 (그림자 협곡 구조)
  shadow: { ...BASE, unitLift: 0.42, hdri: 'kiara_9_dusk', tex: ['dark_rock_02', 'dark_rock', 'rocky_trail', 'rock_ground'], fog: 0x5a6078, fogK: 1.2, sun: { color: 0xffc8a0, k: 3.2, dir: [-160, 36, 70] }, hemi: { sky: 0x8898c8, ground: 0x2a2830, k: 0.42 }, exposure: 0.92, env: 0.3, rock: 0.12, sand: 0.3, burn: 0.1, tint: [1.25, 1.3, 1.45], flora: { count: 12, color: 0x7f9cff }, trees: 0.8, rockTint: [0.3, 0.32, 0.4] },
  // 잿빛 고원 (4.0, 3장): 화산재가 덮인 회색 자갈 벌판과 검은 바위, 흐린 잿빛 하늘. 땅 틈에 불씨가 희미하게 빛난다
  ash: { ...BASE, unitLift: 0.36, hdri: 'industrial_sunset_02', tex: ['gravelly_sand', 'dark_rock', 'ground_grey', 'burned_ground_01'], glow: [0.9, 0.22, 0.04], fog: 0x8a8480, fogK: 1.15, sun: { color: 0xf2e6da, k: 3.8, dir: [-120, 58, 40] }, hemi: { sky: 0xa8a8b0, ground: 0x3a3634, k: 0.32 }, exposure: 0.9, env: 0.28, rock: 0.15, sand: 0.2, burn: 0.3, tint: [0.62, 0.61, 0.62], flora: { count: 0, color: 0xff7040 }, crystals: 0, trees: 0.6, rockTint: [0.32, 0.3, 0.32] },
};
