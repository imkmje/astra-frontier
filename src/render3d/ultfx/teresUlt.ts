/**
 * 5.26 테레스 궁극기 「천 길 아래의 화살」 입체 연출 (그림만: 겨누는 때·선·피해는 엔진 그대로)
 *
 *  · 겨누기(3초) : 테레스 발밑에 검푸른 심연 웅덩이가 열리고 이빨 무늬 고리가 돈다. 쏠 쪽으로 땅이 갈라지며
 *                  청록빛 균열이 테레스에게서 지도 끝까지 점점 뻗어 나가고, 균열에서 심연의 빛 알갱이가 솟아 테레스에게 빨려 든다.
 *                  쏘기 직전엔 테레스 둘레로 좁혀 드는 고리와 솟는 빛기둥이 점점 세진다.
 *  · 발사        : 테레스에게서 지도 끝까지 흰 심지·청록 겉빛의 굵은 화살빛이 한순간에 꿰뚫고,
 *                  그 뒤를 따라 선 위 땅속에서 청록빛 화살촉들이 앞으로 비스듬히 줄지어 솟구친다(천 길 아래에서 올라오는 화살).
 *                  흙·빛 조각이 튀고, 테레스 자리에 충격 고리, 화면이 크게 흔들린다. 균열은 잠시 빛나다 닫힌다.
 *  · 끊김        : 겨누는 사이 테레스가 쓰러지면 웅덩이·균열이 빠르게 닫힌다 (쏘지 않는다).
 *
 * 선의 끝은 엔진 조준선 탄환(테레스가 쏜 rail, pos = 지도 끝)에서 읽는다. 못 찾으면 작전 지도 크기로 셈한다.
 * 성능: 겨누는 판은 쓰는 쪽마다 하나를 돌려 쓰고, 화살촉은 InstancedMesh 하나(최대 SPIKE_MAX), 조각은 CParts 하나.
 */
import { drapeFlat } from '../drape';
import * as THREE from 'three';
import type { BattleState, Vec2 } from '../../engine/types';
import { missionById } from '../../data/registry';
import { K, S, clamp01, easeOut, glowMat } from '../skillVfx';
import { CParts, cTex, hash, matsOf, onTop, op } from './cKit';
import type { UltVfx, VfxCtx } from './types';

type AbyssRun = Extract<NonNullable<BattleState['ultRuns']>[number], { kind: 'abyssShot' }>;

const TEAL = new THREE.Color(0x5fe8cf);
const DEEP = new THREE.Color(0x1aa59a);
const WHITE = new THREE.Color(0xeafff8);
const ABYSS = new THREE.Color(0x03100f);

/** 엔진 조준선·화살 색 (ultRun.ts ABYSS_AIM / ABYSS_SHOT) */
const AIM_COLOR = '#ff6a5a';
const SHOT_COLOR = '#eafff8';
/** 화살촉 최대 수 */
const SPIKE_MAX = 140;
/** 화살빛이 남는 시간(초) */
const SHOT_LIFE = 2.0;
/** 바닥 균열 띠의 마디 수 (땅 높낮이를 따라 휜다) */
const STRIP_SEG = 64;

/* ───── 그림 ───── */
let tex: { crack: THREE.Texture | null; maw: THREE.Texture | null } | null = null;
function T() {
  if (tex) return tex;
  tex = {
    // 균열: 가운데 들쭉날쭉한 밝은 금 + 옆으로 갈라진 잔금 (가로로 이어 붙여 쓴다)
    crack: cTex(256, 64, (g) => {
      const glow = g.createLinearGradient(0, 0, 0, 64);
      glow.addColorStop(0, 'rgba(255,255,255,0)'); glow.addColorStop(0.5, 'rgba(255,255,255,0.16)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = glow; g.fillRect(0, 0, 256, 64);
      g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
      const ys: number[] = [];
      for (let i = 0; i <= 16; i++) ys.push(32 + (i === 0 || i === 16 ? 0 : (Math.sin(i * 7.31) * 0.5 + Math.sin(i * 2.17) * 0.5) * 9));
      g.lineWidth = 5; g.beginPath(); ys.forEach((y, i) => (i ? g.lineTo(i * 16, y) : g.moveTo(0, y))); g.stroke();
      g.lineWidth = 1.8;
      for (let i = 1; i < 16; i += 2) {
        const x = i * 16, y = ys[i], d = Math.sin(i * 3.7) > 0 ? 1 : -1;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 7, y + d * 12); g.lineTo(x + 3, y + d * 22); g.stroke();
      }
    }),
    // 심연 웅덩이 고리: 안쪽을 향한 이빨 + 두 겹 테
    maw: cTex(256, 256, (g) => {
      const c = 128;
      g.strokeStyle = '#fff'; g.fillStyle = '#fff';
      g.lineWidth = 3; g.beginPath(); g.arc(c, c, c * 0.95, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 1.5; g.beginPath(); g.arc(c, c, c * 0.82, 0, Math.PI * 2); g.stroke();
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2, w = 0.09;
        g.beginPath();
        g.moveTo(c + Math.cos(a - w) * c * 0.82, c + Math.sin(a - w) * c * 0.82);
        g.lineTo(c + Math.cos(a) * c * (i % 2 ? 0.6 : 0.5), c + Math.sin(a) * c * (i % 2 ? 0.6 : 0.5));
        g.lineTo(c + Math.cos(a + w) * c * 0.82, c + Math.sin(a + w) * c * 0.82);
        g.closePath(); g.fill();
      }
    }),
  };
  if (tex.crack) { tex.crack.wrapS = THREE.RepeatWrapping; }
  return tex;
}

