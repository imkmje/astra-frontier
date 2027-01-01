/**
 * 로건: 수호 결전 사령관. 흰머리를 짧게 넘긴 예순 줄의 노장. 솜을 넣은 우주복 위에 닳은 회색 판갑을 겹쳐 입고, 목에는 두꺼운 고리 깃을 둘렀다.
 * 왼팔에는 대갈못을 박은 큰 방패, 오른쪽 어깨에는 짧고 굵은 대포. 방패와 대포는 몸에 굽지 않고 따로 움직인다 (wallGear).
 * 방벽과 성벽은 aegisDome() · citadelRing().
 */
import { press } from './hew';
import * as THREE from 'three';
import type { Act, Moves } from './actor';
import { ball, M, ring, soft, sweep, turn } from './bits';
import { faceOf } from './face';
import { ramp, sym, type Axis, type Forge, type P2 } from './forge';
import { manFace, OCT, peel, slab, stubble, weather } from './ironclad';
import { Kit, PI } from './kit';
import { bell, carve, chevron, comb, hugOf, hump, itemsOf, lockGeo, mix, rnd, skullOf, squat, stick } from './lady';
import type { Look } from './paint';
import type { Shape } from './physique';
import { Arms, dress, flashOf, kick, liveOf, once, pack, Pace, shelf, tiny, type Bit, type P3 } from './props';
import type { Doll, Suit } from './stage';
import type { Mats } from './velo';

/** 몸·방패·대포가 함께 쓰는 재질 */
const LOOK = {
  plate: { color: 0x6f6b62, kind: 'steel', metal: 0.5, rough: 0.48, freq: 38, bump: 2.1 },
  worn: { color: 0x57534b, kind: 'steel', metal: 0.52, rough: 0.5, freq: 46, bump: 2 },
  dark: { color: 0x2a2822, kind: 'steel', metal: 0.6, rough: 0.52, freq: 56, bump: 1.4 },
  pin: { color: 0x979184, kind: 'steel', metal: 0.8, rough: 0.36, freq: 40, bump: 0.5 },
  cyan: { color: 0x3fd4f2, kind: 'glow', glow: 3.6 },
  hide: { color: 0x3b3831, kind: 'hide', rough: 0.72, freq: 260, bump: 0.5 },
} satisfies Record<string, Look>;
type Key = keyof typeof LOOK;

/** 예순 줄의 얼굴: 무거운 눈두덩, 처진 볼, 넓은 턱, 굵은 코. 입꼬리는 굳게 내려앉았다 */
const face = () => carve((p, g, fr) => {
  p.z += fr * (0.0024 * g(0.03, 0.02, 0.024, 0.006) - 0.0016 * g(0.05, -0.042, 0.014, 0.018) + 0.002 * g(0.04, -0.066, 0.014, 0.014) + 0.0016 * g(0, -0.03, 0.013, 0.012));
  p.y -= fr * (0.0012 * g(0.043, 0.012, 0.014, 0.008) + 0.002 * g(0.024, -0.064, 0.008, 0.008));
  p.x *= 1 + 0.045 * ramp(-0.045, -0.08, p.y) * ramp(-0.125, -0.1, p.y);
}, manFace());
/** 이마의 머리선: 짧은 머리지만 앞은 아직 숱이 많다 */
const line = (x: number, z: number): number => { const y = z > 0.02 ? 0.064 + (z - 0.02) * 0.24 : z > -0.008 ? 0.03 + (z + 0.008) * 1.08 : z > -0.024 ? 0.03 + (z + 0.008) * 3.1 : z > -0.046 ? -0.02 : -0.02 + 0.028 * ramp(-0.046, -0.054, z) - ramp(-0.08, -0.105, z) * 0.086; return y + 0.008 * Math.exp(-(((Math.abs(x) - 0.05) / 0.012) ** 2)) * ramp(-0.012, 0.004, z); };

