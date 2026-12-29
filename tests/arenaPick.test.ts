import { beforeEach, describe, expect, it, vi } from 'vitest';
import { freshNews, goPlan, lastKind, noteKind, sawNews } from '../src/arena/picker';

beforeEach(() => { const m = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }); });
const base = { way: 'one' as const, hero: 'velo', name: '벨로', run: null, climb: null, last: null, want: null };

describe('첫 화면의 큰 단추', () => {
  it('하던 것이 없으면 묻지 않고 바로 시작한다', () => {
    expect(goPlan(base)).toEqual({ back: null, label: '벨로로 시작', ask: null });
    expect(goPlan({ ...base, way: 'today' }).label).toBe('벨로로 관문 시작');
  });
  it('하던 판이 있으면 큰 단추는 잇고, 새로 시작은 버려도 되는지 묻는다. 영웅을 바꾸면 이름도 바뀐다', () => {
    expect(goPlan({ ...base, run: 'velo' })).toEqual({ back: 'one', label: '새로 시작', ask: '하던 판을 버리고 시작할까요?' });
    expect(goPlan({ ...base, run: 'velo', hero: 'halvar', name: '케일' }).label).toBe('케일로 시작');
  });
  it('새로 시작해도 사라지지 않는 것은 묻지 않는다', () => {
    expect(goPlan({ ...base, climb: 'velo' })).toEqual({ back: 'gate', label: '벨로로 시작', ask: null });
    expect(goPlan({ ...base, way: 'gate', climb: 'velo' })).toEqual({ back: 'gate', label: '관문 새로 시작', ask: '하던 도전을 끝내고 시작할까요?' });
    expect(goPlan({ ...base, way: 'gate', run: 'velo' })).toMatchObject({ back: 'one', ask: null });
  });
  it('둘 다 있으면 나중에 한 것을 잇고, 손으로 고른 것이 앞선다. 사라진 것은 잇지 않는다', () => {
    const two = { ...base, run: 'velo', climb: 'ion' };
    expect(goPlan(two).back).toBe('one'); noteKind('gate'); expect(goPlan({ ...two, last: lastKind() }).back).toBe('gate');
    expect(goPlan({ ...two, last: 'gate', want: 'one' }).back).toBe('one'); expect(goPlan({ ...base, run: 'velo', last: 'gate', want: 'gate' }).back).toBe('one');
  });
});
describe('업데이트 기록의 점', () => {
  it('해 본 사람에게만, 새 판을 열어 볼 때까지 찍는다', () => {
    expect(freshNews('1.1.0', true)).toBe(true); sawNews('1.1.0'); expect(freshNews('1.1.0', true)).toBe(false); expect(freshNews('1.2.0', true)).toBe(true);
  });
  it('처음 온 사람에게는 찍지 않고, 다음 판부터 찍는다', () => { expect(freshNews('1.1.0', false)).toBe(false); expect(freshNews('1.1.0', true)).toBe(false); expect(freshNews('1.2.0', false)).toBe(true); });
});
