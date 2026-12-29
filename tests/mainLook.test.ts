/** 5.197 사령관의 색: 화면 강조색이 사령관마다 달라지므로, 어두운 글자가 읽히고 내 편이 적과 헷갈리지 않아야 한다 */
import fs from 'fs';
import { describe, expect, it } from 'vitest';
import { commanderById } from '../src/data/registry';
import { ownColor } from '../src/ui/Minimap';

const lum = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
};
describe('사령관의 색', () => {
  it('모든 사령관 색 위에서 어두운 글자가 읽힌다 (밝기 차 4.5배 이상)', () => {
    const bad = [...commanderById.values()].filter((c) => (lum(c.themeColor) + 0.05) / (lum('#0a0e15') + 0.05) < 4.5).map((c) => `${c.name} ${c.themeColor}`);
    expect(bad).toEqual([]);
  });
  it('작은 지도에서 내 편은 적의 붉은색과 구분된다', () => {
    expect(ownColor('#ff4d5e')).toBe('#f3f5f8');
    expect(ownColor('#e8503f')).toBe('#f3f5f8');
    expect(ownColor('#4fd1e8')).toBe('#4fd1e8');
  });
  it('새 화면 규칙은 모두 본편에만 걸린다 (아레나는 같은 index.css 를 쓴다)', () => {
    const css = fs.readFileSync('src/look.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
    const loose = [...css.matchAll(/(?:^|[{}])\s*([^{}@]+)\{/g)].map((m) => m[1].trim()).filter((s) => !s.includes("data-app='main'") && !/^\.(bt-shade|hq-goals)/.test(s));
    expect(loose).toEqual([]);
  });
});
