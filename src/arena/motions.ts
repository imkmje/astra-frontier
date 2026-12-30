/**
 * 아레나 영웅의 스킬 동작과 쓰러지는 동작. 자세는 원래 있는 공격 여섯 장(100 감기 · 101 휘두르는 중 · 102 맞는 순간 · 103 끝까지 · 104 거두기)에
 * 온몸 휘기(render3d/bodyMotion.ts)를 더해 만들고, 스킬마다 [초, 자세] 를 차례로 이어 부드럽게 넘긴다.
 */
import { bodyMotion, POSE_FRAME, type Build, type Pick, type Pose, type Sway } from '../render3d/bodyMotion';
import type { UnitState } from '../engine/types';

/** 자세 이름 → [초, 이름] 의 흐름. 'stand' 는 서 있는 자세 */
interface Clip { keys: Array<[number, string]>; /** 몸 전체 움직임 (흐름 0~1) */ sway?: (p: number, t: number) => Partial<Sway>; /** 이 초부터는(없으면 거두는 때부터) 걸으면 걸음 동작에 자리를 내준다 */ free?: number }
interface Kit { build: Build; poses: Record<string, Pose>; clips: Record<string, Clip>; /** 뒤로 쓰러지나 */ back?: boolean; /** 살갗이 이어진 몸 */ skin?: boolean }

const bump = (p: number) => Math.sin(Math.min(1, Math.max(0, p)) * Math.PI);
const ease = (p: number) => { const k = Math.min(1, Math.max(0, p)); return k * k * (3 - 2 * k); };
const TURN = Math.PI * 2;

