import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './ui/App';
import './index.css';

// 아이패드 사파리는 viewport 의 user-scalable=no 를 무시한다 → 두 손가락 확대 제스처를 직접 막는다
// (전장 확대·축소는 캔버스가 pointer 이벤트로 따로 처리)
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
}
// 빠르게 두 번 눌러 확대되는 것 방지
let lastTouchEnd = 0;
document.addEventListener('touchend', (e) => {
  const now = performance.now();
  if (now - lastTouchEnd < 300 && e.target instanceof Element && !e.target.closest('input, textarea')) e.preventDefault();
  lastTouchEnd = now;
}, { passive: false });
// 화면 키보드·주소창 변화로 페이지가 밀려 올라간 채 남는 것을 되돌린다
window.visualViewport?.addEventListener('resize', () => window.scrollTo(0, 0));

const portrait = document.createElement('div');
portrait.className = 'portrait-warning';
portrait.textContent = '태블릿을 가로로 돌려 주세요';
document.body.appendChild(portrait);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
