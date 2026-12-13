/**
 * 유닛 3D 표현 (2.3.0).
 * 병종 정의(태그·이동 방식·크기)를 보고 모델 종류를 고른 뒤, 종류마다 InstancedMesh 하나로 그린다.
 *  - 아군 기계 : 시안의 전차·부양 장갑차·보행기갑·자주포·포탑·수송선·보병
 *  - 적 기계   : 같은 모델에 붉은 표식등 (진영은 바닥 고리 색으로도 구별)
 *  - 군체 생물 : 진드기·분쇄종·망령 (셀린의 아군 생체 병력은 보랏빛)
 * 2.5.0 에서 병종마다 고유 모델로 늘린다.
 */
import * as THREE from 'three';
import { COMMANDER_MODELS as BASE_MODELS } from './commanderModels';
/**
 * 4.76 고도화한 병력 모델: src/render3d/models/*.ts 가 `export const MODELS: Record<병종 id, (ph) => Group>` 를 내면
 * 그 병종은 원래 모양(함선·서명 모양 포함)보다 이것을 먼저 쓴다. 파일을 더하기만 하면 등록된다.
 */
const UPGRADED: Record<string, (ph: number) => THREE.Group> = Object.assign({},
  ...Object.values(import.meta.glob<{ MODELS?: Record<string, (ph: number) => THREE.Group> }>('./models/*.ts', { eager: true })).map((m) => m.MODELS ?? {}));
const COMMANDER_MODELS = { ...BASE_MODELS, ...UPGRADED };
import { DEFENSE_MODELS } from './defenseModels';
import { DIVE_FALL_START, DIVE_RISE_END } from '../engine/ultRun';

/** 4.66 영웅 몸집 기준 (작을수록 화면에서 크다) */
// mar_serpent: 몸이 길어 위에서 본 폭(=길이)으로 맞추면 작아 보인다 → 몸통 기준으로 잡아 사령관 대표 기갑답게 크게
const HERO_FOOT: Record<string, number> = { ion_hero: 0.95, hlv_hero: 0.95, zrk_hero: 0.95, cha_hero: 1.4, lnx_suit: 0.88, mar_serpent: 4.6 };
import { ATTACK_DUR, ATTACK_POSE, ATTACK_STEPS, ATTACK_UNITS, IDLE_POSE, IDLE_SEC, IDLE_STEPS, IDLE_UNITS, KNIGHT_STRIDE, SOLO_UNITS, SWING_UNITS } from './knightModel';
import * as M from '../mockup/models';
import * as F from './frontierModels';
import { SIGNATURES, SOLDIER_SIGS } from './signatures';
import { buildOriginModel } from './originModels';
import type { KitId } from './originKits';
import { kitFor } from './originKits';
import { bake, type BakedModel, type BakedPart } from './bake';
import { buildMechPose, hasMech, SHOOT_POSE, type MechId } from './mechKit';
import { buildShip, SHIP_UNITS } from './shipKit';
import { occlude } from './occlusion';
import { buildKitTurret, TURRET_UNITS } from './turretKit';
import type { UnitDef, UnitState } from '../engine/types';
import { morphOf } from '../engine/types';
import { addEmblem } from './emblems';
import { CRACK_AT, morphPose, type MorphPose } from '../engine/morph';

export type ModelKind = 'soldier' | 'tank' | 'apc' | 'walker' | 'artillery' | 'turret' | 'air' | 'drone' | 'mite' | 'crusher' | 'wraith';
/** friend: AI 아군 사령관의 기계 병력 (3.1.1, 테두리·발광 띠가 초록) */
export type Variant = 'ally' | 'friend' | 'enemy' | 'bio';

/**
 * 사령관별 도색 (2.5.0): 같은 모양이라도 누구 부대인지 한눈에 보이게
 *  hull: 차체 주색 · dark: 차체 어두운 판 · accent: 발광 띠·추진기
 */
export interface Livery { id: string; hull: number; dark: number; accent: number }
export const LIVERIES: Record<string, Livery> = {
  ironclad: { id: 'ironclad', hull: 0x7d7f62, dark: 0x45463a, accent: 0xf0a03c },   // 올리브 중장갑
  valkyrie07: { id: 'valkyrie07', hull: 0xb9bec2, dark: 0x55606a, accent: 0x4fd1e8 }, // 궤도 강하대: 밝은 회백
  logan: { id: 'logan', hull: 0x6f7c8c, dark: 0x3b4450, accent: 0x8ea8ff },          // 청회색 요새 강철
  morgan: { id: 'morgan', hull: 0xb39a45, dark: 0x3e3a30, accent: 0x58c8ff },         // 공병 황토, 초상의 하늘색 표시등 (4.39: 초록은 AI 아군 색과 헷갈려 바꿈)
  seraph: { id: 'seraph', hull: 0xc9c2b0, dark: 0x6a5f4a, accent: 0xffd166 },         // 상아·금빛 공중 강습
  selin: { id: 'selin', hull: 0x4a3858, dark: 0x2e2438, accent: 0xc58cff },
  echo: { id: 'echo', hull: 0x4e6e6a, dark: 0x22302e, accent: 0x9fe0d0 },           // 망령: 흐릿한 청록
  magna: { id: 'magna', hull: 0x7a6248, dark: 0x3a2e24, accent: 0xffcf5a },         // 고물상: 녹슨 갈색, 노란 자석
  nox: { id: 'nox', hull: 0x2a2430, dark: 0x141018, accent: 0xffb04a },              // 일식: 흑요석, 금빛 테두리
  orr: { id: 'orr', hull: 0x5a6c98, dark: 0x2e3850, accent: 0xa8c8ff },              // 시간 직조자: 접힌 시간, 검은 면에 청보랏빛 솔기
  arche: { id: 'arche', hull: 0x4a5426, dark: 0x2a3016, accent: 0xb8e05a },          // 군체 모체: 이끼빛 갑각, 연두 점액
  rien: { id: 'rien', hull: 0x55586a, dark: 0x2a2b36, accent: 0xb9a6ff },           // 잔향: 어스름 보라
  helia: { id: 'helia', hull: 0xcfc6ae, dark: 0x5e5340, accent: 0xffd75e },          // 항성: 밝은 상아, 금빛
  lennox: { id: 'lennox', hull: 0x8a96a3, dark: 0x2b333b, accent: 0x62e0d0 },       // 날으는 발명가: 은회색 합금, 청록 반응로
  bran: { id: 'bran', hull: 0x6a5240, dark: 0x2f2620, accent: 0xe8b04a },            // 거신 조종사: 녹슨 갈색, 황동빛
  grit: { id: 'grit', hull: 0x6e5a44, dark: 0x3a2f26, accent: 0xffb347 },            // 고철: 녹슨 갈색, 주황 용접빛
  veil: { id: 'veil', hull: 0x3e5a66, dark: 0x22323a, accent: 0x7ff0ff },            // 위상: 짙은 청록, 물빛 발광
  linnea: { id: 'linnea', hull: 0x8fb4b0, dark: 0x2f4a4c, accent: 0x8ff0dc },     // 얼음 성소: 청록 빙하빛
  vespa: { id: 'vespa', hull: 0x5a3046, dark: 0x2e1a26, accent: 0xff6fb5 },        // 기생 군락: 검붉은 껍질, 분홍 독빛
  velo: { id: 'velo', hull: 0x9a8f80, dark: 0x3a332c, accent: 0xffb347 },            // 결투 기사: 무딘 강철, 달군 쇳빛 주황
  charon: { id: 'charon', hull: 0xb8ae9e, dark: 0x3e3a44, accent: 0xc4b8e8 },     // 넋의 거인: 바랜 뼛빛, 잿빛, 흐린 넋빛
  ion: { id: 'ion', hull: 0x9fd6e0, dark: 0x1e3640, accent: 0x7fe9ff },              // 공간을 벤 칼날: 검은 단면, 물빛 날
  skadi: { id: 'skadi', hull: 0x7e8e9c, dark: 0x343e4a, accent: 0xe6f6ff },          // 서리 사냥꾼: 잿빛 눈, 흰 얼음빛
  igna: { id: 'igna', hull: 0x6e5a4a, dark: 0x2e241e, accent: 0xff7a2e },             // 대장장이: 그을린 쇠, 불빛
  maren: { id: 'maren', hull: 0x9eb2c2, dark: 0x264058, accent: 0x38c8ff },          // 물길잡이: 흰 잠수 장갑, 물빛
  zarkan: { id: 'zarkan', hull: 0x7a5a52, dark: 0x2e2220, accent: 0xff4d5e },        // 맨주먹의 투사: 갑각빛 살, 검붉은 그늘, 진홍 맥동
  halvar: { id: 'halvar', hull: 0x7d8ea4, dark: 0x2e3a4a, accent: 0x7fb0ff },        // 창잡이: 잿빛 강철, 빙하 푸른빛
  aster: { id: 'aster', hull: 0x8c7866, dark: 0x3a2c26, accent: 0xff7b54 },          // 궤도 함장: 그을린 청동 선체, 산호빛 추진기
  borea: { id: 'borea', hull: 0x8ea4b6, dark: 0x3e4c5a, accent: 0x9fd8ff },          // 서리: 눈빛 흰 장갑, 얼음 하늘빛
};
const DEFAULT_LIVERY: Livery = { id: 'base', hull: M.PAL.hull, dark: M.PAL.hullDark, accent: M.PAL.holo };

