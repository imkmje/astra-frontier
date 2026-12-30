/**
 * 5.20 개척 지도 화면.
 * - 왼쪽: 지도 (본진 → 8열 × 2줄 → 거점). 지역을 누르면 오른쪽에 자세히.
 *   5.197.12 지역마다 그 작전의 전장 사진을 비스듬한 칸으로 깔아 지도 칸을 가득 채운다. 칸 어디를 눌러도 골라진다.
 * - 오른쪽: 고른 지역(이점·작전·땅·적 세기)과 「공격」 단추, 아래에 남은 보급 신호·모은 이점·지도 포기.
 */
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ScreenHeader } from './ScreenHeader';
import { BIOME_NAME } from './MapPreview';
import { paintedIcon } from './SkillIcon';
import {
  BOSS_ID, FRONTIER_COLS, FRONTIER_KINDS, HOME_ID, attackable, capturedCount, colOf, frontierBonus, frontierEdges, frontierKindById, nodeScale, ownedKinds, rowOf,
} from '../data/frontierMap';
import { difficultyOf } from '../engine/difficulty';
import type { FrontierSave, MissionDef } from '../engine/types';

interface Props {
  run: FrontierSave;
  missions: MissionDef[];
  mainName: string;
  /** 본진 원에 얼굴을 넣을 주력 사령관 */
  mainId?: string;
  accent: string;
  disabled?: boolean;
  onBack: () => void;
  onAttack: (nodeId: string) => void;
  /** 5.23.1 공격 전 부관·AI 아군 고르기 줄 */
  squad?: ReactNode;
  onAbandon: () => void;
}

/** 지도 그림의 너비. 높이는 화면 칸의 비율에 맞춘다 */
const W = 1000;
/** 양 끝(본진·거점) 칸의 너비, 칸이 기운 정도(맨 위와 맨 아래의 가로 차이), 칸 사이 틈 */
const EDGE = 80, SLANT = 40, GAP = 6;
const COL = (W - EDGE * 2 - SLANT) / FRONTIER_COLS;
/** 지역 칸의 네 귀퉁이와 가운데 */
function tileOf(id: string, H: number): { pts: string; x: number; y: number; box: [number, number, number, number] } {
  const c = colOf(id), end = id === HOME_ID || id === BOSS_ID;
  const l = SLANT / 2 + (id === HOME_ID ? 0 : id === BOSS_ID ? W - SLANT - EDGE : EDGE + (c - 1) * COL) + GAP / 2;
  const r = l + (end ? EDGE : COL) - GAP;
  const top = end ? 0 : rowOf(id) ? H / 2 + GAP / 2 : 0, bot = end ? H : rowOf(id) ? H : H / 2 - GAP / 2;
  const sx = (y: number) => SLANT * (0.5 - y / H);
  const y = end ? H / 2 : top + (bot - top) * 0.74; // 원은 아래쪽에: 사진 속 건물을 가리지 않는다
  return {
    pts: `${l + sx(top)},${top} ${r + sx(top)},${top} ${r + sx(bot)},${bot} ${l + sx(bot)},${bot}`,
    x: (l + r) / 2 + sx(y), y, box: [l + sx(bot), top, r - l + sx(top) - sx(bot), bot - top],
  };
}

const BIOMES = BIOME_NAME as Record<string, string>;
/** 받침이 없거나 ㄹ 받침이면 '로', 아니면 '으로' */
const ro = (w: string) => { const c = w.charCodeAt(w.length - 1); if (c < 0xac00 || c > 0xd7a3) return '로'; const j = (c - 0xac00) % 28; return j === 0 || j === 8 ? '로' : '으로'; };

/** 지역 이름: 「3열 윗길 광산」 */
export function frontierNodeName(id: string, kind?: string): string {
  if (id === HOME_ID) return '본진';
  if (id === BOSS_ID) return '거점';
  return `${colOf(id)}열 ${rowOf(id) ? '아랫길' : '윗길'} ${frontierKindById.get(kind as never)?.name ?? ''}`.trim();
}

