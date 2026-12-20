/**
 * 망령 부품 (오연·리엔 병력, 5.x 다시 지음).
 * 덩어리(원뿔·공)로 짓던 것을 얇게 휜 천 면으로 짓는다:
 *  - shell: 돌림 면(어깨 → 옷자락)에 세로 주름·뒤로 끌림·아랫단 톱니
 *  - strips: 옷자락 아래로 갈라져 가늘어지며 뒤로 끌리는 해진 천 갈래
 *  - hood: 뒤로 뾰족하게 늘어진 두건 껍질 + 안쪽 어둠 + 작은 두 눈
 *  - sleeve/hand: 벌어진 소맷부리와 뼈만 남은 손
 * 앞쪽은 +x, 위는 +y. 동작 위상 ph(0~1 걸음, 음수 = 서기)에 따라 자락이 흔들리고, 점 개수는 자세마다 같다(모프 섞기).
 * 재질은 모두 userData.kit 표시를 달아 아군 공통 보정 없이 제 색을 지킨다.
 */
import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const kit = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
/** 자세 → 0..1 반복 위상 (서 있으면 고정값) */
export const cyc = (ph: number) => (ph >= 0 ? ph % 1 : 0.3);
/** 떠다니는 높낮이 -1..1 */
export const bob = (ph: number) => (ph >= 0 ? Math.sin((ph % 1) * TAU) : 0);
const hash = (k: number) => { const s = Math.sin(k * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };

/* ───────────── 재질 ───────────── */
/** 넋 천: 매끈하게(덩어리 무늬 없이), 스스로 은은히, 양면 */
export const clothMat = (hex: number, emis = hex, k = 0.32) => kit(new THREE.MeshStandardMaterial({ color: hex, emissive: emis, emissiveIntensity: k, roughness: 0.88, metalness: 0, side: THREE.DoubleSide }));
/** 빛: 눈·속불·사슬 */
export const glowMat = (hex: number, k = 2.6) => kit(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: k, roughness: 0.4 }));
/** 비치는 넋빛 (속불 꼬리·베일) */
export const veilMat = (hex: number, op = 0.4, k = 1.1) => kit(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: k, roughness: 0.6, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide }));
/** 두건 속 어둠 */
export const voidMat = (hex = 0x040406) => kit(new THREE.MeshStandardMaterial({ color: hex, roughness: 1, metalness: 0 }));
/** 뼈 손 */
export const boneMat = (hex = 0xcfc6b2) => kit(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.15, roughness: 0.7 }));
/** 쇠붙이(청동·검은 쇠) */
export const metalMat = (hex: number, metal = 0.8, rough = 0.4) => kit(new THREE.MeshStandardMaterial({ color: hex, metalness: metal, roughness: rough, side: THREE.DoubleSide }));

/* ───────────── 놓기 ───────────── */
export function put(p: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, shadow = true): THREE.Mesh {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = shadow; p.add(o); return o;
}
export function grp(p: THREE.Object3D, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.Group {
  const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); p.add(o); return o;
}
/** a → b 로 이어진 원뿔대 (r1: a 쪽, r2: b 쪽) */
export function rod(p: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, m: THREE.Material, seg = 6, open = false): THREE.Mesh {
  const d = new THREE.Vector3().subVectors(b, a);
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, d.length(), seg, 1, open), m);
  o.position.copy(a).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  o.castShadow = true; p.add(o); return o;
}

