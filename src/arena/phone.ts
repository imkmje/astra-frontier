/** 휴대폰인가. 화면 배치는 css 가 같은 조건으로 맡고, 여기는 셈이 달라져야 하는 곳(시야, 돌려 달라는 안내)만 쓴다 */
/** 가로로 든 휴대폰. phoneplay.css 와 같은 조건 */
export const PHONE = '(max-height: 560px) and (orientation: landscape)';
/** 세로로 든 휴대폰. 태블릿을 세로로 든 것과 섞이지 않게 너비를 본다 */
export const TURNED = '(orientation: portrait) and (max-width: 560px)';
export const fits = (q: string): boolean => typeof matchMedia === 'function' && matchMedia(q).matches;
export const isPhone = (): boolean => fits(PHONE);
