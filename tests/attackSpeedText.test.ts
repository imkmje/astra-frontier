/** 5.198.5 「공격 속도 N%」는 공격 대기 시간이 아니라 빨라진 빠르기로 적는다: 대기 -20% 는 공격 속도 +25% */
import { describe, expect, it } from 'vitest';
import { commanders } from '../src/data/registry';
import { LIGHT } from '../src/engine/weight';
import { PACK } from '../src/engine/dash';

const faster = (h: number) => (1 / (1 - h) - 1) * 100;
const said = (t: string) => [...t.matchAll(/공격 속도[가도를은는]?[^.%\d]{0,14}(\d+(?:\.\d+)?)%/g)].map((m) => +m[1]);
/** 스킬 효과의 haste 는 모두 「공격 대기를 이만큼 줄인다」 */
const hastes = (o: unknown, out: number[] = []): number[] => {
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k === 'haste' && typeof v === 'number') out.push(v); else hastes(v, out); }
  return out;
};
const near = (t: string, h: number) => expect(said(t).some((n) => Math.abs(n - faster(h)) <= 0.6), `${t} ← 실제 ${faster(h).toFixed(1)}%`).toBe(true);

describe('공격 속도 문구', () => {
  it('스킬·부관 스킬', () => {
    let n = 0;
    for (const c of commanders) for (const s of [...c.skills, ...((c.deputy as { skills?: typeof c.skills } | undefined)?.skills ?? [])]) {
      const h = hastes(s.effects);
      if (!h.length || !said(s.description).length) continue;
      n++; near(s.description, h[0]);
    }
    expect(n).toBeGreaterThan(5);
  });
  it('하겐: 구호·상사·교관 장갑차', () => {
    const c = commanders.find((x) => x.id === 'hagen')!;
    near(c.ultimate!.description, hastes(c.ultimate)[0]);
    near(c.mechanic!.description, hastes(c.mechanic)[0]);
    const u = c.units.find((x) => hastes(x).length)!;
    near(u.description, hastes(u)[0]);
  });
  it('교리: 나디르 가벼운 발, 라훈 함께 달리기', () => {
    const doc = (id: string) => commanders.flatMap((c) => c.doctrines ?? []).find((d) => d.id === id)!.description;
    near(doc('nd_docLight'), -LIGHT.cooldown);
    near(doc('rh_docPack'), PACK.haste);
  });
});
