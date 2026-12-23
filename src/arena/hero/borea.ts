/**
 * 보레아: 서리부족의 지휘관. 서리 앉은 은백 머리를 낮게 묶은 쉰 줄의 여인. 눈꽃을 새긴 옅은 은빛 갑옷과 턱까지 오는 목가리개,
 * 어깨를 뒤덮은 크고 흰 털깃, 눈 묻은 짙은 남빛 털옷 망토. 오른손에는 얼음 수정을 물린 기상 봉화대.
 * 수정의 빛 · 둘레를 도는 눈보라 · 입김 · 갑옷에 번지는 서리는 몸에 굽지 않고 따로 움직인다 (frostGear). 떨어지는 얼음 창은 iceSpear().
 */
import * as THREE from 'three';
import type { Act, Moves } from './actor';
import { ball, M, ring, sweep, turn } from './bits';
import { ramp, type Axis, type Forge, type P2 } from './forge';
import { gripOf, Kit, PI } from './kit';
import { bell, carve, chevron, flake, hairline, headOf, hump, inlay, lockGeo, mix, pelt, rnd, comb, scalp, skullOf, smile, squat, stick, womanly, type P3 } from './lady';
import type { Look } from './paint';
import type { Doll, Suit } from './stage';
import type { Mats } from './velo';

const ICE: Look = { color: 0xb4e6ff, kind: 'stone', rough: 0.08, metal: 0.15, freq: 22, bump: 0.6, coat: 1, crack: { freq: 7, w: 0.035, color: 0x74d6ff, glow: 1.6, spread: 0.6, dark: 0.9 } };
const WOOL: Look = { color: 0x33466b, kind: 'cloth', rough: 0.96, freq: 260, bump: 1.2 };

/** 쉰 줄의 단정한 얼굴: 입가와 눈 밑이 조금 처지고 볼이 살짝 꺼졌다. 턱은 갸름하다 */
const face = () => carve((p, g, fr, lip) => {
  womanly(0.85)(p, g, fr, lip); smile(0.6)(p, g, fr, lip);
  p.y -= fr * (0.0003 * g(0.036, 0.008, 0.01, 0.005)); p.z -= fr * (0.0014 * g(0.043, -0.05, 0.012, 0.014) + 0.0008 * g(0.027, -0.018, 0.008, 0.005)); p.z += fr * 0.0008 * g(0.034, -0.062, 0.008, 0.012);
});

/** 봉화대의 치수 (손잡이에서 위로 m) */
const TOP = 0.93, FOOT = -0.875;
/** 얼음 결정 하나: 여섯 모 기둥에 뾰족한 두 끝. 밑이 원점 */
const crystal = (r: number, h: number, base = 0.16): THREE.BufferGeometry => turn([[0, 0], [r * 0.72, h * base], [r, h * (base + 0.16)], [r * 0.86, h * 0.68], [0, h]], 6, 0.2);

