/**
 * 긴 무기를 든 영웅(린네아·마렌·마그나)이 함께 쓰는 틀: 무기의 길을 정하면 두 손이 따라 쥐고, 서 있는 자세와 걷는 자세 사이를 빠르기에 맞춰 오간다.
 */
import * as THREE from 'three';
import type { Act } from './actor';
import { Held, type Grab, type Pose } from './evan';
import { ramp } from './forge';
import type { P3 } from './lady';
import type { Live } from './paint';
import { Arms, Feet, Pace } from './props';
import type { Doll, Suit } from './stage';

type Gear = (act: Act | null, at: number, dead: number, dt: number) => void;
/** 동작에 딸린 것: gun 무기의 길 · hand 손을 따로 두는 자리 · fx 영웅마다 읽는 값(0~1 들). open 은 왼손을 펴는 정도, free 는 발이 땅을 놓는 정도 */
export interface Play { gun?: (t: number, G: Pose) => void; hand?: (t: number, A: Arms) => void; fx?: (t: number) => Record<string, number> }
const PLAYS = new WeakMap<Act, Play>();
export const play = (a: Act, s: Play): Act => { PLAYS.set(a, s); return a; };
export interface Tick { act: Act | null; at: number; dead: number; dt: number; /** 달고 나서 흐른 초 */ T: number; /** 걷는 정도 0~1 · 빠르기(m/s) */ go: number; v: number; fx: Record<string, number> }
export interface Pole {
  right: Grab; left: Grab; /** 서 있을 때 · 걸을 때 (G 는 앞 단계의 자세를 담고 있다) */ stand: (G: Pose, T: number) => void; walk: (G: Pose, T: number, go: number) => void; /** 스킬을 쓰지 않을 때 빈손이 쉬는 자리 */ rest?: (A: Arms, T: number, go: number) => void; /** 쓰러짐 */ fall: Act;
  /** 무기를 만들어 o 에 달고, 화면마다 부를 일을 돌려준다 */ build: (o: { held: THREE.Group; root: THREE.Group; live: Live; doll: Doll; fig: Suit['fig']; arms: Arms; bin: Array<{ dispose(): void }> }) => (t: Tick) => void;
}
export const poleGear = (P: Pole) => (doll: Doll, fig: Suit['fig']): Gear => {
  const arms = new Arms(doll, fig), feet = new Feet(doll, fig), pace = new Pace(), held = new Held(doll, fig, arms, P.right, P.left), G = held.want, bin: Array<{ dispose(): void }> = [], tick = P.build({ held: held.o, root: doll.root as THREE.Group, live: doll.live, doll, fig, arms, bin }), none: Record<string, number> = {}; let T = 0, calm = 1;
  (doll.mesh.material as THREE.Material[])[0]?.addEventListener('dispose', () => { for (const b of bin) b.dispose(); });
  return (act, at, dead, dt) => {
    T += dt; const v = pace.step(doll.root, dt), go = ramp(0.2, 1.1, v), F = dead >= 0 ? PLAYS.get(P.fall) : act ? PLAYS.get(act) : undefined, t = dead >= 0 ? dead : at, sw = act?.sway?.(at), k = doll.root.scale.x; feet.ground = doll.root.position.y - (sw?.up ?? 0) * k; feet.step(dt, act && dead < 0 ? (1 - go) * (1 - Math.min(1, F?.fx?.(t).free ?? 0)) : 0); arms.begin();
    const fx = F?.fx?.(t) ?? none; P.stand(G, T); if (go > 0) P.walk(G, T, go); F?.gun?.(t, G); if (dead < 0) P.rest?.(arms, T, go); calm += ((F ? 0 : 1) - calm) * (1 - Math.exp(-dt * 6)); held.step(dt, dead >= 0 ? 22 : 45 - 34 * calm); doll.grasp?.(ramp(0.25, 0.85, held.now.l) || -Math.min(1, fx.open ?? 0)); F?.hand?.(t, arms); arms.step(dt, 60);
    tick({ act, at, dead, dt, T, go, v, fx });
  };
};
/** 처음과 끝 자세를 두 번 적지 않도록 */
export const REST = (p: P3, d: P3, u: P3, l = 0): [P3, P3, P3, number] => [p, d, u, l];
