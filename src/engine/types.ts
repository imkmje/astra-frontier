/**
 * 포르타 아스트라 — 핵심 타입 정의 (엔진 ↔ 데이터 계약서)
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
  | 'support' | 'boss' | 'train'
  /** 공중 (1.1.0): 지형을 넘어 날고 지상 유닛과 서로 밀치지 않는다 */
  | 'air'
  /** 생체 (2.1.0 공생 기원): 생체량 변이·재생 대상 */
  | 'bio'
  /** 4.85 전장에 나오는 사령관 본인 (registry 가 영웅 유닛에 붙인다) */
  | 'hero'
  /** 5.11 굶주림의 뿌리에 먹힌 것 (미친 심층 무리·뿌리 구조물): 뿌리 번짐 위에서 회복한다 */
  | 'corrupted';

/** 수정 가능한 스탯 키 */
export type StatKey =
  | 'maxHp' | 'armor' | 'maxShield' | 'shieldRegen'
  | 'moveSpeed' | 'attackDamage' | 'attackCooldown' | 'attackRange'
  | 'siegeDamage'          // structure 태그 대상 피해 배율
  | 'damageTaken'          // 받는 피해 배율 (mul -0.15 = 받는 피해 15% 감소). 최소 0.25배
  | 'healPerSecond'
  | 'regen'                // 스스로 회복: 초당 최대 체력의 비율 (0.01 = 초당 1%)
  | 'echoPulse'            // 잔향 기원 (3.8): 쓰러질 때 최대 체력의 이 비율만큼 주변 적에게 피해
  | 'scrapRefund'          // 고철 기원 (3.6): 쓰러지면 자재 비용의 이 비율을 돌려받는다
  | 'phaseEvade'           // 위상 회피 (3.5): 이 초마다 한 번, 받는 공격 하나를 흘려 보낸다 (0 = 없음)
  | 'chill'                // 서리 기원 (4.8): 맞은 적이 2초 동안 이만큼 느려진다(겹치면 더, 최대 30%)
  | 'shatter'              // 파쇄 (4.9): 느려졌거나 얼어 있는 적을 칠 때 피해가 이 비율만큼 더 (한 대상 공격만)
  | 'lifesteal'            // 흡혈 (4.13 허기 무리): 한 대상 공격으로 깎은 체력의 이 비율만큼 자기 체력을 채운다
  | 'burn'                 // 4.75 화상 (이그나): 맞힌 적에게 화상을 이만큼 겹으로 쌓는다 (최대 5겹, 겹마다 초당 피해)
  | 'chain'                // 4.55 연쇄 베기: 근접 휩쓸기가 맞힌 적에게서 이 수만큼 곁의 다른 적에게 튄다 (절반 피해)
  | 'burrow'               // 5.5 잠복 (심층족): 2초 동안 가만히 있으면 땅속에 숨고, 숨은 채 하는 첫 공격 피해가 이 비율만큼 더
  | 'revive'               // 5.8 부활의 빛 (천인): 전투마다 처음 쓰러질 때 최대 체력의 이 비율로 다시 일어선다
  | 'grace'                // 5.8 성광 보호막 (천인): 최대 체력의 이 비율만큼 보호막. 한동안 안 맞으면 다시 찬다
  | 'halo'                 // 5.8 후광 (천인): 곁(150)의 아군이 받는 피해가 이 비율만큼 준다
  | 'dread'                // 5.13 종지기 (오연): 공포·겁먹음에 걸린 적을 칠 때 피해가 이 비율만큼 더
  | 'stakeReach'           // 5.14 울림 말뚝 (테레스): 말뚝 곁의 적을 노릴 때 사거리가 이만큼 더
  | 'nerveLink'            // 5.23 신경 실 (실라): 곁의 내 병력과 실 하나로 이어질 때마다 받는 피해가 이 비율만큼 준다 (실 4가닥까지)
  | 'inflow'               // 7.0 흘러듦 (물결족): 쓰러지면 곁(160)의 가장 다친 아군이 쓰러진 병력 최대 체력의 이 비율만큼 낫는다
  | 'rank'                 // 5.193 대열 (파수대): 곁(110)의 아군 하나마다 공격력이 이 비율만큼 오르고 받는 피해가 그만큼 준다 (다섯까지)
  | 'static'               // 5.190 정전기 (폭풍족): 전기가 가득 찬 공격이 곁의 적 둘에게 이 비율의 피해로 옮겨붙는다
  | 'nerveReach'           // 5.23 신경 실 (실라): 실이 닿는 거리에 이만큼 더 (기본 160)
  | 'steamRepair'          // 5.24 증기 정비 (로코): 깔린 선로 곁의 병력이 초당 최대 체력의 이 비율만큼 고쳐진다
  | 'steamReach'           // 5.24 증기 정비 (로코): 선로에서 고쳐지는 거리에 이만큼 더 (기본 150)
  | 'verdictRecord'        // 5.31 기록 보존 (카논, 전역): 판결이 내려진 뒤 5초 안에 그 적이 쓰러지면 판결 기입 충전을 이 비율만큼 돌려받는다
  | 'verdictPct'           // 5.31 엄벌 교리 (카논, 전역): 판결 기입이 깎는 최대 체력 비율에 이만큼 더 (보스는 절반)
  | 'tempoEncore'          // 5.32 앙코르 (토니카, 전역): 토니카 병력이 쓰러질 때마다 포르티시모 막대가 이 비율만큼 찬다
  | 'tempoAccent'          // 5.32 강세 교리 (토니카, 전역): 강박 공격 배율에 이만큼 더
  | 'tempoFf'              // 5.32 포르티시모 (토니카, 전역): 포르티시모 막대가 차는 빠르기 배율
  | 'jnRest'               // 5.34 쉬는 쪽 (야누, 전역): 숨은 몸이 초당 되찾는 최대 체력 비율에 이만큼 더
  | 'jnBurst'              // 5.34 파열 교리 (야누, 전역): 층을 바꿀 때 위상 파열 피해에 이만큼 더
  | 'forgeLegacy'          // 5.33 유산 (포르낙스, 전역): 벼린 병력이 쓰러지면 그 병력에 쓴 별 조각을 이 비율만큼 돌려받는다
  | 'forgeGain'            // 5.33 불티 교리 (포르낙스, 전역): 별 조각을 얻는 양 배율
  | 'forgeCost'            // 5.33 항성로 교리 (포르낙스, 전역): 벼리기 값 배율
  | 'anvilShare'           // 5.33 모루 교리 (포르낙스, 전역): 모루 수호자가 대신 받는 몫에 이만큼 더
  | 'verdictEvidence'      // 5.31 증거 우선 교리 (카논, 전역): 증거 한 겹이 더하는 최대 체력 비율에 이만큼 더
  | 'drone'                // 5.22 흩어진 몸 (볼코바): 병력에 붙어 함께 쏘는 드론 수 (드론마다 1초에 DRONE_HIT 피해)
  | 'corrode'              // 5.21 잠식 탄 (에반): 맞힌 적에게 잠식을 이만큼 겹으로 쌓는다 (최대 10겹, 가득 차면 받는 피해 +15%)
  | 'buildTime' | 'unitCost'
  | 'skillCooldown' | 'skillEtherCost'
  | 'alloyIncome' | 'etherIncome'
  | 'startAlloy' | 'startEther'
  /** 4.85 지휘 궤도 연구 (전역): 영웅 부활 시간·궁극기 충전 속도·궁극기 시작 충전·장치 충전 속도·장치 범위·개척 데이터·경험치 배율 */
  | 'heroRespawn' | 'ultCharge' | 'ultStart' | 'ultBossCap' | 'mechCharge' | 'mechArea' | 'dataReward' | 'expReward'
  /** 심연 등반 유물 (전역): 기지가 받는 피해 배율 · 방어 시설 비용 배율 · 적을 쓰러뜨리면 곁의 내 병력이 최대 체력의 이 비율만큼 회복 */
  | 'baseDamageTaken' | 'defenseCost' | 'killHeal'
  /** 출격 보급품 「현상금 계약」 (전역): 적을 쓰러뜨렸을 때 떨어지는 잔해 자재·에테르 배율 */
  | 'killBounty';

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
  /** true 면 유닛이 "진형 유지" 중일 때만 유효: 제자리에 HOLD_SECONDS 이상 멈춰 있을 때 */
  whenHolding?: boolean;
  /** 출격 보급품의 시간 한정 수정자 표시 (끝나면 이 표시로 골라 뺀다) */
  tag?: string;
}

/**
 * 출격 보급품 고급·최상급의 규칙 (sortieFx.ts). 전부 상태(state)만 보고 정해진 대로 움직인다.
 * - timed: from~until 초 사이에만 내 편 수정자를 건다 (전역 능력치 포함)
 * - onKill: 적이 쓰러지면 쓰러뜨린 병력(또는 모든 병력)에 sec 초 버프. tagsAny 가 있으면 그런 적일 때만
 * - killRes: 처치마다 자원 · killEvery: n 처치마다 자원·전체 회복
 * - lowHp: 체력이 below 비율 아래인 병력에만 수정자
 * - bigHit: 병력마다 처음 받는, 최대 체력 ratio 이상의 큰 피해 한 번을 무효로
 * - onWave: 적 공세가 시작될 때마다 (병력·버프·궁극기·장치·자원·보호막·생산 완성)
 * - baseLow: 기지 내구가 처음 below 아래로 떨어질 때 한 번
 * - pulse: every 초마다 (자원·회복·기지 수리)
 * - onLoss: 내 병력이 쓰러질 때 (곁 회복·처음 몇 기 비용 환불)
 * - onUlt: 궁극기를 쓸 때 모든 병력 버프 · onSkill: 스킬을 쓸 때 다른 스킬 대기 줄임
 * - start: 스킬이 준비된 채·장치가 가득 찬 채 시작
 */
export type SortieBuff = { sec: number; mods: StatModifier[] };
export type SortieRule =
  | { kind: 'timed'; from?: number; until?: number; mods: StatModifier[]; say?: string }
  | { kind: 'onKill'; to: 'killer' | 'all'; tagsAny?: UnitTag[]; sec: number; mods: StatModifier[] }
  | { kind: 'killRes'; alloy?: number; ether?: number }
  | { kind: 'killEvery'; n: number; alloy?: number; ether?: number; heal?: number; say: string }
  | { kind: 'lowHp'; below: number; mods: StatModifier[] }
  | { kind: 'bigHit'; ratio: number }
  | { kind: 'onWave'; units?: number; buff?: SortieBuff; gbuff?: SortieBuff; ult?: number; mech?: number; alloy?: number; ether?: number; shieldFill?: boolean; rush?: number }
  | { kind: 'baseLow'; below: number; elite?: number; buff?: SortieBuff; ult?: number; baseHeal?: number; say: string }
  | { kind: 'pulse'; every: number; alloy?: number; ether?: number; heal?: number; who?: 'army' | 'defense'; baseHeal?: number; say?: string }
  | { kind: 'onLoss'; heal?: number; refundFirst?: number }
  | { kind: 'onUlt'; sec: number; mods: StatModifier[] }
  | { kind: 'onSkill'; cdCut: number }
  | { kind: 'start'; skillsReady?: boolean; mechFull?: boolean };

/** 출격 보급품 규칙의 진행 상태 (규칙 번호별) */
export interface SortieFxState {
  rules: SortieRule[];
  /** 규칙 번호 → 켜짐·다음 시각·횟수 등 (규칙마다 뜻이 다르다) */
  n: Record<number, number>;
  /** 공세 때 건 시간 한정 전역 수정자: tag → 끝나는 시각 */
  timed?: Record<string, number>;
}

/**
 * 오라: 내뿜는 유닛 주변 반경 안의 같은 편 유닛에게 수정자를 건다 (겹쳐 쌓이지 않음, 같은 id 는 하나만).
 * - 병종(UnitDef.aura): 그 병종이 내뿜는다.
 * - 패시브(PassiveDef.auras): sourceFilter 에 맞는 자기 편 유닛 모두가 내뿜는다.
 * modifiers 의 filter 는 "받는 쪽" 조건이다.
 */
export interface AuraDef {
  id: Id;
  radius: number;
  modifiers: StatModifier[];
  /** 내뿜는 쪽 조건 (패시브 오라용). 생략 시 모든 자기 편 유닛 */
  sourceFilter?: UnitFilter;
  /** 내뿜는 유닛이 진형 유지 중일 때만 */
  sourceHolding?: boolean;
  /** 내뿜는 유닛 자신도 받는지. 기본 false */
  includeSelf?: boolean;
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
  /** (4.0) 적 세력 외형: 기원 전용 모델 틀을 적 색(흑요석·불씨)으로 빌려 쓴다 */
  kit?: 'phase' | 'stellar' | 'echo' | 'scrap' | 'frost';
  /** (4.13) 적 세력 색: 기본 흑요석·불씨(파수대), void = 검푸른 몸·보랏빛(허기 무리) */
  tone?: 'void';
}

export type ProjectileStyle = 'bullet' | 'tracer' | 'shell' | 'rail' | 'beam' | 'missile' | 'grenade';

export interface ProjectileDef {
  /** 장갑 관통: 맞은 쪽 장갑을 이만큼 덜 쳐준다 (산성 등, 3.0.2) */
  armorPierce?: number;
  style: ProjectileStyle;
  speed: number;          // px/s (beam 은 즉발로 처리)
  color?: string;
  trailLength?: number;   // 궤적 잔상 길이
  splashRadius?: number;  // 0 이면 단일 대상
  /** 6.2 먼 골짜기 (아나포라): 범위 탄이 떨어진 자리가 delay 초 뒤 피해의 share 만큼 한 번 더 울린다 */
  again?: { delay: number; share: number };
  arc?: boolean;          // 포물선 (포탄/수류탄)
  /** 4.67 그림 전용: 쏘는 자리 높이(m). 하늘에 떠서 쏘는 레녹스 궁극기 광선 */
  fromY?: number;
  /** 그림 전용(아레나): 이 크기(m)의 빛덩이로 날아간다. 포탑과 본진의 불덩이 */
  orb?: number;
  /** 4.68 그림 전용: 광선이 맞은 뒤 남는 시간(초, 기본 0.14)과 굵기 배수(기본 1) */
  linger?: number;
  beamWidth?: number;
  /** 한 번 공격에 쏘는 발 수 (다중 포신). 목표 주변에 조금씩 흩어져 떨어진다. 기본 1 */
  volley?: number;
  /** (3.33) 맞은 적을 duration 초 동안 이동 속도 × factor 로 느리게 한다 (범위 탄이면 범위 안 모두) */
  slow?: { factor: number; duration: number };
  /** (3.33) 맞은 적 하나를 이 초 동안 멈춰 세운다 (움직이지도 쏘지도 못함) */
  stun?: number;
  /** 4.47 근접 휩쓸기: 쏘지 않고 곧바로 앞쪽 부채꼴(반지름 radius, 좌우 arc 도) 안의 적 모두를 벤다 */
  /** 4.75 쇳물 탄: 떨어진 자리에 불 웅덩이(반지름 radius, 초당 dps, life 초, 화상 1겹/0.5초) */
  pool?: { radius: number; dps: number; life: number };
  cleave?: { radius: number; arc: number; /** 4.75 화염 방사: 베는 대신 부채꼴로 불을 뿜는다 (그림·소리만 다름) */ flame?: boolean;
    /** 5.9 내리치기: 휘두르기 시작 뒤 이 초가 지나 땅에 닿는 순간 피해가 들어간다 (그 사이 노린 쪽으로 몸을 돌린다) */ delay?: number;
    /** 5.9 땅에 닿을 때 충격파·흙더미·흔들림 */ slam?: boolean };
  /** 4.77 도발 (자르칸 갑각 씨름꾼): 맞은 적은 이 초 동안 때린 유닛만 노린다 (보스는 제외) */
  taunt?: number;
  /** 4.77 들이받기 (무쇠턱): 맞은 적을 이만큼 뒤로 밀어낸다 (보스·시설 제외, 막힌 곳으로는 밀지 않음) */
  knock?: number;
  /** 5.9 집중 (심판의 첨탑): 같은 적을 잇달아 쏠 때마다 피해 +step, 최대 +max. 대상을 바꾸면 처음부터 */
  focusRamp?: { step: number; max: number };
  /** 5.13 곡소리 (오연 곡하는 그림자): 맞은 적의 공격력이 duration 초 동안 amount 만큼 준다 (같은 것은 겹치지 않고 시간만 새로) */
  weaken?: { amount: number; duration: number };
  /** 5.13 사슬 (오연 사슬 망령): 공포에 질려 달아나는 적을 맞히면 이 초 동안 묶는다 (보스·시설 제외) */
  chainFeared?: number;
  /** 5.15 빛의 서기 (아우레아): 쏠 때마다 곁(radius)의 가장 다친 아군 하나가 체력 amount 를 되찾는다 */
  mend?: { amount: number; radius: number };
  /** 5.16 굴절 (미로 굴절 사수): 어지러운(dazed) 적에게 피해 + 이 비율 */
  dazedBonus?: number;
  /** 5.24 갈고리 (로코 증기 기중기): 맞은 적 하나를 쏜 쪽으로 이만큼 끌어온다 (보스·시설·열차 제외, 막힌 곳으로는 끌지 않음) */
  hook?: number;
  /** 5.31 봉인 서기 (카논): 맞은 적에게 증거를 이만큼 겹으로 쌓는다 (최대 5겹, 겹마다 8초) */
  evidence?: number;
  /** 5.36 꽃가루 (루엔 꽃가루 사수): 맞은 적은 duration 초 동안 받는 피해 +taken (겹치지 않고 시간만 새로) */
  pollen?: { duration: number; taken: number };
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
  /** 스스로 회복 (초당 최대 체력의 비율). 공생 기원 */
  regen?: number;
  /** 위상 회피 간격(초). 위상 기원 */
  phaseEvade?: number;
  /** 쓰러질 때 주변에 퍼지는 잔향 파동 (최대 체력 비율). 잔향 기원 */
  echoPulse?: number;
  /** 5.8 천인: 부활의 빛(체력 비율) · 성광 보호막(최대 체력 비율) · 후광(받는 피해 감소 비율) */
  revive?: number;
  grace?: number;
  halo?: number;
  /** 쓰러질 때 돌려받는 자재 비율. 고철 기원 */
  scrapRefund?: number;
  /** 맞힌 적을 느리게 하는 정도(한 번에). 서리 기원 */
  chill?: number;
  /** 느려진 적에게 더 주는 피해 비율 (4.9 스카디) */
  shatter?: number;
  /** 4.75 맞힌 적에게 쌓는 화상 겹 수 (이그나) */
  burn?: number;
  /** (4.13) 흡혈: 깎은 체력 × 이 비율만큼 회복 */
  lifesteal?: number;
  /** 4.47 버티기: 체력이 25% 아래로 처음 떨어질 때 이 초 동안 무적 (한 목숨에 한 번) */
  lastStand?: number;
  /** 4.55 연쇄 베기 수 */
  chain?: number;
  /** 5.5 잠복 첫 공격 보너스 (심층족). 0 이 아니면 가만히 있을 때 땅속에 숨는다 */
  burrow?: number;
  /** 5.193 대열 (파수대): 곁의 아군 하나마다 더해지는 비율 */
  rank?: number;
  inflow?: number;
  /** 5.190 정전기 (폭풍족): 번개가 옮겨붙는 피해 비율 */
  static?: number;
  /** 5.13 공포·겁먹음에 걸린 적에게 더 주는 피해 비율 (오연) */
  dread?: number;
  /** 5.14 울림 말뚝 곁(말뚝 둘레)의 적을 노릴 때 더 닿는 사거리 (테레스) */
  stakeReach?: number;
  /** 5.21 잠식 탄 (에반): 한 대마다 쌓는 잠식 겹 (0.5 = 두 대에 한 겹) */
  corrode?: number;
  /** 5.22 흩어진 몸 (볼코바): 병력에 붙어 함께 쏘는 드론 수 */
  drone?: number;
  /** 5.23 신경 실 (실라): 실 한 가닥마다 받는 피해 감소 비율 */
  nerveLink?: number;
  /** 5.23 신경 실 (실라): 실이 기본(160)보다 더 닿는 거리 (거대 직조충 100) */
  nerveReach?: number;
  /** 5.24 증기 정비 (로코): 선로 곁에서 초당 최대 체력의 이 비율만큼 고쳐진다 */
  steamRepair?: number;
  /** 5.24 증기 정비 (로코): 고쳐지는 거리(기본 150)에 이만큼 더 */
  steamReach?: number;
  healRange?: number;
  sightRange?: number;
  /** 받는 피해 배율. 데이터에 적지 않는다: 'damageTaken' 수정자로만 바뀐다 (기본 1) */
  damageTaken?: number;
  /** 11장 방패: 겨눈 쪽(포탑 방향) 좌우 FRONT_GUARD_ARC 안에서 날아온 직격 피해를 이 비율만큼 막는다. 옆·뒤와 범위 피해는 그대로 */
  frontGuard?: number;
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
  /**
   * 부대 역할: 전열(앞줄에서 버팀) / 후열(뒤에서 사격·지원). 하단 [전열]/[후열] 버튼과 이동 진형에 쓰인다.
   * 생략 시 사거리로 정한다: 200 이상이면 후열. (roleOf 참고)
   */
  role?: UnitRole;
  /** 주변 아군에게 거는 오라 (예: 엄폐 기갑병의 피해 경감) */
  aura?: AuraDef;
  /** 4.75 열기 오라 (용광로 거인): every 초마다 반지름 안 적에게 화상 1겹 */
  burnAura?: { radius: number; every: number };
  /** 5.15 저울추 수호기 (아우레아): 곁(radius)의 다친(체력 hurt 비율 아래) 아군 하나마다 받는 피해 -per, 최대 -max */
  weightGuard?: { radius: number; hurt: number; per: number; max: number };
  /** 5.31 인장 수호자 (카논): 판결이 기입된 적이 near 안에 있으면 받는 피해 -reduce */
  verdictGuard?: { near: number; reduce: number };
  /** 5.32 토니카 박자 공격: 강박(그 마디 첫 박)이 걸린 공격만 달라진다.
   *  wave = 음파가 일직선으로 꿰뚫어 pierce 기까지(폭 width) · sweep = 앞쪽 반원(반지름 radius, 좌우 arc 도) 휩쓸기 · drum = 강박에만 친다 */
  tempo?: { kind: 'wave'; pierce: number; width: number } | { kind: 'sweep'; radius: number; arc: number } | { kind: 'drum' };
  /** 5.109 썰매 등대 (이바르): 둘레 radius 의 아군 사거리 +range */
  lampAura?: { radius: number; range: number };
  /** 5.108 걷는 사당 (비아토르): 둘레 radius 의 아군이 1초마다 최대 체력의 heal 을 되찾는다 */
  shrineAura?: { radius: number; heal: number };
  /** 5.107 교관 장갑차 (하겐): 둘레 radius 의 아군 공격 속도 +haste */
  drillAura?: { radius: number; haste: number };
  /** 5.106 거꾸로 선 탑 (나디르): 둘레 radius 의 적이 slow 만큼 느려진다 */
  gravAura?: { radius: number; slow: number };
  /** 5.105 볕살 사수 (메리디아): 볕에 든 적에게 주는 피해 +sunBonus */
  sunBonus?: number;
  /** 5.105 떠도는 해바늘 (메리디아): 둘레 radius 의 적에게 초당 dps. 이 둘레도 볕으로 친다 */
  sunGlow?: { radius: number; dps: number };
  /** 5.104 실 잣는 이 (레테): 잠든 적에게 주는 피해 +dreamBonus */
  dreamBonus?: number;
  /** 5.104 요람지기 (레테): every 초마다 radius 안의 깬 적 하나를 sleep 초 재운다 */
  cradle?: { radius: number; every: number; sleep: number };
  /** 5.103 현무암 거수 (벨켄): 화구 곁에서 공격 속도 +ventHaste */
  ventHaste?: number;
  /** 5.102 천구의 (라엘): 별자리 안에서 공격 속도 +starHaste */
  starHaste?: number;
  /** 5.101 당첨 전차 (리코): 쏠 때마다 chance 확률로 피해 mul 배, 자재 +alloy */
  jackpot?: { chance: number; mul: number; alloy: number };
  /** 5.33 모루 수호자 (포르낙스): 받는 피해 -reduce, 곁(radius) 같은 편 병력이 받는 피해의 share 를 대신 받는다 */
  anvilGuard?: { radius: number; share: number; reduce: number };
  /** 5.34 야누 쌍둥이 병력: 짝(twin) 병종과 이 병종의 층(light = 빛의 층, 앞에 선 몸 · shade = 그늘의 층, 숨은 몸). taken = 이 몸이 받는 피해 -비율 */
  phasePair?: { twin: Id; layer: 'light' | 'shade'; taken?: number };
  /** 5.35 산악 보병 (그리다): every 초마다 앞의 적 쪽으로 작은 눈덩이(반지름 radius 고정, 피해 damage, 말아 넣기 없음)를 range 까지 굴린다 */
  snowRoll?: { every: number; radius: number; damage: number; range: number };
  /** 5.35 설산 거인 (그리다): 곁(radius)을 지나는 내 눈덩이를 걷어차 가장 가까운 적 무리 쪽으로 틀고 크기 +grow 비율 (눈덩이마다 한 번) */
  snowKick?: { radius: number; grow: number };
  /** 5.38 허물 투척수 (케흐트): every 초마다 노리는 적 쪽 앞(dist)에 작은 허물(체력 hp, life 초)을 던진다 (교전 중일 때만, 허물 상한에 든다) */
  huskToss?: { every: number; hp: number; life: number; dist: number };
  /** 5.38 겹껍질 거구 (케흐트): 체력이 at 의 각 비율 아래로 처음 떨어질 때마다 껍질 하나를 벗고(허물이 남는다) 최대 체력의 heal 만큼 회복 (각 한 번) */
  layerShed?: { at: number[]; heal: number };
  /** 5.37 거울 방패병 (세실리아): 받는 적 원거리 공격 피해의 이 비율을 쏜 적에게 되돌린다 */
  rangedReflect?: number;
  /** 5.37 빛 기둥 성상 (세실리아): 거울판 곁의 적을 맞히면 광선이 이 수만큼 갈라져 다른 적에게 튄다 (보통 원거리 공격은 1) */
  mirrorSplit?: number;
  /** 5.36 걸어 다니는 고목 (루엔): after 초 멈춰 있으면 뿌리를 내려 장갑 +armor (움직이면 풀린다) */
  rootArmor?: { after: number; armor: number };
  /** 5.36 걸어 다니는 고목 (루엔): 쓰러지면 그 자리에 싹 하나 (식물 상한에 세지 않는다) */
  deathSprout?: boolean;
  /** 5.31 낭독 사제 (카논): 판결이 기입된 적이 near 안에 있으면 곁(radius)의 내 편 공격력 +damage */
  verdictAura?: { radius: number; near: number; damage: number };
  /** 전장에 동시에 둘 수 있는 최대 수 (생산 대기 포함). 대형 병기용. 생략 시 제한 없음 */
  maxActive?: number;
  /** 공성 모드 (아이언클레드 고유 장치): 제자리에 고정하는 대신 수정자를 얻는다. 이동 속도는 0 이 된다 */
  siege?: { deployTime: number; modifiers: StatModifier[] };
  /** 소환물: 나온 뒤 이 시간(초)이 지나면 사라진다 */
  lifetime?: number;
  /** (1.3) 보스: 주기적으로 곁에 유닛을 낳는다. 낳은 유닛은 어미와 같은 명령을 받는다 */
  spawner?: { unitId: Id; count: number; interval: number; maxAlive?: number; /** (5.178) 낳은 유닛이 어미 곁을 지킨다: 맡은 자리를 떠나 기지로 가지 않는다 */ guard?: true };
  /** (5.178) 거의 움직이지 않는 보스: 맡은 자리에 닿으면 거기 머물고 우리 기지까지 오지 않는다. 병력을 보내 쓰러뜨려야 한다 */
  stays?: true;
  /** (5.178) 나온 지 after 초가 지나면 초당 최대 체력의 perSec 만큼 스러진다 (1 아래로는 내려가지 않는다: 마지막은 쳐서 끝낸다) */
  wither?: { after: number; perSec: number; radio: string };
  /** (3.32) 쓰러지면 이 유닛을 count 마리 내놓는다 (아군 병력만) */
  deathSpawn?: { unitId: Id; count: number };
  /** 합체 (3.36): 같은 병종 count 기가 radius 안에 모이면 into 한 기로 합쳐진다 */
  merge?: { count: number; into: Id; radius: number };
  /** (3.34) 은신: 적은 이 거리 안에 들어와야 이 유닛을 노릴 수 있다 */
  stealth?: number;
  /** 5.5 땅을 파고 다닌다: 바위·절벽을 그냥 지나간다 (지상 유닛과는 그대로 부딪친다) */
  tunneler?: boolean;
  /**
   * (4.24) 기지 돌격: 지나는 길의 병력은 무시하고 기지·거점 구조물을 먼저 친다.
   * 구조물이 사거리 밖이면 사거리 안까지 붙은 적만 상대하고 계속 나아간다 (막아서야 멈춘다).
   */
  siegeFocus?: boolean;
  /** (1.3) 보스: 체력이 비율 아래로 떨어지면 영구 강화 + 무전 한 줄. 높은 비율부터 차례로 */
  phases?: Array<{ belowHp: number; modifiers: StatModifier[]; radio?: string; spawnerMul?: number }>;
  /** 5.11 뿌리 번짐 원천 (engine/phase3Rules.ts): 둘레에 번짐 원이 생겨 커진다. 쓰러지면 걷힌다 */
  creep?: CreepDef;
  /** 5.11 하위 마디를 둘레(range)에 내뻗는다: every 초마다, 그리고/또는 체력 비율(atHp)을 지날 때마다 count 개 */
  sprout?: { unitId: Id; count: number; range: number; every?: number; atHp?: number[]; maxAlive?: number };
  /**
   * 5.11 굴벌레 보스: every 초마다 under 초 땅속으로 잠겨(노릴 수 없다) 나아가다, 솟을 때 둘레를 무너뜨린다.
   * (5.12) rest: 솟은 뒤 이 초 동안 제자리에서 숨을 고른다(경로를 따라 달아나지 않는다). 느린 병력도 따라잡을 틈
   */
  submerge?: { every: number; under: number; rest?: number; collapse?: { radius: number; damage: number; warn: number; blockFor?: number } };
  /** 5.11 맥동: every 초마다 warn 초 예고 뒤 둘레 radius 안의 우리 병력에 damage */
  pulse?: { every: number; warn: number; radius: number; damage: number };
}

/** 5.11 뿌리 번짐: maxRadius 까지 grow 초 동안 자란다. 그 위의 우리 병력은 초당 최대 체력의 drainPct 를 잃고, 'corrupted' 적은 healPct 를 회복 */
export interface CreepDef {
  maxRadius: number;
  /** 다 자라는 데 걸리는 초 (기본 20) */
  grow?: number;
  /** 기본 0.02 (초당 최대 체력의 2%) */
  drainPct?: number;
  /** 기본 0.02 */
  healPct?: number;
  /** 원천이 쓰러진 뒤 다 걷히는 데 걸리는 초 (기본 4) */
  retract?: number;
  /** 있으면 체력 비율이 이 값들 아래로 떨어질 때마다 한 단계씩 넓어진다 (처음에는 번짐 없음) */
  steps?: number[];
}

/** 5.11 땅속 길: 입구 둘(a·b)이 짝. 들어간 병력은 travel 초 뒤 반대쪽 입구로 나온다 */
export interface TunnelDef {
  id: Id;
  a: Vec2;
  b: Vec2;
  radius: number;
  /** 땅속을 지나는 초 (기본 3) */
  travel?: number;
  /** 쓸 수 있는 편 (기본 'player') */
  side?: 'player' | 'enemy' | 'both';
  /** 이 목표를 이룬 뒤에야 열린다 */
  openAfter?: Id;
  label?: string;
}

/** 5.11 무너지는 굴: warn 초 동안 예고 원이 깜빡인 뒤 안의 유닛(양편)에 damage, blockFor 초 동안 지나갈 수 없다 */
export interface CollapseDef {
  id?: Id;
  /** 자리 (좌표 또는 지점 id) */
  pos: Vec2 | Id;
  radius: number;
  warn: number;
  damage: number;
  blockFor: number;
  /** 예고가 뜨는 시각(초). every 가 있으면 첫 시각 (기본 every) */
  at?: number;
  /** 되풀이 간격(초) */
  every?: number;
  /** 이 목표를 이룬 뒤 delay 초부터 센다 (at 은 그 뒤로부터의 초) */
  after?: Id;
  /** 이 목표를 이루면 더 무너지지 않는다 */
  until?: Id;
  /** 되풀이할 때마다 자리를 이 반지름 안에서 흔든다 */
  spread?: number;
  /** 'player' 면 우리 병력만 다친다 (기본 'both') */
  hits?: 'both' | 'player';
  /** 무너진 구멍에서 이 웨이브(fromCollapse)의 병력이 솟는다 */
  spawnWave?: Id;
  /** (5.198.7) 병력이 솟는 횟수. 다 솟으면 땅만 무너진다 (없으면 끝없이) */
  spawnTimes?: number;
}

export type UnitRole = 'front' | 'back';

/* ────────────────────────────── 효과 ────────────────────────────── */

/**
 * 스킬·이벤트가 일으키는 효과. 엔진의 effectRunner 가 kind 별로 실행.
 * 대상 규칙(기본값): damageArea/bombardment/beam/zone → 시전자의 적 진영만 피해.
 *                    buff/heal → 시전자 아군(filter 로 좁힘). barrier → 적 투사체·이동 차단.
 * skillTweak.effectScale 은 피해량·체력·회복량·소환 수(반올림)·버프 수치에 곱해진다. 반경·시간은 그대로.
 */