export function borea(f: Forge, m: Mats): void {
  const under = m({ color: 0x3a465a, kind: 'cloth', metal: 0.1, rough: 0.8, freq: 170, bump: 1.1 }), plate = m({ color: 0xa9b6c5, kind: 'steel', metal: 0.5, rough: 0.4, freq: 42, bump: 1 }), dull = m({ color: 0x8797ab, kind: 'steel', metal: 0.5, rough: 0.44, freq: 60, bump: 1 }), dark = m({ color: 0x4c5b70, kind: 'steel', metal: 0.6, rough: 0.42, freq: 60 }), etch = m({ color: 0x46597a, kind: 'steel', metal: 0.4, rough: 0.5, freq: 60, bump: 0.4 });
  const leather = m({ color: 0x424a59, kind: 'hide', rough: 0.65, freq: 80 }), fur = m({ color: 0xb4bcc8, kind: 'steel', metal: 0, rough: 1, freq: 40, bump: 0.3 }), furD = m({ color: 0x7f8593, kind: 'steel', metal: 0, rough: 1, freq: 40, bump: 0.3 }), glow = m({ color: 0x4fb8ff, kind: 'glow', glow: 2.6, pulse: 0.12 }), ice = m(ICE);
  const skin = m({ color: 0xecc5b4, kind: 'stone', rough: 0.55, freq: 40, bump: 0.1 }), hair = m({ color: 0xd3d9e2, kind: 'steel', metal: 0, rough: 0.55, freq: 120, bump: 1 }), lock = m({ color: 0xa6afbd, kind: 'steel', metal: 0, rough: 0.6, freq: 120, bump: 1 }), brow = m({ color: 0x8d8785, kind: 'steel', metal: 0, rough: 0.7, freq: 120, bump: 0.6 }), white = m({ color: 0xe6e8ea, kind: 'steel', metal: 0, rough: 0.2, freq: 8, bump: 0.02, coat: 1 }), iris = m({ color: 0x4b93cc, kind: 'steel', metal: 0, rough: 0.12, freq: 30, bump: 0.1, coat: 1 }), pupil = m({ color: 0x10141c, kind: 'steel', metal: 0, rough: 0.2, freq: 10, bump: 0 });
  f.suit(under, under, 0, (b, p) => b !== 'Head' && !/foot|ball/.test(b) && !(b.startsWith('calf') && p.y < 0.42) && !(b === 'spine_03' && p.y > 1.2 && p.y < 1.4 && Math.abs(p.x) < 0.09) && !(b.startsWith('lowerarm') && Math.abs(p.x) > 0.45 && Math.abs(p.x) < 0.6)); const K = new Kit(f), g = f.fig, B = K.body, W = B.mean / 0.133, kk = K.k, n = g.at('neck_01'), H = g.at('Head'), F = (p: P2[]): P2[] => p.map(([a, b]) => [a * W, b * kk]);
  const T = { w: 0.0055, h: 0.0028, mat: dull }, P = { mat: plate, trim: T };

  // 가슴: 둥글고 매끈한 한 장. 눈꽃을 새기고 가운데에 갈매기표가 빛난다
  const pec = (s: number, l: number) => { const a = Math.abs(s) / W, q = l / kk; return -0.075 * ramp(0.485, 0.61, q) * ramp(0.25, 0.07, a) + 0.03 * Math.exp(-(((a - 0.075) / 0.066) ** 2) - ((q - 0.45) / 0.08) ** 2) + 0.012 * Math.exp(-((a / 0.05) ** 2) - ((q - 0.45) / 0.09) ** 2); }, top: Axis = { ...B, rad: (t, l) => B.rad(t, l) + 0.028 + pec(t * B.mean, l) };
  K.chest({ ...P, th: 0.015, gap: 0.012, bulge: pec, cell: 0.026, out: [[0, 0.556], [0.055, 0.556], [0.09, 0.542], [0.124, 0.497], [0.155, 0.43], [0.212, 0.36], [0.235, 0.3], [0.19, 0.255], [0.09, 0.225], [0, 0.205]], grooves: [{ line: [[0.0, 0.252], [0.085, 0.27], [0.165, 0.33], [0.2, 0.36]], w: 0.0022, d: 0.004, both: true }, { line: [[0.1, 0.522], [0.118, 0.47], [0.162, 0.41]], w: 0.0022, d: 0.004, both: true }] });
  for (const s of [1, -1]) { inlay(f, top, flake(s * 0.068, 0.452, 0.046, 0.12 * s), 0.0034, 0.0008, etch, 'spine_03'); inlay(f, top, flake(s * 0.092, 0.318, 0.026, 0.4), 0.0026, 0.0008, etch, 'spine_03'); }
  inlay(f, top, flake(0, 0.522, 0.022), 0.0024, 0.0008, etch, 'spine_03'); chevron(f, stick(top, 0, 0.405, 0.002), 1.45, glow, 'spine_03', dark);
  // 목 밑의 짙은 띠와 어깨끈 판
  f.plate({ on: { ...top, rad: (t, l) => top.rad(t, l) - 0.022 }, mat: dark, th: 0.008, gap: 0, bone: 'spine_03', cell: 0.02, out: F([[-0.12, 0.54], [0, 0.52], [0.12, 0.54], [0.12, 0.59], [0, 0.578], [-0.12, 0.59]]) });
  K.lames(4, { ...P, th: 0.01, gap: 0.021, cell: 0.03, trim: { w: 0.004, h: 0.002, mat: dull }, from: 0.245, step: 0.046, h: 0.064, w: 0.17 });
  K.spine({ ...P, cell: 0.026, th: 0.014, grooves: [{ line: [[0, 0.2], [0, 0.52]], w: 0.003, d: 0.005 }] });
  K.belt({ mat: leather, l: 0.036, h: 0.044, gap: 0.021, th: 0.012, trim: { w: 0.005, h: 0.002, mat: dull } }); { const X = stick(B, 0, 0.058 * kk, 0.036); f.part(turn([[0, 0.012], [0.03, 0.01], [0.04, 0.003], [0.041, 0]], 6).rotateX(PI / 2), plate, 'pelvis', X); f.part(turn([[0, 0.016], [0.013, 0.014], [0.016, 0.01]], 6).rotateX(PI / 2), glow, 'pelvis', X); }

  // 목가리개: 넓게 앉은 아랫단 위로 턱 밑까지 곧게 선 깃. 앞 양옆에 갈매기표
  { const na = f.axis([0, n.y - 0.06, n.z], [0, n.y + 0.12, n.z + 0.014], ['neck_01', 'Head'], [['spine_03', 0], ['neck_01', 0.07]]), Q = PI * 0.08, neck = (r: number, foot: number): Axis => ({ ...na, mean: 0.08, rad: (t, l) => r + 0.004 * Math.cos(t) - 0.012 * ramp(0, 0.09, l) + foot * ramp(0.045, -0.02, l) + 0.006 * ramp(0.1, 0.15, l) });
    f.plate({ on: neck(0.098, 0.075), mat: plate, th: 0.011, gap: 0, bone: 'spine_03', cell: 0.014, trim: T, out: [[-Q, 0.004], [-0.12, 0.0], [0, -0.012], [0.12, 0.0], [Q, 0.004], [Q, 0.052], [0.1, 0.048], [0, 0.036], [-0.1, 0.048], [-Q, 0.052]], grooves: [{ line: [[0.03, 0.03], [0.09, 0.022], [0.16, 0.03]], w: 0.002, d: 0.003, both: true }] });
    const A = neck(0.088, 0), out: P2[] = [[-Q, 0.03], [-0.1, 0.026], [0, 0.014], [0.1, 0.026], [Q, 0.03], [Q, 0.156], [0.16, 0.15], [0.08, 0.126], [0.02, 0.112], [0, 0.108], [-0.02, 0.112], [-0.08, 0.126], [-0.16, 0.15], [-Q, 0.156]]; f.plate({ on: A, mat: plate, th: 0.0085, gap: 0, bone: 'neck_01', cell: 0.012, trim: T, out, grooves: [{ line: [[0.026, 0.026], [0.02, 0.095]], w: 0.0018, d: 0.003, both: true }, { line: [[0.135, 0.04], [0.15, 0.13]], w: 0.0018, d: 0.003, both: true }] });
    for (const s of [1, -1]) { chevron(f, stick(A, s * 0.9, 0.09, 0.0095), 1.0, glow, 'neck_01', dark); inlay(f, A, flake(s * 0.147, 0.075, 0.017, 0.3), 0.0018, 0.0092, etch, 'neck_01', 0.0016); }
    f.part(sweep([[0, n.y - 0.03, n.z - 0.004], [0, n.y + 0.03, n.z + 0.005], [0, H.y - 0.02, H.z + 0.002]], [[0.054, 0.054], [0.05, 0.052], [0.047, 0.05]], { seg: 8, up: [0, 0, 1] }), skin, 'neck_01', undefined, 0.85); }

  // 얼굴과 머리: 뒤로 빗어 넘겨 목덜미에 낮게 틀어 묶은 은백 머리. 서리 앉은 잔머리가 뺨으로 흐른다
  const E: P3 = [0, H.y + 0.108, H.z + 0.088], EK = 1.13, at = (x: number, y: number, z: number): P3 => [E[0] + x * EK, E[1] + y * EK, E[2] + z * EK], S = skullOf(E, EK), knot: P3 = [0, -0.018, -0.182];
  headOf(f, face(), { skin, hair, lock, brow, white, iris, pupil }, E, EK, { arch: 0.0008, rise: 0.0012, thin: 0.9, calm: 0.0014 }); f.part(scalp(S), lock, 'Head');
  for (let i = 0; i < 72; i++) { // 이마에서 뒤로 넘긴 결 세 겹: 위로 갈수록 굵고 물결친다
    const tier = i < 38 ? 0 : i < 60 ? 1 : 2, m0 = [38, 22, 12][tier], j = i - [0, 38, 60][tier], a = mix(-1, 1, (j + 0.5) / m0) * [2.75, 1.5, 0.95][tier] + 0.06 * (rnd(i) - 0.5), e = hairline(a) + [-0.03, 0.05, 0.16][tier] + 0.05 * rnd(i + 40), r = [0.0074, 0.0078, 0.0088][tier] * (0.85 + 0.35 * rnd(i + 9));
    const p = comb(S, a, e, PI - Math.sign(a) * 0.16 * rnd(i + 5), -0.3 + 0.24 * rnd(i + 17), [0.003, 0.0085, 0.013][tier] * (0.8 + 0.5 * rnd(i + 30)), 1.35); f.part(lockGeo(p, r, { seg: 8, tip: 0.45, up: [0, 1, 0.15] }), i % 3 === 1 ? lock : hair, 'Head'); }
  f.part(ball(0.043, 0.047, 0.036, 14), lock, 'Head', at(0, knot[1], knot[2] - 0.006)); for (let i = 0; i < 15; i++) { // 틀어 감은 쪽머리
    const q = i / 15 * PI * 2, r = 0.036 + 0.006 * (i % 3), o = 0.35 + 0.5 * (i % 2); f.part(lockGeo(Array.from({ length: 6 }, (_, j): P3 => { const w = q + j * 0.42, z = -0.018 - 0.022 * Math.sin((j / 5) * PI) * o; return at(Math.cos(w) * r * (1 - 0.1 * j * o), knot[1] + Math.sin(w) * r * 1.08 * (1 - 0.1 * j * o), knot[2] + z); }), 0.0115, { seg: 8, tip: 0.5, up: [0, 0, 1] }), i % 3 ? hair : lock, 'Head'); }
  for (const s of [1, -1]) for (let i = 0; i < 6; i++) { const a = i * 0.006, low = -0.05 - 0.016 * ((i * 5) % 4) - (s > 0 ? 0.012 : 0), w = 0.0035 * ((i % 3) - 1); f.part(lockGeo([at(s * (0.05 + a * 0.5), 0.056 - a * 0.7, 0.012 - a), at(s * (0.0715 + w * 0.4), 0.03 - a, 0.004 - a * 1.6), at(s * (0.0785 + w), -0.004, -0.002 - a * 1.5), at(s * (0.0765 + w), low * 0.55, 0.003 - a), at(s * (0.071 + w), low, 0.004 - a + 0.004 * (i % 2))], i < 2 ? 0.0046 : 0.0032, { seg: 10 }), i % 3 === 1 ? lock : hair, 'Head'); }

  // 털깃: 가슴 앞 양옆에서 어깨를 타고 넘어 등 뒤에서 만난다. 가운데는 등뼈에, 어깨 위는 빗장뼈에 붙어 팔을 들면 함께 들린다
  const C = new THREE.CatmullRomCurve3(([[0.112, 1.385, 0.128], [0.168, 1.448, 0.098], [0.218, 1.496, 0.03], [0.218, 1.508, -0.06], [0.142, 1.512, -0.138], [0, 1.52, -0.172], [-0.142, 1.512, -0.138], [-0.218, 1.508, -0.06], [-0.218, 1.496, 0.03], [-0.168, 1.448, 0.098], [-0.112, 1.385, 0.128]] as P3[]).map((p) => new THREE.Vector3(...p))), fat = (u: number) => { const e = Math.min(u, 1 - u) * 2; return 0.03 + 0.032 * ramp(0, 0.35, e) - 0.004 * ramp(0.6, 1, e); };
  const zone = (u: number): string => (u > 0.13 && u < 0.36 ? 'clavicle_l' : u > 0.64 && u < 0.87 ? 'clavicle_r' : 'spine_03');
  f.part(sweep(Array.from({ length: 23 }, (_, i) => C.getPointAt(i / 22).toArray() as P3), Array.from({ length: 12 }, (_, i): [number, number] => { const r = fat(i / 11) * 0.86; return [r, r]; }), { seg: 44 }), furD, 'spine_03', undefined, 0.8);
  { const v = new THREE.Vector3(), t = new THREE.Vector3(), o = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(), mid = new THREE.Vector3(0, 1.47, -0.03);
    const grow = (part: string, cnt: number, mat: THREE.Material, len: number, r0: number, c: number, seed: number) => { let u = 0; f.part(pelt(cnt, (_i, r) => { do u = r(); while (zone(u) !== part); C.getPointAt(u, v); C.getTangentAt(u, t); side.crossVectors(up, t).normalize(); if (side.dot(o.subVectors(v, mid)) < 0) side.negate(); o.crossVectors(t, side).normalize(); if (o.y < 0) o.negate(); const q = r() * PI * 1.5 - PI * 0.42, R = fat(u) * 0.8, d = side.clone().multiplyScalar(Math.cos(q)).addScaledVector(o, Math.sin(q)); v.addScaledVector(d, R); d.addScaledVector(t, (r() - 0.5) * 0.7).addScaledVector(side, 0.35).addScaledVector(up, (r() - 0.5) * 0.4 - 0.1); return { p: v.toArray() as P3, d: d.toArray() as P3, len: len * (0.7 + 0.6 * r()) * (0.6 + 0.4 * fat(u) / 0.06), r: r0 * (0.8 + 0.5 * r()), c: c * (0.86 + 0.3 * r()) }; }, 0.8, seed), mat, part); };
    grow('spine_03', 370, furD, 0.1, 0.0062, 1, 11); grow('spine_03', 455, fur, 0.088, 0.0052, 1.05, 23); for (const c of ['clavicle_l', 'clavicle_r']) { grow(c, 215, furD, 0.105, 0.0065, 1, c === 'clavicle_l' ? 5 : 6); grow(c, 265, fur, 0.092, 0.0056, 1.05, c === 'clavicle_l' ? 7 : 8); } }
  // 망토를 여미는 가슴 앞 죔쇠와 사슬
  for (const s of [1, -1]) f.part(turn([[0, 0.012], [0.014, 0.01], [0.02, 0.003], [0.02, 0]], 6).rotateX(PI / 2), dull, 'spine_03', M([s * 0.1, 1.378, 0.158], [-0.1, s * 0.5, 0]));

  // 팔: 눈꽃을 새긴 둥근 어깨판, 위팔 · 팔뚝 · 손등까지 얇은 판이 이어진다
  const mk = f.mark(); K.shoulder(2, { ...P, size: 1.08, puff: 0.03, step: 0.07, th: 0.011, gap: 0.024, cell: 0.032 }); { const A: Axis = { ...K.arm, rad: (t, l) => K.arm.rad(t, l) + 0.052 }; inlay(f, A, flake(-PI / 2 * K.arm.mean + 0.012, 0.095, 0.03, 0.2), 0.0032, 0, etch, 'upperarm_l'); }
  K.upperArm({ ...P, cell: 0.034 }); K.elbow({ mat: dull, r: 0.047 }); K.forearm({ ...P, th: 0.011, flare: 0.012, full: true, cell: 0.034 }); { const A: Axis = { ...K.fore, rad: (t, l) => K.fore.rad(t, l) + 0.019 + 0.012 * ramp(0.12, 0.03, l) }; inlay(f, A, flake(-PI / 2 * K.fore.mean, 0.105, 0.026), 0.0028, 0, etch, 'lowerarm_l'); f.plate({ on: K.fore, mat: dull, th: 0.007, gap: 0.016, bone: 'lowerarm_l', cell: 0.02, out: [[-PI * K.fore.mean, 0.205], [PI * K.fore.mean, 0.205], [PI * K.fore.mean, 0.232], [-PI * K.fore.mean, 0.232]] }); }
  K.hand({ mat: dull, knuckle: plate, k: 0.95 });
  // 다리: 허벅지 치마판과 정강이판, 장화 목에 흰 털
  K.tasset({ ...P, at: [0.0, -0.105], n: 2, len: 0.23, w: 0.062, th: 0.01, gap: 0.027, cell: 0.034 }); K.cuisse({ ...P, cell: 0.034, th: 0.01 }); K.knee({ mat: plate, trim: { w: 0, mat: dull }, r: 0.05 }); K.greave({ ...P, th: 0.01, cell: 0.034, flare: 0.008 }); { const A: Axis = { ...K.shin, rad: (t, l) => K.shin.rad(t, l) + 0.021 + 0.012 * Math.exp(-((t * K.shin.mean / 0.012) ** 2)) }; inlay(f, A, flake(0, 0.19, 0.026), 0.0026, 0, etch, 'calf_l'); }
  { const c = g.at('calf_l'); f.part(pelt(120, (_i, r) => { const q = r() * PI * 2; return { p: [c.x + Math.cos(q) * 0.062, c.y - 0.075 + r() * 0.022, -0.002 + Math.sin(q) * 0.066], d: [Math.cos(q), 0.1, Math.sin(q)], len: 0.036 + r() * 0.024, r: 0.0075 }; }, 0.9, 33), fur, 'calf_l'); }
  K.boot({ mat: plate, second: dull, sole: under, k: 0.98 }); f.mirror(mk);

  // 기상 봉화대: 가죽 감은 짙은 쇠 자루, 은빛 마디, 여섯 갈래 발톱이 문 얼음 수정과 풍향 고리
  const h = gripOf(f), Z = (z: number, r: P3 = [0, 0, 0]) => M([h[0], h[1], h[2] + z], r), rod = (p: P2[], N = 12) => turn(p, N).rotateX(PI / 2);
  f.part(rod([[0.004, FOOT], [0.0135, FOOT + 0.05], [0.0145, -0.2], [0.0145, 0.3], [0.0135, TOP - 0.1]]), dark, 'hand_r', Z(0)); f.part(rod([[0.0165, -0.13], [0.0175, -0.12], [0.0175, 0.12], [0.0165, 0.13]]), leather, 'hand_r', Z(0));
  for (const z of [FOOT + 0.06, -0.45, -0.14, 0.14, 0.5, TOP - 0.13]) f.part(rod([[0.014, -0.014], [0.0215, -0.008], [0.0215, 0.008], [0.014, 0.014]]), dull, 'hand_r', Z(z)); f.part(ring(0.0165, 0.003, 16, PI * 2, 6), glow, 'hand_r', Z(TOP - 0.105)); f.part(ring(0.0175, 0.0026, 16, PI * 2, 6), glow, 'hand_r', Z(0.475));
  f.part(rod([[0.015, 0], [0.034, 0.02], [0.042, 0.045], [0.034, 0.055], [0.018, 0.05]], 6), plate, 'hand_r', Z(TOP - 0.1));
  for (let i = 0; i < 6; i++) { const a = i * PI / 3, R = (r: number, z: number): P3 => [Math.cos(a) * r, Math.sin(a) * r, z], L = i % 2 ? 0.1 : 0.17; f.part(sweep([R(0.03, -0.07), R(0.075, -0.02), R(0.088, 0.05), R(0.07, L)], [[0.01, 0.007], [0.0095, 0.0065], [0.007, 0.005], [0.001, 0.001]], { seg: 12, up: [Math.cos(a + 1.57), Math.sin(a + 1.57), 0] }), i % 2 ? dull : plate, 'hand_r', Z(TOP)); }
  f.part(ring(0.09, 0.0045, 36, PI * 2, 6), dull, 'hand_r', Z(TOP + 0.03)); for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3 + PI / 6; f.part(crystal(0.013, 0.075, 0.2).rotateX(PI / 2), ice, 'hand_r', M([h[0] + Math.cos(a) * 0.052, h[1] + Math.sin(a) * 0.052, h[2] + TOP - 0.03], [Math.sin(a) * -0.35, Math.cos(a) * 0.35, 0])); }
  f.part(crystal(0.044, 0.29).rotateX(PI / 2), ice, 'hand_r', Z(TOP - 0.055));
  GEAR.hand = g.inv[g.id('hand_r')].clone(); GEAR.head = g.inv[g.id('Head')].clone(); GEAR.h = h; GEAR.mouth = at(0, -0.062, 0.06);
}
const GEAR: { hand?: THREE.Matrix4; head?: THREE.Matrix4; h: P3; mouth: P3 } = { h: [-0.732, 1.418, -0.058], mouth: [0, 1.6, 0.16] };
/** 동작에 적는 손잡이 자리 (손대지 않은 뼈대 기준) */
const G: P3 = [-0.826, 1.418, -0.058];

