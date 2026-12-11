/**
 * 새 기원 사령관 4인의 그림 초상 (3.11.0).
 * 사진풍 초상을 만들지 못해(그림 생성 도구 오류) 대신 SVG 로 직접 그린 일러스트.
 * 모두 같은 틀(어두운 배경 · 기원 무늬 · 어깨 · 얼굴 · 머리)을 쓰고, 기원마다 상징 하나를 크게 둔다.
 *  - 베일(위상): 뒤에 선 관문 고리 둘, 은발 단발, 옷깃의 물빛 이음매
 *  - 그리트(고철): 이마에 올린 용접 고글, 녹슨 작업복, 튀는 불티
 *  - 헬리아(항성): 머리 뒤 금빛 원반(후광), 반사 바이저, 상아색 옷깃
 *  - 리엔(잔향): 옆으로 비껴 겹친 반투명 분신, 긴 머리, 보랏빛 울림 고리
 *  - 보레아(서리, 4.8): 뒤의 큰 눈 결정, 털 두른 두건, 은빛 머리
 */
const SKIN = '#c99a7a', SKIN_D = '#a87a5e';

function Face({ skin = SKIN, shade = SKIN_D }: { skin?: string; shade?: string }) {
  return <>
    <rect x="28" y="40" width="8" height="8" fill={shade} />
    <path d="M22 28 C22 18 26 14 32 14 C38 14 42 18 42 28 C42 37 37 43 32 43 C27 43 22 37 22 28 Z" fill={skin} />
    <path d="M32 43 C37 43 42 37 42 28 L42 30 C41 38 37 41 32 41 Z" fill={shade} opacity="0.6" />
    <path d="M26 29 h4 M34 29 h4" stroke="#2a2220" strokeWidth="1.3" strokeLinecap="round" />
    <path d="M30 37 h4" stroke="#7a4a3e" strokeWidth="1" strokeLinecap="round" />
  </>;
}

function Frame({ id, color, children }: { id: string; color: string; children: React.ReactNode }) {
  return <>
    <defs>
      <radialGradient id={`ib-${id}`} cx="0.5" cy="0.35" r="0.75">
        <stop offset="0" stopColor={color} stopOpacity="0.32" />
        <stop offset="1" stopColor="#14161a" stopOpacity="1" />
      </radialGradient>
      <clipPath id={`ic-${id}`}><rect x="0" y="0" width="64" height="64" rx="8" /></clipPath>
    </defs>
    <g clipPath={`url(#ic-${id})`}>
      <rect width="64" height="64" fill={`url(#ib-${id})`} />
      {children}
    </g>
    <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="7.5" fill="none" stroke={color} strokeOpacity="0.6" strokeWidth="1.5" />
  </>;
}

