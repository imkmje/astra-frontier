/**
 * 숲과 옛길의 괴수. 사람 뼈대 대신 다리 여섯 벌레 뼈대를 쓰고, 발은 하나하나 땅을 짚는다:
 * 몸이 나아가 발이 제자리에서 멀어지면 그 발만 들어 다음 자리로 옮긴다 (세 다리씩 번갈아).
 */
import * as THREE from 'three';
import { Blink, BLINK } from './blink';
import type { UnitState } from '../../engine/types';
import type { MotionSet } from '../../render3d/bodyMotion';
import type { Place } from './actor';
import { ball, M, ring, spike, sweep } from './bits';
import { uncrate } from './cargo';
import { Forge } from './forge';
import { tuft } from './kit';
import { newLive, paint, type Look } from './paint';
import type { Figure } from './rig';
import { order } from './smith';
import { shadeLag } from './shade';
import { meld } from './meld';
import { dollOf, type Doll, type Suit } from './stage';
import { shadeOn, shareAll } from './lean';
import type { Mats } from './velo';

type P3 = [number, number, number];
/** 다리: 뿌리·무릎·발목·발끝 (왼쪽, 설계 자리) */
type Leg = [P3, P3, P3];
interface Beast { /** 화면 배율: 설계 1 이 몇 m 인가 */ k: number; tall: number; legs: Leg[]; body: P3; head: P3; tail: P3; jaw: P3; build: (f: Forge, m: Mats) => void; /** 한 발이 옮겨 가는 거리와 시간 */ step: number; swift: number; hit: number; spit?: boolean }
const PI = Math.PI, ease = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); }, hump = (x: number) => Math.sin(PI * Math.min(1, Math.max(0, x)));

/** 뼈: 몸 · 머리 · 꼬리(배) · 두 턱 · 다리마다 넓적다리와 정강이 */
function skeleton(B: Beast): Figure {
  const names = ['body', 'head', 'tail', 'jaw_l', 'jaw_r'], parent = [-1, 0, 0, 1, 1], w: THREE.Vector3[] = [new THREE.Vector3(...B.body), new THREE.Vector3(...B.head), new THREE.Vector3(...B.tail), new THREE.Vector3(...B.jaw), new THREE.Vector3(-B.jaw[0], B.jaw[1], B.jaw[2])];
  for (const s of [1, -1]) B.legs.forEach((L, i) => { const e = s > 0 ? 'l' : 'r'; names.push(`hip${i}_${e}`, `shin${i}_${e}`); parent.push(0, names.length - 2); w.push(new THREE.Vector3(L[0][0] * s, L[0][1], L[0][2]), new THREE.Vector3(L[1][0] * s, L[1][1], L[1][2])); });
  const world = w.map((p) => new THREE.Matrix4().makeTranslation(p)), id = (b: string) => { const i = names.indexOf(b); if (i < 0) throw new Error(`뼈 없음 ${b}`); return i; };
  return { rig: { fingers: [], head: { fingers: { fist: [], open: [] } } } as unknown as Figure['rig'], names, parent, world, inv: world.map((m) => m.clone().invert()), restP: w.map((p, i) => (parent[i] < 0 ? p.clone() : p.clone().sub(w[parent[i]]))), restQ: w.map(() => new THREE.Quaternion()), at: (b) => w[id(b)], id, skin: [], hand: 'fist' };
}
/** 마디진 다리 하나 (왼쪽): 두 마디와 갈고리 발톱 */
function leg(f: Forge, i: number, L: Leg, r: number, hard: THREE.Material, soft: THREE.Material, glow: THREE.Material | null): void {
  const [a, b, c] = L, mid = (p: P3, q: P3, t: number, y = 0): P3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + y, p[2] + (q[2] - p[2]) * t], h = `hip${i}_l`, s = `shin${i}_l`, o = { seg: 14, sec: undefined };
  f.part(sweep([a, mid(a, b, 0.4, r * 0.5), b], [[r * 0.62, r * 0.62], [r * 0.7, r * 0.7], [r * 0.5, r * 0.5]], o), soft, h); f.part(sweep([mid(a, b, 0.12, r * 0.45), mid(a, b, 0.5, r * 0.95), mid(a, b, 1.03, r * 0.3)], [[r * 0.75, r * 0.5], [r * 1.0, r * 0.72], [r * 0.5, r * 0.42]], o), hard, h);
  f.part(ball(r * 0.62, r * 0.62, r * 0.62, 14), hard, s, b); if (glow) f.part(ring(r * 0.56, r * 0.09, 18), glow, s, M(b, [0, Math.atan2(b[0] - a[0], b[2] - a[2]), 0]));
  f.part(sweep([mid(b, c, 0.02), mid(b, c, 0.35, r * 0.25), mid(b, c, 0.8), c], [[r * 0.5, r * 0.5], [r * 0.62, r * 0.55], [r * 0.3, r * 0.3], [r * 0.04, r * 0.04]], o), hard, s); for (const t of [0.3, 0.52, 0.72]) { const p = mid(b, c, t, r * 0.2), n = b[0] - a[0] > 0 ? 1 : -1; f.part(spike([p, [p[0] + n * r * 0.7, p[1] + r * 0.5, p[2]], [p[0] + n * r * 1.3, p[1] + r * 0.55, p[2] - r * 0.2]], r * 0.2, 0.8, 6), hard, s); }
}
/** 등을 덮는 겹겹의 껍질: 앞에서 뒤로 n 장 */
function shell(f: Forge, bone: string, mat: THREE.Material, rim: THREE.Material | null, at: P3, size: P3, n: number, lap = 0.42): void {
  for (let i = n - 1; i >= 0; i--) { const t = n > 1 ? i / (n - 1) : 0, z = at[2] + size[2] * (0.5 - t), w = size[0] * (0.62 + 0.38 * Math.sin(PI * (0.18 + t * 0.68))), h = size[1] * (0.62 + 0.38 * Math.sin(PI * (0.22 + t * 0.62))), d = size[2] * lap;
    const g = new THREE.SphereGeometry(1, 34, 16, 0, PI * 2, 0, PI * 0.54).scale(w, h, d), p = g.attributes.position as THREE.BufferAttribute; for (let k = 0; k < p.count; k++) { const x = p.getX(k) / w, y = p.getY(k), q = p.getZ(k) / d; p.setY(k, y + h * (0.05 * Math.exp(-((x / 0.09) ** 2)) - 0.03 * Math.exp(-(((Math.abs(x) - 0.45) / 0.07) ** 2)))); p.setZ(k, p.getZ(k) - d * 0.35 * x * x * (q < 0 ? 1 : 0.3)); } g.computeVertexNormals();
    f.part(g, mat, bone, M([at[0], at[1], z], [-0.2 + t * 0.62, 0, 0])); if (rim) f.part(new THREE.TorusGeometry(1, 0.02, 6, 44, PI).scale(w * 1.005, h * 1.0, 0.5), rim, bone, M([at[0], at[1] - h * 0.02, z - d * 0.42], [-0.2 + t * 0.62 - 0.3, 0, 0])); }
}
const eyes = (f: Forge, m: THREE.Material, l: Array<[number, number, number, number]>): void => { for (const [x, y, z, r] of l) for (const s of [1, -1]) f.part(ball(r, r * 0.8, r * 0.8, 10), m, 'head', [x * s, y, z]); };

