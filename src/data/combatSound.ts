/**
 * 5.57 맞는 소리 표: 무엇으로 쳤나(무기) × 무엇이 맞았나(몸 재질).
 * 병종마다 적지 않고 태그로 정한 뒤, 태그만으로는 틀리는 것만 이름으로 바로잡는다.
 */
import { FLIGHT, type FlightBurst } from './flight';
import type { DeathBody, HitFeel, HitMaterial, HitTone, HitWeapon, SoundKind, UnitDef } from '../engine/types';

/** 이름 앞머리로 정하는 재질 (위상 종족은 결정, 잔향·망령은 유령, 파수대는 돌) */
const BY_PREFIX: ReadonlyArray<readonly [string, HitMaterial]> = [
  ['vel_', 'crystal'], ['orr_', 'crystal'], ['ion_', 'crystal'], ['nd_', 'crystal'], ['jn_', 'crystal'], ['mr_', 'crystal'], ['df_phase', 'crystal'],
  ['ech_', 'ghost'], ['lt_', 'ghost'], ['mu_', 'ghost'], ['oy_', 'ghost'],
];
/** 태그·앞머리만으로는 틀리는 것 */
const BY_ID: Record<string, HitMaterial> = {
  // 결정·얼음·유리
  en_mite: 'crystal', bor_colossus: 'crystal', ev_hulk: 'crystal', cc_statue: 'crystal', rl_orrery: 'crystal', cc_mirror: 'crystal', cc_shield: 'crystal', df_frostSpire: 'crystal', arc_nest: 'flesh',
  // 돌
  ms_hero: 'stone', ms_small: 'stone', ms_slinger: 'stone', ms_lamp: 'stone', cx_stele: 'stone', cx_ray: 'stone', cx_tower: 'stone', dr_shield: 'stone', dr_pike: 'stone', dr_gate: 'stone', df_standStone: 'stone', df_oldAltar: 'stone', en_shard: 'stone', en_spear: 'stone', en_colossus: 'stone', en_obelisk: 'stone', en_archon: 'stone', en_warden: 'stone',
  en_coldMote: 'stone', en_coldHusk: 'stone', en_sunHand: 'stone', gd_giant: 'stone', tr_stake: 'stone', odr_mouth: 'stone', cd_mouth: 'stone',
  exm_altar: 'stone', df_haloSanctum: 'stone', df_judgmentSpire: 'stone', cha_ossuary: 'stone', cha_bonecaster: 'stone',
  // 나무는 둔탁한 살 쪽이 가깝다
  ru_ancient: 'flesh', ru_sprout: 'flesh', ru_bush: 'flesh', ru_tree: 'flesh',
  an_belfry: 'stone', an_valley: 'stone',
  // 유령·그림자
  cha_thrall: 'ghost', cha_wraith: 'ghost', cha_hero: 'ghost', rie_wisp: 'ghost', rie_chorus: 'ghost', rie_requiem: 'ghost',
  an_answer: 'ghost', tn_choir: 'ghost', tn_string: 'ghost', nox_orb: 'ghost', nox_wall: 'ghost', nox_umbra: 'ghost', fp_echo: 'ghost', en_voice: 'ghost', oy_bell: 'metal',
  // 군체 (생체 태그가 없는 옛 병종)
  en_spitter: 'flesh', en_carapace: 'flesh', en_wraith: 'flesh', en_hiveMother: 'flesh', en_festKing: 'flesh',
};

const matCache = new Map<string, HitMaterial>();
export function materialOf(def: UnitDef): HitMaterial {
  let m = matCache.get(def.id);
  if (!m) {
    const t = def.tags;
    m = BY_ID[def.id] ?? BY_PREFIX.find(([p]) => def.id.startsWith(p))?.[1]
      ?? (t.includes('bio') ? 'flesh'
        // 맨몸에 가까운 보병은 살, 갑옷·기계 몸은 쇠
        : t.includes('infantry') && !t.includes('armored') && !t.includes('mech') ? 'flesh' : 'metal');
    matCache.set(def.id, m);
  }
  return m;
}

