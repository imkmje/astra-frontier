/**
 * 5.8.2 엑스마키나 궁극기 「제네시스」 입체 연출 (그림만: 피해·때·과녁은 엔진 그대로)
 *
 *  · 후광      : 떠오른 영웅 머리 위 하늘에 커다란 금빛 톱니 해바퀴(살·룬 글자)가 펼쳐져 내내 천천히 돈다.
 *                안쪽 룬 고리는 거꾸로 돌고, 빛기둥이 내릴 때마다 한 번씩 환해진다.
 *  · 예고      : 다음 차례에 맞을 적 발밑에 금빛 룬 원이 0.35초 동안 한 획씩 그려진다 (엔진이 적어 둔 run.aim).
 *  · 빛기둥    : 하늘에서 굵은 빛기둥이 내리꽂힌다 — 흰 심지 + 금빛 바깥 빛, 잠깐 머물다 사라진다.
 *                바닥 섬광 · 충격파 고리 두 겹 · 깃털 같은 빛 조각이 튀고, 화면이 살짝 흔들린다.
 *  · 마무리    : 영웅에게서 흰 금빛 반구가 크게 부풀고, 회복된 아군마다 빛 알갱이가 떠오른다.
 *
 * 성능: 모양은 공용 S() 와 이 파일의 몇 개만 쓰고, 빛기둥·예고·조각은 미리 만든 칸을 돌려 쓴다(새로 만들고 버리지 않는다).
 * 빛 조각은 InstancedMesh 하나(최대 PART_MAX 개)로 그린다. 장면을 닫을 때 battle3d.dispose 가 모두 버린다.
 */
import { drapeFlat } from './drape';
import * as THREE from 'three';
import type { BattleState, UnitState } from '../engine/types';
import { K, S, clamp01, easeOut, glowMat, type Ground } from './skillVfx';

type GenesisRun = Extract<NonNullable<BattleState['ultRuns']>[number], { kind: 'genesis' }>;

const GOLD = new THREE.Color(0xffd77a);
const GOLD_DEEP = new THREE.Color(0xe8a83a);
const WHITE = new THREE.Color(0xfff8e6);
const BLUE = new THREE.Color(0xcfe4ff);

/** 빛기둥이 떨어지기 시작하는 높이(m) */
const SKY = 44;
/** 예고 룬 원이 그려지는 시간(초) */
export const AIM_LEAD = 0.35;
/** 빛기둥 하나가 남는 시간(초) */
const PILLAR_LIFE = 0.9;
/** 마무리 연출 길이(초) */
const FINALE_LIFE = 2.0;
/** 빛 조각 최대 개수 (한 InstancedMesh) */
export const PART_MAX = 240;
/** 예고 원을 그리는 마디 수 (한 획씩 이어 그린다) */
const ARCS = 12;

/* ───── 그림(캔버스) ───── */
let tex: { halo: THREE.Texture | null; inner: THREE.Texture | null; rune: THREE.Texture | null } | null = null;
function canvasTex(n: number, draw: (g: CanvasRenderingContext2D, c: number) => void): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas'); cv.width = cv.height = n;
  const g = cv.getContext('2d'); if (!g) return null;
  draw(g, n / 2);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** 룬 글자 한 자: 짧은 획 서너 개를 씨앗으로 정해 그린다 (늘 같은 모양) */