/* 갑각 수호충: 뿔 달린 딱정벌레. 보랏빛 껍질 사이로 불빛이 샌다 */
function carapace(f: Forge, m: Mats): void {
  const hard = m({ color: 0x54407a, kind: 'scale', rough: 0.3, metal: 0.35, freq: 16, bump: 2.4, coat: 0.6, crack: { freq: 2.2, w: 0.035, color: 0xc07bff, glow: 2.2, spread: 0.62, dark: 0.4 } }), dark = m({ color: 0x2a2038, kind: 'scale', rough: 0.42, metal: 0.3, freq: 24, bump: 2 }), flesh = m({ color: 0x8a4a66, kind: 'hide', rough: 0.55, freq: 20, bump: 2 }), glow = m({ color: 0xc58bff, kind: 'glow', glow: 2.6 }), horn = m({ color: 0xc9b8a0, kind: 'stone', rough: 0.4, freq: 30, bump: 1.4 });
  f.part(ball(0.62, 0.4, 0.95, 30), flesh, 'body', [0, 0.72, -0.05]); f.part(ball(0.5, 0.34, 0.5, 24), flesh, 'tail', [0, 0.72, -0.95]); shell(f, 'body', hard, null, [0, 0.72, 0.08], [0.88, 0.72, 1.25], 4, 0.4); shell(f, 'tail', hard, null, [0, 0.72, -0.98], [0.66, 0.52, 0.6], 2, 0.5);
  f.part(ball(0.34, 0.28, 0.34, 24), dark, 'head', [0, 0.68, 1.12]); f.part(new THREE.SphereGeometry(1, 28, 14, 0, PI * 2, 0, PI * 0.5).scale(0.46, 0.32, 0.4), hard, 'head', M([0, 0.72, 1.06], [0.4, 0, 0])); f.part(sweep([[0, 0.88, 1.26], [0, 1.08, 1.6], [0, 1.42, 1.78], [0, 1.72, 1.7]], [[0.13, 0.16], [0.1, 0.12], [0.07, 0.08], [0.01, 0.01]], { seg: 20, up: [1, 0, 0] }), horn, 'head'); for (const s of [1, -1]) { f.part(spike([[s * 0.24, 0.9, 1.2], [s * 0.4, 1.06, 1.42], [s * 0.38, 1.26, 1.58]], 0.07, 1, 8), horn, 'head'); f.part(sweep([[s * 0.16, 0.56, 1.32], [s * 0.36, 0.5, 1.58], [s * 0.16, 0.46, 1.84]], [[0.08, 0.06], [0.085, 0.055], [0.012, 0.012]], { seg: 14 }), horn, s > 0 ? 'jaw_l' : 'jaw_r'); }
  eyes(f, glow, [[0.2, 0.74, 1.4, 0.045], [0.27, 0.68, 1.33, 0.032], [0.13, 0.8, 1.42, 0.028]]); const k = f.mark(); CARA.legs.forEach((L, i) => leg(f, i, L, 0.13, dark, flesh, glow)); f.mirror(k);
}
/* 산성 포자충: 긴 다리로 선 독주머니. 부푼 배가 초록으로 빛난다 */
function spitter(f: Forge, m: Mats): void {
  const hard = m({ color: 0x4c5a34, kind: 'scale', rough: 0.36, metal: 0.2, freq: 22, bump: 2.2, coat: 0.5 }), dark = m({ color: 0x262b1e, kind: 'scale', rough: 0.45, metal: 0.2, freq: 28, bump: 2 }), sac = m({ color: 0x5f8f2a, kind: 'hide', rough: 0.2, freq: 12, bump: 1.6, coat: 1, crack: { freq: 3.4, w: 0.12, color: 0xb6ff3a, glow: 1.0, spread: 0.7, dark: 0.8 } }), glow = m({ color: 0xc4ff4a, kind: 'glow', glow: 2.4 }), bone = m({ color: 0xcfc7a6, kind: 'stone', rough: 0.45, freq: 34 });
  f.part(ball(0.3, 0.26, 0.5, 24), dark, 'body', [0, 0.98, 0.1]); shell(f, 'body', hard, null, [0, 0.98, 0.14], [0.38, 0.36, 0.62], 3, 0.45); f.part(sweep([[0, 1.0, -0.25], [0, 1.16, -0.55], [0, 1.4, -0.7]], [[0.2, 0.18], [0.15, 0.14], [0.22, 0.2]], { seg: 14 }), dark, 'tail');
  f.part(ball(0.52, 0.5, 0.62, 34), sac, 'tail', [0, 1.62, -0.72]); for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2, e = 0.35 + (i % 3) * 0.28, x = Math.cos(a) * Math.cos(e) * 0.52, y = Math.sin(e) * 0.5, z = Math.sin(a) * Math.cos(e) * 0.62; f.part(ball(0.1 + (i % 2) * 0.04, 0.09 + (i % 2) * 0.04, 0.1 + (i % 2) * 0.04, 14), sac, 'tail', [x, 1.62 + y, -0.72 + z]); } for (const s of [1, -1]) for (let i = 0; i < 3; i++) f.part(sweep([[s * 0.1, 1.2, -0.4 - i * 0.2], [s * (0.5 - i * 0.03), 1.42, -0.42 - i * 0.24], [s * 0.46, 1.86, -0.48 - i * 0.22], [s * 0.12, 2.14, -0.5 - i * 0.18]], [[0.05, 0.04], [0.06, 0.045], [0.045, 0.035], [0.01, 0.01]], { seg: 16 }), hard, 'tail');
  f.part(ball(0.2, 0.18, 0.28, 20), dark, 'head', [0, 1.02, 0.76]); f.part(new THREE.SphereGeometry(1, 24, 12, 0, PI * 2, 0, PI * 0.5).scale(0.26, 0.2, 0.32), hard, 'head', M([0, 1.05, 0.74], [0.35, 0, 0])); f.part(sweep([[0, 0.98, 0.92], [0, 0.94, 1.1], [0, 0.93, 1.24]], [[0.12, 0.11], [0.09, 0.085], [0.13, 0.12]], { seg: 10 }), dark, 'head'); f.part(ball(0.1, 0.09, 0.03, 14), glow, 'head', [0, 0.93, 1.235]); for (const s of [1, -1]) f.part(spike([[s * 0.1, 0.94, 1.04], [s * 0.24, 0.88, 1.24], [s * 0.12, 0.82, 1.42]], 0.045, 0.8, 7), bone, s > 0 ? 'jaw_l' : 'jaw_r');
  eyes(f, glow, [[0.13, 1.12, 0.96, 0.034], [0.18, 1.06, 0.92, 0.026], [0.07, 1.16, 0.95, 0.022]]); f.part(tuft(90, (_i, r) => { const a = r() * PI * 2; return { p: [Math.cos(a) * 0.2, 1.04 + r() * 0.12, 0.42 + Math.sin(a) * 0.12], d: [Math.cos(a), 0.7, Math.sin(a) * 0.6], len: 0.1 + r() * 0.1, r: 0.012 }; }), dark, 'body'); const k = f.mark(); SPIT.legs.forEach((L, i) => leg(f, i, L, 0.085, hard, dark, null)); f.mirror(k);
}
/* 대턱 거수: 옛길을 지키는 산 같은 짐승. 몸보다 큰 두 턱 */
function maw(f: Forge, m: Mats): void {
  const hard = m({ color: 0x3c3550, kind: 'scale', rough: 0.4, metal: 0.25, freq: 9, bump: 4, coat: 0.35, crack: { freq: 1.5, w: 0.05, color: 0xff9a3c, glow: 2.8, spread: 0.55, dark: 0.35 } }), dark = m({ color: 0x1d1826, kind: 'scale', rough: 0.5, metal: 0.2, freq: 14, bump: 3 }), flesh = m({ color: 0x6e3148, kind: 'hide', rough: 0.5, freq: 12, bump: 3 }), glow = m({ color: 0xffa64a, kind: 'glow', glow: 3 }), horn = m({ color: 0xd8c9ac, kind: 'stone', rough: 0.42, freq: 16, bump: 2.2 });
  f.part(ball(0.74, 0.58, 1.0, 34), flesh, 'body', [0, 1.02, -0.1]); f.part(ball(0.56, 0.44, 0.62, 28), flesh, 'tail', [0, 0.96, -1.05]); shell(f, 'body', hard, null, [0, 1.06, 0.02], [0.98, 0.84, 1.35], 4, 0.42); shell(f, 'tail', hard, null, [0, 0.98, -1.12], [0.74, 0.6, 0.72], 3, 0.42);
  for (let i = 0; i < 7; i++) { const t = i / 6, z = 0.62 - t * 1.75, y = 1.74 + Math.sin(PI * (0.25 + t * 0.55)) * 0.22 - t * 0.28, h = 0.62 * Math.sin(PI * (0.2 + t * 0.66)) + 0.12; f.part(sweep([[0, y - 0.12, z], [0, y + h * 0.5, z - 0.1], [0, y + h, z - 0.36]], [[0.075, 0.17], [0.05, 0.11], [0.006, 0.01]], { seg: 12, up: [1, 0, 0] }), horn, i < 5 ? 'body' : 'tail'); for (const s of [1, -1]) if (i % 2 === 0) f.part(spike([[s * 0.5, y - 0.24, z], [s * 0.74, y - 0.02, z - 0.1], [s * 0.84, y + 0.22, z - 0.28]], 0.09, 0.9, 8), horn, i < 5 ? 'body' : 'tail'); }
  f.part(ball(0.52, 0.42, 0.5, 30), dark, 'head', [0, 0.98, 1.1]); f.part(new THREE.SphereGeometry(1, 32, 16, 0, PI * 2, 0, PI * 0.5).scale(0.62, 0.44, 0.56), hard, 'head', M([0, 1.04, 1.04], [0.38, 0, 0])); f.part(ball(0.3, 0.2, 0.16, 20), glow, 'head', [0, 0.84, 1.46]); for (let i = 0; i < 9; i++) { const a = (i - 4) / 4; f.part(spike([[a * 0.32, 1.02 - Math.abs(a) * 0.05, 1.5 - a * a * 0.12], [a * 0.31, 0.9, 1.62 - a * a * 0.12], [a * 0.28, 0.78, 1.6 - a * a * 0.12]], 0.04, 1, 6), horn, 'head'); }
  for (const s of [1, -1]) { f.part(sweep([[s * 0.36, 0.86, 1.3], [s * 0.86, 0.8, 1.72], [s * 0.86, 0.74, 2.3], [s * 0.36, 0.7, 2.66], [s * 0.05, 0.68, 2.68]], [[0.17, 0.14], [0.19, 0.12], [0.15, 0.09], [0.08, 0.05], [0.008, 0.008]], { seg: 28 }), horn, s > 0 ? 'jaw_l' : 'jaw_r'); for (const [x, z, l] of [[0.72, 1.86, 0.26], [0.7, 2.14, 0.22], [0.56, 2.38, 0.17]]) f.part(spike([[s * x, 0.76, z], [s * (x - l * 0.6), 0.74, z + 0.02], [s * (x - l), 0.72, z + 0.06]], 0.055, 0.8, 6), horn, s > 0 ? 'jaw_l' : 'jaw_r'); f.part(spike([[s * 0.36, 1.36, 0.98], [s * 0.62, 1.68, 1.06], [s * 0.66, 2.02, 1.34]], 0.11, 0.9, 9), horn, 'head'); }
  eyes(f, glow, [[0.26, 1.16, 1.48, 0.055], [0.36, 1.08, 1.4, 0.042], [0.17, 1.24, 1.47, 0.034], [0.43, 1.0, 1.32, 0.03]]); const k = f.mark(); MAW.legs.forEach((L, i) => leg(f, i, L, 0.2, hard, flesh, glow)); f.mirror(k);
}
const CARA: Beast = { k: 3.1, tall: 5.4, body: [0, 0.72, 0], head: [0, 0.72, 0.92], tail: [0, 0.74, -0.6], jaw: [0.16, 0.56, 1.32], legs: [[[0.44, 0.62, 0.52], [0.98, 0.92, 0.86], [1.32, 0, 1.14]], [[0.5, 0.62, 0.02], [1.12, 0.94, 0.02], [1.5, 0, 0.02]], [[0.44, 0.62, -0.48], [0.98, 0.92, -0.84], [1.3, 0, -1.2]]], build: carapace, step: 0.42, swift: 0.13, hit: 0.3 };
const SPIT: Beast = { k: 2.9, tall: 6.4, body: [0, 0.98, 0], head: [0, 1.0, 0.56], tail: [0, 1.0, -0.26], jaw: [0.1, 0.94, 1.04], legs: [[[0.2, 0.94, 0.36], [0.74, 1.5, 0.72], [1.12, 0, 1.06]], [[0.24, 0.94, 0.06], [0.88, 1.52, 0.08], [1.34, 0, 0.1]], [[0.2, 0.94, -0.22], [0.76, 1.5, -0.6], [1.14, 0, -1.0]]], build: spitter, step: 0.5, swift: 0.13, hit: 0.32, spit: true };
const MAW: Beast = { k: 5.2, tall: 13, body: [0, 1.02, 0], head: [0, 1.04, 0.82], tail: [0, 1.02, -0.72], jaw: [0.36, 0.86, 1.3], legs: [[[0.54, 0.92, 0.5], [1.14, 1.34, 0.9], [1.5, 0, 1.22]], [[0.6, 0.92, -0.06], [1.32, 1.36, -0.06], [1.74, 0, -0.06]], [[0.54, 0.92, -0.6], [1.16, 1.34, -1.0], [1.5, 0, -1.4]]], build: maw, step: 0.5, swift: 0.17, hit: 0.42 };
export const BEAST_LOOKS: Record<string, Beast> = { en_carapace: CARA, en_spitter: SPIT, cd_maw: MAW };

