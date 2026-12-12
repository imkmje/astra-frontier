/**
 * 4.48 궁극기 버튼 + 쓰는 순간의 초상화 연출.
 * - 버튼: 고유 장치 버튼 위. 게이지가 차는 동안은 조용하고, 가득 차면 금빛으로 빛난다.
 * - 연출: 누르는 순간(또는 AI 아군이 쓸 때) 화면이 잠깐 어두워지고 사령관 초상이 띠를 타고 가로지른다.
 */
import { useEffect, useState, type CSSProperties } from 'react';
import { commanderById } from '../data/registry';
import { HoldButton } from './HoldButton';
import { Portrait, WIDE } from './Portrait';
import { ULT_UNLOCK, canUlt, ultDefOf } from '../engine/ultimate';
import type { BattleState, MechanicOwner } from '../engine/types';

interface Props {
  state: BattleState;
  aiming: boolean;
  /** 조준 없이 바로 쓰는 궁극기(전역·사령관 자리)는 true 를 돌려준다 */
  onUse: () => void;
  onInfo: () => void;
  onToast: (msg: string) => void;
}

export function UltButton({ state: s, aiming, onUse, onInfo, onToast }: Props) {
  const st = s.ult?.player;
  const ult = ultDefOf(s, 'player');
  if (!st || !ult) return null;
  const ready = st.charge >= 1;
  const onTap = () => {
    const r = canUlt(s, 'player');
    if (!r.ok) {
      onToast(r.reason === 'charge' ? `궁극기 충전 ${Math.floor(st.charge * 100)}%. 시간이 지나거나 적을 잡으면 찹니다`
        : r.reason === 'hero' ? '사령관이 다시 출격해야 쓸 수 있습니다' : '지금은 쓸 수 없습니다');
      return;
    }
    onUse();
  };
  return (
    <HoldButton className={`cbtn cut${ready && !aiming ? ' ult-ready' : ''}`} ariaPressed={aiming} onTap={onTap} onHold={onInfo} keyId="ultimate"
      ariaLabel={`궁극기 ${ult.name}: ${ready ? '준비됨' : `충전 ${Math.floor(st.charge * 100)}%`}. 길게 누르면 설명`}
      style={{ ...S.btn, opacity: ready ? 1 : 0.8 }} state={aiming ? 'aim' : undefined}>
      <span style={{ fontSize: 11, fontWeight: 700, color: ready ? '#ffe7a8' : 'var(--ink-dim)', whiteSpace: 'nowrap' }}>궁극기</span>
      <span style={{ fontSize: 15, fontWeight: 800, color: ready ? '#ffd36b' : 'var(--ink)', whiteSpace: 'nowrap' }}>{ult.name}</span>
      <span className="tnum" style={{ fontSize: 12, color: 'var(--ink-dim)', whiteSpace: 'nowrap' }}>{ready ? '준비 완료' : `${Math.floor(st.charge * 100)}%`}</span>
      <span style={{ ...S.bar, width: `${st.charge * 100}%`, background: ready ? '#ffd36b' : 'rgba(255,211,107,0.55)' }} />
    </HoldButton>
  );
}

/** 길게 눌러 여는 설명 카드 (고유 장치 카드와 같은 모양) */
export function ultInfo(s: BattleState): { kind: 'mechanic'; title: string; body: string; how: string } | null {
  const ult = ultDefOf(s, 'player');
  const c = commanderById.get(s.loadout.mainCommanderId);
  if (!ult) return null;
  const how = ult.atHero ? '게이지가 가득 차면 누르는 즉시 사령관 자리에서 (조준 없음)'
    : ult.targeting.type === 'global' ? '게이지가 가득 차면 누르는 즉시 (조준 없음)'
    : '게이지가 가득 차면 버튼을 누른 뒤 지도에서 쓸 곳을 고르기';
  return {
    kind: 'mechanic', title: `${c?.name ?? ''}의 궁극기 · ${ult.name}`,
    body: `${ult.description} 게이지는 시간이 지나면 조금씩, 적을 잡을 때마다 더 찹니다. 보스에게는 피해가 절반만 들어갑니다. (${ULT_UNLOCK}레벨에 열림)`,
    how,
  };
}