export type Effect =
  | { kind: 'damageArea'; radius: number; damage: number; delay?: number; siegeMultiplier?: number; /** 4.75 맞은 적에게 화상 겹 */ burn?: number }
  | { kind: 'bombardment'; shells: number; interval: number; spread: number; shellRadius: number; damagePerShell: number; /** 5.156 두 발에 한 발은 구역 안의 적을 노린다 (적 하나에 BARRAGE_AIM_MAX 발까지) */ aim?: true }
  | { kind: 'beam'; width: number; length: number; damagePerSecond: number; duration: number; sweep?: boolean; /** 4.47 칼에서 뻗는 열파 (연출만 다름) */ wave?: boolean; /** 4.75 닿은 적마다 한 번 화상 겹 */ burn?: number;
      /** 4.77 장풍: 닿은 적을 한 번 광선 방향으로 이만큼 밀어낸다 (보스·시설 제외) */ push?: number }
  | { kind: 'zone'; radius: number; duration: number; tickInterval: number; damagePerTick: number; slow?: number; /** 4.47 회전 베기: 쓴 유닛을 따라다니고 칼날 고리로 그린다 */ spin?: boolean;
      /** 4.75 틱마다 안의 적에게 화상 겹 */ burn?: number;
      /** 4.75 기름 웅덩이: 안의 적 하나라도 불타면 불이 붙어 안 전체에 damage 피해 + 화상 burn 겹, 웅덩이는 사라진다 */ ignite?: { damage: number; burn: number } }
  | { kind: 'spawnUnits'; unitId: Id; count: number; delay?: number; scatter: number; /** 4.48 소환한 유닛이 이 초 뒤 사라진다 */ life?: number }
  /** 4.48 궁극기: delay 초 뒤 반지름 안의 적이 seconds 초 동안 얼어붙는다(움직이지도 쏘지도 못함). 보스는 0.4배 */
  | { kind: 'freeze'; radius: number; seconds: number; delay?: number }
  /** 4.50 밀치기/끌기: delay 초 뒤 반지름 안의 적을 distance 만큼 밀어낸다(음수면 가운데로 끌어당김). 보스·건물은 움직이지 않고 묶임만 0.4배 */
  | { kind: 'shove'; radius: number; distance: number; stun?: number; delay?: number }
  | { kind: 'barrier'; radius: number; hp: number; duration: number }
  /** 5.8 표식: 구역 안 적이 받는 피해가 duration 초 동안 damageTaken 만큼 는다 */
  | { kind: 'mark'; radius: number; duration: number; damageTaken: number; /** 5.22 표적 분석 (볼코바): 구역 안 가장 큰 적 하나만 */ single?: boolean }
  /** 5.13 공포 (오연): delay 초 뒤 반지름(global 이면 지도 전체) 안의 적이 seconds 초 동안 공격을 멈추고 달아난다.
   *  보스·경로를 따라가는 적(열차·수송·추격 표적)은 달아나지 않고 bossSlow 초(없으면 seconds) 동안 느려진다. 시설은 받지 않는다.
   *  공포가 끝나면 FEAR_SHAKEN 초 동안 겁먹음(받는 피해 +). after: 맞은 적 모두(보스 포함) seconds + after.duration 초 동안 받는 피해 + */
  | { kind: 'fear'; radius: number; seconds: number; delay?: number; global?: boolean; bossSlow?: number;
      after?: { duration: number; damageTaken: number } }
  /** 5.13 마지막 배웅 (오연): 반지름 안 내 병력 가운데 체력이 below(비율) 아래인 것이 seconds 초 동안 피해를 받지 않는다 */
  | { kind: 'ward'; radius: number; seconds: number; below: number }
  /** 5.14 작살 꿰기 (테레스): 시작점에서 방향으로 length·폭 width 안의 첫 적에게 damage. 그 적을 시작점 앞으로 끌어오고 stun 초 묶는다 (보스·시설은 끌려오지 않는다) */
  | { kind: 'harpoon'; length: number; width: number; damage: number; stun: number }
  /** 5.14 땅울림 경보 (테레스): duration 초 동안 반지름 안 적이 slow 만큼 느려지고 숨지 못한다 (잠복·은신·땅속 보스가 드러난다) */
  | { kind: 'tremor'; radius: number; duration: number; slow: number }
  /** 5.14 뼈 산탄 (테레스): 시작점에서 방향으로 부채꼴(반지름 range, 좌우 arc 도) 안 적에게 damage, push 만큼 밀어냄 (보스·시설 제외) */
  | { kind: 'cone'; range: number; arc: number; damage: number; push?: number; /** 5.84 맞은 적이 이 초만큼 멈춘다 (보스·시설 제외) */ stun?: number }
  /** 5.84 붙어 서! (마르타): 마르타 곁(radius)의 내 병력이 duration 초 동안 보호막 shield 를 얻는다 */
  | { kind: 'brace'; radius: number; duration: number; shield: number }
  /** 5.84 업어 나르기 (마르타): radius 안 가장 크게 다친 내 병력 count 기를 마르타 곁으로 데려와 최대 체력의 heal 회복 */
  | { kind: 'rescue'; radius: number; count: number; heal: number }
  /** 5.84 비상등 (마르타): radius 안 적이 seconds 초 동안 마르타만 노린다 (보스 절반) */
  | { kind: 'lure'; radius: number; seconds: number }
  /** 5.15 무게 옮기기 (아우레아): 반지름 안 내 병력의 체력 비율을 고르게 나눈 뒤, 저마다 최대 체력의 bonus 만큼 더 되찾는다 */
  | { kind: 'equalize'; radius: number; bonus: number }
  /** 5.31 증거 제출 (카논): 반지름 안 적에게 증거를 stacks 겹 쌓는다 (최대 5겹, 8초) */
  | { kind: 'evidence'; radius: number; stacks: number }
  /** 5.32 크레셴도 (토니카): duration 초 동안 반지름 안 적이 박마다 받는 피해 +per 씩 쌓는다 (최대 +max) */
  | { kind: 'crescendo'; radius: number; duration: number; per: number; max: number }
  /** 5.32 쉼표 (토니카): 반지름 안 적이 seconds 초 동안 공격하지 못한다 (보스는 × bossMul) */
  | { kind: 'hush'; radius: number; seconds: number; bossMul: number }
  /** 5.32 돌림노래 (토니카): 다음에 쓰는 스킬이 delay 초 뒤 같은 곳에서 power 세기로 한 번 더 울린다 */
  | { kind: 'round'; delay: number; power: number }
  /** 5.33 담금질 (포르낙스): duration 초 동안 반지름 안 내 병력의 받는 피해 -reduce. 끝날 때 안의 적에게 damage */
  | { kind: 'quench'; radius: number; duration: number; reduce: number; damage: number }
  /** 5.114 장작 패기 (시구르): 앞 reach 안을 찍어 radius 안에 damage. 이미 언 적에게 split 배. 도끼가 꽂혀 있으면 꽂힌 자리에서 솟고 freeze 초 얼린다 */
  | { kind: 'chop'; reach: number; radius: number; damage: number; split: number; freeze: number }
  /** 5.114 나무 쓰러뜨리기 (시구르): length × width 의 언 나무가 delay 초 뒤 쓰러져 damage · stun, duration 초 남아 slow. drop 이면 누른 곳이 한가운데 (부관) */
  | { kind: 'treeFall'; length: number; width: number; damage: number; stun: number; delay: number; duration: number; slow: number; drop?: true }
  /** 5.114 나무꾼의 호통 (시구르): radius 안의 적이 sec 초 시구르를 노리고, 시구르는 duration 초 받는 피해 -guard · 바로 heal 회복 */
  | { kind: 'axeRoar'; radius: number; sec: number; duration: number; guard: number; heal: number }
  /** 5.113 맴돌기 (무영): 영웅 둘레 radius 의 적에게 duration 초 동안 초당 dps */
  | { kind: 'whirl'; duration: number; radius: number; dps: number }
  /** 5.113 탈 던지기 (무영): 지금 쓴 탈에 따라 damage · stun · 아군 heal(최대 체력 비율). face 'all' 이면 셋 다 (부관) */
  | { kind: 'maskToss'; radius: number; damage: number; stun: number; heal: number; face?: 'all' }
  /** 5.113 추임새 (무영): 탈 바꾸기가 바로 차고 신명 +spirit */
  | { kind: 'maskReady'; spirit: number }
  /** 5.112 올가미 (카야): 안의 적을 pull 만큼 가운데로 당겨 stun 초 묶는다 */
  | { kind: 'lasso'; radius: number; damage: number; pull: number; stun: number }
  /** 5.112 연막 구르기 (카야): 가까운 적 반대로 distance 구르고, 있던 자리 연막 안의 적은 사거리 -range. 정조준 충전 +charge */
  | { kind: 'smokeRoll'; distance: number; radius: number; duration: number; range: number; charge: number }
  /** 5.112 멀리서 한 발 (부관 카야): 구역의 가장 튼튼한 적 하나. 쓰러뜨리면 자재 */
  | { kind: 'longShot'; radius: number; damage: number; bossMul: number; alloy: number }
  /** 5.110 씨앗 소포 (누비): 떨어져 damage, 그 자리에 싹이 duration 초 (초당 dps, 느려짐 slow) */
  | { kind: 'podDrop'; radius: number; damage: number; duration: number; dps: number; slow: number }
  /** 5.110 순풍 (누비): 아군 이동 +speed · 공격 속도 +haste, 홀씨 떼는 두 배로 모은다 */
  | { kind: 'tailwind'; radius: number; speed: number; haste: number; duration: number }
  /** 5.110 재채기 가루 (누비): every 초마다 times 번, 그때마다 stun 초 멈춤과 damage */
  | { kind: 'sneeze'; radius: number; times: number; every: number; stun: number; damage: number }
  /** 5.109 고드름 (이바르): count 개가 차례로 떨어진다. 하나의 둘레는 radius 의 절반 */
  /** 5.190 타마르: 작살 count 개를 떨어뜨리고 맞은 적을 가운데로 pull 만큼 끈다 · 전기를 채우고 보호막 · 나아가는 회오리 */
  /** 5.191 이르마: delay 초 뒤 떨어지는 벼락 · 받는 피해를 줄이고 붙은 적을 지지는 방벽 · 피뢰침이 모은 번개를 터뜨리기 */
  | { kind: 'boltCall'; radius: number; damage: number; delay: number; stun: number }
  | { kind: 'boltWard'; radius: number; duration: number; guard: number; dps: number; reach: number }
  /** 5.193 도르: 자리 안 병력의 발 구르기 · 길게 솟는 이랑 · 쉬며 회복 */
  | { kind: 'stomp'; radius: number; reach: number; damage: number; per: number; slow: number; sec: number }
  | { kind: 'furrow'; length: number; half: number; damage: number; lift: number; slow: number; sec: number }
  /** 6.2 외침 · 고요 · 맞받아치기 (아나포라) */
  | { kind: 'shoutOut'; radius: number; damage: number; echo: number; delay: number }
  | { kind: 'stillness'; radius: number; sec: number; bossSlow: number }
  | { kind: 'giveBack'; radius: number; sec: number; share: number }
  /** 7.0 물벼락 · 얕은 여울 · 넘치는 잔 (플루비아) */
  | { kind: 'waterFall'; radius: number; damage: number; push: number }
  | { kind: 'shallows'; radius: number; sec: number; slow: number; heal: number }
  | { kind: 'brimming'; radius: number; sec: number; shield: number; speed: number }
  /** 6.4 받들어 창 · 근무 교대 · 거울 닦기 (바칸트) */
  | { kind: 'presentArms'; length: number; width: number; damage: number }
  | { kind: 'relief'; radius: number; cut: number; sec: number }
  | { kind: 'blindLight'; radius: number; sec: number; slow: number }
  /** 6.3 냉각수 · 비상 격벽 · 이름 부르기 (요람) */
  | { kind: 'coolant'; radius: number; damage: number; slow: number; sec: number }
  | { kind: 'hatch'; half: number; hp: number; sec: number }
  | { kind: 'callName'; count: number; heal: number }
  /** 6.1 밑줄 · 예외 조항 · 다시 읽기 (에딕트) */
  | { kind: 'underline'; pick: number; vuln: number; boss: number; sec: number }
  | { kind: 'exempt'; radius: number; sec: number; heal: number }
  | { kind: 'reread'; sec: number; mul: number }
  /** 5.194 탁본 · 주석 달기 · 옛 기록 펼치기 (칼릭스) */
  /** 5.195 모스: 둘레의 적이 sec 초 모스만 노리게 · 바위를 던지고 남은 바위가 guard 만큼 가려 주기 · 누른 곳의 아군을 모스 곁으로 */
  | { kind: 'comeHere'; radius: number; sec: number; guard: number }
  | { kind: 'boulder'; radius: number; damage: number; stun: number; sec: number; guard: number }
  | { kind: 'gatherUp'; radius: number; heal: number }
  | { kind: 'rubbing'; radius: number; damage: number; known: number; slow: number; sec: number }
  | { kind: 'notate'; pick: number; spread: number; vuln: number; boss: number; sec: number }
  | { kind: 'slabs'; radius: number; shield: number; haste: number; sec: number }
  | { kind: 'snack'; radius: number; heal: number; sec: number; shield: number }
  | { kind: 'rodBurst'; radius: number; base: number; per: number; stun: number }
  /** 5.192 라훈: 곧게 꿰뚫는 창(drop 이면 가장 가까운 병력에게서 누른 쪽으로) · reach 까지 순식간에 달려가고 길에 번개를 남기기 · 곁의 아군을 빠르게 하고 질주를 charge 만큼 채우기 */
  | { kind: 'javelin'; length: number; width: number; damage: number; slow: number; sec: number; drop?: true }
  | { kind: 'boltStep'; reach: number; width: number; damage: number; duration: number; dps: number; slow: number }
  | { kind: 'goodNews'; radius: number; speed: number; haste: number; duration: number; charge: number }
  | { kind: 'harpoonRain'; radius: number; damage: number; count: number; pull: number }
  | { kind: 'sailUp'; radius: number; shield: number; duration: number; haste: number }
  | { kind: 'twister'; radius: number; duration: number; dps: number; speed: number; slow: number; lift: number }
  | { kind: 'icicleFall'; radius: number; damage: number; count: number; freeze: number }
  /** 5.109 하얀 밤 (이바르): 안의 적은 사거리 -range, 공격 간격 +slow */
  | { kind: 'whiteNight'; radius: number; duration: number; range: number; slow: number }
  /** 5.109 뜨거운 찻주전자 (이바르): 최대 체력의 heal 회복, 느려짐·멈춤이 풀리고 공격 속도 +haste */
  | { kind: 'hotKettle'; radius: number; heal: number; haste: number; duration: number }
  /** 5.108 지팡이 내리치기 (비아토르) */
  | { kind: 'staffFall'; radius: number; damage: number; stun: number }
  /** 5.108 샘물 (비아토르): duration 동안 초당 최대 체력의 heal, 받는 피해 -guard */
  | { kind: 'spring'; radius: number; duration: number; heal: number; guard: number }
  /** 5.108 앞장서는 빛 (비아토르): 아군 이동 +speed, 공격 속도 +haste, 비아토르의 병력은 걸음 +steps */
  | { kind: 'leadLight'; radius: number; speed: number; haste: number; steps: number; duration: number }
  /** 5.107 구령 (하겐): 아군 이동 +move, 공격 속도 +haste */
  | { kind: 'drillOrder'; radius: number; move: number; haste: number; duration: number }
  /** 5.107 집중 사격 (하겐): damage + perRank × 싸우는 병사들의 계급 합 */
  | { kind: 'volleyFire'; radius: number; damage: number; perRank: number }
  /** 5.107 응급 처치 (하겐): 최대 체력의 heal, 진급한 병사는 두 배 */
  | { kind: 'fieldKit'; radius: number; heal: number }
  /** 5.106 짓누르기 (나디르): radius 에 damage, duration 초 동안 slow 만큼 느려진다. 뜬 적에게는 더 아프다 */
  | { kind: 'gravPress'; radius: number; damage: number; slow: number; duration: number }
  /** 5.106 한데 모으기 (나디르): duration 초 동안 가운데로 끌어당긴다 */
  | { kind: 'gravPull'; radius: number; damage: number; duration: number }
  /** 5.106 가벼운 몸 (나디르): 아군 이동 +move, 받는 피해 -guard */
  | { kind: 'gravLight'; radius: number; move: number; guard: number; duration: number }
  /** 5.105 한낮 (메리디아): radius 에 damage, 볕에 든 적은 inLight 배 */
  | { kind: 'noonFlare'; radius: number; damage: number; inLight: number }
  /** 5.105 태엽 감기 (메리디아): duration 초 동안 볕이 mul 배로 돈다 */
  | { kind: 'windDial'; mul: number; duration: number }
  /** 5.105 차양 (메리디아): 아군 회복 heal, duration 초 동안 받는 피해 -guard */
  | { kind: 'awning'; radius: number; heal: number; guard: number; duration: number }
  /** 5.104 속삭임 (레테): radius 에 damage, 곧바로 sleep 초 재운다 */
  | { kind: 'whisper'; radius: number; damage: number; sleep: number }
  /** 5.104 꿈 찢기 (레테): 잠든 적 모두에게 damage (깨지 않는다) */
  | { kind: 'tearDreams'; damage: number }
  /** 5.104 단잠 (레테): radius 안의 아군이 최대 체력의 heal + 잠든 적 하나마다 perDream(maxDreams 기까지) 만큼 회복 */
  | { kind: 'sweetRest'; radius: number; heal: number; perDream: number; maxDreams: number }
  /** 5.103 압력 돋우기 (벨켄): 튼 화구 모두의 압력 +amount */
  | { kind: 'ventStoke'; amount: number }
  /** 5.103 더운 김 (벨켄): 화구마다 radius 안의 아군이 최대 체력의 heal 만큼 회복, duration 초 동안 받는 피해 -guard */
  | { kind: 'warmSteam'; radius: number; heal: number; guard: number; duration: number }
  /** 5.102 별똥별 (라엘): delay 초 뒤 반지름 안 적에게 damage. 별자리 안에 떨어지면 × (1 + inStar) */
  | { kind: 'skyFall'; radius: number; damage: number; delay: number; inStar: number }
  /** 5.102 별빛 내리기 (라엘): 별자리 안(이어지지 않았으면 별마다 radius)의 아군이 최대 체력의 heal 만큼 회복, 적은 duration 초 동안 이동 -slow */
  | { kind: 'starShower'; radius: number; heal: number; slow: number; duration: number }
  /** 5.102 별자리 옮기기 (라엘): 떠 있는 별 모두가 모양 그대로 누른 곳으로, 별마다 extend 초 더 산다 */
  | { kind: 'starMove'; extend: number }
  /** 5.101 밑장 빼기 (리코): 겹치지 않는 패 count 장 */
  | { kind: 'cardSlip'; count: number }
  /** 5.101 주사위 폭탄 (리코): 주사위 dice 개가 delay 초 뒤 떨어져 저마다 반지름 안 적에게 눈 × perPip. 눈이 모두 같으면 × allSame. spread: 흩어지는 거리 */
  | { kind: 'diceThrow'; radius: number; dice: number; perPip: number; allSame: number; spread: number; delay: number }
  /** 5.101 판돈 걸기 (리코): 반지름 안 적이 duration 초 동안 받는 피해 +taken, 그동안 쓰러지면 자재 +alloy (중장갑 두 배, 보스 여덟 배) */
  | { kind: 'wager'; radius: number; duration: number; taken: number; alloy: number }
  /** 5.33 별똥 망치 (포르낙스): delay 초 뒤 반지름 안 적에게 damage. 이것으로 쓰러진 적은 별 조각을 곱절로 떨군다 */
  | { kind: 'starHammer'; radius: number; damage: number; delay: number }
  /** 5.33 불씨 나누기 (포르낙스): 누른 곳 곁(pick)의 벼린 병력 하나를 골라, 그 곁(radius)의 내 병력이 duration 초 동안 그 단계의 절반(내림)만큼 벼림 단계를 더 얻는다 */
  | { kind: 'forgeShare'; pick: number; radius: number; duration: number }
  /** 5.34 부분 전환 (야누): 반지름 안 내 병력만 그 자리에서 쌍둥이와 층을 바꾼다 (고유 장치 충전과 상관없음) */
  | { kind: 'layerSwap'; radius: number }
  /** 5.34 겹침 (야누): 반지름 안 내 병력의 숨은 쌍둥이가 duration 초 동안 맞지 않는 그림자로 함께 나와 damageMul 공격력으로 싸운다 (max 기까지) */
  | { kind: 'overlap'; radius: number; duration: number; max: number; damageMul: number }
  /** 5.34 피신 (야누): 반지름 안 체력 hpBelow 아래 내 병력이 duration 초 동안 사라져(맞지 않음) 초당 regen 회복한 뒤 그 자리로 돌아온다 */
  | { kind: 'refuge'; radius: number; hpBelow: number; duration: number; regen: number }
  /** 5.35 눈더미 쌓기 (그리다): duration 초 동안 반지름 안에 눈더미. 지나가는 내 눈덩이 반지름 +grow (더미마다 한 번), 안의 적 이동 속도 -slow */
  | { kind: 'snowDrift'; radius: number; duration: number; grow: number; slow: number }
  /** 5.35 눈사태 경보 (그리다): 다음 눈덩이가 count 개로 갈라져 부채꼴(±spread 도)로 굴러간다. 갈래마다 최대 반지름 maxRadius */
  | { kind: 'snowSplit'; count: number; spread: number; maxRadius: number }
  /** 5.35 급속 동결 (그리다): 지금 굴러가는 내 눈덩이가 모두 그 자리에서 터진다. 반지름 radius, 피해 damage × (크기/90), 말려 있던 적은 freeze 초 얼어붙는다 */
  | { kind: 'snowBurst'; radius: number; damage: number; freeze: number }
  /** 5.35 작은 눈사태 (그리다 부관): 누른 쪽으로 눈덩이 하나 (최대 반지름 maxRadius, 거리 reach, 말아 넣기 maxHeld 기까지) */
  | { kind: 'snowLaunch'; radius: number; maxRadius: number; reach: number; maxHeld: number }
  /** 5.38 독 껍질 (케흐트): 이 쪽의 지금 있는 허물이 모두 그 자리에서 터진다 (허물마다 독 가루) */
  | { kind: 'huskBurst' }
  /** 5.38 허물 벽 (케흐트): 누른 곳에 큰 허물 count 개(체력 hp, life 초)를 spacing 간격으로 일렬로 세운다 (가장 가까운 내 병력과 적 사이를 가로막게) */
  | { kind: 'huskWall'; count: number; hp: number; life: number; spacing: number; radius: number }
  /** 5.38 허물 벗기기 (케흐트 부관): 반지름 안 체력 hpBelow 아래 내 병력이 허물을 벗는다 (체력 healTo 까지, 허물이 남는다) */
  | { kind: 'shedArea'; radius: number; hpBelow: number; healTo: number }
  /** 5.37 빛 모으기 (세실리아): 내 거울판이 모두 delay 초 뒤 둘레(radius)의 적에게 damage */
  | { kind: 'mirrorFlare'; delay: number; radius: number; damage: number }
  /** 5.37 거울 닦기 (세실리아): 내 거울판의 금을 모두 지우고 남은 시간 +extend 초 */
  | { kind: 'mirrorPolish'; extend: number }
  /** 5.37 눈부심 (세실리아): 반지름 안 적의 공격 속도 -slow 를 duration 초 (보스는 절반) */
  | { kind: 'glare'; radius: number; duration: number; slow: number }
  /** 5.37 거울판 세우기 (세실리아 부관): 누른 곳에 거울판 하나를 duration 초 동안 세운다 */
  | { kind: 'mirrorPlace'; radius: number; duration: number }
  /** 5.36 거름 주기 (루엔): 누른 곳에서 pick 안의 가장 가까운 내 식물이 한 단계 자란다 (나무면 남은 시간 +extend 초) */
  | { kind: 'ruFertilize'; pick: number; extend: number }
  /** 5.36 덩굴 그물 (루엔): 반지름 안 적이 duration 초 동안 묶인다 (움직이지 못함, 보스 제외) */
  | { kind: 'ruSnare'; radius: number; duration: number }
  /** 5.36 옮겨 심기 (루엔): 가장 많이 자란 내 식물(같으면 누른 곳에서 가장 먼 것) 하나를 누른 곳으로 옮긴다 (단계·체력 그대로) */
  | { kind: 'ruTransplant'; radius: number }
  /** 5.36 씨앗 한 줌 (루엔 부관): 누른 곳에 싹 하나를 심는다 */
  | { kind: 'ruSeed'; radius: number }
  /** 5.15 공평한 판 (아우레아): 반지름 안 적의 보호막과 이로운 버프를 걷어 내고, duration 초 동안 보호막이 차지 않고 받는 피해 +damageTaken */
  | { kind: 'strip'; radius: number; duration: number; damageTaken: number; slow?: number }
  /** 5.15 정산 (아우레아): 천칭에서 더 찬 접시를 min 비율 이상이면 미리 비운다. 효과 = 찬 비율 × ratio */
  | { kind: 'settle'; ratio: number; min: number }
  /** 5.16 되돌리기 (미로): 반지름 안 적을 내 기지 → 그곳 방향(적이 온 쪽)으로 distance 만큼 옮기고 daze 초 어지럽힌다.
   *  보스·큰 적·경로를 따라가는 적은 옮기지 않고 slow 초 느려진다. 시설은 받지 않는다 */
  | { kind: 'sendBack'; radius: number; distance: number; daze: number; slow: number }
  /** 5.16 접힌 길 (미로): 시작점(반지름 radius)에 들어선 내 병력이 length 앞 끝점으로 건너간다. duration 초 동안 열린다 */
  | { kind: 'foldPath'; length: number; radius: number; duration: number }
  /** 5.16 어지럼 파동 (미로): 반지름 안 적이 seconds 초 어지러워 움직이지도 쏘지도 못한다 (보스는 0.4배) */
  | { kind: 'daze'; radius: number; seconds: number }
  /** 5.21 접힌 저편 (미로 궁극기): 반지름 안 적을 가까운 순으로 max 기까지 duration 초 동안 다른 차원으로 보낸다
   *  (전장에서 사라짐: 움직이지도 쏘지도 맞지도 않는다. 죽은 것으로 치지 않는다).
   *  돌아올 때 최대 체력의 hpLoss 만큼 잃고(그만큼 남지 않았으면 쓰러진다 = 내 처치) daze 초 어지럽다 (주인의 틈 덫 어지럼이 있으면 그것).
   *  주인의 출구가 놓여 있으면 출구로, 아니면 제자리로 (정해진 길을 따라가는 적은 늘 제자리로).
   *  보스·큰 적·열차·땅속 적·추격 표적은 보내지 못하고 bossSec 초 동안 bossSlow 만큼 느려지고 받는 피해 + bossTaken */
  | { kind: 'banish'; radius: number; duration: number; max: number; hpLoss: number; daze: number; bossSec: number; bossSlow: number; bossTaken: number }
  /** 5.21 포자 폭풍의 기억 (에반 궁극기): duration 초 동안 내 편이 쌓는 잠식이 mul 배, 잠식된 적이 쓰러지면 그 겹을 곁(passRadius)의 적에게 모두 옮긴다.
   *  끝날 때 지도 위 잠식된 적이 모두 터진다 (겹 × perStack 피해, 겹의 절반이 곁 spreadRadius 의 적에게 번짐) */
  | { kind: 'sporeStorm'; duration: number; mul: number; passRadius: number; perStack: number; spreadRadius: number }
  /** 5.22 군집 폭풍 (볼코바 궁극기): duration 초 동안 병력에 붙은 드론의 사격이 mul 배. interval 초마다 드론 bolts 발이
   *  내 병력 곁(reach)에 보이는 적들에게 흩어져 날아가 발마다 boltDamage 피해 */
  /** 5.23 거미줄 투척 (실라): 반지름 안 적이 seconds 초 동안 그 자리에 묶인다(움직이지 못함, 공격은 함). 보스는 0.4배 */
  | { kind: 'web'; radius: number; seconds: number }
  /** 5.23 신경 자극 (실라): 지금 신경 실로 이어진 내 병력의 공격 속도가 duration 초 동안 attackSpeed 만큼 빨라진다 */
  | { kind: 'nerveSpur'; duration: number; attackSpeed: number }
  /** 5.23 고치 감싸기 (실라): 체력 비율이 가장 낮은 내 병력 count 기에 최대 체력의 shield 만큼 보호막(duration 초) */
  | { kind: 'cocoonWrap'; count: number; shield: number; duration: number }
  /** 5.23 전 군체 동기화 (실라 궁극기): duration 초 동안 내 병력이 거리와 상관없이 모두 이어지고(실 감소 최대), 번개 그물이 mul 배 피해로 켜진다 */
  | { kind: 'hiveSync'; duration: number; mul: number }
  | { kind: 'droneStorm'; duration: number; mul: number; interval: number; bolts: number; boltDamage: number; reach: number }
  | { kind: 'buff'; modifiers: StatModifier[]; duration: number; radius?: number /* 생략 시 전역 */ }
  | { kind: 'heal'; amount: number; radius?: number; filter?: UnitFilter }
  | { kind: 'grantResource'; resource: Partial<ResourceCost> }
  /** 5.5 시전자 고유 장치 충전을 amount 만큼 채운다 (1 = 가득) */
  | { kind: 'mechCharge'; amount: number }
  /** 5.5 대이동 (오드라): delay 초 뒤 내 병력 모두(max 기까지)가 고른 곳에서 가장 가까운 굴 입구로 나온다 */
  | { kind: 'tunnelRecall'; delay: number; max: number }
  /** 공성 모드로 고정된 아군 중 사거리(×rangeMul) 안에 지점이 있는 유닛 모두가 그 지점에 한 발씩 쏜다 */
  | { kind: 'siegeVolley'; damageMul: number; splashRadius: number; rangeMul: number };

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
  | { type: 'point'; maxRange?: number; previewRadius: number; /** 놓을 자리나 찾는 거리를 보여 주는 원이라 레벨이 올라도 넓어지지 않는다 */ fixed?: true }
  | { type: 'line'; length: number; width: number; /** 부채꼴로 맞는 스킬: 한쪽 각도(도). 조준 표시도 부채꼴로 그린다 */ arc?: number }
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
  /** (4.43) 영웅형 사령관 유닛이 쓰는 순간 그 자리로 날아가 내려앉는다 (막힌 곳이면 가장 가까운 빈 곳) */
  heroLeap?: boolean;
  /** 4.45 사령관 유닛 몸에서 쏜다: 시작점이 사령관 자리, 방향은 사령관 → 누른 곳 (가슴 광선) */
  fromHero?: boolean;
  /** 5.195 영웅형 주력의 조준 스킬이지만 사령관에게서 먼 곳에도 쓸 수 있다 (불러들이기) */
  anywhere?: boolean;
}

/**
 * 4.48 궁극기: 사령관마다 하나. 게이지(시간 + 적 처치)가 가득 차면 쓴다. 사령관 12레벨에 열린다.
 * 효과는 스킬 효과를 그대로 묶어 쓰고, 보스에게는 피해가 절반·얼리기는 짧게 들어간다.
 */
export interface UltimateDef {
  name: string;
  description: string;
  targeting: SkillTargeting;
  effects: Effect[];
  fx?: FxCue;
  /** 영웅형: 사령관 유닛이 서 있는 자리에서 (살아 있어야 쓸 수 있다) */
  atHero?: boolean;
  /** 4.49 고유 장치 규칙을 크게 다시 쓰는 궁극기 (mechanics.ts 의 ultSpecial) */
  special?: UltSpecial;
}

/** 4.51 여러 틱에 걸쳐 도는 궁극기 */
export type UltRun =
  | { kind: 'carrierPass'; who: 'player' | 'allyAI'; from: Vec2; to: Vec2; start: number; until: number; dropped: number; count: number; unitId: Id; life: number; carrier: number | null }
  | { kind: 'skyStrike'; who: 'player' | 'allyAI'; uid: number; until: number; next: number; radius: number; interval: number; damage: number; splash: number }
  | { kind: 'rampage'; who: 'player' | 'allyAI'; uid: number; until: number; next: number; baseRadius: number; reach: number; interval: number; damage: number; push: number }
  | { kind: 'rift'; who: 'player' | 'allyAI'; pos: Vec2; r: number; until: number; dur: number; dir: number; throwDist: number; stun: number; damage: number; next: number; hit: Record<number, number> }
  | { kind: 'phaseStorm'; who: 'player' | 'allyAI'; uid: number; center: Vec2; until: number; next: number; radius: number; interval: number; damage: number; splash: number }
  | { kind: 'deadMarch'; who: 'player' | 'allyAI'; uids: number[]; until: number; burst: number }
  | { kind: 'genesis'; who: 'player' | 'allyAI'; uid: number; start: number; until: number; next: number; interval: number; pillars: number; radius: number; damage: number; heal: number;
      /** 그림 전용(결과에 쓰지 않음): 다음 내리치기에 맞을 적 uid — 바닥에 미리 룬 원을 그린다 */
      aim?: number[];
      /** 그림 전용: 방금 내리친 빛기둥 자리와 때 */
      shot?: { at: number; pts: Vec2[] } }
  | { kind: 'lastScales'; who: 'player' | 'allyAI'; start: number; until: number; stored: number; next: number; mul: number; reach: number; cap: number; bossMul: number }
  | { kind: 'meteorDive'; who: 'player' | 'allyAI'; uid: number; to: Vec2; land: number; next: number; radius: number; damage: number; freeze: number; push: number; guard?: HeroGuard }
  | { kind: 'firestorm'; who: 'player' | 'allyAI'; from: Vec2; dir: number; dist: number; /** 4.84 지금 자리·쫓는 적 */ pos: Vec2; targetUid: number | null; last: number; retarget: number; speed: number; seek: number; start: number; until: number; next: number; nextPool: number; radius: number; interval: number; damage: number; burn: number; poolEvery: number; poolRadius: number; poolDps: number; poolLife: number }
  | { kind: 'maelstrom'; who: 'player' | 'allyAI'; pos: Vec2; start: number; until: number; next: number; radius: number; interval: number; damage: number; pull: number; slow: number; burstRadius: number; burstDamage: number; throwDist: number; stun: number }
  /** 4.77 대맥동: 영웅이 anchor 에 서서 start~hit 동안 기를 모으고, hit 때 targetUid(없으면 at)에 일격 */
  | { kind: 'heartbeat'; who: 'player' | 'allyAI'; uid: number; targetUid: number | null; at: Vec2; anchor: Vec2; start: number; hit: number; next: number; beats: number;
      mul: number; damage: number; radius: number; splash: number; push: number; bossMul: number }
  /** 5.14 천 길 아래의 화살 (테레스): 영웅이 anchor 에 서서 dir 쪽을 겨누다가 fire 때 지도 끝까지 한 줄로 꿰뚫는다 */
  | { kind: 'abyssShot'; who: 'player' | 'allyAI'; uid: number; anchor: Vec2; dir: number; start: number; fire: number; next: number; width: number; damage: number; bossMul: number }
  /** 5.24 폭주 기관차 (로코): from 에서 to 로 start~until 동안 달리며 길 위(폭 width)의 적을 한 번씩 들이받고, 끝에서 터진다 */
  | { kind: 'runawayTrain'; who: 'player' | 'allyAI'; uid: number | null; from: Vec2; to: Vec2; start: number; until: number; width: number; ramDamage: number; push: number;
      blastRadius: number; blastDamage: number; bossMul: number; hit: number[]; next: number }
  /** 5.32 레퀴엠 (토니카): start~until 동안 박(beat 번호)마다 지도 위 적 모두에게 damage. 쓰러진 적은 음표가 되어 곁(noteRadius)의 내 병력에 보호막 */
  | { kind: 'requiem'; who: 'player' | 'allyAI'; start: number; until: number; beat: number; damage: number; bossMul: number; noteRadius: number; noteShield: number; shieldCap: number;
      /** 그림 전용: 음표가 된 자리와 때 · 마지막으로 울린 때 */
      notes: Array<{ x: number; y: number; at: number }>; lastAt: number }
  /** 5.114 천년목 (시구르): 세 번 찍어 dir 쪽으로 넘어뜨린다. n 0~2 찍기 · 4 닿음 · 그 뒤 줄기가 밑동부터 깨진다 */
  | { kind: 'greatTree'; who: 'player' | 'allyAI'; uid: number; x: number; y: number; dir: number; start: number; until: number; n: number; len: number; width: number; damage: number; freeze: number; shard: number }
  /** 5.113 탈놀이 한마당 (무영): 무대(reach) 안에 세 탈의 기운을 모두 주고 every 초마다 탈이 차례로 터진다 */
  | { kind: 'maskStage'; who: 'player' | 'allyAI'; uid: number; x: number; y: number; start: number; last: number; until: number; next: number; n: number; every: number; reach: number; power: number }
  /** 5.112 정오의 여섯 발 (카야): fire 때부터 gap 초마다 한 발씩 picks 를 쏜다 */
  | { kind: 'highNoon'; who: 'player' | 'allyAI'; uid: number; x: number; y: number; start: number; fire: number; until: number; next: number; n: number; shots: number; gap: number; reach: number; damage: number; missing: number; bossMul: number; slow: number; picks: number[] }
  /** 5.110 하늘 가득한 답장 (누비): 초당 dps 와 온 아군 회복 heal(최대 체력 비율), 끝나면 burst */
  | { kind: 'replySky'; who: 'player' | 'allyAI'; x: number; y: number; r: number; start: number; until: number; next: number; dps: number; heal: number; burst: number }
  /** 5.190 폭풍 전선 (타마르): (x,y) 에서 ang 쪽으로 gone 만큼 나아간 폭풍 벽 */
  /** 5.192 벼락이 되어 (라훈): (x,y) 둘레 radius 의 적 사이를 every 초마다 left 번 가로지른다 */
  | { kind: 'twelveCross'; who: 'player' | 'allyAI'; uid: number; x: number; y: number; start: number; until: number; next: number; every: number; left: number; radius: number; width: number; damage: number; stun: number; end: number; endRadius: number; hits: Record<number, number>; n: number }
  /** 5.191 하늘이 고른 자리 (이르마): every 초마다 가장 튼튼한 적에게 벼락 하나씩 left 번 */
  /** 5.193 성문이 걷는다 (도르): rise 초 동안 솟고, reach 만큼 걸으며 밀고, 끝에서 닫히며 slam */
  /** 5.195 모두의 앞에 (모스): until 까지 모든 아군의 피해를 uid 가 take 비율로 대신 받고(bank 에 모은다), 끝날 때 radius 안에 give 만큼 돌려준다 */
  | { kind: 'beforeAll'; who: 'player' | 'allyAI'; uid: number; x: number; y: number; start: number; until: number; take: number; give: number; min: number; radius: number; bank: number }
  | { kind: 'valleyChoir'; who: 'player' | 'allyAI'; x: number; y: number; start: number; until: number; next: number; gap: number; power: number; spread: number; heard: HeardSkill[] }
  | { kind: 'oneSea'; who: 'player' | 'allyAI'; uid: number; x: number; y: number; start: number; until: number; least: number; left: number; next: number; held: Array<{ defId: Id; n: number; order: UnitOrder }> }
  | { kind: 'guardReturn'; who: 'player' | 'allyAI'; x: number; y: number; start: number; until: number; radius: number; burst: number }
  | { kind: 'allRise'; who: 'player' | 'allyAI'; x: number; y: number; start: number; until: number; n: number; guests: number; guard: number; cut: number; stay: number; open: boolean }
  | { kind: 'lastLine'; who: 'player' | 'allyAI'; x: number; y: number; start: number; until: number; attack: number }
  | { kind: 'openBook'; who: 'player' | 'allyAI'; x: number; y: number; start: number; until: number; vuln: number; slow: number; repay: number; repayBoss: number; kinds: string[] }
  | { kind: 'gateWalk'; who: 'player' | 'allyAI'; x: number; y: number; ang: number; gone: number; reach: number; half: number; start: number; until: number; rise: number; speed: number; dps: number; slam: number; stun: number; blast: number; steps: number; shutAt?: number }
  | { kind: 'skyPick'; who: 'player' | 'allyAI'; start: number; until: number; next: number; every: number; left: number; damage: number; blast: number; stun: number; last: number[]; n: number }
  | { kind: 'stormFront'; who: 'player' | 'allyAI'; x: number; y: number; ang: number; gone: number; reach: number; half: number; start: number; until: number; speed: number; damage: number; push: number; stun: number; bolt: number; next: number; hit: number[]; n: number }
  /** 5.109 하늘이 내려앉는 밤 (이바르): 장막 여섯은 state.curtains 에 따로 있다 */
  | { kind: 'lowSky'; who: 'player' | 'allyAI'; x: number; y: number; r: number; start: number; until: number; next: number; dps: number; burst: number; freeze: number }
  /** 5.108 끝없는 행렬 (비아토르): (x,y) 에서 ang 쪽으로 length 만큼의 길 */
  | { kind: 'endlessParade'; who: 'player' | 'allyAI'; x: number; y: number; ang: number; length: number; start: number; until: number; next: number; dps: number; heal: number; hits: number }
  /** 5.107 전원 차렷 (하겐): 끝날 때까지 그림만 본다 */
  | { kind: 'rollCall'; who: 'player' | 'allyAI'; x: number; y: number; start: number; until: number }
  /** 5.106 세 번 뒤집히는 하늘 (나디르): rise 에 띄우고 next 에 떨어뜨리기를 falls 번 */
  | { kind: 'threeFalls'; who: 'player' | 'allyAI'; x: number; y: number; start: number; until: number; next: number; rise: number; every: number; n: number; falls: number; reach: number; damage: number; last: number; bossMul: number }
  /** 5.105 열두 번의 정오 (메리디아): every 초마다 한 시각씩 damage, 끝에 last */
  | { kind: 'twelveNoons'; who: 'player' | 'allyAI'; x: number; y: number; start: number; until: number; next: number; every: number; hour: number; reach: number; damage: number; last: number; bossMul: number }
  /** 5.104 아무도 깨지 않는 밤 (레테): until 까지 reach 안의 적이 잠들고, 끝나는 순간 dawn */
  | { kind: 'longNight'; who: 'player' | 'allyAI'; x: number; y: number; start: number; until: number; next: number; reach: number; echo: number; damage: number; dawn: number; bossMul: number }
  /** 5.103 깨어난 산 (벨켄): until 까지 (x, y) 의 화산이 interval 마다 reach 안의 적에게 용암덩이 하나 */
  | { kind: 'wokenPeak'; who: 'player' | 'allyAI'; x: number; y: number; start: number; until: number; next: number; last: number; interval: number; reach: number; radius: number; damage: number; bossMul: number; n: number;
      falling: Array<{ x: number; y: number; at: number; done: boolean }> }
  /** 5.102 북극성 (라엘): until 까지 지도 전체가 별자리 안(power 배), interval 마다 별 하나가 적이 몰린 곳에 */
  | { kind: 'poleStar'; who: 'player' | 'allyAI'; start: number; until: number; next: number; last: number; interval: number; radius: number; damage: number; bossMul: number; power: number;
      falling: Array<{ x: number; y: number; at: number; done: boolean }> }
  /** 5.101 올인 (리코): interval 마다 큰 주사위 하나를 적이 몰린 곳에 떨군다 (눈 × perPip, 보스 × bossMul) */
  | { kind: 'allIn'; who: 'player' | 'allyAI'; start: number; until: number; left: number; next: number; interval: number; radius: number; perPip: number; bossMul: number;
      falling: Array<{ x: number; y: number; n: number; at: number; done: boolean }> }
  /** 5.33 초신성 단조 (포르낙스): start~until 동안 내 병력 모두 벼림 단계 +tiers. 끝날 때 가장 높은 단계의 병력이 터져 radius 안 적에게 단계 × perTier (보스 × bossMul) */
  | { kind: 'supernova'; who: 'player' | 'allyAI'; start: number; until: number; tiers: number; radius: number; perTier: number; bossMul: number;
      /** 터진 자리·단계·때 (그림 전용) */ burst?: { x: number; y: number; tier: number; at: number; uid: number } }
  /** 5.34 두 세계의 행군 (야누): start~until 동안 숨은 쌍둥이가 진짜 병력으로 나와 싸우고(out: 나온 쌍둥이 uid), 내 병력 모두 공격력 +damage.
   *  끝나면 쌍둥이는 그때 체력 그대로 숨은 층으로 돌아간다 */
  /** 5.35 대눈사태 (그리다): start~until 동안 from 에서 dir 쪽으로 폭 width 의 눈 벽이 dist 만큼 쓸고 나간다. 닿은 적(hit) damage, 밀려나며 freeze 초 얼어붙음 */
  | { kind: 'avalancheWall'; who: 'player' | 'allyAI'; start: number; until: number; from: Vec2; dir: number; width: number; dist: number;
      damage: number; bossMul: number; freeze: number; push: number; hit: number[] }
  /** 5.38 대탈피 (케흐트): start~until 동안 이 쪽 허물의 독 가루 피해 × poisonMul. front = 허물이 쏟아진 곳 (그림용) */
  | { kind: 'greatShed'; who: 'player' | 'allyAI'; start: number; until: number; poisonMul: number; front: Vec2; dir: number }
  /** 5.37 만화경 (세실리아): start~until 동안 내 편 공격이 range 안의 다른 적에게 한 번 튀어 mul 피해 */
  | { kind: 'kaleidoscope'; who: 'player' | 'allyAI'; start: number; until: number; range: number; mul: number }
  /** 5.84 열하루째 (마르타) */
  | { kind: 'eleventh'; who: 'player' | 'allyAI'; uid: number; start: number; until: number; next: number; radius: number; damage: number; perAlly: number; maxAllies: number; bossMul: number; saved: number[] }
  | { kind: 'twoWorlds'; who: 'player' | 'allyAI'; start: number; until: number; damage: number; max: number;
      /** 나온 쌍둥이 uid · 그 짝 uid · 짝의 병종 · 짝의 최대 체력 */ out: Array<{ t: number; p: number; pDef: Id; pMax: number }>; ended?: boolean }
  /** 5.36 한철 (루엔): start~until 동안 지도 전체 꽃가루 폭풍. 적 이동 -slow, 받는 피해 +taken, 내 병력 초당 최대 체력 heal 회복 */
  | { kind: 'fullSeason'; who: 'player' | 'allyAI'; start: number; until: number; slow: number; taken: number; heal: number };