const made = new Map<string, Suit>();
/** keep: 지은 것을 간직하나 (일꾼은 지어서 넘기고 나면 쥐고 있지 않는다) */
export function beastSuit(id: string, fine = 1, keep = true): Suit {
  const key = `${id}|${fine}`, old = made.get(key); if (old) return old; const B = BEAST_LOOKS[id], fig = skeleton(B), f = new Forge(fig, fine), looks: Array<[THREE.Material, Look]> = []; B.build(f, (l) => { const q = new THREE.MeshBasicMaterial(); looks.push([q, l]); return q; });
  const { geo, mats, tris } = f.done(), list = mats.map((q) => looks.find(([a]) => a === q)![1]), s: Suit = { fig, geo, tris, looks: list, mats: (live) => list.map((l) => paint(l, live)) }; if (keep) made.set(key, s); return s;
}
/** 사람 키로 잰 1 m 가 판에서 차지하는 길이. 괴수의 어긋남을 영웅과 같은 크기로 맞춘다 */
const BODY = 5.75;
/** 괴수의 몸을 일꾼에게 맡겨 둔다 (error: 영웅의 몸과 같은 어긋남, m). 일꾼이 못 지으면 전장에 세울 때 직접 짓는다 */
export const beastsReady = (fine: number, error: number): Promise<unknown> => Promise.all(Object.keys(BEAST_LOOKS).map(async (id) => {
  const key = `${id}|${fine}`; if (made.has(key)) return; const b = (await order({ kind: 'beast', id, fine, error: error * BODY / BEAST_LOOKS[id].k }))?.body; if (!b || made.has(key)) return;
  made.set(key, { fig: skeleton(BEAST_LOOKS[id]), geo: uncrate(b.geo), shade: b.shade && uncrate(b.shade), tris: b.tris, looks: b.looks, mats: (live) => b.looks.map((l) => paint(l, live)) });
}));

