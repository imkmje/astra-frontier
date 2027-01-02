/** 세실리아: 거울 기사. 얼굴 대신 거울이 있는 흰 도자기 갑주, 베일과 가는 후광, 얼음처럼 맑은 날개깃, 키 큰 거울 방패 */
import * as THREE from 'three';
import { ball, blade, ring, soft, spike, sweep, turn } from './bits';
import { ramp, type Forge } from './forge';
import { Kit, gripOf, PI } from './kit';
import type { Mats } from './velo';
import type { Moves } from './actor';

export function cecilia(f: Forge, m: Mats): void {
  const white = m({ color: 0xf0ede6, kind: 'steel', metal: 0.1, rough: 0.22, freq: 30, bump: 0.4, coat: 1 }), /* 테는 푸른 은빛 (금테인 엑스마키나와 구분) */ gold = m({ color: 0xa9bcd6, kind: 'steel', metal: 1, rough: 0.2, freq: 80, bump: 0.6 }), mirror = m({ color: 0xdfe5ee, kind: 'steel', metal: 1, rough: 0.05, freq: 20, bump: 0.12 }), dark = m({ color: 0x2b241f, kind: 'cloth', metal: 0.6, rough: 0.5, freq: 140 });
  const halo = m({ color: 0x9fc4ff, kind: 'glow', glow: 2.8 }), gem = m({ color: 0x86b4f6, kind: 'stone', rough: 0.05, metal: 0.2, freq: 18, bump: 0.5, coat: 1, crack: { freq: 6, w: 0.03, color: 0x8fb8ff, glow: 1.5, spread: 0.6, dark: 0.92 } });
  const T = { w: 0.009, h: 0.005, mat: gold }, P = { mat: white, trim: T }; f.suit(dark, dark); const K = new Kit(f), g = f.fig;
  K.chest({ ...P, pec: 0.032, ridge: 0.012, th: 0.024, out: [[0, 0.5], [0.04, 0.56], [0.1, 0.6], [0.14, 0.57], [0.165, 0.47], [0.22, 0.37], [0.21, 0.28], [0.1, 0.22], [0, 0.17]], grooves: [{ line: [[0.03, 0.27], [0.12, 0.3], [0.19, 0.35]], w: 0.003, d: 0.006, mat: gold, both: true }] });
  // 가슴의 둥근 거울
  const b = K.at('spine_03', [0, 0.0, 0.198]); f.part(turn([[0.052, 0], [0.074, 0.006], [0.074, 0.02], [0.056, 0.026], [0.05, 0.014]], 36).rotateX(PI / 2), gold, 'spine_03', b); f.part(turn([[0, 0.02], [0.03, 0.017], [0.052, 0.008]], 30).rotateX(PI / 2), mirror, 'spine_03', b); f.part(ring(0.036, 0.003, 36), halo, 'spine_03', [b[0], b[1], b[2] + 0.018]); for (let i = 0; i < 8; i++) f.part(ball(0.006), gold, 'spine_03', [b[0] + Math.sin(i * PI / 4) * 0.066, b[1] + Math.cos(i * PI / 4) * 0.066, b[2] + 0.024]);
  K.lames(4, { ...P, trim: { ...T, w: 0.006 }, step: 0.042, h: 0.058, w: 0.17 }); K.spine(P); K.belt({ mat: gold, l: 0.04, h: 0.035 }); K.gorget(3, white, gold, 0.086, 0.05);
  // 거울 얼굴과 이마띠, 후광
  const H = g.at('Head'); K.egg({ mat: mirror, grow: 0.006, tall: 1.06, cell: 0.013 }); f.part(ring(0.118, 0.008, 44).rotateX(PI / 2 - 0.16).scale(0.93, 1, 1.12), gold, 'Head', [0, H.y + 0.172, H.z + 0.004]); f.part(ball(0.013, 0.018, 0.01, 12), halo, 'Head', [0, H.y + 0.152, H.z + 0.136]); f.part(ring(0.215, 0.0065, 72), halo, 'Head', [0, H.y + 0.2, -0.175]);
  const vs = m({ color: 0xe9e6e0, kind: 'cloth', rough: 0.75, freq: 380, bump: 0.7 }), vx = f.shell([0, H.y - 0.09, H.z - 0.008], [0, H.y + 0.27, H.z - 0.008], 'Head', (t, l) => { const u = l / 0.36, c = Math.cos(t); return (0.125 + 0.03 * Math.max(0, -c) + 0.052 * (1 - u) ** 1.6) * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, u - 0.55) / 0.47, 2.2)), 0.5) + 0.0085 * Math.sin(t * 13) * (1 - u) * ramp(0.7, 1.5, Math.abs(t)); }, 0.115), Q = PI * 0.115;
  f.plate({ on: vx, mat: vs, th: 0.006, gap: 0.006, cell: 0.016, crease: 1, trim: { w: 0.005, h: 0.002, mat: gold }, out: [[-Q, 0], [-0.13, 0], [-0.105, 0.12], [-0.1, 0.24], [-0.06, 0.29], [0, 0.302], [0.06, 0.29], [0.1, 0.24], [0.105, 0.12], [0.13, 0], [Q, 0], [Q, 0.352], [-Q, 0.352]] }); f.crown(vx, vs, 'Head', 0.32, 0.0122);
  const k = f.mark();
  // 날개: 어깻죽지에서 바깥으로 굽어 오르는 은빛 뼈대에, 길이가 제각각인 푸른 유리 깃 일곱을 뿌리를 띄워 꽂는다.
  // 뿌리가 한 점에 모이고 길이가 고르면 멀리서 우산살로 보인다
  const bow = new THREE.CatmullRomCurve3([[0.09, 1.33, -0.17], [0.16, 1.46, -0.235], [0.27, 1.55, -0.29], [0.38, 1.575, -0.33]].map((p) => new THREE.Vector3(...(p as [number, number, number]))));
  f.part(sweep(bow.getPoints(8).map((p) => p.toArray() as [number, number, number]), [[0.022, 0.026], [0.026, 0.03], [0.018, 0.022], [0.004, 0.005]], { seg: 20 }), gold, 'spine_03');
  const quill = (u: number, deg: number, L: number, W: number, metal = false) => {
    const a = deg * PI / 180, d = new THREE.Vector3(Math.cos(a), Math.sin(a), -0.42).normalize(), Y = new THREE.Vector3(0.35, 0, 1), at = bow.getPoint(u); Y.addScaledVector(d, -Y.dot(d)).normalize();
    const X = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(Y, d), Y, d).setPosition(at), put = (q: THREE.BufferGeometry, mat: THREE.Material) => f.part(q.applyMatrix4(X), mat, 'spine_03');
    if (metal) { put(blade([[-0.01, 0.012, 0.01], [L * 0.3, 0.017, 0.01], [L, 0.001, 0.001]], 0.3), gold); return; }
    put(blade([[0.02, W * 0.35, 0.01], [L * 0.3, W * 0.86, 0.013], [L * 0.52, W, 0.011], [L * 0.8, W * 0.52, 0.008], [L, 0.001, 0.001]], 0.25), gem);
    put(blade([[-0.02, 0.018, 0.018], [L * 0.12, W * 0.62, 0.019], [L * 0.24, W * 0.5, 0.017], [L * 0.44, 0.002, 0.006]], 0.3), gold); put(blade([[L * 0.38, 0.003, 0.013], [L * 0.55, 0.0055, 0.0125], [L * 0.9, 0.001, 0.006]], 0.3), halo);
  };
  for (const [u, deg, L, W] of [[1, 62, 0.5, 0.05], [0.86, 38, 0.62, 0.062], [0.68, 17, 0.5, 0.06], [0.52, 1, 0.6, 0.06], [0.34, -20, 0.42, 0.054], [0.18, -39, 0.5, 0.05], [0.04, -60, 0.32, 0.042]]) quill(u, deg, L, W);
  for (const [u, deg, L] of [[0.95, 51, 0.36], [0.6, 9, 0.34], [0.26, -30, 0.28]]) quill(u, deg, L, 0, true);
  K.shoulder(4, { ...P, size: 1.2, puff: 0.06, step: 0.05 }); K.upperArm({ ...P, trim: { ...T, w: 0.006 } }); K.elbow({ mat: gold, r: 0.05 }); K.forearm({ ...P, flare: 0.034 }); K.hand({ mat: white, knuckle: gold, k: 0.92 });
  K.tasset({ ...P, at: [0.02, -0.08, -0.18], n: 3, len: 0.3, w: 0.058 }); K.cuisse(P); K.knee({ ...P, mat: gold, r: 0.054 }); K.greave({ ...P, flare: 0.02, grooves: [{ line: [[0.03, 0.1], [0.03, 0.34]], w: 0.003, d: 0.006, mat: gold, both: true }] }); K.boot({ mat: white, second: gold, sole: gold, k: 0.96 }); f.mirror(k);
  // 왼팔의 거울 방패: 뾰족한 아치
  const w = g.at('hand_l'), sh = (o: number, d: number): THREE.BufferGeometry => { const p = new THREE.Shape(); p.moveTo(0, 0.62 - o); p.bezierCurveTo(0.17 - o * 0.6, 0.5 - o, 0.25 - o, 0.33, 0.25 - o, 0.12); p.lineTo(0.22 - o, -0.3); p.bezierCurveTo(0.17 - o, -0.46 + o, 0.08, -0.54 + o, 0, -0.62 + o); p.bezierCurveTo(-0.08, -0.54 + o, -0.17 + o, -0.46 + o, -0.22 + o, -0.3); p.lineTo(-0.25 + o, 0.12); p.bezierCurveTo(-0.25 + o, 0.33, -0.17 + o * 0.6, 0.5 - o, 0, 0.62 - o); return new THREE.ExtrudeGeometry(p, { depth: d, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 14 }); };
  // 팔을 옆으로 편 처음 자세에서 방패는 팔뚝 뒤(손등 쪽)에 붙는다. 서 있을 때 얼굴과 몸을 다 가리지 않게 아래로 내리고 비스듬히 돌려 단다
  const SHIELD = [-0.2, 0.22];
  const SM = new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)).setPosition(w.x - 0.1, w.y + 0.048, w.z + 0.01).multiply(new THREE.Matrix4().makeRotationZ(SHIELD[1]).setPosition(0, SHIELD[0], 0)), up = (z: number) => SM.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, z));
  f.part(sh(0, 0.018), gold, 'lowerarm_l', up(0)); f.part(sh(0.03, 0.02), white, 'lowerarm_l', up(0.006)); f.part(sh(0.062, 0.02), mirror, 'lowerarm_l', up(0.014)); f.part(sweep([[0, 0.56, 0.05], [0, 0.1, 0.058], [0, -0.55, 0.05]], [[0.007, 0.006], [0.007, 0.006]], { seg: 6 }), gold, 'lowerarm_l', SM); f.part(ring(0.07, 0.008, 36), gold, 'lowerarm_l', up(0.05)); f.part(ball(0.03, 0.03, 0.014), halo, 'lowerarm_l', up(0.05));
  // 방패를 팔뚝에 묶는 띠 둘과 받침
  for (const d of [0.05, 0.2]) f.part(ring(0.05, 0.011, 20).rotateY(PI / 2).scale(1, 1.15, 1), dark, 'lowerarm_l', [w.x - d, w.y + 0.004, w.z + 0.004]); f.part(ball(0.11, 0.02, 0.075, 14), gold, 'lowerarm_l', [w.x - 0.125, w.y + 0.044, w.z + 0.006]);
  // 오른손의 곧은 검
  const h = gripOf(f); f.part(turn([[0.013, -0.1], [0.016, 0], [0.013, 0.09]], 12).rotateX(PI / 2), dark, 'hand_r', h); f.part(ball(0.024), gold, 'hand_r', [h[0], h[1], h[2] - 0.12]); f.part(sweep([[0.13, 0, 0.16], [0.06, 0, 0.115], [0, 0, 0.105], [-0.06, 0, 0.115], [-0.13, 0, 0.16]], [[0.008, 0.01], [0.014, 0.016], [0.02, 0.02], [0.014, 0.016], [0.008, 0.01]], { seg: 16, up: [0, 1, 0] }), gold, 'hand_r', h); f.part(blade([[0.11, 0.034, 0.012], [0.5, 0.03, 0.01], [0.86, 0.024, 0.008], [1, 0.001, 0.001]], 0.3), mirror, 'hand_r', h); f.part(sweep([[0, 0.012, 0.14], [0, 0.011, 0.5], [0, 0.007, 0.88]], [[0.005, 0.003], [0.004, 0.003], [0.001, 0.001]], { seg: 8 }), halo, 'hand_r', h); void soft; void spike;
}
const G: [number, number, number] = [-0.826, 1.418, -0.058];
type P3 = [number, number, number];
const hump = (a: number, b: number, c: number, d: number, t: number) => ramp(a, b, t) * ramp(d, c, t);
/** 무릎을 굽혀 낮춘다 */
const squat = (a: number): Record<string, P3> => ({ thigh_l: [-a, 0, 0], thigh_r: [-a, 0, 0], calf_l: [2 * a, 0, 0], calf_r: [2 * a, 0, 0], foot_l: [-a, 0, 0], foot_r: [-a, 0, 0] });
export const ceciliaMoves: Moves = {
  idle: 'shieldIdle', calm: 'shieldIdle', run: 'jog', stride: 2.7, lean: 0.06, point: { idle: [0.85, 0.75, -0.5], run: [0.8, 0.5, -0.45] }, poise: 0.7,
  blade: [{ bone: 'hand_r', a: [G[0], G[1], G[2] + 0.35], b: [G[0], G[1], G[2] + 0.98], color: 0xbcd8ff }],
  attacks: [
    { keys: [[0, 'slashA', 0], [0.16, 'slashA', 0.2], [0.28, 'slashA', 0.36], [0.4, 'slashA', 0.43], [0.8, 'slashAr', 0.9]], hit: 0.19, trail: [[0.08, 0.32]] },
    { keys: [[0, 'slashB', 0], [0.15, 'slashB', 0.18], [0.26, 'slashB', 0.32], [0.4, 'slashB', 0.5], [0.8, 'slashBr', 0.9]], hit: 0.2, trail: [[0.07, 0.3]] },
  ],
  casts: {
    // 빛 모으기: 방패를 가슴 앞으로 당겨 빛을 모으자마자 온몸을 실어 앞으로 내지른다(거울에서 빛줄기가 나간다). 반동으로 밀렸다가 방패를 거둔다
    cc_flare: { keys: [[0, 'jab', 0.08], [0.1, 'jab', 0.2], [0.2, 'jab', 0.3], [0.5, 'jab', 0.36], [0.7, 'jab', 0.62], [1, 'shieldIdle', 0]], heat: (t) => 1.6 + 1.6 * hump(0, 0.12, 0.4, 0.8, t),
      bend: (t) => { const coil = hump(0, 0.08, 0.1, 0.18, t), out = hump(0.1, 0.2, 0.5, 0.8, t); return { spine_01: [0.1 * out, 0, 0], spine_02: [-0.06 * coil + 0.1 * out, 0.2 * coil - 0.3 * out, 0], spine_03: [0, 0.14 * coil - 0.2 * out, 0], neck_01: [-0.12 * out, 0.4 * out, 0], upperarm_r: [0.5 * out, 0, 0.3 * out] }; },
      sway: (t) => ({ fwd: -0.05 * hump(0, 0.08, 0.1, 0.16, t) + 0.16 * hump(0.1, 0.2, 0.3, 0.5, t) - 0.07 * hump(0.24, 0.34, 0.5, 0.85, t), pitch: 0.07 * hump(0.1, 0.2, 0.4, 0.7, t), up: -0.02 * hump(0.1, 0.2, 0.5, 0.8, t) }) },
    // 눈부심: 방패를 몸에 바짝 끌어안고 웅크렸다가(예비) 0.3초에 가슴을 펴며 방패와 칼을 양옆으로 활짝 젖혀 빛을 터뜨린다. 젖힌 채 잠깐 멈췄다 거둔다
    cc_glare: { whole: true, keys: [[0, 'shieldHit', 0.05], [0.2, 'shieldHit', 0.25], [0.32, 'spellIdle', 0.2], [0.7, 'spellIdle', 0.6], [1.1, 'shieldIdle', 0]], trail: [[0.24, 0.4]], heat: (t) => 1.4 + 2 * hump(0.15, 0.3, 0.6, 1, t),
      bend: (t) => { const coil = hump(0, 0.18, 0.22, 0.3, t), open = hump(0.22, 0.33, 0.68, 1.02, t); return { ...squat(0.3 * coil + 0.08 * open), spine_02: [0.2 * coil - 0.14 * open, 0.3 * coil, 0], spine_03: [0.14 * coil - 0.16 * open, 0.2 * coil, 0], neck_01: [0.2 * coil - 0.25 * open, 0, 0], upperarm_l: [0.3 * open, -0.7 * open, -0.5 * open], upperarm_r: [0.2 * open, 0.5 * open, 0.75 * open] }; },
      sway: (t) => ({ up: -0.05 * hump(0, 0.18, 0.22, 0.3, t) + 0.05 * hump(0.24, 0.33, 0.4, 0.7, t), pitch: 0.08 * hump(0, 0.18, 0.22, 0.3, t) - 0.1 * hump(0.24, 0.33, 0.68, 1, t) }) },
    // 거울 닦기: 한쪽 무릎을 낮추며 방패를 몸 앞에 세우고 그 뒤로 고개를 숙여 버틴다. 빛이 돌면 일어선다
    cc_polish: { keys: [[0, 'shieldIdle', 0], [0.3, 'kneel', 0.42], [0.85, 'kneel', 0.5], [1.2, 'shieldIdle', 0.6]], heat: (t) => 1.4 + 1.4 * hump(0.1, 0.4, 0.8, 1.2, t),
      bend: (t) => { const on = hump(0.05, 0.32, 0.85, 1.15, t); return { spine_02: [-0.2 * on, 0, 0], spine_03: [-0.2 * on, 0, 0], neck_01: [0.1 * on, 0, 0], upperarm_l: [-0.7 * on, -0.5 * on, 0], lowerarm_l: [-0.6 * on, 0, 0] }; } },
    // 만화경: 뛰어오르듯 몸을 펴 방패를 하늘로 치켜들고, 빛이 튕겨 나가는 동안 그 자리에서 천천히 돈다
    ult: { whole: true, keys: [[0, 'jumpUp', 0.4], [0.35, 'spellIdle', 0], [1.5, 'spellIdle', 1.1], [2, 'shieldIdle', 0]], point: () => [1, 1.35, 0], heat: () => 3.2,
      bend: (t) => { const on = hump(0.2, 0.45, 1.5, 1.9, t); return { spine_03: [-0.12 * on, 0, 0], neck_01: [-0.25 * on, 0, 0] }; },
      sway: (t) => ({ up: 0.3 * ramp(0, 0.4, t) * ramp(2, 1.5, t), pitch: -0.12 * ramp(0.1, 0.4, t) * ramp(1.9, 1.5, t), yaw: PI * 2 * ramp(0.3, 1.75, t) }) },
  },
  // 쓰러짐: 방패에 기대 버티다 한쪽 무릎이 꺾이고, 칼 든 쪽으로 천천히 기울어 옆으로 눕는다. 방패가 몸 위에 덮인다
  death: { keys: [[0, 'hit', 0.08], [0.18, 'hit', 0.25], [0.55, 'kneel', 0.32], [0.9, 'kneel', 0.52], [2.1, 'kneel', 0.56]],
    bend: (t) => { const jolt = hump(0, 0.08, 0.15, 0.4, t), tip = ramp(0.85, 1.4, t) ** 2, lie = ramp(1.1, 1.5, t), b = hump(1.36, 1.42, 1.46, 1.7, t); return { pelvis: [0, 0, 1.3 * tip - 0.06 * b], spine_02: [-0.12 * jolt + 0.1 * lie, 0, 0.12 * lie], neck_01: [-0.2 * jolt, 0, 0.3 * lie], thigh_l: [0.5 * lie, 0, 0], upperarm_l: [0, 0, -0.3 * lie] }; },
    sway: (t) => ({ up: -0.3 * ramp(0.85, 1.4, t) ** 2 + 0.02 * hump(1.36, 1.42, 1.46, 1.7, t), fwd: -0.08 * ramp(0, 0.25, t) }), heat: (t) => 0.1 + 1.2 * ramp(0.9, 0.2, t) },
  clothLooks: [{ color: 0xe6e2da, kind: 'cloth', rough: 0.72, freq: 360, bump: 0.9 }],
  cloth: [{ bone: 'Head', look: 0, len: 0.62, rows: 8, flare: 1.5, stiff: 0.08, wind: 1, drop: [0, -1, -0.12], top: [[-0.12, 1.6, -0.04], [-0.08, 1.6, -0.105], [-0.028, 1.6, -0.14], [0.028, 1.6, -0.14], [0.08, 1.6, -0.105], [0.12, 1.6, -0.04]] }, { bone: 'pelvis', look: 0, len: 0.8, rows: 8, flare: 1.6, stiff: 0.12, wind: 0.9, drop: [0, -1, -0.1], top: [[-0.14, 0.97, -0.08], [-0.085, 0.975, -0.12], [-0.028, 0.975, -0.14], [0.028, 0.975, -0.14], [0.085, 0.975, -0.12], [0.14, 0.97, -0.08]] }],
};