const MECH_TAGS = ['mech', 'vehicle', 'drone', 'infantry', 'structure'] as const;

export function isCreature(def: UnitDef): boolean {
  if (def.tags.includes('bio')) return true;
  return def.side === 'enemy' && !def.tags.some((t) => (MECH_TAGS as readonly string[]).includes(t));
}

export function classify(def: UnitDef): { kind: ModelKind; variant: Variant } {
  const size = def.visual.size;
  if (isCreature(def)) {
    const variant: Variant = def.side === 'enemy' ? 'enemy' : 'bio';
    if (def.tags.includes('air')) return { kind: 'wraith', variant };
    return { kind: size <= 10 ? 'mite' : 'crusher', variant };
  }
  const variant: Variant = def.side === 'enemy' ? 'enemy' : 'ally';
  const loco = def.visual.locomotion;
  if (def.tags.includes('structure') || def.stats.moveSpeed === 0) return { kind: 'turret', variant };
  if (def.tags.includes('drone')) return { kind: 'drone', variant };
  if (def.tags.includes('air')) return { kind: 'air', variant };
  if (def.tags.includes('infantry') || loco === 'foot') return { kind: 'soldier', variant };
  if (def.tags.includes('siege') && loco !== 'legs') return { kind: 'artillery', variant };
  if (loco === 'legs') return { kind: 'walker', variant };
  if (loco === 'hover' || loco === 'wheels') return { kind: 'apc', variant };
  return { kind: 'tank', variant };
}

/**
 * 4.73 유성락 화면 연출 (빠른 이동처럼 보이던 것을 "높이 뛰어올랐다가 내리꽂기"로):
 * 0~6% 웅크림 → 6~30% 제자리에서 곧게 솟구침 → 30~50% 하늘 높이 떠서 떨어질 자리 위로 → 50~100% 점점 빨라지며 수직으로 내리꽂힘
 * (4.76: 떨어지는 장면이 0.6초라 눈에 안 보인다는 말에, 전체 2.8초·낙하 1.4초로 늘리고 가속을 누그러뜨림)
 */
export const DIVE_HEIGHT = 13;   // 3D 높이 단위 (게임 좌표 ×0.1). 꼭대기에선 화면 위쪽으로 거의 벗어난다 (하늘 높이 뛴 느낌)
export { DIVE_RISE_END, DIVE_FALL_START };
export function diveOffset(u: UnitState, now: number): { x: number; y: number; lift: number; pitch: number; squash: number } | null {
  if (u.diveHold !== undefined) {
    // 4.76.2 예비 도약: 버튼을 누르자 곧 솟구쳐 하늘에 떠서 내리꽂을 자리를 기다린다 (살짝 출렁이며 아래를 내려다봄)
    const T = u.diveHoldT ?? 2.8, k = (now - u.diveHold) / T, H = DIVE_HEIGHT, p = u.pos;
    if (k < 0.06) { const c = Math.sin((k / 0.06) * Math.PI); return { x: p.x, y: p.y, lift: -0.25 * c, pitch: 0.25 * c, squash: 0.18 * c }; }
    if (k < DIVE_RISE_END) { const r = (k - 0.06) / (DIVE_RISE_END - 0.06); return { x: p.x, y: p.y, lift: H * (1 - (1 - r) ** 2), pitch: -0.25 * (1 - r), squash: -0.12 * (1 - r) }; }
    const w = now - u.diveHold;
    return { x: p.x, y: p.y, lift: H + Math.sin(w * 2.4) * 0.35, pitch: 0.06 + Math.sin(w * 1.7) * 0.04, squash: 0 };
  }
  if (!u.diveFrom || !u.diveTo || u.diveAt === undefined || u.diveLand === undefined || now < u.diveAt || now >= u.diveLand) return null;
  const k = (now - u.diveAt) / Math.max(0.01, u.diveLand - u.diveAt);
  const f = u.diveFrom, to = u.diveTo, H = DIVE_HEIGHT;
  if (k < 0.06) {
    const c = Math.sin((k / 0.06) * Math.PI);
    return { x: f.x, y: f.y, lift: -0.25 * c, pitch: 0.25 * c, squash: 0.18 * c };
  }
  if (k < DIVE_RISE_END) {
    const r = (k - 0.06) / (DIVE_RISE_END - 0.06);
    return { x: f.x, y: f.y, lift: H * (1 - (1 - r) ** 2), pitch: -0.25 * (1 - r), squash: -0.12 * (1 - r) };
  }
  if (k < DIVE_FALL_START) {
    const m = (k - DIVE_RISE_END) / (DIVE_FALL_START - DIVE_RISE_END);
    const e = m * m * (3 - 2 * m);
    return { x: f.x + (to.x - f.x) * e, y: f.y + (to.y - f.y) * e, lift: H, pitch: 0.12 * Math.sin(e * Math.PI), squash: 0 };
  }
  const r = (k - DIVE_FALL_START) / (1 - DIVE_FALL_START);
  return { x: to.x, y: to.y, lift: H * (1 - r * r), pitch: 0.06 * (1 - r), squash: -0.15 * r };
}

/** 4.78.1 유성락 자세 단계: 0 솟구침 · 1 내리꽂기 · 2 착지 웅크림(웅크렸다 뛰는 순간도) · 3 일어서기. 아니면 -1 */
export function diveStage(u: UnitState, now: number): number {
  if (u.diveHold !== undefined) {
    const k = (now - u.diveHold) / (u.diveHoldT ?? 2.8);
    return k < 0.06 ? 2 : k < DIVE_RISE_END ? 0 : 1;
  }
  if (u.diveAt === undefined || u.diveLand === undefined || now < u.diveAt) return -1;
  if (now < u.diveLand) {
    const k = (now - u.diveAt) / Math.max(0.01, u.diveLand - u.diveAt);
    return k < 0.06 ? 2 : k < DIVE_RISE_END ? 0 : 1;
  }
  const after = now - u.diveLand;
  return after < 0.4 ? 2 : after < 0.75 ? 3 : -1;
}

/* ───────────── 재질 바꾸기 ───────────── */

const ENEMY_GLOW = new THREE.Color(0xff5236);
const BIO_GLOW = new THREE.Color(0xc58cff);
const ALLY_STEEL = new THREE.Color(0x7d9cc0);
const FRIEND_GREEN = 0x8ee05a;
/** 잔향 분신 (3.8): 연보라로 밝게 (인스턴스 그리기라 반투명 대신 빛깔로 구분) */
const ECHO_TINT = [1.9, 1.8, 2.7] as const;
/** 4.22 숙주 장악 꼭두각시: 분홍 기생 빛 */
const INFEST_TINT = [2.6, 1.2, 2.0] as const;
/** (4.8) 냉기·눈보라에 걸린 적: 서리 낀 듯 희푸르게 */
const CHILL_TINT = [1.5, 1.85, 2.3] as const;
/** 4.50 시간 정지: 잿빛 푸른 빛으로 굳은 모습 */
const STASIS_TINT = [1.1, 1.35, 2.6] as const;
/** 4.77 표적 지휘관의 정예: 달군 금빛 */
const ELITE_TINT = [2.7, 1.75, 0.6] as const;

/**
 * 테두리 빛: 비스듬히 보이는 가장자리만 팀 색으로 빛나게 한다 (멀리서도 피아 구분).
 * 셰이더 끝에 한 줄을 더하므로 재질마다 프로그램 열쇠를 나눈다.
 */
function addRim(c: THREE.MeshStandardMaterial, color: THREE.Color, k: number): void {
  if (k <= 0) return;
  const rimColor = { value: color.clone() }, rimK = { value: k };
  c.onBeforeCompile = (sh) => {
    sh.uniforms.rimColor = rimColor; sh.uniforms.rimK = rimK;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 rimColor; uniform float rimK;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  float rimF = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0);\n  totalEmissiveRadiance += rimColor * rimF * rimK;');
  };
  c.customProgramCacheKey = () => 'rim';
}