/** 4.49 궁극기 전용 동작. 사령관 자신의 고유 장치 규칙(변이·장악·분신·일식·얼음판·둥지)을 빌려 쓴다 */
export type UltSpecial =
  /** 구역 안의 생체 병력 모두 변이 (생체량 없이) */
  | { kind: 'mutate'; radius: number;
      /** 5.4 지도 전체의 생체 병력 (radius 는 무시) */ global?: boolean;
      /** 5.4 고치 없이 곧바로 변이 (변태 시간 동안 멈추지 않는다) */ instant?: boolean;
      /** 5.4 이미 변이한 병력: 체력을 모두 채우고 이 강화를 받는다 */ surge?: { duration: number; modifiers: StatModifier[] } }
  /** 구역 안 적을 maxUnits 기까지 빼앗는다 (hpCap 이하, 보스·건물 제외) */
  | { kind: 'takeover'; radius: number; maxUnits: number; hpCap: number; duration: number }
  /** 지도 위 내 병력마다 분신 하나 (최대 maxClones) */
  | { kind: 'echoAll'; maxClones: number; duration: number; /** 4.51.1 궁극기 분신만 공격력 × (1 + attackBonus). 배율은 곱해지므로 분신 -40% 를 되돌리려면 0.667 */ attackBonus?: number }
  /** 지도 전체 일식 */
  | { kind: 'eclipse'; duration: number }
  /** 지도 전체 얼음판 */
  | { kind: 'hunt'; duration: number }
  /** 고른 곳에 점막이 다 퍼진 큰 둥지 (life 초 뒤 시듦, 둥지 수 상한에 들지 않음) */
  | { kind: 'nest'; life: number }
  /** 4.51 모함 통과: 조준한 선을 따라 duration 초 동안 날며 count 기를 고르게 떨군다 (병력은 life 초 뒤 사라짐) */
  | { kind: 'carrierPass'; carrierId: Id; unitId: Id; count: number; duration: number; life: number }
  /** 4.51 비행 포격(영웅형): 사령관이 떠올라 duration 초 동안 맞지 않고, interval 마다 반지름 안의 적 하나를 쏜다 */
  | { kind: 'skyStrike'; duration: number; radius: number; interval: number; damage: number; splash: number }
  /** 4.51 거신 폭주(영웅형): duration 초 동안 grow 배로 커지고, interval 마다 닿은 적을 밟아 밀쳐 낸다 */
  | { kind: 'rampage'; duration: number; grow: number; reach: number; interval: number; damage: number; push: number }
  /** 4.55 위상 폭풍(영웅형): duration 초 동안 맞지 않고, interval 마다 반지름 안의 적에게 건너가 벤다 */
  | { kind: 'phaseStorm'; duration: number; radius: number; interval: number; damage: number; splash: number }
  /** 4.70 유성락 (케일): rise 초 동안 하늘로 뛰어올랐다가 고른 곳에 내려꽂힌다 (영웅이 살아 있어야 함) */
  | { kind: 'meteorDive'; rise: number; radius: number; damage: number; freeze: number; push: number; /** 4.81 내려앉은 뒤 보호 */ guard?: HeroGuard }
  /** 4.75 불기둥 (이그나): 고른 자리에서 솟아 duration 초 동안 걸어가는 불 회오리. 4.84: 둘레 seek 안의 가장 센 적(최대 체력)을 초당 speed 로 쫓는다. interval 마다 반지름 안 적에게 피해 + 화상 burn 겹.
   *  poolEvery 초마다 지나간 자리에 불바다(반지름 poolRadius, 초당 poolDps, poolLife 초)를 남긴다. 보스는 피해 절반 */
  | { kind: 'firestorm'; radius: number; speed: number; seek: number; duration: number; interval: number; damage: number; burn: number; poolEvery: number; poolRadius: number; poolDps: number; poolLife: number }
  /** 4.74 격류 (마렌): 고른 곳에 duration 초 동안 소용돌이. interval 마다 안의 적에게 피해·가운데로 끌어당김(초당 pull)·느리게.
   *  끝날 때 가운데 burstRadius 에 물기둥: burstDamage, 바깥으로 throwDist 튕겨 stun 초 묶음. 보스·건물은 피해만 */
  | { kind: 'maelstrom'; radius: number; duration: number; interval: number; damage: number; pull: number; slow: number; burstRadius: number; burstDamage: number; throwDist: number; stun: number }
  /** 4.56 망자의 행진(영웅형): 최근 window 초 안에 쓰러진 내 병력(강한 것부터 max 기)이 사령관 곁에 duration 초 동안 맞지 않는 망령으로 돌아온다.
   *  끝날 때 저마다 최대 체력 × burst 만큼 잔향 파동을 터뜨린다 */
  | { kind: 'deadMarch'; window: number; duration: number; max: number; burst: number }
  /** 5.6 지반 붕락 (오드라, 5.5 대굴착): 고른 곳에 큰 굴 입구가 life 초 동안 열린다 (입구 수 상한에 들지 않음).
   *  지도 위 내 병력 pull 기까지(가까운 것부터) 땅속으로 그 굴로 모인다 */
  | { kind: 'greatBurrow'; life: number; pull: number }
  /** 5.6 혈흔 추적 (크쉬르): 고른 곳 둘레(radius) 적에게 duration 초 표식. 표식 붙은 적은 slow 만큼 느려지고 숨지 못한다.
   *  크쉬르 병력은 표식 붙은 적에게 이동 + haste, 피해 + damage. 표식 붙은 적을 잡으면 곧바로 다시 땅속에 숨는다 */
  | { kind: 'bloodTrail'; radius: number; duration: number; slow: number; haste: number; damage: number }
  /** 5.5 심연의 손아귀 (우르샤): 고른 곳 둘레(radius)에 심연 촉수 count 개가 life 초 동안 솟아, 저마다 곁의 큰 적을 묶는다 */
  | { kind: 'tentacles'; count: number; radius: number; life: number }
  /** 4.52 고철 거인: 지도 위 잔해를 모두 끌어모아 unitId 거인 1기를 세운다. 잔해 하나마다 체력·공격력·크기가 커진다 (maxWrecks 까지) */
  | { kind: 'scrapGiant'; unitId: Id; life: number; maxWrecks: number; hpPer: number; dmgPer: number; sizePer: number }
  /** 4.52 공간 접기: duration 초 동안 열린 틈. 들어온 적은 throwDist 만큼 엉뚱한 곳(내 기지 반대쪽)으로 튕겨 나가 stun 초 묶이고 피해. 보스·건물은 피해만 */
  | { kind: 'rift'; radius: number; duration: number; throwDist: number; stun: number; damage: number }
  /** 4.50 지도 위 공성 가능한 내 병력 모두 공성 모드로 (이미 선 것은 그대로) */
  | { kind: 'siegeAll' }
  /** 4.50 이번 판에 쓰러진 가장 강한 적 count 기가 고른 곳에서 망령으로 일어난다 (망령 규칙) */
  | { kind: 'procession'; count: number; duration: number }
  /** 4.50 시간 정지: 반지름 안 적이 seconds 초 멈추고(보스 0.4배), 그동안 받은 피해는 풀릴 때 한꺼번에 */
  | { kind: 'stasis'; radius: number; seconds: number; bossSeconds?: number }
  /** 4.77 대맥동 (자르칸, 영웅형): 영웅 곁(pickRadius)의 가장 강한 적을 노려 charge 초 기를 모은다(받는 피해 × (1 - guard), 밀림·기절 면역).
   *  그다음 일격: 노린 적 damage, 둘레(radius) 적 splash(가장자리로 갈수록 절반까지)·바깥으로 push 밀어냄.
   *  투지 1당 피해 × (1 + furyBonus), 쓰면 투지 0. 보스에게는 bossMul 배 */
  /** 5.8 제네시스 (엑스마키나): 영웅이 떠올라 후광을 펼치고, 전장 곳곳의 적에게 빛기둥을 내린다. 끝나면 아군 회복·부활의 빛 되살림 */
  | { kind: 'genesis'; duration: number; interval: number; pillars: number; radius: number; damage: number; heal: number }
  | { kind: 'heartbeat'; charge: number; guard: number; pickRadius: number; damage: number; radius: number; splash: number; push: number; furyBonus: number; bossMul: number }
  /** 5.14 천 길 아래의 화살 (테레스, 영웅형): aim 초 동안 제자리에서 겨눈다(조준선이 보인다). 그다음 영웅 → 누른 곳 방향으로 지도 끝까지
   *  폭 width 의 한 줄 위 적 모두에게 damage (보스는 bossMul 배) */
  | { kind: 'abyssShot'; aim: number; width: number; damage: number; bossMul: number }
  /** 5.15 최후의 저울 (아우레아): duration 초 동안 내 병력이 받은 피해를 모았다가(그대로 맞는다), 끝날 때 mul 배를 내 병력 곁(reach)의 적에게 나눠 준다.
   *  모으는 양은 cap 까지, 보스는 bossMul 배 */
  | { kind: 'lastScales'; duration: number; mul: number; reach: number; cap: number; bossMul: number }
  /** 5.24 폭주 기관차 (로코): 조준한 선(길이 = targeting.length)을 기관차(unitId)가 duration 초 동안 내달린다.
   *  길 위(폭 width)의 적은 한 번씩 ramDamage 피해를 받고 옆으로 push 만큼 튕겨 나간다(보스·시설 제외). 끝에서 터져 반지름 blastRadius 에 blastDamage. 보스는 bossMul 배 */
  | { kind: 'runawayTrain'; unitId: Id; duration: number; width: number; ramDamage: number; push: number; blastRadius: number; blastDamage: number; bossMul: number }
  /** 5.31 판결문 낭독 (카논): 고른 곳 반지름 radius 안 적 모두에게 duration 초 판결을 기입한다(받는 피해 +vuln).
   *  끝날 때 최대 체력의 pct(보스 bossPct)를 잃고, 보스·정예가 아닌 적 가운데 체력이 execute 비율 아래로 남은 것은 곧바로 쓰러진다 */
  | { kind: 'verdictReading'; radius: number; duration: number; vuln: number; pct: number; bossPct: number; execute: number }
  /** 5.32 레퀴엠 (토니카): duration 초 동안 모든 박이 강박. 박마다 지도 위 적 모두에게 damage (보스 bossMul 배).
   *  그동안 쓰러진 적은 음표가 되어 곁(noteRadius)의 내 병력에 보호막 noteShield (병력마다 shieldCap 까지) */
  | { kind: 'requiem'; duration: number; damage: number; bossMul: number; noteRadius: number; noteShield: number; shieldCap: number }
  /** 5.114 천년목 (시구르): length × width 에 damage 와 freeze 초, 이어 줄기가 깨지며 토막마다 shard */
  | { kind: 'greatTree'; length: number; width: number; damage: number; freeze: number; shard: number }
  /** 5.113 탈놀이 한마당 (무영): duration 초 동안 reach 안에 세 기운을 모두, every 초마다 붉은 탈·검은 탈·흰 탈이 차례로 power 배로 터진다 */
  | { kind: 'maskStage'; duration: number; reach: number; every: number; power: number }
  /** 5.112 정오의 여섯 발 (카야): rise 초 뒤 reach 안의 가장 튼튼한 적부터 gap 초마다 한 발씩 shots 발 (damage + 잃은 체력 × missing) */
  | { kind: 'highNoon'; shots: number; rise: number; gap: number; reach: number; damage: number; missing: number; bossMul: number; slow: number }
  /** 5.110 하늘 가득한 답장 (누비): 안의 적 초당 dps, 전장의 아군 초당 최대 체력의 heal 회복, 끝나면 burst + 꽃가루 가득 */
  | { kind: 'replySky'; radius: number; duration: number; dps: number; heal: number; burst: number }
  /** 5.109 하늘이 내려앉는 밤 (이바르): 반지름 radius 를 장막 여섯이 둘러싼다. 안의 적 초당 dps, 끝나면 burst + freeze 초 얼림. boost·guard 는 장막의 세기 */
  | { kind: 'twelveCross'; count: number; every: number; radius: number; width: number; damage: number; stun: number; end: number; endRadius: number }
  /** 5.194 천 년의 기록 (칼릭스): duration 초 동안 익힌 종류 모두 받는 피해 +vuln, 끝날 때 그동안 받은 피해의 repay 만큼 한 번 더 */
  | { kind: 'beforeAll'; duration: number; heal: number; take: number; give: number; min: number; radius: number }
  /** 6.2 골짜기의 합창 (아나포라): 들은 서로 다른 스킬 count 개가 누른 곳 둘레(spread)에서 gap 초마다 세기 power 로 */
  | { kind: 'valleyChoir'; count: number; gap: number; power: number; spread: number }
  /** 7.0 하나의 바다 (플루비아): sec 초 동안 반경 radius 의 내 병력이 모두 녹아 거대한 물의 몸 하나가 된다. 공격은 모두 더한 것의 attack 배. 끝나면 남은 체력(적어도 least)을 나눠 갖고 돌아온다 */
  | { kind: 'oneSea'; sec: number; radius: number; attack: number; least: number }
  /** 6.4 돌아온 의장대 (바칸트): sec 초 동안 내 병력이 최대 체력의 shield 만큼 빛의 갑옷을 두르고 speed 만큼 빨라진다. 끝날 때 남은 갑옷의 burst 만큼이 곁(radius)의 적에게 피해가 된다 */
  | { kind: 'guardReturn'; sec: number; shield: number; speed: number; burst: number; radius: number }
  /** 6.3 전원 기상 (요람): 침대를 count 개까지 경비기로 채워 모두 깨운다. guard 초 동안 덜 맞고(cut), 채운 경비기는 stay 초 뒤 돌아간다 */
  | { kind: 'allRise'; count: number; guard: number; cut: number; stay: number }
  /** 6.1 마지막 줄을 지운다 (에딕트): duration 초 동안 「어떻게」 셋이 모두 걸리고 쌓인 공격력이 최대가 된다 */
  | { kind: 'lastLine'; duration: number; attack: number; heal: number }
  | { kind: 'openBook'; duration: number; vuln: number; slow: number; repay: number; repayBoss: number }
  | { kind: 'gateWalk'; reach: number; width: number; rise: number; speed: number; dps: number; slam: number; stun: number; blast: number; shut: number }
  | { kind: 'skyPick'; count: number; every: number; damage: number; blast: number; stun: number }
  | { kind: 'stormFront'; reach: number; width: number; speed: number; damage: number; push: number; stun: number; bolt: number }
  | { kind: 'lowSky'; radius: number; duration: number; dps: number; burst: number; freeze: number; boost: number; guard: number }
  /** 5.108 끝없는 행렬 (비아토르) */
  | { kind: 'endlessParade'; length: number; duration: number; dps: number; heal: number }
  /** 5.107 전원 차렷 (하겐) */
  | { kind: 'rollCall'; duration: number; heal: number; attack: number; haste: number; guard: number }
  /** 5.106 세 번 뒤집히는 하늘 (나디르) */
  | { kind: 'threeFalls'; falls: number; every: number; reach: number; damage: number; last: number; bossMul: number }
  /** 5.105 열두 번의 정오 (메리디아) */
  | { kind: 'twelveNoons'; every: number; reach: number; damage: number; last: number; bossMul: number }
  /** 5.104 아무도 깨지 않는 밤 (레테) */
  | { kind: 'longNight'; duration: number; reach: number; echo: number; damage: number; dawn: number; bossMul: number }
  /** 5.103 깨어난 산 (벨켄) */
  | { kind: 'wokenPeak'; duration: number; interval: number; reach: number; radius: number; damage: number; bossMul: number }
  /** 5.102 북극성 (라엘) */
  | { kind: 'poleStar'; duration: number; power: number; interval: number; radius: number; damage: number; bossMul: number }
  /** 5.101 올인 (리코): 여섯 패를 모두 여섯 장 세기로 duration 초 펴고, 주사위 dice 개가 interval 마다 떨어진다 */
  | { kind: 'allIn'; duration: number; dice: number; interval: number; radius: number; perPip: number; bossMul: number }
  /** 5.33 초신성 단조 (포르낙스): duration 초 동안 내 병력 모두 벼림 단계 +tiers (강화만, 태양핵 부활은 빼고).
   *  끝날 때 가장 높은 단계의 병력이 터져 radius 안 적에게 단계 × perTier (보스 × bossMul). 터진 병력은 살아남는다 */
  | { kind: 'supernova'; duration: number; tiers: number; radius: number; perTier: number; bossMul: number }
  /** 5.34 두 세계의 행군 (야누): duration 초 동안 숨은 쌍둥이(최대 max 기)가 진짜 병력으로 나와 싸운다(맞는다). 내 병력 모두 공격력 +damage.
   *  끝나면 쌍둥이는 그때 체력 그대로 숨은 층으로 돌아간다 (쓰러진 쪽은 쓰러진 대로) */
  | { kind: 'twoWorlds'; duration: number; damage: number; max: number }
  /** 5.35 대눈사태 (그리다): 아군 뒤쪽에서 폭 width 의 눈 벽이 누른 쪽으로 duration 초 동안 dist 만큼 쓸고 나간다.
   *  닿은 적 damage (보스 bossMul 배), 밀려나며(push) freeze 초 얼어붙음 (보스는 냉기만). 끝나면 눈사태 충전이 가득 찬다 */
  | { kind: 'avalancheWall'; duration: number; width: number; dist: number; damage: number; bossMul: number; freeze: number; push: number }
  /** 5.38 대탈피 (케흐트): 내 병력 모두가 체력과 상관없이 허물을 벗고 최대 체력의 heal 만큼 회복한다(최대치는 넘지 않음).
   *  전선(아군 무리 앞)에 허물 husks 개(체력 huskHp, life 초, 상한 무시)가 쏟아지고, poisonFor 초 동안 허물 독 가루 피해 × poisonMul */
  | { kind: 'greatShed'; heal: number; husks: number; huskHp: number; life: number; poisonMul: number; poisonFor: number }
  /** 5.37 만화경 (세실리아): duration 초 동안 내 편(플레이어 쪽) 모든 공격이 range 안의 다른 적 하나에게 한 번 튀어 mul 피해. 시작할 때 내 거울판의 금이 모두 지워진다 */
  | { kind: 'kaleidoscope'; duration: number; range: number; mul: number }
  /** 5.84 열하루째 (마르타): duration 초 동안 마르타 곁(radius)의 내 편은 체력이 1 아래로 내려가지 않는다.
   *  끝날 때 충격파: damage + 버틴 아군 수(maxAllies 까지) × perAlly, 보스 × bossMul */
  | { kind: 'eleventh'; duration: number; radius: number; damage: number; perAlly: number; maxAllies: number; bossMul: number }
  /** 5.36 한철 (루엔): 모든 내 식물이 곧바로 나무가 되고 나무 시간이 treeTime 초로 새로 찬다. duration 초 동안 지도 전체 꽃가루 폭풍
   *  (적 이동 속도 -slow, 받는 피해 +taken, 내 병력 초당 최대 체력 heal 회복) */
  | { kind: 'fullSeason'; duration: number; treeTime: number; slow: number; taken: number; heal: number };

/** (1.4) 교리 = 해금 레벨이 붙은 패시브 */
export interface DoctrineDef extends PassiveDef { unlockLevel: number }

/**
 * (4.28) 영웅형 사령관: 사령관 본인이 전장에 강한 유닛으로 나온다.
 * - 전투 시작 때 기지 앞에 나오고, 쓰러지면 respawnSec 뒤(레벨마다 조금 짧아짐) 기지에서 다시 나온다.
 * - 주력 스킬(부관 스킬 제외, 전역 스킬 제외)은 사령관 유닛에서 castRange 안에만 쓸 수 있다.
 * - 전투 중 단계: 사령관 유닛이 직접 잡은 적 수가 rankKills 의 값을 넘을 때마다 한 단계, 단계마다 perRank 를 한 번 더.
 */
export interface HeroDef {
  /** 버튼·안내에서 부르는 짧은 이름 (기본 '거신') */
  callName?: string;
  /** 쓰러졌을 때 버튼에 이름 뒤로 붙는 말 (없으면 '쓰러짐'). 브란 거신처럼 기계면 '수리 중' */
  downWord?: string;
  /** 사령관 유닛 정의 (생산 목록에는 나오지 않는다. 레지스트리가 unitById 에 넣는다) */
  unit: UnitDef;
  respawnSec: number;
  castRange: number;
  rankKills: number[];
  perRank: StatModifier[];
  /**
   * 4.54 대사: 보스를 처음 마주칠 때(보스 유닛 id 별, 없으면 default) · 외형 단계가 오를 때(1·2·3단계 순서).
   * 화면 위쪽 무전 자리에 초상화와 함께 뜬다.
   */
  lines?: { boss: { default: string; [bossId: string]: string }; tier?: [string, string, string] };
  /**
   * 4.55 진화: 외형 단계(heroTier)가 atTier 에 이르면 능력이 바뀐다. modifiers 는 그 단계부터 줄곧 붙고,
   * clones 는 every 초마다 사령관 곁에 분신 count 기를 불러낸다(life 초 뒤 사라짐).
   */
  evolve?: Array<{ atTier: 2 | 3; name: string; description: string; modifiers?: StatModifier[]; clones?: { unitId: Id; every: number; count: number; life: number } }>;
}

/** 4.81 적 한가운데로 뛰어든 사령관을 잠깐 지켜 준다: sec 초 동안 받는 피해 -reduce */
export interface HeroGuard { sec: number; reduce: number }

/** (4.28) 영웅 유닛 상태 (주력 'player' · AI 아군 'allyAI' 따로) */
export interface HeroState {
  uid: number | null;
  /** 이 시각에 다시 나온다 (null = 살아 있음) */
  respawnAt: number | null;
  /** 사령관 레벨 (부활 대기 계산용) */
  level: number;
  xp: number;
  rank: number;
  deaths: number;
  /** 4.54 이미 마주쳐 대사를 한 보스 uid */
  met?: number[];
  /** 철수 목표로 전장을 빠져나갔다 (다시 나오지 않는다) */
  evacuated?: boolean;
  /** 4.55 다음 분신을 부를 시각 */
  cloneAt?: number;
  /** 4.56 카론: 거둔 넋 수 (클수록 몸이 커지고 세진다) */
  souls?: number;
  /** 카론 「꺼지지 않는 넋」 교리: 다시 버틸 수 있는 시각 */
  chaUndyingAt?: number;
  /** 카론 「꺼지지 않는 넋」 교리: 넋 보호를 다시 걸 때 */
  chaGuardAt?: number;
  /** 4.82 귀환을 다시 쓸 수 있는 시각 */
  recallAt?: number;
  /** 4.84 귀환 집중이 끝나는 시각 (그때 기지로 돌아간다). 움직이라고 명령하면 취소 */
  recallUntil?: number;
}

export interface PassiveDef {
  id: Id;
  name: string;
  description: string;
  modifiers: StatModifier[];
  /** 조건부 주변 효과 (예: 진형을 지키는 아군 곁의 중장갑 강화) */
  auras?: AuraDef[];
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
  /** (1.4) 교리: 기본 패시브 대신 골라 끼우는 패시브. 레벨이 되면 풀린다 */
  doctrines?: DoctrineDef[];
  /** 이 사령관이 생산하는 병종 (사령관 파일 안에 함께 정의) */
  units: UnitDef[];
  /** 미션 시작 시 기지 앞에 배치되는 병력 (해금 레벨과 무관하게 지급) */
  startingSquad: Array<{ unitId: Id; count: number }>;
  /** 선택 화면 정렬 순서 (파일 이름 순서에 의존하지 않기 위함) */
  order: number;
  /** 상단 패널 메인 스킬 (v1.0 은 3개) */
  skills: SkillDef[];
  /** 부관으로 편성될 때의 프로필 */
  deputy: DeputyProfile;
  levels: CommanderLevelDef[];
  /** 주력일 때만 쓰는 고유 조작 장치 (하단 독에 전용 버튼이 생긴다) */
  mechanic?: CommanderMechanic;
  /** (4.28) 영웅형: 사령관 본인이 전장에 유닛으로 나온다 (hero.ts) */
  hero?: HeroDef;
  /** 5.34 야누: 생산 목록에 나오지 않는 쌍둥이 병종 (숨은 몸). 병종 색인·필터에만 들어간다 */
  twinUnits?: UnitDef[];
  /** 기원 (생략 시 '강철') */
  origin?: Origin;
  /** 4.48 궁극기 */
  ultimate?: UltimateDef;
  /** 이 사령관이 주력일 때만 살 수 있는 전투 업그레이드. commanderId 는 레지스트리가 채운다 */
  battleUpgrades?: Array<Omit<BattleUpgradeDef, 'commanderId'>>;
}

/**
 * 사령관 고유 조작 장치. 사령관마다 하나, 주력일 때만 쓴다.
 * - dropBeacon : 강하 지점을 지도에 찍어 두면 dropPod 병종이 기지 대신 그곳에 떨어진다 (착지 충격 피해)
 * - siegeMode  : 선택한 유닛 중 siege 정의가 있는 병종을 고정 포대로 전개/해제
 * - titanCannon: 거대 병기(unitId)가 살아 있는 동안 주포가 충전되고, 다 차면 그 병기 사거리 안 아무 곳이나 포격
 * - biomass    : 아군 생체 유닛 근처(gainRadius)에서 적이 죽으면 생체량이 쌓이고(적 최대 체력 ÷ capacity),
 *                가득 차면 지정 구역(radius) 안 생체 유닛이 변이한다 (체력 회복 + 이 전투 동안 modifiers, 한 유닛당 한 번)
 */
