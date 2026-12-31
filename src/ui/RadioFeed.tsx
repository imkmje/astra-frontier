/**
 * 무전 자막 (0.12.0): 화면 위쪽 가운데에 최근 무전 두 줄을 잠깐 띄운다. 누를 수 없다(지도 조작을 가리지 않게).
 */
import type { CSSProperties } from 'react';
import { RADIO_SHOW_SECONDS } from '../engine/radio';
import { commanderById } from '../data/registry';
import type { BattleState } from '../engine/types';
import { Portrait } from './Portrait';
import { speakerOf } from './speaker';

const TONE = { info: 'var(--ink)', good: '#8dffb0', warn: '#ffb35c' } as const;

export function RadioFeed({ state: s }: { state: BattleState }) {
  const lines = s.radio.filter((r) => s.time - r.at < RADIO_SHOW_SECONDS && r.at <= s.time).slice(-2);
  if (!lines.length) return null;
  return (
    <div style={S.wrap} aria-live="polite" role="log" aria-label="무전" data-hud>
      {lines.map((r, i) => {
        const age = s.time - r.at;
        const fade = age > RADIO_SHOW_SECONDS - 1 ? RADIO_SHOW_SECONDS - age : 1;
        // 4.54 사령관 본인의 대사: 초상화를 크게, 사령관 색 테두리로
        const c = r.cmd ? commanderById.get(r.cmd) : undefined;
        if (c) return (
          <div key={`${r.at}-${i}`} className="cut hero-say" style={{ ...S.line, ...S.hero, borderLeftColor: c.themeColor, opacity: Math.max(0, fade) }}>
            <span style={{ alignSelf: 'center', display: 'flex' }}><Portrait id={c.id} color={c.themeColor} size={44} /></span>
            <span style={{ display: 'grid', gap: 1 }}>
              <b style={{ color: c.themeColor, fontSize: 13 }}>{c.name}</b>
              <span style={{ fontSize: 16 }}>“{r.text}”</span>
            </span>
          </div>
        );
        const face = speakerOf(r.who);
        return (
          <div key={`${r.at}-${i}`} className="cut" style={{ ...S.line, opacity: Math.max(0, fade) }}>
            {face && <span style={{ alignSelf: 'center', display: 'flex' }}><Portrait id={face.id} color={face.color} size={30} /></span>}
            <b style={{ color: TONE[r.tone], flex: 'none' }}>[{r.who}]</b>
            <span>{r.text}</span>
          </div>
        );
      })}
    </div>
  );
}

const S = {
  wrap: {
    position: 'relative', width: 'max-content', maxWidth: 'min(560px, 46vw)',
    display: 'grid', gap: 4, justifyItems: 'center', pointerEvents: 'none', zIndex: 3,
  },
  hero: { alignItems: 'center', padding: '6px 14px 6px 8px', borderLeft: '4px solid', background: 'rgba(14,16,14,0.9)' },
  line: { wordBreak: 'keep-all', display: 'flex', gap: 8, alignItems: 'baseline', padding: '5px 12px', background: 'rgba(13,19,29,0.82)', fontSize: 15, lineHeight: 1.4 },
} satisfies Record<string, CSSProperties>;
