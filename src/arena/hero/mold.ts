/**
 * 얼굴 거푸집: MakeHuman 의 모양 조절 자료(faceMold.ts)를 영웅마다 다르게 섞어 얼굴 하나를 빚는다.
 * 나이·성별·코·입·턱은 섞는 비율로 정하고, 머리통과 목은 예전 얼굴 자료에 맞춰 둔다 (머리카락과 깃이 그 크기에 맞춰져 있다).
 */
import { GRIDA_FACE } from './faceData';
import { MOLD, MORPH } from './faceMold';
import { ramp } from './forge';

export type Mix = Partial<Record<keyof typeof MORPH, number>>;
/** 화장과 털: 값은 모두 안 적어도 된다 */
export interface Toilet {
  /** 눈썹: y 안쪽 끝의 높이 · arch 솟은 높이 · tail 바깥 끝이 내려오는 만큼 · th 너비의 반 · n 한쪽의 털 수 · x0~x1 */
  brow?: { y?: number; arch?: number; tail?: number; th?: number; n?: number; r?: number; x0?: number; x1?: number; len?: number };
  /** 입술 빛깔(살빛에 곱한다)과 짙기 · 속눈썹 굵기 · 볼의 붉은 기 · 눈가와 뺨의 그늘 · 수염 자국 */
  lip?: [number, number, number]; lipK?: number; lash?: number; rouge?: number; shade?: number; stubble?: number;
  /** 살빛을 밝히는 배율: 넓은 모자챙 그늘에 얼굴이 묻히는 영웅에게 쓴다 */ lift?: number;
}
/** look 이 있으면 새로 빚은 얼굴이다 (face.ts 가 새 법으로 칠한다) */
export type Face = typeof GRIDA_FACE & { look?: Toilet; skull?: number };
const bin = (s: string): Uint8Array => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const pack = (b: Uint8Array): string => { let out = ''; for (let i = 0; i < b.length; i += 4096) out += String.fromCharCode(...b.subarray(i, i + 4096)); return btoa(out); };
/** 머리선: 이 위와 뒤통수는 예전 머리통을 따른다 (face.ts 의 머리선과 같은 꼴) */
const line = (z: number): number => (z > 0.02 ? 0.056 + (z - 0.02) * 0.35 : z > -0.012 ? 0.026 + (z + 0.012) * 0.94 : z > -0.038 ? -0.006 + (z + 0.038) * 1.23 : z > -0.08 ? 0.016 : 0.016 - ramp(-0.08, -0.105, z) * 0.095);

/** 섞는다. size: 얼굴 크기 (1 이면 머리통에 맞춘 크기), eye: 눈알 크기, tall: 눈 아래 얼굴의 길이, wide: 얼굴의 너비, jaw: 턱 쪽의 너비 */
export function mold(mix: Mix, look: Toilet = {}, o: { size?: number; eye?: number; tall?: number; wide?: number; jaw?: number } = {}): Face {
  const A = new Int16Array(bin(MOLD.pos).buffer), G = new Int16Array(bin(GRIDA_FACE.pos).buffer), n = A.length / 3, P = new Float32Array(n * 3); let [ex, , , er] = MOLD.eye;
  for (let i = 0; i < P.length; i++) P[i] = A[i] * MOLD.step;
  for (const k of Object.keys(mix) as Array<keyof typeof MORPH>) { const w = mix[k]!, [s, dx, dr, m, d] = MORPH[k], on = bin(m), v = new Int8Array(bin(d).buffer), q = w * s * 1e-6; ex += w * dx * 1e-6; er += w * dr * 1e-6; for (let i = 0, j = 0; i < n; i++) if (on[i >> 3] & (1 << (i & 7))) { P[i * 3] += v[j++] * q; P[i * 3 + 1] += v[j++] * q; P[i * 3 + 2] += v[j++] * q; } }
  // 머리통 크기를 맞추는 배율
  let a = 0, b = 0; for (let i = 0; i < n; i++) { const y = G[i * 3 + 1] * 1e-5, z = G[i * 3 + 2] * 1e-5; if (y > 0.02 && z < -0.02) for (let c = 0; c < 3; c++) { a += P[i * 3 + c] * G[i * 3 + c] * 1e-5; b += P[i * 3 + c] ** 2; } }
  const k = a / b * (o.size ?? 1), wide = o.wide ?? 1.055, jaw = o.jaw ?? 0.95, out = new Int16Array(n * 3);
  for (let i = 0; i < n; i++) {
    const gy = G[i * 3 + 1] * 1e-5, gz = G[i * 3 + 2] * 1e-5, y = P[i * 3 + 1] * k, low = P[i * 3 + 1] < 0 ? o.tall ?? 0.945 : 1, w = Math.max(ramp(-0.012, 0.022, gy - line(gz)) * ramp(0.03, -0.01, gz - 0.02 + (0.07 - gy) * 0.5), ramp(-0.108, -0.135, Math.min(y, gy)), ramp(-0.07, -0.1, gz));
    for (let c = 0; c < 3; c++) out[i * 3 + c] = Math.round((P[i * 3 + c] * k * (c === 1 ? low : c ? 1 : wide * (1 - (1 - jaw) * ramp(-0.03, -0.085, y))) * (1 - w) + G[i * 3 + c] * 1e-5 * w) / MOLD.step);
  }
  return { ...GRIDA_FACE, step: MOLD.step, eye: [ex * k * wide, 0, 0, er * k * 1.015 * (o.eye ?? 1)], pos: pack(new Uint8Array(out.buffer)), lip: MOLD.lip, look, skull: k };
}
