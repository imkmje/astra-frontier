import type { CSSProperties } from 'react';
import { Icon } from './Icon';
import { changelog, type ChangeCategory } from '../data/changelog';
import { compareSemver } from '../engine/version';

const KIND_LABEL = { major: '메이저', minor: '마이너', patch: '패치' } as const;
const KIND_COLOR = { major: '#ff6b6b', minor: '#e4a83c', patch: '#a7a191' } as const;
const CAT_COLOR: Record<ChangeCategory, string> = {
  신규: '#8fc3e0', 변경: '#f0a03c', 밸런스: '#c58cff', 수정: '#7ddc8c', 기술: '#8f897b',
};

interface Props {
  /** 이 버전보다 새로운 기록에 NEW 표시 */
  lastSeenVersion: string | null;
  onClose: () => void;
}

export function ChangelogModal({ lastSeenVersion, onClose }: Props) {
  return (
    <div style={S.backdrop} onPointerDown={onClose}>
      <div style={S.panel} onPointerDown={(e) => e.stopPropagation()} role="dialog" aria-label="업데이트 기록">
        <header style={S.header}>
          <h2 style={{ margin: 0, fontSize: 22 }}>업데이트 기록</h2>
          <button style={S.close} onClick={onClose} aria-label="닫기"><Icon name="close" size={18} /></button>
        </header>
        <div style={S.list}>
          {changelog.map((e) => {
            const isNew = lastSeenVersion === null || compareSemver(e.version, lastSeenVersion) > 0;
            return (
              <section key={e.version} style={S.entry}>
                <div style={S.entryHead}>
                  <span style={{ ...S.kind, borderColor: KIND_COLOR[e.kind], color: KIND_COLOR[e.kind] }}>
                    {KIND_LABEL[e.kind]}
                  </span>
                  <strong style={{ fontSize: 20 }}>v{e.version}</strong>
                  <span style={{ fontSize: 17 }}>{e.title}</span>
                  {isNew && <span style={S.newBadge}>NEW</span>}
                  <span style={{ marginLeft: 'auto', color: '#8f897b' }}>{e.date}</span>
                </div>
                <ul style={S.ul}>
                  {e.changes.map((c, i) => (
                    <li key={i} style={S.li}>
                      <span style={{ ...S.cat, color: CAT_COLOR[c.category] }}>{c.category}</span>
                      <span>{c.text}</span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const S = {
  backdrop: { position: 'fixed', inset: 0, background: 'rgba(11,11,9,0.72)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 },
  panel: { width: 'min(880px, 92vw)', maxHeight: '86vh', background: '#1f1e19', border: '1px solid #37362f', borderRadius: 4, display: 'flex', flexDirection: 'column', overflow: 'hidden' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px 12px 22px', borderBottom: '1px solid #37362f' },
  close: { minWidth: 56, minHeight: 56, fontSize: 22, background: 'transparent', color: '#ebe5d5', border: '1px solid #37362f', borderRadius: 4 },
  list: { overflowY: 'auto', padding: '8px 22px 22px', touchAction: 'pan-y' },
  entry: { padding: '16px 0', borderBottom: '1px solid #2a2a24' },
  entryHead: { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  kind: { fontSize: 13, padding: '3px 8px', border: '1px solid', borderRadius: 6 },
  newBadge: { fontSize: 12, fontWeight: 700, padding: '3px 8px', background: '#ff6b6b', color: '#0f100e', borderRadius: 6 },
  ul: { listStyle: 'none', margin: '12px 0 0', padding: 0, display: 'grid', gap: 8 },
  li: { display: 'flex', gap: 12, fontSize: 16, lineHeight: 1.5 },
  cat: { flex: '0 0 52px', fontWeight: 700 },
} satisfies Record<string, CSSProperties>;