function recolorFor(variant: Variant, lv: Livery): ((m: THREE.Material) => THREE.Material) | undefined {
  if (variant === 'ally' || variant === 'friend') {
    const friend = variant === 'friend';
    const cool = unitLook.allyCool;
    if (!friend && lv === DEFAULT_LIVERY && cool <= 0 && unitLook.rim <= 0) return undefined;
    return (m) => {
      const c = m.clone() as THREE.MeshStandardMaterial;
      if (!('emissive' in c)) return c;
      const hex = c.color.getHex();
      const glowing = c.emissiveIntensity > 1 && c.emissive.getHex() !== 0;
      if (glowing && (hex === M.PAL.holo || hex === 0x9fe8ff)) { const a = friend ? FRIEND_GREEN : lv.accent; c.color.setHex(a); c.emissive.setHex(a); }
      else if (hex === M.PAL.hull) c.color.setHex(lv.hull);
      else if (hex === M.PAL.hullDark) c.color.setHex(lv.dark);
      // 3.41 보행 기계의 띠 장갑: 사령관 강조색(빛나지 않게 조금 어둡게), 푸른 강철 보정은 받지 않는다
      if (c.userData.stripe) { c.color.setHex(friend ? FRIEND_GREEN : lv === DEFAULT_LIVERY ? M.PAL.warn : lv.accent).multiplyScalar(0.8); addRim(c, new THREE.Color(friend ? FRIEND_GREEN : unitLook.player), unitLook.rim); return c; }
      // 개척 전선: 아군 차체를 푸른 강철 쪽으로 당겨 황토 땅·적과 갈리게 (사령관 도색 기운은 남긴다)
      if (cool > 0 && !glowing) c.color.lerp(ALLY_STEEL, cool);
      if (!glowing) addRim(c, new THREE.Color(friend ? FRIEND_GREEN : unitLook.player), friend ? Math.max(0.5, unitLook.rim * 1.2) : unitLook.rim);
      return c;
    };
  }
  return (m) => {
    const c = m.clone() as THREE.MeshStandardMaterial;
    if (!('emissive' in c)) return c;
    const glowing = c.emissiveIntensity > 1 && c.emissive.getHex() !== 0;
    if (variant === 'enemy') {
      if (glowing) { c.emissive.copy(ENEMY_GLOW); c.color.copy(ENEMY_GLOW); }
      else if (c.userData.stripe) c.color.setHex(0xa8402a); // 3.41 보행 기계 띠: 녹슨 붉은빛 (적 표시)
      else c.color.multiplyScalar(0.62).lerp(new THREE.Color(0x5a3a30), 0.25); // 적 기계: 어둡고 녹슨 빛
    } else {
      // 길들인 생체: 사령관 도색(없으면 셀린의 보랏빛 갑각)
      const own = lv !== DEFAULT_LIVERY;
      const glow = own ? new THREE.Color(lv.accent) : BIO_GLOW;
      if (glowing) { c.emissive.copy(glow); c.color.copy(glow); }
      else c.color.lerp(new THREE.Color(own ? lv.hull : 0x4a3858), 0.55);
    }
    if (!glowing) addRim(c, variant === 'enemy' ? new THREE.Color(unitLook.enemy) : lv !== DEFAULT_LIVERY ? new THREE.Color(lv.accent) : BIO_GLOW, unitLook.rim * (variant === 'enemy' ? 1 : 0.8));
    return c;
  };
}

/* ───────────── 모델 틀 ───────────── */

/** 4.36 공용 기체에도 높이 명암(아래 어둡고 위 밝게)을 */
function shaded<T extends M.Vehicle>(v: T): T { F.shadeModel(v.root); return v; }
function shadedG<T extends THREE.Object3D>(g: T): T { F.shadeModel(g); return g; }

function soldierRoot(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(M.soldierGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 }));
  body.castShadow = true;
  g.add(body, new THREE.Mesh(M.visorGeometry(), M.visorMaterial()));
  return g;
}

function miteRoot(): THREE.Group {
  const g = new THREE.Group();
  const m = new THREE.Mesh(M.miteGeometry(), M.miteMaterial()); m.castShadow = true;
  g.add(m);
  return g;
}

function droneRoot(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: 0x8a9094, roughness: 0.5, metalness: 0.4 });
  const glow = new THREE.MeshStandardMaterial({ color: 0x7fd6e8, emissive: 0x7fd6e8, emissiveIntensity: 3 });
  const rotorM = new THREE.MeshStandardMaterial({ color: 0x2c3034, roughness: 0.4, metalness: 0.5, transparent: true, opacity: 0.75 });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8).scale(1.3, 0.5, 1), body); core.castShadow = true; g.add(core);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.1), body); arm.position.set(Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6); arm.rotation.y = -a; g.add(arm);
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 14), rotorM); rotor.position.set(Math.cos(a) * 1.1, 0.08, Math.sin(a) * 1.1); g.add(rotor);
  }
  // 앞쪽 눈 하나만 빛난다 (회전 날개까지 빛나면 번짐에 덮여 모양이 안 보인다)
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), glow); eye.position.set(0.62, 0.02, 0); g.add(eye);
  return g;
}

interface Template { model: BakedModel; base: number /* 바닥에서 띄우는 높이 */ }

/** 보행 기갑을 어느 보행 기계 모델로 그릴지 (사령관 도색별로 체격이 다르다) */

/**
 * 3.41: 인간 쪽 보병·보행 기갑은 Quaternius 보행 기계 모델(뼈대 동작)로 그린다.
 * 기원 전용 모델·사령관 전용/대표 기체·생체는 그대로.
 */
export function mechFor(kind: ModelKind, variant: Variant, lv: Livery, sig: string): MechId | null {
  if (!unitLook.frontier || variant === 'bio') return null;
  if (kind !== 'soldier' && kind !== 'walker') return null;
  if (sig.startsWith('um:') || sig in SIGNATURES || sig.startsWith('\u0000')) return null;
  if ((variant === 'ally' || variant === 'friend') && kitFor(lv.id)) return null;
  // 3.42: 아군 보행 기갑은 모두 조지(육중한 역관절 다리). 미이크는 머리가 크고 다리가 가늘어 적 전용으로 둔다
  const id: MechId = kind === 'soldier' ? 'leela' : variant === 'enemy' ? 'mike' : 'george';
  return hasMech(id) ? id : null;
}
const MECH_HEIGHT: Record<'soldier' | 'walker', number> = { soldier: 1.7, walker: 8 };

/** 4.39: 지금 짓는 모델에 붙일 사령관 문장 (없으면 null) */
let emblemNext: { lv: Livery; backing: boolean } | null = null;
const emblemsOn = !(typeof location !== 'undefined' && location.search.includes('noemblem'));
/** 문장을 붙일 모델인가: 내 편·AI 아군의 사령관 병력, 보병·작은 벌레는 너무 작아 뺀다 */
export function wantsEmblem(kind: ModelKind, variant: Variant, lv: Livery): boolean {
  return emblemsOn && variant !== 'enemy' && lv !== DEFAULT_LIVERY && kind !== 'soldier' && kind !== 'mite';
}
/** 변이체 모델을 짓는 중인가 (buildTemplate 이 스스로를 다시 부를 때 넘겨 받는다) */
let mutantNext = false;
/** 굽기 전에 변이체면 가시·혹을 덧붙인다 */
/** (4.13) 적 세력 색을 기본 모델 위에 덧칠한다 (기원 틀이 없는 모양일 때) */
let toneNext: ((m: THREE.Material) => THREE.Material) | null = null;
function bakeM(root: THREE.Object3D, opts: Parameters<typeof bake>[1] = {}): BakedModel {
  // 4.39 사령관 문장 (초상화의 상징을 윗면에)
  if (emblemNext && unitLook.frontier) addEmblem(root, opts.turret, emblemNext.lv.id, emblemNext.lv.accent, emblemNext.backing);
  // 4.36 틈새 그늘: 부품 맞닿은 곳·밑동을 어둡게 (모델 지을 때 한 번)
  if (unitLook.frontier) occlude(root);
  if (toneNext) {
    const tone = toneNext, base0 = opts.recolor;
    opts = { ...opts, recolor: (m) => tone(base0 ? base0(m) : m) };
  }
  if (!mutantNext) return bake(root, opts);
  addMutantParts(root);
  const base = opts.recolor;
  // 몸빛·테두리 빛을 진분홍으로 (보랏빛 몸과 한눈에 갈리게)
  return bake(root, { ...opts, recolor: (m) => {
    if (m.userData.mutant) return m.clone();
    const c = (base ? base(m) : m.clone()) as THREE.MeshStandardMaterial;
    if ('emissive' in c && !(c.emissiveIntensity > 1 && c.emissive.getHex() !== 0)) {
      c.color.lerp(MUTANT_BODY, 0.55);
      addRim(c, MUTANT_BODY, Math.max(0.6, unitLook.rim));
    }
    return c;
  } });
}
// 적의 붉은빛·주황빛과 헷갈리지 않게 진분홍(마젠타)
const MUTANT_BODY = new THREE.Color(0xd8329e);
/** 변이체 부품 재질: 뼈 가시(상아빛) · 빛나는 혹(금빛). 색 바꾸기를 받지 않게 mutant 표시 */
let mutMats: { bone: THREE.MeshStandardMaterial; glow: THREE.MeshStandardMaterial } | null = null;
/**
 * 3.43: 변이체 표식 — 등줄기를 따라 솟은 뼈 가시, 몸 옆의 빛나는 혹.
 * 몸집 계산(위에서 본 폭)에서 빠지도록 decor 로 묶는다 → 가시 때문에 몸이 작아지지 않는다.
 */