/** 둔기(주먹·망치·방패·몸통)로 치는 근접 병력. 나머지 근접은 날붙이 */
const BLUNT = new Set(['pl_gate', 'pl_cupBig', 'pl_sea', 'an_belfry', 'vc_bearer', 'yr_keeper', 'mu_hero', 'mu_sogo', 'mu_ribbon', 'ky_roper', 'nb_porter', 'hg_drill', 'wa_companion', 'nd_plumb', 'nd_spire', 'md_ward', 'lt_lantern', 'vn_warden', 'vn_colossus', 'rl_acolyte', 'rk_bouncer', 'mta_hero', 'mta_deckhand', 'mta_loader', 'vlo_squire', 'zrk_novice', 'zrk_wrestler', 'zrk_ironjaw', 'zrk_hero', 'hlv_shield', 'tr_shield', 'au_weight', 'ion_warden', 'cha_ossuary',
  'exm_warden', 'cn_warden', 'fx_apprentice', 'fx_anvil', 'jn_shield', 'jn_titan', 'gd_giant', 'ru_ancient', 'cc_shield', 'kt_giant', 'en_coldHusk',
  'mag_golem', 'en_colossus', 'en_grasp', 'mr_warden', 'vk_warden', 'oy_chain', 'lc_stoker', 'sl_cocoon', 'sel_behemoth', 'arc_mother', 'ev_hulk', 'en_carapace', 'en_rammer',
  'vel_warden', 'grt_hulk', 'arc_carrier', 'ves_host', 'odr_digger', 'cd_digger', 'cd15_digger', 'urs_bog', 'cd_bog', 'sl_weaver']);
/**
 * 탄으로 적혀 있지만 몸으로 치는 병력 (총·광선 소리를 내면 어색한 것).
 * 던지는 병력은 여기 없다: 던진 것이 날아가 맞으므로 총성만 바꾼다 (THROWN).
 */
const CLOSE = new Set(['v07_jumpAssaulter', 'ech_reaper', 'ech_shade', 'mag_crab', 'mag_golem', 'bor_lancer', 'oy_chain', 'tr_beast', 'mr_warden', 'ev_charger', 'vk_warden', 'lc_stoker',
  'jn_spear', 'gd_infantry', 'ru_pruner', 'kt_crab', 'en_grasp', 'en_colossus',
  'arc_swarmling', 'arc_spawnling', 'arc_mother', 'sel_stalker', 'sel_behemoth', 'sel_broodling', 'sl_spinner', 'sl_cocoon', 'ev_hulk',
  'en_mite', 'en_carapace', 'en_leech', 'en_maw', 'en_rammer',
  'ksh_jaw', 'ksh_maw', 'cd_jaw', 'cd_maw', 'cd15_maw',
  // 5.150 설명에는 찌르고 물어뜯고 내리찍는다고 되어 있는데 총성이 나던 병력
  'vel_lancer', 'vel_warden', 'lin_warden', 'grt_hulk', 'sg_hewer', 'vn_colossus', 'mag_scrapWall', 'arc_carrier', 'sl_weaver', 'ves_larva', 'ves_host',
  'odr_worm', 'odr_digger', 'cd_worm', 'cd_digger', 'cd15_digger', 'urs_tendril', 'urs_bog', 'cd_tendril', 'cd_bog']);
/** 광선으로 적혀 있지만 불을 뿜는 병력 */
export const FLAME = new Set(['mrg_flameTank']);
/** 손으로 던지거나 무릿매로 날리는 병력 */
const THROWN = new Set(['rh_thrower', 'rk_dealer', 'sg_sling', 'sg_logcart', 'hlv_javelin', 'gd_slinger', 'cha_bonecaster', 'ign_tosser', 'tr_slinger', 'tr_hero', 'kt_thrower', 'zrk_spiker', 'ksh_thrower', 'cd_thrower', 'sl_webber']);

export const isClose = (def: UnitDef): boolean => (!!def.projectile.cleave && !def.projectile.cleave.flame) || CLOSE.has(def.id);
export const isBlunt = (def: UnitDef): boolean => BLUNT.has(def.id) || !!def.projectile.cleave?.slam;
export const isThrown = (def: UnitDef): boolean => THROWN.has(def.id);