/* ───────────── 천 면 ───────────── */
/** 점 격자(rows × cols) → 면. close: 열 끝이 처음과 이어진다(돌림 면) */
function gridGeo(pts: THREE.Vector3[][], close: boolean): THREE.BufferGeometry {
  const rows = pts.length, cols = pts[0].length;
  const pos: number[] = [], idx: number[] = [];
  for (const row of pts) for (const p of row) pos.push(p.x, p.y, p.z);
  const cc = close ? cols : cols - 1;
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cc; i++) {
    const i2 = (i + 1) % cols;
    const a = j * cols + i, b = j * cols + i2, c = (j + 1) * cols + i, d = (j + 1) * cols + i2;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export interface ShellOpts {
  /** 돌림 단면 [반지름, 높이] 위 → 아래 */
  prof: Array<[number, number]>;
  seg?: number;
  /** 앞뒤(x)·옆(z) 배율 */
  sx?: number; sz?: number;
  /** 세로 주름 깊이(반지름 대비)와 개수 */
  fold?: number; folds?: number;
  /** 아랫단 톱니 깊이와 개수 */
  jag?: number; jags?: number;
  /** 톱니를 받는 첫 줄 번호 (기본: 마지막 줄만) — 띠 전체가 아랫단을 따라가게 할 때 0 */
  jagFrom?: number;
  /** 아래로 갈수록 뒤(-x)로 끌리는 정도와 옆 흔들림 */
  trail?: number; sway?: number;
  seed?: number;
}
/** 돌림 천 면: 어깨 망토·옷자락 윗단·종 모양 몸 */
export function shell(o: ShellOpts): THREE.BufferGeometry {
  const S = o.seg ?? 14, n = o.prof.length, sx = o.sx ?? 1, sz = o.sz ?? 1;
  const y0 = o.prof[0][1], y1 = o.prof[n - 1][1], H = Math.max(1e-3, y0 - y1);
  const rows: THREE.Vector3[][] = [];
  for (let j = 0; j < n; j++) {
    const [r, y] = o.prof[j], t = (y0 - y) / H, row: THREE.Vector3[] = [];
    for (let i = 0; i < S; i++) {
      const a = (i / S) * TAU;
      const rr = r * (1 + (o.fold ?? 0) * t * Math.sin(a * (o.folds ?? 7) + (o.seed ?? 0)));
      let yy = y;
      if (j >= (o.jagFrom ?? n - 1) && o.jag) yy -= Math.abs(Math.sin(a * (o.jags ?? 5) / 2 + (o.seed ?? 0))) * o.jag;
      row.push(V(Math.cos(a) * rr * sx - (o.trail ?? 0) * t * t, yy, Math.sin(a) * rr * sz + (o.sway ?? 0) * t * t));
    }
    rows.push(row);
  }
  return gridGeo(rows, true);
}

export interface StripOpts {
  n: number;
  /** 갈래가 시작하는 옷자락 아랫단 높이·반지름 */
  y: number; r: number;
  sx?: number; sz?: number;
  /** 갈래 길이(평균), 뒤쪽 갈래가 얼마나 더 긴지 */
  len: number; backLong?: number;
  /** 끝으로 갈수록 안쪽으로 모이는 정도 (0 = 곧게, 1 = 가운데로) */
  pinch?: number;
  /** 뒤로 끌림(길이 대비), 위상 */
  trail?: number; ph: number;
  /** 갈래 폭: 둘레 몫 대비 */
  cover?: number;
  seed?: number;
  /** 회오리(라디안): 끝으로 갈수록 둘레를 따라 돈다 (넋불 꼬리) */
  twist?: number;
  rows?: number;
  /** 아래로 내려가는 깊이 한도: 넘는 길이는 뒤로 눕혀 끌린다 (땅 밑으로 뚫고 들어가지 않게) */
  maxDrop?: number;
}
/** 해진 천 갈래들: 옷자락 아랫단에서 갈라져 가늘어지며 뒤로 끌리고 흔들린다 */
export function strips(o: StripOpts): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const R = o.rows ?? 6, sx = o.sx ?? 1, sz = o.sz ?? 1, u = cyc(o.ph), moving = o.ph >= 0;
  for (let k = 0; k < o.n; k++) {
    const a0 = ((k + 0.5) / o.n) * TAU + (o.seed ?? 0) * 0.3;
    const back = Math.max(0, -Math.cos(a0));
    const L = o.len * (0.78 + 0.44 * hash(k + (o.seed ?? 0) * 7)) * (1 + (o.backLong ?? 0.4) * back);
    const half = ((TAU * o.r) / o.n) * (o.cover ?? 0.9) * 0.5;
    const tr = o.trail ?? 0.35;
    const k1 = Math.min(1, (o.maxDrop ?? Infinity) / (L * (1 - 0.25 * tr)));
    const rows: THREE.Vector3[][] = [];
    for (let j = 0; j <= R; j++) {
      const t = j / R;
      const a = a0 + (o.twist ?? 0) * t * t;
      const rr = o.r * (1 - (o.pinch ?? 0.5) * t);
      const flut = moving ? Math.sin(u * TAU * 2 + k * 1.7 + t * 3) * 0.07 * t : Math.sin(k * 1.7 + t * 3) * 0.03 * t;
      const swing = moving ? Math.sin(u * TAU + k * 0.9 - t * 1.5) * 0.12 * t * t * L : 0;
      const c = V(Math.cos(a) * rr * sx * (1 + flut) - tr * L * Math.pow(t, 1.6) * (moving ? 1.25 : 1) - (1 - k1) * L * Math.pow(t, 1.3) * 0.9, o.y - k1 * L * t * (1 - 0.25 * tr * t), Math.sin(a) * rr * sz * (1 + flut) + swing);
      const side = V(-Math.sin(a), 0, Math.cos(a));
      const out2 = V(Math.cos(a), 0, Math.sin(a));
      const w = half * Math.pow(1 - t, 0.85) * (j === R ? 0 : 1);
      // 끝이 들쭉날쭉: 한쪽 모서리를 더 짧게
      const lag = j === R - 1 ? (hash(k * 3.1) - 0.5) * L * 0.12 : 0;
      rows.push([
        c.clone().addScaledVector(side, -w).add(V(0, lag, 0)),
        c.clone().addScaledVector(out2, w * 0.35),
        c.clone().addScaledVector(side, w).add(V(0, -lag, 0)),
      ]);
    }
    out.push(gridGeo(rows, false));
  }
  return out;
}

