/** 화면에 보이는 글의 낱말: 뜻에 맞지 않는 말과, 같은 규칙을 다르게 부르는 말이 다시 들어오지 않게 한다 */
import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { BOONS } from '../src/arena/boons';
import { CLASSES } from '../src/arena/classes';
import { FOE_TIPS } from '../src/arena/foetips';
import { HEROES, HERO_KEYS } from '../src/arena/heroes';
import { TROPHY } from '../src/arena/hunt';
import { ITEMS, TRAIT_TEXT } from '../src/arena/items';
import { WORDS } from '../src/arena/words';

/** 쓰지 않는 말과 그 대신 쓰는 말 */
const BANNED: Array<[RegExp, string]> = [
  [/다칩|다치|다쳐|다친|아픕|아프|아파|아픈/, '피해를 입습니다, 피해를 줍니다'],
  [/되찾|(?<!편이 )낫습니다|낫게|낫고|아뭅|아물|체력을 [^.]*채[우웁워]/, '체력을 회복합니다, 회복시킵니다'],
  [/기절|어지럽/, '묶습니다, 묶입니다 (이름표가 「묶임」이다)'],
  [/둘레 \d|반지름|곁 ?\(?\d/, '반경 N 안'],
  [/재사용|대기시간|대기[가는도를] /, '대기 시간'],
  [/걸음[이을] \d|공격이 \d|빨리 걷/, '이동 속도, 공격 속도'],
  [/듣습니다|듣지 않|치지 않습니다\. 유충|피해는 치지|데고|뎁니다|이로움/, '적용됩니다, 통합니다, 세지 않습니다, 피해를 입습니다, 장점'],
  [/피해를 (\S+ )?(더 |덜 )?받(고|습니다|으며)/, '피해를 입습니다'],
  [/동안[^.]* 맞지 않(습니다|고|으며)/, '공격받지 않습니다'],
  [/풀숲/, '수풀'], [/막타|마지막 일격/, '마지막 한 방'], [/글쇠|자판/, '키, 키보드'],
  [/피해를 \d+%씩 (더 )?입/, '무엇의 몇 %인지 밝힌다: 처음 피해의 N%'],
];
let odd: string[] = [];
const clean = (where: string, text: string): void => { for (const [bad, good] of BANNED) { const m = text.match(bad); if (m) odd.push(`${where}: 「${m[0]}」 대신 「${good}」: ${text.slice(Math.max(0, m.index! - 40), m.index! + 40)}`); } };

describe('아레나 화면 글의 낱말', () => {
  afterEach(() => { const l = odd; odd = []; expect(l).toEqual([]); });
  it('영웅 소개와 스킬 설명', () => { for (const k of HERO_KEYS) { const h = HEROES[k]; clean(h.name, h.blurb); for (const s of h.skills) clean(`${h.name} ${s.name}`, s.desc); } });
  it('낱말 풀이와 상대할 때', () => { expect(WORDS.length).toBeGreaterThan(80); for (const [w, t] of WORDS) clean(w, t); for (const k of HERO_KEYS) { clean(HEROES[k].name, FOE_TIPS[k].watch); clean(HEROES[k].name, FOE_TIPS[k].counter); } });
  it('병과, 축복, 전리품, 아이템', () => {
    for (const c of Object.values(CLASSES)) { clean(c.name, c.note); clean(c.name, c.desc); } for (const b of Object.values(BOONS)) clean(b.name, b.desc);
    clean('전리품', JSON.stringify(TROPHY)); clean('아이템', JSON.stringify([ITEMS, TRAIT_TEXT]));
  });
  it('같은 것은 어느 화면에서나 같은 이름으로 부른다', () => {
    const all = readdirSync('src/arena').filter((f) => /\.tsx?$/.test(f) && f !== 'version.ts').map((f) => [f, readFileSync(`src/arena/${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '')] as const);
    const NAMES: Array<[RegExp, string]> = [[/이기는 길/, '이기는 조건'], [/가장 멀리'/, '최고 기록'], [/「마우스로 겨누기」/, '「스킬을 마우스로 겨누기」'], [/(?<!「)거수 잡자 신호/, '「거수 잡자」 신호'], [/\{Math\.floor\(h\.gold\)\} 골드</, 'coin(h.gold)'], [/'(?:줄[을이에] ?)[^'\n]*[^니]다'/, '~습니다']];
    for (const [f, text] of all) for (const [bad, good] of NAMES) { const m = text.match(bad); if (m) odd.push(`${f}: 「${m[0]}」 대신 「${good}」`); }
  });
  it('위키의 글', () => { const text = readFileSync('scripts/wiki/arena.ts', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\$\{[\w.]+\}|\$\{pc\([\w.]+\)\}/g, '10'); for (const line of text.split('\n')) clean('위키', line); });
});