interface Foot { now: THREE.Vector3; from: THREE.Vector3; to: THREE.Vector3; at: number; home: THREE.Vector3; hip: number; knee: number; l1: number; l2: number; /** 엉덩이에서 발끝까지 가장 가까울 수 있는 거리. 이보다 접으면 두 마디가 엇갈려 다리가 몸속으로 뒤집힌다 */ least: number; d1: THREE.Vector3; d2: THREE.Vector3; side: number; group: number }
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _i = new THREE.Matrix4(), _x = new THREE.Vector3(1, 0, 0), _y = new THREE.Vector3(0, 1, 0), _z = new THREE.Vector3(0, 0, 1);
/** 무릎은 50도까지만 접힌다. 서 있을 때부터 많이 접은 다리는 그 자세의 8할까지 */
export const leastOf = (l1: number, l2: number, stand: number): number => Math.min(stand * 0.8, Math.sqrt(l1 * l1 + l2 * l2 - 2 * l1 * l2 * Math.cos(0.87)));
/** 살아 움직이는 괴수 한 마리 */
export class Creature {
  readonly group = new THREE.Group(); readonly doll: Doll; private lag: (k: number) => void; private feet: Foot[] = []; private last: { x: number; z: number; t: number } | null = null; private speed = 0; private yaw = 0; private rec = 0; private turn = 0; private hitAt = -9; private n = 0; private sore = -9; private flash = 0; private lean = 0; private blink = new Blink(); /** 저마다 다른 숨과 버릇의 박자 */ beat = 0; seen = -1; isDead = false;
  constructor(id: string, fine: number, private B = BEAST_LOOKS[id]) {
    const s = beastSuit(id, fine), fig = s.fig; this.doll = dollOf(s, newLive()); this.group.add(this.doll.root); if (s.shade) shadeOn(this.doll.mesh, s.shade); shareAll(this.group); meld(this.doll.mesh); this.lag = shadeLag(this.doll, this.group);
    for (const e of [1, -1]) B.legs.forEach((L, i) => { const p = L.map(([x, y, z]) => new THREE.Vector3(x * e, y, z)), n = e > 0 ? 'l' : 'r'; this.feet.push({ now: new THREE.Vector3(), from: new THREE.Vector3(), to: new THREE.Vector3(), at: -9, home: p[2], hip: fig.id(`hip${i}_${n}`), knee: fig.id(`shin${i}_${n}`), l1: p[0].distanceTo(p[1]), l2: p[1].distanceTo(p[2]), least: leastOf(p[0].distanceTo(p[1]), p[1].distanceTo(p[2]), p[0].distanceTo(p[2])), d1: p[1].clone().sub(p[0]).normalize(), d2: p[2].clone().sub(p[1]).normalize(), side: e, group: (i + (e > 0 ? 0 : 1)) % 2 }); });
  }
  update(u: UnitState | null, p: Place, t: number, o: { flash?: number; dead?: number; out?: number } = {}): void {
    const { B, doll } = this, out = o.out ?? 1, low = out < 1 ? 1 - ease(Math.max(0, out - 0.45) / 0.55) : 0, k = B.k * (out < 1 ? 0.62 + 0.38 * ease(out) : 1), dead = o.dead ?? -1, L = this.last, dt = L ? Math.min(0.1, Math.max(0, t - L.t)) : 0, jump = !L || t - L.t > 0.5 || Math.hypot(p.x - L.x, p.z - L.z) > 2 * k; const d = L ? Math.hypot(p.x - L.x, p.z - L.z) : 0; if (dt > 0 && !jump) this.speed += (d / dt / k - this.speed) * (1 - Math.exp(-dt * 10)); this.last = { x: p.x, z: p.z, t }; this.seen = t; this.group.visible = true; this.isDead = dead >= 0;
    // 공격: 뒤로 웅크렸다가 덮친다
    // a: -1 웅크림 ~ 1 덮침. 규칙이 피해를 넣는 때(친 바로 뒤)에 몸이 끝까지 나가 있도록, 치기 0.09초 앞부터 튀어나간다. 거둘 때는 한 번 되밀렸다가 제자리로 온다
    let a = 0, wince = 0; if (u) {
      if (u.recoil > this.rec + 0.2) { this.hitAt = t; this.n++; } this.rec = u.recoil; const since = t - this.hitAt, left = u.cooldown, back = Math.min(1, (since - 0.12) / 0.62);
      if (since < 0.74) a = since < 0.12 ? 1 : (1 - ease(back)) - 0.16 * hump(Math.max(0, back * 1.6 - 0.6)); else if (u.targetUid !== null && left > 0 && left < B.hit) a = left > 0.09 ? -ease((B.hit - left) / (B.hit - 0.16)) : -1 + 2 * ease(1 - left / 0.09);
      if (u.hitFlash > this.flash + 0.04 && t - this.sore > 0.45) this.sore = t; this.flash = u.hitFlash; const w = (t - this.sore) / 0.32; if (w < 1) wince = Math.sin(PI * Math.sqrt(w)) * (B.tall > 12 ? 0.4 : 1);
    } const spin = L ? Math.atan2(Math.sin(p.yaw - this.yaw), Math.cos(p.yaw - this.yaw)) / Math.max(dt, 1 / 120) : 0; this.yaw = p.yaw; if (dt > 0) this.lean += (Math.max(-1, Math.min(1, spin / 5)) - this.lean) * (1 - Math.exp(-dt * 8));
    // 덮칠 때마다 다른 쪽 어깨부터 나간다
    const hand = this.n % 2 ? 1 : -1, wt = t + this.beat, fallTo = this.beat % 2 > 1 ? 1 : -1;
    const S = doll.root, yaw = p.yaw + PI / 2, D = dead >= 0 ? ease(dead / 0.5) : 0, breath = Math.sin(wt * 1.7) * 0.016, bob = Math.sin(wt * 13) * 0.018 * Math.min(1, this.speed), down = -0.52 * B.body[1] * D - 0.3 * B.body[1] * low, lunge = a * (B.spit ? -0.1 : 0.3), crouch = a < 0 ? a * 0.16 : -a * 0.05;
    S.position.set(p.x, p.y, p.z); S.scale.setScalar(k); S.quaternion.setFromAxisAngle(_y, yaw); S.updateMatrixWorld(true);
    const bn = (n: string) => doll.bones[doll.mesh.skeleton.bones.findIndex((b) => b.name === n)], body = bn('body'), head = bn('head'), tail = bn('tail');
    body.position.set(B.body[0], B.body[1] + breath + bob + crouch + down, B.body[2] + lunge - 0.09 * wince); body.quaternion.setFromAxisAngle(_x, a * (B.spit ? -0.14 : 0.12) + p.pitch * 0.4 - 0.09 * wince + 0.1 * D).multiply(_q.setFromAxisAngle(_z, Math.sin(wt * 6.5) * 0.025 * Math.min(1, this.speed) - this.lean * 0.07 + fallTo * 0.3 * D)).multiply(_q.setFromAxisAngle(_y, B.spit ? 0 : hand * a * 0.1));
    head.quaternion.setFromAxisAngle(_x, (B.spit ? -a * 0.3 : a < 0 ? a * 0.42 : -a * 0.18) + Math.sin(wt * 1.1) * 0.04 - 0.16 * wince + 0.35 * D).multiply(_q.setFromAxisAngle(_y, Math.sin(wt * 0.6) * 0.12 * (1 - D) * (this.speed < 0.2 ? 1 : 0.2) + this.lean * 0.18)); tail.quaternion.setFromAxisAngle(_x, (B.spit ? -a * 0.5 : a * 0.1) + Math.sin(wt * 1.5 + 1) * 0.035 - 0.25 * D); const puff = B.spit ? 1 + Math.sin(wt * 2.2) * 0.02 + (a < 0 ? -a * 0.1 : -a * 0.08) : 1; tail.scale.setScalar(puff);
    const jaw = (a < 0 ? -a * 0.55 : a > 0 ? 0.3 - 0.62 * Math.min(1, a * 1.4) : 0) + Math.max(0, Math.sin(wt * 2.3)) * 0.05 + 0.3 * D; bn('jaw_l').quaternion.setFromAxisAngle(_y, jaw); bn('jaw_r').quaternion.setFromAxisAngle(_y, -jaw); S.updateMatrixWorld(true);
    // 발: 제자리에서 멀어지면 들어 옮긴다. 두 무리가 번갈아
    const m = S.matrixWorld, far = (f: Foot) => { _a.copy(f.home).applyMatrix4(m); return Math.hypot(_a.x - f.now.x, _a.z - f.now.z) / k; };
    if (dead < 0 && !jump && this.feet.every((f) => t - f.at >= B.swift)) { const lim = this.speed > 0.15 ? B.step * 0.28 : 0.14, g = [this.turn, 1 - this.turn].find((q) => this.feet.some((f) => f.group === q && far(f) > lim)); if (g !== undefined) { for (const f of this.feet) if (f.group === g) { f.at = t; f.from.copy(f.now); } this.turn = 1 - g; } }
    const fx = Math.sin(yaw), fz = Math.cos(yaw), lead = Math.min(0.5, this.speed * B.swift * 1.6) * k; _i.copy(body.matrixWorld);
    for (const f of this.feet) {
      const home = _a.copy(f.home).applyMatrix4(m); if (jump) { f.now.copy(home); f.at = -9; f.to.copy(home); }
      const q = (t - f.at) / B.swift; if (q < 1) { f.to.set(home.x + fx * lead, home.y, home.z + fz * lead); f.now.lerpVectors(f.from, f.to, ease(q)); f.now.y += hump(q) * 0.3 * k; } else f.now.y = home.y;
      const goal = _b.copy(f.now); if (D > 0) { _c.copy(f.home).multiply(_d.set(0.62, 1, 0.7)).setY(0.12 + 0.3 * D * (f.group ? 1 : 0.5)).applyMatrix4(m); goal.lerp(_c, D); }
      this.bend(f, goal, k);
    }
    this.lag(k); const V = doll.live; V.uTime.value = t; V.uFlash.value = this.blink.step((o.flash ?? 0) * BLINK.plain, t); V.uHeat.value += ((dead >= 0 ? Math.max(0.03, 1 - dead * 1.6) : 1 + Math.max(0, -a) * 1.6) - V.uHeat.value) * (1 - Math.exp(-dt * 12));
  }
  /** 두 마디를 접어 발끝을 자리에 놓는다. 무릎은 늘 위·바깥으로 */
  private bend(f: Foot, goal: THREE.Vector3, k: number): void {
    const B = this.doll.bones, hip = B[f.hip], knee = B[f.knee], h = _c.setFromMatrixPosition(hip.matrixWorld), inv = _i.copy(this.doll.root.matrixWorld).invert(), H = h.applyMatrix4(inv).clone(), G = goal.applyMatrix4(inv).clone(), v = G.clone().sub(H), dist = Math.max(f.least, Math.min(v.length(), (f.l1 + f.l2) * 0.998)); void k; v.normalize();
    const c = Math.min(1, Math.max(-1, (f.l1 ** 2 + dist ** 2 - f.l2 ** 2) / (2 * f.l1 * dist))), out = new THREE.Vector3(f.side * 0.35, 1, 0).addScaledVector(v, -(f.side * 0.35 * v.x + v.y)).normalize(), K = H.clone().addScaledVector(v, f.l1 * c).addScaledVector(out, f.l1 * Math.sqrt(1 - c * c)), F = H.clone().addScaledVector(v, dist);
    const pq = hip.parent!.quaternion.clone(), q1 = turnTo(f.d1, f.d2, K.clone().sub(H).normalize(), F.clone().sub(K).normalize(), true), q2 = turnTo(f.d2, f.d1, F.clone().sub(K).normalize(), K.clone().sub(H).normalize(), false);
    hip.quaternion.copy(pq.clone().invert().multiply(q1)); knee.quaternion.copy(q1.clone().invert().multiply(q2)); hip.updateMatrixWorld(true);
  }
  dispose(): void { this.group.removeFromParent(); for (const m of this.doll.mesh.material as THREE.Material[]) m.dispose(); this.doll.mesh.skeleton.dispose(); }
}
/** 처음 방향(a, 접힌 면은 b)이 새 방향(A, B)이 되는 회전 */
function turnTo(a: THREE.Vector3, b: THREE.Vector3, A: THREE.Vector3, Bv: THREE.Vector3, first: boolean): THREE.Quaternion {
  const base = (d: THREE.Vector3, e: THREE.Vector3) => { const n = first ? new THREE.Vector3().crossVectors(d, e) : new THREE.Vector3().crossVectors(e, d); if (n.lengthSq() < 1e-8) n.set(0, 0, 1); n.normalize(); return new THREE.Matrix4().makeBasis(d, new THREE.Vector3().crossVectors(n, d), n); };
  return new THREE.Quaternion().setFromRotationMatrix(base(A, Bv).multiply(base(a, b).transpose()));
}