function glyph(g: CanvasRenderingContext2D, x: number, y: number, s: number, seed: number): void {
  const r = (k: number) => Math.abs(Math.sin(seed * 12.9898 + k * 78.233)) ;
  g.beginPath();
  g.moveTo(x, y - s); g.lineTo(x, y + s);                                   // 세로 줄기
  const n = 2 + Math.floor(r(1) * 3);
  for (let i = 0; i < n; i++) {
    const yy = y - s + (2 * s * (i + 0.5)) / n;
    const side = r(i + 2) > 0.5 ? 1 : -1;
    g.moveTo(x, yy); g.lineTo(x + side * s * (0.5 + 0.4 * r(i + 7)), yy + s * (r(i + 11) - 0.5) * 0.9);
  }
  g.stroke();
}
function T() {
  if (tex) return tex;
  tex = {
    // 하늘 후광: 톱니 바퀴 테 + 살 24개 + 룬 띠 + 가운데 해
    halo: canvasTex(512, (g, c) => {
      g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round';
      const sun = g.createRadialGradient(c, c, 0, c, c, c * 0.42);
      sun.addColorStop(0, 'rgba(255,255,255,0.95)'); sun.addColorStop(0.35, 'rgba(255,255,255,0.4)'); sun.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = sun; g.beginPath(); g.arc(c, c, c * 0.42, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff';
      // 톱니 테 (바깥)
      const teeth = 36, R0 = c * 0.86, R1 = c * 0.97;
      g.beginPath();
      for (let i = 0; i < teeth; i++) {
        const a0 = (i / teeth) * Math.PI * 2, w = (Math.PI * 2) / teeth;
        const p = (a: number, r: number) => [c + Math.cos(a) * r, c + Math.sin(a) * r] as const;
        const pts = [p(a0, R0), p(a0 + w * 0.18, R1), p(a0 + w * 0.5, R1), p(a0 + w * 0.68, R0)];
        pts.forEach(([x, y], k) => (i === 0 && k === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
      }
      g.closePath(); g.lineWidth = 5; g.stroke();
      g.lineWidth = 3; g.beginPath(); g.arc(c, c, c * 0.8, 0, Math.PI * 2); g.stroke();
      // 룬 띠
      g.lineWidth = 2.2;
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        g.save(); g.translate(c + Math.cos(a) * c * 0.7, c + Math.sin(a) * c * 0.7); g.rotate(a + Math.PI / 2);
        glyph(g, 0, 0, c * 0.045, i + 1); g.restore();
      }
      g.lineWidth = 2; g.beginPath(); g.arc(c, c, c * 0.6, 0, Math.PI * 2); g.stroke();
      // 살: 긴 것과 짧은 것이 번갈아
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2, long = i % 2 === 0;
        g.lineWidth = long ? 4 : 2;
        g.beginPath(); g.moveTo(c + Math.cos(a) * c * 0.2, c + Math.sin(a) * c * 0.2);
        g.lineTo(c + Math.cos(a) * c * (long ? 0.6 : 0.5), c + Math.sin(a) * c * (long ? 0.6 : 0.5)); g.stroke();
        if (long) { g.beginPath(); g.arc(c + Math.cos(a) * c * 0.6, c + Math.sin(a) * c * 0.6, 5, 0, Math.PI * 2); g.fill(); }
      }
      g.lineWidth = 3; g.beginPath(); g.arc(c, c, c * 0.2, 0, Math.PI * 2); g.stroke();
    }),
    // 안쪽 고리: 두 겹 원 사이 룬 + 작은 다이아몬드
    inner: canvasTex(256, (g, c) => {
      g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round';
      g.lineWidth = 2.5; g.beginPath(); g.arc(c, c, c * 0.95, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 1.5; g.beginPath(); g.arc(c, c, c * 0.72, 0, Math.PI * 2); g.stroke();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        g.save(); g.translate(c + Math.cos(a) * c * 0.835, c + Math.sin(a) * c * 0.835); g.rotate(a + Math.PI / 2);
        if (i % 4 === 0) { g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 0); g.lineTo(0, 7); g.lineTo(-5, 0); g.closePath(); g.fill(); }
        else { g.lineWidth = 1.8; glyph(g, 0, 0, 7, i + 40); }
        g.restore();
      }
    }),
    // 바닥 예고 룬 원: 두 겹 원 + 겹친 세모 두 개(육각별) + 룬
    rune: canvasTex(256, (g, c) => {
      g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
      const glow = g.createRadialGradient(c, c, 0, c, c, c);
      glow.addColorStop(0, 'rgba(255,255,255,0.35)'); glow.addColorStop(0.6, 'rgba(255,255,255,0.08)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = glow; g.fillRect(0, 0, c * 2, c * 2); g.fillStyle = '#fff';
      g.lineWidth = 4; g.beginPath(); g.arc(c, c, c * 0.94, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 2; g.beginPath(); g.arc(c, c, c * 0.74, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 2.5;
      for (const off of [0, Math.PI / 3]) {
        g.beginPath();
        for (let k = 0; k <= 3; k++) { const a = off + (k / 3) * Math.PI * 2 - Math.PI / 2; const x = c + Math.cos(a) * c * 0.72, y = c + Math.sin(a) * c * 0.72; if (k) g.lineTo(x, y); else g.moveTo(x, y); }
        g.stroke();
      }
      g.lineWidth = 2; g.beginPath(); g.arc(c, c, c * 0.3, 0, Math.PI * 2); g.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        g.save(); g.translate(c + Math.cos(a) * c * 0.84, c + Math.sin(a) * c * 0.84); g.rotate(a + Math.PI / 2);
        g.lineWidth = 2; glyph(g, 0, 0, c * 0.06, i + 90); g.restore();
      }
    }),
  };
  return tex;
}

/** 이 파일만 쓰는 모양: 납작한 판(바닥에 누운), 예고 원의 마디들, 빛 조각(길쭉한 마름모) */
let geo: { flat: THREE.PlaneGeometry; arcs: THREE.RingGeometry[]; shard: THREE.BufferGeometry } | null = null;
function G() {
  if (geo) return geo;
  const arcs: THREE.RingGeometry[] = [];
  for (let i = 0; i < ARCS; i++) arcs.push(new THREE.RingGeometry(0.9, 1, 12, 1, (i / ARCS) * Math.PI * 2, (Math.PI * 2) / ARCS + 0.01).rotateX(-Math.PI / 2));
  // 깃털 조각: 위아래로 길쭉한 팔면체 (진행 방향을 +Y 로)
  const shard = new THREE.OctahedronGeometry(1, 0).scale(0.28, 1, 0.12);
  geo = { flat: new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), arcs, shard };
  return geo;
}

const op = (m: THREE.Mesh, v: number) => { (m.material as THREE.MeshBasicMaterial).opacity = v; };
/** 울퉁불퉁한 땅에 바닥 그림이 묻히지 않게 깊이 검사 없이 위에 그린다 */
function onTop(...ms: THREE.Mesh[]): void { for (const m of ms) { (m.material as THREE.Material).depthTest = false; m.renderOrder = 5; } }

/** 제네시스 중 영웅이 떠 있는 높이 (units3d 의 skyFrom 높이와 같은 식) */
export function genesisLift(u: Pick<UnitState, 'skyFrom' | 'skyUntil'>, now: number): number {
  if (u.skyFrom === undefined || u.skyUntil === undefined || now >= u.skyUntil + 0.6) return 0;
  const up = Math.min(1, (now - u.skyFrom) / 0.6), down = Math.min(1, Math.max(0, (u.skyUntil + 0.6 - now) / 0.6));
  const e = Math.max(0, Math.min(up, down));
  return e * e * (3 - 2 * e) * 4;
}

/* ───── 하늘 후광 ───── */
class Halo {
  readonly root = new THREE.Group();
  private tilt = new THREE.Group();
  private gear: THREE.Mesh; private gearGlow: THREE.Mesh; private inner: THREE.Mesh; private glow: THREE.Mesh; private col: THREE.Mesh; private colCore: THREE.Mesh;
  private rays: THREE.Mesh[] = [];
  dying = -1;
  constructor() {
    const sh = S(), t = T(), g = G();
    // 바퀴 몸통은 보통 섞기(눈밭처럼 밝은 바닥 위에서도 금빛이 보이게), 그 위에 덧칠 빛을 한 겹 더
    this.gear = new THREE.Mesh(g.flat, new THREE.MeshBasicMaterial({ color: GOLD_DEEP, map: t.halo, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
    this.gearGlow = new THREE.Mesh(g.flat, glowMat(GOLD, t.halo));
    this.inner = new THREE.Mesh(g.flat, glowMat(WHITE, t.inner));
    this.glow = new THREE.Mesh(sh.disc, glowMat(GOLD, sh.soft));
    this.col = new THREE.Mesh(sh.col, glowMat(GOLD, sh.fade));
    this.colCore = new THREE.Mesh(sh.col, glowMat(WHITE, sh.fade));
    // 후광에서 아래로 퍼지는 빛살 (가는 판 여섯 장)
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(sh.col, glowMat(i % 2 ? BLUE : GOLD, sh.fade));
      m.rotation.set(Math.PI, 0, 0);
      this.rays.push(m);
    }
    this.tilt.add(this.glow, this.gear, this.gearGlow, this.inner);
    this.root.add(this.tilt, this.col, this.colCore, ...this.rays);
  }
  /** x,z,y: 영웅 머리 위 자리. k0: 펼쳐진 정도, beat: 빛기둥 내릴 때 번쩍 */
  tick(x: number, y: number, z: number, age: number, beat: number, camYaw: number, dt: number): boolean {
    let open = easeOut(clamp01(age / 0.7));
    let fade = 1;
    if (this.dying >= 0) { this.dying += dt; fade = clamp01(1 - this.dying / 0.6); open *= 1 + 0.4 * (1 - fade); }
    if (fade <= 0) return false;
    const R = 11;
    this.root.position.set(x, y, z);
    // 화면 쪽으로 살짝 기울여 둥근 바퀴가 잘 보이게
    this.tilt.rotation.set(0.5 * Math.cos(camYaw), 0, -0.5 * Math.sin(camYaw));
    this.gear.scale.setScalar(R * open);
    this.gear.rotation.y = age * 0.35 + (1 - open) * 2.2;     // 펼쳐지며 휙 돌다가 천천히 돈다
    this.gearGlow.scale.setScalar(R * open * 1.01); this.gearGlow.rotation.y = this.gear.rotation.y; this.gearGlow.position.y = 0.03;
    this.inner.scale.setScalar(R * 0.5 * open);
    this.inner.rotation.y = -age * 0.8;
    this.inner.position.y = 0.05; this.glow.position.y = -0.05;
    this.glow.scale.setScalar(R * 1.5 * open);
    const pulse = 0.9 + 0.1 * Math.sin(age * 5);
    op(this.gear, 0.85 * fade);
    op(this.gearGlow, (0.9 + 0.8 * beat) * pulse * fade);
    op(this.inner, (0.85 + 0.6 * beat) * fade);
    op(this.glow, (0.35 + 0.35 * beat) * open * fade);
    // 후광 → 영웅으로 내려오는 빛줄기
    this.col.position.set(0, 0, 0); this.col.rotation.set(Math.PI, 0, 0);
    this.col.scale.set(1.6 * open, 10, 1.6 * open); op(this.col, (0.35 + 0.3 * beat) * fade);
    this.colCore.rotation.set(Math.PI, 0, 0);
    this.colCore.scale.set(0.5 * open, 10, 0.5 * open); op(this.colCore, (0.6 + 0.3 * beat) * fade);
    this.rays.forEach((m, i) => {
      const a = (i / this.rays.length) * Math.PI * 2 + age * 0.35;
      m.position.set(Math.cos(a) * R * 0.75 * open, 0, Math.sin(a) * R * 0.75 * open);
      m.rotation.set(Math.PI + Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
      m.scale.set(0.35, 10 + 3 * Math.sin(age * 3 + i), 0.35);
      op(m, (0.18 + 0.25 * beat) * open * fade);
    });
    return true;
  }
}

/* ───── 바닥 예고 룬 원 ───── */
class AimMark {
  readonly root = new THREE.Group();
  private rune: THREE.Mesh; private arcs: THREE.Mesh[] = []; private sweep: THREE.Mesh; private pre: THREE.Mesh;
  constructor() {
    const sh = S(), t = T(), g = G();
    this.rune = new THREE.Mesh(g.flat, glowMat(GOLD, t.rune));
    const arcMat = glowMat(WHITE);
    for (const a of g.arcs) this.arcs.push(new THREE.Mesh(a, arcMat));
    this.sweep = new THREE.Mesh(sh.thin, glowMat(GOLD));
    this.pre = new THREE.Mesh(sh.col, glowMat(GOLD, sh.fade));
    onTop(this.rune, this.sweep, ...this.arcs);
    this.root.add(this.rune, this.sweep, this.pre, ...this.arcs);
    this.root.visible = false;
  }
  /** k: 0(그리기 시작) → 1(내리치는 순간) */
  set(x: number, y: number, z: number, R: number, k: number, t: number): void {
    this.root.visible = true;
    this.root.position.set(x, y, z);
    const e = easeOut(k);
    this.rune.scale.setScalar(R * (1.35 - 0.35 * e));
    this.rune.rotation.y = t * 1.2 + (1 - e) * 1.5;
    op(this.rune, 0.2 + 0.9 * e);
    const n = Math.ceil(k * ARCS);                                 // 둘레를 한 마디씩 그려 나간다
    this.arcs.forEach((m, i) => { m.visible = i < n; m.scale.setScalar(R * 1.02); m.rotation.y = -t * 0.6; });
    op(this.arcs[0], 1.2);
    this.sweep.scale.setScalar(R * (0.2 + 1.3 * (1 - e)));        // 바깥에서 가운데로 좁혀 든다
    op(this.sweep, 0.9 * (1 - e * 0.5));
    this.pre.scale.set(R * 0.18 * e, SKY, R * 0.18 * e);           // 하늘에서 가는 실빛이 먼저 내려온다
    op(this.pre, 0.35 * e);
  }
  hide(): void { this.root.visible = false; }
}

/* ───── 빛기둥 하나 ───── */
class PillarHit {
  readonly root = new THREE.Group();
  age = PILLAR_LIFE + 1;
  private core: THREE.Mesh; private glow: THREE.Mesh; private floor: THREE.Mesh; private rune: THREE.Mesh;
  private shock: THREE.Mesh; private shock2: THREE.Mesh; private bulb: THREE.Mesh;
  private R = 1;
  constructor() {
    const sh = S(), t = T(), g = G();
    this.core = new THREE.Mesh(sh.col, glowMat(WHITE, sh.fade));
    this.glow = new THREE.Mesh(sh.col, glowMat(GOLD, sh.fade));
    this.floor = new THREE.Mesh(sh.disc, glowMat(GOLD, sh.soft));
    this.rune = new THREE.Mesh(g.flat, glowMat(GOLD, t.rune));
    this.shock = new THREE.Mesh(sh.ring, glowMat(WHITE, sh.halo));
    this.shock2 = new THREE.Mesh(sh.thin, glowMat(BLUE));
    this.bulb = new THREE.Mesh(sh.ball, glowMat(WHITE));
    onTop(this.floor, this.rune, this.shock, this.shock2);
    this.root.add(this.floor, this.rune, this.shock, this.shock2, this.glow, this.core, this.bulb);
    this.root.visible = false;
  }
  start(x: number, y: number, z: number, R: number): void {
    this.root.position.set(x, y, z); this.R = R; this.age = 0; this.root.visible = true;
  }
  get live(): boolean { return this.age < PILLAR_LIFE; }
  tick(dt: number): void {
    if (!this.root.visible) return;
    this.age += dt;
    const a = this.age, R = this.R;
    if (a >= PILLAR_LIFE) { this.root.visible = false; return; }
    // 하늘에서 내리꽂힘: 0.07초 만에 아랫끝이 땅에 닿는다
    const d = easeOut(clamp01(a / 0.07));
    const bottom = SKY * (1 - d);
    const hold = clamp01(1 - (a - 0.32) / 0.3);                     // 0.32초 머문 뒤 0.3초에 걸쳐 사라진다
    const fat = 1 + 0.5 * clamp01(1 - a / 0.12);                    // 닿는 순간 굵게
    this.core.position.y = bottom; this.glow.position.y = bottom;
    this.core.scale.set(R * 0.16 * fat * (0.4 + 0.6 * hold), SKY - bottom + 2, R * 0.16 * fat * (0.4 + 0.6 * hold));
    this.glow.scale.set(R * 0.42 * fat * (1 + 0.3 * (1 - hold)), SKY - bottom + 2, R * 0.42 * fat * (1 + 0.3 * (1 - hold)));
    op(this.core, 0.6 * hold); op(this.glow, 0.4 * hold);
    const hit = a >= 0.07;
    const h = a - 0.07;
    // 닿은 자리: 동그란 섬광, 바닥 빛, 룬 원이 번쩍였다 사라짐
    this.bulb.visible = hit;
    const b = clamp01(1 - h / 0.22);
    this.bulb.scale.set(R * (0.3 + 0.35 * (1 - b)), R * (0.18 + 0.2 * (1 - b)), R * (0.3 + 0.35 * (1 - b)));
    op(this.bulb, 0.45 * b);
    this.floor.scale.setScalar(R * 1.2); op(this.floor, hit ? 0.35 * clamp01(1 - h / 0.6) : 0);
    this.rune.scale.setScalar(R * (1 + 0.25 * easeOut(clamp01(h / 0.6))));
    op(this.rune, hit ? 1.1 * clamp01(1 - h / 0.65) : 0.9);
    // 충격파 두 겹
    const s1 = easeOut(clamp01(h / 0.4)), s2 = easeOut(clamp01((h - 0.06) / 0.7));
    this.shock.visible = hit; this.shock2.visible = h > 0.06;
    this.shock.scale.setScalar(R * (0.25 + 1.5 * s1)); op(this.shock, 0.75 * (1 - s1));
    this.shock2.scale.setScalar(R * (0.2 + 2.3 * s2)); op(this.shock2, 0.9 * (1 - s2));
  }
}

/* ───── 마무리: 흰 금빛 반구 · 퍼지는 고리 · 영웅 위로 솟는 기둥 ───── */
class Finale {
  readonly root = new THREE.Group();
  age = 0;
  private dome: THREE.Mesh; private domeHot: THREE.Mesh; private col: THREE.Mesh; private w1: THREE.Mesh; private w2: THREE.Mesh; private floor: THREE.Mesh;
  constructor(x: number, y: number, z: number) {
    const sh = S();
    this.root.position.set(x, y, z);
    this.dome = new THREE.Mesh(sh.dome, glowMat(GOLD));
    this.domeHot = new THREE.Mesh(sh.dome, glowMat(WHITE));
    this.col = new THREE.Mesh(sh.col, glowMat(WHITE, sh.fade));
    this.w1 = new THREE.Mesh(sh.ring, glowMat(WHITE, sh.halo));
    this.w2 = new THREE.Mesh(sh.ring, glowMat(GOLD, sh.halo));
    this.floor = new THREE.Mesh(sh.disc, glowMat(GOLD, sh.soft));
    onTop(this.w1, this.w2, this.floor);
    this.root.add(this.floor, this.w1, this.w2, this.dome, this.domeHot, this.col);
  }
  tick(dt: number): boolean {
    this.age += dt;
    const a = this.age;
    if (a > FINALE_LIFE) return false;
    const d = easeOut(clamp01(a / 0.9));
    this.dome.scale.set(4 + 26 * d, 3 + 15 * d, 4 + 26 * d); op(this.dome, 0.75 * clamp01(1 - a / 1.1));
    const hd = easeOut(clamp01(a / 0.35));
    this.domeHot.scale.set(2 + 9 * hd, 2 + 8 * hd, 2 + 9 * hd); op(this.domeHot, 1.3 * clamp01(1 - a / 0.55));
    const up = easeOut(clamp01(a / 0.15));
    this.col.scale.set(2.2 * (1 - 0.5 * d), 60 * up, 2.2 * (1 - 0.5 * d)); op(this.col, 1.2 * clamp01(1 - a / 0.9));
    const k1 = easeOut(clamp01(a / 0.8)), k2 = easeOut(clamp01((a - 0.15) / 1.3));
    this.w1.scale.setScalar(3 + 34 * k1); op(this.w1, 1.1 * (1 - k1));
    this.w2.visible = a > 0.15;
    this.w2.scale.setScalar(3 + 46 * k2); op(this.w2, 0.9 * (1 - k2));
    this.floor.scale.setScalar(6 + 20 * d); op(this.floor, 0.8 * clamp01(1 - a / 1.4));
    return true;
  }
}

/* ───── 빛 조각 (깃털 조각 · 떠오르는 빛 알갱이) : InstancedMesh 하나 ───── */
interface Part { x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; drag: number; age: number; life: number; delay: number; s: number; r: number; gg: number; b: number; spin: number }
class Parts {
  readonly mesh: THREE.InstancedMesh;
  private list: Part[] = [];
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private v = new THREE.Vector3(); private sc = new THREE.Vector3(); private up = new THREE.Vector3(0, 1, 0); private dir = new THREE.Vector3(); private q2 = new THREE.Quaternion();
  private c = new THREE.Color();
  constructor() {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    this.mesh = new THREE.InstancedMesh(G().shard, mat, PART_MAX);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(PART_MAX * 3), 3);
    this.mesh.count = 0; this.mesh.frustumCulled = false;
  }
  get size(): number { return this.list.length; }
  add(p: Omit<Part, 'age'>): void {
    if (this.list.length >= PART_MAX) this.list.shift();   // 넘치면 오래된 것부터
    this.list.push({ ...p, age: 0 });
  }
  tick(dt: number): void {
    let n = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.age += dt;
      const t = p.age - p.delay;
      if (t >= p.life) { this.list.splice(i, 1); continue; }
      if (t < 0) continue;
      const f = Math.exp(-p.drag * dt);
      p.vx *= f; p.vz *= f; p.vy = p.vy * f - p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const k = t / p.life;
      const a = clamp01(t / 0.08) * (1 - k * k);                     // 덧칠 섞기라 색을 줄이면 흐려진다
      this.dir.set(p.vx, p.vy, p.vz);
      if (this.dir.lengthSq() < 1e-4) this.dir.set(0, 1, 0);
      this.q.setFromUnitVectors(this.up, this.dir.normalize());
      if (p.spin) this.q.multiply(this.q2.setFromAxisAngle(this.up, p.age * p.spin));
      const s = p.s * (0.6 + 0.4 * (1 - k));
      this.m.compose(this.v.set(p.x, p.y, p.z), this.q, this.sc.set(s, s, s));
      this.mesh.setMatrixAt(n, this.m);
      this.mesh.setColorAt(n, this.c.setRGB(p.r * a, p.gg * a, p.b * a));
      n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

/* ───── 묶음 ───── */
export class GenesisVfx {
  readonly group = new THREE.Group();
  /** 이번 그림에 더할 화면 흔들림 (battle3d 가 가져가며 비운다) */
  kick = 0;
  private halos = new Map<string, { h: Halo; run: GenesisRun; x: number; y: number; z: number }>();
  private aims: AimMark[] = [];
  private pillars: PillarHit[] = [];
  private finales: Finale[] = [];
  private parts: Parts | null = null;
  private shotSeen = new Map<string, number>();
  private lastT = -1;
  private seq = 0;

  /** 그릴 것이 남았는가 (끝난 뒤에도 마무리·조각이 남아 있으면 true) */
  busy(): boolean {
    return this.halos.size > 0 || this.finales.length > 0 || this.pillars.some((p) => p.live) || (this.parts?.size ?? 0) > 0;
  }

  update(s: BattleState, ground: Ground, camYaw = 0, heavy = true): void {
    const t = s.time, dt = this.lastT < 0 ? 0 : Math.max(0, Math.min(0.1, t - this.lastT));
    this.lastT = t;
    const seen = new Set<string>();
    let nAim = 0;
    for (const r of s.ultRuns ?? []) {
      if (r.kind !== 'genesis') continue;
      const key = `${r.uid}:${r.start}`;
      seen.add(key);
      const hero = s.units.find((u) => u.uid === r.uid);
      let v = this.halos.get(key);
      if (!v) {
        v = { h: new Halo(), run: r, x: 0, y: 0, z: 0 };
        this.halos.set(key, v); drapeFlat(v.h.root); this.group.add(v.h.root);
        if (hero) this.burst(hero.pos.x * K, ground(hero.pos.x * K, hero.pos.y * K) + 1.5, hero.pos.y * K, 18, 'up', heavy);
      }
      v.run = r;
      if (hero) {
        const X = hero.pos.x * K, Z = hero.pos.y * K;
        v.x = X; v.z = Z; v.y = ground(X, Z) + genesisLift(hero, t) + 10;
      }
      // 내려친 차례가 새로 생겼으면 빛기둥을 세운다
      if (r.shot && this.shotSeen.get(key) !== r.shot.at) {
        this.shotSeen.set(key, r.shot.at);
        for (const p of r.shot.pts) this.pillar(p.x * K, p.y * K, r.radius * K, ground, heavy);
        if (r.shot.pts.length) this.kick += 0.28;
      }
      const beat = r.shot ? clamp01(1 - (t - r.shot.at) / 0.35) : 0;
      v.h.tick(v.x, v.y, v.z, t - r.start, beat, camYaw, dt);
      // 다음 차례 예고 룬 원
      if (r.aim?.length && r.next < r.until && t >= r.next - AIM_LEAD) {
        const k = clamp01((t - (r.next - AIM_LEAD)) / AIM_LEAD);
        for (const uid of r.aim) {
          const u = s.units.find((x) => x.uid === uid && x.hp > 0);
          if (!u) continue;
          const X = u.pos.x * K, Z = u.pos.y * K;
          const m = this.aims[nAim] ?? this.newAim();
          m.set(X, ground(X, Z) + 0.07, Z, r.radius * K, k, t);
          nAim++;
        }
      }
    }
    for (let i = nAim; i < this.aims.length; i++) this.aims[i].hide();
    // 끝난 제네시스: 후광을 접고 마무리 연출 (영웅이 쓰러져 끊긴 것은 빼고)
    for (const [key, v] of this.halos) {
      if (seen.has(key)) continue;
      if (v.h.dying < 0) {
        v.h.dying = 0;
        this.shotSeen.delete(key);
        const hero = s.units.find((u) => u.uid === v.run.uid && u.hp > 0);
        if (hero && t >= v.run.until - 0.1) this.finale(s, hero, ground, heavy);
      }
      if (!v.h.tick(v.x, v.y, v.z, t - v.run.start, 0, camYaw, dt)) {
        this.group.remove(v.h.root);
        for (const m of mats(v.h.root)) m.dispose();
        this.halos.delete(key);
      }
    }
    for (const p of this.pillars) p.tick(dt);
    for (let i = this.finales.length - 1; i >= 0; i--) {
      if (this.finales[i].tick(dt)) continue;
      this.group.remove(this.finales[i].root);
      for (const m of mats(this.finales[i].root)) m.dispose();
      this.finales.splice(i, 1);
    }
    this.parts?.tick(dt);
  }

  /** 장면을 닫을 때: 빛 조각 묶음의 칸 정보를 버린다 (모양·재질은 battle3d.dispose 가 장면을 훑으며 버린다) */
  dispose(): void {
    this.parts?.mesh.dispose();
    this.parts = null;
  }

  private newAim(): AimMark {
    const m = new AimMark(); this.aims.push(m); drapeFlat(m.root); this.group.add(m.root); return m;
  }
  private part(): Parts {
    if (!this.parts) { this.parts = new Parts(); this.group.add(this.parts.mesh); }
    return this.parts;
  }
  private pillar(x: number, z: number, R: number, ground: Ground, heavy: boolean): void {
    let p = this.pillars.find((q) => !q.live);
    if (!p) {
      if (this.pillars.length >= 24) p = this.pillars.reduce((a, b) => (a.age > b.age ? a : b));
      else { p = new PillarHit(); this.pillars.push(p); drapeFlat(p.root); this.group.add(p.root); }
    }
    const y = ground(x, z) + 0.06;
    p.start(x, y, z, R);
    this.burst(x, y + 0.4, z, heavy ? 10 : 5, 'out', heavy, R);
  }
  /** 빛 조각: out = 깃털처럼 사방으로 튐, up = 천천히 떠오르는 빛 알갱이 */
  private burst(x: number, y: number, z: number, n: number, kind: 'out' | 'up', heavy: boolean, R = 4): void {
    const P = this.part();
    for (let i = 0; i < n; i++) {
      const j = this.seq++;
      const h1 = Math.abs(Math.sin(j * 12.9898)), h2 = Math.abs(Math.sin(j * 78.233)), h3 = Math.abs(Math.sin(j * 39.425));
      const a = (i / n) * Math.PI * 2 + h1 * 0.6;
      const white = i % 3 === 0;
      const col = white ? WHITE : i % 3 === 1 ? GOLD : BLUE;
      if (kind === 'out') {
        const sp = R * (1.6 + 2.2 * h2);
        P.add({ x, y, z, vx: Math.cos(a) * sp, vy: 7 + 9 * h3, vz: Math.sin(a) * sp, g: 16, drag: 2.2, life: 0.55 + 0.35 * h2, delay: 0, s: 0.55 + 0.35 * h3, r: col.r * 1.6, gg: col.g * 1.6, b: col.b * 1.6, spin: 0 });
      } else {
        const rr = 1.2 * h2;
        P.add({ x: x + Math.cos(a) * rr, y, z: z + Math.sin(a) * rr, vx: Math.cos(a) * 0.4, vy: 3 + 2.5 * h3, vz: Math.sin(a) * 0.4, g: 0, drag: 0.6, life: 1.1 + 0.6 * h1, delay: 0.5 * h2, s: 0.3 + 0.2 * h3, r: col.r * 1.4, gg: col.g * 1.4, b: col.b * 1.4, spin: 6 });
      }
    }
    void heavy;
  }
  private finale(s: BattleState, hero: UnitState, ground: Ground, heavy: boolean): void {
    const X = hero.pos.x * K, Z = hero.pos.y * K;
    const f = new Finale(X, ground(X, Z) + 0.06, Z);
    this.finales.push(f); drapeFlat(f.root); this.group.add(f.root);
    this.kick += 0.6;
    // 회복된 아군마다 떠오르는 빛 알갱이 (많으면 고르게 골라 PART_MAX 를 넘지 않게)
    const allies = s.units.filter((u) => u.side === hero.side && u.hp > 0);
    const per = heavy ? 4 : 2;
    const cap = Math.floor((PART_MAX * 0.6) / per);
    const stepN = Math.max(1, Math.ceil(allies.length / cap));
    for (let i = 0; i < allies.length; i += stepN) {
      const u = allies[i], x = u.pos.x * K, z = u.pos.y * K;
      this.burst(x, ground(x, z) + 0.6, z, per, 'up', heavy);
    }
  }
}

function mats(root: THREE.Object3D): THREE.Material[] {
  const out = new Set<THREE.Material>();
  root.traverse((o) => { const m = (o as THREE.Mesh).material; if (m && !Array.isArray(m)) out.add(m as THREE.Material); });
  return [...out];
}
