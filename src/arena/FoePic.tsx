/** 받은 피해를 나눠 보일 때, 영웅이 아닌 것의 그림. 그림이 있으면 그림을, 없으면 작은 지도와 같은 도형을 쓴다: 포탑은 세모, 본진은 네모, 나머지는 마름모 */
const ART = import.meta.glob('../assets/foes/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
/** 규칙이 적는 이름(rules.ts 의 woes) → 그림 이름 */
const NAME: Record<string, string> = { 병사: 'soldier', 포탑: 'tower', 본진: 'core', 괴수: 'beast' };
export const foeArt = (name: string): string | undefined => ART[`../assets/foes/${NAME[name]}.webp`];

export function FoePic({ name }: { name: string }) {
  const src = foeArt(name);
  if (src) return <img className="foe" src={src} alt="" draggable={false} />;
  return <i><svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><path fill="#ff6a4d" d={/본진|나이트폴/.test(name) ? 'M8 8h16v16H8z' : /포탑/.test(name) ? 'M16 6l10 19H6z' : 'M16 6l9 10-9 10-9-10z'} /></svg></i>;
}