let geo: { flat: THREE.PlaneGeometry; spike: THREE.BufferGeometry; mote: THREE.BufferGeometry; beam: THREE.CylinderGeometry } | null = null;
function G() {
  if (geo) return geo;
  geo = {
    flat: new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    // 화살촉: 위로 뾰족한 네모뿔 (밑 반지름 1, 높이 1, 밑이 0)
    spike: new THREE.ConeGeometry(1, 1, 4, 1).translate(0, 0.5, 0),
    mote: new THREE.OctahedronGeometry(1, 0).scale(0.25, 1, 0.25),
    // 화살빛: +X 로 0 → 1
    beam: new THREE.CylinderGeometry(1, 1, 1, 16, 1, true).rotateZ(-Math.PI / 2).translate(0.5, 0, 0),
  };
  return geo;
}

/** 선 하나 (anchor → end, 장면 좌표) */
interface Line { ax: number; az: number; ay: number; ex: number; ez: number; L: number; dir: number; W: number }

/* ───── 겨누는 동안 · 쏜 뒤의 땅 그림 한 벌 ───── */
class Rig {
  readonly root = new THREE.Group();
  private along = new THREE.Group();     // 선 방향으로 돌린 판 (원점 = 테레스)
  private pit: THREE.Mesh; private maw: THREE.Mesh; private mawGlow: THREE.Mesh;
  private strip: THREE.PlaneGeometry; private stripLen = -1;
  private gulf: THREE.Mesh; private crack: THREE.Mesh; private crackHot: THREE.Mesh;
  private col: THREE.Mesh; private colCore: THREE.Mesh; private squeeze: THREE.Mesh;
  private beam: THREE.Mesh; private beamCore: THREE.Mesh; private shock: THREE.Mesh; private shock2: THREE.Mesh; private bulb: THREE.Mesh;
  key = '';
  active = false;
  line: Line = { ax: 0, az: 0, ay: 0, ex: 0, ez: 0, L: 1, dir: 0, W: 7 };
  start = 0; fire = 0; uid = -1;
  /** 쏜 뒤 흐른 시간 (-1 아직) / 끊긴 뒤 흐른 시간 (-1 아님) */
  shot = -1; broke = -1;
  constructor() {
    const sh = S(), t = T(), g = G();
    // 어두운 겹(보통 섞기)은 깊이 검사를 켜 둔다: 병력 위에 덮이지 않게
    this.pit = new THREE.Mesh(sh.disc, new THREE.MeshBasicMaterial({ color: ABYSS, map: sh.soft, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    this.maw = new THREE.Mesh(g.flat, new THREE.MeshBasicMaterial({ color: ABYSS, map: t.maw, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    this.mawGlow = new THREE.Mesh(g.flat, glowMat(TEAL, t.maw));
    // 바닥 띠는 땅 높낮이를 따라 휘게 이 판만의 모양을 쓴다 (선을 정할 때 높이를 다시 적는다)
    this.strip = new THREE.PlaneGeometry(1, 1, STRIP_SEG, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
    this.gulf = new THREE.Mesh(this.strip, new THREE.MeshBasicMaterial({ color: ABYSS, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    const crackMat = glowMat(TEAL, t.crack ? t.crack.clone() : null);
    const hotMat = glowMat(WHITE, t.crack ? t.crack.clone() : null);
    for (const m of [crackMat, hotMat]) if (m.map) { m.map.wrapS = THREE.RepeatWrapping; m.map.needsUpdate = true; m.map.userData.own = true; }
    this.crack = new THREE.Mesh(this.strip, crackMat);
    this.crackHot = new THREE.Mesh(this.strip, hotMat);
    this.along.add(this.gulf, this.crack, this.crackHot);
    this.col = new THREE.Mesh(sh.col, glowMat(DEEP, sh.fade));
    this.colCore = new THREE.Mesh(sh.col, glowMat(TEAL, sh.fade));
    this.squeeze = new THREE.Mesh(sh.ring, glowMat(TEAL, sh.halo));
    this.beam = new THREE.Mesh(g.beam, glowMat(TEAL));
    this.beamCore = new THREE.Mesh(g.beam, glowMat(WHITE));
    this.shock = new THREE.Mesh(sh.ring, glowMat(WHITE, sh.halo));
    this.shock2 = new THREE.Mesh(sh.thin, glowMat(TEAL));
    this.bulb = new THREE.Mesh(sh.ball, glowMat(WHITE));
    onTop(this.mawGlow, this.crack, this.crackHot, this.squeeze, this.shock, this.shock2, this.beam, this.beamCore);
    for (const m of [this.pit, this.maw, this.gulf]) m.renderOrder = 4;
    this.along.add(this.beam, this.beamCore);
    this.root.add(this.pit, this.maw, this.mawGlow, this.along, this.col, this.colCore, this.squeeze, this.shock, this.shock2, this.bulb);
    this.root.visible = false;
  }
  begin(key: string, r: AbyssRun, line: Line): void {
    this.key = key; this.active = true; this.root.visible = true;
    this.start = r.start; this.fire = r.fire; this.uid = r.uid; this.shot = -1; this.broke = -1;
    this.setLine(line);
  }
  setLine(l: Line): void {
    const L0 = this.line;
    if (L0.ax !== l.ax || L0.az !== l.az || L0.ex !== l.ex || L0.ez !== l.ez) this.stripLen = -1;
    Object.assign(this.line, l);
    this.root.position.set(l.ax, l.ay, l.az);
    this.along.rotation.y = -l.dir;
  }
  /** 한 그림. 끝나면 false */
  /** 균열 띠를 len 길이로 펴고, 마디마다 땅 높이를 따른다 */
  private bend(len: number, ground: (x: number, z: number) => number): void {
    if (Math.abs(len - this.stripLen) < 0.05) return;
    this.stripLen = len;
    const l = this.line, pos = this.strip.attributes.position as THREE.BufferAttribute;
    const cx = Math.cos(l.dir), cz = Math.sin(l.dir);
    for (let i = 0; i < pos.count; i++) {
      const u = (i % (STRIP_SEG + 1)) / STRIP_SEG;
      const d = u * len;
      pos.setX(i, d);
      pos.setY(i, ground(l.ax + cx * d, l.az + cz * d) - l.ay);
    }
    pos.needsUpdate = true;
    this.strip.computeBoundingSphere();
  }
  tick(dt: number, t: number, ground: (x: number, z: number) => number): boolean {
    const l = this.line;
    let k = clamp01((t - this.start) / Math.max(0.01, this.fire - this.start));   // 겨눈 정도
    let fade = 1;
    if (this.shot >= 0) { this.shot += dt; k = 1; fade = clamp01(1 - (this.shot - 0.9) / (SHOT_LIFE - 0.9)); if (this.shot >= SHOT_LIFE) return this.end(); }
    if (this.broke >= 0) { this.broke += dt; fade = clamp01(1 - this.broke / 0.5); if (this.broke >= 0.5) return this.end(); }
    const open = easeOut(clamp01((t - this.start) / 0.5));
    const pulse = 0.85 + 0.15 * Math.sin(t * (6 + 14 * k));
    // 웅덩이
    const pr = 3.2 + 2.6 * k;
    this.pit.position.y = 0.15; this.pit.scale.setScalar(pr * 1.5 * open); op(this.pit, 0.8 * open * fade);
    this.maw.position.y = 0.17; this.maw.scale.setScalar(pr * open); this.maw.rotation.y = t * 0.6; op(this.maw, 0.7 * open * fade);
    this.mawGlow.position.y = 0.06; this.mawGlow.scale.setScalar(pr * 1.02 * open); this.mawGlow.rotation.y = t * 0.6;
    op(this.mawGlow, (0.5 + 0.8 * k) * pulse * open * fade + (this.shot >= 0 ? 0.8 * clamp01(1 - this.shot / 0.5) : 0));
    // 균열: 테레스에게서 지도 끝까지 점점 뻗는다 (쏘면 한 번에 끝까지)
    const reach = this.shot >= 0 ? 1 : easeOut(clamp01(k * 1.15));
    const len = Math.max(0.01, l.L * reach);
    const hot = this.shot >= 0 ? clamp01(1 - this.shot / 1.3) : 0;
    this.bend(len, ground);
    this.gulf.position.y = 0.12; this.gulf.scale.set(1, 1, l.W * (1.1 + 0.5 * k + 0.4 * hot)); op(this.gulf, (0.3 + 0.3 * k) * fade);
    this.crack.position.y = 0.14; this.crack.scale.set(1, 1, l.W * (0.5 + 0.3 * k + 0.6 * hot));
    this.crackHot.position.y = 0.15; this.crackHot.scale.set(1, 1, l.W * (0.25 + 0.15 * k + 0.4 * hot));
    for (const m of [this.crack, this.crackHot]) {
      const map = (m.material as THREE.MeshBasicMaterial).map;
      if (map) { map.repeat.set(len / 9, 1); map.offset.x = -t * 0.35; }
    }
    op(this.crack, (0.35 + 0.75 * k + 1.2 * hot) * pulse * fade);
    op(this.crackHot, (0.15 + 0.5 * k * k + 1.5 * hot) * fade);
    // 솟는 빛기둥과 좁혀 드는 고리 (쏘기 직전에 가장 세다)
    const ch = k * k;
    this.col.scale.set(1.5 + 0.8 * ch, 6 + 14 * ch, 1.5 + 0.8 * ch); op(this.col, (0.1 + 0.25 * ch) * fade * (this.shot >= 0 ? hot : 1));
    this.colCore.scale.set(0.3 + 0.25 * ch, 8 + 16 * ch, 0.3 + 0.25 * ch); op(this.colCore, (0.15 + 0.4 * ch) * fade * (this.shot >= 0 ? hot : 1));
    const sq = (t * 1.6) % 1;
    this.squeeze.position.y = 0.09; this.squeeze.scale.setScalar(2 + 12 * (1 - sq)); op(this.squeeze, this.shot < 0 ? 0.55 * sq * k * fade : 0);
    // 화살빛 (쏜 뒤만)
    const s = this.shot;
    const on = s >= 0;
    this.beam.visible = this.beamCore.visible = this.shock.visible = this.shock2.visible = this.bulb.visible = on;
    if (on) {
      const go = easeOut(clamp01(s / 0.1));
      const hold = clamp01(1 - (s - 0.25) / 0.6);
      const fat = 1 + 0.8 * clamp01(1 - s / 0.15);
      this.beam.position.y = this.beamCore.position.y = 1.6;
      this.beam.scale.set(l.L * go, l.W * 0.42 * fat * (0.5 + 0.5 * hold), l.W * 0.42 * fat * (0.5 + 0.5 * hold));
      this.beamCore.scale.set(l.L * go, l.W * 0.12 * fat * hold, l.W * 0.12 * fat * hold);
      op(this.beam, 0.45 * hold); op(this.beamCore, 1.0 * hold);
      const s1 = easeOut(clamp01(s / 0.45)), s2 = easeOut(clamp01((s - 0.08) / 0.9));
      this.shock.position.y = 0.1; this.shock.scale.setScalar(2 + 22 * s1); op(this.shock, 1.2 * (1 - s1));
      this.shock2.position.y = 0.1; this.shock2.scale.setScalar(2 + 34 * s2); op(this.shock2, s > 0.08 ? 0.9 * (1 - s2) : 0);
      const b = clamp01(1 - s / 0.3);
      this.bulb.position.y = 1.6; this.bulb.scale.set(2 + 3 * (1 - b), 1.5 + 2 * (1 - b), 2 + 3 * (1 - b)); op(this.bulb, 0.8 * b);
    }
    return true;
  }
  disposeOwn(): void { this.strip.dispose(); }
  private end(): boolean { this.active = false; this.root.visible = false; return false; }
}

/* ───── 땅속에서 솟는 화살촉들 (InstancedMesh 하나) ───── */
interface Spike { x: number; y: number; z: number; dir: number; delay: number; age: number; h: number; r: number; tilt: number; on: boolean; hot: boolean }
class Spikes {
  readonly mesh: THREE.InstancedMesh;
  private list: Spike[] = [];
  private head = 0;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private p = new THREE.Vector3(); private sc = new THREE.Vector3(); private e = new THREE.Euler(0, 0, 0, 'YXZ');
  private c = new THREE.Color();
  constructor() {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    this.mesh = new THREE.InstancedMesh(G().spike, mat, SPIKE_MAX);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SPIKE_MAX * 3), 3);
    this.mesh.count = 0; this.mesh.frustumCulled = false;
    for (let i = 0; i < SPIKE_MAX; i++) this.list.push({ x: 0, y: 0, z: 0, dir: 0, delay: 0, age: 0, h: 1, r: 1, tilt: 0, on: false, hot: false });
  }
  get busy(): boolean { return this.list.some((s) => s.on); }
  add(x: number, y: number, z: number, dir: number, delay: number, h: number, r: number, tilt: number, hot: boolean): void {
    const s = this.list[this.head]; this.head = (this.head + 1) % SPIKE_MAX;
    s.x = x; s.y = y; s.z = z; s.dir = dir; s.delay = delay; s.age = 0; s.h = h; s.r = r; s.tilt = tilt; s.on = true; s.hot = hot;
  }
  tick(dt: number): void {
    let n = 0;
    for (const s of this.list) {
      if (!s.on) continue;
      s.age += dt;
      const a = s.age - s.delay;
      if (a >= 1.4) { s.on = false; continue; }
      if (a < 0) continue;
      // 0.09초 만에 땅을 뚫고 솟구쳤다가, 남았다가, 땅속으로 가라앉으며 흐려진다
      const up = easeOut(clamp01(a / 0.09));
      const sink = clamp01((a - 0.8) / 0.6);   // 엔진 화면 번쩍임이 가신 뒤에도 서 있게
      const rise = up - 0.8 * sink * sink;
      const k = clamp01(1 - sink);
      // 앞으로 비스듬히 (선 방향으로 tilt 만큼 기운다)
      this.e.set(0, -s.dir, -s.tilt, 'YXZ');
      this.q.setFromEuler(this.e);
      const H = s.h * (0.3 + 0.7 * rise);
      this.m.compose(this.p.set(s.x, s.y - 0.6 + 0.6 * rise, s.z), this.q, this.sc.set(s.r * (0.6 + 0.4 * up), H, s.r * (0.6 + 0.4 * up)));
      this.mesh.setMatrixAt(n, this.m);
      const flash = 1 + 1.6 * clamp01(1 - a / 0.15);
      const col = s.hot ? WHITE : TEAL;
      this.mesh.setColorAt(n, this.c.setRGB(col.r * 1.6 * k * flash, col.g * 1.6 * k * flash, col.b * 1.6 * k * flash));
      n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  dispose(): void { this.mesh.dispose(); }
}

export class TeresUlt implements UltVfx {
  readonly group = new THREE.Group();
  kick = 0;
  private rigs: Rig[] = [];
  private spikes: Spikes | null = null;
  private parts: CParts | null = null;
  private lastT = -1;
  private seq = 0;
  private seen = new Set<string>();
  private moteAt = 0;
  private ends = new Map<string, Vec2>();
  private ln: Line = { ax: 0, az: 0, ay: 0, ex: 0, ez: 0, L: 1, dir: 0, W: 7 };

  private busy(): boolean {
    return this.rigs.some((r) => r.active) || (this.spikes?.busy ?? false) || (this.parts?.size ?? 0) > 0;
  }

  update(s: BattleState, ctx: VfxCtx): void {
    let any = false;
    if (s.ultRuns) for (const r of s.ultRuns) if (r.kind === 'abyssShot') { any = true; break; }
    if (!any && !this.busy()) { this.lastT = -1; return; }
    const t = s.time, dt = this.lastT < 0 ? 0 : Math.max(0, Math.min(0.1, t - this.lastT));
    this.lastT = t;
    this.seen.clear();
    for (const r of s.ultRuns ?? []) {
      if (r.kind !== 'abyssShot') continue;
      const key = `${r.uid}:${r.start}`;
      this.seen.add(key);
      const line = this.lineOf(s, r, key, ctx);
      let rig = this.rigs.find((x) => x.active && x.key === key);
      if (!rig) {
        rig = this.rigs.find((x) => !x.active) ?? this.newRig();
        rig.begin(key, r, line);
        this.kick += 0.15;
      } else rig.setLine(line);
      // 균열에서 심연의 빛 알갱이가 솟아 테레스에게 빨려 든다
      const k = clamp01((t - r.start) / Math.max(0.01, r.fire - r.start));
      this.moteAt += dt * (ctx.heavy ? 40 : 20) * (0.4 + k);
      while (this.moteAt >= 1) { this.moteAt -= 1; this.mote(line, k, ctx); }
    }
    for (const rig of this.rigs) {
      if (!rig.active) continue;
      if (rig.shot < 0 && rig.broke < 0 && !this.seen.has(rig.key)) {
        // 끝났다: 쏘았는가(테레스가 살아 있고 쏠 때가 되었거나 화살 탄환이 보인다), 끊겼는가
        const shotSeen = s.projectiles.some((p) => p.ownerUid === rig.uid && p.def.style === 'rail' && p.def.color === SHOT_COLOR);
        const alive = s.units.some((u) => u.uid === rig.uid && u.hp > 0);
        if (shotSeen || (alive && t >= rig.fire - 0.05)) this.shoot(rig, ctx); else rig.broke = 0;
        this.ends.delete(rig.key);
      }
      rig.tick(dt, t, ctx.ground);
    }
    this.spikes?.tick(dt);
    this.parts?.tick(dt);
  }

  dispose(): void {
    this.parts?.dispose(); this.parts = null;
    this.spikes?.dispose(); this.spikes = null;
    for (const m of matsOf(this.group)) { const map = (m as THREE.MeshBasicMaterial).map; if (map?.userData.own) map.dispose(); m.dispose(); }
    for (const r of this.rigs) r.disposeOwn();
  }

  private newRig(): Rig { const r = new Rig(); this.rigs.push(r); drapeFlat(r.root); this.group.add(r.root); return r; }
  private part(): CParts {
    if (!this.parts) { this.parts = new CParts(G().mote, 260); this.group.add(this.parts.mesh); }
    return this.parts;
  }
  private spk(): Spikes {
    if (!this.spikes) { this.spikes = new Spikes(); this.group.add(this.spikes.mesh); }
    return this.spikes;
  }

  /** 선 끝: 엔진 조준선 탄환 → 작전 지도 끝 → 3000px */
  private lineOf(s: BattleState, r: AbyssRun, key: string, ctx: VfxCtx): Line {
    let end = this.ends.get(key);
    if (!end) {
      for (const p of s.projectiles) if (p.ownerUid === r.uid && p.def.style === 'rail' && (p.def.color === AIM_COLOR || p.def.color === SHOT_COLOR)) { end = { x: p.pos.x, y: p.pos.y }; break; }
      if (!end) {
        const map = missionById.get(s.missionId)?.map;
        const cx = Math.cos(r.dir), cy = Math.sin(r.dir);
        let tt = 3000;
        if (map) {
          tt = Infinity;
          if (cx > 1e-6) tt = Math.min(tt, (map.width - r.anchor.x) / cx); else if (cx < -1e-6) tt = Math.min(tt, -r.anchor.x / cx);
          if (cy > 1e-6) tt = Math.min(tt, (map.height - r.anchor.y) / cy); else if (cy < -1e-6) tt = Math.min(tt, -r.anchor.y / cy);
          if (!Number.isFinite(tt) || tt < 0) tt = 3000;
        }
        end = { x: r.anchor.x + cx * tt, y: r.anchor.y + cy * tt };
      } else this.ends.set(key, end);
    }
    const l = this.ln;
    l.ax = r.anchor.x * K; l.az = r.anchor.y * K; l.ay = ctx.ground(l.ax, l.az);
    l.ex = end.x * K; l.ez = end.y * K;
    l.L = Math.max(1, Math.hypot(l.ex - l.ax, l.ez - l.az));
    l.dir = r.dir; l.W = Math.max(2, r.width * K);
    return l;
  }

  private mote(l: Line, k: number, ctx: VfxCtx): void {
    const j = this.seq++;
    const P = this.part();
    const p = P.take();
    // 균열 위 아무 자리 (앞쪽은 조금 덜)
    const f = Math.min(1, 0.04 + Math.pow(hash(j), 1.6) * Math.min(1, k * 1.15 + 0.05));
    const d = Math.min(l.L, 60) * f + (l.L > 60 ? (l.L - 60) * Math.max(0, f - 0.7) : 0);
    const side = (hash(j + 1) - 0.5) * l.W * 0.6;
    const cx = Math.cos(l.dir), cz = Math.sin(l.dir);
    const x = l.ax + cx * d - cz * side, z = l.az + cz * d + cx * side;
    const y = ctx.ground(x, z) + 0.1;
    p.x = x; p.y = y; p.z = z;
    // 솟구친 뒤 테레스 쪽으로 끌려온다 (가까운 것만 끝까지 닿는다)
    const life = 0.8 + 0.6 * hash(j + 2);
    const pull = d < 25 ? 1 : 0.35;
    p.vx = (l.ax - x) / life * pull; p.vz = (l.az - z) / life * pull;
    p.vy = 4 + 6 * hash(j + 3); p.g = 3; p.drag = 0.3;
    p.life = life; p.s = 0.3 + 0.25 * hash(j + 4); p.stretch = 2.6;
    const c = j % 4 === 0 ? WHITE : TEAL;
    const b = 1.2 + 0.8 * k;
    p.r = c.r * b; p.gg = c.g * b; p.b = c.b * b;
  }

  /** 쏜다: 화살빛 + 선을 따라 솟구치는 화살촉 + 흙·빛 조각 */
  private shoot(rig: Rig, ctx: VfxCtx): void {
    rig.shot = 0;
    const l = rig.line;
    const cx = Math.cos(l.dir), cz = Math.sin(l.dir);
    const S2 = this.spk();
    const gap = ctx.heavy ? 2.2 : 3.6;
    const n = Math.min(Math.floor(l.L / gap), SPIKE_MAX - 4);
    const speed = 260;                    // 화살촉 물결이 앞으로 달려 나가는 빠르기 (m/s)
    for (let i = 0; i < n; i++) {
      const j = this.seq++;
      const d = 3 + (i + hash(j) * 0.6) * (l.L - 3) / Math.max(1, n);
      const side = (hash(j + 1) - 0.5) * l.W * 0.9;
      const x = l.ax + cx * d - cz * side, z = l.az + cz * d + cx * side;
      const big = i % 5 === 0;
      S2.add(x, ctx.ground(x, z), z, l.dir, d / speed + 0.03 * hash(j + 2), (big ? 5.5 : 3) + 2.2 * hash(j + 3), big ? 0.75 : 0.42 + 0.2 * hash(j + 4), 0.5 + 0.35 * hash(j + 5), big);
    }
    // 테레스 둘레에 크게 솟는 화살촉 왕관
    for (let i = 0; i < 4; i++) {
      const a = l.dir + (i - 1.5) * 0.5;
      const x = l.ax + Math.cos(a) * 2.5, z = l.az + Math.sin(a) * 2.5;
      S2.add(x, ctx.ground(x, z), z, a, 0.02 * i, 7, 0.9, 0.7, true);
    }
    // 선을 따라 튀는 흙·빛 조각
    const P = this.part();
    const m = ctx.heavy ? 90 : 45;
    for (let i = 0; i < m; i++) {
      const j = this.seq++;
      const d = hash(j) * l.L;
      const side = (hash(j + 1) - 0.5) * l.W;
      const x = l.ax + cx * d - cz * side, z = l.az + cz * d + cx * side;
      const p = P.take();
      p.x = x; p.y = ctx.ground(x, z) + 0.2; p.z = z;
      const out = (hash(j + 2) - 0.5) * 8;
      p.vx = cx * (6 + 10 * hash(j + 3)) - cz * out; p.vz = cz * (6 + 10 * hash(j + 3)) + cx * out; p.vy = 7 + 9 * hash(j + 4);
      p.g = 18; p.drag = 1.2; p.life = 0.6 + 0.5 * hash(j + 5); p.delay = d / 260;
      p.s = 0.35 + 0.3 * hash(j + 6); p.stretch = 1.6;
      const c = i % 3 === 0 ? WHITE : i % 3 === 1 ? TEAL : DEEP;
      p.r = c.r * 1.7; p.gg = c.g * 1.7; p.b = c.b * 1.7;
    }
    this.kick += 0.7;
  }
}
