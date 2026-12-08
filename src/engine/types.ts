/**
 * 아스트라 개척 전선 — 핵심 타입 정의 (엔진 ↔ 데이터 계약서)
 *
 * 규칙
 * - src/data/** 는 이 파일의 "Def"(정의) 타입만 사용해 순수 데이터를 내보낸다. 로직 금지.
 * - src/engine/** 는 Def 를 읽어 "State"(실행 상태) 를 만들고 갱신한다.
 * - 스킬/패시브/업그레이드/연구의 효과는 전부 `Effect` · `StatModifier` 조합으로 표현한다.
 *   → 새 사령관을 추가할 때 엔진 코드를 고칠 필요가 없게 하는 핵심 장치.
 *   → 기존 Effect 종류로 표현할 수 없는 기술만 엔진에 새 `kind` 를 추가한다.
 */

/* ────────────────────────────── 공통 ────────────────────────────── */

export type Id = string;
export interface Vec2 { x: number; y: number }

/** 전장 자원 2종 */
export interface ResourceCost { alloy: number; ether: number }
export type ResourceKey = keyof ResourceCost;

/** 진영 */
export type Side = 'player' | 'enemy';

/** 유닛 분류 태그 — 버프 대상 지정(필터)에 쓰인다 */
export type UnitTag =
  | 'infantry' | 'vehicle' | 'mech' | 'drone' | 'structure'
  | 'dropTroop'   // 강하 부대 (발키리 패시브 대상)
  | 'siege'       // 공성 (아이언클레드 패시브 대상)
  | 'light' | 'armored' | 'heavy'
  | 'support' | 'boss' | 'train';

/** 수정 가능한 스탯 키 */
export type StatKey =
  | 'maxHp' | 'armor' | 'maxShield' | 'shieldRegen'
  | 'moveSpeed' | 'attackDamage' | 'attackCooldown' | 'attackRange'
  | 'siegeDamage'          // structure 태그 대상 피해 배율
  | 'healPerSecond'
  | 'buildTime' | 'unitCost'
  | 'skillCooldown' | 'skillEtherCost'
  | 'alloyIncome' | 'etherIncome'
  | 'startAlloy' | 'startEther';

/** 버프/디버프 대상 필터. 비어 있으면 "모든 아군 유닛" */
export interface UnitFilter {
  side?: Side;
  tagsAny?: UnitTag[];
  tagsAll?: UnitTag[];
  unitIds?: Id[];
}

/**
 * 스탯 수정자. add 는 합산 후 mul 이 곱해진다: (base + Σadd) × Π(1+mul)
 * - mul -0.15 = ×0.85.
 * - 유닛이 아닌 "전역 스탯"(startAlloy/startEther/alloyIncome/etherIncome/skillCooldown/skillEtherCost)은 filter 를 무시한다.
 */
export interface StatModifier {
  stat: StatKey;
  op: 'add' | 'mul';
  value: number;
  filter?: UnitFilter;
  /** 유닛이 전장에 등장한 뒤 N초 동안만 유효(예: 강하 직후 보너스). 생략 시 영구 */
  durationAfterSpawn?: number;
}

/* ────────────────────────── 시각 표현 (벡터) ────────────────────────── */

export type HullShape = 'circle' | 'triangle' | 'square' | 'diamond' | 'hexagon' | 'chevron' | 'capsule';

export interface VectorVisual {
  hull: HullShape;
  /** 반지름(px, 월드 좌표) */
  size: number;
  /** 미지정 시 진영/사령관 테마색 사용 */
  color?: string;
  turret?: { length: number; width: number; barrels?: number; color?: string };
  /** 다리/궤도 등 이동 애니메이션 힌트 */
  locomotion?: 'foot' | 'wheels' | 'tracks' | 'legs' | 'hover' | 'rail';
}

export type ProjectileStyle = 'bullet' | 'tracer' | 'shell' | 'rail' | 'beam' | 'missile' | 'grenade';

export interface ProjectileDef {
  style: ProjectileStyle;
  speed: number;          // px/s (beam 은 즉발로 처리)
  color?: string;
  trailLength?: number;   // 궤적 잔상 길이
  splashRadius?: number;  // 0 이면 단일 대상
  arc?: boolean;          // 포물선 (포탄/수류탄)
}

/* ────────────────────────────── 유닛 ────────────────────────────── */

export interface UnitStats {
  maxHp: number;
  armor: number;          // 피해 감소 고정값
  maxShield?: number;
  shieldRegen?: number;   // 초당
  moveSpeed: number;      // px/s, 0 이면 고정 구조물
  attackDamage: number;
  attackCooldown: number; // 초
  attackRange: number;    // px
  /** 공격 가능 대상. 생략 시 ['ground'] */
  targets?: Array<'ground' | 'structure'>;
  healPerSecond?: number; // 수리 드론 등
  healRange?: number;
  sightRange?: number;
}

