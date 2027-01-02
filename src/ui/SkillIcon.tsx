/**
 * 스킬 전용 아이콘 (3.24.0). 외부 이미지 없이 SVG 로 스킬 내용을 그린다.
 * - 선 굵기·끝 모양을 통일하고, 면은 같은 색을 옅게 채워 두 톤으로 보이게 한다.
 * - 색은 currentColor 를 따른다 (준비됨 = 강조색, 대기 중 = 흐린 색).
 * - 그림이 없는 스킬은 예전 기호(glyph)로 돌아간다.
 */
import type { ReactElement } from 'react';

const F = { fill: 'currentColor', fillOpacity: 0.28 } as const;
const SOLID = { fill: 'currentColor' } as const;
const DASH = { strokeDasharray: '3 4' } as const;

const ICONS: Record<string, ReactElement> = {
  /* ── 발키리 ── */
  v07_podRaid: (<>
    <path d="M24 30 15 18V8h18v10Z" {...F} />
    <path d="M15 8h18M24 30 15 18V8M24 30l9-12V8" />
    <path d="M19 3v2M24 2v3M29 3v2" />
    <path d="M6 42c5-5 11-7 18-7s13 2 18 7" />
    <path d="M10 33l-3-3M38 33l3-3M24 35v-2" />
  </>),
  v07_pulseGrenadeField: (<>
    <circle cx="24" cy="26" r="6" {...F} />
    <circle cx="24" cy="26" r="6" />
    <path d="M24 20v-4M21 15h6" />
    <circle cx="24" cy="26" r="12" />
    <circle cx="24" cy="26" r="19" {...DASH} />
  </>),
  v07_orbitalLaser: (<>
    <rect x="6" y="5" width="10" height="7" transform="rotate(-20 11 8.5)" {...F} />
    <path d="M3 13l5-2M14 6l5-2" />
    <path d="M14 13 32 40h8L18 11Z" {...F} />
    <path d="M14 13 32 40M18 11l22 29" />
    <path d="M6 43h36" />
    <path d="M28 43l2-4M36 43l2-4" />
  </>),

  /* ── 아이언클레드 ── */
  icl_carpetBombardment: (<>
    {[10, 24, 38].map((x, i) => (
      <g key={x} transform={`translate(0 ${i % 2 ? 4 : 0})`}>
        <path d={`M${x} 6c3 3 3 8 0 12c-3-4-3-9 0-12Z`} {...F} />
        <path d={`M${x} 6c3 3 3 8 0 12c-3-4-3-9 0-12Z`} />
        <path d={`M${x} 2v2`} />
      </g>
    ))}
    {[10, 24, 38].map((x) => <path key={x} d={`M${x - 4} 34l8 8M${x + 4} 34l-8 8`} />)}
  </>),
  icl_siegeVolley: (<>
    <path d="M5 40h22l3-8H8Z" {...F} />
    <path d="M5 40h22l3-8H8ZM10 32l4-5h8l3 5" />
    <path d="M18 27 37 12M21 29l18-13" />
    <path d="M40 7l3-2M42 12l4-1M38 4l1-3" />
    <path d="M28 44c4-12 9-20 15-22" {...DASH} />
  </>),
  icl_batteryOverheat: (<>
    <rect x="5" y="26" width="30" height="9" {...F} />
    <rect x="5" y="26" width="30" height="9" />
    <path d="M35 28h8v5h-8" {...SOLID} />
    <path d="M12 21c-2-3 2-5 0-8s2-5 0-8M20 21c-2-3 2-5 0-8s2-5 0-8M28 21c-2-3 2-5 0-8s2-5 0-8" />
    <path d="M5 41h30" />
  </>),

  /* ── 로건 ── */
  lgn_guardWall: (<>
    <path d="M24 4 40 10v12c0 10-7 17-16 22C15 39 8 32 8 22V10Z" {...F} />
    <path d="M24 4 40 10v12c0 10-7 17-16 22C15 39 8 32 8 22V10Z" />
    <path d="M24 14l6 3.5v7L24 28l-6-3.5v-7Z" />
    <path d="M24 28v8M18 24.5l-6 3M30 24.5l6 3" />
  </>),
  lgn_ironBarrage: (<>
    <path d="M18 4h12v16l-6 10-6-10Z" {...F} />
    <path d="M18 4h12v16l-6 10-6-10ZM18 10h12" />
    <path d="M9 8v10M39 8v10M6 14h6M36 14h6" />
    <path d="M24 34v10M16 38l-5 5M32 38l5 5M14 44h20" />
  </>),
  lgn_titanOverdrive: (<>
    <path d="M4 42h40v-8l-6-6H10l-6 6Z" {...F} />
    <path d="M4 42h40v-8l-6-6H10l-6 6ZM14 28v-5h20v5M24 23V17" />
    <path d="M14 14l10-7 10 7M14 20l10-7 10 7" />
  </>),

  /* ── 세라프 ── */
  srp_strafingRun: (<>
    <path d="M34 6l8 2-2 8-6 2-12 12 1 6-3 3-3-7-7-3 3-3 6 1 12-12Z" {...F} />
    <path d="M34 6l8 2-2 8-6 2-12 12 1 6-3 3-3-7-7-3 3-3 6 1 12-12Z" />
    <path d="M4 30l4-4M10 36l4-4M16 42l4-4M2 40l3-3M8 46l3-3" />
  </>),
  srp_droneSwarm: (<>
    {[[24, 6], [14, 15], [34, 15], [5, 24], [43, 24]].map(([x, y]) => (
      <g key={`${x}-${y}`}>
        <path d={`M${x} ${y + 9}l-5-8 5 2 5-2Z`} {...F} />
        <path d={`M${x} ${y + 9}l-5-8 5 2 5-2Z`} />
      </g>
    ))}
    <path d="M24 30v12M19 37l5 5 5-5" />
  </>),
  srp_airSuperiority: (<>
    <path d="M24 16 4 22l6 4 14-4 14 4 6-4Z" {...F} />
    <path d="M24 16 4 22l6 4 14-4 14 4 6-4ZM24 16v26M18 38l6 4 6-4" />
    <path d="M16 10l8-6 8 6" />
    <path d="M10 30l-4 4M38 30l4 4" />
  </>),

  /* ── 모르간 ── */
  mrg_dropTurrets: (<>
    <path d="M10 14c0-7 6-11 14-11s14 4 14 11Z" {...F} />
    <path d="M10 14c0-7 6-11 14-11s14 4 14 11ZM10 14l10 12M38 14 28 26M24 14v12" />
    <path d="M17 36a7 7 0 0 1 14 0Z" {...F} />
    <path d="M17 36a7 7 0 0 1 14 0ZM31 32l9-3M14 36h20l2 6H12Z" />
  </>),
  mrg_minefield: (<>
    {[[12, 30], [32, 24], [26, 38]].map(([x, y]) => (
      <g key={`${x}`}>
        <circle cx={x} cy={y} r="5" {...F} />
        <circle cx={x} cy={y} r="5" />
        <path d={`M${x} ${y - 9}v3M${x} ${y + 6}v3M${x - 9} ${y}h3M${x + 6} ${y}h3M${x - 6} ${y - 6}l2 2M${x + 6} ${y - 6}l-2 2`} />
        <circle cx={x} cy={y} r="1.4" {...SOLID} />
      </g>
    ))}
    <path d="M4 45h40" {...DASH} />
  </>),
  mrg_overclock: (<>
    <path d="M21 4h6l1 5 4 2 4-3 4 4-3 4 2 4 5 1v6l-5 1-2 4 3 4-4 4-4-3-4 2-1 5h-6l-1-5-4-2-4 3-4-4 3-4-2-4-5-1v-6l5-1 2-4-3-4 4-4 4 3 4-2Z" {...F} />
    <path d="M21 4h6l1 5 4 2 4-3 4 4-3 4 2 4 5 1v6l-5 1-2 4 3 4-4 4-4-3-4 2-1 5h-6l-1-5-4-2-4 3-4-4 3-4-2-4-5-1v-6l5-1 2-4-3-4 4-4 4 3 4-2Z" />
    <path d="M26 14l-6 11h6l-3 10 8-13h-6l3-8Z" {...SOLID} />
  </>),

  /* ── 아우레아 (5.15) ── */
  // 무게 옮기기(기울었던 천칭이 평평해짐) · 공평한 판(갈라져 벗겨지는 방패) · 정산(접시 하나에서 빛이 쏟아짐)
  au_shift: (<>
    <path d="M24 8v30M12 14h24M16 42h16" />
    <path d="M6 26h12l-6-12Z" {...F} />
    <path d="M6 26h12l-6-12ZM30 26h12l-6-12Z" />
    <path d="M30 26h12l-6-12Z" {...F} />
    <path d="M14 33c3 2 7 2 10 0s7-2 10 0" {...DASH} />
  </>),
  au_level: (<>
    <path d="M24 6l14 5v11c0 9-6 15-14 19-8-4-14-10-14-19V11Z" {...F} />
    <path d="M24 6l14 5v11c0 9-6 15-14 19-8-4-14-10-14-19V11Z" {...DASH} />
    <path d="M24 10l-3 8 5 4-4 9" />
    <path d="M6 44h36" />
  </>),
  au_settle: (<>
    <path d="M24 6v8M12 14h24M12 14 6 26M12 14l6 12M36 14l-6 12M36 14l6 12" />
    <path d="M5 26h14a7 4 0 0 1-14 0Z" {...F} />
    <path d="M5 26h14a7 4 0 0 1-14 0ZM29 26h14a7 4 0 0 1-14 0Z" />
    <path d="M36 34v8M32 36l-2 6M40 36l2 6" />
  </>),

  /* ── 에코 ── */
  // 5.13 오연: 조종(종 하나와 퍼지는 울림) · 상복 그림자(두건 아래 표식) · 마지막 배웅(감싼 손 위의 빛)
  oy_toll: (<>
    <path d="M24 9c-6 0-9 5-9 11v8l-4 5h26l-4-5v-8c0-6-3-11-9-11Z" {...F} />
    <path d="M24 9c-6 0-9 5-9 11v8l-4 5h26l-4-5v-8c0-6-3-11-9-11Z" />
    <path d="M21 37a3 3 0 0 0 6 0M24 6v3" />
    <path d="M6 18c-2 4-2 8 0 12M42 18c2 4 2 8 0 12M10 21c-1 2-1 4 0 6M38 21c1 2 1 4 0 6" />
  </>),
  oy_mourning: (<>
    <path d="M12 40c0-14 5-26 12-26s12 12 12 26Z" {...F} />
    <path d="M12 40c0-14 5-26 12-26s12 12 12 26Z" />
    <path d="M19 26h10M24 21v10" />
    <path d="M8 40h32" />
  </>),
  oy_farewell: (<>
    <path d="M10 30c4 6 8 9 14 9s10-3 14-9" />
    <path d="M14 30l-4-6M34 30l4-6" />
    <circle cx="24" cy="21" r="6" {...F} />
    <circle cx="24" cy="21" r="6" />
    <path d="M24 9v3M14 13l2 2M34 13l-2 2" />
  </>),
  // 5.14 테레스: 작살 꿰기(밧줄 달린 작살촉) · 땅울림 경보(땅 위 떨림 물결) · 뼈 산탄(부채꼴로 흩어지는 조각)
  tr_harpoon: (<>
    <path d="M8 40L34 14" />
    <path d="M34 14l8-8-2 10-3-2Z" {...F} />
    <path d="M34 14l8-8-2 10M34 14l-2-3 10-5" />
    <path d="M8 40c-3-3-1-7 3-6s5 5 1 8" />
  </>),
  tr_tremor: (<>
    <path d="M4 34h40" />
    <path d="M10 28c3-4 5-4 7 0s4 4 7 0 4-4 7 0 5 4 7 0" />
    <path d="M14 20c3-3 5-3 7 0s4 3 6 0 4-3 6 0" />
    <circle cx="24" cy="40" r="2.5" {...SOLID} />
  </>),
  tr_scatter: (<>
    <path d="M8 24L40 10M8 24l34 0M8 24l32 14" {...DASH} />
    <path d="M6 20l6 4-6 4Z" {...F} />
    <path d="M30 12l5-1-2 4ZM36 22l5 2-5 2ZM30 34l5 3-5 1Z" {...SOLID} />
  </>),
  // 5.22 볼코바: 과부하 파동(가운데 번개와 퍼지는 고리) · 나노 수복(십자와 내려앉는 각진 드론) · 표적 분석(조준 고리와 훑는 선)
  vk_overload: (<>
    <circle cx="24" cy="24" r="16" {...DASH} />
    <circle cx="24" cy="24" r="9" {...F} />
    <path d="M26 12l-7 13h6l-3 11 9-15h-6l3-9Z" {...SOLID} />
  </>),
  vk_nanoRepair: (<>
    <path d="M20 16h8v8h8v8h-8v8h-8v-8h-8v-8h8Z" {...F} />
    <path d="M20 16h8v8h8v8h-8v8h-8v-8h-8v-8h8Z" />
    <path d="M8 8l5 2-5 2 1-2ZM36 6l5 2-5 2 1-2ZM40 16l4 1-4 2 1-1Z" {...SOLID} />
  </>),
  vk_analyze: (<>
    <circle cx="24" cy="24" r="13" {...F} />
    <circle cx="24" cy="24" r="13" />
    <path d="M24 5v8M24 35v8M5 24h8M35 24h8" />
    <path d="M17 20h14M17 26h10M17 32h6" {...DASH} />
  </>),
  // 5.21 에반: 포자 수류탄(둥근 수류탄과 퍼지는 포자) · 결정 갑각 경화(겹친 육각 갑각) · 엄호 사격(나란한 탄 셋)
  ev_sporeGrenade: (<>
    <circle cx="20" cy="28" r="10" {...F} />
    <circle cx="20" cy="28" r="10" />
    <path d="M16 18v-4h8v4M24 14l6-4" />
    <circle cx="36" cy="16" r="2.5" {...SOLID} />
    <circle cx="40" cy="26" r="2" {...SOLID} />
    <circle cx="34" cy="34" r="2.5" {...SOLID} />
    <path d="M30 22l4-2M31 30l5 2" {...DASH} />
  </>),
  ev_harden: (<>
    <path d="M24 6l14 8v16l-14 8-14-8V14Z" {...F} />
    <path d="M24 6l14 8v16l-14 8-14-8V14Z" />
    <path d="M24 14l7 4v8l-7 4-7-4v-8Z" />
    <path d="M24 22v8M17 18l7 4 7-4" />
  </>),
  // 5.31 카논: 증거 제출(봉인 끈을 두른 두루마리 묶음과 흩어지는 글자) · 묵인 불가(드러내는 눈과 가로 그은 금지선) · 서명(철필과 그어진 서명)
  cn_evidence: (<>
    <path d="M13 18h22v14H13Z" {...F} />
    <path d="M13 18h22v14H13ZM13 25h22M24 18v14" />
    <path d="M10 13l3 3M38 13l-3 3M24 9v4" {...DASH} />
  </>),
  cn_noTolerance: (<>
    <path d="M8 24c5-8 11-11 16-11s11 3 16 11c-5 8-11 11-16 11S13 32 8 24Z" {...F} />
    <path d="M8 24c5-8 11-11 16-11s11 3 16 11c-5 8-11 11-16 11S13 32 8 24Z" />
    <circle cx="24" cy="24" r="4" />
    <path d="M11 37L37 11" {...SOLID} />
  </>),
  cn_sign: (<>
    <path d="M30 8l6 6-16 16-8 2 2-8Z" {...F} />
    <path d="M30 8l6 6-16 16-8 2 2-8ZM27 11l6 6" />
    <path d="M10 40c4-4 7 2 10-1s5-3 8 0 6 1 10-2" />
  </>),
  // 5.38 케흐트: 독 껍질(금 간 빈 껍질에서 피어오르는 독 가루) · 허물 벽(나란히 선 세 껍질) · 껍질 굳히기(겹친 육각 껍질판) · 허물 벗기기(빈 껍질에서 빠져나오는 몸)
  kt_venom: (<>
    <path d="M12 38c0-12 5-22 12-22s12 10 12 22Z" {...F} />
    <path d="M12 38c0-12 5-22 12-22s12 10 12 22ZM20 18l3 8-4 6M28 20l-2 7 4 5" />
    <circle cx="16" cy="9" r="3" {...DASH} />
    <circle cx="27" cy="6" r="2.5" {...DASH} />
    <circle cx="35" cy="11" r="3" {...DASH} />
    <path d="M6 42h36" />
  </>),
  kt_wall: (<>
    <path d="M6 40V20c0-5 3-8 6-8s6 3 6 8v20M18 40V16c0-5 3-8 6-8s6 3 6 8v24M30 40V20c0-5 3-8 6-8s6 3 6 8v20" />
    <path d="M18 40V16c0-5 3-8 6-8s6 3 6 8v24Z" {...F} />
    <path d="M9 24h6M21 22h6M33 24h6" {...DASH} />
    <path d="M3 42h42" />
  </>),
  kt_harden: (<>
    <path d="M24 6 39 15v18L24 42 9 33V15Z" {...F} />
    <path d="M24 6 39 15v18L24 42 9 33V15Z" />
    <path d="M24 14 32 19v10l-8 5-8-5V19Z" />
    <path d="M24 6v8M39 15l-7 4M39 33l-7-4M24 42v-8M9 33l7-4M9 15l7 4" {...DASH} />
  </>),
  kt_deputyShed: (<>
    <path d="M8 40c0-10 3-18 9-18s9 8 9 18" {...DASH} />
    <path d="M24 40c0-12 4-20 10-20s10 8 10 20Z" {...F} />
    <path d="M24 40c0-12 4-20 10-20s10 8 10 20" />
    <circle cx="34" cy="13" r="4" />
    <path d="M19 30l6-3M18 36l6-2" />
  </>),
  // 5.37 세실리아: 빛 모으기(거울판 위로 모여드는 빛) · 거울 닦기(반짝이는 거울판) · 눈부심(번쩍이는 빛살) · 거울판 세우기(땅에 선 거울판과 되돌아가는 화살)
  cc_flare: (<>
    <rect x="18" y="16" width="12" height="24" rx="2" {...F} />
    <rect x="18" y="16" width="12" height="24" rx="2" />
    <path d="M24 4v6M12 8l4 5M36 8l-4 5M6 18l6 2M42 18l-6 2" />
    <circle cx="24" cy="12" r="2" {...F} />
  </>),
  cc_polish: (<>
    <rect x="16" y="8" width="16" height="32" rx="2" {...F} />
    <rect x="16" y="8" width="16" height="32" rx="2" />
    <path d="M19 30 29 14M21 36 30 22" {...DASH} />
    <path d="M38 6v6M35 9h6M9 30v4M7 32h4" />
  </>),
  cc_glare: (<>
    <circle cx="24" cy="24" r="7" {...F} />
    <circle cx="24" cy="24" r="7" />
    <path d="M24 4v8M24 36v8M4 24h8M36 24h8M10 10l5 5M33 33l5 5M38 10l-5 5M15 33l-5 5" />
  </>),
  cc_deputyMirror: (<>
    <rect x="26" y="8" width="12" height="30" rx="2" {...F} />
    <rect x="26" y="8" width="12" height="30" rx="2" />
    <path d="M22 42h20" />
    <path d="M6 20h16M18 16l4 4-4 4" {...DASH} />
    <path d="M22 30H8M12 26l-4 4 4 4" />
  </>),
  // 5.36 루엔: 거름 주기(새싹 위로 떨어지는 거름 알갱이) · 덩굴 그물(땅에서 솟아 엇갈린 덩굴) · 옮겨 심기(화살을 따라 옮겨지는 나무) · 씨앗 한 줌(손바닥 위 씨앗 셋)
  ru_compost: (<>
    <path d="M24 42V26" />
    <path d="M24 30c-6 0-10-4-11-10 6 0 10 3 11 10Z" {...F} />
    <path d="M24 30c-6 0-10-4-11-10 6 0 10 3 11 10ZM24 27c5-1 9-5 9-11-6 1-9 5-9 11Z" />
    <path d="M8 42h32" />
    <circle cx="18" cy="7" r="2" /><circle cx="26" cy="5" r="2" /><circle cx="31" cy="10" r="2" />
    <path d="M18 11v3M26 9v3" {...DASH} />
  </>),
  ru_vineNet: (<>
    <path d="M6 42c4-12 10-20 18-30M42 42C38 30 32 22 24 12" />
    <path d="M10 42c6-8 16-14 28-16M38 42c-6-8-16-14-28-16" {...DASH} />
    <path d="M16 24c-3-2-5-1-6 2 3 1 5 0 6-2ZM32 24c3-2 5-1 6 2-3 1-5 0-6-2Z" {...F} />
    <path d="M4 44h40" />
  </>),
  ru_transplant: (<>
    <path d="M12 36V24" />
    <circle cx="12" cy="18" r="6" {...DASH} />
    <path d="M36 40V26" />
    <circle cx="36" cy="19" r="7" {...F} />
    <circle cx="36" cy="19" r="7" />
    <path d="M17 30h12M25 26l4 4-4 4" />
    <path d="M4 42h40" />
  </>),
  ru_deputySeed: (<>
    <path d="M6 30c6 8 14 12 24 10 6-1 10-4 12-8-5 0-10 1-14 2" />
    <path d="M6 30c3-2 8-2 12 0" />
    <ellipse cx="20" cy="22" rx="3" ry="4" {...F} />
    <ellipse cx="28" cy="18" rx="3" ry="4" {...F} />
    <ellipse cx="34" cy="25" rx="3" ry="4" {...F} />
    <path d="M28 14c1-3 3-5 6-6" {...DASH} />
  </>),
  // 5.35 그리다: 눈더미 쌓기(언덕 위 눈더미와 굴러드는 눈덩이) · 눈사태 경보(셋으로 갈라지는 눈덩이) · 급속 동결(얼음 결정 속 눈덩이) · 작은 눈사태(비탈을 구르는 눈덩이)
  gd_drift: (<>
    <path d="M5 38c6-10 12-14 19-14s13 4 19 14Z" {...F} />
    <path d="M5 38c6-10 12-14 19-14s13 4 19 14M3 40h42" />
    <path d="M14 30c3-2 6-3 10-3" {...DASH} />
    <circle cx="11" cy="16" r="5" />
    <path d="M18 16h6M17 11l4-2" />
  </>),
  gd_alarm: (<>
    <circle cx="10" cy="34" r="5" {...F} />
    <circle cx="10" cy="34" r="5" />
    <circle cx="36" cy="12" r="5" />
    <circle cx="40" cy="26" r="5" />
    <circle cx="34" cy="39" r="5" />
    <path d="M15 32 31 14M15 34h20M15 36l15 2" {...DASH} />
  </>),
  gd_flash: (<>
    <circle cx="24" cy="24" r="9" {...F} />
    <circle cx="24" cy="24" r="9" />
    <path d="M24 3v8M24 37v8M3 24h8M37 24h8M9 9l6 6M33 33l6 6M39 9l-6 6M15 33l-6 6" />
    <path d="M21 3l3 3 3-3M21 45l3-3 3 3M3 21l3 3-3 3M45 21l-3 3 3 3" />
  </>),
  gd_deputyRoll: (<>
    <path d="M4 14 44 40" />
    <path d="M4 18v26h40" {...F} />
    <circle cx="28" cy="25" r="7" {...F} />
    <circle cx="28" cy="25" r="7" />
    <path d="M10 15l6 4M14 13l5 3" {...DASH} />
  </>),
  // 5.34 야누: 부분 전환(원 안에서 위아래로 엇갈리는 두 화살) · 피신(점선 문틀 속으로 사라지는 몸) · 겹침(반쯤 겹쳐 어긋난 두 몸)
  jn_partial: (<>
    <circle cx="24" cy="24" r="15" {...DASH} />
    <path d="M18 34V14M13 19l5-5 5 5" />
    <path d="M30 14v20M25 29l5 5 5-5" />
  </>),
  jn_refuge: (<>
    <rect x="15" y="9" width="18" height="30" rx="2" {...DASH} />
    <circle cx="24" cy="19" r="3.5" {...F} />
    <path d="M24 23v9M20 27h8" />
    <path d="M9 40h30" />
  </>),
  jn_overlap: (<>
    <circle cx="19" cy="15" r="4" {...F} />
    <path d="M19 19v12M13 24h12M19 31l-4 8M19 31l4 8" />
    <circle cx="29" cy="13" r="4" {...DASH} />
    <path d="M29 17v12M23 22h12M29 29l-4 8M29 29l4 8" {...DASH} />
  </>),
  // 5.33 포르낙스: 담금질(물결 위 김과 쇠막대) · 별똥 망치(빛 꼬리를 끌며 떨어지는 망치) · 불씨 나누기(가운데 해에서 둘레로 나뉘는 불씨 셋)
  fx_quench: (<>
    <path d="M10 22h28" />
    <rect x="16" y="16" width="16" height="6" {...F} />
    <path d="M8 32c4-3 6 3 10 0s6 3 10 0 6 3 10 0" />
    <path d="M18 12c-2-3 2-4 0-7M26 12c-2-3 2-4 0-7M34 12c-2-3 2-4 0-7" {...DASH} />
  </>),
  fx_hammer: (<>
    <path d="M8 8l12 12M12 6l12 12" {...DASH} />
    <rect x="22" y="20" width="14" height="9" transform="rotate(45 29 24.5)" {...F} />
    <path d="M27 31l-6 9" />
    <circle cx="36" cy="38" r="3" {...SOLID} />
  </>),
  fx_share: (<>
    <circle cx="24" cy="24" r="6" {...F} />
    <circle cx="24" cy="10" r="2.5" {...SOLID} />
    <circle cx="11" cy="32" r="2.5" {...SOLID} />
    <circle cx="37" cy="32" r="2.5" {...SOLID} />
    <path d="M24 18v-5M19 27l-6 4M29 27l6 4" />
  </>),
  // 5.32 토니카: 크레셴도(점점 벌어지는 두 줄과 커지는 고리) · 쉼표(쉼표 갈고리와 멈춘 고리) · 돌림노래(뒤따르는 두 음표와 되도는 화살)
  tn_crescendo: (<>
    <path d="M8 24L40 12M8 24L40 36" />
    <circle cx="30" cy="24" r="5" {...F} />
    <circle cx="16" cy="24" r="1.5" {...SOLID} />
    <circle cx="22" cy="24" r="2.5" {...SOLID} />
  </>),
  tn_rest: (<>
    <circle cx="24" cy="24" r="15" {...F} />
    <path d="M21 14l6 7-6 6 6 7" />
    <circle cx="24" cy="24" r="15" {...DASH} />
  </>),
  tn_round: (<>
    <circle cx="14" cy="32" r="4" {...F} />
    <circle cx="30" cy="26" r="4" {...F} />
    <path d="M18 32V16M34 26V10M18 16l16-6" />
    <path d="M38 34a10 10 0 0 1-18 6" {...DASH} />
  </>),
  // 5.114 시구르: 장작 패기 · 나무 쓰러뜨리기 · 나무꾼의 호통 · 도끼 던지기
  sg_chop: (<>
    <path d="M10 38h28l-5-8H15z" {...F} />
    <path d="M10 38h28l-5-8H15zM24 30V8M24 8c8-2 12 3 12 9-4 1-8 1-12-1" />
  </>),
  sg_timber: (<>
    <path d="M8 36 34 14l6 10-28 16z" {...F} />
    <path d="M8 36 34 14l6 10-28 16zM18 28l-2-8M26 22l-1-9M20 34l8 4M29 28l8 4" />
  </>),
  sg_roar: (<>
    <circle cx="20" cy="24" r="8" {...F} />
    <path d="M12 24a8 8 0 1 0 16 0 8 8 0 1 0-16 0M32 16c4 5 4 11 0 16M38 11c6 8 6 18 0 26" />
  </>),
  mech_sigur: (<>
    <path d="M24 8c10-3 16 3 16 11-6 2-11 1-16-2z" {...F} />
    <path d="M24 8c10-3 16 3 16 11-6 2-11 1-16-2zM24 5v26M12 30a14 10 0 1 0 24 2M12 30l-3 6M12 30l6 3" />
  </>),
  // 5.113 무영: 맴돌기 · 탈 던지기 · 추임새 · 탈 바꾸기
  mu_whirl: (<>
    <circle cx="24" cy="24" r="6" {...F} />
    <path d="M24 6a18 18 0 0 1 18 18M24 42A18 18 0 0 1 6 24M36 24a12 12 0 0 1-12 12M12 24a12 12 0 0 1 12-12" />
  </>),
  mu_toss: (<>
    <path d="M14 14c8-4 16-4 24 0 0 14-4 22-12 26-8-4-12-12-12-26z" {...F} />
    <path d="M14 14c8-4 16-4 24 0 0 14-4 22-12 26-8-4-12-12-12-26zM19 22l5 2M33 22l-5 2M21 31h10" />
  </>),
  mu_cheer: (<>
    <circle cx="24" cy="26" r="11" {...F} />
    <path d="M13 26a11 11 0 1 0 22 0 11 11 0 1 0-22 0M8 10l5 5M40 10l-5 5M24 5v6" />
  </>),
  mech_muyoung: (<>
    <path d="M12 10c8-4 16-4 24 0 0 16-4 26-12 30-8-4-12-14-12-30z" {...F} />
    <path d="M12 10c8-4 16-4 24 0 0 16-4 26-12 30-8-4-12-14-12-30zM17 20l5 2M31 20l-5 2M18 29c4 4 8 4 12 0" />
  </>),
  // 5.112 카야: 올가미 · 연막 구르기 · 같이 잡자 · 정조준
  ky_lasso: (<>
    <ellipse cx="22" cy="30" rx="14" ry="8" {...F} />
    <ellipse cx="22" cy="30" rx="14" ry="8" />
    <path d="M34 26C44 20 40 8 30 8" />
  </>),
  ky_roll: (<>
    <circle cx="16" cy="32" r="8" {...F} />
    <path d="M8 32a8 8 0 1 1 16 0 8 8 0 1 1-16 0M28 34c8 0 14-6 12-14M36 24l4-5 5 4" />
  </>),
  ky_posse: (<>
    <circle cx="24" cy="24" r="6" {...F} />
    <path d="M24 6v10M24 32v10M6 24h10M32 24h10M12 12l5 5M31 31l5 5M36 12l-5 5M17 31l-5 5" />
  </>),
  mech_kaya: (<>
    <circle cx="24" cy="24" r="13" {...F} />
    <path d="M24 4v14M24 30v14M4 24h14M30 24h14M11 24a13 13 0 1 0 26 0 13 13 0 1 0-26 0" />
  </>),
  // 5.110 누비: 씨앗 소포 · 순풍 · 재채기 가루
  // 5.192 라훈: 투창 · 번개 걸음 · 소식이요! · 질주
  rh_javelin: (<><path d="M42 6L30 10l8 8Z" {...F} /><path d="M42 6L30 10l8 8ZM33 15L8 40M6 26l8-3M22 42l3-8" /></>),
  rh_step: (<><path d="M30 6L18 22h7l-4 14 13-18h-8Z" {...F} /><path d="M30 6L18 22h7l-4 14 13-18h-8ZM6 40h36M6 30h8M6 20h6" /></>),
  rh_news: (<><path d="M8 20l22-10v28L8 28Z" {...F} /><path d="M8 20l22-10v28L8 28ZM12 29l3 10M36 18q4 6 0 12M41 14q6 10 0 20" /></>),
  mech_rahun: (<><path d="M44 24L30 14v6H16v8h14v6Z" {...F} /><path d="M44 24L30 14v6H16v8h14v6ZM4 14h12M4 24h7M4 34h12" /></>),
  // 5.191 이르마: 벼락 예고 · 전기 방벽 · 방전
  ir_bolt: (<>
    <path d="M27 5L15 25h8l-4 14 14-20h-8Z" {...F} />
    <path d="M27 5L15 25h8l-4 14 14-20h-8ZM10 42h28" />
  </>),
  ir_ward: (<>
    <path d="M24 6l14 5v12c0 10-7 16-14 19-7-3-14-9-14-19V11Z" {...F} />
    <path d="M24 6l14 5v12c0 10-7 16-14 19-7-3-14-9-14-19V11ZM26 14l-6 10h6l-3 9" />
  </>),
  ir_burst: (<>
    <path d="M24 16v26M20 42h8M24 6v4M10 12l5 4M38 12l-5 4M6 26h7M35 26h7" />
    <circle cx="24" cy="20" r="5" {...F} />
  </>),
  // 5.190 타마르: 작살 세례 · 돛 펴기 · 회오리
  tm_harpoons: (<>
    <path d="M12 8l10 26M24 6v30M36 8L26 34M22 34l-4-3M22 34l1-5M24 38l-4-5h8ZM26 34l4-3" />
  </>),
  tm_sail: (<>
    <path d="M22 8c12 4 16 12 16 22H22Z" {...F} />
    <path d="M20 6v36M22 8c12 4 16 12 16 22H22M10 42h26" />
  </>),
  tm_twister: (<>
    <path d="M8 10h32M12 17h26M16 24h18M19 31h11M23 38h5" />
  </>),
  nb_pod: (<>
    <path d="M12 22h24v18H12Z" {...F} />
    <path d="M12 22h24v18H12ZM12 29h24M24 22v18M24 22V12M24 12c-4-6-10-4-10 0M24 12c4-6 10-4 10 0" />
  </>),
  nb_wind: (<>
    <path d="M6 18h24c8 0 8-10 1-10-4 0-5 4-3 6" />
    <path d="M6 26h32c7 0 6 10 0 10-3 0-4-3-3-5M6 34h16c5 0 5 7 0 7" />
  </>),
  nb_sneeze: (<>
    <circle cx="24" cy="24" r="6" {...F} />
    <path d="M24 6v8M24 34v8M6 24h8M34 24h8M11 11l6 6M31 31l6 6M37 11l-6 6M17 31l-6 6" />
  </>),
  // 5.109 이바르: 고드름 · 하얀 밤 · 뜨거운 찻주전자
  iv_icicle: (<>
    <path d="M10 8h28l-5 6-4 26-5-18-4 10-4-18Z" {...F} />
    <path d="M10 8h28l-5 6-4 26-5-18-4 10-4-18Z" />
  </>),
  iv_white: (<>
    <path d="M8 26c0-8 8-12 14-8 4-6 16-3 16 5 5 2 4 9-1 9H14c-4 0-6-3-6-6Z" {...F} />
    <path d="M8 26c0-8 8-12 14-8 4-6 16-3 16 5 5 2 4 9-1 9H14c-4 0-6-3-6-6ZM10 40h12M28 40h10" />
  </>),
  iv_kettle: (<>
    <path d="M12 22h20c4 4 4 14 0 18H14c-4-4-5-12-2-18Z" {...F} />
    <path d="M12 22h20c4 4 4 14 0 18H14c-4-4-5-12-2-18ZM34 28l8-6M14 22c0-8 16-8 16 0M19 10c0-3 3-3 3-6M27 10c0-3 3-3 3-6" />
  </>),
  // 5.108 비아토르: 지팡이 내리치기 · 샘물 · 앞장서는 빛
  wa_staff: (<>
    <circle cx="24" cy="12" r="8" {...F} />
    <path d="M24 20v22M20 38l4 5 4-5M8 42l6-4M40 42l-6-4" /><circle cx="24" cy="12" r="8" /><circle cx="24" cy="12" r="2.5" />
  </>),
  wa_spring: (<>
    <ellipse cx="24" cy="36" rx="18" ry="7" {...F} />
    <ellipse cx="24" cy="36" rx="18" ry="7" /><path d="M24 34V12M24 14c-6 0-9 5-9 11M24 14c6 0 9 5 9 11" />
  </>),
  wa_light: (<>
    <path d="M16 18h16v16H16Z" {...F} />
    <path d="M16 18h16v16H16ZM14 18l10-8 10 8M24 10V6M20 38h8M8 20l-4-2M8 32l-4 2M40 20l4-2M40 32l4 2" />
  </>),
  // 5.107 하겐: 구령(확성기) · 집중 사격(한 점에 모이는 총알) · 응급 처치(구급낭)
  hg_order: (<>
    <path d="M8 20h8l16-10v28L16 28H8Z" {...F} />
    <path d="M8 20h8l16-10v28L16 28H8ZM14 28l3 11h5l-3-10M37 18c3 3 3 9 0 12M41 13c6 6 6 16 0 22" />
  </>),
  hg_volley: (<>
    <circle cx="24" cy="24" r="5" {...F} />
    <path d="M24 5v10M24 33v10M5 24h10M33 24h10M10 10l7 7M31 31l7 7M38 10l-7 7M17 31l-7 7" /><circle cx="24" cy="24" r="5" />
  </>),
  hg_kit: (<>
    <path d="M7 16h34v24H7Z" {...F} />
    <path d="M7 16h34v24H7ZM17 16v-6h14v6M24 21v14M17 28h14" />
  </>),
  // 5.106 나디르: 짓누르기(내려오는 추) · 한데 모으기(안으로 모이는 화살) · 가벼운 몸(떠오르는 사람 꼴)
  nd_press: (<>
    <path d="M14 14h20l4 10-14 14L10 24Z" {...F} />
    <path d="M14 14h20l4 10-14 14L10 24ZM24 4v10M10 43h28M24 38v5" />
  </>),
  nd_gather: (<>
    <circle cx="24" cy="24" r="6" {...F} />
    <path d="M24 18a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM6 6l9 9M15 8v7H8M42 6l-9 9M33 8v7h7M6 42l9-9M8 33h7v7M42 42l-9-9M40 33h-7v7" />
  </>),
  nd_float: (<>
    <path d="M24 10l10 14H14Z" {...F} />
    <path d="M24 10l10 14H14ZM24 24v12M12 36v6M24 40v4M36 36v6M12 28v3M36 28v3" />
  </>),
  // 5.105 메리디아: 한낮(내리쬐는 해) · 태엽 감기(도는 화살과 바늘) · 차양(해를 가린 천막)
  md_flare: (<>
    <circle cx="24" cy="24" r="9" {...F} />
    <path d="M24 15a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM24 5v5M24 38v5M5 24h5M38 24h5M11 11l3 3M34 34l3 3M37 11l-3 3M14 34l-3 3" />
  </>),
  md_wind: (<>
    <circle cx="24" cy="24" r="14" {...F} />
    <path d="M38 24a14 14 0 1 1-5-10.700M33 5v9h-9M24 24V14M24 24l7 5" />
  </>),
  md_awning: (<>
    <path d="M6 26 24 14l18 12Z" {...F} />
    <path d="M6 26 24 14l18 12ZM10 26v14M38 26v14M17 26v5M24 26v5M31 26v5M24 4v4M13 8l2 3M35 8l-2 3" />
  </>),
  // 5.104 레테: 속삭임(초승달과 숨결) · 꿈 찢기(갈라진 달) · 단잠(이불 덮은 침대와 달)
  lt_whisper: (<>
    <path d="M27 8a13 13 0 1 0 12 18A11 11 0 0 1 27 8Z" {...F} />
    <path d="M27 8a13 13 0 1 0 12 18A11 11 0 0 1 27 8ZM8 36h14M12 41h16M26 36h8" />
  </>),
  lt_tear: (<>
    <circle cx="24" cy="24" r="15" {...F} />
    <path d="M22 9a15 15 0 0 0-3 29l4-8-5-6 6-5-4-4ZM28 9a15 15 0 0 1 0 30l3-9-5-6 5-6-4-4Z" />
  </>),
  lt_rest: (<>
    <path d="M7 38V27h34v11M7 32h34" {...F} />
    <path d="M7 40V24M41 40V29H7M7 34h34M12 28c0-4 8-4 8 0M34 7a7 7 0 1 0 6 10 6 6 0 0 1-6-10Z" />
  </>),
  // 5.103 벨켄: 화산탄(산과 튀는 돌) · 압력 돋우기(화구 위로 솟는 화살) · 더운 김(화구 위 물결 김)
  vn_bombs: (<>
    <path d="M8 40L19 22h10l11 18Z" {...F} />
    <path d="M8 40L19 22h10l11 18ZM21 18l-4-7M27 18l5-8M24 17V7" />
    <circle cx="15" cy="8" r="2.6" {...SOLID} /><circle cx="34" cy="7" r="2.6" {...SOLID} />
  </>),
  vn_stoke: (<>
    <path d="M10 40h28M15 40l4-8h10l4 8" {...F} />
    <path d="M10 40h28M15 40l4-8h10l4 8M24 28V9M17 16l7-7 7 7" />
  </>),
  vn_steam: (<>
    <path d="M10 40h28M15 40l4-7h10l4 7" {...F} />
    <path d="M10 40h28M15 40l4-7h10l4 7M17 28c-4-5 4-7 0-13M24 28c-4-6 4-9 0-17M31 28c-4-5 4-7 0-13" />
  </>),
  // 5.102 라엘: 별똥별(꼬리 달린 별) · 별빛 내리기(별 아래 빛줄기) · 별자리 옮기기(별 셋과 화살표)
  rl_fall: (<>
    <path d="M18 24l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z" {...F} />
    <path d="M18 24l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1ZM24 24L38 8M29 28L41 15" />
  </>),
  rl_shower: (<>
    <path d="M24 6l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" {...SOLID} />
    <path d="M12 26v12M20 31v11M28 31v11M36 26v12" />
  </>),
  rl_move: (<>
    <path d="M10 34L20 12L30 34Z" {...F} />
    <path d="M10 34L20 12L30 34Z" {...DASH} />
    <circle cx="10" cy="34" r="3" {...SOLID} /><circle cx="20" cy="12" r="3" {...SOLID} /><circle cx="30" cy="34" r="3" {...SOLID} />
    <path d="M32 20h9M37 15l5 5-5 5" />
  </>),
  // 5.101 리코: 밑장 빼기(밑에서 미끄러져 나오는 패) · 주사위 폭탄(심지 달린 주사위) · 판돈 걸기(과녁에 놓인 동전)
  rk_slip: (<>
    <path d="M12 10h16v22h-16Z" {...F} />
    <path d="M12 10h16v22h-16ZM15 13h10" />
    <path d="M22 34l4 6 14-9-10-17" {...SOLID} />
  </>),
  rk_dice: (<>
    <path d="M24 14l13 7v14l-13 7-13-7V21Z" {...F} />
    <path d="M24 14l13 7v14l-13 7-13-7V21ZM11 21l13 7 13-7M24 28v14" />
    <path d="M24 14c0-5 4-7 8-6" {...SOLID} />
  </>),
  rk_wager: (<>
    <circle cx="24" cy="24" r="8" {...F} />
    <circle cx="24" cy="24" r="8" />
    <path d="M24 20v8" {...SOLID} />
    <circle cx="24" cy="24" r="16" {...DASH} />
  </>),
  // 5.24 로코: 석탄 투척(불붙은 석탄 덩이와 불꽃) · 기적 소리(기적 고동과 퍼지는 소리 고리) · 비상 제동(제동 손잡이와 멈춤 막대)
  lc_coal: (<>
    <path d="M14 30l6-6 8 2 5 6-3 8H17Z" {...F} />
    <path d="M14 30l6-6 8 2 5 6-3 8H17Z" />
    <path d="M22 22c-2-4 1-7 3-10 1 3 4 5 2 9M30 24c1-3 4-4 5-7 1 3 1 6-2 8" />
    <path d="M10 40h28" {...DASH} />
  </>),
  lc_whistle: (<>
    <path d="M18 12h6v20h-6Z" {...F} />
    <path d="M18 12h6v20h-6ZM16 32h10M21 32v6M21 12V7" />
    <path d="M29 16a8 8 0 0 1 0 12M33 12a14 14 0 0 1 0 20" />
  </>),
  lc_brake: (<>
    <circle cx="24" cy="26" r="13" {...F} />
    <circle cx="24" cy="26" r="13" />
    <path d="M24 26L33 11M31 8l5 3" />
    <path d="M15 26h18" {...SOLID} />
  </>),
  // 5.23 실라: 거미줄 투척(던져 펼쳐진 거미줄) · 신경 자극(실로 이어진 셋을 타는 번개) · 고치 감싸기(실 띠를 감은 고치)
  sl_webThrow: (<>
    <path d="M24 8l13.9 8v16L24 40l-13.9-8V16Z" {...F} />
    <path d="M24 8l13.9 8v16L24 40l-13.9-8V16Z" />
    <path d="M24 16l7 4v8l-7 4-7-4v-8Z" />
    <path d="M24 8v32M10.1 16l27.8 16M37.9 16L10.1 32" />
  </>),
  sl_spur: (<>
    <circle cx="10" cy="34" r="4" {...SOLID} />
    <circle cx="38" cy="34" r="4" {...SOLID} />
    <circle cx="24" cy="10" r="4" {...SOLID} />
    <path d="M10 34L24 10 38 34Z" {...DASH} />
    <path d="M27 17l-6 9h6l-5 10" {...F} />
    <path d="M27 17l-6 9h6l-5 10" />
  </>),
  sl_cocoonWrap: (<>
    <ellipse cx="24" cy="25" rx="10" ry="15" {...F} />
    <ellipse cx="24" cy="25" rx="10" ry="15" />
    <path d="M15 17l18 5M14 25l20 4M15 32l17 3" />
    <path d="M24 10V4" />
  </>),
  ev_coverFire: (<>
    <path d="M6 14h22l6 3-6 3H6Z" {...F} />
    <path d="M6 14h22l6 3-6 3H6Z" />
    <path d="M10 24h22l6 3-6 3H10Z" />
    <path d="M6 34h22l6 3-6 3H6Z" />
    <path d="M38 12l4-2M40 27h4M38 40l4 2" />
  </>),
  // 5.16 미로: 되돌리기(뒤로 휘는 화살과 틈) · 접힌 길(두 틈을 잇는 점선) · 어지럼 파동(소용돌이 물결)
  mr_rewind: (<>
    <rect x="28" y="20" width="12" height="12" transform="rotate(45 34 26)" {...F} />
    <rect x="28" y="20" width="12" height="12" transform="rotate(45 34 26)" />
    <path d="M26 14C16 10 8 16 8 26" />
    <path d="M4 22l4 5 5-4" />
    <path d="M16 38h10" {...DASH} />
  </>),
  mr_fold: (<>
    <rect x="5" y="30" width="10" height="10" transform="rotate(45 10 35)" {...F} />
    <rect x="5" y="30" width="10" height="10" transform="rotate(45 10 35)" />
    <rect x="33" y="8" width="10" height="10" transform="rotate(45 38 13)" {...F} />
    <rect x="33" y="8" width="10" height="10" transform="rotate(45 38 13)" />
    <path d="M14 31C18 18 26 26 33 17" {...DASH} />
  </>),
  mr_dizzy: (<>
    <path d="M24 24c0-2 2-3 3-2s1 4-2 5-6-1-6-5 4-7 8-7 9 4 8 10-6 10-12 10-12-5-12-12" />
    <circle cx="24" cy="24" r="3" {...SOLID} />
    <path d="M8 10l2 2M40 10l-2 2M24 4v3" />
  </>),
  ech_wail: (<>
    <path d="M14 40V20a10 10 0 0 1 20 0v20l-4-3-3 3-3-3-3 3-3-3Z" {...F} />
    <path d="M14 40V20a10 10 0 0 1 20 0v20l-4-3-3 3-3-3-3 3-3-3Z" />
    <path d="M20 22v2M28 22v2M21 30c2-2 4-2 6 0" />
    <path d="M6 16c-2 4-2 8 0 12M42 16c2 4 2 8 0 12" />
  </>),
  ech_call: (<>
    <path d="M10 42V30a6 6 0 0 1 12 0v12l-3-2-3 2-3-2Z" {...F} />
    <path d="M26 42V26a7 7 0 0 1 14 0v16l-3-2-4 2-4-2Z" />
    <path d="M10 42V30a6 6 0 0 1 12 0v12l-3-2-3 2-3-2Z" />
    <path d="M24 4v8M20 8h8" />
  </>),
  ech_requiem: (<>
    <path d="M14 34a5 4 0 1 1-1-7V8l20-4v22" />
    <path d="M33 26a5 4 0 1 1-1-7" />
    <path d="M13 14l20-4" />
    <circle cx="9" cy="34" r="4" {...F} /><circle cx="28" cy="26" r="4" {...F} />
  </>),

  /* ── 마그나 ── */
  mag_field: (<>
    <path d="M12 8v16a12 12 0 0 0 24 0V8h-7v16a5 5 0 0 1-10 0V8Z" {...F} />
    <path d="M12 8v16a12 12 0 0 0 24 0V8h-7v16a5 5 0 0 1-10 0V8Z" />
    <path d="M12 14h7M29 14h7" />
    <path d="M6 40c6-3 12-3 18 0s12 3 18 0" />
  </>),
  mag_drop: (<>
    <path d="M16 6h16l4 12-6 10H18l-6-10Z" {...F} />
    <path d="M16 6h16l4 12-6 10H18l-6-10Z" />
    <path d="M20 12l4 6 6-4" />
    <path d="M8 42h32M14 36l-4 6M34 36l4 6M24 32v6" />
  </>),
  mag_overcharge: (<>
    <circle cx="24" cy="24" r="16" />
    <path d="M26 8l-10 18h8l-3 14 11-19h-8l2-13Z" {...F} />
    <path d="M26 8l-10 18h8l-3 14 11-19h-8l2-13Z" />
  </>),

  /* ── 아스테르 (4.71) ── */
  ast_salvo: (<>
    <path d="M8 8l12 12M16 6l10 12M6 16l12 10" {...DASH} />
    <circle cx="31" cy="31" r="5" {...SOLID} />
    <circle cx="31" cy="31" r="11" />
    <path d="M18 42h26" />
  </>),
  ast_repair: (<>
    <rect x="15" y="17" width="18" height="16" rx="2" {...F} />
    <rect x="15" y="17" width="18" height="16" rx="2" />
    <path d="M24 21v8M20 25h8" />
    <path d="M24 4v9M18 8l6 5 6-5M8 42h32" />
  </>),
  ast_concussion: (<>
    <circle cx="24" cy="26" r="6" {...SOLID} />
    <circle cx="24" cy="26" r="12" />
    <circle cx="24" cy="26" r="18" {...DASH} />
    <path d="M24 2v12M20 10l4 4 4-4" />
  </>),

  /* ── 녹스 ── */
  nox_flare: (<>
    <circle cx="24" cy="24" r="9" {...SOLID} />
    <circle cx="24" cy="24" r="14" {...F} />
    <path d="M24 4v6M24 38v6M4 24h6M38 24h6M10 10l4 4M34 34l4 4M38 10l-4 4M14 34l-4 4" />
  </>),
  nox_shroud: (<>
    <path d="M24 6a18 18 0 1 0 0 36 13 13 0 0 1 0-36Z" {...F} />
    <circle cx="24" cy="24" r="18" />
    <path d="M24 6a13 18 0 0 1 0 36" />
  </>),
  nox_rain: (<>
    <circle cx="24" cy="10" r="7" {...F} />
    <circle cx="24" cy="10" r="7" />
    <path d="M12 20l-4 14M20 22l-2 16M28 22l2 16M36 20l4 14" />
    <path d="M6 42h36" {...DASH} />
  </>),

  /* ── 보레아 ── */
  bor_iceShard: (<>
    <path d="M24 4l5 20-5 16-5-16Z" {...F} />
    <path d="M24 4l5 20-5 16-5-16Z" />
    <path d="M8 42h32M14 36l-4 6M34 36l4 6" />
  </>),
  bor_rime: (<>
    <path d="M24 5l15 6v11c0 10-7 17-15 21-8-4-15-11-15-21V11Z" {...F} />
    <path d="M24 5l15 6v11c0 10-7 17-15 21-8-4-15-11-15-21V11Z" />
    <path d="M24 15v16M17 19l14 8M31 19l-14 8" />
  </>),
  bor_hail: (<>
    <path d="M10 18c0-6 6-10 12-8 3-5 12-5 15 1 5 0 8 4 7 8H10Z" {...F} />
    <path d="M10 18c0-6 6-10 12-8 3-5 12-5 15 1 5 0 8 4 7 8H10Z" />
    <path d="M14 26l3 3-3 3-3-3ZM26 28l3 3-3 3-3-3ZM20 36l3 3-3 3-3-3ZM34 34l3 3-3 3-3-3Z" />
  </>),
  bor_deputyShard: (<>
    <path d="M24 4l5 20-5 16-5-16Z" {...F} />
    <path d="M24 4l5 20-5 16-5-16Z" />
    <path d="M8 42h32" />
  </>),

  /* ── 린네아 ── */
  lin_iceWard: (<>
    <path d="M24 4l16 8v12c0 10-7 17-16 20C15 41 8 34 8 24V12Z" {...F} />
    <path d="M24 4l16 8v12c0 10-7 17-16 20C15 41 8 34 8 24V12Z" />
    <path d="M24 14v20M16 19l16 10M32 19l-16 10" />
  </>),
  lin_thaw: (<>
    <circle cx="24" cy="24" r="16" {...F} />
    <path d="M24 12v24M12 24h24" />
    <path d="M10 10c4 2 6 0 8-2M30 40c4 2 6 0 8-2" {...DASH} />
  </>),
  lin_glacier: (<>
    <path d="M8 40l6-18 6 8 4-20 5 14 5-8 6 24Z" {...F} />
    <path d="M8 40l6-18 6 8 4-20 5 14 5-8 6 24Z" />
    <path d="M4 42h40" {...DASH} />
  </>),

  /* ── 베스파 ── */
  ves_sporeBurst: (<>
    <circle cx="24" cy="24" r="16" {...F} />
    <circle cx="24" cy="24" r="16" {...DASH} />
    <circle cx="24" cy="24" r="5" />
    <path d="M24 13v-6M24 35v6M13 24h-6M35 24h6M16 16l-4-4M32 32l4 4M32 16l4-4M16 32l-4 4" />
  </>),
  ves_feast: (<>
    <path d="M24 42C14 36 8 28 8 20a8 8 0 0 1 16-2a8 8 0 0 1 16 2c0 8-6 16-16 22Z" {...F} />
    <path d="M24 42C14 36 8 28 8 20a8 8 0 0 1 16-2a8 8 0 0 1 16 2c0 8-6 16-16 22Z" />
    <path d="M18 22l6 6 6-6" />
  </>),
  ves_broodRain: (<>
    <path d="M10 6v8M20 4v10M30 6v8M40 4v10" {...DASH} />
    <ellipse cx="14" cy="32" rx="5" ry="4" {...F} />
    <ellipse cx="34" cy="32" rx="5" ry="4" {...F} />
    <ellipse cx="24" cy="38" rx="5" ry="4" {...F} />
    <ellipse cx="14" cy="32" rx="5" ry="4" /><ellipse cx="34" cy="32" rx="5" ry="4" /><ellipse cx="24" cy="38" rx="5" ry="4" />
  </>),

  /* ── 스카디 ── */
  ska_frostVolley: (<>
    <circle cx="24" cy="30" r="12" {...F} />
    <circle cx="24" cy="30" r="12" {...DASH} />
    <path d="M14 4l4 14M24 2v16M34 4l-4 14" />
    <path d="M24 24v12M18 27l12 6M30 27l-12 6" />
  </>),
  ska_chase: (<>
    <path d="M6 30l14-8-4 10 20-14-6 14 12-6" />
    <path d="M30 10l10 0-2 10" />
    <path d="M6 40h30" {...DASH} />
  </>),
  ska_shardStorm: (<>
    <path d="M4 34L44 14" {...DASH} />
    <path d="M10 26l6-2-2 6ZM22 22l7-3-2 7ZM34 15l8-3-3 8Z" {...F} />
    <path d="M10 26l6-2-2 6ZM22 22l7-3-2 7ZM34 15l8-3-3 8Z" />
  </>),
  ska_deputyVolley: (<>
    <circle cx="24" cy="30" r="12" {...F} />
    <path d="M14 4l4 14M24 2v16M34 4l-4 14" />
  </>),

  /* ── 오르 ── */
  orr_stasis: (<>
    <circle cx="24" cy="24" r="17" {...F} />
    <circle cx="24" cy="24" r="17" {...DASH} />
    <circle cx="24" cy="24" r="9" />
    <path d="M24 18v6l4 3" />
    <path d="M6 10l4 3M42 10l-4 3M6 38l4-3M42 38l-4-3" />
  </>),
  orr_split: (<>
    <path d="M24 4l7 12-7 12-7-12Z" {...F} />
    <path d="M24 4l7 12-7 12-7-12Z" />
    <path d="M12 26l5 9-5 9-5-9Z" /><path d="M36 26l5 9-5 9-5-9Z" />
    <path d="M20 28l-4 4M28 28l4 4" {...DASH} />
  </>),
  orr_haste: (<>
    <circle cx="20" cy="26" r="14" {...F} />
    <circle cx="20" cy="26" r="14" />
    <path d="M20 17v9l6 4" />
    <path d="M36 10l6 6-6 6M30 6l5 5" />
  </>),

  /* ── 아르케 ── */
  arc_acidRain: (<>
    <path d="M9 22a8 8 0 0 1 8-10 10 10 0 0 1 18 2 6 6 0 0 1 3 11H11a5 5 0 0 1-2-3Z" {...F} />
    <path d="M9 22a8 8 0 0 1 8-10 10 10 0 0 1 18 2 6 6 0 0 1 3 11H11a5 5 0 0 1-2-3Z" />
    <path d="M14 31l-2 5M22 31l-2 6M30 31l-2 5M38 31l-2 4" />
    <circle cx="11" cy="42" r="2" {...SOLID} /><circle cx="27" cy="42" r="2" {...SOLID} />
  </>),
  arc_broodBurst: (<>
    <path d="M4 36h10l3-4 4 6 4-5 4 4 4-3h11" />
    <ellipse cx="24" cy="22" rx="5" ry="7" {...F} />
    <ellipse cx="24" cy="22" rx="5" ry="7" />
    <path d="M19 18l-5-3M19 24l-6 1M29 18l5-3M29 24l6 1M22 15l-2-5M26 15l2-5" />
    <circle cx="11" cy="12" r="2.4" {...F} /><circle cx="38" cy="10" r="2.4" {...F} />
  </>),
  arc_hiveMind: (<>
    <circle cx="24" cy="24" r="6" {...F} />
    <circle cx="24" cy="24" r="6" />
    <circle cx="9" cy="12" r="3" /><circle cx="39" cy="12" r="3" /><circle cx="9" cy="36" r="3" /><circle cx="39" cy="36" r="3" />
    <path d="M12 14l7 6M36 14l-7 6M12 34l7-6M36 34l-7-6M12 12h24M12 36h24" {...DASH} />
  </>),

  /* ── 셀린 ── */
  sel_sporeCloud: (<>
    <path d="M10 30a7 7 0 0 1 2-13 9 9 0 0 1 17-3 8 8 0 0 1 10 8 6 6 0 0 1-1 12H12a5 5 0 0 1-2-4Z" {...F} />
    <path d="M10 30a7 7 0 0 1 2-13 9 9 0 0 1 17-3 8 8 0 0 1 10 8 6 6 0 0 1-1 12H12a5 5 0 0 1-2-4Z" />
    {[[14, 40], [22, 44], [30, 40], [38, 44], [18, 24], [28, 22]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.8" {...SOLID} />)}
  </>),
  sel_swarm: (<>
    <path d="M4 38h12l4-4 4 5 4-4 4 3h12" />
    <path d="M12 36c-2-6 0-12 4-16s3-8 0-10" />
    <path d="M24 36c0-8 2-14 6-18s2-9-1-12" />
    <path d="M36 36c1-5 0-9-3-12" />
    <circle cx="16" cy="10" r="3" {...F} /><circle cx="29" cy="6" r="3" {...F} /><circle cx="33" cy="24" r="3" {...F} />
    <path d="M14 7l-3-3M18 7l2-3M27 3l-2-2M31 3l2-2" />
  </>),
  sel_frenzy: (<>
    <path d="M8 6c10 8 14 20 12 36" />
    <path d="M18 4c10 8 14 22 11 38" />
    <path d="M29 6c8 7 12 18 10 30" />
    <path d="M8 6c6 10 8 20 6 30l6 6c2-14-2-26-12-36Z" {...F} />
    <path d="M40 40l4 4M36 44l2 2" />
  </>),

  /* ── 베일 ── */
  vel_fold: (<>
    <path d="M6 8h18v32H6Z" {...F} />
    <path d="M6 8h18v32H6ZM24 8l16 6v28l-16-2" />
    <path d="M24 8v32" {...DASH} />
    <path d="M32 24h-4M30 20l-3 4 3 4" />
    <path d="M10 14l10 20M20 14 10 34" />
  </>),
  vel_shroud: (<>
    <path d="M6 40a18 18 0 0 1 36 0Z" {...F} />
    <path d="M6 40a18 18 0 0 1 36 0ZM2 44h44" />
    <path d="M2 40a22 22 0 0 1 44 0" {...DASH} />
    <path d="M18 40v-6l6-4 6 4v6" />
    <path d="M24 22v-4M15 26l-2-3M33 26l2-3" />
  </>),
  vel_rift: (<>
    <path d="M6 42 14 32l-2-6 8-6-1-6 9-6-1-4 11-2-6 8 2 5-8 6 1 6-8 6 1 5Z" {...F} />
    <path d="M6 42 14 32l-2-6 8-6-1-6 9-6-1-4 11-2" />
    <path d="M6 42l12-5-1-5 8-6-1-6 8-6-2-5 9-7" />
    <path d="M40 22l4 2M34 34l4 4M8 12l4 3" />
  </>),

  /* ── 브란 (4.28) ── */
  brn_stomp: (<>
    <path d="M16 4h16v14l-4 6H20l-4-6Z" {...F} />
    <path d="M16 4h16v14l-4 6H20l-4-6ZM16 12h16" />
    <path d="M4 42h40" />
    <path d="M8 36l-4-4M40 36l4-4M14 32l-3-6M34 32l3-6M24 30v6" />
  </>),
  brn_furnace: (<>
    <path d="M4 18h10v12H4Z" {...F} /><path d="M4 18h10v12H4Z" />
    <path d="M14 20c8-2 14 2 22-2 4-2 6 0 8 2M14 28c8 2 14-2 22 2 4 2 6 0 8-2" />
    <path d="M18 24h24" {...DASH} />
  </>),
  brn_overdrive: (<>
    <circle cx="24" cy="24" r="11" {...F} />
    <path d="M24 6v6M24 36v6M6 24h6M36 24h6M11 11l4 4M33 33l4 4M37 11l-4 4M15 33l-4 4" />
    <circle cx="24" cy="24" r="11" />
    <path d="M26 16l-6 9h6l-4 8" />
  </>),

  /* ── 레녹스 (4.43) ── */
  lnx_dive: (<>
    <path d="M30 4 18 22h8l-6 14" />
    <path d="M14 30 24 40l10-10" {...F} /><path d="M14 30 24 40l10-10" />
    <path d="M4 44h40M8 38l-3-3M40 38l3-3" />
  </>),
  lnx_unibeam: (<>
    <circle cx="12" cy="24" r="8" {...F} /><circle cx="12" cy="24" r="8" /><circle cx="12" cy="24" r="3" />
    <path d="M20 20h24M20 28h24" /><path d="M20 24h24" {...DASH} />
  </>),
  lnx_swarm: (<>
    <path d="M6 40 18 28M12 44l12-12M4 32l10-10" />
    <path d="M18 28l4-8 8-2-2 8ZM24 32l8-4 8 2-6 4ZM14 22l2-8 6-4 0 8Z" {...F} />
    <path d="M36 8l2 3M42 14l-3 1M30 6l-1 3" />
  </>),

  /* ── 벨로 (4.47) ── */
  vlo_leap: (<>
    <path d="M24 4v26" /><path d="M20 30h8M24 30v6" />
    <path d="M21 8l3-4 3 4v20h-6Z" {...F} />
    <path d="M4 44h40M10 40l-4-4M38 40l4-4M18 42l-2-4M30 42l2-4" />
  </>),
  vlo_spin: (<>
    <path d="M24 8a16 16 0 0 1 16 16" /><path d="M24 40A16 16 0 0 1 8 24" />
    <path d="M40 24l-4-3M40 24l3-4M8 24l4 3M8 24l-3 4" />
    <path d="M14 34 34 14" /><path d="M30 12l6 6-3 3-6-6Z" {...F} />
  </>),
  vlo_wave: (<>
    <path d="M8 8v32" /><path d="M5 30h6" />
    <path d="M18 8c12 4 12 28 0 32c6-8 6-24 0-32Z" {...F} /><path d="M18 8c12 4 12 28 0 32" />
    <path d="M32 14c6 4 6 16 0 20M40 18c3 2 3 10 0 12" />
  </>),

  /* ── 카론 (4.56) ── */
  cha_toll: (<>
    <path d="M16 10h16l4 22H12Z" {...F} /><path d="M16 10h16l4 22H12Z" />
    <path d="M24 4v6M8 32h32" /><circle cx="24" cy="38" r="3" />
    <path d="M4 20c-2 4-2 8 0 12M44 20c2 4 2 8 0 12" />
  </>),
  cha_chains: (<>
    <ellipse cx="12" cy="14" rx="5" ry="3" transform="rotate(45 12 14)" /><ellipse cx="20" cy="22" rx="5" ry="3" transform="rotate(-45 20 22)" />
    <ellipse cx="28" cy="30" rx="5" ry="3" transform="rotate(45 28 30)" />
    <path d="M32 34l8 8M36 44l6-6" />
    <path d="M30 8a6 6 0 0 1 10 6" {...DASH} />
  </>),
  cha_ashfall: (<>
    <path d="M8 16c0-6 8-8 12-4 2-4 12-4 14 2 6 0 8 8 2 10H10c-4 0-4-6-2-8Z" {...F} />
    <path d="M8 16c0-6 8-8 12-4 2-4 12-4 14 2 6 0 8 8 2 10H10c-4 0-4-6-2-8Z" />
    <path d="M14 30l-2 4M24 30l-2 6M34 30l-2 4M18 40l-1 3M30 40l-1 3" />
  </>),

  /* ── 이온 (4.55) ── */
  ion_slash: (<>
    <path d="M6 42 42 6" /><path d="M10 44 44 10" {...DASH} />
    <path d="M30 10l8-4-4 8Z" {...F} />
    <path d="M8 30l4 2M16 38l2 4M30 22l4 2" />
  </>),
  ion_mark: (<>
    <path d="M24 6 40 24 24 42 8 24Z" /><path d="M24 14 32 24 24 34 16 24Z" {...F} />
    <path d="M4 24h4M40 24h4M24 2v4M24 42v4" />
  </>),
  ion_rain: (<>
    <path d="M12 6l3 8-3 2-2-8ZM24 4l3 9-3 2-3-9ZM36 6l2 8-3 2-2-8Z" {...F} />
    <path d="M10 22l2 6M22 22l2 6M34 22l2 6M16 32l2 6M28 32l2 6" />
    <path d="M4 44h40" />
  </>),

  /* ── 케일 (4.70) ── */
  hlv_throw: (<>
    <path d="M6 42 36 12" /><path d="M36 12l6-6-2 9-4-3Z" {...F} />
    <path d="M14 40l-6 2 2-6M20 30l-8 2M28 22l-8 2" {...DASH} />
  </>),
  hlv_sweep: (<>
    <path d="M8 34a18 18 0 0 1 32 0" /><path d="M12 30a14 14 0 0 1 24 0" {...DASH} />
    <path d="M24 34V8" /><path d="M24 8l-3 6h6Z" {...F} />
    <path d="M10 40l2-3M24 42v-4M38 40l-2-3" />
  </>),
  hlv_hail: (<>
    <path d="M10 6l3 12 3-12ZM22 4l3 14 3-14ZM34 6l3 12 3-12Z" {...F} />
    <path d="M13 24v4M25 24v6M37 24v4" {...DASH} />
    <path d="M4 42h40" /><path d="M10 42l3-5 3 5M22 42l3-6 3 6M34 42l3-5 3 5" />
  </>),

  /* ── 자르칸 (4.77) ── */
  zrk_stomp: (<>
    <path d="M18 6h10v16h6v8H14v-8h4Z" {...F} />
    <path d="M4 38h40" /><path d="M8 44l4-6M40 44l-4-6M24 44v-6" />
    <path d="M6 34a18 6 0 0 1 36 0" {...DASH} />
  </>),
  zrk_palm: (<>
    <path d="M6 16h8v16H6Z" {...F} /><path d="M14 18h6M14 24h6M14 30h6" />
    <path d="M24 12a14 14 0 0 1 0 24M30 8a20 20 0 0 1 0 32" />
    <path d="M36 6a26 26 0 0 1 0 36" {...DASH} />
  </>),
  zrk_boil: (<>
    <path d="M24 40C12 32 6 24 6 17a8 8 0 0 1 18-4 8 8 0 0 1 18 4c0 7-6 15-18 23Z" {...F} />
    <path d="M18 20v-4M24 24v-6M30 20v-4" />
    <path d="M14 6l2 3M24 4v3M34 6l-2 3" {...DASH} />
  </>),
  bu_zrkKnuckle: (<>
    <path d="M10 18h28v16a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6Z" {...F} />
    <path d="M12 18l3-8 4 8M19 18l3-9 4 9M26 18l3-9 4 9M33 18l2-6 3 6" />
    <path d="M14 30h20" {...DASH} />
  </>),

  /* ── 마렌 (4.74) ── */
  mar_jet: (<>
    <path d="M4 30h6l4-4h4" /><path d="M18 22h4v8h-4Z" {...F} />
    <path d="M22 24c8 0 12-4 20-4M22 28c8 0 12 4 20 4" />
    <path d="M24 26h16" {...DASH} />
    <circle cx="42" cy="16" r="2" {...SOLID} /><circle cx="44" cy="36" r="1.6" {...SOLID} />
  </>),
  mar_bubble: (<>
    <circle cx="24" cy="24" r="17" {...F} />
    <circle cx="24" cy="24" r="17" />
    <path d="M14 18a11 11 0 0 1 8-6" />
    <circle cx="35" cy="12" r="3" /><circle cx="40" cy="20" r="1.8" />
  </>),
  mar_wave: (<>
    <path d="M4 34c4-14 14-22 26-20 6 1 8 6 5 9-3 2-7 0-6-3" {...F} />
    <path d="M4 34c4-14 14-22 26-20 6 1 8 6 5 9-3 2-7 0-6-3" />
    <path d="M4 42c4-3 8-3 12 0s8 3 12 0 8-3 12 0" />
  </>),
  bu_marCurrent: (<>
    <path d="M6 16c6-5 12 5 18 0s12-5 18 0M6 26c6-5 12 5 18 0s12-5 18 0M6 36c6-5 12 5 18 0s12-5 18 0" />
    <path d="M36 8l6 8-8 2" {...F} />
  </>),

  /* ── 이그나 ── */
  ign_breath: (<>
    <path d="M4 22h8l3-3h3v10h-3l-3-3H4Z" {...F} />
    <path d="M18 24c6-6 12-8 18-6-3 2-3 4 0 6 4 2 7 0 8-3 0 8-6 13-14 12-5 0-9-4-12-9Z" {...F} />
    <path d="M18 24c6-6 12-8 18-6-3 2-3 4 0 6 4 2 7 0 8-3 0 8-6 13-14 12-5 0-9-4-12-9Z" />
  </>),
  ign_oil: (<>
    <path d="M6 36c0-5 8-8 18-8s18 3 18 8-8 7-18 7S6 41 6 36Z" {...F} />
    <path d="M6 36c0-5 8-8 18-8s18 3 18 8-8 7-18 7S6 41 6 36Z" />
    <path d="M24 6c-4 6-6 9-6 12a6 6 0 0 0 12 0c0-3-2-6-6-12Z" {...SOLID} />
    <path d="M14 36h20" {...DASH} />
  </>),
  ign_overheat: (<>
    <path d="M24 42c-8 0-13-6-13-13 0-6 4-9 6-14 1 4 3 6 5 6-1-6 2-12 8-15-1 6 7 10 7 19 0 10-5 17-13 17Z" {...F} />
    <path d="M24 42c-8 0-13-6-13-13 0-6 4-9 6-14 1 4 3 6 5 6-1-6 2-12 8-15-1 6 7 10 7 19 0 10-5 17-13 17Z" />
    <path d="M18 34l6-8 6 8" /><path d="M24 26v12" />
  </>),
  bu_ignFuel: (<>
    <path d="M14 12h20v6H14Z" {...F} /><path d="M12 18h24v24H12Z" />
    <path d="M24 24c-3 4-5 6-5 9a5 5 0 0 0 10 0c0-3-2-5-5-9Z" {...SOLID} />
  </>),

  /* ── 그리트 ── */
  grt_junkBarrage: (<>
    <path d="M10 20l6-3 5 3-1 6-6 2-5-3Z" {...F} />
    <path d="M10 20l6-3 5 3-1 6-6 2-5-3Z" />
    <path d="M27 10l7-2 4 5-3 6-7-1Z" {...F} />
    <path d="M27 10l7-2 4 5-3 6-7-1Z" />
    <path d="M24 32h7l2 5-4 4-6-2Z" {...F} />
    <path d="M24 32h7l2 5-4 4-6-2Z" />
    <path d="M4 10l5 5M18 4l5 4M14 28l6 5M36 22l4 5" />
  </>),
  grt_fieldWeld: (<>
    <path d="M8 40 26 22" strokeWidth="5" />
    <path d="M26 22a8 8 0 1 1 9 9l-4-1-2-4 4-4-3-3-4 4-4-2Z" {...F} />
    <path d="M26 22a8 8 0 1 1 9 9l-4-1-2-4 4-4-3-3-4 4-4-2Z" />
    <path d="M12 12v6M9 15h6M10.5 13.5l3 3M13.5 13.5l-3 3" />
    <path d="M38 38l2 2M34 42l1 2M42 34l2 1" />
  </>),
  grt_scrapStorm: (<>
    <path d="M6 10h34M10 18h26M14 26h18M18 34h10M22 42h4" />
    <path d="M40 10c3 0 4 4 0 4M36 18c3 0 4 4 0 4" />
    <circle cx="9" cy="32" r="4" {...F} /><circle cx="9" cy="32" r="4" /><circle cx="9" cy="32" r="1.4" {...SOLID} />
    <path d="M36 30l4 2v4l-4 2-4-2v-4Z" {...F} /><path d="M36 30l4 2v4l-4 2-4-2v-4Z" />
  </>),

  /* ── 헬리아 ── */
  hel_flare: (<>
    <circle cx="24" cy="10" r="6" {...F} />
    <circle cx="24" cy="10" r="6" />
    <path d="M12 10H8M40 10h-4M15 3l-3-2M33 3l3-2" />
    <path d="M21 16h6l3 24H18Z" {...F} />
    <path d="M21 16 18 40M27 16l3 24" />
    <path d="M6 44h36M12 40l-4-4M36 40l4-4" />
  </>),
  hel_dawn: (<>
    <path d="M10 34a14 14 0 0 1 28 0Z" {...F} />
    <path d="M10 34a14 14 0 0 1 28 0ZM4 34h40" />
    <path d="M24 14V6M11 21l-5-5M37 21l5-5M4 28h-2M46 28h-2" />
    <path d="M8 40c10 6 22 6 32 0" />
  </>),
  hel_focus: (<>
    <path d="M4 8l6 2M4 24h7M4 40l6-2" strokeWidth="4" />
    <path d="M10 10l12 14M11 24h11M10 38l12-14" />
    <path d="M22 21h22v6H22Z" {...F} />
    <path d="M22 21h22M22 27h22" />
    <circle cx="22" cy="24" r="3" {...SOLID} />
  </>),

  /* ── 리엔 ── */
  rie_burst: (<>
    <circle cx="24" cy="24" r="5" {...F} />
    <circle cx="24" cy="24" r="5" />
    <circle cx="24" cy="24" r="11" {...DASH} />
    <path d="M24 2v8M24 38v8M2 24h8M38 24h8M9 9l5 5M34 34l5 5M39 9l-5 5M14 34l-5 5" />
  </>),
  rie_hush: (<>
    <path d="M8 6h32v36H8Z" {...F} />
    <path d="M8 6v36M16 6v36M32 6v36M40 6v36" {...DASH} />
    <path d="M12 24c3-4 5 4 8 0s5 4 8 0 5 4 8 0" />
    <path d="M14 16c3-2 5 2 8 0s5 2 8 0M14 32c3-2 5 2 8 0s5 2 8 0" />
  </>),
  rie_resonance: (<>
    <path d="M18 6v16a6 6 0 0 0 12 0V6" />
    <path d="M18 6v16a6 6 0 0 0 12 0V6h-3v16a3 3 0 0 1-6 0V6Z" {...F} />
    <path d="M24 28v16M20 44h8" />
    <path d="M10 10c-3 4-3 10 0 14M6 6c-5 6-5 16 0 22M38 10c3 4 3 10 0 14M42 6c5 6 5 16 0 22" />
  </>),

  /* ── 부관 스킬 ── */
  v07_supplyDrop: (<>
    <path d="M14 4c0 4 4 7 10 7s10-3 10-7Z" {...F} />
    <path d="M14 4c0 4 4 7 10 7s10-3 10-7ZM16 9l4 13M32 9l-4 13" />
    <path d="M12 22h24v20H12Z" {...F} />
    <path d="M12 22h24v20H12ZM12 29h24M24 22v20" />
    <path d="M18 35l2 2 4-4" />
  </>),
  icl_emergencyRepair: (<>
    <path d="M6 30l12-12 6 6-12 12Z" {...F} />
    <path d="M6 30l12-12 6 6-12 12ZM20 20l12-12a5 5 0 0 1 7 7L27 27" />
    <path d="M36 30v12M30 36h12" strokeWidth="3.4" />
  </>),
  dp_hanaDatalink: (<>
    <circle cx="24" cy="24" r="5" {...F} />
    <circle cx="24" cy="24" r="5" />
    <path d="M24 19V8M24 29v11M19 24H6M29 24h13" />
    <circle cx="24" cy="6" r="2.5" {...SOLID} /><circle cx="24" cy="42" r="2.5" {...SOLID} />
    <circle cx="4" cy="24" r="2.5" {...SOLID} /><circle cx="44" cy="24" r="2.5" {...SOLID} />
    <path d="M10 10a20 20 0 0 1 9-5M38 10a20 20 0 0 0-9-5M10 38a20 20 0 0 0 9 5M38 38a20 20 0 0 1-9 5" />
  </>),
  dp_rookMedevac: (<>
    <path d="M14 14h20v10H14Z" {...F} />
    <path d="M14 14h20v10H14ZM14 14 8 9M34 14l6-5M14 24l-6 5M34 24l6 5" />
    <circle cx="7" cy="8" r="3" /><circle cx="41" cy="8" r="3" /><circle cx="7" cy="30" r="3" /><circle cx="41" cy="30" r="3" />
    <path d="M24 16v6M21 19h6" />
    <path d="M24 30v12M18 36l6 6 6-6" {...DASH} />
  </>),
  dp_vexDemolition: (<>
    <rect x="8" y="22" width="22" height="16" {...F} />
    <rect x="8" y="22" width="22" height="16" />
    <path d="M8 28h22M8 33h22M14 22v16M24 22v16" />
    <path d="M30 22c4-4 6-8 6-12" />
    <path d="M36 4v4M32 6l2 3M40 6l-2 3M42 11h-3" />
  </>),
};

/** 부관용 약한 판은 같은 그림을 쓴다 */
const ALIAS: Record<string, string> = {
  ves_deputySpore: 'ves_sporeBurst', mta_deputyBrace: 'mech_marta', lin_deputyWard: 'lin_iceWard',
  lgn_deputyGuardWall: 'lgn_guardWall', srp_deputyStrafe: 'srp_strafingRun', mrg_deputyTurret: 'mrg_dropTurrets',
  ms_deputyBoulder: 'ms_boulder', cx_deputyNote: 'cx_note', ed_deputyUnderline: 'ed_underline', an_deputyShout: 'an_shout', yr_deputyCoolant: 'yr_coolant', vc_deputyRelief: 'vc_relief', pl_deputyShoal: 'pl_shoal', dr_deputyFurrow: 'dr_furrow', sel_deputySpore: 'sel_sporeCloud', vel_deputyFold: 'vel_fold', grt_deputyBarrage: 'grt_junkBarrage', brn_deputyStomp: 'brn_stomp', lnx_deputyStrike: 'lnx_dive', vlo_deputyWave: 'vlo_wave', ion_deputySlash: 'ion_slash', cha_deputyToll: 'cha_toll', hlv_deputyThrow: 'hlv_throw', mar_deputyJet: 'mar_jet', ign_deputyBreath: 'ign_breath', zrk_deputyStomp: 'zrk_stomp', odr_deputyQuake: 'odr_quake', ksh_deputyLure: 'ksh_lure', urs_deputyCoil: 'urs_coil', exm_deputyVerdict: 'exm_verdict',
  sg_deputyTimber: 'sg_timber', mu_deputyToss: 'mu_toss', ky_deputyShot: 'mech_kaya', tm_deputyHarpoons: 'tm_harpoons', ir_deputyBolt: 'ir_bolt', rh_deputyJavelin: 'rh_javelin', nb_deputyPod: 'nb_pod', iv_deputyKettle: 'iv_kettle', wa_deputySpring: 'wa_spring', hg_deputyOrder: 'hg_order', nd_deputyPress: 'nd_press', md_deputyFlare: 'md_flare', lt_deputyWhisper: 'lt_whisper', vn_deputyBombs: 'vn_bombs', rl_deputyFall: 'rl_fall', rk_deputyDice: 'rk_dice', ast_deputySalvo: 'ast_salvo', hel_deputyFlare: 'hel_flare', rie_deputyBurst: 'rie_burst', arc_deputyBrood: 'arc_broodBurst', orr_deputyStasis: 'orr_stasis', nox_deputyFlare: 'nox_flare', ech_deputyWail: 'ech_wail', mag_deputyField: 'mag_field', oy_deputyToll: 'oy_toll', tr_deputyTremor: 'tr_tremor', au_deputyShift: 'au_shift', mr_deputyDizzy: 'mr_dizzy', ev_deputyGrenade: 'ev_sporeGrenade', sl_deputyWeb: 'sl_webThrow', lc_deputyCoal: 'lc_coal', cn_deputyEvidence: 'cn_evidence', tn_deputyRest: 'tn_rest', fx_deputyHammer: 'fx_hammer', jn_deputyRefuge: 'jn_refuge', gd_deputyRoll: 'mech_grida', kt_deputyShed: 'mech_kecht', cc_deputyMirror: 'mech_cecilia', ru_deputySeed: 'mech_ruen', vk_deputyAnalyze: 'vk_analyze',
  // 아레나 영웅의 고유 패시브: 본편에 뜻이 같은 그림이 있으면 이어 쓴다 (없는 것은 pas_<영웅>.webp 로 새로 그린다)
  pas_aurea: 'mech_aurea', pas_canon: 'mech_canon', pas_tonica: 'mech_tonica', pas_fornax: 'mech_fornax', pas_selin: 'mech_selin', pas_kshir: 'ksh_bloodScent', pas_rien: 'rie_resonance', pas_oyeon: 'oy_mourning', pas_helia: 'hel_dawn', pas_linnea: 'lin_iceWard', pas_cecilia: 'bu_ccSilver', pas_arche: 'bu_thickCreep', pas_vespa: 'bu_parasiteVigor', pas_loco: 'bu_lcBoiler', pas_ironclad: 'bu_siegeWarhead', pas_ruen: 'bu_ruBark', pas_igna: 'bu_knightForge', pas_silla: 'bu_slSilk', pas_grit: 'rs2_salvage', pas_morgan: 'bu_rapidAssembly', pas_logan: 'bu_citadelPlating', pas_lennox: 'bu_suitReactor',
};
const artOf = (id: string) => ICONS[id] ?? ICONS[ALIAS[id] ?? ''];

/** 4.32: Canva 로 그린 스킬·업그레이드 그림 (src/assets/icons/<id>.webp, 128px). 있으면 선 그림 대신 쓴다 */
const PAINTED = import.meta.glob('../assets/icons/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const paintedIcon = (id: string): string | undefined =>
  PAINTED[`../assets/icons/${id}.webp`] ?? (ALIAS[id] ? PAINTED[`../assets/icons/${ALIAS[id]}.webp`] : undefined);

/** 실제로 쓰이는 그림 파일의 이름 (확장자 없이). 그림을 파일째 옮기는 위키가 쓴다 */
export const paintedName = (id: string): string | undefined => [id, ALIAS[id] ?? ''].find((n) => `../assets/icons/${n}.webp` in PAINTED);

export const hasSkillIcon = (id: string) => !!artOf(id) || !!paintedIcon(id);

/** muted: 아직 못 쓰는 스킬 — 그림을 흐리고 회색으로 */
export function SkillIcon({ id, glyph, size = 30, muted }: { id: string; glyph?: string; size?: number; muted?: boolean }) {
  const url = paintedIcon(id);
  if (url) {
    return (
      <img src={url} alt="" aria-hidden width={size} height={size} draggable={false} className="painted-icon"
        style={{ display: 'block', flex: 'none', width: size, height: size, borderRadius: Math.round(size * 0.18), objectFit: 'cover',
          filter: muted ? 'grayscale(0.85) brightness(0.6)' : undefined, transition: 'filter 0.2s' }} />
    );
  }
  const art = artOf(id);
  if (!art) return <span style={{ fontSize: size * 0.75, lineHeight: 1 }} aria-hidden>{glyph}</span>;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden fill="none" stroke="currentColor"
      strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', flex: 'none' }}>
      {art}
    </svg>
  );
}