/** 한 줄 리본(베일·꼬리·만장): 중심선 점과 폭, 폭 방향 */
export function ribbon(cs: THREE.Vector3[], half: number[], side: THREE.Vector3 | THREE.Vector3[], bulge = 0.3, bulgeDir?: THREE.Vector3): THREE.BufferGeometry {
  const rows: THREE.Vector3[][] = cs.map((c, j) => {
    const s = Array.isArray(side) ? side[j] : side;
    const bd = bulgeDir ?? V(0, 0, 0);
    return [c.clone().addScaledVector(s, -half[j]), c.clone().addScaledVector(bd, half[j] * bulge), c.clone().addScaledVector(s, half[j])];
  });
  return gridGeo(rows, false);
}

/** 넋 속불 꼬리: 옷자락 속에서 아래로 가늘어지는 빛 (뒤로 끌린다) */
export function coreWisp(y: number, r: number, len: number, trail: number, seg = 10): THREE.BufferGeometry {
  const prof: Array<[number, number]> = [[r * 0.5, y + len * 0.25], [r, y], [r * 0.75, y - len * 0.35], [r * 0.35, y - len * 0.7], [0.01, y - len]];
  return shell({ prof, seg, trail });
}

/* ───────────── 두건 ───────────── */
export interface HoodOpts {
  r: number;
  /** 뒤로 늘어진 뾰족 끝 길이 */
  peak?: number;
  /** 앞 트임 폭(라디안) */
  open?: number;
  cloth: THREE.Material; dark: THREE.Material; eye: THREE.Material;
  /** 눈 사이 간격·크기 (r 대비) */
  eyeGap?: number; eyeSize?: number;
  /** 우는 입(빛나는 세로 틈) */
  mouth?: THREE.Material;
}
/** 두건: 머리 중심(0,0,0)에 놓인다. 앞(+x)이 트이고, 뒤 꼭대기가 뾰족하게 늘어진다 */
export function hood(o: HoodOpts): THREE.Group {
  const g = new THREE.Group(), r = o.r, open = o.open ?? 1.9, peak = o.peak ?? 1.1;
  // Sphere: phi 0 = -x(뒤) → phi π = +x(앞). 앞 트임을 빼고 두른다
  const geo = new THREE.SphereGeometry(r, 16, 10, Math.PI + open / 2, TAU - open, 0, Math.PI * 0.8);
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i);
    const z = p.getZ(i);
    const backTop = Math.max(0, -x / r) * Math.max(0, (y / r) + 0.2);
    x -= backTop * backTop * peak * r * 1.1; y += backTop * backTop * peak * r * 0.35;
    // 트임 가장자리를 앞으로 살짝 내밀어 둥근 차양을 만든다
    const front = Math.max(0, x / r);
    p.setXYZ(i, x + front * front * r * 0.18, y * 1.12, z * (1 - 0.12 * front));
  }
  geo.computeVertexNormals();
  put(g, geo, o.cloth);
  put(g, new THREE.SphereGeometry(r * 0.82, 10, 8), o.dark, r * 0.08, -r * 0.05, 0, false);
  const gap = (o.eyeGap ?? 0.3) * r, es = (o.eyeSize ?? 0.15) * r;
  for (const s of [-1, 1]) {
    const e = put(g, new THREE.SphereGeometry(es, 6, 4), o.eye, r * 0.78, r * 0.02, s * gap, false);
    e.scale.set(0.6, 0.7, 1.5); e.rotation.x = s * 0.35;
  }
  if (o.mouth) { const m = put(g, new THREE.SphereGeometry(r * 0.07, 6, 4), o.mouth, r * 0.76, -r * 0.4, 0, false); m.scale.set(0.5, 2.6, 1); }
  return g;
}