export interface UnitDef {
  id: Id;
  name: string;
  description: string;
  side: Side;
  tags: UnitTag[];
  cost: ResourceCost;
  buildTime: number;      // 초
  /** 사령관 레벨 몇에 해금되는지 (적 유닛은 무시) */
  unlockLevel: number;
  /** 생산 방식: 기지 생산 / 드랍포드 강하(전장 임의 지점 투입) */
  deployMode?: 'factory' | 'dropPod';
  stats: UnitStats;
  projectile: ProjectileDef;
  visual: VectorVisual;
  /** 처치 시 플레이어에게 주는 에테르 (주로 적 유닛) */
  bounty?: Partial<ResourceCost>;
}

/* ────────────────────────────── 효과 ────────────────────────────── */

/**
 * 스킬·이벤트가 일으키는 효과. 엔진의 effectRunner 가 kind 별로 실행.
 * 대상 규칙(기본값): damageArea/bombardment/beam/zone → 시전자의 적 진영만 피해.
 *                    buff/heal → 시전자 아군(filter 로 좁힘). barrier → 적 투사체·이동 차단.
 * skillTweak.effectScale 은 피해량·체력·회복량·소환 수(반올림)에 곱해진다. 반경·시간은 그대로.
 */
export type Effect =
  | { kind: 'damageArea'; radius: number; damage: number; delay?: number; siegeMultiplier?: number }
  | { kind: 'bombardment'; shells: number; interval: number; spread: number; shellRadius: number; damagePerShell: number }
  | { kind: 'beam'; width: number; length: number; damagePerSecond: number; duration: number; sweep?: boolean }
  | { kind: 'zone'; radius: number; duration: number; tickInterval: number; damagePerTick: number; slow?: number }
  | { kind: 'spawnUnits'; unitId: Id; count: number; delay?: number; scatter: number }
  | { kind: 'barrier'; radius: number; hp: number; duration: number }
  | { kind: 'buff'; modifiers: StatModifier[]; duration: number; radius?: number /* 생략 시 전역 */ }
  | { kind: 'heal'; amount: number; radius?: number; filter?: UnitFilter }
  | { kind: 'grantResource'; resource: Partial<ResourceCost> };

/** 피드백 연출 힌트 — 렌더러가 해석 */
export interface FxCue {
  shake?: number;       // 0~1 화면 흔들림 세기
  flash?: boolean;      // 화이트 플래시
  particles?: 'sparks' | 'smoke' | 'debris' | 'energy';
  color?: string;
}

/* ────────────────────────── 스킬 · 패시브 ────────────────────────── */

/** 상단 패널 스킬의 지정 방식 */
export type SkillTargeting =
  | { type: 'point'; maxRange?: number; previewRadius: number }
  | { type: 'line'; length: number; width: number }
  | { type: 'global' };

export interface SkillDef {
  id: Id;
  name: string;
  description: string;
  cooldown: number;       // 초
  etherCost: number;
  /** 미션 시작 시 이미 쿨다운 중인 초 */
  initialCooldown?: number;
  unlockLevel: number;
  targeting: SkillTargeting;
  effects: Effect[];
  fx?: FxCue;
  /** 아이콘용 간단 기호 (외부 이미지 금지 규칙) */
  glyph: string;
}

export interface PassiveDef {
  id: Id;
  name: string;
  description: string;
  modifiers: StatModifier[];
}

/* ────────────────────────────── 사령관 ────────────────────────────── */

/** 레벨업 보상. 레벨 1~10 각각 정의 */
export type LevelPerk =
  | { type: 'unlockUnit'; unitId: Id }
  | { type: 'unlockSkill'; skillId: Id }
  | { type: 'modifier'; modifier: StatModifier; label: string }
  | { type: 'skillTweak'; skillId: Id; cooldownMul?: number; effectScale?: number; label: string };

export interface CommanderLevelDef {
  level: number;          // 1~10
  perks: LevelPerk[];
}

/** 지원 부관으로 편성되었을 때 쓰는 프로필: 패시브 1 + 보조 스킬 1 */
export interface DeputyProfile {
  passive: PassiveDef;
  skill: SkillDef;
}

export interface CommanderDef {
  id: Id;
  name: string;
  title: string;          // "궤도 강하 사령관"
  description: string;
  themeColor: string;
  /** 주력 사령관일 때의 고유 패시브 */
  passive: PassiveDef;
  /** 이 사령관이 생산하는 병종 (사령관 파일 안에 함께 정의) */
  units: UnitDef[];
  /** 상단 패널 메인 스킬 (v1.0 은 3개) */
  skills: SkillDef[];
  /** 부관으로 편성될 때의 프로필 */
  deputy: DeputyProfile;
  levels: CommanderLevelDef[];
}