export const KITS: Record<string, Kit> = {
  vlo_knight: {
    build: { foot: 0.17, knee: 0.37, hip: 0.56, side: 0.13 },
    poses: {
      raise: { src: 100, lean: -0.32, crouch: 0.3 }, smash: { src: 102, lean: 0.6, crouch: 0.35, kneel: 0.45 }, plant: { src: -1, lean: 0.42, kneel: 0.95 },
      whirl: { src: 102, lean: 0.12, crouch: 0.42 }, wind: { src: 100, twist: 0.75, lean: -0.08, crouch: 0.4 }, slash: { src: 103, twist: -0.6, lean: 0.38, crouch: 0.42 },
    },
    clips: {
      vlo_leap: { keys: [[0, 'raise'], [0.33, 'raise'], [0.44, 'smash'], [0.72, 'smash'], [0.95, 'stand']] },
      vlo_spin: { keys: [[0, 'wind'], [0.14, 'whirl'], [2.8, 'whirl'], [3.05, 'slash'], [3.2, 'stand']], sway: (_p, t) => ({ yaw: -ease(t / 0.4) * Math.min(t, 3) * TURN * 1.7 }) },
      vlo_wave: { keys: [[0, 'wind'], [0.14, 'wind'], [0.25, 'slash'], [0.5, 'slash'], [0.75, 'stand']], sway: (p) => ({ fwd: bump(p * 1.2) * 0.5 }) },
      ult: { keys: [[0, 'raise'], [0.3, 'raise'], [0.44, 'plant'], [1.15, 'plant'], [1.5, 'stand']], sway: (_p, t) => ({ up: bump(t / 0.44) * 0.9 }) },
    },
  },
  lnx_suit: {
    build: { foot: 0.35, knee: 0.51, hip: 0.66, side: 0.09, hover: true },
    back: true,
    poses: {
      gather: { src: -1, lean: 0.55, crouch: 0.75 }, chest: { src: -1, lean: -0.42, crouch: 0.15 }, hunch: { src: -1, lean: 0.75, crouch: 0.6 }, kick: { src: -1, lean: 0.35, crouch: 0.35 },
      fly: { src: -1, tip: 0.75, lean: 0.15 }, land: { src: 101, lean: 0.45, kneel: 0.9 }, rain: { src: 101, lean: 0.35, crouch: 0.35 },
    },
    clips: {
      lnx_unibeam: { keys: [[0, 'gather'], [0.16, 'chest'], [1.55, 'chest'], [1.8, 'stand']], sway: (p, t) => ({ fwd: t < 1.6 ? -0.25 * ease(t / 0.3) : -0.25 * (1 - ease((t - 1.6) / 0.2)), up: Math.sin(t * 40) * 0.015 * (1 - p) }) },
      lnx_swarm: { keys: [[0, 'kick'], [0.15, 'hunch'], [0.95, 'hunch'], [1.2, 'stand']], sway: (_p, t) => ({ up: t < 0.95 ? Math.abs(Math.sin(t * 34)) * 0.06 : 0 }) },
      lnx_dive: { keys: [[0, 'fly'], [0.34, 'fly'], [0.46, 'land'], [0.7, 'land'], [0.95, 'stand']] },
      ult: { keys: [[0, 'gather'], [0.3, 'gather'], [0.55, 'rain'], [4.9, 'rain'], [5.3, 'stand']] },
    },
  },
  cha_hero: {
    skin: true,
    build: { knee: 0.27, hip: 0.47, side: 0.15, rad: 0.24 },
    poses: {
      raise: { src: 100, lean: -0.35 }, slam: { src: 102, lean: 0.4, crouch: 0.3 }, pull: { src: 103, twist: 0.55, lean: -0.22, crouch: 0.35 },
      call: { src: -1, kneel: 1, lean: 0.4 }, rise: { src: 100, lean: -0.5, crouch: 0.1 },
    },
    clips: {
      cha_toll: { keys: [[0, 'raise'], [0.24, 'raise'], [0.38, 'slam'], [0.7, 'slam'], [1, 'stand']] },
      cha_chains: { keys: [[0, 'slam'], [0.16, 'slam'], [0.38, 'pull'], [0.75, 'pull'], [1.05, 'stand']] },
      cha_ashfall: { keys: [[0, 'raise'], [0.3, 'rise'], [0.85, 'rise'], [1.2, 'stand']] },
      ult: { keys: [[0, 'call'], [0.6, 'call'], [1.05, 'rise'], [1.6, 'rise'], [2, 'stand']] },
    },
  },
  hlv_hero: {
    build: { knee: 0.135, hip: 0.27, side: 0.075, rad: 0.13 },
    poses: {
      cock: { src: 100, twist: 0.7, lean: -0.3, crouch: 0.25 }, hurl: { src: 102, twist: -0.35, lean: 0.45, crouch: 0.35 }, low: { src: 101, lean: 0.25, crouch: 0.6 }, couch: { src: 101, lean: 0.5, crouch: 0.4 },
    },
    clips: {
      hlv_throw: { keys: [[0, 'cock'], [0.2, 'cock'], [0.3, 'hurl'], [0.55, 'hurl'], [0.85, 'stand']], sway: (p) => ({ fwd: bump(p) * 0.4 }) },
      hlv_sweep: { keys: [[0, 'cock'], [0.12, 'low'], [0.6, 'low'], [0.9, 'stand']], sway: (_p, t) => ({ yaw: -ease((t - 0.08) / 0.5) * TURN }) },
      mech_halvar: { keys: [[0, 'couch'], [0.45, 'couch'], [0.55, 'hurl'], [0.75, 'hurl'], [1, 'stand']] },
    },
  },
  ion_hero: {
    skin: true,
    build: { knee: 0.27, hip: 0.47, side: 0.24, rad: 0.24 },
    poses: {
      wind: { src: 100, twist: 0.55, crouch: 0.2 }, cut: { src: 103, twist: -0.4, lean: 0.25, crouch: 0.2 }, dash: { src: 102, lean: 0.55, crouch: 0.3 }, seal: { src: 102, kneel: 0.9, lean: 0.35 }, reach: { src: 101, lean: -0.3 },
    },
    clips: {
      ion_slash: { keys: [[0, 'wind'], [0.1, 'wind'], [0.18, 'cut'], [0.42, 'cut'], [0.65, 'stand']], sway: (p) => ({ fwd: bump(p * 1.3) * 0.7 }) },
      mech_ion: { keys: [[0, 'dash'], [0.4, 'dash'], [0.52, 'cut'], [0.66, 'cut'], [0.85, 'stand']] },
      ion_mark: { keys: [[0, 'reach'], [0.2, 'reach'], [0.34, 'seal'], [0.7, 'seal'], [1, 'stand']] },
      ult: { keys: [[0, 'wind'], [0.2, 'dash'], [2.8, 'dash'], [3, 'seal'], [3.3, 'seal'], [3.6, 'stand']] },
    },
  },
  tr_hero: {
    build: { knee: 0.17, hip: 0.345, side: 0.09, rad: 0.15 },
    back: true,
    poses: {
      cock: { src: 100, twist: 0.6, lean: -0.3, crouch: 0.25 }, cast: { src: 102, twist: -0.3, lean: 0.4, crouch: 0.3 }, haul: { src: 104, twist: 0.5, lean: -0.4, crouch: 0.55 },
      burst: { src: 101, lean: -0.15, crouch: 0.45 }, up: { src: 100, lean: -0.35, crouch: 0.1 }, pound: { src: 102, lean: 0.55, kneel: 0.95 }, aim: { src: 101, lean: 0.1, kneel: 1 }, loose: { src: 102, lean: -0.1, kneel: 0.8 },
    },
    clips: {
      tr_harpoon: { keys: [[0, 'cock'], [0.12, 'cock'], [0.22, 'cast'], [0.4, 'cast'], [0.58, 'haul'], [0.9, 'haul'], [1.2, 'stand']] },
      tr_scatter: { keys: [[0, 'cock'], [0.08, 'burst'], [0.38, 'burst'], [0.65, 'stand']], sway: (p) => ({ fwd: -bump(p * 1.4) * 0.6 }) },
      tr_tremor: { keys: [[0, 'up'], [0.24, 'up'], [0.38, 'pound'], [0.75, 'pound'], [1.1, 'stand']] },
      ult: { keys: [[0, 'cock'], [0.25, 'aim'], [1.28, 'aim'], [1.36, 'loose'], [1.75, 'loose'], [2.1, 'stand']], sway: (_p, t) => ({ fwd: t > 1.3 ? -0.5 * bump((t - 1.3) / 0.6) : 0 }) },
    },
  },
  zrk_hero: {
    skin: true,
    build: { knee: 0.28, hip: 0.48, side: 0.24, rad: 0.24 },
    poses: {
      load: { src: 101, twist: 0.75, lean: 0.05, crouch: 0.55 }, palm: { src: 102, twist: -0.25, lean: 0.35, crouch: 0.4 }, grab: { src: 102, lean: 0.65, crouch: 0.35 }, toss: { src: 101, twist: 1.1, lean: -0.35, crouch: 0.3 },
      curl: { src: -1, lean: 0.6, crouch: 0.65 }, roar: { src: -1, lean: -0.5, crouch: 0.3 }, charge: { src: 101, twist: 0.95, lean: 0.25, crouch: 0.75 }, blow: { src: 102, twist: -0.55, lean: 0.55, crouch: 0.5 },
    },
    clips: {
      zrk_palm: { keys: [[0, 'load'], [0.14, 'load'], [0.22, 'palm'], [0.5, 'palm'], [0.75, 'stand']], sway: (p) => ({ fwd: bump(p * 1.2) * 0.5 }) },
      zrk_stomp: { keys: [[0, 'grab'], [0.3, 'grab'], [0.48, 'toss'], [0.75, 'toss'], [1.05, 'stand']] },
      zrk_boil: { keys: [[0, 'curl'], [0.22, 'curl'], [0.4, 'roar'], [0.85, 'roar'], [1.1, 'stand']], sway: (p, t) => ({ up: t > 0.3 ? Math.sin(t * 50) * 0.02 * (1 - p) : 0 }) },
      ult: { keys: [[0, 'load'], [0.25, 'charge'], [0.86, 'charge'], [0.94, 'blow'], [1.35, 'blow'], [1.7, 'stand']], sway: (_p, t) => ({ up: t < 0.9 ? Math.sin(t * 46) * 0.025 * t : 0, fwd: t > 0.86 ? 0.8 * bump((t - 0.86) / 0.9) : -0.2 * ease(t / 0.3) }) },
    },
  },
  // 스킬 동작은 원래 있다(render3d/exmAnim.ts). 쓰러지는 자세만 더한다
  exm_hero: { build: { knee: 0.22, hip: 0.42, side: 0.07, rad: 0.15 }, poses: {}, clips: {} },
  brn_colossus: {
    build: { knee: 0.2, hip: 0.39, side: 0.16, rad: 0.2 },
    back: true,
    poses: {
      lift: { src: 100, lean: -0.22 }, stomp: { src: 102, lean: 0.35, crouch: 0.7 }, spew: { src: -1, lean: 0.18, crouch: 0.4 }, coil: { src: -1, lean: 0.35, crouch: 0.7 }, flex: { src: 100, lean: -0.32, crouch: 0.1 },
    },
    clips: {
      brn_stomp: { keys: [[0, 'lift'], [0.2, 'lift'], [0.32, 'stomp'], [0.65, 'stomp'], [1, 'stand']], sway: (_p, t) => ({ up: bump(t / 0.3) * 0.7 * (t < 0.3 ? 1 : 0) }) },
      brn_furnace: { keys: [[0, 'coil'], [0.25, 'spew'], [1.9, 'spew'], [2.2, 'stand']], free: 0.5 },
      brn_overdrive: { keys: [[0, 'coil'], [0.35, 'coil'], [0.6, 'flex'], [1, 'flex'], [1.35, 'stand']] },
      mech_bran: { keys: [[0, 'coil'], [0.3, 'flex'], [0.75, 'flex'], [0.95, 'stomp'], [1.25, 'stomp'], [1.6, 'stand']] },
      ult: { keys: [[0, 'coil'], [0.3, 'flex'], [0.75, 'flex'], [0.95, 'stomp'], [1.25, 'stomp'], [1.6, 'stand']] },
    },
  },
};

