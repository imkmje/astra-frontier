/** 「3%」 다음에 오는 「를」이 줄 머리에 홀로 떨어지지 않게 붙인다. 낱말 안에서 줄을 바꾸지 말라고 해도(word-break: keep-all) 브라우저는 %나 닫는 괄호 뒤에서는 줄을 바꾼다. 보이지 않는 붙임표(U+2060)를 끼우므로 화면에 그릴 때만 쓰고, 글을 견주거나 저장할 때는 쓰지 않는다 */
export const glue = (t: string): string => t.replace(/([%」)])(?=[가-힣])/g, '$1\u2060');
/** 1059 → 1,059. 골드는 어디서나 이렇게 적는다 */
export const coin = (n: number): string => Math.floor(n).toLocaleString('en-US');