function addMutantParts(root: THREE.Object3D): void {
  mutMats ??= {
    bone: Object.assign(new THREE.MeshStandardMaterial({ color: 0xeadfc8, roughness: 0.45, metalness: 0.05, flatShading: true }), { userData: { mutant: true } }),
    glow: Object.assign(new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffc23a, emissiveIntensity: 2.2, roughness: 0.4 }), { userData: { mutant: true } }),
  };
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const len = size.x, h = size.y, w = size.z;
  const deco = new THREE.Group(); deco.userData.decor = true;
  // 등줄기 가시: 앞(+x)에서 뒤로 갈수록 커졌다 작아지며 뒤로 살짝 눕는다
  const n = 5;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    const x = box.max.x - len * (0.25 + 0.5 * f);
    const k = 0.6 + 0.6 * Math.sin(Math.PI * f);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(len * 0.045 * k, h * 0.55 * k, 5), mutMats.bone);
    sp.position.set(x, box.max.y - h * 0.08 + h * 0.22 * k, (box.min.z + box.max.z) / 2);
    sp.rotation.z = 0.35; // 뒤로 젖힘
    deco.add(sp);
  }
  // 옆구리 혹: 양쪽에 둘씩
  for (const sz of [-1, 1]) for (const f of [0.35, 0.6]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(Math.max(w, len * 0.4) * 0.09, 8, 6), mutMats.glow);
    b.position.set(box.max.x - len * f, box.min.y + h * 0.62, (box.min.z + box.max.z) / 2 + sz * w * 0.42);
    deco.add(b);
  }
  root.add(deco);
}

/** 3.43: 변이체 모양으로 그리는가 — 고치가 갈라진 뒤부터 */
export function mutantLook(u: Pick<UnitState, 'buffs'>, now: number): boolean {
  return u.buffs.length > 0 && morphOf(u, now) >= CRACK_AT;
}

/** 변이체 모델 열쇠 앞머리 */
const MUTANT_SIG = 'mut|';

/** (4.0) 적 세력 '파수대': 기원 모델 틀을 흑요석 몸체 + 불씨 빛으로 */
const ENEMY_KIT = 'ekit:';
const OBSIDIAN = new THREE.Color(0x2a2228);
const EMBER = 0xff6a2e;
/** (4.13) 허기 무리: 검푸른 몸 + 보랏빛 */
const VOID_BODY = new THREE.Color(0x1c1830);
const VOID_GLOW = 0xb46cff;
const obsidian = (m: THREE.Material) => enemyTone(m, OBSIDIAN, EMBER);
const voidTone = (m: THREE.Material) => enemyTone(m, VOID_BODY, VOID_GLOW);
function enemyTone(m: THREE.Material, body: THREE.Color, glow: number): THREE.Material {
  const c = m.clone() as THREE.MeshStandardMaterial;
  if (!('emissive' in c)) return c;
  const glowing = c.emissiveIntensity > 1 && c.emissive.getHex() !== 0;
  if (glowing) { c.color.setHex(glow); c.emissive.setHex(glow); }
  else {
    c.color.lerp(body, 0.78);
    if (c.emissive.getHex() !== 0) { c.emissive.setHex(glow); c.emissiveIntensity = Math.min(c.emissiveIntensity, 0.45); }
    c.metalness = Math.max(c.metalness, 0.55); c.roughness = Math.min(c.roughness, 0.3);
    addRim(c, new THREE.Color(unitLook.enemy), unitLook.rim);
  }
  return c;
}

function buildTemplate(kind: ModelKind, variant: Variant, lv: Livery, ph = -1, sig = ''): Template {
  if (sig.startsWith(ENEMY_KIT)) {
    const [kit, tone] = sig.slice(ENEMY_KIT.length).split(':');
    const recolor = tone === 'void' ? voidTone : obsidian;
    const om = buildOriginModel(kit as KitId, kind, ph, tone === 'void' ? VOID_GLOW : EMBER);
    if (om) {
      if ('group' in om) { F.shadeModel(om.group); return { model: bakeM(om.group, { recolor }), base: 0 }; }
      const v = om.vehicle; F.shadeModel(v.root);
      return { model: bakeM(v.root, { turret: v.turret, muzzle: v.barrelTip, recolor }), base: 0 };
    }
    if (tone !== 'void') return buildTemplate(kind, variant, lv, ph, '');
    toneNext = voidTone;
    try { return buildTemplate(kind, variant, lv, ph, ''); } finally { toneNext = null; }
  }
  // 3.43: 변이체 — 원래 모델을 지은 뒤 가시·혹을 덧붙여 굽는다
  if (sig.startsWith(MUTANT_SIG)) {
    mutantNext = true;
    try { return buildTemplate(kind, variant, lv, ph, sig.slice(MUTANT_SIG.length)); } finally { mutantNext = false; }
  }
  // 4.33: 세라프 공군은 공개 우주선 모델(Quaternius, CC0) — 질감 도장은 그대로, 불꽃만 아군 색
  if (sig.startsWith('ship:') && unitLook.frontier) {
    const g = buildShip(SHIP_UNITS[sig.slice(5)], kind === 'drone' ? 3.2 : 9);
    if (g) {
      const base = recolorFor(variant, lv);
      const recolor = (m: THREE.Material): THREE.Material => {
        if (!m.userData.kit) return base ? base(m) : m.clone();
        // 도장은 지키되, AI 아군은 초록 테두리 빛으로 구분
        const c = m.clone() as THREE.MeshStandardMaterial;
        if (variant === 'friend') addRim(c, new THREE.Color(FRIEND_GREEN), Math.max(0.5, unitLook.rim * 1.2));
        else addRim(c, new THREE.Color(unitLook.player), unitLook.rim);
        return c;
      };
      return { model: bakeM(g, { recolor }), base: kind === 'drone' ? 5 : 9 };
    }
    return buildTemplate(kind, variant, lv, ph, '');
  }
  // 4.34: 기본 방어 시설은 공개 포탑 모델(Quaternius, CC0)
  if (sig.startsWith('tur:') && unitLook.frontier) {
    const v = buildKitTurret(TURRET_UNITS[sig.slice(4)], 4.2, sig.endsWith('mortar') ? 'arty' : 'plasma');
    if (v) {
      F.shadeModel(v.root);
      const model = bakeM(v.root, { turret: v.turret, muzzle: v.barrelTip, recolor: recolorFor(variant, lv) });
      // 위로 솟은 포탑은 위에서 본 폭이 좁다 → 키를 기준으로 몸집을 잡아 너무 커지지 않게
      model.footprint = Math.max(model.footprint, model.height * 0.75);
      return { model, base: 0 };
    }
    return buildTemplate(kind, variant, lv, ph, '');
  }
  // 3.32: 사령관 전용 병력 모델 (병종 id 로 고른다)
  if (sig.startsWith('um:') && unitLook.frontier) {
    const build = COMMANDER_MODELS[sig.slice(3)] ?? DEFENSE_MODELS[sig.slice(3)];
    if (build) {
      const base = recolorFor(variant, lv);
      // 제 색을 지켜야 하는 재질(userData.kit: 흑요석·결정)은 아군 공통 보정을 건너뛴다
      const recolor = (m: THREE.Material): THREE.Material => (m.userData.kit || !base ? m.clone() : base(m));
      const g = build(ph); F.shadeChitin(g); F.shadeModel(g);
      const model = bakeM(g, { recolor });
      // 4.47 혼자 크게 그리는 사람 모양(기사): 위에서 본 폭이 좁으니 키로 몸집을 잡는다
      if (SOLO_UNITS.has(sig.slice(3))) model.footprint = 0.8;
      // 4.66 영웅: 일반 병력보다 확실히 크게 (위에서 본 폭 기준을 줄이면 화면에서 커진다)
      const heroFoot = HERO_FOOT[sig.slice(3)]; if (heroFoot) model.footprint = heroFoot;
      // 기원 방어 시설: 기본 포탑처럼 키를 기준으로 몸집을 잡는다
      if (sig.slice(3) in DEFENSE_MODELS) model.footprint = Math.max(model.footprint, model.height * 0.75);
      return { model, base: 0 };
    }
  }
  const mech = mechFor(kind, variant, lv, sig);
  if (mech) {
    const g = buildMechPose(mech, ph, MECH_HEIGHT[kind as 'soldier' | 'walker'])!;
    const model = bakeM(g, { recolor: recolorFor(variant, lv) });
    // 사람 모양은 위에서 본 폭이 좁다 → 키를 기준으로 몸집을 잡아 너무 커지지 않게
    model.footprint = Math.max(model.footprint, model.height * 0.55);
    return { model, base: 0 };
  }
  // 3.26: 기원별 외형 (위상·항성·잔향·고철 사령관의 기계 병력)
  const kit = unitLook.frontier && (variant === 'ally' || variant === 'friend') ? kitFor(lv.id) : undefined;
  const baseRecolor = recolorFor(variant, lv);
  const recolor = kit
    ? (m: THREE.Material): THREE.Material => {
      // 기원 부품은 아군 공통 보정(푸른 강철 쪽으로 당기기)을 받지 않고 제 색을 지킨다
      if (m.userData.kit) return m.clone();
      const c = (baseRecolor ? baseRecolor(m) : m.clone()) as THREE.MeshStandardMaterial;
      if ('emissive' in c && !c.userData.kit) kit.finish(c, c.emissiveIntensity > 1 && c.emissive.getHex() !== 0, lv.accent);
      return c;
    }
    : baseRecolor;
  // 3.29: 위상·항성·잔향·고철은 사람 모양 틀을 벗어난 기원 전용 모델 (보병·차량·보행기갑 자리)
  if (kit) {
    const om = buildOriginModel(kit.id, kind, ph, lv.accent);
    if (om) {
      if ('group' in om) { F.shadeModel(om.group); return { model: bakeM(om.group, { recolor }), base: 0 }; }
      const v = om.vehicle; F.shadeModel(v.root);
      return { model: bakeM(v.root, { turret: v.turret, muzzle: v.barrelTip, recolor }), base: 0 };
    }
  }
  // 3.11: 대표 기체는 공용 모델에 사령관 부품을 덧붙여 굽는다
  if (sig in SIGNATURES && unitLook.frontier) {
    // 3.15: 부품을 달아도 몸집 기준(위에서 본 폭)은 원래 모델 것을 쓴다 → 부품 때문에 몸이 작아지지 않는다
    const plain = buildTemplate(kind, variant, lv, ph, '');
    const t = buildTemplate(kind, variant, lv, ph, '\u0000' + sig);
    t.model.footprint = plain.model.footprint;
    return t;
  }
  const deco2 = sig.startsWith('\u0000') && sig.slice(1) in SIGNATURES ? SIGNATURES[sig.slice(1)] : undefined;
  // 대표 기체(사령관 부품이 이미 붙는 것)는 기원 부품을 생략하고 재질만 바꾼다
  const K = (root: THREE.Object3D, top?: THREE.Object3D | null) => {
    if (!kit) return;
    // 3.28: 윤곽 바꾸기는 대표 기체에도 (궤도·날개 등). 작은 장식은 대표 기체 부품과 겹치니 생략
    kit.reshape?.(root, top ?? root, kind, lv.accent);
    if (!deco2) kit.deco(root, top ?? root, lv.accent);
  };
  const V = <T extends M.Vehicle>(v: T): T => { if (deco2) deco2(v); K(v.root, v.turret); return v; };
  const soldierDeco = sig.startsWith('cmd:') && unitLook.frontier && sig.slice(4) in SOLDIER_SIGS ? SOLDIER_SIGS[sig.slice(4)] : undefined;
  switch (kind) {
    case 'tank': { const v = V(unitLook.frontier ? shaded(F.buildTank()) : M.buildTank()); return { model: bakeM(v.root, { turret: v.turret, muzzle: v.barrelTip, recolor }), base: 0 }; }
    case 'apc': { const v = V(unitLook.frontier ? shaded(F.buildAPC()) : M.buildAPC()); return { model: bakeM(v.root, { turret: v.turret, muzzle: v.barrelTip, recolor }), base: v.hover ?? 0 }; }
    case 'walker': { const v = V(unitLook.frontier ? shaded(F.buildWalker(ph)) : M.buildWalker()); return { model: bakeM(v.root, { turret: v.turret, muzzle: v.barrelTip, recolor }), base: 0 }; }
    case 'artillery': { const v = V(unitLook.frontier ? shaded(F.buildArtillery()) : M.buildArtillery()); return { model: bakeM(v.root, { turret: v.turret, muzzle: v.barrelTip, recolor }), base: 0 }; }
    case 'turret': { const v = V(unitLook.frontier ? shaded(F.buildTurret()) : M.buildTurret()); return { model: bakeM(v.root, { turret: v.turret, muzzle: v.barrelTip, recolor }), base: 0 }; }
    case 'air': { const g = unitLook.frontier ? shadedG(F.buildDropship()) : M.buildDropship(); K(g); return { model: bakeM(g, { recolor }), base: 9 }; }
    case 'drone': { const g = unitLook.frontier ? shadedG(F.buildDrone()) : droneRoot(); K(g); return { model: bakeM(g, { recolor }), base: 5 }; }
    case 'soldier': { const g = unitLook.frontier ? F.buildSoldier(ph) : soldierRoot(); soldierDeco?.(g); if (kit && !soldierDeco) kit.soldier?.(g, lv.accent); return { model: bakeM(g, { recolor }), base: 0 }; }
    case 'mite': return { model: bakeM(unitLook.frontier ? F.buildMite(ph) : miteRoot(), { recolor }), base: 0 };
    case 'crusher': { if (unitLook.frontier) return { model: bakeM(F.buildCrusher(ph), { recolor }), base: 0 }; const c = M.buildCrusher(); return { model: bakeM(c.root, { recolor }), base: 0 }; }
    case 'wraith': { if (unitLook.frontier) return { model: bakeM(F.buildWraith(), { recolor }), base: 10 }; const c = M.buildWraith(); return { model: bakeM(c.root, { recolor }), base: 10 }; }
  }
}