/** 쓰러지는 자세: 움찔 → 무릎이 꺾임 → 앞으로(또는 뒤로) 기욺 → 엎어짐. 모든 영웅이 갖는다 */
const deathPoses = (back: boolean): Array<[number, Pose]> => {
  const d = back ? -1 : 1;
  return [
    [0.07, { src: -1, lean: -0.35, twist: 0.35, crouch: 0.25, bare: true }],
    [0.2, { src: -1, lean: back ? -0.3 : 0.35, twist: 0.2, knees: 0.9, land: 0.2, side: 0.12, bare: true }],
    [0.27, { src: -1, lean: 0.35 * d, twist: 0.15, knees: 0.75, tip: 0.35 * d, land: 0.5, side: 0.15, bare: true }],
    [0.33, { src: -1, lean: 0.22 * d, knees: 0.4, tip: 0.95 * d, land: 0.85, side: 0.12, bare: true }],
    [0.38, { src: -1, lean: -0.05 * d, twist: 0.12, crouch: 0.12, tip: 1.5 * d, land: 1, side: 0.1, bare: true }],
  ];
};

/** 두 자세 사이의 이음 자세: 바탕도 가운데, 굽힘·비틀림도 가운데 */
const STAND: Pose = { src: -1 };
const between = (a: Pose, b: Pose, skin: boolean): Pose => {
  const o: Pose = { src: a.src }, lo = Math.min(a.src, b.src), hi = Math.max(a.src, b.src);
  // 두 장 이상 떨어진 공격 자세는 사이의 실제 장면을 쓴다. 살갗이 이어진 몸은 서기↔휘두른 자세를 반씩 섞으면 팔이 오그라들어 거두는 장면을 쓴다
  if (lo >= 100 && hi - lo > 1) o.src = (lo + hi) >> 1; else if (skin && lo < 0 && hi > 100) o.src = hi === 101 ? 100 : 104; else if (lo !== hi) o.to = b.src;
  for (const k of ['lean', 'twist', 'side', 'crouch', 'kneel', 'knees', 'tip', 'land'] as const) { const v = ((a[k] ?? 0) + (b[k] ?? 0)) / 2; if (v) o[k] = v; }
  return o;
};
/** 병종마다 자세 목록을 번호로 펴 둔다. mid: 'a>b' → 이음 자세 번호 */
const LIST = new Map<string, { poses: Pose[]; at: Map<string, number>; mid: Map<string, number>; death: Array<[number, number]> }>();
for (const [id, k] of Object.entries(KITS)) {
  const poses: Pose[] = [], at = new Map<string, number>(), mid = new Map<string, number>();
  for (const [n, p] of Object.entries(k.poses)) { at.set(n, poses.length); poses.push(p); }
  for (const c of Object.values(k.clips)) for (let i = -1; i < c.keys.length - 1; i++) {
    const a = i < 0 ? 'stand' : c.keys[i][1], b = c.keys[i + 1][1]; if (a === b || mid.has(`${a}>${b}`)) continue;
    mid.set(`${a}>${b}`, poses.length); mid.set(`${b}>${a}`, poses.length); poses.push(between(k.poses[a] ?? STAND, k.poses[b] ?? STAND, !!k.skin));
  }
  const death = deathPoses(!!k.back).map(([t, p]): [number, number] => { poses.push(p); return [t, poses.length - 1]; });
  LIST.set(id, { poses, at, mid, death });
}
export const poseList = (id: string): Pose[] => LIST.get(id)?.poses ?? [];
export const build = (id: string): Build => KITS[id].build;

