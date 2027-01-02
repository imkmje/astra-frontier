/**
 * 영웅마다 다른 귀환. 5초 동안 자세(act)를 잡고 몸(body)이 떠나며, 둘레에 물건(build)이 선다. 규칙(rules.ts recall)은 그대로이고 여기는 그림만이다.
 * 물건은 키를 1로 잡은 자리에 만든다: x 옆 · y 위 · z 바라보는 쪽.
 */
import * as THREE from 'three';
import type { Act } from './actor';
import { hew, SNAP } from './hew';
import { ball, blade, chunk, ring, soft, spike, sweep, turn } from './bits';
import { leafGeo } from './garden';
import { locoHome } from './loco';
import { noxHome } from './nox';
import { kechtHome } from './kecht';
import { januHome, seamOf, shellOf } from './janu';
import { ironcladHome } from './ironclad';
import { foldGrid, miroHome, voidGeo, voidPaper } from './miro';
import { sillaHome } from './silla';
import { seraphHome } from './seraph';
import { odraHome } from './odra';
import { oyeonHome } from './oyeon';
import { araeHome } from './arae';
import { heliaHome } from './helia';
import { selinHome } from './selin';
import { aureaHome } from './aurea';
import { boreaHome } from './borea';
import { ignaHome } from './igna';
import { aegisDome, loganHome } from './logan';
import { morganHome, sentryTurret } from './morgan';
import { archeHome, cradle } from './arche';
import { echoHome, soul } from './echo';
import { crystal, evanHome } from './evan';
import { gritHome, scrapGiant, scrapHeap } from './grit';
import { linneaHome, sanctum } from './linnea';
import { bigMagnet, magnaHome, scrapChunk } from './magna';
import { geyser, marenHome, whirlpool } from './maren';
import { asterHome, repairDrone, shaft, warship } from './aster';
import { chime, double, rienHome } from './rien';
import { kayaHome } from './kaya';
import { MASK_LOOK, maskShape, muyoungHome } from './muyoung';
import { newLive, paint } from './paint';
import { needles, pine } from './pine';
import { sigurHome } from './sigur';
import { bulkhead, martaHome } from './marta';
import { volkovaHome } from './volkova';
import { phaseGate, veilHome } from './veil';
import { viatorHome } from './viator';
import { nadirHome } from './nadir';
import { velkenHome } from './velken';
import { hagenHome } from './hagen';
import { ivarHome } from './ivar';
import { meridiaHome } from './meridia';
import { nubiHome } from './nubi';
import { raelHome } from './rael';
import { rikoHome } from './riko';
import { dohaHome } from './doha';
import { vesperHome } from './vesper';
import { Cord, HOME_UP, hookGeo, TARAE_ID, taraeHome } from './tarae';
import { calixHome, steleParts } from './calix';
import { mosHome, postGeo } from './mos';
import { tamarHome } from './tamar';
import { irmaHome, standRod } from './irma';
import { letheHome } from './lethe';
import { rahunHome } from './rahun';
import { dorHome, radishGeo } from './dor';
import { standingHusk } from './husk';
import { vesHome } from './vespa';

type P3 = [number, number, number];
export const HOME_SEC = 5; const TAIL = 0.9;
/** 몸의 움직임 (키를 1로): 위로 · 앞으로 · 제자리 돌기 · 앞으로 숙임 · 크기 · 녹아 없어짐 0~1 · 번쩍임 · 서리 0~1 */
export interface HomeBody { up?: number; fwd?: number; spin?: number; tip?: number; size?: number; melt?: number; flash?: number; frost?: number }
type Puff = (kind: 'smoke' | 'fire' | 'spark', at: P3, k: number) => void;
interface Beat { /** 이번 그림에서 이 때를 지났나 */ hit: (at: number) => boolean; /** 1초에 n 번 */ tick: (n: number) => boolean; puff: Puff }
interface Home { /** 화면에서 잘 보이게 돌아설 쪽 (1.57 화면 안쪽, -1.57 화면 앞쪽) */ turn?: number; act: Act; body: (t: number) => HomeBody; build: (g: THREE.Group) => (t: number, b: Beat) => void }

const PI = Math.PI, S = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, fr = (x: number) => x - Math.floor(x), rnd = (i: number) => fr(Math.sin(i * 127.1 + 3.7) * 43758.55);
/** 자세 하나를 끝까지 붙든다 */
const hold = (keys: Act['keys'], o: Partial<Act> = {}): Act => ({ keys: [...keys, [7, keys[keys.length - 1][1], keys[keys.length - 1][2] + 0.001]], whole: true, ...o });
/** 되풀이하는 자세로 이어 간다 */
const loop = (keys: Act['keys'], clip: string, rate = 1, o: Partial<Act> = {}): Act => { const at = keys.length ? keys[keys.length - 1][0] + 0.3 : 0; return { keys: [...keys, [at, clip, 0], [7, clip, (7 - at) * rate]], whole: true, ...o }; };

/** 더해지는 빛. 밝은 땅 위에서 하얗게 날아가지 않게 빛깔을 진하게 잡는다 */
const light = (c: number, op = 0.8, k = 1.4): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).offsetHSL(0, 0.1, -0.1).multiplyScalar(k * 0.5), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const veil = (c: number, op: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide });
const solid = (c: number, rough = 0.8, metal = 0, o: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, ...o });
const mesh = (to: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, at: P3 = [0, 0, 0], rot: P3 = [0, 0, 0]): THREE.Mesh => { const o = new THREE.Mesh(geo, m); o.position.set(...at); o.rotation.set(...rot); o.castShadow = !m.transparent; o.frustumCulled = false; to.add(o); return o; };
const kid = (to: THREE.Object3D, at: P3 = [0, 0, 0]): THREE.Group => { const g = new THREE.Group(); g.position.set(...at); to.add(g); return g; };
const size = (o: THREE.Object3D, x: number, y = x, z = x): void => { o.scale.set(Math.max(1e-4, x), Math.max(1e-4, y), Math.max(1e-4, z)); o.visible = Math.max(x, y, z) > 2e-3; };
const flat = (r: number, r0 = 0, n = 48): THREE.BufferGeometry => (r0 ? new THREE.RingGeometry(r0, r, n) : new THREE.CircleGeometry(r, n)).rotateX(-PI / 2);
/** 가장자리로 갈수록 옅어지는 둥근 빛이나 그늘 (glow·shade 재질과 짝) */
const pond = (r: number, hard = 0): THREE.BufferGeometry => { const g = new THREE.RingGeometry(0.001, r, 48, 8).rotateX(-PI / 2), P = g.attributes.position, c = new Float32Array(P.count * 4).fill(1); for (let i = 0; i < P.count; i++) c[i * 4 + 3] = 1 - S(hard, 1, Math.hypot(P.getX(i), P.getZ(i)) / r); g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g; };
const fading = (m: THREE.MeshBasicMaterial): THREE.MeshBasicMaterial => { m.vertexColors = true; return m; };
/** 위로 갈수록 옅어지는 빛기둥: 세 겹으로 겹쳐 가운데가 밝고 가장자리가 부드럽다 */
const BEAM_N = 24;
const beam = (r0: number, r1: number, h: number): THREE.BufferGeometry => { const pos: number[] = [], col: number[] = [], ix: number[] = []; /* 겹을 촘촘히 스물넷 겹쳐야 겹 사이 띠가 안 보인다. 바깥 겹일수록 옅게 해 가장자리를 흐린다 */ for (let s = 0; s < BEAM_N; s++) { const q = 1 - 0.9 * s / (BEAM_N - 1), w = Math.min(1, (s + 1) / 6) * 6.6 / BEAM_N, g = new THREE.CylinderGeometry(r1 * q, r0 * q, h, 32, 6, true).translate(0, h / 2, 0), P = g.attributes.position, n = pos.length / 3; for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); col.push(1, 1, 1, Math.max(0, 1 - P.getY(i) / h) ** 1.4 * 0.2 * w /* 반올림으로 음수가 되면 화면이 까맣게 깨진다 */); } for (const k of Array.from(g.index!.array)) ix.push(k + n); g.dispose(); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); o.setIndex(ix); return o; };
const beamMat = (c: number, op = 0.7, k = 1.4): THREE.MeshBasicMaterial => fading(light(c, op, k * 1.3));
/** 뭉친 눈: 둥글지만 울퉁불퉁하다 */
const drift = (r: number, s: number): THREE.BufferGeometry => { const g = new THREE.SphereGeometry(1, 22, 16), P = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const k = r * (1 + 0.16 * Math.sin(v.x * 3.3 + s) * Math.sin(v.y * 3.9 + s * 2) + 0.12 * Math.sin(v.z * 5.1 + s * 3) * Math.sin(v.x * 4.7 + s) + 0.05 * Math.sin(v.x * 12 + s) * Math.sin(v.y * 13) * Math.sin(v.z * 11 + s)); P.setXYZ(i, v.x * k * 1.15, v.y * k * 0.85, v.z * k); } g.computeVertexNormals(); return g; };
/** 땅에 갈라진 줄: 가운데에서 바깥으로 꺾이며 가늘어진다 */
function cracks(n: number, r: number, seed: number, w = 0.05): THREE.BufferGeometry {
  const pos: number[] = []; for (let i = 0; i < n; i++) { let a = i / n * PI * 2 + rnd(i + seed) * 0.5, x = 0, z = 0; const L = r * (0.65 + 0.35 * rnd(i * 3 + seed)); for (let j = 0; j < 7; j++) { const d = L / 7, b = a + (rnd(i * 11 + j + seed) - 0.5) * 1.3, X = x + Math.cos(b) * d, Z = z + Math.sin(b) * d, p = w * (1 - j / 7), q = w * (1 - (j + 1) / 7), nx = -Math.sin(b), nz = Math.cos(b); pos.push(x + nx * p, 0, z + nz * p, X + nx * q, 0, Z + nz * q, x - nx * p, 0, z - nz * p, x - nx * p, 0, z - nz * p, X + nx * q, 0, Z + nz * q, X - nx * q, 0, Z - nz * q); x = X; z = Z; a = a * 0.7 + b * 0.3; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}
/** 실라의 고치: 얇은 껍질과 그 위에 엇갈려 감긴 실. 세모를 아래에서 위로 늘어놓아, 그리는 범위만 바꾸면 감기고 풀린다 */
function cocoon(): { shell: THREE.BufferGeometry; wool: THREE.BufferGeometry } {
  const R = (y: number): number => 0.355 * Math.pow(Math.max(0, Math.sin(PI * Math.pow(Math.min(1, Math.max(0, (y + 0.05) / 1.17)), 0.78))), 0.47), at = (y: number, a: number, o = 0): P3 => { const r = R(y) + o; return [Math.sin(a) * r, y, Math.cos(a) * r * 1.13]; };
  const sorted = (g: THREE.BufferGeometry, mess: number): THREE.BufferGeometry => { g.computeVertexNormals(); const q = g.index ? g.toNonIndexed() : g, P = q.attributes.position.array, N = q.attributes.normal.array, n = P.length / 9, key = Float32Array.from({ length: n }, (_, i) => P[i * 9 + 1] + P[i * 9 + 4] + P[i * 9 + 7] + mess * rnd(i)), ord = Array.from({ length: n }, (_, i) => i).sort((a, b) => key[a] - key[b]), p = new Float32Array(n * 9), m = new Float32Array(n * 9); ord.forEach((s, i) => { for (let c = 0; c < 9; c++) { p[i * 9 + c] = P[s * 9 + c]; m[i * 9 + c] = N[s * 9 + c]; } }); const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.BufferAttribute(m, 3)); return o; };
  const pos: number[] = [], ix: number[] = [], H = 44, W = 40; for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) { const y = 1.12 * j / H - 0.002; pos.push(...at(y, i / W * PI * 2, 0.006 * Math.sin(y * 70 + 3 * Math.sin(i / W * PI * 2)))); if (i < W && j < H) { const a = j * (W + 1) + i; ix.push(a, a + 1, a + W + 1, a + 1, a + W + 2, a + W + 1); } } const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); s.setIndex(ix);
  const vp: number[] = [], vi: number[] = [], turns = 9; for (let n = 0; n < 7; n++) { const e = n % 2 ? -1 : 1, N = 260, w = 0.0045 + 0.003 * rnd(n), base = vp.length / 3; for (let i = 0; i <= N; i++) { const u = i / N, a = e * u * turns * PI * 2 + n * 2.1, y = Math.min(1.115, Math.max(0.004, 1.11 * u + 0.045 * Math.sin(a + n) * Math.sin(u * PI))); vp.push(...at(y - w, a, 0.006), ...at(y, a, 0.006 + w * 1.6), ...at(y + w, a, 0.006)); if (i < N) for (const c of [0, 1]) { const q = base + i * 3 + c; vi.push(q, q + 3, q + 1, q + 1, q + 3, q + 4); if (e < 0) { const l = vi.length; [vi[l - 5], vi[l - 4], vi[l - 2], vi[l - 1]] = [vi[l - 4], vi[l - 5], vi[l - 1], vi[l - 2]]; } } } }
  const k = new THREE.BufferGeometry(); k.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3)); k.setIndex(vi); return { shell: sorted(s, 0.16), wool: sorted(k, 0.02) };
}
/** 솟는 흙판 한 장: 층층이 어긋난 각진 바위. 밑이 y=0 */
function petalGeo(w: number, h: number, seed: number): THREE.BufferGeometry { const g = new THREE.CylinderGeometry(w * 0.3, w, h, 7, 6).scale(1, 1, 0.34).translate(0, h / 2, 0).toNonIndexed(), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = Math.round(y / h * 6) * 3.7 + Math.round(Math.atan2(z * 3, x) * 1.2) * 5.3 + seed * 9.1, u = y > 0.001 ? 1 : 0; P.setXYZ(i, x * (0.86 + 0.34 * rnd(k)), y + u * h * 0.09 * (rnd(k + 2) - 0.5), z * (0.7 + 0.8 * rnd(k + 5))); } g.computeVertexNormals(); return g; }
const bellAt = (c: number, w: number, t: number): number => Math.exp(-(((t - c) / w) ** 2));
const Y = 0.012;