/* ───────────── 따로 움직이는 것: 수정의 빛 · 눈보라 · 입김 · 서리 ───────────── */
interface Cue { /** 눈보라의 세기 0~1 */ storm?: (t: number) => number; /** 소용돌이의 너비(m) */ wide?: number; /** 갑옷에 번지는 서리 0~1 */ rime?: (t: number) => number; /** 입김을 내뿜는 때 */ breath?: number[] }
const CUES = new Map<Act, Cue>();
const cue = (a: Act, c: Cue): Act => { CUES.set(a, c); return a; };
export const lit = (c: number, o: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
/** 가운데가 진하고 가로 흐려지는 둥근 빛 */
export function puffGeo(n = 16): THREE.BufferGeometry { const pos: number[] = [0, 0, 0], col: number[] = [1, 1, 1, 1], ix: number[] = []; for (let j = 1; j <= 3; j++) for (let i = 0; i < n; i++) { const a = i / n * PI * 2; pos.push(Math.cos(a) * j / 3, Math.sin(a) * j / 3, 0); col.push(1, 1, 1, [0.62, 0.2, 0][j - 1]); } for (let i = 0; i < n; i++) { const e = (i + 1) % n; ix.push(0, 1 + i, 1 + e); for (let j = 0; j < 2; j++) { const a = 1 + j * n + i, b = 1 + j * n + e; ix.push(a, a + n, b, b, a + n, b + n); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(ix); return g; }
const FLAKES = 64, PUFFS = 7;
function frostGear(doll: Doll, fig: Suit['fig']): (act: Act | null, at: number, dead: number, dt: number) => void {
  const hand = doll.bones[fig.id('hand_r')], head = doll.bones[fig.id('Head')], L = (p: P3, m?: THREE.Matrix4) => new THREE.Vector3(...p).applyMatrix4(m ?? new THREE.Matrix4());
  const gem = L([GEAR.h[0], GEAR.h[1], GEAR.h[2] + TOP + 0.07], GEAR.hand ?? fig.inv[fig.id('hand_r')]), mouth = L(GEAR.mouth, GEAR.head ?? fig.inv[fig.id('Head')]);
  const face = (o: THREE.Mesh) => { const q = new THREE.Quaternion(); o.onBeforeRender = (_r, _s, cam) => { o.parent!.getWorldQuaternion(q).invert(); o.quaternion.copy(q.multiply(cam.quaternion)); o.updateMatrix(); o.matrixWorld.multiplyMatrices(o.parent!.matrixWorld, o.matrix); o.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, o.matrixWorld); }; o.frustumCulled = false; return o; };
  const pg = puffGeo(), haloM = lit(0x63c4ff, 0.5); haloM.vertexColors = true; const halo = face(new THREE.Mesh(pg, haloM)); halo.position.copy(gem); hand.add(halo);
  const flakes = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xf2faff, transparent: true, opacity: 0.92 }), FLAKES); flakes.frustumCulled = false; flakes.visible = false; doll.root.add(flakes);
  const mist = Array.from({ length: PUFFS }, () => { const mm = new THREE.MeshBasicMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0, depthWrite: false, vertexColors: true }), o = face(new THREE.Mesh(pg, mm)); o.visible = false; doll.root.add(o); return { o, mm, t: 9, v: new THREE.Vector3() }; });
  // 망토에 앉은 눈: 어깨 밑과 밑단은 희끗하고 가운데는 성기다 (천의 점마다 빛깔을 곱해 둔다)
  doll.root.parent?.traverse((o) => { const m = o as THREE.Mesh, a = m.geometry?.attributes; if (!m.isMesh || m === doll.mesh || !a?.bindPos || !a.color) return; let len = 0; for (let i = 0; i < a.bindPos.count; i++) len = Math.max(len, -a.bindPos.getY(i)); for (let i = 0; i < a.color.count; i++) { const v = -a.bindPos.getY(i) / len, x = a.bindPos.getX(i), w = 0.5 + 0.5 * Math.sin(x * 37 + v * 9) * Math.sin(x * 17 - v * 23), k = Math.min(1, 0.75 * ramp(0.72 + 0.12 * w, 1, v) + 0.5 * ramp(0.22 + 0.1 * w, 0.02, v) + 0.35 * ramp(0.62, 0.95, rnd(i))), c = a.color.getX(i); a.color.setXYZ(i, c * mix(1, 15, k * 0.42), c * mix(1, 9.6, k * 0.42), c * mix(1, 4.6, k * 0.42)); } a.color.needsUpdate = true; });
  const X = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), e = new THREE.Euler(), inv = new THREE.Matrix4(); let clock = 0, storm = 0, wide = 0.7, mine = 0, next = 1.4, was = -1, last: Act | null = null, n = 0;
  const blow = (k: number): void => { const z = mist[n++ % PUFFS]; z.t = 0; z.v.set((rnd(n) - 0.5) * 0.06, 0.05 + 0.05 * rnd(n + 3), 0.22 * k); z.o.position.copy(mouth); head.localToWorld(z.o.position); z.o.position.applyMatrix4(inv.copy(doll.root.matrixWorld).invert()); };
  return (act, at, dead, dt) => {
    clock += dt; const c = act ? CUES.get(act) : undefined, melt = doll.live.uMelt.value; if (act !== last) { was = -1; last = act; }
    const goal = c?.storm ? c.storm(at) : 0; storm += (goal - storm) * (1 - Math.exp(-dt * 9)); if (c?.storm) wide = c.wide ?? 0.7;
    // 수정의 빛
    const hot = doll.live.uHeat.value; haloM.opacity = 0.34 * Math.min(2, hot) * (1 - Math.min(1, melt)); halo.scale.setScalar(0.15 + 0.07 * Math.min(3, hot) + 0.008 * Math.sin(clock * 3)); halo.visible = melt < 0.9;
    // 눈보라: 발치에서 감아 올라 머리 위로 빠진다
    flakes.visible = storm > 0.01; if (flakes.visible) { for (let i = 0; i < FLAKES; i++) { const v = (clock * (0.32 + 0.22 * rnd(i)) + rnd(i + 200)) % 1, a = i * 2.4 + clock * (3.4 + 1.2 * rnd(i + 7)) + v * 3, r = wide * (0.55 + 0.6 * rnd(i + 90)) * (0.75 + 0.5 * v); p.set(Math.cos(a) * r, 0.05 + v * 2.1, Math.sin(a) * r); e.set(a * 2, i, clock * 3); q.setFromEuler(e); const k = (0.007 + 0.013 * rnd(i + 31)) * storm * Math.sin(v * PI); s.set(k * 1.6, k, k * 1.6); X.compose(p, q, s); flakes.setMatrixAt(i, X); } flakes.instanceMatrix.needsUpdate = true; }
    // 입김: 가만히 있어도 이따금 하얗게 샌다
    if (c?.breath) for (const b of c.breath) if (was < b && at >= b) blow(1.6); was = at; if (dead < 0 && (next -= dt) < 0) { next = 3 + 1.2 * rnd(n + 9); blow(0.7); }
    for (const z of mist) { z.t += dt; const u = z.t / 1.1; z.o.visible = u < 1; if (!z.o.visible) continue; z.o.position.addScaledVector(z.v, dt * (1 - 0.6 * u)); z.o.scale.setScalar(0.03 + 0.11 * Math.sqrt(u)); z.mm.opacity = 0.42 * ramp(0, 0.12, u) * (1 - u) * (1 - Math.min(1, melt)); }
    // 서리: 규칙이 정한 값(얼어붙음)보다 클 때만 덮어쓰고, 끝나면 스스로 녹는다
    const R = doll.live.uFrost, want = dead >= 0 ? 0.75 * ramp(0.5, 1.9, dead) : c?.rime ? c.rime(at) : 0; if (want > 0.002 || mine > 0.002) { mine = want > mine ? want : mine + (want - mine) * (1 - Math.exp(-dt * 2.2)); if (mine < 0.004) { R.value = 0; mine = 0; } else R.value = Math.max(mine, want); }
  };
}