export type CommanderMechanic = { name: string; description: string } & (
  | { type: 'dropBeacon'; maxDistance: number; dropDelay: number; impactDamage: number; impactRadius: number }
  | { type: 'siegeMode' }
  | { type: 'titanCannon'; unitId: Id; chargeTime: number; range: number; damage: number; radius: number; flightTime: number }
  | { type: 'biomass'; gainRadius: number; capacity: number; radius: number; modifiers: StatModifier[] }
  /** 위상 관문 (3.5): 관문 두 개를 세우면 내 지상 병력이 그 사이를 순식간에 오간다 */
  | { type: 'phaseGate'; radius: number; recharge: number; maxDistance: number; cooldown: number;
      /** 건너온 병력에 잠깐 붙는 버프 */ exitBuff?: { duration: number; modifiers: StatModifier[] } }
  /** 잔향 분신 (3.8): 구역 안 내 병력의 반투명 분신을 잠시 불러낸다 */
  | { type: 'echoClone'; radius: number; recharge: number; maxClones: number; duration: number; modifiers: StatModifier[] }
  /** 집광 렌즈 (3.7): 궤도 거울이 비추는 원. 안의 내 병력이 강해지고, 충전이 차면 옮길 수 있다 */
  | { type: 'solarLens'; radius: number; recharge: number; maxDistance: number; modifiers: StatModifier[] }
  /** 재조립 (3.6): 쓰러진 내 병력이 잔해로 남고, 충전이 차면 구역 안 잔해를 다시 세운다 */
  | { type: 'reassemble'; radius: number; recharge: number; maxUnits: number; hpFraction: number; wreckLife: number }
  /** 산란 둥지 (3.32): 아군 곁에 살아 있는 둥지를 심는다. 둥지는 새끼를 낳고, 둘레 점막 위의 내 병력은 빨라지고 회복한다.
   *  3.36.3: 점막은 creepStart 에서 시작해 creepGrow 초 동안 creepRadius(최대)까지 넓어진다 */
  | { type: 'spawnNest'; nestId: Id; broodId: Id; recharge: number; maxNests: number; maxDistance: number;
      creepRadius: number; creepStart: number; creepGrow: number; spawnEvery: number; broodPerNest: number; modifiers: StatModifier[] }
  /** 되감기 지대 (3.33): 구역 안 내 병력의 체력·위치를 seconds 초 전으로 되돌리고, 그사이 쓰러진 병력을 maxRevive 기까지 되살린다 */
  | { type: 'rewind'; radius: number; recharge: number; seconds: number; maxRevive: number }
  /** 일식 (3.34): 아군 곁에 어둠의 원을 duration 초 드리운다. 안의 적은 enemyModifiers, 안의 내 병력은 숨고(reveal 안에서만 보임) allyModifiers */
  | { type: 'eclipse'; radius: number; recharge: number; duration: number; maxDistance: number; reveal: number;
      enemyModifiers: StatModifier[]; allyModifiers: StatModifier[] }
  /** 망령 일으키기 (3.35, 3.36.2 패시브): 내 병력 곁(radius)에서 쓰러진 적이 넋으로 남고, riseDelay 초 뒤 저절로 일어나
   *  duration 초 동안 내 편으로 싸운다. 동시에 서 있는 망령은 maxUnits 기까지 — 자리가 없으면 넋은 remnantLife 초까지 기다린다 */
  | { type: 'raiseDead'; radius: number; maxUnits: number; duration: number; hpFraction: number; remnantLife: number; riseDelay: number; modifiers: StatModifier[] }
  /** 거대 자석 (3.36): 쓰러진 적이 쇳덩이로 남는다(scrapLife 초). 아군 곁 구역의 쇳덩이를 빨아들여 고철 포탑·벽을
   *  baseBuilds + 쇳덩이 piecesPerBuild 개마다 하나씩(최대 maxBuilds) 세우고, 둘레(pullRadius)의 적 중장갑을 끌어와 stun 초 묶는다 */
  /** 5.7 고철 집게 (브란): 거신 곁(dropRadius)에서 부서진 적·내 기계가 고철 더미로 남는다(scrapLife 초).
   *  누르면 거신이 둘레(pickRadius)의 더미를 끌어와 장갑으로 덧댄다: 무게 1마다 보호막 최대 체력의 shieldPer(최대 shieldCap, shieldTime 초),
   *  공격력 +damagePer(최대 damageCap, damageTime 초) */
  | { type: 'scrapGrab'; heroId: Id; recharge: number; dropRadius: number; pickRadius: number; scrapLife: number;
      shieldPer: number; shieldCap: number; shieldTime: number; damagePer: number; damageCap: number; damageTime: number }
  /** 5.7 공중 급유선 (세라프): 누르면 급유선(unitId)이 떠서 duration 초 동안 비행 편대의 한가운데를 따라다닌다.
   *  곁(radius)의 아군 비행 병력은 초당 최대 체력의 regen 만큼 회복하고 공격 속도 +attackSpeed. 급유선은 격추될 수 있다 */
  | { type: 'tanker'; unitId: Id; recharge: number; duration: number; radius: number; regen: number; attackSpeed: number }
  /** 5.8 강림 (엑스마키나): 영웅이 하늘로 솟았다가 고른 곳(maxDistance 안)에 내리꽂힌다. 적은 피해·기절, 아군은 회복 */
  | { type: 'descent'; heroId: Id; recharge: number; maxDistance: number; rise: number; radius: number; damage: number; stun: number; heal: number }
  | { type: 'magnet'; radius: number; recharge: number; maxDistance: number; turretId: Id; wallId: Id; scrapLife: number;
      baseBuilds: number; piecesPerBuild: number; maxBuilds: number; pullRadius: number; pullDistance: number; stun: number }
  /** 눈보라 (4.8): 아군 곁에 duration 초 동안 눈보라. 안의 적은 이동 속도 × slow, enemyModifiers. 끝날 때 아직 안에 있는 적은 freeze 초 얼어붙는다 */
  | { type: 'blizzard'; radius: number; recharge: number; duration: number; maxDistance: number; slow: number; freeze: number;
      enemyModifiers: StatModifier[] }
  /** 빙판 사냥터 (4.9): 아군 곁에 duration 초 동안 얼음판. 안의 내 병력은 allyModifiers(빨라짐), 안의 적은 이동 속도 × slow (느려진 적이라 파쇄가 든다) */
  | { type: 'iceHunt'; radius: number; recharge: number; duration: number; maxDistance: number; slow: number; allyModifiers: StatModifier[] }
  /** 4.22 베스파 · 숙주 장악: 구역 안 적(기본 체력 hpCap 이하, 보스·시설 제외) 최대 maxUnits 기를 죽이고 같은 체력 비율의 내 병력으로 duration 초 되살린다 */
  /** 4.23 린네아 · 얼음 성소: 안의 내 병력은 allyModifiers, 적은 slow 배로 느려지고, 닫힐 때 안의 적은 freeze 초 얼어붙는다 */
  | { type: 'frostSanctum'; radius: number; recharge: number; duration: number; maxDistance: number; slow: number; freeze: number; allyModifiers: StatModifier[] }
  /** 4.75 이동 용광로 (이그나): duration 초 동안 둘레의 내 병력은 화상을 더 쌓고(allyModifiers), 둘레 적은 heatEvery 초마다 화상 1겹.
   *  끝날 때 터져 burstRadius 에 burstDamage, 쇳물 웅덩이 pools 개(반지름 poolRadius, 초당 poolDps, poolLife 초)를 흩뿌린다 */
  | { type: 'furnace'; radius: number; recharge: number; duration: number; maxDistance: number; heatEvery: number; burstRadius: number; burstDamage: number; pools: number; poolRadius: number; poolDps: number; poolLife: number; allyModifiers: StatModifier[] }
  /** 4.74 물보라 샘 (마렌): 안의 내 병력은 빨라지고, 안의 적은 느려지며 pulseEvery 초마다 물보라에 맞아 바깥으로 밀려난다 */
  | { type: 'tideSpring'; radius: number; recharge: number; duration: number; maxDistance: number; slow: number; pulseEvery: number; pulseDamage: number; push: number; allyModifiers: StatModifier[] }
  | { type: 'hostTakeover'; radius: number; recharge: number; maxDistance: number; maxUnits: number; hpCap: number; duration: number; modifiers: StatModifier[] }
  /** 5.5 지하 갱도 (오드라): 아군 곁(maxDistance)에 굴 입구(mouthId)를 판다 (maxMouths 개, 넘치면 가장 오래된 것이 무너진다).
   *  새로 뽑은 병력은 집결지에서 가장 가까운 입구로 나오고, 입구 곁(radius)의 병력은 목표에 더 가까운 입구로 travel 초 만에 건너간다 */
  | { type: 'burrowNet'; mouthId: Id; recharge: number; maxDistance: number; maxMouths: number; radius: number; travel: number }
  /** 5.5 매복 표식 (크쉬르): 구역 안의 내 병력이 곧바로 잠복하고, 숨은 채 하는 첫 공격 피해 + bonus, 맞은 적 stun 초 기절 */
  | { type: 'ambushMark'; radius: number; recharge: number; maxDistance: number; bonus: number; stun: number }
  /** 5.13 흐느끼는 종 (오연): 충전(recharge)이 차면 아군 곁(maxDistance)에 종(bellId, 부술 수 있는 시설)을 세운다 (maxBells 개, 넘치면 가장 오래된 종이 무너진다).
   *  종을 누르면(또는 장치 버튼) 울려 둘레(radius) 적을 fear 초 공포에 빠뜨린다. 종마다 ringCooldown 초 뒤 다시 울린다 */
  /** 5.15 천칭 (아우레아): 내 병력이 받은 피해는 왼쪽 접시, 준 피해는 오른쪽 접시에 쌓인다 (저마다 capacity 까지).
   *  왼쪽을 비우면 내 병력 모두 최대 체력의 heal 만큼 회복 + shield 만큼 보호막(shieldSec 초). 오른쪽을 비우면 최대 체력이 가장 큰 적 targets 기에 strike 피해(보스 bossMul 배).
   *  비운 접시는 rest 초 동안 쌓이지 않는다 */
  | { type: 'scales'; capacity: number; heal: number; shield: number; shieldSec: number; strike: number; targets: number; bossMul: number; rest: number }
  | { type: 'wailingBell'; bellId: Id; recharge: number; maxDistance: number; maxBells: number; radius: number; fear: number; ringCooldown: number }
  /** 5.14 울림 말뚝 (테레스): 충전(recharge)이 차면 아군 곁(maxDistance)에 말뚝(stakeId, 부술 수 있는 시설)을 박는다 (maxStakes 개, 넘치면 가장 오래된 말뚝이 무너진다).
   *  말뚝 둘레(radius)의 적은 받는 피해 + vuln, 숨지 못한다(땅속 보스도 솟는다). 영웅의 stakeReach 사거리 보너스도 이 둘레의 적에게만 */
  /** 5.84 격벽 내리기 (마르타): 누른 곳에 폭 width 의 벽을 hold 초 세운다. 끝나거나 다시 누르면 push 만큼 밀고 나가 dmgMin~dmgMax 피해 · stun 초 멈춤 */
  /** 5.114 도끼 던지기 (시구르): maxDistance 안에 던져 꽂고(radius·damage), 꽂힌 동안 fieldRadius 에 fieldDps·fieldSlow. 되부르면 폭 width 를 backDamage·freeze 초로 벤다. 잡으면 catchSec 초 공격력 catchAttack. 나이테는 maxRings 까지 ringAttack 씩 */
  | { type: 'axeThrow'; recharge: number; maxDistance: number; radius: number; damage: number; fieldRadius: number; fieldDps: number; fieldSlow: number; stay: number; width: number; backDamage: number; freeze: number; catchAttack: number; catchSec: number; maxRings: number; ringAttack: number; name: string; description: string }
  /** 5.113 탈 바꾸기 (무영): recharge 초마다 다음 탈로 (붉은→검은→흰). radius 안 아군에게 attack · guard · mend(초당), 바꾸는 순간 burstRadius 에 burst*. 신명은 maxSpirit 까지 haste 씩, spiritSec 초 안 바꾸면 식는다 */
  | { type: 'maskDance'; recharge: number; radius: number; attack: number; guard: number; mend: number; burstRadius: number; burstDamage: number; burstStun: number; burstHeal: number; haste: number; maxSpirit: number; spiritSec: number; name: string; description: string }
  /** 5.112 정조준 (카야): 영웅 곁(maxDistance)의 적 하나를 aim 초 겨눠 damage + 잃은 체력 × missing (장갑 무시, 보스 bossMul). 쓰러뜨리면 window 초 안에 이어서 shots 발까지 */
  | { type: 'deadeye'; recharge: number; maxDistance: number; pickRadius: number; aim: number; window: number; shots: number; damage: number; missing: number; bossMul: number; name: string; description: string }
  /** 5.110 홀씨 떼 (누비): 늘 떠 있는 떼 하나. 적 위에서 초당 dps 를 주며 capacity 까지 모으고, 아군 곁에서 초당 heal 을 푼다. 가득 찬 채로 불려 오면 최대 체력의 burstHeal 회복과 burstSec 초 공격력 +burstAttack */
  | { type: 'sporeFlock'; maxDistance: number; speed: number; radius: number; dps: number; slow: number; capacity: number; heal: number; burstHeal: number; burstAttack: number; burstSec: number; name: string; description: string }
  /** 5.109 오로라 드리우기 (이바르): 누른 곳에 길이 length 의 장막이 duration 초 선다. 지나는 내 편 공격 피해 +boost, 적 공격 피해 -guard. 건너는 적은 damage 피해를 받고 freeze 초 언다 */
  /** 5.190 바람 부르기 (타마르): 누른 쪽으로 폭 width, 길이 length 의 바람길 */
  /** 5.192 질주 (라훈): duration 초 동안 speed 로 내달리며 스친 적마다 graze. 멈추면 stopRadius 에 stopBase + stopPer × 스친 횟수(최대 stopMax) */
  | { type: 'boltDash'; recharge: number; duration: number; speed: number; graze: number; stopRadius: number; stopBase: number; stopPer: number; stopMax: number; stopStun: number; name: string; description: string }
  /** 5.191 피뢰침 (이르마): 둘레 gather 안의 번개를 full 번 모으면 reach 안 적 무리에 벼락 */
  | { type: 'boltRod'; recharge: number; maxDistance: number; max: number; gather: number; full: number; reach: number; damage: number; blast: number; stun: number; name: string; description: string }
  /** 5.193 어깨 맞대기 (도르): gather 안의 병력 max 까지가 줄지어 duration 초 동안 speed 로 밀고 나간다 */
  | { type: 'phalanx'; recharge: number; maxDistance: number; gather: number; max: number; duration: number; speed: number; dps: number; guard: number; name: string; description: string }
  /** 5.194 적 익히기 (칼릭스): 누른 적(pickRadius)의 종류를 slots 까지 기억한다. 주는 피해 +give, 받는 피해 -guard. 읽는 순간 gasp 안의 같은 종류가 stun 초 멈칫 */
  /** 5.195 자리 바꾸기 (모스): 누른 곳(pickRadius) 곁의 아군과 자리를 맞바꾼다. 도착한 둘레(radius)의 적은 damage 와 기절 stun 초, 아군은 최대 체력의 heal 만큼 회복 */
  | { type: 'placeSwap'; recharge: number; pickRadius: number; radius: number; damage: number; stun: number; heal: number; name: string; description: string }
  /** 6.2 따라 하기 (아나포라): 마지막에 쓰인 스킬을 누른 곳에서 세기 power 로 다시 */
  | { type: 'mimic'; recharge: number; power: number; name: string; description: string }
  /** 7.0 나눠 담기 (플루비아): 누른 곳(pick 안)의 같은 병력 셋을 큰 몸 하나로 합치거나 큰 몸을 셋으로 나눈다 */
  | { type: 'pour'; recharge: number; pick: number; name: string; description: string }
  /** 6.4 입혀 주기 (바칸트): 누른 아군(pick 안)에게 reach 안의 빈 갑옷이 달려가 감싼다. 입은 병력의 공격력 +attack */
  | { type: 'wear'; recharge: number; pick: number; reach: number; attack: number; name: string; description: string }
  /** 6.3 냉동실 (요람): 쓰러질 병력이 침대 beds 개에 담긴다. 깨우면 체력 hp, 함께 깨어난 수마다 공격력 boost(최대 boostMax) boostSec 초. 깨어난 병력은 again 초 동안 다시 담기지 않는다 */
  | { type: 'coldRoom'; recharge: number; beds: number; reach: number; hp: number; boost: number; boostMax: number; boostSec: number; again: number; name: string; description: string }
  /** 6.1 명령문 (에딕트): 바꾼 뒤 recharge 초 동안 못 바꾼다. shoot 사거리 · guard 덜 맞음 · chase 이동 · haste 공격 간격. every 초 지킬 때마다 공격력 +step, max 까지 */
  | { type: 'writ'; recharge: number; shoot: number; guard: number; chase: number; haste: number; every: number; step: number; max: number; name: string; description: string }
  | { type: 'study'; recharge: number; pickRadius: number; slots: number; give: number; guard: number; gasp: number; stun: number; name: string; description: string }
  | { type: 'windCall'; recharge: number; maxDistance: number; length: number; width: number; duration: number; speed: number; slow: number; name: string; description: string }
  | { type: 'aurora'; recharge: number; maxCharges: number; maxDistance: number; length: number; duration: number; boost: number; guard: number; damage: number; freeze: number; name: string; description: string }
  /** 5.108 순례길 (비아토르): 누른 곳(내 병력에게서 maxDistance 안)에 이정표가 서고 가장 가까운 병력 둘레 gather 의 무리가 걸어간다. 걷는 동안 이동 +speed, 받는 피해 -guard. 닿으면(arrive) heal. 걸음은 step 만큼 걸을 때마다 하나, maxSteps 까지, 하나마다 stepAttack·stepGuard. stay 는 무리가 닿은 뒤 이정표가 남는 시간 */
  | { type: 'pilgrimage'; recharge: number; maxCharges: number; maxDistance: number; gather: number; speed: number; guard: number; arrive: number; heal: number; stay: number; step: number; maxSteps: number; stepAttack: number; stepGuard: number }
  /** 5.107 훈장 수여 (하겐): 누른 자리 radius 안의 내 병사가 한 계급 오른다. 계급마다 attack·hp·guard, 오를 때 heal. 상사(3)는 aura 안의 전우 공격 속도 +haste */
  | { type: 'medals'; recharge: number; maxCharges: number; radius: number; maxRank: number; attack: number; hp: number; guard: number; heal: number; aura: number; haste: number }
  /** 5.106 들어 올리기 (나디르): radius 의 적을 hang 초 띄우고, 다시 누르면 reach 안으로 던진다. 피해 base + perMass × 무게(maxMass 까지) */
  | { type: 'gravity'; recharge: number; maxCharges: number; maxDistance: number; radius: number; hang: number; reach: number; base: number; perMass: number; maxMass: number }
  /** 5.105 해시계 (메리디아): recharge 초마다 볕 하나. 땅을 누르면 세우고, 안을 누르면 그쪽에 noon 초 멈춘다. half: 볕의 반각, turn: 한 바퀴 초, burn: 초당 피해 */
  | { type: 'sundial'; recharge: number; maxCharges: number; maxDistance: number; reach: number; half: number; turn: number; burn: number; noon: number }
  /** 5.104 자장가 (레테): recharge 초마다 하나(maxCharges 까지). 누른 자리 radius 에 song 초 흐르고, 안에 머문 적이 sleep 초 잠든다 */
  | { type: 'lullaby'; recharge: number; maxCharges: number; maxDistance: number; radius: number; song: number; sleep: number }
  /** 5.103 화구 트기 (벨켄): recharge 초마다 화구를 틀 힘 하나(maxCharges 까지). 화구 maxVents 개가 fillTime 초에 걸쳐 압력을 채우고, 누르면 radius 에 damage (압력만큼) */
  | { type: 'vents'; recharge: number; maxCharges: number; maxVents: number; maxDistance: number; fillTime: number; radius: number; damage: number }
  /** 5.102 별자리 잇기 (라엘): recharge 초마다 별 하나(maxCharges 까지). 별 maxStars 개가 life 초 떠 있고, 셋이 이어지면 안의 아군 공격 +attack · 받는 피해 -guard, 적은 초당 burn · 이동 -slow (크기에 따라 세기가 달라진다). 지는 별은 fallRadius 에 fallDamage */
  | { type: 'stars'; recharge: number; maxCharges: number; maxStars: number; maxDistance: number; life: number; attack: number; guard: number; burn: number; slow: number; fallRadius: number; fallDamage: number }
  /** 5.101 패 돌리기 (리코): deal 초마다 여섯 종류 패 가운데 한 장. 누르면 모두 편다 — 패마다 (편 장수 × 값). 같은 종류가 겹치면 깨진다(bustKeep 세기로라도 펴진다) */
  | { type: 'hand'; deal: number; duration: number; attack: number; guard: number; haste: number; heal: number; coin: number; bomb: number; bombRadius: number; bustKeep: number }
  | { type: 'bulkhead'; recharge: number; maxDistance: number; width: number; hold: number; push: number; dmgMin: number; dmgMax: number; stun: number }
  | { type: 'echoStake'; stakeId: Id; recharge: number; maxDistance: number; maxStakes: number; radius: number; vuln: number }
  /** 5.16 틈 덫 (미로): 충전(recharge)이 차면 아군 곁(maxDistance)에 덫(trapId)을 놓는다 (maxTraps 개, 넘치면 가장 오래된 것이 닫힌다).
   *  덫(반지름 radius)을 밟은 적을 삼키고(덫마다 capacity 마리, 다 차면 reopen 초 닫힘), 삼킨 적은 출구(exitId)로 나와 daze 초 어지럽다.
   *  큰 적·보스·경로 적은 삼키지 않고 bigSlow 초 느려진다. 출구를 옮기면 lock 초 동안 내보내지 못하고 쌓아 둔다 */
  /** 5.21 결정화 연쇄 (에반): 충전(recharge)이 차면 조준 없이 누른다. 잠식된 적이 모두 터져 겹 × perStack 피해를 받고,
   *  그 겹의 spreadRatio 만큼이 곁(spreadRadius)의 다른 적에게 번진다 (번진 겹은 이번에 터지지 않는다) */
  | { type: 'crystalChain'; recharge: number; perStack: number; spreadRadius: number; spreadRatio: number }
  /** 5.22 집결 (볼코바): 충전(recharge)이 차면 아군 곁(maxDistance)의 한 곳에 모든 드론이 모여 구조체(unitId)가 되어 duration 초 싸운다.
   *  크기 = 드론 수(minDrones~maxDrones) ÷ 12 × power 배 (체력·공격력). 모여 있는 동안 병력의 드론은 쏘지 않는다 */
  /** 5.23 번개 그물 (실라): 충전(recharge)이 차면 조준 없이 누른다. duration 초 동안 모든 신경 실이 번개가 되어, 실 위(폭 width)의 적이 초당 dps 피해를 받는다 */
  | { type: 'lightningNet'; recharge: number; duration: number; dps: number; width: number }
  /** 5.24 선로 깔기 (로코): 충전(recharge)이 차면 두 점을 골라 선로를 깐다(첫 점은 아군 곁 maxDistance 안, 길이 maxLength 까지, 넘으면 잘림).
   *  선로는 하나뿐(새로 깔면 옛것은 걷힘), duration 초 뒤 걷힌다. 무장 열차(trainId)가 선로 위를 초당 trainSpeed 로 오가며 쏜다.
   *  선로 곁(buffWidth)의 내 병력은 이동 속도 +speedBuff */
  | { type: 'railway'; trainId: Id; recharge: number; maxDistance: number; maxLength: number; duration: number; trainSpeed: number; speedBuff: number; buffWidth: number }
  /** 5.31 판결 기입 (카논): 충전(recharge)마다 한 번, maxCharges 번까지 모아 둔다. 누른 곳 pickRadius 안의 가장 가까운 적 하나(아군 곁 maxDistance 안, 시설 제외)에
   *  duration 초 판결을 기입한다(적마다 하나). 그동안 받는 피해 +vuln. 끝나면 최대 체력의 pct(보스 bossPct)를 잃는다.
   *  그때 쌓인 증거 한 겹마다 +evidencePer (evidenceMax 겹까지, 보스는 evidenceBossMul 배). 판결이 내려지기 전에 쓰러지면 남은 시간째 transferRadius 안의 가장 가까운 다른 적에게 옮겨 간다 */
  | { type: 'verdict'; recharge: number; maxCharges: number; maxDistance: number; pickRadius: number; duration: number; vuln: number; pct: number; bossPct: number;
      evidencePer: number; evidenceMax: number; evidenceBossMul: number; transferRadius: number }
  /** 5.32 박자 (토니카): 전투 내내 박(0.75초)이 흐르고 네 박이 한 마디. 마디 첫 박(강박)마다 내 병력의 다음 공격 × accent.
   *  악장 바꾸기(recharge 초마다): 알레그로(공격 속도 + · 받는 피해 +) ↔ 아다지오(받는 피해 - · 이동 속도 - · 회복).
   *  포르티시모: charge 초에 다 차면 beats 박 동안 박마다 토니카 병력 곁(radius)의 적에게 damage (적마다 한 번) */
  | { type: 'tempo'; recharge: number; accent: number;
      allegro: { attackSpeed: number; taken: number };
      adagio: { taken: number; slow: number; regen: number };
      fortissimo: { charge: number; beats: number; radius: number; damage: number } }
  /** 5.33 별의 용광로 (포르낙스): 내 병력 곁(shardRange)에서 쓰러진 적이 별 조각을 떨군다(보통 shards.normal · 정예 elite · 보스 boss).
   *  버튼을 누르고 내 병력 하나를 누르면 forgeTime 초 동안 그 자리에서 벼려져(맞지 않음) 단계가 하나 오른다. n 단계로 올리는 값은 costPer × n 조각. 단계 상한 없음.
   *  단계마다 최대 체력 +hp · 공격력 +damage (처음 값에 더하기). armorTier 단계부터 받는 피해 -armor, flareTier 단계부터 공격마다 맞은 곳 둘레(flareRadius)에 그 피해의 flareMul 불꽃,
   *  coreTier 단계부터 쓰러질 때 한 번 최대 체력의 coreRevive 로 다시 일어선다 */
  /** 5.34 층 바꾸기 (야누): 충전(recharge 초, 전투 시작 firstUse 초 뒤 첫 사용)이 차면 버튼을 눌러(조준 없음) 내 쌍둥이 병력 모두가 그 자리에서 짝과 바뀐다.
   *  숨은 몸은 맞지 않고 초당 최대 체력의 hiddenRegen 을 되찾는다. 바꾸는 순간 병력마다 둘레(burstRadius)의 적에게 burstDamage (같은 적은 burstMax 번까지) */
  | { type: 'phaseShift'; recharge: number; firstUse: number; hiddenRegen: number; burstRadius: number; burstDamage: number; burstMax: number }
  /** 5.35 눈사태 (그리다): recharge 초마다 하나, maxCharges 개까지 모아 둔다. 누른 쪽으로 아군 무리 앞에서 눈덩이가 굴러간다(최대 reach, 초당 speed).
   *  반지름 startRadius 에서 growEvery 굴러갈 때마다 +1, maxRadius 까지. 닿은 적 피해 damage → 크기 비례 maxDamage.
   *  일반·경량 적은 maxHeld 기까지 말려 들어가(못 움직이고 못 쏨, 초당 heldDps) 풀려날 때 release 초 얼어붙는다.
   *  정예·중장갑은 push 만큼 밀리고 냉기. 보스는 눈덩이를 멈추고 bossDamage × (크기/maxRadius) 피해. 바위·지형에 부딪히면 crashRadius 냉기 폭발(crashDamage).
   *  이미 얼어붙은 적을 말면 그 적이 받는 눈덩이 피해 × frozenMul */
  | { type: 'avalanche'; recharge: number; maxCharges: number; reach: number; speed: number; startRadius: number; growEvery: number; maxRadius: number;
      damage: number; maxDamage: number; maxHeld: number; heldDps: number; release: number; push: number; bossDamage: number; crashRadius: number; crashDamage: number; frozenMul: number }
  /** 5.38 탈피 (케흐트): recharge 초마다 하나, maxCharges 개까지 모아 둔다. 지점을 누르면 반지름 radius 안 체력 hpBelow 아래 내 병력이 허물을 벗는다:
   *  체력이 최대 체력의 healTo 까지 차오르고(넘으면 그대로) hasteFor 초 동안 이동 속도 +haste. 벗은 자리마다 허물(체력 = 그 병력 최대 체력 × huskHp, huskLife 초)이 남는다
   *  (지도 전체 maxHusks 개, 넘으면 오래된 것부터 사라짐). 둘레 lure 안의 적은 허물을 먼저 친다(보스 제외).
   *  허물이 깨지면 둘레 poisonRadius 에 poisonFor 초 동안 초당 poisonDps 독 가루 */
  | { type: 'shed'; recharge: number; maxCharges: number; radius: number; hpBelow: number; healTo: number; haste: number; hasteFor: number;
      huskHp: number; huskLife: number; maxHusks: number; lure: number; poisonRadius: number; poisonDps: number; poisonFor: number }
  /** 5.37 거울판 (세실리아): recharge 초마다 하나, maxCharges 개까지 모아 둔다. 누른 곳(내 병력 곁 maxDistance 안)에 거울판(unitId)을 세운다.
   *  동시에 maxPlates 장(넘치면 가장 오래된 것이 깨진다), duration 초 동안 선다. 금이 cracks 번 가면 깨진다.
   *  · 거울판 둘레(guard) 안의 내 편을 노린 적 원거리 공격은 거울판이 대신 받고(금 1) 같은 피해를 쏜 적에게 되돌린다.
   *  · 근접으로 거울판을 친 적은 금 1, 그 적은 dazzle 초 동안 이동·공격 속도 -dazzleSlow.
   *  · 내 편 원거리 공격이 거울판 둘레(guard) 안의 적을 맞히면 피해 +boost, bounceRange 안의 다른 적에게 한 번 튀어 bounceMul (거울판마다 초당 perSec 번) */
  | { type: 'mirror'; unitId: Id; recharge: number; maxCharges: number; maxPlates: number; maxDistance: number; duration: number; cracks: number;
      guard: number; boost: number; bounceRange: number; bounceMul: number; perSec: number; dazzle: number; dazzleSlow: number }
  /** 5.36 씨앗 심기 (루엔): recharge 초마다 씨앗 하나, maxCharges 개까지 모아 둔다. 내 병력 곁(maxDistance)의 땅을 누르면 씨앗을 심는다
   *  (동시에 maxPlants 그루까지, 넘치면 가장 오래된 식물이 시든다). 식물은 시간에 따라 자란다:
   *  싹(sproutTime 초, 둘레 healRadius 아군 초당 최대 체력 sproutHeal 회복) → 덤불(bushTime 초, 둘레 thornRadius 적 이동 -thornSlow, 초당 thornDps 가시)
   *  → 나무(treeTime 초, fruitEvery 초마다 fruitRange 안 적에게 열매 fruitDamage (둘레 fruitSplash), 둘레 healRadius 아군 초당 treeHeal 회복) → 시들어 사라짐.
   *  식물은 적이 칠 수 있다(공격하지 않는 것으로 보아 나중에 노린다). 체력은 단계마다 병종(ru_sprout·ru_bush·ru_tree)이 정한다 */
  | { type: 'garden'; recharge: number; maxCharges: number; maxPlants: number; maxDistance: number; sproutTime: number; bushTime: number; treeTime: number;
      healRadius: number; sproutHeal: number; treeHeal: number; thornRadius: number; thornSlow: number; thornDps: number;
      fruitEvery: number; fruitRange: number; fruitDamage: number; fruitSplash: number }
  | { type: 'forge'; shardRange: number; shards: { normal: number; elite: number; boss: number }; costPer: number; forgeTime: number;
      perTier: { hp: number; damage: number }; armorTier: number; armor: number; flareTier: number; flareRadius: number; flareMul: number; coreTier: number; coreRevive: number }
  | { type: 'droneSwarm'; unitId: Id; recharge: number; maxDistance: number; duration: number; minDrones: number; maxDrones: number; power: number }
  | { type: 'riftTrap'; trapId: Id; exitId: Id; recharge: number; maxDistance: number; maxTraps: number; radius: number; capacity: number;
      reopen: number; daze: number; bigSlow: number; lock: number }
  /** 5.5 심연 촉수 (우르샤): 아군 곁(maxDistance)에 거대 촉수(unitId)가 솟는다. 솟을 때 둘레(grabRadius)의 가장 큰 적 하나를 bind 초 묶는다 */
  | { type: 'tentacle'; unitId: Id; recharge: number; maxDistance: number; grabRadius: number; bind: number }
  /** 5.6 야전 축조 (모르간): 아군 곁(maxDistance)에 비계(frameId)를 세우면 가까운 공병(engineerId) crew 기까지 걸어가 짓는다.
   *  곁(buildRange)에 붙은 공병 n 기면 buildTime / n^0.8 초에 다 지어 영구 포대(batteryId)가 된다 (maxBatteries 개까지) */
  | { type: 'fieldBuild'; frameId: Id; batteryId: Id; engineerId: Id; recharge: number; maxDistance: number; buildTime: number; crew: number; buildRange: number; maxBatteries: number }
  /** 4.45 레녹스 · 과부하 폭주: 강화복(heroId)이 살아 있으면 출력(charge)이 찬다 — 평소 idleTime 초, 적이 곁(combatRadius)에 있으면 combatTime 초에 가득.
   *  가득 차면 버튼으로 duration 초 폭주: 강화복에 burst 수정자, 평타가 burstProjectile 로 바뀌고 chestEvery 초마다 가장 가까운 적에게 가슴 광선을 자동으로 쏜다.
   *  폭주가 끝나면 overheat 초 과열(heat 수정자) — 그동안 출력은 차지 않는다. */
  /** 4.47 결투 선포: 사령관 곁(pickRadius)의 가장 강한 적과 결투장(arenaRadius)을 연다. 결투 중 상대에게 주는 피해 × partnerMul,
   *  다른 적에게 받는 피해 × otherMul. 상대를 쓰러뜨리면 체력 winHeal 회복·대기시간 winRefund 돌려받기·곁의 아군 rally 버프 */
  /** 4.55 위상 돌진: 누른 곳으로 사령관이 공간을 건너 뛰고(지형 무시, 막힌 곳에는 서지 않음) 지나온 길의 적을 베고 묶는다 */
  | { type: 'phaseDash'; heroId: Id; recharge: number; maxDistance: number; width: number; damage: number; stun: number; /** 4.70 빛깔 (없으면 위상 청록) */ color?: string; /** 4.70 묶인 적을 서리 빛으로 (냉기) */ chill?: boolean;
      /** 4.81 내달린 뒤 guard.sec 초 동안 사령관이 받는 피해 -guard.reduce (적 한가운데 내려서 바로 쓰러지지 않게) */ guard?: HeroGuard }
  /** 4.56 영혼 수확(카론): 사령관 곁(castRange) 한 곳을 누르면 반지름 안의 내 병력 maxUnits 기를(약한 것부터) 바친다.
   *  바친 병력은 쓰러지며 잔향 파동을 터뜨리고, 카론은 그 최대 체력 × heal 만큼 회복, 하나마다 넋 탄환(boltDamage)이 boltRange 안의 적에게 날아간다.
   *  성장: 카론 곁(growRange)에서 내 잔향 파동이 터질 때마다 넋 1 (최대 growMax). 넋 하나마다 최대 체력 growHp·공격력 growDmg·몸 크기 growSize 배씩 커진다.
   *  카론이 쓰러지면 넋의 절반을 잃는다 */
  | { type: 'soulHarvest'; heroId: Id; recharge: number; radius: number; castRange: number; maxUnits: number; heal: number; boltDamage: number; boltRange: number;
      growRange: number; growMax: number; growHp: number; growDmg: number; growSize: number }
  | { type: 'duel'; heroId: Id; cooldown: number; pickRadius: number; arenaRadius: number; duration: number; partnerMul: number; otherMul: number;
      winHeal: number; winRefund: number; rallyRadius: number; rally: StatModifier[]; rallyDuration: number }
  /** 4.71 아스테르 · 궤도 함선: 하늘의 함선 동력이 천천히 찬다(rate/초, 내 병력이 적과 싸우면 combatRate 더). 동력을 써서 세 가지 지원 중 하나를 부른다.
   *  궤도 포격: 어디든 delay 초 뒤 포탄 shells 발 · 보급 투하: 아군 곁(maxDistance)에 회복·자원 · 방어막: 아군 곁에 방벽 돔 */
  | { type: 'orbitalShip'; maxPower: number; rate: number; combatRate: number; combatRadius: number;
      barrage: { cost: number; delay: number; shells: number; interval: number; spread: number; shellRadius: number; damage: number };
      supply: { cost: number; delay: number; radius: number; heal: number; alloy: number; ether: number; maxDistance: number };
      shield: { cost: number; delay: number; radius: number; hp: number; duration: number; maxDistance: number } }
  /** 4.77 투지 (자르칸): 영웅 주먹이 맞을 때마다 투지 +1 (최대 furyMax), decayAfter 초 못 때리면 초당 decayRate 씩 준다.
   *  투지 furyStep 마다 공격 속도 +furySpeed. 연속기: comboEvery 번째 주먹(2단계부터 comboFast 번째)은 어퍼컷 — 피해 × uppercutMul, uppercutStun 초 기절.
   *  3단계부터 주먹마다 맞은 적 뒤로 충격파(반지름 waveRadius, 피해 × waveMul).
   *  버튼 '잡아 던지기'(대기 cooldown, 조준 없음): 곁(grabRange)의 가장 큰 비보스 적을 잡아 적이 많은 쪽으로 throwDist 던진다.
   *  떨어진 곳 throwRadius 안의 적에게 throwDamage · throwStun 초 기절. 보스는 던지지 못하고 slamDamage 메치기(slamStun 초) */
  | { type: 'brawl'; heroId: Id; furyMax: number; decayAfter: number; decayRate: number; furyStep: number; furySpeed: number;
      comboEvery: number; comboFast: number; uppercutMul: number; uppercutStun: number; waveRadius: number; waveMul: number;
      cooldown: number; grabRange: number; throwDist: number; throwRadius: number; throwDamage: number; throwStun: number; slamDamage: number; slamStun: number }
  | { type: 'overdrive'; heroId: Id; idleTime: number; combatTime: number; combatRadius: number; duration: number; overheat: number;
      burst: StatModifier[]; heat: StatModifier[]; burstProjectile: ProjectileDef;
      chestEvery: number; chestDamage: number; chestRange: number; chestWidth: number }
);

/** 4.71 궤도 함선 지원 종류 */
export type ShipAction = 'barrage' | 'supply' | 'shield';

/** 사령관 기원 (2.1.0). 출신 기술·생물 계통. 적지 않으면 '강철' */
export type Origin = '강철' | '공생' | '항성' | '위상' | '잔향' | '결정' | '고철' | '서리' | '심층' | '천인' | '폭풍' | '파수' | '물결';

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
  /** 5.44 깊은 골짜기: 걷는 병력은 못 지나가고 공중은 지나간다. 다리가 놓일 자리는 비워 두고 둘로 나눠 적는다 */
  chasms?: Vec2[][];
  /** 외전 아레나: 다리가 놓일 때 밟고 건너는 네모. 그림에서 이 자리의 가장자리 돌을 바닥과 나란히 눕힌다 */
  doors?: Vec2[][];
  /** 외전 아레나: 숨는 풀숲. 그림에서 이 바로 앞(남쪽)의 바위 언덕을 낮게 세워 풀숲을 가리지 않는다. 규칙은 읽지 않는다 */
  covers?: Array<{ x: number; y: number; rx: number; ry: number }>;
  /** 5.44 열리고 닫히는 자리: 장치로 잇는 다리 · 부수는 벽 (engine/fieldWorks.ts) */
  gates?: FieldGate[];
  /** (엔진이 채운다) 지금 막힌 것을 blockers 에 모은 사본에서, 원래 바위만 따로 둔 것 */
  solid?: Vec2[][];
  /** (엔진이 채운다) 길판을 가르는 표지 */
  navKey?: string;
  /** 3D 전장의 땅·하늘 분위기 (2.5.0). 생략 시 'dust' */
  biome?: Biome;
}

/** 5.44 pointId: 다리 = 장치(시설 bridgeControl), 벽 = 부술 지점(waypoint + hp) */
export type FieldGate =
  | { id: Id; kind: 'bridge'; pointId: Id; a: Vec2; b: Vec2; width: number }
  | { id: Id; kind: 'wall'; pointId: Id; poly: Vec2[] };

/** 5.44 빛바람: warn 초 예고 뒤 from 쪽에서 전장을 훑는다. at·every 는 초(after 가 있으면 그 목표를 이룬 뒤부터), until 목표를 이루면 멎는다 */
export interface WindDef { from: 'north' | 'east' | 'south' | 'west'; at: number; every?: number; warn: number; damage?: number; after?: Id; until?: Id }
export interface WindRun { from: WindDef['from']; warnAt: number; hitAt: number; damage: number; last?: number }
export interface FieldWorksState {
  /** 열린 문 */
  open: Record<Id, boolean>;
  /** 걷히는 중인 다리 → 걷힐 시각 */
  closing: Record<Id, number>;
  next: Record<string, number>;
  winds: WindRun[];
  beamAt: number;
  /** 5.46 우리가 켠 거울탑 수 (daylight 작전) */
  lit?: number;
  /** 5.47 문이 버티는 힘 0~100 (strain 작전). 붙들 자리를 처음 다 차지한 뒤부터 움직인다 */
  hold?: number;
  /** 5.47 지금 붙든 자리 수 · 필요한 자리 수 */
  held?: number;
  need?: number;
  /** 버티는 힘이 30 아래로 떨어진 경고를 했는가 */
  holdWarned?: boolean;
  /** 5.48 다음에 추위를 살필 시각 (cold 작전) */
  coldAt?: number;
  /** 5.48 돌려준 빛 0~100 (giveBack 작전) */
  given?: number;
  /** 5.48 이미 한 말의 수 */
  givenSaid?: number;
  /** 5.48 싸움이 멎었는가: 적이 모두 물러나고 새 공세도 없다 */
  calm?: boolean;
}
/**
 * 5.47 문 붙들기: 'handhold' 자리를 need 곳 이상 차지하고 있으면 문의 힘이 차고, 모자라면 모자란 곳마다 빠진다. 0 이 되면 진다.
 * after 목표를 이룬 뒤부터 센다. 보스가 살아 있는 동안에는 bossNeed 곳이 필요하다.
 */
