/**
 * 사령관 초상.
 * 2.1.0: 그림 파일(public/portraits/<id>.webp)이 있는 사령관은 사진풍 초상을 쓴다.
 * 파일이 없거나 불러오지 못하면 예전처럼 SVG 로 그린 헬멧 실루엣을 보여 준다
 * (투구 모양은 id 로 고르고, 모르는 id 는 글자값으로 골라 늘 같은 모양).
 */
import { useState } from 'react';
import { ILLUSTRATED, IllustratedPortrait } from './IllustratedPortrait';

export const PHOTO = new Set(['pluvia', 'vacant', 'yoram', 'anaphora', 'edict', 'orden', 'firsts', 'agwi', 'otel', 'severin', 'mos', 'calix', 'dor', 'rahun', 'irma', 'tamar', 'ire', 'sigur', 'muyoung', 'kaya', 'nubi', 'ivar', 'viator', 'hagen', 'nadir', 'meridia', 'lethe', 'velken', 'rael', 'riko', 'marta', 'ironclad', 'lennox', 'valkyrie07', 'logan', 'seraph', 'morgan', 'selin', 'arche', 'orr', 'nox', 'echo', 'magna',
  'veil', 'grit', 'helia', 'rien', 'dp_hana', 'dp_rook', 'dp_vex', 'borea', 'skadi', 'vespa', 'linnea', 'ctrl', 'cradle', 'bran', 'velo', 'ion', 'charon', 'halvar', 'zarkan', 'aster', 'maren', 'igna', 'odra', 'kshir', 'ursha', 'exmachina', 'oyeon', 'teres', 'aurea', 'miro', 'evan', 'silla', 'volkova', 'loco', 'canon', 'tonica', 'fornax', 'janu', 'grida', 'kecht', 'cecilia', 'ruen', 'igna', 'grit', 'veil']);

/** 4.57: 가로로 넓힌 초상(public/portraits/wide/<id>.webp, 16:9). 전투 불러오기 화면과 궁극기 띠에 쓴다 */
export const WIDE = new Set(['mos', 'dor', 'rahun', 'irma', 'calix', 'tamar', 'volkova', 'marta', 'bran', 'kshir', 'loco', 'nox', 'orr', 'skadi', 'teres', 'ursha', 'velo', 'vespa', 'zarkan', 'arche', 'borea', 'charon', 'halvar', 'ion', 'ironclad', 'lennox', 'logan', 'morgan', 'selin', 'seraph', 'valkyrie07', 'canon', 'aurea', 'exmachina', 'helia', 'miro', 'tonica', 'fornax', 'janu', 'grida', 'kecht', 'cecilia', 'ruen', 'igna', 'grit', 'veil', 'aster', 'echo', 'rien', 'silla', 'oyeon', 'evan', 'magna', 'linnea', 'maren', 'odra', 'lethe', 'kaya', 'hagen', 'riko', 'nubi', 'muyoung', 'meridia', 'nadir', 'viator', 'velken', 'sigur', 'ivar', 'rael']);

/** 4.17.3: 대화·무전에서 이름만 있는 인물 → 초상 id (관제·본부는 같은 관제관) */
export const NPC_PORTRAIT: Record<string, { id: string; color: string }> = {
  관제: { id: 'ctrl', color: '#7fc8ff' },
  본부: { id: 'ctrl', color: '#7fc8ff' },
  '작전 본부': { id: 'ctrl', color: '#7fc8ff' },
  /** 4.24: 6장 적, 첫 개척선의 관리 지능 */
  요람: { id: 'cradle', color: '#ffb24d' },
  /** 4.67: 요람호 선장 (7장) */
  이레: { id: 'ire', color: '#e8b56a' },
  /** 6.0.6: 개척 연합 총독 (8~12장) */
  세베린: { id: 'severin', color: '#e0705f' },
  오텔: { id: 'otel', color: '#d99a86' },
  /** 6.0.7: 뒷이야기의 인물 (7장, 16~20장) */
  '카르 오르덴': { id: 'orden', color: '#d8b061' },
  선주: { id: 'firsts', color: '#b4c2d2' },
  '선주의 기록': { id: 'firsts', color: '#b4c2d2' },
  아귀: { id: 'agwi', color: '#9aa7bd' },
};
const VARIANT: Record<string, number> = { valkyrie07: 0, ironclad: 1, logan: 2, seraph: 3, morgan: 1 };

function variantOf(id: string): number {
  if (id in VARIANT) return VARIANT[id];
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 4;
}

/** 20레벨(정점) 금테 (4.25) */
const APEX_GOLD = '#ffd166';

