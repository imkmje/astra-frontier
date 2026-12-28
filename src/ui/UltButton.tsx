/**
 * 4.48 궁극기 버튼 + 쓰는 순간의 초상화 연출.
 * - 버튼: 고유 장치 버튼 위. 게이지가 차는 동안은 조용하고, 가득 차면 금빛으로 빛난다.
 * - 연출: 누르는 순간(또는 AI 아군이 쓸 때) 화면이 잠깐 어두워지고 사령관 초상이 띠를 타고 가로지른다.
 */
import { isDamageUlt, ultPowerNote } from '../engine/ultPower';
import { useEffect, useState, type CSSProperties } from 'react';
import { commanderById } from '../data/registry';
import { HoldButton } from './HoldButton';
import { paintedIcon } from './SkillIcon';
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
        : r.reason === 'hero' ? '사령관이 다시 출격해야 쓸 수 있습니다'
        : r.why ? r.why : r.reason === 'empty' ? '주변에 적이 없습니다. 적 가까이 가서 쓰세요 (게이지는 그대로입니다)' : '지금은 쓸 수 없습니다');
      return;
    }
    onUse();
  };
  // 4.58: 오른쪽 아래 구석(오른손 엄지 자리)의 둥근 버튼. 테두리 고리가 충전만큼 찬다
  const R = 46, C = 2 * Math.PI * R;
  const art = paintedIcon(`ult_${st.commanderId}`);
  // 5.141 이름이 두 줄이면 아래 글자가 테두리에 닿으므로 그림을 줄여 자리를 만든다
  const long = ult.name.replace(/\s/g, '').length >= 7;
  return (
    <HoldButton className={`cbtn ult-orb${ready && !aiming ? ' ult-ready' : ''}`} ariaPressed={aiming} onTap={onTap} onHold={onInfo} keyId="ultimate" keyHintStyle={{ top: 9, left: '50%', transform: 'translateX(-50%)' }}
      ariaLabel={`궁극기 ${ult.name}: ${ready ? '준비됨' : `충전 ${Math.floor(st.charge * 100)}%`}. 길게 누르면 설명`}
      style={{ ...S.btn, opacity: ready ? 1 : 0.9 }} state={aiming ? 'aim' : undefined}>
      <svg viewBox="-50 -50 100 100" aria-hidden style={S.ring}>
        <circle r={R} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="5" />
        <circle r={R} fill="none" stroke={ready ? '#ffd36b' : 'rgba(255,211,107,0.7)'} strokeWidth="5" strokeLinecap="round"
          strokeDasharray={`${C * Math.min(1, st.charge)} ${C}`} transform="rotate(-90)" />
      </svg>
      {art
        // 5.0.1: 그림이 있으면 「궁극기」 글자 자리에 그림. 차는 동안은 흐리게
        ? <img src={art} alt="" aria-hidden draggable={false} style={{ ...S.art, ...(long ? { width: 26, height: 26, marginBottom: 0 } : null), filter: ready ? undefined : 'grayscale(0.7) brightness(0.6)' }} />
        : <span style={{ fontSize: 12, fontWeight: 700, color: ready ? '#ffe7a8' : 'var(--ink-dim)', position: 'relative' }}>궁극기</span>}
      <span style={{ fontSize: 12, fontWeight: 800, lineHeight: 1.1, color: ready ? '#ffd36b' : 'var(--ink)', position: 'relative', textAlign: 'center', wordBreak: 'keep-all', textWrap: 'balance', maxWidth: '72%' }}>{ult.name}</span>
      <span className="tnum" style={{ fontSize: 12, color: ready ? '#ffe7a8' : 'var(--ink-dim)', position: 'relative' }}>{ready ? '준비 완료' : `${Math.floor(st.charge * 100)}%`}</span>
    </HoldButton>
  );
}

/** 길게 눌러 여는 설명 카드 (고유 장치 카드와 같은 모양) */
export function ultInfo(s: BattleState): { kind: 'mechanic'; title: string; body: string; how: string; art?: string } | null {
  const ult = ultDefOf(s, 'player');
  const c = commanderById.get(s.loadout.mainCommanderId);
  if (!ult) return null;
  const how = ult.atHero ? '게이지가 가득 차면 누르세요. 조준 없이 사령관이 서 있는 자리에서 바로 씁니다.'
    : ult.targeting.type === 'global' ? '게이지가 가득 차면 누르세요. 조준 없이 바로 씁니다.'
    : '게이지가 가득 차면 버튼을 누른 뒤 지도에서 쓸 곳을 고르세요.';
  return {
    kind: 'mechanic', title: `${c?.name ?? ''}의 궁극기 · ${ult.name}`,
    // 5.159 소환·강화형의 배율은 아래 수치 칸에 바로 나오므로 글로 다시 적지 않는다
    body: `${ult.description}${isDamageUlt(ult) ? ` ${ultPowerNote(ult, s.ult?.player?.level ?? ULT_UNLOCK)}` : ''} 게이지는 시간이 지나면 조금씩, 적을 잡을 때마다 더 찹니다.`,
    how, art: paintedIcon(`ult_${s.loadout.mainCommanderId}`),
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
      {show.who === 'player' && <div className="ult-vig" style={{ ['--ult' as string]: color }} />}
      <div className={`ult-band${WIDE.has(show.id) ? ' wide' : ''}`} style={{ ...S.band, ['--ult' as string]: color }}>
        {WIDE.has(show.id)
          ? <img className="ult-wide" src={`./portraits/wide/${show.id}.webp`} alt="" draggable={false} />
          : <div style={S.face}><Portrait id={show.id} size={92} color={color} /></div>}
        <div style={{ display: 'grid', gap: 2, position: 'relative' }}>
          <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.75)', fontWeight: 600 }}>{show.who === 'allyAI' ? `동료 ${c?.name ?? ''}` : c?.name}</span>
          <span style={{ fontSize: 'clamp(22px, 2.8vw, 32px)', fontWeight: 900, color, letterSpacing: '0.02em', textShadow: '0 2px 18px rgba(0,0,0,0.6)' }}>{show.name}</span>
        </div>
      </div>
    </div>
  );
}

const S = {
  btn: {
    flex: 'none', pointerEvents: 'auto', position: 'relative', display: 'grid', alignContent: 'center', justifyItems: 'center',
    gap: 0, width: 100, height: 100, minWidth: 0, padding: 0, borderRadius: '50%',
  },
  art: { width: 36, height: 36, borderRadius: '50%', objectFit: 'cover', position: 'relative', marginBottom: 2, transition: 'filter 0.2s' },
  ring: { position: 'absolute', inset: 3, width: 'calc(100% - 6px)', height: 'calc(100% - 6px)', pointerEvents: 'none' },
  // 4.68 화면 가운데를 가리지 않게: 위쪽 띠로 작게, 화면 폭의 6할만
  cut: { position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 40, display: 'grid', alignItems: 'start', paddingTop: 'clamp(70px, 11vh, 110px)' },
  band: { display: 'flex', alignItems: 'center', gap: 16, padding: '8px 4vw', height: 112, width: 'min(720px, 62vw)' },
  face: { borderRadius: 10, overflow: 'hidden', boxShadow: '0 0 0 2px var(--ult), 0 10px 30px rgba(0,0,0,0.6)' },
} satisfies Record<string, CSSProperties>;
