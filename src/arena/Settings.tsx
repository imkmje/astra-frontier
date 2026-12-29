/** 설정에 쓰는 스위치와 소리 크기. 첫 화면과 멈춤 창이 함께 쓴다 */
import { useState } from 'react';
import { sfx } from '../audio/sfx';
import { setMouseAim } from './pc';
import { setUltCut, ultCut } from './ultcut';
import { guideOn, setGuide } from './guide';

export function CutSwitch() {
  const [on, set] = useState(ultCut);
  return <button role="switch" aria-checked={on} className="ar-switch" onClick={() => { sfx.ui('select'); setUltCut(!on); set(!on); }}><span><b>궁극기 컷신</b><small>{on ? '궁극기를 쓰면 초상과 이름이 화면을 가로지르고, 전장이 잠깐 느려집니다.' : '컷신과 느린 화면 없이 위쪽 알림으로만 보여 줍니다.'}</small></span><i /></button>;
}
export function GuideSwitch({ played }: { played: number }) {
  const [on, set] = useState(() => guideOn(played));
  return <button role="switch" aria-checked={on} className="ar-switch" onClick={() => { sfx.ui('select'); setGuide(!on); set(!on); }}><span><b>첫판 안내</b><small>{on ? '판을 시작하면 할 일을 하나씩 짚어 줍니다. 다 해 보면 저절로 꺼집니다.' : '안내 없이 바로 시작합니다.'}</small></span><i /></button>;
}
export function AimSwitch({ on, set }: { on: boolean; set: (v: boolean) => void }) {
  return <button role="switch" aria-checked={on} className="ar-switch" onClick={() => { sfx.ui('select'); setMouseAim(!on); set(!on); }}><span><b>스킬을 마우스로 겨누기</b><small>{on ? '짧게 톡 누르면 알아서 노리고, 누른 채 마우스로 겨눈 뒤 떼면 그 자리로 나갑니다.' : 'Q, W, E, R을 누르면 언제나 알아서 적 영웅부터 노립니다.'}</small></span><i /></button>;
}

/** 효과음과 음악 크기, 모두 끄기 */
export function Volume() {
  const [p, set] = useState(sfx.prefs);
  const put = (v: Partial<typeof p>) => { sfx.setPrefs(v); set({ ...sfx.prefs }); };
  const bar = (k: 'sfx' | 'music', name: string) => (
    <label className="ar-vol"><span>{name}</span><input type="range" min="0" max="1" step="0.05" value={p[k]} disabled={p.muted} onChange={(e) => put({ [k]: Number(e.target.value) })} onPointerUp={() => { if (k === 'sfx') sfx.ui('select'); }} /><b>{Math.round(p[k] * 100)}</b></label>
  );
  return <>{bar('sfx', '효과음')}{bar('music', '음악')}<button className="ar-btn" onClick={() => put({ muted: !p.muted })}>소리 {p.muted ? '켜기' : '모두 끄기'}</button></>;
}
