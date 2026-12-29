/**
 * 미션별 3D 지형 (2.3.0).
 * 맵 자료(크기·지형 장애물·지점)에서 높이 격자를 만든다.
 *  - 유닛이 다니는 땅은 거의 평평하게(±1m 안팎) → 유닛 높이 계산이 단순하고 조준이 정확하다
 *  - 지형 장애물(blockers)은 바위 언덕으로 솟는다 (유닛은 원래 그 안에 들어가지 않는다)
 *  - 맵 바깥은 산으로 둘러 빈 하늘이 보이지 않게 한다
 * 바닥 표시(선택 고리·조준 원·장판 등)는 화면 크기 캔버스를 지형 위에 덧칠한다(decal).
 */
import * as THREE from 'three';
import { SCAR_COLOR, SCAR_NORMAL } from './scars';
import { fbm } from '../mockup/terrain';
import { gatePoly, solidOf } from '../engine/fieldWorks';
import type { MissionDef, Vec2 } from '../engine/types';
import { clipGeometry } from './field/clip';
import { CLOUD_GLSL, fieldTime } from './field/shared';
import { type GroundPaint, SHY_LIFT, outland, paintGround, shyHill } from './field/outland';

/** 월드 1px = 0.1m */
export const S = 0.1;
/** 맵 바깥 여백(m) */
export const MARGIN = 70;
export const CELL = 2; // 격자 간격(m)
/** 길 폭의 절반(m) 언저리를 0.5 로, 앞뒤 6m 를 곧게 잇는다. 격자(2m)보다 넓게 변해야 비스듬한 길이 계단처럼 꺾이지 않는다 */
const ROAD_MID = 2, ROAD_SPAN = 12;
export const roadFar = (d: number): number => Math.max(0, Math.min(1, 0.5 - (d - ROAD_MID) / ROAD_SPAN));

const smooth = (a: number, b: number, t: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

/** 점과 다각형 사이의 부호 있는 거리 (안쪽이 음수) */
function polyDist(px: number, py: number, poly: Vec2[]): number {
  let inside = false;
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j], b = poly[i];
    if ((b.y > py) !== (a.y > py) && px < ((a.x - b.x) * (py - b.y)) / (a.y - b.y) + b.x) inside = !inside;
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t)));
  }
  return inside ? -best : best;
}

/** 5.48 갈라진 유리판: xy 판마다 다른 난수, z 가장 가까운 틈까지의 거리 */
const PLATE_GLSL = `
vec2 plateRnd(vec2 c) { return fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453); }
vec3 glassPlate(vec2 p) {
  vec2 n = floor(p), f = p - n, mg = vec2(0.0), mr = vec2(0.0); float best = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), r = g + plateRnd(n + g) - f; float d = dot(r, r); if (d < best) { best = d; mg = g; mr = r; } }
  float e = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = mg + vec2(float(i), float(j)), r = g + plateRnd(n + g) - f, q = r - mr; if (dot(q, q) > 0.0001) e = min(e, dot(0.5 * (mr + r), normalize(q))); }
  return vec3(plateRnd(n + mg + 7.0), e);
}
`;

export class Heightfield {
  readonly w: number; readonly d: number; // 맵 크기(m)
  readonly nx: number; readonly nz: number;
  readonly x0 = -MARGIN; readonly z0 = -MARGIN;
  readonly h: Float32Array;
  /** 장애물 안쪽 정도(0~1) — 바위 재질용 */
  readonly rock: Float32Array;
  /** 그을림(적 출현지·핵심 주변) */
  readonly burn: Float32Array;
  /** 5.42 오가며 다져진 길 (0~1). 꾸민 지형에서만 채운다 */
  readonly trail: Float32Array;
  /** 5.196.3 길 한가운데서 떨어진 거리를 완만하게 적은 것 (1 길 위 ~ 0 멀리). 화면 점마다 길 가장자리를 정할 때 쓴다 */
  readonly trailFar: Float32Array;
  /** 5.44 골짜기로 꺼진 깊이(m). 골짜기가 없는 작전은 null */
  readonly pit: Float32Array | null;

  /** 5.45 맵 바깥·골짜기 밑이 허공인 지형 */
  readonly airy: boolean;
  /** 외전 아레나의 허공: 다리가 골짜기 위에 놓이므로, 높이를 물으면 늘 메운 높이를 알려 준다 */
  readonly over: boolean;
  /** 5.46 언덕·산 대신 집이 들어서는 평평한 도시 */
  readonly city: boolean;
  /** 5.47 회랑 깊은 곳: 언덕 대신 비석과 벽이 서는 평평한 회당. 홈은 문(gx, gz)으로 모인다 */
  readonly hall: boolean;
  /** 5.48 검은 유리 벌판: 언덕 대신 유리 기둥 다발이 서는 평평한 땅 */
  readonly plain: boolean;
  readonly gx: number; readonly gz: number;
  /** 외전 아레나의 허공 다리: 땅이 끝나는 줄(0보다 크면 허공)과, 꺼지지 않은 땅의 높이. 다른 지형은 null */
  readonly brim: Float32Array | null; readonly crust: Float32Array | null;