/** 괴수 떼를 맡는다 */
export class Den {
  private pen = new Map<number, { c: Creature; at: Place; id: string }>(); private scene: THREE.Scene | null = null;
  /** out: 별문에서 나온 만큼 0~1. 문 안에서는 몸을 옹송그렸다가 나오며 펴진다 */
  constructor(private fine: number, private out: (uid: number) => number = () => 1, /** 몸 가장자리의 빛: 어느 편인지 */ private rim: (u: UnitState) => number = () => 0xffd27a) { for (const id of Object.keys(BEAST_LOOKS)) beastSuit(id, fine); }
  enter(scene: THREE.Scene): void { this.scene = scene; }
  readonly hooks: Partial<MotionSet> = {
    owns: (id) => id in BEAST_LOOKS, tallOf: (id) => BEAST_LOOKS[id].tall,
    place: (u, at, _n, t) => { let e = this.pen.get(u.uid); if (!e) { if (!this.scene) return; const c = new Creature(u.defId, this.fine); c.beat = (u.uid * 2.63) % 7; c.doll.live.uRim.value.set(this.rim(u)); this.scene.add(c.group); this.pen.set(u.uid, e = { c, id: u.defId, at: { ...at, tall: 1 } }); } Object.assign(e.at, at); e.c.update(u, e.at, t, { flash: Math.min(1, u.hitFlash / 0.12), out: this.out(u.uid) }); },
    fallen: (uid, sec, floor, _n, t) => { const e = this.pen.get(uid); if (!e) return; e.c.doll.live.uMelt.value = Math.min(1.1, Math.max(0, sec - 1.5) / 0.5 * 1.1); e.c.update(null, { ...e.at, y: floor }, t, { dead: sec }); },
  };
  sweep(t: number): void { for (const [id, e] of this.pen) if (e.c.seen !== t) { e.c.group.visible = false; if (t - e.c.seen > 3) { e.c.dispose(); this.pen.delete(id); } } }
  dispose(): void { for (const e of this.pen.values()) e.c.dispose(); this.pen.clear(); }
}
