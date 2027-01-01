/** 병과: 영웅이 싸움에서 맡는 몫. 병과마다 고유한 힘이 하나씩 있어 스킬과 별개로 늘 돈다 */
import type { ClassKey } from './heroes';

export interface ArenaClass { name: string; /** 한 줄 소개 */ note: string; /** 고유한 힘의 이름과 설명 */ trait: string; desc: string; color: string; /** 문양 (24×24 선 그림) */ glyph: string }

/** 숫자는 여기에만 둔다. 설명 글도 이 숫자에서 만든다 */
export const CLASS_RULE = {
  /** 선봉: calm 초 동안 적 영웅을 치지 않았다가 치면 sec 초 동안 최대 체력의 shield 만큼 보호막을 두르고 빨라진다 */
  vanguard: { calm: 4, sec: 4, shield: 0.18, speed: 0.12 },
  /** 방벽: 둘레의 우리 영웅이 덜 맞고, 체력이 below 아래인 우리 영웅의 피해는 bear 만큼 대신 받는다 (제 체력이 keep 아래면 멈춘다). 자신은 늘 self 만큼 덜 맞는다 */
  bulwark: { r: 280, taken: 0.06, self: 0.05, below: 0.5, bear: 0.2, keep: 0.3 },
  /** 추격: r 안에 체력이 below 아래인 적 영웅이 있으면 그쪽으로 speed 만큼 빠르고, 처치나 도움마다 스킬의 남은 대기 시간이 refund 만큼 준다 */
  hunter: { r: 600, below: 0.5, speed: 0.22, refund: 0.6 },
  /** 사격: hits 번 맞히면 영웅이나 괴수에게 들어가는 다음 공격이 세진다 (평타 basic, 스킬 art). 스킬은 gap 초에 한 번만 센다 */
  marksman: { hits: 4, gap: 0.5, basic: 0.35, art: 0.18 },
  /** 제압: 묶인 적 영웅을 치면 keep 초 동안 표식. 터지면 flat + up × 레벨 + 최대 체력의 share. 같은 적에게는 rest 초마다 */
  controller: { keep: 4, rest: 6, flat: 20, up: 5, share: 0.03 },
  /** 지원: 둘레의 우리 영웅과 자신이 초마다 최대 체력의 heal 만큼 낫고, 스킬로 도운 우리 영웅은 sec 초 동안 빨라진다. 도움 골드를 더 받는다 */
  support: { r: 300, heal: 0.005, gold: 0.4, sec: 2, speed: 0.1 },
} as const;
const R = CLASS_RULE, pc = (n: number): string => `${Math.round(n * 1000) / 10}%`;

export const CLASSES: Record<ClassKey, ArenaClass> = {
  vanguard: { name: '선봉', note: '먼저 뛰어들어 싸움을 엽니다', trait: '기세', color: '#ff9a5c', glyph: 'M4 5 L11 12 L4 19 M12 5 L19 12 L12 19', desc: `${R.vanguard.calm}초 동안 적 영웅을 치지 않다가 치면, ${R.vanguard.sec}초 동안 최대 체력의 ${pc(R.vanguard.shield)}만큼 보호막을 두르고 이동 속도가 ${pc(R.vanguard.speed)} 오릅니다.` },
  bulwark: { name: '방벽', note: '앞에 서서 우리 편을 지킵니다', trait: '방패 그늘', color: '#e0c36a', glyph: 'M12 3 L20 6 V12 C20 17 16 20 12 21 C8 20 4 17 4 12 V6 Z M12 8 V16 M8 12 H16', desc: `받는 피해가 늘 ${pc(R.bulwark.self)} 줄고, 반경 ${R.bulwark.r} 안의 우리 영웅은 피해를 ${pc(R.bulwark.taken)} 덜 입습니다. 그 영웅의 체력이 ${pc(R.bulwark.below)} 아래면 피해의 ${pc(R.bulwark.bear)}를 대신 입습니다. 내 체력이 ${pc(R.bulwark.keep)} 아래면 대신 입지 않습니다.` },
  hunter: { name: '추격', note: '약해진 적을 끝까지 쫓아 끝냅니다', trait: '마무리', color: '#c48bff', glyph: 'M5 19 L17 7 M14 4 L20 4 L20 10 M5 13 L11 19 M4 20 L7 17 M12 3 L9 8 M21 12 L16 15', desc: `거리 ${R.hunter.r} 안에 체력이 ${pc(R.hunter.below)} 아래인 적 영웅이 있으면 그쪽으로 걸을 때 ${pc(R.hunter.speed)} 빨라집니다. 처치나 도움을 올리면 궁극기를 뺀 스킬의 남은 대기 시간이 ${pc(R.hunter.refund)} 줄어듭니다.` },
  marksman: { name: '사격', note: '멀리서 끊임없이 피해를 줍니다', trait: '집중', color: '#6fd8ff', glyph: 'M12 5 A7 7 0 1 0 12 19 A7 7 0 1 0 12 5 M12 2 V8 M12 16 V22 M2 12 H8 M16 12 H22', desc: `평타나 스킬을 맞힐 때마다 눈금이 하나씩 찹니다. 눈금 ${R.marksman.hits}개가 차면 적 영웅이나 괴수를 맞히는 다음 공격의 피해가 늘어납니다. 평타는 ${pc(R.marksman.basic)}, 스킬은 ${pc(R.marksman.art)} 늘어납니다.` },
  controller: { name: '제압', note: '적의 발을 묶어 싸움의 흐름을 쥡니다', trait: '옥죄기', color: '#9fb0ff', glyph: 'M9 9 A4 4 0 1 0 9 15 L15 9 A4 4 0 1 1 15 15 Z M12 3 V6 M12 18 V21', desc: `느려지거나 묶이거나 공포에 질린 적 영웅에게 피해를 주면 ${R.controller.keep}초 동안 표식을 남깁니다. 다른 우리 영웅이 그 적을 치거나 내가 평타로 치면 표식이 터져 ${R.controller.flat} + 레벨마다 ${R.controller.up} + 최대 체력의 ${pc(R.controller.share)}만큼 피해를 줍니다. 같은 적에게는 ${R.controller.rest}초마다 남길 수 있습니다.` },
  support: { name: '지원', note: '우리 편을 회복시키고 북돋웁니다', trait: '보살핌', color: '#7fe3a1', glyph: 'M12 4 V20 M4 12 H20 M6 6 A8.5 8.5 0 0 1 18 6 M6 18 A8.5 8.5 0 0 0 18 18', desc: `자신과 반경 ${R.support.r} 안의 우리 영웅이 초마다 최대 체력의 ${pc(R.support.heal)}를 회복합니다. 스킬로 도운 우리 영웅은 ${R.support.sec}초 동안 ${pc(R.support.speed)} 빨라집니다. 도움으로 얻는 골드가 ${pc(R.support.gold)} 많습니다.` },
};
export const CLASS_KEYS = Object.keys(CLASSES) as ClassKey[];