export const HOMES: Record<string, Home> = {
  /* 벨로: 칼을 땅에 꽂고 무릎을 꿇으면 등 뒤로 햇무리가 떠올라 몸을 삼킨다 */
  vlo_knight: {
    turn: -1.3,
    act: hold([[0, 'chop', 0.62], [0.3 - SNAP, 'chop', 0.97], [0.3, 'chop', 0], [0.5, 'chop', 0.15], [1, 'kneel', 0.7], [1.6, 'kneel', 0.9]], { two: 1, point: (t) => [S(0.15, 0.5, t), -1.3, 0] }),
    body: (t) => ({ flash: 2.2 * S(3.6, 4.8, t), melt: S(4.25, 4.95, t) }),
    build: (g) => {
      const sun = kid(g, [0, 0.62, -0.32]); sun.rotation.x = -0.35; const a = mesh(sun, ring(0.62, 0.018, 64), light(0xffb347, 0.95, 2)), b = mesh(sun, ring(0.5, 0.008, 64), light(0xffe0a0, 0.8, 1.6)), disc = mesh(sun, pond(0.62).rotateX(PI / 2), fading(light(0xff8a2a, 0.4))), rays = kid(sun);
      for (let i = 0; i < 24; i++) { const L = i % 2 ? 0.16 : 0.3, A = i / 24 * PI * 2; mesh(rays, new THREE.ConeGeometry(0.018, L, 4).translate(0, 0.66 + L / 2, 0), light(0xffc060, 0.85, 1.8), [0, 0, 0], [0, 0, A]); }
      const pool = mesh(g, pond(0.75), fading(light(0xff9a30, 0.3)), [0, Y, 0]), col = mesh(g, beam(0.5, 0.7, 4), beamMat(0xffb050, 0.7));
      return (t, B) => { const up = S(0.6, 1.8, t), end = S(4.5, 5.5, t); size(sun, up * (1 + 0.5 * S(4, 5, t)) * (1 - end)); rays.rotation.z = t * 0.5; b.rotation.z = -t; a.scale.setScalar(1 + 0.02 * Math.sin(t * 6)); disc.scale.setScalar(1 + S(3.6, 4.8, t) * 0.4); size(pool, up * (1 - end)); size(col, S(3.7, 4.6, t) * (1 - S(4.9, 5.6, t)), 1); if (B.hit(0.5)) for (let i = 0; i < 4; i++) B.puff('spark', [0, 0.05, 0.35], 0.5); if (t < 4.8 && B.tick(5)) B.puff('spark', [rnd(t) - 0.5, 0.1, rnd(t + 1) - 0.5], 0.3); };
    },
  },
  /* 포르낙스: 망치로 땅을 세 번 두드리면 달군 구덩이에서 불이 솟는다 */
  fnx_hero: {
    act: hold([0.55, 1.7, 2.85, 4.05].flatMap((d): Act['keys'] => hew(d - 0.55, d - 0.16, d, d + 0.3, 0.12)), { two: 1, point: (t) => { const d = [0.55, 1.7, 2.85, 4.05].find((x) => t < x + 0.45) ?? 4.05, u = 1.5 - 2.3 * S(d - 0.12, d + 0.03, t); return [0.9 * S(0, 0.3, t), t < d + 0.3 || d > 4 ? u : u + 2.3 * S(d + 0.3, d + 0.45, t), 0]; } }),
    body: (t) => ({ up: -1.15 * S(4.15, 4.95, t), flash: 1.6 * S(4.05, 4.7, t) }),
    build: (g) => {
      const pit = mesh(g, pond(0.62), fading(light(0xff6a1a, 0.75, 1.6)), [0, Y, 0]), hot = mesh(g, pond(0.36), fading(light(0xffd080, 0.8, 1.8)), [0, Y * 1.6, 0]), cr = mesh(g, cracks(11, 1.15, 5, 0.035), light(0xff7a20, 0.95, 2), [0, Y * 2, 0]), rim = kid(g), col = mesh(g, beam(0.42, 0.62, 2.6), beamMat(0xff7a22, 0.75, 1.6)), stone = solid(0x3b2a22, 0.9, 0, { emissive: 0xff4a10, emissiveIntensity: 0.25 });
      for (let i = 0; i < 13; i++) { const a = i / 13 * PI * 2; mesh(rim, chunk(0.07 + 0.045 * rnd(i), i), stone, [Math.cos(a) * 0.63, 0.02, Math.sin(a) * 0.63], [rnd(i) * 3, a, 0]); }
      return (t, B) => { const n = S(0.5, 0.65, t) * 0.4 + S(1.65, 1.8, t) * 0.25 + S(2.8, 2.95, t) * 0.2 + S(4, 4.1, t) * 0.15, out = 1 - S(5, 5.7, t); size(pit, n * out); size(hot, n * out); size(cr, n * out); size(rim, n * out); size(col, S(4, 4.25, t) * (1 - S(4.9, 5.4, t)), S(4, 4.3, t)); for (const at of [0.55, 1.7, 2.85, 4.05]) if (B.hit(at)) { for (let i = 0; i < 7; i++) B.puff('spark', [0, 0.1, 0.3], 0.6); B.puff('smoke', [0, 0.05, 0.3], 0.5); } if (t > 4 && t < 5 && B.tick(26)) B.puff('fire', [(rnd(t * 9) - 0.5) * 0.7, 0.1, (rnd(t * 7) - 0.5) * 0.7], 1.1); };
    },
  },
  /* 레녹스: 몸을 낮췄다가 추진기를 켜고 하늘로 솟구친다 */
  lnx_suit: {
    act: hold([[0, 'idle', 0], [0.5, 'kneel', 0.5], [3.5, 'kneel', 0.62], [3.75, 'jumpUp', 0.5], [4.1, 'jumpAir', 0.2]]),
    body: (t) => ({ up: 9 * Math.max(0, (t - 3.7) / 1.3) ** 2.2 + (t > 1.6 && t < 3.7 ? Math.sin(t * 60) * 0.004 : 0), tip: 0.12 * S(4, 4.6, t) }),
    build: (g) => {
      const jets = kid(g), cone = turn([[0.055, 0], [0.075, -0.12], [0.04, -0.4], [0, -0.75]], 14), f = [-0.11, 0.11].map((x) => mesh(jets, cone, light(0x7fd8ff, 0.9, 2.2), [x, 0.05, 0])), wash = [0, 1, 2].map(() => mesh(g, flat(0.5, 0.44), light(0x8fdcff, 0.5), [0, Y, 0])), pad = mesh(g, pond(0.4), fading(light(0x5fc8ff, 0.5)), [0, Y, 0]);
      return (t, B) => { const on = S(1, 1.4, t) * 0.25 + S(2.9, 3.7, t) * 0.75, up = 9 * Math.max(0, (Math.min(5, t) - 3.7) / 1.3) ** 2.2; jets.position.y = up; f.forEach((q, i) => size(q, on * (1 + 0.15 * Math.sin(t * 70 + i)), t < 3.7 ? on * 0.16 : 1.5 + 0.2 * Math.sin(t * 50), on)); jets.visible = t < 5; size(pad, on * (1 - S(3.9, 4.6, t)) * 1.2); wash.forEach((w, i) => { const e = fr(t * 1.4 + i / 3); size(w, on * (0.4 + e * 1.6)); (w.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - e) * (1 - S(4.1, 4.9, t)); }); if (t > 1 && t < 4.4 && B.tick(t > 3.4 ? 22 : 7)) { const a = rnd(t * 5) * 6.3; B.puff('smoke', [Math.cos(a) * 0.4, 0.05, Math.sin(a) * 0.4], 0.55); } if (t > 3.8 && t < 5 && B.tick(18)) B.puff('fire', [0, up - 0.2, 0], 0.5); };
    },
  },
  /* 발키리: 하늘로 신호탄을 쏘면 강하 줄이 내려와 낚아챈다 */
  v07_hero: {
    act: hold([[0, 'aim', 0], [0.45, 'shoot', 0], [0.7, 'shoot', 0.2], [1.3, 'idle', 0.5], [2.9, 'idle', 1.5], [3.3, 'aim', 0], [3.8, 'aim', 0.1], [4, 'jumpAir', 0.3]]),
    body: (t) => ({ up: 11 * Math.max(0, (t - 3.85) / 1.15) ** 1.9, spin: 1.4 * S(3.9, 5, t) }),
    build: (g) => {
      const star = kid(g), core = mesh(star, ball(0.035, 0.035, 0.035, 10), light(0xffd0b0, 1, 3)), halo = mesh(star, pond(0.3).rotateX(0.95), fading(light(0xff3a22, 0.8, 2))), tail = mesh(star, new THREE.ConeGeometry(0.02, 0.5, 6).rotateX(PI).translate(0, -0.25, 0), light(0xff7a50, 0.8, 2)), glow = mesh(g, pond(1), fading(light(0xff4028, 0.22)), [0, Y, 0]);
      const rope = mesh(g, new THREE.CylinderGeometry(0.011, 0.011, 14, 6).translate(0, 7, 0), solid(0x2c3238, 0.6, 0.5), [0.1, 0, 0.05]), hook = kid(g, [0.1, 0, 0.05]); mesh(hook, ring(0.045, 0.012, 18, PI * 1.5), solid(0xc46a2a, 0.4, 0.8)); mesh(hook, soft(0.05, 0.07, 0.05, 0.01), solid(0x7b8186, 0.4, 0.8), [0, 0.07, 0]);
      return (t, B) => { const y = 1.15 + 0.75 * S(0.65, 1.6, t), lit = S(0.6, 0.7, t) * (1 - S(4.4, 5.2, t)), fl = 0.85 + 0.15 * Math.sin(t * 41); star.position.set(-0.1 - 0.35 * S(0.65, 1.6, t), y - 0.12 * S(1.6, 4, t), 0.1); size(star, lit * fl); size(tail, 1 - S(1.2, 1.7, t)); core.rotation.y = t; halo.scale.setScalar(1 + 0.6 * S(1.2, 1.7, t)); size(glow, lit * fl * S(1, 1.7, t)); const drop = 9 * (1 - S(2.5, 3.2, t)) + 1.02 + 11 * Math.max(0, (Math.min(t, 5.4) - 3.85) / 1.15) ** 1.9; rope.position.y = hook.position.y = drop; rope.visible = hook.visible = t > 2.4 && t < 5.2; if (B.hit(0.66)) for (let i = 0; i < 3; i++) B.puff('spark', [-0.1, 1.15, 0.1], 0.4); if (lit > 0.5 && B.tick(6)) B.puff('spark', [-0.45, y, 0.1], 0.25); if (B.hit(3.9)) for (let i = 0; i < 5; i++) B.puff('smoke', [rnd(i) - 0.5, 0.05, rnd(i + 9) - 0.5], 0.5); };
    },
  },
  /* 엑스마키나: 빛의 날개를 펴고 떠올라 빛기둥을 타고 승천한다 */
  exm_hero: {
    turn: -1.35,
    act: loop([[0, 'spellIn', 0], [0.5, 'spellIn', 0.3]], 'spellIdle', 0.7),
    body: (t) => ({ up: 0.22 * S(0.4, 2, t) + 0.02 * Math.sin(t * 2) + 9 * Math.max(0, (t - 3.9) / 1.1) ** 2.4, flash: 1.4 * S(3.6, 4.6, t) }),
    build: (g) => {
      const wings = kid(g), L: THREE.Object3D[] = [], m = light(0xffe6b0, 0.75, 1.7), m2 = light(0xfff6e0, 0.8, 2); for (const e of [1, -1]) for (let i = 0; i < 9; i++) { const f = kid(wings, [e * 0.05, 0.72, -0.1]); mesh(f, blade([[0, 0.012, 0.004], [0.1, 0.04, 0.005], [0.34 + 0.24 * Math.sin((i + 3) / 11 * PI), 0.036, 0.004], [0.5 + 0.3 * Math.sin((i + 3) / 11 * PI), 0.002, 0.001]]).rotateY(PI / 2), i % 3 ? m : m2); f.userData.e = e; f.userData.i = i; L.push(f); }
      const col = mesh(g, beam(0.5, 0.5, 9), beamMat(0xffe2a0, 0.55, 1.5)), in2 = mesh(g, beam(0.2, 0.24, 9), beamMat(0xffffff, 0.6, 1.8)), pad = [0.75, 0.56].map((r, i) => mesh(g, flat(r, r - 0.03), light(0xffd88a, 0.8, 1.6), [0, Y * (1 + i), 0])), marks = kid(g); for (let i = 0; i < 12; i++) mesh(marks, flat(0.028, 0, 4), light(0xfff0c8, 0.9, 1.8), [Math.cos(i * PI / 6) * 0.655, Y, Math.sin(i * PI / 6) * 0.655]);
      return (t) => { const up = 0.22 * S(0.4, 2, t) + 0.02 * Math.sin(t * 2) + 9 * Math.max(0, (Math.min(5, t) - 3.9) / 1.1) ** 2.4, open = S(0.4, 1.5, t); wings.position.y = up; wings.visible = t < 5; for (const f of L) { const { e, i } = f.userData as { e: number; i: number }; f.rotation.z = e * (-1.25 + open * (1.02 + i * 0.155) + 0.07 * Math.sin(t * 2.2 - i * 0.25) * open) + (e < 0 ? PI : 0); f.rotation.y = e * 0.28; size(f, open); } const c = S(2.4, 4, t) * (1 - S(5, 5.7, t)); size(col, c, 1); size(in2, S(3.6, 4.2, t) * (1 - S(4.9, 5.4, t)), 1); pad.forEach((p, i) => size(p, S(0.2, 0.9, t) * (1 - S(5, 5.6, t)) * (1 + i * 0.02))); size(marks, S(0.4, 1.2, t) * (1 - S(5, 5.6, t))); marks.rotation.y = t * 0.6; };
    },
  },
  /* 세실리아: 앞에 세운 거울 속으로 걸어 들어간다 */
  cc_hero: {
    turn: 1.15,
    act: { keys: [[0, 'shieldIdle', 0], [0.5, 'spellIn', 0.3], [1.4, 'spellIn', 0.45], [2, 'shieldIdle', 0.4], [3.55, 'shieldIdle', 1.6], [3.75, 'walk', 0], [7, 'walk', 3.25]], whole: true },
    body: (t) => ({ fwd: 0.62 * S(3.6, 4.75, t), size: 1 - 0.12 * S(4.2, 4.8, t), flash: 2 * S(4.2, 4.8, t), melt: S(4.35, 4.9, t) }),
    build: (g) => {
      const mir = kid(g, [0, 0.62, 0.62]), face = mesh(mir, new THREE.CircleGeometry(0.56, 56), solid(0xdfe9f2, 0.05, 1, { side: THREE.DoubleSide, envMapIntensity: 1.6, emissive: 0x9fd0ff, emissiveIntensity: 0.12 })), shine = mesh(mir, new THREE.CircleGeometry(0.55, 56), light(0xcfeaff, 0.35, 1.5), [0, 0, 0.004]), shine2 = mesh(mir, new THREE.CircleGeometry(0.55, 56), light(0xcfeaff, 0.35, 1.5), [0, 0, -0.004]); mesh(mir, ring(0.58, 0.028, 56), solid(0xd8b46a, 0.25, 1)); mir.scale.y = 1.15;
      for (let i = 0; i < 8; i++) { const a = i * PI / 4; mesh(mir, turn([[0, -0.07], [0.028, 0], [0, 0.09]], 6), solid(0xeaf4ff, 0.08, 0.6, { emissive: 0x9fd0ff, emissiveIntensity: 0.4 }), [Math.cos(a) * 0.64, Math.sin(a) * 0.64, 0], [0, 0, a - PI / 2]); }
      const bits = kid(g, [0, 0.62, 0.62]); for (let i = 0; i < 14; i++) mesh(bits, new THREE.CircleGeometry(0.03 + 0.03 * rnd(i), 3), light(0xe4f4ff, 0.8, 1.6));
      return (t, B) => { const open = S(0.4, 1.4, t), shut = S(4.95, 5.35, t); size(mir, open * (1 - shut), open * 1.15 * (1 + 0.25 * shut), 1); mir.rotation.y = (1 - open) * PI; mir.visible = open > 0.01 && shut < 0.99; const w = 0.2 + 0.7 * S(4.1, 4.7, t); (shine.material as THREE.MeshBasicMaterial).opacity = (shine2.material as THREE.MeshBasicMaterial).opacity = w * (0.8 + 0.2 * Math.sin(t * 3)); face.rotation.z = t * 0.2; bits.children.forEach((o, i) => { const e = shut > 0 ? (t - 4.95) / 0.75 : 0, a = i * 2.4, r = 0.3 + e * 0.8; o.visible = e > 0 && e < 1; o.position.set(Math.cos(a) * r, Math.sin(a) * r - e * e * 0.4, 0); o.rotation.set(t * 5 + i, t * 4, i); }); if (B.hit(5)) for (let i = 0; i < 3; i++) B.puff('spark', [0, 0.6, 0.6], 0.4); };
    },
  },
  /* 카논: 글자 고리가 몸을 감싸고, 읽어 내려간 자리부터 지워진다 */
  cn_hero: {
    act: loop([[0, 'spellIn', 0], [0.5, 'spellIn', 0.35]], 'spellIdle', 0.8),
    body: (t) => ({ up: 0.05 * S(0.5, 1.5, t), melt: S(3.4, 4.9, t), flash: 0.5 * S(3.4, 4.4, t) }),
    build: (g) => {
      const hoops = [0, 1, 2].map((n) => { const h = kid(g), R = 0.5 + n * 0.09, N = 26 + n * 4, a = light(n === 1 ? 0xffe9b8 : 0xf0c46a, 0.95, 1.8); mesh(h, ring(R, 0.003, 72).rotateX(PI / 2), a, [0, 0.055, 0]); mesh(h, ring(R, 0.003, 72).rotateX(PI / 2), a, [0, -0.055, 0]);
        // 글자 한 자: 획 두셋을 이은 네모
        for (let i = 0; i < N; i++) { if (i % 7 === 6) continue; const A = i / N * PI * 2, c = kid(h, [Math.cos(A) * R, 0, Math.sin(A) * R]); c.rotation.y = -A + PI / 2; const s = n * 40 + i; for (let j = 0; j < 3; j++) { const up = rnd(s * 3 + j) > 0.5; mesh(c, new THREE.PlaneGeometry(up ? 0.009 : 0.05, up ? 0.07 : 0.009), a, [(rnd(s + j * 7) - 0.5) * 0.045, (rnd(s * 2 + j * 5) - 0.5) * 0.06, 0]); } }
        return h; });
      const page = mesh(g, flat(0.7, 0.66), light(0xf0c46a, 0.8, 1.6), [0, Y, 0]), seal = mesh(g, flat(0.6, 0, 6), light(0xf0c46a, 0.14), [0, Y, 0]);
      return (t) => { const wipe = S(3.4, 4.9, t); hoops.forEach((h, n) => { const on = S(0.4 + n * 0.45, 1.1 + n * 0.45, t), y = [0.25, 0.55, 0.85][n], out = S(4.9, 5.5, t); h.position.y = y + (0.5 - y) * S(3.2, 3.8, t) + 0.55 * wipe * (n - 1) + 0.03 * Math.sin(t * 2 + n); h.rotation.y = t * (n % 2 ? -0.9 : 0.7) * (1 + 1.5 * wipe); h.rotation.z = 0.12 * Math.sin(t + n * 2); size(h, on * (1 - 0.25 * wipe) * (1 - out), on * (1 - out)); }); const p = S(0, 0.6, t) * (1 - S(5, 5.6, t)); size(page, p); size(seal, p); seal.rotation.y = -t * 0.4; };
    },
  },
  /* 케일: 창을 세우고 서면 얼음 기둥이 몸을 가두고, 기둥이 깨지면 아무도 없다 */
  hlv_hero: {
    act: hold([[0, 'idle', 0], [0.4 - SNAP, 'chop', 0.97], [0.4, 'chop', 0], [0.6, 'chop', 0.15], [1, 'idle', 0.3], [3, 'idle', 0.9]], { point: (t) => [S(0, 0.4, t), 1.45, 0] }),
    body: (t) => ({ frost: S(1, 3.2, t), melt: t > 4.45 ? 1.1 : 0 }),
    build: (g) => {
      const ice = solid(0xbfe4f7, 0.08, 0.05, { transparent: true, opacity: 0.55, emissive: 0x3a8fc0, emissiveIntensity: 0.25, side: THREE.DoubleSide }), hard = solid(0xd8f0fb, 0.12, 0.05, { emissive: 0x2a7fb0, emissiveIntensity: 0.3 }), all: Array<{ o: THREE.Object3D; a: number; h: number; r: number; at: number }> = [];
      const pillar = (r: number, h: number): THREE.BufferGeometry => turn([[r * 0.8, 0], [r, h * 0.3], [r * 0.85, h * 0.78], [0, h]], 6, 0.2); const core = mesh(g, pillar(0.42, 1.42), ice);
      for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2 + rnd(i) * 0.3, h = 0.4 + 0.65 * rnd(i + 4), r = 0.42 + 0.12 * rnd(i + 8); all.push({ o: mesh(g, pillar(0.09 + 0.06 * rnd(i + 2), h), i % 3 ? hard : ice, [Math.cos(a) * r, 0, Math.sin(a) * r], [Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22]), a, h, r, at: 0.9 + i * 0.13 }); }
      const bits = Array.from({ length: 26 }, (_, i) => mesh(g, chunk(0.05 + 0.06 * rnd(i), i), i % 2 ? hard : ice)), rime = mesh(g, pond(0.95), fading(light(0x8fd4ff, 0.25)), [0, Y, 0]);
      return (t, B) => { const gone = t > 4.45; size(core, S(1.6, 3.6, t), S(1.4, 3.7, t)); core.visible = !gone && t > 1.5; for (const q of all) { size(q.o, S(q.at, q.at + 0.35, t), S(q.at, q.at + 0.5, t)); q.o.visible = !gone && t > q.at; } size(rime, S(0.6, 2, t) * (1 - S(4.9, 5.6, t))); const e = t - 4.45; bits.forEach((o, i) => { o.visible = e > 0; if (e <= 0) return; const a = i * 2.4, v = 0.8 + 1.3 * rnd(i + 5); o.position.set(Math.cos(a) * (0.2 + v * e), Math.max(0.02, 0.2 + 1.1 * rnd(i * 3) + (1.3 * rnd(i) + 0.4) * e - 3 * e * e), Math.sin(a) * (0.2 + v * e)); o.rotation.set(e * 6 + i, e * 5, i); o.scale.setScalar(Math.max(0.001, 1 - S(0.7, 1.3, e))); }); if (B.hit(0.6) || B.hit(4.46)) for (let i = 0; i < 6; i++) B.puff('spark', [rnd(i) - 0.5, 0.4 * rnd(i + 3), rnd(i + 6) - 0.5], 0.5); if (B.hit(4.46)) for (let i = 0; i < 4; i++) B.puff('smoke', [rnd(i) - 0.5, 0.2, rnd(i + 2) - 0.5], 0.5); };
    },
  },
  /* 스카디: 눈보라를 불러 그 속으로 뛰어 사라진다 */
  ska_hero: {
    turn: 0.55,
    act: { keys: [[0, 'idle', 0], [0.6, 'roar', 0.5], [1.4, 'roar', 0.8], [2, 'crouchWalk', 0.2], [3.7, 'crouchWalk', 0.5], [3.85, 'sprint', 0], [7, 'sprint', 3.15]], whole: true },
    body: (t) => ({ fwd: 2.6 * S(3.8, 5.1, t) ** 1.4, melt: S(4.3, 4.9, t), frost: 0.5 * S(1, 3, t) }),
    build: (g) => {
      const wind = Array.from({ length: 13 }, (_, i) => { const r = 0.45 + 0.5 * rnd(i), o = kid(g, [0, 0.06 + i * 0.09, 0.2]); mesh(o, ring(r, 0.003 + 0.007 * rnd(i + 3), 40, 1.2 + 1.8 * rnd(i + 1), 5).rotateX(PI / 2).scale(1, 1.8, 1), i % 3 ? veil(0xeaf6ff, 0.42) : light(0x9fd8ff, 0.5)); o.rotation.z = (rnd(i + 6) - 0.5) * 0.2; return o; }), flakes = Array.from({ length: 46 }, () => mesh(g, new THREE.CircleGeometry(0.016, 5), veil(0xffffff, 0.95))), snow = mesh(g, pond(1), fading(veil(0xe6f2fa, 0.35)), [0, Y, 0.2]);
      return (t, B) => { const on = S(0.6, 2, t), rush = S(3.8, 5, t), out = 1 - S(5, 5.8, t); wind.forEach((o, i) => { o.rotation.y = -t * (2.6 + 2 * rnd(i + 2)) * (1 + rush) - i; size(o, on * out * (0.9 + 0.6 * rush), on * out); o.position.z = 0.2 + 1.3 * rush; }); flakes.forEach((o, i) => { const e = fr(t * (0.35 + 0.3 * rnd(i)) + rnd(i + 1)), a = i * 2.4 - t * (3 + rnd(i) * 2), r = (0.35 + 0.6 * rnd(i + 2)) * (0.6 + 0.6 * e); o.position.set(Math.cos(a) * r, e * 1.5, 0.2 + 1.3 * rush + Math.sin(a) * r); o.rotation.set(t * 3 + i, t * 2, 0); size(o, on * out * (0.7 + 0.8 * rnd(i + 4))); }); size(snow, on * out); snow.position.z = 0.2 + 1.3 * rush; if (rush > 0 && rush < 1 && B.tick(12)) B.puff('smoke', [0, 0.05, 2.4 * rush], 0.35); };
    },
  },
  /* 그리다: 발을 구르면 눈더미가 쏟아져 내려 몸을 묻는다 */
  grd_hero: {
    act: hold([[0, 'roar', 0], [0.7, 'roar', 0.7], [1.3, 'chop', 0.86], [1.55 - SNAP, 'chop', 0.97], [1.55, 'chop', 0], [1.7, 'chop', 0.15], [1.9, 'chop', 0.26], [2.4, 'shieldIdle', 0.5], [3.2, 'kneel', 0.6]]),
    body: (t) => ({ up: -0.5 * S(4, 4.8, t), frost: 0.6 * S(2.2, 3.6, t), melt: t > 4.6 ? 1.1 : 0 }),
    build: (g) => {
      const snow = solid(0xf2f8fc, 0.95, 0, { emissive: 0x6f9fc0, emissiveIntensity: 0.12 }), lumps = Array.from({ length: 34 }, (_, i) => { const a = i * 2.4, lay = i / 34, r = 0.62 * Math.sqrt(1 - lay) * (0.75 + 0.35 * rnd(i)); return { o: mesh(g, drift(0.2 + 0.13 * rnd(i + 2), i), snow), x: Math.cos(a) * r, z: Math.sin(a) * r, y: 0.05 + 0.8 * lay ** 1.2, at: 1.75 + 2.3 * lay + 0.2 * rnd(i + 9) }; }), skirt = mesh(g, pond(1), fading(veil(0xeaf4fb, 0.6)), [0, Y, 0]);
      return (t, B) => { const sink = S(4.8, 5.7, t); for (const q of lumps) { const e = Math.min(1, Math.max(0, (t - q.at) / 0.45)); q.o.visible = t > q.at; q.o.position.set(q.x * (1 + 0.3 * sink), (q.y + 2.6 * (1 - e * e)) * (1 - sink) - 0.25 * sink, q.z * (1 + 0.3 * sink)); q.o.scale.setScalar(1 - 0.6 * sink); q.o.rotation.set((1 - e) * 5 + q.x * 9, q.z * 7, 0); if (B.hit(q.at + 0.45) && (q.at * 100 | 0) % 2) B.puff('smoke', [q.x, q.y, q.z], 0.35); } size(skirt, S(1.8, 3.6, t) * (1 - S(5.1, 5.8, t))); if (B.hit(1.7)) for (let i = 0; i < 4; i++) B.puff('smoke', [rnd(i) - 0.5, 0.05, rnd(i + 5) - 0.5], 0.6); };
    },
  },
  /* 이온: 허공을 두 번 베어 벌어진 틈으로 들어간다 */
  ion_hero: {
    turn: 1.1,
    act: { keys: [[0, 'swordIdle', 0], [0.45, 'slashB', 0], [0.85, 'slashB', 0.5], [1.5, 'swordIdle', 0.4], [1.9, 'slashA', 0], [2.25, 'slashA', 0.4], [2.9, 'swordIdle', 0.3], [3.6, 'swordIdle', 1], [3.8, 'jog', 0.2], [7, 'jog', 3]], whole: true, trail: [[0.45, 0.85], [1.9, 2.25]] },
    body: (t) => ({ fwd: 0.68 * S(3.7, 4.6, t), size: 1 - 0.35 * S(4.2, 4.8, t), melt: S(4.2, 4.8, t), flash: 0.8 * S(4, 4.6, t) }),
    build: (g) => {
      const rift = kid(g, [0, 0.62, 0.68]), eye = (w: number, h: number, seed: number): THREE.Shape => { const s = new THREE.Shape(), n = 13; s.moveTo(0, -h); for (const e of [1, -1]) for (let i = 1; i <= n; i++) { const f = i / n, y = e * (-h + 2 * h * f), j = i < n ? 0.75 + 0.5 * rnd(i * 5 + seed + e) : 0; s.lineTo(e * w * Math.sin(f * PI) ** 0.8 * j, y); } return s; };
      mesh(rift, new THREE.ShapeGeometry(eye(0.32, 0.72, 2)), light(0x4ff0e0, 0.95, 2.2), [0, 0, -0.004]); mesh(rift, new THREE.ShapeGeometry(eye(0.32, 0.72, 2)), light(0x4ff0e0, 0.95, 2.2), [0, 0, 0.004]); mesh(rift, new THREE.ShapeGeometry(eye(0.27, 0.66, 2)), new THREE.MeshBasicMaterial({ color: 0x03070d, side: THREE.DoubleSide }), [0, 0, 0.008]); mesh(rift, new THREE.ShapeGeometry(eye(0.27, 0.66, 2)), new THREE.MeshBasicMaterial({ color: 0x03070d, side: THREE.DoubleSide }), [0, 0, -0.008]);
      for (let i = 0; i < 30; i++) for (const e of [1, -1]) { const y = (rnd(i) - 0.5) * 1.1; mesh(rift, new THREE.CircleGeometry(0.004 + 0.006 * rnd(i + 3), 6), light(0xd8fffa, 1, 2), [(rnd(i + 7) - 0.5) * 0.36 * (1 - Math.abs(y) * 1.4), y, e * 0.012]); }
      const bits = Array.from({ length: 16 }, (_, i) => mesh(g, new THREE.PlaneGeometry(0.012, 0.1 + 0.12 * rnd(i)), light(0x6ff5e6, 0.8, 1.8)));
      return (t, B) => { const cut = S(0.6, 0.85, t), open = 0.09 * cut + 0.16 * S(2, 2.3, t) + 0.75 * S(2.7, 3.5, t), shut = S(4.85, 5.15, t); size(rift, open * (1 - shut), cut * (1 - shut * 0.3), 1); rift.rotation.z = 0.16 - 0.12 * S(2, 2.3, t); rift.visible = cut > 0 && shut < 1; bits.forEach((o, i) => { const e = fr(t * 0.9 + rnd(i)), a = i * 2.4, r = 0.75 * (1 - e) + 0.05; o.position.set(Math.cos(a) * r, 0.62 + Math.sin(a) * r, 0.68); o.rotation.z = a + PI / 2; size(o, open * (1 - shut) * Math.sin(e * PI)); }); if (B.hit(0.7) || B.hit(2.05) || B.hit(5)) for (let i = 0; i < 4; i++) B.puff('spark', [0, 0.6, 0.65], 0.45); };
    },
  },
  /* 오르: 시계 고리가 거꾸로 돌고, 몸이 되감기다 한 점으로 접힌다 */
  orr_hero: {
    act: { keys: [[0, 'spellIn', 0], [0.5, 'spellIn', 0.4], [1, 'spellIdle', 0], [3.3, 'spellIdle', 2], [4.2, 'spellIdle', 0.2], [4.5, 'spellIn', 0.4], [4.95, 'spellIn', 0], [7, 'spellIn', 0]], whole: true },
    body: (t) => ({ up: 0.12 * S(1, 3, t) + 0.25 * S(4.3, 5, t), spin: -9 * S(3.6, 5, t) ** 2, size: 1 - 0.95 * S(4.35, 4.95, t), flash: 1.5 * S(4, 4.9, t) }),
    build: (g) => {
      const brass = solid(0xc39a55, 0.3, 1), tide = light(0x5fe0d0, 0.9, 1.8), dial = kid(g, [0, 0.05, 0]), up = kid(g, [0, 0.62, 0]); mesh(dial, ring(0.8, 0.014, 72).rotateX(PI / 2), brass); mesh(dial, ring(0.72, 0.005, 72).rotateX(PI / 2), tide); for (let i = 0; i < 12; i++) { const a = i * PI / 6; mesh(dial, soft(i % 3 ? 0.014 : 0.026, 0.012, i % 3 ? 0.06 : 0.12, 0.004), i % 3 ? brass : tide, [Math.sin(a) * 0.72, 0.005, Math.cos(a) * 0.72], [0, a, 0]); }
      const hands = [[0.62, 0.022], [0.4, 0.034]].map(([l, w]) => { const h = kid(dial, [0, 0.02, 0]); mesh(h, blade([[-0.08, 0.01, 0.004], [0.05, w, 0.006], [l * 0.8, w * 0.7, 0.005], [l, 0.002, 0.002]]), tide); return h; });
      const hoops = [0.62, 0.7, 0.55].map((r, i) => { const h = kid(up); mesh(h, ring(r, 0.009, 64), i === 1 ? tide : brass); for (let j = 0; j < 8; j++) mesh(h, soft(0.02, 0.05, 0.014, 0.004), brass, [Math.cos(j * PI / 4) * r, Math.sin(j * PI / 4) * r, 0], [0, 0, j * PI / 4 + PI / 2]); return h; }), dot = mesh(up, ball(0.05), light(0xc8fff6, 1, 3), [0, 0.32, 0]);
      return (t, B) => { const on = S(0.2, 1, t), back = S(3.3, 4.9, t), out = 1 - S(5, 5.6, t), T = t * 1.2 + 14 * back * back; size(dial, on * out); hands[0].rotation.y = T * 1.6; hands[1].rotation.y = T * 0.35; dial.rotation.y = -T * 0.15; hoops.forEach((h, i) => { h.rotation.set(T * (0.4 + i * 0.13) + i, -T * (0.55 - i * 0.1), i); size(h, S(0.6 + i * 0.4, 1.4 + i * 0.4, t) * (1 - 0.92 * S(4.3, 5, t)) * out); }); up.position.y = 0.62 + 0.3 * S(4.3, 5, t); size(dot, S(4.7, 4.95, t) * (1 - S(5, 5.35, t)) * 1.6); if (B.hit(5)) for (let i = 0; i < 5; i++) B.puff('spark', [0, 1.1, 0], 0.5); };
    },
  },
  /* 카론: 두 팔을 늘어뜨린 채 넋으로 풀려 흩어진다 */
  cha_hero: {
    act: { keys: [[0, 'idle', 0], [1.2, 'zombieIdle', 0.3], [3.2, 'zombieIdle', 1], [4.2, 'roar', 0.7], [7, 'roar', 0.8]], whole: true },
    body: (t) => ({ up: 0.16 * S(0.8, 3.5, t), melt: S(3, 4.9, t), tip: -0.12 * S(3.2, 4.4, t) }),
    build: (g) => {
      const wisp = turn([[0, -0.3], [0.012, -0.2], [0.035, -0.05], [0.045, 0.03], [0.028, 0.075], [0, 0.09]], 10), pale = light(0x3fb8a0, 0.42, 1.3), core = light(0x8fe8d4, 0.5, 1.4), souls = Array.from({ length: 18 }, (_, i) => { const o = kid(g); mesh(o, wisp, i % 3 ? pale : core); return o; }), pool = mesh(g, pond(0.8, 0.72), fading(veil(0x0a1512, 0.6)), [0, Y, 0]), rim = mesh(g, flat(0.82, 0.76), light(0x6fcdbb, 0.7), [0, Y * 1.5, 0]);
      return (t, B) => { const on = S(0.4, 1.4, t), go = S(3.2, 5.2, t), out = 1 - S(5, 5.8, t); souls.forEach((o, i) => { const a = i * 2.4 + t * (0.9 + 0.5 * rnd(i)) * (i % 2 ? 1 : -1), low = 0.12 + 0.75 * fr(rnd(i) + t * 0.12), r = 0.42 + 0.16 * rnd(i + 2) + go * 0.5 * rnd(i + 5), y = low + go * (1 + 1.6 * rnd(i + 3)); o.position.set(Math.cos(a) * r, y, Math.sin(a) * r); o.rotation.set((i % 2 ? 1 : -1) * 0.8 * Math.sin(a) * (1 - go), 0, -(i % 2 ? 1 : -1) * 0.8 * Math.cos(a) * (1 - go)); size(o, S(0.3 + i * 0.12, 0.8 + i * 0.12, t) * out * 0.72 * (0.8 + 0.5 * rnd(i + 8))); }); size(pool, on * out); size(rim, on * out * (1 + 0.02 * Math.sin(t * 3))); if (go > 0 && t < 5 && B.tick(7)) B.puff('smoke', [rnd(t * 3) - 0.5, 0.5 * rnd(t), rnd(t * 7) - 0.5], 0.35); };
    },
  },
  /* 토니카: 마지막 마디를 지휘하고 허리 숙여 인사하며 사라진다 */
  tn_hero: {
    act: { keys: [[0, 'spellIn', 0], [0.4, 'spellIn', 0.45], [0.75, 'spellShoot', 0.05], [1.1, 'spellShoot', 0.3], [1.5, 'spellIn', 0.1], [1.9, 'spellIn', 0.45], [2.25, 'spellShoot', 0.05], [2.6, 'spellShoot', 0.35], [3.2, 'idle', 0.4], [7, 'idle', 1.2]], whole: true },
    body: (t) => ({ tip: 0.26 * S(3.2, 3.8, t), up: 0.04 * Math.sin(t * 4) * (1 - S(3, 3.4, t)), melt: S(4.15, 4.9, t), flash: 0.7 * S(4.1, 4.6, t) }),
    build: (g) => {
      const gold = light(0xffd27a, 0.85, 1.6), rose = light(0xff8fb0, 0.85, 1.6), staff = kid(g, [0, 0.55, 0]); for (let i = 0; i < 5; i++) mesh(staff, ring(0.68, 0.0035, 80, PI * 1.7, 5).rotateX(PI / 2), gold, [0, (i - 2) * 0.05, 0]);
      const note = kid(staff), notes = Array.from({ length: 14 }, (_, i) => { const n = kid(note), m = i % 3 ? gold : rose; mesh(n, ball(0.034, 0.024, 0.012, 10), m, [0, 0, 0], [0, 0, 0.4]); mesh(n, soft(0.007, 0.15, 0.006, 0.002), m, [0.03, 0.08, 0]); if (i % 2) mesh(n, soft(0.05, 0.016, 0.006, 0.002), m, [0.052, 0.15, 0], [0, 0, -0.5]); return n; }), beat = [0, 1, 2, 3].map(() => mesh(g, flat(0.5, 0.47), light(0xffc27a, 0.8, 1.5), [0, Y, 0])), spot = mesh(g, beam(0.62, 0.12, 2.4), beamMat(0xffe6b8, 0.28));
      return (t, B) => { const on = S(0.2, 1, t), bow = S(3.2, 3.8, t), out = 1 - S(4.9, 5.6, t); size(staff, on * out * (1 + 0.5 * S(4.2, 5, t)), on * out); staff.rotation.y = -t * 0.5; staff.rotation.z = 0.13 * Math.sin(t * 1.5); staff.position.y = 0.55 + 0.7 * S(4.1, 5.2, t); notes.forEach((n, i) => { const a = i / 14 * PI * 1.65, y = ((i * 5) % 9 - 4) * 0.025 + 0.02 * Math.sin(t * 6 + i); n.position.set(Math.cos(a) * 0.69, y, -Math.sin(a) * 0.69); n.rotation.y = a + PI / 2; size(n, S(0.4 + i * 0.12, 0.7 + i * 0.12, t)); }); beat.forEach((b, i) => { const e = (t - [0.75, 1.5, 2.25, 3][i]) / 0.8; size(b, e > 0 && e < 1 ? 0.5 + 1.6 * e : 0); (b.material as THREE.MeshBasicMaterial).opacity = 0.8 * Math.max(0, 1 - e); }); size(spot, bow * out, 1); if (B.hit(4.6)) for (let i = 0; i < 4; i++) B.puff('spark', [0, 0.6, 0], 0.4); };
    },
  },
  /* 테레스: 발밑에 물이 고이고 그 속으로 가라앉는다 */
  tr_hero: {
    act: { keys: [[0, 'idle', 0], [0.8, 'kneel', 0.5], [2.4, 'kneel', 0.8], [3.2, 'idle', 0.5], [4.2, 'jumpAir', 0.5], [7, 'jumpAir', 1.5]], whole: true, point: (t) => [S(2.8, 3.4, t), 1.4, 0] },
    body: (t) => ({ up: -1.2 * S(3.1, 5.15, t), spin: 0.5 * S(3, 5, t) }),
    build: (g) => {
      const water = mesh(g, flat(0.85, 0, 56), solid(0x0e3a4c, 0.06, 0.2, { transparent: true, opacity: 0.88, emissive: 0x0c5a6a, emissiveIntensity: 0.35 }), [0, Y, 0]), edge = mesh(g, flat(0.87, 0.82, 56), light(0x7fe8f0, 0.6), [0, Y * 1.4, 0]), rip = [0, 1, 2, 3].map(() => mesh(g, flat(0.5, 0.475, 48), light(0xbff6ff, 0.6), [0, Y * 1.8, 0])), drops = Array.from({ length: 22 }, (_, i) => mesh(g, ball(0.012 + 0.016 * rnd(i), 0.02 + 0.02 * rnd(i), 0.014, 8), solid(0x9fe4ee, 0.05, 0.1, { emissive: 0x2a8fa0, emissiveIntensity: 0.5 })));
      const crown = mesh(g, new THREE.CylinderGeometry(0.42, 0.3, 0.3, 36, 1, true).translate(0, 0.15, 0), solid(0xa8ecf4, 0.08, 0.1, { transparent: true, opacity: 0.5, side: THREE.DoubleSide, emissive: 0x2a8fa0, emissiveIntensity: 0.4 }));
      return (t, B) => { const on = S(0.2, 2.2, t), out = 1 - S(5.05, 5.8, t); size(water, on * out); size(edge, on * out); rip.forEach((r, i) => { const e = fr(t * 0.55 + i / 4); size(r, on * out * (0.2 + 1.4 * e)); (r.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - e); }); const s = t - 4.8; size(crown, s > 0 ? 0.7 + s * 1.2 : 0, s > 0 ? Math.max(0, Math.sin(Math.min(1, s / 0.6) * PI)) * 1.5 : 0); drops.forEach((o, i) => { const at = i < 8 ? 3.15 + i * 0.12 : 4.8, e = t - at, a = i * 2.4, v = 0.35 + 0.5 * rnd(i), y = (1.2 + 1.1 * rnd(i + 3)) * e - 2.6 * e * e; o.visible = e > 0 && y > 0; o.position.set(Math.cos(a) * (0.25 + v * e), y, Math.sin(a) * (0.25 + v * e)); }); void B; };
    },
  },
  /* 우르샤: 검은 못에서 심연의 손들이 솟아 끌어내린다 */
  urs_hero: {
    act: { keys: [[0, 'spellIdle', 0], [1.4, 'spellIdle', 1.2], [2.2, 'roar', 0.4], [3, 'roar', 0.8], [3.5, 'zombieIdle', 0.4], [7, 'zombieIdle', 2.4]], whole: true },
    body: (t) => ({ up: -0.06 * Math.abs(Math.sin(t * 7)) * S(2.6, 3.2, t) - 1.2 * S(3.4, 5.15, t), tip: 0.14 * Math.sin(t * 5) * S(2.6, 3.4, t) }),
    build: (g) => {
      const skin = solid(0x2a3f4c, 0.28, 0.1, { emissive: 0x0a3f58, emissiveIntensity: 0.5 }), nail = solid(0x9fe0f0, 0.2, 0, { emissive: 0x35b4ff, emissiveIntensity: 0.9 }), pool = mesh(g, pond(0.95, 0.72), fading(veil(0x02060c, 0.88)), [0, Y, 0]), rim = mesh(g, flat(0.98, 0.9), light(0x2f9fd8, 0.7, 1.5), [0, Y * 1.5, 0]);
      const arms = Array.from({ length: 7 }, (_, i) => { const a = i / 7 * PI * 2 + 0.3, h = 0.6 + 0.35 * rnd(i), o = kid(g, [Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62]); o.rotation.y = -a - PI / 2; const arm = kid(o); mesh(arm, sweep([[0, -0.3, 0], [0.03, h * 0.35, -0.12], [-0.02, h * 0.75, -0.06], [0, h, 0.16]], [[0.06, 0.06], [0.042, 0.04], [0.032, 0.03], [0.045, 0.026]], { seg: 14 }), skin);
        for (let j = 0; j < 4; j++) { const x = (j - 1.5) * 0.026; mesh(arm, spike([[x, h, 0.16], [x * 1.6, h + 0.05, 0.25], [x * 1.7, h - 0.02, 0.33], [x * 1.5, h - 0.1, 0.34]], 0.014, 0.9, 8), j % 2 ? skin : nail); } return { o: arm, i }; });
      return (t, B) => { const on = S(0.2, 1.3, t), out = 1 - S(5, 5.7, t), pull = S(3.3, 4.9, t); size(pool, on * out); size(rim, on * out * (1 + 0.02 * Math.sin(t * 4))); for (const { o, i } of arms) { const up = S(1 + i * 0.16, 1.9 + i * 0.16, t); o.position.y = -1.15 * (1 - up) - 1.05 * pull; o.position.z = 0.12 * S(2.6, 3.3, t); o.rotation.x = 0.1 * Math.sin(t * 2.3 + i) + 0.32 * S(2.5, 3.2, t); o.visible = up > 0 && pull < 1; } if (t > 1 && t < 4.8 && B.tick(4)) B.puff('smoke', [rnd(t * 5) - 0.5, 0.02, rnd(t * 3) - 0.5], 0.3); };
    },
  },
  /* 크쉬르: 두 앞발로 땅을 파헤치고 굴속으로 뛰어든다 */
  ksh_hero: {
    act: { keys: [[0, 'scratch', 0], [0.9, 'scratch', 0.9], [1.2, 'scratch', 0.2], [2.1, 'scratch', 1.1], [2.4, 'scratch', 0.2], [3.3, 'scratch', 1.1], [3.7, 'jumpUp', 0.4], [4.1, 'jumpAir', 0.4], [7, 'jumpAir', 1]], whole: true, sway: () => ({}) },
    body: (t) => ({ tip: 0.4 * S(0.1, 0.5, t) * (1 - S(3.4, 3.7, t)) + 1.5 * S(3.9, 4.5, t), up: 0.35 * Math.sin(Math.min(1, Math.max(0, (t - 3.7) / 0.6)) * PI) - 1.6 * S(4.15, 4.8, t) }),
    build: (g) => {
      const soil = solid(0x5a4433, 0.97), dark = solid(0x3a2b20, 0.97), hole = mesh(g, flat(0.42, 0, 28), new THREE.MeshBasicMaterial({ color: 0x080504 }), [0, Y, 0.12]), heap = kid(g); for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 0.46 + 0.16 * rnd(i); mesh(heap, chunk(0.08 + 0.08 * rnd(i + 1), i), i % 3 ? soil : dark, [Math.cos(a) * r, 0.03 + 0.06 * rnd(i + 5), 0.12 + Math.sin(a) * r], [i, i * 2, 0]); }
      const fly = Array.from({ length: 24 }, (_, i) => mesh(g, chunk(0.022 + 0.035 * rnd(i), i), i % 2 ? soil : dark));
      return (t, B) => { const n = 0.25 * S(0.3, 0.8, t) + 0.35 * S(1.4, 2, t) + 0.4 * S(2.6, 3.3, t), out = 1 - S(5, 5.8, t); size(hole, n * out); size(heap, 0.3 + 0.7 * n, n * out); heap.visible = n > 0.01 && out > 0.01; fly.forEach((o, i) => { const e = fr(t * 1.25 + rnd(i)) / 1.25, dig = t > 0.3 && t < 3.6 || t > 4.2 && t < 4.9, a = PI / 2 * 3 + (rnd(i + 3) - 0.5) * 2.6, y = (1.4 + rnd(i)) * e - 2.7 * e * e; o.visible = dig && y > 0; o.position.set(Math.cos(a) * e * (0.7 + rnd(i + 1)), y + 0.05, 0.1 + Math.sin(a) * e * (0.7 + rnd(i + 1))); o.rotation.set(t * 8 + i, t * 6, 0); }); if ((t < 3.5 && B.tick(4)) || B.hit(4.5) || B.hit(4.6)) B.puff('smoke', [rnd(t) - 0.5, 0.05, -0.2], 0.45); };
    },
  },
  /* 자르칸: 땅을 두 번 내리쳐 붉은 균열을 열고 그 속으로 뛰어든다 */
  zrk_hero: {
    act: { keys: [...hew(0, 0.42, 0.6, 0.9, 0.12), ...hew(1.3, 1.95, 2.15, 2.4, 0.12), [2.7, 'roar', 0.3], [3.5, 'roar', 0.9], [3.75, 'jumpUp', 0.45], [4.1, 'jumpAir', 0.3], [7, 'jumpAir', 1]], whole: true },
    body: (t) => ({ up: 0.75 * Math.sin(Math.min(1, Math.max(0, (t - 3.75) / 0.8)) * PI) - 1.7 * S(4.4, 4.9, t), flash: 0.6 * S(4.2, 4.7, t) }),
    build: (g) => {
      const net = mesh(g, cracks(9, 1.5, 21, 0.06), light(0xff2a14, 0.95, 2.2), [0, Y * 1.6, 0]), net2 = mesh(g, cracks(13, 0.95, 44, 0.04), light(0xff6a30, 0.9, 2), [0, Y * 1.8, 0]), maw = mesh(g, cracks(12, 0.75, 9, 0.2), new THREE.MeshBasicMaterial({ color: 0x150204, side: THREE.DoubleSide }), [0, Y * 2.2, 0]), heart = mesh(g, flat(0.38, 0, 9), light(0xff3a18, 0.9, 2), [0, Y * 2.6, 0]), glow = mesh(g, beam(0.45, 0.8, 1.5), beamMat(0xff3418, 0.55, 1.6)), slabs = kid(g), rock = solid(0x2c1a1a, 0.9, 0, { emissive: 0x8a1408, emissiveIntensity: 0.25 });
      for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2, o = kid(slabs, [Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72]); o.rotation.y = -a; mesh(o, chunk(0.15 + 0.07 * rnd(i), i).scale(1, 0.5, 1.3), rock, [0, 0.02, 0], [0, 0, 0.55]); }
      return (t, B) => { const n = 0.45 * S(0.58, 0.68, t) + 0.55 * S(2.12, 2.24, t), out = 1 - S(5, 5.7, t), open = S(2.12, 3.6, t); size(net, n * out); size(net2, n * out); size(maw, open * out); size(heart, open * out * (1 + 0.08 * Math.sin(t * 9))); size(glow, open * out, (0.4 + 0.6 * open) * out); size(slabs, S(2.12, 2.3, t), S(2.12, 2.3, t) * out); slabs.visible = t > 2.12 && out > 0.01; for (const at of [0.6, 2.15, 4.75]) if (B.hit(at)) for (let i = 0; i < 6; i++) { B.puff('spark', [rnd(i) - 0.5, 0.1, rnd(i + 4) - 0.5], 0.7); if (i % 2) B.puff('smoke', [rnd(i) - 0.5, 0.05, rnd(i + 2) - 0.5], 0.55); } if (open > 0.5 && t < 5 && B.tick(8)) B.puff('fire', [(rnd(t * 3) - 0.5) * 0.6, 0.05, (rnd(t * 5) - 0.5) * 0.6], 0.6); };
    },
  },
  /* 브란: 온몸으로 증기를 뿜다가 굴뚝 불을 거꾸로 터뜨려 날아오른다 */
  brn_colossus: {
    act: hold([[0, 'idle', 0], [0.8, 'roar', 0.4], [1.6, 'roar', 0.8], [2.4, 'kneel', 0.4], [3.6, 'kneel', 0.55], [3.9, 'jumpUp', 0.5], [4.3, 'idle', 0.3]]),
    body: (t) => ({ up: (t > 2.2 && t < 3.9 ? Math.abs(Math.sin(t * 40)) * 0.008 : 0) + 7 * Math.max(0, (t - 3.8) / 1.2) ** 2.3, spin: 0.5 * S(4, 5, t) }),
    build: (g) => {
      const jets = kid(g), cone = turn([[0.13, 0], [0.16, -0.12], [0.09, -0.45], [0, -0.95]], 16), f = [-0.17, 0.17].map((x) => [mesh(jets, cone, light(0xff7a22, 0.85, 2), [x, 0.08, -0.02]), mesh(jets, cone.clone().scale(0.5, 0.6, 0.5), light(0xffe2a0, 0.9, 2.4), [x, 0.08, -0.02])]).flat(), scorch = mesh(g, pond(0.75), fading(light(0xff6a1a, 0.5, 1.4)), [0, Y, 0]);
      return (t, B) => { const up = 7 * Math.max(0, (Math.min(5, t) - 3.8) / 1.2) ** 2.3, on = 0.35 * S(2.2, 2.8, t) + 0.65 * S(3.5, 3.9, t); jets.position.y = up; jets.visible = t < 5; f.forEach((q, i) => size(q, on * (1 + 0.12 * Math.sin(t * 60 + i)), on * (t < 3.8 ? 0.15 : 1.15 + 0.2 * Math.sin(t * 47 + i)), on)); size(scorch, on * (1 - S(4.2, 5.2, t))); if (t < 3.8 && B.tick(t > 2.2 ? 12 : 7)) { const e = rnd(t * 11) > 0.5 ? 1 : -1; B.puff('smoke', [e * 0.3, 0.75, -0.15], 0.6); } if (t > 2.2 && t < 4.6 && B.tick(16)) { const a = rnd(t * 5) * 6.3; B.puff('smoke', [Math.cos(a) * 0.55, 0.05, Math.sin(a) * 0.55], 0.9); } if (t > 2.4 && t < 5 && B.tick(20)) B.puff('fire', [(rnd(t * 7) - 0.5) * 0.4, t < 3.8 ? 1.12 : up - 0.1, -0.12], t < 3.8 ? 0.5 : 1.1); };
    },
  },
  /* 로코: 발밑에 선로가 깔리고, 기적을 길게 두 번 울린 뒤 김을 뿜으며 선로를 타고 미끄러져 떠난다 */
  lc_hero: {
    act: hold([[0, 'idle', 0], [0.45, 'roar', 0.3], [1.05, 'roar', 0.7], [1.6, 'idle', 0.5], [2.1, 'roar', 0.3], [2.7, 'roar', 0.7], [3.3, 'shieldIdle', 0.3], [4.4, 'shieldIdle', 1.4]], locoHome),
    body: (t) => ({ fwd: 3.2 * Math.max(0, (t - 3.85) / 1.15) ** 2.2, melt: S(4.45, 4.95, t), flash: 0.5 * S(4.3, 4.9, t) }),
    build: (g) => {
      const track = kid(g, [0, 0, -0.5]), iron = solid(0x3a3835, 0.5, 0.8), tie = solid(0x4a3524, 0.9), L = 4.1, mist = mesh(g, pond(0.9), fading(veil(0xe8e4dc, 0.55)), [0, Y * 2, 0]);
      for (const x of [-0.2, 0.2]) { mesh(track, soft(0.045, 0.05, L, 0.012), iron, [x, 0.045, L / 2]); mesh(track, soft(0.075, 0.014, L, 0.005), iron, [x, 0.016, L / 2]); }
      for (let i = 0; i < 14; i++) mesh(track, soft(0.62, 0.03, 0.1, 0.01), tie, [0, 0.012, 0.12 + i * 0.3], [0, (rnd(i) - 0.5) * 0.06, 0]);
      return (t, B) => { const fwd = 3.2 * Math.max(0, (Math.min(5, t) - 3.85) / 1.15) ** 2.2, out = 1 - S(5, 5.6, t); size(track, out, out, S(0.15, 1.3, t) * (0.999 + 0.001 * out)); size(mist, (0.5 * S(3, 3.8, t) + 0.7 * S(3.8, 4.8, t)) * out, 1, (0.5 * S(3, 3.8, t) + 1.6 * S(3.8, 4.8, t)) * out); mist.position.z = fwd * 0.4;
        for (const at of [0.5, 2.15]) if (B.hit(at)) for (let i = 0; i < 5; i++) B.puff('smoke', [0.1 + i * 0.03, 0.95 + i * 0.02, -0.14], 0.5);
        if (B.hit(0.3)) for (const x of [-0.2, 0.2]) B.puff('spark', [x, 0.05, 0.2], 0.5);
        if (t > 3.2 && t < 5 && B.tick(t > 3.85 ? 26 : 12)) B.puff('smoke', [(rnd(t * 9) - 0.5) * 0.5, 0.08 + rnd(t * 5) * 0.5, fwd - 0.15 - rnd(t * 3) * 0.3], 0.8 + 0.5 * S(3.8, 4.6, t));
        if (t > 3.85 && t < 4.9 && B.tick(18)) for (const x of [-0.2, 0.2]) B.puff('spark', [x, 0.06, fwd + 0.1], 0.5); };
    },
  },
  /* 녹스: 손 위의 검은 해를 머리 위로 올려 보내면, 그것이 부풀며 내려와 몸을 통째로 삼키고 한 점으로 오므라든다 */
  nox_hero: {
    act: noxHome,
    body: (t) => ({ up: 0.05 * S(2.4, 4, t), melt: S(4.2, 4.75, t) }),
    build: (g) => {
      const pool = mesh(g, pond(0.95, 0.7), fading(veil(0x05030a, 0.85)), [0, Y, 0]), rim = mesh(g, flat(0.97, 0.945, 64), light(0xffa040, 0.8, 1.6), [0, Y * 1.5, 0]), rim2 = mesh(g, flat(0.85, 0.835, 64), light(0x9a70ff, 0.7, 1.5), [0, Y * 1.6, 0]);
      const sun = kid(g, [0, 1.36, 0]), rays = kid(sun); mesh(sun, ball(1, 1, 1, 36), new THREE.MeshBasicMaterial({ color: 0x020204 })); const back = (m: THREE.MeshBasicMaterial) => { m.side = THREE.BackSide; return m; }; /* 뒷면만 그려야 검은 알 둘레로만 빛이 샌다 */ mesh(sun, ball(1.05, 1.05, 1.05, 36), back(light(0xffb060, 0.9, 2.2))); const haze = mesh(sun, ball(1.16, 1.16, 1.16, 28), back(light(0xff8a30, 0.1, 1.4)));
      for (let i = 0; i < 44; i++) { const y = 1 - 2 * (i + 0.5) / 44, a = i * 2.399963, q = Math.sqrt(1 - y * y), L = 0.18 + 0.75 * rnd(i) ** 2, c = mesh(rays, new THREE.ConeGeometry(0.022, L, 4).translate(0, 0.98 + L / 2, 0), light(i % 4 ? 0xffa848 : 0xffe6c0, 0.6, 1.7)); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q)); }
      return (t, B) => { const on = S(1.25, 1.75, t), down = S(2.3, 4.25, t), end = S(4.6, 5.05, t), out = 1 - S(5, 5.6, t), gr = S(0.3, 1.6, t) * out;
        size(sun, (0.085 * on + 0.6 * down) * (1 - end)); sun.position.y = 1.36 - 0.8 * down; rays.rotation.set(t * 0.2, t * 0.35, 0); rays.scale.setScalar(1 + 0.05 * Math.sin(t * 7) + 0.5 * end); haze.scale.setScalar(1 + 0.03 * Math.sin(t * 3.1));
        size(pool, gr * (1 - 0.5 * end)); size(rim, gr * (1 - 0.5 * end) * (1 + 0.015 * Math.sin(t * 4))); size(rim2, gr * (1 - 0.5 * end)); rim2.rotation.y = t * 0.3;
        if (t > 2.3 && t < 4.6 && B.tick(5)) { const a = rnd(t * 7) * 6.3; B.puff('smoke', [Math.cos(a) * 0.7, 0.04, Math.sin(a) * 0.7], 0.3); } if (B.hit(5)) for (let i = 0; i < 6; i++) B.puff('spark', [0, 0.56, 0], 0.5); };
    },
  },
  /* 베스파: 발밑에서 분홍 신경 줄기와 포자가 올라와 고치로 감싸고, 닫힌 고치가 풀리며 유충 빛들이 위로 흩어진다 */
  ves_hero: {
    act: vesHome,
    body: (t) => ({ up: 0.03 * S(2, 3.6, t), melt: S(4.0, 4.5, t), flash: 0.4 * S(3.6, 4.2, t) }),
    build: (g) => {
      const pool = mesh(g, pond(0.85, 0.45), fading(veil(0x3a0c24, 0.8)), [0, Y, 0]), glow = mesh(g, pond(0.8), fading(light(0xff4fa5, 0.55, 1.5)), [0, Y * 1.5, 0]), roots = mesh(g, cracks(13, 0.95, 21, 0.02), light(0xff5fb0, 0.9, 1.9), [0, Y * 2, 0]);
      // 줄기: 땅 둘레에서 솟아 몸을 감아 돌며 머리 위에서 모인다
      const R = (u: number) => 0.4 * Math.sin(Math.min(1, 0.2 + u * 0.8) * PI) ** 0.62 + 0.02, wine = solid(0x7a2342, 0.55, 0, { emissive: 0xff3d92, emissiveIntensity: 0.22 }), hot = light(0xff6fb8, 0.95, 2.2);
      const stems = Array.from({ length: 14 }, (_, i) => { const thin = i % 2 === 1, dir = i % 4 < 2 ? 1 : -1, pts = Array.from({ length: 26 }, (_, k) => { const u = k / 25, a = i / 14 * PI * 2 + dir * u * (1.5 + 0.7 * rnd(i)) + 0.12 * Math.sin(u * 11 + i), r = R(u) * (thin ? 1.02 : 1); return new THREE.Vector3(Math.cos(a) * r, u * 1.2, Math.sin(a) * r); }), geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, thin ? 0.006 : 0.013, 6); return { m: mesh(g, geo, thin ? hot : wine), n: geo.index!.count, late: 0.12 * rnd(i + 5) }; });
      // 고치의 막: 줄기를 따라 아래에서 위로 차오른다
      const skinG = turn(Array.from({ length: 25 }, (_, i): [number, number] => [R(i / 24) * 0.97, i / 24 * 1.2]), 40, 3), n = skinG.index ? skinG.index.count : skinG.attributes.position.count, film = mesh(g, skinG, veil(0xa03262, 0.62)), inner = mesh(g, skinG.clone().scale(0.94, 0.99, 0.94), light(0xff4fa0, 0.22, 1.3)); void n;
      const larva = ball(0.011, 0.011, 0.026, 8), lights = Array.from({ length: 54 }, (_, i) => mesh(g, larva, light(i % 3 ? 0xff7fbe : 0xffd2e4, 0.95, 2.4))), motes = Array.from({ length: 26 }, (_, i) => mesh(g, ball(0.009 + 0.008 * rnd(i), undefined, undefined, 6), light(0xff86c4, 0.75, 1.8)));
      const at = (i: number, e: number, o: THREE.Vector3) => { const a = i * 2.399963 + e * (1.6 + rnd(i)) * (i % 2 ? 1 : -1), y0 = 0.08 + 1.05 * rnd(i + 3), r = R(y0 / 1.2) * (1 - 0.25 * e) + (0.25 + 0.5 * rnd(i + 11)) * e * e + 0.05 * Math.sin(e * 9 + i); return o.set(Math.cos(a) * r, y0 + (1.1 + 1.3 * rnd(i + 7)) * e ** 1.5, Math.sin(a) * r); }, q = new THREE.Vector3();
      return (t, B) => { const out = 1 - S(5, 5.6, t), rise = S(0.4, 3.0, t), fill = S(1.5, 3.5, t), burst = S(4.3, 5.0, t), beat = 1 + 0.02 * Math.sin(t * 8) * S(3, 3.6, t) - 0.08 * S(3.7, 4.2, t);
        size(pool, S(0.1, 1.2, t) * out); size(glow, S(0.2, 1.4, t) * out * (1 + 0.04 * Math.sin(t * 5))); size(roots, S(0.1, 1.0, t) * out);
        for (const s of stems) { s.m.geometry.setDrawRange(0, Math.floor(s.n * Math.min(1, Math.max(0, rise * 1.13 - s.late)) / 3) * 3); size(s.m, beat * (1 - burst) + 0.0001, 1 - 0.75 * burst); }
        for (const f of [film, inner]) { size(f, beat * (1 - 0.6 * burst), Math.max(0.001, fill) * (1 - 0.35 * burst)); f.visible = fill > 0.01 && burst < 0.99; } (film.material as THREE.MeshBasicMaterial).opacity = (0.3 + 0.55 * S(2.8, 4.0, t)) * (1 - burst); (inner.material as THREE.MeshBasicMaterial).opacity = (0.16 + 0.3 * S(3, 4.1, t)) * (1 - burst);
        lights.forEach((m, i) => { const e = Math.min(1, Math.max(0, (t - 4.15 - 0.35 * rnd(i + 2)) / 1.25)), k = S(3.3, 4.0, t) * (1 - S(0.6, 1, e)); at(i, e, m.position); at(i, Math.min(1.1, e + 0.04), q); if (e > 0) m.lookAt(q.applyMatrix4(g.matrixWorld)); size(m, k * (1 + 0.25 * Math.sin(t * 13 + i)), k, k * (1 + 1.6 * Math.min(1, e * 4))); });
        motes.forEach((m, i) => { const e = fr(t * (0.22 + 0.16 * rnd(i)) + rnd(i + 9)), a = i * 2.4 + t * 0.5, r = 0.3 + 0.45 * rnd(i + 4); m.position.set(Math.cos(a) * r, 0.03 + 1.25 * e, Math.sin(a) * r); size(m, S(0.5, 1.6, t) * Math.sin(e * PI) * out); });
        if (B.hit(0.5)) for (let i = 0; i < 4; i++) B.puff('smoke', [rnd(i) - 0.5, 0.04, rnd(i + 4) - 0.5], 0.3); if (t > 4.2 && t < 5.2 && B.tick(14)) B.puff('spark', [(rnd(t * 9) - 0.5) * 0.5, 0.3 + rnd(t * 5) * 0.9, (rnd(t * 7) - 0.5) * 0.5], 0.4); };
    },
  },
  /* 루엔: 무릎을 꿇고 땅에 손을 얹으면 덩굴이 몸을 감아 오르고, 큰 꽃잎이 그를 감싸 봉오리로 닫힌 뒤 꽃가루를 남기고 땅으로 든다 */
  ru_hero: {
    act: hold([[0, 'idle', 0], [0.9, 'kneel', 0.5], [4.2, 'kneel', 0.62]], { point: () => [1, 1.5, 0] }),
    body: (t) => ({ melt: S(3.95, 4.4, t), size: 1 - 0.12 * S(3.6, 4.4, t), flash: 0.35 * S(3.7, 4.3, t) }),
    build: (g) => {
      const moss = mesh(g, pond(1.0, 0.5), fading(veil(0x4f8a34, 0.7)), [0, Y, 0]), rim = mesh(g, flat(1.0, 0.965, 64), light(0xf5b83d, 0.75, 1.6), [0, Y * 1.5, 0]), glow = mesh(g, beam(0.4, 0.62, 1.2), beamMat(0xf5b83d, 0.4, 1.3));
      const green = solid(0x4f9a3c, 0.7), vines = [0, 1, 2].map((i) => { const pts = Array.from({ length: 40 }, (_, k) => { const u = k / 39, a = i * 2.1 + u * 7.5 * (i === 1 ? -1 : 1), r = 0.36 - 0.14 * u + 0.03 * Math.sin(u * 9 + i); return new THREE.Vector3(Math.cos(a) * r, u * (0.85 + 0.08 * i), Math.sin(a) * r); }), geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, 0.017, 6); return { m: mesh(g, geo, green), n: geo.index!.count, pts }; });
      const leaf = solid(0x8fd468, 0.6, 0, { side: THREE.DoubleSide }), sprigs = vines.flatMap((q, i) => [5, 11, 17, 23, 29, 35].map((k) => { const p = q.pts[k], o = mesh(g, leafGeo(0.13, 0.055, 0.3), leaf, [p.x, p.y, p.z], [-0.5, Math.atan2(p.x, p.z), 0]); o.userData.at = k / 39 + i * 0.01; return o; }));
      const bud = kid(g), skin = solid(0x7cc455, 0.55, 0, { side: THREE.DoubleSide, emissive: 0x3a6a1e, emissiveIntensity: 0.35 }), inner = solid(0xf5b83d, 0.5, 0, { side: THREE.DoubleSide, emissive: 0xf59a20, emissiveIntensity: 0.5 }), pg = leafGeo(1.22, 0.5, -0.36, 1, 14), pg2 = leafGeo(0.95, 0.4, -0.4, 1, 14);
      const petals = Array.from({ length: 11 }, (_, i) => { const in2 = i >= 6, a = in2 ? (i - 6) / 5 * PI * 2 + 0.3 : i / 6 * PI * 2, h = kid(bud); h.rotation.y = a; const o = mesh(h, in2 ? pg2 : pg, in2 ? inner : skin, [0, 0.01, in2 ? 0.24 : 0.36]); return { o, in2 }; });
      return (t, B) => { const out = 1 - S(5, 5.5, t), sink = 1 - S(4.55, 5, t), up = S(0.7, 2.9, t), born = S(1.5, 2.5, t), shut = S(2.6, 4.1, t);
        size(moss, S(0.5, 1.6, t) * out); size(rim, S(0.5, 1.6, t) * out * (1 + 0.012 * Math.sin(t * 4))); size(glow, shut * sink, (0.3 + 0.7 * shut) * sink);
        vines.forEach((q, i) => { q.m.geometry.setDrawRange(0, Math.floor(q.n * Math.min(1, up * (1.08 - 0.06 * i)) / 3) * 3); size(q.m, sink, sink * sink); }); for (const o of sprigs) size(o, S(o.userData.at, o.userData.at + 0.12, up * 1.05) * sink);
        petals.forEach(({ o, in2 }, i) => { const k = in2 ? S(0.15, 1, shut) : shut; o.rotation.x = -(0.12 + (in2 ? 1.32 : 1.4) * k) + 0.03 * Math.sin(t * 2.3 + i) * (1 - k); }); size(bud, 0.84 * born * sink * (1 + 0.03 * Math.sin(t * 5) * shut), 0.84 * born * sink * sink);
        if (B.hit(0.9)) for (let i = 0; i < 4; i++) B.puff('smoke', [0.2 + rnd(i) * 0.2, 0.04, 0.25 + rnd(i + 3) * 0.2], 0.35);
        if (t > 2.6 && t < 5 && B.tick(t > 4.4 ? 22 : 7)) { const a = rnd(t * 7) * 6.3, r = 0.2 + 0.5 * rnd(t * 3); B.puff('spark', [Math.cos(a) * r, 0.2 + rnd(t * 11) * (t > 4.4 ? 0.5 : 1.1), Math.sin(a) * r], 0.4); } };
    },
  },
  /* 케흐트: 등줄기로 금이 가고 연둣빛이 샌다. 새 몸은 발밑 땅 틈으로 빠져나가고, 선 채 남은 빈 허물이 위에서부터 바스러진다 */
  kt_hero: {
    turn: 2.2,
    act: kechtHome,
    body: (t) => ({ up: -1.15 * S(2.75, 3.75, t), melt: S(3.6, 3.8, t), size: 1 - 0.06 * S(2.4, 2.8, t) }),
    build: (g) => {
      const husk = standingHusk(), rift = mesh(g, cracks(9, 0.62, 13, 0.07), new THREE.MeshBasicMaterial({ color: 0x0c0a06, side: THREE.DoubleSide }), [0, Y * 1.6, 0]), vein = mesh(g, cracks(9, 0.66, 13, 0.03), light(0x74f02a, 0.95, 2), [0, Y * 2, 0]), pool = mesh(g, pond(0.6), fading(light(0x5fd020, 0.45)), [0, Y, 0]); g.add(husk.root);
      return (t, B) => { const on = S(2.45, 2.8, t), fall = S(4.0, 5.35, t), out = 1 - S(5.1, 5.7, t), gap = S(1.6, 2.9, t) * (1 - S(3.8, 4.5, t));
        size(husk.root, on * (1.0 + 0.02 * Math.sin(t * 3)), 0.5 * on + 0.5 * S(2.45, 2.7, t)); husk.set(t, 0.75 - 0.35 * S(3, 3.8, t), fall, 1.8 - 1.5 * S(3, 3.9, t)); husk.root.visible = on > 0.01 && t < 5.6; size(rift, gap); size(vein, gap * out); size(pool, S(0.8, 2.6, t) * (1 - S(3.4, 4.2, t)));
        for (const at of [1.7, 2.4]) if (B.hit(at)) for (let i = 0; i < 3; i++) B.puff('smoke', [rnd(i) * 0.4 - 0.2, 0.05, rnd(i + 3) * 0.4 - 0.2], 0.35); if (t > 2.8 && t < 3.7 && B.tick(9)) B.puff('smoke', [(rnd(t * 7) - 0.5) * 0.6, 0.04, (rnd(t * 5) - 0.5) * 0.6], 0.4); if (t > 4.2 && t < 5.2 && B.tick(12)) B.puff('smoke', [(rnd(t * 9) - 0.5) * 0.5, 0.1 + 0.5 * rnd(t * 3), (rnd(t * 11) - 0.5) * 0.4], 0.35); };
    },
  },
  /* 야누: 두 손을 벌리면 땅에서 그의 머리를 닮은 큰 결정 두 쪽이 솟는다. 하나는 이 세계의 돌, 하나는 저 세계의 자홍빛. 두 쪽이 그를 품고 닫히면 갈라진 틈의 빛만 남았다가 가늘어져 사라진다 */
  jn_hero: {
    turn: -1.25,
    act: januHome,
    body: (t) => ({ up: 0.07 * S(1.2, 2.8, t), flash: 0.7 * S(3.0, 3.8, t), melt: S(3.75, 4.1, t) }),
    build: (g) => {
      const r = 0.47, h = 1.78, sink = 0.36, seam = seamOf(r, h), stone = solid(0x3f3a36, 0.62, 0.15, { flatShading: true, emissive: 0x0a4a70, emissiveIntensity: 0.25 }), far = solid(0xff4fc4, 0.25, 0.1, { flatShading: true, transparent: true, opacity: 0.62, emissive: 0xd81e98, emissiveIntensity: 0.55, depthWrite: true });
      const halves = ([1, -1] as const).map((s) => { const o = kid(g), c = s > 0 ? 0x38c8ff : 0xff5cc8; mesh(o, shellOf(s, r, h), s > 0 ? stone : far); mesh(o, seam.edge.clone(), light(c, 1, 2.4)); const f = mesh(o, seam.face.clone(), fading(light(c, 0.55, 1.7))); for (const q of [0.74, 0.46]) mesh(o, seam.edge.clone().translate(0, -h * 0.58, 0).scale(q, q, q).translate(0, h * 0.58, 0), light(c, 0.7 * q, 1.8)); return { o, s, f }; });
      const line = mesh(g, seam.edge, light(0xbfefff, 1, 2.6)), veilF = mesh(g, seam.face, fading(light(0x58d0ff, 0.8, 1.8)));
      // 땅: 조금 어긋나 겹친 두 세계의 둥근 자리
      const spots = ([[0x2fc0ff, 1], [0xff4fc4, -1]] as const).map(([c, s]) => { const o = kid(g, [0.1 * s, Y * (s > 0 ? 1 : 1.4), 0]); mesh(o, pond(0.82), fading(light(c, 0.5))); mesh(o, flat(0.8, 0.782, 72), light(c, 0.95, 1.8)); mesh(o, flat(0.6, 0.592, 64), light(c, 0.7, 1.5)); return o; }), rift = mesh(g, cracks(9, 0.9, 21, 0.03), light(0x9fe6ff, 0.9, 1.8), [0, Y * 2, 0]);
      const chips = Array.from({ length: 10 }, (_, i) => { const s = i % 2 ? 1 : -1; return mesh(g, new THREE.OctahedronGeometry(0.03 + 0.02 * rnd(i)).scale(0.55, 1.5, 0.55), s > 0 ? solid(0x57514b, 0.6, 0.1, { flatShading: true }) : light(0xff4fc4, 0.9, 1.6)); });
      return (t, B) => {
        const up = S(0.7, 1.9, t), shut = S(2.75, 3.75, t) ** 1.5, thin = S(4.2, 4.65, t), end = S(4.75, 5.35, t), shake = 0.006 * Math.sin(t * 40) * S(3.7, 3.76, t) * S(4, 3.85, t);
        halves.forEach(({ o, s, f }, i) => { const u = S(0.7 + 0.18 * i, 1.8 + 0.18 * i, t); o.visible = u > 0.001 && thin < 0.999; o.position.set(s * (0.6 * (1 - shut) + 0.004 + shake), -sink - (1 - u) * 1.6 + 0.02 * Math.sin(t * 2 + i * 2) * u * (1 - shut) + 0.025 * i * (1 - shut), 0); o.rotation.z = -s * 0.16 * (1 - shut) * u; o.scale.set(Math.max(0.001, 1 - thin), 1, 1); (f.material as THREE.MeshBasicMaterial).opacity = 0.25 + 0.45 * S(1.4, 3.4, t); });
        const lit = S(3.5, 3.85, t) * (1 - end); for (const q of [line, veilF]) { q.visible = lit > 0.01; q.position.y = -sink + end * 0.5; q.scale.set(1 + thin, 1 - 0.6 * end, Math.max(0.001, (1 - thin * 0.55) * (1 - end))); } (line.material as THREE.MeshBasicMaterial).opacity = lit; (veilF.material as THREE.MeshBasicMaterial).opacity = 0.75 * thin * (1 - end);
        spots.forEach((o, i) => { const s = i ? -1 : 1, z = S(0.1 + 0.15 * i, 1.1 + 0.15 * i, t) * (1 - S(4.7, 5.4, t)); size(o, z); o.position.x = 0.1 * s * (1 - shut) * (1 + 0.8 * up); o.rotation.y = t * 0.3 * s; }); size(rift, up * (1 - S(4.6, 5.2, t)));
        chips.forEach((m, i) => { const a = i * 2.4 + t * (i % 2 ? 0.7 : -0.7), R = (0.95 - 0.35 * shut) * (0.75 + 0.3 * rnd(i + 3)), z = S(1 + 0.08 * i, 1.8 + 0.08 * i, t) * (1 - S(4.1, 4.5, t)); m.position.set(Math.cos(a) * R, (0.2 + 1.0 * rnd(i + 7)) * S(0.9, 2.4, t) + 0.03 * Math.sin(t * 2.5 + i), Math.sin(a) * R); m.rotation.y = t * 1.5 + i; size(m, z); });
        if (B.hit(0.9) || B.hit(1.1)) for (let i = 0; i < 4; i++) B.puff('smoke', [(i % 2 ? 1 : -1) * (0.65 + 0.2 * rnd(i)), 0.05, rnd(i + 4) * 0.5 - 0.25], 0.4); if (B.hit(3.72)) for (let i = 0; i < 7; i++) B.puff('spark', [0.06 * (rnd(i) - 0.5), 0.2 + i * 0.16, 0.3], 0.5); if (t > 4.2 && t < 5.1 && B.tick(12)) B.puff('spark', [(rnd(t * 9) - 0.5) * 0.3, 0.2 + rnd(t * 5) * 1.1, (rnd(t * 7) - 0.5) * 0.4], 0.35);
      };
    },
  },
  /* 아이언클레드 */
  /* 아이언클레드: 경례를 올린 채 서 있으면 여섯 장의 철벽이 땅을 밀고 솟아 안으로 닫히고, 벙커째 땅속으로 내려간다 */
  icl_hero: {
    turn: -1.3,
    act: ironcladHome,
    body: (t) => ({ up: -1.5 * S(4.0, 4.95, t) ** 1.4 }),
    build: (g) => {
      const N = 6, sec: [number, number][] = [[1, 0.5], [0.94, 1], [-0.94, 1], [-1, 0.5], [-1, -0.5], [-0.94, -1], [0.94, -1], [1, -0.5]], R = 0.56, wide = (r: number) => r * Math.tan(PI / N) * 1.04, wall: [number, number][] = [[0, 0], [0.02, 0.36], [0.02, 0.74], [-0.1, 1.0], [-0.32, 1.2], [-0.5, 1.255]];
      const plate = (a: number, b: number, off: number, th: number, k: number, k2 = k): THREE.BufferGeometry => { const seg = 14, pts: P3[] = [], sz: [number, number][] = [], at = (y: number): [number, number] => { for (let i = 1; i < wall.length; i++) if (y <= wall[i][1] || i === wall.length - 1) { const [x0, y0] = wall[i - 1], [x1, y1] = wall[i], u = (y - y0) / (y1 - y0); return [x0 + (x1 - x0) * u, y]; } return [0, y]; }; for (let i = 0; i <= seg; i++) { const u = i / seg, [x, y] = at(a + (b - a) * u); pts.push([0, y, x + off]); sz.push([Math.max(0.012, wide(R + x) * (k + (k2 - k) * u)), th]); } return sweep(pts, sz, { seg: 22, sec, up: [0, 0, 1], crease: 0.4 }).toNonIndexed(); };
      const steel = solid(0x5f666d, 0.5, 0.75), dark = solid(0x24282d, 0.6, 0.6), orange = solid(0xc8701c, 0.6, 0.2), lamp = light(0xffa03c, 1, 3), hot = light(0xff8a2a, 0.9, 2);
      const petals = Array.from({ length: N }, (_, i) => { const turnY = kid(g), o = kid(turnY, [0, 0, R]); turnY.rotation.y = (i + 0.5) / N * PI * 2; mesh(o, plate(0, 1.255, 0, 0.022, 1), dark); mesh(o, plate(0.08, 0.7, 0.026, 0.016, 0.8), steel); mesh(o, plate(0.8, 1.16, 0.024, 0.014, 0.76, 0.7), steel); mesh(o, plate(0.52, 0.6, 0.044, 0.01, 0.62), i % 2 ? orange : dark); mesh(o, plate(0.16, 0.2, 0.044, 0.01, 0.5), orange); mesh(o, soft(0.05, 0.035, 0.03, 0.008), lamp, [0, 0.9, 0.0]); for (const s of [1, -1]) mesh(o, turn([[0.028, 0], [0.028, 0.34], [0.016, 0.345], [0.016, 0.6]], 10, 0.5), dark, [s * 0.17, 0.04, -0.03]); return o; });
      const pit = mesh(g, pond(0.9, 0.62), fading(veil(0x14100c, 0.85)), [0, Y, 0]), crack = mesh(g, cracks(12, 1.25, 17, 0.03), veil(0x1c1612, 0.85), [0, Y * 1.5, 0]), glow = mesh(g, pond(0.8), fading(light(0xffa03c, 0.4)), [0, Y * 2, 0]), warn = kid(g, [0, Y * 2.4, 0]); for (let i = 0; i < 12; i++) mesh(warn, new THREE.RingGeometry(0.78, 0.84, 6, 1, i / 12 * PI * 2, 0.3).rotateX(-PI / 2), hot);
      const seal = mesh(g, ball(0.07, 0.05, 0.07, 12), lamp, [0, 1.26, 0]), beams = kid(g, [0, 1.27, 0]); for (const s of [0, PI]) mesh(beams, beam(0.02, 0.13, 0.75).rotateZ(PI / 2), beamMat(0xffa03c, 0.5), [0, 0, 0], [0, s, 0]);
      return (t, B) => {
        const rise = S(1.0, 1.75, t), shut = S(2.6, 3.35, t) ** 1.6, down = 1.5 * S(4.0, 4.95, t) ** 1.4, end = S(5.0, 5.7, t), jolt = S(3.33, 3.36, t) * Math.exp(-Math.max(0, t - 3.36) * 9);
        petals.forEach((o, i) => { const u = S(0.95 + i * 0.05, 1.6 + i * 0.05, t); o.position.y = -1.45 * (1 - u) - down + 0.015 * jolt * Math.sin(t * 70 + i); o.rotation.x = 0.52 * (1 - shut) * (0.35 + 0.65 * u) - 0.02 * jolt; o.visible = t > 0.9 && t < 5.05; });
        const open = S(0.6, 1.1, t) * (1 - end); size(pit, open); size(crack, open); size(warn, S(0.35, 0.7, t) * (1 - S(4.6, 5.1, t))); warn.rotation.y = t * 0.5; warn.visible = warn.visible && fr(t * 2.4) < 0.68; size(glow, S(0.5, 1, t) * (1 - end) * (0.8 + 0.2 * Math.sin(t * 9)));
        const on = S(3.35, 3.45, t) * (1 - S(4.8, 5, t)); size(seal, on); size(beams, on); beams.rotation.y = t * 5; seal.position.y = 1.26 - down; beams.position.y = 1.27 - down;
        if (B.hit(0.95)) for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; B.puff('smoke', [Math.sin(a) * 0.65, 0.04, Math.cos(a) * 0.65], 0.4); } if (rise > 0 && t < 1.75 && B.tick(16)) { const a = rnd(t * 7) * PI * 2; B.puff('spark', [Math.sin(a) * 0.6, 0.05, Math.cos(a) * 0.6], 0.35); }
        if (B.hit(3.35)) for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; B.puff(i % 2 ? 'spark' : 'smoke', [Math.sin(a) * 0.4, i % 2 ? 1.1 : 0.05, Math.cos(a) * 0.4], 0.4); } if (t > 4 && t < 4.95 && B.tick(18)) { const a = rnd(t * 5) * PI * 2; B.puff('smoke', [Math.sin(a) * 0.7, 0.03, Math.cos(a) * 0.7], 0.45); }
      };
    },
  },
  /* 미로: 손끝으로 발밑을 찍으면 별밤 종이가 네모로 펼쳐지고 네 귀가 꽃잎처럼 자란다. 네 자락이 일어서 그를 뿔 모양으로 접어 닫고, 뿔은 다시 납작하게 두 번 접혀 별 하나로 사라진다 */
  mr_hero: {
    turn: -1.25,
    act: miroHome,
    body: (t) => ({ flash: 0.6 * S(2.9, 3.5, t), size: 1 - 0.35 * S(3.35, 3.95, t), melt: S(3.45, 3.95, t) }),
    build: (g) => {
      const a = 0.5, L = 1.36, lean = PI / 2 + Math.asin(a / L), base = kid(g, [0, Y * 2, 0]), cone = kid(base), dark = (): THREE.ShaderMaterial => voidPaper({ alpha: 0.72, w: 0.0055, stars: 24 });
      // 자락 한 폭: 가운데와 양옆에 결이 잡힌 세모. 밑동에서 끝으로 다섯 단
      const flap = voidGeo(foldGrid(Array.from({ length: 6 }, (_, r) => Array.from({ length: 5 }, (_, c): P3 => { const w = a * (1 - r / 5) + 0.004; return [(c / 2 - 1) * w, c === 2 ? 0.05 * (1 - r / 5) * Math.min(1, r) : 0, r / 5 * L]; })), { col: (c) => (c === 0 || c === 4 ? 1.2 : c === 2 ? 1 : 0.4), row: (r) => (r === 0 ? 1.1 : 0.35), diag: 0.25 }));
      const floor = mesh(cone, voidGeo(foldGrid(Array.from({ length: 5 }, (_, r) => Array.from({ length: 5 }, (_, c): P3 => [(c / 2 - 1) * a, 0, (r / 2 - 1) * a])), { col: (c) => (c % 4 ? 0.35 : 1.1), row: (r) => (r % 4 ? 0.35 : 1.1), diag: 0.5 })), dark());
      const flaps = Array.from({ length: 4 }, (_, i) => { const side = kid(cone), o = kid(side, [0, 0, a]); side.rotation.y = i * PI / 2; return { o, m: mesh(o, i ? flap.clone() : flap, dark()) }; });
      // 땅의 미로: 군데군데 끊긴 동심원이 서로 엇갈려 돈다
      const maze = [0.74, 0.92, 1.1, 1.28].map((r, i) => { const o = kid(g, [0, Y * 1.6, 0]), n = 2 + i % 2, m = light(0x35d6ea, 0.85 - 0.12 * i, 1.7); for (let k = 0; k < n; k++) { const from = k / n * PI * 2 + rnd(i * 5 + k), arc = PI * 2 / n * (0.62 + 0.2 * rnd(i + k * 3)); mesh(o, new THREE.RingGeometry(r - 0.007, r + 0.007, 40, 1, from, arc).rotateX(-PI / 2), m); if (i < 3) mesh(o, new THREE.PlaneGeometry(0.014, 0.18).rotateX(-PI / 2).translate(0, 0, r + 0.09).rotateY(from + PI / 2), m); } return o; });
      const glow = mesh(g, pond(1.35), fading(light(0x1fb4d0, 0.28)), [0, Y, 0]), star = kid(g), ray = light(0x35d6ea, 0.95, 2); for (let i = 0; i < 4; i++) mesh(star, new THREE.CircleGeometry(1, 4).scale(i % 2 ? 0.34 : 0.05, i % 2 ? 0.05 : 0.34, 1), ray, [0, 0, 0], [0, i < 2 ? 0 : PI / 2, 0]);
      return (t, B) => {
        const open = S(0.45, 0.95, t), shut = S(3.3, 3.42, t), flatX = S(3.95, 4.3, t), flatY = S(4.38, 4.75, t), end = S(4.7, 5.4, t);
        cone.visible = t > 0.45 && flatY < 0.995; cone.scale.set(open * (1 - 0.97 * flatX), Math.max(0.02, 1 - 0.97 * flatY), open * (1 - 0.35 * flatX)); cone.position.y = 0.62 * flatY; cone.rotation.y = PI / 4 * (1 - open) + 0.012 * Math.sin(t * 50) * bellAt(3.42, 0.08, t);
        flaps.forEach(({ o, m }, i) => { const d = 0.09 * i, out = S(0.8 + d, 1.45 + d, t), up = S(1.75 + d, 3.32 + d * 0.3, t) ** 1.35; o.visible = out > 0.005; m.scale.set(1, 1, Math.max(0.01, out)); o.rotation.x = -(0.05 * Math.sin(t * 3 + i) * out * (1 - up) + 0.04 + (lean - 0.04) * up); const U = (m.material as THREE.ShaderMaterial).uniforms; U.uTime.value = t; U.uHot.value = 0.35 * shut + 0.6 * bellAt(3.42, 0.1, t) + 0.5 * flatX; });
        const F = (floor.material as THREE.ShaderMaterial).uniforms; F.uTime.value = t; F.uHot.value = 0.8 * bellAt(0.5, 0.15, t);
        maze.forEach((o, i) => { size(o, S(0.55 + 0.14 * i, 1.2 + 0.14 * i, t) * (1 - S(4.2 - 0.12 * i, 4.9 - 0.12 * i, t))); o.rotation.y = t * (i % 2 ? 0.4 : -0.3) + i; }); size(glow, open * (1 - end));
        const s = 0.35 * bellAt(0.5, 0.1, t) + 0.9 * bellAt(4.78, 0.16, t); size(star, s); star.position.set(0, t < 2 ? 0.05 : 0.62, 0); star.rotation.y = t;
        if (B.hit(0.5)) for (let i = 0; i < 4; i++) B.puff('spark', [rnd(i) * 0.4 - 0.2, 0.05, rnd(i + 4) * 0.4 - 0.2], 0.35); if (B.hit(3.42)) for (let i = 0; i < 8; i++) { const q = i / 8 * PI * 2; B.puff('spark', [Math.sin(q) * 0.5, 0.05 + 0.1 * (i % 3), Math.cos(q) * 0.5], 0.4); } if (B.hit(4.76)) for (let i = 0; i < 6; i++) B.puff('spark', [rnd(i) * 0.3 - 0.15, 0.6 + rnd(i + 2) * 0.2 - 0.1, rnd(i + 5) * 0.3 - 0.15], 0.45);
      };
    },
  },
  /* 실라: 발을 모아 서서 손끝과 앞다리로 제 몸 둘레에 실을 돌려 감는다. 고치가 땅에서 정수리까지 닫히면 안에서 금빛이 번지고, 고치는 아래부터 올올이 풀려 위로 흩어진다 */
  sl_hero: {
    turn: -1.1,
    act: sillaHome,
    body: (t) => ({ size: 1 - 0.2 * S(2.6, 3.4, t), flash: 0.5 * S(3.5, 4.0, t), melt: S(3.8, 4.2, t) }),
    build: (g) => {
      const { shell, wool } = cocoon(), nest = kid(g, [0, 0, -0.09]), skin = solid(0xe6e0d2, 0.5, 0, { emissive: 0xffa02e, emissiveIntensity: 0, side: THREE.DoubleSide }), yarn = solid(0xf6f1e6, 0.4, 0, { emissive: 0xffc46a, emissiveIntensity: 0.12 });
      const a = mesh(nest, shell, skin), b = mesh(nest, wool, yarn), nS = shell.attributes.position.count / 3, nW = wool.attributes.position.count / 3;
      // 땅에 매인 거미줄 자리와 금빛 웅덩이, 풀려 오르는 실오라기
      const net = kid(g, [0, Y, -0.09]), lm = light(0xffc060, 0.8, 1.7); for (let i = 0; i < 11; i++) { const q = i / 11 * PI * 2; mesh(net, new THREE.PlaneGeometry(0.009, 0.8).rotateX(-PI / 2).translate(0, 0, 0.4), lm, [0, 0, 0], [0, q, 0]); } for (const r of [0.2, 0.36, 0.53, 0.7]) mesh(net, new THREE.RingGeometry(r - 0.005, r + 0.004, 11, 1).rotateX(-PI / 2).rotateY(PI / 2), lm);
      const pool = mesh(g, pond(0.8), fading(light(0xff9a30, 0.5)), [0, Y * 1.5, -0.09]), fly = Array.from({ length: 16 }, (_, i) => mesh(g, new THREE.CylinderGeometry(0.0035, 0.0012, 0.16 + 0.14 * rnd(i), 4).rotateZ(0.5 * (rnd(i + 3) - 0.5)), light(i % 3 ? 0xfff0cf : 0xffb040, 0.9, 1.8)));
      return (t, B) => { const up = S(0.5, 3.75, t), off = S(4.35, 5.55, t), hot = S(3.5, 4.3, t), out = 1 - S(5.1, 5.7, t), run = (o: THREE.Mesh, n: number, u: number, v: number): void => { const from = Math.floor(n * v), to = Math.floor(n * u); o.geometry.setDrawRange(from * 3, Math.max(0, to - from) * 3); o.visible = to > from; };
        run(b, nW, up, off); run(a, nS, S(0.95, 3.95, t), S(4.3, 5.4, t)); nest.scale.setScalar(1 - 0.05 * S(3.7, 4.2, t) + 0.02 * Math.sin(t * 9) * hot); nest.rotation.y = 0.5 * off; skin.emissiveIntensity = hot * (0.75 + 0.2 * Math.sin(t * 9)); yarn.emissiveIntensity = 0.12 + 0.8 * hot;
        size(net, S(0.2, 1.1, t) * out, 1); size(pool, (0.4 * S(0.3, 1.2, t) + 0.7 * hot) * out);
        fly.forEach((f, i) => { const u = (t - 4.35 - 0.7 * rnd(i + 7)) / 0.85, q = i * 2.4 + 2.5 * u, r = 0.34 + 0.12 * u; if (u <= 0 || u >= 1) { f.visible = false; return; } f.position.set(Math.cos(q) * r, 0.15 + 0.6 * rnd(i + 11) + 0.75 * u, Math.sin(q) * r - 0.09); size(f, Math.sin(u * PI)); });
        if (t > 4.4 && t < 5.4 && B.tick(9)) B.puff('spark', [(rnd(t * 9) - 0.5) * 0.6, 0.15 + 0.85 * off, (rnd(t * 11) - 0.5) * 0.6], 0.35); };
    },
  },
  /* 세라프: 경례하고 바이저를 내린 뒤, 날개를 펴고 추진기로 땅을 밀며 비스듬히 차올라 하늘로 사라진다. 떠난 자리에 바람 고리와 비행운이 남는다 */
  srp_hero: {
    turn: -1.1,
    act: seraphHome,
    body: (t) => ({ up: 9.5 * Math.max(0, (t - 3.55) / 1.45) ** 2.3 + (t > 3 && t < 3.55 ? Math.sin(t * 62) * 0.003 : 0), tip: 0.32 * S(3.9, 4.7, t), spin: -0.9 * S(4, 5, t) }),
    build: (g) => {
      const pad = mesh(g, pond(0.55), fading(light(0xffa040, 0.55, 1.5)), [0, Y, -0.04]), wash = [0, 1, 2].map(() => mesh(g, flat(0.5, 0.455), light(0xffd9a0, 0.4), [0, Y * 1.5, 0])), trails = [-1, 1].map((e) => mesh(g, new THREE.CylinderGeometry(0.003, 0.008, 1, 6, 1, true).translate(0, 0.5, 0), light(0xffe2b8, 0.22, 1), [e * 0.42, 0.1, -0.12])), mark = mesh(g, flat(0.62, 0.6, 64), light(0xffd166, 0.5, 1.5), [0, Y, 0]), ticks = kid(g, [0, Y, 0]);
      for (let i = 0; i < 4; i++) { const h = kid(ticks); h.rotation.y = i * PI / 2; mesh(h, new THREE.PlaneGeometry(0.05, 0.14).rotateX(-PI / 2), light(0xffd166, 0.6, 1.5), [0, 0, 0.7]); }
      return (t, B) => { const on = S(2.4, 2.8, t) * 0.4 + S(3.2, 3.55, t) * 0.6, off = 1 - S(3.9, 4.7, t), up = 9.5 * Math.max(0, (Math.min(5, t) - 3.55) / 1.45) ** 2.3; size(pad, on * off * (1 + 0.06 * Math.sin(t * 60))); wash.forEach((w, i) => { const e = fr(t * 1.5 + i / 3); size(w, on * (0.5 + e * 1.9)); (w.material as THREE.MeshBasicMaterial).opacity = 0.4 * (1 - e) * off; });
        const lock = S(1.4, 2, t) * (1 - S(4.6, 5.3, t)); size(mark, lock * (1 + 0.25 * (1 - S(1.4, 2.4, t)))); size(ticks, lock); ticks.rotation.y = 0.8 * (1 - S(1.4, 2.6, t)) + 0.15 * t; trails.forEach((q) => { q.scale.set(1, Math.max(0.001, up), 1); q.visible = t > 3.8 && t < 5.7; (q.material as THREE.MeshBasicMaterial).opacity = 0.22 * S(3.8, 4.1, t) * (1 - S(4.9, 5.6, t)); });
        if (t > 2.5 && t < 4.2 && B.tick(t > 3.3 ? 20 : 7)) { const a = rnd(t * 5) * 6.3; B.puff('smoke', [Math.cos(a) * 0.45, 0.05, Math.sin(a) * 0.45], 0.5); } if (t > 3.6 && t < 5 && B.tick(16)) B.puff('fire', [0, up + 0.4, -0.12], 0.4); };
    },
  },
  /* 오드라: 두 팔을 벌려 땅을 부르면 둘레의 흙판이 꽃잎이 오므라들듯 솟아 감싸고, 그 품에 안겨 땅속으로 가라앉는다. 닫힌 봉우리가 뒤따라 내려앉고 흙무더기만 남는다 */
  odr_hero: {
    turn: -1.1,
    act: odraHome,
    body: (t) => ({ up: -1.2 * S(3.3, 4.75, t) ** 1.3 }),
    build: (g) => {
      const dirt = [0x3f2f22, 0x59432e, 0x6b5335].map((c) => solid(c, 0.92, 0, { flatShading: true })), pit = mesh(g, pond(0.66), fading(light(0xffa030, 0.6, 1.3)), [0, Y, 0]), cr = mesh(g, cracks(13, 1.1, 9, 0.03), light(0xffa52e, 0.85, 1.6), [0, Y * 2, 0]), rim = kid(g);
      const petals = Array.from({ length: 18 }, (_, i) => { const r = i < 7 ? 0 : 1, n = r ? 11 : 7, a = (i - (r ? 7 : 0)) / n * PI * 2 + r * 0.3, h = kid(g, [Math.cos(a) * (r ? 0.6 : 0.46), 0, Math.sin(a) * (r ? 0.6 : 0.46)]); h.rotation.order = 'YXZ'; h.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)); const w = r ? 0.17 : 0.2, tall = (r ? 0.62 : 0.98) * (0.86 + 0.28 * rnd(i)); mesh(h, petalGeo(w, tall, i), dirt[i % 3], [0, -0.04, 0], [0, 0, (rnd(i + 4) - 0.5) * 0.22]); return { h, r, d: 0.35 * rnd(i + 9) }; });
      for (let i = 0; i < 20; i++) { const a = i / 20 * PI * 2; mesh(rim, chunk(0.05 + 0.055 * rnd(i), i + 3), dirt[i % 3], [Math.cos(a) * (0.7 + 0.12 * rnd(i + 5)), 0.01, Math.sin(a) * (0.7 + 0.12 * rnd(i + 5))], [rnd(i) * 3, a, 0]); }
      return (t, B) => { const out = 1 - S(5.2, 5.85, t), on = S(0.6, 1.3, t); size(pit, on * (1 - S(4.2, 5, t))); size(cr, on * (1 - S(4.6, 5.4, t))); size(rim, S(0.8, 1.5, t) * out);
        for (const { h, r, d } of petals) { const up = S(1.1 + d + (r ? 0 : 0.5), 2.5 + d, t), shut = S(2.4 + d, 3.6 + d * 0.6, t), down = S(3.7 + d, 5 + d * 0.5, t); h.visible = up > 0.01 && down < 0.995; h.scale.set(1, Math.max(0.001, up), 1); h.position.y = -1.15 * down; h.rotation.x = -0.42 * (1 - shut) + (r ? 0.5 : 0.4) * shut; }
        for (const at of [0.8, 1.6, 3.5]) if (B.hit(at)) for (let i = 0; i < 7; i++) { const a = i * 0.9; B.puff('smoke', [Math.cos(a) * 0.6, 0.05, Math.sin(a) * 0.6], 0.55); } if (t > 3.6 && t < 5 && B.tick(12)) { const a = rnd(t * 5) * 6.3; B.puff('smoke', [Math.cos(a) * 0.5, 0.06, Math.sin(a) * 0.5], 0.6); } };
    },
  },
  /* 오연 */
  oy_hero: {
    // 앞에 뜬 종이 네 번 울린다. 소리 고리가 문처럼 커지고, 그 속으로 걸어 들어가며 베가 풀려 안개가 된다
    turn: -1.25,
    act: oyeonHome,
    body: (t) => ({ fwd: 0.34 * S(1.4, 4.7, t), up: 0.07 * S(2.4, 4.8, t), melt: S(3.0, 4.75, t) }),
    build: (g) => {
      const pool = mesh(g, pond(0.85, 0.1), fading(veil(0xc9d6da, 0.4)), [0, Y, 0]), glow = mesh(g, pond(0.6), fading(light(0xd8d0a0, 0.22, 1.1)), [0, Y * 1.5, 0]);
      const hoopG = ring(1, 0.018, 64, PI * 2, 6), flatG = flat(1, 0.93, 64), hoops = Array.from({ length: 8 }, (_, i) => mesh(g, hoopG, light(i % 2 ? 0x9fdcc8 : 0xefe3b0, 0.8, 1.7))), floor = Array.from({ length: 4 }, () => mesh(g, flatG, light(0xe8dcae, 0.6, 1.4), [0, Y * 2, 0.35]));
      // 풀려나가는 베 띠: 몸을 감아 돌며 위로 흩어진다
      const strips = Array.from({ length: 16 }, (_, i) => { const dir = i % 3 ? 1 : -1, pts = Array.from({ length: 9 }, (_, k): P3 => { const u = k / 8, a = dir * u * (1.5 + rnd(i)), r = 0.15 + 0.09 * u; return [Math.cos(a) * r, 0.3 * u * (0.5 + rnd(i + 3)) + 0.03 * Math.sin(u * 9 + i), Math.sin(a) * r]; }), h = kid(g); mesh(h, sweep(pts, [[0.001, 0.004], [0.0025, 0.016 + 0.012 * rnd(i + 6)], [0.002, 0.014], [0.001, 0.002]], { seg: 24, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]], up: [0, 1, 0] }), veil(i % 2 ? 0xaeb3b1 : 0x8d9291, 0.9)); return h; });
      const motes = Array.from({ length: 30 }, (_, i) => mesh(g, ball(0.008 + 0.009 * rnd(i), undefined, undefined, 6), light(i % 3 ? 0xc6dcd8 : 0xf0e4b4, 0.7, 1.5)));
      return (t, B) => { const out = 1 - S(5, 5.7, t), gone = S(3.0, 4.75, t); size(pool, S(0.1, 1.4, t) * out * (1 + 0.05 * Math.sin(t * 2))); size(glow, S(0.8, 1.6, t) * out);
        hoops.forEach((m, i) => { const at = 1 + Math.floor(i / 2) + (i % 2) * 0.16, u = (t - at) / 1.25, on = u > 0 && u < 1; m.visible = on; if (!on) return; const r = 0.1 + 0.68 * Math.sqrt(u); m.position.set(0, 0.62, 0.5 - 0.34 * u); m.scale.set(r, r, 1 + u); (m.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - u) ** 1.4; });
        floor.forEach((m, i) => { const u = (t - 1 - i) / 1.5, on = u > 0 && u < 1; m.visible = on; if (on) { m.scale.setScalar(0.15 + 1.05 * Math.sqrt(u)); (m.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - u) ** 1.5; } });
        strips.forEach((h, i) => { const u = (t - 2.8 - 1.5 * i / 16) / 1.5, on = u > 0 && u < 1; h.visible = on; if (!on) return; h.position.set(0, 0.1 + 0.75 * rnd(i + 8) + 0.75 * u ** 1.4, 0.3 * S(1.4, 4.7, t)); h.rotation.y = i * 2.4 + t * (1.2 + rnd(i)) * (i % 3 ? 1 : -1); const k = S(0, 0.25, u) * (1 - 0.6 * S(0.6, 1, u)), w = 1 + 1.1 * u; h.scale.set(k * w, k, k * w); ((h.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - S(0.45, 1, u)); });
        motes.forEach((m, i) => { const e = fr(t * (0.16 + 0.12 * rnd(i)) + rnd(i + 9)), a = i * 2.4 + t * 0.4, r = 0.12 + (0.4 + 0.3 * rnd(i + 4)) * (0.4 + 0.6 * e); m.position.set(Math.cos(a) * r, 0.05 + 1.3 * e, 0.15 + Math.sin(a) * r); size(m, (0.4 + 0.9 * gone) * S(0.6, 1.8, t) * Math.sin(e * PI) * out); });
        for (const at of [1, 2, 3, 4]) if (B.hit(at)) for (let i = 0; i < 3; i++) B.puff('smoke', [Math.cos(i * 2.1 + at) * 0.45, 0.05, 0.3 + Math.sin(i * 2.1 + at) * 0.45], 0.3); if (t > 3.1 && t < 4.9 && B.tick(12)) { const a = rnd(t * 7) * 6.3; B.puff('smoke', [Math.cos(a) * 0.18, 0.15 + rnd(t * 11) * 0.85, 0.28 + Math.sin(a) * 0.18], 0.4); } };
    },
  },
  /* 헬리아: 발밑에 해시계가 새겨지고 하늘에서 볕기둥이 내려온다. 커진 해살 고리 아래에서 발끝부터 빛이 되어 올라간다 (몸이 사라지는 것은 helia.ts 의 dawn) */
  hel_hero: {
    act: heliaHome,
    body: (t) => ({ melt: S(4.7, 4.95, t) }),
    build: (g) => {
      const dial = kid(g, [0, Y * 1.5, 0]), pool = mesh(g, pond(0.72), fading(light(0xffa43a, 0.42)), [0, Y, 0]), hand = kid(dial), ticks = kid(dial); mesh(dial, flat(0.7, 0.688, 64), light(0xffb850, 0.9, 1.7)); mesh(dial, flat(0.52, 0.514, 64), light(0xffc870, 0.7, 1.5));
      for (let i = 0; i < 24; i++) { const L = i % 6 === 0 ? 0.2 : i % 2 ? 0.05 : 0.1; mesh(ticks, new THREE.CircleGeometry(L / 2, 3).rotateZ(PI / 2).scale(i % 6 === 0 ? 0.2 : 0.16, 1, 1).rotateX(-PI / 2).translate(0, 0, -0.72 - L / 2), light(0xffb347, 0.85, 1.7), [0, 0, 0], [0, i / 24 * PI * 2, 0]); }
      mesh(hand, new THREE.PlaneGeometry(0.012, 0.5).rotateX(-PI / 2).translate(0, 0.002, -0.27), light(0xffe0a0, 0.9, 1.7));
      const col = mesh(g, beam(0.3, 0.42, 4.5), beamMat(0xff8a34, 0.36)), core = mesh(g, beam(0.1, 0.16, 4.5), beamMat(0xffb878, 0.26)), band = mesh(g, flat(0.3, 0.27, 48), light(0xffc060, 0.8, 1.8)), wide = mesh(g, flat(0.4, 0.39, 48), light(0xffb040, 0.6, 1.5));
      return (t, B) => { const on = S(0.2, 1.1, t), out = 1 - S(4.95, 5.6, t), down = S(1.5, 2.5, t), up = S(2.3, 4.7, t), k = down * out * (0.7 + 0.3 * up + 0.5 * bellAt(4.75, 0.14, t));
        size(dial, on * out); ticks.rotation.y = 0.12 * t; hand.rotation.y = -0.6 - 5.4 * S(0.8, 4.6, t); size(pool, on * out * (1 + 0.35 * down)); size(col, k, 1); size(core, k * S(2.2, 3.4, t), 1); col.position.y = core.position.y = 4.2 * (1 - down) + 3 * S(4.95, 5.6, t);
        const ring = S(2.25, 2.5, t) * (1 - S(4.6, 4.85, t)); size(band, ring * (1 + 0.05 * Math.sin(t * 9))); band.position.y = 1.22 * up + 0.02; size(wide, ring * (1 + 0.05 * Math.cos(t * 7))); wide.position.y = 1.22 * up - 0.05;
        if (t > 2.3 && t < 4.7 && B.tick(7)) { const a = rnd(t * 9) * 6.3; B.puff('spark', [Math.cos(a) * 0.2, 1.1 * up, Math.sin(a) * 0.2], 0.3); } if (B.hit(4.75)) for (let i = 0; i < 5; i++) B.puff('spark', [0, 1.1, 0], 0.5); };
    },
  },
  /* 셀린 */
  sel_hero: {
    // 홀씨가 모여들고 작은 벌레들이 기어와 둘러앉으면, 딱지날개 같은 고치가 닫혀 땅속으로 가라앉는다
    turn: -1.2,
    act: selinHome,
    body: (t) => ({ up: -1.25 * S(3.75, 4.85, t) ** 1.5, flash: 0.25 * S(3.0, 3.5, t) * (1 - S(3.7, 4.2, t)) }),
    build: (g) => {
      const pool = mesh(g, pond(0.9, 0.35), fading(veil(0x241433, 0.85)), [0, Y, 0]), glow = mesh(g, pond(0.8), fading(light(0xa45cff, 0.6, 1.5)), [0, Y * 1.5, 0]), roots = mesh(g, cracks(15, 1.0, 33, 0.02), light(0xb673ff, 0.9, 1.9), [0, Y * 2, 0]), hub = kid(g);
      const shell = [0x3c3560, 0x2f4660, 0x4a3564].map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.32, metalness: 0.35, iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 420, side: THREE.DoubleSide })), seam = light(0xc68aff, 0.95, 2.1);
      // 고치의 꽃잎: 아래에 붙은 굽은 껍질. 밖으로 누워 있다가 일어서며 서로 겹친다
      const R = (u: number) => 0.36 * Math.sin(Math.min(1, 0.18 + u * 0.82) * PI) ** 0.6 + 0.004, leaf = (w: number): THREE.BufferGeometry => { const U = 10, N = 22, pos: number[] = [], ix: number[] = []; for (let i = 0; i <= U; i++) for (let j = 0; j <= N; j++) { const u = j / N, q = i / U * 2 - 1, a = q * w * Math.min(1, (1 - u) * 5 + 0.15), r = R(u) + 0.022 * (1 - q * q) + 0.006 * Math.sin(u * 46) * (1 - q * q); pos.push(Math.sin(a) * r, u * 1.18, Math.cos(a) * r); if (i < U && j < N) { const b = i * (N + 1) + j; ix.push(b, b + N + 1, b + 1, b + 1, b + N + 1, b + N + 2); } } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(ix); o.computeVertexNormals(); return o; };
      const LG = leaf(0.52), VG = sweep(Array.from({ length: 12 }, (_, i): P3 => [0.012 * Math.sin(i * 1.7), i / 11 * 1.1, R(i / 11) + 0.026]), [[0.0035, 0.0035], [0.006, 0.005], [0.002, 0.002]], { seg: 26 }), leaves = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * PI * 2, o = kid(hub), p = kid(o); o.rotation.y = a; o.scale.set(i % 2 ? 1 : 1.07, 1, i % 2 ? 1 : 1.07); mesh(p, LG, shell[i % 3]); mesh(p, VG, seam); return { p, d: 0.32 * rnd(i + 2) }; });
      // 작은 벌레 여덟 마리
      const hull = solid(0x3a3350, 0.4, 0.3), eye = light(0xc98cff, 1, 2.4), bugs = Array.from({ length: 8 }, (_, i) => { const o = kid(g); mesh(o, ball(0.036, 0.026, 0.05, 10), hull, [0, 0.042, -0.012]); mesh(o, ball(0.022, 0.018, 0.026, 8), hull, [0, 0.036, 0.045]); for (const s of [1, -1]) mesh(o, ball(0.005, 0.005, 0.005, 6), eye, [s * 0.012, 0.042, 0.066]); mesh(o, ball(0.009, 0.006, 0.03, 6), eye, [0, 0.066, -0.014]); const legs = [0, 1, 2, 3].map((k) => { const s = k % 2 ? -1 : 1, h = kid(o, [s * 0.024, 0.04, k < 2 ? 0.022 : -0.034]); mesh(h, sweep([[0, 0, 0], [s * 0.035, 0.028, 0], [s * 0.06, -0.038, 0]], [[0.006, 0.006], [0.005, 0.005], [0.0015, 0.0015]], { seg: 6 }), hull); return h; }); return { o, legs, a: i / 8 * PI * 2 + 0.3 * rnd(i), d: 0.8 * rnd(i + 5) }; });
      const spores = Array.from({ length: 60 }, (_, i) => mesh(g, ball(0.006 + 0.009 * rnd(i), undefined, undefined, 6), light(i % 4 ? 0xb074ff : 0x7fe6c0, 0.9, 2)));
      return (t, B) => { const out = 1 - S(5.1, 5.7, t), down = S(3.75, 4.85, t) ** 1.5; size(pool, S(0.1, 1.2, t) * out); size(glow, S(0.3, 1.6, t) * out * (1 + 0.04 * Math.sin(t * 5))); size(roots, S(0.2, 1.5, t) * out);
        hub.position.y = -1.3 * down; hub.rotation.y = 0.5 * down; const beat = 1 + 0.018 * Math.sin(t * 9) * S(3.1, 3.5, t) * (1 - down); hub.scale.set(beat, 1, beat); hub.visible = down < 0.995;
        for (const { p, d } of leaves) { const up = S(1.5 + d, 2.4 + d, t), shut = S(2.0 + d, 3.35 + d * 0.4, t); p.visible = up > 0.01; p.scale.set(up, Math.max(0.001, up), up); p.position.set(0, -0.06, 0.12 * (1 - shut)); p.rotation.x = 1.25 * (1 - shut); }
        for (const { o, legs, a, d } of bugs) { const u = S(0.2 + d, 2.1 + d, t), r = 1.35 - 0.78 * u, dive = S(4.1 + d * 0.4, 4.8 + d * 0.3, t), b = a + 0.5 * (1 - u); o.position.set(Math.cos(b) * r, -0.12 * dive, Math.sin(b) * r); o.rotation.set(0.5 * dive, Math.atan2(-Math.cos(b), -Math.sin(b)), 0); size(o, S(0.1 + d, 0.5 + d, t) * (1 - S(0.7, 1, dive)) * 1.35); const go = Math.min(1, 6 * u * (1 - u) + 0.05); legs.forEach((l, k) => { const w = Math.sin(t * 22 + (k === 0 || k === 3 ? 0 : PI)); l.rotation.y = 0.5 * w * go; l.rotation.z = (k % 2 ? -1 : 1) * 0.3 * Math.max(0, Math.cos(t * 22 + (k === 0 || k === 3 ? 0 : PI))) * go; }); }
        spores.forEach((m, i) => { const e = fr(t * (0.26 + 0.14 * rnd(i)) + rnd(i + 9)), a = i * 2.4 + 2.6 * e, r = 0.24 + 0.95 * (1 - e) ** 1.3; m.position.set(Math.cos(a) * r, 0.05 + 1.1 * rnd(i + 3) * (0.35 + 0.65 * e) + 0.04 * Math.sin(t * 3 + i), Math.sin(a) * r); size(m, S(0.2, 1.3, t) * Math.sin(e * PI) * (1 - S(3.7, 4.5, t)) * 1.2); });
        if (B.hit(3.35)) for (let i = 0; i < 4; i++) B.puff('spark', [Math.cos(i * 1.57) * 0.4, 0.6, Math.sin(i * 1.57) * 0.4], 0.5); if (B.hit(3.8) || B.hit(4.75)) for (let i = 0; i < 7; i++) B.puff('smoke', [Math.cos(i * 0.9) * 0.5, 0.05, Math.sin(i * 0.9) * 0.5], 0.5); if (t > 3.8 && t < 4.8 && B.tick(12)) { const a = rnd(t * 5) * 6.3; B.puff('smoke', [Math.cos(a) * 0.45, 0.05, Math.sin(a) * 0.45], 0.45); } };
    },
  },
  /* 아우레아 */
  aur_hero: {
    // 고리가 머리 위로 떠올라 크게 눕고, 몸이 그 고리를 지나 오르며 지나간 만큼 빛이 된다 (고리와 몸이 사라지는 것은 aurea.ts 의 gate)
    act: aureaHome,
    body: (t) => ({ melt: S(4.82, 4.97, t) }),
    build: (g) => {
      // 발밑의 저울 눈금: 네 방향의 긴 눈금과 잔눈금, 두 겹의 테
      const dial = kid(g), pool = mesh(g, pond(0.62), fading(light(0x5aa8ff, 0.4)), [0, Y, 0]); mesh(dial, flat(0.5, 0.488, 64), light(0xe8b45a, 0.85, 1.6), [0, Y * 1.5, 0]); mesh(dial, flat(0.38, 0.374, 64), light(0x7ab8ff, 0.7, 1.6), [0, Y * 1.5, 0]);
      for (let i = 0; i < 32; i++) { const L = i % 8 === 0 ? 0.11 : i % 4 === 0 ? 0.065 : 0.03; mesh(dial, new THREE.PlaneGeometry(i % 8 === 0 ? 0.013 : 0.007, L).rotateX(-PI / 2).translate(0, Y * 1.5, -0.5 - L / 2), light(0xe8b45a, 0.85, 1.6), [0, 0, 0], [0, i / 32 * PI * 2, 0]); }
      const col = mesh(g, beam(0.24, 0.26, 2.2), beamMat(0x4f9cff, 0.3)), core = mesh(g, beam(0.07, 0.1, 2.6), beamMat(0xbfe0ff, 0.3)), motes = Array.from({ length: 26 }, (_, i) => mesh(g, ball(0.006 + 0.006 * rnd(i), undefined, undefined, 6), light(i % 3 ? 0x9fd0ff : 0xffd68a, 0.95, 2)));
      return (t, B) => { const on = S(0.3, 1.4, t), out = 1 - S(4.95, 5.6, t), y = 1.18 - 0.72 * S(1.9, 4.75, t), up = S(1.7, 2.6, t);
        size(dial, on * out); dial.rotation.y = 0.35 * S(0.3, 4.6, t); size(pool, on * out * (1 + 0.25 * up)); size(col, up * out * (0.8 + 0.5 * bellAt(4.75, 0.16, t)), 1); size(core, up * out * (1 + 1.2 * bellAt(4.8, 0.14, t)), 1); col.position.y = core.position.y = y * 0.98;
        motes.forEach((o, i) => { const u = fr(t * (0.32 + 0.2 * rnd(i + 7)) + rnd(i)), a = rnd(i + 3) * 6.28 + u * 1.6, r = 0.05 + 0.2 * rnd(i + 11); o.position.set(Math.cos(a) * r, y + u * 1.1, Math.sin(a) * r); size(o, up * out * Math.sin(u * PI)); });
        if (B.hit(4.8)) for (let i = 0; i < 6; i++) B.puff('spark', [0, 0.5, 0], 0.5); };
    },
  },
  /* 보레아: 봉화대를 짚고 손을 들어 눈을 부른다. 땅에 서리가 번지고 눈 회오리가 좁혀들어 몸을 감싼 뒤, 흩어진 자리에 눈더미만 남는다 */
  bor_hero: {
    act: boreaHome,
    body: (t) => ({ frost: S(2.6, 4.2, t), melt: S(4.45, 4.9, t) }),
    build: (g) => {
      const N = 420, rime = mesh(g, pond(1.15, 0.25), fading(veil(0xe6f4ff, 0.8)), [0, Y, 0]), vein = mesh(g, cracks(26, 1.1, 9, 0.011), veil(0xffffff, 0.6), [0, Y * 1.6, 0]), cold = mesh(g, pond(0.8), fading(light(0x4fb4ff, 0.22)), [0, Y * 2, 0]), heap = mesh(g, drift(0.2, 4).scale(1, 0.5, 1), solid(0xeef6ff, 0.95)), whirl = kid(g);
      const snow = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xf4faff }), N), X = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), e = new THREE.Euler(); snow.frustumCulled = false; g.add(snow);
      // 휘감는 눈보라 띠: 나선으로 오르며 두 끝이 옅어진다
      const wisp = (seed: number): THREE.BufferGeometry => { const pos: number[] = [], col: number[] = [], ix: number[] = [], U = 46, V = 4; for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const u = i / U, a = u * 5.4 + seed * 1.7, y = 1.25 * u * (0.8 + 0.3 * rnd(seed)) + (j / V - 0.5) * 0.05, r = 1 + 0.12 * Math.sin(u * 7 + seed) + (0.3 + 0.3 * Math.sin(u * PI)) * (j / V - 0.5); pos.push(Math.cos(a) * r, y, Math.sin(a) * r); col.push(1, 1, 1, Math.sin(u * PI) * Math.sin((j / V) * PI)); if (i < U && j < V) { const b = i * (V + 1) + j; ix.push(b, b + 1, b + V + 1, b + 1, b + V + 2, b + V + 1); } } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); G.setIndex(ix); return G; };
      const wind = Array.from({ length: 6 }, (_, i) => mesh(whirl, wisp(i + 1), fading(veil(i % 2 ? 0xf6fbff : 0xcfe8ff, 0.7)))), core = mesh(g, beam(0.34, 0.5, 1.5), fading(veil(0xf2f9ff, 0.5)));
      return (t, B) => {
        const on = S(0.5, 1.7, t), shut = S(1.6, 4.1, t), burst = S(4.8, 5.7, t), R = 1.05 - 0.68 * shut + 1.5 * burst, k = on * (1 - burst); size(rime, S(0.4, 2.4, t) * (1 - 0.3 * burst)); size(vein, S(0.5, 1.9, t) * (1 - S(5.2, 5.8, t))); size(cold, on * (1 - burst)); size(heap, S(3.4, 4.8, t) * (1 - S(5.4, 5.9, t)), S(3.6, 4.8, t));
        wind.forEach((o, i) => { o.rotation.y = -t * (2.6 + 0.5 * (i % 3) + 1.6 * shut) - i; const r = R * (0.72 + 0.09 * i); o.scale.set(r, 0.7 + 0.4 * on, r); (o.material as THREE.MeshBasicMaterial).opacity = 0.62 * k * S(0.5 + i * 0.22, 1.5 + i * 0.22, t); o.visible = k > 0.01; });
        core.visible = shut > 0.35 && burst < 0.99; (core.material as THREE.MeshBasicMaterial).opacity = 0.2 * S(3.2, 4.4, t) * (1 - burst); core.scale.set(1 + 1.4 * burst, 1, 1 + 1.4 * burst);
        for (let i = 0; i < N; i++) { const v = fr(t * (0.22 + 0.2 * rnd(i)) + rnd(i + 500)), a = i * 2.4 - t * (2.8 + 1.4 * rnd(i + 40) + 1.8 * shut) - v * 2, r = R * (0.6 + 0.55 * rnd(i + 90)) * (0.8 + 0.35 * v); p.set(Math.cos(a) * r, 0.02 + v * 1.35, Math.sin(a) * r); e.set(a, i, t * 4); q.setFromEuler(e); const z = (0.005 + 0.011 * rnd(i + 7)) * k * Math.sin(v * PI) * (rnd(i + 11) < 0.35 + 0.65 * on ? 1 : 0); s.set(z * 1.5, z, z * 1.5); X.compose(p, q, s); snow.setMatrixAt(i, X); } snow.instanceMatrix.needsUpdate = true; snow.visible = k > 0.01;
        if (t > 1 && t < 4.8 && B.tick(5)) { const a = rnd(t * 7) * 6.3; B.puff('smoke', [Math.cos(a) * R, 0.06, Math.sin(a) * R], 0.35); } if (B.hit(4.85)) for (let i = 0; i < 6; i++) B.puff('smoke', [Math.cos(i * 1.05) * 0.4, 0.15, Math.sin(i * 1.05) * 0.4], 0.5);
      };
    },
  },
  /* 이그나: 망치로 땅을 두 번 두드리면 대장간 불고리가 살아나 둘러선다. 달군 쇠테가 떠올라 몸을 훑고, 불똥과 함께 불길이 되어 떠난다 */
  ign_hero: {
    act: ignaHome,
    body: (t) => ({ flash: 1.4 * S(3.5, 4.5, t), melt: S(4.45, 4.9, t) }),
    build: (g) => {
      const R = 0.72, brand = mesh(g, ring(R, 0.018, 64).rotateX(PI / 2), light(0xff6a14, 0.95, 2.2), [0, Y, 0]), brand2 = mesh(g, ring(R * 0.72, 0.008, 48).rotateX(PI / 2), light(0xffa040, 0.8, 1.8), [0, Y, 0]), pool = mesh(g, pond(1.05, 0.15), fading(light(0xff5a10, 0.55, 1.6)), [0, Y * 0.8, 0]), cr = mesh(g, cracks(10, 0.95, 21, 0.026), light(0xff7a20, 0.9, 2), [0, Y * 1.4, 0]), wave = mesh(g, flat(1, 0.93), light(0xffa040, 0.8, 1.8), [0, Y * 2, 0]);
      // 불길 한 자락: 밑이 넓고 끝이 휘는 잎 모양 두 장을 엇걸었다. 위와 가장자리로 옅어진다
      const lick = (seed: number): THREE.BufferGeometry => { const pos: number[] = [], col: number[] = [], ix: number[] = []; for (let q = 0; q < 2; q++) { const c = Math.cos(q * PI / 2), z = Math.sin(q * PI / 2), b = pos.length / 3; for (let i = 0; i <= 7; i++) for (let j = -1; j <= 1; j++) { const u = i / 7, w = 0.105 * Math.sin(PI * Math.min(1, 0.16 + 0.9 * u)) * (1 - u * 0.35), o = j * w + 0.05 * Math.sin(u * 3 + seed) * u; pos.push(o * c, u, o * z); col.push(1, 1 - 0.45 * u, 1 - 0.8 * u, j ? 0 : (1 - u) ** 0.8); if (i < 7 && j < 1) { const k = b + i * 3 + j + 1; ix.push(k, k + 1, k + 3, k + 1, k + 4, k + 3); } } } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); G.setIndex(ix); return G; };
      const flame = [0, 1, 2].map((i) => lick(i * 2.1)), hotM = fading(light(0xff8420, 0.95, 2)), fire = Array.from({ length: 30 }, (_, i) => { const a = i / 30 * PI * 2, o = mesh(g, flame[i % 3], hotM, [Math.cos(a) * R, 0, Math.sin(a) * R], [0, -a, 0]); return { o, a }; });
      const hoopM = solid(0x4a4e54, 0.5, 0.5, { emissive: 0xff5a10, emissiveIntensity: 1.6 }), hoops = [0, 1, 2].map((i) => { const h = kid(g); mesh(h, ring(0.4 + 0.05 * i, 0.016, 48, PI * 2, 6).rotateX(PI / 2), hoopM); for (let k = 0; k < 10; k++) { const a = k / 10 * PI * 2; mesh(h, ball(0.016, undefined, undefined, 6), hoopM, [Math.cos(a) * (0.416 + 0.05 * i), 0, Math.sin(a) * (0.416 + 0.05 * i)]); } return h; }), col = mesh(g, beam(0.32, 0.5, 2.4), beamMat(0xff7420, 0.75, 1.6));
      const N = 150, spark = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), light(0xffa840, 1, 2.2), N), X = new THREE.Matrix4(); spark.frustumCulled = false; g.add(spark);
      return (t, B) => {
        const a = S(0.5, 0.8, t), b = S(1.5, 2.1, t), end = S(4.75, 5.6, t), k = a * (1 - end), high = 0.14 * a + 0.3 * b + 0.34 * S(3.6, 4.5, t); size(brand, (0.45 * a + 0.55 * b) * (1 + 0.12 * end), 1); size(brand2, (0.4 * a + 0.6 * b) * (1 - S(5.2, 5.8, t)), 1); size(pool, (0.5 * a + 0.5 * b) * (1 - end)); size(cr, (0.55 * a + 0.45 * b) * (1 - S(5.1, 5.8, t))); (brand.material as THREE.MeshBasicMaterial).opacity = 0.95 * (1 - S(5, 5.8, t));
        const w = t < 1.5 ? (t - 0.5) / 0.55 : (t - 1.5) / 0.7; size(wave, w > 0 && w < 1 ? 0.2 + (t < 1.5 ? 0.7 : 1.1) * Math.sqrt(w) : 0); (wave.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - Math.min(1, Math.max(0, w)));
        fire.forEach(({ o, a: q }, i) => { const r = R * (0.45 * a + 0.55 * b) * (1 - 0.35 * S(3.7, 4.6, t)), h = high * (0.65 + 0.35 * Math.sin(t * (9 + 3 * rnd(i)) + i * 2.3) + 0.35 * rnd(i + 5)) * (1 - end); o.position.set(Math.cos(q + t * 0.35) * r, 0, Math.sin(q + t * 0.35) * r); o.rotation.y = -q - t * 0.35 + 0.4 * Math.sin(t * 5 + i); size(o, 0.55 + 0.9 * high, Math.max(0, h), 0.55 + 0.9 * high); });
        hoops.forEach((h, i) => { const u = S(2.2 + i * 0.28, 3.3 + i * 0.28, t), y = 0.05 + u * (0.28 + 0.32 * i) + 0.02 * Math.sin(t * 3 + i * 2), sink = S(4.3, 4.8, t); h.position.y = y * (1 - 0.6 * sink); h.rotation.set(0.1 * Math.sin(t * 1.7 + i * 2), t * (i % 2 ? -1.6 : 1.4), 0.1 * Math.cos(t * 1.5 + i)); size(h, S(2.2 + i * 0.28, 2.6 + i * 0.28, t) * (1 - 0.75 * sink) * (1 - S(4.75, 4.95, t))); }); hoopM.emissiveIntensity = 1.3 + 0.5 * Math.sin(t * 8) + 2 * S(3.6, 4.5, t);
        size(col, S(4.0, 4.7, t) * (1 - S(4.9, 5.5, t)), S(3.9, 4.8, t)); const rise = 0.35 * a + 0.65 * b;
        for (let i = 0; i < N; i++) { const v = fr(t * (0.35 + 0.4 * rnd(i)) + rnd(i + 60)), q = i * 2.4 + 0.5 * Math.sin(t * 2 + i), r = R * rise * (0.75 + 0.45 * rnd(i + 20)) * (1 - 0.3 * v), z = 0.008 * (0.6 + 0.9 * rnd(i + 3)) * k * Math.sin(Math.min(1, v * 1.15) * PI); X.makeScale(z, z * 2.4, z).setPosition(Math.cos(q) * r, 0.03 + v * (0.5 + 0.9 * rise), Math.sin(q) * r); spark.setMatrixAt(i, X); } spark.instanceMatrix.needsUpdate = true; spark.visible = k > 0.01;
        for (const h of [0.5, 1.5]) if (B.hit(h)) for (let i = 0; i < 6; i++) B.puff(i % 2 ? 'spark' : 'fire', [0.1 * Math.cos(i), 0.06, 0.45 + 0.1 * Math.sin(i)], 0.5); if (t > 1.6 && t < 4.7 && B.tick(7)) { const q = rnd(t * 9) * 6.3; B.puff(rnd(t) > 0.6 ? 'fire' : 'spark', [Math.cos(q) * R, 0.1, Math.sin(q) * R], 0.4); } if (B.hit(4.8)) for (let i = 0; i < 6; i++) B.puff('smoke', [Math.cos(i * 1.05) * 0.35, 0.15, Math.sin(i * 1.05) * 0.35], 0.5);
      };
    },
  },
  /* 로건 */
  lgn_hero: {
    act: loganHome,
    body: (t) => ({ melt: S(4.45, 4.9, t) }),
    // 방패를 짚고 선 자리 둘레로 이지스 보호막이 닫혔다가, 몸이 떠난 뒤 스러진다
    build: (g) => { const D = aegisDome(0x7fb8ff, 0.66, 1.9); g.add(D.root); return (t, B) => { D.update(t, S(0.7, 1.9, t) * (1 - S(4.8, 5.5, t)), S(4.3, 4.6, t) * (1 - S(4.6, 5.0, t))); if (B.hit(0.62)) for (let i = 0; i < 5; i++) B.puff('smoke', [Math.sin(i - 2) * 0.22, 0.04, 0.24], 0.4); }; },
  },
  /* 모르간 */
  mrg_hero: {
    act: morganHome,
    body: (t) => ({ melt: S(4.45, 4.9, t) }),
    // 손목 단추를 누르면 곁에 초병 포탑이 서서 자리를 지키다가 도로 접힌다
    build: (g) => { const T = sentryTurret(0x7ee08a, 0.42); T.root.position.set(-0.44, 0, 0.1); g.add(T.root); return (t, B) => { T.update(t, S(0.9, 1.8, t) * (1 - S(4.6, 5.4, t)), 0.7 * Math.sin(t * 1.3) * S(1.8, 2.4, t)); size(T.root, 0.42 * S(0.6, 0.95, t) * (1 - S(5.2, 5.7, t))); if (B.hit(0.95)) for (let i = 0; i < 4; i++) B.puff('smoke', [-0.44 + 0.08 * Math.sin(i * 1.6), 0.04, 0.1 + 0.08 * Math.cos(i * 1.6)], 0.35); }; },
  },
  /* 베일 */
  vel_hero: {
    act: veilHome,
    body: (t) => ({ melt: S(4.45, 4.9, t) }),
    // 등 뒤에 위상 관문이 열리고, 그 속으로 스며든 뒤 틈으로 닫힌다
    build: (g) => { const G = phaseGate(0x9a80ff, 0.56); G.root.position.z = -0.3; g.add(G.root); return (t, B) => { G.update(t, S(0.5, 1.7, t) * (1 - S(4.75, 5.4, t)), S(4.1, 4.6, t) * (1 - S(4.7, 5.1, t))); if (t > 1.6 && t < 4.7 && B.tick(5)) { const q = rnd(t * 9) * 6.3; B.puff('spark', [Math.sin(q) * 0.36, 0.62 + Math.cos(q) * 0.55, -0.26], 0.3); } }; },
  },
  /* 비아토르: 발치에 이정표 돌탑이 한 층씩 쌓이고, 등불빛이 번져 그 빛 속으로 걸어 들어가듯 사라진다 */
  avia_hero: {
    turn: -1.57, act: viatorHome,
    body: (t) => ({ melt: S(4.4, 4.9, t), flash: 0.5 * S(3.4, 4.4, t) }),
    build: (g) => {
      const rock = solid(0x8d8474, 0.92), pale = solid(0xb3a995, 0.9), stones = Array.from({ length: 6 }, (_, i) => { const r = 0.2 - 0.026 * i; return { o: mesh(g, chunk(r, i + 3), i % 2 ? pale : rock, [0.62 + 0.015 * Math.sin(i * 2.1), 0, 0.3 + 0.015 * Math.cos(i * 1.7)], [0, i * 1.3, 0]), y: 0.07 + i * 0.165 - 0.011 * i * i, at: 0.5 + i * 0.42 }; });
      const pool = mesh(g, pond(1.15, 0.05), fading(light(0xffc46a, 0.5, 1.5)), [0, Y, 0]), ray = mesh(g, beam(0.5, 0.75, 3.2), beamMat(0xffd28a, 0.6)), lamp = mesh(g, new THREE.SphereGeometry(0.06, 12, 8), light(0xffd9a0, 0.95, 2), [0.62, 1.1, 0.3]);
      return (t, B) => { const end = S(4.9, 5.6, t); for (const s of stones) { const k = S(s.at, s.at + 0.22, t); s.o.visible = k > 0.01; s.o.position.y = s.y + 0.5 * (1 - k) ** 2; s.o.scale.set(1.15 * k, 0.62 * k, 1.05 * k); if (B.hit(s.at + 0.2)) B.puff('smoke', [0.62, s.y, 0.3], 0.18); }
        size(pool, S(1, 3, t) * (1 - end)); size(ray, S(3, 4.2, t) * (1 - end), S(3, 4.4, t) * (1 - end)); size(lamp, S(3, 3.4, t) * (1 + 0.15 * Math.sin(t * 7)) * (1 - end)); if (t > 3.2 && t < 4.8 && B.tick(6)) { const q = rnd(t * 7) * 6.3; B.puff('spark', [Math.sin(q) * 0.4, 0.3 + rnd(t * 3) * 1.2, Math.cos(q) * 0.4], 0.25); } };
    },
  },
  /* 나디르: 몸이 떠올라 거꾸로 뒤집히고, 발밑의 그림자를 남긴 채 하늘로 떨어진다 */
  anad_hero: {
    turn: -1.57, act: nadirHome,
    body: (t) => ({ up: 1.16 * S(0.4, 2.2, t) + 7 * S(3.6, 4.7, t) ** 2, tip: PI * S(0.7, 2.2, t), melt: S(4.35, 4.8, t) }),
    build: (g) => {
      const shade = mesh(g, pond(0.9, 0.1), fading(veil(0x05060c, 0.6)), [0, Y, 0]), rim = mesh(g, flat(0.86, 0.8), light(0x7fe4ff, 0.7, 1.4), [0, Y * 2, 0]), dark = solid(0x10131b, 0.2, 0.2, { emissive: 0x2a8fb0, emissiveIntensity: 0.5 });
      const bits = Array.from({ length: 14 }, (_, i) => ({ o: mesh(g, chunk(0.035 + 0.04 * rnd(i), i + 9), dark), a: i * 2.4, r: 0.25 + 0.6 * rnd(i + 3), at: 0.6 + 2.6 * rnd(i + 5), v: 0.5 + 0.9 * rnd(i + 7) }));
      return (t, B) => { const end = S(4.8, 5.6, t); size(shade, S(0.2, 1.4, t) * (1 - end)); size(rim, (0.4 + 0.6 * S(0.4, 2.2, t)) * (1 - end)); rim.visible = t > 0.4 && end < 1; rim.rotation.y = -t * 0.8;
        for (const q of bits) { const e = t - q.at; q.o.visible = e > 0 && end < 1; if (e <= 0) continue; const up = q.v * e + 1.6 * Math.max(0, t - 3.6) ** 2 * 3; q.o.position.set(Math.cos(q.a + t * 0.5) * q.r, 0.03 + up, Math.sin(q.a + t * 0.5) * q.r); q.o.rotation.set(e * 1.3 + q.a, e * 0.9, q.a); q.o.scale.setScalar(Math.max(0.001, S(0, 0.3, e) * (1 - end))); }
        if (B.hit(3.62)) for (let i = 0; i < 6; i++) B.puff('spark', [Math.cos(i) * 0.3, 1.2 + 0.2 * i, Math.sin(i) * 0.3], 0.4); };
    },
  },
  /* 하겐: 외운 이름들이 놋쇠 인식표로 하나씩 떠올라 줄지어 선다. 경례를 받은 이름표들과 함께 아침 햇살 속으로 사라진다 */
  ahag_hero: {
    turn: -1.57, act: hagenHome,
    body: (t) => ({ up: 0.25 * S(4.0, 4.8, t), melt: S(4.3, 4.85, t), flash: 0.4 * S(3.8, 4.5, t) }),
    build: (g) => {
      const brass = solid(0xc99a45, 0.3, 0.9, { emissive: 0x8a5a18, emissiveIntensity: 0.5 }), dark = solid(0x4a3413, 0.6, 0.3), tag = new THREE.CapsuleGeometry(0.05, 0.075, 5, 14).scale(1, 1, 0.12), line = new THREE.BoxGeometry(0.055, 0.009, 0.004);
      const tags = Array.from({ length: 20 }, (_, i) => { const o = new THREE.Group(); g.add(o); mesh(o, tag, brass); for (const y of [0.02, 0, -0.02]) mesh(o, line, dark, [0, y, 0.0075]); const row = i % 2, a = (Math.floor(i / 2) - 4.5) / 4.5 * 1.25 + (row ? 0.07 : 0); return { o, a, r: 0.78 + row * 0.2, y: 0.62 + row * 0.42, at: 0.5 + 0.09 * ((i * 7) % 20) }; });
      const pool = mesh(g, pond(1.05, 0.1), fading(light(0xffc46a, 0.6, 1.6)), [0, Y, 0]), ray = mesh(g, beam(0.55, 0.8, 2.7), beamMat(0xffd890, 0.55, 1.2));
      return (t, B) => { const end = S(4.8, 5.5, t), go = S(3.9, 4.8, t); size(pool, S(0.3, 1.4, t) * (1 - end)); size(ray, S(3.6, 4.5, t) * (1 - end), S(3.6, 4.5, t) * (1 - end));
        for (const q of tags) { const k = S(q.at, q.at + 0.4, t) * (1 - end); q.o.visible = k > 0.01; if (!q.o.visible) continue; const r = q.r * (1 - 0.6 * go); q.o.position.set(Math.sin(q.a) * r, q.y - 0.35 * (1 - S(q.at, q.at + 0.5, t)) + 0.02 * Math.sin(t * 2.2 + q.a * 5) + 1.3 * go ** 2, Math.cos(q.a) * r); q.o.rotation.set(0, q.a + (1 - S(q.at, q.at + 0.6, t)) * 4 + go * 3, 0); q.o.scale.setScalar(k); if (B.hit(q.at + 0.2)) B.puff('spark', [q.o.position.x, q.y, q.o.position.z], 0.16); }
        if (t > 3.9 && t < 4.9 && B.tick(8)) { const a = rnd(t * 7) * 6.3; B.puff('spark', [Math.cos(a) * 0.4, 0.4 + rnd(t * 3) * 1.6, Math.sin(a) * 0.4], 0.25); } };
    },
  },
  /* 이바르: 곁에 작은 등대가 서고 불빛이 바다를 한 바퀴 돈다. 오로라가 내려와 그를 감싸고, 빛이 지나간 자리는 비어 있다 */
  aiva_hero: {
    turn: -1.57, act: ivarHome,
    body: (t) => ({ up: 0.3 * S(3.7, 4.7, t), melt: S(4.25, 4.85, t) }),
    build: (g) => {
      const white = solid(0xc9d2d6, 0.7), red = solid(0x2f4a58, 0.7), iron = solid(0x20272c, 0.5, 0.6), tower = new THREE.Group(); g.add(tower); tower.position.set(0.86, 0, -0.42);
      for (let i = 0; i < 5; i++) mesh(tower, new THREE.CylinderGeometry(0.15 - i * 0.017, 0.167 - i * 0.017, 0.24, 18), i % 2 ? red : white, [0, 0.12 + i * 0.24, 0]); mesh(tower, new THREE.CylinderGeometry(0.13, 0.11, 0.03, 18), iron, [0, 1.215, 0]); const lamp = mesh(tower, new THREE.CylinderGeometry(0.055, 0.055, 0.14, 14), light(0xd8ffe8, 1, 3), [0, 1.3, 0]); mesh(tower, new THREE.ConeGeometry(0.1, 0.11, 18), iron, [0, 1.425, 0]); for (let i = 0; i < 6; i++) mesh(tower, new THREE.CylinderGeometry(0.005, 0.005, 0.14, 5), iron, [Math.cos(i * PI / 3) * 0.08, 1.3, Math.sin(i * PI / 3) * 0.08]);
      const ray = new THREE.Group(); tower.add(ray); ray.position.y = 1.3; for (const s of [1, -1]) mesh(ray, new THREE.ConeGeometry(0.24, 1.7, 20, 1, true).rotateZ(PI / 2).translate(-0.85, 0, 0).rotateY(s > 0 ? 0 : PI), fading(light(0xbfffe0, 0.3, 1.4)));
      const pool = mesh(g, pond(1.0, 0.1), fading(light(0x6ff0bc, 0.5, 1.4)), [0, Y, 0]), veils = Array.from({ length: 5 }, (_, i) => mesh(g, new THREE.CylinderGeometry(0.62 + i * 0.05, 0.56 + i * 0.05, 1.9, 18, 1, true, i * 1.27, 0.95), beamMat(i % 2 ? 0x9a7cf0 : 0x6ff0bc, 0.5, 1.5), [0, 0.95, 0]));
      return (t, B) => { const end = S(4.8, 5.6, t), k = S(0.3, 1.2, t) * (1 - end); tower.visible = k > 0.01; tower.scale.set(1, Math.max(0.001, k), 1); size(pool, S(0.6, 1.8, t) * (1 - end)); lamp.visible = t > 1.1; ray.visible = t > 1.2 && end < 1; ray.rotation.y = 0.6 + (t - 1.2) * 2.1; ray.scale.setScalar(Math.max(0.001, S(1.2, 1.6, t) * (1 - end)));
        veils.forEach((v, i) => { const q = S(2.2 + i * 0.22, 3.2 + i * 0.22, t) * (1 - end); v.visible = q > 0.01; v.scale.set(1 - 0.35 * S(3.9, 4.8, t), Math.max(0.001, q), 1 - 0.35 * S(3.9, 4.8, t)); v.position.y = 0.95 + 1.5 * (1 - q); v.rotation.y = t * (0.35 + 0.08 * i); }); if (t > 2.4 && t < 4.9 && B.tick(5)) { const a = rnd(t * 7) * 6.3; B.puff('spark', [Math.cos(a) * 0.5, 0.3 + rnd(t * 3) * 1.5, Math.sin(a) * 0.5], 0.22); } };
    },
  },
  /* 메리디아: 발밑에 돌 해시계가 놓이고 볕이 열두 시각을 하나씩 켜며 돈다. 한 바퀴가 차면 정오의 볕기둥이 내려와 그 속으로 사라진다 */
  amer_hero: {
    turn: -1.57, act: meridiaHome,
    body: (t) => ({ up: 0.32 * S(4.0, 4.8, t), melt: S(4.3, 4.85, t), flash: 0.5 * S(3.8, 4.5, t) }),
    build: (g) => {
      const stone = solid(0xb4a68c, 0.95), brass = solid(0xc08a3c, 0.3, 0.9, { emissive: 0x7a4a10, emissiveIntensity: 0.5 }), dial = new THREE.Group(); g.add(dial); mesh(dial, new THREE.CylinderGeometry(0.98, 1.02, 0.045, 48), stone, [0, 0.02, 0]); for (const r of [0.95, 0.6]) mesh(dial, ring(r, 0.012, 60).rotateX(PI / 2), brass, [0, 0.045, 0]);
      const marks = Array.from({ length: 12 }, (_, i) => { const a = i / 12 * PI * 2, big = i % 3 === 0; mesh(dial, new THREE.BoxGeometry(big ? 0.05 : 0.026, 0.014, big ? 0.24 : 0.15), brass, [Math.sin(a) * 0.79, 0.048, Math.cos(a) * 0.79], [0, a, 0]); return { a, o: mesh(g, ball(0.045, undefined, undefined, 12), light(0xffc04a, 1, 2.6), [Math.sin(a) * 0.96, 0.1, Math.cos(a) * 0.96]) }; });
      const P: number[] = [], C: number[] = [], N = 14; for (let i = 0; i < N; i++) for (const [q, r] of [[i, 0], [i, 1], [i + 1, 1]]) { const w = (q / N - 0.5) * 0.7; P.push(Math.sin(w) * r * 0.95, 0, Math.cos(w) * r * 0.95); C.push(1, 1, 1, r ? 0.85 : 0.5); } const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); wg.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); const hand = mesh(g, wg, fading(light(0xffb83c, 0.9, 1.8)), [0, 0.06, 0]);
      const pool = mesh(g, pond(1.15, 0.2), fading(light(0xffc04a, 0.5, 1.4)), [0, 0.055, 0]), ray = mesh(g, beam(0.5, 0.85, 3), beamMat(0xffd070, 0.62, 1.4));
      return (t, B) => { const end = S(4.85, 5.6, t), k = S(0.05, 0.6, t) * (1 - end), n = 12 * S(0.8, 3.7, t); dial.visible = k > 0.01; dial.scale.setScalar(Math.max(1e-3, k)); dial.rotation.y = -1.2 * (1 - S(0.05, 0.7, t)); size(hand, t > 0.7 ? k * (1 - S(3.7, 4.0, t)) : 0); hand.rotation.y = -n / 12 * PI * 2; size(pool, S(3.4, 4.1, t) * (1 - end)); size(ray, S(3.7, 4.4, t) * (1 - end), S(3.7, 4.4, t) * (1 - end));
        marks.forEach((q, i) => { const j = (12 - i) % 12, on = S(j, j + 0.6, n) * (1 - end); size(q.o, on * (1 + 0.8 * S(3.7, 3.9, t) * (1 - S(4, 4.4, t)))); if (B.hit(0.8 + j * 0.24)) B.puff('spark', [Math.sin(q.a) * 0.96, 0.12, Math.cos(q.a) * 0.96], 0.2); }); if (t > 3.8 && t < 4.9 && B.tick(8)) { const a = rnd(t * 7) * 6.3; B.puff('spark', [Math.cos(a) * 0.45, 0.3 + rnd(t * 3) * 1.6, Math.sin(a) * 0.45], 0.26); } };
    },
  },
  /* 아레: 발 앞에 선이 그어지고 양끝에 돌기둥이 선다. 곧은 빛줄기가 기둥 사이를 발끝에서 관 끝까지 훑어 올라가고, 다 지나간 자리는 비어 있다 */
  aare_hero: {
    turn: -1.57, act: araeHome,
    body: (t) => ({ up: 0, melt: S(4.3, 4.85, t), flash: 0.45 * S(3.6, 4.5, t) }),
    build: (g) => {
      const rock = solid(0xaeb0ac, 0.92), dark = solid(0x474d57, 0.95), cy = light(0x8fe6ff, 1, 2.6), line = mesh(g, new THREE.BoxGeometry(1.9, 0.012, 0.03), cy, [0, 0.02, 0.52]);
      const posts = [1, -1].map((s) => { const o = new THREE.Group(); g.add(o); o.position.set(s * 0.74, 0, 0.06); mesh(o, soft(0.17, 1.32, 0.2, 0.012), rock, [0, 0.66, 0]); mesh(o, soft(0.23, 0.09, 0.26, 0.012), dark, [0, 0.045, 0]); mesh(o, soft(0.21, 0.07, 0.24, 0.012), dark, [0, 1.33, 0]); for (const y of [0.28, 0.62, 0.96]) mesh(o, new THREE.BoxGeometry(0.012, 0.2, 0.004), cy, [0, y, 0.103]); return o; });
      const scan = mesh(g, new THREE.BoxGeometry(1.32, 0.014, 0.014), light(0xc4f4ff, 1, 3.4)), veil0 = mesh(g, new THREE.PlaneGeometry(1.3, 1), beamMat(0x5fd4f0, 0.42, 1.2)), pool = mesh(g, pond(1.0, 0.1), fading(light(0x5fd4f0, 0.4, 1.2)), [0, Y, 0]);
      return (t, B) => { const end = S(4.9, 5.5, t), k = S(0.5, 1.2, t) * (1 - end); line.visible = k > 0.01; line.scale.set(Math.max(1e-3, k), 1, 1); size(pool, S(1, 2, t) * (1 - end)); posts.forEach((o, i) => { const q = S(1.2 + i * 0.2, 1.9 + i * 0.2, t) * (1 - end); o.visible = q > 0.01; o.position.y = -1.4 * (1 - q); if (B.hit(1.75 + i * 0.2)) B.puff('smoke', [o.position.x, 0.08, 0.1], 0.3); });
        const y = 0.04 + 1.3 * S(2.5, 4.4, t), on = S(2.3, 2.6, t) * (1 - S(4.6, 5, t)); scan.visible = veil0.visible = on > 0.01; scan.position.set(0, y, 0.06); scan.scale.set(1, Math.max(1e-3, on), 1); veil0.position.set(0, y / 2, 0.03); veil0.scale.set(1, Math.max(1e-3, y * on), 1); if (t > 2.5 && t < 4.9 && B.tick(7)) B.puff('spark', [(rnd(t * 7) - 0.5) * 1.1, y, 0.08], 0.2); };
    },
  },
  /* 도하: 작은 모닥불을 피우고 빈자리 셋을 비춘다. 불티가 솟는 사이 창을 메고 연기 속으로 걸어 들어간다 */
  adoh_hero: {
    turn: -1.57, act: dohaHome,
    body: (t) => ({ up: 0, melt: S(4.3, 4.9, t) }),
    build: (g) => {
      const wood = solid(0x3a2413, 0.95), stone = solid(0x4d5055, 0.95), fire = new THREE.Group(); g.add(fire); fire.position.set(0, 0, 0.72);
      for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; mesh(fire, new THREE.CylinderGeometry(0.03, 0.036, 0.42, 8), wood, [Math.cos(a) * 0.1, 0.1, Math.sin(a) * 0.1], [Math.sin(a) * 0.95, 0, -Math.cos(a) * 0.95]); } for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; mesh(fire, ball(0.065, 0.045, 0.06, 7), stone, [Math.cos(a) * 0.3, 0.03, Math.sin(a) * 0.3], [0, a, 0]); }
      const flames = Array.from({ length: 6 }, (_, i) => ({ o: mesh(fire, new THREE.ConeGeometry(0.075, 0.42, 9, 1, true).translate(0, 0.21, 0), light(i % 2 ? 0xffb23a : 0xff7a1e, 0.95, 2.4), [Math.cos(i * 2.4) * 0.07, 0.06, Math.sin(i * 2.4) * 0.07]), i }));
      const pool = mesh(g, pond(1.35, 0.1), fading(light(0xff9a3a, 0.6, 1.5)), [0, Y, 0.5]), spots = [0.75, 2.2, 3.9].map((a) => mesh(g, pond(0.2, 0.3), fading(light(0xffd08a, 0.8, 1.6)), [Math.cos(a) * 1.05, Y + 0.01, 0.72 + Math.sin(a) * 0.62])), ray = mesh(g, beam(0.5, 0.75, 2.7), beamMat(0xffc27a, 0.4, 1.1));
      return (t, B) => { const end = S(4.8, 5.5, t), k = S(0.5, 1.1, t) * (1 - end), lit = S(1.2, 1.9, t) * (1 - end); size(fire, k); for (const q of flames) { const w = 0.75 + 0.35 * Math.sin(t * 11 + q.i * 2.1); q.o.visible = lit > 0.01; q.o.scale.set(Math.max(1e-3, lit), Math.max(1e-3, lit * w), Math.max(1e-3, lit)); } size(pool, lit); spots.forEach((o, i) => size(o, S(1.7 + i * 0.35, 2.1 + i * 0.35, t) * (1 - end))); size(ray, S(3.9, 4.6, t) * (1 - end), S(3.9, 4.6, t) * (1 - end));
        if (t > 1.3 && t < 4.9 && B.tick(t > 3.8 ? 9 : 4)) { const a = rnd(t * 7) * 6.3, r = t > 3.8 ? 0.45 : 0.12; B.puff('spark', [Math.cos(a) * r, 0.3 + rnd(t * 3) * (t > 3.8 ? 1.6 : 0.6), Math.sin(a) * r + (t > 3.8 ? 0 : 0.72)], 0.22); } };
    },
  },
  /* 베스페르: 방패로 받은 마지막 볕이 골목의 등 셋을 차례로 켜고, 등 뒤의 해가 다 지면 그 빛 속으로 스러진다 */
  avsp_hero: {
    turn: -1.57, act: vesperHome,
    body: (t) => ({ up: 0, melt: S(4.3, 4.9, t) }),
    build: (g) => {
      const iron = solid(0x3a2c44, 0.5, 0.5), lamps = [[-0.95, 0.62], [0.98, 0.5], [0.02, 1.22]].map(([x, z], i) => { const o = kid(g, [x, 0, z]); mesh(o, new THREE.CylinderGeometry(0.016, 0.026, 0.62, 8), iron, [0, 0.31, 0]); mesh(o, new THREE.CylinderGeometry(0.075, 0.03, 0.05, 6), iron, [0, 0.64, 0]); mesh(o, new THREE.ConeGeometry(0.1, 0.09, 6), iron, [0, 0.86, 0]); return { o, at: 1.25 + i * 0.7, x, z, lit: mesh(o, ball(0.055, 0.075, 0.055, 14), light(0xffa04a, 0.95, 2.6), [0, 0.74, 0]), pool: mesh(g, pond(0.5, 0.15), fading(light(0xff8a3a, 0.6, 1.5)), [x, Y, z]), ray: mesh(g, new THREE.CylinderGeometry(0.012, 0.035, 1, 8, 1, true).translate(0, 0.5, 0), light(0xffb060, 0.7, 1.8)) }; });
      const sun = mesh(g, new THREE.SphereGeometry(0.42, 32, 20, 0, PI * 2, 0, PI / 2), new THREE.MeshBasicMaterial({ color: 0xff7a34, fog: false }), [0, 0, -0.78]), glow = mesh(g, pond(1.7, 0.1), fading(light(0xd8486a, 0.7, 1.4)), [0, Y, -0.3]), from = new THREE.Vector3(0.36, 0.95, 0.5), d = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
      return (t, B) => { const end = S(4.9, 5.5, t), k = S(0.3, 0.9, t) * (1 - end), low = S(1.0, 4.4, t); size(sun, k, k * (1 - 0.985 * low)); size(glow, k * (0.7 + 0.3 * low));
        for (const q of lamps) { const on = S(q.at, q.at + 0.3, t) * (1 - end); size(q.o, S(0.25, 0.75, t) * (1 - end)); size(q.lit, on); size(q.pool, on); d.set(q.x, 0.74, q.z).sub(from); const l = d.length(), r = S(q.at - 0.18, q.at + 0.05, t) * (1 - S(q.at + 0.35, q.at + 0.65, t)); q.ray.position.copy(from); q.ray.quaternion.setFromUnitVectors(up, d.normalize()); size(q.ray, r, l * r, r); if (B.hit(q.at)) for (let i = 0; i < 5; i++) B.puff('spark', [q.x, 0.8, q.z], 0.3); }
        if (t > 3.9 && t < 5 && B.tick(10)) { const a = rnd(t * 7) * 6.3; B.puff('spark', [Math.cos(a) * 0.4, 0.3 + rnd(t * 3) * 1.4, Math.sin(a) * 0.4], 0.24); } };
    },
  },
  /* 칼릭스: 비석을 세우고 마지막 줄을 새기면 둘레의 비석이 차례로 솟아 글을 밝히고, 다 켜지면 그도 글 속으로 스며든다 */
  acxl_hero: {
    turn: -1.57, act: calixHome,
    body: (t) => ({ up: 0, melt: S(4.35, 4.95, t) }),
    build: (g) => {
      const [body, text] = steleParts(), stone = solid(0xffffff, 0.92, 0, { vertexColors: true }), row = Array.from({ length: 7 }, (_, i) => { const a = PI * (0.34 + 1.32 * i / 6), o = kid(g, [Math.sin(a) * 1.02, 0, Math.cos(a) * 0.98]), k = 0.5 + 0.09 * Math.sin(i * 2.1); o.rotation.y = a; const s = kid(o); s.rotation.set(-PI / 2 + 0.05, 0, 0.05 * Math.sin(i * 3)); s.scale.setScalar(k); mesh(s, body, stone); return { s, at: 1.05 + (i % 2 ? 6 - i : i) * 0.3, lit: mesh(s, text, light(0xffbe58, 0.95, 2.3)), k }; });
      const pool = mesh(g, pond(1.35, 0.1), fading(light(0xffb648, 0.55, 1.4)), [0, Y, 0]), ray = mesh(g, beam(0.6, 0.85, 3), beamMat(0xffcf7a, 0.42, 1.1));
      return (t, B) => { const end = S(4.95, 5.6, t); for (const q of row) { q.s.position.y = -0.9 + 0.78 * S(q.at - 0.55, q.at, t) - 0.9 * end; q.s.visible = t > q.at - 0.56 && end < 0.99; (q.lit.material as THREE.MeshBasicMaterial).opacity = S(q.at + 0.1, q.at + 0.5, t) * (1 - end); if (B.hit(q.at - 0.3)) B.puff('smoke', [Math.sin(q.s.parent!.rotation.y), 0.05, Math.cos(q.s.parent!.rotation.y)], 0.3); }
        size(pool, S(1.0, 3.2, t) * (1 - end)); size(ray, S(3.6, 4.4, t) * (1 - end), S(3.6, 4.4, t) * (1 - end)); if (t > 1.2 && t < 5 && B.tick(t > 3.6 ? 10 : 4)) { const a = rnd(t * 7) * 6.3, r = 0.35 + 0.6 * rnd(t * 5); B.puff('spark', [Math.cos(a) * r, 0.2 + rnd(t * 3) * 1.6, Math.sin(a) * r], 0.2); } };
    },
  },
  /* 이르마: 일지에 때를 적는 동안 곁에 세운 피뢰침의 고리가 하나씩 켜진다. 다 켜지자 손을 들고, 떨어진 벼락이 그를 데려간다 */
  airm_hero: {
    turn: -1.45, act: irmaHome,
    body: (t) => ({ flash: 2.6 * S(4.3, 4.62, t), melt: S(4.58, 4.95, t) }),
    build: (g) => {
      const HI = 1.14, rod = kid(g, [-0.47, 0, 0.08]), stand = mesh(rod, standRod(), solid(0xffffff, 0.38, 0.55, { vertexColors: true, side: THREE.DoubleSide })), rings = Array.from({ length: 6 }, (_, i) => ({ o: mesh(rod, ring(0.068 * HI, 0.021 * HI, 24).rotateX(PI / 2), solid(0xb87a4c, 0.4, 0.6), [0, HI * (0.3 + 0.083 * i), 0]), lit: mesh(rod, ring(0.068 * HI, 0.024 * HI, 24).rotateX(PI / 2), light(0x5f96ff, 1, 1.9), [0, HI * (0.3 + 0.083 * i), 0]), at: 1.0 + i * 0.5 })); stand.scale.setScalar(HI);
      const pool = mesh(g, pond(0.72, 0.1), fading(light(0x5f8dff, 0.5, 1.3)), [0, Y * 2, 0]), ray = mesh(g, beam(0.3, 0.4, 4.4), beamMat(0x8fb4ff, 0.6, 1.4)), jag = (seed: number, w: number): THREE.BufferGeometry => { const at = (i: number) => { const q = i / 11, k = Math.sin(PI * q) ** 0.6; return new THREE.Vector3((rnd(i + seed) - 0.5) * 0.5 * k, 4.4 * (1 - q), (rnd(i + seed + 40) - 0.5) * 0.3 * k - 0.5 * (1 - q)); }, path = new THREE.CurvePath<THREE.Vector3>(); for (let i = 0; i < 11; i++) path.add(new THREE.LineCurve3(at(i), at(i + 1))); return new THREE.TubeGeometry(path, 88, w * 0.8, 6); }, bolts = [3, 17, 31].map((q, i) => mesh(g, jag(q, 0.028 - 0.007 * i), light(i ? 0x6f9bff : 0xdfeaff, 1, 3))), wave = mesh(g, ring(0.5, 0.012, 56).rotateX(PI / 2), light(0x8fb4ff, 0.9, 2));
      return (t, B) => {
        const up = S(0.15, 0.5, t), end = S(4.9, 5.5, t), hit = t - 4.5; rod.position.y = -1.2 * (1 - up) - 1.25 * end; rod.visible = up > 0.01 && end < 0.99;
        for (const q of rings) { const k = S(q.at, q.at + 0.12, t); size(q.lit, k * (1 + 0.5 * bellAt(q.at + 0.1, 0.1, t))); q.o.visible = k < 0.5; if (B.hit(q.at)) for (let i = 0; i < 3; i++) B.puff('spark', [-0.47 + 0.12 * Math.cos(i * 2), HI * (0.3 + 0.083 * rings.indexOf(q)), 0.08 + 0.12 * Math.sin(i * 2)], 0.2); }
        size(pool, S(0.8, 3.6, t) * (1 - end)); const on = hit > -0.06 ? Math.max(0, 1 - Math.abs(hit - 0.12) / 0.34) : 0; size(ray, on * 1.1, hit > -0.06 && hit < 0.6 ? 1 : 0, on * 1.1); bolts.forEach((o, i) => { o.visible = hit > -0.04 && hit < 0.42 && Math.floor(t * 30 + i) % 3 !== 2; o.rotation.y = Math.floor(t * 24) * 1.9 + i; (o.material as THREE.MeshBasicMaterial).opacity = 1 - S(0.12, 0.42, hit); }); size(wave, hit > 0 && hit < 0.6 ? 0.3 + 1.3 * S(0, 0.5, hit) : 0); wave.position.y = 0.06; (wave.material as THREE.MeshBasicMaterial).opacity = 1 - S(0.15, 0.6, hit);
        if (B.hit(0.4)) for (let i = 0; i < 4; i++) B.puff('smoke', [-0.47 + Math.cos(i * 1.6) * 0.16, 0.04, 0.08 + Math.sin(i * 1.6) * 0.16], 0.25); if (B.hit(4.5)) for (let i = 0; i < 8; i++) B.puff(i % 2 ? 'spark' : 'smoke', [Math.cos(i * 0.8) * 0.25, 0.06 + 0.07 * i, Math.sin(i * 0.8) * 0.25], 0.4); if (t > 3.4 && t < 4.5 && B.tick(8)) B.puff('spark', [0.2 + 0.06 * rnd(t * 9), 1.14, 0.1], 0.2);
      };
    },
  },
  /* 타마르: 하늘에 손을 들면 구름을 헤치고 줄사다리가 내려온다. 가로대에 발을 걸고 잡자 배가 사다리째 끌어 올린다 */
  atam_hero: {
    turn: -1.57, act: tamarHome,
    body: (t) => ({ up: 9 * Math.max(0, (t - 3.75) / 1.25) ** 2.1, melt: S(4.75, 5.0, t) }),
    build: (g) => {
      const rope = solid(0xb09464, 0.95), wood = solid(0x5a3b22, 0.9), iron = solid(0x9a5c38, 0.4, 0.8), sky = new THREE.Group(); g.add(sky); const N = 26, STEP = 0.21;
      for (const s of [1, -1]) mesh(sky, sweep(Array.from({ length: 14 }, (_, i): P3 => [s * 0.13 + 0.006 * Math.sin(i * 1.7), i * 0.42, 0.006 * Math.sin(i * 2.3)]), [[0.011, 0.011]], { seg: 60 }), rope); for (let i = 0; i < N; i++) { mesh(sky, new THREE.CylinderGeometry(0.014, 0.014, 0.31, 8).rotateZ(PI / 2), wood, [0, 0.03 + i * STEP, 0]); for (const s of [1, -1]) mesh(sky, ball(0.02, 0.018, 0.02, 8), rope, [s * 0.13, 0.03 + i * STEP, 0]); }
      for (const s of [1, -1]) { mesh(sky, sweep([[s * 0.13, 0.03, 0], [s * 0.13, -0.06, 0], [s * 0.16, -0.1, 0.02], [s * 0.2, -0.07, 0.03]], [[0.014, 0.014], [0.013, 0.013], [0.01, 0.01], [0.002, 0.002]], { seg: 14 }), iron); }
      const pool = mesh(g, pond(1.3, 0.1), fading(light(0x7fc8ff, 0.55, 1.4))), ray = mesh(g, beam(0.55, 0.9, 3.2), beamMat(0x9fdcff, 0.34, 1.0)), rings = [0, 1, 2].map(() => mesh(g, ring(0.8, 0.012, 48).rotateX(PI / 2), light(0x9fdcff, 0.7, 1.6))), dropAt = [1.5, 2.6];
      return (t, B) => {
        const d = S(dropAt[0], dropAt[1], t), lift = 9 * Math.max(0, (t - 3.75) / 1.25) ** 2.1, end = S(4.8, 5.4, t), swing = 0.05 * Math.sin(t * 3.1) * (1 - S(2.6, 3.4, t)); sky.visible = d > 0.001 && end < 0.98; sky.position.set(0.02 + swing * 0.6, 0.12 + 5.6 * (1 - d) + lift, 0.3); sky.rotation.z = swing;
        size(pool, S(0.5, 1.2, t) * (1 - end)); size(ray, S(1.0, 1.9, t) * (1 - end), S(1.0, 1.9, t) * (1 - end)); rings.forEach((o, i) => { const q = (t * 0.8 + i / 3) % 1, k = S(0.6, 1.2, t) * (1 - end); size(o, (0.5 + 0.9 * q) * k); o.position.y = 0.05 + 2.4 * q; o.rotation.y = t * 2 + i; (o.material as THREE.MeshBasicMaterial).opacity = 0.7 * Math.sin(PI * q) * k; });
        if (B.hit(2.6)) for (let i = 0; i < 5; i++) B.puff('smoke', [Math.cos(i * 1.3) * 0.3, 0.06, 0.3 + Math.sin(i * 1.3) * 0.3], 0.3); if (t > 0.8 && t < 4.8 && B.tick(t > 3.6 ? 9 : 5)) { const a = rnd(t * 7) * 6.3, r = 0.7 + 0.3 * rnd(t * 3); B.puff('spark', [Math.cos(a) * r, 0.2 + 1.7 * rnd(t * 5), Math.sin(a) * r], 0.2); }
      };
    },
  },
  /* 누비: 편지를 넘겨 보는 동안 발밑에 풀이 돋고, 홀씨 떼가 감아 올라 커다란 홀씨 하나가 되어 그를 태우고 떠오른다 */
  anub_hero: {
    turn: -1.57, act: nubiHome,
    body: (t) => ({ up: 1.1 * S(3.5, 4.9, t) ** 1.6, spin: 0.7 * S(3.6, 4.9, t), melt: S(4.4, 4.9, t) }),
    build: (g) => {
      const green = solid(0x7fc653, 0.7, 0, { side: THREE.DoubleSide, emissive: 0x1d4a12, emissiveIntensity: 0.6 }), paper = solid(0xf0e6c8, 0.9, 0, { side: THREE.DoubleSide }), wax = solid(0x3f8a3a, 0.4), leaf = leafGeo(1, 0.34, 0.3);
      const grass = Array.from({ length: 34 }, (_, i) => { const a = i * 2.4, r = 0.22 + 0.7 * Math.sqrt(rnd(i)), o = mesh(g, leaf, green, [Math.cos(a) * r, 0, Math.sin(a) * r], [-1.1 + 0.6 * rnd(i + 3), a, 0]); return { o, at: 0.2 + 1.1 * r, k: 0.13 + 0.12 * rnd(i + 8) }; });
      const mails = Array.from({ length: 7 }, (_, i) => { const o = new THREE.Group(); g.add(o); mesh(o, new THREE.BoxGeometry(0.17, 0.11, 0.006), paper); mesh(o, ball(0.017, 0.017, 0.007, 10), wax, [0, 0, 0.005]); return { o, i }; });
      const tuftOf = (n: number) => { const l: THREE.BufferGeometry[] = []; for (let i = 0; i < n; i++) { const w = PI * (0.05 + 0.9 * i / (n - 1)); l.push(sweep([[0, 0, 0], [Math.cos(w) * 0.95, Math.sin(w) * 0.95, 0]], [[0.022, 0.022], [0.05, 0.05]], { seg: 2 })); } l.push(sweep([[0, 0, 0], [0, -0.7, 0]], [[0.03, 0.03], [0.06, 0.06]], { seg: 2 })); return l; }, bits = tuftOf(6), M1 = light(0xb8f58a, 1, 1.7), M2 = light(0xffb07a, 1, 1.9);
      const seeds = Array.from({ length: 34 }, (_, i) => { const o = new THREE.Group(); g.add(o); for (const b of bits) mesh(o, b, i % 3 ? M1 : M2); return { o, i }; });
      const big = new THREE.Group(); g.add(big); const MB = fading(light(0xd8ffb4, 0.95, 1.5)), plain = light(0xffc090, 1, 2.2); for (let i = 0; i < 26; i++) { const w = i * 2.39996, e = Math.acos(1 - 0.72 * (i + 0.5) / 26), d: P3 = [Math.sin(e) * Math.cos(w), Math.cos(e), Math.sin(e) * Math.sin(w)], q = sweep([[0, 0, 0], [d[0] * 0.62, d[1] * 0.5, d[2] * 0.62]], [[0.004, 0.004], [0.007, 0.007]], { seg: 3 }); const c = new Float32Array(q.attributes.position.count * 4).fill(1); q.setAttribute('color', new THREE.BufferAttribute(c, 4)); mesh(big, q, MB); mesh(big, ball(0.03, undefined, undefined, 8), plain, [d[0] * 0.64, d[1] * 0.52, d[2] * 0.64]); } mesh(big, sweep([[0, 0, 0], [0.03, -0.5, 0], [0, -1.0, 0]], [[0.008, 0.008]], { seg: 6 }), plain);
      const pool = mesh(g, pond(1.0, 0.1), fading(light(0x9fe86a, 0.45, 1.3)), [0, Y, 0]);
      return (t, B) => { const end = S(4.85, 5.6, t), go = S(3.5, 4.9, t); size(pool, S(0.2, 1.4, t) * (1 - end)); for (const q of grass) size(q.o, q.k * S(q.at, q.at + 0.5, t) * (1 - end));
        for (const q of mails) { const at = 0.5 + q.i * 0.36, k = S(at, at + 0.35, t) * (1 - S(4.4, 4.9, t)), a = q.i * 0.9 + t * 0.9, r = 0.62 + 0.1 * Math.sin(q.i); size(q.o, k); q.o.position.set(Math.cos(a) * r, 0.7 + 0.13 * q.i + 0.05 * Math.sin(t * 3 + q.i) + 1.3 * go ** 1.6, Math.sin(a) * r); q.o.rotation.set(0.3 * Math.sin(t * 2 + q.i), PI / 2 - a, 0.3 * Math.sin(t * 2.6 + q.i)); }
        for (const q of seeds) { const v = q.i / 34, a = q.i * 2.4 + t * (1.4 + 0.6 * rnd(q.i)), rise = S(1.2 + v, 3.4, t), r = 0.85 - 0.35 * rise + 0.12 * Math.sin(t * 2 + q.i), k = S(0.4 + v, 0.9 + v, t) * (1 - S(4.5, 5, t)); size(q.o, 0.075 * k); q.o.position.set(Math.cos(a) * r, 0.25 + 1.5 * v * rise + 0.12 * Math.sin(t * 2.4 + q.i) + 1.4 * go ** 1.6, Math.sin(a) * r); q.o.rotation.set(0, PI / 2 - a, 0.4 * Math.sin(t * 2 + q.i)); }
        const b = S(3.0, 3.7, t) * (1 - S(4.7, 5.1, t)); size(big, b); big.position.set(0, 2.05 + 1.1 * go ** 1.6, 0); big.rotation.y = 0.7 * go + 0.2 * Math.sin(t * 2); if (t > 1 && t < 4.8 && B.tick(5)) { const a = rnd(t * 7) * 6.3; B.puff('spark', [Math.cos(a) * 0.6, 0.3 + rnd(t * 3) * 1.4, Math.sin(a) * 0.6], 0.18); } };
    },
  },
  /* 라엘: 허공에 별 셋을 차례로 걸고, 별이 이어져 별자리가 되면 그 빛을 타고 하늘로 올라간다 */
  arae_hero: {
    turn: -1.57, act: raelHome,
    body: (t) => ({ up: 0.7 * S(3.7, 4.8, t), melt: S(4.25, 4.85, t), flash: 0.35 * S(3.6, 4.4, t) }),
    build: (g) => {
      const kite = (r: number) => { const q = new THREE.BufferGeometry(), P: number[] = [], at = (i: number): [number, number, number] => { const w = i / 16 * PI * 2, k = r * (i % 4 === 0 ? 1 : i % 2 === 0 ? 0.5 : 0.2); return [Math.sin(w) * k, Math.cos(w) * k, 0]; }; for (const z of [0.2 * r, -0.2 * r]) for (let i = 0; i < 16; i++) P.push(0, 0, z, ...at(i + (z > 0 ? 1 : 0)), ...at(i + (z > 0 ? 0 : 1))); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.computeVertexNormals(); return q; };
      const at: Array<[number, number, number]> = [[-0.72, 1.5, 0.2], [0.0, 2.25, 0.1], [0.72, 1.5, 0.2]], mat = solid(0xffe2a0, 0.4, 0.2, { emissive: 0xffc860, emissiveIntensity: 1.1 }), stars = at.map((p) => mesh(g, kite(0.15), mat, p)), rod = new THREE.CylinderGeometry(0.008, 0.008, 1, 6).rotateX(PI / 2).translate(0, 0, 0.5), line = fading(light(0xffe2a0, 0.9, 2)), ties = at.map((p, i) => { const o = mesh(g, rod, line, p); o.lookAt(new THREE.Vector3(...at[(i + 1) % 3])); return { o, l: Math.hypot(...p.map((v, k) => at[(i + 1) % 3][k] - v)) }; });
      const pool = mesh(g, pond(1.05, 0.1), fading(light(0x5f80ff, 0.6, 1.5)), [0, Y, 0]), ray = mesh(g, beam(0.5, 0.75, 2.8), beamMat(0xb8c8ff, 0.55, 1.2)), hoop = mesh(g, new THREE.TorusGeometry(0.95, 0.012, 6, 56).rotateX(PI / 2), fading(light(0xffe2a0, 0.8, 1.8)), [0, Y * 2, 0]);
      return (t, B) => { const end = S(4.8, 5.5, t), up = 0.9 * S(3.8, 4.9, t); size(pool, S(0.3, 1.4, t) * (1 - end)); size(hoop, S(2.5, 3.1, t) * (1 - end)); size(ray, S(3.5, 4.4, t) * (1 - end), S(3.5, 4.4, t) * (1 - end));
        stars.forEach((o, i) => { const a = 0.9 + 0.6 * i, k = S(a - 0.2, a + 0.15, t) * (1 - end); o.visible = k > 0.01; if (!o.visible) return; o.position.set(at[i][0], at[i][1] + 0.6 * (1 - S(a - 0.2, a + 0.15, t)) + up, at[i][2]); o.rotation.y = t * 1.3 + i; o.scale.setScalar(k * (1 + 0.5 * Math.exp(-(((t - a - 0.15) / 0.12) ** 2)))); if (B.hit(a + 0.15)) B.puff('spark', at[i], 0.4); });
        ties.forEach((q, i) => { const a = i === 0 ? 1.65 : i === 1 ? 2.25 : 2.55, k = S(a, a + 0.35, t) * (1 - end); q.o.visible = k > 0.01; q.o.scale.set(1, 1, Math.max(0.001, q.l * k)); q.o.position.set(at[i][0], at[i][1] + up, at[i][2]); });
        if (t > 3 && t < 4.9 && B.tick(7)) { const a = rnd(t * 7) * 6.3; B.puff('spark', [Math.cos(a) * 0.5, 0.3 + rnd(t * 3) * 1.8, Math.sin(a) * 0.5], 0.24); } };
    },
  },
  /* 리코: 패가 둘레를 돌며 섞이고, 부채로 펼쳐졌다가 한꺼번에 뒤집히면 모자 인사와 함께 사라진다 */
  arik_hero: {
    turn: -1.57, act: rikoHome,
    body: (t) => ({ spin: 7 * S(4.0, 4.9, t) ** 2, melt: S(4.3, 4.85, t), flash: 0.3 * S(3.9, 4.6, t) }),
    build: (g) => {
      const paper = solid(0xf0e6cc, 0.7), back = solid(0x8e2a22, 0.7), rim = solid(0x2a1c12, 0.8), sheet = new THREE.BoxGeometry(0.2, 0.28, 0.004), inner = new THREE.BoxGeometry(0.17, 0.25, 0.005), pip = new THREE.OctahedronGeometry(0.055, 0).scale(0.75, 1.1, 0.12), bone = solid(0xf0e6cc, 0.5), ink = solid(0x1a120c, 0.7);
      const cards = Array.from({ length: 16 }, (_, i) => { const o = new THREE.Group(); g.add(o); mesh(o, sheet, rim); mesh(o, inner, paper, [0, 0, 0.0006]); mesh(o, inner, back, [0, 0, -0.0012]); mesh(o, pip, i % 2 ? back : ink, [0, 0, 0.003]); return o; });
      const dice = [-0.62, 0.62].map((x) => { const o = new THREE.Group(); g.add(o); mesh(o, new THREE.BoxGeometry(0.2, 0.2, 0.2), bone); for (const [px, pz] of x < 0 ? [[0, 0]] : [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]]) mesh(o, new THREE.CylinderGeometry(0.02, 0.02, 0.006, 10), x < 0 ? back : ink, [px * 0.055, 0.101, pz * 0.055]); for (const s of [1, -1]) mesh(o, new THREE.CylinderGeometry(0.02, 0.02, 0.006, 10).rotateX(PI / 2), ink, [s * 0.05, s * 0.05, 0.101]); return { o, x }; });
      const pool = mesh(g, pond(1.0, 0.1), fading(light(0xffc04a, 0.6, 1.6)), [0, Y, 0]), hoop = mesh(g, new THREE.TorusGeometry(0.98, 0.014, 6, 56).rotateX(PI / 2), fading(light(0xffcf5a, 0.8, 1.8)), [0, Y * 2, 0]);
      return (t, B) => { const end = S(4.8, 5.4, t), go = S(3.9, 4.8, t); size(pool, S(0.3, 1.2, t) * (1 - end)); size(hoop, S(1.6, 2.2, t) * (1 - end)); const fan = S(1.5, 2.1, t);
        cards.forEach((o, i) => { const k = S(0.3 + 0.05 * i, 0.6 + 0.05 * i, t) * (1 - end); o.visible = k > 0.01; if (!o.visible) return; const a = i / 16 * PI * 2 + t * (2.6 - 1.7 * fan) + go * 5, r = 0.92 * (1 - 0.55 * go), w = i % 2 ? 1 : -1; o.position.set(Math.sin(a) * r, 0.95 + 0.42 * w * Math.sin(t * 3.2 + i) * (1 - fan) + 0.12 * fan * w + 0.8 * go, Math.cos(a) * r); o.rotation.set(0, a + PI * S(3.0 + 0.03 * i, 3.4 + 0.03 * i, t), w * 0.3 * (1 - fan)); o.scale.setScalar(k); });
        dice.forEach((d, i) => { const u = 2.3 + i * 0.25, k = S(u - 0.3, u - 0.1, t) * (1 - end), h = Math.max(0, 1 - ((t - u + 0.3) / 0.3) ** 2) * 1.5; d.o.visible = k > 0.01; d.o.position.set(d.x, 0.1 + (t < u ? h : 0.14 * Math.max(0, Math.sin(PI * Math.min(1, (t - u) / 0.3)))), 0.62); d.o.rotation.set((t < u ? (t - u) * 11 : 0), 0.4 + i, (t < u ? (t - u) * 8 : 0)); d.o.scale.setScalar(Math.max(0.001, k)); if (B.hit(u)) B.puff('spark', [d.x, 0.1, 0.62], 0.35); });
        if (t > 3.9 && t < 4.9 && B.tick(8)) { const a = rnd(t * 7) * 6.3; B.puff('spark', [Math.cos(a) * 0.45, 0.4 + rnd(t * 3) * 1.5, Math.sin(a) * 0.45], 0.25); } };
    },
  },
  /* 벨켄: 발밑에 돌 테가 솟아 화구가 되고, 차오른 용암 속으로 천천히 가라앉는다 */
  avk_hero: {
    turn: -1.57, act: velkenHome,
    body: (t) => ({ up: -1.3 * S(3.5, 4.75, t), spin: 0.12 * Math.sin(t * 9) * S(3.4, 4.2, t) * 0.3, melt: S(4.5, 4.9, t), flash: 0.4 * S(3.6, 4.6, t) }),
    build: (g) => {
      const rock = solid(0x3d3835, 0.95), wall = Array.from({ length: 13 }, (_, i) => ({ o: mesh(g, chunk(0.13 + 0.05 * rnd(i), i + 31), rock), a: i / 13 * PI * 2, at: 0.3 + 0.09 * ((i * 5) % 13) }));
      const pool = mesh(g, pond(0.62, 0.05), fading(light(0xff6a1e, 0.9, 2.2)), [0, Y * 2, 0]), hot = mesh(g, pond(0.4, 0.1), fading(light(0xffd890, 0.7, 2)), [0, Y * 3, 0]), col = mesh(g, beam(0.42, 0.24, 2.4), beamMat(0xff7a2a, 0.7, 1.4));
      return (t, B) => { const end = S(4.9, 5.7, t); for (const w of wall) { const k = S(w.at, w.at + 0.35, t) * (1 - end); w.o.visible = k > 0.01; w.o.position.set(Math.cos(w.a) * 0.66, -0.12 + 0.2 * k, Math.sin(w.a) * 0.66); w.o.rotation.set(w.a, w.a * 2, 0); w.o.scale.set(1.1, 1.25 * k + 0.01, 1.1); }
        size(pool, S(0.7, 2.6, t) * (1 - end)); size(hot, S(1.6, 3.4, t) * (1 + 0.08 * Math.sin(t * 8)) * (1 - end)); size(col, S(3.5, 4.5, t) * (1 - end), S(3.5, 4.6, t) * (1 - end)); if (t > 1 && t < 4.9 && B.tick(3)) { const q = rnd(t * 5) * 6.3; B.puff('smoke', [Math.cos(q) * 0.5, 0.25, Math.sin(q) * 0.5], 0.3); } if (t > 1.6 && t < 4.9 && B.tick(6)) { const q = rnd(t * 7) * 6.3; B.puff('spark', [Math.cos(q) * 0.42, 0.2 + rnd(t * 3) * 0.6, Math.sin(q) * 0.42], 0.3); } if (B.hit(4.7)) for (let i = 0; i < 6; i++) B.puff('fire', [Math.cos(i) * 0.3, 0.25, Math.sin(i) * 0.3], 0.5); };
    },
  },
  /* 레테: 곁에 빈 침대 하나가 어렴풋이 나타나고, 초승달빛이 내려와 그 속으로 옅어져 사라진다 */
  alt_hero: {
    turn: -1.57, act: letheHome,
    body: (t) => ({ up: 0.35 * S(2.6, 4.6, t), melt: S(4.2, 4.85, t) }),
    build: (g) => {
      const bed = new THREE.Group(), iron = veil(0x8f86c8, 0.75), sheet = veil(0xdcd8f4, 0.7); g.add(bed); bed.position.set(0.62, 0, -0.1);
      for (const x of [-0.2, 0.2]) for (const z of [-0.45, 0.45]) mesh(bed, new THREE.CylinderGeometry(0.014, 0.014, z < 0 ? 0.62 : 0.46, 8), iron, [x, z < 0 ? 0.31 : 0.23, z]);
      for (const z of [-0.45, 0.45]) for (const y of [0.3, z < 0 ? 0.6 : 0.45]) mesh(bed, new THREE.CylinderGeometry(0.011, 0.011, 0.4, 8), iron, [0, y, z], [0, 0, PI / 2]);
      for (const x of [-0.1, 0, 0.1]) mesh(bed, new THREE.CylinderGeometry(0.007, 0.007, 0.3, 6), iron, [x, 0.45, -0.45]); mesh(bed, new THREE.BoxGeometry(0.38, 0.09, 0.88), sheet, [0, 0.29, 0]); mesh(bed, new THREE.SphereGeometry(0.1, 14, 8).scale(1.5, 0.5, 0.9), sheet, [0, 0.37, -0.32]);
      const pool = mesh(g, pond(0.95, 0.1), fading(light(0xb8a8ff, 0.5, 1.5)), [0, Y, 0]), ray = mesh(g, beam(0.2, 0.62, 2.6), beamMat(0xc8bcff, 0.6)), s = new THREE.Shape(); s.absarc(0, 0, 0.17, 0.62, PI * 2 - 0.62, false); s.absarc(0.09, 0, 0.112, PI * 2 - 1.08, 1.08, true); const moon = mesh(g, new THREE.ShapeGeometry(s, 20), light(0xe8e4ff, 0.95, 2), [0, 2.35, 0]);
      return (t, B) => { const end = S(4.8, 5.5, t), k = S(0.4, 1.5, t) * (1 - end); size(pool, k); bed.visible = k > 0.01; iron.opacity = 0.75 * k; sheet.opacity = 0.7 * k; size(moon, S(1.4, 2.4, t) * (1 - end)); moon.position.y = 2.5 - 0.2 * S(1.4, 3, t); moon.rotation.z = 0.4 + 0.1 * Math.sin(t * 2); size(ray, S(2.4, 3.6, t) * (1 - end), S(2.4, 3.6, t) * (1 - end)); if (t > 1 && t < 4.8 && B.tick(3)) { const q = rnd(t * 7) * 6.3; B.puff('spark', [Math.cos(q) * 0.45, 0.2 + rnd(t * 3) * 1.4, Math.sin(q) * 0.45], 0.22); } };
    },
  },
  /* 마르타 */
  amta_hero: {
    act: martaHome,
    body: (t) => ({ melt: S(4.45, 4.9, t) }),
    // 문짝으로 땅을 한 번 짚으면 등 뒤로 격벽이 펼쳐지고 등이 하나씩 켜진다. 몸이 떠나면 격벽도 땅으로 내려간다
    build: (g) => { const W = bulkhead(0xf0964a, 0.4), pool = mesh(g, pond(0.95, 0.1), fading(light(0xff9a3c, 0.5, 1.5)), [0, Y, -0.1]); W.root.position.z = -0.42; g.add(W.root); return (t, B) => { const end = S(4.75, 5.5, t), sink = 1 - S(0.55, 1.0, t) * (1 - end); W.update(t, S(0.95, 2.1, t), 0, sink); size(pool, S(1.5, 2.6, t) * (1 - end)); if (B.hit(0.62)) for (let i = 0; i < 5; i++) B.puff('smoke', [0.2 + Math.sin(i - 2) * 0.16, 0.04, 0.16], 0.4); if (B.hit(0.9) || B.hit(5.0)) for (let i = 0; i < 6; i++) B.puff('smoke', [(i - 2.5) * 0.28, 0.05, -0.36], 0.45); }; },
  },
  /* 볼코바 */
  vlk_hero: {
    act: volkovaHome,
    body: (t) => ({ melt: S(4.45, 4.9, t) }),
    // 드론 고리가 몸을 훑는 높이를 따라 푸른 빛테가 오르내리고, 땅에는 옅은 격자가 켜진다
    build: (g) => { const pool = mesh(g, pond(0.8, 0.2), fading(light(0x2aa8ff, 0.5, 1.5)), [0, Y, 0]), marks = [0.42, 0.6].map((r, i) => mesh(g, flat(r + 0.006, r, 64), light(0x5fd8ff, 0.8, 1.6), [0, Y * (1.4 + i * 0.3), 0])), halo = mesh(g, ring(0.37, 0.004, 64).rotateX(PI / 2), light(0x7fe4ff, 0.9, 2)), col = mesh(g, beam(0.2, 0.36, 1.7), beamMat(0x3cb8ff, 0.5, 1.3)); return (t, B) => { const on = S(0.6, 1.4, t), end = S(4.8, 5.5, t), k = on * (1 - end); size(pool, k); marks.forEach((o, i) => { size(o, k); o.rotation.y = t * (i ? 0.6 : -0.9); }); const y = 0.55 + 0.38 * Math.sin((t - 1.2) * 1.7) * S(1.2, 2, t); halo.position.y = y; size(halo, S(1.0, 1.6, t) * (1 - S(4.6, 5.0, t))); size(col, S(3.9, 4.6, t) * (1 - S(4.9, 5.5, t)), S(3.8, 4.7, t)); if (t > 1.4 && t < 4.7 && B.tick(4)) { const a = rnd(t * 9) * 6.3; B.puff('spark', [Math.cos(a) * 0.36, y, Math.sin(a) * 0.36], 0.25); } }; },
  },
  /* 아르케 */
  arc_hero: {
    act: archeHome,
    body: (t) => ({ melt: S(4.45, 4.9, t) }),
    // 땅에서 딱지 꽃잎이 돋아 봉오리처럼 몸을 감싸고, 그대로 땅속으로 꺼진다
    build: (g) => { const C = cradle(0xb8e05a, 0.54); C.root.position.z = 0.1; g.add(C.root); return (t, B) => { if (B.hit(0.9)) for (let i = 0; i < 6; i++) B.puff('smoke', [Math.cos(i * 1.05) * 0.4, 0.05, Math.sin(i * 1.05) * 0.4], 0.5); if (B.hit(3.9)) B.puff('smoke', [0, 0.1, 0], 0.7); C.update(t, S(0.8, 1.9, t), S(2.2, 4.1, t), S(4.75, 5.6, t)); }; },
  },
  /* 에코 */
  aech_hero: {
    act: echoHome,
    body: (t) => ({ melt: S(4.45, 4.9, t) }),
    // 땅에서 넋 여섯이 하나씩 떠올라 그의 둘레를 돌다가, 몸이 연기로 풀리면 함께 위로 빨려 올라간다
    build: (g) => { const N = 6, pool = mesh(g, pond(0.8, 0.1), fading(light(0x2fc8b8, 0.45, 1.5)), [0, Y, 0]), P = Array.from({ length: N }, (_, i) => { const q = soul(0x8fe8d8, 0.52); g.add(q.root); void i; return q; }); return (t, B) => { const end = S(4.6, 5.4, t); size(pool, S(0.5, 1.6, t) * (1 - end)); P.forEach((q, i) => { const on = S(0.5 + i * 0.3, 1.3 + i * 0.3, t), a = i / N * PI * 2 + t * (0.5 + 0.5 * S(2.5, 4.6, t)) + 0.6 * S(3, 4.6, t) * t, R = 0.62 - 0.4 * S(3.9, 5.0, t); q.root.position.set(Math.sin(a) * R, -0.3 + 0.32 * on + 0.1 * Math.sin(t + i * 2) * on + 0.9 * S(4.3, 5.3, t), Math.cos(a) * R); q.update(t, on * (1 - end), i * 0.37, S(4.3, 5.0, t)); }); if (t > 0.6 && t < 4.6 && B.tick(3)) { const a = rnd(t * 7) * 6.3; B.puff('smoke', [Math.sin(a) * 0.3, 0.05, Math.cos(a) * 0.3], 0.3); } }; },
  },
  /* 에반 */
  aev_hero: {
    act: evanHome,
    body: (t) => ({ melt: S(4.45, 4.9, t) }),
    build: (g) => { // 발밑에서 검은 결정이 하나씩 돋아 몸을 에워싸고, 마지막에 몸을 삼켰다가 산산이 깨져 자리가 빈다
      const N = 7, C = Array.from({ length: N }, (_, i) => { const c = crystal(0xff7a22, 0.34 + 0.1 * rnd(i + 3)), a = i / N * PI * 2 + 0.45; c.root.position.set(Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4); c.root.rotation.y = a * 2.3; g.add(c.root); return c; }), big = crystal(0xff7a22, 0.86); g.add(big.root);
      const M0 = fading(light(0xff6a1a, 0, 1.5)), pool = mesh(g, pond(0.62), M0, [0, 0.012, 0]);
      const end = () => { for (const c of [...C, big]) c.dispose(); }; g.addEventListener('removed', end);
      return (t, B) => { C.forEach((c, i) => c.update(t + i, S(0.7 + i * 0.36, 1.6 + i * 0.36, t), S(4.5, 5.2, t))); big.update(t, S(3.3, 4.3, t), S(4.5, 5.2, t)); M0.opacity = 0.7 * S(0.5, 3.5, t) * (1 - S(4.6, 5.1, t)); size(pool, 0.6 + 0.5 * S(0.5, 4, t)); if (t > 0.8 && t < 4.4 && B.tick(5)) B.puff('spark', [(rnd(t * 91) - 0.5) * 0.8, 0.1 + 0.5 * rnd(t * 37), (rnd(t * 53) - 0.5) * 0.8], 0.5); if (B.hit(4.5)) for (let i = 0; i < 6; i++) B.puff(i % 2 ? 'spark' : 'smoke', [(rnd(i) - 0.5) * 0.4, 0.3 + 0.1 * i, (rnd(i + 9) - 0.5) * 0.4], 0.8); }; },
  },
  /* 그리트 */
  agrt_hero: {
    act: gritHome,
    body: (t) => ({ melt: S(4.45, 4.9, t) }),
    build: (g) => { // 둘레에 고철 더미가 떨어지고, 등 뒤에서 고철이 뭉쳐 거인으로 일어선다. 거인이 그를 덮으며 무너지면 자리가 빈다
      const N = 6, H = Array.from({ length: N }, (_, i) => { const h = scrapHeap(0xff9a3c, 0.62), a = i / N * PI * 2 + 0.5; h.root.position.set(Math.sin(a) * 0.62, 0, Math.cos(a) * 0.62); h.root.rotation.y = i * 1.7; g.add(h.root); return h; }), big = scrapGiant(0xff9a3c, 0.42); big.root.position.set(0, 0, -0.42); g.add(big.root); g.addEventListener('removed', () => { for (const h of [...H, big]) h.dispose(); });
      return (t, B) => { H.forEach((h, i) => h.update(t + i, S(0.4 + i * 0.16, 1.0 + i * 0.16, t), S(1.9 + i * 0.14, 2.6 + i * 0.14, t))); const u = S(1.7, 4.0, t); big.root.position.z = -0.42 + 0.34 * S(4.1, 4.6, t); big.update(t, u < 1 ? (t - 1.7) / 2.3 : 1, 0, 0, Math.max(0, (t - 4.4) / 0.95)); for (let i = 0; i < N; i++) if (B.hit(0.85 + i * 0.16)) B.puff('spark', [Math.sin(i / N * PI * 2 + 0.5) * 0.62, 0.06, Math.cos(i / N * PI * 2 + 0.5) * 0.62], 0.6); if (t > 2 && t < 3.9 && B.tick(6)) B.puff('spark', [(rnd(t * 31) - 0.5) * 0.7, 0.3 + 0.9 * rnd(t * 17), -0.4], 0.6); if (B.hit(4.65)) for (let i = 0; i < 6; i++) B.puff('smoke', [Math.cos(i * 1.05) * 0.4, 0.08, Math.sin(i * 1.05) * 0.4], 0.8); }; },
  },
  /* 린네아 */
  alin_hero: {
    act: linneaHome,
    body: (t) => ({ melt: S(4.45, 4.9, t) }),
    build: (g) => { // 둘레에 얼음 기둥이 솟아 성소가 서고, 눈보라가 짙어지다 기둥이 가라앉으며 함께 사라진다
      const T = sanctum(0x8ff0dc, 0.3), pool = mesh(g, pond(0.8, 0.1), fading(light(0x8ff0dc, 0.3, 1.5)), [0, Y, 0]); g.add(T.root); g.addEventListener('removed', () => T.dispose());
      return (t, B) => { T.update(t, S(0.9, 2.2, t), S(4.3, 4.95, t)); size(pool, S(0.5, 1.6, t) * (1 - S(4.4, 4.95, t))); if (t > 2.2 && t < 4.6 && B.tick(7)) B.puff('smoke', [(rnd(t * 31) - 0.5) * 1.3, 0.1 + 0.9 * rnd(t * 17), (rnd(t * 23) - 0.5) * 1.3], 0.45); if (B.hit(4.6)) for (let i = 0; i < 6; i++) B.puff('smoke', [Math.cos(i * 1.05) * 0.35, 0.12 + 0.12 * i, Math.sin(i * 1.05) * 0.35], 0.8); }; },
  },
  /* 마렌 */
  amar_hero: {
    act: marenHome,
    body: (t) => ({ melt: S(4.45, 4.9, t) }),
    build: (g) => { // 발밑에 소용돌이가 열리고, 경례를 마친 그가 뛰어들면 물기둥이 솟았다가 물이 닫힌다
      const W = whirlpool(0x38c8ff, 0.27), J = geyser(0x38c8ff, 0.36); W.root.position.y = Y; g.add(W.root, J.root); g.addEventListener('removed', () => { W.dispose(); J.dispose(); });
      return (t) => { W.update(t, S(1.8, 3.2, t) * (1 - S(4.6, 4.98, t))); J.update(t, t < 4.28 ? 0 : Math.min(1, (t - 4.28) / 0.7)); J.root.visible = t > 4.28 && t < 4.98; }; },
  },
  /* 타래 */
  [TARAE_ID]: {
    turn: -1.57,
    act: taraeHome,
    body: (t) => ({ melt: S(4.45, 4.9, t) }),
    build: (g) => { // 갈고리가 하늘로 솟아 구름 위 무언가에 걸리고, 두 번 당기니 줄이 팽팽해진다. 품값으로 받은 나사 하나를 튕겨 주머니에 넣고 줄에 매달려 끌려 올라간다
      const mix = (a: number, b: number, k: number): number => a + (b - a) * k, hemp = solid(0xe6dcc4, 0.95, 0, { vertexColors: true, emissive: 0x4a4030, emissiveIntensity: 0.5 }), iron = solid(0xffffff, 0.5, 0.35, { vertexColors: true }), brass = solid(0xf0c060, 0.35, 0.6, { emissive: 0x6a4210, emissiveIntensity: 0.7 }), K = 1 / 1.83, cord = new Cord(hemp, 60), hook = mesh(g, hookGeo(), iron), bolt = kid(g), pool = mesh(g, pond(0.6, 0.1), fading(light(0xe0704c, 0.4, 1.2)), [0, Y, 0]); g.add(cord.mesh); mesh(bolt, turn([[0.001, 0], [0.011, 0], [0.011, 0.05], [0.026, 0.05], [0.026, 0.068], [0.001, 0.07]], 6, 0.3), brass);
      g.addEventListener('removed', () => { cord.mesh.dispose(); hemp.dispose(); iron.dispose(); brass.dispose(); });
      return (t, B) => {
        const tug = Math.max(S(1.35, 1.45, t) * (1 - S(1.5, 1.66, t)), S(1.75, 1.85, t) * (1 - S(1.9, 2.06, t))), lift = 2.4 * K * S(HOME_UP, 4.95, t) ** 1.6, hx = -0.28 * K, hy = 1.84 * K - 0.2 * K * tug + lift, hz = 0.2 * K, fly = S(0.55, 0.95, t), top = mix(2.45, 3.3, fly) - 0.05 * tug, taut = S(0.95, 1.4, t), out = 1 - S(4.55, 4.92, t), h = S(1.0, 1.12, t);
        cord.begin(); if (t > 0.6 && out > 0.01) cord.run((u, o) => { const q = 4 * u * (1 - u), w = (1 - taut) * q; return o.set(hx + 0.12 * w * Math.sin(u * 7 + t * 9) + 0.006 * taut * q * Math.sin(t * 70) * (tug + 0.3 * (lift > 0 ? 1 : 0)), mix(hy, Math.max(top, hy + 0.05), u), hz + 0.1 * w * Math.cos(u * 6 + t * 7)); }, 44, 0.0125 * (0.85 + 0.15 * taut) * out); cord.end();
        hook.position.set(hx, top + 0.18, hz); hook.rotation.set(PI + 0.4 * Math.sin(t * 9) * (1 - h), 0, 0); size(hook, t > 0.6 ? 0.75 * K * 1.1 * (1 - h) : 0); if (B.hit(1.02)) for (let i = 0; i < 3; i++) B.puff('spark', [hx, 1.9 + 0.1 * i, hz], 0.5);
        const f = Math.min(1, Math.max(0, (t - 2.62) / 0.36)), c = S(2.3, 2.5, t), pk = S(3.0, 3.25, t); bolt.position.set(mix(0.3, 0.22, pk) * K, (mix(1.24, 1.2, pk)) * K + 0.42 * 4 * f * (1 - f), mix(0.44, 0.2, pk) * K); bolt.rotation.set(f * 19, 0, 0.5 + f * 4); size(bolt, 1.15 * c * (1 - S(3.18, 3.3, t))); if (B.hit(2.8)) B.puff('spark', [bolt.position.x, bolt.position.y, bolt.position.z], 0.35);
        for (const x of [1.45, 1.85]) if (B.hit(x)) for (let i = 0; i < 3; i++) B.puff('smoke', [(i - 1) * 0.16, 0.05, 0.05], 0.4); if (B.hit(HOME_UP + 0.05)) for (let i = 0; i < 7; i++) B.puff('smoke', [Math.cos(i * 0.9) * 0.3, 0.05, Math.sin(i * 0.9) * 0.3], 0.6); size(pool, S(3.6, 4.0, t) * (1 - S(4.4, 4.9, t)));
      }; },
  },
  /* 마그나 */
  amag_hero: {
    act: magnaHome,
    body: (t) => ({ melt: S(4.45, 4.9, t) }),
    build: (g) => { // 하늘에서 거대 자석이 사슬에 매달려 내려와 그를 가운데 두고 선다. 고철이 끌려오고, 자석이 다시 올라갈 때 함께 끌려 올라간다
      const B0 = bigMagnet(0xffcf5a, 0.6), C = Array.from({ length: 4 }, (_, i) => { const c = scrapChunk(0xffcf5a, 0.4, i + 1), a = i * 1.57 + 0.8; c.root.position.set(Math.sin(a) * 1.05, 0, Math.cos(a) * 1.05); g.add(c.root); return c; }); B0.root.position.y = Y; g.add(B0.root); g.addEventListener('removed', () => { for (const c of [B0, ...C]) c.dispose(); });
      return (t, B) => { const q = S(2.0, 3.0, t); B0.update(t, Math.min(1, Math.max(0, (t - 0.9) / 0.9)), q, 0, S(3.95, 4.9, t)); C.forEach((c, i) => c.update(t, Math.min(1, Math.max(0, (t - 1.9 - i * 0.18) / 0.55)), S(3.8 + i * 0.1, 4.6 + i * 0.1, t))); if (B.hit(1.62)) for (let i = 0; i < 6; i++) B.puff('smoke', [Math.cos(i * 1.05) * 0.6, 0.06, Math.sin(i * 1.05) * 0.4], 0.7); for (let i = 0; i < 4; i++) if (B.hit(2.34 + i * 0.18)) B.puff('spark', [Math.sin(i * 1.57 + 0.8) * 1.05, 0.08, Math.cos(i * 1.57 + 0.8) * 1.05], 0.6); }; },
  },
  /* 아스테르 */
  aast_hero: {
    act: asterHome,
    body: (t) => ({ melt: S(4.45, 4.9, t) }),
    build: (g) => { // 머리 위로 그의 전함이 미끄러져 들어와 멎고, 배 밑에서 빛기둥이 내려온다. 드론 둘이 곁을 지키다 함께 떠오르고, 배가 앞으로 빠져나간다
      const W = warship(0xffb648, 0.25), D = [1, -1].map((s) => { const d = repairDrone(0xffb648, 0.55); d.root.position.set(s * 0.62, 0, 0.1); g.add(d.root); return d; }), col = shaft(0xffa030, 2.3), pool = mesh(g, pond(0.7, 0.1), fading(light(0xffa030, 0.35, 1.3)), [0, Y, 0]); W.root.position.set(0, 2.45, 0); g.add(W.root, col.o); g.addEventListener('removed', () => { for (const d of [W, col, ...D]) d.dispose(); });
      return (t, B) => { const on = S(2.0, 2.7, t) * (1 - S(4.4, 4.85, t)); W.update(t, S(0.7, 2.1, t), 0, S(4.35, 4.95, t)); col.set(on); size(pool, S(1.9, 2.7, t) * (1 - S(4.4, 4.9, t))); D.forEach((d, i) => d.update(t + i * 1.7, S(1.2 + i * 0.25, 2.1 + i * 0.25, t), S(2.3, 2.8, t) * (1 - S(3.8, 4.2, t)), S(3.8, 4.8, t))); if (t > 2.6 && t < 4.6 && B.tick(6)) B.puff('spark', [(rnd(t * 91) - 0.5) * 0.4, 0.1 + 0.8 * rnd(t * 37), (rnd(t * 53) - 0.5) * 0.4], 0.45); }; },
  },
  /* 리엔 */
  arie_hero: {
    act: rienHome,
    body: (t) => ({ melt: S(4.45, 4.9, t) }),
    build: (g) => { // 부르는 소리에 메아리 분신 넷이 둘레에서 하나씩 대답하며 나타나고, 물결이 겹치다가 넷이 가운데로 모여 함께 흩어진다
      const N = 4, P = Array.from({ length: N }, () => { const d = double(0xb9a6ff, 0.5); g.add(d.root); return d; }), C = Array.from({ length: 2 }, () => { const c = chime(0xa27bff, 0.62); c.root.position.y = Y; g.add(c.root); return c; }), pool = mesh(g, pond(0.8, 0.1), fading(light(0x9a78ff, 0.4, 1.5)), [0, Y, 0]); g.addEventListener('removed', () => { for (const d of [...P, ...C]) d.dispose(); });
      return (t) => { size(pool, S(0.5, 1.6, t) * (1 - S(4.4, 4.9, t))); P.forEach((d, i) => { const a = i / N * PI * 2 + PI / 4 + 0.25 * t, R = 0.72 - 0.66 * S(3.7, 4.6, t); d.root.position.set(Math.sin(a) * R, 0, Math.cos(a) * R); d.root.rotation.y = a + PI; d.update(t + i * 2.3, S(1.0 + i * 0.4, 1.7 + i * 0.4, t), S(4.3, 4.85, t), 0, 0, 0, S(2.6 + i * 0.1, 3.3 + i * 0.1, t)); }); C.forEach((c, i) => c.update(t, ((t - 0.8 - i * 0.7) % 1.4) / 1.4 * (t > 0.8 + i * 0.7 && t - ((t - 0.8 - i * 0.7) % 1.4) < 3.55 ? 1 : 0))); }; },
  },
  /* 카야 */
  ky_hero: {
    turn: -1.57,
    act: kayaHome,
    body: (t) => ({ melt: S(4.4, 4.85, t), spin: 0 }),
    build: (g) => { // 모래바람이 돌며 수배 전단 여덟 장이 둘레에 떠오른다. 한 장씩 살펴보다가 바람이 세지고, 전단과 함께 흩어진다
      const N = 8, paper = solid(0xd9bd8c, 0.95, 0, { side: THREE.DoubleSide }), ink = solid(0x3a2616, 0.95, 0, { side: THREE.DoubleSide }), stamp = solid(0xa82c1c, 0.9, 0, { side: THREE.DoubleSide }), sheet = leaf(0.2, 0.28), box = leaf(0.13, 0.12, 0.004), bar = leaf(0.15, 0.022, 0.004), thin = leaf(0.12, 0.01, 0.004), head = new THREE.CircleGeometry(0.032, 18).translate(0, 0.055, 0.007), bust = new THREE.CircleGeometry(0.05, 18, 0, PI).translate(0, -0.018, 0.007), seal = new THREE.RingGeometry(0.018, 0.026, 20).translate(0.055, -0.095, 0.006), skin = solid(0xc7a16d, 0.95);
      const L = Array.from({ length: N }, () => { const o = kid(g); mesh(o, sheet, paper); mesh(o, box, ink, [0, 0.03, 0]); mesh(o, head, skin); mesh(o, bust, skin); mesh(o, bar, ink, [0, 0.112, 0]); mesh(o, bar, ink, [0, -0.062, 0]); mesh(o, thin, ink, [-0.01, -0.09, 0]); mesh(o, thin, ink, [-0.01, -0.108, 0]); mesh(o, seal, stamp); return o; });
      return (t, B) => { const gust = S(3.4, 4.6, t); L.forEach((o, i) => { const on = S(0.4 + i * 0.16, 1.2 + i * 0.16, t) * (1 - S(4.45, 4.85, t)), a = i / N * PI * 2 + t * 0.35 + gust * gust * 5, R = 0.62 + 0.22 * (1 - on) + 0.12 * Math.sin(t * 1.3 + i) + 0.1 * gust; o.position.set(Math.sin(a) * R, 0.12 + (0.32 + 0.3 * (i % 3) * 0.6) * on + 0.03 * Math.sin(t * 2.3 + i * 2) + 0.7 * gust * gust, Math.cos(a) * R); o.rotation.set(0.12 * Math.sin(t * 2 + i) + gust * 2 * (i % 2 ? 1 : -1), a + PI * 0 + 0.3 * Math.sin(t * 1.7 + i), 0.16 * Math.sin(t * 1.9 + i * 3)); size(o, on * 1.3); }); if (t > 0.3 && t < 4.8 && B.tick(5 + 9 * gust)) { const a = rnd(t * 61) * PI * 2; B.puff('smoke', [Math.sin(a) * 0.55, 0.05 + 0.4 * gust * rnd(t * 17), Math.cos(a) * 0.55], 0.45 + 0.4 * gust); } }; },
  },
  /* 무영 */
  mu_hero: {
    turn: -1.57,
    act: muyoungHome,
    body: (t) => ({ melt: S(2.7, 3.5, t) }),
    build: (g) => { // 두 손을 얼굴에 모으고 탈을 벗으면 몸이 먼저 스러진다. 허공에 남은 세 탈이 한 바퀴 돌며 고개를 까딱이다가 하나씩 뒤집혀 사라진다
      const live = newLive(), wood = paint(MASK_LOOK, live), M = [0, 1, 2].map((i) => { const q = maskShape(i).clone(); q.computeBoundingBox(); const b = q.boundingBox!, c = b.getCenter(new THREE.Vector3()), h = b.max.y - b.min.y; q.translate(-c.x, -c.y, -c.z).scale(1 / h, 1 / h, 1 / h); return mesh(g, q, wood); }), C = [0xe8412f, 0x6c55d8, 0xffe6b8].map((c) => mesh(g, new THREE.RingGeometry(0.42, 0.5, 40), light(c, 0.7, 1.6))), pool = mesh(g, pond(0.75, 0.1), fading(light(0xff6a4a, 0.4, 1.4)), [0, Y, 0]);
      return (t, B) => { live.uTime.value = t; size(pool, S(0.4, 1.4, t) * (1 - S(4.5, 4.95, t))); M.forEach((o, i) => { const on = i ? S(2.9 + i * 0.12, 3.25 + i * 0.12, t) : S(2.45, 2.75, t), out = S(4.1 + i * 0.22, 4.4 + i * 0.22, t), a = S(2.9, 4.4, t) * PI * 2 + i * PI * 2 / 3, R = 0.42 * S(2.9, 3.5, t), k = on * (1 - out); o.position.set(Math.sin(a) * R, 0.9 - 0.06 * S(2.9, 3.4, t) + 0.03 * Math.sin(t * 5 + i * 2) + 0.16 * out, Math.cos(a) * R + 0.09 * (1 - S(2.9, 3.4, t))); o.rotation.set(0, out * PI * 3 + 0.3 * Math.sin(t * 2 + i), 0.24 * Math.sin(t * 6 + i * 2)); size(o, k * (0.17 + 0.19 * S(2.9, 3.4, t))); C[i].position.copy(o.position); C[i].position.z -= 0.02; const f = S(0, 1, (t - 4.1 - i * 0.22) / 0.3); size(C[i], f > 0 && f < 1 ? 0.2 + 0.5 * f : 0); (C[i].material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - f); if (B.hit(4.35 + i * 0.22)) B.puff('spark', [o.position.x, o.position.y, o.position.z], 0.9); }); if (B.hit(2.8)) for (let i = 0; i < 5; i++) B.puff('smoke', [(rnd(i) - 0.5) * 0.3, 0.1 + 0.16 * i, 0], 0.5); }; },
  },
  /* 시구르 */
  sg_hero: {
    turn: -1.57,
    act: sigurHome,
    body: (t) => ({ melt: S(4.45, 4.9, t), frost: 0.6 * S(3.2, 4.4, t) }),
    build: (g) => { // 도끼를 짚고 서면 둘레에 언 나무 다섯 그루가 자라 작은 숲이 된다. 눈발이 짙어지고, 숲이 그를 가린 채 눈가루로 흩어진다
      const wood = needles(), Q = [pine(3, 10, 0.026, 0.23, 0.14), pine(8, 9, 0.028, 0.25, 0.12)], T = Array.from({ length: 5 }, (_, i) => { const o = mesh(g, Q[i % 2], wood), a = i / 5 * PI * 2 + PI; o.position.set(Math.sin(a) * 0.74, 0, Math.cos(a) * 0.62); o.rotation.y = i * 2.1; return o; }), snow = mesh(g, pond(1.05, 0.35), fading(veil(0xe6f3fa, 0.85)), [0, Y, 0]);
      return (t, B) => { size(snow, S(0.2, 1.4, t) * (1 - S(4.6, 5, t))); T.forEach((o, i) => { const on = S(0.5 + i * 0.22, 1.5 + i * 0.22, t), out = S(4.2, 4.85, t), h = (i === 0 ? 1.5 : 0.75 + 0.25 * rnd(i)) * on * (1 + 0.06 * Math.sin(Math.min(1, on) * PI)); size(o, h * (1 - out), h * (1 - 0.5 * out), h * (1 - out)); if (B.hit(0.6 + i * 0.22)) B.puff('smoke', [o.position.x, 0.05, o.position.z], 0.6); }); if (t > 0.6 && t < 4.9 && B.tick(4 + 8 * S(3.2, 4.4, t))) { const a = rnd(t * 43) * PI * 2, r = 0.7 * rnd(t * 19); B.puff('smoke', [Math.sin(a) * r, 0.1 + 0.8 * rnd(t * 71), Math.cos(a) * r], 0.4); } }; },
  },
  /* 모스 */
  amos_hero: {
    turn: -1.57, act: mosHome,
    body: (t) => ({ fwd: -0.3 * S(3.9, 4.7, t), melt: S(4.25, 4.75, t) }),
    // 문짝을 내려놓으면 등 뒤로 이끼 낀 돌기둥 둘이 솟고 처마돌이 얹힌다. 지키던 문이 열려 따뜻한 빛이 차고, 그 안으로 물러선 뒤 문이 내려앉는다
    build: (g) => { const stone = solid(0x777870, 0.95, 0, { vertexColors: true }), G = kid(g, [0, 0, -0.42]), P = [-1, 1].map((s) => mesh(G, postGeo(s + 3), stone, [s * 0.6, 0, 0])), cap = mesh(G, postGeo(9), stone, [0, 0, 0]), glow = mesh(G, new THREE.PlaneGeometry(0.98, 1.62).translate(0, 0.81, 0), light(0xffb44a, 0.75, 1.5), [0, 0, -0.03]), pool = mesh(g, pond(1, 0.15), fading(light(0xffa63c, 0.5, 1.5)), [0, Y, 0]); cap.rotation.z = PI / 2;
      return (t, B) => { const out = S(4.45, 4.95, t), open = S(2.5, 3.5, t) * (1 - out); P.forEach((o, i) => { const on = S(1.5 + i * 0.25, 2.1 + i * 0.25, t); size(o, 1, 1.68 * Math.max(0, on * (1 - out)), 1); o.visible = on > 0.01 && out < 0.99; if (B.hit(1.55 + i * 0.25)) for (let j = 0; j < 4; j++) B.puff('smoke', [o.position.x + (j - 1.5) * 0.14, 0.05, -0.35], 0.7); }); const c = S(2.15, 2.45, t); cap.visible = c > 0.01 && out < 0.99; cap.scale.set(1.05, 1.62, 1.05); cap.position.set(0.81, 1.8 * (1 - out) + 0.55 * (1 - c), 0); if (B.hit(2.44)) for (const x of [-0.6, 0.6]) { B.puff('smoke', [x, 1.7, -0.4], 0.8); B.puff('spark', [x, 1.7, -0.35], 0.6); } size(glow, open, 1 - 0.9 * out, 1); size(pool, S(0.6, 1.6, t) * 0.5 + 0.5 * open, 1, S(0.6, 1.6, t) * 0.5 + 0.5 * open); if (out > 0.98) pool.visible = false; if (B.hit(4.9)) for (let j = 0; j < 5; j++) B.puff('smoke', [(j - 2) * 0.3, 0.08, -0.4], 0.8); if (t > 2.7 && t < 4.8 && B.tick(7)) B.puff('spark', [(rnd(t * 31) - 0.5) * 0.8, 0.2 + 1.3 * rnd(t * 47), -0.35], 0.35); }; },
  },
  // 라훈: 멀리서 온 신호에 귀를 기울이고 가방을 툭 친 뒤, 낮게 웅크려 발밑에 번개를 모았다가 한 줄기로 튀어 나간다
  arah_hero: {
    turn: -1.57, act: rahunHome,
    body: (t) => ({ fwd: 4.6 * Math.max(0, (Math.min(5, t) - 4.25) / 0.6) ** 1.7, melt: S(4.5, 4.78, t), flash: 0.25 * S(3.4, 4.2, t) + 1.4 * S(4.2, 4.6, t) }),
    build: (g) => {
      const blue = (k = 1) => light(0x2a7cff, 0.95, 2.1 * k), hot = light(0xe6f6ff, 0.95, 1.8);
      /** 꺾인 번개 한 가닥 (길이 1, +z 쪽) */
      const zig = (seed: number, n: number, wild: number, w: number): THREE.BufferGeometry => { const P: P3[] = Array.from({ length: n + 1 }, (_, i) => { const e = i && i < n ? wild : 0; return [(rnd(i * 3 + seed) - 0.5) * e, (rnd(i * 5 + seed) - 0.5) * e, i / n]; }); return sweep(P, [[w, w], [w, w], [w * 0.2, w * 0.2]], { seg: n * 3, sec: [[1, 0], [0, 1], [-1, 0], [0, -1]] }); };
      const pool = mesh(g, pond(0.95, 0.1), fading(light(0x2a7cff, 0.6, 1.5)), [0, Y, 0]), legs = Array.from({ length: 14 }, (_, i) => { const o = kid(g, [0, 0.04, 0]); mesh(o, zig(i, 6, 0.16, 0.012), blue()); mesh(o, zig(i, 6, 0.16, 0.004), hot); return o; }), wind = Array.from({ length: 8 }, (_, i) => { const o = kid(g, [0, 0.1, 0]); mesh(o, zig(i + 40, 5, 0.12, 0.009), blue()); return o; });
      const dash = [0, 1, 2].map((i) => { const o = kid(g, [0, 0.45, 0]); mesh(o, zig(i + 70, 11, 0.1 + 0.05 * i, 0.03 - 0.006 * i), blue(1.2)); mesh(o, zig(i + 70, 11, 0.1 + 0.05 * i, 0.011), hot); return o; }), call = [0, 1, 2].map(() => mesh(g, ring(0.2, 0.006, 40), light(0x58b0ff, 0.8, 1.8), [0.42, 0.98, 0.05], [0, PI / 2, 0]));
      return (t, B) => {
        const c = S(2.9, 4.1, t), go = S(4.3, 4.72, t), out = 1 - S(4.8, 5.35, t), beat = Math.floor(t * 15); size(pool, c * out);
        // 신호: 왼귀로 좁혀 드는 고리 셋
        call.forEach((o, i) => { const q = (t * 1.1 + i / 3) % 1, k = S(0.5, 0.8, t) * (1 - S(1.5, 1.9, t)); size(o, 1.5 - 1.2 * q); o.position.x = 0.62 - 0.45 * q; o.visible = k > 0.02; (o.material as THREE.MeshBasicMaterial).opacity = 0.9 * k * Math.sin(PI * q); });
        legs.forEach((o, i) => { const on = rnd(beat * 1.7 + i * 9) < 0.35 + 0.4 * c; o.rotation.set(-0.04, i / 14 * PI * 2 + rnd(beat + i), 0); const k = on ? c * out * (0.45 + 0.5 * rnd(beat + i * 3)) : 0; size(o, +(k > 0.02), +(k > 0.02), k); });
        wind.forEach((o, i) => { const on = rnd(beat * 2.3 + i * 5) < 0.5; o.rotation.set(-1.1 - 0.4 * rnd(i + beat), i / 8 * PI * 2 + t * 3, 0); const k = on ? c * (1 - go) * (0.3 + 0.4 * rnd(i)) : 0; size(o, +(k > 0.02), +(k > 0.02), k); o.position.set(Math.sin(i / 8 * PI * 2) * 0.24, 0.1, Math.cos(i / 8 * PI * 2) * 0.24); });
        dash.forEach((o, i) => { const w = S(4.72, 5.15, t); o.position.y = 0.3 + 0.28 * i; const f = go > 0.01 ? 1 - w : 0; size(o, f * (0.8 + 0.4 * rnd(beat + i)), f, 5.2 * go * f); o.position.z = 5.2 * w; });
        if (B.hit(2.1)) B.puff('smoke', [0.2, 0.55, -0.02], 0.12); if (B.hit(3.15)) for (let i = 0; i < 4; i++) B.puff('smoke', [Math.cos(i * 1.6) * 0.25, 0.04, Math.sin(i * 1.6) * 0.25], 0.3);
        if (t > 3 && t < 4.4 && B.tick(12)) B.puff('spark', [(rnd(t * 7) - 0.5) * 0.9, 0.05, (rnd(t * 3) - 0.5) * 0.9], 0.3); if (B.hit(4.4)) for (let i = 0; i < 9; i++) { B.puff('smoke', [(rnd(i) - 0.5) * 0.7, 0.08, -0.1 - 0.5 * rnd(i + 4)], 0.75); B.puff('spark', [(rnd(i + 2) - 0.5) * 0.6, 0.2, 0.3 * i], 0.5); }
      };
    },
  },
  /* 도르: 쪼그려 앉아 씨를 묻고 두드리면 둘레에 이랑이 줄 맞춰 솟고, 무가 차례로 돋는다. 일어나 팔짱을 끼고 고개를 한 번 끄덕인다 */
  ador_hero: {
    turn: -1.57, act: dorHome,
    body: (t) => ({ up: 0, melt: S(4.35, 4.95, t) }),
    build: (g) => {
      const soil = solid(0x5a4530, 1), skin = solid(0xffffff, 0.7, 0, { vertexColors: true }), mound = sweep([[0, 0, -0.62], [0, 0.012, -0.5], [0, 0.016, 0], [0, 0.012, 0.5], [0, 0, 0.62]], [[0.02, 0.01], [0.082, 0.05], [0.09, 0.056], [0.082, 0.05], [0.02, 0.01]], { seg: 26 }), one = radishGeo();
      const rows = [-0.86, -0.56, 0.56, 0.86].map((x, i) => { const o = mesh(g, mound, soil, [x, -0.07, -0.06]); return { o, at: 0.95 + 0.14 * (Math.abs(x) > 0.7 ? 1 : 0) + 0.04 * i }; }), crop = rows.flatMap((r, i) => [0, 1, 2, 3].map((j) => { const o = kid(g, [r.o.position.x, 0, -0.46 + j * 0.27]); o.rotation.y = i * 1.3 + j * 2.1; mesh(o, one, skin); return { o, at: 1.75 + 0.24 * j + 0.05 * i, k: 0.135 + 0.018 * Math.sin(i * 2.3 + j * 1.7) }; }));
      const pool = mesh(g, pond(1.35, 0.1), fading(light(0xffb648, 0.5, 1.3)), [0, Y, 0]), ray = mesh(g, beam(0.6, 0.85, 3), beamMat(0xffcf7a, 0.42, 1.1));
      return (t, B) => { const end = S(4.95, 5.6, t); for (const r of rows) { r.o.position.y = -0.07 + 0.075 * S(r.at, r.at + 0.3, t) - 0.09 * end; r.o.visible = t > r.at && end < 0.99; if (B.hit(r.at + 0.05)) for (const z of [-0.45, 0, 0.4]) B.puff('smoke', [r.o.position.x, 0.04, z], 0.22); }
        for (const q of crop) { const u = S(q.at, q.at + 0.28, t), pop = u * (1 + 0.35 * Math.sin(PI * S(q.at + 0.05, q.at + 0.5, t))); q.o.position.y = 0.045 - 0.11 * (1 - u) + 0.012 * Math.sin(PI * S(q.at, q.at + 0.4, t)) - 0.12 * end; size(q.o, q.k * Math.max(0.001, pop) * (1 - end)); }
        size(pool, S(1.6, 3.2, t) * (1 - end)); size(ray, S(3.6, 4.4, t) * (1 - end), S(3.6, 4.4, t) * (1 - end)); if (t > 1.8 && t < 5 && B.tick(t > 3.6 ? 10 : 4)) { const a = rnd(t * 7) * 6.3, r = 0.35 + 0.6 * rnd(t * 5); B.puff('spark', [Math.cos(a) * r, 0.15 + rnd(t * 3) * 1.5, Math.sin(a) * r], 0.2); } };
    },
  },
};
/** 전단에 쓰는 종이 한 장 (z 만큼 앞으로 띄운다) */
function leaf(w: number, h: number, z = 0): THREE.BufferGeometry { return new THREE.PlaneGeometry(w, h).translate(0, 0, z); }

