import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 카논 — 천인 기원 세 번째 사령관 (5.31). 칭호 「율법 서기관」. 영웅형이 아닌 일반형.
 * 정체성: 성소 법정의 셋째 자리. 아우레아가 무게를 달고, 엑스마키나가 집행한다면, 카논은 판결문을 쓴다.
 *   흰 도자기 몸에 가는 금 테두리, 눈을 가린 매끈한 가면, 허리에 두루마리 통과 인장, 손에는 빛의 철필.
 *   말이 적고 선언으로만 말한다. "기록되었다." "이 이름은 지워지지 않는다."
 *  - 고유 장치 「판결 기입」: 적 하나에 판결을 쓴다(두 번까지 모아 둠). 10초 동안 받는 피해 +20%, 끝나면 최대 체력 25%(보스 12%)를 잃는다.
 *    봉인 서기·증거 제출이 쌓은 「증거」 한 겹마다 +2%p(5겹까지, 보스 절반). 판결이 내려지기 전에 쓰러지면 곁의 적에게 옮겨 간다.
 *  - 궁극기 「판결문 낭독」: 넓은 곳의 적 모두에게 판결. 8초 뒤 최대 체력 30%(보스 12%), 체력 30% 아래로 남은 적(보스·정예 제외)은 그대로 쓰러진다.
 * 병력은 성소 법정의 서기들: 봉인 서기 · 인장 수호자 · 낭독 사제.
 */
const IDS = ['cn_scribe', 'cn_warden', 'cn_reader'];
const MINE: UnitFilter = { unitIds: IDS };
const GOLD = '#e8d39a';
const INK = '#f2d27a';
const LIGHT = '#fff4d2';

