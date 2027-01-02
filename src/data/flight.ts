/**
 * 5.151 무엇이 날아가고, 맞은 자리에서 무엇이 터지나.
 * 전에는 투창도 산성 덩이도 솔방울도 똑같은 빛줄기로 날아가 똑같은 불꽃으로 터졌다.
 * 여기에 없는 병력(총·대포)은 하던 대로 빛줄기와 불꽃 폭발을 쓴다. 그림에만 쓰이고 전투 계산과는 무관하다.
 */
import type { Id } from '../engine/types';

/** 손에 잡히는 물건: 입체로 날아간다 */
export type FlightBody = 'arrow' | 'spear' | 'spike' | 'rock' | 'ice' | 'card' | 'rivet' | 'log' | 'cone' | 'plate' | 'crate' | 'bottle' | 'blob' | 'hook';
/** 터지는 모습 */
export type FlightBurst = 'stone' | 'frost' | 'acid' | 'ink' | 'spore' | 'web' | 'water' | 'light' | 'sound' | 'chip' | 'fire';
export interface Flight {
  /** 없으면 물건이 아니다: 빛 덩이이거나 소리 물결 */
  body?: FlightBody;
  burst: FlightBurst;
  /** 크기 배수 */
  big?: number;
  /** 물건의 바탕색을 따로 정할 때 */
  paint?: number;
  /** 5.153 날아가지 않고 닿는 공격. limb: 촉수나 팔이 뻗어 내려쳤다가 거두어진다 · ground: 땅을 쳐서 충격이 땅을 타고 간다 · jet: 물줄기로 꿰뚫는다 (5.155). limb 에 hook 을 달면 쇠사슬 끝의 갈고리다 */
  way?: 'limb' | 'ground' | 'jet';
}

const f = (burst: FlightBurst, body?: FlightBody, big = 1): Flight => ({ burst, body, big });

