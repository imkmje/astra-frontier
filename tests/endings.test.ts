/** 5.197.13 결말: 사령관마다 네 결말의 뒷이야기가 있고, 결말에 쓰는 그림 파일이 실제로 있다 */
import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { commanders } from '../src/data/registry';
import * as E from '../src/data/lore/ending';
import { WIDE } from '../src/ui/Portrait';

describe('결말', () => {
  it('사령관마다 네 결말의 뒷이야기가 따로 있다', () => {
    for (const book of [E.COMMANDER_EPILOGUE, E.PHASE2_COMMANDER_EPILOGUE, E.PHASE3_COMMANDER_EPILOGUE, E.PHASE4_COMMANDER_EPILOGUE]) {
      for (const c of commanders) expect((book[c.id] ?? '').length, c.id).toBeGreaterThan(30);
      expect(new Set(commanders.map((c) => book[c.id])).size).toBe(commanders.length);
      for (const k of Object.keys(book)) expect(commanders.some((c) => c.id === k), k).toBe(true);
    }
  });
  it('세상 이야기 뒤에 까는 전장 사진이 모두 있다', () => {
    for (const c of [...E.WORLD_EPILOGUE, ...E.PHASE2_WORLD_EPILOGUE, ...E.PHASE3_WORLD_EPILOGUE]) expect(existsSync(`public/fields/${c.field}.webp`), c.title).toBe(true);
  });
  it('넓은 초상 파일과 목록이 맞는다', () => {
    const files = new Set(readdirSync('public/portraits/wide').map((f) => f.replace('.webp', '')));
    for (const id of WIDE) expect(files.has(id), id).toBe(true);
    for (const c of commanders) expect(WIDE.has(c.id), c.id).toBe(files.has(c.id));
  });
});