  /** rich: 5.42 꾸민 지형 — 언덕이 절벽처럼 가파르고 위가 평평하며, 거점 사이에 길이 난다 */
  constructor(mission: MissionDef, readonly rich = false) {
    const m = mission.map;
    const seed = m.terrain.contourSeed % 97;
    this.over = m.terrain.biome === 'skyway'; this.airy = m.terrain.biome === 'corridor' || this.over; this.city = m.terrain.biome === 'suncity' || m.terrain.biome === 'plaza'; this.hall = m.terrain.biome === 'deepgate'; this.plain = m.terrain.biome === 'glassplain';
    const door = m.points.find((p) => p.prop === 'gate'); this.gx = door ? door.pos.x * S : m.width * S + 24; this.gz = door ? door.pos.y * S - 3 : (m.height * S) / 2;
    const level = this.city || this.hall || this.plain;
    this.w = m.width * S; this.d = m.height * S;
    this.nx = Math.ceil((this.w + MARGIN * 2) / CELL) + 1;
    this.nz = Math.ceil((this.d + MARGIN * 2) / CELL) + 1;
    const n = this.nx * this.nz;
    this.h = new Float32Array(n); this.rock = new Float32Array(n); this.burn = new Float32Array(n); this.trail = new Float32Array(n); this.trailFar = new Float32Array(n);
    const pits = pitPolys(mission).map((p) => p.map((v) => ({ x: v.x * S, y: v.y * S })));
    this.pit = pits.length ? new Float32Array(n) : null; this.brim = this.over ? new Float32Array(n) : null; this.crust = this.over ? new Float32Array(n) : null;
    const polys = solidOf(mission).map((p) => p.map((v) => ({ x: v.x * S, y: v.y * S })));
    const lifts = solidOf(mission).map((p) => (shyHill(m.terrain, p) ? SHY_LIFT : 1)); // 풀숲을 가리는 언덕은 낮게
    const flat = m.points.map((p) => ({ x: p.pos.x * S, z: p.pos.y * S, r: p.radius * S + (p.kind === 'playerBase' ? 10 : 5) }));
    // 5.44 다리 양 끝은 둑 높이가 같아야 한다
    for (const g of m.terrain.gates ?? []) if (g.kind === 'bridge') flat.push({ x: (g.a.x + g.b.x) / 2 * S, z: (g.a.y + g.b.y) / 2 * S, r: Math.hypot(g.b.x - g.a.x, g.b.y - g.a.y, g.width) / 2 * S + 2 });
    const burns = m.points.filter((p) => p.kind === 'spawn' || p.kind === 'core').map((p) => ({ x: p.pos.x * S, z: p.pos.y * S, r: p.radius * S + 14 }));
    // 자원지·기지 둘레의 다져진 마당 (방어선·경유점은 표시일 뿐이라 뺀다)
    const yards = m.points.filter((p) => p.kind !== 'waypoint' && p.kind !== 'defenseLine').map((p) => ({ x: p.pos.x * S, z: p.pos.y * S, r: p.radius * S * (p.kind === 'playerBase' ? 1.05 : 0.62) }));
    const roads = rich ? trailSegs(mission, [...polys, ...(m.terrain.chasms ?? []).map((p) => p.map((v) => ({ x: v.x * S, y: v.y * S })))]) : [];
    for (let iz = 0; iz < this.nz; iz++) for (let ix = 0; ix < this.nx; ix++) {
      const x = this.x0 + ix * CELL, z = this.z0 + iz * CELL;
      let h = (fbm(x * 0.012 + seed, z * 0.012 - seed * 0.7) - 0.5) * (level ? 1.4 : 3.2);
      h += (fbm(x * 0.05, z * 0.05, 3) - 0.5) * 1.1;
      // 지형 장애물 → 바위 언덕
      let rk = 0;
      if (!level) for (const [pi, poly] of polys.entries()) {
        const dd = polyDist(x, z, poly);
        if (dd > 14) continue;
        if (rich) {
          const e = dd + (fbm(x * 0.09 + 5, z * 0.09, 3) - 0.5) * 3;
          const lift = smooth(-0.8, -4.6, e) * (5 + fbm(x * 0.02 - seed, z * 0.02 + seed, 2) * 3.4) + smooth(-5, -11, e) * 1.1;
          h += lift * lifts[pi];
          rk = Math.max(rk, smooth(3, 0, e) * smooth(-6.2, -4.6, e)); // 위쪽 평평한 곳은 다시 풀밭
          continue;
        }
        const k = smooth(4, -7, dd + (fbm(x * 0.08 + 5, z * 0.08, 3) - 0.5) * 6);
        const top = 7 + fbm(x * 0.03 - seed, z * 0.03 + seed, 4) * 12;
        h = Math.max(h, h + k * top);
        rk = Math.max(rk, smooth(5, -2, dd));
      }
      // 맵 바깥 → 산
      const out = Math.max(-x, x - this.w, -z, z - this.d);
      let lost = 0, brim = -99; // 허공으로 꺼진 깊이, 땅이 끝나는 줄까지
      if (this.airy) {
        const far = out + (fbm(x * 0.07, z * 0.07, 3) - 0.5) * 7, k = smooth(1, 6, far); brim = far - 1.9;
        if (k > 0) { lost = k * 34; h -= lost; rk = Math.max(rk, smooth(0, 0.3, k)); }
      } else if (!level && out > -12) {
        const k = smooth(-12, 40, out + (fbm(x * 0.04, z * 0.04, 3) - 0.5) * 18);
        h += k * (14 + fbm(x * 0.02 + 9, z * 0.02, 4) * 26);
        rk = Math.max(rk, smooth(0.2, 0.6, k));
      }
      if (rich) h = outland(m.terrain.biome, x, z, this.w, out, h); // 외전 아레나의 붉은 협곡: 바깥을 층진 절벽으로
      // 지점 터는 평평하게
      for (const p of flat) {
        const k = smooth(p.r + 10, p.r, Math.hypot(x - p.x, z - p.z));
        if (k > 0) h = h * (1 - k) + 0.2 * k;
      }
      let b = 0;
      for (const p of burns) b = Math.max(b, smooth(p.r * 1.6, p.r * 0.5, Math.hypot(x - p.x, z - p.z) + (fbm(x * 0.05, z * 0.05, 3) - 0.5) * 12));
      const i = iz * this.nx + ix;
      if (roads.length && rk < 0.5) {
        let best = 99;
        const wx = x + (fbm(x * 0.05 + 2, z * 0.05, 3) - 0.5) * 13, wz = z + (fbm(x * 0.05, z * 0.05 + 8, 3) - 0.5) * 13;
        for (const [ax, az, bx, bz] of roads) {
          const L = (bx - ax) ** 2 + (bz - az) ** 2 || 1, t = Math.max(0, Math.min(1, ((wx - ax) * (bx - ax) + (wz - az) * (bz - az)) / L));
          best = Math.min(best, Math.hypot(wx - ax - (bx - ax) * t, wz - az - (bz - az) * t));
        }
        for (const p of yards) best = Math.min(best, Math.hypot(x - p.x, z - p.z) - p.r + (fbm(x * 0.12, z * 0.12, 2) - 0.5) * 5);
        const k = smooth(3.6, 0.4, best + (fbm(x * 0.21, z * 0.21 + 3, 2) - 0.5) * 3.2);
        this.trail[i] = k; h -= k * 0.12;
        this.trailFar[i] = roadFar(best + Math.max(0, rk - 0.2) * 14);
      }
      if (this.pit) {
        let dd = 99;
        for (const poly of pits) dd = Math.min(dd, polyDist(x, z, poly));
        const k = dd > 4 ? 0 : smooth(0.9, -1.9, dd + (fbm(x * 0.13, z * 0.13 + 7, 2) - 0.5) * 1.2);
        brim = Math.max(brim, -0.3 - dd + (fbm(x * 0.19, z * 0.19 + 3, 2) - 0.5) * 0.7);
        if (k > 0) { const deep = k * (this.airy ? 34 : 9 + fbm(x * 0.07, z * 0.07, 2) * 2); this.pit[i] = deep; h -= deep; lost += deep; rk = Math.max(rk, k); if (!this.over) b = Math.max(b, k * 0.55); this.trail[i] *= 1 - k; this.trailFar[i] *= 1 - k; }
      }
      if (this.brim) { this.brim[i] = brim; this.crust![i] = h + lost; }
      this.h[i] = h; this.rock[i] = rk; this.burn[i] = b;
    }
  }

