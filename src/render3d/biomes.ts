/**
 * 지도별 3D 분위기 (2.5.0): 안개·햇빛·땅 재질 비율·흩뿌릴 식물/결정.
 * 같은 재질 네 장(흙·바위·모래·그을음)을 비율과 색감만 바꿔 쓴다 → 내려받을 파일이 늘지 않는다.
 */
import type { Biome } from '../engine/types';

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
  dust: BASE,
  // 수송 궤도: 자갈 모래 벌판, 볕이 세다
  steppe: { ...BASE, fog: 0xa8a090, sun: { color: 0xfff0d8, k: 4.7, dir: [-120, 70, 50] }, sand: 0.35, tint: [1.04, 1.0, 0.94], trees: 0.6 },
  // 협곡: 붉은 바위, 낮고 뜨거운 해
  canyon: { ...BASE, fog: 0xa08a78, fogK: 1.1, sun: { color: 0xffd8b0, k: 4.8, dir: [-140, 48, 30] }, rock: 0.18, tint: [1.08, 0.93, 0.82], trees: 0.5 },
  // 결정 평원: 차가운 청록 공기, 결정이 흩어져 있다
  crystal: { ...BASE, fog: 0x8fa4ac, sun: { color: 0xe8f0ff, k: 4.0, dir: [-110, 70, 60] }, hemi: { sky: 0xa8d0e0, ground: 0x3c4848, k: 0.3 }, sand: 0.2, tint: [0.92, 0.98, 1.03], flora: { count: 10, color: 0x6fe0d0 }, crystals: 18, trees: 0.3 },
  // 군체 둥지: 그을린 땅, 보랏빛 식물, 붉은 안개
  hive: { ...BASE, fog: 0x8a7480, fogK: 1.25, sun: { color: 0xffd0c0, k: 3.8, dir: [-120, 55, 70] }, burn: 0.35, tint: [0.96, 0.88, 0.9], flora: { count: 34, color: 0xb46cff }, trees: 1.4 },
  // 그림자 협곡: 해 질 녘, 어둡고 푸른 공기
  shadow: { ...BASE, fog: 0x5e6270, fogK: 1.2, sun: { color: 0xffc8a0, k: 2.8, dir: [-160, 36, 70] }, hemi: { sky: 0x8090b8, ground: 0x2a2830, k: 0.34 }, exposure: 0.88, env: 0.28, rock: 0.1, tint: [0.86, 0.88, 0.96], trees: 0.8 },
  // 끝없는 전선: 잿빛 폐허
  ash: { ...BASE, fog: 0x8c8682, sun: { color: 0xf4eee4, k: 4.1, dir: [-120, 64, 40] }, burn: 0.22, tint: [0.92, 0.92, 0.92], trees: 2.2 },
};
