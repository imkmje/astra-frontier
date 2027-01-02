/**
 * 새 모형이 대신 서는 병종들의 원작 모형 치수. 그림 층은 몸이 밀리는 거리, 땅에 묻히는 깊이, 포구 자리를 원작 모형의 크기로 셈한다.
 * 예전에는 이 숫자만 얻으려고 판마다 보이지도 않는 원작 모형을 열여섯 벌쯤 지었다. 지어서 잰 값을 적어 두고 짓지 않는다.
 * 모형을 바꾸거나 영웅을 더하면 tests/arenaGauge.test.ts 가 맞는 값을 알려 준다.
 */
import type { Gauge } from '../../render3d/bodyMotion';

/** 제 모형이 없는 영웅이 빌려 쓰던 보행 기계와, 기원마다 하나씩 있던 보행 기갑 */
const GEORGE: Gauge = { wide: 5.1463, tall: 7.9998 };
const KITS: Array<[Gauge, string]> = [
  [{ wide: 7.2118, tall: 8.561, pivot: [0, 4.69, 0], muzzle: [4, 1.3, 1.85] }, 'ska_hero bor_hero'],
  [{ wide: 7.18, tall: 6.036, pivot: [0, 3.6, 0], muzzle: [2.5, 0.2, 0] }, 'cc_hero cn_hero nox_hero hel_hero'],
  [{ wide: 5.74, tall: 7.2933, pivot: [0, 6.2, 0], muzzle: [2.3, 0.1, 0] }, 'tn_hero oy_hero'],
  [{ wide: 7.9385, tall: 8.3105, pivot: [0, 7, 0], muzzle: [3.2, 0, 0] }, 'orr_hero jn_hero mr_hero vel_hero'],
  [{ wide: 5.8, tall: 6.247, pivot: [0.3, 3.8, 1.4], muzzle: [3.7, 0.1, 0] }, 'lc_hero ign_hero'],
  [GEORGE, 'urs_hero v07_hero fnx_hero grd_hero aur_hero amta_hero avia_hero anad_hero avk_hero alt_hero ahag_hero aiva_hero amer_hero anub_hero arae_hero arik_hero adoh_hero aare_hero avsp_hero atar_hero atam_hero acxl_hero vlk_hero aech_hero aev_hero agrt_hero alin_hero amar_hero amag_hero aast_hero arie_hero ksh_hero ru_hero ves_hero kt_hero icl_hero sl_hero srp_hero odr_hero sel_hero lgn_hero mrg_hero arc_hero amos_hero ador_hero arah_hero airm_hero'],
  [{ wide: 2.3677, tall: 1.1178 }, 'sel_brood arh_brood arh_matron ech_ghost grt_titan'],
];
export const GAUGES: Record<string, Gauge> = {
  v07_shockRifleman: { wide: 1.4747, tall: 2.1732 }, icl_siegeWalker: { wide: 4.1275, tall: 2.5221 }, lgn_bulwarkGuard: { wide: 1.451, tall: 2.0142 }, cha_wraith: { wide: 0.8, tall: 1.7253 },
  ug_guard: { wide: 1.6781, tall: 2.1807 }, ug_shield: { wide: 1.2711, tall: 2.0167 }, ug_lancer: { wide: 5.8522, tall: 3.6144, pivot: [-0.25, 1.28, 0], muzzle: [3.75, 0.42, 0] },
  cd_maw: { wide: 3.2824, tall: 2.0501 }, en_spitter: { wide: 2.5756, tall: 2.0476 }, en_carapace: { wide: 2.9, tall: 1.9822 }, odr_worm: { wide: 2.2642, tall: 0.7948 },
  brn_colossus: { wide: 4.69, tall: 7.451 }, lnx_suit: { wide: 0.88, tall: 3.0527 }, vlo_knight: { wide: 0.8, tall: 2.7438 }, ion_hero: { wide: 0.95, tall: 2.0267 }, cha_hero: { wide: 1.4, tall: 3.0943 },
  hlv_hero: { wide: 0.95, tall: 3.8575 }, zrk_hero: { wide: 0.95, tall: 2.1927 }, exm_hero: { wide: 1, tall: 3.6777 }, tr_hero: { wide: 0.95, tall: 2.8483 },
  ky_hero: { wide: 1.5, tall: 2.0876 }, mu_hero: { wide: 1.3, tall: 2.0968 }, sg_hero: { wide: 1.5, tall: 2.8327 },
  ...Object.fromEntries(KITS.flatMap(([g, ids]) => ids.split(' ').map((id) => [id, g]))),
};
export const gaugeOf = (id: string): Gauge | undefined => GAUGES[id];