/* ───────────── 팔 ───────────── */
/** 소매: 어깨 a → 팔꿈치 b → 손목 c. 소맷부리가 넓게 벌어지고 아래로 처진다 */
export function sleeve(p: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, r: number, m: THREE.Material): void {
  rod(p, a, b, r * 0.85, r * 0.95, m, 8, true);
  rod(p, b, c, r * 1.0, r * 1.5, m, 8, true);
  // 소맷부리 아래로 처진 자락
  const d = new THREE.Vector3().subVectors(c, b).normalize();
  const side = new THREE.Vector3().crossVectors(d, V(0, 1, 0)).normalize();
  if (side.lengthSq() < 1e-4) side.set(0, 0, 1);
  const tip = c.clone().addScaledVector(d, -r * 1.6).add(V(0, -r * 3.6, 0));
  p.add(new THREE.Mesh(ribbon([c.clone().addScaledVector(d, -r * 0.4).add(V(0, -r * 0.8, 0)), c.clone().addScaledVector(d, -r * 1.0).add(V(0, -r * 2.2, 0)), tip], [r * 0.9, r * 0.6, 0], side, 0.3), m));
}
/** 뼈 손: 손목 c 에서 dir 쪽으로 가는 손가락 넷. spread 로 벌린다 */
export function hand(p: THREE.Object3D, c: THREE.Vector3, dir: THREE.Vector3, size: number, m: THREE.Material, spread = 0.5, curl = 0.4): void {
  const d = dir.clone().normalize();
  const side = new THREE.Vector3().crossVectors(d, V(0, 1, 0));
  if (side.lengthSq() < 1e-4) side.set(0, 0, 1);
  side.normalize();
  const up = new THREE.Vector3().crossVectors(side, d).normalize();
  const palm = c.clone().addScaledVector(d, size * 0.35);
  rod(p, c, palm, size * 0.16, size * 0.2, m, 5);
  for (let f = 0; f < 4; f++) {
    const off = (f - 1.5) / 1.5;
    const base = palm.clone().addScaledVector(side, off * size * 0.18);
    const fd = d.clone().addScaledVector(side, off * spread * 0.5).normalize();
    const mid = base.clone().addScaledVector(fd, size * 0.45);
    const tip = mid.clone().addScaledVector(fd, size * 0.35).addScaledVector(up, -size * curl * 0.5);
    rod(p, base, mid, size * 0.06, size * 0.05, m, 4);
    rod(p, mid, tip, size * 0.05, size * 0.02, m, 4);
  }
}

