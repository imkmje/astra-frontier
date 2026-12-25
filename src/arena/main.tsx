import { createRoot } from 'react-dom/client';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import '../index.css';
import './arena.css';
import './thumb.css';
import { sfx } from '../audio/sfx';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { ArenaApp } from './ArenaApp';

// 아이패드 사파리: 두 손가락 확대와 두 번 눌러 확대를 막는다 (원작 main.tsx 와 같은 까닭)
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
document.addEventListener('contextmenu', (e) => e.preventDefault());
for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) document.addEventListener(ev, () => sfx.unlock(), { passive: true });
document.addEventListener('visibilitychange', () => sfx.rest(document.hidden)); // 다른 앱으로 가면 음악도 멈춘다

const portrait = document.createElement('div');
portrait.className = 'portrait-warning';
portrait.textContent = '태블릿을 가로로 돌려 주세요';
document.body.appendChild(portrait);

createRoot(document.getElementById('root')!).render(<ErrorBoundary><ArenaApp /></ErrorBoundary>);
