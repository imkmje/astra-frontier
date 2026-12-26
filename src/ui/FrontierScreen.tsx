/**
 * 5.20 개척 지도 화면.
 * - 왼쪽: 지도 (본진 → 8열 × 2줄 → 거점). 지역을 누르면 오른쪽에 자세히.
 * - 오른쪽: 고른 지역(이점·작전·땅·적 세기)과 「공격」 단추, 아래에 남은 보급 신호·모은 이점·지도 포기.
 * 지역 원은 손가락으로 누르기 쉽게 화면에서 46px 넘게 그린다 (누르는 칸은 더 넓다).
 */
import { useMemo, useState, type ReactNode } from 'react';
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
  accent: string;
  disabled?: boolean;
  onBack: () => void;
  onAttack: (nodeId: string) => void;
  /** 5.23.1 공격 전 부관·AI 아군 고르기 줄 */
  squad?: ReactNode;
  onAbandon: () => void;
}

const W = 1000, H = 520;
/** 지역의 지도 위 자리 (같은 지도면 늘 같은 자리) */
function placeOf(id: string, seed: number): { x: number; y: number } {
  const c = colOf(id);
  const x = 64 + (c * (W - 128)) / (FRONTIER_COLS + 1);
  if (id === HOME_ID || id === BOSS_ID) return { x, y: H / 2 };
  const j = ((seed * 31 + c * 977 + rowOf(id) * 131) % 61) - 30;
  return { x, y: (rowOf(id) ? 372 : 148) + j };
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

export function FrontierScreen({ run, missions, mainName, accent, disabled, onBack, onAttack, onAbandon, squad }: Props) {
  const open = useMemo(() => new Set(attackable(run)), [run]);
  const owned = new Set(run.owned);
  const [sel, setSel] = useState<string>(() => run.target && open.has(run.target) ? run.target : [...open][0] ?? BOSS_ID);
  const [arm, setArm] = useState(false);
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
        right={<span className="sub-right">점령 <b className="tnum">{captured}</b>곳 · 보급 신호 <b className="tnum">{run.signals}</b></span>} />
      <main className="fr-main">
        <div className="fr-map" role="group" aria-label="지역 지도">
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
            <defs><clipPath id="fr-clip"><circle r={30} /></clipPath></defs>
            {frontierEdges().map(([a, b]) => {
              const p = placeOf(a, run.seed), q = placeOf(b, run.seed);
              const lit = owned.has(a) && owned.has(b);
              const reach = (owned.has(a) && open.has(b)) || (owned.has(b) && open.has(a));
              return <line key={`${a}-${b}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} className={lit ? 'fr-edge lit' : reach ? 'fr-edge reach' : 'fr-edge'} />;
            })}
            {[{ id: HOME_ID } as { id: string; kind?: string }, ...run.nodes].map((n) => {
              const p = placeOf(n.id, run.seed);
              const k = n.kind ? frontierKindById.get(n.kind as never) : undefined;
              const isOwned = owned.has(n.id);
              const isOpen = open.has(n.id);
              const big = n.id === HOME_ID || n.id === BOSS_ID;
              const r = big ? 44 : 34;
              const color = n.id === BOSS_ID ? '#ff6b6b' : n.id === HOME_ID ? accent : k?.color ?? '#888';
              const icon = k ? paintedIcon(`fr_${k.id}`) : undefined;
              const cls = ['fr-node', isOwned ? 'owned' : isOpen ? 'open' : 'far', sel === n.id ? 'sel' : ''].join(' ');
              return (
                <g key={n.id} className={cls} transform={`translate(${p.x} ${p.y})`} onClick={() => { setSel(n.id); setArm(false); }}
                  role="button" aria-label={`${frontierNodeName(n.id, n.kind)}, ${isOwned ? '점령함' : isOpen ? '공격할 수 있음' : '아직 닿지 않음'}`}>
                  <circle r={r + 14} className="fr-hit" />
                  {isOpen && <circle r={r + 7} className="fr-ring" style={{ stroke: color }} />}
                  <circle r={r} className="fr-disc" style={{ fill: isOwned ? color : '#141b22', stroke: color }} />
                  {icon && !big
                    ? <image href={icon} x={-30} y={-30} width={60} height={60} clipPath="url(#fr-clip)" style={{ opacity: isOwned || isOpen ? 1 : 0.45 }} />
                    : <text className="fr-glyph" dy="0.36em" style={{ fill: isOwned ? '#0b0f14' : color }}>{n.id === HOME_ID ? '본진' : n.id === BOSS_ID ? '거점' : k?.name.slice(0, 1)}</text>}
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
              <span>{difficultyOf(run.difficulty).label} · 전투 {run.battles}번 · 지금 끝내면 데이터 +{frontierBonus(captured, false)}</span>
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