export interface StrainDef { after: Id; need: number; bossNeed?: number; start: number; fall: number; rise: number }

/** 5.48 추위: 온기(기지·불씨지기·지핀 화톳불·켠 거울탑) 밖의 우리 병력은 느려진다. 숫자는 온기가 닿는 거리 */
export interface ColdDef { base: number; carrier: number; fire: number; mirror?: number }
/**
 * 5.48 빛 돌려주기: after 목표를 이룬 뒤부터 pointIds 의 거울탑을 많이 켜 둘수록 빨리 찬다. 다 켜 두면 seconds 초에 calmAt 까지 찬다.
 * calmAt(%)에 닿으면 싸움이 멎고, 남은 빛은 calmSeconds 초 동안 저절로 찬다. 100 이 되면 'giveBack' 목표 달성.
 */
export interface GiveBackDef { after: Id; pointIds: Id[]; seconds: number; calmAt: number; calmSeconds: number; said: Array<{ at: number; who: string; text: string; tone?: RadioLine['tone'] }> }

export type Biome = 'dust' | 'steppe' | 'canyon' | 'crystal' | 'hive' | 'shadow' | 'ash' | 'ice' | 'jungle' | 'grove' | 'dusk' | 'floe' | 'skyway' | 'plaza' | 'volcano' | 'corridor' | 'suncity' | 'deepgate' | 'glassplain';

export type MapPointKind = 'playerBase' | 'spawn' | 'relay' | 'etherNode' | 'alloyNode' | 'core' | 'defenseLine' | 'waypoint' | 'relic';
/** 4.81 점령형 중립 시설: 고대 에테르 추출기 · 자동 포탑 제어소 · 궤도 레이더 */
/** 5.44 거울탑(links 로 이은 탑끼리 빛길) · 다리 장치 · 5.47 기록석(이야기와 지원군) · 붙드는 자리(strain) */
export type RelicKind = 'extractor' | 'turretControl' | 'radar' | 'mirror' | 'bridgeControl' | 'record' | 'handhold' | 'hearth' | 'flag';

/** 5.138 부숴야 하는 목표물의 생김새: 둥지·알집·뿌리·굴·봉화탑·송신탑·격납고·포대·요새·발전기·개문 기관 */
export type TargetLook = 'hive' | 'sac' | 'roots' | 'burrow' | 'beacon' | 'mast' | 'hangar' | 'battery' | 'fort' | 'generator' | 'engine';

/** 5.142 차지하는 거점의 생김새 */
export type PostLook = 'pillar' | 'altar' | 'tunnel' | 'drill' | 'pump' | 'vent' | 'signal' | 'outpost' | 'terminal' | 'conduit' | 'gate' | 'lantern';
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
  /** 자재 광맥: 점령 중 초당 수급량 */
  alloyPerSecond?: number;
  /** 파괴 목표(core 등)의 체력 */
  hp?: number;
  /** 시작할 때 이 지점을 지키고 있는 적 수비대 (점거된 중계탑·코어) */
  garrison?: Array<{ unitId: Id; count: number }>;
  /** 4.81 kind 'relic' 일 때 시설 종류 */
  relic?: RelicKind;
  /** 5.46 지점에 세우는 큰 조형물 (꺼진 해) */
  prop?: 'deadSun' | 'gate';
  /** kind 'core' 의 생김새. 없으면 부서진 전함 */
  look?: TargetLook;
  /** 5.142 kind 'relay' 의 생김새. 없으면 신호탑 */
  post?: PostLook;
  /** 기지·핵 모형과 빛기둥을 세우지 않는다 (외전 아레나는 본진을 따로 만들어 세운다) */
  bare?: boolean;
  /** 5.44 거울탑: 빛길로 이어질 수 있는 탑들 (한쪽에만 적어도 된다) */
  links?: Id[];
  /** 지점 자체 방어포 (예: 아군 기지). 소유 진영의 적을 자동 사격 */
  turret?: { damage: number; cooldown: number; range: number };
  /** 5.11 우리가 지키는 지점 (waypoint + hp): 처음부터 우리 것이고, 적이 부수러 온다. failConditions 의 protect 로 묶는다 */
  ally?: boolean;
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
  /** (5.12) pointId: 버틸 자리(지도 표시·자동 지휘가 그리로 간다). 없으면 기지 앞 */
  | { id: Id; type: 'holdOut'; duration: number; label: string; pointId?: Id }
  | { id: Id; type: 'destroy'; pointId: Id; label: string }
  /** maxLeaks 회까지 통과 허용, 초과 시 패배. 모든 대상 웨이브 유닛이 처치되면 달성 */
  | { id: Id; type: 'intercept'; waveIds: Id[]; maxLeaks: number; label: string }
  | { id: Id; type: 'protect'; pointId: Id; label: string /* 실패 조건: 지점 파괴 */ }
  /** (4.14) 호송: 미션의 수송대(convoy)가 경로 끝에 닿으면 달성. 수송대가 부서지면 패배 */
  | { id: Id; type: 'escort'; label: string }
  /** 5.48 빛 돌려주기: 돌려준 빛(giveBack)이 다 차면 달성 */
  | { id: Id; type: 'giveBack'; pointId?: Id; label: string }
  /** 5.4 외전 열차 강도: 떨어진 보급 상자를 주워 모은 양이 amount 에 닿으면 달성 */
  | { id: Id; type: 'haul'; amount: number; label: string }
  /** 5.137 외전 깃발 싸움: 상대보다 먼저 mission.race.goal 점을 채우면 달성 */
  | { id: Id; type: 'race'; label: string }
  /** 5.147 외전 수레 밀기: 수레를 상대 쪽 끝(mission.push.to)까지 밀면 달성 */
  | { id: Id; type: 'push'; label: string }
  /** 5.176 외전 봉화 이어달리기: 봉화를 차례대로 mission.torch.need 곳 켜면 달성 */
  | { id: Id; type: 'torch'; label: string }
  /**
   * 철수: 내 병력이 철수 지점(zone) 안에 dwell 초(기본 1) 머물면 빛기둥과 함께 전장에서 빠져나가고 수가 세어진다.
   * need 기 이상 빼내면 달성(큰 병력은 값에 따라 2~4기로 센다), 이 목표가 시작된 뒤 timeLimit 초가 지나면 패배.
   * 절반 넘게 빼냈으면 마감 때 한 번 더 기다린다 (goals.ESCAPE_WAIT).
   * hero: 주력이 영웅형 사령관이면 그 영웅도 빠져나가야 달성 (영웅이 아닌 사령관이면 무시)
   */
  | { id: Id; type: 'escape'; label: string; zone: { pos: Vec2; radius: number }; timeLimit: number; need: number; hero?: boolean; dwell?: number;
    /** (5.177) 수송선이 아니라 굴로 빠져나간다: 수송선이 내려오지 않고, 더 기다려 줄 때의 말도 다르다 */ tunnel?: boolean }
  /**
   * 추격: 이 목표가 시작되고 delay 초(기본 0) 뒤 경로(pathId) 처음에 도주 표적(unitId)이 나타나 speed(px/초)로 경로 끝(출구)을 향해 달아난다.
   * 부수면 달성, 출구에 닿으면 패배. escorts 는 표적 곁을 따라 붙는 호위.
   * warnSeconds: 출구까지 이 초 안쪽으로 남으면 경고 (기본 15)
   */
  | { id: Id; type: 'chase'; label: string; unitId: Id; pathId: Id; speed: number; delay?: number; escorts?: GoalSquadDef[]; warnSeconds?: number }
  /**
   * 보스 연전: stages 순서대로 보스가 하나씩 나온다. 앞 보스가 쓰러지고 다음 단계의 intermission 초가 지나야 다음 보스가 나온다
   * (첫 보스는 목표가 시작되고 intermission 초 뒤). 마지막 보스를 쓰러뜨리면 달성.
   * 보스와 호위는 targetPointId(기본 아군 기지)로 진격한다.
   */
  | { id: Id; type: 'bossRush'; label: string; stages: BossStageDef[]; targetPointId?: Id;
      /** (5.164) 보스를 하나 쓰러뜨릴 때마다 아직 버티는 아군 지점이 최대 내구도의 ratio 만큼 낫는다. text = 그때 관제가 전하는 말 */
      mend?: { pointIds: Id[]; ratio: number; text: string } };

/** 목표가 불러내는 병력 묶음 (추격 호위·보스 호위) */
export interface GoalSquadDef { unitId: Id; count: number }

/** 보스 연전의 한 단계. spawnAt = 지점 id 또는 좌표. intermission = 앞 보스가 쓰러진 뒤 기다리는 초 (첫 단계는 목표 시작부터, 기본 0·이후 8) */
export interface BossStageDef { unitId: Id; label?: string; escorts?: GoalSquadDef[]; spawnAt: Id | Vec2; intermission?: number }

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
  /**
   * 경로 끝 도달 시 처리. 'despawn'(기본) = 통과 1회 집계 후 소멸,
   * 'restart' = 통과 1회 집계 후 남은 체력 그대로 경로 처음에서 재진입 (보스 열차)
   */
  onPathEnd?: 'despawn' | 'restart';
  /** 경로 이동 속도 배율 (예: 0.55 = 궤도 위 호송대는 평소보다 느리게 달린다). 기본 1 */
  pathSpeedMul?: number;
  /**
   * 경로 이동 속도를 웨이브 전체가 같은 값(px/초)으로 맞춘다. 열차처럼 객차가 붙어서 함께 움직일 때 사용.
   * 감속 효과는 비율대로 반영된다. 지정하면 pathSpeedMul 은 무시.
   */
  pathSpeed?: number;
  /** 5.4 무전·경보 없이 조용히 나온다 (잦은 작은 웨이브용) */
  quiet?: boolean;
  /**
   * 5.10 편을 바꾼 병력: 적이 아니라 내 병력(내가 부리는 병력)으로 나와 targetPointId 쪽으로 공격 이동한다.
   * 경보·예고·적 지휘 수법·격퇴 보상·정예가 없다. 무전은 radioScript 로 따로 붙인다.
   */
  allied?: boolean;
  /** HUD 경고를 몇 초 전부터 띄울지 */
  warningLead: number;
  /** (4.16) 적 지휘 수법. 생략하면 '어려움'에서만 몇몇 웨이브가 자동으로 고른다 */
  tactic?: WaveTactic;
  /** 5.11 이 땅속 길(TunnelDef.id)의 a 입구로 들어가 b 입구로 솟아 나온다 */
  tunnelId?: Id;
  /** 5.11 스스로는 시작하지 않고, 무너지는 굴(CollapseDef.spawnWave)이 무너질 때 구멍에서 솟는다 */
  fromCollapse?: boolean;
}

/** (4.16) weakest = 수비가 얇은 내 지점, flank = 옆으로 돌아오기, muster = 다 모여서 한꺼번에 */
export type WaveTactic = 'weakest' | 'flank' | 'muster';

export interface MissionRewardDef {
  commanderExp: number;
  frontierData: number;
  /** 첫 클리어 추가 보상 */
  firstClearBonus?: { commanderExp?: number; frontierData?: number };
}

/**
 * 무한 모드: 정해진 웨이브 목록 대신, 일정 간격으로 웨이브를 만들어 보낸다.
 * 위협 점수(threat) 예산 안에서 병종을 골라 웨이브를 구성하고, 예산은 회차마다 커진다.
 */
export interface EndlessDef {
  firstWaveAt: number;            // 첫 웨이브 시각(초)
  interval: number;               // 첫 간격(초)
  intervalDecay: number;          // 회차마다 줄어드는 간격(초)
  intervalMin: number;            // 간격 하한(초)
  warningLead: number;
  spawnPointIds: Id[];
  targetPointId: Id;
  budgetStart: number;            // 1회차 위협 예산
  budgetGrowth: number;           // 회차마다 곱하는 배율 (1.12 = 12% 증가)
  pool: Array<{ unitId: Id; threat: number; fromWave: number }>;
  eliteEvery: number;             // N회차마다 정예 공세 (예산 ×eliteBudgetMul, 두 방향 동시)
  eliteBudgetMul: number;
  /** 막은(전멸시킨) 웨이브 1개당 보상 */
  rewardPerWave: { commanderExp: number; frontierData: number };
  /** milestoneEvery 웨이브마다 추가 보상 */
  milestoneEvery: number;
  milestoneBonus: { commanderExp: number; frontierData: number };
}

export interface MissionDef {
  id: Id;
  name: string;
  /** 'campaign'(기본) = 목표 진행형, 'endless' = 무한 웨이브 */
  mode?: 'campaign' | 'endless';
  endless?: EndlessDef;
  /** 기지의 초당 에테르 자동 수급 (기본 0) */
  baseEtherPerSecond?: number;
  briefing: string;
  /** (5.183) 알아 둘 것: 이 작전에서만 통하는 규칙과 주의. 한 줄에 하나씩 */
  notes?: string[];
  order: number;                 // 선택 화면 정렬
  /** (4.83) 표적 지휘관일 때 공세끼리 떨어뜨리는 간격(초). 생략하면 MARKED_WAVE_GAP */
  markedWaveGap?: number;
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
  /** 선택 목표: 이루면 추가 보상. 승패와 무관하게 이룬 만큼 받는다 */
  bonusObjectives?: BonusObjectiveDef[];
  /** (1.3) 이야기 장 번호. 생략 = 1장 */
  chapter?: number;
  /** (4.21.1) 이 작전의 적을 난이도와 별도로 더 강하게 (0.2 = 체력 +20%). 뒤 장일수록 어렵게 */
  enemyBoost?: { hp?: number; damage?: number };
  /** (1.3) 출격 전·승리 후 짧은 대화 */
  dialogue?: { intro?: DialogueLine[]; outro?: DialogueLine[] };
  /** (1.3) 전투 중 정해진 때에 나오는 무전 */
  radioScript?: Array<{ id: Id; trigger: WaveTrigger; who: string; text: string; tone?: RadioLine['tone'] }>;
  /**
   * (4.14) 호송 작전의 수송대: 경로(pathId) 처음에 아군 수송대가 나타나, 지금 목표가 'escort' 일 때 경로를 따라 나아간다.
   * 가까이(halt) 적이 있으면 멈춰 서고, 곁에 내 병력이 없어도 기다린다 → 함께 가며 길을 열어 줘야 한다. 선택·명령할 수 없다.
   */
  convoy?: { unitId: Id; pathId: Id; speed: number; halt?: number;
    /** 12장 피난: 목적지에 닿으면 수송대가 전장을 떠난다 (그 뒤로는 부서질 걱정이 없다) */ leaveOnArrive?: boolean;
    /** 5.48 수송대가 아닌 것을 데려갈 때 쓰는 말 */ words?: { name: string; lost: string; arrived: string } };
  /** (4.13) 중간 보급: 정한 때(시각 또는 목표 달성 후 N초)에 자원을 한 번 받는다. 긴 작전용 */
  supplies?: Array<{ id: Id; trigger: WaveTrigger; alloy?: number; ether?: number; label: string }>;
  /**
   * (4.86) 궤도 포격 (페이즈 2 연합 본대): start 초부터 interval 마다 우리 병력이 가장 많이 모인 곳에 붉은 표적 원을 띄우고,
   * warn 초 뒤 그 자리에 큰 피해. 흩어지거나 피하면 된다. 궤도 레이더를 우리가 가지면 예고가 RADAR_WARN_BONUS 초 길어지고,
   * spotterUnitId 적이 살아 있으면 간격이 spotterMul 배(기본 0.6)로 짧아진다.
   */
  orbitalStrike?: { start: number; interval: number; radius: number; damage: number; warn?: number; spotterUnitId?: Id; spotterMul?: number };
  /**
   * 11~12장 새어 나오는 굶주림: start 초부터 interval 마다 center 지점 둘레 range 안에서 병력이 가장 많이 모인 곳에 촉수가 솟는다.
   * 우리 편과 연합 편을 번갈아 노리고, warn 초 뒤 반지름 radius 안의 병력을 편을 가리지 않고 친다 (연합 병력에는 enemyMul 배).
   */
  hungerSeep?: { center: Id; range: number; start: number; interval: number; radius: number; damage: number; warn?: number; enemyMul?: number };
  /**
   * 11장 지원군: 정한 때 spawnPointId 에 우리 편 병력이 나타나 targetPointId 쪽으로 싸우며 나아간다 (오텔의 연합 부대 등).
   * 내가 부리는 병력이 된다. who 가 있으면 그 이름으로 무전 한 줄 (text)
   */
  reinforcements?: Array<{ id: Id; trigger: WaveTrigger; spawnPointId: Id; targetPointId: Id; groups: WaveGroupDef[]; label: string; who?: string; text?: string }>;
  /** 5.4 외전: 이 병종이 쓰러지면 그 자리에 보급 상자(값)가 떨어진다. 내 병력·AI 아군이 지나가면 줍는다 */
  loot?: Record<Id, number>;
  /** 모으는 것의 이름 (생략 = 보급품) */
  haulName?: string;
  /** 5.133 별똥별: start 초부터 interval 마다 count 개씩, warn 초 예고 뒤 떨어져 amount 어치 조각을 남긴다. big = 정한 시각에 떨어지는 큰별 */
  starfall?: { start: number; interval: number; count: number; radius: number; damage: number; warn: number; amount: number;
    big?: { at: number[]; radius: number; damage: number; amount: number } };
  /** 5.137 깃발 싸움: 먼저 goal 점을 채우는 쪽이 이긴다 (engine/race.ts) */
  race?: { goal: number };
  /** 5.147 수레 밀기: from(우리 쪽 끝)과 to(상대 쪽 끝) 사이 한가운데에 수레가 놓인다. 둘레 radius 안에 힘이 센 쪽으로 초당 speed 까지 구른다 (engine/push.ts) */
  push?: { from: Id; to: Id; radius: number; speed: number };
  /** 5.176 봉화 이어달리기: start 초에서 시작해 켤 때마다 add 초 + 다음 봉화까지 걷는 시간만큼(cap 까지) 늘어난다. foes = 차례마다 달려오는 훼방꾼, reward = 켤 때 받는 자재 (engine/torch.ts) */
  torch?: { need: number; start: number; add: number; cap: number; reward: number; foes: WaveGroupDef[][] };
  /** 5.133 떨어진 것을 싣고 달아나는 적 병종 */
  thieves?: Id[];
  /** 5.4 외전: 한 번에 살아 있는 적이 이 수를 넘으면 새 적을 잠시 내보내지 않는다 (기기 부담 줄이기) */
  enemyCap?: number;
  /** 5.4 외전: 궁극기 게이지가 이 배수로 찬다 */
  ultChargeMul?: number;
  /** 5.44 빛바람 */
  winds?: WindDef[];
  /** 5.46 켠 거울탑 하나마다 적이 받는 피해가 이만큼 는다 (0.05 = 5%). 화면도 그만큼 밝아진다 */
  daylight?: number;
  /** 5.47 문 붙들기 */
  strain?: StrainDef;
  /** 5.48 추위 */
  cold?: ColdDef;
  /** 5.48 빛 돌려주기 */
  giveBack?: GiveBackDef;
  /** 5.11 땅속 길 (engine/phase3Rules.ts) */
  tunnels?: TunnelDef[];
  /** 5.11 무너지는 굴 */
  collapses?: CollapseDef[];
  /** 5.4 외전 진드기 대축제: 연속 처치(콤보)를 센다. 마지막 처치 뒤 window 초 안에 다시 잡아야 이어진다 */
  combo?: { window: number };
}

export interface DialogueLine { who: string; text: string }

/**
 * 보너스 목표 종류
 * - holdPoints  : 나열한 지점을 동시에 모두 아군이 가진 순간 달성
 * - kills       : 적 처치 수
 * - finishWithin: 이 시간 안에 승리 (승리 순간 판정)
 * - baseHpAbove : 기지 내구도가 비율 아래로 한 번도 안 떨어진 채 승리 (떨어지는 순간 실패)
 * - noLeaks     : 해당 요격 목표에서 한 대도 통과시키지 않고 그 목표 완료 (통과 순간 실패)
 */
export type BonusObjectiveDef = {
  id: Id;
  label: string;
  reward: { commanderExp: number; frontierData: number };
} & (
  | { type: 'holdPoints'; pointIds: Id[] }
  | { type: 'kills'; count: number }
  | { type: 'finishWithin'; seconds: number }
  | { type: 'baseHpAbove'; ratio: number }
  | { type: 'noLeaks'; objectiveId: Id }
  /** 5.4 외전: 챙긴 보급품(haul)이 amount 이상 */
  | { type: 'haul'; amount: number }
  /** 5.137 외전: 상대 점수를 points 아래로 묶고 승리 */
  | { type: 'rivalUnder'; points: number }
  /** 5.147 수레 밀기: 수레가 우리 쪽으로 이 자리(0~1)보다 더 밀려온 적이 없어야 한다 */
  | { type: 'cartAbove'; at: number }
  /** 5.176 봉화 이어달리기: 남은 시간이 seconds 아래로 떨어진 적이 없어야 한다 */
  | { type: 'torchSpare'; seconds: number }
  /** 5.4 외전: 연속 처치 최고 기록이 count 이상 */
  | { type: 'combo'; count: number }
);

export type BonusStatus = 'active' | 'done' | 'failed';

/** 난이도: 적 체력·공격력과 보상 배율 (engine/difficulty.ts) */
export type Difficulty = 'easy' | 'normal' | 'hard' | 'veryHard' | 'extreme';

/* ──────────────────────── 업그레이드 · 연구 ──────────────────────── */

/** 전투 중 자재/에테르로 사는 업그레이드 (미션 끝나면 초기화) */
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
  /** (4.20) 2단계 연구: 이 작전을 한 번 이겨야 열린다 */
  requiresMission?: Id;
  /** 4.85 갈래: 'command' = 지휘 궤도 (영웅·궁극기·장치·보상) */
  branch?: 'command';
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
  /** AI 아군 사령관 (주력과 다른 사령관). 생략 = 단독 출격 */
  allyId?: Id;
  /** (1.4) 주력 사령관의 교리 (패시브 대신). 생략 = 기본 패시브 */
  doctrineId?: Id;
}

/** 4.48 궁극기 게이지 상태 */
export interface UltState {
  commanderId: Id;
  /** 5.2 쓰는 사령관의 레벨 (레벨 보정용). 예전 저장에는 없다 */
  level?: number;
  /** 5.3 작전의 장 번호 (장 보정용). 예전 저장에는 없다 */
  chapter?: number;
  /** 0~1 */
  charge: number;
  uses: number;
  /** 화면 연출용: 마지막으로 쓴 시각 */
  lastAt?: number;
  /** (4.53) 마지막 궁극기 뒤 ULT_BURST_S 초 안에 쓰러진 적 수, 그 최고 기록 (도전 과제용) */
  burst?: number;
  bestBurst?: number;
  /** 5.4 외전: 게이지 차는 속도 배수 */
  chargeMul?: number;
}

/** AI 아군의 행동 방식: 자율 / 기지 방어 / 내 부대 합류 */
export type AllyMode = 'auto' | 'defend' | 'join';

/** AI 아군 사령관 (협동전). 자기 자원으로 병력을 뽑고 스킬을 쓴다 */
/** 고유 장치를 가진 쪽: 플레이어(주력 사령관) 또는 AI 아군 사령관 (3.9) */
export type MechanicOwner = 'player' | 'allyAI';

/** 고유 장치 상태 (플레이어 것은 BattleState.mechanic, AI 아군 것은 AllyState.mechanic) */
export interface MechanicState {
  /** 강하 신호기 위치 */
  beacon: Vec2 | null;
  /** 5.13 흐느끼는 종 (오연): 세운 종 uid 와 다시 울릴 수 있는 시각 (오래된 것부터) */
  bells?: Array<{ uid: number; readyAt: number }>;
  /** 5.16 틈 덫 (미로): 놓은 덫 uid · 다시 열리는 시각 · 이번에 삼킨 수 (오래된 것부터) */
  traps?: Array<{ uid: number; readyAt: number; n: number }>;
  /** 5.16 출구 (미로): 출구 유닛 uid, 출구를 옮긴 뒤 잠긴 시각까지, 조준이 출구 놓기인가 */
  riftExit?: number;
  riftLockUntil?: number;
  riftExitMode?: boolean;
  /** 5.16 덫이 삼킨 적 수 (도전 과제·결과 집계) */
  riftSwallowed?: number;
  /** 5.21 접힌 저편(궁극기)으로 보낸 적 수 */
  banished?: number;
  /** 5.21 결정화 연쇄 (에반): 지금까지 터뜨린 적 수 · 충전이 가득 찬 때 */
  chainBursts?: number;
  /** 5.28 포자 폭발 교리 (에반): 터진 횟수 · 숙주화 교리: 일어난 감염 병사 수 */
  sporeBursts?: number;
  hostsRaised?: number;
  chainFullAt?: number;
  /** 5.22 집결 (볼코바): 지금 모여 있는 구조체 uid · 그 크기(드론 수) */
  swarmUid?: number;
  /** 5.23 번개 그물 (실라): 충전이 가득 찬 때 (봇이 너무 오래 놀리지 않게) */
  netFullAt?: number;
  /** 5.24 선로 깔기 (로코): 두 점 가운데 먼저 고른 시작점 (조준 중) · 충전이 가득 찬 때 (봇) */
  railFrom?: Vec2;
  railFullAt?: number;
  /** 5.31 판결 기입 (카논): 모아 둔 판결 수 (charge 는 다음 판결까지의 충전, 가득 모였으면 1) */
  verdictCharges?: number;
  /** 카논 「즉결 심판」 교리: 다음에 증거를 살필 때 */
  autoVerdictAt?: number;
  autoVerdictNext?: number;
  /** 5.31 판결 기입: 이 쪽이 내린 판결 수 · 판결 뒤 쓰러진 적 수 (도전 과제·결과 집계) */
  verdictsLanded?: number;
  verdictKills?: number;
  /** 5.114 시구르: 던진 도끼들 · 나이테 수와 식는 때 · 지금까지 벤 수와 한 번에 가장 많이 벤 수 */
  axes?: ThrownAxe[];
  rings?: number;
  ringCool?: number;
  axeCuts?: number;
  axeBest?: number;
  /** 5.113 탈 바꾸기 (무영): 지금 쓴 탈 face · 바로 전 탈 prev · 쓴 때 since · 신명 spirit 과 식는 때 cool · 바꾼 횟수 turns */
  mask?: { face: 0 | 1 | 2; prev?: 0 | 1 | 2; since: number; spirit: number; cool: number; turns?: number };
  /** 맴도는 중 */
  whirl?: { start: number; until: number; next: number; radius: number; dps: number };
  /** 5.112 정조준 (카야): 남은 이어 쏘기 left · 이번에 잇달아 쓰러뜨린 수 streak · 이어 쏠 수 있는 끝 · 겨누는 중 */
  deadeye?: { left: number; streak: number; openUntil: number; aim?: { uid: number; start: number; at: number } };
  /** 쏜 수 · 쓰러뜨린 수 · 가장 길게 이은 수 · 받은 현상금 */
  deadeyeShots?: number;
  deadeyeKills?: number;
  deadeyeBest?: number;
  bounty?: number;
  /** 5.110 홀씨 떼 (누비): 떼를 보낸 수 · 가득 배달한 수 */
  flocksSent?: number;
  deliveries?: number;
  /** 5.190 바람 부르기 (타마르): 부른 수 · 바람 냄새로 이번 1초에 앞당긴 양 */
  windsCalled?: number;
  /** 5.192 라훈: 질주한 수 · 한 번에 가장 많이 스친 수 · 달리는 기세(겹 · 모자란 거리 · 지난 자리 · 마지막으로 움직인 때) */
  /** 5.193 어깨 맞대기를 쓴 수 (도르) */
  phalanxes?: number;
  /** 5.194 적 익히기를 쓴 수 (칼릭스) */
  /** 5.195 모스: 자리를 바꾼 수 · 두 번 바꾸기 교리가 모아 둔 것 · 돌아오는 걸음 교리가 돌아갈 때와 자리 */
  swaps?: number;
  swapSpare?: number;
  swapBack?: { at: number; x: number; y: number };
  studies?: number;
  dashes?: number;
  dashBest?: number;
  pace?: number;
  paceRun?: number;
  paceAt?: Vec2;
  paceStill?: number;
  /** 5.191 피뢰침 (이르마): 세운 수 · 부른 벼락 수 */
  rodsSet?: number;
  rodBolts?: number;
  scentSec?: number;
  scentGot?: number;
  /** 5.109 오로라 드리우기 (이바르): 모아 둔 오로라 · 드리운 수 */
  auroraCharges?: number;
  aurorasHung?: number;
  /** 5.108 순례길 (비아토르): 모아 둔 이정표 · 떠난 순례 수 · 서 있는 이정표 (ax,ay 는 무리가 떠난 자리) */
  wayCharges?: number;
  wayTrips?: number;
  waystones?: Array<{ id: number; x: number; y: number; ax: number; ay: number; at: number; until: number; came: number; back: number; total: number }>;
  /** 5.107 훈장 수여 (하겐): 모아 둔 훈장 · 준 훈장 수 · 지금까지 붙인 이름 수 */
  medals?: number;
  medalsGiven?: number;
  medalNames?: number;
  /** 5.106 들어 올리기 (나디르): 모아 둔 수 · 지금 띄워 둔 무리 · 던진 횟수 */
  gravCharges?: number;
  gravHeld?: { x: number; y: number; from: number; until: number; uids: number[] };
  gravThrown?: number;
  /** 5.105 해시계 (메리디아): 모아 둔 볕 · 세운 해시계 · 정오를 세운 수. swept: 지난 종 뒤로 돈 각, since: 지금 쪽을 비추기 시작한 때 */
  dialCharges?: number;
  dial?: { x: number; y: number; reach: number; half: number; ang: number; born: number; since: number; noonUntil: number; swept: number; windUntil: number; windMul: number };
  dialNoons?: number;
  /** 5.104 자장가 (레테): 모아 둔 수 · 흐르는 자장가 · 재운 수 */
  songCharges?: number;
  songs?: Array<{ x: number; y: number; r: number; from: number; until: number; sleep: number }>;
  slept?: number;
  /** 5.103 화구 (벨켄): 모아 둔 힘 · 튼 화구 · 남은 용암 · 터뜨린 횟수 */
  ventCharges?: number;
  vents?: VentState[];
  lavaPools?: Array<{ x: number; y: number; r: number; until: number }>;
  ventBursts?: number;
  /** 5.102 별자리 (라엘): 모아 둔 별 · 떠 있는 별 · 마지막으로 이어진 때 · 이은 횟수 */
  starCharges?: number;
  stars?: SkyStar[];
  starLinkAt?: number;
  starLinks?: number;
  /** 5.101 패 돌리기 (리코): 쥔 패 · 마지막으로 받은 때 · 깨진 때와 그 패 · 한 번에 편 가장 많은 장수 */
  hand?: CardKind[];
  dealtAt?: number;
  bustAt?: number;
  bustCard?: CardKind;
  handBest?: number;
  /** 5.32 박자 (토니카): 지금 악장 · 포르티시모 충전(0~1) · 남은 포르티시모 박 · 마지막으로 친 박 번호와 때(그림·단추용) */
  tempoMove?: 'allegro' | 'adagio';
  tempoFf?: number;
  tempoFfLeft?: number;
  /** 토니카 「점점 빠르게」 교리: 쌓인 겹 */
  tnPace?: number;
  /** 세실리아 「빛 울타리」 교리: 다음 빛줄기 피해 때 */
  ccFenceAt?: number;
  tempoBeat?: number;
  tempoLast?: { at: number; strong: boolean; beat: number };
  /** 5.33 별의 용광로 (포르낙스): 모은 별 조각 · 벼린 횟수 · 이번 판 가장 높이 오른 단계 */
  forgeShards?: number;
  /** 포르낙스 「두루 벼리기」 교리: 군 단계 (fornaxDoc.ts) */
  forgeArmy?: number;
  forgeCount?: number;
  forgeMaxTier?: number;
  /** 5.34 층 바꾸기 (야누): 첫 충전을 앞당겼는가 · 바꾼 횟수 · 마지막으로 바꾼 때 */
  jnPrimed?: boolean;
  jnSwaps?: number;
  jnLastAt?: number;
  /** 5.35 눈사태 (그리다): 모아 둔 눈덩이 · 경보가 걸려 있는가(다음 눈덩이가 갈라진다: 갈래 수·각도·최대 반지름) · 굴린 수 · 말아 넣은 적 수 */
  snowCharges?: number;
  snowSplit?: { count: number; spread: number; maxRadius: number };
  snowRolled?: number;
  snowHeldTotal?: number;
  /** 5.38 탈피 (케흐트): 모아 둔 탈피 · 허물을 벗긴 병력 수(누적) · 깨진 허물 수(누적) */
  shedCharges?: number;
  shedCount?: number;
  huskBroken?: number;
  /** 5.37 거울판 (세실리아): 모아 둔 거울판 · 세운 수 · 되돌린 공격 수 · 튕긴 공격 수 */
  mirrorCharges?: number;
  /** 5.84 격벽 (마르타): 이번 판에 벽이 막아 낸 피해 */
  wallBlocked?: number;
  mirrorsPlaced?: number;
  mirrorReflects?: number;
  mirrorBounces?: number;
  /** 5.36 씨앗 심기 (루엔): 모아 둔 씨앗 · 심은 수 */
  seedCharges?: number;
  seedsPlanted?: number;
  swarmDrones?: number;
  /** 5.14 울림 말뚝 (테레스): 박은 말뚝 uid (오래된 것부터) */
  stakes?: number[];
  /** 테레스 「사냥감 몰이」 교리: 지금 사냥감 uid */
  trPrey?: number;
  /** 5.15 천칭 (아우레아): 왼쪽(받은 피해)·오른쪽(준 피해) 접시, 저마다 다시 쌓이기 시작하는 때 */
  scales?: { left: number; right: number; leftAt: number; rightAt: number; /** 접시 하나의 크기·쌓이는 배율 (틱마다 장치에서 옮겨 둔다) */ cap: number; mul: number; /** 저울추 수호기를 다시 셀 때 */ guardAt?: number; /** 아우레아 「무게 싣기」 교리: 지난 틱 시각 · 다음 싣기 */ loadT?: number; loadAt?: number };
  /** 충전량 0~1 (주포·생체량·관문·렌즈·분신·재조립) */
  charge: number;
  /** 고유 장치를 쓴 횟수 (3.4, 처음 써 보기 안내용) */
  uses?: number;
  /** 위상 관문 자리 (최대 2개) */
  gates?: Vec2[];
  /** 베일 「수호기 관문」 교리: 장치로 고른 수호기 · 지금 관문이 된 수호기 */
  vlWarden?: number;
  vlGateUid?: number;
  /** 집광 렌즈 자리 (3.7) */
  lens?: Vec2 | null;
  /** 헬리아 교리 (heliaDoc.ts): 렌즈를 옮긴 때 · 지금 반지름 · 무리를 따라가는가 (그림이 읽는다) */
  lensAt?: number;
  lensR?: number;
  lensFollow?: boolean;
  /** 재조립을 기다리는 병력 잔해 (3.6) */
  wrecks?: Array<{ defId: Id; pos: Vec2; at: number; /** 그리트 「재기동」 교리: 이때 저절로 일어선다 */ rise?: number; /** 「고철 지뢰」 교리: 이때 터진다 */ boom?: number }>;
  /** 산란 둥지 유닛 uid (3.32, 오래된 것부터) */
  nests?: number[];
  /** 4.49 그중 궁극기로 솟은 둥지 (둥지 수 상한에 들지 않는다) */
  ultNests?: number[];
  /** 되감기용 기록 (3.33): 0.5초마다 내 병력 [uid, 병종, x, y, 체력, 보호막] */
  hist?: Array<{ t: number; u: Array<[number, Id, number, number, number, number]> }>;
  /** 이온 「잇단 베기」 교리: 연달아 다시 찬 돌진 수 */
  ionChain?: number;
  /** 일식 자리와 끝나는 시각 (3.34) */
  /** from·r·follow: 녹스 교리 (noxDoc.ts) — 드리운 때 · 반지름 · 따라가는 적 */
  eclipse?: { x: number; y: number; until: number; from?: number; r?: number; follow?: number } | null;
  /** 4.49 궁극기 일식 (지도 전체, 고유 장치 일식과 따로 겹친다) */
  ultEclipse?: { x: number; y: number; until: number; r: number; dur: number } | null;
  /** 눈보라 자리와 끝나는 시각 (4.8) */
  blizzard?: { x: number; y: number; until: number; /** (5.55.1) 부른 때. 교리로 오래 가도 처음부터 보이게 */ from?: number } | null;
  /** 빙판 사냥터 자리와 끝나는 시각 (4.9) */
  hunt?: { x: number; y: number; until: number } | null;
  /** 4.49 궁극기 얼음판 (지도 전체) */
  ultHunt?: { x: number; y: number; until: number; r: number; dur: number } | null;
  /** 4.23 린네아 얼음 성소 */
  /** tx·ty: 린네아 「행진 성소」 교리가 걸어가는 곳 */
  sanctum?: { x: number; y: number; until: number; tx?: number; ty?: number } | null;
  /** 4.74 물보라 샘: 자리·끝나는 때·다음 물보라 */
  spring?: { x: number; y: number; until: number; next: number } | null;
  /** 4.75 이동 용광로: 자리·끝나는 때·다음 열기 */
  furnace?: { x: number; y: number; until: number; next: number } | null;
  /** 4.45 과부하 폭주: 폭주가 끝나는 시각, 과열이 끝나는 시각, 다음 가슴 광선 시각 */
  overdrive?: { until: number; heatUntil: number; beamAt: number;
    /** 레녹스 「과열 운전」 교리: 켠 시각(열 = 지난 초 ÷ HEAT_SEC) · 지금 걸린 세기 · 열이 가득 차 멈춰 선 끝 시각 */
    start?: number; k?: number; stallUntil?: number };
  /** 4.47 결투: 지금 결투(없으면 null), 다음에 쓸 수 있는 시각, 이긴 횟수 */
  /** hunt: 벨로 「사냥 선포」 교리의 낙인 (veloDoc.ts) */
  duel?: { heroUid: number; targetUid: number; center: Vec2; until: number; hunt?: boolean } | null;
  duelReadyAt?: number;
  duelWins?: number;
  /** 4.77 자르칸 투지 · 마지막으로 때린 때 · 연속기 주먹 수 · 잡아 던지기 다음 때 · 날아가는 중인 적(at 에 떨어진다) */
  fury?: number;
  furyAt?: number;
  combo?: number;
  grabReadyAt?: number;
  throws?: Array<{ uid: number; x: number; y: number; at: number; /** 보스: 던지지 않고 그 자리에 메친다 */ slam?: boolean }>;
  /** 4.71 궤도 함선: 동력(0~maxPower), 고른 지원, 떨어지는 중인 지원 (at 에 내려앉는다) */
  shipPower?: number;
  shipPick?: ShipAction;
  shipCalls?: Array<{ kind: ShipAction; x: number; y: number; r: number; from: number; at: number }>;
  /** 4.72 돌진 거리 밖을 누르면: 그쪽으로 걸어가다 거리 안에 들면 돌진 (uid 가 있으면 그 적을 따라간다) */
  dashPending?: { x: number; y: number; uid: number | null; until: number } | null;
  /** 5.5 지하 갱도 입구 유닛 uid (오래된 것부터), 그중 궁극기로 연 것 */
  mouths?: number[];
  /** 5.6 야전 축조: 짓는 중인 비계(uid)·진행(0~1)·맡은 공병·지금 붙어 일하는 수, 다 지은 포대 (오래된 것부터) */
  site?: { uid: number; progress: number; crew: number[]; working?: number } | null;
  batteries?: number[];
  ultMouths?: number[];
  /** 쓰러진 적의 넋 (3.35) */
  remnants?: Array<{ defId: Id; pos: Vec2; at: number }>;
  /** 에코 「망자의 돌격」 교리: 쓰러지거나 사라질 때 터질 망령 (마지막 자리·최대 체력) */
  echBombs?: Array<{ uid: number; pos: Vec2; hp: number }>;
  /** 거대 자석 (3.36): 쓴 횟수와 마지막 결과 (세운 수·끌어온 수·빨아들인 잔해) */
  magnetUses?: number;
  magnetLast?: { builds: number; pulled: number; scrap: number };
  /** 거대 자석 (3.36): 쓰러진 적이 남긴 쇳덩이 (n = 무게: 보통 1, 장갑 2, 중장갑 3) */
  scrap?: Array<{ pos: Vec2; n: number; at: number }>;
  /** 5.7 고철 집게: 마지막으로 끌어온 무게와 그때 시각 (버튼·안내용) */
  grabLast?: { n: number; at: number };
  /** 5.7 공중 급유선: 떠 있는 급유선 uid 와 끝나는 시각 */
  tanker?: { uid: number; until: number } | null;
  /** 5.8 강림: 내려앉는 중인 영웅 uid·자리·내려앉는 시각 */
  descent?: { uid: number; to: Vec2; land: number; next: number } | null;
}