/**
 * 유충: 본편에서 구운 자세를 그대로 쓰되 때만 맞춘다. 땅에서 솟아 나오고, 물기 앞에서 젖혔다가 규칙이 피해를 넣는 때(쏜 뒤 0.05초)에 끝까지 문다.
 * 공격 자세 여섯 장(100~105) 가운데 102 가 무는 순간이다.
 */
export const LARVA = { id: 'ves_larva', rise: 0.4, cock: 0.3, dash: 0.07, end: 0.46 } as const;
interface Grub { born: number; at: number; rec: number; seen: number; side: number; k: [number, number, number, number] }
const GRUBS = new Map<number, Grub>();
function larvaPick(u: UnitState, now: number): Pick | null {
  let g = GRUBS.get(u.uid); if (!g || now < g.seen) { if (GRUBS.size > 200) GRUBS.clear(); GRUBS.set(u.uid, g = { born: now, at: -9, rec: u.recoil, seen: now, side: 1, k: [0, 0, 0, 0] }); }
  if (u.recoil > g.rec + 0.2) { g.at = now; g.side = -g.side; } g.rec = u.recoil; const q = 1 - Math.exp(-(now - g.seen) / 0.022), s = now - g.at, age = now - g.born; g.seen = now;
  let a = -1, b = -1, f = 0, clip = 0, fwd = 0, pitch = 0, yaw = 0, side = g.side; // 앞으로 나간 몫 · 숙임 · 고개
  if (age < LARVA.rise) { const k = 1 - ease(0.25 + 0.75 * age / LARVA.rise); g.k = [-0.3 * k, 0.7 * k, 0, -2.6 * k]; return { a, b, f, clip: -1, sway: { fwd: g.k[0], pitch: g.k[1], yaw: 0, up: g.k[3] } }; }
  const ready = u.targetUid !== null && u.cooldown > 0 && u.cooldown < LARVA.cock && Math.hypot(u.vel.x, u.vel.y) < 5; let hit = -1;
  if (s < 0.14) hit = Math.min(1, 0.6 + s / 0.1); else if (ready && u.cooldown < LARVA.dash) { hit = 0.6 * (1 - u.cooldown / LARVA.dash); side = -side; }
  if (hit >= 0) { clip = 991; [a, b, f] = hit < 0.5 ? [100, 101, hit * 2] : [101, 102, hit * 2 - 1]; fwd = -0.45 + 1.4 * hit; pitch = 0.16 - 0.3 * hit; yaw = side * (-0.18 + 0.4 * hit); }
  else if (s < LARVA.end) { clip = 991; const p = (s - 0.14) / (LARVA.end - 0.14), n = p * 3, k = 1 - ease(p); a = 102 + Math.min(2, Math.floor(n)); b = n >= 2 ? -1 : a + 1; f = n % 1; fwd = 0.95 * k; pitch = -0.14 * k; yaw = 0.22 * side * k; }
  else if (ready) { clip = 991; const k = ease((LARVA.cock - u.cooldown) / (LARVA.cock - LARVA.dash)); b = 100; f = k; fwd = -0.45 * k; pitch = 0.16 * k; yaw = 0.18 * side * k; }
  g.k[0] += (fwd - g.k[0]) * q; g.k[1] += (pitch - g.k[1]) * q; g.k[2] += (yaw - g.k[2]) * q; g.k[3] = 0;
  return clip ? { a, b, f, clip, sway: { fwd: g.k[0], pitch: g.k[1], yaw: g.k[2], up: 0 } } : null;
}