/* ───────────── 떨어지는 얼음 창 ───────────── */
/** 얼음 창 다발. 땅이 y=0, 키 1.83 의 사람에 맞춘 크기(m). fall 1 에서 꽂히고 shatter 로 깨져 흩어진다 */
export function iceSpear(tint = 0x9adfff, scale = 1): { root: THREE.Group; update(t: number, fall: number, shatter: number): void; dispose(): void } {
  const root = new THREE.Group(), body = new THREE.Group(), C = new THREE.Color(tint); root.scale.setScalar(scale); root.add(body);
  const mat = new THREE.MeshPhysicalMaterial({ color: C.clone().lerp(new THREE.Color(0xffffff), 0.12), roughness: 0.12, metalness: 0, clearcoat: 1, flatShading: true, emissive: C, emissiveIntensity: 0.22, transparent: true }), coreM = lit(tint, 0.8), trailM = lit(tint, 0.5), ringM = lit(tint, 0.8), dustM = new THREE.MeshBasicMaterial({ color: 0xeaf7ff, transparent: true, opacity: 0.5, depthWrite: false, vertexColors: true }); trailM.vertexColors = true;
  // 창 하나: 아래로 길게 뾰족하고 위는 부러진 결정. 끝이 원점보다 조금 아래(땅에 박힌 만큼)
  const spear = (r: number, len: number, k: number): THREE.BufferGeometry => { const pos: number[] = [], N = 6, prof: P2[] = [[0, -0.22], [r * 0.5, len * 0.16], [r, len * 0.52], [r * 0.82, len * 0.86], [r * 0.3, len], [0, len * 1.06]], v = (j: number, i: number): P3 => { const a = i / N * PI * 2 + 0.3 * rnd(k), w = prof[j][0] * (0.82 + 0.36 * rnd(k * 7 + i % N)); return [Math.cos(a) * w, prof[j][1] + (j > 1 && j < 5 ? 0.05 * len * (rnd(k * 3 + i % N + j) - 0.5) : 0), Math.sin(a) * w]; }; for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < N; i++) { const a = v(j, i), b = v(j, i + 1), c = v(j + 1, i), d = v(j + 1, i + 1); pos.push(...a, ...c, ...b, ...b, ...c, ...d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; };
  const list = Array.from({ length: 11 }, (_, i) => { const a = i * 2.4 + 0.4, r = i ? 0.22 + 0.5 * rnd(i + 3) : 0, len = i ? 0.75 + 0.55 * rnd(i + 11) : 1.75, late = i ? 0.02 + 0.1 * rnd(i + 5) : 0, o = new THREE.Group(), geo = spear(i ? 0.085 + 0.045 * rnd(i) : 0.19, len, i + 1), mm = new THREE.Mesh(geo, mat); mm.castShadow = true; o.add(mm); if (i < 4) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.004, len * 0.8, 5).translate(0, len * 0.5, 0), coreM); o.add(c); } o.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); o.rotation.set(-Math.sin(a) * 0.5 * r - 0.05, 0, Math.cos(a) * -0.5 * r); body.add(o); return { o, late, x: o.position.x, z: o.position.z, len, spin: rnd(i + 20) - 0.5 }; });
  const tg = new THREE.CylinderGeometry(0.02, 0.17, 3.2, 10, 4, true).translate(0, 2.6, 0); { const P = tg.attributes.position, c = new Float32Array(P.count * 4); for (let i = 0; i < P.count; i++) { c.fill(1, i * 4, i * 4 + 3); c[i * 4 + 3] = Math.max(0, 1 - (P.getY(i) - 1) / 3.2) ** 1.6; } tg.setAttribute('color', new THREE.BufferAttribute(c, 4)); } const trail = new THREE.Mesh(tg, trailM); body.add(trail);
  const ringO = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-PI / 2), ringM); ringO.position.y = 0.03; const pg = puffGeo(20).rotateX(-PI / 2), dust = new THREE.Mesh(pg, dustM); dust.position.y = 0.04; root.add(ringO, dust);
  const SH = 46, shards = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 0), mat, SH), X = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), e = new THREE.Euler(); shards.frustumCulled = false; shards.castShadow = true; root.add(shards);
  return {
    root,
    update(t, fall, shatter) {
      const hit = fall >= 1, u = Math.min(1, Math.max(0, shatter)), gone = ramp(0, 0.16, u), H = 7.5; body.visible = fall > 0.001 && gone < 0.999;
      for (const z of list) { const k = Math.min(1, Math.max(0, (fall - z.late * (1 - fall)) / 1)), y = H * (1 - k * k) * (fall < 1 ? 1 : 0); z.o.position.set(z.x * (1 + 0.5 * (1 - k)), y - (hit ? 0 : 0.02), z.z * (1 + 0.5 * (1 - k))); z.o.rotation.y = (1 - k) * 3 * z.spin; const w = Math.max(0.001, 1 - gone); z.o.scale.set(w, w, w); }
      trail.position.y = H * (1 - fall * fall); trail.visible = !hit && fall > 0.02; trailM.opacity = 0.55 * ramp(0.02, 0.3, fall); mat.emissiveIntensity = 0.22 + 0.1 * Math.sin(t * 5) + 1.4 * ramp(0, 0.06, u) * (1 - ramp(0.06, 0.4, u)); mat.opacity = 1 - ramp(0.7, 1, u);
      ringO.visible = hit && u > 0 && u < 0.75; ringO.scale.setScalar(0.3 + 1.7 * Math.sqrt(u)); ringM.opacity = 0.8 * (1 - ramp(0.1, 0.75, u)); dust.visible = hit && u < 1; dust.scale.setScalar(0.9 + 1.1 * Math.sqrt(u)); dustM.opacity = 0.55 * (1 - u);
      shards.visible = hit && u > 0.01; if (shards.visible) { for (let i = 0; i < SH; i++) { const a = i * 2.4, v = 0.5 + 1.5 * rnd(i), up = 1.6 + 3 * rnd(i + 50), T = u * 1.1, y0 = 1.3 * rnd(i + 80), y = Math.max(0.03, y0 + up * T - 5.2 * T * T); p.set(Math.cos(a) * (0.12 + v * Math.min(T, 0.75)), y, Math.sin(a) * (0.12 + v * Math.min(T, 0.75))); e.set(i + T * 9 * (y > 0.04 ? 1 : 0.2), i * 2, T * 6); q.setFromEuler(e); const k = (0.035 + 0.075 * rnd(i + 9)) * ramp(0, 0.1, u) * (1 - ramp(0.6, 1, u)); s.set(k * 0.7, k * 1.5, k * 0.7); X.compose(p, q, s); shards.setMatrixAt(i, X); } shards.instanceMatrix.needsUpdate = true; }
    },
    dispose() { root.removeFromParent(); root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); shards.dispose(); for (const x of [mat, coreM, trailM, ringM, dustM]) x.dispose(); },
  };
}