export function FrontierScreen({ run, missions, mainName, mainId, accent, disabled, onBack, onAttack, onAbandon, squad }: Props) {
  const open = useMemo(() => new Set(attackable(run)), [run]);
  const owned = new Set(run.owned);
  const [sel, setSel] = useState<string>(() => run.target && open.has(run.target) ? run.target : [...open][0] ?? BOSS_ID);
  const [arm, setArm] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [H, setH] = useState(820);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => { if (el.clientWidth && el.clientHeight) setH(Math.round((W * el.clientHeight) / el.clientWidth)); };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const pick = (id: string) => { setSel(id); setArm(false); };
  const spots = [{ id: HOME_ID } as { id: string; kind?: string; missionId?: string }, ...run.nodes].map((n) => ({ ...n, t: tileOf(n.id, H) }));
  const at = new Map(spots.map((n) => [n.id as string, n.t]));
  const node = run.nodes.find((n) => n.id === sel);
  const m = node ? missions.find((x) => x.id === node.missionId) : undefined;
  const kinds = ownedKinds(run);
  const captured = capturedCount(run);
  const sc = nodeScale(sel);
  const kd = node?.kind ? frontierKindById.get(node.kind) : undefined;
  const status = sel === HOME_ID ? '본진' : owned.has(sel) ? '점령함' : open.has(sel) ? '공격할 수 있음' : '아직 닿지 않음';

  return (
    <div className="ops frontier">
      <ScreenHeader title="개척 지도" onBack={onBack} backLabel="작전 고르기"
        right={<span className="sub-right">점령 <b className="tnum">{captured}</b>곳, 보급 신호 <b className="tnum">{run.signals}</b></span>} />
      <main className="fr-main">
        <div className="fr-map" role="group" aria-label="지역 지도" ref={box}>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
            <defs><clipPath id="fr-clip"><circle r={30} /></clipPath></defs>
            {spots.map((n) => {
              const st = owned.has(n.id) ? 'owned' : open.has(n.id) ? 'open' : 'far';
              const [x, y, w, h] = n.t.box;
              return (
                <g key={n.id} className={`fr-tile ${st}`} onClick={() => pick(n.id)} aria-hidden>
                  <clipPath id={`fr-t-${n.id}`}><polygon points={n.t.pts} /></clipPath>
                  <polygon points={n.t.pts} style={{ fill: n.id === HOME_ID ? `color-mix(in srgb, ${accent} 26%, #0c121c)` : '#141b22' }} />
                  {n.missionId && <image href={`./fields/${n.missionId}.webp`} x={x} y={y} width={w} height={h} preserveAspectRatio="xMidYMid slice" clipPath={`url(#fr-t-${n.id})`} />}
                  {n.id !== HOME_ID && <polygon points={n.t.pts} className="fr-veil" />}
                </g>
              );
            })}
            {frontierEdges().map(([a, b]) => {
              const p = at.get(a), q = at.get(b);
              if (!p || !q) return null;
              const lit = owned.has(a) && owned.has(b);
              const reach = (owned.has(a) && open.has(b)) || (owned.has(b) && open.has(a));
              return <line key={`${a}-${b}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} className={lit ? 'fr-edge lit' : reach ? 'fr-edge reach' : 'fr-edge'} />;
            })}
            {spots.map((n) => n.id === sel && <polygon key="sel" points={n.t.pts} className="fr-sel" />)}
            {spots.map((n) => {
              const k = n.kind ? frontierKindById.get(n.kind as never) : undefined;
              const isOwned = owned.has(n.id);
              const isOpen = open.has(n.id);
              const big = n.id === HOME_ID || n.id === BOSS_ID;
              const r = 34;
              const color = n.id === BOSS_ID ? '#ff6b6b' : n.id === HOME_ID ? accent : k?.color ?? '#888';
              const icon = k ? paintedIcon(`fr_${k.id}`) : n.id === HOME_ID && mainId ? `./portraits/${mainId}.webp` : undefined;
              const cls = ['fr-node', isOwned ? 'owned' : isOpen ? 'open' : 'far', sel === n.id ? 'sel' : ''].join(' ');
              return (
                <g key={n.id} className={cls} transform={`translate(${n.t.x} ${n.t.y})`} onClick={() => pick(n.id)}
                  role="button" aria-label={`${frontierNodeName(n.id, n.kind)}, ${isOwned ? '점령함' : isOpen ? '공격할 수 있음' : '아직 닿지 않음'}`}>
                  {isOpen && <circle r={r + 7} className="fr-ring" style={{ stroke: color }} />}
                  <circle r={r} className="fr-disc" style={{ fill: isOwned ? color : '#141b22', stroke: color }} />
                  {icon
                    ? <image href={icon} x={-30} y={-30} width={60} height={60} preserveAspectRatio="xMidYMin slice" clipPath="url(#fr-clip)" style={{ opacity: isOwned || isOpen ? 1 : 0.6 }} />
                    : <text className="fr-glyph" dy="0.36em" style={{ fill: isOwned ? '#0b0f14' : color }}>{n.id === HOME_ID ? '본진' : n.id === BOSS_ID ? '거점' : k?.name.slice(0, 1)}</text>}
                  {(k || icon) && <text className="fr-kind" y={r + 32}>{k?.name ?? '본진'}</text>}
                  {isOwned && !big && <circle r={9} cx={r * 0.72} cy={-r * 0.72} className="fr-flag" style={{ fill: accent }} />}
                </g>
              );
            })}
          </svg>
        </div>
        <aside className="fr-side">
          <section className="fr-info" aria-live="polite">
            <h3>{frontierNodeName(sel, node?.kind)}<small>{status}</small></h3>
            {sel === HOME_ID ? <p>개척단의 본진입니다. 여기서 이어진 지역부터 점령해 나갑니다.</p> : <>
              {kd && <p className="fr-gain" style={{ boxShadow: `inset 3px 0 0 ${kd.color}` }}><b>점령하면</b> {kd.text}</p>}
              {sel === BOSS_ID && <p className="fr-gain boss"><b>마지막 거점</b> 점령하면 지도를 정복합니다. 보스가 나오고 적이 더 강합니다.</p>}
              <dl className="fr-dl">
                <dt>작전</dt><dd>{m?.name ?? '알 수 없음'}</dd>
                <dt>땅</dt><dd>{BIOMES[node?.biome ?? ''] ?? node?.biome}</dd>
                <dt>적 세기</dt><dd className="tnum">{sc.hp > 1 ? `체력 +${Math.round((sc.hp - 1) * 100)}%, 공격력 +${Math.round((sc.dmg - 1) * 100)}%` : '강화 없음'}</dd>
              </dl>
            </>}
            {open.has(sel) && squad}
            <button className="cta" data-sfx="open" disabled={disabled || !open.has(sel) || !m} onClick={() => onAttack(sel)}>
              {open.has(sel) ? `${mainName}${ro(mainName)} 공격` : owned.has(sel) ? '이미 점령함' : '이어진 지역을 먼저 점령'}
            </button>
          </section>
          <section className="fr-sum" aria-label="모은 이점">
            <p className="fr-signals" aria-label={`보급 신호 ${run.signals}개 남음`}>
              보급 신호 {Array.from({ length: Math.max(3, run.signals) }, (_, i) => <i key={i} className={i < run.signals ? 'on' : ''} />)}
              <small>지거나 물러나면 하나 잃습니다</small>
            </p>
            <ul className="fr-kinds">
              {FRONTIER_KINDS.map((k) => {
                const n = kinds[k.id] ?? 0;
                return <li key={k.id} className={n ? 'on' : ''}><i style={{ background: k.color }} />{k.name}<b className="tnum">{n ? `×${n}` : ''}</b><small>{n ? k.short.replace(/[+-]?\d+/, (v) => `${v[0] === '-' || v[0] === '+' ? v[0] : ''}${Math.abs(Number(v)) * n}`) : k.short}</small></li>;
              })}
            </ul>
            <div className="fr-quit">
              <span>{difficultyOf(run.difficulty).label}, 전투 {run.battles}번, 지금 끝내면 데이터 +{frontierBonus(captured, false)}</span>
              <button className={arm ? 'hq-exp-quit armed' : 'hq-exp-quit'} onClick={() => { if (arm) { setArm(false); onAbandon(); } else setArm(true); }}>
                {arm ? '정말 끝내기' : '지도 끝내기'}
              </button>
            </div>
          </section>
        </aside>
      </main>
    </div>
  );
}