/* ───────────── 몸 ───────────── */
export function logan(f: Forge, m: Mats): void {
  const plate = m(LOOK.plate), worn = m(LOOK.worn), dark = m(LOOK.dark), pin = m(LOOK.pin), cyan = m(LOOK.cyan), hide = m(LOOK.hide);
  const pad = m({ color: 0x3d3a33, kind: 'cloth', rough: 0.86, freq: 190, bump: 1.6 }), rib = m({ color: 0x1f1d19, kind: 'cloth', rough: 0.85, freq: 150, bump: 1.2 });
  const skin = m({ color: 0xb98a6d, kind: 'stone', rough: 0.6, freq: 190, bump: 0.4 }), hair = m({ color: 0xc4c0b8, kind: 'steel', metal: 0, rough: 0.72, freq: 160, bump: 0.8 }), lock = m({ color: 0x97928a, kind: 'steel', metal: 0, rough: 0.76, freq: 160, bump: 0.8 }), fuzz = m({ color: 0x8f8b85, kind: 'stone', rough: 0.9, freq: 460, bump: 1.2 }), scar = m({ color: 0x8e3a2a, kind: 'stone', rough: 0.6, freq: 90, bump: 0.4 }), eyeW = m({ color: 0xd2cdc4, kind: 'steel', metal: 0, rough: 0.2, freq: 10, coat: 0.6 }), iris = m({ color: 0x5b4028, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 }), pupil = m({ color: 0x0b0a0a, kind: 'steel', metal: 0, rough: 0.1, freq: 10, coat: 1 });
  const plain = f.plate; f.plate = (o) => plain.call(f, { ...o, bev: Math.min(o.bev ?? 1, 0.0028) });
  f.suit(pad, pad, 0.004, (b) => b !== 'Head');
  const K = new Kit(f), g = f.fig, B = K.body, w = B.mean / 0.133, k0 = K.k, F = (p: P2[]): P2[] => p.map(([a, b]) => [a * w, b * k0]), n = g.at('neck_01'), H = g.at('Head');
  const T = { w: 0.008, h: 0.0045, mat: worn }, S = { mat: plate, trim: T }, D = { mat: worn, trim: { w: 0.006, h: 0.004, mat: dark } };
  const face0 = (s: number) => s * w / B.mean, rivet = (A: Axis, th: number, l: number, h: number, bone: string, r = 0.0068) => f.part(turn([[0, r * 0.8], [r * 0.7, r * 0.6], [r, 0]], 8).rotateX(PI / 2), pin, bone, stick(A, th, l, h));

  // 가슴: 우주복의 통짜 가슴판. 세로 솔기 둘과 가운데 좁은 틈, 아래로 겹쳐 내려온 배판
  const swell = (s: number, l: number) => { const a = Math.abs(s) / w, q = l / k0; return 0.034 * Math.exp(-(((a - 0.07) / 0.1) ** 2) - ((q - 0.44) / 0.13) ** 2) + 0.012 * Math.exp(-((a / 0.05) ** 2) - ((q - 0.36) / 0.12) ** 2); }, top: Axis = { ...B, rad: (t, l) => B.rad(t, l) + swell(t * B.mean, l) };
  K.chest({ ...S, th: 0.026, gap: 0.022, bulge: swell, out: [[0, 0.585], [0.07, 0.59], [0.125, 0.575], [0.17, 0.5], [0.2, 0.41], [0.24, 0.35], [0.255, 0.27], [0.2, 0.225], [0.1, 0.2], [0, 0.195]], grooves: [{ line: F([[0.1, 0.59], [0.118, 0.47], [0.112, 0.34], [0.09, 0.205]]), w: 0.0026, d: 0.008, both: true }, { line: F([[0.118, 0.47], [0.19, 0.44]]), w: 0.0026, d: 0.008, both: true }, { line: F([[0, 0.485], [0, 0.44]]), w: 0.0075, d: 0.012, mat: rib }, { line: F([[-0.108, 0.27], [0.108, 0.27]]), w: 0.0024, d: 0.007 }] });
  f.plate({ on: B, mat: worn, bone: 'spine_03', th: 0.016, gap: 0.046, cell: 0.018, bulge: swell, trim: { w: 0.005, h: 0.003, mat: dark }, out: F([[0.128, 0.425], [0.178, 0.41], [0.19, 0.345], [0.16, 0.315], [0.128, 0.33]]) });
  for (const [a, l] of [[0.052, 0.55], [0.15, 0.53], [0.21, 0.355], [0.16, 0.235], [0.05, 0.222]] as P2[]) for (const s of [1, -1]) rivet(top, s * face0(a), l * k0, 0.047, 'spine_03');
  K.lames(3, { ...D, from: 0.205, step: 0.05, h: 0.074, w: 0.2, th: 0.017, gap: 0.034 }); K.spine({ ...D, th: 0.02, gap: 0.016 });
  // 허리띠: 두꺼운 띠와 네모 죔쇠, 주머니
  K.belt({ mat: hide, l: 0.022, h: 0.066, gap: 0.034, th: 0.016, trim: { w: 0.007, h: 0.004, mat: rib } });
  { const X = stick(B, 0, 0.055 * k0, 0.056); f.part(slab([0.092, 0.092], 0.078, [0.026, 0.026]), plate, 'pelvis', X); f.part(soft(0.05, 0.012, 0.01, 0.003), cyan, 'pelvis', X.clone().multiply(M([0, 0, 0.014]))); for (const x of [-1, 1]) for (const y of [-1, 1]) f.part(ball(0.0055, undefined, undefined, 7), pin, 'pelvis', X.clone().multiply(M([x * 0.036, y * 0.029, 0.013]))); }
  for (const [a, W] of [[1.02, 0.07], [-1.02, 0.07], [1.75, 0.082], [-1.75, 0.082]] as P2[]) { const X = stick(B, a, 0.03, 0.066); f.part(soft(W, 0.098, 0.048, 0.012), hide, 'pelvis', X); f.part(soft(W * 1.05, 0.04, 0.053, 0.012), rib, 'pelvis', X.clone().multiply(M([0, 0.032, 0.002]))); f.part(soft(0.02, 0.024, 0.008, 0.003), pin, 'pelvis', X.clone().multiply(M([0, 0.012, 0.028]))); }

  // 목: 골진 속깃 둘레를 두꺼운 고리 깃이 감싼다. 앞은 턱 밑까지, 뒤는 뒤통수 가운데까지 솟는다
  K.gorget(3, rib, rib, 0.084, 0.03);
  const up = (t: number) => 0.052 + 0.056 * (0.5 - 0.5 * Math.cos(t)) ** 1.4, cR = (t: number, l: number) => 0.116 + 0.022 * Math.abs(Math.sin(t)) + 0.012 * Math.max(0, Math.cos(t)) + 0.09 * Math.max(0, l), wall = (grow: number): Axis => f.shell([0, n.y - 0.045, n.z + 0.004], [0, n.y + 0.2, n.z - 0.006], 'spine_03', (t, l) => cR(t, l) + grow, 0.15);
  const band = (a: number, b: number, lo: (t: number) => number, hi: (t: number) => number, N = 30): P2[] => [...Array.from({ length: N + 1 }, (_, i): P2 => { const t = mix(a, b, i / N); return [t * 0.15, lo(t)]; }), ...Array.from({ length: N + 1 }, (_, i): P2 => { const t = mix(b, a, i / N); return [t * 0.15, hi(t)]; })];
  f.plate({ on: wall(-0.022), mat: rib, bone: 'spine_03', th: 0.006, gap: 0, cell: 0.026, out: band(-PI, PI, () => 0, (t) => up(t) + 0.044) });
  f.plate({ on: wall(0), mat: hide, bone: 'spine_03', th: 0.022, gap: 0, cell: 0.02, crease: 1.2, bulge: (s, l) => 0.012 * Math.sin(PI * Math.min(1, l / (up(s / 0.15) + 0.045))), out: band(-PI, PI, () => -0.02, (t) => up(t) + 0.045), grooves: [{ line: [[0.75, -0.02], [0.82, 0.085]].map(([a, b]): P2 => [a * 0.15, b]), w: 0.002, d: 0.006, both: true }, { line: [[1.65, -0.02], [1.65, 0.12]].map(([a, b]): P2 => [a * 0.15, b]), w: 0.002, d: 0.006, both: true }] });
  const lip = (h: (t: number) => number, off: number, r: number, mat: THREE.Material) => f.part(sweep(Array.from({ length: 41 }, (_, i): P3 => { const t = i / 40 * PI * 2 + PI, l = h(t), R = cR(t, l) + off; return [Math.sin(t) * R, n.y - 0.045 + l, n.z + 0.004 - 0.05 * l + Math.cos(t) * R]; }), [[r, r]], { seg: 80, sec: Array.from({ length: 8 }, (_, i): P2 => [Math.cos(i / 4 * PI), Math.sin(i / 4 * PI)]), up: [0, 1, 0.001] }), mat, 'spine_03');
  lip((t) => up(t) + 0.045, 0.012, 0.0165, hide); lip(() => -0.012, 0.016, 0.0125, worn);
  for (const s of [1, -1]) chevron(f, stick(wall(0.03), s * 0.62, 0.05, 0.007, PI), 1.55, cyan, 'spine_03', rib);
  for (const s of [1, -1]) f.part(soft(0.03, 0.05, 0.012, 0.004), dark, 'spine_03', stick(wall(0.026), s * 1.25, 0.06, 0.003));

  // 얼굴
  const fk = 1.14, fa: P3 = [0, H.y + 0.112, H.z + 0.082], fi = f.mark(); faceOf(f, face(), { skin, hair, lock, white: eyeW, iris, pupil }, fa, fk, [0, -0.02, -0.165]);
  const it = itemsOf(f); it.splice(it.length - 85, 85); const Q = it[fi].geo;
  const cap = peel(Q, fa, fk, (x, y, z) => y - line(x, z) + 0.0014 * Math.sin(x * 900) * Math.sin(z * 700 + y * 500), (h, _x, y) => ({ up: -0.001 + 0.005 * ramp(-0.001, 0.02, h) + 0.0035 * ramp(0.05, 0.1, y), tone: 0.5 + 0.34 * ramp(0.02, 0.085, y), skin: ramp(0.014, 0.001, h) }), [0.86, 0.47, 0.31]);
  // 수염: 턱과 코밑이 희고 볼은 성글다
  f.part(peel(Q, fa, fk, (x, y, z) => stubble(x, y, z) - 0.1, (h, x, y) => { const wh = Math.exp(-((x / 0.026) ** 2) - ((y + 0.088) / 0.02) ** 2); return { up: -0.001 + 0.0052 * ramp(0, 0.7, h), tone: 0.95 + 0.5 * wh, skin: 0.16 + 0.84 * ramp(0.8, 0.08, h) - 0.1 * wh }; }, [1.75, 0.88, 0.55]), fuzz, 'Head');
  weather(Q, fa, fk); const hug = hugOf(Q), at = (x: number, y: number, z: number): P3 => [fa[0] + x * fk, fa[1] + y * fk, fa[2] + z * fk]; f.part(cap, hair, 'Head');
  // 짧은 머리: 앞머리를 세워 오른쪽으로 비스듬히 넘기고, 옆은 바짝 붙여 뒤로 빗었다
  const Z = skullOf(fa, fk);
  // 가닥은 머리통에 눕힌다 (넓은 면이 살갗과 나란하다)
  const Zc = at(0, 0.02, -0.066), off = (p: P3[]): P3 => { const q = p[p.length >> 1]; return [q[0] - Zc[0], q[1] - Zc[1], q[2] - Zc[2]]; }, wisp = (p: P3[], r: number, o: Parameters<typeof lockGeo>[2]) => tiny((up, k) => lockGeo(p.map(up), r * k, { up: off(p), ...o }));
  for (let i = 0; i < 260; i++) { const a = (rnd(i) - 0.5) * 2.7, e = mix(0.56, 1.45, rnd(i + 200) ** 0.9) - 0.16 * Math.abs(a), edge = ramp(0.95, 0.56, e), a1 = a - 0.38 - 0.25 * rnd(i + 70), e1 = Math.min(1.52, e + 0.2 + 0.14 * rnd(i + 50)); f.part(wisp(comb(Z, a, e, a1, e1, 0.005 + 0.0085 * edge + 0.003 * rnd(i + 90), 0.18, 5, 0.0075), 0.0046 * (0.75 + 0.5 * rnd(i + 110)), { seg: 5, tip: 0.3, flat: 0.6 }), i % 5 === 1 ? lock : hair, 'Head'); }
  for (let i = 0; i < 110; i++) { const s = i % 2 ? 1 : -1, a = s * mix(1.2, 3.1, rnd(i + 300)), e = mix(0.72, 1.3, rnd(i + 330)); f.part(wisp(comb(Z, a, e, a + s * 0.24, e - 0.12, 0.0015 + 0.0015 * rnd(i + 360), 0.06, 4, 0.0062), 0.0042 * (0.8 + 0.4 * rnd(i + 390)), { seg: 3, tip: 0.4, flat: 0.5 }), i % 4 === 1 ? lock : hair, 'Head'); }
  for (let i = 0; i < 170; i++) { const s = i % 2 ? 1 : -1, a = s * mix(1.15, 3.1, rnd(i + 500)), lo = Math.abs(a) < 1.5 ? 0.42 : Math.abs(a) < 1.95 ? 0.5 : -0.1, e = mix(lo, 0.85, rnd(i + 530)); f.part(wisp(comb(Z, a, e, a + s * 0.16, e - 0.13, 0.001 + 0.001 * rnd(i + 560), 0.05, 3, 0.0052), 0.0032 * (0.8 + 0.4 * rnd(i + 590)), { seg: 3, tip: 0.3, flat: 0.45 }), i % 3 === 1 ? lock : hair, 'Head'); }
  // 수염 올: 살갗의 점에서 아래로 짧게 자란다. 턱끝과 코밑이 촘촘하다
  { const P = Q.attributes.position, N = Q.attributes.normal; let made = 0; for (let i = 0; made < 420 && i < 9000; i++) { const j = Math.floor(rnd(i + 0.37) * P.count), x = P.getX(j) / fk, y = (P.getY(j) - fa[1]) / fk, z = (P.getZ(j) - fa[2]) / fk, d = stubble(x, y, z), chin = Math.exp(-((x / 0.03) ** 2) - ((y + 0.085) / 0.024) ** 2) + Math.exp(-((x / 0.026) ** 2) - ((y + 0.05) / 0.007) ** 2); if (d < 0.35 || rnd(i + 0.71) > 0.3 + chin) continue; made++;
      const o: P3 = [P.getX(j), P.getY(j), P.getZ(j)], n0: P3 = [N.getX(j), N.getY(j), N.getZ(j)], L = y > -0.062 && Math.abs(x) < 0.03 ? 0.0048 : 0.006 + 0.004 * chin, lean = (rnd(i + 5) - 0.5) * 0.5, q = (u: number, out: number): P3 => [o[0] + n0[0] * out + (x * 3 + lean) * u * 0.3, o[1] + n0[1] * out - u, o[2] + n0[2] * out]; f.part(wisp([q(0, 0.0002), q(L * 0.5, 0.0028), q(L, 0.0022)], 0.0011, { seg: 2, tip: 0.2, flat: 0.8 }), rnd(i + 9) < 0.35 + 0.4 * Math.min(1, chin) ? hair : lock, 'Head'); } }
  // 눈썹: 짙고 헝클어진 회색 털. 안쪽 끝이 낮다
  for (const s of [1, -1]) for (let i = 0; i < 40; i++) { const u = i / 39, x = 0.0115 + u * 0.037, y = 0.0125 + 0.0072 * Math.sin(u * 2.3) - 0.002 * u + ((i * 7) % 5 - 2) * 0.0009, q = (dx: number, dy: number, l: number) => hug(at(s * (x + dx), y + dy, 0.032 - 0.02 * u), l); f.part(tiny((up, k) => sweep([q(0, -0.0015, 0.0002), q(0.004, 0.0008, 0.0022), q(0.0085, 0.0016, 0.001)].map(up), [[0.0009 * k, 0.0007 * k], [0.0013 * k, 0.001 * k], [0.0003 * k, 0.0003 * k]], { seg: 4, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] })), i % 3 ? lock : fuzz, 'Head'); }
  // 왼쪽 관자놀이와 뺨의 붉은 생채기 (초상화와 같은 쪽)
  for (const P of [[[0.054, 0.012, 0.0], [0.06, 0.002, -0.006], [0.064, -0.01, -0.012]], [[0.047, 0.004, 0.006], [0.056, -0.008, -0.002], [0.06, -0.02, -0.01]], [[0.049, -0.022, 0.004], [0.054, -0.029, -0.002], [0.057, -0.034, -0.008]]] as P3[][]) f.part(sweep(P.map((p) => hug(at(...p), 0.0004)), [[0.0003, 0.0003], [0.0014, 0.0008], [0.0003, 0.0003]], { seg: 8 }), scar, 'Head');

  // 등: 생명 유지 짐. 두 산소통과 환기 살, 푸른 표시등
  { const y = g.at('spine_03').y + 0.0, z = -0.2; f.part(slab([0.26, 0.3], 0.34, [0.1, 0.11]), worn, 'spine_03', [0, y, z]); f.part(slab([0.18, 0.2], 0.22, [0.05, 0.05]), dark, 'spine_03', [0, y + 0.02, z - 0.055]); for (let i = 0; i < 5; i++) f.part(soft(0.15, 0.012, 0.016, 0.004), plate, 'spine_03', M([0, y + 0.09 - i * 0.032, z - 0.082], [0.5, 0, 0])); f.part(soft(0.1, 0.012, 0.008, 0.003), cyan, 'spine_03', [0, y - 0.09, z - 0.075]);
    for (const s of [1, -1]) { f.part(turn([[0, -0.19], [0.03, -0.185], [0.045, -0.16], [0.045, 0.13], [0.03, 0.155], [0.014, 0.16], [0.014, 0.18], [0, 0.18]], 16, 0.6), plate, 'spine_03', [s * 0.165, y - 0.03, z - 0.012]); for (const d of [-0.11, 0.08]) f.part(ring(0.046, 0.0055, 20, PI * 2, 6).rotateX(PI / 2), dark, 'spine_03', [s * 0.165, y - 0.03 + d, z - 0.012]);
      f.part(sweep([[s * 0.165, y + 0.14, z - 0.012], [s * 0.15, y + 0.2, z + 0.02], [s * 0.12, y + 0.19, z + 0.075]], [[0.012, 0.012]], { seg: 10 }), rib, 'spine_03'); } }
  // 오른쪽 어깨 뒤에 대포 받침 (대포는 gear 가 단다)
  f.part(slab([0.09, 0.075], 0.12, [0.07, 0.06]), dark, 'spine_03', M([-0.15, 1.5, -0.155], [-0.25, 0, 0.15])); f.part(turn([[0, -0.05], [0.036, -0.047], [0.036, 0.047], [0, 0.05]], 16, 0.5).rotateZ(PI / 2), pin, 'spine_03', [GUN[0], GUN[1] - 0.052, GUN[2] - 0.02]);

  const k = f.mark(), a = g.at('upperarm_l'), h = g.at('hand_l'), c = g.at('calf_l'), ft = g.at('foot_l');
  // 어깨: 빗장뼈와 위팔을 반씩 따라가는 둥글고 큰 덮개, 그 밑으로 겹쳐 내려가는 판 둘
  const cl = g.id('clavicle_l'), ua = g.id('upperarm_l'), dome = (r: (l: number) => number, q: number): Axis => ({ ...f.shell([a.x - 0.07, a.y + 0.014, a.z], [a.x + 0.24, a.y + 0.002, a.z], 'upperarm_l', (t, l) => r(l) * (1 + 0.05 * Math.abs(Math.cos(t))), 0.14), weigh: () => (q > 0 ? [[cl, q], [ua, 1 - q]] : [[ua, 1]]) }), mv = (p: P2[], x = 0): P2[] => p.map(([s, l]) => [s - PI / 2 * 0.14 + x, l]);
  const c1 = dome((l) => 0.15 - 3.6 * (l - 0.095) ** 2, 0.55), c2 = dome((l) => 0.128 - 1.6 * Math.max(0, l - 0.13) ** 2, 0.25), c3 = dome((l) => 0.109 - 1.2 * Math.max(0, l - 0.19) ** 2, 0);
  f.plate({ on: c3, mat: worn, th: 0.015, gap: 0.004, cell: 0.022, trim: { w: 0.007, h: 0.004, mat: dark }, out: mv(sym([[0, 0.292], [0.13, 0.286], [0.22, 0.25], [0.21, 0.18], [0, 0.175]])) });
  f.plate({ on: c2, mat: plate, th: 0.018, gap: 0.004, cell: 0.02, trim: T, out: mv(sym([[0, 0.24], [0.13, 0.234], [0.23, 0.195], [0.232, 0.12], [0, 0.11]])) });
  f.plate({ on: c1, mat: plate, th: 0.024, gap: 0.004, cell: 0.017, trim: { w: 0.011, h: 0.005, mat: worn }, out: mv(sym([[0, 0.196], [0.1, 0.193], [0.19, 0.166], [0.256, 0.11], [0.25, 0.045], [0.16, 0.004], [0, -0.006]])), grooves: [{ line: mv([[-0.105, 0.193], [-0.12, 0.1], [-0.098, 0.0]]), w: 0.003, d: 0.01 }, { line: mv([[0.105, 0.193], [0.12, 0.1], [0.098, 0.0]]), w: 0.003, d: 0.01 }, { line: mv([[-0.12, 0.1], [-0.25, 0.09]]), w: 0.0026, d: 0.008 }] });
  // 어깨판 앞에 덧댄 모난 판과 줄지은 푸른 화살 불빛
  f.plate({ on: c1, mat: worn, th: 0.014, gap: 0.029, cell: 0.016, trim: { w: 0.006, h: 0.003, mat: dark }, out: mv([[0.03, 0.178], [0.086, 0.17], [0.1, 0.1], [0.082, 0.022], [0.03, 0.02], [0.018, 0.1]]) });
  for (let i = 0; i < 6; i++) { const X = stick(c1, (-PI / 2 * 0.14 + 0.058) / 0.14, 0.04 + i * 0.023, 0.0455); for (const s of [1, -1]) f.part(soft(0.0165, 0.0055, 0.005, 0.0015), cyan, i < 6 ? 'upperarm_l' : 'spine_03', X.clone().multiply(M([s * 0.0058, 0, 0], [0, 0, -s * 0.7]))); }
  for (const [s, l] of [[-0.075, 0.17], [-0.075, 0.025], [0.16, 0.14], [0.185, 0.06], [-0.16, 0.14], [-0.185, 0.06]] as P2[]) { const X = stick(c1, (-PI / 2 * 0.14 + s) / 0.14, l, 0.0275); f.part(turn([[0, 0.0065], [0.006, 0.0045], [0.0085, 0]], 8).rotateX(PI / 2), pin, 'upperarm_l', X); }
  // 어깨 앞의 죔쇠: 가슴판과 어깨판을 잇는 네모 고리
  f.part(slab([0.052, 0.044], 0.07, [0.022, 0.018]), dark, 'spine_03', M([0.152, a.y - 0.035, 0.108], [-0.25, 0.45, -0.1]));
  // 팔
  K.upperArm(D); K.elbow({ mat: plate, trim: { w: 0, mat: dark }, r: 0.066 }); K.forearm({ ...D, full: true, th: 0.018, flare: 0.012 }); const L = K.fore.len, um = -PI / 2 * K.fore.mean, fr = (p: P2[], x = 0): P2[] => p.map(([s, l]) => [s + um + x, l]);
  f.plate({ on: K.fore, mat: plate, bone: 'lowerarm_l', th: 0.026, gap: 0.022, cell: 0.016, trim: T, bulge: (_s, l) => 0.02 * ramp(0.14, 0.04, l), out: fr(sym([[0, 0.016], [0.07, 0.024], [0.112, 0.07], [0.104, L - 0.08], [0.066, L - 0.036], [0, L - 0.03]])), grooves: [{ line: fr([[-0.05, 0.03], [-0.05, L - 0.05]]), w: 0.003, d: 0.009 }, { line: fr([[0.05, 0.03], [0.05, L - 0.05]]), w: 0.003, d: 0.009 }] });
  for (const l of [0.05, L - 0.075]) for (const s of [-1, 1]) f.part(turn([[0, 0.006], [0.006, 0.004], [0.008, 0]], 8).rotateX(PI / 2), pin, 'lowerarm_l', stick(K.fore, -PI / 2 + s * 0.5, l, 0.05 + (l < 0.1 ? 0.012 : 0)));
  f.part(turn([[0.05, -0.02], [0.064, -0.015], [0.064, 0.015], [0.05, 0.02]], 20, 0.5).rotateZ(PI / 2), dark, 'lowerarm_l', [h.x - 0.03, h.y, h.z]);
  K.hand({ mat: worn, knuckle: rib, k: 1.2 });
  // 주먹 마디를 덮는 판
  f.part(slab([0.09, 0.082], 0.052, [0.02, 0.016]).rotateX(PI / 2).rotateY(PI / 2), plate, 'hand_l', M([h.x + 0.068, h.y + 0.03, h.z + 0.006], [0, 0, -0.05]));
  // 다리: 넓은 치마판, 둥근 무릎, 나팔처럼 벌어진 정강이 갑
  const th = (p: P2[], x: number): P2[] => p.map(([s, l]) => [s + x, l]), TL = K.thigh.len;
  for (const [x, wd, len, gap] of [[0.21, 0.07, 0.24, 0.026], [0.03, 0.082, 0.27, 0.04]] as const) for (let i = 1; i >= 0; i--) f.plate({ on: K.thigh, mat: i ? worn : plate, bone: 'thigh_l', th: 0.02, gap: gap - i * 0.014, cell: 0.019, trim: i ? D.trim : T, bulge: (_s, l) => 0.022 * ramp(-0.04, 0.16, l), out: th(sym([[0, -0.06 + i * 0.12], [wd * 0.9, -0.05 + i * 0.12], [wd * 1.08, len * 0.45 + i * 0.07], [wd * 0.86, len * 0.94 + i * 0.05], [0, len + i * 0.05]]), x), grooves: i ? [] : [{ line: th([[-wd * 0.72, len * 0.62], [wd * 0.72, len * 0.62]], x), w: 0.0028, d: 0.008 }] });
  K.cuisse({ ...S, th: 0.018, gap: 0.011 }); f.plate({ on: K.thigh, mat: worn, bone: 'thigh_l', th: 0.012, gap: 0.009, cell: 0.026, trim: D.trim, out: th(sym([[0, 0.12], [0.09, 0.14], [0.085, TL * 0.72], [0, TL * 0.78]]), PI * K.thigh.mean) });
  K.knee({ ...S, r: 0.074 }); rivet(K.shin, 0.55, 0.0, 0.034, 'calf_l'); rivet(K.shin, -0.55, 0.0, 0.034, 'calf_l');
  K.greave({ ...S, th: 0.026, gap: 0.014, flare: 0.055, grooves: [{ line: [[0.045, 0.09], [0.052, 0.3], [0.1, 0.35]], w: 0.003, d: 0.009, both: true }] });
  f.part(turn([[0.02, -0.12], [0.027, -0.11], [0.027, 0.06], [0.017, 0.07], [0.017, 0.12]], 12, 0.5), pin, 'calf_l', [c.x + 0.074, c.y - 0.18, -0.055]);
  K.boot({ mat: dark, second: worn, sole: rib, k: 1.3 });
  f.part(sweep([[ft.x, 0.116, 0.005], [ft.x, 0.104, 0.07], [ft.x, 0.08, 0.135]], [[0.054, 0.021], [0.068, 0.023], [0.07, 0.018]], { seg: 6, sec: OCT, up: [0, 1, 0], crease: 0.4 }), plate, 'foot_l'); f.part(sweep([[ft.x, 0.054, 0.13], [ft.x, 0.052, 0.195], [ft.x, 0.038, 0.252], [ft.x, 0.027, 0.276]], [[0.076, 0.036], [0.077, 0.036], [0.066, 0.026], [0.05, 0.013]], { seg: 8, sec: OCT, up: [0, 1, 0], crease: 0.4 }), plate, 'ball_l'); f.part(slab([0.125, 0.105], 0.095, [0.062, 0.05]), worn, 'foot_l', [ft.x, 0.054, -0.104]);
  f.mirror(k); f.plate = plain;
  // 오른쪽 장갑만 더 두껍다: 팔뚝 옆의 공이 통과 주먹 덮개
  { const X = (p: P3): P3 => [-p[0], p[1], p[2]]; f.part(turn([[0, -0.1], [0.018, -0.097], [0.024, -0.08], [0.024, 0.05], [0.012, 0.056], [0.012, 0.11], [0, 0.11]], 12, 0.5).rotateZ(PI / 2), pin, 'lowerarm_r', X([h.x - 0.13, h.y + 0.072, h.z + 0.045])); f.part(turn([[0, -0.1], [0.018, -0.097], [0.024, -0.08], [0.024, 0.05], [0.012, 0.056], [0.012, 0.11], [0, 0.11]], 12, 0.5).rotateZ(PI / 2), pin, 'lowerarm_r', X([h.x - 0.13, h.y + 0.072, h.z - 0.045])); f.part(slab([0.098, 0.088], 0.028, [0.052, 0.046]).rotateZ(PI / 2), plate, 'hand_r', X([h.x + 0.118, h.y + 0.012, h.z + 0.006])); f.part(soft(0.006, 0.022, 0.06, 0.002), cyan, 'lowerarm_r', X([h.x - 0.06, h.y + 0.078, h.z])); }
}