/* ───────────── 동작 ───────────── */
const UPR: P3 = [1, 1.5, 0], shiver = (t: number) => Math.sin(t * 41) * Math.sin(t * 17 + 1);
// 찌르기: 봉화대를 옆구리로 당겨 수평으로 눕히고, 반걸음 나가며 곧게 내지른다. 끝에서 얼음 살이 떠나면 잠깐 버텼다가 다시 세운다
const thrust: Act = { two: 0.95, keys: [[0, 'idle', 0], [1, 'idle', 0.4]], hit: 0.3, trail: [[0.2, 0.36]], point: (t) => [1, 1.5 - 1.42 * hump(0, 0.17, 0.52, 0.94, t), 0.12 * hump(0, 0.18, 0.2, 0.3, t)], heat: (t) => 1 + 1.7 * hump(0.14, 0.28, 0.34, 0.75, t),
  reach: (t) => [0, 0, 0.1 * hump(0.2, 0.31, 0.5, 0.8, t)],
  bend: (t) => { const wind = hump(0, 0.17, 0.2, 0.29, t), jab = hump(0.2, 0.3, 0.46, 0.9, t); return { spine_02: [0.04 * jab, -0.2 * wind + 0.12 * jab, 0], spine_03: [0.05 * jab, -0.22 * wind + 0.16 * jab, 0], Head: [-0.06 * jab, 0.34 * wind - 0.22 * jab, 0], upperarm_r: [0.75 * wind - 0.55 * jab, 0, -0.1 * wind], lowerarm_r: [-1.15 * wind - 0.45 * jab, 0, 0] }; },
  sway: (t) => ({ fwd: -0.05 * hump(0, 0.16, 0.2, 0.28, t) + 0.12 * hump(0.2, 0.31, 0.46, 0.9, t), pitch: 0.04 * hump(0.2, 0.31, 0.46, 0.85, t) }) };