/** 부관 전용 인물을 나중에 추가할 수 있도록 별도 타입도 열어 둔다 */
export interface DeputyDef extends DeputyProfile {
  id: Id;
  name: string;
  title: string;
  themeColor: string;
}

/* ────────────────────────────── 미션 ────────────────────────────── */

export interface TerrainDef {
  /** 등고선 생성 시드 — 렌더러가 절차적으로 그림 */
  contourSeed: number;
  /** 통행 불가 지형(절벽/잔해) 다각형 */
  blockers: Vec2[][];
}

export type MapPointKind = 'playerBase' | 'spawn' | 'relay' | 'etherNode' | 'core' | 'defenseLine' | 'waypoint';

export interface MapPointDef {
  id: Id;
  kind: MapPointKind;
  pos: Vec2;
  radius: number;
  label?: string;
  /** HUD 의 "다음 공세 방향" 표시에 쓰는 이름 (spawn 전용) */
  direction?: 'north' | 'northEast' | 'east' | 'southEast' | 'south' | 'southWest' | 'west' | 'northWest';
  /** 점령형 지점: 점령에 필요한 시간(초) */
  captureTime?: number;
  /** 에테르 노드: 점령 중 초당 수급량 */
  etherPerSecond?: number;
  /** 파괴 목표(core 등)의 체력 */
  hp?: number;
}

/** 열차/수송 궤도 등 정해진 경로 */
export interface PathDef {
  id: Id;
  points: Id[];           // MapPointDef id 순서
}

export interface MapDef {
  width: number;          // 월드 크기(px). 카메라가 화면에 맞춰 축소/이동
  height: number;
  terrain: TerrainDef;
  points: MapPointDef[];
  paths: PathDef[];
}

export type ObjectiveDef =
  | { id: Id; type: 'capture'; pointId: Id; label: string }
  | { id: Id; type: 'holdOut'; duration: number; label: string }
  | { id: Id; type: 'destroy'; pointId: Id; label: string }
  | { id: Id; type: 'intercept'; waveIds: Id[]; maxLeaks: number; label: string }
  | { id: Id; type: 'protect'; pointId: Id; label: string /* 실패 조건: 지점 파괴 */ };

export type WaveTrigger =
  | { type: 'time'; at: number }                                   // 미션 시작 후 N초
  | { type: 'afterObjective'; objectiveId: Id; delay: number };    // 목표 달성 후 N초

export interface WaveGroupDef { unitId: Id; count: number; spawnInterval?: number }

export interface WaveDef {
  id: Id;
  label: string;
  trigger: WaveTrigger;
  spawnPointId: Id;
  /** 지정 시 이 경로를 따라 이동 (열차/수송 편대), 아니면 목표 지점으로 진격 */
  pathId?: Id;
  /** 진격 목표 지점 (pathId 없을 때) */
  targetPointId?: Id;
  groups: WaveGroupDef[];
  /** HUD 경고를 몇 초 전부터 띄울지 */
  warningLead: number;
}

export interface MissionRewardDef {
  commanderExp: number;
  frontierData: number;
  /** 첫 클리어 추가 보상 */
  firstClearBonus?: { commanderExp?: number; frontierData?: number };
}

export interface MissionDef {
  id: Id;
  name: string;
  briefing: string;
  order: number;                 // 선택 화면 정렬
  recommendedLevel: number;
  timeLimit?: number;            // 초. 생략 시 무제한
  startResources: ResourceCost;
  baseAlloyPerSecond: number;
  map: MapDef;
  /** 순서대로 진행되는 목표. 마지막 목표 달성 = 승리 */
  objectives: ObjectiveDef[];
  /** 동시에 유지되어야 하는 실패 조건 (예: 기지 보호) */
  failConditions: ObjectiveDef[];
  waves: WaveDef[];
  rewards: MissionRewardDef;
}

/* ──────────────────────── 업그레이드 · 연구 ──────────────────────── */

/** 전투 중 합금/에테르로 사는 업그레이드 (미션 끝나면 초기화) */
export interface BattleUpgradeDef {
  id: Id;
  name: string;
  description: string;
  /** 특정 사령관 전용이면 지정. 생략 시 공용 */
  commanderId?: Id;
  maxRank: number;
  costPerRank: ResourceCost[];   // 길이 = maxRank
  researchTime: number;
  modifiersPerRank: StatModifier[];
  glyph: string;
}

/** 계정 공용 궤도 연구 ('개척 데이터' 소모, 영구) */
export interface ResearchNodeDef {
  id: Id;
  name: string;
  description: string;
  maxRank: number;
  costPerRank: number[];         // 개척 데이터
  modifiersPerRank: StatModifier[];
  requires?: Array<{ nodeId: Id; rank: number }>;
}

