/**
 * 성장 화면 · 지휘 숙련 탭 (3.20.0)
 * 레벨 10 뒤에 쌓인 경험치로 받은 숙련 점수를 세 갈래에 나눠 넣는다. 다시 나누기는 공짜.
 */
import type { CSSProperties } from 'react';
import { commanders, progression } from '../data/registry';
import type { SaveData } from '../engine/types';
import {
  COMMAND_CD_PER_POINT, EMPTY_MASTERY, MASTERY_EXP_PER_POINT, MASTERY_MAX_PER_TRACK, MASTERY_MAX_POINTS, MASTERY_TRACKS,
  TROOPS_HP_PER_POINT, clampMastery, expToNextPoint, masteryPoints, masteryUsed, signatureOf, type MasteryTrack,
} from '../data/mastery';
import { levelFromExp, setMastery } from '../store/saveManager';

interface Props {
  save: SaveData;
  cmdId: string;
  setCmdId: (id: string) => void;
  onCommit: (next: SaveData) => void;
}

const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;

export function MasteryTab({ save, cmdId, setCmdId, onCommit }: Props) {
  const c = commanders.find((x) => x.id === cmdId) ?? commanders[0];
  const exp = save.commanders[c.id]?.exp ?? 0;
  const lv = levelFromExp(exp, progression);
  const points = masteryPoints(exp, progression);
  const alloc = clampMastery(save.commanders[c.id]?.mastery ?? EMPTY_MASTERY, points);
  const used = masteryUsed(alloc);
  const free = points - used;
  const sig = signatureOf(c);
  const cap = progression.expToReachLevel[progression.maxCommanderLevel] ?? 0;
  const open = lv >= progression.maxCommanderLevel;

  const change = (k: MasteryTrack, d: number) => onCommit(setMastery(save, c.id, { ...alloc, [k]: alloc[k] + d }, progression));
  const reset = () => onCommit(setMastery(save, c.id, EMPTY_MASTERY, progression));

  const tracks: Record<MasteryTrack, { name: string; at: (n: number) => string }> = {
    troops: { name: '병력 단련', at: (n) => `내 병력 최대 체력 +${pct(TROOPS_HP_PER_POINT * n)}` },
    command: { name: '지휘 숙달', at: (n) => `스킬 재사용 대기 -${pct(COMMAND_CD_PER_POINT * n)}` },
    signature: { name: `고유 특성 · ${sig.name}`, at: (n) => sig.describe(n) },
  };

  return (
    <main style={S.body}>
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
                Lv.{l}{l >= progression.maxCommanderLevel ? ` · 숙련 ${p}점${p - Math.min(u, p) > 0 ? ` (남음 ${p - Math.min(u, p)})` : ''}` : ''}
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
          const t = tracks[k];
          const n = alloc[k];
          const canUp = free > 0 && n < MASTERY_MAX_PER_TRACK;
          return (
            <div key={k} className="cut" style={{ ...S.card, opacity: open ? 1 : 0.6 }}>
              <div style={{ display: 'grid', gap: 4, flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                  <b style={{ fontSize: 17 }}>{t.name}</b>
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
