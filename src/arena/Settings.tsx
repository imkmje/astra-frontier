/** 설정 한 벌: 화면, 소리, 도움, 오프라인, 기록. 첫 화면의 설정 창과 멈춤 창의 「설정」이 똑같이 쓴다. 한쪽에만 항목을 더하지 않는다 */
import { useState, type ReactNode } from 'react';
import { sfx } from '../audio/sfx';
import { BuySetting, CoachSetting, GradeSetting } from './GradeBits';
import { GfxSetting } from './GfxSetting';
import { guideOn, setGuide } from './guide';
import { wantsHome } from './home';
import { mouseAim, setMouseAim } from './pc';
import { readArenaLogs } from './record';
import { SIGHTS, saveSight, savedSight, type Sight } from './sight';
import { OfflineRow } from './OfflineRow';
import { SyncRow } from './SyncBox';
import { setUltCut, ultCut } from './ultcut';
import type { ArenaView } from './view';

function SightSetting({ view }: { view?: ArenaView }) {
  const [sight, set] = useState<Sight>(savedSight);
  return <div className="ar-sight" role="radiogroup" aria-label="시야"><span>시야</span>{(Object.keys(SIGHTS) as Sight[]).map((s) => <button key={s} role="radio" aria-checked={s === sight} className="one" onClick={() => { sfx.ui('select'); set(s); saveSight(s); view?.setSight(s); }}>{SIGHTS[s].name}</button>)}</div>;
}
function CutSwitch() {
  const [on, set] = useState(ultCut);
  return <button role="switch" aria-checked={on} className="ar-switch" onClick={() => { sfx.ui('select'); setUltCut(!on); set(!on); }}><span><b>궁극기 컷신</b><small>{on ? '궁극기를 쓰면 초상과 이름이 화면을 가로지르고, 전장이 잠깐 느려집니다.' : '컷신과 느린 화면 없이 위쪽 알림으로만 보여 줍니다.'}</small></span><i /></button>;
}
function GuideSwitch({ onSet }: { onSet?: (on: boolean) => void }) {
  const [on, set] = useState(() => guideOn(readArenaLogs().length));
  return <button role="switch" aria-checked={on} className="ar-switch" onClick={() => { sfx.ui('select'); setGuide(!on); set(!on); onSet?.(!on); }}><span><b>첫판 안내</b><small>{on ? '판을 시작하면 할 일을 하나씩 짚어 줍니다. 다 해 보면 저절로 꺼집니다.' : '안내 없이 바로 시작합니다.'}</small></span><i /></button>;
}
function AimSwitch() {
  const [on, set] = useState(mouseAim);
  return <button role="switch" aria-checked={on} className="ar-switch" onClick={() => { sfx.ui('select'); setMouseAim(!on); set(!on); }}><span><b>스킬을 마우스로 겨누기</b><small>{on ? '짧게 톡 누르면 알아서 노리고, 누른 채 마우스로 겨눈 뒤 떼면 그 자리로 나갑니다.' : 'Q, W, E, R을 누르면 언제나 알아서 적 영웅부터 노립니다.'}</small></span><i /></button>;
}

/** 효과음과 음악 크기, 모두 끄기 */
function Volume() {
  const [p, set] = useState(sfx.prefs);
  const put = (v: Partial<typeof p>) => { sfx.setPrefs(v); set({ ...sfx.prefs }); };
  const bar = (k: 'sfx' | 'music', name: string) => (
    <label className="ar-vol"><span>{name}</span><input type="range" min="0" max="1" step="0.05" value={p[k]} disabled={p.muted} onChange={(e) => put({ [k]: Number(e.target.value) })} onPointerUp={() => { if (k === 'sfx') sfx.ui('select'); }} /><b>{Math.round(p[k] * 100)}</b></label>
  );
  return <>{bar('sfx', '효과음')}{bar('music', '음악')}<button className="ar-btn" onClick={() => put({ muted: !p.muted })}>소리 {p.muted ? '켜기' : '모두 끄기'}</button></>;
}

const Group = ({ name, children, wide }: { name: string; children: ReactNode; wide?: boolean }) => <section className={wide ? 'wide' : undefined} aria-label={name}><h3>{name}</h3>{children}</section>;

/** iPhone 사파리에서 열었을 때만: 주소줄을 없애는 방법. 홈 화면에서 연 것은 저장이 따로라 기기 연동도 함께 알린다 */
const HomeTip = () => (wantsHome(navigator) ? <p className="wide st-home"><b>화면을 넓게 쓰려면</b> 사파리의 공유 단추에서 「홈 화면에 추가」를 고르고, 홈 화면의 아이콘으로 여세요. 그때 전적이 안 보이면 두 곳 모두 아래 「기기 연동」을 켜면 합쳐집니다.</p> : null);

export function Settings({ pc, view, onGuide, onSync }: { /** 마우스와 자판으로 하고 있다 */ pc: boolean; /** 지금 하는 판. 없으면 첫 화면이다. 있으면 고르는 대로 이 판에도 곧바로 듣는다 */ view?: ArenaView; /** 「첫판 안내」를 켜거나 껐다 (이 판의 안내 카드) */ onGuide?: (on: boolean) => void; /** 다른 기기와 맞춘 뒤 */ onSync?: () => void }) {
  const h = view?.a.heroes[0];
  return (
    <div className="st">
      <HomeTip />
      <div>
        <Group name="화면"><GfxSetting play={!!view} /><SightSetting view={view} /><CutSwitch /></Group>
        <Group name="소리"><Volume /></Group>
      </div>
      <div>
        <Group name="도움"><GradeSetting h={h} /><BuySetting h={h} /><CoachSetting /><GuideSwitch onSet={onGuide} />{pc && <AimSwitch />}</Group>
      </div>
      <Group name="오프라인 플레이" wide><OfflineRow /></Group>
      <Group name="기록" wide><SyncRow onDone={onSync} /></Group>
    </div>
  );
}