  /** 높이(m), 쌍선형 보간 */
  at(x: number, z: number): number { return this.lerp(this.h, x, z) + (this.over ? this.pitAt(x, z) : 0); }
  trailAt(x: number, z: number): number { return this.lerp(this.trail, x, z); }
  rockAt(x: number, z: number): number { return this.lerp(this.rock, x, z); }
  pitAt(x: number, z: number): number { return this.pit ? this.lerp(this.pit, x, z) : 0; }
  /** 골짜기를 메운 높이: 다리 위 병력·날아가는 병력·화면 누르기가 쓴다 */
  surfaceAt(x: number, z: number): number { return this.lerp(this.h, x, z) + this.pitAt(x, z); }

  private lerp(f: Float32Array, x: number, z: number): number {
    const fx = Math.max(0, Math.min(this.nx - 1.001, (x - this.x0) / CELL));
    const fz = Math.max(0, Math.min(this.nz - 1.001, (z - this.z0) / CELL));
    const ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz;
    const i = iz * this.nx + ix;
    const a = f[i], b = f[i + 1], c = f[i + this.nx], d = f[i + this.nx + 1];
    return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
  }
}

/** 꺼진 땅: 골짜기 + 다리 밑 (두 골짜기 사이가 솟지 않게 다리 밑은 옆으로 넉넉히 넓힌다) */
export function pitPolys(m: MissionDef): Vec2[][] {
  const t = m.map.terrain;
  if (!t.chasms?.length) return [];
  return [...t.chasms, ...(t.gates ?? []).flatMap((g) => (g.kind === 'bridge' ? [gatePoly({ ...g, width: g.width + 90 })] : []))];
}

/** 기지에서 출발해 가까운 거점끼리 잇는 길 (절벽을 지나는 길은 되도록 피한다) */
function trailSegs(mission: MissionDef, polys: Vec2[][]): Array<[number, number, number, number]> {
  const pts = mission.map.points.filter((p) => p.kind !== 'waypoint').map((p) => ({ x: p.pos.x * S, y: p.pos.y * S, base: p.kind === 'playerBase' }));
  const cost = (a: Vec2, b: Vec2) => {
    let hit = 0;
    for (let i = 1; i < 12; i++) { const x = a.x + ((b.x - a.x) * i) / 12, y = a.y + ((b.y - a.y) * i) / 12; if (polys.some((p) => polyDist(x, y, p) < 2)) hit++; }
    return Math.hypot(a.x - b.x, a.y - b.y) * (1 + hit * 0.6);
  };
  const from = pts.findIndex((p) => p.base), done = [pts[Math.max(0, from)]], rest = pts.filter((p) => p !== done[0]);
  const out: Array<[number, number, number, number]> = [];
  while (rest.length) {
    let bi = 0, bj = 0, best = Infinity;
    rest.forEach((p, i) => done.forEach((q, j) => { const c = cost(p, q); if (c < best) { best = c; bi = i; bj = j; } }));
    const [p] = rest.splice(bi, 1); out.push([done[bj].x, done[bj].y, p.x, p.y]); done.push(p);
  }
  return out;
}

/**
 * 땅 재질: 색 4장 + 요철 2장(흙·바위). 2.9.2 이전엔 거칠기 4장·요철 4장까지 12장을 썼는데,
 * 바닥 표시·하늘빛·그림자를 더하면 16장 → 태블릿 그래픽 장치 한도(16)에 걸려 땅이 안 그려졌다.
 */
export interface TerrainTextures { diff: THREE.Texture[]; nor: THREE.Texture[]; mean: number[]; /** 5.170 바탕 땅 사진의 평균 색 (선형) */ soil: [number, number, number] }

/** 기본 재질 넷: 흙·바위·모래·그을음 (앞의 둘만 요철 지도를 쓴다) */
export const DEFAULT_GROUND: readonly [string, string, string, string] = ['dry_ground_rocks', 'aerial_rocks_02', 'gravelly_sand', 'burned_ground_01'];

