/**
 * 5.57 맞는 소리 표: 무엇으로 쳤나(무기) × 무엇이 맞았나(몸 재질).
 * 병종마다 적지 않고 태그로 정한 뒤, 태그만으로는 틀리는 것만 이름으로 바로잡는다.
 */
import type { HitMaterial, HitWeapon, UnitDef } from '../engine/types';

/** 이름 앞머리로 정하는 재질 (위상 종족은 결정, 잔향·망령은 유령, 파수대는 돌) */
const BY_PREFIX: ReadonlyArray<readonly [string, HitMaterial]> = [
  ['vel_', 'crystal'], ['orr_', 'crystal'], ['ion_', 'crystal'], ['jn_', 'crystal'], ['mr_', 'crystal'], ['df_phase', 'crystal'],
  ['ech_', 'ghost'], ['oy_', 'ghost'],
];
/** 태그·앞머리만으로는 틀리는 것 */
const BY_ID: Record<string, HitMaterial> = {
  // 결정·얼음·유리
  en_mite: 'crystal', bor_colossus: 'crystal', ev_hulk: 'crystal', cc_statue: 'crystal', cc_mirror: 'crystal', cc_shield: 'crystal', df_frostSpire: 'crystal', arc_nest: 'flesh',
  // 돌
  en_shard: 'stone', en_spear: 'stone', en_colossus: 'stone', en_obelisk: 'stone', en_archon: 'stone', en_warden: 'stone',
  en_coldMote: 'stone', en_coldHusk: 'stone', en_sunHand: 'stone', gd_giant: 'stone', tr_stake: 'stone', odr_mouth: 'stone', cd_mouth: 'stone',
  exm_altar: 'stone', df_haloSanctum: 'stone', df_judgmentSpire: 'stone', cha_ossuary: 'stone', cha_bonecaster: 'stone',
  // 나무는 둔탁한 살 쪽이 가깝다
  ru_ancient: 'flesh', ru_sprout: 'flesh', ru_bush: 'flesh', ru_tree: 'flesh',
  // 유령·그림자
  cha_thrall: 'ghost', cha_wraith: 'ghost', cha_hero: 'ghost', rie_wisp: 'ghost', rie_chorus: 'ghost', rie_requiem: 'ghost',
  tn_choir: 'ghost', tn_string: 'ghost', nox_orb: 'ghost', nox_wall: 'ghost', nox_umbra: 'ghost', fp_echo: 'ghost', en_voice: 'ghost', oy_bell: 'metal',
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
const BLUNT = new Set(['vlo_squire', 'zrk_novice', 'zrk_wrestler', 'zrk_ironjaw', 'zrk_hero', 'hlv_shield', 'tr_shield', 'au_weight', 'ion_warden', 'cha_ossuary',
  'exm_warden', 'cn_warden', 'fx_apprentice', 'fx_anvil', 'jn_shield', 'jn_titan', 'gd_giant', 'ru_ancient', 'cc_shield', 'kt_giant', 'en_coldHusk',
  'mag_golem', 'en_colossus', 'en_grasp', 'mr_warden', 'vk_warden', 'oy_chain', 'lc_stoker', 'sl_cocoon', 'sel_behemoth', 'arc_mother', 'ev_hulk', 'en_carapace', 'en_rammer']);
/**
 * 탄으로 적혀 있지만 몸으로 치는 병력 (총·광선 소리를 내면 어색한 것).
 * 던지는 병력은 여기 없다: 던진 것이 날아가 맞으므로 총성만 바꾼다 (THROWN).
 */
const CLOSE = new Set(['v07_jumpAssaulter', 'ech_reaper', 'ech_shade', 'mag_crab', 'mag_golem', 'bor_lancer', 'oy_chain', 'tr_beast', 'mr_warden', 'ev_charger', 'vk_warden', 'lc_stoker',
  'jn_spear', 'gd_infantry', 'ru_pruner', 'kt_crab', 'en_grasp', 'en_colossus',
  'arc_swarmling', 'arc_spawnling', 'arc_mother', 'sel_stalker', 'sel_behemoth', 'sel_broodling', 'sl_spinner', 'sl_cocoon', 'ev_hulk',
  'en_mite', 'en_carapace', 'en_leech', 'en_maw', 'en_rammer']);
/** 손으로 던지거나 무릿매로 날리는 병력 */
const THROWN = new Set(['hlv_javelin', 'gd_slinger', 'cha_bonecaster', 'ign_tosser', 'tr_slinger', 'kt_thrower', 'zrk_spiker']);

export const isClose = (def: UnitDef): boolean => (!!def.projectile.cleave && !def.projectile.cleave.flame) || CLOSE.has(def.id);
export const isThrown = (def: UnitDef): boolean => THROWN.has(def.id);

export function weaponOf(def: UnitDef | undefined, style: UnitDef['projectile']['style']): HitWeapon {
  if (def) {
    if (def.projectile.cleave?.flame) return 'beam';
    if (isClose(def)) return BLUNT.has(def.id) || def.projectile.cleave?.slam ? 'blunt' : 'blade';
  }
  return style === 'beam' ? 'beam' : style === 'shell' || style === 'grenade' || style === 'missile' ? 'shell' : 'bullet';
}