/* ───────────── 방패와 대포 ───────────── */
/** 방패의 반높이와 손잡이 자리 (방패 가운데 기준, 앞 +z) */
/** 지은 방패를 줄여 다는 배율 [너비, 높이]: 다리를 다 가리지 않을 만큼 */
const CUT: P2 = [0.88, 0.84];
const HI = 0.56, HALF = HI * CUT[1], BAR: P3 = [-0.02, 0.33, -0.125], GRIP: P3 = [BAR[0] * CUT[0], BAR[1] * CUT[1], BAR[2]];
/** 대포의 포이 자리 (지은 몸의 좌표) 와 포구까지의 거리 */
const GUN: P3 = [-0.225, 1.65, -0.105], MUZZLE = 0.43;
/** 모서리를 깎은 판을 앞뒤로 밀어낸 조각. o: 바깥선 (x, y) · d 두께 · b 빗면 */
const slabOf = (o: P2[], d: number, b = 0.006): THREE.BufferGeometry => { const s = new THREE.Shape(o.map(([x, y]) => new THREE.Vector2(x, y))); return new THREE.ExtrudeGeometry(s, { depth: d - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, steps: 1 }).translate(0, 0, b); };
const inset = (o: P2[], d: number): P2[] => { const n = o.length; return o.map((p, i) => { const a = o[(i + n - 1) % n], c = o[(i + 1) % n], e1 = [p[0] - a[0], p[1] - a[1]], e2 = [c[0] - p[0], c[1] - p[1]], l1 = Math.hypot(e1[0], e1[1]), l2 = Math.hypot(e2[0], e2[1]), n1 = [-e1[1] / l1, e1[0] / l1], n2 = [-e2[1] / l2, e2[0] / l2], s = 1 + n1[0] * n2[0] + n1[1] * n2[1]; return [p[0] + (n1[0] + n2[0]) / s * d, p[1] + (n1[1] + n2[1]) / s * d]; }); };
const shieldBits = once(() => {
  const o: Array<Bit<Key>> = [], nail = (r: number) => turn([[0, r * 0.75], [r * 0.72, r * 0.55], [r, 0]], 8).rotateX(PI / 2);
  // 가운데 판과 뒤로 꺾인 두 날개판
  const mid: P2[] = [[-0.19, -HI + 0.05], [-0.12, -HI], [0.12, -HI], [0.19, -HI + 0.05], [0.19, HI - 0.04], [0.13, HI], [-0.13, HI], [-0.19, HI - 0.04]], wing: P2[] = [[0, -HI + 0.05], [0.12, -HI + 0.16], [0.175, -0.3], [0.175, 0.3], [0.12, HI - 0.13], [0, HI - 0.04]];
  o.push(['worn', slabOf(mid, 0.026)], ['plate', slabOf(inset(mid, 0.03), 0.018, 0.007), M([0, 0, 0.022])]);
  for (const s of [1, -1]) { const X = M([s * 0.186, 0, 0.0], [0, s * 0.46, 0]), W = s > 0 ? wing : wing.map(([x, y]): P2 => [-x, y]).reverse(); o.push(['worn', slabOf(W, 0.024), X], ['plate', slabOf(inset(W, 0.026), 0.015, 0.006), X.clone().multiply(M([0, 0, 0.021]))]);
    for (const y of [-0.42, -0.21, 0, 0.21, 0.42]) o.push(['pin', nail(0.0125), X.clone().multiply(M([s * 0.014, y, 0.024]))]); for (const y of [-0.27, 0.27]) o.push(['pin', nail(0.0125), X.clone().multiply(M([s * 0.158, y, 0.024]))]);
    // 이음매를 덮는 세로 띠와 날개의 가로 살
    o.push(['dark', soft(0.034, HI * 2 - 0.14, 0.024, 0.007), M([s * 0.186, 0, 0.026])]); for (const y of [-0.15, 0.15]) o.push(['dark', soft(0.13, 0.026, 0.014, 0.005), X.clone().multiply(M([s * 0.09, y, 0.04]))]); }
  // 가로 보강대 셋, 못, 내다보는 틈, 가운데 문장판
  for (const y of [-0.4, 0.13, 0.36]) { o.push(['worn', soft(0.33, 0.052, 0.022, 0.007), M([0, y, 0.045])]); for (const x of [-0.13, 0, 0.13]) o.push(['pin', nail(0.0115), M([x, y, 0.055])]); }
  o.push(['dark', soft(0.21, 0.045, 0.02, 0.006), M([0, 0.47, 0.041])], ['cyan', soft(0.17, 0.012, 0.012, 0.003), M([0, 0.47, 0.048])]);
  const badge: P2[] = [[0, -0.32], [0.088, -0.23], [0.088, -0.02], [0, 0.03], [-0.088, -0.02], [-0.088, -0.23]]; o.push(['dark', slabOf(badge, 0.02, 0.006), M([0, 0, 0.036])]);
  // 문장: 성벽을 닮은 빛줄기 둘
  for (const y of [-0.115, -0.165]) for (const s of [1, -1]) o.push(['cyan', soft(0.07, 0.0155, 0.01, 0.003), M([s * 0.027, y, 0.057], [0, 0, -s * 0.62])]);
  // 땅에 박히는 아래 날
  o.push(['pin', slabOf([[-0.13, -HI + 0.012], [-0.09, -HI - 0.03], [0.09, -HI - 0.03], [0.13, -HI + 0.012], [0.12, -HI + 0.07], [-0.12, -HI + 0.07]], 0.03, 0.009), M([0, 0, 0.008])]);
  // 뒤: 뼈대, 손잡이, 팔뚝을 거는 가죽 고리
  o.push(['dark', soft(0.05, 1.0, 0.022, 0.006), M([0.06, 0, -0.01])], ['dark', soft(0.05, 1.0, 0.022, 0.006), M([-0.1, 0, -0.01])]); for (const y of [-0.28, 0.08, 0.5]) o.push(['dark', soft(0.3, 0.04, 0.02, 0.006), M([-0.01, y, -0.012])]);
  const [x, y, z] = BAR; o.push(['hide', turn([[0, -0.075], [0.016, -0.074], [0.018, 0], [0.016, 0.074], [0, 0.075]], 12), M([x, y, z])]); for (const s of [1, -1]) o.push(['dark', sweep([[x, y + s * 0.07, z], [x, y + s * 0.098, z + 0.012], [x, y + s * 0.1, -0.01]], [[0.012, 0.012]], { seg: 10 })]);
  o.push(['hide', sweep(Array.from({ length: 9 }, (_, i): P3 => { const a = i / 8 * PI; return [0.17, y + Math.cos(a) * 0.082, -0.012 - Math.sin(a) * 0.17]; }), [[0.026, 0.006]], { seg: 16, up: [1, 0, 0] })]);
  return pack(o);
});
const gunBits = once(() => {
  const o: Array<Bit<Key>> = [], X = (g: THREE.BufferGeometry) => g.rotateX(PI / 2);
  o.push(['worn', X(slab([0.118, 0.13], 0.22, [0.112, 0.12])), M([0, 0, -0.06])], ['plate', X(slab([0.13, 0.12], 0.1, [0.13, 0.125])), M([0, 0, -0.085])], ['dark', X(slab([0.096, 0.1], 0.05, [0.09, 0.094])), M([0, 0, -0.185])]);
  o.push(['pin', turn([[0, -0.082], [0.036, -0.08], [0.042, -0.068], [0.042, 0.068], [0.036, 0.08], [0, 0.082]], 18, 0.5).rotateZ(PI / 2)]);
  for (const s of [1, -1]) { o.push(['dark', soft(0.01, 0.07, 0.1, 0.004), M([s * 0.066, 0.0, -0.075])]); for (let i = 0; i < 3; i++) o.push(['pin', turn([[0, 0.005], [0.005, 0.004], [0.0068, 0]], 7).rotateZ(-s * PI / 2), M([s * 0.071, 0.022 - i * 0.022, -0.105])]); }
  o.push(['cyan', soft(0.05, 0.008, 0.006, 0.002), M([0, 0.062, -0.13])], ['dark', X(slab([0.034, 0.034], 0.09, [0.036, 0.036])), M([0.056, 0.062, -0.01])], ['cyan', turn([[0, 0.003], [0.01, 0.002], [0.011, 0]], 12).rotateX(PI / 2), M([0.056, 0.062, 0.037])]);
  return pack(o);
});
const tubeBits = once(() => pack<Key>([['dark', turn([[0.05, 0.02], [0.05, 0.2], [0.058, 0.205], [0.058, 0.23], [0.05, 0.236], [0.05, 0.3]], 20, 0.5).rotateX(PI / 2)], ['plate', turn([[0.05, 0.29], [0.066, 0.3], [0.07, 0.312], [0.07, 0.345], [0.058, 0.35], [0.058, 0.364], [0.072, 0.37], [0.075, 0.38], [0.075, 0.42], [0.069, 0.43], [0.045, 0.43], [0.043, 0.37], [0, 0.36]], 22, 0.45).rotateX(PI / 2)], ['pin', turn([[0.052, 0.255], [0.056, 0.258], [0.056, 0.272], [0.052, 0.275]], 20, 0.5).rotateX(PI / 2)]]));