export interface AllyState {
  commanderId: Id;
  /** AI 아군 사령관의 고유 장치 상태 (3.9). 예전 저장에는 없다 */
  mechanic?: MechanicState;
  level: number;
  alloy: number;
  ether: number;
  buildable: Id[];
  produceNext: number;
  producing: { unitId: Id; left: number } | null;
  /** 5.1.3 다음 차례 병력이 에테르 때문에 막혀 기다린 시간(초) */
  etherWait?: number;
  skills: SkillSlotState[];
  mode: AllyMode;
  thinkTimer: number;
  skillTimer: number;
  /** 5.168 자원 거점을 차지하러 간 병력: 어디로, 언제부터 */
  party?: { id: Id; since: number };
  /** 차지하지 못해 미뤄 둔 거점 → 다시 살펴볼 시각 */
  partySkip?: Record<Id, number>;
}

/* ──────────────────────── 세이브 (영구 상태) ──────────────────────── */

export const CURRENT_SAVE_VERSION = 2 as const;

/** (3.20) 지휘 숙련 배분: 사령관별 1·2·3번 갈래 점수 */
export interface MasteryPoints { troops: number; command: number; signature: number }

export interface CommanderProgress { level: number; exp: number; /** (1.4) 고른 교리 */ doctrine?: Id;
  /** (3.20) 지휘 숙련 점수 배분 */ mastery?: MasteryPoints;
  /** (3.44.1) 숙련을 마지막으로 바꾼 때 (기기 연동에서 나중 것을 따른다) */ masteryAt?: string }
export interface MissionRecord {
  clears: number;
  bestTimeSec: number | null;
  firstClearedAt: string | null;
  /** 무한 모드 최고 기록(막은 웨이브 수) */
  bestWaves?: number;
  /** (5.163) 성공한 가장 높은 난이도. 예전 판에서 깬 작전은 알 수 없으면 없다 */
  bestDifficulty?: Difficulty;
}

export interface SaveSettings {
  defaultSpeed: 1 | 2;
  screenShake: boolean;
  /** 0~1 */
  sfxVolume: number;
  /** 왼손잡이용 독 위치 반전 */
  dockSide: 'right' | 'left';
  /** (1.5) 부대 색 (cosmetics.ts 의 id). 생략 = 사령관 색 */
  unitColor?: string;
}

/** (1.5) 누적 기록 */
export interface SaveRecords {
  battles: number;
  wins: number;
  kills: number;
  /** 전투한 시간 합 (초) */
  playSeconds: number;
  /** 사령관별 승리 수 */
  winsBy: Record<Id, number>;
  /** (4.77) 표적 지휘관을 켜고 이긴 수 (사령관별) */
  markedWinsBy?: Record<Id, number>;
  /** 내 플레이 기록 (3.18): 판마다 한 줄, 최근 것부터 최대 300판 */
  history?: PlayLog[];
  /** (4.15) 원정: 끝까지 해낸 횟수, 한 원정에서 가장 많이 이긴 작전 수 */
  expeditionsDone?: number;
  expeditionBest?: number;
  /** 심연 등반: 가장 높이 돌파한 층 (전체·사령관별), 끝낸 등반 수 */
  abyssBest?: number;
  abyssBestBy?: Record<Id, number>;
  abyssRuns?: number;
  /** 5.20 개척 지도: 끝낸 지도 수, 정복한 수, 한 지도에서 가장 많이 점령한 지역 수 */
  frontierRuns?: number;
  frontierConquests?: number;
  frontierBest?: number;
  /** 외전 아레나 전적: 최근 판부터 최대 300판 */
  arena?: ArenaLog[];
}

/** 외전 아레나 한 판 */
export interface ArenaLog {
  /** 끝난 시각 (ISO) · 맵 · 영웅 · 이겼나 */
  at: string; m: Id; c: Id; w: boolean;
  /** 걸린 시간(초) · 처치 · 쓰러짐 · 도움 · 레벨 */
  t: number; k: number; d: number; s: number; l: number;
  /** 난이도 (0.2.0 부터. 없으면 보통) */
  g?: 'easy' | 'normal' | 'firm' | 'hard';
  /** 판 안에서 해낸 일 (0.25.0 부터: src/arena/mastery.ts 의 Feat) */
  x?: string[];
  /** 특별 규칙 (0.27.0 부터: src/arena/modes.ts. 없으면 정규전) */
  r?: string;
  /** 판 돌아보기를 줄여 적은 글 (최근 판에만: src/arena/review.ts) */
  v?: string;
  /** 관문 돌파(r 이 gate)의 한 줄: 깬 관문 수 · 오늘의 관문이면 그날 · 고른 축복 (src/arena/gates.ts) */
  q?: { n: number; day?: string; b?: string[] };
  /** 판 끝의 내 영웅 수치: 병사 막타 · 영웅에게 준 피해 · 받은 피해 (영웅 과제에 쓴다. 없으면 모두 0: src/arena/mastery.ts) */
  n?: number[];
}

/** 플레이 한 판 기록 (3.18). 저장 크기를 줄이려 짧은 이름을 쓴다 */
export interface PlayLog {
  /** 끝난 시각 (ISO) */
  at: string;
  /** 미션 · 주력 사령관 · AI 아군(없으면 생략) */
  m: Id; c: Id; a?: Id;
  d: Difficulty;
  o: 'victory' | 'defeat' | 'retreat';
  /** 걸린 시간(초) · 끝난 때 기지 내구도(0~1) · 처치 수 · 고유 장치 사용 횟수 */
  t: number; b: number; k: number; u: number;
  /** 오늘의 작전 · 무작위 전장 */
  daily?: boolean; rnd?: boolean;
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
    /** (4.10) 데이터로 산 부대 색 id */
    ownedColors?: Id[];
    /** (4.10) 연구 밖(훈련소·부대 색)에 쓴 데이터 누계. 기기 간 합치기에 쓴다 */
    spent?: number;
  };
  commanders: Record<Id, CommanderProgress>;
  loadout: Loadout;
  missions: Record<Id, MissionRecord>;
  settings: SaveSettings;
  /** (1.5) 누적 기록. 없으면 0 */
  records?: SaveRecords;
  /** (1.5) 이룬 도전 과제: id → 이룬 날짜(ISO) */
  achievements?: Record<Id, string>;
  /** (4.12) 오늘의 일일 목표 진행. 날이 바뀌면 새로 */
  dailyGoals?: { date: string; progress: Record<Id, number>; done: Id[] };
  /** (4.15) 진행 중인 원정. 끝나거나 실패하면 지운다 */
  expedition?: ExpeditionSave;
  /** 진행 중인 심연 등반. 끝나면 지운다 */
  abyss?: AbyssSave;
  /** 5.20 진행 중인 개척 지도. 끝나면 지운다 */
  frontier?: FrontierSave;
}

/** 5.20 개척 지도: 지역을 점령해 거점까지 간다 */
export interface FrontierSave {
  /** 지도를 만든 난수 */
  seed: number;
  /** 지역들: 종류(거점은 없음)·땅·작전. 지도를 만들 때 정해 둔다 */
  nodes: Array<{ id: Id; kind?: 'mine' | 'spring' | 'yard' | 'watch' | 'fort' | 'lab'; biome: string; missionId: Id }>;
  /** 가진 지역 (본진 'home' 포함, 점령한 순서) */
  owned: Id[];
  /** 남은 보급 신호 */
  signals: number;
  difficulty: Difficulty;
  /** 치른 전투 수 */
  battles: number;
  /** 지금 치려고 고른 지역 */
  target?: Id;
}

/** 심연 등반: 층을 하나씩 오른다. 병력·기지 내구가 다음 층으로 이어지고, 유물이 쌓인다 */
export interface AbyssSave {
  /** 시작할 때 정한 난수 (작전·변수·유물 후보를 정함) */
  seed: number;
  /** 지금 치를 층 (1부터) */
  floor: number;
  /** 이번 층 작전 */
  missionId: Id;
  /** 지나온 층의 작전 (오래된 것부터) */
  history: Id[];
  /** 가진 유물 (고른 순서) */
  relics: Id[];
  commanderId: Id;
  difficulty: Difficulty;
  /** 다음 층으로 가져갈 것. hp 는 0~1 비율 */
  carry: { baseHp: number; units: Array<{ defId: Id; hp: number }> };
  /** 층을 이긴 뒤 아직 유물을 고르지 않았다 */
  awaitingRelic?: boolean;
}


/** (4.15) 원정: 작전 몇 개를 이어서 치른다. 병력·기지 내구가 다음 작전으로 이어진다 */
export interface ExpeditionSave {
  /** 시작할 때 정한 난수 (보급 후보를 정함) */
  seed: number;
  missionIds: Id[];
  /** 지금 치를 작전 번호 (0부터) */
  stage: number;
  commanderId: Id;
  difficulty: Difficulty;
  /** 다음 작전으로 가져갈 것. hp 는 0~1 비율 */
  carry: { baseHp: number; units: Array<{ defId: Id; hp: number }>; alloy: number; ether: number };
  /** 고른 보급 id (단계 순서대로) */
  picks: Id[];
  /** 작전을 이긴 뒤 아직 보급을 고르지 않았다 */
  awaitingSupply?: boolean;
  /** (4.21) 시작할 때 산 출격 보급품: 원정의 모든 작전에 적용 */
  sortie?: Id[];
}

/**
 * (2.0) v2: 1.4~1.5 에서 선택 항목으로 붙였던 기록·도전 과제를 정식 항목으로.
 * 사령관별 교리(CommanderProgress.doctrine)와 부대 색(settings.unitColor)도 v2 의 일부.
 */
export interface SaveDataV2 extends Omit<SaveDataV1, 'saveVersion' | 'records' | 'achievements'> {
  saveVersion: 2;
  records: SaveRecords;
  achievements: Record<Id, string>;
}

/** 최신 세이브 타입 별칭. 버전이 오르면 이 줄만 바꾼다 */
export type SaveData = SaveDataV2;

/* ──────────────────────── 전투 실행 상태 (엔진 전용) ──────────────────────── */

export type GameSpeed = 0 | 1 | 2;   // 0 = 전술 일시정지

/** 유닛 조종 주체: 플레이어 / AI 아군 사령관 / 적 AI */
/** defense = 플레이어가 지은 방어 시설 (선택·이동 명령 대상이 아니다) */
export type Controller = 'player' | 'allyAI' | 'enemyAI' | 'defense';

/** 유닛이 현재 수행 중인 명령 */
export type UnitOrder =
  | { type: 'idle' }
  | { type: 'move'; pos: Vec2 }                     // 이동만 (도중 교전 안 함)
  | { type: 'attackMove'; pos: Vec2 }               // 이동하며 마주친 적과 교전
  | { type: 'attack'; targetUid: number }           // 특정 대상 집중 공격
  | { type: 'advance'; pointId: Id; via?: Vec2; viaUntil?: number; holdUntil?: number; /** (5.178) 닿은 자리에 머문다 */ stay?: true } // (적 AI) 목표 지점으로 진격. (4.16) via 를 먼저 거치고, holdUntil 까지는 제자리
  | { type: 'followPath'; pathId: Id; index: number; /** 경로 이동 속도(px/초). 지정하면 웨이브 속도 대신 (추격 표적) */ speed?: number };

export interface UnitState {
  /** 5.132 포격을 피하는 중: until 에 back 명령으로 돌아간다 (to 는 피하는 이동 명령) */
  dodge?: { until: number; to: UnitOrder; back: UnitOrder };
  /** 5.133 싣고 달아나는 조각 값 (starfall.ts) */
  carry?: number;
  /** (4.43) 영웅이 날아 내려앉은 출발점과 시각 (렌더러가 비행 연출에 쓴다) */
  /** 5.190 정전기 (폭풍족): 쌓인 전기 0~1 · 지난 틱의 자리 · 바람길 안에 있는 때 */
  volt?: number;
  voltPos?: Vec2;
  windUntil?: number;
  /** 5.191 전기 방벽 (이르마): 방벽이 끝나는 때 · 닿는 거리 · 초당 피해 · 방벽에 지져진 때 */
  wardUntil?: number;
  wardReach?: number;
  wardDps?: number;
  wardHitAt?: number;
  /** 5.192 질주하는 중 (라훈): 화면에서 몸을 낮추고 번개를 두른다 */
  dashing?: boolean;
  /** 5.193 대열에서 곁에 선 아군 수 · 어깨 맞대기 줄에 서 있다 · 새참으로 쉬는 중 (파수대) */
  rankN?: number;
  inLine?: boolean;
  snack?: { until: number; perSec: number };
  leapFrom?: Vec2;
  leapAt?: number;
  /** 4.77 어퍼컷에 맞아 떠오른 시각 (화면에서 잠깐 띄운다) */
  popAt?: number;
  /** 4.77 도발: 이 유닛만 노린다 (tauntUntil 까지) */
  tauntUid?: number;
  tauntUntil?: number;
  uid: number;
  defId: Id;
  side: Side;
  /** 조종 주체. 같은 player 진영이라도 AI 아군 사령관 병력은 'allyAI' (협동전) */
  controller: Controller;
  pos: Vec2;
  vel: Vec2;
  radius: number;        // 충돌 반경 (= visual.size)
  facing: number;        // 차체 방향(rad)
  turretAngle: number;   // 포탑 방향(rad) — 차체와 독립 회전
  hp: number;
  shield: number;
  cooldown: number;      // 다음 사격까지 남은 시간
  targetUid: number | null;
  /** 구조물(기지·코어) 공격 중이면 그 지점 id */
  targetPointId: Id | null;
  order: UnitOrder;
  spawnedAt: number;
  /** 연출용 타이머 (초, 0 으로 감쇠) */
  hitFlash: number;
  muzzleFlash: number;
  recoil: number;
  /** 5.59 묵직하게 맞은 순간(전투 시각)·밀리는 방향·세기(0~1). 화면에서만 쓴다: 전투 계산은 읽지 않는다 */
  jolt?: { at: number; dir: number; k: number };
  /** 5.59 묵직하게 친 순간: 무기가 닿은 자세에서 아주 잠깐 멈칫한다 (화면에서만 쓴다) */
  hitchAt?: number;
  /** 감속 장판 등: 이 시각까지 이동속도 × slowFactor */
  slowUntil: number;
  slowFactor: number;
  /** 4.50 시간 정지: 이 시각까지 받은 피해를 모아 두었다가(stasisBank) 풀릴 때 한꺼번에 받는다 */
  stasisUntil?: number;
  /** 4.84 귀환 집중: 이 시각까지 제자리에 서서 싸우지 않는다 */
  channelUntil?: number;
  stasisBank?: number;
  /** 4.51 비행 포격: 떠오른 시각과 내려오는 시각 (화면 높이 연출) */
  skyFrom?: number;
  skyUntil?: number;
  /** 4.70 유성락: 뛰어오른 자리·내려앉을 자리·시각 (화면 높이·이동 연출) */
  diveFrom?: Vec2;
  diveTo?: Vec2;
  diveAt?: number;
  diveLand?: number;
  /** 4.77 표적 지휘관의 정예 (화면에서 금빛) */
  elite?: boolean;
  /** 4.76.2 유성락 예비 도약: 궁극기 버튼을 누른 시각 (조준하는 동안 하늘에 떠 있다), 그때의 한 번 뛰기 길이(초) */
  diveHold?: number;
  diveHoldT?: number;
  /** (4.8) 냉기에 걸린 시각까지 (화면에서 서리 빛으로 보인다) */
/** 5.114 시구르: 도끼를 던져 두어 맨손 (그림용) */
  bareHands?: boolean;
  chilledUntil?: number;
  /** 5.13 공포 (오연): 이 시각까지 공격을 멈추고 fearFrom 에서 달아난다. 끝나면 겁먹음(받는 피해 +) */
  fearUntil?: number;
  /** 5.15 저울추 수호기: 지금 받는 피해를 이만큼 줄인다 (곁의 다친 아군 수로 0.5초마다 다시 셈) */
  weightGuard?: number;
  /** 5.23 신경 실 (실라): 이어진 실 가닥 수(최대 4)와 그만큼 줄어드는 받는 피해 비율 */
  nerveLinks?: number;
  nerveGuard?: number;
  /** 5.27 볼코바 교리 (요격망·자폭 드론): 드론마다 남은 체력 · 다시 생기는 때 (부서지거나 터진 드론). 그 교리 병력에만 있다 */
  droneHp?: number[];
  droneBack?: number[];
  /** 요격망 막기 불꽃 마지막 때 (그림 아끼기) */
  droneFxAt?: number;
  fearFrom?: Vec2;
  /** 5.16 틈 덫에 삼켜져 틈 속에 있다 (보이지 않고 맞지 않으며 움직이지 못한다). releaseAt 뒤 출구가 잠겨 있지 않으면 나온다 */
  riftHeld?: {
    who: MechanicOwner; releaseAt: number;
    /** 미로 교리: 삼킨 덫 자리(「돌려보내기」) · 삼킨 때(「모아 뱉기」) */
    trap?: Vec2; since?: number;
    /** 5.21 접힌 저편 (궁극기)으로 보내졌다: releaseAt 에 출구(toExit 이고 출구가 놓여 있으면) 또는 from 으로 돌아와 최대 체력 hpLoss 를 잃고 daze 초 어지럽다 */
    banish?: { from: Vec2; hpLoss: number; daze: number; toExit: boolean };
  };
  /** 5.16 어지러움 (미로): 이 시각까지 움직이지도 쏘지도 못한다 (굴절 사수가 더 세게 친다) */
  dazedUntil?: number;
  /** 5.108 비아토르의 병력: 쌓은 걸음 · 다음 걸음까지 걸은 거리 · 마지막으로 움직인 때 */
  steps?: { n: number; walked: number; restAt: number };
  /** 5.108 순례 중: 향하는 이정표와 설 자리 */
  march?: { id: number; at: number; x: number; y: number };
  /** 5.107 하겐이 진급시킨 병사: 계급(1 상병·2 하사·3 상사)과 이름 · 마지막 점호로 버텼는지 */
  rank?: { lv: number; name: string; at: number; stood?: boolean };
  /** 5.107 전원 차렷: 이때까지 한 번 버틴다 */
  rollCall?: number;
  /** 5.107 야전 진급: 쓰러뜨린 수 */
  fieldKills?: number;
  /** 5.106 나디르가 띄운 적: 이때까지 공중에 떠 있다 (움직이지도 쏘지도 못한다) */
  lofted?: { from: number; until: number };
  /** 5.104 잠 (레테). doze: 선잠(보스·길을 따라가는 적), hurt: 잠든 뒤 곧바로 맞은 피해 */
  dream?: { from: number; until: number; who: 'player' | 'allyAI'; hurt: number; doze: boolean };
  /** 5.104 이때까지 다시 잠들지 않는다 · 자장가 안에 머문 시간 · 메아리 그림을 마지막으로 그린 때 · 요람지기가 다시 재울 수 있는 때 */
  dreamGuard?: number;
  drowsy?: number;
  dreamEchoAt?: number;
  cradleAt?: number;
  /** 미로 「떠도는 덫」 교리: 틈 정찰기가 다시 적을 삼킬 수 있는 때 */
  mrRoamAt?: number;
  /** 베일 「후송 관문」 교리: 기지 관문 속에서 회복하는 중 · 마지막으로 물러난 때 */
  vlMend?: boolean;
  vlMendAt?: number;
  /** 5.16 접힌 길로 마지막에 건넌 시각 (곧바로 되건너지 않게) */
  foldedAt?: number;
  /** 5.14 울림 말뚝 곁: 이 시각까지 받는 피해 × (1 + stakeVuln), 숨지 못한다 */
  stakedUntil?: number;
  /** 아이언클레드 「관측 사격」 교리: 정찰차가 관측한 적 (이 시각까지) */
  spottedUntil?: number;
  stakeVuln?: number;
  /** 테레스 「사냥감 몰이」 교리: 노리던 적이 쓰러져 넘겨받을 집중 겹 (영웅) */
  trCarry?: number;
  /** 테레스 「짐승 굴」 교리: 말뚝이 내보낸 사냥짐승 uid · 다시 내보낼 때 (말뚝) / 지키는 말뚝 uid (사냥짐승) */
  trBeast?: number;
  trDenAt?: number;
  trDen?: number;
  /** 5.21 잠식 (에반): 쌓인 겹(최대 10)과 마지막으로 쌓인 때. 8초 동안 다시 맞지 않으면 모두 사라진다 */
  corrode?: { n: number; at: number };
  /** 5.31 증거 (카논): 쌓인 겹(최대 5)과 마지막으로 쌓인 때. 8초 동안 새로 쌓이지 않으면 모두 사라진다 */
  evidence?: { n: number; at: number };
  /** 5.31 판결 기입 (카논): 판결이 내려진 때와 내린 쪽 (그 뒤 5초 안에 쓰러지면 기록 보존) */
  verdictAt?: number;
  verdictWho?: MechanicOwner;
  /** 5.32 강박 (토니카): 다음 공격에 곱하는 배율 (쏘면 사라진다) · 팀파니가 칠 수 있는 때(강박 직후) */
  accent?: number;
  drumUntil?: number;
  /** 5.32 쉼표 (토니카): 이 때까지 공격하지 못한다 */
  hushUntil?: number;
  /** 5.32 크레셴도 (토니카): 쌓인 박 수 · 박마다 받는 피해 + · 상한 · 풀리는 때 */
  crescendo?: { n: number; per: number; max: number; until: number };
  /** 5.33 별의 용광로 (포르낙스): 벼린 단계 · 그 병력에 쓴 별 조각 · 벼려지는 중이면 끝나는 때 · 태양핵 부활을 썼는가 */
  forgeTier?: number;
  forgeSpent?: number;
  forgeUntil?: number;
  /** 5.101 판돈 걸기 (리코): 이때까지 쓰러지면 건 쪽에 자재 */
  wager?: { until: number; alloy: number; who: MechanicOwner };
  forgeRevived?: boolean;
  /** 그리트 「고철 껴입기」 교리: 덧대 입은 잔해 수 (장갑 +) · 「재기동」 교리: 한 번 다시 일어선 병력 */
  grtPlates?: number;
  grtRisen?: boolean;
  /** 마그나 「고철 요새」 교리: 수명이 다해도 무너지지 않는 소환 시설 */
  noExpire?: boolean;
  /** 카론 「망령 무리」 교리: 잔향 파동 자리에서 일어난 망령 */
  chaHost?: boolean;
  /** 포르낙스 「두루 벼리기」 교리: 이 병력에 걸린 군 단계 */
  forgeArmyEff?: number;
  /** 로코 「돌격 열차」 교리: 열차에 마지막으로 들이받힌 때 */
  ramHitAt?: number;
  /** 5.33 지금 걸려 있는 벼림 단계 (제 단계 + 불씨 나누기 + 초신성 단조). 강화 버프를 다시 걸 때 비교한다 */
  forgeEff?: number;
  /** 5.33 불씨 나누기로 받은 단계와 끝나는 때 */
  forgeShare?: { tiers: number; until: number };
  /** 5.34 야누 쌍둥이: 숨은 몸 (병종 · 체력 · 최대 체력 · 쓰러졌는가 · 궁극기로 나와 있으면 그 병력 uid) */
  twin?: { defId: Id; hp: number; maxHp: number; dead?: boolean; out?: number };
  /** 5.34 두 세계의 행군으로 나온 쌍둥이: 짝(숨은 몸의 주인) uid */
  jnOutOf?: number;
  /** 5.34 피신 (야누): until 까지 사라져 있고 초당 regen 회복 */
  jnRefuge?: { until: number; regen: number };
  /** 야누 「번갈아 서기」 교리: 마지막으로 혼자 짝과 바꾼 때 · 「겹친 몸」 교리: 숨은 몸의 다음 공격까지 */
  jnTurnAt?: number;
  /** 이온 「베어 낸 조각」 교리: 이온의 칼에서 떨어져 나온 칼날 조각 */
  ionCut?: boolean;
  jnStrikeCd?: number;
  /** 5.35 산악 보병: 다음에 작은 눈덩이를 굴릴 때 · 지금 말려 있는 눈덩이 id */
  snowAt?: number;
  snowBall?: number;
  /** 5.38 케흐트: 허물(미끼)이면 그 모양 · 투척수가 다음에 허물을 던질 때 · 겹껍질 거구가 벗은 껍질 수(0~2) */
  husk?: HuskShape;
  ktTossAt?: number;
  ktLayers?: number;
  /** 자르칸 「제자 가르치기」 교리: 제자가 센 주먹 수 */
  zkCombo?: number;
  /** 케흐트 「껍질 두르기」 교리: 몸에 두른 껍질 보호막 (사라지는 때 · 남은 양) · 「허물 분신」 교리: 허물에서 일어난 분신 */
  ktShell?: { until: number; amt: number };
  ktClone?: boolean;
  /** 5.37 거울판 (세실리아): 이 유닛이 거울판이면 그 규칙과 금 수. 엔진은 체력 대신 금을 센다 */
  mirror?: MirrorPlate;
  /** 5.36 루엔 식물: 누구의 것인가 · 자라기 시작한 때(단계는 지금 - born 으로 정한다) · 나무 시간 더한 초 · 상한에 세지 않는가 · 다음 열매 때 */
  ruPlant?: { who: MechanicOwner; born: number; extra: number; free?: boolean; fruitAt: number };
  /** 4.75 화상: 겹 수 · 꺼지는 때 · 다음 피해 때 */
  burnStacks?: number;
  burnUntil?: number;
  burnTick?: number;
  /** 이그나 「들불」 교리: 이 적이 다음에 곁으로 불을 옮길 수 있는 때 */
  ignSpreadAt?: number;
  /** 보레아 「얼음 참호」 교리: 0.25초 전 자리 · 제자리에 서 있은 시간 */
  borLX?: number;
  borLY?: number;
  borStill?: number;
  /** 보레아 「얼려 부수기」 교리: 이 적이 다시 얼어붙을 수 있는 때 */
  borFreezeAt?: number;
  /** 마렌 「물길」 교리: 0.25초 전 자리 */
  marLX?: number;
  marLY?: number;
  /** 베스파 교리로 빼앗은 숙주: 숙주 갈아타기(hop) · 길들인 숙주(tame, 시간이 다해도 풀리지 않는다) */
  vesHost?: 'hop' | 'tame';
  /** 실라 「얽어매기」 교리: 이 적에게 걸린 실 [병력 uid, 끝나는 때, ...] */
  slHooks?: number[];
  /** 스카디 「덫 사냥」 교리: 이 적을 얼린 얼음판 (그 얼음판의 until 값. 얼음판 하나에 한 번만 얼린다) */
  skaTrap?: number;
  /** 스카디 「덫 사냥」 교리: 얼음이 풀리는 때 */
  skaThaw?: number;
  /** 스카디 「썰매 길」 교리: 이 질주차가 다음에 얼음 길을 남길 때 */
  skaTrailAt?: number;
  /** 케일 「창 울타리」 교리: 마지막으로 움직인 때 · 울타리를 쳤는가 */
  hlvStillAt?: number;
  hlvBraced?: boolean;
  /** 린네아 「서리 갑옷」 교리: 넘친 회복이 쌓인 얼음 갑옷 (피해를 먼저 막는다) */
  linMail?: number;
  /** 4.75 열기 오라 다음 때 */
  heatAt?: number;
  /** 5.9 집중: 잇달아 쏜 대상 uid · 그 대상에게 잇달아 쏜 횟수 */
  focusUid?: number;
  focusHits?: number;
  /** 계산 완료된 최종 스탯 (modifier 적용 후) */
  stats: UnitStats;
  /** 구조물 대상 피해 배율 (siegeDamage 스탯 결과) */
  siegeMul: number;
  /** 일시 버프 (스킬 등) */
  /** key 가 있으면 같은 key 버프는 하나만 유지(오라) */
  /** 5.2 보스가 받은 궁극기 비례 피해 합 (상한 계산용) */
  ultPct?: { since: number; sum: number };
  buffs: Array<{ modifiers: StatModifier[]; until: number; key?: string; /** 걸린 시각 (변이 변태 연출용) */ since?: number; /** 4.45 걸려 있는 동안 평타 탄을 이것으로 바꾼다 (과부하 폭주) */ projectile?: ProjectileDef; /** 5.99 어느 스킬이 걸었나 (그림에만 쓴다) */ from?: Id }>;
  /** (1.3) 보스 단계 (지난 단계 수) */
  /** (5.178) 스러지기 시작했다 */ withered?: true;
  phase?: number;
  /** (3.3) 바위를 돌아가는 길: 목표(gx,gy)와 남은 꺾이는 점들 */
  path?: { gx: number; gy: number; pts: Vec2[]; /** (5.12) 길을 찾을 때 길판의 구멍 표지 */ k?: string };
  /** (3.3) 길을 못 찾았을 때 다시 찾아볼 시각 */
  pathRetryAt?: number;
  /** 5.157.1 막혀 서 있는지 재는 자리와 때 (목표가 바뀌거나 움직이면 새로 잰다) */
  stall?: { x: number; y: number; at: number; gx: number; gy: number };
  /** 5.157.1 이때까지 아군 포탑·시설 사이로 빠져나간다 */
  squeezeUntil?: number;
  /** (3.8) 잔향 분신: 이 시각에 사라진다 */
  expireAt?: number;
  /** (3.8) 잔향 분신이면 true (반투명하게 그리고, 잔해·파동·병력 수에서 뺀다) */
  echo?: boolean;
  /** (4.22) 베스파가 숙주 장악으로 빼앗은 꼭두각시면 true (echo 와 함께 켠다. 분홍 빛으로 그린다) */
  infested?: boolean;
  /** (3.5) 위상 회피를 다시 쓸 수 있는 시각 */
  phaseReadyAt?: number;
  /** (3.5) 마지막으로 위상 관문을 지난 시각 */
  gateAt?: number;
  /** (1.3) 다음 졸개 낳는 시각 */
  /** 5.5 잠복 중 (심층족): 땅속에 숨어 있다. 움직이거나 쏘면 풀린다 */
  burrowed?: boolean;
  /** 5.5 마지막으로 쏜 시각 (잠복 판정) */
  firedAt?: number;
  /** 5.8 영웅이 마지막으로 쓴 스킬·궁극기 (그림이 동작을 고른다: id 는 스킬 id 또는 'ult') */
  cast?: { id: string; at: number };
  /** 5.8 내리꽂기 높이를 따로 줄 때 (3D 높이 단위, 없으면 DIVE_HEIGHT). 강림은 트와일라잇이 떠 있는 높이까지 솟는다 */
  diveH?: number;
  /** 5.5 매복 표식·5.6 혈흔 추적: 다음 잠복 첫 공격에 더하는 피해 비율과 기절(초). 쏘면 사라진다 */
  ambush?: { bonus: number; stun: number };
  /** 5.5 굴로 이동 중: at 에 (x, y) 로 나온다 */
  tunnelTo?: { x: number; y: number; at: number; /** 5.6 들어간 자리·시각 (화면의 땅속 흙더미 길) */ fx?: number; fy?: number; t0?: number; dustAt?: number };
  /** 5.6 땅속에서 솟아 나온 시각 (화면에서 땅을 뚫고 올라온다) */
  emergedAt?: number;
  /** 오드라 「굴 기습」 교리: 이 때까지의 첫 공격이 매복 일격 */
  odrSurprise?: number;
  /** 오드라 「굴 둥지」 교리: (입구) 다음에 굴벌레가 깨는 때 · (굴벌레) 입구에서 깬 것 */
  odrHatchAt?: number;
  odrHatched?: boolean;
  /** 우르샤 「떠도는 촉수」 교리: (촉수) 다음에 옮겨 갈 수 있는 때 · 옮겨 간 횟수 */
  ursHopAt?: number;
  ursHops?: number;
  /** 우르샤 「떠도는 촉수」 교리: 이 촉수가 감은 적 */
  ursHeld?: number;
  /** 크쉬르 「연이은 사냥」 교리: 이 시각까지의 다음 공격은 매복 일격 */
  kshPounce?: number;
  /** 아이언클레드 「급속 전개」 교리: 펴고 나서 아직 쏘지 않았다 (첫 탄 두 배) */
  icFirst?: boolean;
  /** 우르샤 「끌어당기는 손」 교리: (적) 다시 끌려올 수 있는 때 */
  ursPullAt?: number;
  /** 5.6 혈흔 추적 표식: until 까지 느려지고(slow) 숨지 못한다. 크쉬르 병력은 이 적에게 빨리 달려들고(haste) 더 세게 친다(damage) */
  blood?: { until: number; slow: number; haste: number; damage: number };
  /** (3.34) 이 시각까지 숨어 있다: 적은 VEIL_REVEAL 안에서만 노린다 */
  veiledUntil?: number;
  /** 숨었을 때 드러나는 거리 (없으면 VEIL_REVEAL) */
  revealAt?: number;
  /** 은신 병종이 쏜 뒤 드러나 있는 시각 */
  exposedUntil?: number;
  /** 5.194 칼릭스: 주석(받는 피해가 는다) · 펼친 책이 도는 동안 받은 피해 · 도는 돌판 · 이어 읽기로 맞는 중 */
  /** 6.2 아나포라: 맞받아치기(받은 피해의 share 를 때린 적에게) · 빈 종루가 다음에 울릴 수 있는 때 · 돌려주는 그림을 낸 때 */
  giveBack?: { until: number; share: number };
  tollAt?: number;
  answerFxAt?: number;
  /** 7.0 플루비아: 큰 몸에 담긴 병력 수 · 합치거나 나뉜 때 · 넘치는 잔이 끝나는 때 */
  poured?: number;
  pouredAt?: number;
  brimUntil?: number;
  /** 6.4 바칸트: 입은 갑옷 · (갑옷이) 달려가는 상대 · 마지막으로 달린 때 · 근무 교대가 끝나는 때 · 눈이 부신 때와 공격 수 · 궁극기의 빛 갑옷 */
  worn?: WornArmor[];
  vcGoal?: { uid: number; until: number; back: UnitOrder; guard?: true };
  runAt?: number;
  reliefUntil?: number;
  glareUntil?: number;
  glareN?: number;
  dress?: { left: number; max: number; until: number; hitAt?: number };
  /** 6.3 요람: 이때까지 다시 침대에 담기지 않는다 · 등불이 마지막으로 고친 때(그림용) */
  coldUntil?: number;
  lampAt?: number;
  /** 6.1 에딕트 「예외 조항」 (그림용) */
  exemptUntil?: number;
  noted?: { until: number; amt: number; main?: boolean };
  /** 5.195 모스가 대신 맞은 줄을 마지막으로 그린 때 */
  stoodAt?: number;
  bookBank?: number;
  slabsUntil?: number;
  chained?: boolean;
  /** 4.47 결투 중: 상대(partner)에게 받는 피해 × partnerMul, 다른 적에게 받는 피해 × otherMul (until 까지) */
  duel?: { partner: number; until: number; partnerMul: number; otherMul: number };
  /** 4.47 이 시각까지 피해를 받지 않는다 (버티기) */
  invulnUntil?: number;
  /** 4.47 버티기를 이번 목숨에 이미 썼다 */
  lastStandUsed?: boolean;
  /** 5.8 부활의 빛을 이미 썼다 */
  revived?: boolean;
  /** 셀린 고치 재생 교리: 마지막으로 고치가 된 시각 (한 병력은 SEL_COCOON_AGAIN 초에 한 번) */
  selCocoonAt?: number;
  /** 출격 보급품 「충격 흡수판」을 이미 썼다 */
  sortieGuard?: boolean;
  /** 5.8 마지막으로 피해를 받은 시각 (성광 보호막 재충전) */
  hurtAt?: number;
  /** 4.47 근접 휩쓸기를 한 시각 (3D 휘두르기 연출용) */
  swingAt?: number;
  /** 5.9 내리치기 예약: at 초에 dir 쪽 부채꼴을 친다 */
  pendingCleave?: { at: number; dir: number; targetUid: number | null; mul: number };
  /** 5.9 지난 내리치기 방향 */
  lastSlamDir?: number;
  nextSpawnAt?: number;
  /** (1.3) 낳아 준 유닛 */
  parentUid?: number;
  /** 5.11 땅속 길로 지나는 중 (피해를 받지 않는다) */
  passage?: boolean;
  /** 5.11 땅속 길을 다시 쓸 수 있는 시각 */
  passageReadyAt?: number;
  /** 5.11 내뻗어 준 뿌리 구조물 uid · 다음 내뻗기 시각 · 지난 체력 단계 수 */
  sproutOf?: number;
  sproutAt?: number;
  sproutStage?: number;
  /** 5.11 굴벌레 보스: 이 시각까지 땅속에 잠겨 있다 · 다음에 잠길 시각 */
  submergedUntil?: number;
  submergeAt?: number;
  /** (5.12) 굴벌레 보스: 솟은 뒤 이 시각까지 제자리에서 숨을 고른다 */
  restUntil?: number;
  /** 5.11 다음 맥동 시각 */
  pulseAt?: number;
  /** 제자리에 멈춰 있은 시간(초) */
  stillFor: number;
  /** 진형 유지 중 (stillFor ≥ HOLD_SECONDS) */
  holding: boolean;
  /** 공성 모드 상태와 전환 남은 시간 */
  siegeState: 'mobile' | 'deploying' | 'sieged' | 'packing';
  siegeTimer: number;
  /** (5.1.2) 자동 공성: 공성 중 쏠 대상이 없던 시간(초). 일정 시간 넘으면 자동으로 푼다 */
  siegeIdle?: number;
  /** 공성 해제가 끝나면 실행할 명령 (공성 중에 이동 명령을 받은 경우) */
  pendingOrder: UnitOrder | null;
  /** 다음 대상 탐색 시각 (매 틱 탐색하지 않기 위함) */
  retargetAt: number;
  /** 마지막으로 나를 때린 유닛 (제자리 대기 중 사거리 밖에서 맞으면 반격하러 간다) */
  lastAttacker: number | null;
  /** (3.30) 제자리 대기를 시작한 자리. 알아서 교전하러 나갔다가 끝나면 여기로 돌아온다 */
  post?: Vec2;
  /** (3.30) 사거리 밖에서 나를 쏜 적 (반격하러 가는 중) */
  chaseUid?: number | null;
  /** 웨이브로 등장한 유닛이면 그 웨이브 id (통과 집계용) */
  waveId: Id | null;
}

