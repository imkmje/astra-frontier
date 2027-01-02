/**
 * 4.31: 스킬·패시브를 한눈에 읽는 짧은 요약 ("범위 피해 120", "사거리 +12%").
 * 출격 준비의 부관 카드처럼 설명 문장을 다 읽기 어려운 곳에 쓴다.
 */
import type { Effect, PassiveDef, SkillDef, StatModifier } from '../engine/types';
import { unitById } from '../data/registry';

const STAT: Record<string, string> = {
  maxHp: '체력', armor: '장갑', maxShield: '보호막', shieldRegen: '보호막 회복',
  moveSpeed: '이동 속도', attackDamage: '공격력', attackCooldown: '공격 속도', attackRange: '사거리',
  siegeDamage: '건물 피해', damageTaken: '받는 피해', healPerSecond: '초당 회복', regen: '재생',
  echoPulse: '잔향 폭발', scrapRefund: '고철 회수', phaseEvade: '위상 회피', chill: '냉기',
  shatter: '파쇄 피해', burrow: '잠복 첫 공격', revive: '부활의 빛', grace: '성광 보호막', halo: '후광', dread: '겁먹은 적 피해', stakeReach: '말뚝 곁 사거리', corrode: '잠식 겹', drone: '드론', lifesteal: '흡혈', buildTime: '생산 시간', unitCost: '병력 비용',
  skillCooldown: '스킬 대기', skillEtherCost: '스킬 에테르', alloyIncome: '자재 수입', etherIncome: '에테르 수입',
  startAlloy: '시작 자재', startEther: '시작 에테르',
};

/** 5.157.2 일부 병력에게만 드는 효과는 누구인지 앞에 적는다 ("보병 체력 +8%"). 없으면 모든 병력에게 드는 줄 알게 된다 */
const TAG: Record<string, string> = {
  infantry: '보병', vehicle: '차량', mech: '기계', drone: '드론', structure: '방어 시설', air: '공중', bio: '생체', light: '경장갑', dropTroop: '강하 부대', armored: '장갑', heavy: '중장갑', support: '지원',
};
const whoText = (m: StatModifier): string => {
  const tags = (m.filter?.tagsAny ?? []).map((t) => TAG[t]).filter(Boolean);
  return tags.length ? `${tags.join('·')} ` : '';
};

/** 0.002 → 0.2, 0.12 → 12 (작은 값은 소수 한 자리) */
const pc = (v: number) => (Math.abs(v) < 0.1 ? +(v * 100).toFixed(1) : Math.round(v * 100));
/** 수정자 하나 → "사거리 +12%" */
export function modText(m: StatModifier): string {
  if (m.stat === 'drone') return `기계 병력마다 드론 +${m.value}`; // 볼코바
  if (m.stat === 'inflow') return `${whoText(m)}흘러드는 회복 +${pc(m.value)}%p`;
  if (m.stat === 'rank') return `${whoText(m)}대열의 힘 +${pc(m.value)}%p`;
  if (m.stat === 'static') return `${whoText(m)}번개 피해 +${pc(m.value)}%p`;
  if (m.stat === 'nerveLink') return `곁의 병력과 이어질 때마다 받는 피해 -${pc(m.value)}%`; // 실라
  const name = whoText(m) + (STAT[m.stat] ?? m.stat);
  // 공격 대기(attackCooldown)가 줄면 공격 속도가 빨라진다: 대기 -20% 는 같은 시간에 1/0.8 = 1.25 번, 곧 공격 속도 +25%
  const v = m.stat === 'attackCooldown' && m.op === 'mul' ? Math.round((1 / (1 + m.value) - 1) * 100) / 100 : m.value;
  if (m.stat === 'regen' && m.op === 'add') return `${whoText(m)}재생 초당 ${pc(v)}%`;
  if (m.op === 'mul') return `${name} ${v > 0 ? '+' : ''}${pc(v)}%`;
  const pct = m.stat === 'regen' || m.stat === 'burrow' || m.stat === 'revive' || m.stat === 'grace' || m.stat === 'halo' || m.stat === 'dread' || m.stat === 'chill' || m.stat === 'shatter' || m.stat === 'lifesteal' || m.stat === 'scrapRefund' || m.stat === 'echoPulse';
  return pct ? `${name} +${pc(v)}%` : `${name} ${v > 0 ? '+' : ''}${v}`;
}