/** 귀환하는 영웅 둘레의 물건들. 끊기면 재빨리 오므라들고, 마치면 뒷모습이 잠깐 더 남는다 */
export class HomeFx {
  readonly root = new THREE.Group(); private on = new Map<number, { g: THREE.Group; step: (t: number, b: Beat) => void; t: number; at: number; cut: number; live: boolean; seen: number }>();
  constructor(private puffAt: (kind: 'smoke' | 'fire' | 'spark', x: number, y: number, z: number, k: number) => void) {}
  /** sec: 귀환을 시작한 지 몇 초 */
  show(uid: number, id: string, at: { x: number; y: number; z: number; yaw: number }, tall: number, sec: number, real: number): void {
    let q = this.on.get(uid);
    if (q && sec < q.t - 0.3) { this.drop(uid); q = undefined; }
    if (!q) { const H = HOMES[id]; if (!H) return; const g = new THREE.Group(); g.position.set(at.x, at.y, at.z); g.rotation.y = at.yaw + PI / 2; g.scale.setScalar(tall); const step = H.build(g); g.traverse((o) => { o.renderOrder += 4; }); /* 길바닥(1)보다 나중에 그려야 빛이 길에 덮이지 않는다 */ this.root.add(g); this.on.set(uid, q = { g, step, t: Math.max(0, sec - 0.02), at: real, cut: -1, live: true, seen: real }); }
    this.run(q, sec, real); q.live = true; q.seen = real;
  }
  private run(q: { g: THREE.Group; step: (t: number, b: Beat) => void; t: number; at: number }, t: number, real: number): void {
    const was = q.t; q.t = t; q.at = real; const v = new THREE.Vector3(); q.g.updateMatrixWorld(true);
    q.step(t, { hit: (a) => was < a && t >= a, tick: (n) => Math.floor(was * n) !== Math.floor(t * n), puff: (k, at, s) => { v.set(...at).applyMatrix4(q.g.matrixWorld); this.puffAt(k, v.x, v.y, v.z, s * q.g.scale.x / 11); } });
  }
  update(real: number): void {
    for (const [uid, q] of this.on) {
      if (q.seen === real) continue; const dt = Math.min(0.1, real - q.at); if (dt <= 0) continue;
      if (q.t > HOME_SEC - 0.12) { this.run(q, Math.max(HOME_SEC, q.t) + dt, real); if (q.t > HOME_SEC + TAIL) this.drop(uid); }
      else { if (q.cut < 0) q.cut = real - dt; q.at = real; const k = 1 - (real - q.cut) / 0.28; if (k <= 0.02) this.drop(uid); else q.g.scale.y *= Math.max(0.1, 1 - dt * 9), q.g.scale.x = q.g.scale.z *= Math.max(0.5, 1 - dt * 3); }
    }
  }
  private drop(uid: number): void { const q = this.on.get(uid); if (!q) return; this.on.delete(uid); this.root.remove(q.g); q.g.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); }
  dispose(): void { for (const uid of [...this.on.keys()]) this.drop(uid); }
}
