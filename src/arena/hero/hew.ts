/**
 * 머리 위에서 내려치기. 'chop' 자료는 다 든 자세에서 시작한다: 0~0.15초에 내려치고, 0.4~0.97초에 도로 들어 올리며 끝이 처음과 이어진다.
 * 0.3 에서 0.5 로 이으면 내려치는 것이 아니라 거꾸로 들어 올리게 되므로, 내려치는 동작은 모두 여기서 만든다.
 */
import type { Act } from './actor';
import { ramp } from './forge';

/** 끝(0.97)과 처음(0)을 잇는 눈 깜짝할 틈(초): 시각은 늘어나야 하지만, 길면 그 틈에 걸린 장면이 엉뚱한 자세로 튄다 */
export const SNAP = 1e-5;
/** 끝(0.97)과 처음(0)은 같은 자세라 SNAP 만 벌려 둘을 적는다.
 *  from 부터 들어 raised 에 다 들고, hit 에 닿아 held 까지 누른다. quick: 내려치는 데 걸리는 시간 */
export const hew = (from: number, raised: number, hit: number, held: number, quick = 0.1): Act['keys'] => [[from, 'chop', 0.62], [raised, 'chop', 0.86], [hit - quick - SNAP, 'chop', 0.97], [hit - quick, 'chop', 0], [hit, 'chop', 0.15], [held, 'chop', 0.28]];
/** 내려치는 무기가 향할 곳: 위로 들었다가(up) 닿을 때 앞을 지나 아래(low)로. end 까지 서서히 푼다 */
export const hewAt = (raised: number, hit: number, end: number, o: { k?: number; up?: number; low?: number; quick?: number } = {}) => (t: number): [number, number, number] => { const { k = 0.9, up = 1.5, low = -0.55, quick = 0.1 } = o; return [k * ramp(raised - 0.18, raised, t) * ramp(end, end - 0.35, t), up + (low - up) * ramp(hit - quick * 0.95, hit + 0.03, t), 0]; };

type Bend = Record<string, [number, number, number]>;
const swell = (a: number, b: number, c: number, d: number, t: number): number => ramp(a, b, t) * ramp(d, c, t);
/** 팔만 까딱하는 동작에 몸을 싣는다: at 앞에서 몸을 당겨 낮췄다가, at 에 한 발 밀어 넣고 천천히 거둔다. side 1 은 왼발, -1 은 오른발이 나간다.
 *  act 를 그대로 고쳐 돌려준다 (손·장치 자리는 act 로 찾으므로 새로 만들면 안 된다) */
export const press = (act: Act, k = 1, at = act.hit ?? 0.3, side = 1): Act => {
  const sway = act.sway, bend = act.bend, [front, back] = side > 0 ? ['l', 'r'] : ['r', 'l'];
  const coil = (t: number) => k * swell(at - 0.24, at - 0.1, at - 0.07, at, t), drive = (t: number) => k * swell(at - 0.07, at + 0.015, at + 0.12, at + 0.5, t);
  act.sway = (t) => { const s = sway?.(t) ?? {}, c = coil(t), d = drive(t); return { ...s, fwd: (s.fwd ?? 0) - 0.07 * c + 0.13 * d, up: (s.up ?? 0) - 0.02 * c - 0.03 * d, pitch: (s.pitch ?? 0) - 0.06 * c + 0.06 * d }; };
  act.bend = (t) => { const c = coil(t), d = drive(t), B: Bend = { ...bend?.(t) }; for (const [n, x] of [[`thigh_${front}`, -0.1 * c - 0.42 * d], [`calf_${front}`, 0.2 * c + 0.42 * d], [`thigh_${back}`, -0.16 * c + 0.2 * d], [`calf_${back}`, 0.3 * c + 0.06 * d], ['spine_01', -0.05 * c + 0.07 * d], ['Head', 0.05 * c - 0.1 * d]] as Array<[string, number]>) { const v = B[n]; B[n] = v ? [v[0] + x, v[1], v[2]] : [x, 0, 0]; } return B; };
  return act;
};