/** 방패가 설 자리: x 왼쪽 · y 아래 날의 높이 · z 앞 · 왼쪽으로 돎 · 위가 몸 쪽으로 누움 · 옆으로 기욺 (땅 기준, 키 1.83) */
interface Wall { x: number; y: number; z: number; yaw: number; lean: number; roll: number }
interface Play { wall?: (t: number, s: Wall) => void; hand?: (t: number, A: Arms) => void; /** 포신 올림 · 쏘는 때 */ el?: (t: number) => number; shots?: number[]; /** 방패를 놓은 정도 */ drop?: (t: number) => number }
const PLAYS = new WeakMap<Act, Play>(), play = (a: Act, s: Play): Act => { PLAYS.set(a, s); return a; };
const to = (s: Wall, g: Partial<Wall>, k: number): void => { for (const n of ['x', 'y', 'z', 'yaw', 'lean', 'roll'] as const) if (g[n] !== undefined) s[n] = mix(s[n], g[n]!, k); };
const BASE: P3 = [0, 1.298, -0.005];
export const loganShape: Shape = { clavicle: [1.18, 1.12], neck_01: [1.0, 1.08], pelvis: [1, 1.08], spine_01: [1, 1.18], spine_02: [1.01, 1.2], spine_03: [1.03, 1.2, 1.14], upperarm: [1.03, 1.16], lowerarm: [1.03, 1.14], hand: [1.1, 1.12], thigh: [1.0, 1.14], calf: [1.02, 1.14], foot: [1.04, 1.08] };

