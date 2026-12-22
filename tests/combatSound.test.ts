/** 5.57 맞는 소리: 병종마다 재질·무기가 알맞은가, 소리 파일이 빠짐없이 있는가 */
import { existsSync, readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { isClose, isThrown, materialOf, weaponOf } from '../src/data/combatSound';
import { unitById } from '../src/data/registry';
import { hitSound } from '../src/engine/fx';
import type { BattleState } from '../src/engine/types';

const def = (id: string) => unitById.get(id)!;

describe('맞는 소리', () => {
  it('재질: 기계는 쇠, 생물은 살, 위상은 결정, 파수대는 돌, 망령은 유령', () => {
    for (const [id, m] of [['icl_railTank', 'metal'], ['en_juggernaut', 'metal'], ['un_rifle', 'flesh'], ['ksh_jaw', 'flesh'], ['cd_blackMother', 'flesh'],
      ['vel_warden', 'crystal'], ['en_mite', 'crystal'], ['en_archon', 'stone'], ['en_warden', 'stone'], ['oy_chain', 'ghost'], ['ech_shade', 'ghost'],
      ['en_hollowGuard', 'metal'], ['vlo_knight', 'metal']] as const) expect(materialOf(def(id)), id).toBe(m);
  });
  it('무기: 몸으로 치는 병력은 총알·광선이 아니라 날붙이·둔기', () => {
    for (const [id, w] of [['ech_reaper', 'blade'], ['bor_lancer', 'blade'], ['vlo_knight', 'blade'], ['mag_golem', 'blunt'], ['en_colossus', 'blunt'], ['zrk_hero', 'blunt'],
      ['urs_tentacle', 'blunt'], ['icl_railTank', 'bullet'], ['mrg_battery', 'bullet'], ['df_mortar', 'shell'], ['hel_corona', 'beam'], ['ign_flamer', 'beam']] as const)
      expect(weaponOf(def(id), def(id).projectile.style), id).toBe(w);
    // 이름표에 적은 병종이 실제로 있는가 (이름이 바뀌면 여기서 걸린다)
    const src = readFileSync('src/data/combatSound.ts', 'utf8');
    for (const [, id] of src.matchAll(/['\s{](\w+_\w+)(?:'|: ')/g)) if (!id.endsWith('_') && id !== 'df_phase') expect(unitById.has(id), id).toBe(true);
    // 사거리 80 넘게 떨어져 치는 병종을 근접으로 잘못 넣지 않았나 (몸집 큰 병종은 140 까지)
    for (const u of unitById.values()) if (isClose(u)) { expect(u.stats.attackRange, u.id).toBeLessThanOrEqual(150); expect(isThrown(u), u.id).toBe(false); }
  });
  it('소리 파일이 모두 있다', () => {
    const src = readFileSync('src/audio/sfx.ts', 'utf8');
    const files = [...src.matchAll(/\b((?:hit|lay)[A-Z]\w+): (\d)/g), ...src.matchAll(/\b(\w+): \{ n: (\d)/g)];
    expect(files.length).toBeGreaterThan(20);
    for (const [, k, n] of files) for (let i = 0; i < +n; i++) expect(existsSync(`public/audio/sfx/${k}_${i}.mp3`), `${k}_${i}`).toBe(true);
  });
  it('맞는 소리가 쏟아져도 다른 소리 자리를 남긴다', () => {
    const s = { sounds: [] } as unknown as BattleState;
    for (let i = 0; i < 200; i++) hitSound(s, def('icl_railTank'), 'rail', def('un_rifle'), { x: 0, y: 0 }, 130);
    expect(s.sounds.length).toBe(24);
    expect(s.sounds[0].hit).toEqual({ w: 'bullet', m: 'flesh', big: true });
  });
});
