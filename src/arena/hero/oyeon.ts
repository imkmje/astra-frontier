/**
 * 오연: 죽어서도 종을 놓지 못한 늙은 종지기의 넋. 머리부터 발끝까지 헤진 잿빛 베에 싸였고, 얼굴 자리는 그늘진 구멍뿐이다.
 * 가슴에 굵은 삼밧줄을 엇걸고, 그 끝에 매인 푸른 녹의 장례 종이 왼 어깨 뒤에 떠서 한 박자 늦게 흔들린다. 발은 없고 옷자락이 안개로 풀린다.
 */
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Act, Moves } from './actor';
import { ball, ring, sweep, turn } from './bits';
import type { ClothSpec } from './cloth';
import { ramp, type Forge } from './forge';
import { Kit, PI, tuft } from './kit';
import { paint, type Look } from './paint';
import type { Doll, Suit } from './stage';
import type { Mats } from './velo';

type P3 = [number, number, number];
const V = () => new THREE.Vector3(), mix = (a: number, b: number, t: number) => a + (b - a) * t, gs = (x: number, w: number) => Math.exp(-((x / w) ** 2)), rnd = (i: number) => { const z = Math.sin(i * 91.7 + 3.1) * 4375.5; return z - Math.floor(z); };
/** a 에서 b 까지 차오르고 c 에서 d 까지 빠진다 */
const hump = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t);

const GAUZE: Look = { color: 0x8a8f8f, kind: 'cloth', rough: 0.96, freq: 210, bump: 1.5 }, HEMP: Look = { color: 0x5e4a32, kind: 'cloth', rough: 1, freq: 260, bump: 2 }, BRONZE: Look = { color: 0x3b5649, kind: 'stone', rough: 0.55, metal: 0.4, freq: 34, bump: 0.9 }, IRON: Look = { color: 0x5b5a56, kind: 'steel', rough: 0.6, metal: 0.6, freq: 40 };

/* ───────────── 모양 ───────────── */
/** 두 방향 자리(0~1)를 곡면으로. shade: 자리마다의 밝기 */
function sheet(U: number, W: number, at: (u: number, v: number) => P3, shade?: (u: number, v: number) => number, closed = false): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], ix: number[] = [], n = W + 1; for (let i = 0; i <= U; i++) for (let j = 0; j <= W; j++) { pos.push(...at(i / U, j / W)); const c = shade?.(i / U, j / W) ?? 1; col.push(c, c, c); if (i < U && j < W) { const a = i * n + j; ix.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals();
  if (closed) { const N = g.attributes.normal as THREE.BufferAttribute, a = V(), b = V(); for (let j = 0; j <= W; j++) { a.fromBufferAttribute(N, j).add(b.fromBufferAttribute(N, U * n + j)).normalize(); N.setXYZ(j, a.x, a.y, a.z); N.setXYZ(U * n + j, a.x, a.y, a.z); } }
  return g;
}
/** 세 가닥으로 꼰 밧줄의 가닥들 */
function twist(path: P3[], r: number, seg: number, pitch = 0.075): THREE.BufferGeometry[] {
  const C = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p))), F = C.computeFrenetFrames(seg, false), L = C.getLength(), turns = L / pitch;
  return [0, 1, 2].map((s) => sweep(Array.from({ length: seg + 1 }, (_, i): P3 => { const u = i / seg, a = u * turns * PI * 2 + s * PI * 2 / 3, p = C.getPointAt(u); return p.addScaledVector(F.normals[i], Math.cos(a) * r * 0.56).addScaledVector(F.binormals[i], Math.sin(a) * r * 0.56).toArray() as P3; }), [[r * 0.62, r * 0.62], [r * 0.62, r * 0.62]], { seg, sec: Array.from({ length: 6 }, (_, i): [number, number] => [Math.cos(i / 6 * PI * 2), Math.sin(i / 6 * PI * 2)]), crease: 1.2 }));
}
/** 종: 매단 고리가 원점, 입술이 아래 0.49. 가로 골과 벌어진 입술, 녹이 흘러내린 얼룩 */
let BELL: { body: THREE.BufferGeometry; clapper: THREE.BufferGeometry } | null = null;
const BELL_H = 0.49;
function bellGeo(): NonNullable<typeof BELL> {
  if (BELL) return BELL;
  const prof: Array<[number, number]> = [[0.001, -0.058], [0.05, -0.058], [0.085, -0.066], [0.108, -0.082], [0.122, -0.11], [0.127, -0.128], [0.134, -0.133], [0.134, -0.146], [0.128, -0.151], [0.13, -0.19], [0.134, -0.24], [0.14, -0.285], [0.148, -0.32], [0.156, -0.326], [0.158, -0.34], [0.153, -0.347], [0.164, -0.378], [0.18, -0.415], [0.189, -0.42], [0.193, -0.432], [0.19, -0.44], [0.206, -0.462], [0.219, -0.478], [0.221, -0.487], [0.214, -0.492], [0.2, -0.488], [0.178, -0.452], [0.152, -0.385], [0.132, -0.3], [0.118, -0.18], [0.1, -0.11], [0.001, -0.09]];
  const parts = [turn(prof.reverse(), 40, 0.5)]; for (let i = 0; i < 3; i++) parts.push(ring(0.036, 0.0125, 16, PI, 8).translate(0, -0.06, 0).rotateY(i * PI / 3)); parts.push(ring(0.026, 0.012, 18, PI * 2, 8).translate(0, -0.012, 0));
  for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; parts.push(ball(0.0115, 0.0115, 0.008, 8).translate(0, -0.205, 0.1335).rotateY(a)); }
  const body = mergeGeometries(parts.map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; }))!, P = body.attributes.position, N = body.attributes.normal, c = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(x, z), inner = y < -0.092 && N.getX(i) * x + N.getZ(i) * z < 0 ? 0.3 : 1, drip = 0.5 + 0.5 * Math.sin(a * 7 + 2 * Math.sin(a * 3)) * Math.sin(a * 11 + 1), k = (0.78 + 0.5 * drip * ramp(-0.1, -0.35, y) + 0.12 * ramp(-0.45, -0.49, y)) * inner; c[i * 3] = k * (0.92 + 0.22 * (1 - drip)); c[i * 3 + 1] = k; c[i * 3 + 2] = k * (0.94 + 0.1 * drip); }
  body.setAttribute('color', new THREE.BufferAttribute(c, 3)); body.setAttribute('bindPos', body.attributes.position.clone());
  const clapper = mergeGeometries([turn([[0.014, -0.32], [0.008, -0.3], [0.009, 0]], 8), turn([[0.001, -0.445], [0.012, -0.44], [0.02, -0.41], [0.036, -0.385], [0.036, -0.36], [0.022, -0.325], [0.001, -0.31]], 12)].map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; }))!;
  clapper.setAttribute('color', new THREE.BufferAttribute(new Float32Array(clapper.attributes.position.count * 3).fill(1), 3)); clapper.setAttribute('bindPos', clapper.attributes.position.clone());
  return (BELL = { body, clapper });
}