function wallGear(doll: Doll, fig: Suit['fig']): (act: Act | null, at: number, dead: number, dt: number) => void {
  const V = (p?: P3) => new THREE.Vector3(...(p ?? [0, 0, 0])), root = doll.root, S = shelf(LOOK, doll.live), arms = new Arms(doll, fig), pace = new Pace(), sp = fig.id('spine_03'), hd = fig.id('Head');
  const shield = new THREE.Group(); dress(shield, shieldBits(), S.get); shield.scale.set(CUT[0], CUT[1], 1); root.add(shield); root.userData.shield = shield;
  // 대포: 가슴뼈에 달린 포이 위에서 돈다
  const shape = loganShape.spine_03!, c0 = fig.at('spine_03'), rig = new THREE.Group(); rig.matrixAutoUpdate = false; rig.matrix.copy(fig.inv[sp]); doll.bones[sp].add(rig);
  const gun = new THREE.Group(), tube = new THREE.Group(); gun.position.set((GUN[0] - BASE[0]) * shape[1], (GUN[1] - BASE[1]) * shape[0], (GUN[2] - BASE[2]) * shape[2]!).add(c0); dress(gun, gunBits(), S.get); dress(tube, tubeBits(), S.get); gun.add(tube); rig.add(gun);
  const muzzle = new THREE.Object3D(); muzzle.position.z = MUZZLE; tube.add(muzzle); root.userData.muzzle = muzzle; const fl = flashOf(); fl.o.position.z = MUZZLE + 0.05; tube.add(fl.o);
  (doll.mesh.material as THREE.Material[])[0]?.addEventListener('dispose', () => { S.dispose(); fl.dispose(); });
  const now: Wall = { x: 0.5, y: 0.36, z: 0.2, yaw: 1.12, lean: 0.06, roll: 0 }, W: Wall = { ...now }, vel: Wall = { x: 0, y: 0, z: 0, yaw: 0, lean: 0, roll: 0 }, KEYS = ['x', 'y', 'z', 'yaw', 'lean', 'roll'] as const;
  let T = 0, fight = 9, el = 0.1, first = true, ph = 0, push = 0; const flat = new THREE.Quaternion(), inv = new THREE.Quaternion(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), bar = V(), f = V(), n = V(), p = V(), g = V(), u = V(), X = V([1, 0, 0]);
  return (act, at, dead, dt) => {
    T += dt; const F = act ? PLAYS.get(act) : undefined, v = pace.step(root, dt), go = ramp(0.25, 1.2, v), h = Math.min(dt, 0.05); if (act && dead < 0) fight = 0; else fight += dt; const hot = 1 - ramp(2.6, 3.4, fight); ph += dt * v * 3.4;
    /* 방패: 서 있을 때도 걸을 때도 정강이가 드러나게 들어 왼쪽 옆에 붙인다. 싸울 때만 앞으로 조금 당겨 든다. 땅에 박는 것은 스킬뿐이다 */
    Object.assign(W, { x: 0.5, y: 0.36, z: 0.2, yaw: 1.12, lean: 0.07, roll: 0 } satisfies Wall); to(W, { x: 0.42, z: 0.32, yaw: 0.72, y: 0.4 }, hot * (1 - go)); to(W, { x: 0.47, y: 0.4 + 0.018 * Math.sin(ph * 2), z: 0.16 + 0.02 * Math.sin(ph), yaw: 1.12 - 0.25 * hot, lean: 0.1, roll: 0.025 * Math.sin(ph) }, go); F?.wall?.(at, W);
    if (h > 0) { const st = F?.wall ? 900 : 190, dm = 2 * Math.sqrt(st) * 0.86, m = 3; for (const k of KEYS) for (let i = 0; i < m; i++) { vel[k] += ((W[k] - now[k]) * st - vel[k] * dm) * h / m; now[k] += vel[k] * h / m; } if (now.y < 0) { now.y = 0; vel.y = Math.max(0, vel.y); } } if (first) { Object.assign(now, W); first = false; }
    // 고개와 가슴이 앞으로 쏠리면 방패도 그만큼 밀려난다 (몸이 방패를 뚫지 않게)
    // 땅 위의 틀: 몸이 앞뒤로 기울고 밀려도 방패는 선 자리에 있다
    root.updateMatrixWorld(true); u.set(0, 0, 1).applyQuaternion(root.quaternion); flat.setFromAxisAngle(g.set(0, 1, 0), Math.atan2(u.x, u.z)); const sw = act?.sway?.(at); inv.copy(root.quaternion).invert();
    { u.setFromMatrixPosition(doll.bones[hd].matrixWorld).sub(root.position); bar.set(0, 0, 1).applyQuaternion(flat); const hz = u.dot(bar) / root.scale.x + 0.11, top = now.y + HALF * 2 + 0.03, hy = u.y / root.scale.x; u.setFromMatrixPosition(doll.bones[sp].matrixWorld).sub(root.position); const cz = u.dot(bar) / root.scale.x + 0.2, side = ramp(0.42, 0.2, Math.abs(now.x)) * Math.cos(now.yaw); push = Math.max(0, Math.max(cz + 0.13, hz + 0.09 * ramp(0.1, -0.05, hy - top)) - now.z) * side; }
    p.set(now.x, now.y + HALF + 0.03, now.z + push - (dead < 0 ? sw?.fwd ?? 0 : 0)).applyQuaternion(flat).applyQuaternion(inv); p.y -= sw?.up ?? 0; q.copy(inv).multiply(flat).multiply(q2.setFromEuler(e.set(-now.lean, now.yaw, now.roll, 'YXZ'))); p.addScaledVector(g.set(0, 1, 0).applyQuaternion(q), 0);
    const drop = F?.drop?.(at) ?? 0; arms.begin();
    // 왼손: 방패 손잡이. 팔뚝은 방패 뒤를 가로지른다
    bar.set(...GRIP).applyQuaternion(q).add(p); f.set(-0.94, 0.16, 0.02).applyQuaternion(q); n.set(0, 0, -1).applyQuaternion(q); const hk = fig.at('hand_l').distanceTo(fig.at('middle_01_l')) / 0.0954 || 1; g.copy(bar).addScaledVector(f, -0.087 * hk).addScaledVector(n, -0.023 * hk); if (drop < 1) arms.put(1, g, f, n, 1 - drop);
    F?.hand?.(at, arms); arms.step(dt, 60);
    // 팔이 닿지 않은 만큼 방패를 손으로 당겨 온다
    if (drop < 0.02) { arms.wrist(1, u).sub(g); if (u.length() > 0.004) p.add(u); }
    shield.position.copy(p); shield.quaternion.copy(q);
    /* 대포 */
    let rec = 0, fire = 0; for (const s of F?.shots ?? []) { rec += kick(at, s, 6); if (at >= s) fire = Math.max(fire, 1 - (at - s) / 0.11); } el += ((dead >= 0 ? -0.45 : F?.el?.(at) ?? 0.06 + 0.02 * Math.sin(T * 0.7)) - el) * (1 - Math.exp(-dt * (dead >= 0 ? 3 : 15)));
    rig.updateMatrixWorld(true); rig.getWorldQuaternion(q).invert(); gun.quaternion.copy(q.multiply(flat).multiply(q2.setFromAxisAngle(X, -(el + 0.06 * rec)))); tube.position.z = -0.12 * rec; fl.set(Math.max(0, fire), Math.floor(T * 30) * 1.7); fl.o.scale.setScalar(0.24 + 0.16 * (1 - fire));
  };
}

/* ───────────── 동작 ───────────── */
type Bend = ReturnType<NonNullable<Act['bend']>>;
const quake = (t: number, a: number, k = 0.008) => k * Math.sin((t - a) * 62) * hump(a, a + 0.02, a + 0.04, a + 0.22, t);
/** 방패 치기의 맞는 순간 · 주먹의 맞는 순간 (초) */
const BASH = 0.34, FIST = 0.36;
const bash: Act = play({ keys: [[0, 'idle', 0.2], [1.08, 'idle', 1.1]], hit: BASH, heat: (t) => 1 + 1.2 * bell(BASH + 0.03, 0.1, t),
  // 방패를 어깨에 붙여 당겼다가 왼발을 디디며 온몸으로 밀어 친다. 부딪힌 뒤 잠깐 눌러 버틴다
  sway: (t) => { const a = hump(0, 0.2, 0.24, 0.34, t), b = hump(0.23, BASH, 0.52, 1.02, t); return { fwd: -0.07 * a + 0.2 * b - 0.03 * bell(0.42, 0.04, t), up: -0.035 * b - 0.02 * a, pitch: -0.03 * a + 0.06 * b }; },
  bend: (t) => { const a = hump(0, 0.2, 0.24, 0.35, t), b = hump(0.22, BASH, 0.54, 1.02, t), l = hump(0.2, 0.32, 0.5, 1.0, t); return { ...squat(0.16 * a, 0.16 * a), thigh_l: [-0.16 * a - 0.5 * l, 0, 0], calf_l: [0.32 * a + 0.55 * l, 0, 0], foot_l: [-0.16 * a - 0.05 * l, 0, 0], thigh_r: [-0.16 * a + 0.26 * l, 0, 0], calf_r: [0.32 * a + 0.16 * l, 0, 0], foot_r: [-0.16 * a - 0.2 * l, 0, 0], spine_01: [0.05 * b, 0.1 * a - 0.1 * b, 0], spine_02: [0.06 * b, 0.16 * a - 0.18 * b, 0], spine_03: [0.05 * b, 0.18 * a - 0.24 * b, 0], Head: [-0.1 * b, -0.38 * a + 0.46 * b, 0], upperarm_r: [0.3 * b, 0, -0.2 * b], lowerarm_r: [-0.5 * b, 0, 0] } as Bend; } },
  { wall: (t, s) => { to(s, { x: 0.27, y: 0.36, z: 0.24, yaw: 0.34, lean: 0.12 }, hump(0, 0.18, 0.24, 0.34, t)); to(s, { x: 0.09, y: 0.4, z: 0.86, yaw: -0.06, lean: -0.05 }, hump(0.22, BASH, 0.52, 1.02, t)); } });