/** 고리(돌림 굵은 선): 소리 고리·후광 */
export function ring(r: number, tube: number, seg = 32): THREE.BufferGeometry {
  return new THREE.TorusGeometry(r, tube, 4, seg).rotateX(Math.PI / 2);
}
/** 종 모양 (꼭대기 0 → 아래로 h) */
export function bellGeo(r: number, h: number, seg = 16): THREE.BufferGeometry {
  const prof = [[0.02, 0], [0.42, -0.04], [0.55, -0.2], [0.58, -0.55], [0.68, -0.82], [0.92, -0.97], [1, -1.0], [0.9, -1.02]]
    .map(([x, y]) => new THREE.Vector2(x * r, y * h));
  return new THREE.LatheGeometry(prof, seg);
}

/* ───────────── 망령 한 기 ───────────── */
export interface FigureOpts {
  ph: number;
  /** 옷자락 아랫단(갈래 시작) 높이 · 아랫단~어깨 길이 */
  base: number; len: number;
  /** 어깨·아랫단 반지름, 두건 반지름 */
  rs: number; rh: number; hoodR: number;
  cloth: THREE.Material; mantle: THREE.Material; core: THREE.Material; dark: THREE.Material; eye: THREE.Material;
  mouth?: THREE.Material;
  nStrips?: number; stripLen?: number; backLong?: number; pinch?: number;
  /** 앞으로 숙임(라디안) · 머리 들기(+ 위로) · 망토 길이(len 대비) */
  lean?: number; headTilt?: number; mantleLen?: number;
  /** 걸을 때 뒤로 끌림 */
  trail?: number; seed?: number; peak?: number;
  /** 옆(z) 배율: 1 보다 작으면 홀쭉 */
  sz?: number;
  /** 갈래가 끝으로 갈수록 둘레를 따라 도는 정도 (넋불 꼬리) */
  twist?: number;
  /** 갈래가 아래로 내려가는 깊이 한도 (넘으면 뒤로 눕는다) */
  maxDrop?: number;
  /** 망토 끝 톱니 수 */
  jags?: number;
  /** 갈래 폭(둘레 몫) · 옷자락 둘레 분면 수 */
  cover?: number; seg?: number;
  /** 허리 굵기(어깨 대비) */
  waist?: number;
  /** 옷자락 위에 겹쳐 아래로 흐르는 반투명 너울 */
  veils?: VeilOpts;
}
export interface Figure { root: THREE.Group; body: THREE.Group; head: THREE.Group; shoulder: (side: -1 | 1) => THREE.Vector3 }
/** 두건 쓴 키 큰 망령: 좁은 어깨, 잘록한 허리, 아래로 퍼졌다가 해진 갈래로 흩어지는 옷자락, 속불 꼬리 */
export function figure(o: FigureOpts): Figure {
  const root = new THREE.Group();
  const u = cyc(o.ph), moving = o.ph >= 0;
  const L = o.len, rs = o.rs, rh = o.rh, sz = o.sz ?? 0.9, seed = o.seed ?? 0;
  const tr = (o.trail ?? 0.12) * (moving ? 1 : 0.4);
  const sway = moving ? Math.sin(u * TAU) * 0.04 * L : 0;
  const body = grp(root, 0, o.base, 0, 0, 0, -(o.lean ?? 0.06) + (moving ? Math.sin(u * TAU * 2) * 0.015 : 0));
  // 옷자락 윗단: 어깨 → 잘록한 허리 → 아랫단으로 퍼짐
  const wa = o.waist ?? 0.78;
  put(body, shell({ prof: [[rs * 0.42, L + 0.03 * L], [rs * 0.96, L - 0.05 * L], [rs, L - 0.14 * L], [rs * (wa + 0.02), L * 0.6], [rs * wa, L * 0.4], [(rs * wa + rh) / 2, L * 0.2], [rh, 0]], seg: o.seg ?? 20, sz, fold: 0.12, folds: 7, jag: L * 0.09, jags: (o.nStrips ?? 5) * 2, trail: tr * L * 0.6, sway, seed }), o.cloth);
  // 해진 갈래
  for (const s of strips({ n: o.nStrips ?? 5, y: 0.06 * L, r: rh * 0.99, sz, len: o.stripLen ?? L * 0.55, backLong: o.backLong ?? 0.5, pinch: o.pinch ?? 0.68, trail: 0.35 + tr, ph: o.ph, seed, cover: o.cover ?? 0.74, twist: o.twist, maxDrop: o.maxDrop }))
    put(body, s, o.cloth);
  // 속불: 갈래 사이로 비치는 넋빛 꼬리
  put(body, coreWisp(L * 0.15, rh * 0.62, Math.min((o.stripLen ?? L * 0.55) * 1.05, o.maxDrop ?? Infinity) + L * 0.15, (0.4 + tr) * L * 0.5, 10), o.core, 0, 0, 0, false);
  if (o.veils) veilLayers(body, { ...o.veils, sz, trail: tr * L * 0.5, sway, seed: seed + 3 });
  // 어깨 망토: 톱니 아랫단
  const ml = (o.mantleLen ?? 0.34) * L;
  put(body, shell({ prof: [[rs * 0.36, L + 0.1 * L], [rs * 1.1, L - 0.04 * L], [rs * 1.22, L - ml * 0.6], [rs * 1.18, L - ml]], seg: 16, sz, jag: ml * 0.45, jags: o.jags ?? 6, fold: 0.06, folds: 5, trail: tr * 0.2 * L, seed: seed + 1 }), o.mantle);
  // 두건
  const head = grp(body, rs * 0.12, L + o.hoodR * 0.95, 0, 0, 0, o.headTilt ?? 0);
  head.add(hood({ r: o.hoodR, cloth: o.mantle, dark: o.dark, eye: o.eye, mouth: o.mouth, peak: o.peak ?? 1.1 }));
  const shoulder = (side: -1 | 1) => V(0, L - 0.08 * L, side * rs * sz * 0.95);
  return { root, body, head, shoulder };
}