/* ───────────── 몸 ───────────── */
export function oyeon(f: Forge, m: Mats): void {
  const gauze = m(GAUZE), wrap = m({ color: 0x737878, kind: 'cloth', rough: 0.98, freq: 190, bump: 1.6 }), veil = m({ color: 0x8f9492, kind: 'cloth', rough: 1, freq: 240, bump: 0.8, opacity: 0.24 }), face = m({ color: 0x8d8c88, kind: 'cloth', rough: 1, freq: 260, bump: 0.9 }), skin = m({ color: 0x6d6b65, kind: 'stone', rough: 0.85, freq: 70, bump: 0.9 }), nail = m({ color: 0x5d564c, kind: 'stone', rough: 0.6, freq: 40, bump: 0.2 }), hemp = m(HEMP), thread = m({ color: 0x8e928f, kind: 'cloth', rough: 1, freq: 300, bump: 0.4 });
  const K = new Kit(f), g = f.fig, H = g.at('Head'), n = g.at('neck_01'), B = K.body, id = (b: string) => g.id(b), raw = f as unknown as { add(q: THREE.BufferGeometry, mat: THREE.Material, w: (i: number) => Array<[number, number]>): void };
  /** 여러 뼈를 따라 휘는 천 조각 */
  const drape = (q: THREE.BufferGeometry, mat: THREE.Material, w: (p: THREE.Vector3) => Array<[number, number]>) => { const o = q.index ? q.toNonIndexed() : q; o.deleteAttribute('uv'); if (!o.attributes.color) o.setAttribute('color', new THREE.BufferAttribute(new Float32Array(o.attributes.position.count * 3).fill(1), 3)); const p = V(), P = o.attributes.position; raw.add(o, mat, (i) => w(p.fromBufferAttribute(P, i))); };
  const trunk = (p: THREE.Vector3) => B.weigh(p.y - B.a.y);
  // 살: 늙은 손만 드러난다
  f.suit(skin, skin, 0, (b) => /hand|index|middle|ring|pinky|thumb/.test(b));
  // 몸을 감은 속베: 가슴에서 골반까지, 비스듬히 감긴 띠
  drape(sheet(56, 26, (u, v) => { const a = u * PI * 2, l = mix(0.04, 0.6, v), band = (v * 11 + u * 1.0) % 1, r = B.rad(a, l) + 0.012 + 0.006 * Math.sin(band * PI) ** 0.5 + 0.004 * Math.sin(a * 5 + l * 20); return [Math.sin(a) * r, B.a.y + l, Math.cos(a) * r + B.a.z]; }, (u, v) => { const b = (v * 11 + u) % 1; return 0.55 + 0.4 * Math.sin(b * PI) ** 0.4; }, true), wrap, trunk);

  // 어깨를 덮은 자락: 목에서 흘러 어깨를 넘고 가슴과 등으로 내려온다. 팔이 내려가면 어깨 쪽이 따라 숙는다
  const shawl = (a: number, v: number, lift = 0): P3 => { const s = Math.sin(a), c = Math.cos(a), side = s * s, hem = 1 + 0.09 * Math.sin(a * 5 + 1) + 0.07 * Math.sin(a * 13 + 2) * v, w = v * hem, fold = (0.004 + 0.012 * v) * Math.sin(a * 15 + 1.3 * Math.sin(a * 4)) * (1 - 0.55 * side) + 0.004 * Math.sin(a * 31) * v + lift;
    const X = s * (0.078 + (0.255 - 0.09 * (1 - side)) * Math.pow(w, 0.86) + fold * 0.6), Z = c * (0.074 + (c > 0 ? 0.106 : 0.094) * Math.sin(Math.min(1, w * 1.7) * PI / 2) + fold), drop = mix(0.42 * Math.pow(w, 1.25) + 0.02 * w, 0.02 * w + 0.125 * Math.pow(w, 3.2), Math.pow(side, 1.3)); return [X, 1.518 - drop + (side > 0.5 ? fold * 0.5 : 0), Z - 0.012]; };
  const over = (p: THREE.Vector3): Array<[number, number]> => { const s = p.x > 0 ? 'l' : 'r', k = 0.86 * ramp(0.135, 0.27, Math.abs(p.x)), c = 0.4 * ramp(0.05, 0.14, Math.abs(p.x)) * (1 - k); return [[id(`upperarm_${s}`), k], [id(`clavicle_${s}`), c], [id('spine_03'), 1 - k - c]]; };
  drape(sheet(104, 18, (u, v) => shawl(u * PI * 2, v), (u, v) => (0.72 + 0.3 * Math.sin(u * PI * 2 * 15 + 1.3 * Math.sin(u * PI * 8)) * v * 0.7) * mix(0.72, 1.05, ramp(0, 0.4, v)), true), gauze, over);
  // 자락 끝에서 풀려 늘어진 실오라기
  for (let i = 0; i < 46; i++) { const a = i / 46 * PI * 2 + rnd(i) * 0.1, p = shawl(a, 0.985), L = (0.035 + 0.09 * rnd(i + 50) ** 2) * (1 - 0.6 * Math.sin(a) ** 2), dx = (rnd(i + 9) - 0.5) * 0.02; drape(sweep([p, [p[0] * 1.01 + dx * 0.5, p[1] - L * 0.55, p[2] * 1.02], [p[0] * 1.01 + dx, p[1] - L, p[2] * 1.01]], [[0.0036, 0.002], [0.0024, 0.0014], [0.0006, 0.0006]], { seg: 4, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] }), thread, over); }

  // 소매: 팔을 헐렁하게 감싸고 손목으로 갈수록 넓어진다. 팔꿈치에 주름이 몰린다
  const mk = f.mark(), sh = g.at('upperarm_l'), el = g.at('lowerarm_l'), wr = g.at('hand_l');
  drape(sheet(26, 24, (u, v) => { const a = u * PI * 2, x = mix(0.165, wr.x - 0.03, v), e = gs(x - el.x, 0.05), r = mix(0.071, 0.06, ramp(0, 0.35, v)) + 0.032 * ramp(0.55, 1, v) + 0.0045 * Math.sin(x * 105 + a * 1.5) * (0.35 + e) + 0.004 * Math.sin(a * 6 + x * 9), low = Math.max(0, -Math.cos(a)) ** 2; return [x, sh.y + Math.cos(a) * r - low * (0.05 * ramp(0.35, 1, v) + 0.012), sh.z - Math.sin(a) * r]; }, (u, v) => 0.7 + 0.26 * Math.sin(mix(0.165, wr.x, v) * 105 + u * PI * 3) ** 2, true), gauze, (p) => { const k = ramp(el.x - 0.05, el.x + 0.05, p.x); return [[id('lowerarm_l'), k], [id('upperarm_l'), 1 - k]]; });
  // 굽은 손: 길고 때 낀 손톱, 손목에 감은 헝겊
  for (const q of ['index', 'middle', 'ring', 'pinky']) { const a = g.at(`${q}_03_l`); f.part(ball(0.013, 0.0035, 0.0062, 8), nail, `${q}_03_l`, [a.x + 0.026, a.y + 0.0065, a.z]); }
  for (let i = 0; i < 4; i++) f.part(ring(0.031 - i * 0.001, 0.0062, 18, PI * 2, 5).scale(1, 0.82, 1).rotateY(PI / 2 + (i % 2 ? 0.16 : -0.12)), wrap, i < 2 ? 'lowerarm_l' : 'hand_l', [wr.x - 0.024 + i * 0.012, wr.y, wr.z]);
  f.mirror(mk);

  // 얼굴 자리: 베 밑으로 눈두덩이 꺼진 어둠, 아래에 입과 턱이 희미하게 비친다
  const mug = (x: number, y: number): number => { const e = Math.max(0, 1 - (x / 0.112) ** 2); return H.z - 0.006 + 0.108 * Math.sqrt(e) - 0.03 * gs(y - 0.118, 0.062) - 0.016 * (gs(x - 0.036, 0.02) + gs(x + 0.036, 0.02)) * gs(y - 0.108, 0.02) + 0.013 * gs(x, 0.013) * gs(y - 0.072, 0.03) + 0.007 * gs(x, 0.026) * (gs(y - 0.041, 0.0065) + 1.1 * gs(y - 0.024, 0.0065)) - 0.006 * gs(x, 0.03) * gs(y - 0.0325, 0.0036) + 0.012 * gs(x, 0.03) * gs(y + 0.012, 0.02) - 0.03 * ramp(-0.02, -0.07, y); };
  f.part(sheet(30, 48, (u, v) => { const y = mix(0.215, -0.075, v), x = (u * 2 - 1) * mix(0.035, 0.1, ramp(0.215, 0.12, y)); return [x, H.y + y, mug(x, y) - 0.012 * ramp(0.17, 0.215, y)]; }, (u, v) => { const x = (u * 2 - 1) * 0.1, y = mix(0.215, -0.075, v), low = ramp(0.085, 0.035, y); return (0.045 + 0.62 * low * gs(x, 0.062) + 0.16 * gs(x, 0.012) * ramp(0.1, 0.06, y)) * (1 - 0.72 * gs(x, 0.031) * gs(y - 0.0325, 0.0042)) * (1 - 0.35 * gs(x, 0.03) * gs(y - 0.006, 0.006)); }), face, 'Head');
  // 두건: 정수리에서 세로 주름이 흘러 얼굴 양옆을 가리고 목으로 모인다
  const HP = new THREE.CatmullRomCurve3([[0.001, 0.274], [0.06, 0.266], [0.104, 0.228], [0.128, 0.16], [0.134, 0.08], [0.13, 0.0], [0.128, -0.055], [0.16, -0.105]].map(([r, y]) => new THREE.Vector3(r, y, 0))), hq = V(), open = (y: number) => 0.8 * ramp(0.222, 0.125, y) * (1 - 0.62 * ramp(0.05, -0.05, y));
  const hood = (u: number, v: number, lift = 0): P3 => { HP.getPoint(v, hq); const y = hq.y, e = open(y), a = e + u * (PI * 2 - 2 * e), c = Math.cos(a), s = Math.sin(a), near = gs(Math.min(u, 1 - u), 0.05) * ramp(0.24, 0.17, y), fold = ramp(0.05, 0.4, v) * (0.0065 * Math.sin(a * 11 + 1.2 * Math.sin(a * 3 + v * 2)) + 0.003 * Math.sin(a * 27 + v * 5)), r = hq.x + fold + Math.max(lift, -0.35 * hq.x); return [s * r * (0.93 - 0.05 * near), H.y + y + 0.012 * c * ramp(0.3, 0, v), H.z - 0.008 + c * r * (c > 0 ? 1.06 : 1.13) + 0.02 * near]; };
  const heady = (p: THREE.Vector3): Array<[number, number]> => { const k = ramp(H.y + 0.03, H.y - 0.08, p.y); return [[id('Head'), 1 - k], [id('neck_01'), k * 0.6], [id('spine_03'), k * 0.4]]; };
  drape(sheet(96, 40, (u, v) => hood(u, v), (u, v) => { HP.getPoint(v, hq); const e = open(hq.y), a = e + u * (PI * 2 - 2 * e); return 0.84 + 0.24 * ramp(0.05, 0.4, v) * Math.sin(a * 11 + 1.2 * Math.sin(a * 3 + v * 2)); }), gauze, heady);
  // 두건 안쪽 그늘과 앞섶의 접힌 단
  drape(sheet(60, 24, (u, v) => { const p = hood(u, v, -0.022); return p; }, () => 0.1), face, heady);
  for (const s of [0, 1]) drape(sweep(Array.from({ length: 22 }, (_, i): P3 => { const v = mix(0.17, 0.94, i / 21), p = hood(s, v); return [p[0], p[1], p[2] + 0.002]; }), [[0.004, 0.003], [0.0085, 0.0055], [0.008, 0.005], [0.0065, 0.005]], { seg: 34, sec: [[1, 0], [0.6, 0.8], [-0.6, 0.8], [-1, 0], [-0.6, -0.8], [0.6, -0.8]] }), gauze, heady);
  // 얼굴 앞을 가로지른 비치는 베와 늘어진 올
  drape(sheet(18, 22, (u, v) => { const y = mix(0.19, 0.045 + 0.018 * Math.sin(u * 17) + 0.012 * Math.sin(u * 41), v), x = (u * 2 - 1) * mix(0.05, 0.084, ramp(0, 0.4, v)); return [x, H.y + y, H.z + 0.128 - 0.42 * x * x / 0.084 + 0.012 * ramp(0.1, 0.19, y) * 0 + 0.0035 * Math.sin(u * 23 + v * 3)]; }, (_u, v) => 0.62 + 0.4 * v), veil, heady);
  for (let i = 0; i < 15; i++) { const x = (i / 14 * 2 - 1) * 0.076, top = 0.185 - 0.5 * Math.abs(x) * 0.9, bot = 0.075 - 0.11 * rnd(i + 3) + 0.3 * Math.abs(x) * 0.2, z = (q: number) => H.z + 0.131 - 5 * q * q; drape(sweep([[x * 0.72, H.y + top, z(x)], [x * 0.95 + 0.004 * Math.sin(i * 2), H.y + (top + bot) / 2, z(x) + 0.002], [x + 0.006 * Math.sin(i * 5), H.y + bot, z(x) - 0.002]], [[0.0012, 0.0008], [0.0017, 0.001], [0.0007, 0.0006]], { seg: 6, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] }), thread, heady); }

  // 목에 겹겹이 처진 주름. 앞으로 갈수록 깊이 늘어진다
  for (let i = 0; i < 7; i++) { const t = i / 6, R = mix(0.106, 0.172, t), y = mix(n.y + 0.05, n.y + 0.014, t), sag = mix(0.02, 0.23, t ** 1.1), w = mix(0.013, 0.017, t), tilt = 0.022 * Math.sin(i * 2.3);
    const cowl = (sweep(Array.from({ length: 41 }, (_, j): P3 => { const a = j / 40 * PI * 2, c = Math.cos(a), fr = Math.max(0, c); return [Math.sin(a) * R * 1.02, y - sag * fr ** 1.7 + tilt * Math.sin(a) + 0.005 * Math.sin(a * 5 + i), n.z + 0.002 + c * R * (0.92 + 0.27 * fr * ramp(0, 0.6, t)) + 0.004 * Math.sin(a * 7 + i * 2)]; }), [[w * 0.5, w * 1.05], [w * 0.62, w * 1.2], [w * 0.5, w]], { seg: 60, up: [0, 1, 0], sec: [[1, 0.1], [0.85, 0.75], [0.2, 1], [-0.7, 0.6], [-1, -0.1], [-0.5, -0.8], [0.4, -0.7]], crease: 1.2 })), N = cowl.attributes.normal, tone = new Float32Array(N.count * 3); /* 접힌 밑면은 어둡게: 겹이 또렷이 갈린다 */ for (let j = 0; j < N.count; j++) tone.fill(0.42 + 0.62 * ramp(-0.35, 0.75, N.getY(j)), j * 3, j * 3 + 3); cowl.setAttribute('color', new THREE.BufferAttribute(tone, 3));
    drape(cowl, i % 3 === 1 ? wrap : gauze, (p) => { const k = 0.35 * ramp(n.y + 0.0, n.y + 0.06, p.y); return [[id('neck_01'), k], [id('spine_03'), 1 - k]]; }); }

  // 밧줄: 두 어깨에서 내려와 가슴에서 엇갈려 허리를 감는다
  const cross = (s: number, o: number): P3[] => [[0.035, 1.3, -0.135], [0.085, 1.455, -0.122], [0.128, 1.535, -0.05], [0.136, 1.528, 0.035], [0.127, 1.455, 0.138 + o], [0.085, 1.37, 0.194 + o], [0.03, 1.285, 0.212 + o], [-0.03, 1.2, 0.192 + o], [-0.092, 1.125, 0.145], [-0.142, 1.075, 0.075], [-0.152, 1.06, -0.02], [-0.11, 1.06, -0.1], [-0.02, 1.06, -0.13]].map(([x, y, z]): P3 => [x * s, y, z]);
  const roped = (p: THREE.Vector3): Array<[number, number]> => { const s = p.x > 0 ? 'l' : 'r', k = 0.45 * ramp(0.09, 0.14, Math.abs(p.x)) * ramp(1.42, 1.5, p.y), w = trunk(p); return [...w.map(([b, q]): [number, number] => [b, q * (1 - k)]), [id(`clavicle_${s}`), k]]; };
  for (const q of twist(cross(1, 0.022), 0.0225, 120)) drape(q, hemp, roped); for (const q of twist(cross(-1, 0), 0.0225, 120)) drape(q, hemp, roped);
  const waist = (r: number, y: number, z: number): P3[] => Array.from({ length: 25 }, (_, i): P3 => { const a = i / 24 * PI * 2 + 0.4; return [Math.sin(a) * r * 1.12, y + 0.012 * Math.sin(a + 1), Math.cos(a) * r * 0.94 + z]; }); for (const q of twist(waist(0.147, 1.035, -0.004), 0.019, 96)) drape(q, hemp, trunk);
  // 엇갈린 자리의 매듭과 풀린 끝
  for (const q of twist([[-0.03, 1.27, 0.246], [0.02, 1.235, 0.263], [0.035, 1.265, 0.257], [-0.012, 1.285, 0.25], [-0.032, 1.24, 0.248]], 0.0165, 30)) drape(q, hemp, trunk); for (const [x, L] of [[-0.018, 0.2], [0.03, 0.15]] as const) { for (const q of twist([[x, 1.245, 0.235], [x * 1.4, 1.245 - L * 0.5, 0.224], [x * 1.7, 1.245 - L, 0.205]], 0.0125, 24)) drape(q, hemp, trunk); f.part(tuft(26, (_i, r) => ({ p: [x * 1.7 + (r() - 0.5) * 0.016, 1.25 - L, 0.205 + (r() - 0.5) * 0.016], d: [(r() - 0.5) * 0.7, -1, (r() - 0.5) * 0.7], len: 0.05, r: 0.0032 }), 4), hemp, 'spine_02'); }
  // 어깨 뒤의 밧줄 고리: 종 밧줄이 여기 묶인다
  for (const q of twist(Array.from({ length: 13 }, (_, i): P3 => { const a = i / 12 * PI * 2; return [0.118 + Math.sin(a) * 0.03, 1.535 + Math.cos(a) * 0.032, -0.062]; }), 0.0125, 30)) drape(q, hemp, roped);
  // 허리에서 늘어진 헝겊 끈
  for (let i = 0; i < 5; i++) { const a = 0.9 + i * 1.05, L = 0.2 + 0.16 * rnd(i + 20), x = Math.sin(a) * 0.17, z = Math.cos(a) * 0.145; drape(sweep([[x, 1.03, z], [x * 1.12, 1.03 - L * 0.5, z * 1.12], [x * 1.16, 1.03 - L, z * 1.18]], [[0.014, 0.0025], [0.017, 0.002], [0.004, 0.001]], { seg: 8, up: [Math.cos(a), 0, -Math.sin(a)], sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] }), wrap, trunk); }
}