const fist: Act = play({ keys: [[0, 'idle', 1.2], [1.1, 'idle', 2.1]], hit: FIST, heat: (t) => 1 + 1.4 * bell(FIST + 0.02, 0.1, t),
  // 방패를 옆으로 젖혀 길을 열고, 허리를 감았다 풀며 무거운 오른 주먹을 곧게 박는다
  sway: (t) => { const a = hump(0, 0.22, 0.26, 0.36, t), b = hump(0.25, FIST, 0.52, 1.04, t); return { fwd: -0.05 * a + 0.15 * b, up: -0.03 * a - 0.03 * b, pitch: 0.05 * b }; },
  bend: (t) => { const a = hump(0, 0.22, 0.26, 0.37, t), b = hump(0.24, FIST, 0.54, 1.04, t); return { ...squat(0.18 * a, 0.18 * a), thigh_l: [-0.18 * a - 0.34 * b, 0, 0], calf_l: [0.36 * a + 0.42 * b, 0, 0], foot_l: [-0.18 * a - 0.08 * b, 0, 0], thigh_r: [-0.18 * a + 0.24 * b, 0, 0], calf_r: [0.36 * a + 0.2 * b, 0, 0], foot_r: [-0.18 * a - 0.12 * b, 0, 0], spine_01: [0.04 * b, -0.14 * a + 0.14 * b, 0], spine_02: [0.06 * b, -0.22 * a + 0.2 * b, 0], spine_03: [0.05 * b, -0.26 * a + 0.24 * b, 0.05 * a], Head: [-0.08 * b, 0.56 * a - 0.5 * b, 0], clavicle_r: [0, 0.1 * b, 0] } as Bend; } },
  { wall: (t, s) => to(s, { x: 0.42, y: 0.38, z: 0.26, yaw: 0.95, lean: 0.08 }, hump(0.02, 0.24, 0.6, 1.05, t)),
    hand: (t, A) => { const a = hump(0, 0.2, 0.26, 0.36, t), b = hump(0.24, FIST, 0.54, 1.04, t); A.put(0, [-0.36, 1.16, -0.1], [0.1, 0.05, 1], [1, -0.1, 0], a); A.put(0, [-0.1, 1.26, 0.56], [0.12, -0.02, 1], [0.35, -1, 0], b); } });
/** 철갑탄 포격: 방패를 땅에 박고 등을 낮춰 포신을 치켜든다. 0.36 · 0.66 · 0.96 초에 한 발씩, 쏠 때마다 온몸이 눌린다 */
const SHOTS = [0.36, 0.66, 0.96], pump = (t: number) => SHOTS.reduce((n, s) => n + kick(t, s, 7), 0);
const shell: Act = play({ whole: true, keys: [[0, 'idle', 0], [1.55, 'idle', 1.4]], heat: (t) => 1.1 + 1.6 * pump(t), sway: (t) => ({ fwd: 0.05 * hump(0, 0.28, 1.1, 1.5, t) - 0.17 * pump(t), pitch: -0.12 * pump(t) + 0.07 * hump(0, 0.28, 1.1, 1.5, t), up: -0.1 * hump(0, 0.28, 1.1, 1.5, t) - 0.03 * pump(t) + 0.004 * Math.sin(t * 60) * pump(t) }),
  bend: (t) => { const c = hump(0, 0.28, 1.12, 1.5, t), k = pump(t); return { ...squat(0.3 * c + 0.1 * k, 0.36 * c + 0.12 * k), thigh_l: [-0.72 * c - 0.1 * k, 0, 0], calf_l: [0.86 * c + 0.2 * k, 0, 0], foot_l: [-0.14 * c - 0.1 * k, 0, 0], thigh_r: [0.16 * c - 0.1 * k, -0.12 * c, 0], calf_r: [0.62 * c + 0.24 * k, 0, 0], foot_r: [-0.5 * c - 0.14 * k, 0, 0], spine_01: [0.08 * c - 0.1 * k, 0, 0], spine_02: [0.08 * c - 0.14 * k, 0.1 * c - 0.14 * k, 0], spine_03: [0.05 * c - 0.16 * k, 0.12 * c - 0.2 * k, 0], Head: [-0.26 * c + 0.12 * k, -0.1 * c + 0.12 * k, 0] } as Bend; } },
  { wall: (t, s) => { const c = hump(0, 0.24, 1.15, 1.5, t); to(s, { x: 0.27, z: 0.44, yaw: 0.2, lean: 0.12 }, c); to(s, { y: 0 }, ramp(0, 0.24, t)); }, hand: (t, A) => { const c = hump(0.02, 0.26, 1.12, 1.48, t), k = pump(t); A.put(0, [-0.34, 1.02 - 0.03 * k, 0.16 - 0.05 * k], [0.5, 0.5, 1], [0.7, 0.35, -0.4], c); }, el: (t) => mix(0.06, 0.98, hump(0, 0.26, 1.12, 1.5, t)), shots: SHOTS });
/** 수호 방벽: 방패를 가슴 높이로 뽑아 올렸다가 0.42초에 두 손으로 땅에 내리박는다. 그 자리에서 방벽이 솟는다 */
export const WALL_AT = 0.42;
const guard: Act = play({ whole: true, keys: [[0, 'idle', 0], [1.4, 'idle', 1.2]], heat: (t) => 1 + 3 * hump(0.34, 0.46, 0.9, 1.35, t), sway: (t) => ({ up: 0.07 * hump(0.05, 0.26, 0.31, 0.4, t) - 0.13 * hump(0.34, 0.45, 0.92, 1.35, t) + quake(t, WALL_AT, 0.02), fwd: 0.08 * hump(0.3, 0.42, 0.95, 1.35, t) }),
  bend: (t) => { const a = hump(0, 0.24, 0.3, 0.42, t), b = hump(0.3, 0.43, 0.92, 1.36, t); return { ...squat(0.58 * b, 0.64 * b), foot_l: [0.3 * a - 0.58 * b, 0, 0], foot_r: [0.3 * a - 0.64 * b, 0, 0], spine_01: [-0.12 * a + 0.16 * b, 0, 0], spine_02: [-0.18 * a + 0.16 * b, 0, 0], spine_03: [-0.16 * a + 0.12 * b, 0, 0], Head: [-0.05 * a - 0.24 * b, 0, 0] } as Bend; } },
  { wall: (t, s) => { to(s, { x: 0.09, z: 0.46, yaw: 0, lean: 0.05 }, hump(0, 0.22, 1.0, 1.36, t)); to(s, { y: 0.66 }, hump(0.02, 0.25, 0.31, WALL_AT, t)); to(s, { y: 0 }, ramp(0.31, WALL_AT, t)); },
    hand: (t, A) => { const b = hump(0.04, 0.24, 0.98, 1.34, t), y = 0.66 * hump(0.02, 0.25, 0.31, WALL_AT, t); A.put(0, [-0.09, 0.98 + y * 0.9, 0.23], [0.15, 1, 0.12], [0, -0.1, 1], b); } });
/** 성채 주포: 옷깃의 교신기를 짚어 좌표를 부르고, 하늘을 가리킨 손을 0.62초에 표적으로 내리긋는다 */
export const CALL_AT = 0.62;
const call: Act = play({ keys: [[0, 'idle', 0], [1.5, 'idle', 1.4]], heat: (t) => 1 + 2 * hump(0.1, 0.3, 0.8, 1.4, t), sway: (t) => { const d = hump(0.5, 0.64, 1.0, 1.42, t); return { fwd: 0.16 * d, up: 0.03 * hump(0.26, 0.42, 0.5, 0.62, t) - 0.07 * d, pitch: -0.04 * hump(0.26, 0.42, 0.5, 0.62, t) + 0.05 * d }; },
  bend: (t) => { const a = hump(0, 0.14, 0.24, 0.4, t), u = hump(0.24, 0.42, 0.5, 0.64, t), d = hump(0.5, 0.64, 1.02, 1.44, t); return { thigh_l: [-0.5 * d, 0, 0], calf_l: [0.6 * d, 0, 0], foot_l: [-0.1 * d, 0, 0], thigh_r: [0.28 * d, 0, 0], calf_r: [0.24 * d, 0, 0], foot_r: [-0.3 * d, 0, 0], spine_02: [-0.14 * u + 0.08 * d, -0.16 * u + 0.18 * d, 0], spine_03: [-0.14 * u + 0.07 * d, -0.2 * u + 0.26 * d, 0.08 * u], Head: [0.1 * a - 0.3 * u - 0.05 * d, -0.2 * a + 0.12 * u - 0.16 * d, -0.1 * a], clavicle_r: [0, 0, -0.24 * u] } as Bend; } },
  { wall: (t, s) => to(s, { y: 0.32, x: 0.4, z: 0.36, yaw: 0.72 }, hump(0, 0.2, 1.1, 1.45, t)), el: (t) => mix(0.06, 0.4, hump(0.25, 0.45, 1.0, 1.4, t)),
    hand: (t, A) => { const a = hump(0, 0.15, 0.25, 0.4, t), u = hump(0.25, 0.42, 0.5, 0.63, t), d = hump(0.5, 0.63, 1.04, 1.44, t); A.put(0, [-0.21, 1.43, 0.17], [0.55, 0.75, -0.15], [0.5, -0.1, -0.8], a); A.put(0, [-0.3, 1.98, 0.08], [0.06, 1, 0.1], [0.5, -0.1, 0.9], u); A.put(0, [-0.34, 1.4, 0.6], [0.06, -0.1, 1], [0.6, -0.8, 0], d); } });