/** 지금 스킬을 쓰는 중이면 그 자세. now: 전투 시각 */
const TRAINS = new Map<number, number>();
/** 폭주 열차: 앞을 들고 튀어 나가, 달리는 내내 이음매를 넘을 때마다 튀고 흔들린다. 자세는 원래 것 그대로 */
export function trainSway(u: UnitState, now: number): Pick['sway'] {
  let at = TRAINS.get(u.uid); if (at === undefined || now < at) { if (TRAINS.size > 40) TRAINS.clear(); TRAINS.set(u.uid, at = now); }
  const e = now - at, k = Math.min(1, e / 0.25), joint = Math.max(0, Math.sin(now * 21)) ** 3; return { pitch: k * (0.035 * Math.sin(now * 21 + 0.9) + 0.012 * Math.sin(now * 47)) - 0.2 * Math.exp(-e * 6) * Math.sin(Math.min(1, e / 0.08) * Math.PI / 2), yaw: 0, fwd: 0, up: 0.45 * k * joint };
}
export function pickMotion(u: UnitState, now: number): Pick | null {
  if (u.defId === LARVA.id) return larvaPick(u, now);
  if (u.defId === 'lc_runaway') return { a: -1, b: -1, f: 0, clip: -1, sway: trainSway(u, now) };
  const kit = KITS[u.defId], c = u.cast; if (!kit || !c) return null;
  const clip = kit.clips[c.id], t = now - c.at; if (!clip || t < 0) return null;
  const keys = clip.keys, end = keys[keys.length - 1][0];
  if (t >= end || (t > (clip.free ?? keys[keys.length - 2][0]) && Math.hypot(u.vel.x, u.vel.y) > 5)) return null;
  const L = LIST.get(u.defId)!, num = (n: string) => (n === 'stand' ? -1 : POSE_FRAME + L.at.get(n)!);
  let i = 0; while (i < keys.length - 2 && t >= keys[i + 1][0]) i++;
  const [t0, a] = keys[i], [t1, b] = keys[i + 1], s = clip.sway?.(t / end, t);
  // 이음 자세를 거쳐 넘어간다
  const e = a === b ? 0 : ease((t - t0) / (t1 - t0)), m = a === b ? num(a) : POSE_FRAME + L.mid.get(`${a}>${b}`)!;
  return { a: e < 0.5 ? num(a) : m, b: a === b ? num(a) : e < 0.5 ? m : num(b), f: e < 0.5 ? e * 2 : e * 2 - 1, clip: 1000 + Math.round(c.at * 30), sway: s ? { pitch: 0, yaw: 0, fwd: 0, up: 0, ...s } : null };
}