/* ───────────── 천 ───────────── */
const RAG = (k: number, s: number) => (u: number) => 1 - k * (0.5 + 0.28 * Math.sin(u * 23 + s) + 0.22 * Math.sin(u * 57 + s * 2.1));
const hoop = (n: number, y: number, rx: number, rz: number, gap = 0): P3[] => Array.from({ length: n }, (_, i): P3 => { const a = PI + (i / (n - 1) * 2 - 1) * (PI - gap); return [Math.sin(a) * rx, y, Math.cos(a) * rz - 0.006]; });
const ROBE: ClothSpec = { bone: 'pelvis', look: 0, top: hoop(27, 1.05, 0.158, 0.136), drop: [0, -1, 0], len: 1.16, rows: 9, flare: 1.95, stiff: 0.2, wind: 0.55, pleat: [13, 0.017], hem: RAG(0.13, 1) };
const OVER: ClothSpec = { bone: 'pelvis', look: 1, top: hoop(23, 1.06, 0.17, 0.147, 0.5), drop: [0, -1, 0], len: 0.72, rows: 6, flare: 1.72, stiff: 0.22, wind: 0.65, pleat: [9, 0.016], hem: RAG(0.62, 4) };
/** 앞가슴에서 길게 늘어진 두 자락 (초상의 목도리 끝) */
const LAPPET = (s: number): ClothSpec => ({ bone: 'spine_03', look: 1, top: [0, 0.33, 0.67, 1].map((t): P3 => [s * mix(0.045, 0.125, t), 1.33 + 0.02 * t, 0.197 - 0.03 * t]), drop: [0, -1, 0.05], len: s > 0 ? 0.66 : 0.52, rows: 7, flare: 1.35, stiff: 0.12, wind: 0.6, pleat: [2, 0.011], hem: RAG(0.42, s > 0 ? 2 : 6) });
/** 소매 끝: 손목을 두른 고리에서 넓게 늘어진다 */
const SLEEVE = (s: number): ClothSpec => ({ bone: s > 0 ? 'lowerarm_l' : 'lowerarm_r', look: 0, top: Array.from({ length: 13 }, (_, i): P3 => { const a = i / 12 * PI * 2; return [s * (0.555 + 0.02 * Math.cos(a)), 1.432 + Math.cos(a) * 0.082 - 0.03 * Math.max(0, -Math.cos(a)), -0.067 + Math.sin(a) * 0.082]; }), drop: [s * 0.75, -0.66, 0], len: 0.36, rows: 6, flare: 1.75, stiff: 0.3, wind: 0.55, pleat: [5, 0.013], hem: (u) => (0.52 + 0.48 * Math.sin(u * PI) ** 1.3) * RAG(0.26, s * 3)(u) });

/* ───────────── 종과 밧줄과 안개 ───────────── */
interface Cue {
  /** 종을 매단 자리(몸 기준, 키 1.83)와 그리로 옮겨 간 정도 0~1 */
  hang?: (t: number, o: THREE.Vector3) => number;
  /** 종을 미는 때: [초, 앞뒤, 옆] (초당 라디안) · 울리는 때 */ push?: P3[]; ring?: number[];
  /** 종의 줄을 두 손이 잡은 정도 */ pull?: (t: number) => number;
  /** 안개에서 건져 올린 종: 자리와 크기 */ lift?: (t: number, o: THREE.Vector3) => number;
  /** 머리 위의 넋의 종: 보이는 정도 · 울린 때마다 흔들린다 */ great?: (t: number) => number;
  /** 손끝에서 풀려나가는 안개: 나아간 정도 0~1 (없으면 음수) */ wisp?: (t: number) => number;
}
const CUES = new WeakMap<Act, Cue>(), cue = (a: Act, c: Cue): Act => { CUES.set(a, c); return a; };
/** 궁극기: 넋의 종이 울리는 때 (일곱 번) */
export const HUNDRED = Array.from({ length: 7 }, (_, i) => 0.45 + i * 0.52);

