/** 5.57 맞는 소리: 병종마다 재질·무기가 알맞은가, 소리 파일이 빠짐없이 있는가 */
import { existsSync, readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { jumpSound } from '../src/engine/hero';
import { deathBodyOf, feelOf, shotOf, toneOf, isClose, isThrown, materialOf, weaponOf } from '../src/data/combatSound';
import { FLIGHT } from '../src/data/flight';
import { landDelay } from '../src/data/attackMotion';
import { missions, unitById } from '../src/data/registry';
import { heavyMark, hitSound } from '../src/engine/fx';
import { crowdGain, DUCK, hasRoom, rankOf, ROOM } from '../src/audio/priority';
import { HITCH_HOLD, hitchClock, JOLT_DUR, joltPush, THUMP_MAX, thumpOf } from '../src/render3d/heavyHit';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import type { BattleState, SoundEvent, UnitState } from '../src/engine/types';

const def = (id: string) => unitById.get(id)!;

/** 한 기를 샌드백 앞에 세우고 sec 초 동안 난 소리 */
const bout = (id: string, foe = 'un_ironwall', gap = 0, sec = 5, main = 'logan', hp = 1e6): SoundEvent[] => {
  const { state: s, ctx } = createBattle({ mission: missions[0], loadout: { mainCommanderId: main, deputyId: 'dp_hana', allyId: null },
    theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 5, allyLevel: 5 });
  s.auto.produceSet = []; s.auto.skillSet = [];
  const c = ctx.mission.map.points.find((p) => p.kind === 'playerBase')!.pos;
  s.units = [];
  const u = spawnUnit(s, id, 'player', 'player', { x: c.x + 200, y: c.y }, { type: 'idle' })!, e = spawnUnit(s, foe, 'enemy', 'enemyAI', { x: c.x + 200 + (gap || u.radius + def(foe).visual.size), y: c.y }, { type: 'idle' })!;
  for (const x of [u, e]) if (!s.units.includes(x)) s.units.push(x);
  e.stats.maxHp = e.hp = hp; e.stats.attackDamage = 0; e.stats.attackRange = 0; e.stats.moveSpeed = 0; e.cooldown = 1e9;
  const out: SoundEvent[] = [];
  for (let i = 0; i < sec * 30; i++) { s.sounds.length = 0; step(s, ctx); out.push(...s.sounds); }
  return out;
};
const bout2 = (id: string, foe: string) => bout(id, foe, 0, 5, 'logan', 40);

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
    const src = readFileSync('src/data/combatSound.ts', 'utf8').split('const OLD_ARMS')[0]; // 그 아래는 이름 앞머리 표라 따로 본다
    for (const [, id] of src.matchAll(/['\s{](\w+_\w+)(?:'|: ')/g)) if (!id.endsWith('_') && id !== 'df_phase') expect(unitById.has(id), id).toBe(true);
    // 사거리 80 넘게 떨어져 치는 병종을 근접으로 잘못 넣지 않았나 (몸집 큰 병종은 140 까지)
    for (const u of unitById.values()) if (isClose(u)) { expect(u.stats.attackRange, u.id).toBeLessThanOrEqual(150); expect(isThrown(u), u.id).toBe(false); }
  });
  it('5.155 뿌리 채찍·갈고리·물줄기는 광선 소리를 내지 않는다', () => {
    for (const [id, w, shot] of [['cd15_core', 'blunt', 'shotHurl'], ['cd_tangle', 'blunt', 'shotHurl'], ['lc_crane', 'blunt', 'shotHurl'], ['mar_serpent', 'shell', 'shotJet']] as const) {
      const d = def(id); expect(weaponOf(d, d.projectile.style), id).toBe(w); expect(shotOf(d, d.projectile.style, 'shotRail'), id).toBe(shot);
    }
  });
  it('느낌 (5.77): 총·광선·기계는 옛 칼과 주먹 소리를 내지 않고, 기사와 맨손은 그대로 낸다', () => {
    const feel = (id: string) => feelOf(def(id), weaponOf(def(id), def(id).projectile.style));
    for (const [id, f] of [['v07_shockRifleman', 'bullet'], ['v07_orbitalSniper', 'bullet'], ['v07_jumpAssaulter', 'vibro'], ['v07_heavyDropper', 'bullet'],
      ['vk_frame', 'bullet'], ['vk_warden', 'slam'], ['vk_beam', 'beam'], ['vk_swarm', 'beam'], ['ion_hero', 'vibro'], ['exm_hero', 'vibro'], ['en_colossus', 'slam'],
      ['vlo_knight', 'edge'], ['vlo_squire', 'fist'], ['en_hollowGuard', 'edge'], ['zrk_hero', 'fist'], ['ksh_jaw', 'claw'], ['en_mite', 'claw'], ['sel_behemoth', 'fist'],
      ['ign_flamer', 'burn'], ['mrg_flameTank', 'burn'], ['vlo_archer', 'dart'], ['hlv_javelin', 'dart'], ['odr_spitter', 'acid'], ['icl_siegeWalker', 'shell'], ['ev_rifle', 'bullet']] as const)
      expect(feel(id), id).toBe(f);
    // 주인이 이미 쓰러졌어도 어울리는 기본값을 낸다
    expect(feelOf(undefined, 'blade')).toBe('vibro'); expect(feelOf(undefined, 'blunt')).toBe('slam'); expect(feelOf(undefined, 'bullet')).toBe('bullet');
  });
  it('세력 색 (5.77): 세력마다 정해진 울림이 붙고, 총과 기계의 군대에는 붙지 않는다', () => {
    for (const [id, t] of [['hel_ray', 'light'], ['vel_lancer', 'glass'], ['arc_swarmling', 'bio'], ['ksh_jaw', 'bio'], ['grt_scrapper', 'scrap'], ['bor_rifle', 'frost'], ['ech_reaper', 'void'], ['exm_hero', 'halo'],
      ['en_mite', 'glass'], ['en_spitter', 'bio'], ['v07_shockRifleman', undefined], ['vk_frame', undefined], ['un_rifle', undefined], ['en_archon', undefined]] as const) expect(toneOf(def(id)), id).toBe(t);
    // 앞머리 표에 적은 이름이 실제로 있는가
    const src = readFileSync('src/data/combatSound.ts', 'utf8'), ids = [...unitById.keys()];
    const table = src.slice(src.indexOf('const OLD_ARMS'), src.indexOf('const has ='));
    for (const [, p] of table.matchAll(/'(\w+_\w*)'/g)) expect(ids.some((id) => id.startsWith(p)), p).toBe(true);
  });
  it('소리 파일이 모두 있다', () => {
    const src = readFileSync('src/audio/sfx.ts', 'utf8');
    const files = [...src.matchAll(/\b((?:(?:hit|lay|feel|tone)[A-Z]\w+)|ricochet): (\d)/g), ...src.matchAll(/\b(\w+): \{ n: (\d)/g)];
    expect(files.length).toBeGreaterThan(20);
    for (const [, k, n] of files) for (let i = 0; i < +n; i++) expect(existsSync(`public/audio/sfx/${k}_${i}.mp3`), `${k}_${i}`).toBe(true);
  });
  it('맞는 소리가 쏟아져도 다른 소리 자리를 남긴다', () => {
    const s = { sounds: [] } as unknown as BattleState;
    for (let i = 0; i < 200; i++) hitSound(s, def('icl_railTank'), 'rail', def('un_rifle'), { x: 0, y: 0 }, 130);
    expect(s.sounds.length).toBe(24);
    expect(s.sounds[0].hit).toEqual({ w: 'bullet', m: 'flesh', big: true, feel: 'bullet' });
  });

  const kinds = (l: SoundEvent[]) => new Set(l.map((e) => e.kind));

  it('몸으로 치면 휘두르는 소리와 맞는 소리가 짝을 이루고, 총성·광선 소리는 나지 않는다', () => {
    for (const id of ['ech_reaper', 'bor_lancer', 'mag_golem', 'lc_stoker', 'gd_infantry', 'vlo_knight', 'hlv_shield', 'arc_swarmling']) {
      const l = bout(id), k = kinds(l);
      expect(k.has('swing'), id).toBe(true); expect(k.has('hit'), id).toBe(true);
      for (const x of ['shotLight', 'shotHeavy', 'shotRail', 'shotBeam', 'slash'] as const) expect(k.has(x), `${id} ${x}`).toBe(false);
      const hits = l.filter((e) => e.kind === 'hit' && (e.hit!.w === 'blade' || e.hit!.w === 'blunt'));
      expect(hits.length, id).toBeGreaterThan(0);
      for (const h of hits) expect(h.delay, id).toBeCloseTo(landDelay(id), 5);
    }
  });
  it('던지는 병력은 던지는 소리, 불을 뿜는 병력은 불길, 팀파니 거상은 북소리', () => {
    expect(kinds(bout('hlv_javelin', 'un_ironwall', 150)).has('toss')).toBe(true);
    expect(kinds(bout('hlv_javelin', 'un_ironwall', 150)).has('shotLight')).toBe(false);
    for (const id of ['mrg_flameTank', 'ign_flamer', 'ev_flamer']) { const k = kinds(bout(id)); expect(k.has('flame'), id).toBe(true); expect(k.has('shotBeam'), id).toBe(false); expect(k.has('boomSmall'), id).toBe(false); }
    expect(kinds(bout('tn_timpani', 'un_ironwall', 150, 8, 'tonica')).has('drum')).toBe(true);
    expect(kinds(bout('v07_shockRifleman', 'un_ironwall', 100)).has('shotLight')).toBe(true);
  });
  it('빗나가면 휘두르는 소리만 난다: 맞은 것이 없으면 맞는 소리도 없다', () => {
    const l = bout('vlo_squire', 'un_ironwall', 600, 2);
    expect(l.some((e) => e.kind === 'hit' && e.hit!.w === 'blunt')).toBe(false);
  });
});

describe('묵직한 한 방 (5.59)', () => {
  it('동작 시계는 닿는 순간까지 그대로 가고, 잠깐 멈췄다가 거꾸로 가지 않고 이어진다', () => {
    let prev = -1;
    for (let e = 0; e < 0.6; e += 0.005) { const c = hitchClock(e, 0.1, HITCH_HOLD); expect(c).toBeGreaterThanOrEqual(prev); expect(e - c).toBeLessThanOrEqual(HITCH_HOLD + 1e-9); prev = c; }
    expect(hitchClock(0.08, 0.1, HITCH_HOLD)).toBe(0.08); expect(hitchClock(0.15, 0.1, HITCH_HOLD)).toBe(0.1); expect(hitchClock(0.5, 0.1, 0)).toBe(0.5);
  });
  it('밀림은 0에서 시작해 0으로 끝나고 1을 넘지 않으며, 흔들림에는 한도가 있다', () => {
    expect(joltPush(-0.01)).toBe(0); expect(joltPush(JOLT_DUR)).toBe(0); expect(joltPush(0.04)).toBeCloseTo(1);
    for (let e = 0; e < JOLT_DUR; e += 0.01) { expect(joltPush(e)).toBeGreaterThanOrEqual(0); expect(joltPush(e)).toBeLessThanOrEqual(1); }
    expect(thumpOf(0.3)).toBe(0); expect(thumpOf(9)).toBe(THUMP_MAX);
  });
  it('작은 피해에는 표시가 없고, 표시는 자리·체력·난수를 바꾸지 않는다', () => {
    const u = (id: string, x: number) => ({ defId: id, pos: { x, y: 0 }, stats: { maxHp: 200 }, hp: 200 }) as unknown as UnitState;
    const s = { time: 5, rng: 7 } as unknown as BattleState, a = u('vlo_knight', 0), b = u('en_mite', 30);
    heavyMark(s, a, b, a.pos, 10); expect(b.jolt).toBeUndefined(); expect(a.hitchAt).toBeUndefined();
    heavyMark(s, a, b, a.pos, 100); expect(b.jolt!.dir).toBeCloseTo(0); expect(b.jolt!.at).toBeCloseTo(5 + landDelay('vlo_knight')); expect(a.hitchAt).toBe(b.jolt!.at);
    expect(b.pos).toEqual({ x: 30, y: 0 }); expect(b.hp).toBe(200); expect((s as unknown as { rng: number }).rng).toBe(7);
  });
});

describe('쏘는 소리·쓰러지는 소리 (5.60)', () => {
  it('병력에 어울리는 발사음을 고른다', () => {
    const shot = (id: string) => { const d = def(id), st = d.projectile.style; return shotOf(d, st, st === 'shell' || st === 'grenade' ? 'shotHeavy' : 'shotLight'); };
    expect(shot('v07_shockRifleman')).toBe('shotLight'); expect(shot('v07_orbitalSniper')).toBe('shotSniper'); expect(shot('vlo_archer')).toBe('shotBow');
    expect(shot('en_spitter')).toBe('shotSpit'); expect(shot('jn_archer')).toBe('shotShard'); expect(shot('icl_siegeWalker')).toBe('shotHeavy');
    expect(shot('ev_rifle')).toBe('shotLight');
    expect(shot('ign_giant')).toBe('shotLight'); expect(shot('lgn_ironHowitzer')).toBe('shotHeavy'); expect(shot('lgn_rockCitadel')).toBe('shotHeavy'); // 공격력을 올려도 소리는 그대로
  });
  it('5.152 던지고 뿜는 것은 총성·대포·포탄 소리를 내지 않고, 재질대로 터진다', () => {
    const base = { shell: 'shotHeavy', grenade: 'shotHeavy' } as Record<string, 'shotHeavy'>;
    const shot = (id: string) => shotOf(def(id), def(id).projectile.style, base[def(id).projectile.style] ?? 'shotLight');
    const feel = (id: string) => feelOf(def(id), weaponOf(def(id), def(id).projectile.style));
    for (const [id, a, b] of [['exm_cannon', 'shotGlow', 'glow'], ['rl_lantern', 'shotGlow', 'glow'], ['rie_resonator', 'shotWave', 'wave'], ['tn_choir', 'shotWave', 'wave'], ['mar_spout', 'shotJet', 'water'],
      ['bor_mortar', 'shotHurl', 'ice'], ['mag_crusher', 'shotHurl', 'rock'], ['en_hiveMother', 'shotSpit', 'acid'], ['en_brood', 'shotHurl', 'rock'], ['df_frostSpire', 'shotShard', 'ice'], ['urs_inker', 'shotSpit', 'water'], ['nb_blower', 'shotSpit', 'puff'],
      ['fx_ember', 'shotBow', 'dart'], ['vn_harpooner', 'shotHurl', 'dart'], ['zrk_spiker', 'shotLight', 'dart'], ['sg_logcart', 'shotCannon', 'rock']] as const) {
      if (!isThrown(def(id))) expect(shot(id), id).toBe(a);
      expect(feel(id), id).toBe(b);
    }
    // 던지는 물건 표에 있는 병력은 하나도 포탄 소리로 터지지 않는다 (불붙은 병은 불꽃이 맞다)
    for (const [id, f] of Object.entries(FLIGHT)) if (f.burst !== 'fire') expect(feel(id), id).not.toBe('shell');
    // 실제로 싸울 때: 폭발음이 겹치지 않고 재질 소리가 난다. 진짜 포탄은 그대로 터진다
    for (const [id, b] of [['bor_mortar', 'ice'], ['sel_spitter', 'acid'], ['rie_resonator', 'wave'], ['exm_cannon', 'glow']] as const) {
      const l = bout(id, 'un_ironwall', 150);
      expect(l.some((e) => e.kind === 'hit' && e.hit!.feel === b), id).toBe(true); expect(l.some((e) => e.kind === 'boomSmall' || e.kind === 'boomBig'), id).toBe(false);
    }
    expect(bout('icl_siegeWalker', 'un_ironwall', 150).some((e) => e.kind === 'boomSmall')).toBe(true);
  });
  it('사람은 짐승 소리를, 기계는 살 소리를 내지 않는다', () => {
    for (const id of ['v07_shockRifleman', 'zrk_hero', 'tr_hero', 'ru_pruner', 'un_rifle']) expect(deathBodyOf(def(id)), id).toBe('human');
    for (const id of ['icl_siegeWalker', 'un_walker', 'un_gateEngine']) expect(deathBodyOf(def(id)), id).toBeUndefined();
    expect(deathBodyOf(def('en_spitter'))).toBe('beast'); expect(deathBodyOf(def('en_mite'))).toBe('crystal'); expect(deathBodyOf(def('ru_ancient'))).toBe('wood'); expect(deathBodyOf(def('oy_keener'))).toBe('ghost');
  });
  it('쓰러질 때 몸 종류가 소리에 실린다', () => {
    const l = bout2('vlo_knight', 'en_mite'); expect(l.some((e) => (e.kind === 'deathSmall' || e.kind === 'deathBig') && e.body === 'crystal')).toBe(true);
  });
});

describe('소리 우선순위 (5.61)', () => {
  it('경고·궁극기 → 보스·영웅 → 큰 폭발 → 보통 → 자잘한 총성 순서다', () => {
    const r = [rankOf({ kind: 'warn' }), rankOf({ kind: 'shotLight', lead: true }), rankOf({ kind: 'boomBig' }), rankOf({ kind: 'shotHeavy' }), rankOf({ kind: 'shotLight' })];
    expect(r).toEqual([0, 1, 2, 3, 4]);
    expect(rankOf({ kind: 'hit', hit: { w: 'blade', m: 'metal', big: true } })).toBe(2); expect(rankOf({ kind: 'hit', hit: { w: 'bullet', m: 'metal', big: false } })).toBe(4);
  });
  it('붐비면 아래 등급부터 막히고, 알림은 언제나 난다', () => {
    expect(ROOM[4]).toBeLessThan(ROOM[3]); expect(ROOM[3]).toBeLessThan(ROOM[2]); expect(ROOM[2]).toBeLessThan(ROOM[1]);
    expect(hasRoom(4, 20)).toBe(false); expect(hasRoom(1, 20)).toBe(true); expect(hasRoom(0, 999)).toBe(true);
    expect(crowdGain(4, 0)).toBe(1); expect(crowdGain(4, 18)).toBeCloseTo(0.55); expect(crowdGain(2, 18)).toBe(1);
    for (const d of Object.values(DUCK)) { expect(d!.to).toBeGreaterThan(0.3); expect(d!.hold).toBeLessThan(2); }
  });
  it('보스와 영웅의 공격·맞는 소리에는 앞세우는 표시가 붙는다', () => {
    const l = bout('vlo_knight'); expect(l.filter((e) => e.kind === 'swing' && e.lead).length).toBeGreaterThan(0); expect(l.filter((e) => e.kind === 'hit' && e.lead).length).toBeGreaterThan(0);
    expect(bout('vlo_squire').some((e) => e.kind === 'swing' && e.lead)).toBe(false);
  });
});

describe('5.77 옛날 게임 같은 소리 걷어내기', () => {
  it('소리 파일이 표에 적힌 수만큼 모두 있다', () => {
    const src = readFileSync('src/audio/sfx.ts', 'utf8'), body = src.slice(src.indexOf('const SAMPLES'), src.indexOf('const MAT_GAIN'));
    const list = [...body.matchAll(/(\w+): (?:\{ n: )?(\d+)(?=[,\s}])/g)].filter((m) => !['n', 'gain', 'rate'].includes(m[1]));
    expect(list.length).toBeGreaterThan(70);
    for (const [, k, n] of list) for (let i = 0; i < +n; i++) expect(existsSync(`public/audio/sfx/${k}_${i}.mp3`), `${k}_${i}`).toBe(true);
  });
  it('맨몸 영웅은 추진기 소리로 뛰지 않는다', () => {
    expect(jumpSound('lnx_hero')).toBe('thrust'); expect(jumpSound('zrk_hero')).toBe('leap'); expect(jumpSound('tr_hero')).toBe('leap');
  });
});