/** 사령관 레벨업 필요 누적 경험치 표 */
export interface ProgressionDef {
  maxCommanderLevel: number;
  /** index = 레벨, 값 = 그 레벨 도달에 필요한 누적 EXP (index 0 미사용) */
  expToReachLevel: number[];
}

/* ────────────────────────────── 편성 ────────────────────────────── */

export interface Loadout {
  mainCommanderId: Id;
  /** 다른 사령관의 deputy 프로필 또는 DeputyDef id */
  deputyId: Id;
}

/* ──────────────────────── 세이브 (영구 상태) ──────────────────────── */

export const CURRENT_SAVE_VERSION = 1 as const;

export interface CommanderProgress { level: number; exp: number }
export interface MissionRecord { clears: number; bestTimeSec: number | null; firstClearedAt: string | null }

export interface SaveSettings {
  defaultSpeed: 1 | 2;
  screenShake: boolean;
  /** 0~1 */
  sfxVolume: number;
  /** 왼손잡이용 독 위치 반전 */
  dockSide: 'right' | 'left';
}

export interface SaveDataV1 {
  saveVersion: 1;
  createdAt: string;   // ISO
  updatedAt: string;
  /** 플레이어가 마지막으로 업데이트 기록을 확인한 게임 버전(N.N.N). null = 아직 없음 → "새 업데이트" 표시 */
  lastSeenGameVersion: string | null;
  account: {
    frontierData: number;
    research: Record<Id, number>;      // nodeId → rank
  };
  commanders: Record<Id, CommanderProgress>;
  loadout: Loadout;
  missions: Record<Id, MissionRecord>;
  settings: SaveSettings;
}

/** 최신 세이브 타입 별칭. 버전이 오르면 이 줄만 바꾼다 */
export type SaveData = SaveDataV1;

/* ──────────────────────── 전투 실행 상태 (엔진 전용) ──────────────────────── */

export type GameSpeed = 0 | 1 | 2;   // 0 = 전술 일시정지

export interface UnitState {
  uid: number;
  defId: Id;
  side: Side;
  pos: Vec2;
  vel: Vec2;
  facing: number;        // 차체 방향(rad)
  turretAngle: number;   // 포탑 방향(rad) — 차체와 독립 회전
  hp: number;
  shield: number;
  cooldown: number;
  targetUid: number | null;
  /** 이동 명령 지점 */
  orderPos: Vec2 | null;
  pathId?: Id;
  pathIndex?: number;
  spawnedAt: number;
  hitFlash: number;      // 피격 화이트 플래시 남은 시간
  /** 계산 완료된 최종 스탯 (modifier 적용 후). 버프 변화 시 재계산 */
  stats: UnitStats;
}

export interface ProjectileState {
  id: number;
  ownerUid: number;
  side: Side;
  from: Vec2;
  pos: Vec2;
  target: Vec2;
  targetUid: number | null;
  damage: number;
  def: ProjectileDef;
  progress: number;      // 0~1
  trail: Vec2[];
}

export interface ParticleState {
  pos: Vec2; vel: Vec2;
  life: number; maxLife: number;
  size: number; color: string;
}

export interface ActiveEffectState {
  id: number;
  effect: Effect;
  pos: Vec2;
  dir?: number;
  elapsed: number;
  sourceSkillId?: Id;
}

export interface PointState {
  id: Id;
  owner: Side | null;
  captureProgress: number;   // -1(적) ~ +1(아군)
  hp?: number;
}

export interface SkillSlotState {
  skillId: Id;
  source: 'main' | 'deputy';
  cooldownLeft: number;
}

export interface BattleState {
  missionId: Id;
  loadout: Loadout;
  time: number;              // 경과 시간(초, 게임 시간)
  speed: GameSpeed;
  outcome: 'running' | 'victory' | 'defeat';
  resources: ResourceCost;
  units: UnitState[];
  projectiles: ProjectileState[];
  particles: ParticleState[];
  effects: ActiveEffectState[];
  points: Record<Id, PointState>;
  objectiveIndex: number;
  objectiveCompletedAt: Record<Id, number>;
  spawnedWaveIds: Id[];
  leaks: number;
  skills: SkillSlotState[];
  productionQueue: Array<{ unitId: Id; timeLeft: number }>;
  battleUpgrades: Record<Id, number>;
  /** 화면 흔들림 강도 (렌더러가 감쇠) */
  shake: number;
  nextUid: number;
}

/** HUD 상단 "다음 적 공세" 표시용 계산 결과 */
export interface WaveForecast {
  waveId: Id;
  label: string;
  direction: MapPointDef['direction'];
  secondsUntil: number;
}
