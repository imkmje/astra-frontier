/** 5.67 작전별 전장 사진 (게임 화면을 그대로 찍은 것, public/fields). 사진이 없으면 자리만 비운다 */
export function FieldPhoto({ id, className }: { id: string; className?: string }) {
  return <span className={`fphoto${className ? ` ${className}` : ''}`} aria-hidden>
    <img key={id} src={`./fields/${id}.webp`} alt="" loading="lazy" decoding="async" draggable={false} onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
  </span>;
}