export const FLIGHT: Readonly<Record<Id, Flight>> = {
  // 화살·창·가시
  vlo_archer: f('fire', 'arrow'), fx_ember: f('fire', 'arrow'), cc_archer: f('light', 'arrow'), en_hollowArcher: f('chip', 'arrow'),
  hlv_javelin: f('frost', 'spear'), vn_harpooner: f('chip', 'spear', 1.1),
  cha_bonecaster: f('chip', 'spike'), zrk_spiker: f('chip', 'spike'), ksh_thrower: f('chip', 'spike'), cd_thrower: f('chip', 'spike'), ves_stinger: f('acid', 'spike', 0.8), en_shard: f('stone', 'spike', 0.9),
  // 돌·얼음
  tr_slinger: f('stone', 'rock', 0.8), nd_slinger: f('stone', 'rock', 1.1),
  gd_slinger: f('frost', 'ice'), lin_breaker: f('frost', 'ice', 1.3), bor_mortar: f('frost', 'ice', 1.1), bor_colossus: f('frost', 'ice', 1.5), lin_spire: f('frost', 'ice', 1.4),
  // 던지는 물건
  rh_thrower: f('light', undefined, 1.2), // 5.192 번개를 실은 창
  df_oldAltar: f('stone', undefined, 1.2), // 5.193 돌덩이
  ir_cannon: f('light', undefined, 1.5), // 5.191 전기를 뭉친 구슬
  tm_harpooner: f('chip', 'spear', 0.9), tm_sailcar: f('light', 'bottle', 1.3), df_mastTower: f('chip', 'spear', 0.8), // 5.190 폭풍족: 작살과 번개 병
  rk_dealer: f('chip', 'card'), mta_rivet: f('chip', 'rivet'), mag_crusher: { ...f('stone', 'crate', 1.5), paint: 0x6d7278 }, nb_wagon: f('spore', 'crate', 1.3), kt_thrower: f('stone', 'plate'),
  sg_sling: f('stone', 'cone'), sg_logcart: f('stone', 'log', 1.2), ign_tosser: f('fire', 'bottle'),
  // 뿜거나 뱉는 덩이
  sel_spitter: f('acid', 'blob'), arc_hornbug: f('acid', 'blob'), ves_queen: f('acid', 'blob', 1.4), odr_spitter: f('acid', 'blob', 0.9), cd_spitter: f('acid', 'blob', 0.9),
  en_spitter: f('acid', 'blob', 1.1), en_hiveMother: f('acid', 'blob', 1.4), en_festKing: f('acid', 'blob', 1.6), cd_blackMother: f('acid', 'blob', 1.6),
  urs_inker: f('ink', 'blob'), cd_inker: f('ink', 'blob'),
  ru_pollen: f('spore', 'blob', 0.9), nb_blower: f('spore', 'blob', 0.7), sel_broodmother: f('spore', 'blob', 0.7),
  sl_webber: f('web', 'blob', 0.9), cd_trapper: f('web', 'blob', 0.7), ksh_trapper: f('web', 'blob', 0.7),
  mar_spout: f('water', 'blob', 1.4), mar_skiff: f('water', 'blob', 0.8),
  // 5.153 멀리까지 내려치는 거대한 적: 쏘아 보내지 않고 직접 닿는다
  pl_jar: f('water'), pl_jarBig: f('water', undefined, 1.6), df_tideJar: f('water'), df_springBowl: f('water', undefined, 1.3),
  en_brood: { burst: 'stone', way: 'limb', paint: 0x4a3560 }, en_agwi: { burst: 'stone', way: 'limb', big: 1.7, paint: 0x5a2226 }, cd_rootHeart: { burst: 'stone', way: 'limb', big: 1.7, paint: 0x3a2434 },
  en_sunHand: { burst: 'stone', way: 'ground', big: 1.5 },
  // 5.155 뿌리 채찍 · 갈고리 · 물줄기 · 얼음포
  cd_tangle: { burst: 'stone', way: 'limb', big: 1.1, paint: 0x3a2434 }, cd15_core: { burst: 'stone', way: 'limb', big: 1.2, paint: 0x3a2434 }, cd15_bog: { burst: 'ink', way: 'limb', big: 1.4, paint: 0x3b3a2c },
  lc_crane: { burst: 'chip', way: 'limb', body: 'hook', big: 1.5, paint: 0x9a9da3 }, mar_serpent: { burst: 'water', way: 'jet' }, ska_wolf: f('frost', 'ice', 0.8),
  // 5.153 방어 시설
  df_thornSpine: f('acid', 'spike'), arc_nest: f('acid', 'spike', 0.8), df_sporePod: f('acid', 'blob', 1.3), df_acidGeyser: f('acid', 'blob', 1.4),
  df_frostSpire: f('frost', 'ice', 0.6), df_hailMortar: f('frost', 'ice', 1.3), df_resonator: f('sound', undefined, 1.2), df_echoBattery: f('sound', undefined, 1.1),
  // 5.153 영웅과 남은 적
  tr_hero: f('chip', 'spear', 1.2), cha_hero: f('light', undefined, 1.3), en_obelisk: { ...f('stone', 'rock', 1.6), paint: 0x35303c }, en_wraith: f('chip', 'spike', 0.9),
  // 빛 덩이
  lt_cradle: f('light', undefined, 1.2), md_needle: f('light', undefined, 1.2), rl_orrery: f('light', undefined, 1.2), rl_lantern: f('light'), wa_bellman: f('light', undefined, 0.8), wa_shrine: f('light', undefined, 1.1),
  iv_beacon: f('light', undefined, 1.1), nox_corona: f('light', undefined, 1.2), jn_gunner: f('light', undefined, 1.1), orr_anchor: f('light', undefined, 1.5), exm_cannon: f('light', undefined, 1.2),
  // 소리 물결
  rie_resonator: f('sound', undefined, 1.1), rie_chorus: f('sound', undefined, 1.3), tn_choir: f('sound'), an_answer: f('sound', undefined, 1.1), an_valley: f('sound', undefined, 1.7), tn_timpani: f('sound', undefined, 1.5), mu_piper: f('sound', undefined, 0.8), mu_drum: f('sound', undefined, 1.3), ech_dirge: f('sound', undefined, 1.5),
};

/** 불꽃 폭발이 아닌 것으로 터지나 */
export const burstsSoft = (id: Id): boolean => { const x = FLIGHT[id]; return !!x && x.burst !== 'fire'; };