export function Portrait({ id, color, size = 64, dim = false, apex = false }: { id: string; color: string; size?: number; dim?: boolean; apex?: boolean }) {
  if (!apex) return <PortraitBody id={id} color={color} size={size} dim={dim} />;
  const r = Math.round(size / 8);
  return (
    <span className="portrait-apex" style={{ flex: 'none', position: 'relative', display: 'inline-block', width: size, height: size, borderRadius: r }}>
      <PortraitBody id={id} color={color} size={size} dim={dim} />
      <span aria-hidden style={{
        position: 'absolute', inset: 0, borderRadius: r, pointerEvents: 'none',
        boxShadow: `inset 0 0 0 ${size >= 100 ? 3 : 2}px ${APEX_GOLD}, 0 0 ${Math.round(size / 6)}px ${APEX_GOLD}66`,
      }} />
    </span>
  );
}

function PortraitBody({ id, color, size, dim }: { id: string; color: string; size: number; dim: boolean }) {
  // 6.0.5: 못 불러온 사람만 기억한다. 예전에는 한 번 실패하면 같은 자리에 나오는 다음 사람까지 모두 투구 그림이 되었다
  const [broken, setBroken] = useState('');
  if (PHOTO.has(id) && broken !== id) {
    return (
      <span aria-hidden style={{
        flex: 'none', width: size, height: size, borderRadius: Math.round(size / 8),
        overflow: 'hidden', display: 'inline-block', position: 'relative',
        background: '#121924', opacity: dim ? 0.45 : 1,
      }}>
        <img src={`./portraits/${id}.webp`} alt="" draggable={false} onError={() => setBroken(id)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 22%', display: 'block' }} />
        <span style={{ position: 'absolute', inset: 0, borderRadius: 'inherit', boxShadow: `inset 0 0 0 1.5px ${color}99` }} />
      </span>
    );
  }
  if (ILLUSTRATED.has(id)) return <IllustratedPortrait id={id} color={color} size={size} dim={dim} />;
  return <DrawnPortrait id={id} color={color} size={size} dim={dim} />;
}

function DrawnPortrait({ id, color, size, dim }: { id: string; color: string; size: number; dim: boolean }) {
  const v = variantOf(id);
  const gid = `pg-${id}`;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden style={{ flex: 'none', opacity: dim ? 0.45 : 1 }}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.35" />
          <stop offset="1" stopColor={color} stopOpacity="0.05" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="62" height="62" rx="8" fill={`url(#${gid})`} stroke={color} strokeOpacity="0.6" />
      {/* 어깨·갑옷 */}
      <path d="M8 64 C10 50 20 45 32 45 C44 45 54 50 56 64 Z" fill="#262520" stroke={color} strokeWidth="1.5" />
      {v === 1 && <path d="M12 56 h14 v8 M52 56 h-14 v8" stroke={color} strokeWidth="2" fill="none" />}
      {v === 2 && <path d="M24 50 L32 60 L40 50" stroke={color} strokeWidth="2" fill="none" />}
      {/* 목 */}
      <rect x="27" y="38" width="10" height="9" fill="#121924" />
      {/* 투구 */}
      {v === 0 && <>
        <path d="M18 30 C18 16 24 10 32 10 C40 10 46 16 46 30 C46 37 40 42 32 42 C24 42 18 37 18 30 Z" fill="#202a38" stroke={color} strokeWidth="1.5" />
        <path d="M20 27 L44 27 L42 32 L22 32 Z" fill={color} opacity="0.9" />
        <path d="M18 22 L8 14 L16 26 Z M46 22 L56 14 L48 26 Z" fill={color} opacity="0.7" />
      </>}
      {v === 1 && <>
        <path d="M17 18 H47 V36 L42 42 H22 L17 36 Z" fill="#34332e" stroke={color} strokeWidth="1.5" />
        <circle cx="26" cy="28" r="4.5" fill="#131411" stroke={color} strokeWidth="1.5" />
        <circle cx="38" cy="28" r="4.5" fill="#131411" stroke={color} strokeWidth="1.5" />
        <circle cx="26" cy="28" r="1.6" fill={color} /><circle cx="38" cy="28" r="1.6" fill={color} />
        <path d="M24 37 H40" stroke={color} strokeWidth="1.5" />
      </>}
      {v === 2 && <>
        <path d="M19 32 C19 17 25 12 32 12 C39 12 45 17 45 32 L41 41 H23 Z" fill="#31302b" stroke={color} strokeWidth="1.5" />
        <path d="M32 4 L35 12 H29 Z" fill={color} />
        <path d="M29 12 H35 V22 H29 Z" fill={color} opacity="0.6" />
        <path d="M22 26 H42 V30 H22 Z" fill={color} opacity="0.85" />
      </>}
      {v === 3 && <>
        <circle cx="32" cy="26" r="14" fill="#2d2c27" stroke={color} strokeWidth="1.5" />
        <path d="M21 24 Q32 20 43 24 L41 30 Q32 27 23 30 Z" fill={color} opacity="0.85" />
      </>}
    </svg>
  );
}