/** 바위성채 최후 방어: 두 손으로 방패를 머리 위까지 들어 올렸다가 0.62초에 무릎을 꿇으며 땅에 박는다. 그 자리에서 성벽이 솟는다 */
export const STAND_AT = 0.62;
const stand: Act = play({ whole: true, keys: [[0, 'idle', 0], [0.42, 'idle', 0.4], [0.7, 'kneel', 0.7], [1.6, 'kneel', 0.8], [2.2, 'idle', 0.9]], heat: (t) => 1.2 + 3 * hump(0.4, 0.66, 1.5, 2.15, t), sway: (t) => ({ up: 0.1 * hump(0.08, 0.34, 0.45, 0.56, t) + quake(t, STAND_AT, 0.026), fwd: -0.05 * hump(0.08, 0.34, 0.45, 0.6, t) + 0.06 * hump(0.45, STAND_AT, 1.5, 2.1, t) }),
  bend: (t) => { const a = hump(0, 0.36, 0.44, 0.6, t), b = hump(0.44, 0.64, 1.5, 2.1, t); return { spine_01: [-0.12 * a - 0.12 * b, 0, 0], spine_02: [-0.16 * a - 0.14 * b, 0, 0], spine_03: [-0.14 * a - 0.12 * b, 0, 0], Head: [-0.3 * a + 0.1 * b, 0, 0], clavicle_l: [0, 0, 0.2 * a], clavicle_r: [0, 0, -0.2 * a] } as Bend; } },
  { wall: (t, s) => { to(s, { x: 0.05, z: 0.4, yaw: 0, lean: 0.1 }, hump(0, 0.3, 1.65, 2.15, t)); to(s, { y: 0.78, lean: 0.28 }, hump(0.02, 0.36, 0.45, STAND_AT, t)); to(s, { y: 0, lean: 0.04, z: 0.5 }, hump(0.45, STAND_AT, 1.65, 2.15, t)); },
    hand: (t, A) => { const u = hump(0.02, 0.36, 0.45, STAND_AT, t), w = hump(0.04, 0.28, 1.6, 2.1, t), b = ramp(0.45, STAND_AT, t); A.put(0, [mix(-0.12, -0.13, b), mix(1.0, 0.8, b) + 0.72 * u, mix(0.2, 0.28, b)], [0.15, 1, 0.1], [0, -0.1, 1], w); }, el: () => 0.3 });
/** 쓰러짐: 주춤 물러나 방패를 땅에 박고 한쪽 무릎을 꿇는다. 버티던 고개가 방패에 닿고, 오른손이 땅으로 떨어진다. 방패는 끝까지 서 있다 */
const fall: Act = play({ keys: [[0, 'hit', 0.06], [0.22, 'hit', 0.26], [0.85, 'kneel', 0.6], [1.5, 'kneel', 0.76], [2.4, 'kneel', 0.82]], heat: (t) => 1.1 - ramp(0.8, 2.2, t), sway: (t) => ({ fwd: -0.1 * hump(0, 0.16, 0.3, 0.8, t) }),
  bend: (t) => { const h = hump(0.55, 0.85, 1.0, 1.4, t), d = ramp(1.05, 1.9, t); return { spine_01: [-0.16 * h - 0.1 * d, 0, 0], spine_02: [-0.18 * h - 0.1 * d, 0.05 * d, 0], spine_03: [-0.18 * h - 0.06 * d, 0.06 * d, 0.05 * d], neck_01: [0.06 * d, 0, 0], Head: [-0.12 * h + 0.2 * d, 0.1 * d, 0.06 * d] } as Bend; } },
  { wall: (t, s) => Object.assign(s, { x: 0.13, y: 0.1 * (1 - ramp(0.1, 0.34, t)), z: 0.44 + 0.13 * ramp(0.6, 1.3, t), yaw: 0.12, lean: 0.05 + 0.04 * ramp(1.05, 1.9, t), roll: 0 }), hand: (t, A) => { const g = hump(0.5, 0.8, 1.0, 1.5, t); A.put(0, [-0.12, 0.84, 0.24], [0.2, 1, 0.1], [0, -0.1, 1], g); } });

export const loganMoves: Moves = {
  idle: 'idle', calm: 'idle', run: 'walk', stride: 1.9, heft: 1, lean: 0.04, gear: wallGear,
  // 걸음: 디딜 때마다 갑옷이 내려앉고 어깨가 디딘 발 쪽으로 무겁게 실린다
  gait: (ph) => { const s = Math.sin(ph * PI * 2), d = 0.5 + 0.5 * Math.cos(ph * PI * 4); return { up: -0.018 * d, bend: { spine_02: [0.05 + 0.03 * d, -0.07 * s, 0.04 * s], Head: [-0.06 - 0.03 * d, 0.05 * s, -0.03 * s], upperarm_r: [0.12 * s, 0, -0.14], lowerarm_r: [-0.25, 0, 0] } }; },
  attacks: [press(bash, 0.7), press(fist, 0.8, undefined, -1)],
  casts: { lgn_ironBarrage: shell, lgn_guardWall: guard, mech_logan: call, ult: stand },
  death: fall,
  clothLooks: [{ color: 0x283250, kind: 'cloth', rough: 0.92, freq: 170, bump: 1.4 }],
  cloth: [
    { bone: 'pelvis', look: 0, len: 0.5, rows: 6, flare: 1.12, stiff: 0.4, wind: 0.25, pleat: [2, 0.007], drop: [0, -1, 0.06], hem: (u) => 0.95 + 0.05 * Math.sin(u * 23), top: [[-0.085, 0.94, 0.165], [-0.045, 0.938, 0.176], [0, 0.937, 0.18], [0.045, 0.938, 0.176], [0.085, 0.94, 0.165]] },
    { bone: 'pelvis', look: 0, len: 0.62, rows: 7, flare: 1.25, stiff: 0.35, wind: 0.4, pleat: [3, 0.009], drop: [0, -1, -0.08], hem: (u) => 0.93 + 0.07 * Math.sin(u * 19 + 1), top: [[0.12, 0.945, -0.15], [0.06, 0.95, -0.168], [0, 0.952, -0.174], [-0.06, 0.95, -0.168], [-0.12, 0.945, -0.15]] },
  ],
};
/** 귀환 자세 (home.ts): 방패를 앞에 세우고 두 손을 그 위에 얹은 채 하늘을 올려다본다 */
export const loganHome: Act = play({ whole: true, keys: [[0, 'idle', 0], [7, 'idle', 2.4]], heat: (t) => 1 + 1.6 * ramp(1, 3, t),
  bend: (t) => { const u = ramp(0.5, 1.2, t), l = ramp(1.6, 2.6, t); return { spine_02: [-0.03 * u, 0, 0], spine_03: [-0.04 * u, 0, 0], Head: [0.1 * u - 0.36 * l, 0, 0] } as Bend; } },
  { wall: (t, s) => { to(s, { x: 0.07, y: 0, z: 0.42, yaw: 0, lean: 0.03 }, ramp(0, 0.6, t)); to(s, { y: 0.24 }, hump(0.05, 0.4, 0.5, 0.72, t)); }, hand: (t, A) => A.put(0, [-0.1, 1.06, 0.24], [0.35, 0.35, 0.9], [0.1, -1, 0.3], ramp(0.7, 1.2, t)) });

