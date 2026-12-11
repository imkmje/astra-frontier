/** 4.29: 기원 시너지 — 주력과 같은 기원의 AI 아군·부관 수로 기원 특성이 커진다 */
import { describe, expect, it } from 'vitest';
import { originSynergy, synergyModifiers } from '../src/data/origins';
import { commanderById, missions } from '../src/data/registry';
import { createBattle } from '../src/engine/simulation';
import { resolveGlobal } from '../src/engine/stats';

const C = (id: string) => commanderById.get(id)!;
const refund = (main: string, deputyId: string, allyId?: string) => {
  const { state: s } = createBattle({ mission: missions[0], loadout: { mainCommanderId: main, deputyId, allyId }, theme: { player: '#fff', enemy: '#f00' } });
  return s;
};

describe('기원 시너지 (4.29)', () => {
  it('주력과 같은 기원만 센다 (부관 전용 인물은 기원이 없다)', () => {
    expect(originSynergy(C('grit'), C('bran'), '고철').count).toBe(3);
    expect(originSynergy(C('grit'), C('bran'), undefined).count).toBe(2);
    expect(originSynergy(C('grit'), C('ironclad'), '고철').count).toBe(2);
    expect(originSynergy(C('grit'), C('ironclad'), '강철').count).toBe(1);
    // AI 아군과 부관끼리만 같아도 주력이 빠지면 시너지 없음
    expect(originSynergy(C('grit'), C('ironclad'), '강철').count).toBe(1);
  });

  it('둘이면 기원 특성 1.5배, 셋이면 2배 + 추가 효과, AI 아군도 받는다', () => {
    const two = synergyModifiers(originSynergy(C('grit'), null, '고철'), C('grit'), null);
    expect(two.player.find((m) => m.stat === 'scrapRefund')?.value).toBeCloseTo(0.075);
    expect(two.ally).toEqual([]);
    const three = synergyModifiers(originSynergy(C('grit'), C('bran'), '고철'), C('grit'), C('bran'));
    expect(three.player.find((m) => m.stat === 'scrapRefund')?.value).toBeCloseTo(0.15);
    expect(three.player.some((m) => m.stat === 'unitCost')).toBe(true);
    expect(three.ally.some((m) => m.stat === 'scrapRefund')).toBe(true);
  });

  it('위상 회피는 간격이 줄어든다 (8초 → 셋이면 4초)', () => {
    const veil = C('veil');
    const m = synergyModifiers({ origin: '위상', count: 3, ally: true, deputy: true }, veil, null).player.find((x) => x.stat === 'phaseEvade')!;
    expect(8 + m.value).toBeCloseTo(4);
  });

  it('전투에 실제로 들어간다', () => {
    const solo = refund('grit', 'dp_hana');
    const syn = refund('grit', 'bran');
    const n = (s: ReturnType<typeof refund>) => s.modifiers.player.filter((m) => m.stat === 'scrapRefund').reduce((a, m) => a + m.value, 0);
    expect(n(syn)).toBeCloseTo(n(solo) + 0.075);
    expect(resolveGlobal('unitCost', 1, syn.modifiers.player)).toBeDefined();
  });
});
