import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { coin, glue } from '../src/arena/glue';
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
describe('첫 화면의 글이 잘리지 않는다', () => {
  // 1180x738 에서 위쪽(이름, 소개, 그림 여섯)과 아래쪽(갈래, 여백)이 쓰는 높이를 빼면, 스킬 설명 네 줄(제목까지 116px)이 들어가려면 얼굴 여섯 줄은 330px 안이어야 한다
  it('갤럭시 탭처럼 낮은 화면에서는 얼굴 줄이 낮아져 설명 네 줄이 들어갈 자리를 낸다', () => {
    const css = readFileSync('src/arena/pick.css', 'utf8'), low = css.indexOf('@media (max-height: 780px)'), row = css.slice(low).match(/--row: calc\((\d+)px/);
    expect(low).toBeGreaterThan(css.indexOf('@media (max-height: 860px) {')); expect(Number(row![1]) * 6).toBeLessThanOrEqual(330);
    expect(Number(row![1]) - 3).toBeGreaterThanOrEqual(44); // 얼굴은 손가락으로 누를 만해야 한다
  });
  it('% 나 닫는 괄호 뒤의 조사는 앞말에 붙어 다닌다. 다른 글은 그대로다', () => {
    expect(glue('최대 체력 3%를 얻고 「벼림」이 식습니다')).toBe('최대 체력 3%\u2060를 얻고 「벼림」\u2060이 식습니다'); expect(glue('20% 줄어듭니다')).toBe('20% 줄어듭니다');
  });
  it('골드는 천 자리마다 쉼표를 찍는다', () => { expect(coin(1059.8)).toBe('1,059'); expect(coin(300)).toBe('300'); });
});