/* ───────────── 겹 너울 ───────────── */
export interface VeilOpts {
  /** 겹마다 재질 (위 겹 → 아래 겹, 아래로 갈수록 더 비치게) */
  mats: THREE.Material[];
  /** 겹 아랫단을 따라 빛나는 가는 테 */
  hem?: THREE.Material;
  /** 너울이 시작하는 높이·반지름, 첫 겹 아랫단 높이·반지름, 겹마다 더 내려가는 길이·퍼짐 */
  y0: number; r0: number; y1: number; r1: number; step: number; spread: number;
  jags?: number; jag?: number; seg?: number;
  sz?: number; trail?: number; sway?: number; seed?: number;
}
/** 여러 겹 반투명 너울: 허리에서 흘러내려 겹마다 더 길고 넓게, 아랫단은 해지고 가는 빛 테가 따라간다 */
export function veilLayers(p: THREE.Object3D, o: VeilOpts): void {
  const seg = o.seg ?? 32, jags = o.jags ?? 9, jag = o.jag ?? (o.y0 - o.y1) * 0.22;
  o.mats.forEach((m, i) => {
    const yb = o.y1 - i * o.step, rb = o.r1 + i * o.spread, seed = (o.seed ?? 0) + i * 1.7;
    const mid = (o.y0 + yb) / 2;
    const hh = 0.04 * (o.y0 - o.y1);
    const geo = shell({ seg, sz: o.sz, trail: (o.trail ?? 0) * (1 + i * 0.4), sway: (o.sway ?? 0) * (1 + i * 0.5), jags, seed, fold: 0.14, folds: jags,
      prof: [[o.r0, o.y0], [(o.r0 + rb) * 0.5, mid], [rb * 0.99, yb + hh], [rb, yb]], jag: jag * (1 + i * 0.3), jagFrom: 2 });
    put(p, geo, m, 0, 0, 0, false);
    if (o.hem) {
      // 마지막 두 줄(아랫단 띠)만 떼어 살짝 바깥에 빛 테로
      const pos = geo.attributes.position as THREE.BufferAttribute, S = seg, n = pos.count / S;
      const rows: THREE.Vector3[][] = [];
      for (const j of [n - 2, n - 1]) { const row: THREE.Vector3[] = []; for (let k = 0; k < S; k++) { const v = V(pos.getX(j * S + k), pos.getY(j * S + k), pos.getZ(j * S + k)); row.push(V(v.x * 1.012, v.y, v.z * 1.012)); } rows.push(row); }
      put(p, gridGeo(rows, true), o.hem, 0, 0, 0, false);
    }
  });
}