export async function loadTerrainTextures(base: string, repeatW: number, repeatD: number, names: readonly string[] = DEFAULT_GROUND, half = false): Promise<TerrainTextures> {
  const loader = new THREE.TextureLoader();
  const ld = (f: string, srgb: boolean) => loader.loadAsync(`${base}tex/${half ? 'half/' : ''}${f}`).then((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatW, repeatD);
    t.anisotropy = 2; // 5.76 바닥은 한 점에 열 번 넘게 사진을 읽는다. 내려다보는 각도에서는 2배로도 충분히 또렷하다
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
  const [diff, nor] = await Promise.all([
    Promise.all(names.map((n) => ld(`${n}_diff.jpg`, true))),
    Promise.all(names.slice(0, 2).map((n) => ld(`${n}_nor.jpg`, false))),
  ]);
  return { diff, nor, mean: diff.map((t) => meanLum(t.image as CanvasImageSource)), soil: meanRgb(diff[0].image as CanvasImageSource) };
}

/** 사진 전체의 평균 밝기 (선형). 지형마다 다른 사진 밝기를 고르는 데 쓴다 */
function meanLum(img: CanvasImageSource): number {
  const [r, g, b] = meanRgb(img);
  return Math.max(0.005, r * 0.3 + g * 0.55 + b * 0.15);
}

function meanRgb(img: CanvasImageSource): [number, number, number] {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d', { willReadFrequently: true })!; g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, 32, 32);
    const d = g.getImageData(0, 0, 32, 32).data, lin = (v: number) => ((v / 255 + 0.055) / 1.055) ** 2.4;
    const s: [number, number, number] = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += lin(d[i + k]) / 1024;
    return s;
  } catch { return [0.15, 0.15, 0.15]; }
}

/** decalLinear=1: 후처리(OutputPass)가 톤 매핑하므로 화면 색을 선형 값으로 바꿔 넣는다 */
export interface DecalUniforms { decalTex: { value: THREE.Texture | null }; decalRect: { value: THREE.Vector4 }; decalOn: { value: number }; decalLinear: { value: number }; /** 5.97 1: 바닥 표시를 눈에 보이는 밝기로 섞는다 */ decalSoft?: { value: number };
  /** 5.81 전투 흔적 지도 (절전 화질에는 없다): 없으면 셰이더에서 그 부분을 통째로 뺀다 */
  scarTex?: { value: THREE.Texture }; scarRect?: { value: THREE.Vector4 }; scarStep?: { value: THREE.Vector2 } }

/** 외전 아레나의 바닥. wide: 넓은 얼룩의 밝기 폭, warm·cool: 얼룩의 두 빛깔, rock: 바위 사진을 바닥 사진과 같은 밝기로 끌어올리고 곱하는 빛깔 (어두운 바위 사진은 언덕 위에서 구멍처럼 검게 보인다), slab: 되풀이되는 잔무늬 위에 이어지는 큰 판석 (size m, tone 판마다의 밝기 차, bond 벽돌처럼 엇갈림, stud 귀퉁이에 박은 장식의 색) */
export interface GroundLook { wide: number; warm: [number, number, number]; cool: [number, number, number]; rock?: [number, number, number]; slab?: { size: [number, number]; tone: number; bond?: boolean; stud?: [number, number, number] } }

/** 지형 메쉬. 재질 넷을 섞고, 그 위에 바닥 표시 캔버스를 덧칠한다 */
export interface TerrainLook {
  sand: number; rock: number; burn: number; tint: [number, number, number];
  /** 외전 아레나의 땅 빛깔 (outland.ts). 본편 지형에는 없다 */
  paint?: GroundPaint;
  /** 네 번째 재질의 어두운 틈에서 나오는 빛 (화산 지대의 용암) */
  glow?: [number, number, number];
  /** 5.43 꾸민 지형의 길 색·재질, 얼룩 고르기 */
  dress?: { trail?: { tint: [number, number, number]; slot?: 2 | 3 }; detile?: boolean; soft?: number };
  /** 외전 아레나의 바닥 */ ground?: GroundLook;
}