const commander: CommanderDef = {
  id: 'canon',
  name: '카논',
  title: '율법 서기관',
  origin: '천인',
  description: '“기록되었다.” 성소 법정의 셋째 자리에 앉은 천인 서기관. 아우레아가 무게를 달고 엑스마키나가 집행한다면, 카논은 판결문을 씁니다. 적 하나에게 판결을 내려 받는 피해를 늘리고, 때가 되면 그 적의 체력을 크게 깎습니다. 봉인 서기가 모은 증거가 많을수록 판결은 무거워집니다.',
  themeColor: '#b7a8ff',
  order: 42,
  startingSquad: [{ unitId: 'cn_scribe', count: 4 }, { unitId: 'cn_warden', count: 1 }],
  ultimate: {
    name: '판결문 낭독',
    description: '하늘에서 금빛 판결문이 펼쳐져 내려옵니다. 고른 곳 주변(반경 800)의 적 모두에게 8초 동안 판결을 기입합니다(받는 피해 +20%). 판결이 내려지면 각각 최대 체력의 30%(보스 12%)를 잃고, 그 뒤 체력이 30% 아래로 남은 적은 보스·정예가 아니면 그대로 쓰러집니다. 이미 판결이 기입된 적은 낭독 판결로 바뀝니다.',
    targeting: { type: 'point', previewRadius: 800 },
    effects: [],
    special: { kind: 'verdictReading', radius: 800, duration: 8, vuln: 0.2, pct: 0.3, bossPct: 0.12, execute: 0.3 },
    fx: { shake: 0.3, flash: true, particles: 'energy', color: INK },
  },
  mechanic: {
    type: 'verdict',
    name: '판결 기입',
    description: '판결은 20초마다 1회씩 충전되며, 최대 2회까지 쌓입니다. 판결을 쓸 적을 누르면(아군 곁 650 안, 시설 제외) 10초 동안 그 적이 받는 피해가 20% 늘고, 10초가 지나면 판결이 내려져 최대 체력의 25%(보스 12%)를 잃습니다. 이때 그 적에게 쌓인 증거 1겹마다 2%p를 더 잃습니다(5겹까지, 보스는 절반). 판결은 적마다 1개만 쓸 수 있고, 판결이 내려지기 전에 그 적이 쓰러지면 곁(300)에서 가장 가까운 다른 적에게 남은 시간 그대로 옮겨 갑니다.',
    recharge: 20,
    maxCharges: 2,
    maxDistance: 650,
    pickRadius: 70,
    duration: 10,
    vuln: 0.2,
    pct: 0.25,
    bossPct: 0.12,
    evidencePer: 0.02,
    evidenceMax: 5,
    evidenceBossMul: 0.5,
    transferRadius: 300,
  },
  passive: {
    id: 'cn_record',
    name: '기록 보존',
    description: '판결이 내려진 뒤 5초 안에 그 적이 쓰러지면, 판결 기입 충전을 판결 하나의 30%만큼 돌려받습니다.',
    modifiers: [{ stat: 'verdictRecord', op: 'add', value: 0.3 }],
  },
  doctrines: [
    // 교리 개편: 수치 대신 판결을 쓰는 방식이 바뀐다 (규칙은 engine/canonDoc.ts · verdict.ts, id 로 갈라 넣는다)
    { id: 'cn_docSevere', name: '접근 금지', unlockLevel: 6,
      description: '기록 보존 대신: 판결이 기입된 적은 판결이 내려질 때까지 40% 느려지고 공격력이 30% 줄어듭니다(보스는 절반). 기지로 밀려드는 큰 적을 붙잡아 두세요. 그 대신 판결이 내려질 때 잃는 최대 체력이 10%p 적습니다(25% → 15%, 보스 12% → 7%).',
      modifiers: [] },
    { id: 'cn_docSwift', name: '공범 처벌', unlockLevel: 10,
      description: '기록 보존 대신: 판결이 내려질 때 그 적 곁(160)의 다른 적들도 같은 판결의 절반만큼 체력을 잃습니다(증거로 더해지는 피해는 제외, 보스는 보스 기준의 절반). 뭉친 적 한가운데에 판결을 쓰세요. 그 대신 판결 충전이 20% 느려집니다.',
      modifiers: [{ stat: 'mechCharge', op: 'mul', value: -0.2 }] },
    { id: 'cn_docEvidence', name: '즉결 심판', unlockLevel: 15,
      description: '기록 보존 대신: 판결을 직접 쓸 수 없습니다(판결이 충전되지 않음). 그 대신 증거가 5겹 쌓인 적에게 5초마다 1개씩 자동으로 판결이 기입됩니다(동시에 2개까지, 6초 뒤 내려짐). 자동으로 쓴 판결은 증거를 다 써서 최대 체력의 15%(보스 7%)만 깎습니다. 봉인 서기와 증거 제출로 증거를 쌓으세요.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'cn_scribe',
      name: '봉인 서기',
      description: '봉인된 두루마리를 옆구리에 낀 천인 서기. 빛의 철필로 글자를 써서 쏘아 보냅니다(갑옷 2 무시). 맞은 적에게는 증거가 한 겹씩 쌓입니다(최대 5겹, 8초). 증거가 쌓인 적에게 판결이 내려지면 더 무겁습니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 90, ether: 0 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 385, armor: 0, moveSpeed: 62, attackDamage: 28, attackCooldown: 0.9, attackRange: 200, sightRange: 280 },
      projectile: { style: 'tracer', speed: 640, color: INK, trailLength: 12, evidence: 1, armorPierce: 2 },
      visual: { hull: 'chevron', size: 9, locomotion: 'hover' },
      role: 'back',
    },
    {
      id: 'cn_warden',
      name: '인장 수호자',
      description: '커다란 두루마리 방패를 앞세운 법정의 문지기. 앞줄을 막아서고 방패 끝으로 앞을 쓸어 칩니다. 판결이 기입된 적이 곁(250)에 있으면 받는 피해가 15% 줄어듭니다.',
      side: 'player',
      tags: ['mech', 'armored'],
      cost: { alloy: 150, ether: 10 },
      buildTime: 7,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 1280, armor: 3, moveSpeed: 52, attackDamage: 34, attackCooldown: 1.2, attackRange: 50, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: GOLD, cleave: { radius: 50, arc: 40 } },
      verdictGuard: { near: 250, reduce: 0.15 },
      visual: { hull: 'square', size: 11, locomotion: 'hover' },
      role: 'front',
    },
    {
      id: 'cn_reader',
      name: '낭독 사제',
      description: '판결문을 소리 내어 읽는 사제. 멀리서 빛줄기를 쏘고, 판결이 기입된 적이 곁(300)에 있으면 주변(220)의 아군 공격력이 15% 늘어납니다.',
      side: 'player',
      tags: ['infantry', 'support'],
      cost: { alloy: 180, ether: 45 },
      buildTime: 9,
      unlockLevel: 3,
      deployMode: 'factory',
      stats: { maxHp: 625, armor: 1, moveSpeed: 58, attackDamage: 31, attackCooldown: 1.1, attackRange: 220, sightRange: 300 },
      projectile: { style: 'beam', speed: 0, color: LIGHT },
      verdictAura: { radius: 220, near: 300, damage: 0.15 },
      visual: { hull: 'diamond', size: 10, locomotion: 'hover' },
      role: 'back',
    },
  ],
  skills: [
    {
      id: 'cn_evidence',
      name: '증거 제출',
      description: '봉인된 증거 묶음을 던져 펼칩니다. 지정한 곳(반경 150)의 적에게 40 피해를 주고 증거를 3겹 쌓습니다(최대 5겹, 8초).',
      cooldown: 18,
      etherCost: 15,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 150 },
      effects: [
        { kind: 'damageArea', radius: 150, damage: 40 },
        { kind: 'evidence', radius: 150, stacks: 3 },
      ],
      fx: { shake: 0.06, particles: 'energy', color: INK },
      glyph: '§',
    },
    {
      id: 'cn_noTolerance',
      name: '묵인 불가',
      description: '아무것도 눈감아 주지 않습니다. 지정한 곳(반경 200)의 적은 6초 동안 숨지 못하고(잠복·은신이 드러남), 보호막과 이로운 강화가 걷히며 보호막이 다시 차지 않고, 20% 느려집니다(보스는 10%).',
      cooldown: 26,
      etherCost: 25,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 200 },
      effects: [
        { kind: 'tremor', radius: 200, duration: 6, slow: 0.2 },
        { kind: 'strip', radius: 200, duration: 6, damageTaken: 0 },
      ],
      fx: { shake: 0.08, particles: 'energy', color: LIGHT },
      glyph: '⊘',
    },
    {
      id: 'cn_sign',
      name: '서명',
      description: '판결문에 서명합니다. 지정한 곳(반경 160) 안의 내 병력이 6초 동안 받는 피해가 30% 줄어듭니다.',
      cooldown: 35,
      etherCost: 30,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 160 },
      effects: [{ kind: 'buff', modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.3 }], duration: 6, radius: 160 }],
      fx: { shake: 0.05, flash: true, particles: 'energy', color: GOLD },
      glyph: '✒',
    },
  ],
  deputy: {
    passive: {
      id: 'cn_deputyCopy',
      name: '사본 보관',
      description: '카논이 판결문 사본을 맡아 둡니다. 모든 병력의 공격력이 5% 늘어나고 받는 피해가 2% 줄어듭니다.',
      modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.05 }, { stat: 'damageTaken', op: 'mul', value: -0.02 }],
    },
    skill: {
      id: 'cn_deputyEvidence',
      name: '증거 제출',
      description: '증거 묶음을 던집니다. 지정한 곳(반경 120)의 적에게 25 피해를 주고 증거를 2겹 쌓습니다(최대 5겹, 8초).',
      cooldown: 26,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 120 },
      effects: [
        { kind: 'damageArea', radius: 120, damage: 25 },
        { kind: 'evidence', radius: 120, stacks: 2 },
      ],
      fx: { shake: 0.05, particles: 'energy', color: INK },
      glyph: '§',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_cnSeal',
      name: '금박 인장',
      description: '카논의 병력 최대 체력이 랭크마다 6%, 공격력이 4% 늘어납니다. (카논 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, { stat: 'attackDamage', op: 'mul', value: 0.04, filter: MINE }],
      glyph: '✒',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'cn_scribe' }, { type: 'unlockUnit', unitId: 'cn_warden' }, { type: 'unlockSkill', skillId: 'cn_evidence' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['cn_scribe'] } }, label: '봉인 서기 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'cn_reader' }, { type: 'unlockSkill', skillId: 'cn_noTolerance' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'cn_sign' },
      { type: 'skillTweak', skillId: 'cn_evidence', cooldownMul: 0.85, label: '증거 제출 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['cn_warden'] } }, label: '인장 수호자 최대 체력 +10%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['cn_reader'] } }, label: '낭독 사제 사거리 +8%' },
      { type: 'skillTweak', skillId: 'cn_noTolerance', cooldownMul: 0.8, label: '묵인 불가 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['cn_warden'] } }, label: '인장 수호자 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: MINE }, label: '카논의 병력 장갑 +1' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'cn_sign', cooldownMul: 0.8, label: '서명 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackCooldown', op: 'mul', value: -0.07, filter: { unitIds: ['cn_scribe'] } }, label: '봉인 서기 공격 속도 +8%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: MINE }, label: '카논의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 카논의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'cn_evidence', cooldownMul: 0.75, label: '[극의] 증거 제출 재사용 -25%' },
    ] },
  ],
};

export default commander;