/** 헤져서 올이 드러난 천: 아래로 갈수록 구멍이 뚫리고 실만 남는다 (len: 자락 길이) */
function fray(mat: THREE.Material, len: number, k: number): void {
  const old = mat.onBeforeCompile, key = mat.customProgramCacheKey(); mat.onBeforeCompile = (s, r) => { old.call(mat, s, r); s.fragmentShader = s.fragmentShader.replace('float rgh=0.;', `{ float fd=smoothstep(${(len * 0.42).toFixed(3)},${len.toFixed(3)},-vBind.y); float ft=vn(vec3(vBind.x*230.,vBind.y*9.,2.)),fh=fbm(vec3(vBind.x*26.,vBind.y*8.,5.)); if(min(ft*1.25,fh*1.7)<fd*${k.toFixed(3)}) discard; diffuseColor.rgb*=.9+.35*fd; }\nfloat rgh=0.;`); }; mat.customProgramCacheKey = () => `${key}fray${len}${k}`;
}
const ROPE_N = 26, ROPE_S = 9;
/** 움직이는 밧줄: 세 가닥 단면을 비틀며 길을 따라 밀고, 화면마다 점만 고쳐 쓴다 */
class Cord {
  mesh: THREE.Mesh; pts = Array.from({ length: 5 }, V); private c = V(); private a = V(); private t = V(); private n = V(); private b = V(); private P: Float32Array; private N: Float32Array;
  constructor(mat: THREE.Material, private r: number) {
    const count = (ROPE_N + 1) * ROPE_S, g = new THREE.BufferGeometry(), ix: number[] = []; this.P = new Float32Array(count * 3); this.N = new Float32Array(count * 3); const col = new Float32Array(count * 3), bind = new Float32Array(count * 3);
    for (let i = 0; i <= ROPE_N; i++) for (let j = 0; j < ROPE_S; j++) { const o = (i * ROPE_S + j) * 3, k = 0.72 + 0.36 * Math.cos(3 * (j / ROPE_S * PI * 2 - i * 0.9)); col.fill(k, o, o + 3); bind[o] = j * 0.01; bind[o + 1] = i * 0.03; if (i < ROPE_N) { const a = i * ROPE_S + j, b = i * ROPE_S + (j + 1) % ROPE_S; ix.push(a, b, a + ROPE_S, b, b + ROPE_S, a + ROPE_S); } }
    g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.N, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('bindPos', new THREE.BufferAttribute(bind, 3)); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = true;
  }
  /** 다섯 점을 부드럽게 잇는다 */
  draw(k: number): void {
    const { pts, c, a, t, n, b, P, N } = this, r = this.r * k, at = (u: number, o: THREE.Vector3) => { const x = Math.min(3.9999, Math.max(0, u * 4)), i = Math.floor(x), f = x - i, p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(4, i + 2)], f2 = f * f, f3 = f2 * f; return o.set(0, 0, 0).addScaledVector(p0, (-f + 2 * f2 - f3) / 2).addScaledVector(p1, (2 - 5 * f2 + 3 * f3) / 2).addScaledVector(p2, (f + 4 * f2 - 3 * f3) / 2).addScaledVector(p3, (f3 - f2) / 2); };
    for (let i = 0; i <= ROPE_N; i++) { const u = i / ROPE_N; at(u, c); at(u < 0.98 ? u + 0.02 : u - 0.02, a); t.subVectors(a, c).normalize(); if (u >= 0.98) t.negate(); n.set(0.31, 0.12, 0.94).addScaledVector(t, -n.dot(t)).normalize(); b.crossVectors(t, n);
      for (let j = 0; j < ROPE_S; j++) { const q = j / ROPE_S * PI * 2, w = r * (1 + 0.2 * Math.cos(3 * (q - i * 0.9))), x = Math.cos(q), y = Math.sin(q), o = (i * ROPE_S + j) * 3; for (let e = 0; e < 3; e++) { const d = n.getComponent(e) * x + b.getComponent(e) * y; N[o + e] = d; P[o + e] = c.getComponent(e) + d * w; } } }
    const g = this.mesh.geometry.attributes; (g.position as THREE.BufferAttribute).needsUpdate = (g.normal as THREE.BufferAttribute).needsUpdate = true;
  }
}
/** 물결치는 안개 고리: 가운데는 짙고 위아래 가장자리는 사라진다 */
let HAZE: THREE.BufferGeometry | null = null;
function hazeGeo(): THREE.BufferGeometry {
  if (HAZE) return HAZE; const U = 48, W = 8, pos: number[] = [], col: number[] = [], ix: number[] = [];
  for (let i = 0; i <= U; i++) for (let j = 0; j <= W; j++) { const a = i / U * PI * 2, v = j / W, r = (0.12 + 0.42 * v) * (1 + 0.16 * Math.sin(a * 3 + 0.5) * v + 0.1 * Math.sin(a * 5 + v * 4)), y = 0.2 * (1 - v) ** 1.6 + 0.03 * Math.sin(a * 4 + v * 3) * v; pos.push(Math.sin(a) * r, y, Math.cos(a) * r); col.push(1, 1, 1, Math.max(0, Math.sin(v * PI) ** 1.4 * (0.62 + 0.38 * Math.sin(a * 3 + 1.2 + v * 2)))); if (i < U && j < W) { const b = i * (W + 1) + j; ix.push(b, b + 1, b + W + 1, b + 1, b + W + 2, b + W + 1); } }
  HAZE = new THREE.BufferGeometry(); HAZE.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); HAZE.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); HAZE.setIndex(ix); return HAZE;
}
/** 속이 빈 채 주저앉은 천 더미 */
let HEAP: THREE.BufferGeometry | null = null;
function heapGeo(): THREE.BufferGeometry {
  if (HEAP) return HEAP; const y = (a: number, q: number) => 0.012 + 0.15 * (1 - q) ** 1.3 * (0.75 + 0.25 * Math.sin(a * 2 + 1)) + 0.035 * q ** 0.5 * (1 - q) ** 0.5 * (Math.sin(a * 13 + 5 * q) + 0.6 * Math.sin(a * 21 - 7 * q + 2) + 0.7 * Math.sin(q * 26 + a * 3));
  HEAP = sheet(84, 16, (u, v) => { const a = u * PI * 2, r = v * 0.56 * (1 + 0.14 * Math.sin(a * 3 + 1) + 0.1 * Math.sin(a * 7) + 0.06 * Math.sin(a * 17)); return [Math.sin(a) * r * 1.06, y(a, v), Math.cos(a) * r + 0.1]; }, (u, v) => 0.75 + 0.3 * Math.sin(u * PI * 26 + 5 * v), true); HEAP.setAttribute('bindPos', HEAP.attributes.position.clone()); return HEAP;
}
/** 평소에 종이 떠 있는 자리: 왼 어깨 뒤 */
const HOME: P3 = [0.46, 1.86, -0.24];