/** 궁극기를 쓴 순간 화면을 가로지르는 초상 띠. 상태의 lastAt 이 바뀌면 한 번 */
/** 화면 갱신 중에 이 부품이 다시 만들어져도 연출이 끊기지 않도록, 본 것과 띄울 것을 바깥에 둔다 */
const cutSeen: Record<string, number | undefined> = {};
let cutShow: { who: MechanicOwner; id: string; name: string; key: number; until: number } | null = null;
let cutBattle: BattleState | null = null;
const CUT_MS = 1500;

export function UltCutIn({ state: s }: { state: BattleState }) {
  const [, force] = useState(0);
  if (cutBattle !== s) {
    // 새 전투: 이전 전투의 기록은 버리고, 이미 쓴 것은 본 것으로 친다
    cutBattle = s; cutShow = null;
    cutSeen.player = s.ult?.player?.lastAt; cutSeen.allyAI = s.ult?.allyAI?.lastAt;
  }
  const now = performance.now();
  for (const who of ['player', 'allyAI'] as const) {
    const st = s.ult?.[who];
    if (st?.lastAt !== undefined && st.lastAt !== cutSeen[who]) {
      cutSeen[who] = st.lastAt;
      cutShow = { who, id: st.commanderId, name: commanderById.get(st.commanderId)?.ultimate?.name ?? '', key: st.lastAt, until: Infinity };
    }
  }
  if (cutShow && now >= cutShow.until) cutShow = null;
  const show = cutShow;
  // 궁극기 효과를 처음 그릴 때 화면이 잠깐 멈출 수 있으므로, 1.5초는 연출이 실제로 화면에 나온 뒤부터 센다
  useEffect(() => {
    if (!show || show.until !== Infinity) return;
    const id = requestAnimationFrame(() => { if (cutShow === show) show.until = performance.now() + CUT_MS; });
    return () => cancelAnimationFrame(id);
  }, [show]);
  // 전투 화면 전체가 자주 다시 그려지지 않으므로, 이 부품이 스스로 0.1초마다 살핀다
  useEffect(() => {
    const t = setInterval(() => force((n) => n + 1), 100);
    return () => clearInterval(t);
  }, []);
  if (!show) return null;
  const c = commanderById.get(show.id);
  const color = c?.ultimate?.fx?.color ?? '#ffd36b';
  return (
    <div key={show.key} className="ult-cut" aria-live="polite" style={S.cut}>
      <div className={`ult-band${WIDE.has(show.id) ? ' wide' : ''}`} style={{ ...S.band, ['--ult' as string]: color }}>
        {WIDE.has(show.id)
          ? <img className="ult-wide" src={`./portraits/wide/${show.id}.webp`} alt="" draggable={false} />
          : <div style={S.face}><Portrait id={show.id} size={150} color={color} /></div>}
        <div style={{ display: 'grid', gap: 2, position: 'relative' }}>
          <span style={{ fontSize: 15, color: 'rgba(255,255,255,0.75)', fontWeight: 600 }}>{show.who === 'allyAI' ? `동료 ${c?.name ?? ''}` : c?.name}</span>
          <span style={{ fontSize: 'clamp(30px, 4.2vw, 46px)', fontWeight: 900, color, letterSpacing: '0.02em', textShadow: '0 2px 18px rgba(0,0,0,0.6)' }}>{show.name}</span>
        </div>
      </div>
    </div>
  );
}

const S = {
  btn: {
    flex: 'none', pointerEvents: 'auto', position: 'relative', overflow: 'hidden', display: 'grid', alignContent: 'center', justifyItems: 'center',
    gap: 1, minHeight: 64, minWidth: 'clamp(96px, 10vw, 124px)', padding: '0 10px',
  },
  bar: { position: 'absolute', left: 0, bottom: 0, height: 4 },
  cut: { position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 40, display: 'grid', alignItems: 'center' },
  band: { display: 'flex', alignItems: 'center', gap: 22, padding: '14px 8vw', height: 178 },
  face: { borderRadius: 12, overflow: 'hidden', boxShadow: '0 0 0 2px var(--ult), 0 10px 30px rgba(0,0,0,0.6)' },
} satisfies Record<string, CSSProperties>;