export function pickDeath(id: string, p: number): { a: number; b: number; f: number } | null {
  const L = LIST.get(id); if (!L) return null;
  const D = L.death; let i = 0; while (i < D.length - 1 && p >= D[i + 1][0]) i++;
  if (i === D.length - 1) return { a: POSE_FRAME + D[i][1], b: POSE_FRAME + D[i][1], f: 0 };
  // 넘어질수록 빨라진다
  const k = Math.min(1, Math.max(0, (p - D[i][0]) / (D[i + 1][0] - D[i][0])));
  return { a: POSE_FRAME + D[i][1], b: POSE_FRAME + D[i + 1][1], f: i < 1 ? ease(k) : k };
}

/* ───────────── 무게감: 출발하면 앞으로 쏠리고, 서면 뒤로 버텼다가 되돌아오고, 돌 때 안쪽으로 기울고, 맞으면 휘청인다 ───────────── */
interface Gait { t: number; x: number; y: number; spd: number; slow: number; p: number; pv: number; r: number; rv: number; yaw: number; turn: number; hit: number; hp: number }
const GAIT = new Map<number, Gait>();
const clamp = (x: number, m: number) => Math.max(-m, Math.min(m, x));
/** 용수철 하나: 목표로 당기고 살짝 넘쳤다 멈춘다 */
export function gaitOf(u: UnitState, t: number, yaw: number, top: number): { pitch: number; roll: number } {
  const g = swayOf(u, t, yaw, top); return u.defId === LARVA.id ? { pitch: clamp(g.pitch * 2, 0.4), roll: g.roll * 2 } : g; // 유충은 작아서 크게 움찔해야 보인다
}
function swayOf(u: UnitState, t: number, yaw: number, top: number): { pitch: number; roll: number } {
  let g = GAIT.get(u.uid);
  if (!g || t < g.t || t - g.t > 0.5) { if (GAIT.size > 400) GAIT.clear(); g = { t, x: u.pos.x, y: u.pos.y, spd: 0, slow: 0, p: 0, pv: 0, r: 0, rv: 0, yaw, turn: 0, hit: 0, hp: u.hp }; GAIT.set(u.uid, g); }
  const dt = t - g.t; if (dt < 0.001) return { pitch: g.p, roll: g.r };
  const v = Math.min(1.6, Math.hypot(u.pos.x - g.x, u.pos.y - g.y) / dt / Math.max(40, top)), jump = v >= 1.6;   // 순간이동·돌진은 걸음이 아니다
  g.spd += ((jump ? 0 : v) - g.spd) * (1 - Math.exp(-dt * 22)); g.slow += (g.spd - g.slow) * (1 - Math.exp(-dt * 5));
  const dy = Math.atan2(Math.sin(yaw - g.yaw), Math.cos(yaw - g.yaw)); g.turn += (dy / dt - g.turn) * (1 - Math.exp(-dt * 12));
  const lost = (g.hp - u.hp) / Math.max(1, u.stats.maxHp);
  if (lost > 0.012 && t - g.hit > 0.18) { const k = Math.min(1, 0.35 + lost * 5); g.hit = t; g.pv -= 2.4 * k; g.rv += (u.uid % 2 ? 1 : -1) * (Math.sin(t * 37) > 0 ? 1 : -1) * 1.5 * k; }
  g.hp = u.hp; g.x = u.pos.x; g.y = u.pos.y; g.yaw = yaw; g.t = t;
  const tp = clamp(0.05 * g.slow + 0.34 * (g.spd - g.slow), 0.2), tr = clamp(-g.turn * 0.035 * (0.25 + g.slow), 0.16);
  for (let left = Math.min(dt, 0.1); left > 0; left -= 0.016) { const h = Math.min(0.016, left); g.pv += ((tp - g.p) * 190 - g.pv * 17) * h; g.p += g.pv * h; g.rv += ((tr - g.r) * 170 - g.rv * 16) * h; g.r += g.rv * h; }
  g.p = clamp(g.p, 0.3); g.r = clamp(g.r, 0.25);
  return { pitch: g.p, roll: g.r };
}

/** 아레나를 열 때 한 번 켠다 */
export function armMotions(more: Partial<NonNullable<typeof bodyMotion.set>> = {}): void {
  bodyMotion.set = { poses: (id) => LIST.get(id)?.poses, pick: pickMotion, gait: gaitOf, death: pickDeath, deathSec: 2.1, blendSec: 0.2, build, ...more };
}