function toll(doll: Doll, fig: Suit['fig']): (act: Act | null, at: number, dead: number, dt: number) => void {
  const group = doll.root.parent ?? doll.root, live = doll.live, G = bellGeo(), kill: Array<{ dispose(): void }> = [], own = <T extends { dispose(): void }>(x: T): T => { kill.push(x); return x; };
  live.uRim.value.set(0xc3d4dd); live.uRimK.value = 0.22;
  for (const o of group.children) { const q = o as THREE.Mesh; if (q.isMesh && q.geometry.attributes.bindPos) { q.geometry.computeBoundingBox(); const len = -(q.geometry.attributes.bindPos.array as Float32Array)[(q.geometry.attributes.bindPos.count - 1) * 3 + 1]; fray(q.material as THREE.Material, len, len > 1 ? 0.62 : 0.5); } }
  const bronze = own(paint(BRONZE, live)), iron = own(paint(IRON, live)), hemp = own(paint(HEMP, live)), cloth = own(paint(GAUZE, live)); bronze.emissive.set(0x9fe0c8); bronze.emissiveIntensity = 0;
  const bell = new THREE.Group(), body = new THREE.Mesh(G.body, bronze), clap = new THREE.Mesh(G.clapper, iron); body.castShadow = clap.castShadow = body.receiveShadow = true; body.frustumCulled = clap.frustumCulled = false; clap.position.y = -0.075; bell.add(body, clap); group.add(bell);
  const cord = new Cord(hemp, 0.0135), line = new Cord(hemp, 0.0115); group.add(cord.mesh, line.mesh);
  // 넋의 종 (궁극기) 과 안개에서 건진 종: 비치는 빛으로만 된 같은 종
  const ghostM = own(new THREE.MeshBasicMaterial({ color: 0x8fd9c6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide, vertexColors: true })), skinM = own(new THREE.MeshStandardMaterial({ color: 0x9fd8c8, transparent: true, opacity: 0, roughness: 0.35, metalness: 0.2, emissive: 0x2f7f72, emissiveIntensity: 0.7, vertexColors: true })), great = new THREE.Group(); for (const mt of [skinM, ghostM]) { const o = new THREE.Mesh(G.body, mt); o.frustumCulled = false; if (mt === ghostM) o.scale.setScalar(1.045); great.add(o); } great.visible = false; group.add(great);
  const liftM = own(paint({ ...BRONZE, opacity: 1 }, live)), small = new THREE.Mesh(G.body, liftM); liftM.depthWrite = true; small.frustumCulled = false; small.castShadow = true; small.visible = false; group.add(small);
  // 소리 고리
  const waveM = [0, 1].map(() => own(new THREE.MeshBasicMaterial({ color: 0xe8e2c4, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }))), waveG = own(new THREE.TorusGeometry(1, 0.022, 6, 48).rotateX(PI / 2)), waves = waveM.map((mt) => { const o = new THREE.Mesh(waveG, mt); o.visible = false; o.frustumCulled = false; group.add(o); return o; });
  const hazeM = own(new THREE.MeshBasicMaterial({ color: 0xc4d0d6, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, vertexColors: true })), haze = [0, 1, 2].map((i) => { const o = new THREE.Mesh(hazeGeo(), hazeM); o.frustumCulled = false; o.renderOrder = 2 + i; group.add(o); return o; });
  const wispM = own(new THREE.MeshBasicMaterial({ color: 0xd5e2e4, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, vertexColors: true })), wisp = new THREE.Mesh(hazeGeo(), wispM); wisp.frustumCulled = false; wisp.visible = false; group.add(wisp);
  const heap = new THREE.Mesh(heapGeo(), cloth); heap.visible = false; heap.castShadow = heap.receiveShadow = true; heap.frustumCulled = false; group.add(heap);
  (doll.mesh.material as THREE.Material[])[0].addEventListener('dispose', () => { for (const x of kill) x.dispose(); cord.mesh.geometry.dispose(); line.mesh.geometry.dispose(); });

  const B = (n: string) => doll.bones[fig.id(n)], spine = B('spine_03'), hl = B('hand_l'), hr = B('hand_r'), mL = B('middle_01_l'), mR = B('middle_01_r'), inv = fig.inv[fig.id('spine_03')], knotAt = new THREE.Vector3(0.118, 1.56, -0.065);
  const p = V(), v = V(), gv = V(), gw = V(), was = V(), wasV = V(), goal = V(), o = V(), knot = V(), a = V(), b = V(), acc = V(), q = new THREE.Quaternion(), e = new THREE.Euler(), yaw = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), lift = V(), wispAt = V(), fwd = V();
  const th = { x: 0.05, z: 0, vx: 0, vz: 0 }, cl = { x: 0, z: 0, vx: 0, vz: 0 }, gb = { x: 0, v: 0 }; let first = true, clock = Math.random() * 9, seenAct: Act | null = null, seenAt = 0, glow = 0, pull = 0, dropV = 0, wave = 9, wasDead = false, waveBig = 0;
  return (act, at, dead, dt) => {
    clock += dt; const root = doll.root, k = root.scale.x, alive = dead < 0, C = act ? CUES.get(act) : undefined, h = Math.min(0.05, dt); root.updateMatrixWorld(true); if (act !== seenAct || at < seenAt - 0.2) { seenAct = act; seenAt = 0; }
    fwd.set(0, 0, 1).applyQuaternion(root.quaternion).setY(0).normalize(); yaw.setFromAxisAngle(up, Math.atan2(fwd.x, fwd.z));
    const seatLocal = (x: THREE.Vector3) => x.multiplyScalar(k).applyQuaternion(yaw).add(root.position);
    // 1) 종이 매달릴 자리를 용수철로 따라간다: 걸으면 뒤처지고 멈추면 앞으로 넘친다
    goal.set(HOME[0] + 0.02 * Math.sin(clock * 0.7), HOME[1] + 0.03 * Math.sin(clock * 1.1), HOME[2]); let stiff = 1; if (C?.hang) { o.copy(goal); const w = C.hang(at, o); goal.lerp(o, w); stiff = 1 + 2.4 * w; } seatLocal(goal);
    if (first || p.distanceTo(goal) > 5 * k) { p.copy(goal); v.set(0, 0, 0); was.copy(p); wasV.set(0, 0, 0); gw.copy(goal); gv.set(0, 0, 0); first = false; } if (h > 0) { gv.lerp(a.subVectors(goal, gw).multiplyScalar(0.62 / h).clampLength(0, 5 * k), 1 - Math.exp(-h * 9)); gw.copy(goal); }
    if (alive) { if (wasDead) { p.copy(goal); v.set(0, 0, 0); } dropV = 0; const n = Math.ceil(h / 0.017) || 1, s = h / n; for (let i = 0; i < n; i++) { v.addScaledVector(a.subVectors(goal, p), 46 * stiff * s).sub(gv).multiplyScalar(Math.exp(-(9.5 + 3 * stiff) * s)).add(gv); p.addScaledVector(v, s); } }
    else { // 쓰러지면 밧줄이 풀려 종이 천 더미 옆에 떨어지고 한 번 튄다
      const floor = root.position.y - (act?.sway?.(at).up ?? 0) * k + BELL_H * k * 0.995; if (dead > 0.22 && h > 0) { dropV -= 26 * k * h * 0.55; p.y += dropV * h; if (p.y < floor) { p.y = floor; if (dropV < -1.2 * k) { glow = 1; wave = 0; waveBig = 0.6; th.vx += 1.4; } dropV = Math.abs(dropV) > 1.1 * k ? -dropV * 0.24 : 0; } } }
    wasDead = !alive; const settled = !alive && dropV === 0 && dead > 0.5;
    // 2) 흔들림: 매단 자리가 움직이면 늦게 따라 흔들리고, 동작이 밀면 크게 친다
    if (h > 0) { b.subVectors(p, was).multiplyScalar(1 / h); acc.subVectors(b, wasV).multiplyScalar(1 / (h * k)); wasV.copy(b); was.copy(p); acc.clampLength(0, 26); b.copy(acc).applyQuaternion(q.copy(yaw).invert());
      for (const s of C?.push ?? []) if (seenAt < s[0] && at >= s[0]) { th.vx += s[1]; th.vz += s[2]; } for (const s of C?.ring ?? []) if (seenAt < s && at >= s) { glow = 1; wave = 0; waveBig = C?.great ? 1 : 0.35; }
      const w2 = 21, d = settled ? 14 : 1.5; th.vx += (-w2 * th.x + b.z * 0.42 - d * th.vx) * h; th.vz += (-w2 * th.z - b.x * 0.42 - d * th.vz) * h; th.x = Math.max(-1.25, Math.min(1.25, th.x + th.vx * h)); th.z = Math.max(-1.1, Math.min(1.1, th.z + th.vz * h));
      cl.vx += (-34 * (cl.x + th.x * 0.9) - 2.2 * cl.vx) * h; cl.vz += (-34 * (cl.z + th.z * 0.9) - 2.2 * cl.vz) * h; cl.x = Math.max(-0.36, Math.min(0.36, cl.x + cl.vx * h)); cl.z = Math.max(-0.36, Math.min(0.36, cl.z + cl.vz * h)); }
    seenAt = Math.max(seenAt, act ? at : 0); const idle = alive ? 1 : 0;
    bell.position.copy(p); bell.quaternion.copy(yaw).multiply(q.setFromEuler(e.set(-th.x + 0.035 * Math.sin(clock * 1.35) * idle, 0, th.z + 0.045 * Math.sin(clock * 1.05 + 1) * idle))); bell.scale.setScalar(k); clap.rotation.set(-cl.x, 0, cl.z);
    glow *= Math.exp(-h * 3.2); bronze.emissiveIntensity = 0.42 * glow; const melt = live.uMelt.value; bell.visible = melt < 1.02;
    // 3) 밧줄: 종 고리에서 어깨의 매듭까지 처져 있고, 끝줄은 종 밑으로 늘어졌다가 두 손에 잡힌다
    knot.copy(knotAt).applyMatrix4(inv).applyMatrix4(spine.matrixWorld); const hold = C?.pull ? C.pull(at) : 0; pull += (hold - pull) * (1 - Math.exp(-h * 26));
    a.set(0, 0.05 * k, 0).applyQuaternion(bell.quaternion).add(p); cord.pts[0].copy(a); cord.pts[4].copy(knot); const sag = 0.16 * k * Math.max(0.25, 1 - a.distanceTo(knot) / (1.3 * k)); cord.pts[1].lerpVectors(a, knot, 0.22); cord.pts[1].y += 0.05 * k; cord.pts[2].lerpVectors(a, knot, 0.52); cord.pts[2].y -= sag * 0.45; cord.pts[3].lerpVectors(a, knot, 0.8); cord.pts[3].y -= sag * 0.55; cord.mesh.visible = alive && melt < 1; if (alive) cord.draw(k);
    // 추에 맨 줄
    b.set(0, -0.44, 0).applyEuler(clap.rotation).multiplyScalar(k); b.y -= 0.075 * k; b.applyQuaternion(bell.quaternion).add(p); line.pts[0].copy(b); const flow = 0.03 * k * Math.sin(clock * 1.6); for (let i = 1; i < 5; i++) line.pts[i].copy(b).add(a.set(-Math.sin(th.x) * fwd.x * 0.05 * i * k + flow * i * 0.3, -0.062 * i * k, -Math.sin(th.x) * fwd.z * 0.05 * i * k));
    if (pull > 0.01) { o.setFromMatrixPosition(hl.matrixWorld).lerp(a.setFromMatrixPosition(mL.matrixWorld), 0.8); lift.setFromMatrixPosition(hr.matrixWorld).lerp(a.setFromMatrixPosition(mR.matrixWorld), 0.8); const hi = o.y > lift.y ? o : lift, lo = hi === o ? lift : o; line.pts[1].lerp(a.lerpVectors(b, hi, 0.55), pull); line.pts[2].lerp(hi, pull); line.pts[3].lerp(lo, pull); line.pts[4].lerp(a.copy(lo).add(goal.set(0, -0.34 * k, 0)), pull); }
    line.mesh.visible = alive && melt < 1; if (alive) line.draw(k);
    // 4) 소리 고리
    wave += h; for (let i = 0; i < 2; i++) { const u = (wave - i * 0.13) / 0.75, on = u > 0 && u < 1 && melt < 0.9; waves[i].visible = on; if (on) { const big = waveBig >= 1; waves[i].position.copy(big ? great.position : p); waves[i].position.y -= (big ? 1.3 : 0.42) * k; waves[i].scale.setScalar((big ? 0.7 + 2.1 * Math.sqrt(u) : 0.22 + 0.75 * Math.sqrt(u)) * k); waveM[i].opacity = 0.55 * (1 - u) ** 1.6 * (i ? 0.55 : 1); } }
    // 5) 머리 위 넋의 종
    const gk = C?.great ? C.great(at) : 0; great.visible = gk > 0.01; if (great.visible) { let n = 0; for (const s of HUNDRED) if (at >= s) n++; const T = 0.52, phase = (at - HUNDRED[0]) / T, amp = 0.5 * ramp(0, HUNDRED[0], at) * ramp(4.1, 3.6, at); gb.x = amp * Math.cos(phase * PI); great.position.set(0, 3.55 - 0.7 * (1 - gk) ** 2 + 0.03 * Math.sin(clock * 2), 0.0); seatLocal(great.position); great.quaternion.copy(yaw).multiply(q.setFromEuler(e.set(0, 0, gb.x))); great.scale.setScalar(k * 2.75 * mix(0.55, 1, gk)); const pulse = C?.ring && n ? Math.exp(-(at - HUNDRED[n - 1]) * 5) : 0; skinM.opacity = gk * 0.42; ghostM.opacity = gk * (0.16 + 0.34 * pulse); skinM.emissiveIntensity = 0.6 + 1.1 * pulse; } 
    // 6) 안개에서 건져 땅에 놓는 종
    lift.set(0, 0, 0); const lk = C?.lift ? C.lift(at, lift) : 0; small.visible = lk > 0.01; if (small.visible) { seatLocal(lift); small.position.copy(lift); small.quaternion.copy(yaw).multiply(q.setFromEuler(e.set(0.12 * Math.sin(at * 9) * lk, 0, 0.16 * Math.sin(at * 7 + 1)))); small.scale.setScalar(k * 0.95 * mix(0.5, 1, lk)); liftM.opacity = Math.min(1, lk * 1.15); }
    // 7) 옷자락 끝의 안개와 손끝에서 날아가는 안개 자락
    const fade = (alive ? 1 : ramp(0.9, 0.2, dead)) * Math.max(0, 1 - melt * 1.3); hazeM.opacity = 0.42 * fade; haze.forEach((s, i) => { s.visible = fade > 0.02; s.position.copy(root.position).addScaledVector(fwd, -0.05 * i * k); s.position.y = root.position.y - (0.12 - 0.03 * i) * k; s.rotation.y = clock * (0.35 + 0.22 * i) * (i % 2 ? -1 : 1) + i * 2; const z = k * (0.92 + 0.2 * i + 0.05 * Math.sin(clock * 0.9 + i * 2)); s.scale.set(z, z * (1 - 0.18 * i), z); });
    const wk = C?.wisp ? C.wisp(at) : -1; wisp.visible = wk >= 0 && wk < 1; if (wisp.visible) { if (wk < 0.12) wispAt.setFromMatrixPosition(mR.matrixWorld); wisp.position.copy(wispAt).addScaledVector(fwd, 1.5 * wk * k); wisp.quaternion.setFromUnitVectors(up, a.copy(fwd).negate()); wisp.rotateY(at * 7); wisp.scale.set((0.35 + 0.35 * wk) * k, (0.9 + 1.2 * wk) * k, (0.35 + 0.35 * wk) * k); wispM.opacity = 0.75 * ramp(0, 0.12, wk) * (1 - wk); }
    // 8) 주저앉은 천
    const hq = alive ? 0 : ramp(0.3, 1.25, dead); heap.visible = hq > 0.01; if (heap.visible) { heap.position.copy(root.position); heap.position.y = root.position.y - (act?.sway?.(at).up ?? 0) * k; heap.quaternion.copy(yaw); const s = mix(0.3, 1, hq); heap.scale.set(s * k, (1.9 - 0.9 * hq) * ramp(0, 0.3, hq) * k, s * k); }
  };
}

