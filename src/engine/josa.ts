/**
 * 한국어 조사 붙이기: 앞말 받침에 맞춰 '이/가', '은/는', '을/를', '와/과', '(으)로' 를 고른다.
 * 한글이 아니면(숫자·영문) 숫자 읽기로 받침을 따지고, 그래도 모르면 받침 없는 쪽을 쓴다.
 */
export type JosaPair = '이/가' | '은/는' | '을/를' | '와/과' | '으로/로' | '이라/라' | '아/야';

const DIGIT_FINAL: Record<string, number> = { 0: 1, 1: 1, 2: 0, 3: 1, 4: 0, 5: 0, 6: 1, 7: 1, 8: 1, 9: 0 };

/** 받침: 0 = 없음, 1 = 있음(ㄹ 아님), 2 = ㄹ 받침 */
function finalOf(word: string): 0 | 1 | 2 {
  const t = word.replace(/[\s)\]」』"'.,!?]+$/u, '');
  const ch = t[t.length - 1];
  if (!ch) return 0;
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) {
    const jong = (code - 0xac00) % 28;
    return jong === 0 ? 0 : jong === 8 ? 2 : 1;
  }
  if (ch in DIGIT_FINAL) return ch === '1' || ch === '7' || ch === '8' ? 2 : DIGIT_FINAL[ch] ? 1 : 0;
  return 0;
}

/** josa('레녹스', '이/가') → '레녹스가' */
export function josa(word: string, pair: JosaPair): string {
  const f = finalOf(word);
  const [withF, noF] = pair.split('/');
  if (pair === '와/과') return word + (f ? '과' : '와'); // 이 짝만 받침 없는 쪽이 앞에 적혀 있다
  if (pair === '으로/로') return word + (f === 1 ? '으로' : '로');
  return word + (f ? withF : noF);
}
