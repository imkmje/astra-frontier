/** 5.67 작전별 전장 사진 (게임 화면을 그대로 찍은 것, public/fields). 사진이 없으면 자리만 비운다 */
/** 5.197.1 전장 사진 여러 장을 비스듬히 이어 붙인 띠 (원정·심연 등반·개척 지도의 첫머리) */
export function FieldStrip({ ids }: { ids: string[] }) {
  return <div className="fstrip" aria-hidden>{ids.map((id) => <FieldPhoto key={id} id={id} />)}</div>;
}

export function FieldPhoto({ id, className }: { id: string; className?: string }) {
  return <span className={`fphoto${className ? ` ${className}` : ''}`} aria-hidden>
    <img key={id} src={`./fields/${id}.webp`} alt="" loading="lazy" decoding="async" draggable={false} onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
  </span>;
}