const ART: Record<string, (c: string) => React.ReactNode> = {
  veil: (c) => <Frame id="veil" color="#7ff0ff">
    <ellipse cx="17" cy="26" rx="9" ry="16" fill="none" stroke="#7ff0ff" strokeWidth="2" opacity="0.55" />
    <ellipse cx="47" cy="26" rx="9" ry="16" fill="none" stroke="#7ff0ff" strokeWidth="2" opacity="0.55" />
    <path d="M6 64 C8 52 18 47 32 47 C46 47 56 52 58 64 Z" fill="#22323a" />
    <path d="M32 47 L26 64 M32 47 L38 64" stroke="#7ff0ff" strokeWidth="1.4" opacity="0.9" />
    <path d="M14 56 L22 52 M50 56 L42 52" stroke={c} strokeWidth="1.2" opacity="0.7" />
    <Face />
    <path d="M21 30 C19 16 26 11 33 11 C41 11 45 17 43 30 L41 22 C37 20 30 21 25 18 C24 23 23 26 21 30 Z" fill="#d9dde2" />
    <path d="M25 29 h6" stroke="#7ff0ff" strokeWidth="0.8" opacity="0.8" />
  </Frame>,
  grit: (c) => <Frame id="grit" color="#ffb347">
    <path d="M5 64 C7 50 18 46 32 46 C46 46 57 50 59 64 Z" fill="#6e5a44" />
    <path d="M14 64 L18 50 M50 64 L46 50" stroke="#3a2f26" strokeWidth="2" />
    <rect x="22" y="52" width="7" height="5" rx="1" fill="#3a2f26" stroke={c} strokeWidth="0.8" />
    <Face skin="#b98466" shade="#946048" />
    <path d="M24 38 C26 42 30 44 32 44 C34 44 38 42 40 38 L40 41 C37 45 34 46 32 46 C30 46 27 45 24 41 Z" fill="#4a3a30" opacity="0.7" />
    <path d="M22 24 C22 15 27 12 32 12 C37 12 42 15 42 24 C38 21 26 21 22 24 Z" fill="#3a2c22" />
    <rect x="21" y="19" width="22" height="3" fill="#2a2420" />
    <circle cx="27" cy="20.5" r="3.6" fill="#2a2420" stroke="#ffb347" strokeWidth="1" />
    <circle cx="37" cy="20.5" r="3.6" fill="#2a2420" stroke="#ffb347" strokeWidth="1" />
    <circle cx="27" cy="20.5" r="1.6" fill="#ffb347" opacity="0.8" />
    <circle cx="37" cy="20.5" r="1.6" fill="#ffb347" opacity="0.8" />
    <g fill="#ffcf7a"><circle cx="52" cy="14" r="1" /><circle cx="55" cy="19" r="0.7" /><circle cx="49" cy="9" r="0.6" /><circle cx="10" cy="40" r="0.7" /></g>
  </Frame>,
  helia: (c) => <Frame id="helia" color="#ffd75e">
    <circle cx="32" cy="25" r="19" fill="#ffd75e" opacity="0.22" />
    <circle cx="32" cy="25" r="19" fill="none" stroke="#ffd75e" strokeWidth="1.6" opacity="0.85" />
    {Array.from({ length: 12 }, (_, k) => { const a = (k * Math.PI) / 6; return <path key={k} d={`M${32 + Math.cos(a) * 21} ${25 + Math.sin(a) * 21} L${32 + Math.cos(a) * 25} ${25 + Math.sin(a) * 25}`} stroke="#ffd75e" strokeWidth="1.2" opacity="0.7" />; })}
    <path d="M6 64 C8 51 18 47 32 47 C46 47 56 51 58 64 Z" fill="#cfc6ae" />
    <path d="M22 47 L32 56 L42 47" fill="none" stroke={c} strokeWidth="1.5" opacity="0.8" />
    <Face skin="#d4a888" shade="#b08468" />
    <path d="M21 29 C20 16 26 12 32 12 C38 12 44 16 43 29 C41 21 36 17 32 17 C28 17 23 21 21 29 Z" fill="#6a4a2e" />
    <path d="M23 26 Q32 23 41 26 L40 31 Q32 29 24 31 Z" fill="#ffe9a8" opacity="0.92" stroke="#b8932e" strokeWidth="0.6" />
  </Frame>,
  rien: (c) => <Frame id="rien" color="#b9a6ff">
    <circle cx="32" cy="27" r="22" fill="none" stroke="#b9a6ff" strokeWidth="1" opacity="0.35" />
    <circle cx="32" cy="27" r="16" fill="none" stroke="#b9a6ff" strokeWidth="1" opacity="0.25" />
    <g opacity="0.45" transform="translate(10 -2)">
      <path d="M6 64 C8 52 18 47 32 47 C46 47 56 52 58 64 Z" fill="#b9a6ff" />
      <path d="M22 28 C22 18 26 14 32 14 C38 14 42 18 42 28 C42 37 37 43 32 43 C27 43 22 37 22 28 Z" fill="#b9a6ff" />
    </g>
    <path d="M6 64 C8 52 18 47 32 47 C46 47 56 52 58 64 Z" fill="#2a2b36" />
    <path d="M32 47 L32 64" stroke={c} strokeWidth="1" opacity="0.6" />
    <Face skin="#c4a08c" shade="#9e7c6a" />
    <path d="M20 44 C18 30 20 13 32 12 C44 13 46 30 44 44 L42 30 C40 22 36 18 32 18 C28 18 24 22 22 30 Z" fill="#2b2533" />
    <path d="M25 29 h5 M34 29 h5" stroke="#b9a6ff" strokeWidth="0.7" opacity="0.7" />
  </Frame>,
  // 4.23 린네아(서리): 얼음 결정 머리 장식, 긴 은청색 머리, 청록 성소 망토, 이마의 육각 문양
  linnea: (c) => <Frame id="linnea" color="#8ff0dc">
    <circle cx="32" cy="30" r="24" fill="none" stroke="#8ff0dc" strokeWidth="1" opacity="0.35" />
    <path d="M5 64 C7 50 18 45 32 45 C46 45 57 50 59 64 Z" fill="#2f4a4c" />
    <path d="M14 64 L20 48 L32 52 L44 48 L50 64 Z" fill="#4f7a76" />
    <path d="M32 50 L32 64" stroke={c} strokeWidth="1" opacity="0.6" />
    <path d="M18 46 C16 32 18 14 32 12 C46 14 48 32 46 46 C44 40 43 32 42 26 L22 26 C21 32 20 40 18 46 Z" fill="#c9dde2" />
    <Face skin="#d8b8a6" shade="#b6968a" />
    <path d="M22 26 C24 18 28 16 32 16 C36 16 40 18 42 26 C38 22 35 21 32 21 C29 21 26 22 22 26 Z" fill="#dbe9ee" />
    <path d="M24 12 l2 -6 l2 6 M30 11 l2 -8 l2 8 M36 12 l2 -6 l2 6" stroke="#8ff0dc" strokeWidth="1.4" fill="none" strokeLinejoin="round" />
    <path d="M32 21.5 l2 1.2 v2.3 l-2 1.2 l-2 -1.2 v-2.3 Z" fill="none" stroke="#8ff0dc" strokeWidth="0.8" />
    <path d="M25 29 h5 M34 29 h5" stroke="#8ff0dc" strokeWidth="0.7" opacity="0.85" />
  </Frame>,
  // 4.22 베스파(공생): 등 뒤로 솟은 키틴 뿔 관, 검붉은 갑각 깃, 뺨의 분홍 독샘 무늬, 빛나는 분홍 눈
  vespa: (c) => <Frame id="vespa" color="#ff6fb5">
    <path d="M16 22 L8 4 L22 16 Z M48 22 L56 4 L42 16 Z M28 12 L26 0 L32 10 L38 0 L36 12 Z" fill="#5a3046" />
    <path d="M5 64 C7 50 18 45 32 45 C46 45 57 50 59 64 Z" fill="#2e1a26" />
    <path d="M10 58 C14 48 22 45 28 46 L26 52 C20 52 14 55 10 58 Z M54 58 C50 48 42 45 36 46 L38 52 C44 52 50 55 54 58 Z" fill="#7a3a5c" />
    <path d="M32 49 L32 64" stroke={c} strokeWidth="1" opacity="0.6" />
    <Face skin="#c9a3a8" shade="#a07c84" />
    <path d="M20 34 C18 18 24 11 32 11 C40 11 46 18 44 34 L42 24 C39 19 35 17 32 17 C29 17 25 19 22 24 Z" fill="#3a1e2e" />
    <circle cx="25" cy="36" r="1.2" fill="#ff6fb5" /><circle cx="39" cy="36" r="1.2" fill="#ff6fb5" />
    <path d="M23 38 l3 2 M41 38 l-3 2" stroke="#ff6fb5" strokeWidth="0.8" strokeLinecap="round" />
    <path d="M25 29 h5 M34 29 h5" stroke="#ff6fb5" strokeWidth="0.7" opacity="0.85" />
  </Frame>,
  // 4.9 스카디(서리): 늑대 털 망토, 짧게 땋은 흰 머리, 얼굴의 푸른 사냥 무늬, 뒤로 비스듬한 얼음 창
  skadi: (c) => <Frame id="skadi" color="#e6f6ff">
    <path d="M50 4 L14 60" stroke="#e6f6ff" strokeWidth="2.2" opacity="0.55" />
    <path d="M50 4 l-2 7 l6 -3 Z" fill="#e6f6ff" opacity="0.8" />
    <path d="M5 64 C7 50 18 45 32 45 C46 45 57 50 59 64 Z" fill="#4a5560" />
    <path d="M8 56 C12 46 20 43 26 44 L24 50 C18 50 12 53 8 56 Z M56 56 C52 46 44 43 38 44 L40 50 C46 50 52 53 56 56 Z" fill="#c8ccd0" />
    <path d="M32 49 L32 64" stroke={c} strokeWidth="1" opacity="0.6" />
    <Face skin="#d2ae98" shade="#b08c78" />
    <path d="M21 30 C19 16 25 11 32 11 C39 11 45 16 43 30 L41 22 C38 18 34 17 30 18 C27 19 24 22 22 27 Z" fill="#eef2f6" />
    <path d="M42 26 C45 32 45 40 42 46" stroke="#eef2f6" strokeWidth="3" fill="none" strokeLinecap="round" />
    <path d="M24 32 l4 2 M24 35 l4 2" stroke="#7fc8ff" strokeWidth="1" strokeLinecap="round" />
    <path d="M25 29 h5 M34 29 h5" stroke="#e6f6ff" strokeWidth="0.6" opacity="0.8" />
  </Frame>,
  // 4.8 보레아(서리): 뒤에 큰 눈 결정, 털 두른 두건, 은빛 머리, 뺨의 서리
  borea: (c) => <Frame id="borea" color="#9fd8ff">
    <g stroke="#9fd8ff" strokeWidth="1.4" opacity="0.5" strokeLinecap="round">
      {Array.from({ length: 6 }, (_, k) => { const a = (k * Math.PI) / 3; const x = 32 + Math.cos(a) * 24, y = 25 + Math.sin(a) * 24;
        const bx = 32 + Math.cos(a) * 16, by = 25 + Math.sin(a) * 16;
        return <g key={k}><path d={`M32 25 L${x} ${y}`} /><path d={`M${bx} ${by} L${bx + Math.cos(a + 0.7) * 5} ${by + Math.sin(a + 0.7) * 5} M${bx} ${by} L${bx + Math.cos(a - 0.7) * 5} ${by + Math.sin(a - 0.7) * 5}`} /></g>; })}
    </g>
    <path d="M5 64 C7 51 18 46 32 46 C46 46 57 51 59 64 Z" fill="#3c4a58" />
    <path d="M12 52 C18 47 25 45 32 45 C39 45 46 47 52 52 C46 51 39 50 32 50 C25 50 18 51 12 52 Z" fill="#e8eef4" />
    <path d="M32 50 L32 64" stroke={c} strokeWidth="1.2" opacity="0.7" />
    <Face skin="#d8b8a6" shade="#b89482" />
    <path d="M17 40 C14 24 20 9 32 9 C44 9 50 24 47 40 L44 30 C43 20 38 15 32 15 C26 15 21 20 20 30 Z" fill="#5a6c7e" />
    <path d="M17 40 C15 28 18 18 22 14 M47 40 C49 28 46 18 42 14" stroke="#e8eef4" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    <path d="M23 26 C24 20 28 17 32 17 C36 17 40 20 41 26 C38 22 35 21 32 21 C29 21 26 22 23 26 Z" fill="#dfe8f0" />
    <path d="M25 33 l1 1 M38 33 l1 1" stroke="#ffffff" strokeWidth="0.8" opacity="0.8" />
    <path d="M25 29 h5 M34 29 h5" stroke="#9fd8ff" strokeWidth="0.6" opacity="0.8" />
  </Frame>,
};

export const ILLUSTRATED = new Set(Object.keys(ART));

export function IllustratedPortrait({ id, color, size, dim }: { id: string; color: string; size: number; dim: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden style={{ flex: 'none', opacity: dim ? 0.45 : 1, borderRadius: Math.round(size / 8) }}>
      {ART[id](color)}
    </svg>
  );
}
