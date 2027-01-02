/**
 * 살아 움직이는 영웅. 규칙이 알려 주는 상태(걷기·공격·스킬·쓰러짐)를 사람 동작 자료로 바꾸고,
 * 바뀔 때마다 앞 자세에서 부드럽게 넘기며, 두 손 잡기·망토·칼 궤적을 얹는다.
 */
import * as THREE from 'three';
import type { UnitState } from '../../engine/types';
import { Cloth, type Capsule, type ClothSpec } from './cloth';
import { shadeOn, shareAll } from './lean';
import { newLive, paint, type Look } from './paint';
import { blend, glide, newStance, sample, type Rig, type Stance } from './rig';
import { aliveOf, habitOf } from './physique';
import { elbow, Steady, swivel } from './steady';
import { shadeLag } from './shade';
import { meld } from './meld';
import { dollOf, type Doll, type Suit } from './stage';

type P3 = [number, number, number];
/** 몸 전체 움직임: 앞으로(m) · 위로(m) · 제자리 돌기 · 앞으로 숙임 (키 1.83 기준) */
export interface Sway { fwd?: number; up?: number; yaw?: number; pitch?: number }
/** 동작 하나: [초, 동작 자료, 그 자료의 초] 를 이어 간다 */
export interface Act { keys: Array<[number, string, number]>; /** 평타: 맞는 순간 */ hit?: number; /** 평타: 탄이 무기 끝이 아니라 이 뼈에서 나간다 (지팡이를 든 채 빈손으로 튕기기) */ from?: string; /** 걸어도 온몸이 따른다 */ whole?: boolean; sway?: (t: number) => Sway; /** 칼 궤적을 남기는 때 */ trail?: P2[]; two?: number; /** 무기가 향할 곳 [세기, 위아래, 옆] (앞이 0) */ point?: (t: number) => P3; /** 몸의 빛 세기 */ heat?: (t: number) => number; /** 옷자락을 몸에 붙여 끌고 가는 정도 0~1 */ firm?: (t: number) => number; /** 되풀이해 이어 갈 고리 */ loop?: boolean; /** 왼손 잡는 자리를 그때그때 옮긴다 (grip.at 에 더함: 시위 당기기) */ reach?: (t: number) => P3; /** 뼈에 덧얹는 굽힘: 뼈 이름 → [앞으로 숙임, 왼쪽으로 돎, 오른쪽으로 기욺] (몸 기준 라디안, 적은 차례대로) */ bend?: (t: number) => Record<string, P3> }
type P2 = [number, number];
export interface Moves {
  idle: string; calm?: string; run: string; /** 고개를 들어 앞을 본다. 동작 자료의 몸은 늘 발밑을 보아, 그대로 두면 얼굴에 그늘이 지고 시무룩해 보인다 */ gaze?: boolean; /** 걸음 한 바퀴에 나아가는 거리(m) */ stride: number; /** 묵직한 걸음 0~1: 디딘 발 쪽으로 몸이 실리고 디딜 때마다 눌렸다 올라온다. 보폭도 동작 자료보다 넓힐 수 있다 */ heft?: number;
  attacks: Act[]; casts: Record<string, Act>;
  /** 왼손이 잡을 자리 (처음 자세 좌표, 오른손 무기 위) 와 평소 잡는 세기 */
  grip?: { at: P3; k: number; dir?: P3; /** 손가락이 뻗는 쪽 (무기 기준). 정하지 않으면 어깨에서 오는 쪽. 총열을 밑에서 받쳐 쥘 때 [-1, 0, 0] */ palm?: P3 };
  /** 탄이 나가는 자리 (처음 자세 좌표, 오른손 무기 위). 정하지 않으면 날의 끝이나 왼손 잡는 자리에서 어림한다 */ tip?: P3;
  /** 칼 궤적: 날의 밑과 끝 (처음 자세 좌표) */
  blade?: { bone: string; a: P3; b: P3; color: number }[];
  /** 평소(서 있을 때 · 달릴 때) 무기가 향할 곳 */ point?: { idle: P3; run: P3 };
  /** 몸에 딸려 따로 움직이는 부품(활시위 등): 한 번 달고, 화면마다 지금 동작 · 그 초 · 쓰러진 초를 받아 고친다 */ gear?: (doll: Doll, fig: Suit['fig']) => (act: Act | null, at: number, dead: number, dt: number) => void;
  /** 자리를 박고 선 자세 (공성 모드): 다른 동작 위에 얹는 뼈 굽힘과 몸 높이(m) */ post?: { bend: Record<string, P3>; up: number };
  hover?: number; /** 떠 있을 때 어깨뼈에 단 날개를 젓는 크기(라디안) */ wing?: number; /** 걸을 때만 땅에서 뜨는 높이 (미끄러지듯 걷는다) */ rise?: number; /** 걸을 때도 윗몸은 선 자세를 지키는 정도 0~1 */ poise?: number; /** 걸음에 얹는 무게: 걸음 흐름(0~1) → 몸 높이(m)와 뼈 굽힘 */ gait?: (ph: number) => { up?: number; bend?: Record<string, P3> }; death?: Act; lean?: number; cloth?: ClothSpec[]; clothLooks?: Look[];
}
/** 휘두르는 평타가 친 때부터 닿을 때까지 (rules.ts 의 strike 가 a.swings 에 적는 시간과 같다. 어긋나면 시험이 잡는다) */
export const SWING = 0.2;
/** 무기가 번쩍임보다 이만큼 먼저 몸에 닿는다 (그림은 규칙보다 한 걸음 늦게 그려진다) */
const LEAD = 0.015;
/** 비껴 걸을 때 엉덩이를 트는 한도(라디안) */
const HIP = 0.85;
const DEATH: Act = { keys: [[0, 'death', 0], [2.1, 'death', 2.4]] };
const v = (p: P3) => new THREE.Vector3(...p), S = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _m = new THREE.Matrix4();
const UPPER = new Set(['spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', ...['clavicle', 'upperarm', 'lowerarm', 'hand'].flatMap((n) => [`${n}_l`, `${n}_r`])]);

const ARMS: P2S[] = [['upperarm_l', 'lowerarm_l'], ['lowerarm_l', 'hand_l'], ['upperarm_r', 'lowerarm_r'], ['lowerarm_r', 'hand_r']];
type P2S = [string, string];

export interface Place { x: number; y: number; z: number; /** 화면의 방향 (앞 +x 기준) */ yaw: number; pitch: number; roll: number; tall: number }

/** 걸으면서 칠 때 윗몸이 앞으로 기울 수 있는 만큼 (라디안). 엎드려 나는 몸은 0.2 더: 그만큼도 펴면 앉은 것처럼 보인다 */
const UPRIGHT = 0.36;
/** 동작 자료에서 잰 걸음 한 바퀴의 실제 보폭(m). 나아가는 거리가 이보다 짧으면 다리를 그만큼 덜 벌려 발이 땅에서 쓸리지 않게 한다 */
const PACE: Record<string, number> = { walk: 1.41, stalk: 1.37, jog: 5.48, sprint: 6.06 };

