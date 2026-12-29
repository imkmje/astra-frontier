import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './ui/App';
import { ErrorBoundary } from './ui/ErrorBoundary';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './index.css';
import './look.css';
import { sfx } from './audio/sfx';

// 본편에만 걸리는 화면 규칙용 표시 (index.css 는 아레나와 함께 쓴다)
document.documentElement.dataset.app = 'main';

// 아이패드 사파리는 viewport 의 user-scalable=no 를 무시한다 → 두 손가락 확대 제스처를 직접 막는다
// (전장 확대·축소는 캔버스가 pointer 이벤트로 따로 처리)
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
}
// 빠르게 두 번 눌러 확대되는 것 방지 (버튼 바깥 빈 곳에서만)
// 버튼은 CSS touch-action: manipulation 으로 확대가 막혀 있다. 여기서 버튼까지 막으면
// 두 번째 탭의 click 이 취소돼 생산 버튼 연타가 씹힌다.
let lastTouchEnd = 0;
document.addEventListener('touchend', (e) => {
  const now = performance.now();
  const t = e.target instanceof Element ? e.target : null;
  if (now - lastTouchEnd < 300 && t && !t.closest('button, input, textarea, select, a, [role=button], canvas')) e.preventDefault();
  lastTouchEnd = now;
}, { passive: false });
// 소리 허락: 아이패드 사파리는 사용자가 화면을 누른 순간에만 소리를 켤 수 있다 (앱을 다시 열 때도 다시 깨운다)
for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) {
  document.addEventListener(ev, () => sfx.unlock(), { passive: true });
}
// 다른 앱으로 가면 음악을 멈추고, 돌아오면 잇는다
document.addEventListener('visibilitychange', () => sfx.rest(document.hidden));
// 화면 키보드·주소창 변화로 페이지가 밀려 올라간 채 남는 것을 되돌린다
window.visualViewport?.addEventListener('resize', () => window.scrollTo(0, 0));

const portrait = document.createElement('div');
portrait.className = 'portrait-warning';
portrait.textContent = '태블릿을 가로로 돌려 주세요';
document.body.appendChild(portrait);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
