import { describe, expect, it } from 'vitest';
import { DEFAULT_KEYS, KEY_ACTIONS, actionFor, bindKey, keyName, parseKeys, reservedKey } from '../src/ui/keybinds';

describe('키보드 단축키', () => {
  it('기본값은 모든 동작에 키가 있고 겹치지 않는다', () => {
    const codes = KEY_ACTIONS.map((a) => DEFAULT_KEYS[a.id]);
    expect(codes.every(Boolean)).toBe(true);
    expect(new Set(codes).size).toBe(codes.length);
    expect(actionFor(DEFAULT_KEYS, 'KeyQ')).toBe('skill1');
    expect(actionFor(DEFAULT_KEYS, 'Digit2')).toBe('unit2');
  });
  it('이미 쓰는 키를 주면 원래 동작은 키가 빈다', () => {
    const { map, taken } = bindKey(DEFAULT_KEYS, 'mechanic', 'KeyQ');
    expect(map.mechanic).toBe('KeyQ');
    expect(map.skill1).toBeNull();
    expect(taken).toBe('skill1');
    expect(actionFor(map, 'KeyQ')).toBe('mechanic');
    expect(actionFor(map, 'KeyF')).toBeNull();
    expect(DEFAULT_KEYS.skill1).toBe('KeyQ'); // 원본은 그대로
  });
  it('저장값 읽기: 깨진 값·모르는 동작은 버리고 기본값 위에 덮는다', () => {
    expect(parseKeys('{{')).toEqual(DEFAULT_KEYS);
    const m = parseKeys(JSON.stringify({ skill1: 'KeyA', foo: 'KeyB', unit1: 5, hero: null }));
    expect(m.skill1).toBe('KeyA');
    expect(m.unit1).toBe('Digit1');
    expect(m.hero).toBeNull();
    expect((m as Record<string, unknown>).foo).toBeUndefined();
  });
  it('키 이름과 막힌 키', () => {
    expect(keyName('KeyQ')).toBe('Q');
    expect(keyName('Digit3')).toBe('3');
    expect(keyName('Space')).toBe('스페이스');
    expect(keyName(null)).toBe('없음');
    expect(reservedKey('MetaLeft')).toBe(true);
    expect(reservedKey('KeyQ')).toBe(false);
  });
});
