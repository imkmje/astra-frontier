/**
 * 4.75.1 스킬 연출 계열: 같은 '광선·범위 타격·지대'라도 사령관 개념에 맞는 모양으로 그린다.
 *  · flame 불(이그나·브란 분사)   · water 물(마렌)          · ice 얼음(서리족)
 *  · rift 위상(공간 균열·시간)     · solar 항성(햇빛·흑점)   · echo 잔향(소리·넋)
 *  · spore 공생(포자·점액)         · scrap 고철(잡동사니·자기) · tech 기계(레이저·포격·전자)
 *  · quake 땅(발을 구르거나 땅을 울린다: 하늘에서 떨어지는 것이 없다, 5.90)
 * 화면(3D 연출·바닥 그림)만 쓰고, 규칙은 바꾸지 않는다.
 */
import { commanders } from './roster';

export type SkillLook = 'flame' | 'water' | 'ice' | 'rift' | 'solar' | 'echo' | 'spore' | 'scrap' | 'tech' | 'quake';

const BY_COMMANDER: Record<string, SkillLook> = {
  valkyrie07: 'tech', ironclad: 'tech', logan: 'tech', seraph: 'tech', morgan: 'tech', lennox: 'tech', aster: 'tech', volkova: 'tech', hagen: 'tech', marta: 'tech', tamar: 'tech', edict: 'tech', yoram: 'tech', irma: 'tech', rahun: 'tech',
  selin: 'spore', arche: 'spore', vespa: 'spore', evan: 'spore', silla: 'spore', ruen: 'spore', nubi: 'spore',
  veil: 'rift', orr: 'rift', ion: 'rift', miro: 'rift', nadir: 'rift', janu: 'rift',
  grit: 'scrap', magna: 'scrap', bran: 'scrap', loco: 'scrap', riko: 'scrap', kaya: 'scrap', igna: 'flame',
  helia: 'solar', nox: 'solar', velo: 'solar', fornax: 'solar', meridia: 'solar', vacant: 'solar',
  rien: 'echo', echo: 'echo', charon: 'echo', oyeon: 'echo', tonica: 'echo', anaphora: 'echo', lethe: 'echo', muyoung: 'echo', teres: 'spore',
  borea: 'ice', ivar: 'ice', skadi: 'ice', linnea: 'ice', halvar: 'ice', sigur: 'ice', grida: 'ice', zarkan: 'spore', maren: 'water', pluvia: 'water',
  odra: 'spore', kshir: 'spore', ursha: 'water', kecht: 'spore',
  exmachina: 'solar', aurea: 'solar', canon: 'solar', cecilia: 'solar', rael: 'solar', viator: 'solar',
  velken: 'flame', dor: 'quake', calix: 'quake', mos: 'quake',
};
/** 사령관 계열과 다른 스킬 */
const BY_SKILL: Record<string, SkillLook> = {
  brn_furnace: 'flame', brn_deputyFurnace: 'flame',
  ast_repair: 'tech',
  lc_coal: 'flame', lc_deputyCoal: 'flame', brn_deputyStomp: 'flame', // 불붙은 석탄, 굴착 폭약
  zrk_stomp: 'quake', zrk_deputyStomp: 'quake', odr_quake: 'quake', odr_deputyQuake: 'quake', brn_stomp: 'quake', tr_tremor: 'quake',
};

let prefix: Map<string, string> | null = null;
function ownerOf(skillId: string): string | undefined {
  if (!prefix) {
    prefix = new Map();
    for (const c of commanders) for (const s of [...c.skills, c.deputy.skill]) prefix.set(s.id.split('_')[0], c.id);
  }
  return prefix.get(skillId.split('_')[0]);
}

/** 효과의 sourceSkillId('ult_<사령관>' 포함)로 연출 계열을 고른다. 모르면 undefined (공용 연출) */
export function lookOf(sourceSkillId: string | undefined): SkillLook | undefined {
  if (!sourceSkillId) return undefined;
  if (sourceSkillId.startsWith('ult_')) return BY_COMMANDER[sourceSkillId.slice(4)];
  const own = BY_SKILL[sourceSkillId];
  if (own) return own;
  const c = ownerOf(sourceSkillId);
  return c ? BY_COMMANDER[c] : undefined;
}
