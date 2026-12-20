/**
 * 변이 변태 연출 (3.1.0): 진행도(0~1)를 받아 몸과 고치의 모양을 정한다. 2D·3D 화면이 같이 쓴다.
 *  0.00 ~ 0.28  감싸기: 몸이 움츠러들고 어두워지며, 땅에서 고치 껍질이 솟아 몸을 덮는다
 *  0.28 ~ 0.72  번데기: 닫힌 고치가 점점 빨라지는 맥박으로 부풀었다 가라앉는다
 *  0.72 ~ 1.00  탈피:   고치가 양쪽으로 갈라져 벌어지며 가라앉고, 더 커진 몸이 밝게 빛나며 나온다
 * 끝난 뒤에는 조금 더 큰 몸집과 보랏빛이 남는다.
 */
/** 변이체의 몸집 배율 */
export const MUTANT_SCALE = 1.2;   // 3.43: 1.12 → 1.2 (변이 전후가 잘 구분되게)
/** 변이체의 색 배율 (r, g, b): 3.43 — 분홍빛 (3D 는 재질 자체를 진분홍으로 바꾸고, 2D 는 이 배율만 쓴다) */
export const MUTANT_TINT: readonly [number, number, number] = [1.2, 0.8, 1.1];
/** 고치가 갈라지는 진행도 */
export const CRACK_AT = 0.72;
const WRAP_END = 0.28;

export interface MorphPose {
  /** 몸 가로·앞뒤 배율 */
  body: number;
  /** 몸 높이 배율 (움츠림) */
  bodyY: number;
  /** 몸 색 배율 (r, g, b) */
  tint: [number, number, number];
  /** 고치: grow 크기 0~1 · open 벌어진 각(라디안) · sink 가라앉은 정도 0~1 · pulse 맥박 0~1. 고치가 없으면 null */
  cocoon: { grow: number; open: number; sink: number; pulse: number } | null;
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const easeOut = (x: number) => 1 - (1 - x) * (1 - x);
const smooth = (x: number) => x * x * (3 - 2 * x);
/** 고치가 땅에서 솟는 모양: 천천히 시작해 빨라졌다가, 끝에 살짝 부풀고 자리 잡는다 */
const rise = (x: number) => (x < 0.8 ? smooth(x / 0.8) * 1.06 : 1.06 - 0.06 * smooth((x - 0.8) / 0.2));

export function morphPose(p: number): MorphPose {
  if (p >= 1) return { body: MUTANT_SCALE, bodyY: MUTANT_SCALE, tint: [...MUTANT_TINT], cocoon: null };
  if (p < WRAP_END) {
    const w = easeOut(p / WRAP_END);
    const d = 1 - 0.45 * w; // 어두워짐
    return {
      body: 1 + 0.04 * w, bodyY: 1 - 0.3 * w,
      tint: [d * (1 + 0.1 * w), d * (1 - 0.15 * w), d * (1 + 0.25 * w)],
      cocoon: { grow: rise(p / WRAP_END), open: 0, sink: 0, pulse: 0 },
    };
  }
  if (p < CRACK_AT) {
    // 맥박: 처음엔 느리게, 깨어날 때가 가까울수록 빠르게 (모두 네 번)
    const q = (p - WRAP_END) / (CRACK_AT - WRAP_END);
    const beat = Math.pow(Math.max(0, Math.sin(Math.PI * 2 * (q * 2.4 + q * q * 1.6))), 6);
    return { body: 1.04, bodyY: 0.7, tint: [0.6, 0.47, 0.7], cocoon: { grow: 1, open: 0, sink: 0, pulse: beat } };
  }
  const e = (p - CRACK_AT) / (1 - CRACK_AT);
  // 몸: 0.8 → (넘쳐서 1.3 가까이) → 1.12
  const body = 0.86 + (MUTANT_SCALE - 0.86) * easeOut(e) + 0.2 * Math.sin(Math.PI * e);
  const flash = 1 + 1.6 * (1 - e) * (1 - e); // 갓 나온 몸이 환하게 빛났다 가라앉는다
  return {
    body, bodyY: 0.7 + (body - 0.7) * easeOut(clamp01(e * 1.6)),
    tint: [MUTANT_TINT[0] * flash, MUTANT_TINT[1] * flash, MUTANT_TINT[2] * flash],
    // 껍질: 먼저 양쪽으로 벌어지고(70°쯤), 뒤이어 쪼그라들며 땅으로 스며든다
    cocoon: {
      grow: 1 - 0.55 * clamp01((e - 0.3) / 0.7),
      open: 1.25 * easeOut(clamp01(e * 1.8)),
      sink: clamp01((e - 0.45) / 0.55) ** 2,
      pulse: e < 0.15 ? 1 - e / 0.15 : 0,
    },
  };
}


/**
 * 셀린 고치 재생 교리: 같은 고치를 짓고 → 맥박 치다가 → 갈라지고 나오지만, 몸은 원래 크기·색으로 돌아온다
 * (변이체였으면 변이체 크기·색). 갓 나온 몸은 초록빛으로 잠깐 빛난다 (새 살).
 */
export function regenPose(p: number, mutant: boolean): MorphPose {
  const m = morphPose(Math.min(0.999, Math.max(0, p)));
  const base = mutant ? MUTANT_SCALE : 1;
  const tint0: [number, number, number] = mutant ? [...MUTANT_TINT] : [1, 1, 1];
  if (p < CRACK_AT) {
    return { ...m, body: m.body * base, bodyY: m.bodyY * base, tint: [m.tint[0] * tint0[0], m.tint[1] * tint0[1], m.tint[2] * tint0[2]] };
  }
  const e = (p - CRACK_AT) / (1 - CRACK_AT);
  const body = base * (0.86 + 0.14 * easeOut(e) + 0.12 * Math.sin(Math.PI * e));
  const glow = (1 - e) * (1 - e);
  return {
    ...m,
    body, bodyY: base * 0.7 + (body - base * 0.7) * easeOut(clamp01(e * 1.6)),
    tint: [tint0[0] * (1 + 0.4 * glow), tint0[1] * (1 + 1.4 * glow), tint0[2] * (1 + 0.3 * glow)],
  };
}