function effectText(e: Effect): string {
  switch (e.kind) {
    case 'damageArea': return `범위 피해 ${e.damage}`;
    case 'bombardment': return `포격 ${e.shells}발 · 발당 ${e.damagePerShell}`;
    case 'beam': return `광선 초당 ${e.damagePerSecond}`;
    case 'zone': return e.slow ? `지대 감속 ${Math.round(e.slow * 100)}%` : `지대 초당 피해 ${Math.round((e.damagePerTick ?? 0) / e.tickInterval)}`;
    case 'spawnUnits': return `${unitById.get(e.unitId)?.name ?? '병력'} ${e.count}기`;
    case 'barrier': return `방벽 ${e.hp}`;
    case 'mark': return `${e.single ? '가장 큰 적 하나' : '표식'} 받는 피해 +${Math.round(e.damageTaken * 100)}%`;
    case 'fear': return `공포 ${e.seconds}초${e.after ? ` · 받는 피해 +${Math.round(e.after.damageTaken * 100)}%` : ''}`;
    case 'ward': return `위태로운 아군 무적 ${e.seconds}초`;
    case 'harpoon': return `작살 피해 ${e.damage} · 끌어오기`;
    case 'tremor': return `감속 ${Math.round(e.slow * 100)}% · 숨은 적 드러냄`;
    case 'cone': return `부채꼴 피해 ${e.damage}${e.stun ? ` · 멈춤 ${e.stun}초` : ''}`;
    case 'brace': return `보호막 ${e.shield} · ${e.duration}초`;
    case 'rescue': return `다친 아군 ${e.count}기 구출 · 체력 +${Math.round(e.heal * 100)}%`;
    case 'lure': return `적의 표적을 마르타로 ${e.seconds}초`;
    case 'equalize': return `체력 고르게 나눔${e.bonus ? ` · +${Math.round(e.bonus * 100)}%` : ''}`;
    case 'strip': return e.damageTaken > 0 ? `보호막·강화 걷기 · 받는 피해 +${Math.round(e.damageTaken * 100)}%${e.slow ? ` · 이동 속도 -${Math.round(e.slow * 100)}%` : ''}` : '보호막·강화 걷기 · 보호막이 다시 차지 않음';
    case 'evidence': return `증거 ${e.stacks}겹`;
    case 'crescendo': return `박마다 받는 피해 +${Math.round(e.per * 100)}% (최대 +${Math.round(e.max * 100)}%) ${e.duration}초`;
    case 'hush': return `공격 못 함 ${e.seconds}초${e.bossMul < 1 ? ` (보스 ${Math.round(e.seconds * e.bossMul * 10) / 10}초)` : ''}`;
    case 'quench': return `내 병력 받는 피해 -${Math.round(e.reduce * 100)}% ${e.duration}초 · 끝날 때 피해 ${e.damage}`;
    case 'chop': return `피해 ${e.damage} · 언 적 ${e.split}배`;
    case 'treeFall': return `피해 ${e.damage} · ${e.stun}초 얼림 · ${e.duration}초 느려짐`;
    case 'axeRoar': return `${e.sec}초 도발 · 받는 피해 -${Math.round(e.guard * 100)}%`;
    case 'whirl': return `${e.duration}초 동안 초당 피해 ${e.dps}`;
    case 'maskToss': return e.face === 'all' ? `피해 ${e.damage} · ${e.stun}초 멈칫 · 회복 ${Math.round(e.heal * 100)}%` : `피해 ${e.damage} 또는 ${e.stun}초 멈칫 또는 회복 ${Math.round(e.heal * 100)}%`;
    case 'maskReady': return `탈 바로 바꾸기 · 신명 +${e.spirit}`;
    case 'lasso': return `피해 ${e.damage} · ${e.stun}초 묶기`;
    case 'smokeRoll': return `${e.distance} 구르기 · 연막 ${e.duration}초`;
    case 'longShot': return `피해 ${e.damage} · 쓰러뜨리면 자재 ${e.alloy}`;
    case 'podDrop': return `피해 ${e.damage} · 싹 초당 ${e.dps} · ${e.duration}초`;
    case 'tailwind': return `이동 +${Math.round(e.speed * 100)}% · 공격 속도 +${Math.round(e.haste * 100)}% · ${e.duration}초`;
    case 'sneeze': return `재채기 ${e.times}번 · 한 번에 ${e.stun}초 멈춤 · 피해 ${e.damage}`;
    case 'javelin': return `피해 ${e.damage} · 이동 -${Math.round(e.slow * 100)}% ${e.sec}초`;
    case 'boltStep': return `길 위 피해 ${e.damage} · 남은 번개 초당 ${e.dps} · ${e.duration}초`;
    case 'goodNews': return `이동 +${Math.round(e.speed * 100)}% · 공격 속도 +${Math.round(e.haste * 100)}% · ${e.duration}초`;
    case 'comeHere': return `${e.sec}초 도발 · 모스 받는 피해 -${Math.round(e.guard * 100)}%`;
    case 'boulder': return `피해 ${e.damage} · 기절 ${e.stun}초 · 가림 ${e.sec}초`;
    case 'gatherUp': return `아군을 데려오고 ${Math.round(e.heal * 100)}% 회복`;
    case 'waterFall': return `피해 ${e.damage} · 밀어냄`;
    case 'shallows': return `적 ${Math.round(e.slow * 100)}% 느려짐 · 초당 ${Math.round(e.heal * 1000) / 10}% 회복 · ${e.sec}초`;
    case 'brimming': return `큰 병력 보호막 ${Math.round(e.shield * 100)}% · 작은 병력 공격 속도 +${Math.round(e.speed * 100)}% · ${e.sec}초`;
    case 'presentArms': return `한 줄로 피해 ${e.damage}`;
    case 'relief': return `아군이 받는 피해 -${Math.round(e.cut * 100)}% · ${e.sec}초`;
    case 'blindLight': return `적 공격 절반 빗나감 · ${e.sec}초`;
    case 'coolant': return `피해 ${e.damage} · 느려짐 ${Math.round(e.slow * 100)}% ${e.sec}초`;
    case 'hatch': return `적과 공격을 막는 벽 · 체력 ${e.hp} · ${e.sec}초`;
    case 'callName': return `가장 다친 아군 ${e.count}기 ${Math.round(e.heal * 100)}% 회복`;
    case 'shoutOut': return `피해 ${e.damage} · ${e.delay}초 뒤 ${e.echo} 더`;
    case 'stillness': return `공격하지 못함 ${e.sec}초 · 보스는 느려짐 ${Math.round(e.bossSlow * 100)}%`;
    case 'giveBack': return `받은 피해의 ${Math.round(e.share * 100)}%를 돌려줌 ${e.sec}초`;
    case 'underline': return `모두가 먼저 노림 · 받는 피해 +${Math.round(e.vuln * 100)}% ${e.sec}초`;
    case 'exempt': return `피해를 받지 않음 ${e.sec}초 · 체력 +${Math.round(e.heal * 100)}% · 공격하지 않음`;
    case 'reread': return `명령문 효과 ${e.mul}배 ${e.sec}초`;
    case 'rubbing': return `피해 ${e.damage} (익힌 종류 ${e.known}) · 느려짐 ${Math.round(e.slow * 100)}% ${e.sec}초`;
    case 'notate': return `적 하나 받는 피해 +${Math.round(e.vuln * 100)}% · ${e.sec}초`;
    case 'slabs': return `보호막 ${Math.round(e.shield * 100)}% · 공격 속도 +${Math.round((1 / (1 - e.haste) - 1) * 100)}% · ${e.sec}초`;
    case 'stomp': return `피해 ${e.damage} (겹치면 +${e.per}) · ${e.sec}초 느려짐 ${Math.round(e.slow * 100)}%`;
    case 'furrow': return `피해 ${e.damage} · ${e.lift}초 뜸 · ${e.sec}초 느려지는 땅`;
    case 'snack': return `${e.sec}초에 걸쳐 회복 ${Math.round(e.heal * 100)}% · 보호막 ${Math.round(e.shield * 100)}%`;
    case 'boltCall': return `${e.delay}초 뒤 피해 ${e.damage} · 기절 ${e.stun}초`;
    case 'boltWard': return `받는 피해 -${Math.round(e.guard * 100)}% · 붙은 적 초당 ${e.dps} · ${e.duration}초`;
    case 'rodBurst': return `피뢰침마다 ${e.base} + 번개 하나에 ${e.per} · 기절 ${e.stun}초`;
    case 'harpoonRain': return `피해 ${e.damage} × ${e.count}개 · 가운데로 끌어당김`;
    case 'sailUp': return `전기 가득 · 보호막 ${e.shield} · 공격 속도 +${Math.round(e.haste * 100)}% · ${e.duration}초`;
    case 'twister': return `초당 피해 ${e.dps} · 이동 -${Math.round(e.slow * 100)}% · ${e.duration}초`;
    case 'icicleFall': return `피해 ${e.damage} × ${e.count}개 · ${e.freeze}초 얼림`;
    case 'whiteNight': return `적 사거리 -${Math.round(e.range * 100)}% · 공격 -${Math.round(e.slow * 100)}% · ${e.duration}초`;
    case 'hotKettle': return `체력 ${Math.round(e.heal * 100)}% · 공격 속도 +${Math.round(e.haste * 100)}% · 얼음 풀림`;
    case 'staffFall': return `피해 ${e.damage} · ${e.stun}초 멈춤`;
    case 'spring': return `초당 체력 ${+(e.heal * 100).toFixed(1)}% · 받는 피해 -${Math.round(e.guard * 100)}% · ${e.duration}초`;
    case 'leadLight': return `이동 +${Math.round(e.speed * 100)}% · 공격 속도 +${Math.round(e.haste * 100)}% · 걸음 +${e.steps}`;
    case 'drillOrder': return `이동 +${Math.round(e.move * 100)}% · 공격 속도 +${Math.round(e.haste * 100)}% · ${e.duration}초`;
    case 'volleyFire': return `피해 ${e.damage} · 계급마다 +${e.perRank}`;
    case 'fieldKit': return `최대 체력 ${Math.round(e.heal * 100)}% 회복 · 진급한 병사 2배`;
    case 'gravPress': return `피해 ${e.damage} · 이동 -${Math.round(e.slow * 100)}% · ${e.duration}초`;
    case 'gravPull': return `피해 ${e.damage} · 가운데로 끌어당김 ${e.duration}초`;
    case 'gravLight': return `이동 +${Math.round(e.move * 100)}% · 받는 피해 -${Math.round(e.guard * 100)}% · ${e.duration}초`;
    case 'noonFlare': return `피해 ${e.damage} · 볕에 든 적 ${e.inLight}배`;
    case 'windDial': return `볕 ${e.mul}배 빠르게 · ${e.duration}초`;
    case 'awning': return `회복 ${Math.round(e.heal * 100)}% · 받는 피해 -${Math.round(e.guard * 100)}% · ${e.duration}초`;
    case 'whisper': return `피해 ${e.damage} · 재우기 ${e.sleep}초`;
    case 'tearDreams': return `잠든 적 모두 피해 ${e.damage}`;
    case 'sweetRest': return `회복 ${Math.round(e.heal * 100)}% · 잠든 적마다 +${Math.round(e.perDream * 100)}%`;
    case 'ventStoke': return `화구 압력 +${Math.round(e.amount * 100)}%`;
    case 'warmSteam': return `화구 곁 아군 회복 ${Math.round(e.heal * 100)}% · 받는 피해 -${Math.round(e.guard * 100)}% ${e.duration}초`;
    case 'skyFall': return `피해 ${e.damage}${e.inStar > 0 ? ` · 별자리 안이면 +${Math.round(e.inStar * 100)}%` : ''}`;
    case 'starShower': return `별자리 안 아군 회복 ${Math.round(e.heal * 100)}% · 적 이동 -${Math.round(e.slow * 100)}% ${e.duration}초`;
    case 'starMove': return `별자리를 옮김 · 별 수명 +${e.extend}초`;
    case 'cardSlip': return `겹치지 않는 패 ${e.count}장`;
    case 'diceThrow': return e.dice > 1 ? `주사위 ${e.dice}개 · 눈마다 ${e.perPip} · 다 같으면 ${e.allSame}배` : `눈마다 피해 ${e.perPip}`;
    case 'wager': return `받는 피해 +${Math.round(e.taken * 100)}% ${e.duration}초 · 그동안 쓰러지면 자재 +${e.alloy}`;
    case 'starHammer': return `피해 ${e.damage} · 쓰러뜨린 적 별 조각 곱절`;
    case 'forgeShare': return `벼린 병력 단계의 절반을 곁(${e.radius})에 ${e.duration}초`;
    case 'layerSwap': return `곁(${e.radius})의 내 병력 층 바꾸기`;
    case 'overlap': return `숨은 쌍둥이 그림자 ${e.max}기까지 ${e.duration}초 (공격력 ${Math.round(e.damageMul * 100)}%)`;
    case 'refuge': return `체력 ${Math.round(e.hpBelow * 100)}% 아래 병력 ${e.duration}초 피신 · 초당 ${Math.round(e.regen * 100)}% 회복`;
    case 'huskBurst': return '내 허물이 모두 터짐 (허물마다 독 가루)';
    case 'huskWall': return `큰 허물 ${e.count}개 일렬 (체력 ${e.hp}, ${e.life}초)`;
    case 'shedArea': return `체력 ${Math.round(e.hpBelow * 100)}% 아래 병력 허물 벗기 (체력 ${Math.round(e.healTo * 100)}%까지)`;
    case 'snowDrift': return `눈더미 ${e.duration}초 · 지나가는 눈덩이 +${e.grow} · 적 이동 -${Math.round(e.slow * 100)}%`;
    case 'snowSplit': return `다음 눈덩이 ${e.count}갈래 (±${e.spread}°, 최대 반경 ${e.maxRadius})`;
    case 'snowBurst': return `굴러가는 눈덩이 터뜨리기 · 피해 ${e.damage} × 크기 · 말린 적 ${e.freeze}초 얼림`;
    case 'snowLaunch': return `눈덩이 하나 굴리기 (적 ${e.maxHeld}기까지 말기)`;
    case 'mirrorFlare': return `거울판마다 ${e.delay}초 뒤 주변 ${e.radius}에 ${e.damage} 피해`;
    case 'mirrorPolish': return `거울판 금 모두 지우기 · 서 있는 시간 +${e.extend}초`;
    case 'glare': return `적 공격 속도 -${Math.round(e.slow * 100)}% ${e.duration}초`;
    case 'mirrorPlace': return `거울판 하나 ${e.duration}초`;
    case 'ruFertilize': return `식물 하나 한 단계 자람 (나무면 +${e.extend}초)`;
    case 'ruSnare': return `덩굴로 묶기 ${e.duration}초 (보스 제외)`;
    case 'ruTransplant': return '가장 많이 자란 식물 옮겨 심기';
    case 'ruSeed': return '싹 하나 심기';
    case 'round': return `다음 스킬 ${Math.round(e.power * 100)}% 세기로 한 번 더 (${e.delay}초 뒤)`;
    case 'settle': return `더 찬 접시 미리 비우기 (${Math.round(e.ratio * 100)}%)`;
    case 'sendBack': return `적 되돌려 보내기 ${e.distance} · 어지럼 ${e.daze}초`;
    case 'foldPath': return `내 병력 건너보내기 ${e.length} · ${e.duration}초`;
    case 'daze': return `어지럼 ${e.seconds}초`;
    case 'banish': return `다른 차원으로 ${e.duration}초 (최대 ${e.max}기) · 돌아오며 최대 체력 -${Math.round(e.hpLoss * 100)}%`;
    case 'droneStorm': return `군집 폭풍 ${e.duration}초 · 드론 사격 ${e.mul}배 · ${e.interval}초마다 ${e.bolts}발`;
    case 'web': return `묶기 ${e.seconds}초`;
    case 'nerveSpur': return `이어진 병력 공격 속도 +${Math.round((1 / (1 - e.attackSpeed) - 1) * 100)}% ${e.duration}초`;
    case 'cocoonWrap': return `약한 병력 ${e.count}기 보호막 ${Math.round(e.shield * 100)}% ${e.duration}초`;
    case 'hiveSync': return `전 군체 동기화 ${e.duration}초 · 번개 그물 ${e.mul}배`;
    case 'sporeStorm': return `포자 폭풍 ${e.duration}초 · 잠식 ${e.mul}배 · 끝나면 모두 터짐`;
    case 'buff': return `${e.modifiers.slice(0, 1).map(modText).join('')} ${e.duration}초`;
    case 'heal': return `치유 ${e.amount}`;
    case 'grantResource': return [e.resource.alloy ? `자재 +${e.resource.alloy}` : '', e.resource.ether ? `에테르 +${e.resource.ether}` : ''].filter(Boolean).join(' ');
    case 'siegeVolley': return '공성 일제 사격';
    case 'freeze': return `얼리기 ${e.seconds}초`;
    case 'shove': return [e.distance > 0 ? `밀치기 ${e.distance}` : e.distance < 0 ? `끌어당기기 ${-e.distance}` : '', e.stun ? `기절 ${e.stun}초` : ''].filter(Boolean).join(' · ');
    case 'mechCharge': return `고유 장치 충전 +${Math.round(e.amount * 100)}%`;
    case 'tunnelRecall': return `굴로 모으기 ${e.max}기`;
  }
}