/** 활을 쏘는 병력 */
const BOW = new Set(['vlo_archer', 'fx_ember', 'en_hollowArcher', 'cc_archer']);
/** 생체이지만 총을 든 병력 */
const GUN = new Set(['ev_rifle', 'mar_diver']);
/** 생체이지만 사람 모습인 병력: 짐승 소리를 내지 않는다 */
const HUMAN = new Set(['zrk_novice', 'zrk_wrestler', 'zrk_spiker', 'zrk_hero', 'tr_hero', 'tr_slinger', 'tr_shield', 'mar_diver', 'ev_rifle', 'ev_charger', 'ev_flamer', 'ru_pruner', 'au_scribe', 'cn_reader']);
const isSmall = (style: UnitDef['projectile']['style']): boolean => style === 'bullet' || style === 'tracer';
/** 던져 올리는 묵직한 것 */
const HURLED = new Set(['rock', 'ice', 'crate']);
/** 5.152 터지는 모습에 맞춘 소리. 없는 것(부스러기·불꽃)은 무기 갈래의 소리를 그대로 쓴다 */
const BURST_FEEL: Partial<Record<FlightBurst, HitFeel>> = { acid: 'acid', frost: 'ice', stone: 'rock', light: 'glow', sound: 'wave', spore: 'puff', web: 'puff', water: 'water', ink: 'water' };
/** 박히는 것: 무엇이 묻었든 꽂히는 소리가 앞선다 */
const PIERCES = new Set(['arrow', 'spear', 'spike', 'card', 'rivet']);
const WOOD = new Set(['ru_ancient', 'ru_sprout', 'ru_bush', 'ru_tree', 'ru_pollen']);

const creature = (def: UnitDef): boolean => materialOf(def) === 'flesh' && (def.tags.includes('bio') || !def.tags.includes('infantry')) && !HUMAN.has(def.id);

/** 공격력을 올려 큰 대포·저격 소리의 선(46·40)을 넘었지만 무기는 그대로인 병력. 소리도 그대로 둔다. */
const SAME_SHOT = new Set(['icl_siegeWalker', 'ign_giant', 'lgn_ironHowitzer', 'lgn_rockCitadel']);

/** 쏘는 소리: 탄 모양만으로 정하던 것을 누가 얼마나 센 것을 쏘는지까지 본다 (5.60) */
export function shotOf(def: UnitDef, style: UnitDef['projectile']['style'], base: SoundKind): SoundKind {
  if (FLIGHT[def.id]?.way) return FLIGHT[def.id].way === 'jet' ? 'shotJet' : 'shotHurl';
  if (style === 'beam' || style === 'rail' || style === 'missile') return base;
  if (BOW.has(def.id)) return 'shotBow';
  // 5.152 총성·대포 소리가 나던 빛 덩이, 소리 물결, 물줄기, 무거운 물건
  const fly = FLIGHT[def.id];
  if (fly?.body === 'ice' && isSmall(style)) return 'shotShard';
  if (fly && !fly.body && fly.burst === 'light') return 'shotGlow';
  if (fly && !fly.body && fly.burst === 'sound') return 'shotWave';
  if (fly?.burst === 'water') return 'shotJet';
  if (fly?.body === 'blob') return 'shotSpit';
  if (fly?.body === 'spear') return 'shotHurl'; // 김으로 쏘는 작살 (손으로 던지는 창은 THROWN)
  if (fly?.body && HURLED.has(fly.body) && (style === 'shell' || style === 'grenade')) return 'shotHurl';
  const m = materialOf(def), dmg = def.stats.attackDamage, small = isSmall(style);
  if (m === 'flesh' && !GUN.has(def.id) && creature(def) && (small || style === 'grenade')) return 'shotSpit';
  if (SAME_SHOT.has(def.id)) return base;
  if (small) return m === 'crystal' || m === 'ghost' || m === 'stone' ? 'shotShard' : dmg >= 40 ? 'shotSniper' : base;
  return dmg >= 46 ? 'shotCannon' : base;
}

/** 쓰러진 몸 (5.60). 기계는 undefined: 본래의 쇠 부서지는 소리 */
export function deathBodyOf(def: UnitDef): DeathBody | undefined {
  const m = materialOf(def);
  if (m === 'metal' || def.id === 'un_gateEngine') return undefined;
  if (m !== 'flesh') return m;
  return WOOD.has(def.id) ? 'wood' : creature(def) ? 'beast' : 'human';
}

export function weaponOf(def: UnitDef | undefined, style: UnitDef['projectile']['style']): HitWeapon {
  if (def) {
    if (def.projectile.cleave?.flame || FLAME.has(def.id)) return 'beam';
    if (isClose(def)) return isBlunt(def) ? 'blunt' : 'blade';
    if (style === 'beam' || style === 'rail') { const way = FLIGHT[def.id]?.way; if (way === 'limb') return 'blunt'; if (way) return 'shell'; } // 5.155 광선처럼 셈하지만 채찍·갈고리·물줄기
  }
  return style === 'beam' ? 'beam' : style === 'shell' || style === 'grenade' || style === 'missile' ? 'shell' : 'bullet';
}

