import { createRoot } from 'react-dom/client';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import '../index.css';
// 모양의 읽는 차례는 여기서만 정한다. 힘이 같은 규칙은 뒤에 읽은 것이 이기므로 차례를 바꾸지 않는다.
// 다른 파일에도 같은 줄이 있지만, 이미 읽은 것은 다시 읽지 않는다
import './look.css';
import './panel.css';
import './pick.css';
import './hud.css';
import './thumb.css';
import './motion.css';
import './review.css';
import './sync.css';
import './records.css';
import './gate.css';
import './herocard.css';
import './grade.css';
import './finale.css';
import './ultcut.css';
import './shop.css';
import './phoneout.css'; // 손안의 작은 가로 화면에서 싸움 밖 화면. 위의 것을 덮어쓰므로 뒤에 둔다
import './phoneplay.css';
import { sfx } from '../audio/sfx';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { ArenaApp } from './ArenaApp';
import { crashText } from './crash';

// 아이패드 사파리: 두 손가락 확대와 두 번 눌러 확대를 막는다 (원작 main.tsx 와 같은 까닭)
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
document.addEventListener('contextmenu', (e) => e.preventDefault());
for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) document.addEventListener(ev, () => sfx.unlock(), { passive: true });
document.addEventListener('visibilitychange', () => sfx.rest(document.hidden)); // 다른 앱으로 가면 음악도 멈춘다

const portrait = document.createElement('div');
portrait.className = 'portrait-warning';
portrait.textContent = '태블릿을 가로로 돌려 주세요';
document.body.appendChild(portrait);

createRoot(document.getElementById('root')!).render(<ErrorBoundary report={crashText} back="이어하기"><ArenaApp /></ErrorBoundary>);