export interface ProjectileState {
  id: number;
  ownerUid: number;
  side: Side;
  from: Vec2;
  pos: Vec2;
  target: Vec2;          // 발사 시점의 목표 좌표 (유도하지 않음 → 회피 가능)
  targetUid: number | null;
  targetPointId: Id | null;
  damage: number;
  siegeMultiplier: number;
  /** (4.8) 서리 기원 냉기: 맞은 적을 이만큼 느리게 */
  chill?: number;
  /** 5.190 정전기: 맞은 자리에서 곁의 적에게 옮겨붙는 피해 비율 */
  volt?: number;
  /** (4.9) 파쇄: 느려진 적에게 피해 × (1 + shatter) */
  shatter?: number;
  /** 4.75 화상 겹 */
  burn?: number;
  /** (4.13) 흡혈 비율 */
  lifesteal?: number;
  def: ProjectileDef;
  progress: number;      // 0~1
  trail: Vec2[];
  /** 착탄 처리 완료 여부. 빔·레일은 착탄 후 fade 초 동안 잔상으로 남는다 */
  impacted: boolean;
  fade: number;
}

export type ParticleKind = 'spark' | 'smoke' | 'debris' | 'ember' | 'ring' | 'flash';

export interface ParticleState {
  kind: ParticleKind;
  pos: Vec2;
  vel: Vec2;
  life: number;
  maxLife: number;
  size: number;          // ring 은 최종 반경
  color: string;
  drag: number;          // 초당 속도 감쇠 비율(0~1)
  /** 5.150.1 폭탄이 아닌 자리: 번쩍임은 하얗게 덮지 않고, 연기는 그리지 않는다 */
  blow?: true;
}

/** 시간을 두고 진행되는 효과 (지연 폭발·포격·장판·방벽·빔·강하 예고 등) */
/** 5.103 벨켄이 튼 화구. p: 압력, due: 저절로 터질 때, last: 마지막으로 터진 때 */
export interface VentState { x: number; y: number; born: number; p: number; due?: number; last?: number }
/** 5.102 라엘이 띄운 별 */
export interface SkyStar { x: number; y: number; born: number; until: number }
/** 5.101 리코의 패 여섯 종류 */
export type CardKind = 'sword' | 'shield' | 'boot' | 'heart' | 'coin' | 'bomb';

export interface ActiveEffectState {
  /** 5.102 별똥별: 떨어지는 그림을 이미 띄웠다 */
  starShown?: boolean;
  /** 5.101 주사위 폭탄: 굴린 눈 */
  dice?: number[];
  id: number;
  effect: Effect;
  side: Side;            // 시전 진영
  pos: Vec2;
  dir: number;           // line 조준 방향(rad)
  elapsed: number;
  /** kind 별 진행 카운터 (발사한 포탄 수, 경과한 틱 수 등) */
  ticks: number;
  /** barrier 의 남은 내구도 */
  hp: number;
  /** skillTweak.effectScale */
  scale: number;
  done: boolean;
  sourceSkillId?: Id;
  /** 5.97 그림 전용: 포격의 낱발이 어느 스킬에서 나왔는지 (색·땅 자국만 고른다. 규칙에는 쓰지 않는다) */
  drawId?: Id;
  /** 그림에서 떨어지는 포탄·빛기둥 없이 바닥만 그린다 (땅에서 솟는 스킬) */
  plain?: true;
  /** 4.45 이 유닛 몸에서 나가는 효과: 유닛을 따라 움직이고, 화면에서는 가슴 높이에서 뻗는다 */
  fromUid?: number;
  /** 5.156 노리는 포격이 지금까지 겨눈 적의 번호 (겨눈 만큼 되풀이해 들어 있다) */
  aimed?: number[];
  /** 4.75 광선이 이미 화상을 건 적 */
  burned?: number[];
  /** 4.77 광선이 이미 밀어낸 적 */
  pushed?: number[];
  /** 4.75 기름 웅덩이에 불이 붙어 터진 때(elapsed). 그림이 보도록 잠깐 더 남았다가 사라진다 */
  ignited?: number;
  /** 5.16 접힌 길의 끝점 (처음 틱에 정한다) */
  foldTo?: Vec2;
  /** 5.21 접힌 저편: 빨려 들어간 적의 자리·크기 (그림용: 소용돌이로 빨려 드는 모습) */
  pulled?: Array<{ x: number; y: number; r: number }>;
  /** 4.48 궁극기에서 나온 효과 (보스 피해 절반) */
  ult?: boolean;
  /** 4.49 궁극기에서 부른 병력의 주인 (AI 아군 궁극기는 AI 아군 병력으로) */
  owner?: MechanicOwner;
  /** 5.32 크레셴도: 마지막으로 센 박 번호 */
  beat?: number;
}

export interface PointState {
  id: Id;
  owner: Side | null;
  captureProgress: number;   // -1(적) ~ +1(아군)
  hp: number | null;         // 파괴 가능한 지점만
  hitFlash: number;
  /** 방어포 재사격까지 남은 시간 */
  cooldown: number;
}

export interface SkillSlotState {
  skillId: Id;
  source: 'main' | 'deputy';
  cooldownLeft: number;
  /** 마지막 사용 때 정해진 전체 재사용 시간 (쿨타임 표시용) */
  cooldownTotal?: number;
  /** 레벨 보상(skillTweak)으로 정해진 재사용 배율·효과 배율. 생략 시 1 */
  cooldownMul?: number;
  effectScale?: number;
}

/** 5.110 홀씨 떼 (누비). (tx,ty) 는 가는 곳, (sx,sy) 는 떠난 곳 */
export interface SporeFlock {
  id: number; who: 'player' | 'allyAI'; x: number; y: number; tx: number; ty: number; sx: number; sy: number; moving: boolean;
  pollen: number; cap: number; power: number; r: number; at: number; sentAt: number;
  /** 순풍이 끝나는 때 · 마지막으로 모은 때 · 나눠 준 때 */
  windUntil?: number; eatAt?: number; giveAt?: number;
  /** 빠른 등기: 이번에 스친 적 · 남기고 가는 씨앗: 직전에 안에 있던 적 */
  passed?: number[]; near?: Array<{ uid: number; x: number; y: number }>;
}

/** 5.190 바람길 (타마르): (x,y) 에서 ang 쪽으로 len, 양옆 half. eye 면 (x,y) 를 가운데로 한 반경 half 의 원 */
export interface StormWind { id: number; who: 'player' | 'allyAI'; x: number; y: number; ang: number; len: number; half: number; at: number; until: number; speed: number; slow: number; push?: number; attack?: number; eye?: true }
/** 5.192 질주 (라훈): home 은 달리기 시작한 자리, n 은 스친 횟수, trail 은 지난 자리 */
export interface BoltDash { who: 'player' | 'allyAI'; uid: number; at: number; until: number; home: Vec2; goal: Vec2 | null; n: number; last: number; hit: Record<number, number>; safe: Vec2; trail: Array<{ x: number; y: number; at: number }> }
/** 5.191 피뢰침 (이르마): 모은 번개 charge/full. on 은 등에 멘 병력 */
export interface BoltRod { id: number; who: 'player' | 'allyAI'; x: number; y: number; at: number; charge: number; full: number; gather: number; reach: number; damage: number; blast: number; stun: number; struckAt: number; fedAt: number; on?: number }
/** 5.190 폭풍족 그림: 옮겨붙는 번개 · 떨어지는 작살 · 전기가 차는 병력 · 돛 · 뜨는 적 · 벼락 */
/** 5.193 도르의 줄: (x, y) 가 앞줄 가운데, ang 쪽으로 나아간다. slots 는 줄 안의 자리(앞 f · 옆 l) */
export interface Phalanx { id: number; who: 'player' | 'allyAI'; x: number; y: number; ang: number; at: number; goAt: number; backAt: number; until: number; gone: number; slots: Array<{ uid: number; f: number; l: number }>; half: number; doc?: 'wide' | 'wall' | 'plough'; hit: Record<number, number>; pushed: number }
/** 5.193 파수대 그림: 줄에 드는 병력 · 발 구르기 · 새참 · 성문이 닫힘 */
export interface StoneFx { kind: 'mark' | 'stomp' | 'snack' | 'shut'; x: number; y: number; at: number; r: number; uid?: number; ang?: number }
/** 6.2 따라 하기 (아나포라): 들은 스킬 (오래된 것부터, 서로 다른 넷까지) · 메아리 셈 겹 */
export interface HeardSkill { skillId: Id; effects: Effect[]; scale: number; by: 'player' | 'allyAI'; shape: SkillTargeting }
export interface MimicState { heard: HeardSkill[]; n: number; until: number; mods?: StatModifier[] }
export interface MimicFx { kind: 'hear' | 'sing' | 'choir' | 'count' | 'shout' | 'echo' | 'still' | 'guard' | 'answer' | 'toll' | 'again'; x: number; y: number; tx?: number; ty?: number; at: number; r: number; sec?: number; uid?: number; who?: 'player' | 'allyAI' }
/** 7.0 플루비아: 그림 · 얕은 여울 */
export interface PourFx { kind: 'flow' | 'merge' | 'split' | 'seep' | 'inflow' | 'fall' | 'brim' | 'sea' | 'surge' | 'ebb'; x: number; y: number; at: number; r: number; tx?: number; ty?: number; uid?: number }
export interface Shoal { x: number; y: number; r: number; at: number; until: number; slow: number; heal: number }
/** 6.4 바칸트: 누가 입고 있는 갑옷 */
export interface WornArmor { who: 'player' | 'allyAI'; uid: number; hp: number; maxHp: number; armor: number; x: number; y: number; at: number; hitAt?: number }
export interface WearFx { kind: 'call' | 'on' | 'off' | 'break' | 'guard' | 'lances' | 'relief' | 'glare' | 'burst'; x: number; y: number; at: number; r: number; sec?: number; uid?: number; dir?: number; len?: number }
/** 6.3 냉동실 (요람): 침대에 누운 병력 · 야간 순찰 교리의 공격력 */
export interface ColdState { beds: Array<{ unitId: Id; at: number }>; night?: StatModifier[]; nightN?: number }
export interface ColdFx { kind: 'sleep' | 'wake' | 'bell' | 'coolant' | 'name'; x: number; y: number; at: number; r: number; sec?: number; uid?: number }
/** 6.1 명령문 (에딕트) */
export type WritAim = 'near' | 'big' | 'hurt';
export type WritAct = 'shoot' | 'guard' | 'chase';
export interface WritState { aim: WritAim; acts: WritAct[]; since: number; lockUntil: number; editUntil: number; /** 궁극기 뒤로 쌓인 값이 가득 남아 있다 */ kept: number; full?: boolean; sig?: string; mods?: StatModifier[]; boostUntil?: number; boost?: number; hurryUntil?: number }
export interface WritFx { kind: 'write' | 'full' | 'line' | 'seal' | 'reread'; x: number; y: number; at: number; r: number; uid?: number; who?: 'player' | 'allyAI' }
/** 5.194 익힌 적 (칼릭스): 종류(오래된 것부터) · 종류마다 쓰러뜨린 수 · 잊은 수 */
export interface StudyNotes { kinds: string[]; kills: Record<string, number>; forgot: number; at?: number }
export interface SwapFx { kind: 'swap' | 'land' | 'come' | 'rock' | 'gather' | 'take' | 'give'; x: number; y: number; x2?: number; y2?: number; at: number; r: number; uid?: number }
export interface StudyFx { kind: 'read' | 'gasp' | 'press' | 'note' | 'open' | 'chain' | 'shut'; x: number; y: number; at: number; r: number; uid?: number }
export interface StormFx { kind: 'arc' | 'harpoon' | 'charge' | 'sail' | 'lift' | 'bolt' | 'feed' | 'burst' | 'spear' | 'streak' | 'news'; x: number; y: number; x2?: number; y2?: number; at: number; r: number; k?: number; uid?: number }

/** 5.109 오로라 장막 (이바르). ang 은 장막이 보는 쪽(적 쪽), half 는 길이의 절반 */
export interface AuroraCurtain {
  id: number; who: 'player' | 'allyAI'; x: number; y: number; ang: number; half: number; at: number; until: number;
  boost: number; guard: number; damage: number; freeze: number;
  /** 적 uid → 다시 얼릴 수 있는 때 */
  hit: Record<number, number>;
  /** 겹친 하늘 · 밀려가는 빛(1초에 나아가는 거리) · 깨지는 하늘 · 궁극기의 장막 */
  layer?: boolean; drift?: number; shatter?: boolean; ult?: boolean;
  litAt?: number;
}

export interface BattleState {
  missionId: Id;
  /** 5.157.1 지도 크기 (진형 자리가 밖으로 나가지 않게) */
  area?: { w: number; h: number };
  loadout: Loadout;
  time: number;              // 경과 시간(초, 게임 시간)
  outcome: 'running' | 'victory' | 'defeat';
  /** 패배 이유 (결과 화면 표시용) */
  endReason: string | null;
  resources: ResourceCost;
  units: UnitState[];
  projectiles: ProjectileState[];
  particles: ParticleState[];
  /** 이번 프레임에 날 소리들. 화면 쪽(audio/sfx.ts)이 매 프레임 꺼내 가며 비운다 */
  sounds: SoundEvent[];
  effects: ActiveEffectState[];
  /** 5.99 방금 끝난 강화·회복·방해 (그림에만 쓴다): 걸리는 즉시 effects 에서 빠져 화면이 읽을 틈이 없었다 */
  casts?: Array<{ at: number; e: ActiveEffectState }>;
  points: Record<Id, PointState>;
  objectiveIndex: number;
  objectiveCompletedAt: Record<Id, number>;
  /** 현재 목표가 시작된 시각 (버티기 목표의 기준) */
  objectiveStartedAt: number;
  /** 진행 중인 전투 업그레이드 (한 번에 하나) */
  upgradeResearch: { upgradeId: Id; timeLeft: number; total: number; paid: ResourceCost } | null;
  /** 예약된 업그레이드 (비용은 예약할 때 미리 냄, 취소하면 전액 환불) */
  upgradeQueue: Array<{ upgradeId: Id; paid: ResourceCost }>;
  /** 5.181 살 만한 업그레이드가 있는데 연구가 놀기 시작한 시각 */
  upgradeIdleAt?: number;
  /** 바닥에 떨어진 자재 잔해 (아군이 지나가면 회수) */
  salvage: Array<{ pos: Vec2; amount: number; until: number }>;
  /** 이번 전투에서 번 자재 (출처별, 설명 창·결과용) */
  earned: { base: number; nodes: number; salvage: number; waves: number };
  /** 떠오르는 숫자 (+12, 공세 격퇴 보급 등) */
  floatTexts: Array<{ pos: Vec2; text: string; age: number; big: boolean }>;
  /** 주력 사령관의 고유 장치 상태 (AI 아군 것은 ally.mechanic) */
  mechanic: MechanicState;
  /** 5.125 내가 스킬을 쓴 횟수 (자동 포함, 결과 화면용) */
  skillUses?: number;
  /** 4.48 궁극기 게이지 (주력 'player' · AI 아군 'allyAI'). 해금이 안 됐거나 궁극기가 없으면 없음 */
  ult?: Partial<Record<MechanicOwner, UltState>>;
  /** 4.50 이번 판에 쓰러진 가장 강한 적들 (에코 궁극기 '망자의 행렬'용, 최대 12) */
  ultFallen?: Array<{ defId: Id; hp: number }>;
  /** 4.51 진행 중인 궁극기 동작 (모함 통과·비행 포격·거신 폭주) */
  ultRuns?: UltRun[];
  /** 5.84 격벽 (마르타): 서 있거나 밀고 나가는 벽 */
  walls?: BulkWall[];
  /** 5.84 열하루째가 켜져 있다 */
  eleventhOn?: boolean;
  /** 5.15 천칭(아우레아)이 전장에 있다: 피해가 날 때 접시를 채운다 */
  scalesOn?: boolean;
  /** 5.21 잠식 탄을 쏘는 병력이 전장에 있다 (없으면 피해마다 공격자를 찾지 않는다) */
  corrodeOn?: boolean;
  /** 아우레아 「빚 받아 내기」 교리: 적 uid → 내 병력에게 준 피해 (왼쪽 접시를 비우면 지운다) · 「짐 나눠 지기」 그림 간격 */
  auDebt?: Record<number, number>;
  auShareFx?: number;
  /** 5.29 어미의 방패 교리 (브란): 켜져 있으면 damageUnit 이 거신 곁 병력의 피해를 나눈다 */
  brnShieldOn?: boolean;
  /** 셀린 교리 (플레이어 주력만): 고치 재생 · 급성 변이 · 포식 재생 (selinDoc.ts) */
  selDoc?: 'cocoon' | 'surge' | 'feast';
  /** 셀린 교리 셈 (시험·측정용): 고치가 된 수 · 포식 회복 수 */
  selStats?: { cocoons: number; feasts: number };
  /** 5.21 포자 폭풍의 기억 (에반 궁극기): 이 시각까지 잠식이 mul 배로 쌓이고, 쓰러진 적의 겹이 곁(pass)으로 옮는다 */
  corrodeStorm?: { until: number; mul: number; pass: number };
  /** 5.29 브란 교리: 거신 uid·마지막 자리, 짓밟기 판정(다음 시각·걸음 시작점·적마다 밟힌 때), 긴급 탈출 조종석, 셈(밟은 수·살린 조종석·대신 받은 피해) */
  brnDoc?: {
    heroUid: number | null; lastPos?: Vec2; next: number; stepFrom?: Vec2; hit: Record<number, number>; pruneAt?: number;
    pod?: { uid: number; until: number }; fxAt?: number; chargeAt?: number; charges?: number; stomps: number; saved: number; shared: number;
  };
  /** 5.28 표적 감염 교리 (에반): 지금 잠식을 쌓고 있는 단 하나의 적과 마지막으로 쌓은 때 */
  evMark?: { uid: number; at: number };
  /** 5.28 숙주화 교리 (에반): 잠식이 가득 찬 채 쓰러져 곧 내 편 감염 병사로 일어날 자리 */
  evHosts?: Array<{ defId: Id; pos: Vec2; at: number }>;
  /** 5.22 군집 폭풍 (볼코바 궁극기): 이 시각까지 owner 병력의 드론 사격이 mul 배 */
  droneStorm?: { until: number; mul: number; owner: MechanicOwner };
  /** 5.23 신경 실 (실라): 쪽마다 지금 이어진 실(uid 짝을 납작하게)과 번개 그물·동기화 상태 */
  nerve?: Partial<Record<MechanicOwner, NerveNet>>;
  /** 5.23 신경 실을 다시 잇는 다음 때 */
  nerveNext?: number;
  /** 5.24 선로 깔기 (로코): 쪽마다 깔린 선로 하나와 그 위를 오가는 열차 */
  rails?: Partial<Record<MechanicOwner, RailTrack>>;
  /** 5.31 판결 기입 (카논): 지금 기입된 판결들 (적마다 하나) */
  verdicts?: VerdictMark[];
  /** 5.31 판결이 내려진 자리 그림 (짧게 남는다). 엔진 계산에는 쓰지 않는다 */
  verdictHits?: Array<{ x: number; y: number; at: number; uid: number; big: boolean; ult?: boolean; boss?: boolean }>;
  /** 5.31 판결문 낭독 (궁극기): 읽은 자리·반지름·때 (그림만) */
  verdictReading?: { x: number; y: number; r: number; at: number; until: number };
  /** 5.31 판결 기입 병력 오라(인장 수호자·낭독 사제)를 다시 셀 때 */
  verdictAuraAt?: number;
  /** 5.32 토니카 박자 그림 (짧게 남는다): 강박 공격·포르티시모·쉼표·음표 자리. 엔진 계산에는 쓰지 않는다 */
  tempoFx?: Array<{ x: number; y: number; at: number; kind: 'wave' | 'sweep' | 'drum' | 'ff' | 'hush' | 'note' | 'round'; r: number; dir?: number; len?: number }>;
  /** 5.114 시구르: 쓰러지는 나무 (그림도 이것을 읽는다) · 짧은 기록 */
  trees?: Array<{ who: 'player' | 'allyAI'; x: number; y: number; dir: number; len: number; width: number; start: number; fall: number; until: number; damage: number; stun: number; slow: number; hit: boolean }>;
  axeFx?: Array<{ kind: 'throw' | 'land' | 'pull' | 'catch' | 'chop' | 'roar'; at: number; x: number; y: number; r: number; x2?: number; y2?: number; k?: number; uid?: number }>;
  /** 5.113 무영: 그림이 읽는 짧은 기록 (탈이 터짐·탈 던지기·맴돌기·추임새) */
  maskFx?: Array<{ kind: 'burst' | 'toss' | 'whirl' | 'cheer'; at: number; x: number; y: number; r: number; face: 0 | 1 | 2; x2?: number; y2?: number; k?: number; uid?: number }>;
  /** 5.112 카야: 구른 자리의 연막 · 그림이 읽는 짧은 기록 (한 발·현상금·올가미·구르기·멀리서 온 한 발) */
  smokes?: Array<{ x: number; y: number; r: number; at: number; until: number; range: number }>;
  bountyFx?: Array<{ kind: 'shot' | 'pay' | 'lasso' | 'roll' | 'far'; at: number; x: number; y: number; x2?: number; y2?: number; r?: number; k?: number; uid?: number }>;
  /** 5.110 누비의 홀씨 떼 · 떨어지는 소포와 남긴 씨앗 · 싹 · 재채기하는 적 */
  flocks?: SporeFlock[];
  podSeeds?: Array<{ x: number; y: number; r: number; at: number; born: number; damage: number; sprout?: { duration: number; dps: number; slow: number } }>;
  sprouts?: Array<{ x: number; y: number; r: number; at: number; until: number; dps: number; slow: number }>;
  sneezes?: Array<{ uid: number; next: number; left: number; every: number; stun: number; damage: number }>;
  /** 5.110 누비 그림 (짧게 남는다). 엔진 계산에는 쓰지 않는다 */
  sporeFx?: Array<{ x: number; y: number; at: number; kind: 'gift' | 'deliver' | 'pass' | 'pod' | 'seed' | 'sneeze' | 'dust' | 'wind' | 'breeze' | 'bloom'; r: number; k: number; uid?: number }>;
  /** 5.190 타마르의 바람길 · 떨어질 작살 · 회오리 */
  winds?: StormWind[];
  /** 5.191 이르마의 피뢰침 · 예고한 벼락 */
  rods?: BoltRod[];
  /** 5.192 라훈의 질주 · 번개 걸음이 남긴 길 */
  dashes?: BoltDash[];
  /** 5.193 도르: 밀고 나가는 줄 · 솟은 이랑 · 짧게 남는 그림(계산에는 쓰지 않는다) */
  phalanxes?: Phalanx[];
  /** 6.2 아나포라: 들은 스킬 · 조금 뒤 한 번 더 부를 것(긴 메아리) · 한 번 더 울릴 탄착(먼 골짜기) · 그림 */
  mimic?: { player?: MimicState; allyAI?: MimicState };
  mimicQueue?: Array<{ at: number; who: 'player' | 'allyAI'; heard: HeardSkill; x: number; y: number; power: number }>;
  ringQueue?: Array<{ at: number; side: Side; x: number; y: number; r: number; damage: number; siege: number; uid: number }>;
  mimicFx?: MimicFx[];
  /** 7.0 조용히 빠진 병력: 쓰러지는 그림을 그리지 않는다 (engine/gone.ts) */
  gone?: Array<{ uid: number; at: number }>;
  /** 7.0 플루비아: 얕은 여울 · 그림 */
  shoals?: Shoal[];
  pourFx?: PourFx[];
  /** 6.4 바칸트: 입혀진 갑옷들 · 눈부신 적이 있는 때 · 그림 */
  worn?: WornArmor[];
  glareUntil?: number;
  wearFx?: WearFx[];
  /** 6.3 요람: 냉동실 · 그림 */
  coldRoom?: { player?: ColdState; allyAI?: ColdState };
  coldFx?: ColdFx[];
  writ?: { player?: WritState; allyAI?: WritState };
  underline?: { uid: number; until: number; from: number };
  writFx?: WritFx[];
  study?: { player?: StudyNotes; allyAI?: StudyNotes };
  /** 5.195 모스: 연출 기록 · 던져서 남은 바위 */
  swapFx?: SwapFx[];
  boulders?: Array<{ x: number; y: number; r: number; at: number; until: number; guard: number }>;
  studyFx?: StudyFx[];
  furrows?: Array<{ x: number; y: number; x2: number; y2: number; half: number; at: number; until: number; slow: number }>;
  stoneFx?: StoneFx[];
  boltTrails?: Array<{ x: number; y: number; x2: number; y2: number; r: number; at: number; until: number; next: number; dps: number; slow: number; uid: number }>;
  boltCalls?: Array<{ x: number; y: number; r: number; at: number; from: number; damage: number; stun: number; who: 'player' | 'allyAI' }>;
  harpoons?: Array<{ x: number; y: number; r: number; at: number; damage: number; pull: number; to: Vec2 }>;
  twisters?: Array<{ id: number; x: number; y: number; ang: number; speed: number; r: number; at: number; until: number; dps: number; slow: number; lift: number; held: number[] }>;
  /** 5.190 폭풍족 그림 (짧게 남는다). 엔진 계산에는 쓰지 않는다 */
  stormFx?: StormFx[];
  /** 5.109 이바르의 장막 · 떨어질 고드름 · 하얀 밤 */
  curtains?: AuroraCurtain[];
  icicles?: Array<{ x: number; y: number; r: number; at: number; damage: number; freeze: number }>;
  whiteNights?: Array<{ x: number; y: number; r: number; at: number; until: number; range: number; slow: number }>;
  /** 5.109 이바르 그림 (짧게 남는다). 엔진 계산에는 쓰지 않는다 */
  skyFx?: Array<{ x: number; y: number; at: number; kind: 'pass' | 'ice' | 'icicle' | 'kettle' | 'warm' | 'break' | 'fall'; r: number; k: number; uid?: number; ang?: number }>;
  /** 5.108 비아토르의 샘 */
  springs?: Array<{ x: number; y: number; r: number; at: number; until: number; heal: number; guard: number }>;
  /** 5.108 비아토르 그림 (짧게 남는다): 이정표·도착·돌아옴·지팡이·빛. 엔진 계산에는 쓰지 않는다 */
  wayFx?: Array<{ x: number; y: number; at: number; kind: 'stone' | 'bless' | 'back' | 'staff' | 'light'; r: number; k: number; uid?: number }>;
  /** 5.107 하겐 그림 (짧게 남는다): 진급·버팀·이름·구령·사격·처치·점호. 엔진 계산에는 쓰지 않는다 */
  rankFx?: Array<{ x: number; y: number; at: number; kind: 'promote' | 'stand' | 'name' | 'order' | 'volley' | 'kit' | 'roll'; r: number; k: number; uid?: number }>;
  /** 5.106 나디르: 떠 있는 적·끌어당김을 쓴 적이 있다 · 던져서 날아가는 무리 · 끌어당기는 자리 */
  gravOn?: boolean;
  gravThrows?: Array<{ who: MechanicOwner; uids: number[]; go: Array<{ uid: number; x: number; y: number; tx: number; ty: number }>; fx: number; fy: number; x: number; y: number; at: number; land: number; radius: number; damage: number; mass: number; skipped?: boolean }>;
  gravPulls?: Array<{ x: number; y: number; r: number; until: number }>;
  /** 5.106 나디르 그림 (짧게 남는다): 띄움·던짐·떨어짐·끌어당김·짓누름·가벼움·뒤집힘. 엔진 계산에는 쓰지 않는다 */
  gravFx?: Array<{ x: number; y: number; tx?: number; ty?: number; at: number; kind: 'lift' | 'throw' | 'land' | 'pull' | 'press' | 'light' | 'rise' | 'fall'; r: number; k: number }>;
  /** 5.105 해시계나 메리디아의 그림을 쓴 적이 있다 */
  dialOn?: boolean;
  /** 5.105 메리디아 그림 (짧게 남는다): 세움·정오·종·태엽·한낮·차양·시각·열두 시. 엔진 계산에는 쓰지 않는다 */
  dialFx?: Array<{ x: number; y: number; at: number; kind: 'raise' | 'noon' | 'chime' | 'wind' | 'flare' | 'awning' | 'hour' | 'twelve'; r: number; ang: number }>;
  /** 5.104 잠든 적이 있거나 레테의 그림이 남아 있다 */
  dreamOn?: boolean;
  /** 5.104 레테 그림 (짧게 남는다): 잠듦·깸·가위눌림·메아리·속삭임·찢김·단잠·새벽. 엔진 계산에는 쓰지 않는다 */
  dreamFx?: Array<{ x: number; y: number; tx?: number; ty?: number; at: number; kind: 'sleep' | 'wake' | 'mare' | 'echo' | 'hush' | 'tear' | 'rest' | 'dawn'; r: number }>;
  /** 5.103 벨켄 그림 (짧게 남는다): 트임·닫힘·터짐·이어짐·돋움·김·용암덩이. 엔진 계산에는 쓰지 않는다 */
  ventFx?: Array<{ x: number; y: number; tx?: number; ty?: number; at: number; kind: 'open' | 'close' | 'burst' | 'link' | 'stoke' | 'steam' | 'bomb'; r: number; p: number }>;
  /** 5.102 라엘 그림 (짧게 남는다): 떠오름·이어짐·짐·떨어짐·별똥별·별빛. 엔진 계산에는 쓰지 않는다. land: 떨어지기까지(초) */
  starFx?: Array<{ x: number; y: number; at: number; kind: 'rise' | 'link' | 'fade' | 'drop' | 'meteor' | 'shower' | 'fly'; r: number; land?: number; /** fly: 옮겨 갈 자리 */ to?: Vec2 }>;
  /** 5.101 리코 그림 (짧게 남는다): 편 패·깨진 판·주사위·판돈·당첨. 엔진 계산에는 쓰지 않는다. n: 주사위 눈 또는 편 세기, land: 떨어지기까지(초) */
  cardFx?: Array<{ x: number; y: number; at: number; kind: 'play' | 'bust' | 'slip' | 'die' | 'bigDie' | 'wager' | 'jackpot'; r: number; n?: number; land?: number; cards?: CardKind[]; uid?: number }>;
  /** 5.32 돌림노래 (토니카): 다음 스킬을 한 번 더 울릴 준비 (쪽마다) */
  roundArm?: Partial<Record<MechanicOwner, { power: number; at: number; delay?: number }>>;
  /** 5.32 돌림노래: 다시 울릴 스킬들 (때가 되면 같은 자리에서 power 세기로) */
  roundQueue?: Array<{ at: number; who: MechanicOwner; skillId: Id; effects: Effect[]; pos: Vec2; dir: number; scale: number }>;
  /** 5.33 포르낙스 그림 (짧게 남는다): 벼리기·별 조각·불꽃·망치·담금질 끝·불씨 나누기 자리. 엔진 계산에는 쓰지 않는다 */
  forgeFx?: Array<{ x: number; y: number; at: number; kind: 'forge' | 'shard' | 'flare' | 'hammer' | 'quench' | 'share' | 'core'; r: number; n?: number; uid?: number }>;
  /** 5.33 벼림·모루가 쓰이는 판인가 (피해 계산에서 빨리 건너뛰려고) */
  forgeOn?: boolean;
  anvilOn?: boolean;
  /** 5.33 별똥 망치가 지금 때리는 중 (그 피해로 쓰러진 적은 조각 곱절) */
  forgeDouble?: boolean;
  /** 5.34 야누 그림 (짧게 남는다): 층 바꾸기·위상 파열·겹침·피신·쌍둥이 나옴 자리. 엔진 계산에는 쓰지 않는다 */
  januFx?: Array<{ x: number; y: number; at: number; kind: 'swap' | 'burst' | 'overlap' | 'refuge' | 'back' | 'twin' | 'fall'; r: number; layer?: 'light' | 'shade'; uid?: number }>;
  /** 5.34 쌍둥이 병력이 있는 판인가 (피해 계산에서 빨리 건너뛰려고) */
  januOn?: boolean;
  /** 5.35 그리다 눈덩이: 굴러가는 눈덩이들 */
  snowballs?: Snowball[];
  /** 마렌 「물길」 교리: 젖은 칸(칸 번호 → 마르는 때) */
  marWet?: Record<number, number>;
  /** 5.35 그리다 그림 (짧게 남는다): 부서짐·급속 동결·걷어차기·풀려남·보스에 막힘. 엔진 계산에는 쓰지 않는다 */
  snowFx?: Array<{ x: number; y: number; at: number; kind: 'crash' | 'burst' | 'kick' | 'release' | 'boss' | 'stop'; r: number }>;
  /** 5.38 케흐트 허물: 지도 위 허물 (오래된 것부터) */
  husks?: Husk[];
  /** 5.38 케흐트 독 가루 구름 */
  poisonClouds?: PoisonCloud[];
  /** 5.38 케흐트 그림 (짧게 남는다): 허물 벗음·깨짐·사라짐·껍질 벗음. 엔진 계산에는 쓰지 않는다 */
  huskFx?: Array<{ x: number; y: number; at: number; kind: 'shed' | 'break' | 'fade' | 'layer' | 'toss'; r: number; uid?: number }>;
  /** 5.37 세실리아 거울판이 서 있는가 (피해 계산에서 빨리 건너뛰려고) · 만화경이 걸려 있는 동안 (끝나는 때, 튀는 거리, 배율) */
  mirrorOn?: boolean;
  kaleido?: { until: number; range: number; mul: number };
  /** 5.37 세실리아 그림 (짧게 남는다): 되돌림·튕김(빛줄기 a→b) · 빛 모으기 · 깨짐 · 닦기 · 눈부심. 엔진 계산에는 쓰지 않는다 */
  mirrorFx?: Array<{ ax: number; ay: number; bx: number; by: number; at: number; kind: 'reflect' | 'bounce' | 'kaleido' | 'flare' | 'charge' | 'shatter' | 'polish' | 'glare' | 'dazzle'; r: number }>;
  /** 5.36 루엔 그림 (짧게 남는다): 심기·자람·시듦·꺾임·덩굴·옮김·한꺼번에 핌·열매. 엔진 계산에는 쓰지 않는다 */
  ruFx?: Array<{ x: number; y: number; at: number; kind: 'plant' | 'grow' | 'wither' | 'fall' | 'snare' | 'move' | 'bloom' | 'fruit'; r: number; stage?: number }>;
  /** 5.22 드론 레이저 그림 (짧게 남는 선). 엔진 계산에는 쓰지 않는다 */
  droneZaps?: Array<{ ax: number; ay: number; bx: number; by: number; at: number; big?: boolean; /** 쏜 병력 (3D 레이저가 그 병력의 드론에서 나간다) */ u?: number }>;
  /** 5.22 드론 사격 다음 차례 */
  droneNext?: number;
  /** 5.27 군집 사냥 교리 (볼코바): 플레이어 드론이 몰려간 적 uid */
  droneHunt?: number;
  /** 레녹스 「낙하 충격」 교리: 곧 내려찍을 자리 (at 시각에 터진다) */
  lxDrops?: Array<{ at: number; x: number; y: number; uid: number }>;
  /** 아르케 「알 낳기」 교리: 쓰러진 병력이 남긴 알 (at 에 새끼가 깬다) */
  arcEggs?: Array<{ x: number; y: number; at: number; born: number }>;
  /** 베스파 「생기 나누기」 교리: 다음에 불빛을 그려도 되는 때 (너무 잦지 않게) */
  vesShareFx?: number;
  /** 실라 「아픔 나누기」 교리: 다음에 불빛을 그려도 되는 때 */
  slShareFx?: number;
  /** 그리트·로코·마그나 교리: 횟수 세기 (시험·측정용) */
  docTally?: Record<string, number>;
  /** 크쉬르 「사냥터」 교리: 매복 표식 자리에 남은 사냥터 */
  kshGrounds?: Array<{ x: number; y: number; r: number; until: number }>;
  /** 자르칸 교리 기록: 맞받아치기로 마지막 투지 오른 때 · 그 횟수 · 투지 폭발 횟수 · 제자 어퍼컷 횟수 */
  zkDoc?: { struckAt: number; struck: number; bursts: number; pupil: number };
  /** 루엔 「산울타리」 교리: 이번 틱 이어진 덤불 쌍 (uid). 그림이 읽는다 */
  ruHedges?: Array<[number, number]>;
  /** 루엔 「깨어나는 숲」 교리: 나무에서 깨어난 고목 수 */
  ruWoke?: number;
  /** 케흐트 교리 기록: 두른 껍질 · 깨진 껍질 · 굴러간 허물 · 일어난 분신 수 */
  ktDoc?: { shells: number; broken: number; rolled: number; clones: number };
  /** 로건 「성채 방벽」 교리: 성채 uid → 편 방벽 효과 id / 깨진 뒤 다시 펼 수 있는 시각 */
  lgWalls?: Record<number, number>;
  lgWallRest?: Record<number, number>;
  /** 로건 「성채 진격」 교리: 성채 uid → 마지막으로 움직인 시각 */
  lgMoved?: Record<number, number>;
  /** 모르간 「지뢰 매설」 교리: 묻힌 지뢰 (at 부터 밟히면 터진다) · 공병 uid → 다음에 묻을 시각 · 터진 수 */
  mgMines?: Array<{ x: number; y: number; at: number; born: number }>;
  mgLay?: Record<number, number>;
  mgMineHits?: number;
  /** 스카디 「썰매 길」 교리: 질주차가 남긴 얼음 길 조각 */
  skaTrail?: Array<{ x: number; y: number; until: number }>;
  /** 케일 「마을의 부름」 교리: 다음 창잡이까지 모은 처치 수 · 지금까지 달려온 창잡이 수 */
  hlvKills?: number;
  hlvCalled?: number;
  /** 케일 「연속 돌격」 교리: 잇달아 다시 찬 돌격 수 */
  hlvChain?: number;
  /** 케일 「연속 돌격」 교리: 가장 길게 이어진 연속 돌격 (측정용) */
  hlvChainMax?: number;
  /** 오르 「시간 고리」 교리: 펼쳐 둔 고리 (안에서 쓰러질 병력을 되돌린다. used 는 이미 되돌린 병력 uid) */
  /** 이온 「베어 낸 조각」 교리: 이온이 쓰러뜨린 수 */
  ionCuts?: number;
  orrLoops?: Array<{ x: number; y: number; r: number; until: number; left: number; used: number[] }>;
  /** 5.8 승천 레벨 (엑스마키나: 20레벨 뒤 경험치로 끝없이 오른다). 외형·화면 표시용 */
  ascension?: Partial<Record<'player' | 'allyAI', number>>;
  /** 출격 보급품 고급·최상급 규칙 (sortieFx.ts) */
  sortieFx?: SortieFxState;
  /** 4.56 최근에 쓰러진 내 병력 (망자의 행진용, 20초만 기억) */
  graves?: Array<{ defId: Id; who: 'player' | 'allyAI'; at: number; maxHp: number }>;
  /** (4.28) 영웅형 사령관 유닛 */
  heroes?: Partial<Record<'player' | 'allyAI', HeroState>>;
  /** (3.20) 지휘 숙련 배분 (전용 장치 수치에 반영). 3.20 저장에는 숫자(고유 특성 점수)로 남아 있을 수 있다 */
  mastery?: { player?: MasteryPoints | number; allyAI?: MasteryPoints | number };
  /** (3.45) 범위 성장 배수: 레벨·숙련으로 스킬·장치 반경이 넓어진다. 없으면 1 (예전 저장) */
  areaMul?: { player?: number; allyAI?: number };
  /** 4.81 궤도 레이더: 지점 id → 다음 포격 시각 */
  relicNext?: Record<Id, number>;
  /** (4.86) 다음 궤도 포격 시각 */
  orbitalNext?: number;
  /** 11장 새어 나오는 굶주림: 다음 촉수 시각과 다음에 노릴 편 */
  seepNext?: number;
  seepFoe?: Side;
  /** 5.11 땅 밑 규칙 (땅속 길·무너지는 굴·뿌리 번짐). 화면도 이것을 읽는다 */
  p3?: Phase3State;
  /** 5.44 움직이는 전장 (다리·벽·빛바람·빛길) */
  fw?: FieldWorksState;
  /** 4.81 시설별 마지막으로 본 주인 (빼앗고 빼앗길 때 무전) */
  relicOwner?: Record<Id, Side | null>;
  /** (3.48) 작전 변수: 공세 규모·간격 배율 */
  waveMods?: { count?: number; time?: number };
  /** 4.77 표적 지휘관: 공세마다 정예가 따라온다 */
  marked?: boolean;
  /** (4.83) 작전이 정한 표적 지휘관 공세 간격 */
  markedWaveGap?: number;
  /** 낙하 중인 강하 포드 (who: 누구의 신호기로 내리는가, 없으면 플레이어) */
  drops: Array<{ unitId: Id; pos: Vec2; at: number; total: number; who?: MechanicOwner;
    /** 발키리 교리로 떨어지는 포드 (valkyrieDoc.ts): 궤도 회수·일제 강하·직격 강하. cd = 궤도 회수를 다시 쓸 수 있는 시각 */
    vk?: 'recall' | 'wave' | 'strike'; cd?: number }>;
  /** 발키리 「궤도 회수」 교리: 궤도에 올라가 있는 병사 (at 에 포드가 떨어지기 시작) */
  vkOrbit?: Array<{ unitId: Id; at: number; cd: number }>;
  /** 발키리 「일제 강하」 교리: 궤도에 모인 병력과 첫 병력이 모이기 시작한 시각 */
  vkHold?: { units: Id[]; since: number };
  /** 아스테르 교리: 전면 포격 다음 포탄 시각 · 함선 증원이 내려앉을 자리 */
  /** 5.124 기지 경보: 마지막으로 잰 본기지 내구 · 마지막으로 맞은 시각 · 경보음을 울린 횟수 */
  baseAlarm?: { hp: number; hitAt: number; raised: number };
  /** 5.123 기지 엄호: 다음 포탄 시각 */
  baseGuardNext?: number;
  astDoc?: { next: number; drops?: Array<{ x: number; y: number; at: number }> };
  /** 아스테르 교리 집계 (시험·측정용) */
  astStats?: { covers?: number; shells?: number; reinf?: number };
  /** 세라프 「드론 사출」 교리: 사출하는 기체 uid → 다음 사출 시각 (next: 시계 정리 시각) */
  srLaunch?: { next: number; at?: Record<number, number> };
  /** 세라프 교리 집계 (시험·측정용) */
  srStats?: { relays?: number; launched?: number };
  /** 발키리 교리 집계 (시험·측정용) */
  vkStats?: { recalled?: number; waves?: number; strikes?: number; struck?: number };
  /** (3.28) [건설]에서 고를 수 있는 방어 시설 (주력 사령관 기원별) */
  defenseIds?: Id[];
  /** 자동 생산·자동 스킬 (autoplay.ts). 목록이 비어 있으면 꺼진 것 */
  auto: {
    /** 자동으로 돌아가며 살 병종 (카드를 길게 눌러 넣고 뺀다) */
    produceSet: Id[];
    produceNext: number;
    /** 5.149.1 에테르를 남겨 두느라 차례를 건너뛴 병종이 처음 밀린 시각 (생산하면 지운다) */
    produceHeld?: Record<string, number>;
    /** 알아서 쓸 스킬 (스킬 버튼을 길게 눌러 넣고 뺀다) */
    skillSet: Id[];
    skillTimer: number;
    /** (4.26) 주력 사령관의 고유 장치도 알아서 쓴다 (AI 아군과 같은 판단, mechanicAI.ts) */
    mechanic?: boolean;
    mechanicTimer?: number;
    /** (4.68) 전투 업그레이드를 알아서 산다 (연구가 비어 있고 자원이 넉넉할 때) */
    upgrade?: boolean;
    upgradeTimer?: number;
  };
  /** 집결지: 새로 나온 병력이 여기로 합류. 후퇴 목적지이기도 하다. null = 기지 앞 */
  rally: Vec2 | null;
  difficulty: Difficulty;
  bonus: Record<Id, BonusStatus>;
  /** 무한 모드가 만들어 낸 웨이브 (데이터 웨이브와 같은 방식으로 처리) */
  dynamicWaves: WaveDef[];
  /** 무한 모드: 다음에 만들 웨이브 번호(1부터) */
  endlessNext: number;
  /** 전멸시킨 웨이브와 그 시각 */
  waveClearedAt: Record<Id, number>;
  /** 처치한 적 수 */
  kills: number;
  /** 이 전투에서 생산 가능한 병종 */
  buildable: Id[];
  /** 이미 스폰을 시작한 웨이브와 그 시작 시각 */
  waveStartedAt: Record<Id, number>;
  /** (4.16) 웨이브마다 정한 적 지휘 계획 */
  wavePlans?: Record<Id, { tactic: WaveTactic; pointId: Id; via?: Vec2; viaUntil?: number; holdUntil?: number }>;
  /** 웨이브별 이미 소환한 유닛 수 (그룹 순서대로 누적) */
  waveSpawned: Record<Id, number>;
  /** 목표(intercept) id 별 통과 허용 초과 집계 */
  leaks: Record<Id, number>;
  skills: SkillSlotState[];
  productionQueue: Array<{ unitId: Id; timeLeft: number }>;
  battleUpgrades: Record<Id, number>;
  /** AI 아군 사령관 (없으면 null) */
  ally: AllyState | null;
  /** 짓는 중인 방어 시설 (at 에 완성) */
  builds: Array<{ unitId: Id; pos: Vec2; at: number; total: number }>;
  /** 무전 자막: 전투 중 일어난 일을 짧은 말로 (최근 것만 유지) */
  radio: RadioLine[];
  /** 무전 판단용 기록: 이미 알린 일 */
  radioFlags: Record<string, true>;
  /** (4.14) 호송 수송대 상태 */
  convoy?: { uid: number; index: number; arrived: boolean; halted: boolean; alone?: boolean; /** 목적지에 닿아 전장을 떠났다 (leaveOnArrive) */ gone?: boolean };
  /** 5.4 외전: 땅에 떨어진 보급 상자 */
  crateSeq?: number;
  /** 5.133 떨어지는 중인 별 · 다음 별이 떨어질 때 · 다음 큰별 차례 */
  falling?: Array<{ pos: Vec2; r: number; damage: number; amount: number; warnAt: number; at: number; warned?: boolean; shown?: boolean; done?: boolean }>;
  starNext?: number;
  starBig?: number;
  crates?: Array<{ id: number; pos: Vec2; amount: number; until: number }>;
  /** 5.4 외전: 주워 모은 보급품 양 */
  haul?: number;
  /** 5.137 깃발 싸움 점수: 우리·상대, 막판(두 배)인가, 앞선 쪽, 상대가 다음에 판단할 때 */
  race?: { mine: number; theirs: number; late: boolean; lead: 'player' | 'enemy' | null; thinkAt: number };
  /** 5.147 수레 밀기: t 는 수레 자리(0 = 우리 쪽 끝, 1 = 상대 쪽 끝), v 는 지금 구르는 빠르기(초당, 상대 쪽이 +), mine·theirs 는 둘레의 힘 */
  push?: { t: number; v: number; mine: number; theirs: number; late: boolean; low: number; thinkAt: number };
  /** 5.128 줍지 못하고 사라진 보급품 양 */
  haulLost?: number;
  /** 5.4 외전: 지금 콤보·최고 콤보·마지막 처치 시각 */
  combo?: { n: number; best: number; lastAt: number };
  /** 철수 목표 상태: 빼낸 수(큰 병력은 여러 기로 센다), 영웅이 빠져나갔는가, 유닛별 지점 안에 머문 초 */
  escape?: { obId: Id; count: number; heroOut: boolean; dwell: Record<number, number>;
    /** (5.175) 수송선이 한 번 더 기다려 준 초 */ extra?: number };
  /** 5.176 봉화 이어달리기: 켜는 차례, 켠 수, 연료가 떨어지는 시각, 가장 적게 남았던 초 */
  torch?: { order: Id[]; lit: number; until: number; low: number };
  /** 철수 빛기둥 연출 (화면용, 잠깐 남는다) */
  evacFx?: Array<{ pos: Vec2; at: number }>;
  /** 추격 목표 상태: 표적 uid(아직 안 나왔으면 null), 호위 uid, 빠져나갔는가, 쓰러뜨렸는가, 경고했는가 */
  chase?: { obId: Id; uid: number | null; escorts: number[]; escaped: boolean; down: boolean; warned: boolean };
  /** 보스 연전 상태: 지금 단계, 살아 있는 보스 uid, 다음 보스가 나오는 시각 */
  bossRush?: { obId: Id; stage: number; uid: number | null; nextAt: number | null;
    /** (5.165) 보스 체력을 5초마다 잰 값과, 그사이 올랐는가 (화면의 「회복 중」. 싸움에는 영향이 없다) */
    seen?: { at: number; hp: number }; mending?: boolean };
  /** 전투 통계: 10초마다 한 번씩 기록 (결과 화면 그래프) */
  timeline: TimelineSample[];
  /** 조종 주체별 상시 수정자 (패시브·연구·레벨 보상·전투 업그레이드를 미리 합친 것) */
  modifiers: Record<Controller, StatModifier[]>;
  /** 결정적 난수 상태 (같은 시드 = 같은 전투) */
  rngState: number;
  /** 화면 흔들림 강도 0~1 (렌더러가 사용, 시뮬레이션이 감쇠) */
  shake: number;
  /** 화면 전체 화이트 플래시 0~1 */
  flash: number;
  /** 4.77 히트스톱: 이 전투 시각에 묵직한 일격이 들어갔다 (화면 루프가 아주 잠깐 멈춘다) */
  hitStopAt?: number;
  /** 5.141 적 보스가 마지막으로 쓰러진 자리와 시각 (이긴 순간 화면이 비출 곳) */
  bossFell?: { at: number; x: number; y: number };
  nextId: number;
}