export class Actor {
  readonly doll: Doll; readonly group = new THREE.Group(); private cloth: Cloth[] = []; private trails: Trail[] = [];
  private st: Stance; private tmp: Stance; private tmp2: Stance; private from: Stance; /** 마지막으로 보인 자세 */ private shown: Stance; /** 넘기는 동안 지난 장면의 목표 자세 */ private way: Float32Array; private mixAt = -9; private mixSec = 0.16; private key = '';
  private phase = Math.random(); private speed = 0; private last: { x: number; z: number; t: number } | null = null;
  private atkAt = -9; private atkN = 0; private rec = 0; private fight = -9; private low: Float32Array; private calmUp?: Float32Array; private legs = 0; private hipH: number; private hipQ: THREE.Quaternion;
  private caps: Array<[string, string, number]> = [['pelvis', 'spine_03', 0.15], ['spine_03', 'neck_01', 0.17], ['thigh_l', 'calf_l', 0.11], ['thigh_r', 'calf_r', 0.11], ['calf_l', 'foot_l', 0.09], ['calf_r', 'foot_r', 0.09]];
  private unit = 1.83; private habit: ReturnType<typeof habitOf> | null = null; private alive: ReturnType<typeof aliveOf> | null = null; /** 서 있는 자세의 세기(평소 · 전투 대기) · 체중 옮기기 · 숨의 흐름 */ private sd = { calm: 0, ready: 0, shift: 0, hot: 0, ph: Math.random() * 6.28 };
  private leg = 1; private toes: THREE.Bone[];
  /** 떠다니는 몸의 용수철: 몸 기울기 a · 늦게 따라오는 팔다리 b · 옆 기울기 */
  private hv = { a: 0, av: 0, b: 0, bv: 0, roll: 0, rv: 0, yaw: 0, arm: 1 }; private seed = Math.random() * 6.28; private rc: P3 = [0, 0, 0];
  private gear?: (act: Act | null, at: number, dead: number, dt: number) => void;
  /** 규칙이 알려 주는 상태: 쓸 평타(없으면 돌아가며) · 자리를 박았나 · 그늘의 층인가 · 두 몸이 함께 싸우나. 부품(gear)은 doll.mood 에서 0~1 로 부드럽게 바뀌는 값을 읽는다 */
  want: { hit?: number; post: number; shade: number; both: number; mutate: number; panL?: number; panR?: number } = { post: 0, shade: 0, both: 0, mutate: 0 };
  /** 살아서 마지막으로 기운 각 [앞뒤, 옆] */ private tilt: [number, number] = [0, 0]; private lag: (k: number) => void; private steady: Steady; /** 왼팔 팔꿈치가 굽은 쪽 (몸 기준) */ private pole = elbow(); /** 지금 얹힌 몸 전체 움직임과, 동작이 바뀐 순간의 것 */ private swayNow = { fwd: 0, up: 0, yaw: 0, pitch: 0 }; private swayFrom = { fwd: 0, up: 0, yaw: 0, pitch: 0 }; /** 동작이 덧얹은 굽힘과, 동작이 바뀐 순간의 것 */ private bendNow: Record<string, P3> = {}; private bendFrom: Record<string, P3> = {};
  /** 걸음에 드는 정도(용수철로 따라간다) · 뒷걸음인가 · 앞(1)·뒤(-1) 어느 쪽으로 가나 · 엉덩이를 가는 쪽으로 튼 각 */ private pace = { go: 0, v: 0, back: false, way: 1, turn: 0 };
  isDead = false; seen = -1; wind = new THREE.Vector3();
  constructor(private R: Rig, readonly suit: Suit, private M: Moves) {
    if (suit.moves) M = this.M = suit.moves; if (suit.top) this.unit = suit.top; if (suit.habit) this.habit = habitOf(suit.fig, suit.habit); if (suit.stand) this.alive = aliveOf(suit.fig); if (suit.wide) this.caps = this.caps.map(([a, b, r]) => [a, b, r * suit.wide!(a)]);
    this.leg = suit.fig.at('pelvis').y / 0.917;
    const live = newLive(); this.doll = dollOf(suit, live); this.group.add(this.doll.root); this.toes = this.doll.bones.filter((b) => /^ball_/.test(b.name));
    [this.st, this.tmp, this.tmp2, this.from, this.shown] = [0, 0, 0, 0, 0].map(() => newStance(R));
    this.low = Float32Array.from(R.body.map((b) => (UPPER.has(suit.fig.names[b]) ? 0 : 1))); if (this.M.poise) this.calmUp = this.low.map((w) => 1 - (1 - w) * this.M.poise!);
    this.way = new Float32Array(this.st.q.length); this.hipH = suit.fig.at('pelvis').y / 0.917; this.hipQ = suit.fig.restQ[0].clone().invert();
    for (const c of M.cloth ?? []) { const k = new Cloth(c, paint(M.clothLooks![c.look], live)); this.cloth.push(k); this.group.add(k.mesh); }
    for (const b of M.blade ?? []) { const t = new Trail(b.color); this.trails.push(t); this.group.add(t.mesh); }
    if (M.gear) this.gear = M.gear(this.doll, suit.fig);
    // 무기의 끝: 탄이 나가는 자리. 부품이 포구를 달았으면 그것을 쓴다
    const B = M.tip ?? M.blade?.find((b) => b.bone === 'hand_r')?.b ?? (M.grip && ([M.grip.at[0], M.grip.at[1], M.grip.at[2] + 0.3] as P3)); if (B && !this.doll.root.userData.muzzle && !this.doll.root.userData.tip) { const o = new THREE.Object3D(), i = suit.fig.id('hand_r'); o.position.set(...B).applyMatrix4(suit.fig.inv[i]); this.doll.bones[i].add(o); this.doll.root.userData.tip = o; }
    if (suit.shade) shadeOn(this.doll.mesh, suit.shade); shareAll(this.group); meld(this.doll.mesh); // 부품이 재질을 다 고친 뒤에
    this.lag = shadeLag(this.doll, this.group); this.steady = new Steady(this.doll, R.body);
  }
  get height(): number { return 1.83; }
  /** 휘두르는 평타는 규칙이 친 뒤 SWING 초에 피해가 들어가므로, 무기가 닿는 순간도 그만큼 늦춘다 */ private late = 0;
  /** 평타를 치는 순간을 규칙의 재사용 시간에서 거꾸로 셈해, 치기 전에 미리 무기를 든다 */
  private attack(u: UnitState, now: number, t: number): { act: Act; at: number } | null {
    const h = this.want.hit, /** 지금 쓰는 평타만 (도끼를 던진 시구르는 주먹) */ W = this.doll.root.userData.swings as number[] | undefined, A = W ? W.map((i) => this.M.attacks[i]) : h !== undefined && this.M.attacks[h] ? [this.M.attacks[h]] : this.M.attacks; if (!A.length) return null;
    if (u.recoil > this.rec + 0.2) { if (this.atkAt < t - 0.05) this.atkN++; this.atkAt = t; this.fight = t; this.late = u.swingAt !== undefined && Math.abs(now - u.swingAt) < 0.1 ? SWING - LEAD - Math.max(0, now - u.swingAt) : 0; } this.rec = u.recoil;
    const late = this.late, cur = A[(this.atkN + A.length - 1) % A.length], since = t - this.atkAt - late, end = cur.keys[cur.keys.length - 1][0] - cur.hit!, next = A[this.atkN % A.length], left = u.cooldown + late, /** 다음 것을 들기 시작하는 때. 짧게 치는 동작은 치자마자 몇 장면 만에 다 휘둘러야 하므로, 먼저 감아 쥐고 기다린다 */ early = late > 0 ? Math.max(next.hit!, late + 0.1) : next.hit!;
    if (this.atkAt > 0 && since < end && !(left < (late > 0 ? early : next.hit! * 0.85) && since > end * 0.45 && u.targetUid !== null)) return { act: cur, at: Math.max(0, cur.hit! + since) };
    if (u.targetUid !== null && u.cooldown > 0 && left < early && t - this.atkAt < 2.2) return { act: next, at: Math.max(0, next.hit! - left) };
    return null;
  }
  private eval(a: Act, t: number, out: Stance): void {
    const K = a.keys; let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++;
    const [t0, c0, s0] = K[i], [t1, c1, s1] = K[i + 1], f = Math.min(1, Math.max(0, (t - t0) / (t1 - t0 || 1)));
    if (c0 === c1) sample(this.R, this.clip(c0), s0 + (s1 - s0) * f, out); else { sample(this.R, this.clip(c0), s0, out); sample(this.R, this.clip(c1), s1, this.tmp2); blend(out, this.tmp2, S(0, 1, f)); }
  }
  /** 서 있기와 걷기를 넘기는 정도. 몇 장면 만에 다리가 껑충 벌어지거나 모이지 않게 용수철로 따라간다 */
  private ease(goal: number, dt: number): number {
    const Y = this.pace; for (let left = dt; left > 0; left -= 0.008) { const h = Math.min(0.008, left); Y.v += ((goal - Y.go) * 625 - Y.v * 50) * h; Y.go += Y.v * h; } return Y.go = Y.go < 0.001 && goal === 0 ? 0 : Math.min(1, Math.max(0, Y.go));
  }
  /** 첫걸음: 지금 선 다리와 가장 닮은 때부터 걷기 시작한다 */
  private first(run: { sec: number }, now: Stance): number {
    let best = this.phase, least = Infinity; for (let i = 0; i < 24; i++) { sample(this.R, run as never, i / 24 * run.sec, this.tmp); let far = 0; for (let b = 0; b < this.low.length; b++) if (this.low[b] && b) { let dot = 0; for (let c = 0; c < 4; c++) dot += this.tmp.q[b * 4 + c] * now.q[b * 4 + c]; far += 1 - dot * dot; } if (far < least) { least = far; best = i / 24; } } return best;
  }
  private clip(n: string) { const c = this.R.clips.get(n); if (!c) throw new Error(`동작 없음 ${n}`); return c; }

