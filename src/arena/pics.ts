/** 영웅 초상의 주소. 작은 칸에는 작은 그림을 쓴다 (원본 1.8MB 를 목록에서 한꺼번에 받지 않으려고) */

/** 작은 그림 240x300 (scripts/arena/faces.py 가 만든다). CSS 로 110px 칸까지 레티나에서 또렷하다 */
export const face = (k: string): string => `./portraits/small/${k}.webp`;
/** 원본 400x500. 화면을 크게 차지하는 곳에만 */
export const bust = (k: string): string => `./portraits/${k}.webp`;
/** 전장의 풍경 240x320 (게임을 찍어 자른 사진. scripts/arena/scenes.cjs) */
export const scene = (map: string): string => `./arena/${map}.webp`;
/** 전장의 풍경을 가로로 넓게 680x320 (scripts/arena/scenes.py) */
export const sceneWide = (map: string): string => `./arena/${map}-strip.webp`;
/** 같은 전장의 넓은 사진 1440x1008. 왼쪽은 해가 드는 우리 땅, 오른쪽은 밤에 잠긴 적의 땅이다 */
export const land = (map: string): string => `./arena/${map}-wide.webp`;