/* ───────────── 묶음 그리기 ───────────── */

class Pool {
  hull: THREE.InstancedMesh;
  turret: THREE.InstancedMesh | null;
  count = 0;
  constructor(readonly tpl: Template, private scene: THREE.Object3D, private cap = 32) {
    this.hull = this.make(tpl.model.hull, cap);
    this.turret = tpl.model.turret ? this.make(tpl.model.turret, cap) : null;
  }
  private make(p: BakedPart, cap: number): THREE.InstancedMesh {
    const m = new THREE.InstancedMesh(p.geo, p.mats, cap);
    // 피격 번쩍임: 인스턴스마다 밝기 배율(평소 1)
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(m);
    return m;
  }
  ensure(n: number): void {
    if (n <= this.cap) return;
    while (this.cap < n) this.cap *= 2;
    for (const k of ['hull', 'turret'] as const) {
      const old = this[k];
      if (!old) continue;
      this.scene.remove(old); old.dispose();
      this[k] = this.make(k === 'hull' ? this.tpl.model.hull : this.tpl.model.turret!, this.cap);
    }
  }
  begin(): void { this.count = 0; }
  end(): void {
    this.hull.count = this.count; this.hull.instanceMatrix.needsUpdate = true; this.hull.instanceColor!.needsUpdate = true;
    if (this.turret) { this.turret.count = this.count; this.turret.instanceMatrix.needsUpdate = true; this.turret.instanceColor!.needsUpdate = true; }
  }
  /** i 번째 인스턴스의 밝기 (1 = 평소, 맞으면 잠깐 밝게) */
  glow(i: number, k: number, tint?: readonly [number, number, number]): void {
    const r = tint ? tint[0] * k : k, g = tint ? tint[1] * k : k, b = tint ? tint[2] * k : k * 0.95;
    this.hull.instanceColor!.setXYZ(i, r, g, b);
    this.turret?.instanceColor!.setXYZ(i, r, g, b);
  }
}

/* ───────────── 변이 고치 (3.1.0) ───────────── */

/**
 * 반쪽 고치 껍질 (z ≥ 0 쪽 절반). 아래 가장자리(y≈0, z=0)가 경첩이라 x 축으로 돌리면 바깥으로 벌어진다.
 * 울퉁불퉁한 생체 껍질에 세로 핏줄(정점 색으로 밝게)이 돈다.
 */
