/** 쉬는 동안 그리지 않기 · 그림 장치를 돌려받은 뒤 밝기 되살리기 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { drawNow } from '../src/engine/loop';

const count = (o: { covered: boolean; paused: boolean; stirred: boolean }) => Array.from({ length: 60 }, (_, tick) => drawNow({ ...o, tick })).filter(Boolean).length;

describe('쉴 때는 덜 그린다', () => {
  it('싸우는 동안에는 거르지 않는다', () => expect(count({ covered: false, paused: false, stirred: false })).toBe(60));
  it('멈춘 채 가만히 있으면 절반만, 화면을 옮기거나 조준하면 모두 그린다', () => {
    expect(count({ covered: false, paused: true, stirred: false })).toBe(30);
    expect(count({ covered: false, paused: true, stirred: true })).toBe(60);
  });
  it('결과 화면이 덮으면 그리지 않는다', () => expect(count({ covered: true, paused: true, stirred: true })).toBe(0));
});

describe('그림 장치를 돌려받으면', () => {
  const src = readFileSync('src/render3d/battle3d.ts', 'utf8');
  it('하늘빛을 다시 굽고, 전투가 끝나면 듣기를 그만둔다', () => {
    expect(src).toContain("addEventListener('webglcontextrestored', b.relight)");
    expect(src).toContain("removeEventListener('webglcontextrestored', this.relight)");
  });
});