/* ───────────── 동작 ───────────── */
const JOINTS = ['spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r'] as const;
type Pose = Partial<Record<(typeof JOINTS)[number], P3>>;
/** 평소: 두 팔을 앞으로 늘어뜨리고 손목이 꺾인 채 떠 있다. 고개는 종 쪽으로 기운다 */
const DROOP: Pose = { spine_02: [0.05, 0, 0.02], spine_03: [0.07, 0, 0.02], neck_01: [0.05, 0, 0], Head: [0.05, 0.05, -0.09], upperarm_l: [-0.24, 0, 0.12], lowerarm_l: [-0.72, -0.12, 0], hand_l: [0.85, 0, 0], upperarm_r: [-0.3, 0, -0.1], lowerarm_r: [-0.8, 0.14, 0], hand_r: [0.9, 0, 0] };
/** 때마다의 자세를 이어 준다. 첫 자세와 끝 자세는 평소 자세라 손이 툭 떨어지지 않는다 */
function poses(list: Array<[number, Pose]>): (t: number) => Record<string, P3> {
  const out: Record<string, P3> = {}; for (const j of JOINTS) out[j] = [0, 0, 0]; const zero: P3 = [0, 0, 0];
  return (t) => { let i = 0; while (i < list.length - 2 && t >= list[i + 1][0]) i++; const [t0, A] = list[i], [t1, B] = list[i + 1], f = ramp(t0, t1, t), start = 1 - Math.exp(-6 * t); for (const j of JOINTS) { const x = A[j] ?? DROOP[j] ?? zero, y = B[j] ?? DROOP[j] ?? zero, d = A[j] || i ? 1 : start; for (let c = 0; c < 3; c++) out[j][c] = mix(x[c] * d, y[c], f); } return out; };
}
const idle = (end: number): Act['keys'] => [[0, 'idle', 0.2], [end, 'idle', Math.min(2.5, 0.2 + end * 0.7)]];