// 쓸기: 허리를 오른쪽으로 감아 봉화대를 눕혀 물렸다가, 어깨를 풀며 앞을 반원으로 쓸어 낸다. 무게가 왼쪽 끝까지 따라간 뒤 다시 세운다
const sweepAct: Act = { two: 0.95, keys: [[0, 'idle', 0.3], [1.05, 'idle', 0.8]], hit: 0.31, trail: [[0.18, 0.46]], point: (t) => { const flat = hump(0, 0.18, 0.56, 0.98, t); return [1, 1.5 - 1.42 * flat, flat * (-1.25 + 2.35 * ramp(0.2, 0.44, t))]; }, heat: (t) => 1 + 1.5 * hump(0.16, 0.3, 0.38, 0.8, t),
  bend: (t) => { const wind = hump(0, 0.18, 0.21, 0.33, t), thru = hump(0.23, 0.42, 0.56, 0.97, t); return { spine_01: [0.05 * thru, -0.16 * wind + 0.12 * thru, 0], spine_02: [0.05 * thru, -0.24 * wind + 0.22 * thru, 0], spine_03: [0.04 * thru, -0.24 * wind + 0.24 * thru, 0], Head: [0, 0.5 * wind - 0.42 * thru, 0], upperarm_r: [0.05 * wind - 0.85 * thru, 0, -0.35 * wind + 0.15 * thru], lowerarm_r: [-0.75 * wind - 0.5 * thru, 0, 0.2 * thru] }; }, sway: (t) => ({ yaw: -0.18 * hump(0, 0.18, 0.21, 0.33, t) + 0.22 * hump(0.23, 0.42, 0.56, 0.97, t), fwd: 0.07 * hump(0.22, 0.38, 0.52, 0.95, t), up: -0.02 * hump(0.1, 0.3, 0.45, 0.8, t) }) };