  /** now: 규칙의 시각 · t: 화면 시각 · dead: 쓰러진 지 몇 초 (살아 있으면 -1) */
  update(u: UnitState | null, p: Place, now: number, t: number, o: { flash?: number; heat?: number; dead?: number; stun?: boolean; /** 스킬에 맞아 움찔하는 정도 0~1 */ jolt?: number; /** 귀환 자세와 시작한 지 몇 초 */ home?: { act: Act; at: number }; cast?: { id: string; at: number } | null } = {}): void {
    const { M, R, st, doll } = this, L = this.last, dt = L ? Math.min(0.1, Math.max(0, t - L.t)) : 0, k = p.tall / this.unit, dead = o.dead ?? -1;
    if (this.seen >= 0 && t - this.seen > 0.4) { for (const c of this.cloth) c.reset(); for (const r of this.trails) r.clear(); this.steady.reset(); } this.seen = t; this.group.visible = true; this.isDead = dead >= 0;
    // 빠르기: 실제로 옮겨 간 거리에서
    const d = L ? Math.hypot(p.x - L.x, p.z - L.z) : 0, jump = d > 1.2 * k, sp = dt > 0 && !jump ? d / dt / k : this.speed; this.last = { x: p.x, z: p.z, t }; if (dt > 0) this.speed += (sp - this.speed) * (1 - Math.exp(-dt * 14));
    const jolt = o.jolt ?? 0, give = this.suit.give ?? 1, goal = S(0.3, 1.4, this.speed), go = this.ease(goal, jump ? 0 : dt), near = PACE[M.run] ? Math.min(M.heft ? 1.45 : 1, M.stride / (this.leg * PACE[M.run])) : 1, slow = o.stun ? 0.12 : 1; const Y = this.pace, legged = !!PACE[M.run] && !M.hover;
    // 가는 쪽: 적을 보고 물러날 때는 걸음을 거꾸로 디디고, 비껴 갈 때는 엉덩이를 그쪽으로 튼다. 그러지 않으면 앞으로 걷는 발이 뒤나 옆으로 미끄러진다
    if (!jump && d > 1e-5 && legged) { const a = Math.atan2(L!.z - p.z, p.x - L!.x) - p.yaw; Y.way += (Math.cos(a) - Y.way) * (1 - Math.exp(-dt * 8)); Y.back = Y.back ? Y.way < 0.1 : Y.way < -0.3; const b = Y.back ? a + Math.PI : a, off = Math.atan2(Math.sin(b), Math.cos(b)); Y.turn += (Math.max(-HIP, Math.min(HIP, off)) * go - Y.turn) * (1 - Math.exp(-dt * 9)); } else Y.turn *= Math.exp(-dt * 9);
    if (!jump) this.phase = (this.phase + (Y.back ? 1 - (d / (M.stride * k)) % 1 : d / (M.stride * k))) % 1;
    // 떠다니는 몸: 기울기가 용수철처럼 따라가 출발·멈춤에 넘쳤다 돌아오고, 돌 때는 안쪽으로 눕는다
    const H = this.hv, fly = !!M.hover && dead < 0;
    if (fly) { if (dt > 0 && !jump) { let dy = p.yaw - H.yaw; dy -= Math.round(dy / (Math.PI * 2)) * Math.PI * 2; const bank = Math.max(-0.28, Math.min(0.28, -dy / dt * 0.09)) * go, n = Math.ceil(dt / 0.017), h = dt / n;
      for (let i = 0; i < n; i++) { H.av += ((goal - H.a) * 60 - H.av * 6.4) * h; H.a += H.av * h; H.bv += ((H.a - H.b) * 26 - H.bv * 3.6) * h; H.b += H.bv * h; H.rv += ((bank - H.roll) * 40 - H.rv * 7) * h; H.roll += H.rv * h; } } H.yaw = p.yaw; }
    // 1) 바탕: 서 있기와 달리기를 빠르기만큼 섞는다
    const calm = M.calm && t - this.fight > 3.5 ? M.calm : M.idle, idle = this.clip(calm), run = this.clip(M.run);
    sample(R, idle, t * slow, st); if (legged && go < 0.02 && Y.v > 0) this.phase = this.first(run, st); if (go > 0) { sample(R, run, this.phase * run.sec, this.tmp); blend(st, this.tmp, go, this.calmUp); }
    // 2) 위에 얹는 동작
    let act: Act | null = null, at = 0, key = `loco${calm}`; const cast = o.cast ?? u?.cast, /** 같은 스킬이라도 때에 따라 다른 동작 (도끼 던지기와 되부르기) */ as = this.doll.root.userData.castAs as Record<string, string> | undefined; let same = '';
    if (dead >= 0) { act = M.death ?? DEATH; at = dead; key = 'dead'; }
    else if (o.home) { act = o.home.act; at = o.home.at; key = 'home'; this.fight = t; }
    else if (cast && now - cast.at >= 0 && M.casts[same = as?.[cast.id] ?? cast.id] && now - cast.at < end(M.casts[same])) { act = M.casts[same]; at = now - cast.at; key = `${same}${cast.at}`; this.fight = t; if (u) this.rec = Math.max(this.rec, u.recoil); }
    else if (u && !o.stun) { const a = this.attack(u, now, t); if (a) { act = a.act; at = a.at; key = `a${M.attacks.indexOf(a.act)}`; } }
    doll.root.userData.from = act?.from ? doll.bones[this.suit.fig.id(act.from)] : undefined;
    let point: P3 = M.point ? (M.point.idle.map((x, i) => x + (M.point!.run[i] - x) * go) as P3) : [0, 0, 0]; let sway: Sway = {}, two = M.grip?.k ?? 0, heat = 1, firm = 0, slash = false, reach: P3 = [0, 0, 0];
    if (act) {
      const E = end(act), fade = act === M.death || dead >= 0 ? 1 : 1 - S(E - 0.24, E, at); this.eval(act, at, this.tmp);
      // 걷는 중이면 다리는 걸음에 맡긴다
      this.legs += ((act.whole || dead >= 0 ? 0 : go) - this.legs) * (1 - Math.exp(-dt * 12)); const mask = this.low.map((w) => 1 - w * this.legs); mask[0] = Math.max(0, 1 - 2 * this.legs); blend(st, this.tmp, fade, mask);
      sway = act.sway?.(at) ?? {}; if (act.two !== undefined) two += (act.two - two) * fade * S(0, 0.1, at + 0.02); if (act.point) { const q = act.point(at); point = [q[0] * fade + point[0] * (1 - fade), q[1], q[2]]; } else if (!M.point || at > 0.05) point = [point[0] * (1 - fade), point[1], point[2]]; heat = act.heat?.(at) ?? 1; firm = act.firm?.(at) ?? 0; slash = !!act.trail?.some(([a, b]) => at >= a && at <= b); if (act.reach) reach = act.reach(at).map((x) => x * fade) as P3;
    } else this.legs += Math.max(-dt * 9, Math.min(dt * 9, go - this.legs)); // 온몸 동작이 끝나자마자 보폭 손질이 한꺼번에 돌아오면 다리가 껑충 뛴다
    // 3) 동작이 바뀌면 바로 앞 자세에서 넘어온다
    if (key !== this.key) { if (this.key) { this.mixAt = t; this.mixSec = dead >= 0 ? 0.1 : key.startsWith('loco') ? 0.24 : 0.11; this.from.q.set(this.shown.q); this.from.p.copy(this.shown.p); Object.assign(this.swayFrom, this.swayNow); this.bendFrom = this.bendNow; } this.key = key; }
    const mx = (t - this.mixAt) / this.mixSec; if (mx < 1) glide(this.from, st, S(0, 1, mx), this.way, this.mixAt === t);
    this.shown.q.set(st.q); this.shown.p.copy(st.p);
    // 몸 전체 움직임도 앞의 것에서 이어 넘긴다 (한 바퀴 돈 것은 제자리로 친다)
    const W = this.swayNow, w0 = this.swayFrom, f = S(0, 1, mx); for (const n of ['fwd', 'up', 'yaw', 'pitch'] as const) { const to = sway[n] ?? 0; let a = w0[n]; if (n === 'yaw') a -= Math.round((a - to) / (Math.PI * 2)) * Math.PI * 2; const next = to + (a - to) * (1 - f); if (n === 'up' && Math.abs(next - W.up) > 0.3) this.steady.reset(); W[n] = next; } // 땅속에 숨은 사이에 자세를 통째로 바꾸는 동작(오드라)은 그대로 둔다
    // 4) 뼈에 옮긴다
    R.body.forEach((b, i) => doll.bones[b].quaternion.fromArray(st.q, i * 4));
    this.habit?.(doll.bones, go, dead >= 0 ? Math.max(0, 1 - dead * 2) : 1);
    doll.bones[1].position.copy(st.p).multiplyScalar(this.hipH).applyQuaternion(this.hipQ);
    const SD = this.suit.stand, lat = SD && this.alive ? this.life(SD, t, dt, go, !!act, calm !== M.idle || !M.calm, dead, !!M.hover) : 0;
    const root = doll.root, hov = M.hover || (M.rise && go > 0) ? ((M.hover ?? M.rise! * go) + Math.sin(t * 2.1 + (M.hover ? this.seed : 0)) * (M.hover ? 0.05 : 0.015 * go) + (M.hover ? Math.sin(t * 3.3 + this.seed) * 0.014 : 0)) * (dead >= 0 ? 1 - S(0, 0.5, dead) : 1) : 0, yaw = p.yaw + Math.PI / 2 + W.yaw, fx = Math.sin(p.yaw + Math.PI / 2), fz = Math.cos(p.yaw + Math.PI / 2), hip = dead >= 0 ? 0 : Y.turn * Math.min(1, this.legs), hx = Math.sin(p.yaw + Math.PI / 2 + hip), hz = Math.cos(p.yaw + Math.PI / 2 + hip);
    // 몸의 기울기. 쓰러지는 순간 한꺼번에 곧추서지 않고 잠깐에 걸쳐 풀린다
    const tilt = this.tilt; if (dead < 0) { tilt[0] = p.pitch - 0.22 * give * jolt + (M.lean ?? 0) * (fly ? H.a : go * (legged ? 0.35 + 0.65 * Y.way : 1)) + (fly ? Math.sin(t * 0.9 + this.seed) * 0.022 : 0); tilt[1] = -p.roll + (fly ? H.roll + Math.sin(t * 1.15 + this.seed * 2) * 0.02 : 0); } const ease = dead >= 0 ? 1 - S(0, 0.16, dead) : 1;
    root.position.set(p.x + fx * (W.fwd - 0.16 * give * jolt) * k, p.y + (W.up + hov) * k, p.z + fz * (W.fwd - 0.16 * give * jolt) * k); root.scale.setScalar(k);
    root.quaternion.setFromAxisAngle(_a.set(0, 1, 0), yaw).multiply(_q.setFromAxisAngle(_a.set(1, 0, 0), tilt[0] * ease + (dead >= 0 ? this.swayFrom.pitch * ease : W.pitch))).multiply(_q.setFromAxisAngle(_a.set(0, 0, 1), tilt[1] * ease));
    const Q = doll.mood, me = 1 - Math.exp(-dt * 7); for (const n of ['post', 'shade', 'both', 'mutate', 'panL', 'panR'] as const) Q[n] += ((dead >= 0 ? 0 : this.want[n] ?? 0) - Q[n]) * me;
    if (M.post && Q.post > 0.005) root.position.y += M.post.up * Q.post * k;
    const gt = M.gait && go > 0.01 && dead < 0 ? M.gait(this.phase) : null; if (gt?.up) root.position.y += gt.up * go * k;
    root.updateMatrixWorld(true); if (Math.abs(hip) > 1e-3) this.bendBy({ pelvis: [0, hip, 0], spine_01: [0, -0.4 * hip, 0], spine_02: [0, -0.35 * hip, 0], spine_03: [0, -0.25 * hip, 0] }, 1); // 윗몸은 보던 쪽을 그대로 본다
    if (gt?.bend) this.bendBy(gt.bend, go);
    // 서 있는 자세 고치기와 체중 옮기기 (발은 제자리에)
    if (SD) { if (SD.pose && this.sd.calm > 0.005) this.bendBy(SD.pose, this.sd.calm); if (SD.ready && this.sd.ready > 0.005) this.bendBy(SD.ready, this.sd.ready);
      if (Math.abs(lat) > 1e-4) { const sink = Math.abs(lat) * 0.3; doll.bones[1].position.add(_a.set(lat, -sink, 0).applyQuaternion(this.hipQ)); root.updateMatrixWorld(true); this.tread(fx, fz, 1, new THREE.Vector3(-lat, sink, 0).applyQuaternion(root.quaternion).multiplyScalar(k)); } }
    if (M.post && Q.post > 0.005) this.bendBy(M.post.bend, Q.post);
    // 덧얹은 굽힘도 앞의 것에서 이어 넘긴다. 평타는 휘두름 한가운데서 시작하므로, 그대로 얹으면 첫 장면에 팔이 껑충 뛴다
    const mine = act?.bend ? act.bend(at) : null, much = !act || act === M.death || dead >= 0 ? 1 : 1 - S(end(act) - 0.24, end(act), at), B0 = this.bendFrom, sum: Record<string, P3> = {};
    for (const n in mine) { const q = mine[n]; sum[n] = [q[0] * much * f, q[1] * much * f, q[2] * much * f]; } if (f < 1) for (const n in B0) { const q = B0[n], o = sum[n] ??= [0, 0, 0]; for (let i = 0; i < 3; i++) o[i] += q[i] * (1 - f); }
    this.bendNow = sum; this.bendBy(sum, 1); const stoop = legged && act ? Math.min(go, this.legs) : go; this.proud += ((!o.home && dead < 0 && (act ? !act.whole : this.fight > 0 && t - this.fight < 1.4) ? 1 : 0) - this.proud) * (1 - Math.exp(-dt * 9)); if (dead < 0 && stoop * this.proud > 0.03) this.unfold(stoop * this.proud, fx, fz, legged ? UPRIGHT : UPRIGHT + 0.2); // 치는 사이사이에도 놓지 않는다. 그러지 않으면 칠 때마다 허리가 폈다 굽었다 한다
   
    if (M.gaze && dead < 0) { this.brow += ((act || o.home ? 0.45 : 1) - this.brow) * (1 - Math.exp(-dt * 6)); const h = this.bindTo('Head').elements, low = Math.min(0.4, Math.max(0, -0.01 - Math.atan2(h[9], Math.hypot(h[8], h[10])))) * this.brow; this.bendBy({ neck_01: [-0.3 * low, 0, 0], Head: [-0.7 * low, 0, 0] }, 1); }
    // 움찔: 가벼운 몸은 허리가 젖혀지며 튕기고, 무거운 몸은 고개만 까딱한다
    if (jolt > 0.01 && dead < 0) this.bendBy({ spine_02: [-0.2 * give * give, 0, 0.06 * give], Head: [0.1 + 0.12 * give, 0, -0.05 * give] }, jolt);
    if (fly) { H.arm += ((act ? 0.25 : 1) - H.arm) * (1 - Math.exp(-dt * 8)); this.drift(fx, fz, t, go); }
    const flat = !hov || !M.hover; // 살짝 떠서 걷는 몸(rise)도 발은 땅의 빠르기에 맞춘다
    const keep = M.heft && dead < 0 && flat && this.legs > 0.01 ? this.heavy(M.heft * this.legs, dt) : null;
    if (dead < 0 && flat && (near !== 1 || keep) && this.legs > 0.01) this.tread(hx, hz, 1 - (1 - near) * this.legs, keep, keep ? 0.055 * M.heft! * this.legs * k : 0);
    // 두 자세를 섞다 보면 발끝이 땅 밑으로 꺼진다: 그만큼 몸을 들어 올린다
    if (dead < 0) { let low = 9; for (const b of this.toes) low = Math.min(low, (b.matrixWorld.elements[13] - root.position.y) / k); if (!hov && low < 0.012) { root.position.y += (0.012 - low) * k; root.updateMatrixWorld(true); } }
    if (dt > 0) { const e = 1 - Math.exp(-dt * 22); this.pt = this.pt.map((x, i) => x + (point[i] - x) * e) as P3; this.gk += (two - this.gk) * e; this.rc = this.rc.map((x, i) => x + (reach[i] - x) * e) as P3; } two = this.gk;
    if (this.pt[0] > 0.01 && dead < 0) this.level(this.pt, yaw);
    const grab = !!M.grip && two > 0.01 && dead < 0; if (grab) this.steady.calm(this.shown.q, dt, true); // 오른손의 무기가 먼저 자리를 잡아야 왼손이 거기에 붙는다
    if (grab) this.hold(this.rc.some((x) => Math.abs(x) > 1e-4) ? { ...M.grip!, at: M.grip!.at.map((x, i) => x + this.rc[i]) as P3 } : M.grip!, two, dt); else this.pole.on = false;
    if (grab || !this.gear) this.steady.calm(this.shown.q, dt);
    doll.grasp?.(M.grip && dead < 0 ? S(0.05, 0.6, two) : 0);
    // 5) 망토와 칼 궤적
    const V = doll.live; V.uTime.value = t; V.uFlash.value = o.flash ?? 0; V.uHeat.value += (heat * (o.heat ?? 1) * (dead >= 0 ? Math.max(0.05, 1 - dead) : 1) - V.uHeat.value) * (1 - Math.exp(-dt * 10));
    if (this.cloth.length && dt > 0) {
      const caps: Capsule[] = this.caps.map(([a, b, r]) => ({ a: this.bone(a).clone(), b: this.bone(b).clone(), r: r * k })), wide = (n?: number): Capsule[] => (n ? caps.map((q, i) => (/thigh|calf/.test(this.caps[i][0]) ? { ...q, r: q.r * n } : q)) : caps); _e.set(-fx * (0.6 + this.speed * 0.9) + this.wind.x, 0, -fz * (0.6 + this.speed * 0.9) + this.wind.z);
      const arms = M.cloth!.some((c) => c.arms) ? ARMS.map(([a, b]): Capsule => ({ a: this.bone(a).clone(), b: this.bone(b).clone(), r: k })) : [];
      M.cloth!.forEach((c, i) => this.cloth[i].step(this.bindTo(c.bone), k, dt, t + i, c.arms ? [...wide(c.legs), ...arms.map((q) => ({ ...q, r: q.r * c.arms! }))] : wide(c.legs), _e, firm, c.lap && this.bindTo(c.lap[0]), c.lap?.[2] ? this.bindTo(c.lap[2]) : undefined));
    }
    (M.blade ?? []).forEach((b, i) => { _m.copy(this.bindTo(b.bone)); this.trails[i].push(_a.set(...b.a).applyMatrix4(_m), _b.set(...b.b).applyMatrix4(_m), t, slash); });
    if (this.gear) { this.gear(act, at, dead, dt); this.steady.calm(this.shown.q, dt); } this.steady.keep(this.shown.q); this.unshade(V.uMelt.value > 0.45);
    this.lag(k);
  }
  /** 몸이 녹아 없어질 때 그림자도 거둔다. 그림자는 녹는 무늬를 모르므로 그대로 두면 빈 땅에 그림자만 남는다. 되돌아오면 끈 것만 다시 켠다 */
  private dim: THREE.Object3D[] | null = null;
  private unshade(off: boolean): void {
    if (off) { const l = this.dim ??= []; this.group.traverse((o) => { if (o.castShadow) { o.castShadow = false; if (!l.includes(o)) l.push(o); } }); }
    else if (this.dim) { for (const o of this.dim) o.castShadow = true; this.dim = null; }
  }
  private bone(n: string): THREE.Vector3 { return _d.setFromMatrixPosition(this.doll.bones[this.suit.fig.id(n)].matrixWorld); }
  /** 처음 자세의 자리를 지금 자리로 옮기는 행렬 */
  bindTo(n: string): THREE.Matrix4 { const i = this.suit.fig.id(n); return new THREE.Matrix4().multiplyMatrices(this.doll.bones[i].matrixWorld, this.suit.fig.inv[i]); }