/** 조종: 두 손을 머리 위로 뻗어 줄을 잡고 온몸으로 끌어내린다. 0.35초에 종이 크게 기울며 울린다 */
const TOLL = cue({ keys: idle(1.15), whole: true, sway: (t) => ({ up: 0.09 * hump(0, 0.17, 0.2, 0.33, t) - 0.13 * hump(0.2, 0.36, 0.5, 0.95, t), pitch: -0.1 * hump(0, 0.16, 0.2, 0.32, t) + 0.16 * hump(0.22, 0.36, 0.5, 0.95, t) }),
  bend: poses([[0, {}], [0.17, { spine_02: [-0.1, 0, 0], spine_03: [-0.12, 0.05, 0], Head: [-0.42, 0, 0], clavicle_l: [0, 0, 0.18], clavicle_r: [0, 0, -0.18], upperarm_l: [-2.45, 0, -0.18], lowerarm_l: [-0.35, 0, -0.1], hand_l: [0.1, 0, 0], upperarm_r: [-2.6, 0, 0.2], lowerarm_r: [-0.3, 0, 0.12], hand_r: [0.1, 0, 0] }], [0.35, { spine_01: [0.12, 0, 0], spine_02: [0.18, 0, 0], spine_03: [0.2, -0.06, 0], Head: [0.12, 0, 0], upperarm_l: [-0.75, 0, -0.22], lowerarm_l: [-1.25, -0.3, 0], hand_l: [0.2, 0, 0], upperarm_r: [-0.55, 0, 0.2], lowerarm_r: [-1.15, 0.3, 0], hand_r: [0.2, 0, 0] }], [0.62, { spine_01: [0.06, 0, 0], spine_02: [0.1, 0, 0], spine_03: [0.12, 0, 0], Head: [0.1, 0, -0.06], upperarm_l: [-1.05, 0, -0.18], lowerarm_l: [-1.1, -0.25, 0], hand_l: [0.4, 0, 0], upperarm_r: [-0.85, 0, 0.16], lowerarm_r: [-1.1, 0.25, 0], hand_r: [0.4, 0, 0] }], [1.12, {}]]) },
{ hang: (t, o) => { o.set(0.03, 2.66 - 0.1 * hump(0.2, 0.35, 0.4, 0.7, t), 0.3); return hump(0, 0.17, 0.66, 1.1, t); }, push: [[0.2, 5.6, 0.6]], ring: [0.35], pull: (t) => hump(0.05, 0.16, 0.6, 0.8, t) });
/** 흐느끼는 종: 허리를 굽혀 발밑 안개에서 종 하나를 건져 올려, 앞에 고이 내려놓는다 */
const KNELL = cue({ keys: idle(1.05), whole: true, sway: (t) => ({ up: -0.16 * hump(0, 0.16, 0.2, 0.42, t) - 0.12 * hump(0.4, 0.62, 0.68, 1, t), fwd: 0.1 * hump(0.2, 0.55, 0.65, 1, t), pitch: 0.2 * hump(0, 0.16, 0.2, 0.42, t) + 0.16 * hump(0.4, 0.62, 0.7, 1, t) }),
  bend: poses([[0, {}], [0.17, { spine_01: [0.16, 0, 0], spine_02: [0.2, 0, 0], spine_03: [0.18, 0, 0], Head: [0.05, 0, 0], upperarm_l: [-0.62, 0, 0.12], lowerarm_l: [-0.3, -0.2, 0], hand_l: [-0.2, 0, 0], upperarm_r: [-0.62, 0, -0.12], lowerarm_r: [-0.3, 0.2, 0], hand_r: [-0.2, 0, 0] }], [0.4, { spine_01: [-0.03, 0, 0], spine_02: [-0.06, 0, 0], spine_03: [-0.06, 0, 0], Head: [0.1, 0, 0], upperarm_l: [-1.2, 0, 0.1], lowerarm_l: [-0.75, -0.25, 0], hand_l: [-0.4, 0, 0], upperarm_r: [-1.2, 0, -0.1], lowerarm_r: [-0.75, 0.25, 0], hand_r: [-0.4, 0, 0] }], [0.62, { spine_01: [0.14, 0, 0], spine_02: [0.16, 0, 0], spine_03: [0.16, 0, 0], Head: [0.1, 0, 0], upperarm_l: [-0.95, 0, 0.12], lowerarm_l: [-0.12, -0.2, 0], hand_l: [0, 0, 0], upperarm_r: [-0.95, 0, -0.12], lowerarm_r: [-0.12, 0.2, 0], hand_r: [0, 0, 0] }], [1.02, {}]]) },
{ lift: (t, o) => { const u = ramp(0.14, 0.4, t), d = ramp(0.42, 0.62, t); o.set(0, mix(mix(0.42, 1.5, u), 0.5, d), mix(mix(0.42, 0.52, u), 0.72, d)); return ramp(0.05, 0.3, t) * ramp(0.86, 0.64, t); }, push: [[0.42, 1.6, 0.8]] });
/** 마지막 배웅: 두 소매를 천천히 활짝 펼쳤다가, 고개를 깊이 숙인다 */
const FAREWELL = cue({ keys: idle(1.5), whole: true, sway: (t) => ({ up: 0.1 * hump(0, 0.45, 0.7, 1.4, t), pitch: -0.06 * hump(0, 0.35, 0.5, 0.75, t) + 0.12 * hump(0.5, 0.85, 1.05, 1.45, t) }),
  bend: poses([[0, {}], [0.24, { spine_03: [0.1, 0, 0], Head: [0.16, 0, 0], upperarm_l: [-0.62, 0, -0.18], lowerarm_l: [-1.0, -0.65, 0], hand_l: [0.4, 0, 0], upperarm_r: [-0.62, 0, 0.18], lowerarm_r: [-1.0, 0.65, 0], hand_r: [0.4, 0, 0] }], [0.62, { spine_02: [-0.08, 0, 0], spine_03: [-0.12, 0, 0], Head: [-0.12, 0, 0], clavicle_l: [0, 0, 0.12], clavicle_r: [0, 0, -0.12], upperarm_l: [-0.38, 0, 1.32], lowerarm_l: [-0.28, 0, 0.12], hand_l: [-0.1, 0, 0.1], upperarm_r: [-0.38, 0, -1.32], lowerarm_r: [-0.28, 0, -0.12], hand_r: [-0.1, 0, -0.1] }], [0.98, { spine_01: [0.08, 0, 0], spine_02: [0.16, 0, 0], spine_03: [0.2, 0, 0], neck_01: [0.2, 0, 0], Head: [0.36, 0, 0], upperarm_l: [-0.42, 0, 1.12], lowerarm_l: [-0.3, 0, 0.06], hand_l: [0.35, 0, 0], upperarm_r: [-0.42, 0, -1.12], lowerarm_r: [-0.3, 0, -0.06], hand_r: [0.35, 0, 0] }], [1.48, {}]]) },
{ hang: (t, o) => { o.set(0, 2.75, -0.34); return hump(0.05, 0.55, 1.0, 1.45, t); }, push: [[0.6, 1.8, 0]], ring: [0.62] });
/** 백 번의 종소리: 두 팔이 떠오르며 머리 위에 큰 넋의 종이 맺히고, 울릴 때마다 온몸이 좌우로 끌려간다 */
const HUND = (() => {
  const base = poses([[0, {}], [0.42, { spine_02: [-0.12, 0, 0], spine_03: [-0.16, 0, 0], Head: [-0.36, 0, 0], clavicle_l: [0, 0, 0.2], clavicle_r: [0, 0, -0.2], upperarm_l: [-1.9, 0, 0.62], lowerarm_l: [-0.5, 0, 0], hand_l: [-0.2, 0, 0], upperarm_r: [-1.9, 0, -0.62], lowerarm_r: [-0.5, 0, 0], hand_r: [-0.2, 0, 0] }], [3.6, { spine_02: [-0.1, 0, 0], spine_03: [-0.12, 0, 0], Head: [-0.28, 0, 0], clavicle_l: [0, 0, 0.16], clavicle_r: [0, 0, -0.16], upperarm_l: [-1.75, 0, 0.66], lowerarm_l: [-0.55, 0, 0], hand_l: [-0.1, 0, 0], upperarm_r: [-1.75, 0, -0.66], lowerarm_r: [-0.55, 0, 0], hand_r: [-0.1, 0, 0] }], [4.2, {}]]);
  const beat = (t: number) => Math.cos((t - HUNDRED[0]) / 0.52 * PI) * ramp(0.1, 0.45, t) * ramp(4.05, 3.6, t), dip = (t: number) => Math.abs(beat(t)) ** 3;
  return cue({ keys: idle(4.25), sway: (t) => ({ up: 0.24 * hump(0.05, 0.5, 3.6, 4.2, t) - 0.05 * dip(t) }), bend: (t) => { const o = base(t), s = beat(t); o.spine_01[2] += 0.05 * s; o.spine_02[2] += 0.07 * s; o.spine_03[2] += 0.07 * s; o.Head[2] += 0.12 * s; o.upperarm_l[2] += 0.2 * s; o.upperarm_r[2] += 0.2 * s; o.lowerarm_l[0] -= 0.25 * dip(t); o.lowerarm_r[0] -= 0.25 * dip(t); return o; } },
    { great: (t) => hump(0.08, 0.5, 3.7, 4.2, t), ring: HUNDRED, push: HUNDRED.map((s, i): P3 => [s, 0.7, i % 2 ? -2.6 : 2.6]), hang: (t, o) => { o.set(0.62, 2.2, -0.24); return hump(0, 0.5, 3.7, 4.2, t); } });
})();
/** 평타 하나: 오른 소매를 왼쪽 허리에서 바깥으로 길게 쓸어 안개 자락을 날린다 */
const SWEEP = cue({ keys: idle(1.0), hit: 0.34, sway: (t) => ({ yaw: 0.3 * hump(0, 0.2, 0.22, 0.4, t) - 0.28 * hump(0.24, 0.42, 0.5, 0.95, t), fwd: 0.09 * hump(0.2, 0.36, 0.45, 0.9, t), pitch: 0.07 * hump(0.2, 0.36, 0.45, 0.9, t) }),
  bend: poses([[0, {}], [0.2, { spine_02: [0.04, 0.16, 0], spine_03: [0.05, 0.24, 0], Head: [0.05, -0.2, 0], upperarm_r: [-0.85, 0.75, 0.2], lowerarm_r: [-0.95, 0.5, 0], hand_r: [0.5, 0, 0] }], [0.36, { spine_02: [0.06, -0.1, 0], spine_03: [0.08, -0.18, 0], Head: [0.05, 0.14, 0], clavicle_r: [0, 0, -0.1], upperarm_r: [-1.42, -0.1, -0.12], lowerarm_r: [-0.15, 0, 0], hand_r: [-0.25, 0, 0] }], [0.54, { spine_02: [0.05, -0.16, 0], spine_03: [0.06, -0.24, 0], Head: [0.06, 0.18, 0], upperarm_r: [-1.05, -0.75, -0.5], lowerarm_r: [-0.25, 0, 0], hand_r: [0.35, 0, 0] }], [0.98, {}]]) }, { wisp: (t) => (t - 0.31) / 0.42 });
/** 평타 둘: 왼손으로 종을 앞으로 밀어 짧게 친다. 종이 앞으로 나와 딩 울리고 되돌아간다 */
const STRIKE = cue({ keys: idle(1.05), hit: 0.34, sway: (t) => ({ yaw: -0.24 * hump(0, 0.18, 0.22, 0.38, t) + 0.22 * hump(0.22, 0.38, 0.5, 0.95, t), fwd: -0.05 * hump(0, 0.18, 0.2, 0.34, t) + 0.12 * hump(0.22, 0.36, 0.45, 0.9, t) }),
  bend: poses([[0, {}], [0.19, { spine_02: [-0.03, -0.12, 0], spine_03: [-0.05, -0.2, 0.05], Head: [0, 0.16, 0], upperarm_l: [-0.7, 0.45, 0.7], lowerarm_l: [-1.35, 0, 0], hand_l: [-0.6, 0, 0] }], [0.35, { spine_02: [0.08, 0.1, 0], spine_03: [0.12, 0.18, 0], Head: [0.05, -0.12, 0], clavicle_l: [0, 0.1, 0], upperarm_l: [-1.45, 0, 0.14], lowerarm_l: [-0.12, 0, 0], hand_l: [-0.9, 0, 0] }], [0.55, { spine_02: [0.06, 0.06, 0], spine_03: [0.09, 0.1, 0], upperarm_l: [-1.15, 0, 0.2], lowerarm_l: [-0.4, 0, 0], hand_l: [0.1, 0, 0] }], [1.02, {}]]) },
{ hang: (t, o) => { const u = ramp(0.2, 0.35, t); o.set(mix(0.5, 0.26, u), mix(2.1, 1.92, u), mix(-0.42, 0.74, u)); return hump(0, 0.16, 0.48, 0.98, t); }, push: [[0.26, 4.6, 0]], ring: [0.34] });
/** 쓰러짐: 고개를 떨구고 팔이 처지더니, 속이 빠진 베만 제자리에 주저앉는다 */
const DEATH: Act = { keys: idle(4), whole: true, sway: (t) => { const q = ramp(0.16, 1.12, t); return { up: 0.05 * hump(0, 0.14, 0.18, 0.4, t) - 1.21 * q * q * (1.6 - 0.6 * q), fwd: 0.05 * q }; },
  bend: poses([[0, {}], [0.2, { spine_02: [-0.12, 0, 0.04], spine_03: [-0.14, 0, 0.05], Head: [-0.35, 0, 0.12], upperarm_l: [-0.5, 0, 0.5], lowerarm_l: [-0.5, 0, 0], hand_l: [0.3, 0, 0], upperarm_r: [-0.5, 0, -0.5], lowerarm_r: [-0.5, 0, 0], hand_r: [0.3, 0, 0] }], [0.72, { spine_01: [0.12, 0, 0], spine_02: [0.22, 0, 0.05], spine_03: [0.26, 0, 0.05], neck_01: [0.25, 0, 0], Head: [0.45, 0, 0.1], upperarm_l: [-0.25, 0, 0.35], lowerarm_l: [-0.2, 0, 0], hand_l: [0.4, 0, 0], upperarm_r: [-0.25, 0, -0.35], lowerarm_r: [-0.2, 0, 0], hand_r: [0.4, 0, 0] }], [1.2, { spine_01: [0.3, 0, 0], spine_02: [0.38, 0, 0.06], spine_03: [0.4, 0, 0.08], neck_01: [0.35, 0, 0], Head: [0.35, 0, 0.16], upperarm_l: [-0.2, 0, 1.0], lowerarm_l: [0, 0, 0.2], hand_l: [0.2, 0, 0], upperarm_r: [-0.2, 0, -1.0], lowerarm_r: [0, 0, -0.2], hand_r: [0.2, 0, 0] }], [4, { spine_01: [0.3, 0, 0], spine_02: [0.38, 0, 0.06], spine_03: [0.4, 0, 0.08], neck_01: [0.35, 0, 0], Head: [0.35, 0, 0.16], upperarm_l: [-0.2, 0, 1.0], lowerarm_l: [0, 0, 0.2], hand_l: [0.2, 0, 0], upperarm_r: [-0.2, 0, -1.0], lowerarm_r: [0, 0, -0.2], hand_r: [0.2, 0, 0] }]]) };