const shard = cue({ two: 0, keys: [[0, 'idle', 0], [1.2, 'idle', 0.6]], trail: [[0.36, 0.54]], point: (t) => [1, 1.5 + 0.55 * hump(0, 0.3, 0.36, 0.45, t) - 1.75 * hump(0.37, 0.5, 0.74, 1.12, t), 0], heat: (t) => 1 + 2.2 * hump(0.1, 0.44, 0.56, 1, t),
  // 빙창 낙하: 봉화대를 하늘로 곧게 치켜들어 가리킨 뒤, 0.5초에 앞 아래로 내리그어 창을 떨어뜨린다. 왼손은 겨눔을 돕듯 앞으로 폈다 거둔다
  bend: (t) => { const up = hump(0, 0.3, 0.37, 0.47, t), dn = hump(0.37, 0.51, 0.74, 1.14, t); return { spine_01: [-0.06 * up + 0.1 * dn, 0, 0], spine_02: [-0.1 * up + 0.12 * dn, -0.12 * up + 0.14 * dn, 0], spine_03: [-0.1 * up + 0.1 * dn, -0.1 * up + 0.16 * dn, 0], neck_01: [-0.14 * up, 0, 0], Head: [-0.2 * up + 0.04 * dn, 0.14 * up - 0.18 * dn, 0], clavicle_r: [0, 0, -0.16 * up], upperarm_r: [-2.35 * up - 1.12 * dn, 0, -0.2 * up], lowerarm_r: [-0.35 * up - 0.1 * dn, 0, 0], upperarm_l: [-0.95 * up + 0.3 * dn, 0, 0.16 * up + 0.35 * dn], lowerarm_l: [-0.35 * up - 0.3 * dn, 0, 0], hand_l: [-0.5 * up, 0, 0] }; },
  sway: (t) => ({ up: 0.035 * hump(0.05, 0.3, 0.36, 0.45, t) - 0.03 * hump(0.4, 0.51, 0.7, 1.05, t), fwd: -0.03 * hump(0, 0.28, 0.36, 0.44, t) + 0.09 * hump(0.38, 0.51, 0.74, 1.12, t), pitch: -0.05 * hump(0, 0.3, 0.36, 0.44, t) + 0.09 * hump(0.4, 0.51, 0.7, 1.05, t) }) } as Act, { storm: (t) => 0.4 * hump(0.05, 0.3, 0.45, 0.6, t), wide: 0.45, breath: [0.5] });
const blizzard = cue({ two: 0, keys: [[0, 'idle', 0], [1.55, 'idle', 0.9]], point: (t) => [1, 1.5 + 0.08 * shiver(t) * hump(0.4, 0.5, 0.95, 1.2, t), 0], heat: (t) => 1 + 2.4 * hump(0.25, 0.5, 0.95, 1.45, t),
  // 눈보라: 두 팔을 가슴 앞으로 거두어 웅크렸다가, 온몸을 펴며 두 팔을 하늘로 활짝 들어 올린다. 바람이 이는 동안 버티고, 천천히 거둔다
  bend: (t) => { const in1 = hump(0, 0.26, 0.31, 0.48, t), up = ramp(0.31, 0.56, t) * ramp(1.5, 1.05, t), br = shiver(t) * 0.03 * up; return { spine_01: [0.12 * in1 - 0.08 * up, 0, 0], spine_02: [0.16 * in1 - 0.12 * up, 0, 0], spine_03: [0.12 * in1 - 0.14 * up, 0, 0], neck_01: [0.12 * in1 - 0.16 * up, 0, 0], Head: [0.16 * in1 - 0.2 * up, 0, 0], clavicle_l: [0, 0, 0.22 * up], clavicle_r: [0, 0, -0.22 * up], upperarm_l: [-0.7 * in1 - 0.55 * up, 0.2 * in1, -0.12 * in1 + (2.0 + br) * up], lowerarm_l: [-1.25 * in1 - 0.25 * up, 0, -0.45 * in1 + 0.25 * up], hand_l: [-0.45 * up, 0, 0], upperarm_r: [-0.6 * in1 - 0.5 * up, 0, 0.05 * in1 - (1.75 - br) * up], lowerarm_r: [-1.0 * in1 - 0.35 * up, 0, 0.1 * in1 - 0.35 * up] }; },
  sway: (t) => ({ up: -0.05 * hump(0, 0.26, 0.31, 0.44, t) + 0.05 * hump(0.34, 0.52, 0.8, 1.3, t), pitch: 0.06 * hump(0, 0.26, 0.31, 0.44, t) - 0.07 * hump(0.34, 0.54, 0.95, 1.4, t), yaw: 0.16 * hump(0, 0.26, 0.31, 0.5, t) - 0.1 * hump(0.36, 0.52, 0.8, 1.3, t) }) } as Act, { storm: (t) => hump(0.3, 0.52, 1.0, 1.5, t), wide: 0.85, breath: [0.36, 0.7] });
const rimeAct = cue({ two: 0, keys: [[0, 'idle', 0.2], [1.5, 'idle', 1]], point: () => UPR, heat: (t) => 1 + 1.8 * hump(0.32, 0.46, 0.9, 1.4, t),
  // 서리 갑주: 봉화대를 한 뼘 들었다가 땅에 쿵 짚고, 왼 주먹을 가슴에 얹어 숨을 고른다. 발치에서 서리가 타고 오른다
  bend: (t) => { const lift = hump(0, 0.24, 0.29, 0.39, t), set = hump(0.3, 0.42, 1.0, 1.42, t), nod = hump(0.36, 0.5, 0.72, 1.0, t), rise = hump(0.72, 0.98, 1.1, 1.42, t); return { spine_02: [-0.06 * lift + 0.07 * set, 0, 0], spine_03: [-0.06 * lift + 0.05 * set - 0.1 * rise, 0.06 * set, 0], neck_01: [0.12 * nod, 0, 0], Head: [-0.08 * lift + 0.22 * nod - 0.12 * rise, 0, 0], clavicle_r: [0, 0, -0.1 * lift], upperarm_r: [-0.75 * lift - 0.42 * set, 0, -0.16 * set], lowerarm_r: [-0.95 * lift - 0.5 * set, 0, 0], upperarm_l: [-0.12 * set, 0, 0.1 * set], lowerarm_l: [-1.5 * set, 0, -0.95 * set], hand_l: [0.1 * set, 0, -0.2 * set] }; },
  sway: (t) => ({ up: 0.03 * hump(0, 0.24, 0.29, 0.38, t) - 0.035 * hump(0.32, 0.4, 0.62, 1.1, t) + 0.006 * Math.sin(t * 70) * hump(0.37, 0.39, 0.42, 0.55, t) }) } as Act, { rime: (t) => 0.6 * ramp(0.4, 0.95, t), storm: (t) => 0.55 * hump(0.38, 0.55, 0.95, 1.4, t), wide: 0.6, breath: [0.42, 0.98] });