  private pt: P3 = [0, 0, 0]; private gk = 0;
  /** 서 있는 몸의 잔움직임: 숨을 쉬고 가끔 체중을 옮긴다. 골반을 옆으로 옮길 거리(m)를 돌려준다 */
  private life(SD: NonNullable<Suit['stand']>, t: number, dt: number, go: number, busy: boolean, calm: boolean, dead: number, fly: boolean): number {
    const Z = this.sd, on = dead < 0 ? 1 : 0, mv = SD.move ? 1 : 1 - go, e = 1 - Math.exp(-dt * 6);
    Z.calm += ((busy || !calm ? 0 : on * mv) - Z.calm) * e; Z.ready += ((busy || calm ? 0 : on * mv) - Z.ready) * e; Z.shift += ((fly ? 0 : on * (1 - go)) - Z.shift) * (1 - Math.exp(-dt * 3)); Z.hot += ((t - this.fight < 5 ? 1 : 0) - Z.hot) * (1 - Math.exp(-dt * 1.5)); Z.ph += dt * (1.5 + 1.1 * Z.hot);
    const s = Math.tanh(2.6 * (Math.sin(t * 0.23 + this.seed) + 0.6 * Math.sin(t * 0.57 + this.seed * 1.7))) * Z.shift * (SD.shift ?? 1);
    this.alive!(this.doll.bones, Math.sin(Z.ph) * (SD.breath ?? 1) * on * (1 + 0.5 * Z.hot), s); return 0.016 * s;
  }
  /** 떠 있는 몸의 팔다리: 몸이 기울 때 한 박자 늦게 따라오고, 나는 동안 느리게 엇갈려 흔들린다. 고개는 앞을 본다 */
  private drift(fx: number, fz: number, t: number, go: number): void {
    const H = this.hv, M = this.M, B = this.doll.bones, fig = this.suit.fig, lean = M.lean ?? 0.3, lag = (H.b - H.a) * Math.max(0.3, lean), s = this.seed, ax = new THREE.Vector3(fz, 0, -fx), fw = new THREE.Vector3(fx, 0, fz), up = new THREE.Vector3(0, 1, 0), w = new THREE.Quaternion(), pq = new THREE.Quaternion(), d = new THREE.Quaternion();
    const turn = (n: string, a: number, axis = ax) => { const b = B[fig.id(n)]; b.getWorldQuaternion(w); b.parent!.getWorldQuaternion(pq).invert(); b.quaternion.copy(pq.multiply(d.setFromAxisAngle(axis, a)).multiply(w)); b.updateMatrixWorld(true); };
    turn('spine_02', lag * 0.25 + Math.sin(t * 1.3 + s) * 0.012); turn('neck_01', -lean * H.a * 0.28 - lag * 0.2); turn('Head', -lean * H.a * 0.34 - lag * 0.25);
    for (const [c, k] of [['l', 1], ['r', -1]] as const) {
      const ph = t * 2.3 + s + k * 1.2, sw = 0.025 + 0.05 * go;
      if (M.wing) { const arm = B[fig.id(`upperarm_${c}`)].getWorldQuaternion(new THREE.Quaternion()), beat = Math.sin(t * (2.1 + 2.4 * go) + s) * (0.45 + 0.55 * go) + 0.25 * Math.sin(t * 5.3 + s * 3) * go;
        turn(`clavicle_${c}`, k * M.wing * (beat - 0.9 * lag), fw); turn(`clavicle_${c}`, k * M.wing * (1.5 * H.b - 2.2 * lag), up); const u = B[fig.id(`upperarm_${c}`)]; u.quaternion.copy(u.parent!.getWorldQuaternion(pq).invert().multiply(arm)); u.updateMatrixWorld(true); }
      turn(`upperarm_${c}`, (lag * 0.8 + H.b * 0.16 + Math.sin(ph * 0.8) * 0.03) * H.arm); turn(`lowerarm_${c}`, (lag * 0.5 + Math.sin(ph * 0.8 + 0.9) * 0.03) * H.arm);
      turn(`thigh_${c}`, lag * 0.9 + H.b * (k > 0 ? -0.2 : 0.1) + Math.sin(ph) * sw); turn(`calf_${c}`, lag * 0.5 + H.b * (k > 0 ? 0.42 : 0.16) + (Math.sin(ph + 0.9) * 0.5 + 0.5) * sw * 1.6); turn(`foot_${c}`, H.b * 0.3 + Math.sin(ph + 1.6) * sw);
    }
  }
  /** 동작 자료 위에 뼈마다 굽힘을 덧얹는다 (몸통 비틀기 · 고개 · 팔 들기) */
  private bendBy(B: Record<string, P3>, w: number): void {
    const R = this.doll.root.quaternion, Ri = _q2.copy(R).invert(), e = new THREE.Euler(), d = new THREE.Quaternion(), W = new THREE.Quaternion(), pq = new THREE.Quaternion();
    for (const n in B) { if (n === 'aim_r' || n === 'aim_l') continue; const b = this.doll.bones[this.suit.fig.id(n)], r = B[n]; d.setFromEuler(e.set(r[0] * w, r[1] * w, r[2] * w, 'YXZ')).premultiply(R).multiply(Ri); b.getWorldQuaternion(W); b.parent!.getWorldQuaternion(pq).invert(); b.quaternion.copy(pq.multiply(d).multiply(W)); b.updateMatrixWorld(true); }
    if (B.aim_r) this.aimArm('r', B.aim_r, w); if (B.aim_l) this.aimArm('l', B.aim_l, w);
  }
  /** 팔을 정한 쪽으로 든다. 굽힘은 지금 자세에 더하는 것이라, 서 있는 자세에서 뒤로 빠진 오른팔은 아무리 굽혀도 앞으로 다 나오지 않는다. 여기서는 바탕 자세와 상관없이 [들기(1 어깨 높이), 바깥쪽(-는 가슴 앞을 가로질러), 팔꿈치 굽힘] 그대로 놓는다 */
  private aimArm(s: 'r' | 'l', [up, out, el]: P3, w: number): void {
    const k = Math.min(1, (Math.abs(up) + Math.abs(el) * 0.5) * 2.2) * w; if (k < 1e-3) return; const R = this.doll.root.quaternion, id = (n: string) => this.doll.bones[this.suit.fig.id(`${n}_${s}`)], chain = [id('upperarm'), id('lowerarm'), id('hand')], x = s === 'r' ? -1 : 1, q = new THREE.Quaternion(), W = new THREE.Quaternion(), p = new THREE.Vector3(), c = new THREE.Vector3();
    for (const i of [0, 1]) { const b = chain[i], a = 1.45 * up + (i ? el : 0); c.setFromMatrixPosition(chain[i + 1].matrixWorld).sub(p.setFromMatrixPosition(b.matrixWorld)).normalize(); p.set(x * Math.sin(out) * Math.sin(a), -Math.cos(a), Math.cos(out) * Math.sin(a)).applyQuaternion(R);
      q.setFromUnitVectors(c, p); b.getWorldQuaternion(W); const f = new THREE.Quaternion().slerp(q, k).multiply(W); b.quaternion.copy(b.parent!.getWorldQuaternion(W).invert().multiply(f)); b.updateMatrixWorld(true); }
  }
  /** 걸으면서 칠 때: 앞으로 쏠린 골반 위에 타격의 숙임까지 얹혀 허리가 접힌다. 골반에서 목까지가 정한 만큼보다 더 숙으면 넘친 만큼 허리를 편다 */
  private proud = 0; /** 고개를 드는 정도 */ private brow = 1;
  private unfold(w: number, fx: number, fz: number, most: number): void {
    const at = (n: string) => this.doll.bones[this.suit.fig.id(n)].matrixWorld, v = new THREE.Vector3().setFromMatrixPosition(at('neck_01')).sub(new THREE.Vector3().setFromMatrixPosition(at('pelvis'))), over = (Math.atan2(v.x * fx + v.z * fz, v.y) - most) * w;
    if (over > 0.01) this.bendBy({ spine_01: [-0.65 * over, 0, 0], spine_02: [-0.6 * over, 0, 0], spine_03: [-0.3 * over, 0, 0] }, 1);
  }
  /** 오른손목을 돌려 무기가 정한 쪽을 보게 한다 (창 찌르기) */
  private level([w, up, side]: P3, yaw: number): void {
    const h = this.doll.bones[this.suit.fig.id('hand_r')], now = _a.set(0, 0, 1).transformDirection(this.bindTo('hand_r')).clone(), a = yaw + side, c = Math.cos(up), goal = new THREE.Vector3(Math.sin(a) * c, Math.sin(up), Math.cos(a) * c);
    const f = h.getWorldQuaternion(new THREE.Quaternion()), k = new THREE.Quaternion().setFromUnitVectors(now, goal), p = h.parent!.getWorldQuaternion(new THREE.Quaternion()).invert(); f.premultiply(new THREE.Quaternion().slerp(k, Math.min(1, w))); h.quaternion.copy(p.multiply(f)); h.updateMatrixWorld(true);
  }
  /** 보폭 줄이기: 발이 놓일 앞뒤 자리를 몸 쪽으로 당기고 엉덩이와 무릎을 거기에 맞춰 굽힌다. 발바닥의 기울기는 그대로 */
  private hw = { s: 0, y: 0, v: 0 };
  /** 묵직한 걸음: 디딘 발 쪽으로 골반과 어깨가 실리고, 두 발이 땅에 닿을 때 몸이 눌렸다 올라온다. 발은 제자리를 지키도록 골반을 옮긴 만큼을 돌려준다 */
  private heavy(w: number, dt: number): THREE.Vector3 {
    const { fig } = this.suit, B = this.doll.bones, root = this.doll.root, k = root.scale.x, H = this.hw, y = (n: string) => B[fig.id(n)].matrixWorld.elements[13] / k;
    // 든 발의 반대쪽이 디딘 발 (+: 오른발로 섰다)
    H.s += (Math.max(-1, Math.min(1, (y('foot_l') - y('foot_r')) / 0.09)) - H.s) * (1 - Math.exp(-dt * 9)); const goal = 0.03 + 0.075 * (1 - Math.abs(H.s));
    for (let left = Math.min(dt, 0.1); left > 0; left -= 0.016) { const h = Math.min(0.016, left); H.v += ((goal - H.y) * 150 - H.v * 13) * h; H.y += H.v * h; }
    const lat = -0.055 * H.s * w, sink = H.y * w, fw = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion), side = new THREE.Vector3(1, 0, 0).applyQuaternion(root.quaternion);
    B[1].position.add(_a.set(lat, -sink, 0).applyQuaternion(this.hipQ)); root.updateMatrixWorld(true);
    const roll = 0.075 * H.s * w; swing(B[fig.id('spine_01')], fw, roll); swing(B[fig.id('spine_03')], fw, roll * 0.8); swing(B[fig.id('neck_01')], fw, -roll * 1.2); swing(B[fig.id('spine_02')], side, 0.11 * w); swing(B[fig.id('neck_01')], side, -0.07 * w);
    return new THREE.Vector3(-lat, sink, 0).applyQuaternion(root.quaternion).multiplyScalar(k);
  }
  private tread(fx: number, fz: number, near: number, keep: THREE.Vector3 | null = null, wide = 0): void {
    const { fig } = this.suit, B = this.doll.bones, at = this.doll.root.position, P = (b: THREE.Bone) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld);
    for (const s of ['l', 'r']) {
      const up = B[fig.id(`thigh_${s}`)], lo = B[fig.id(`calf_${s}`)], ft = B[fig.id(`foot_${s}`)], hip = P(up), kn = P(lo), an = P(ft), sole = ft.getWorldQuaternion(new THREE.Quaternion()), l1 = hip.distanceTo(kn), l2 = kn.distanceTo(an);
      const ahead = ((an.x - at.x) * fx + (an.z - at.z) * fz) * (near - 1), goal = an.clone(); goal.x += fx * ahead; goal.z += fz * ahead; if (keep) { goal.add(keep); const e = s === 'l' ? wide : -wide; goal.x += fz * e; goal.z -= fx * e; }
      const D = goal.clone().sub(hip), full = l1 + l2, soft = 0.955 * full, dist = near === 1 && !wide ? Math.min(D.length(), full * 0.998) : D.length() < soft ? D.length() : soft + 0.043 * full * (1 - Math.exp((soft - D.length()) / (0.043 * full))); /* 다리가 다 펴질 때 무릎이 뚝 잠기지 않게 끝에서 천천히 편다 */ D.normalize(); const c = Math.min(1, Math.max(-1, (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)));
      // 무릎은 원래 굽던 쪽으로, 다 펴져 있었으면 앞으로
      const line = an.clone().sub(hip).normalize(), bend = kn.clone().sub(hip); bend.addScaledVector(line, -bend.dot(line)); bend.x += fx * l1 * 0.12; bend.z += fz * l1 * 0.12; bend.addScaledVector(D, -bend.dot(D)).normalize(); const k2 = hip.clone().addScaledVector(D, l1 * c).addScaledVector(bend, l1 * Math.sqrt(1 - c * c)), a2 = hip.clone().addScaledVector(D, dist);
      aim(up, kn.clone().sub(hip), k2.clone().sub(hip)); up.updateMatrixWorld(true); aim(lo, P(ft).sub(k2), a2.sub(k2)); lo.updateMatrixWorld(true);
      ft.quaternion.copy(lo.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(sole)); ft.updateMatrixWorld(true);
    }
  }
  /** 왼팔을 접어 왼손을 무기 자루에 붙인다 */
  private hold(g: NonNullable<Moves['grip']>, w: number, dt: number): void {
    w = S(0.05, 0.6, w); // 반쯤만 붙이면 손이 자루 옆 허공에 뜬다: 잡을 때는 끝까지 붙인다
    const { fig } = this.suit, B = this.doll.bones, up = B[fig.id('upperarm_l')], lo = B[fig.id('lowerarm_l')], ha = B[fig.id('hand_l')], m = this.bindTo('hand_r'), k = this.doll.root.scale.x;
    const goal = v(g.at).applyMatrix4(m), dir = v(g.dir ?? [0, 0, 1]).transformDirection(m), sh = new THREE.Vector3().setFromMatrixPosition(up.matrixWorld), el = new THREE.Vector3().setFromMatrixPosition(lo.matrixWorld), wr = new THREE.Vector3().setFromMatrixPosition(ha.matrixWorld);
    const l1 = sh.distanceTo(el), l2 = el.distanceTo(wr), arm = _a.subVectors(goal, sh).normalize().clone(), out = (g.palm ? v(g.palm).transformDirection(m) : arm); out.addScaledVector(dir, -out.dot(dir)).normalize(); const hw = k * (this.suit.wide?.('hand_l') ?? 1); goal.addScaledVector(out, -0.087 * hw).addScaledVector(_c.crossVectors(dir, out).normalize(), 0.023 * hw);
    wr.lerp(goal, w); const D = _a.subVectors(wr, sh), dist = Math.min(D.length(), (l1 + l2) * 0.995); D.normalize(); const c = Math.min(1, Math.max(-1, (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)));
    _b.subVectors(el, sh).addScaledVector(D, -_b.dot(D)); const m1 = _b.length() / l1; if (m1 < 1e-3) _b.set(0, -1, 0); swivel(_b, D, this.pole, this.doll.root.quaternion, m1, dt); const e2 = sh.clone().addScaledVector(D, l1 * c).addScaledVector(_b, l1 * Math.sqrt(1 - c * c)), hinge = _b.clone().negate(), w2 = sh.clone().addScaledVector(D, dist);
    aim(up, el.clone().sub(sh), e2.clone().sub(sh)); up.updateMatrixWorld(true); _c.setFromMatrixPosition(ha.matrixWorld).sub(e2); const to = w2.clone().sub(e2); if (_c.dot(to) < 0) { aim(lo, _c.clone(), hinge.clone()); lo.updateMatrixWorld(true); _c.copy(hinge); } /* 거의 반대쪽으로 꺾을 때는 접히는 쪽을 거쳐야 팔이 뒤틀리지 않는다 */ aim(lo, _c, to); lo.updateMatrixWorld(true);
    // 손: 엄지 쪽(처음 자세의 +z)을 자루 방향으로, 손등은 바깥으로
    const rest = new THREE.Quaternion().setFromRotationMatrix(fig.world[fig.id('hand_l')]), y = new THREE.Vector3().crossVectors(dir, out).normalize(), Q = _q2.setFromRotationMatrix(new THREE.Matrix4().makeBasis(out, y, dir)).multiply(rest);
    const par = lo.getWorldQuaternion(new THREE.Quaternion()).invert(); ha.quaternion.slerp(par.multiply(Q), w); ha.updateMatrixWorld(true);
  }
  /** 몸에 단 부품이 쓰는 도형과 재질. 한 벌(suit)의 것은 다음 몸과 다음 판이 이어 쓰므로 뺀다 */
  gears(): Set<THREE.BufferGeometry | THREE.Material> {
    const out = new Set<THREE.BufferGeometry | THREE.Material>(), body = this.doll.mesh, suit: Array<THREE.BufferGeometry | undefined> = [this.suit.geo, this.suit.shade, body.geometry];
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (!m.geometry || m === body) return; if (!suit.includes(m.geometry) && !(o as unknown as THREE.Sprite).isSprite) out.add(m.geometry); for (const x of [m.material, m.customDepthMaterial].flat()) if (x) out.add(x); }); return out;
  }
  /** keep: 남은 몸들이 함께 쓰는 부품. 버리지 않는다 (버리면 그 자리에서 다시 올리느라 멈칫한다) */
  dispose(keep?: ReadonlySet<THREE.BufferGeometry | THREE.Material>): void { const own = this.gears(); this.group.removeFromParent(); for (const m of this.doll.mesh.material as THREE.Material[]) m.dispose(); for (const x of own) if (!keep?.has(x)) x.dispose(); this.doll.mesh.skeleton.dispose(); for (const c of this.cloth) { (c.mesh.material as THREE.Material).dispose(); c.dispose(); } for (const r of this.trails) r.dispose(); }
}
const end = (a: Act): number => a.keys[a.keys.length - 1][0];
/** 뼈를 전체 좌표의 축 둘레로 돌린다 */
function swing(o: THREE.Object3D, axis: THREE.Vector3, a: number): void {
  const w = o.getWorldQuaternion(new THREE.Quaternion()), p = o.parent!.getWorldQuaternion(new THREE.Quaternion()).invert(); o.quaternion.copy(p.multiply(new THREE.Quaternion().setFromAxisAngle(axis, a)).multiply(w)); o.updateMatrixWorld(true);
}
/** 뼈를 전체 좌표에서 a 방향이 b 방향이 되도록 돌린다 */
function aim(o: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3): void {
  const d = new THREE.Quaternion().setFromUnitVectors(a.normalize(), b.normalize()), w = o.getWorldQuaternion(new THREE.Quaternion()), p = o.parent!.getWorldQuaternion(new THREE.Quaternion()).invert(); o.quaternion.copy(p.multiply(d.multiply(w)));
}