export const oyeonMoves: Moves = {
  idle: 'idle', calm: 'idle', run: 'idle', stride: 9, hover: 0.13, lean: 0.15, attacks: [SWEEP, STRIKE],
  casts: { oy_toll: TOLL, mech_oyeon: KNELL, oy_farewell: FAREWELL, ult: HUND }, death: DEATH, gear: toll,
  cloth: [ROBE, OVER, LAPPET(1), LAPPET(-1), SLEEVE(1), SLEEVE(-1)], clothLooks: [{ ...GAUZE, color: 0x7d8282 }, { ...GAUZE, color: 0x969b9a }],
};
/** 서 있는 자세: index.ts 의 stand 가 쓴다 */
export const oyeonDroop = DROOP as Record<string, P3>;

/** 귀환: 종이 앞으로 옮겨 와 세 번 울리고, 두 팔을 벌려 그 소리 고리 속으로 걸어 들어가며 풀어진다 */
export const oyeonHome: Act = cue({ keys: [[0, 'idle', 0], [7, 'idle', 2.4]], whole: true,
  bend: poses([[0, {}], [0.8, { Head: [0.22, 0, -0.05] }], [2.2, { spine_03: [-0.05, 0, 0], Head: [-0.12, 0, 0], upperarm_l: [-0.95, 0, 0.35], lowerarm_l: [-0.5, 0, 0], hand_l: [0.3, 0, 0], upperarm_r: [-0.95, 0, -0.35], lowerarm_r: [-0.5, 0, 0], hand_r: [0.3, 0, 0] }], [4.2, { spine_02: [-0.1, 0, 0], spine_03: [-0.12, 0, 0], Head: [-0.32, 0, 0], upperarm_l: [-1.1, 0, 0.95], lowerarm_l: [-0.3, 0, 0], hand_l: [0, 0, 0], upperarm_r: [-1.1, 0, -0.95], lowerarm_r: [-0.3, 0, 0], hand_r: [0, 0, 0] }], [7, { spine_02: [-0.1, 0, 0], spine_03: [-0.12, 0, 0], Head: [-0.32, 0, 0], upperarm_l: [-1.1, 0, 0.95], lowerarm_l: [-0.3, 0, 0], hand_l: [0, 0, 0], upperarm_r: [-1.1, 0, -0.95], lowerarm_r: [-0.3, 0, 0], hand_r: [0, 0, 0] }]]) },
{ hang: (t, o) => { o.set(0, 2.15, 1.05 - 0.25 * ramp(2, 4.4, t)); return ramp(0.1, 1.0, t); }, push: [[0.75, 0, 3.4], [1.75, 0, -3.4], [2.75, 0, 3.6], [3.75, 0, -3.8]], ring: [1, 2, 3, 4] });

/* ───────────── 「흐느끼는 종」: 땅에 세운 낡은 종 ───────────── */
/** 다 섰을 때의 크기 (장면 단위, 크기 배율 1 · 영웅은 10~12) */
export const MOURN_SIZE = { tall: 5.6, wide: 4.6 };
export interface MourningBell { root: THREE.Group; /** t 화면 시각 · ring 한 번 울리는 흐름 0~1 (0.18 에 종이 운다. 0 이면 바람에 조금 흔들릴 뿐) · rise 땅에서 솟은 정도 · fall 무너진 정도 */ update(t: number, ring?: number, rise?: number, fall?: number): void; dispose(): void }
let FRAME: { wood: THREE.BufferGeometry[]; rope: THREE.BufferGeometry } | null = null, PLANTS = 0;
const plain = (g: THREE.BufferGeometry, r: number, gr: number, b: number, k = 1): THREE.BufferGeometry => { const q = toCreasedNormals(g.index ? g.toNonIndexed() : g, 0.6); q.deleteAttribute('uv'); const n = q.attributes.position.count, P = q.attributes.position, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const s = k * (0.78 + 0.3 * rnd(Math.floor(P.getX(i) * 9) + Math.floor(P.getY(i) * 5) * 3 + Math.floor(P.getZ(i) * 9) * 7)); c[i * 3] = r * s; c[i * 3 + 1] = gr * s; c[i * 3 + 2] = b * s; } q.setAttribute('color', new THREE.BufferAttribute(c, 3)); return q; };
/** 나무틀: [왼 기둥, 오른 기둥, 들보] 와 묶은 밧줄 */
function frameGeo(): NonNullable<typeof FRAME> {
  if (FRAME) return FRAME; const log = (p: P3[], r: number, r1: number): THREE.BufferGeometry => sweep(p, [[r, r], [r * 0.92, r * 1.05], [r1, r1]], { seg: 9, sec: Array.from({ length: 7 }, (_, i): [number, number] => { const a = i / 7 * PI * 2; return [Math.cos(a) * (1 + 0.12 * Math.sin(i * 2.7)), Math.sin(a)]; }), up: [0, 0, 1] }), wood = (g: THREE.BufferGeometry[]) => mergeGeometries(g.map((x) => plain(x, 0.27, 0.215, 0.165)))!;
  FRAME = { wood: [wood([log([[-2.05, -0.2, 0.1], [-1.85, 1.8, 0.02], [-1.92, 3.6, 0.05], [-1.62, 5.35, -0.02]], 0.23, 0.15), log([[-2.2, -0.1, -1.0], [-1.95, 1.3, -0.5], [-1.85, 2.5, -0.05]], 0.13, 0.1)]), wood([log([[2.0, -0.2, -0.05], [2.05, 1.7, 0.06], [1.75, 3.4, 0], [1.88, 5.05, 0.05]], 0.22, 0.16), log([[2.15, -0.1, 0.95], [2.0, 1.2, 0.5], [1.85, 2.3, 0.05]], 0.13, 0.1)]), wood([log([[-2.35, 4.55, 0.1], [-0.8, 4.92, 0.04], [0.7, 4.8, 0.06], [2.35, 4.98, 0.02]], 0.2, 0.17)])],
    rope: mergeGeometries([...[[-1.75, 4.68], [1.82, 4.92]].flatMap(([x, y]) => [0, 1, 2].map((i) => ring(0.27, 0.055, 14, PI * 2, 5).rotateY(PI / 2).rotateZ(i * 0.9 - 0.9).translate(x, y, 0.05))), ...[-0.14, 0.02, 0.17].map((x) => ring(0.25, 0.06, 14, PI * 2, 5).rotateY(PI / 2).translate(x, 4.86, 0.05))].map((x) => plain(x, 0.36, 0.27, 0.16)))! }; return FRAME;
}
export function mourningBell(tint = 0xbfe8d6, scale = 1): MourningBell {
  const F = frameGeo(), G = bellGeo(), root = new THREE.Group(), box = new THREE.Group(), seed = ++PLANTS * 1.7, wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), bronze = new THREE.MeshStandardMaterial({ color: 0x46705e, vertexColors: true, roughness: 0.5, metalness: 0.35, emissive: tint, emissiveIntensity: 0 }), iron = new THREE.MeshStandardMaterial({ color: 0x55544f, roughness: 0.6, metalness: 0.5 }); let off = false;
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; to.add(o); return o; }, posts = F.wood.map((g) => mesh(g, wood, box)), rope = mesh(F.rope, wood, posts[2]); void rope;
  const bell = new THREE.Group(); bell.position.set(0, 4.62, 0.05); bell.scale.set(6.3, 6.3, 6.3); mesh(G.body, bronze, bell); const clap = mesh(G.clapper, iron, bell); clap.position.y = -0.075; box.add(bell); box.scale.setScalar(scale); root.add(box);
  const update = (t: number, ringing = 0, rise = 1, fall = 0): void => {
    // 땅에서: 두 기둥이 엇갈려 솟고 들보와 종이 뒤따른다. 무너질 때는 기둥이 벌어져 눕고 종이 떨어져 기운다
    const up = [ramp(0, 0.6, rise), ramp(0.15, 0.75, rise), ramp(0.3, 0.9, rise)], bR = ramp(0.4, 1, rise), f = fall * fall, breeze = 0.035 * Math.sin(t * 1.4 + seed) + 0.02 * Math.sin(t * 2.3 + seed * 2);
    posts[0].position.set(0, -5.8 * (1 - up[0]) - 0.7 * f, 0); posts[0].rotation.set(0.1 * f, 0, 1.25 * f); posts[1].position.set(0, -5.8 * (1 - up[1]) - 0.5 * f, 0); posts[1].rotation.set(-0.25 * f, 0, -1.2 * f); posts[2].position.set(0.3 * f, -5.6 * (1 - up[2]) - 4.75 * f, 0.9 * f); posts[2].rotation.set(0, 0.25 * f, -0.12 * f);
    const swing = 0.62 * Math.sin(ringing * PI * 5.5) * ramp(0, 0.1, ringing) * ramp(1, 0.25, ringing), land = ramp(0.35, 0.62, fall);
    bell.position.set(-0.2 * land, 4.62 - 5.6 * (1 - bR) - (4.62 - 3.02) * Math.min(1, fall / 0.45) ** 2 - 1.55 * land, 0.05 + 0.5 * land); bell.rotation.set(-1.35 * land + (0.9 * swing + 0.4 * breeze) * (1 - fall), 0, breeze * (1 - fall)); clap.rotation.x = -0.55 * swing + 0.4 * breeze; bronze.emissiveIntensity = 0.32 * ramp(0.1, 0.18, ringing) * ramp(0.9, 0.2, ringing);
  };
  update(0); return { root, update, dispose() { if (off) return; off = true; root.removeFromParent(); wood.dispose(); bronze.dispose(); iron.dispose(); } };
}