const iceAge = cue({ whole: true, two: 0, keys: [[0, 'idle', 0], [2.15, 'idle', 1.2]], point: () => UPR, heat: (t) => 1.2 + 3 * hump(0.3, 0.6, 1.5, 2.1, t),
  // 빙하기: 봉화대를 높이 들었다가 온몸으로 내리꽂는다(0.55초). 숨을 길게 내쉬며 왼팔을 낮은 데서 크게 돌려 활짝 펴 땅끝까지 얼어붙으라 이르고, 그대로 버틴 뒤 거둔다
  bend: (t) => { const up = hump(0, 0.36, 0.44, 0.57, t), dn = hump(0.44, 0.58, 0.78, 1.15, t), hold = hump(0.46, 0.6, 1.6, 2.1, t), arc = ramp(0.66, 1.16, t), open = hump(0.62, 1.1, 1.6, 2.1, t), br = 0.03 * Math.sin((t - 1.1) * 4) * open; return { ...squat(0.3 * dn + 0.05 * open, 0.42 * dn + 0.05 * open), spine_01: [-0.08 * up + 0.16 * dn - 0.06 * open, 0, 0], spine_02: [-0.12 * up + 0.2 * dn - 0.12 * open - br, 0.1 * dn + 0.1 * open, 0], spine_03: [-0.1 * up + 0.12 * dn - 0.14 * open - br, 0.08 * dn + 0.12 * open, 0], neck_01: [-0.15 * up + 0.1 * dn - 0.14 * open, 0, 0], Head: [-0.2 * up + 0.2 * dn - 0.2 * open, -0.1 * open, 0], clavicle_r: [0, 0, -0.18 * up], upperarm_r: [-1.75 * up - 0.55 * hold, 0, -0.2 * up - 0.42 * hold], lowerarm_r: [-0.75 * up - 0.35 * hold, 0, -0.1 * hold], clavicle_l: [0, 0, 0.12 * open], upperarm_l: [-0.6 * up - 0.5 * dn * (1 - arc) - 0.95 * Math.sin(arc * PI) * open - 0.3 * open, 0, 0.1 * up - 0.2 * dn + (1.38 + br) * arc * open], lowerarm_l: [-1.0 * up - 0.6 * dn * (1 - arc) - 0.25 * open, 0, -0.5 * dn * (1 - arc) + 0.12 * open], hand_l: [-0.5 * open * arc, 0, 0] }; },
  sway: (t) => ({ up: 0.05 * hump(0.04, 0.36, 0.44, 0.54, t) - 0.1 * hump(0.46, 0.58, 0.76, 1.12, t) + 0.008 * Math.sin(t * 66) * hump(0.55, 0.57, 0.62, 0.8, t) + 0.02 * hump(0.8, 1.15, 1.6, 2.0, t), pitch: -0.05 * hump(0, 0.36, 0.44, 0.54, t) + 0.08 * hump(0.46, 0.58, 0.76, 1.1, t) - 0.05 * hump(0.8, 1.15, 1.6, 2.1, t) }) } as Act, { storm: (t) => hump(0.5, 0.9, 1.7, 2.15, t), wide: 1.1, rime: (t) => 0.35 * hump(0.56, 0.9, 1.6, 2.1, t), breath: [0.56, 0.8, 1.05, 1.4] });

export const boreaMoves: Moves = {
  idle: 'idle', calm: 'idle', run: 'walk', stride: 2.05, heft: 0.4, lean: 0.03, poise: 0.62, grip: { at: [G[0], G[1], G[2] + 0.34], k: 0 }, point: { idle: UPR, run: [0.95, 1.36, 0.08] }, gear: frostGear,
  // 걸음: 허리를 세우고 서두르지 않는다. 봉화대를 앞에 세워 들고 디딜 때마다 지긋이 눌린다
  gait: (ph) => { const s = Math.sin(ph * PI * 2), d = 0.5 + 0.5 * Math.cos(ph * PI * 4); return { up: -0.008 * d, bend: { spine_02: [0.02 * d, -0.05 * s, 0.015 * s], Head: [-0.02 * d, 0.045 * s, 0], upperarm_r: [-0.22 - 0.07 * s, 0, -0.08], lowerarm_r: [-0.55 + 0.1 * Math.sin(ph * PI * 2 + 0.9), 0, 0] } }; },
  blade: [{ bone: 'hand_r', a: [G[0], G[1], G[2] + 0.8], b: [G[0], G[1], G[2] + 1.17], color: 0x9fdcff }],
  attacks: [thrust, sweepAct],
  casts: { bor_iceShard: shard, mech_borea: blizzard, bor_rime: rimeAct, ult: iceAge },
  // 쓰러짐: 휘청인 뒤 봉화대를 짚고 한쪽 무릎을 꿇는다. 등은 끝까지 세우고 고개만 떨군 채 서리에 덮여 얼어붙는다
  death: { keys: [[0, 'hit', 0.05], [0.22, 'hit', 0.22], [0.95, 'kneel', 0.7], [1.6, 'kneel', 0.86], [2.4, 'kneel', 0.9]], heat: (t) => 1.2 - 1.1 * ramp(0.8, 2, t),
    sway: (t) => ({ fwd: -0.06 * bell(0.16, 0.1, t), up: -0.012 * ramp(1.2, 2, t) }), bend: (t) => { const k = ramp(0.25, 0.95, t), sag = ramp(0.9, 1.9, t); return { spine_01: [-0.16 * k, 0, 0], spine_02: [-0.2 * k + 0.05 * sag, 0, 0], spine_03: [-0.2 * k + 0.08 * sag, 0, 0], neck_01: [0.12 * sag, 0, 0], Head: [0.26 * sag, 0.1 * sag, 0], upperarm_r: [-0.75 * k + 0.12 * sag, 0, -0.12 * k], lowerarm_r: [-0.35 * k, 0, 0], hand_r: [-0.7 * ramp(0.25, 0.6, t) + 0.82 * ramp(0.6, 1.05, t), 0, 0] }; } },
  clothLooks: [WOOL],
  cloth: [
    { bone: 'spine_03', look: 0, len: 1.35, rows: 10, flare: 1.6, stiff: 0.05, wind: 0.8, drop: [0, -1, -0.1], hem: (u) => 0.95 + 0.05 * Math.abs(Math.sin(u * 7 + 0.6)), top: [[-0.262, 1.47, -0.09], [-0.205, 1.49, -0.15], [-0.125, 1.5, -0.185], [-0.042, 1.505, -0.2], [0.042, 1.505, -0.2], [0.125, 1.5, -0.185], [0.205, 1.49, -0.15], [0.262, 1.47, -0.09]] },
    { bone: 'pelvis', look: 0, len: 0.6, rows: 6, flare: 1.15, stiff: 0.25, wind: 0.5, drop: [0, -1, 0.06], top: [[-0.07, 0.95, 0.112], [-0.024, 0.945, 0.124], [0.024, 0.945, 0.124], [0.07, 0.95, 0.112]] },
  ],
};
/** 귀환 자세 (home.ts): 봉화대를 짚고 서서 왼손을 들어 눈을 부르고, 회오리가 몸을 감싸면 고개를 숙여 눈을 감는다 */
export const boreaHome: Act = cue({ keys: [[0, 'idle', 0], [7, 'idle', 2.4]], whole: true, two: 0, point: () => UPR, heat: (t) => 1 + 1.8 * ramp(0.3, 1.2, t),
  bend: (t) => { const call = hump(0.2, 1.0, 2.2, 3.1, t), wrap = ramp(2.4, 3.4, t); return { spine_02: [-0.08 * call + 0.06 * wrap, 0, 0], spine_03: [-0.1 * call + 0.08 * wrap, 0, 0], Head: [-0.2 * call + 0.3 * wrap, 0, 0], upperarm_l: [-1.2 * call - 0.55 * wrap, 0, 0.7 * call], lowerarm_l: [-0.7 * call - 1.6 * wrap, 0, -0.9 * wrap], hand_l: [-0.5 * call, 0, 0], upperarm_r: [-0.3 * ramp(0.1, 0.8, t), 0, -0.15 * call], lowerarm_r: [-0.5 * ramp(0.1, 0.8, t), 0, 0] }; } } as Act, { storm: (t) => ramp(0.4, 1.6, t), wide: 0.62, breath: [0.5, 2.6] });