export function buildTerrainMesh(hf: Heightfield, tex: TerrainTextures, decal: DecalUniforms, look: TerrainLook = { sand: 0, rock: 0, burn: 0, tint: [1, 1, 1] }, groundSat = 1, bump = 1, rockRe = 0): THREE.Mesh {
  const scars = !!decal.scarTex;
  const W = (hf.nx - 1) * CELL, D = (hf.nz - 1) * CELL;
  const geo = new THREE.PlaneGeometry(W, D, hf.nx - 1, hf.nz - 1);
  geo.rotateX(-Math.PI / 2);
  geo.translate(hf.x0 + W / 2, 0, hf.z0 + D / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const n = pos.count;
  // PlaneGeometry 정점 순서: 위(-z)에서 아래로 줄, 줄마다 왼쪽에서 오른쪽 → 격자와 같다
  for (let i = 0; i < n; i++) pos.setY(i, hf.crust ? hf.crust[i] : hf.h[i]);
  if (hf.airy && !hf.brim) { // 허공: 꺼진 칸은 그리지 않아 아래의 별이 보인다
    const ix = geo.index!, keep: number[] = [];
    for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (Math.max(hf.h[a], hf.h[b], hf.h[c]) > -2.2) keep.push(a, b, c); }
    geo.setIndex(keep);
  }
  geo.computeVertexNormals();
  const nor = geo.attributes.normal as THREE.BufferAttribute;
  /** 본편의 꾸민 지형: 길의 가장자리를 격자점이 아니라 화면 점마다 정한다 (외전 아레나의 바닥은 그대로) */
  const fineRoad = hf.rich && !look.ground;
  const splat = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i);
    const slope = 1 - nor.getY(i);
    const nz = fbm(x * 0.04 + 11, z * 0.04 - 5, 4);
    let rock = Math.min(1, smooth(0.06 - look.rock * 0.2, 0.22, slope + (nz - 0.5) * 0.12) + hf.rock[i] * 0.7 + smooth(5, 9, y) * 0.5);
    let sand = smooth(0.55 - look.sand, 0.78 - look.sand * 0.6, fbm(x * 0.02 - 40, z * 0.02 + 9, 3)) * 0.9;
    rock = Math.min(1, rock); sand = Math.min(1, sand) * (1 - rock);
    const dirt = Math.max(0, 1 - rock - sand) + 0.05;
    const tr = look.ground?.slab || fineRoad ? 0 : hf.trail[i] * (0.8 + 0.35 * nz); // 길: 넷째 재질(자갈길)이 풀·흙을 밀어낸다
    const slot2 = look.dress?.trail?.slot === 2;
    const burn = (slot2 ? 0 : tr * 1.5) + hf.burn[i] * 1.5 + look.burn * smooth(0.45, 0.7, fbm(x * 0.03 + 21, z * 0.03 - 13, 3)) * (1 - rock);
    splat.set([dirt * (1 - tr * 0.8), rock, slot2 ? sand * (1 - tr) + tr * 1.5 : sand * (1 - tr * 0.8), burn], i * 4);
  }
  geo.setAttribute('splat', new THREE.BufferAttribute(splat, 4));
  geo.setAttribute('trailA', new THREE.BufferAttribute(fineRoad ? hf.trailFar : hf.trail, 1));
  if (hf.brim) clipGeometry(geo, hf.brim); // 허공 다리: 땅 끝을 매끈하게 자른다. 벽과 가장자리 돌은 skyEdge.ts 가 같은 줄을 따라 세운다

  const own = look.ground, slab = own?.slab, v3 = (c: readonly number[]) => `vec3(${c.map((v) => v.toFixed(3)).join(', ')})`, grooved = (hf.airy || hf.city || hf.hall) && !own;
  if (own) { // 아주 넓은 얼룩(밝기·빛깔): 격자점마다 미리 재 둔다
    const wide = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = pos.getX(i), z = pos.getZ(i); wide[i * 2] = smooth(0.3, 0.7, fbm(x * 0.021 + 61, z * 0.027 - 17, 4)) * 2 - 1; wide[i * 2 + 1] = smooth(0.32, 0.68, fbm(x * 0.012 - 33, z * 0.016 + 48, 3)); }
    geo.setAttribute('wideA', new THREE.BufferAttribute(wide, 2));
  }

  /** 땅이 스스로 빛나는 지형인가 (용암·불씨). 아니면 그 계산을 통째로 뺀다 */
  const glow = !!look.glow && look.glow.some((v) => v > 0);
  const rich = hf.rich, detile = rich && !!look.dress?.detile;
  /** 사진을 뭉뚱그려 읽는 단계. 반으로 줄인 사진은 한 단계 앞이 같은 그림이다 */
  const half = (tex.diff[0].image as { width?: number } | undefined)?.width === 512, coarse = half ? '5.5' : '6.5';
  const mat = new THREE.MeshStandardMaterial({
    map: tex.diff[0], normalMap: tex.nor[0],
    normalScale: new THREE.Vector2(1.1 * bump, 1.1 * bump), roughness: 1, metalness: 0,
  });
  mat.onBeforeCompile = (sh) => {
    tex.diff.forEach((t, i) => { sh.uniforms['tD' + i] = { value: t }; });
    tex.nor.forEach((t, i) => { sh.uniforms['tN' + i] = { value: t }; });
    Object.assign(sh.uniforms, decal);
    sh.uniforms.groundTint = { value: new THREE.Vector3(...look.tint) };
    sh.uniforms.groundSat = { value: groundSat };
    sh.uniforms.rockRe = { value: rockRe };
    sh.uniforms.burnGlow = { value: new THREE.Vector3(...(look.glow ?? [0, 0, 0])) };
    sh.uniforms.fieldTime = fieldTime;
    sh.uniforms.texMean = { value: new THREE.Vector4(...tex.mean) };
    sh.uniforms.trailTint = { value: new THREE.Vector3(...((!look.ground?.slab && look.dress?.trail?.tint) || [1, 1, 1])) };
    // 5.196.3 반복 무늬 깨기를 사진 밝기로 켜면 바위 사진이 어두운 지형(화산·얼음·결정·그늘·잿빛)에서는 끝내 켜지지 않는다.
    // 흙바닥은 자리(약 28m 물결)로 정한다. 판석을 깐 바닥은 줄눈이 어긋나므로 그대로 둔다
    const natural = fineRoad && !grooved && !hf.plain;
    // 5.85 큰 얼룩은 아주 완만해서 격자점(2m)마다 읽어도 같다. 점마다 읽던 사진 두 번을 없앤다
    const blot = (i: number, uv: string) => `textureLod(tD${i}, ${uv}, max(0.0, log2(${CELL.toFixed(1)} * length(vec2(textureSize(tD${i}, 0))) * 0.7071 * BLOT))).g`;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + (own ? 'attribute vec2 wideA; varying vec2 vWide;\n' : '') + 'attribute vec4 splat; attribute float trailA; varying float vTrail;\nvarying vec4 vSplat;\nvarying vec2 vWorldXZ; varying vec2 vBlot; uniform sampler2D tD0; uniform sampler2D tD1;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (own ? 'vWide = wideA; ' : '') + 'vSplat = splat; vTrail = trailA;\nvWorldXZ = position.xz;\n' + `vBlot = vec2(${blot(0, 'vWorldXZ * 0.0021').replace('BLOT', '0.0021')}, ${natural ? '0.5 + 0.25 * (sin(vWorldXZ.x * 0.21 + 1.9 * sin(vWorldXZ.y * 0.13)) + sin(vWorldXZ.y * 0.24 + 1.7 * sin(vWorldXZ.x * 0.11 + 2.0)))' : blot(1, 'vWorldXZ * 0.0037 + 0.3').replace('BLOT', '0.0037')});`);
    const decl = [0, 1, 2, 3].map((i) => `uniform sampler2D tD${i};`).join('\n') + '\nuniform sampler2D tN0; uniform sampler2D tN1;';
    const roadGlsl = fineRoad ? `
      // 길 한가운데까지의 거리로 가장자리를 정한다. 잔물결로 흙길답게 흐트러뜨린다
      float roadD = ${ROAD_MID.toFixed(1)} + (0.5 - vTrail) * ${ROAD_SPAN.toFixed(1)} + 0.5 * sin(vWorldXZ.x * 0.9 + 1.7 * sin(vWorldXZ.y * 0.53)) * sin(vWorldXZ.y * 1.1 + 1.3 * sin(vWorldXZ.x * 0.41));
      float road = 1.0 - smoothstep(2.0, 4.0, roadD);
      vec4 spl = vec4(vSplat.x * (1.0 - road * 0.8), vSplat.y, ${look.dress?.trail?.slot === 2 ? 'vSplat.z * (1.0 - road) + road * 1.5, vSplat.w' : 'vSplat.z * (1.0 - road * 0.8), vSplat.w + road * 1.5'});` : `
      float road = vTrail; vec4 spl = vSplat;`;
    const weights = roadGlsl + /* glsl */ `
      vec2 tuv = vMapUv;
      float macro = vBlot.x;
      // 색은 재질마다 한 번만 읽고, 높이는 색의 밝기로 어림한다 (돌 윗면이 밝다)
      // 반복 무늬 깨기: 흙·모래는 크기·위치가 다른 두 번째 읽기와 큰 얼룩(macro)으로 섞는다
      float tileMix = smoothstep(0.35, 0.65, vBlot.y);
      vec2 tuv2 = vec2(tuv.y, -tuv.x) * 0.43 + 0.17;
      ${own && !slab ? `// 외전 아레나: 사진 한 장(9m)의 가장자리가 줄로 보이지 않게, 그 언저리는 두 번째 읽기로 넘긴다
      vec2 tf = fract(tuv); tileMix = max(tileMix, 1.0 - smoothstep(0.01, 0.16, min(min(tf.x, 1.0 - tf.x), min(tf.y, 1.0 - tf.y)) + (vBlot.y - 0.5) * 0.1));` : ''}
      const vec3 LUM = vec3(0.3, 0.55, 0.15);
      // 5.85 이 점에서 섞는 비율이 0 이 될 재질은 읽지 않는다. 높이(0~1)를 어떻게 읽어도 못 이기는 차이가 0.45 + 0.28 이다.
      // 비율은 경계에서 0 으로 이어지므로, 읽고 안 읽고가 갈리는 자리에 이음매가 생기지 않는다
      float cut = max(max(spl.x, spl.y), max(spl.z, spl.w)) - 0.73;
      vec3 c0 = vec3(0.0), c1 = vec3(0.0), c2 = vec3(0.0), c3 = vec3(0.0), cb = vec3(0.0);
      if (${glow && rich ? 'true' : 'spl.x > cut'}) {
        if (tileMix < 0.998) c0 = texture2D(tD0, tuv).rgb;
        if (tileMix > 0.002) { cb = texture2D(tD0, tuv2).rgb; ${natural && detile ? `cb *= texMean.x / max(0.01, dot(textureLod(tD0, tuv2, ${coarse}).rgb, LUM));` : ''} }
        c0 = mix(c0, cb, tileMix);
        ${detile ? `// 사진 한 장 안의 큰 얼룩을 눌러, 되풀이될 때 바둑판으로 보이지 않게 한다
        if (tileMix < 0.998) c0 *= mix(1.0, texMean.x / max(0.01, dot(textureLod(tD0, tuv, ${coarse}).rgb, LUM)), (1.0 - tileMix));` : ''}
      }
      if (spl.y > cut) c1 = texture2D(tD1, tuv).rgb;
      if (spl.z > cut) {
        if (tileMix > 0.002) c2 = texture2D(tD2, tuv).rgb;
        cb = vec3(0.0); if (tileMix < 0.998) cb = texture2D(tD2, tuv2).rgb;
        c2 = mix(c2, cb, 1.0 - tileMix);
      }
      if (${glow && rich ? 'true' : 'spl.w > cut'}) {
        c3 = texture2D(tD3, tuv).rgb * vec3(0.9, 0.86, 0.84);
        ${detile ? `c3 *= texMean.w / max(0.01, dot(textureLod(tD3, tuv, ${coarse}).rgb, LUM));` : ''}
      }
      ${rich && look.dress?.soft ? `c0 = mix(c0, c0 * texMean.x / max(0.01, dot(c0, LUM)), ${look.dress.soft.toFixed(2)}); c3 = mix(c3, c3 * texMean.w / max(0.01, dot(c3, LUM)), ${look.dress.soft.toFixed(2)});` : ''}
      vec4 hgt = clamp(vec4(dot(c0, LUM), dot(c1, LUM), dot(c2, LUM), dot(c3, LUM)) * 1.6 - 0.2, 0.0, 1.0);
      vec4 sw = spl + hgt * 0.45;
      float mx = max(max(sw.x, sw.y), max(sw.z, sw.w)) - 0.28;
      vec4 w = max(sw - mx, 0.0); w /= (w.x + w.y + w.z + w.w + 1e-4);
    `;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + (own ? 'varying vec2 vWide;\n' : '') + (scars ? 'uniform sampler2D scarTex; uniform vec4 scarRect; uniform vec2 scarStep;\n' : '') + 'varying vec4 vSplat; varying float vTrail; varying vec2 vBlot; uniform vec4 texMean; uniform vec3 trailTint;\nvarying vec2 vWorldXZ;\nuniform sampler2D decalTex; uniform vec4 decalRect; uniform float decalOn; uniform float decalLinear; uniform float decalSoft; uniform vec3 groundTint; uniform float groundSat; uniform float rockRe; uniform vec3 burnGlow;\n' + (rich ? CLOUD_GLSL : '') + (hf.plain ? PLATE_GLSL : '') + decl)
      .replace('#include <map_fragment>', weights + /* glsl */ `
      // 비탈 바위 질감을 사암색으로 다시 칠한다(개척 전선: 이끼 낀 회녹색 대신)
      c1 = mix(c1, vec3(dot(c1, vec3(0.3, 0.55, 0.15))) * vec3(1.45, 0.95, 0.66), rockRe);
      vec3 col = c0 * w.x + c1 * w.y${own?.rock ? ` * (texMean.x / texMean.y) * ${v3(own.rock)}` : ''} + c2 * w.z + c3 * w.w;
      col *= mix(0.8, 1.12, macro);
      col = mix(vec3(dot(col, vec3(0.3, 0.55, 0.15))), col, 0.62) * vec3(0.98, 0.97, 1.0);
      ${grooved ? `
      // 5.45 빛이 흐르던 홈: 바깥(동쪽)에서 시작해 문 쪽(서쪽)으로 모이는 곧은 홈. 안쪽은 그을렸고 가장자리에만 마른 빛이 남았다
      ${hf.hall ? `vec2 gp = vWorldXZ - vec2(${hf.gx.toFixed(1)}, ${hf.gz.toFixed(1)}); float gr = length(gp), gv = atan(gp.y, gp.x) * 5.411 + 0.5;
      float gd = abs(fract(gv) - 0.5) * max(gr, 24.0) / 5.411 + smoothstep(26.0, 17.0, gr) * 2.0, gx = gr * 0.62;` : `float gv = (vWorldXZ.y - ${(hf.d / 2).toFixed(1)}) / mix(0.42, 1.0, smoothstep(22.0, ${(hf.w * 0.62).toFixed(1)}, vWorldXZ.x)) / 23.0 + 0.5;
      float gd = abs(fract(gv) - 0.5) * 23.0, gx = vWorldXZ.x * 0.62;`}
      float groove = (1.0 - smoothstep(0.82, 0.96, gd)) * smoothstep(0.03, 0.12, abs(fract(gx * 0.12 + floor(gv) * 0.37) - 0.5)) * (1.0 - smoothstep(0.1, 0.4, spl.y));
      float grooveRim = smoothstep(0.82, 0.94, gd) * (1.0 - smoothstep(1.05, 1.25, gd)) * (1.0 - smoothstep(0.1, 0.4, spl.y));` : ''}
      ${rich ? `
      // 5.42 가까이서도 또렷하게: 잘게 되풀이한 무늬로 명암을 세우고, 오목한 곳을 눌러 준다. 구름 그늘도 여기서
      float fine = dot(texture2D(tD1, vWorldXZ * 0.43).rgb, LUM) / texMean.y - 1.0;
      float relief = dot(vec4(dot(c0, LUM), dot(c1, LUM), dot(c2, LUM), dot(c3, LUM)), w) / dot(texMean, w) - 1.0;
      col = mix(col, col * trailTint, smoothstep(0.15, 0.7, road)); // 다져진 길 색
      col *= clamp(1.0 + fine * 0.2 + relief * 0.25, 0.45, 1.7) * cloudShade(vWorldXZ);` : ''}
      ${grooved ? 'col *= mix(1.0, 0.3, groove); col = mix(col, col * 1.5, grooveRim * 0.7);' : ''}
      ${!own ? '' : `
      // 외전 아레나: 넓은 얼룩으로 사진의 되풀이를 감춘다
      col *= (1.0 + vWide.x * ${own.wide.toFixed(3)}) * mix(${v3(own.cool)}, ${v3(own.warm)}, vWide.y);`}
      ${!slab ? '' : `
      // 큰 판석: 끊기지 않고 이어지는 이음매. 판마다 밝기가 조금 다르다
      vec2 sp = vWorldXZ / vec2(${slab.size.map((v) => v.toFixed(2)).join(', ')}); ${slab.bond ? 'sp.x += 0.5 * mod(floor(sp.y), 2.0);' : ''}
      vec2 sc = floor(sp), sf = sp - sc, sm = min(sf, 1.0 - sf) * vec2(${slab.size.map((v) => v.toFixed(2)).join(', ')}); float spx = 0.5 * (fwidth(vWorldXZ.x) + fwidth(vWorldXZ.y)), sd = min(sm.x, sm.y), flatS = 1.0 - smoothstep(0.1, 0.4, spl.y);
      col *= 1.0 + (fract(sin(dot(sc, vec2(127.1, 311.7))) * 43758.5453) - 0.5) * ${slab.tone.toFixed(3)} * flatS;
      float seam = (1.0 - smoothstep(0.07, 0.12 + spx, sd)) * flatS; col *= mix(1.0, 0.62, seam); col *= 1.0 + 0.14 * smoothstep(0.5, 0.2, sd) * (1.0 - seam) * flatS;
      ${slab.stud ? `vec2 nd = floor(sp + 0.5); float star = step(0.68, fract(sin(dot(nd, vec2(269.5, 183.3))) * 43758.5453)) * flatS, sq = sqrt(sm.x) + sqrt(sm.y); // 몇몇 귀퉁이에만 네 갈래 별을 새겨 박았다
      col = mix(col, col * 0.5, (1.0 - smoothstep(1.32, 1.4 + spx, sq)) * star); col = mix(col, ${v3(slab.stud)} * 0.3, (1.0 - smoothstep(1.08, 1.16 + spx, sq)) * star);` : ''}`}
      ${hf.plain ? `
      // 5.48 녹아 굳은 유리: 큼직한 판으로 갈라졌고, 판마다 기울기와 매끄러움이 조금씩 다르다. 틈 몇 줄에만 불씨가 남았다
      vec3 plate = glassPlate(vWorldXZ * 0.105 + vec2(sin(vWorldXZ.y * 0.21), sin(vWorldXZ.x * 0.19)) * 0.16);
      float open = (1.0 - smoothstep(0.1, 0.5, spl.y)) * (1.0 - smoothstep(0.15, 0.7, road) * 0.7);
      float crack = (1.0 - smoothstep(0.012, 0.05, plate.z)) * open;
      col *= mix(1.0, 0.62 + plate.x * 0.7, open); col = mix(col, col * 0.15, crack); col += col * (1.0 - smoothstep(0.05, 0.1, plate.z)) * (1.0 - crack) * open * 0.7;` : ''}
      diffuseColor.rgb *= col * groundTint;
      diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114))), diffuseColor.rgb, groundSat);
      ${scars ? SCAR_COLOR : ''}
    `)
      .replace('#include <emissivemap_fragment>', /* glsl */ `
      #include <emissivemap_fragment>
      ${glow && !rich ? `// 용암 줄기: 넷째 재질 구역 안에서, 큰 무늬 밝기의 등고선을 따라 가는 가는 줄만 빛난다
      float lvN = texture2D(tD0, vWorldXZ * 0.0031 + 0.61).g + texture2D(tD0, vWorldXZ * 0.0009 - 0.2).g;
      float lvRidge = 1.0 - abs(fract(lvN * 3.0) - 0.5) * 2.0;` : ''}
      ${grooved ? 'totalEmissiveRadiance += vec3(1.0, 0.78, 0.42) * groove * smoothstep(0.5, 0.0, gd) * (0.10 + 0.14 * smoothstep(0.86, 1.0, sin(vWorldXZ.x * 0.09 + fieldTime * 0.7 + floor(gv) * 2.1)));' : ''}
      ${!glow ? '' : rich ? `
      // 5.43 갈라진 틈: 휘어진 두 물결이 만나는 가는 선. 길·바위에는 없고, 둘레 땅도 은은히 달아오른다
      ${hf.plain ? 'float ember = smoothstep(0.62, 0.95, sin(vWorldXZ.x * 0.047 + 1.0) * 0.5 + sin(vWorldXZ.y * 0.061 + vWorldXZ.x * 0.02) * 0.5 + 0.5); totalEmissiveRadiance += burnGlow * open * ember * ((1.0 - smoothstep(0.0, 0.035, plate.z)) * (1.1 + 0.3 * sin(fieldTime * 0.8 + plate.x * 40.0)) + (1.0 - smoothstep(0.0, 0.3, plate.z)) * 0.12);' : ''}
      vec2 lq = vWorldXZ * 0.055 + vec2(sin(vWorldXZ.y * 0.09), sin(vWorldXZ.x * 0.08 + 1.0)) * 0.7 + (hgt.xw - 0.3) * 0.35;
      float lc = abs(sin(lq.x + sin(lq.y * 1.3) * 1.2) * 0.62 + sin(lq.y * 0.9 - lq.x * 0.5) * 0.5);
      float lm = smoothstep(0.0, 0.5, sin(vWorldXZ.x * 0.031 + 2.0) + sin(vWorldXZ.y * 0.043 + vWorldXZ.x * 0.012) + 0.35) * (1.0 - smoothstep(0.02, 0.25, road)) * (1.0 - smoothstep(0.2, 0.6, spl.y));
      totalEmissiveRadiance += ${hf.plain ? '0.0 * ' : ''}burnGlow * lm * ((1.0 - smoothstep(0.012, 0.05, lc)) * (0.75 + 0.25 * sin(fieldTime * 0.8 + lq.x * 3.0)) + (1.0 - smoothstep(0.0, 0.3, lc)) * 0.055);` : `
      totalEmissiveRadiance += burnGlow * smoothstep(0.35, 0.8, w.w) * smoothstep(0.9, 0.98, lvRidge);`}
    `)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `
      float roughnessFactor = dot(vec4(${hf.plain ? '0.3, 0.3, 0.3, 0.5' : '0.95, 0.82, 0.97, 0.9'}), w);
    `)
      .replace('#include <normal_fragment_maps>', /* glsl */ `
      vec3 mapN = vec3(0.0);
      if (w.y < 0.998) mapN = texture2D(tN0, tuv).xyz * (w.x + w.z + w.w);
      if (w.y > 0.002) mapN += texture2D(tN1, tuv).xyz * w.y;
      mapN = mapN * 2.0 - 1.0;
      mapN.xy *= normalScale${rich && look.dress?.soft ? ` * ${(1 - look.dress.soft * 0.6).toFixed(2)}` : ''};
      ${hf.plain ? 'mapN.xy = mapN.xy * 0.45 + (vec2(plate.x, plate.y) - 0.5) * 0.3 * open;' : ''}
      normal = normalize( tbn * mapN );
      ${scars ? SCAR_NORMAL : ''}
    `)
      // 바닥 표시: 색보정·톤 매핑이 끝난 뒤(화면 색 그대로) 덧칠한다
      .replace('#include <dithering_fragment>', /* glsl */ `
      #include <dithering_fragment>
      if (decalOn > 0.5) {
        vec2 duv = (vWorldXZ - decalRect.xy) / decalRect.zw;
        if (duv.x > 0.0 && duv.x < 1.0 && duv.y > 0.0 && duv.y < 1.0) {
          vec4 dc = texture2D(decalTex, vec2(duv.x, 1.0 - duv.y));
          vec3 dcol = decalLinear > 0.5 ? pow(dc.rgb, vec3(2.2)) * 1.6 : dc.rgb;
          // 5.97 decalSoft=1: 눈에 보이는 밝기로 섞는다 (선형 값으로 섞으면 어두운 땅에서 옅은 채움이 색종이처럼 진해진다)
          gl_FragColor.rgb = decalSoft > 0.5 ? pow(mix(pow(max(gl_FragColor.rgb, vec3(0.0)), vec3(0.4545)), pow(dcol, vec3(0.4545)), dc.a), vec3(2.2)) : mix(gl_FragColor.rgb, dcol, dc.a);
        }
      }
    `);
  };
  mat.customProgramCacheKey = () => (half ? 'half' : '') + (glow ? 'glow' : '') + (own ? `own${JSON.stringify(own)}` : '') + (rich ? `groundRich${scars ? 'S' : ''}${detile ? 'D' : ''}${look.dress?.soft ?? ''}${hf.plain ? 'P' : ''}` : scars ? 'groundS' : 'ground');
  if (look.paint) { const P = look.paint, was = mat.onBeforeCompile, key = mat.customProgramCacheKey(); mat.onBeforeCompile = (sh, r) => { was.call(mat, sh, r); sh.fragmentShader = paintGround(sh.fragmentShader, P, hf.w, hf.d); }; mat.customProgramCacheKey = () => `${key} ${P.id}`; }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.renderOrder = 2; // 5.85 병력·소품을 먼저 그린다 → 그 뒤에 가려질 땅은 칠하지 않는다
  return mesh;
}
