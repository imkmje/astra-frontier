import { sortWords } from '../src/arena/wordorder';
/** 스킬을 눌렀는데 안 나가는 까닭, 첫판 안내가 한 자리에 머물지 않는 것, 상점의 재료 설명 */
import { describe, expect, it } from 'vitest';
import { SURE, castBlock, castVoid, overNix, sureCast, tellMe } from '../src/arena/castwhy';
import { CALM, calmUntil } from '../src/arena/calm';
import { fear } from '../src/arena/dread';
import { Guide } from '../src/arena/guide';
import { HERO_KEYS } from '../src/arena/heroes';
import { BUILD, itemById, nextBuy } from '../src/arena/items';
import { bodyOf, canCast, stun } from '../src/arena/rules';
import { nextGoal, partNote } from '../src/arena/shoptalk';
import { createArena, stepArena } from '../src/arena/sim';

const field = (hero: (typeof HERO_KEYS)[number] = 'velo') => { const a = createArena({ hero, seed: 7 }), h = a.heroes[0]; h.level = 10; h.cds = [0, 0, 0, 0]; return { a, h, u: bodyOf(a, h)! }; };

describe('스킬이 안 나가는 까닭', () => {
  it('쓸 수 있으면 까닭이 없고, 못 쓰면 반드시 까닭이 있다', () => {
    for (const k of HERO_KEYS) {
      const { a, h, u } = field(k); const same = (): void => { for (let i = 0; i < 4; i++) expect(castBlock(a, h, i) === '', `${k} ${i}`).toBe(canCast(a, h, i)); };
      same(); a.info.get(u.uid)!.rootUntil = a.b.time + 1; same(); a.info.get(u.uid)!.rootUntil = 0;
      u.skyUntil = a.b.time + 1; same(); u.skyUntil = undefined; a.info.get(u.uid)!.awayUntil = a.b.time + 1; same(); a.info.get(u.uid)!.awayUntil = 0;
      stun(a, u, 1); same(); expect(castBlock(a, h, 0)).toBe('묶여 있어 쓸 수 없습니다');
    }
    const { a, h, u } = field(); fear(a, u, 1, { x: u.pos.x + 50, y: u.pos.y }); expect(canCast(a, h, 0)).toBe(false); expect(castBlock(a, h, 0)).toContain('겁에 질려');
  });
  it('맞히는 스킬만, 닿는 적이 없을 때 알린다', () => {
    const { a, h, u } = field(), foe = bodyOf(a, a.heroes.find((x) => x.side === 'enemy')!)!;
    expect(castVoid(a, h, 0)).toBe(false); // 뛰어드는 스킬은 달아날 때도 쓴다
    expect(castVoid(a, h, 2)).toBe(true); u.pos = { x: 2000, y: 500 }; for (let n = 0; n < 12; n++) { foe.pos = { x: 2180, y: 500 }; stepArena(a); } expect(castVoid(a, h, 2)).toBe(false); expect(castVoid(a, h, 3)).toBe(false);
    foe.pos = { x: 2000 + h.def.skills[2].range + 200, y: 500 }; expect(castVoid(a, h, 2)).toBe(true);
  });
  it('같은 글을 거듭 띄우지 않는다', () => { const { a } = field(); tellMe(a, '가'); tellMe(a, '가'); tellMe(a, ''); expect(a.popups.length).toBe(1); });
});

describe('첫판 안내', () => {
  it('신호 안내는 안 해도 넘어가고, 오래 머문 안내는 다른 안내에 자리를 내준다', () => {
    const { a, h } = field(), g = new Guide(); h.auto = true; for (const id of ['buy', 'walk', 'fight', 'skill', 'level', 'home']) (g as unknown as { past: Set<string> }).past.add(id);
    h.cds[3] = 5; h.level = 4; a.b.time = 101; g.tick(a); expect(g.now?.id).toBe('sign');
    a.b.time = 117; g.tick(a); expect(g.now).toBeNull(); expect(g.did('sign')).toBe(true); expect(g.cheer).toBeNull();
    const k = new Guide(); (k as unknown as { past: Set<string> }).past.add('buy'); k.tick(a); expect(k.now?.id).toBe('walk'); a.b.time += 10; k.tick(a); expect(k.now?.id).toBe('walk');
    a.b.time += 15; k.tick(a); expect(k.now?.id).not.toBe('walk'); expect(k.did('walk')).toBe(false);
  });
});