/* ───────────── 5.77 때리는 느낌 · 세력 색 ───────────── */

/** 옛 방식의 칼과 주먹이 어울리는 쪽: 기사, 북방 전사, 망자, 거울 기사, 정원사 */
const OLD_ARMS = ['vlo_', 'hlv_', 'sg_', 'gd_', 'cc_', 'cha_', 'ech_', 'oy_', 'tn_', 'ru_', 'mag_', 'zrk_', 'fp_orden', 'en_hollow', 'en_lastKnight', 'cv_ember'];
/** 병종의 이름 앞머리로 정하는 세력 색. 개척 연합·강철(총과 기계)과 마렌·에반은 덧붙이지 않는다 */
const TONES: ReadonlyArray<readonly [HitTone, readonly string[]]> = [
  ['light', ['md_', 'hel_', 'nox_', 'vlo_', 'ast_', 'fx_', 'df_solar', 'df_beacon']],
  ['glass', ['nd_', 'vel_', 'orr_', 'ion_', 'mr_', 'jn_', 'df_phase']],
  ['bio', ['nb_', 'sel_', 'arc_', 'ves_', 'zrk_', 'sl_', 'odr_', 'ksh_', 'urs_', 'tr_', 'kt_', 'cd_', 'cd15_', 'hg_tentacle', 'df_thorn', 'df_spore', 'df_burrow', 'df_acid']],
  ['scrap', ['ky_', 'grt_', 'mag_', 'brn_', 'ign_', 'lc_', 'rk_', 'df_scrap', 'df_junk']],
  ['frost', ['bor_', 'iv_', 'ska_', 'lin_', 'hlv_', 'sg_', 'gd_', 'df_frost', 'df_hail', 'en_cold']],
  ['void', ['rie_', 'lt_', 'mu_', 'ech_', 'cha_', 'oy_', 'tn_', 'an_', 'df_resonator', 'df_echo', 'fp_echo', 'en_hollow', 'en_voice']],
  ['halo', ['exm_', 'au_', 'cn_', 'cc_', 'rl_', 'wa_', 'df_judgment', 'df_halo']],
];
const has = (id: string, list: readonly string[]): boolean => list.some((p) => id.startsWith(p));

const toneCache = new Map<string, HitTone | null>();
export function toneOf(def: UnitDef): HitTone | undefined {
  let t = toneCache.get(def.id);
  if (t === undefined) {
    const m = materialOf(def);
    // 표에 없는 적은 몸으로 짐작한다: 결정 군체는 유리, 생물은 떨림
    t = TONES.find(([, l]) => has(def.id, l))?.[0] ?? (def.id.startsWith('en_') ? (m === 'crystal' ? 'glass' : m === 'ghost' ? 'void' : m === 'flesh' && creature(def) ? 'bio' : null) : null);
    toneCache.set(def.id, t);
  }
  return t ?? undefined;
}

/** 누가 w 로 때렸을 때의 느낌. 주인을 모르면(이미 쓰러짐) 무기 갈래의 기본값 */
export function feelOf(def: UnitDef | undefined, w: HitWeapon): HitFeel {
  if (!def) return w === 'blade' ? 'vibro' : w === 'blunt' ? 'slam' : w;
  if (w === 'shell' || w === 'bullet') {
    const fly = FLIGHT[def.id], burst = fly && !PIERCES.has(fly.body ?? '') ? BURST_FEEL[fly.burst] : undefined;
    if (burst) return burst;
  }
  if (w === 'shell') return 'shell';
  if (w === 'beam') return def.projectile.cleave?.flame || FLAME.has(def.id) ? 'burn' : 'beam';
  if (w === 'bullet') {
    if (isThrown(def)) return 'dart';
    const shot = shotOf(def, def.projectile.style, 'shotLight');
    return shot === 'shotBow' || shot === 'shotSpit' || shot === 'shotShard' || shot === 'shotHurl' ? 'dart' : 'bullet';
  }
  const m = materialOf(def), beast = m === 'flesh' && creature(def);
  if (w === 'blade') return beast || def.id === 'en_mite' ? 'claw' : has(def.id, OLD_ARMS) ? 'edge' : 'vibro';
  return beast || m === 'flesh' || (has(def.id, OLD_ARMS) && !def.tags.includes('mech')) ? 'fist' : 'slam';
}
