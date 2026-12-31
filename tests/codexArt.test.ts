/** 기록 보관소의 초상·사진이 실제 파일을 가리키는가 (6.0.5) */
import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { CODEX } from '../src/data/lore/codex';

const has = (p: string) => existsSync(new URL(`../public/${p}`, import.meta.url));

it('보관소 기록의 초상과 전장 사진이 모두 있다', () => {
  for (const e of CODEX) {
    for (const f of e.faces ?? []) expect(has(`portraits/${f}.webp`), `${e.title} ${f}`).toBe(true);
    const art = e.art ?? (e.unlock === 'start' ? undefined : e.unlock);
    if (art) expect(has(`fields/${art}.webp`), `${e.title} ${art}`).toBe(true);
  }
  expect(CODEX.filter((e) => e.faces).length).toBe(8);
});