describe('상점의 한 줄', () => {
  it('추천 재료는 만들 완성품을 말한다', () => {
    for (const k of HERO_KEYS) { const own: string[] = []; for (let n = 0; n < 4; n++) { const it = nextBuy(k, own, 0)!; expect(partNote(own, BUILD[k], it, true)).toContain(it.from ? '골드를 뺀' : nextGoal(own, BUILD[k])!.name); if (it.from) break; own.push(it.id); } }
    const saw = itemById.get('bloodsaw')!; expect(partNote([], BUILD.velo, saw, false)).toContain('줄어듭니다'); expect(partNote([saw.from![0]], BUILD.velo, saw, false)).toContain(`${itemById.get(saw.from![0])!.cost} 골드`);
  });
});

describe('닿는 적이 없는데 누른 스킬', () => {
  it('처음에는 아끼고, 같은 스킬을 곧 다시 누르면 나간다', () => {
    expect(sureCast(null, 3, 10)).toBe(false);
    expect(sureCast({ i: 3, at: 10 }, 3, 10.4)).toBe(true);
    expect(sureCast({ i: 3, at: 10 }, 2, 10.4)).toBe(false);
    expect(sureCast({ i: 3, at: 10 }, 3, 10 + SURE + 0.1)).toBe(false);
  });
});

it('낱말 풀이는 이 판에 나온 영웅의 낱말부터 보인다', () => {
  const w: Array<[string, string]> = [['도발', '마르타에게 붙들렸습니다.'], ['느려짐', '걷는 속도가 줄었습니다.'], ['판결', '방어력이 오르고 줄어듭니다.'], ['버팀', '로건의 방벽 안에 있습니다.']];
  expect(sortWords(w, ['마르타', '로건', '오르'], ['로건']).map((x) => x[0])).toEqual(['버팀', '느려짐', '판결', '도발']);
});

it('취소 칸은 스킬을 쥔 엄지에서 가깝고, 오른쪽의 적을 겨누는 손길에는 걸리지 않는다', () => {
  // arena.css 의 자리: 오른쪽 아래 모서리에서 잰 단추 가운데 (오른쪽에서, 아래에서)
  const skills = [[199, 61], [187, 151], [105, 195], [199, 249]], W = 1376, H = 1032, box = { left: W - 24 - 92, top: H - 288 - 92, width: 92, height: 92 }, cx = box.left + 46, cy = box.top + 46;
  for (const [r, b] of skills) {
    const x = W - r, y = H - b, d = Math.hypot(cx - x, cy - y);
    expect(d).toBeLessThan(310); expect(overNix(box, cx, cy, d)).toBe(true);
    for (let g = -60; g <= 60; g += 10) for (const l of [40, 85, 100]) expect(overNix(box, x + Math.cos(g * Math.PI / 180) * l, y + Math.sin(g * Math.PI / 180) * l, l)).toBe(false);
  }
});

it('막 뜬 창은 연타하던 손이 멎을 때까지 기다리되, 끝없이 기다리지는 않는다', () => {
  expect(calmUntil(0)).toBe(CALM.first); expect(calmUntil(300)).toBe(CALM.first);
  expect(calmUntil(700)).toBe(700 + CALM.gap); // 아직 두드리고 있으면 미룬다
  let t = 0, end = CALM.first; while (t < end && t < 9000) { end = calmUntil(t); t += 120; } expect(end).toBe(CALM.most); // 쉬지 않고 두드려도 끝은 있다
});
