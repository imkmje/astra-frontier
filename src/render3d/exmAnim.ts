/**
 * 5.8 엑스마키나 영웅 동작 고르기 (그림 없이 시각만 보고 정한다 → 시험하기 쉽다).
 * 기본 자세 번호(걷기 0~7 · 찌르기 100~ · 숨쉬기 120~ · 강림 140~) 말고 이 영웅만 쓰는 자세를 160 부터 둔다:
 *   160~165 가로 베기 · 170~175 내려찍기 (평타 세 가지: 찌르기 → 가로 베기 → 내려찍기 차례로)
 *   180~183 판결 · 190~193 성역 · 200~203 계시의 눈 · 210~213 제네시스(떠서 두 팔·날개를 펼침, 고리 동작)
 * 모델에는 ph = EXM_POSE + (자세 번호 - EXM_FRAME) / 10 으로 넘긴다.
 */

export const EXM_UNITS = new Set(['exm_hero']);
export const EXM_FRAME = 160;
export const EXM_POSE = 20;

export type ExmClip = 'sweep' | 'slam' | 'verdict' | 'sanctum' | 'eye' | 'hover';
export const EXM_CLIPS: Record<ExmClip, { base: number; steps: number }> = {
  sweep: { base: 160, steps: 6 },
  slam: { base: 170, steps: 6 },
  verdict: { base: 180, steps: 4 },
  sanctum: { base: 190, steps: 4 },
  eye: { base: 200, steps: 4 },
  hover: { base: 210, steps: 4 },
};

/** 이 영웅이 더 갖는 자세 번호 전부 */
export function exmFrames(): number[] {
  const out: number[] = [];
  for (const c of Object.values(EXM_CLIPS)) for (let i = 0; i < c.steps; i++) out.push(c.base + i);
  return out;
}
/** 자세 번호 → 모델에 넘기는 ph */
export const exmPh = (f: number) => EXM_POSE + (f - EXM_FRAME) / 10;
/** ph → 동작과 단계 (이 영웅 전용 자세가 아니면 null) */
export function exmDecode(ph: number): { clip: ExmClip; step: number } | null {
  if (ph < EXM_POSE - 1e-6) return null;
  const f = Math.round((ph - EXM_POSE) * 10) + EXM_FRAME;
  for (const [clip, c] of Object.entries(EXM_CLIPS) as Array<[ExmClip, { base: number; steps: number }]>) {
    if (f >= c.base && f < c.base + c.steps) return { clip, step: f - c.base };
  }
  return null;
}

/** 평타 순서: n 번째 공격 → 0 찌르기 · 1 가로 베기 · 2 내려찍기 (같은 동작이 두 번 이어지지 않는다) */
export const attackVariant = (n: number) => ((n % 3) + 3) % 3;

/** 스킬 시전 동작: 길이(초)와 단계 경계(0~1, 단계 수 - 1 개) */
const CASTS: Record<string, { clip: ExmClip; dur: number; edges: number[] }> = {
  exm_verdict: { clip: 'verdict', dur: 0.9, edges: [0.3, 0.5, 0.72] },
  exm_deputyVerdict: { clip: 'verdict', dur: 0.9, edges: [0.3, 0.5, 0.72] },
  exm_sanctum: { clip: 'sanctum', dur: 0.95, edges: [0.22, 0.42, 0.8] },
  exm_eye: { clip: 'eye', dur: 0.75, edges: [0.22, 0.4, 0.75] },
};
export const castClip = (id: string): ExmClip | null => CASTS[id]?.clip ?? null;

export interface FramePick { a: number; b: number; f: number }

/** 시간 p(0~1) 를 단계 경계로 나눠: 이 단계(a) → 다음 단계(b) 로 f 만큼 */
function stepAt(base: number, steps: number, edges: number[], p: number): FramePick {
  let i = 0; while (i < edges.length && p >= edges[i]) i++;
  const lo = i === 0 ? 0 : edges[i - 1], hi = i < edges.length ? edges[i] : 1;
  return { a: base + i, b: base + Math.min(steps - 1, i + 1), f: Math.max(0, Math.min(1, (p - lo) / (hi - lo))) };
}

/** 스킬을 쓴 직후라면 그 동작의 자세 (now: 전투 시각) */
export function castPick(cast: { id: string; at: number } | undefined, now: number): FramePick | null {
  if (!cast) return null;
  const c = CASTS[cast.id];
  if (!c) return null;
  const p = (now - cast.at) / c.dur;
  if (p < 0 || p >= 1) return null;
  const k = EXM_CLIPS[c.clip];
  return stepAt(k.base, k.steps, c.edges, p);
}

/** 제네시스로 떠 있는 동안: 두 팔과 날개를 펼치고 천천히 출렁이는 고리 동작 (t: 화면 시각) */
export function hoverPick(u: { skyFrom?: number; skyUntil?: number }, now: number, t: number): FramePick | null {
  if (u.skyFrom === undefined || u.skyUntil === undefined || now < u.skyFrom || now > u.skyUntil + 0.3) return null;
  const k = EXM_CLIPS.hover, q = ((t / 2.4) % 1) * k.steps, i = Math.floor(q) % k.steps;
  return { a: k.base + i, b: k.base + (i + 1) % k.steps, f: q - Math.floor(q) };
}