function cocoonGeo(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 28, 22, 0, Math.PI);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const ang = Math.atan2(v.z, v.x);
    // 마디: 가로로 도는 고랑 (번데기 껍질의 마디)
    const ring = Math.abs(Math.sin((v.y + 1) * 4.2));
    const bump = (0.93 + 0.07 * ring) * (1 + 0.04 * Math.sin(ang * 9 + v.y * 6));
    const taper = 1 - Math.max(0, v.y) * 0.3; // 위가 좁은 알 모양
    pos.setXYZ(i, v.x * bump * taper, v.y + 0.95, v.z * bump * taper);
    // 고랑은 어둡게, 마디 등성이와 세로 핏줄은 밝게
    const vein = Math.pow(Math.max(0, Math.cos(ang * 5 + v.y * 2)), 10) * (1 - Math.abs(v.y) * 0.5);
    const c = Math.min(1, 0.22 + 0.33 * ring + 0.6 * vein);
    col.set([c, c * 0.92, c], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

class CocoonLayer {
  mesh: THREE.InstancedMesh;
  count = 0;
  private cap = 16;
  private geo = cocoonGeo();
  private mat = new THREE.MeshStandardMaterial({
    color: 0xc9a0ee, vertexColors: true, roughness: 0.38, metalness: 0.05,
    emissive: 0x2a0f3c, emissiveIntensity: 0.6, side: THREE.DoubleSide,
  });
  constructor(private scene: THREE.Object3D) { this.mesh = this.make(); }
  private make(): THREE.InstancedMesh {
    const m = new THREE.InstancedMesh(this.geo, this.mat, this.cap);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3).fill(1), 3);
    m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
    this.scene.add(m);
    return m;
  }
  begin(): void { this.count = 0; }
  /**
   * 고치 한 쌍(반쪽 둘)을 놓는다. 몸을 앞뒤로 길게 감싸고, 갈라질 땐 좌우로 벌어진다.
   * rx: 앞뒤 반지름 · rz: 좌우 반지름 · h: 높이 배율(m)
   */
  add(x: number, y: number, z: number, yaw: number, rx: number, rz: number, h: number, c: NonNullable<MorphPose['cocoon']>, t: number): void {
    if (c.grow <= 0.01) return;
    if (this.count + 2 > this.cap) {
      while (this.count + 2 > this.cap) this.cap *= 2;
      const old = this.mesh; this.scene.remove(old); old.dispose(); this.mesh = this.make();
    }
    const swell = 1 + 0.08 * c.pulse;
    const shiver = c.open === 0 ? Math.sin(t * 40) * 0.025 * c.pulse : 0; // 맥박 칠 때 파르르 떤다
    const k = 1 + 0.9 * c.pulse;
    const g = c.grow;
    const sx = rx * swell * (0.4 + 0.6 * g), sy = h * swell * g, sz = rz * swell * (0.4 + 0.6 * g);
    for (let side = 0; side < 2; side++) {
      // 껍질 바깥 아래 가장자리(z = sz)를 경첩 삼아 꽃잎처럼 바깥으로 젖혀진다:
      // 자리 · 방향(유닛 방향 + 좌우) · 경첩으로 옮김 · 젖힘 · 경첩에서 되돌림 · 크기
      _q.setFromAxisAngle(UP, yaw + shiver + side * Math.PI);
      _p.set(x, y - c.sink * h * 0.9, z);
      _m.compose(_p, _q, _one);
      _m.multiply(_m2.makeTranslation(0, 0, sz * 0.92));
      _m.multiply(_m2.makeRotationX(c.open));
      _m.multiply(_m2.makeTranslation(0, 0, -sz * 0.92));
      _m.multiply(_m2.makeScale(sx, sy, sz));
      this.mesh.setMatrixAt(this.count, _m);
      this.mesh.instanceColor!.setXYZ(this.count, k, k * 0.92, k * 1.08);
      this.count++;
    }
  }
  end(): void {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true;
  }
  dispose(): void { this.scene.remove(this.mesh); this.mesh.dispose(); this.geo.dispose(); this.mat.dispose(); }
}

import { SiegeLayer, siegeAmount, ease as siegeEase } from './siegeKit';
const UP = new THREE.Vector3(0, 1, 0), _one = new THREE.Vector3(1, 1, 1), _m2 = new THREE.Matrix4();
const FWD_AX = new THREE.Vector3(0, 0, 1), SIDE_AX = new THREE.Vector3(1, 0, 0), _qt = new THREE.Quaternion();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _off = new THREE.Vector3();

/** 화면에 보이는 크기 = 판정 반경 × 이 배율 (판정 원보다 조금 크게 그려야 손가락 아래에서도 보인다) */
const LOOK = 1.7;
/**
 * 걷는 병종의 보폭: 걸음 한 주기(왼발·오른발 한 번씩)에 몸이 나아가는 거리(모델 단위).
 * 화면 배율로 나눠 걸음 빠르기를 정하므로, 디딘 발이 땅에서 미끄러지지 않는다.
 * (디딘 발이 반 주기 동안 앞→뒤로 쓸고 가는 거리 × 2 로 셈. 보병은 직접 보고 맞춘 값)
 */
/** 사격 자세 묶음 번호 (걸음 자세 번호와 겹치지 않게) */
const SHOOT_FRAME = 99;
/** 4.66 공격 자세 3단계(내려치는 순간 → 이어 휘두름 → 거두기): 프레임 100~102, 모델에는 ph = ATTACK_POSE + 단계/3 */
const ATTACK_FRAME = 100;
/** 4.67 영웅 숨쉬기 자세 번호 (IDLE_FRAME + 0..IDLE_STEPS-1) */
const IDLE_FRAME = 120;
/** 4.78.1 유성락 자세 (DIVE_FRAME + 0~3) */
const DIVE_FRAME = 140;
const DIVE_UNITS = new Set(['hlv_hero']);
const WALK_STRIDE: Partial<Record<ModelKind, number>> = { soldier: 1.27, walker: 5.8, mite: 0.88, crusher: 2.8 };

/** 화면 방향 시안: 유닛 크기 배율 */
export const unitLook = { scale: 1, allyCool: 0, rim: 0, player: '#3fb4ff', enemy: '#ff6a2a', /** 개척 전선 모델을 쓴다 */ frontier: false };

export class UnitLayer {
  private pools = new Map<string, Pool>();
  private kindCache = new Map<string, { kind: ModelKind; variant: Variant; livery: Livery; sig: string }>();
  /** 유닛별 걸음 위상(0~1)과 마지막으로 잰 시각 */
  private phase = new Map<number, number>();
  private lastT = new Map<number, number>();
  /** 4.67 영웅 공격: 직전 반동 값 · 공격을 시작한 시각 */
  private lastRecoil = new Map<number, number>();
  private atkAt = new Map<number, number>();
  /** 4.44.1 떠다니는 기체의 기울기: 앞으로 숙임(pitch)·돌 때 옆으로 눕기(roll)를 부드럽게 따라간다 */
  private tilt = new Map<number, { x: number; y: number; f: number; t: number; pitch: number; roll: number }>();

  private cocoons: CocoonLayer;
  private siege: SiegeLayer;

  /** owner: 병종 id → 그 병종을 가진 사령관 id (도색 고르기) */
  constructor(private scene: THREE.Object3D, private owner: (defId: string) => string | undefined = () => undefined) {
    this.cocoons = new CocoonLayer(scene);
    this.siege = new SiegeLayer(scene);
  }

  kindOf(def: UnitDef): { kind: ModelKind; variant: Variant; livery: Livery; sig: string } {
    let k = this.kindCache.get(def.id);
    if (!k) {
      let c = classify(def);
      // 4.47 영웅 기사: 보병이지만 세 명 한 조가 아니라 한 명을 크게
      if (SOLO_UNITS.has(def.id) && c.kind === 'soldier') c = { ...c, kind: 'walker' };
      const own = this.owner(def.id);
      k = { ...c, livery: c.variant === 'enemy' ? DEFAULT_LIVERY : (own && LIVERIES[own]) || DEFAULT_LIVERY, sig: def.id in UPGRADED ? `um:${def.id}` : def.id in SHIP_UNITS && c.variant !== 'enemy' ? `ship:${def.id}` : def.id in TURRET_UNITS ? `tur:${def.id}` : def.visual.kit && c.variant === 'enemy' ? `${ENEMY_KIT}${def.visual.kit}${def.visual.tone ? `:${def.visual.tone}` : ''}` : def.id in COMMANDER_MODELS || def.id in DEFENSE_MODELS ? `um:${def.id}` : def.id in SIGNATURES ? def.id : c.kind === 'soldier' && own && own in SOLDIER_SIGS && c.variant !== 'enemy' ? `cmd:${own}` : '' };
      this.kindCache.set(def.id, k);
    }
    return k;
  }

  /** 유닛 하나의 모양 열쇠: AI 아군의 기계 병력은 friend (초록 테두리) */
  look(u: UnitState, def: UnitDef): { kind: ModelKind; variant: Variant; livery: Livery; sig: string } {
    const k = this.kindOf(def);
    const r = u.controller === 'allyAI' && k.variant === 'ally' ? { ...k, variant: 'friend' as Variant } : k;
    // 3.43: 고치를 깨고 나온 변이체는 가시·혹이 돋은 다른 모델
    return mutantLook(u, this.now) ? { ...r, sig: MUTANT_SIG + r.sig } : r;
  }
  private now = 0;

  /** f: 걸음 자세 번호(-1 = 서 있음). 걸음 자세의 크기 기준은 서 있는 자세에 맞춘다(다리 흔들림에 몸집이 출렁이지 않게) */
  private pool(kind: ModelKind, variant: Variant, lv: Livery, f = -1, sig = ''): Pool {
    const key = `${kind}:${variant}:${lv.id}:${f}:${sig}`;
    let p = this.pools.get(key);
    if (!p) {
      emblemNext = wantsEmblem(kind, variant, lv) && !(sig.startsWith('um:') && SOLO_UNITS.has(sig.slice(3))) ? { lv, backing: variant !== 'bio' } : null;
      let tpl: Template;
      try { tpl = buildTemplate(kind, variant, lv, f === SHOOT_FRAME ? SHOOT_POSE : f >= DIVE_FRAME ? F.DIVE_POSE + (f - DIVE_FRAME) / F.DIVE_STEPS : f >= IDLE_FRAME ? IDLE_POSE + (f - IDLE_FRAME) / IDLE_STEPS : f >= ATTACK_FRAME ? ATTACK_POSE + (f - ATTACK_FRAME) / ATTACK_STEPS : f < 0 ? -1 : f / F.WALK_FRAMES, sig); } finally { emblemNext = null; }
      if (f >= 0) tpl.model.footprint = this.pool(kind, variant, lv, -1, sig).tpl.model.footprint;
      p = new Pool(tpl, this.scene, f < 0 ? 32 : 8); this.pools.set(key, p);
    }
    return p;
  }

