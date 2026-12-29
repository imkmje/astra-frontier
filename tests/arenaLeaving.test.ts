import { describe, expect, it } from 'vitest';
import { createElement, useContext } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Leaving } from '../src/arena/motion';
import { useEsc } from '../src/arena/Panel';
import fs from 'node:fs';

describe('닫히는 창과 Esc', () => {
  // 느린 기기에서 점수판이 흐려지는 동안 누른 Esc 를 점수판이 가로채 「잠시 멈춤」이 열리지 않았다
  it('사라지는 창은 자신이 사라지는 중임을 안다', () => {
    const Me = () => createElement('i', null, String(useContext(Leaving))), at = (v: boolean) => renderToStaticMarkup(createElement(Leaving.Provider, { value: v }, createElement(Me)));
    expect([at(false), at(true)]).toEqual(['<i>false</i>', '<i>true</i>']); expect(typeof useEsc).toBe('function');
  });
  it('Show 가 알리고 useEsc 가 듣는다', () => {
    expect(fs.readFileSync('src/arena/motion.tsx', 'utf8')).toContain('<Leaving.Provider value={!on}>'); expect(fs.readFileSync('src/arena/Panel.tsx', 'utf8')).toContain('if (useContext(Leaving)) on = false');
  });
});
