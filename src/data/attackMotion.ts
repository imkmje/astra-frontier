/**
 * 5.57 공격 한 번에 걸리는 시간(초). 화면의 공격 동작(knightModel·units3d)과 맞는 소리(audio)가 같은 표를 본다.
 * 그림 도구(three)를 쓰지 않는 자료 파일이라 소리·엔진 쪽에서도 가볍게 가져다 쓴다.
 */

/** 공격 동작이 시작되고 무기가 닿아 보이기까지의 비율 (units3d 의 ATK_EDGES 둘째 경계 = 맞는 순간 자세) */
export const LAND_AT = 0.2;
/** 5.58 이 병종의 무기가 닿아 보이기까지 걸리는 시간(초) */
export const landDelay = (id: string): number => (ATTACK_DUR[id] ?? 0.15) * LAND_AT;

/** 5.108.1 멀리서 쏘는 병력: 겨누기 → 쏘기 → 거두기. 몸을 던지지 않으니 움직임은 작고, 포는 뒤로 밀리기도 한다 */
export const AIM_UNITS: Record<string, number> = {
  ms_slinger: 0.75, vc_lancer: 0.6, pl_jar: 0.7, pl_jarBig: 0.7, yr_guard: 0.4, yr_hangar: 0.7, ms_lamp: 0.6, cx_ray: 0.7, an_answer: 0.55, an_valley: 0.8, ed_wheel: 0.3, ed_walker: 0.8, cx_tower: 0.9, rh_thrower: 0.6, rh_kite: 0.5, ir_gunner: 0.55, ir_cannon: 0.8, tm_harpooner: 0.6, tm_sailcar: 0.8, lt_spinner: 0.6, md_archer: 0.55, md_needle: 0.75, nd_slinger: 0.7, rl_lantern: 0.55, rl_orrery: 0.8, vn_harpooner: 0.65, sg_sling: 0.7, sg_logcart: 0.8, mu_piper: 0.55, mu_drum: 0.7, ky_cover: 0.55, ky_wheel: 0.5, ky_wagon: 0.3, nb_blower: 0.6, nb_wagon: 0.8, iv_signal: 0.7, iv_beacon: 0.8, wa_bellman: 0.6, wa_shrine: 0.8, rk_slot: 0.7, cn_scribe: 0.55, cn_warden: 0.7,
};

/**
 * 5.49 가까이서 싸우는 병력: 무기에 맞는 공격 동작이 있고(strike.ts), 서 있을 때 숨쉬기·떠다니는 일렁임은 병종 공용 것을 그대로 쓴다.
 * 값은 공격 한 번에 걸리는 시간(초): 가벼운 갈퀴·칼은 짧게, 큰 망치·주먹은 길게
 */
