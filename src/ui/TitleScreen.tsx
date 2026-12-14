/**
 * 5.1 게임 초기 화면. 켜자마자 한 번 나온다. 아무 데나 누르면 정비 화면으로.
 * - 배경: 대표 그림(public/title/keyart.webp)이 있으면 그것, 없으면 사령관 가로 사진을 천천히 바꿔 보인다.
 * - 이 한 번의 터치로 아이패드 사파리에서 소리가 확실히 켜진다 (사파리는 사람이 누르기 전에는 소리를 막는다).
 */
import { useEffect, useState } from 'react';
import { WIDE } from './Portrait';

const KEYART = './title/keyart.webp';
const SLIDES = [...WIDE];

export function TitleScreen({ version, news, isNew, onStart }: { version: string; news?: string; isNew: boolean; onStart: () => void }) {
  const [keyart, setKeyart] = useState<boolean | null>(null);
  const [i, setI] = useState(() => Math.floor(Math.random() * SLIDES.length));
  const [leaving, setLeaving] = useState(false);
  // 대표 그림이 있는지 먼저 본다 (없으면 사진 돌려 보기)
  useEffect(() => {
    const img = new Image();
    img.onload = () => setKeyart(true);
    img.onerror = () => setKeyart(false);
    img.src = KEYART;
  }, []);
  useEffect(() => {
    if (keyart !== false) return;
    const id = setInterval(() => setI((n) => (n + 1) % SLIDES.length), 6000);
    return () => clearInterval(id);
  }, [keyart]);
  const start = () => {
    if (leaving) return;
    setLeaving(true);
    setTimeout(onStart, 420);
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') start(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  return (
    <div className={`title${leaving ? ' out' : ''}`} role="button" tabIndex={0} aria-label="화면을 눌러 시작" data-sfx="confirm" onClick={start}>
      <div className="title-bg" aria-hidden>
        {keyart === true && <img className="title-art" src={KEYART} alt="" draggable={false} />}
        {keyart === false && SLIDES.map((id, n) => (
          <img key={id} className={`title-slide${n === i ? ' on' : ''}`} src={`./portraits/wide/${id}.webp`} alt="" draggable={false} loading={n === i ? 'eager' : 'lazy'} />
        ))}
      </div>
      <div className="title-text">
        <span className="title-kicker">하늘문 사가 · 페이즈 2 귀환선</span>
        <h1>아스트라<br />개척 전선</h1>
        <span className="title-sub">제7개척 방위대</span>
      </div>
      <p className="title-tap">화면을 눌러 시작</p>
      <footer className="title-foot">
        <span className="tnum">v{version}</span>
        {news && <span>{isNew && <b>새 소식</b>}{news}</span>}
      </footer>
    </div>
  );
}
