/**
 * 성장 화면 · 지휘 숙련 탭 (3.20.0)
 * 레벨 10 뒤에 쌓인 경험치로 받은 숙련 점수를 세 갈래에 나눠 넣는다. 다시 나누기는 공짜.
 */
import type { CSSProperties } from 'react';
import { commanders, progression } from '../data/registry';
import type { SaveData } from '../engine/types';
import {
  EMPTY_MASTERY, MASTERY_EXP_PER_POINT, MASTERY_MAX_PER_TRACK, MASTERY_MAX_POINTS, MASTERY_TRACKS,
  clampMastery, expToNextPoint, masteryPoints, masteryTreeOf, masteryUsed, type MasteryTrack,
} from '../data/mastery';
import { levelFromExp, setMastery } from '../store/saveManager';
import { areaLabel, areaMul } from '../engine/areaScale';
import { MEDAL_TIERS, medalOf } from '../data/medals';

interface Props {
  save: SaveData;
  cmdId: string;
  setCmdId: (id: string) => void;
  onCommit: (next: SaveData) => void;
}


export function MasteryTab({ save, cmdId, setCmdId, onCommit }: Props) {
  const c = commanders.find((x) => x.id === cmdId) ?? commanders[0];
  const exp = save.commanders[c.id]?.exp ?? 0;
  const lv = levelFromExp(exp, progression);
  const points = masteryPoints(exp, progression);
  const alloc = clampMastery(save.commanders[c.id]?.mastery ?? EMPTY_MASTERY, points);
  const used = masteryUsed(alloc);
  const free = points - used;
  const tree = masteryTreeOf(c);
  const cap = progression.expToReachLevel[progression.maxCommanderLevel] ?? 0;
  const open = lv >= progression.maxCommanderLevel;
  const medal = medalOf(exp, progression);

  const change = (k: MasteryTrack, d: number) => onCommit(setMastery(save, c.id, { ...alloc, [k]: alloc[k] + d }, progression));
  const reset = () => onCommit(setMastery(save, c.id, EMPTY_MASTERY, progression));

  return (
    <main className="tab-body" style={S.body}>
      <div style={{ display: 'grid', alignContent: 'start', gap: 8 }}>
        {commanders.map((x) => {
          const e = save.commanders[x.id]?.exp ?? 0;
          const l = levelFromExp(e, progression);
          const p = masteryPoints(e, progression);
          const u = masteryUsed(save.commanders[x.id]?.mastery);
          const on = x.id === c.id;
          return (
            <button key={x.id} className="cbtn cut" aria-pressed={on} onClick={() => setCmdId(x.id)}
              style={{ display: 'grid', justifyItems: 'start', minHeight: 56, padding: '6px 14px', boxShadow: on ? `inset 0 0 0 2px ${x.themeColor}` : undefined }}>
              <b style={{ color: x.themeColor }}>{x.name}</b>
              <span className="tnum" style={S.dim}>
                Lv.{l}{l >= progression.maxCommanderLevel ? ` · 숙련 ${p}점` : ''}
                {(() => { const t = medalOf(e, progression).tier; return t && <b style={{ color: t.color, marginLeft: 6 }}>{t.name}</b>; })()}
                {p - Math.min(u, p) > 0 && <i className="mastery-badge inline" aria-label={`${p - Math.min(u, p)}점 남음`}>+{p - Math.min(u, p)}</i>}
              </span>
            </button>
          );
        })}
      </div>

      <div style={{ display: 'grid', alignContent: 'start', gap: 12 }}>
        <div className="cut" style={S.head}>
          <div style={{ display: 'grid', gap: 2 }}>
            <b style={{ fontSize: 20, color: c.themeColor }}>{c.name} · 지휘 숙련</b>
            <span style={S.desc}>
              레벨 {progression.maxCommanderLevel}을 넘긴 뒤 경험치 {MASTERY_EXP_PER_POINT.toLocaleString()}마다 숙련 점수 1점(최대 {MASTERY_MAX_POINTS}점).
              갈래마다 최대 {MASTERY_MAX_PER_TRACK}점. 주력일 때와 AI 아군일 때 모두 적용되고, 언제든 공짜로 다시 나눌 수 있습니다.
            </span>
            <span style={S.desc}>
              범위 성장: 레벨마다 +2.5%, 나눠 넣은 숙련 1점마다 +1%씩 범위 스킬·전용 장치의 반경이 넓어집니다.
              지금 <b style={{ color: 'var(--ink)' }}>반경 {areaLabel(areaMul(lv, alloc))}</b>{used < MASTERY_MAX_POINTS && open ? ` · 최대 ${areaLabel(areaMul(progression.maxCommanderLevel, MASTERY_MAX_POINTS))}` : ''}
            </span>
          </div>
          <div className="tnum" style={{ display: 'grid', justifyItems: 'end', gap: 2, minWidth: 150 }}>
            <span style={{ fontSize: 22 }}><b style={{ color: free > 0 ? 'var(--accent)' : undefined }}>{free}</b><span style={S.dim}> / {points}점 남음</span></span>
            <span style={S.dim}>
              {!open ? `레벨 ${progression.maxCommanderLevel}까지 ${(cap - exp).toLocaleString()} 남음`
                : points >= MASTERY_MAX_POINTS ? '숙련 점수 최대' : `다음 점수까지 ${expToNextPoint(exp, progression).toLocaleString()}`}
            </span>
          </div>
        </div>

        {MASTERY_TRACKS.map((k) => {
          const t = { name: tree[k].name, at: tree[k].describe, gear: !!tree[k].mechanic };
          const n = alloc[k];
          const canUp = free > 0 && n < MASTERY_MAX_PER_TRACK;
          return (
            <div key={k} className="cut" style={{ ...S.card, opacity: open ? 1 : 0.6 }}>
              <div style={{ display: 'grid', gap: 4, flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                  <b style={{ fontSize: 17 }}>{t.name}</b>
                  <span style={S.dim}>{t.gear ? `전용 장치 · ${c.mechanic?.name ?? ''}` : '병력·운용'}</span>
                </div>
                <div style={{ display: 'flex', gap: 3 }} aria-hidden>
                  {Array.from({ length: MASTERY_MAX_PER_TRACK }, (_, i) => (
                    <span key={i} style={{ flex: 1, height: 8, background: i < n ? c.themeColor : 'var(--line)' }} />
                  ))}
                </div>
                <span className="tnum" style={S.desc}>
                  지금 <b style={{ color: 'var(--ink)' }}>{n ? t.at(n) : '없음'}</b>
                  {n < MASTERY_MAX_PER_TRACK ? <> · 1점 더 넣으면 {t.at(n + 1)}</> : ' · 최대'}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="cbtn cut" style={S.step} disabled={n <= 0} aria-label={`${t.name} 1점 빼기`} onClick={() => change(k, -1)}>−</button>
                <span className="tnum" style={{ alignSelf: 'center', minWidth: 44, textAlign: 'center', fontSize: 18 }}>{n}</span>
                <button className="cbtn cut" style={{ ...S.step, boxShadow: canUp ? 'inset 0 0 0 2px var(--accent)' : undefined }} disabled={!canUp}
                  aria-label={`${t.name} 1점 넣기`} onClick={() => change(k, 1)}>+</button>
              </div>
            </div>
          );
        })}

        <div className="cut" style={{ ...S.card, display: 'grid', gap: 8, opacity: medal.open ? 1 : 0.6 }} aria-label="훈장 등급">
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
            <b style={{ fontSize: 17 }}>훈장</b>
            {medal.tier ? <b style={{ fontSize: 17, color: medal.tier.color }}>{medal.tier.name}</b> : <span style={S.dim}>아직 없음</span>}
            <span className="tnum" style={{ ...S.dim, marginLeft: 'auto' }}>
              {!medal.open ? `숙련 점수 ${MASTERY_MAX_POINTS}점을 채우면 시작합니다`
                : medal.next ? `${medal.next.name}까지 경험치 ${medal.toNext.toLocaleString()}` : '마지막 훈장까지 받았습니다'}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            {MEDAL_TIERS.map((t) => {
              const got = medal.earned >= t.need;
              const cur = medal.next?.id === t.id;
              return (
                <div key={t.id} style={{ flex: 1, display: 'grid', gap: 4 }} aria-label={`${t.name} ${got ? '받음' : '아직'}`}>
                  <span style={{ height: 8, background: got ? t.color : 'var(--line)', position: 'relative', overflow: 'hidden' }}>
                    {cur && <i style={{ position: 'absolute', inset: 0, width: `${medal.ratio * 100}%`, background: t.color, opacity: 0.5 }} />}
                  </span>
                  <span style={{ fontSize: 12, color: got ? t.color : 'var(--ink-dim)', textAlign: 'center' }}>{t.name}</span>
                </div>
              );
            })}
          </div>
          <span style={S.desc}>숙련을 다 채운 뒤 쌓이는 경험치로 오릅니다. 힘은 늘지 않고 초상 테두리 색과 칭호가 바뀝니다.</span>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button className="cbtn cut" style={{ minHeight: 48, minWidth: 160 }} disabled={!used} onClick={reset}>점수 모두 되돌리기</button>
        </div>
      </div>
    </main>
  );
}

const S = {
  body: { flex: 1, minHeight: 0, overflowY: 'auto', touchAction: 'pan-y', padding: 16, display: 'grid', gridTemplateColumns: '240px minmax(0, 1fr)', gap: 16, alignContent: 'start' },
  head: { display: 'flex', gap: 16, alignItems: 'flex-start', padding: '12px 16px', background: 'var(--panel)' },
  card: { display: 'flex', gap: 16, alignItems: 'center', padding: '12px 16px', background: 'var(--panel)' },
  step: { minWidth: 56, minHeight: 52, fontSize: 24 },
  desc: { fontSize: 14, lineHeight: 1.5, color: 'var(--ink-dim)' },
  dim: { color: 'var(--ink-dim)', fontSize: 13 },
} satisfies Record<string, CSSProperties>;
