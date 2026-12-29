/** 병과: 영웅이 싸움에서 맡는 몫. 병과마다 고유한 힘이 하나씩 있어 스킬과 별개로 늘 돈다 */
import type { ClassKey } from './heroes';

export interface ArenaClass { name: string; /** 한 줄 소개 */ note: string; /** 고유한 힘의 이름과 설명 */ trait: string; desc: string; color: string; /** 문양 (24×24 선 그림) */ glyph: string }

/** 숫자는 여기에만 둔다. 설명 글도 이 숫자에서 만든다 */
export const CLASS_RULE = {
  /** 선봉: 적 영웅을 때리면 sec 초 동안 덜 맞고 빨라진다 */
  vanguard: { sec: 3, taken: 0.13, speed: 0.08 },
  /** 방벽: 둘레의 우리 영웅이 덜 맞는다. 자신은 늘 self 만큼 덜 맞는다 */
  bulwark: { r: 280, taken: 0.1, self: 0.05 },
  /** 추격: 체력이 이 아래인 적 영웅에게 더 아프다 */
  hunter: { below: 0.5, dmg: 0.14 },
  /** 사격: sec 초 동안 적 영웅에게 맞지 않으면 평타가 세진다 */
  marksman: { sec: 3, dmg: 0.06 },
  /** 제압: 묶이거나 느려지거나 공포에 질린 적에게 더 아프다 */
  controller: { dmg: 0.14 },
  /** 지원: 둘레의 우리 영웅과 자신이 초마다 최대 체력의 heal 만큼 낫고, 도움 골드를 더 받는다 */
  support: { r: 300, heal: 0.005, gold: 0.4 },
} as const;
const R = CLASS_RULE, pc = (n: number): string => `${Math.round(n * 1000) / 10}%`;

export const CLASSES: Record<ClassKey, ArenaClass> = {
  vanguard: { name: '선봉', note: '먼저 뛰어들어 싸움을 엽니다', trait: '기세', color: '#ff9a5c', glyph: 'M4 5 L11 12 L4 19 M12 5 L19 12 L12 19', desc: `적 영웅을 때리면 ${R.vanguard.sec}초 동안 받는 피해가 ${pc(R.vanguard.taken)} 줄고 ${pc(R.vanguard.speed)} 빨라집니다.` },
  bulwark: { name: '방벽', note: '앞에 서서 우리 편을 지킵니다', trait: '방패 그늘', color: '#e0c36a', glyph: 'M12 3 L20 6 V12 C20 17 16 20 12 21 C8 20 4 17 4 12 V6 Z M12 8 V16 M8 12 H16', desc: `받는 피해가 늘 ${pc(R.bulwark.self)} 줄고, 곁에 있는 다른 우리 영웅은 피해를 ${pc(R.bulwark.taken)} 덜 입습니다.` },
  hunter: { name: '추격', note: '약해진 적을 끝까지 쫓아 끝냅니다', trait: '마무리', color: '#c48bff', glyph: 'M5 19 L17 7 M14 4 L20 4 L20 10 M5 13 L11 19 M4 20 L7 17 M12 3 L9 8 M21 12 L16 15', desc: `체력이 ${pc(R.hunter.below)} 아래인 적 영웅에게 주는 피해가 ${pc(R.hunter.dmg)} 늘어납니다.` },
  marksman: { name: '사격', note: '멀리서 끊임없이 피해를 줍니다', trait: '집중', color: '#6fd8ff', glyph: 'M12 5 A7 7 0 1 0 12 19 A7 7 0 1 0 12 5 M12 2 V8 M12 16 V22 M2 12 H8 M16 12 H22', desc: `${R.marksman.sec}초 동안 적 영웅에게 맞지 않으면 평타 피해가 ${pc(R.marksman.dmg)} 늘어납니다.` },
  controller: { name: '제압', note: '적의 발을 묶어 싸움의 흐름을 쥡니다', trait: '옥죄기', color: '#9fb0ff', glyph: 'M9 9 A4 4 0 1 0 9 15 L15 9 A4 4 0 1 1 15 15 Z M12 3 V6 M12 18 V21', desc: `느려지거나 묶이거나 공포에 질린 적에게 주는 피해가 ${pc(R.controller.dmg)} 늘어납니다.` },
  support: { name: '지원', note: '우리 편을 회복시키고 북돋웁니다', trait: '보살핌', color: '#7fe3a1', glyph: 'M12 4 V20 M4 12 H20 M6 6 A8.5 8.5 0 0 1 18 6 M6 18 A8.5 8.5 0 0 0 18 18', desc: `자신과 곁의 우리 영웅이 초마다 최대 체력의 ${pc(R.support.heal)}를 회복합니다. 도움으로 얻는 골드가 ${pc(R.support.gold)} 많습니다.` },
};
export const CLASS_KEYS = Object.keys(CLASSES) as ClassKey[];
