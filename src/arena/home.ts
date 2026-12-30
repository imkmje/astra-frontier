/** iPhone 사파리는 게임을 전체 화면으로 만들 수 없다. 홈 화면에 추가해 열어야 주소줄이 사라지고 넓어진다. 그 방법을 알려 줄 때인가 (Settings.tsx) */
export interface Where { userAgent: string; /** 홈 화면에서 열었으면 true, 사파리 안이면 false. 다른 기기에는 없다 */ standalone?: boolean }
/** iPhone의 사파리 안에서 열었을 때만 참. iPhone 의 크롬처럼 다른 브라우저와 앱 속 화면은 공유 단추의 자리가 달라 뺀다 */
export const wantsHome = (n: Where): boolean => /iPhone/.test(n.userAgent) && /Version\/[\d.]+ .*Safari\//.test(n.userAgent) && !/CriOS|FxiOS|EdgiOS|OPT\/|OPiOS|Whale|DuckDuckGo/.test(n.userAgent) && n.standalone === false;