/* ───────────── 따로 서는 소품 ───────────── */
/** 따로 서는 소품의 공통 틀. 땅이 y=0, 크기는 키 1.83 m 인 사람 기준의 m 이고 scale 을 곱한다 */
export interface Prop<A extends unknown[]> { root: THREE.Group; update(...a: A): void; dispose(): void }
/** 여섯모 판을 이어 붙인 반구 (반지름 1). aC 판의 가운데 · aE 판 가운데 0, 모서리 1 · aR 판마다 다른 수 */
const hexes = once(() => {
  const N = 6, ico = new THREE.IcosahedronGeometry(1, N - 1), P = ico.attributes.position, pts = new Map<string, { p: THREE.Vector3; f: THREE.Vector3[] }>(), key = (v: THREE.Vector3) => `${Math.round(v.x * 1e3)},${Math.round(v.y * 1e3)},${Math.round(v.z * 1e3)}`;
  for (let i = 0; i < P.count; i += 3) { const v = [0, 1, 2].map((c) => new THREE.Vector3().fromBufferAttribute(P, i + c).normalize()), m = v[0].clone().add(v[1]).add(v[2]).normalize(); for (const q of v) { const k = key(q); let e = pts.get(k); if (!e) pts.set(k, (e = { p: q, f: [] })); e.f.push(m); } } ico.dispose();
  const pos: number[] = [], cen: number[] = [], edge: number[] = [], ran: number[] = [], x = new THREE.Vector3(), y = new THREE.Vector3(), d = new THREE.Vector3(); let n = 0;
  for (const { p, f } of pts.values()) { if (p.y < -0.02) continue; n++; const r = rnd(n); x.set(0.31, 0.2, 0.93).cross(p).normalize(); y.crossVectors(p, x); f.sort((a, b) => Math.atan2(d.subVectors(a, p).dot(y), d.dot(x)) - Math.atan2(d.subVectors(b, p).dot(y), d.dot(x)));
    const rim = f.map((q) => { const o = q.clone().lerp(p, 0.045); if (o.y < 0) o.y = 0; return o; }); for (let i = 0; i < rim.length; i++) for (const [q, e] of [[p, 0], [rim[i], 1], [rim[(i + 1) % rim.length], 1]] as const) { pos.push(q.x, q.y, q.z); cen.push(p.x, p.y, p.z); edge.push(e); ran.push(r); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(cen, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(edge, 1)); g.setAttribute('aR', new THREE.Float32BufferAttribute(ran, 1)); return g;
});
const strip = once(() => new THREE.RingGeometry(0.985, 1.03, 96, 1).rotateX(-PI / 2)), haze = once(() => { const g = new THREE.RingGeometry(0.72, 1.0, 72, 3).rotateX(-PI / 2), P = g.attributes.position, c = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) c.fill(Math.max(0, (Math.hypot(P.getX(i), P.getZ(i)) - 0.72) / 0.28) ** 2, i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; });
/**
 * 수호 방벽: 여섯모 판을 이은 반투명한 둥근 막.
 * update(t 초, rise 0~1 아래에서 위로 판이 차례로 서며 솟음 (되감으면 위부터 스러진다), hit 0~1 맞은 번쩍임, from 맞은 쪽 각도(라디안, atan2(x, z)))
 */
export function aegisDome(tint: THREE.ColorRepresentation = 0x7fb8ff, scale = 1, radius = 2.75): Prop<[t: number, rise: number, hit?: number, from?: number]> {
  const root = new THREE.Group(); root.scale.setScalar(scale); const C = new THREE.Color(tint), add = (g: THREE.BufferGeometry, m: THREE.Material, order: number) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.scale.setScalar(radius); root.add(o); return o; };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uRise: { value: 0 }, uHit: { value: 0 }, uFrom: { value: new THREE.Vector3(0, 0.4, 1) }, uC: { value: C } },
    vertexShader: `attribute vec3 aC; attribute float aE,aR; uniform float uRise,uT; varying float vE,vR,vK,vH; varying vec3 vN,vV,vC;
void main(){ float k=clamp((uRise*1.45-aC.y*.95-aR*.12)/.33,0.,1.); float e=1.-pow(1.-k,3.); vec3 p=aC+(position-aC)*(.15+.85*e); p*=1.+.16*(1.-e)+.006*sin(uT*1.6+aR*6.28); vE=aE; vR=aR; vK=e; vH=aC.y; vC=aC; vN=normalize(normalMatrix*aC); vec4 q=modelViewMatrix*vec4(p.x,p.y*.92,p.z,1.); vV=normalize(-q.xyz); gl_Position=projectionMatrix*q; }`,
    fragmentShader: `uniform float uT,uHit; uniform vec3 uFrom,uC; varying float vE,vR,vK,vH; varying vec3 vN,vV,vC;
void main(){ if(vK<.01) discard; float f=1.-abs(dot(normalize(vN),normalize(vV))),fre=pow(f,2.2),px=fwidth(vE)*1.2; float line=smoothstep(.93-px,.93+px*.5,vE),bev=smoothstep(.62,.93,vE); float sweep=exp(-pow((fract(uT*.22)*1.5-.25-vH)*9.,2.)),tw=.5+.5*sin(uT*1.3+vR*40.);
 float d=distance(normalize(vC),normalize(uFrom)),wave=uHit*(exp(-pow((d-(1.-uHit)*1.5)*4.5,2.))+.8*exp(-d*d*7.)); vec3 hot=mix(uC,vec3(1.),.55);
 vec3 col=uC*(.16+.10*tw+.55*fre+.25*bev)+hot*line*(.75+.6*fre+.9*sweep)+hot*sweep*.22+hot*wave*(1.1+line); float a=.07+.05*tw+.34*fre+.10*bev+line*(.34+.3*fre)+sweep*.10+wave*.6+(1.-vK)*.35; gl_FragColor=vec4(col,clamp(a,0.,.92)*smoothstep(0.,.25,vK));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` });
  const lit = (o: number, v = false) => new THREE.MeshBasicMaterial({ color: C.clone().lerp(new THREE.Color(0xffffff), 0.3).multiplyScalar(1.5), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, vertexColors: v }), lm = lit(0.9), hm = lit(0.3, true); add(hexes(), m, 7); const l = add(strip(), lm, 6), h = add(haze(), hm, 6); l.position.y = 0.02; h.position.y = 0.015;
  return { root, update(t, rise, hit = 0, from) { const r = Math.min(1, Math.max(0, rise)), u = m.uniforms; u.uT.value = t; u.uRise.value = r; u.uHit.value = hit; if (from !== undefined) u.uFrom.value.set(Math.sin(from), 0.45, Math.cos(from)); root.visible = r > 0.001; const g = ramp(0, 0.25, r); l.scale.setScalar(radius * (0.6 + 0.4 * g)); h.scale.setScalar(radius * (0.6 + 0.4 * g)); lm.opacity = 0.9 * g * (1 + hit * 0.4); hm.opacity = (0.3 + 0.35 * hit) * g; }, dispose() { root.removeFromParent(); m.dispose(); lm.dispose(); hm.dispose(); } };
}

/** 성벽 한 칸: 너비 1 · 앞 +z(바깥). 층층이 겹친 철판, 버팀 기둥, 대갈못, 톱니 머리 */
const wallBits = once(() => {
  const o: Array<Bit<Key>> = [], nail = (r: number) => turn([[0, r * 0.75], [r * 0.72, r * 0.55], [r, 0]], 5).rotateX(PI / 2), box = (w: number, h: number, d: number, b = 0.02): THREE.BufferGeometry => slabOf([[-w / 2 + b, -h / 2], [w / 2 - b, -h / 2], [w / 2, -h / 2 + b], [w / 2, h / 2 - b], [w / 2 - b, h / 2], [-w / 2 + b, h / 2], [-w / 2, h / 2 - b], [-w / 2, -h / 2 + b]], d, 0.012).translate(0, 0, -d / 2);
  o.push(['dark', box(2.06, 1.3, 0.2), M([0, 0.6, 0])]);
  // 바깥: 아래는 두껍게 기운 치마판, 위는 세 장으로 나뉜 가슴판
  o.push(['worn', box(2.0, 0.52, 0.1, 0.05), M([0, 0.24, 0.2], [-0.2, 0, 0])]); for (const x of [-0.67, 0, 0.67]) { o.push(['plate', box(0.6, 0.62, 0.075, 0.06), M([x, 0.83, 0.135])]); for (const sx of [-1, 1]) for (const sy of [-1, 1]) o.push(['pin', nail(0.026), M([x + sx * 0.23, 0.83 + sy * 0.235, 0.172])]); }
  for (let i = 0; i < 7; i++) o.push(['pin', nail(0.024), M([-0.84 + i * 0.28, 0.4, 0.222], [-0.2, 0, 0])]);
  // 안쪽 판과 가로대
  o.push(['worn', box(1.9, 0.9, 0.06, 0.06), M([0, 0.66, -0.12])]); for (const y of [0.32, 0.98]) o.push(['plate', soft(1.94, 0.1, 0.07, 0.02), M([0, y, -0.15])]);
  // 톱니 머리 셋과 이음 기둥 (밑이 벌어진 버팀)
  for (const x of [-0.68, 0, 0.68]) o.push(['worn', slab([0.42, 0.36], 0.24, [0.28, 0.22]), M([x, 1.3, 0])], ['pin', soft(0.3, 0.02, 0.23, 0.008), M([x, 1.425, 0])]);
  o.push(['worn', slab([0.34, 0.24], 1.5, [0.52, 0.32]), M([1.05, 0.72, 0.02])], ['plate', slab([0.26, 0.2], 0.16, [0.4, 0.34]), M([1.05, 1.5, 0.02])], ['pin', slab([0.3, 0.38], 0.1, [0.5, 0.6]), M([1.05, 0.05, 0.02])]); for (const y of [0.3, 0.62, 0.94]) o.push(['pin', nail(0.03), M([1.05, y, 0.26 - 0.06 * y], [-0.07, 0, 0])]);
  // 빛나는 틈: 가슴판 밑과 기둥
  o.push(['cyan', soft(1.86, 0.028, 0.03, 0.008), M([0, 0.497, 0.175])], ['cyan', soft(0.05, 0.34, 0.03, 0.01), M([1.05, 1.18, 0.185])], ['cyan', soft(0.05, 0.2, 0.03, 0.01), M([1.05, 1.18, -0.16])]);
  return pack(o);
});
const DUST = once(() => { const g = new THREE.PlaneGeometry(2, 2, 10, 10), P = g.attributes.position, c = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) c.fill(Math.max(0, 1 - Math.hypot(P.getX(i), P.getY(i))) ** 1.6, i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; });
/**
 * 바위성채의 성벽: 대갈못 박은 철벽 열두 칸이 땅을 뚫고 둥글게 솟는다.
 * update(t 초, rise 0~1 칸마다 조금씩 어긋나게 솟아 쿵 자리 잡음 (되감으면 가라앉는다), hit 0~1 틈의 빛이 번쩍임)
 */
export function citadelRing(tint: THREE.ColorRepresentation = 0x7fb8ff, scale = 1, radius = 4): Prop<[t: number, rise: number, hit?: number]> {
  const root = new THREE.Group(); root.scale.setScalar(scale); const C = new THREE.Color(tint), live = liveOf(C), S = shelf<Key>({ ...LOOK, cyan: { color: C.getHex(), kind: 'glow', glow: 3 } }, live), n = Math.max(6, Math.round(radius * 3)), wide = 2 * PI * radius / n / 2.1;
  const sets = wallBits().map(([k, g]) => { const o = new THREE.InstancedMesh(g, S.get(k), n); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; root.add(o); return o; }), dm = new THREE.MeshBasicMaterial({ color: 0xa3957e, transparent: true, opacity: 0.5, depthWrite: false, vertexColors: true, blending: THREE.AdditiveBlending }), dust = new THREE.InstancedMesh(DUST(), dm, n); dust.frustumCulled = false; dust.renderOrder = 6; root.add(dust);
  const X = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), e = new THREE.Euler();
  return { root, update(t, rise, hit = 0) { const r = Math.min(1, Math.max(0, rise)); root.visible = r > 0.001; live.uTime.value = t; live.uFlash.value = 0.25 * hit; live.uHeat.value = (0.35 + 0.65 * ramp(0.7, 1, r)) * (1 + 0.12 * Math.sin(t * 2.6)) + 1.8 * hit; let cloud = 0;
    for (let i = 0; i < n; i++) { const u = Math.min(1, Math.max(0, (r * 1.32 - 0.32 * rnd(i * 1.7 + 0.3)) / 1)), v = 1 - (1 - u) ** 2.4, over = 0.07 * Math.sin(Math.min(1, u) * PI) * u, a = i / n * PI * 2, puff = Math.sin(PI * u); cloud = Math.max(cloud, puff); e.set((1 - v) * -0.16, a, 0.05 * (rnd(i + 5) - 0.5) * (1 - v), 'YXZ'); q.setFromEuler(e); p.set(Math.sin(a) * radius, -1.75 * (1 - v) + over + 0.006 * Math.sin(t * 60 + i * 2) * puff, Math.cos(a) * radius); X.compose(p, q, s.set(wide, 1, 1)); for (const o of sets) o.setMatrixAt(i, X);
      e.set(-0.75, 0, 0); q.setFromEuler(e); p.y = 0.16 + 0.25 * u; X.compose(p, q, s.setScalar((0.5 + 0.7 * u) * Math.max(0.001, puff))); dust.setMatrixAt(i, X); }
    for (const o of sets) o.instanceMatrix.needsUpdate = true; dust.instanceMatrix.needsUpdate = true; dust.visible = cloud > 0.02 && r < 1; dm.opacity = 0.42; }, dispose() { root.removeFromParent(); for (const o of sets) o.dispose(); dust.dispose(); S.dispose(); dm.dispose(); } };
}
