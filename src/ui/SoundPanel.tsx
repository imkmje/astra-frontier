/** 편성 화면의 소리 설정: 전체·효과음·배경음 크기, 음소거. 기기마다 따로 기억한다 */
import { useState, type CSSProperties } from 'react';
import { sfx, type SoundPrefs } from '../audio/sfx';

export function SoundPanel() {
  const [p, setP] = useState<SoundPrefs>(sfx.prefs);
  const set = (patch: Partial<SoundPrefs>) => {
    sfx.unlock();
    sfx.setPrefs(patch);
    setP({ ...sfx.prefs });
  };
  const row = (label: string, key: 'master' | 'sfx' | 'music') => (
    <label style={S.row}>
      <span style={{ width: 64 }}>{label}</span>
      <input type="range" min={0} max={100} step={5} value={Math.round(p[key] * 100)} disabled={p.muted}
        onChange={(e) => set({ [key]: Number(e.target.value) / 100 })} style={{ flex: 1, minHeight: 36, accentColor: 'var(--accent)' }} aria-label={`${label} 크기`} />
      <span className="tnum" style={{ width: 40, textAlign: 'right', color: '#c9c2b0' }}>{Math.round(p[key] * 100)}</span>
    </label>
  );
  return (
    <div style={S.box}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <h3 style={S.h3}>소리</h3>
        <div style={{ display: 'flex', gap: 8 }}>
          <button style={S.btn} onClick={() => { set({}); sfx.play('upgrade'); }}>들어 보기</button>
          <button style={{ ...S.btn, borderColor: p.muted ? '#ff6b6b' : '#32312b' }} aria-pressed={p.muted}
            onClick={() => set({ muted: !p.muted })}>{p.muted ? '음소거 중' : '음소거'}</button>
        </div>
      </div>
      {row('전체', 'master')}
      {row('효과음', 'sfx')}
      {row('배경음', 'music')}
      <p style={S.p}>아이패드는 화면을 한 번 눌러야 소리가 납니다. 무음 스위치(벨소리 끔)가 켜져 있으면 들리지 않을 수 있습니다.</p>
    </div>
  );
}

const S = {
  box: { display: 'grid', gap: 8, padding: '6px 0 4px', flexShrink: 0 },
  h3: { margin: '10px 0 0', fontSize: 18, fontWeight: 800 },
  p: { margin: 0, fontSize: 13, lineHeight: 1.5, color: '#c9c2b0' },
  row: { display: 'flex', alignItems: 'center', gap: 10, fontSize: 15 },
  btn: { minHeight: 44, padding: '0 14px', background: 'transparent', color: '#ebe5d5', border: '1px solid rgba(214, 224, 232, 0.3)', borderRadius: 2, font: 'inherit' },
} satisfies Record<string, CSSProperties>;
