/* 오류 화면에서 복사하는 글: 어디서 무엇이 났는지는 담고, 주소와 개인 자료는 담지 않는다 */
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { crashText, noteField, notePlace, noteStop, stopText } from '../src/arena/crash';
import { HEROES, HERO_KEYS } from '../src/arena/heroes';
import { Keeper, openRun } from '../src/arena/resume';
import { taskRows, masteryOf } from '../src/arena/mastery';
import { createArena, stepArena } from '../src/arena/sim';
import { ARENA_VERSION } from '../src/arena/version';
import { ErrorBoundary } from '../src/ui/ErrorBoundary';

const at = new Date(2026, 0, 2, 3, 4, 5);
const boom = (): Error => { const e = new Error('읽을 수 없음 https://my.example.app/arena.html?token=secret#k'); e.stack = `Error: 읽을 수 없음\n    at x (https://my.example.app/assets/view-AbC.js:12:345)\n    at y (blob:https://my.example.app/1234-55:1:2)`; return e; };

afterEach(() => vi.unstubAllGlobals());

describe('아레나 오류 글', () => {
  it('판 번호, 시각, 영웅, 전장, 판 시간, 오류를 담는다. 접속한 주소는 담지 않는다', () => {
    const a = createArena({ hero: 'doha', seed: 1 }); for (let i = 0; i < 40; i++) stepArena(a);
    notePlace({ screen: '판', hero: 'doha', map: 'stellar', rule: 'std', level: 'normal' }); noteField(a);
    const t = crashText(boom(), at);
    for (const w of [ARENA_VERSION, '2026-01-02 03:04:05', '영웅: 도하', '전장: 스텔라 브리지', '판 시간: 0:0', '읽을 수 없음', 'view-AbC.js:12:345']) expect(t).toContain(w);
    expect(t).not.toMatch(/example|secret|https?:|undefined|NaN|doha|stellar/);
  });
  it('판에서 나오면 지난 판의 일은 적지 않고, 저장 자료를 읽지 않는다', () => {
    const got = vi.fn(() => '비밀'); vi.stubGlobal('localStorage', { getItem: got, setItem: () => {}, removeItem: () => {} });
    notePlace({ screen: '영웅 고르기', hero: 'tarae', map: 'horizon', rule: 'std', level: 'easy' });
    const t = crashText(boom(), at); expect(t).toContain('화면: 영웅 고르기'); expect(t).not.toContain('판 시간'); expect(t).not.toContain('비밀'); expect(got).not.toHaveBeenCalled();
  });
  it('어느 영웅이든 이름으로 적고, 글은 길어지지 않는다', () => {
    for (const k of HERO_KEYS) { notePlace({ screen: '영웅 고르기', hero: k, map: 'horizon', rule: 'std', level: 'easy' }); expect(crashText(new Error('x'), at)).toContain(`영웅: ${HEROES[k].name}`); }
    const e = new Error('가'.repeat(9000)); expect(crashText(e, at).length).toBeLessThanOrEqual(3000);
  });
  it('셈하다 멈춘 판: 까닭을 적고, 어긋난 상태로 멀쩡한 저장을 덮지 않는다', () => {
    noteStop(new TypeError('셈 실패')); expect(stopText()).toContain('오류: 셈 실패'); noteStop(undefined); expect(stopText()).toContain('그림 장치가 돌아오지 않음'); noteStop('글로 던진 것'); expect(stopText()).toContain('글로 던진 것');
    const m = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } });
    const a = createArena({ hero: 'arae', seed: 2 }), k = new Keeper(a); for (let i = 0; i < 60; i++) stepArena(a); expect(k.save()).toBe(true); const t = a.b.time;
    for (let i = 0; i < 60; i++) stepArena(a); k.hold(); expect(k.save()).toBe(false); k.watch(); expect(openRun()!.a.b.time).toBe(t);
    expect(readFileSync('src/arena/view.ts', 'utf8')).toMatch(/this\.turn\(dt\); this\.took/); // 고리는 붙잡는 쪽을 부른다
  });
  it('아레나 입구는 아레나의 글을 쓰고, 본편 입구는 본편 그대로다', () => {
    expect(readFileSync('src/arena/main.tsx', 'utf8')).toContain('report={crashText}'); expect(readFileSync('src/main.tsx', 'utf8')).toContain('<ErrorBoundary>');
    expect(renderToStaticMarkup(createElement(ErrorBoundary, { children: '속' }))).toBe('속');
  });
});

describe('영웅 목록을 도는 화면', () => {
  it('어느 영웅이든 이름과 과제 넷이 있고 숙련도를 셀 수 있다', () => {
    for (const k of HERO_KEYS) { expect(HEROES[k].name, k).toMatch(/[가-힣]/); expect(taskRows([], k).length, k).toBe(4); expect(masteryOf([], k).step, k).toBeGreaterThan(0); }
  });
});