/** 스킬 → 효과 한두 개 ("범위 피해 120 · 지대 감속 40%") */
export function skillSummary(s: SkillDef): string {
  const parts = [...new Set(s.effects.map(effectText).filter(Boolean))];
  return parts.slice(0, 2).join(' · ');
}

/** 패시브 → 수정자 한두 개. 수정자가 없으면 이름 */
export function passiveSummary(p: PassiveDef): string {
  // 5.193.1 셋까지 모두 적는다. 보호막 회복은 보호막에 딸린 값이라 뺀다
  // 모든 병력에게 드는 것을 앞에 두고, 같은 능력치를 일부 병력에게 얹어 주는 것에는 「더」를 붙인다
  const list = (p.modifiers ?? []).filter((m) => m.stat !== 'shieldRegen');
  const mods = [...list.filter((m) => !m.filter), ...list.filter((m) => m.filter)];
  if (!mods.length) return p.name;
  return mods.slice(0, 3).map((m, i) => {
    const who = whoText(m), same = i > 0 && who && who === whoText(mods[i - 1]);
    return (m.whenHolding ? '멈춰 있을 때 ' : '') + modText(same ? { ...m, filter: undefined } : m)
      + (who && list.some((o) => !o.filter && o.stat === m.stat) ? ' 더' : '');
  }).join(' · ');
}