export const CLOSE_UNITS: Record<string, number> = {
  ...AIM_UNITS,
  hlv_spear: 0.5, pl_cup: 0.5, pl_cupBig: 0.55, pl_gate: 0.7, pl_sea: 0.8, vc_armor: 0.55, vc_bearer: 0.75, yr_keeper: 0.6, hlv_shield: 0.55, gd_infantry: 0.55, gd_giant: 0.85, lc_stoker: 0.6, rl_acolyte: 0.5, hg_drill: 0.5, wa_companion: 0.55, iv_warden: 0.55, rh_runner: 0.45, ir_warder: 0.5, ms_small: 0.5, cx_stele: 0.75, an_belfry: 0.65, ed_dozer: 0.6, dr_shield: 0.55, dr_pike: 0.65, dr_gate: 0.85, tm_hooker: 0.6, nb_porter: 0.55, sg_hewer: 0.55, sg_sawyer: 0.65, mu_sogo: 0.5, mu_ribbon: 0.6, ky_roper: 0.6, nd_plumb: 0.6, nd_spire: 0.75, md_ward: 0.55, lt_lantern: 0.6, lt_cradle: 0.7, vn_warden: 0.55, vn_colossus: 0.8, rk_bouncer: 0.55, rk_dealer: 0.5, cc_shield: 0.5, v07_jumpAssaulter: 0.45,
  cha_thrall: 0.5, cha_wraith: 0.5, ech_reaper: 0.65, ech_shade: 0.45, oy_chain: 0.7, tn_string: 0.55,
  vk_warden: 0.6, bor_lancer: 0.55, mag_crab: 0.5, mag_golem: 0.85, en_colossus: 0.95,
  // 5.51 던지는 병력 · 치는 병력
  hlv_javelin: 0.7, gd_slinger: 0.7, cha_bonecaster: 0.7, ign_tosser: 0.75, tr_slinger: 0.65, kt_thrower: 0.7, zrk_spiker: 0.65,
  tr_shield: 0.6, tr_beast: 0.45, kt_crab: 0.5, kt_giant: 0.9, zrk_novice: 0.45, zrk_wrestler: 0.6, ru_pruner: 0.55,
  mta_hero: 0.55, mta_deckhand: 0.5, mta_loader: 0.8,
  jn_spear: 0.5, jn_shield: 0.6, jn_titan: 0.8, ug_hammer: 0.75, en_archon: 1.0, mr_warden: 0.6, ion_warden: 0.6, cha_ossuary: 0.8, en_grasp: 0.9, au_weight: 0.6, fx_apprentice: 0.6, fx_anvil: 0.65, ev_charger: 0.45, tn_timpani: 0.5,
  // 5.65 외계 생물로 다시 지은 크쉬르 병력 (미친 심층 무리도 같은 몸)
  ksh_jaw: 0.45, ksh_thrower: 0.65, ksh_trapper: 0.65, ksh_maw: 0.75, cd_jaw: 0.45, cd_thrower: 0.65, cd_trapper: 0.65, cd_maw: 0.75, cd15_maw: 0.75,
  sl_spinner: 0.45, sl_webber: 0.75, sl_cocoon: 0.6, sl_weaver: 0.9,
  // 결정 군체·허기 무리
  en_mite: 0.35, en_spitter: 0.7, en_carapace: 0.7, en_hiveMother: 1.0, en_festKing: 0.95, en_leech: 0.4, en_maw: 0.6, en_brood: 0.95, en_abyss: 1.05,
  // 아르케·셀린·베스파
  arc_swarmling: 0.4, arc_spawnling: 0.4, arc_hornbug: 0.7, arc_carrier: 0.6, arc_mother: 0.9, sel_stalker: 0.45, sel_spitter: 0.65, sel_behemoth: 0.8, sel_broodmother: 0.6, sel_broodling: 0.4,
  ves_larva: 0.4, ves_stinger: 0.6, ves_host: 0.7, ves_queen: 0.85,
  // 5.66 오드라 (미친 심층 무리도 같은 몸)
  odr_worm: 0.4, odr_spitter: 0.7, odr_digger: 0.75, odr_eggsac: 0.6, cd_worm: 0.4, cd_spitter: 0.7, cd_digger: 0.75, cd_eggsac: 0.6, cd_swallower: 0.8, cd_blackMother: 0.9, cd15_digger: 0.8, cd15_colossus: 0.95,
  // 5.69 우르샤 (미친 심층 무리도 같은 몸)
  urs_tendril: 0.45, urs_inker: 0.7, urs_bog: 0.75, cd_tendril: 0.45, cd_inker: 0.7, cd_bog: 0.75, cd15_bog: 0.8,
};
/** 4.67 공격 한 번에 걸리는 시간(초): 빠른 칼날은 짧게, 돌 거인은 묵직하게 */
export const ATTACK_DUR: Record<string, number> = { ...CLOSE_UNITS, sg_hero: 0.75, mu_hero: 0.6, ky_hero: 0.75, rh_hero: 0.45, ms_hero: 0.8, cv_ember: 0.7, fp_orden: 0.7, en_coldMote: 0.45, en_coldHusk: 0.85, en_sunHand: 1.05, fp_echo: 0.6, en_lastKnight: 0.7, ion_hero: 0.36, hlv_hero: 0.48, tr_hero: 0.55, zrk_hero: 0.3, cha_hero: 0.62, lnx_suit: 0.42, vlo_knight: 0.5, urs_tentacle: 0.7, hg_tentacle: 0.7, cd_tentacle: 0.7,
  // 엑스마키나: 창 찌르기 · 수호기 철퇴 내려치기 · 포격기 포신 들어 쏘기(묵직하게)
  exm_hero: 0.42, exm_warden: 0.55, exm_cannon: 0.7,
  // 5.14 브란 거신: 버킷을 감았다 내려찍으며 포를 쏜다 (무겁게)
  brn_colossus: 0.62,
  // 걸어 다니는 고목: 팔을 높이 감았다가 앞을 쓸어 내린다
  ru_ancient: 0.8 };