/** 칼 궤적: 날이 지나간 자리를 빛나는 띠로 */
class Trail {
  mesh: THREE.Mesh; private hist: Array<{ a: THREE.Vector3; b: THREE.Vector3; t: number; on: boolean }> = []; private static N = 22; private static UP = 4;
  constructor(color: number) {
    const n = Trail.N * Trail.UP, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(n * 4), 2).setUsage(THREE.DynamicDrawUsage));
    const ix: number[] = []; for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) } },
      vertexShader: 'attribute vec2 aK; varying vec2 k; void main(){ k=aK; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      // 날이 훑은 결: 바깥 끝으로 갈수록 짙고, 지난 자리부터 올올이 풀린다. 고른 띠로 칠하면 종이를 오려 붙인 것처럼 보인다
      fragmentShader: `uniform vec3 c; varying vec2 k; float h(float n){ return fract(sin(n*91.7)*43758.5453); } float ln(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h(i),h(i+1.),f); }
void main(){ float x=k.x,y=k.y,g=ln(x*9.)*.6+ln(x*23.+4.)*.4; float in0=mix(.86,.16,y),body=smoothstep(in0,min(.97,in0+.42),x)*smoothstep(1.02,.93,x),thread=smoothstep(.95-y*1.15,1.35-y*.95,g+.25*x); float a=clamp(body*thread*pow(y,1.9)*.85,0.,1.),hot=clamp(smoothstep(.72,1.,y)*body*(.35+.5*g),0.,1.); gl_FragColor=vec4(mix(c,vec3(1.),hot*.8)*a*1.5,a); }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
  }
  clear(): void { this.hist.length = 0; this.mesh.geometry.setDrawRange(0, 0); }
  push(a: THREE.Vector3, b: THREE.Vector3, t: number, on: boolean): void {
    const H = this.hist, LIFE = 0.17; H.unshift({ a: a.clone(), b: b.clone(), t, on }); while (H.length > Trail.N || (H.length && t - H[H.length - 1].t > LIFE)) H.pop();
    const P = this.mesh.geometry.attributes.position as THREE.BufferAttribute, K = this.mesh.geometry.attributes.aK as THREE.BufferAttribute; if (!H.some((h) => h.on) || H.length < 2) { this.mesh.geometry.setDrawRange(0, 0); return; }
    let n = 0; const U = Trail.UP, at = (i: number) => H[Math.min(H.length - 1, Math.max(0, i))];
    for (let i = 0; i < H.length - 1; i++) for (let j = 0; j < U; j++) { const f = j / U, w = [(-f + 2 * f * f - f ** 3) / 2, (2 - 5 * f * f + 3 * f ** 3) / 2, (f + 4 * f * f - 3 * f ** 3) / 2, (-f * f + f ** 3) / 2]; _a.set(0, 0, 0); _b.set(0, 0, 0); for (let e = 0; e < 4; e++) { const h = at(i - 1 + e); _a.addScaledVector(h.a, w[e]); _b.addScaledVector(h.b, w[e]); }
      const h = H[i], g = H[i + 1], age = (t - (h.t + (g.t - h.t) * f)) / LIFE, y = Math.max(0, 1 - age) * (h.on ? 1 : g.on ? 1 - f : 0); P.setXYZ(n * 2, _a.x, _a.y, _a.z); P.setXYZ(n * 2 + 1, _b.x, _b.y, _b.z); K.setXY(n * 2, 0, y); K.setXY(n * 2 + 1, 1, y); n++; }
    P.needsUpdate = K.needsUpdate = true; this.mesh.geometry.setDrawRange(0, Math.max(0, n - 1) * 6);
  }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
