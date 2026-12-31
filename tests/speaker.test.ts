/** 무전과 대화에서 말하는 사람의 얼굴 (6.0.6) */
import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { NPC_PORTRAIT, PHOTO } from '../src/ui/Portrait';
import { speakerOf } from '../src/ui/speaker';

/** 아직 얼굴 그림이 없는 말하는 이. 그림이 생기면 여기서 뺀다 */
const FACELESS = ['아귀', '선주', '선주의 기록', '카르 오르덴', '본대 교관', '파수대', '천인 관측자', '세른'];

it('이야기에서 말하는 사람은 얼굴이 있거나 명단에 있다', () => {
  const names = new Set<string>();
  for (const m of missions) for (const [, who] of JSON.stringify(m).matchAll(/"who":"([^"]+)"/g)) names.add(who);
  expect(names.has('하나')).toBe(true);
  expect([...names].filter((n) => !speakerOf(n) && !FACELESS.includes(n))).toEqual([]);
});

it('이름만 있는 인물의 초상 파일이 있다', () => {
  for (const { id } of Object.values(NPC_PORTRAIT)) {
    expect(PHOTO.has(id), id).toBe(true);
    expect(existsSync(new URL(`../public/portraits/${id}.webp`, import.meta.url)), id).toBe(true);
  }
});