/** cmd: 4.54 사령관 본인의 대사면 그 사령관 id (초상화와 함께 크게 띄운다) */
export interface RadioLine { at: number; who: string; text: string; tone: 'info' | 'good' | 'warn'; cmd?: Id }
export interface TimelineSample {
  t: number; army: number; foes: number; alloy: number; kills: number; baseHp: number;
  /** 5.148 수레 밀기: 그때 수레가 있던 자리 (0 = 우리 쪽 끝, 1 = 상대 쪽 끝) */
  tug?: number;
  /** 5.148 깃발 싸움: 그때의 점수 */
  score?: { mine: number; theirs: number };
}

/** HUD 상단 "다음 적 공세" 표시용 계산 결과 */
export interface WaveForecast {
  waveId: Id;
  label: string;
  direction: MapPointDef['direction'];
  secondsUntil: number;
  /** 등장 지점 월드 좌표 (화면 가장자리 표시·미니맵용) */
  pos: Vec2 | null;
  /** 5.167 땅속 길로 솟아 나온다 */
  under: boolean;
}

/* ──────────────────────── 렌더링 계약 (renderer ↔ UI) ──────────────────────── */

/** 카메라: 화면 중앙에 보이는 월드 좌표와 배율(1 = 월드 1px 가 CSS 1px) */
export interface Camera { x: number; y: number; zoom: number }

/** 캔버스 크기 (CSS px) 와 기기 픽셀 비율 */
export interface Viewport { width: number; height: number; dpr: number }

/** 시뮬레이션 상태가 아닌, 조작 중에만 보이는 표시물 */
export interface RenderOverlay {
  selected: ReadonlySet<number>;
  /** 범위 선택 상자 (화면 CSS px) */
  dragBox: { x0: number; y0: number; x1: number; y1: number } | null;
  /** 스킬 조준 미리보기 (월드 좌표) */
  aim: { pos: Vec2; dir: number; targeting: SkillTargeting; color: string; valid: boolean; zones?: Array<{ pos: Vec2; r: number }>;
    /** 3.37: 구역들을 하나로 합쳐 칠한다 (겹친 곳이 진해지지 않게) — 고유 장치 '놓을 수 있는 곳' */
    unionZones?: boolean; /** 5.193 손가락이 있던 자리 */ at?: Vec2;
    /** 4.75.1 방어 시설: 사거리 원은 늘 아군 색, 놓을 수 있는지는 가운데 발판(반지름)으로만 보인다 */
    footprint?: number;
    /** 5.160 이 모양 안에 든 상대를 표시하고 센다 (공격 스킬은 적, 회복·강화 스킬은 내 병력) */
    count?: 'foe' | 'ally';
    /** 5.161 고유 장치처럼 받을 상대를 따로 고르는 것: 모양 대신 이 목록을 센다 */
    targets?: () => UnitState[];
    /** 표시할 수 없는 상대(되살아날 병력)까지 더한 수 */
    tally?: () => number } | null;
  /** 이동/공격 명령 지점 표시 (age: 생성 후 경과 실제 시간 초) */
  markers: Array<{ pos: Vec2; age: number; kind: 'move' | 'attack' }>;
  /** 화면 정보 창들이 덮는 자리 (전장 화면 기준 CSS px). 지도 이름표를 이 밑에 그리지 않는다 */
  hud?: HudRect[];
  /** 5.196 공세 표시 단추의 자리 (지도 이름표가 그 밑에 깔리지 않게) */
  marks?: HudRect[];
}

export interface HudRect { x0: number; y0: number; x1: number; y1: number }

/** 상자(x0~x1, y0~y1)가 화면 정보 창과 겹치나 */
export function underHud(hud: HudRect[] | undefined, x0: number, y0: number, x1: number, y1: number): boolean {
  if (!hud) return false;
  for (const r of hud) if (x0 < r.x1 && x1 > r.x0 && y0 < r.y1 && y1 > r.y0) return true;
  return false;
}

/** 5.114 시구르가 던진 도끼: 날아가는 중(fly) · 꽂힘(set) · 돌아오는 중(back). f 는 떠난 자리, t 는 꽂힐 자리 */
export interface ThrownAxe { id: number; phase: 'fly' | 'set' | 'back' | 'done'; x: number; y: number; fx: number; fy: number; tx: number; ty: number; start: number; at: number; next: number; until: number; hit: number[] }

export interface RenderTheme { player: string; enemy: string }

/* ────────────────────────────── 소리 ────────────────────────────── */

export type SoundKind =
  | 'shotLight' | 'shotHeavy' | 'shotRail' | 'shotBeam' | 'shotMissile'
  | 'boomSmall' | 'boomBig' | 'deathSmall' | 'deathBig' | 'baseHit'
  | 'skill' | 'warn' | 'wave' | 'ready' | 'captureWin' | 'captureLose' | 'upgrade'
  | 'thrust' | 'suitShift' | 'slash' | 'duel' | 'ult'
  /** 5.57 맞는 소리: hit 에 적힌 무기 × 재질로 낸다 */
  | 'hit'
  /** 5.58 휘두르는 바람 소리 · 던지는 소리 · 불길 · 큰북 */
  | 'swing' | 'toss' | 'flame' | 'drum'
  /** 5.77 몸을 땅에 메치는 소리 · 맨몸으로 뛰어드는 소리 */
  | 'slam' | 'leap'
  /** 5.60 저격 · 대포 · 활 · 결정(유령) 탄 · 생물이 뱉는 탄 */
  | 'shotSniper' | 'shotCannon' | 'shotBow' | 'shotShard' | 'shotSpit'
  /** 5.152 빛 덩이 · 소리 물결 · 물줄기 · 무거운 것 던지기 */
  | 'shotGlow' | 'shotWave' | 'shotJet' | 'shotHurl'
  /** 5.190 번개 (폭풍족) */
  | 'zap';
/** 5.60 쓰러질 때 나는 소리의 몸 종류. 기계는 본래의 쓰러지는 소리를 쓴다 */
export type DeathBody = 'human' | 'beast' | 'wood' | 'crystal' | 'stone' | 'ghost';

/** 5.57 무엇으로 쳤나 */
export type HitWeapon = 'bullet' | 'shell' | 'beam' | 'blade' | 'blunt';
/** 5.57 무엇이 맞았나 (몸 재질) */
export type HitMaterial = 'metal' | 'flesh' | 'crystal' | 'stone' | 'ghost';
/** 5.77 때리는 느낌: 같은 무기 갈래라도 누가 때렸는지에 따라 소리가 다르다 (기사의 칼 ≠ 진동 칼날 ≠ 발톱) */
export type HitFeel = 'bullet' | 'dart' | 'shell' | 'beam' | 'burn' | 'vibro' | 'edge' | 'claw' | 'slam' | 'fist'
  /** 5.152 던진 것이 터지는 느낌: 산성 · 얼음 · 돌 · 빛 · 소리 물결 · 홀씨 · 물 */
  | 'acid' | 'ice' | 'rock' | 'glow' | 'wave' | 'puff' | 'water';
/** 5.77 세력 색: 맞는 소리 위에 얇게 얹는 울림 */
export type HitTone = 'light' | 'glass' | 'bio' | 'scrap' | 'frost' | 'void' | 'halo';
export interface HitSound { w: HitWeapon; m: HitMaterial; big: boolean; feel?: HitFeel; tone?: HitTone }

/** pos 가 없으면 화면 전체에 들리는 알림음 */
export interface SoundEvent { kind: SoundKind; pos?: Vec2; hit?: HitSound; /** 5.58 이만큼(초) 뒤에 낸다: 몸으로 치는 병력은 무기가 닿아 보이는 순간에 맞춘다 */ delay?: number; /** 5.60 쓰러진 몸 (deathSmall·deathBig 에만) */ body?: DeathBody; /** 5.61 보스·영웅이 내는(맞는) 소리: 붐벼도 먼저 들린다 */ lead?: true }

/** 생체량 변이 버프 key */
export const MUTATION_KEY = 'mutation';
/** 변이 변태 시간(초): 고치를 짓고 → 맥박 치며 → 껍질을 깨고 나온다. 이 동안은 움직이지도 쏘지도 않는다 */
/** 4.48 궁극기가 열리는 사령관 레벨 (화면에서도 쓰므로 가벼운 이 파일에 둔다) */
/** 생산으로 늘릴 수 있는 내 병력 상한 (simulation.ts armyCap) */
export const ARMY_CAP = 60;
/** 4.51.2 사령관이 직접 출전하는(영웅형) 사령관은 상한이 이만큼 낮다: 사령관 한 명이 병력 여럿 몫을 한다 */
export const HERO_ARMY_PENALTY = 10;
export const ULT_UNLOCK = 12;
/** (4.53) 궁극기 직후 몇 초 안의 처치를 '궁극기 처치'로 셀지 */
export const ULT_BURST_S = 5;
export const MORPH_TIME = 1.6;
/** 변이 진행도: -1 = 변이 안 함, 0~1 = 변태 중, 1 = 끝남 (since 가 없는 예전 저장은 끝난 것으로 본다) */
export function morphOf(u: { buffs: Array<{ key?: string; since?: number }> }, time: number): number {
  for (const b of u.buffs) {
    if (b.key !== MUTATION_KEY) continue;
    return b.since === undefined ? 1 : Math.min(1, Math.max(0, (time - b.since) / MORPH_TIME));
  }
  return -1;
}
/** 셀린 고치 재생 교리의 고치 버프 key · 고치에 머무는 시간(초) */
export const SEL_COCOON_KEY = 'selCocoon';
export const SEL_COCOON_SEC = 3;
/** 고치 재생 진행도: -1 = 고치 아님, 0~1 = 고치 속 */
export function regenCocoonOf(u: { buffs: Array<{ key?: string; since?: number; until?: number }> }, time: number): number {
  for (const b of u.buffs) {
    if (b.key !== SEL_COCOON_KEY || b.since === undefined || (b.until ?? 0) <= time) continue;
    return Math.min(1, Math.max(0, (time - b.since) / SEL_COCOON_SEC));
  }
  return -1;
}
/** 고치 속에 있어 행동할 수 없는가 (변이 변태 · 고치 재생) */
export const inCocoon = (u: { buffs: Array<{ key?: string; since?: number; until?: number }> }, time: number): boolean => {
  const p = morphOf(u, time);
  return (p >= 0 && p < 1) || regenCocoonOf(u, time) >= 0;
};

/** 5.11 땅 밑 규칙 상태 */
export interface Phase3State {
  /** (5.198.7) 무너지는 굴마다 병력이 솟은 횟수 (spawnTimes 가 있는 것만) */
  spawned?: Record<string, number>;
  /** 무너지는 굴 정의별 다음 예고 시각 (키: id 또는 c<순번>) */
  next: Record<string, number>;
  /** 예고 중이거나 뚫려 있는 구멍. hitAt 전 = 예고, hitAt ~ openUntil = 구멍 (blockFor 0 이면 맥동: 구멍 없음) */
  holes: Array<{ pos: Vec2; radius: number; warnAt: number; hitAt: number; openUntil: number; damage: number; hits: 'both' | 'player'; hit: boolean; spawnWave?: Id; source?: number; follow?: number }>;
  /** 뿌리 번짐 원: 원천 uid, 자리, 지금 반지름, 최대 반지름, 원천이 살아 있는가 */
  creeps: Array<{ uid: number; x: number; y: number; r: number; max: number; alive: boolean; drainPct: number; healPct: number; grow: number; retract: number }>;
  /** 다음 번짐 피해·회복 시각 */
  creepTickAt: number;
}

/** 5.23 신경 실 (실라): 한 쪽(플레이어·AI 아군)의 실과 번개 그물 */
export interface NerveNet {
  /** 이어진 실: [uidA, uidB, uidA, uidB, ...] */
  edges: number[];
  /** 번개 그물이 켜져 있는 때까지 · 초당 피해 · 폭 */
  netUntil?: number;
  netDps?: number;
  netWidth?: number;
  /** 전 군체 동기화 (궁극기): 이 때까지 모두 이어지고 번개가 mul 배 */
  syncUntil?: number;
  syncMul?: number;
  /** 번개 그물이 맞힌 적 수 (도전 과제·결과 집계) */
  netHits?: number;
}

/** 5.24 선로 깔기 (로코): 깔린 선로 하나 */
export interface RailTrack {
  /** 그림이 다시 깔 때를 알아채는 번호 */
  id: number;
  a: Vec2;
  b: Vec2;
  /** 이 때 걷힌다 */
  until: number;
  /** 오가는 열차 uid (부서졌으면 null) · 선로 위 자리(0=a, 1=b) · 가는 쪽(+1 a→b, -1 b→a, 0 멈춤: 로코 「열차포」 교리) */
  trainUid: number | null;
  at: number;
  heading: 1 | -1 | 0;
  /** 선로 곁 강화·정비를 다시 거는 다음 때 */
  next: number;
}

/** 5.31 판결 기입 (카논): 적 하나에 기입된 판결 */
export interface VerdictMark {
  /** 그림이 알아채는 번호 */
  id: number;
  /** 기입된 적 (옮겨 가면 바뀐다) */
  uid: number;
  who: MechanicOwner;
  start: number;
  /** 이 때 판결이 내려진다 */
  until: number;
  /** 받는 피해 + 비율 */
  vuln: number;
  /** 내려질 때 잃는 최대 체력 비율 (보스 bossPct) */
  pct: number;
  bossPct: number;
  /** 증거 한 겹마다 더하는 비율 · 상한 겹 · 보스 배율 (궁극기 판결은 없음) */
  evidence?: { per: number; max: number; bossMul: number };
  /** 궁극기 판결: 내려진 뒤 체력이 이 비율 아래로 남은 적(보스·정예 제외)은 곧바로 쓰러진다 */
  execute?: number;
  ult?: boolean;
  /** 판결이 내려지기 전에 쓰러지면 이 거리 안의 다른 적에게 옮겨 간다 */
  reach: number;
  /** 옮겨 온 자리와 때 (그림이 빛줄기를 긋는다) */
  moved?: { x: number; y: number; at: number };
  /** 카논 교리 (canonDoc.ts): 접근 금지(느려지고 약해짐) · 공범 처벌(곁의 적도 절반) · 즉결 심판(증거로 저절로 기입) */
  hold?: boolean;
  accomplice?: boolean;
  auto?: boolean;
}

/** 5.35 그리다 눈덩이 하나. 크기 = min(maxR, r0 + rolled / growEvery) + bonus (growEvery 0 이면 자라지 않는다) */
export interface Snowball {
  id: number;
  who: MechanicOwner;
  /** big = 고유 장치·부관 스킬 · small = 산악 보병 */
  kind: 'big' | 'small';
  x: number; y: number;
  dir: number;
  speed: number;
  rolled: number;
  reach: number;
  r0: number; maxR: number; growEvery: number;
  /** 걷어차기·눈더미로 더한 반지름 */
  bonus: number;
  /** 접촉 피해: 반지름 r0 일 때 dmgLo, capR 일 때 dmgHi (사이는 곧게, dmgHi 위로는 오르지 않는다) */
  dmgLo: number; dmgHi: number; capR: number;
  maxHeld: number; heldDps: number; release: number; push: number;
  /** 보스 피해 = bossDamage × (크기 / capR) · 부서질 때 냉기 폭발 반지름·피해 (0 이면 없음) */
  bossDamage: number; crashRadius: number; crashDamage: number; frozenMul: number;
  /** 말려 있는 적 (uid · 받는 눈덩이 피해 배율) */
  held: Array<{ uid: number; mul: number }>;
  /** 이미 부딪힌 적 */
  hit: number[];
  /** 걷어차였는가 · 지나간 눈더미 */
  kicked?: boolean;
  drifts?: number[];
  /** 그리다 「연쇄 눈사태」 교리: 갈라져 나온 갈래 (다시 갈라지지 않는다) */
  child?: boolean;
  /** 굴린 때 · 그림용 구름 각도 */
  at: number;
  spin: number;
}

/** 5.38 케흐트 허물 모양: 병력 모양 그대로 벗겨진 빈 껍질 (crab 갑각병 · thrower 투척수 · giant 거구 · small 던진 작은 허물 · wall 허물 벽) */
export type HuskShape = 'crab' | 'thrower' | 'giant' | 'small' | 'wall';

/** 5.38 케흐트 허물 하나 (부서질 수 있는 미끼). 자리는 깨졌을 때 독 가루를 놓으려고 따로 적어 둔다 */
export interface Husk {
  uid: number;
  who: MechanicOwner;
  x: number; y: number;
  until: number;
  /** 대탈피가 쏟아 낸 것: 상한에 들지 않는다 */
  ult?: boolean;
  /** 케흐트 「허물 분신」 교리: 벗은 병종 · 벗은 때 · 「허물 진격」 교리: 굴러가기 시작했는가 */
  src?: Id;
  at?: number;
  rolled?: boolean;
}

/** 5.38 케흐트 독 가루: until 까지 반지름 r 안 적에게 초당 dps (0.25초마다) */
export interface PoisonCloud {
  x: number; y: number; r: number; dps: number;
  at: number; until: number; next: number;
  who: MechanicOwner;
}

/** 5.37 세실리아 거울판 하나 (거울판 유닛에 붙는다) */
export interface MirrorPlate {
  who: MechanicOwner;
  /** 간 금 수 · 깨지는 금 수 */
  cracks: number;
  max: number;
  guard: number; boost: number; bounceRange: number; bounceMul: number; perSec: number; dazzle: number; dazzleSlow: number;
  /** 이번 1초 창이 열린 때 · 그 안에 튕긴 수 */
  winAt: number;
  winN: number;
  /** 빛 모으기: 이 때 터진다 (그 피해·둘레) */
  flareAt?: number;
  flare?: { radius: number; damage: number };
  /** 세실리아 「거울 파편」 교리: 이 때 저절로 깨지며 터진다 · 「빛 울타리」 교리: 다른 거울판과 빛줄기로 이어진다 */
  shardAt?: number;
  fence?: boolean;
}

/** 5.84 마르타의 격벽: pos 가운데 · dir 적 쪽 · half 폭 절반. push 가 있으면 밀고 나가는 중 */
export interface BulkWall {
  who: 'player' | 'allyAI';
  /** 벽을 붙든 마르타 */
  uid: number;
  pos: Vec2;
  dir: number;
  half: number;
  start: number;
  until: number;
  /** 막아 낸 피해 */
  blocked: number;
  hitAt?: number;
  sparkAt?: number;
  /** 굳게 닫힌 문 교리: 다음에 벽 뒤 아군을 돌볼 때 */
  mendAt?: number;
  push?: { at: number; moved: number; hit: number[] };
  /** 떼어 낸 문짝 교리: 던진 문짝 (막지 않는다) */
  thrown?: boolean;
  /** 6.3 비상 격벽 (요람): 붙든 사람 없이 서고, 막은 만큼 체력이 준다 */
  free?: true;
  hp?: number;
  maxHp?: number;
  shook?: boolean;
}