  /** 걷는 중이면 자세 번호, 아니면 -1. rate: 1m 갈 때 걸음 주기 수 */
  private frameOf(kind: ModelKind, u: UnitState, def: UnitDef, t: number, k = 0): number {
    // 4.47 칼을 휘두르는 순간(근접 베기)은 걷든 서든 휘두르는 자세
    if (u.recoil > 0.3 && SWING_UNITS.has(def.id) && unitLook.frontier) return SHOOT_FRAME;
    // 4.78.1 유성락: 솟구침 · 내리꽂기 · 착지 웅크림 · 일어서기
    if (DIVE_UNITS.has(def.id) && unitLook.frontier) { const st = diveStage(u, this.now); if (st >= 0) return DIVE_FRAME + st; }
    // 4.66 영웅 공격 동작: 쏘거나 벤 직후 짧은 동안 세 자세를 차례로
    // 4.67: 공격 시작(반동이 새로 튄 순간)부터 시간으로 여섯 단계를 차례로 (준비 → 치기 → 이어 휘두르기 → 거두기)
    if (ATTACK_UNITS.has(def.id) && unitLook.frontier) {
      const prev = this.lastRecoil.get(u.uid) ?? 0;
      if (u.recoil > prev + 0.2) this.atkAt.set(u.uid, t);
      if (k === 0) this.lastRecoil.set(u.uid, u.recoil);
      const at = this.atkAt.get(u.uid);
      const p = at === undefined ? 1 : (t - at) / (ATTACK_DUR[def.id] ?? 0.4);
      if (p >= 0 && p < 1) {
        // 준비·치기는 짧고 거두기는 길게 (시간을 고르게 나누지 않는다)
        const edges = [0.1, 0.2, 0.32, 0.5, 0.72];
        let i = 0; while (i < edges.length && p >= edges[i]) i++;
        return ATTACK_FRAME + i;
      }
    }
    const stride = KNIGHT_STRIDE[def.id] ?? WALK_STRIDE[kind];
    if (!unitLook.frontier || !stride) return -1;
    const v = Math.hypot(u.vel.x, u.vel.y) * 0.1; // m/s
    if (v < 0.15) {
      // 3.41: 보행 기계는 멈춰서 쏘는 순간 사격 자세
      if (u.recoil > 0.05) { const l = this.look(u, def); if (mechFor(kind, l.variant, l.livery, l.sig)) return SHOOT_FRAME; }
      // 4.67: 영웅은 서 있어도 숨쉬듯 움직인다
      if (IDLE_UNITS.has(def.id)) return IDLE_FRAME + Math.floor((((t / IDLE_SEC) + u.uid * 0.37) % 1) * IDLE_STEPS) % IDLE_STEPS;
      return -1;
    }
    // 걸음 위상은 유닛마다 이어서 쌓는다 (속도가 바뀌어도 자세가 튀지 않게)
    const sc = this.scaleOf(u, def, this.pool(kind, this.look(u, def).variant, this.look(u, def).livery, -1, this.look(u, def).sig).tpl, kind);
    const dt = Math.min(0.1, Math.max(0, t - (this.lastT.get(u.uid) ?? t)));
    let ph = (this.phase.get(u.uid) ?? u.uid * 0.37) + (dt * v) / (stride * sc);
    ph %= 1; this.phase.set(u.uid, ph); if (k === 0) this.lastT.set(u.uid, t); else ph = (ph + k * 0.31) % 1;
    return Math.floor(ph * F.WALK_FRAMES) % F.WALK_FRAMES;
  }

  /** 한 유닛의 화면 배율(모델 좌표 → m) */
  scaleOf(u: UnitState, def: UnitDef, tpl: Template, kind: ModelKind): number {
    const want = u.radius * 0.1 * 2 * LOOK * unitLook.scale; // m
    if (kind === 'soldier') return 1.25 * unitLook.scale;   // 보병은 실제 사람 크기 (대신 셋이 한 조)
    return want / Math.max(0.5, tpl.model.footprint) * (def.tags.includes('boss') ? 1.15 : 1);
  }

