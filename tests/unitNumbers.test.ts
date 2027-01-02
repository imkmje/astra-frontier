/** 5.198.4 병력 설명에 적힌 숫자가 그 병력의 자료에 있는가. 규칙 코드에 적힌 숫자는 코드에서 확인한 뒤 KNOWN 에 적는다 */
import { describe, expect, it } from 'vitest';
import { commanders, unitById } from '../src/data/registry';

/** 자료가 아니라 규칙 코드에 있는 숫자 (병력 이름: 숫자) */
const KNOWN: Record<string, number[]> = {
  '포자낭': [30], '분열체': [20], // summons.ts 불러낸 병력의 수명
  '가지치기병': [18], // summons.ts RU_PRUNE 식물 곁 공격 속도
  '그림자 구슬': [1.2], // combat.ts 쏘고 나면 드러나는 시간
  '유성의 창 케일': [25], // 마지막 버티기가 켜지는 체력
  '맨주먹의 투사 자르칸': [10], // 투지 단계 (자료의 furyStep)
  '거대 직조충': [260], // nerve.ts 160 + 100
  '봉인 서기': [8], // 증거가 남는 시간
  '현무암 거수': [210], // vents.ts 화구 반경 + 50
  '나무꾼 시구르': [20, 35], // axes.ts BARE
  '빈 종루': [14, 75, 1.2], // mimic.ts 되울리는 피해·반경·간격
  '돌봄 기계': [412], // 요람호 승무원 수
};
const numbers = (o: unknown, out: number[] = []): number[] => {
  if (typeof o === 'number') out.push(o);
  else if (o && typeof o === 'object') for (const v of Object.values(o)) numbers(v, out);
  return out;
};

describe('병력 설명의 숫자', () => {
  for (const c of commanders) it(c.name, () => {
    for (const u of [...c.units, ...(c.hero ? [c.hero.unit] : [])]) {
      const data = [...numbers(u), ...(KNOWN[u.name] ?? [])];
      // 0.15 는 15%, 0.7 은 30% 감소, 공격 대기 -0.13 은 공격 속도 +15%
      const forms = data.flatMap((d) => [Math.abs(d), Math.abs(d) * 100, (1 / (1 + d) - 1) * 100, (1 / (1 - d) - 1) * 100, Math.abs(1 - d) * 100, (1 / d - 1) * 100]);
      for (const [n] of u.description.matchAll(/\d+(?:\.\d+)?/g)) {
        if (+n <= 1 || (c.twinUnits ?? []).some((t) => numbers(t).includes(+n))) continue;
        expect(forms.some((f) => Math.abs(f - +n) < (+n >= 9 ? 0.6 : 0.06)), `${u.name}: 설명의 ${n} 이 자료에 없다`).toBe(true);
      }
    }
  });
  it('야누의 짝 병력은 설명과 같다', () => {
    const t = unitById.get('jn_shooter') ?? [...unitById.values()].find((u) => u.name === '위상 사수')!;
    const d = commanders.find((c) => c.id === 'janu')!.units.find((u) => u.name === '쌍둥이 창병')!.description;
    expect(d).toContain(`체력 ${t.stats.maxHp}, 사거리 ${t.stats.attackRange}`);
  });
});