  /** t: 화면 시각(걸음·흔들림) · now: 전투 시각(변이 변태 진행) */
  update(units: UnitState[], defs: (id: string) => UnitDef | undefined, ground: (x: number, z: number) => number, t: number, now = 0): void {
    this.now = now;
    for (const p of this.pools.values()) p.begin();
    this.cocoons.begin();
    this.siege.begin();
    if (this.phase.size > units.length * 2 + 64) { // 사라진 유닛의 걸음 기록 정리
      const alive = new Set(units.map((u) => u.uid));
      for (const id of this.phase.keys()) if (!alive.has(id)) { this.phase.delete(id); this.lastT.delete(id); }
      for (const id of this.tilt.keys()) if (!alive.has(id)) this.tilt.delete(id);
    }
    // 1차: 종류별 개수 세기(용량 확보)
    const counts = new Map<Pool, number>();
    const plan: Array<{ u: UnitState; def: UnitDef; pool: Pool; kind: ModelKind }> = [];
    for (const u of units) {
      if (u.hp <= 0) continue;
      const def = defs(u.defId);
      if (!def) continue;
      const { kind, variant, livery, sig } = this.look(u, def);
      const pool = this.pool(kind, variant, livery, this.frameOf(kind, u, def, t), sig);
      if (kind === 'soldier') {
        for (let i = 0; i < 3; i++) { const p = this.pool(kind, variant, livery, this.frameOf(kind, u, def, t, i), sig); counts.set(p, (counts.get(p) ?? 0) + 1); }
      } else counts.set(pool, (counts.get(pool) ?? 0) + 1);
      plan.push({ u, def, pool, kind });
    }
    for (const [pool, n] of counts) pool.ensure(n);

    for (const { u, def, pool, kind } of plan) {
      const tpl = pool.tpl;
      const sc = this.scaleOf(u, def, tpl, kind);
      let X = u.pos.x * 0.1, Z = u.pos.y * 0.1, lift = 0;
      // (4.43) 추진 강하: 엔진에서는 곧장 옮겨졌지만 화면에서는 0.45초 동안 포물선을 그리며 날아간다
      if (u.leapFrom && u.leapAt !== undefined && now - u.leapAt < 0.45) {
        const k = Math.max(0, (now - u.leapAt) / 0.45), e = k * k * (3 - 2 * k);
        X = (u.leapFrom.x + (u.pos.x - u.leapFrom.x) * e) * 0.1;
        Z = (u.leapFrom.y + (u.pos.y - u.leapFrom.y) * e) * 0.1;
        lift = Math.sin(k * Math.PI) * 5;
      }
      // 4.77 어퍼컷: 맞은 적이 0.45초 동안 살짝 떠올랐다 떨어진다 (자리는 그대로)
      if (u.popAt !== undefined && now - u.popAt < 0.45 && now >= u.popAt) lift += Math.sin(((now - u.popAt) / 0.45) * Math.PI) * 1.6;
      // 4.51 비행 포격: 0.6초 동안 높이 떠올랐다가 끝날 때 내려온다
      if (u.skyFrom !== undefined && u.skyUntil !== undefined && now < u.skyUntil + 0.6) {
        const up = Math.min(1, (now - u.skyFrom) / 0.6), down = Math.min(1, Math.max(0, (u.skyUntil + 0.6 - now) / 0.6));
        const e = Math.min(up, down);
        lift += e * e * (3 - 2 * e) * 4;   // 4.67: 7 → 4 (너무 높아 화면 위로 사라지던 것)
      }
      // 4.70 유성락: 제자리에서 하늘 높이 솟구쳤다가(화면 밖) 떨어질 자리 위로 옮겨 가 내려꽂힌다
      const dv = diveOffset(u, now);
      if (dv) { X = dv.x * 0.1; Z = dv.y * 0.1; lift += dv.lift; }
      const yaw = -u.facing;
      const tyaw = -u.turretAngle;
      const bob = kind === 'air' || kind === 'drone' || kind === 'wraith' ? Math.sin(t * 1.7 + u.uid) * 0.5
        : !unitLook.frontier && (kind === 'crusher' || kind === 'mite') ? Math.abs(Math.sin(t * 6 + u.uid)) * 0.06 * sc : 0;
      const recoil = u.recoil * 0.25;
      const flash = 1 + Math.min(1, u.hitFlash / 0.12) * 2.2;
      const mp = u.buffs.length ? morphOf(u, now) : -1;
      const pose = mp >= 0 ? morphPose(mp) : null;
      if (kind === 'soldier') {
        // 보병 한 기 = 세 명 한 조 (삼각 대형). 사람마다 걸음 박자가 조금씩 다르다
        const { variant, livery, sig } = this.look(u, def);
        for (let i = 0; i < 3; i++) {
          const pool = this.pool(kind, variant, livery, this.frameOf(kind, u, def, t, i), sig);
          const a = yaw + (i === 0 ? 0 : i === 1 ? 2.3 : -2.3);
          const r = i === 0 ? 0.9 : 1.1;
          const x = X + Math.cos(a) * r * (i === 0 ? 1 : 0.9), z = Z - Math.sin(a) * r;
          _p.set(x, ground(x, z), z);
          _q.setFromAxisAngle(UP, tyaw);
          _s.setScalar(sc);
          _m.compose(_p, _q, _s);
          pool.glow(pool.count, flash, (u.stasisUntil ?? 0) > now ? STASIS_TINT : u.infested ? INFEST_TINT : u.echo ? ECHO_TINT : (u.chilledUntil ?? 0) > now ? CHILL_TINT : u.elite ? ELITE_TINT : undefined);
          pool.hull.setMatrixAt(pool.count++, _m);
        }
        continue;
      }
      // 4.44.1 떠다니는 기체(강화복 등, 포탑 없는 것): 숨 쉬듯 오르내리고, 빨리 날수록 앞으로 숙이며, 돌 때 옆으로 눕는다
      let pitch = 0, roll = 0, hov = 0;
      if (def.visual.locomotion === 'hover' && !pool.turret) {
        const tl = this.tilt.get(u.uid) ?? { x: u.pos.x, y: u.pos.y, f: u.facing, t, pitch: 0, roll: 0 };
        const dt = t - tl.t;
        if (dt > 0.001) {
          const v = Math.hypot(u.pos.x - tl.x, u.pos.y - tl.y) / dt;
          let df = u.facing - tl.f; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
          const wantP = Math.min(0.3, v * 0.0028), wantR = Math.max(-0.3, Math.min(0.3, (df / dt) * 0.12));
          const k = 1 - Math.exp(-dt * 6);
          tl.pitch += (wantP - tl.pitch) * k; tl.roll += (wantR - tl.roll) * k;
          tl.x = u.pos.x; tl.y = u.pos.y; tl.f = u.facing; tl.t = t;
        }
        this.tilt.set(u.uid, tl);
        pitch = tl.pitch; roll = tl.roll;
        hov = Math.sin(t * 2.1 + u.uid) * 0.15;
        if (lift > 0) pitch = Math.max(pitch, 0.45 * Math.sin(Math.min(1, (now - (u.leapAt ?? now)) / 0.45) * Math.PI)); // 강하 중엔 크게 숙여 돌진
      }
      // 4.73 유성락: 솟구칠 땐 젖히고, 내리꽂을 땐 창끝을 아래로 크게 숙인다
      if (dv) pitch = dv.pitch;
      const y = ground(X, Z) + tpl.base + bob + lift + hov;
      if (pose?.cocoon) {
        // 고치: 몸 길이·폭·키를 넉넉히 덮는다
        const len = tpl.model.footprint * sc * 0.5;
        const h = Math.max(len * 0.75, tpl.model.height * sc * 0.62);
        this.cocoons.add(X, y - 0.05, Z, yaw, len * 1.02, len * 0.66, h, pose.cocoon, t);
      }
      // 4.7.2: 공성 전개 — 몸을 낮추고 버팀다리를 땅에 박는다
      const sk = def.siege ? siegeEase(siegeAmount(u, def)) : 0;
      if (sk > 0) {
        const half = tpl.model.footprint * sc * 0.5;
        this.siege.add(X, Z, ground(X, Z), yaw, half, Math.max(0.25, tpl.model.height * sc * 0.22), sk);
      }
      // 4.51.2 포탑이 없는 기체(강화복·괴물·비행체 등)는 노리는 적이 있으면 몸을 그쪽으로 돌린다.
      // (전에는 이동 방향만 보고 있어서, 뒤로 물러나며 쏘면 등 뒤로 탄이 나갔다)
      const byaw = !pool.turret && def.stats.moveSpeed > 0 && (u.targetUid !== null || u.targetPointId) ? tyaw : yaw; // 붙박이 시설은 그대로
      _p.set(X - Math.cos(byaw) * recoil, y - sk * tpl.model.height * sc * 0.08, Z + Math.sin(byaw) * recoil);
      _q.setFromAxisAngle(UP, byaw);
      if (pitch || roll) { _qt.setFromAxisAngle(FWD_AX, -pitch); _q.multiply(_qt); _qt.setFromAxisAngle(SIDE_AX, roll); _q.multiply(_qt); }
      if (pose) _s.set(sc * pose.body, sc * pose.bodyY, sc * pose.body); else _s.set(sc * (1 + sk * 0.06), sc * (1 - sk * 0.1), sc * (1 + sk * 0.06));
      if (dv && dv.squash) _s.set(_s.x * (1 + dv.squash * 0.5), _s.y * (1 - dv.squash), _s.z * (1 + dv.squash * 0.5));
      _m.compose(_p, _q, _s);
      pool.hull.setMatrixAt(pool.count, _m);
      pool.glow(pool.count, flash, pose?.tint ?? ((u.stasisUntil ?? 0) > now ? STASIS_TINT : u.infested ? INFEST_TINT : u.echo ? ECHO_TINT : (u.chilledUntil ?? 0) > now ? CHILL_TINT : u.elite ? ELITE_TINT : undefined));
      if (pool.turret) {
        // 포탑: 차체 위 pivot 자리에서 절대 방향으로 돈다
        _off.copy(tpl.model.turret!.pivot).multiplyScalar(sc).applyQuaternion(_q);
        _q2.setFromAxisAngle(UP, tyaw);
        if (sk > 0) _s.set(sc * (1 + sk * 0.4), sc, sc); // 포신이 앞으로 길어진다
        _m.compose(_p.add(_off), _q2, _s);
        pool.turret.setMatrixAt(pool.count, _m);
      }
      pool.count++;
    }
    for (const p of this.pools.values()) p.end();
    this.cocoons.end();
    this.siege.end();
  }

  /** 4.41 생산 버튼 그림용: 서 있는 모양 한 벌 (차체 + 포탑). 굽힌 모양을 그대로 빌려 쓴다 */
  thumbModel(def: UnitDef): THREE.Object3D {
    const { kind, variant, livery, sig } = this.kindOf(def);
    const tpl = this.pool(kind, variant, livery, -1, sig).tpl;
    const g = new THREE.Group();
    g.add(new THREE.Mesh(tpl.model.hull.geo, tpl.model.hull.mats));
    if (tpl.model.turret) {
      const t = new THREE.Mesh(tpl.model.turret.geo, tpl.model.turret.mats);
      t.position.copy(tpl.model.turret.pivot);
      g.add(t);
    }
    return g;
  }

  /** 포구 위치(m). 모델에 포구가 없으면 유닛 위쪽 */
  muzzleOf(u: UnitState, def: UnitDef, ground: (x: number, z: number) => number, out: THREE.Vector3): THREE.Vector3 {
    const { kind, variant, livery, sig } = this.kindOf(def);
    const pool = this.pool(kind, variant, livery, -1, sig);
    const tpl = pool.tpl;
    const sc = this.scaleOf(u, def, tpl, kind);
    const X = u.pos.x * 0.1, Z = u.pos.y * 0.1;
    const y = ground(X, Z) + tpl.base;
    const yaw = -u.facing, tyaw = -u.turretAngle;
    if (tpl.model.muzzle && tpl.model.turret) {
      _q.setFromAxisAngle(UP, yaw);
      _off.copy(tpl.model.turret.pivot).multiplyScalar(sc).applyQuaternion(_q);
      _q2.setFromAxisAngle(UP, tyaw);
      return out.copy(tpl.model.muzzle).multiplyScalar(sc).applyQuaternion(_q2).add(_off).add(_p.set(X, y, Z));
    }
    const h = kind === 'soldier' ? 1.6 : Math.max(0.8, tpl.model.height * sc * 0.6);
    return out.set(X + Math.cos(tyaw) * u.radius * 0.1, y + h, Z - Math.sin(tyaw) * u.radius * 0.1);
  }

  /** 유닛 머리 위 높이(m) — 체력 막대 자리 */
  topOf(u: UnitState, def: UnitDef): number {
    const { kind, variant, livery, sig } = this.kindOf(def);
    const tpl = this.pool(kind, variant, livery, -1, sig).tpl;
    return tpl.base + (kind === 'soldier' ? 2.4 * unitLook.scale : tpl.model.height * this.scaleOf(u, def, tpl, kind) + 0.6);
  }

  dispose(): void {
    for (const p of this.pools.values()) {
      for (const m of [p.hull, p.turret]) if (m) { this.scene.remove(m); m.dispose(); }
    }
    this.pools.clear();
    this.cocoons.dispose();
    this.siege.dispose();
  }
}
