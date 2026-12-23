/**
 * 5.26 아우레아 궁극기 「최후의 저울」 입체 연출 (그림만: 담는 양·때·과녁은 엔진 그대로)
 *
 *  · 펼침      : 내 병력 한가운데 하늘에 흰 금빛 거대한 천칭이 내려선다. 등 뒤에는 눈금 새긴 하늘빛 저울판(세로로 선 원)이 돌며 펼쳐지고,
 *                받침 기둥 아래로 심판의 빛줄기가 땅까지 드리운다. 천칭은 늘 화면 쪽을 향한다.
 *  · 담기      : 내 병력이 피해를 받을 때마다(run.stored 가 늘 때) 다친 병력에게서 빛 알갱이가 솟아 왼쪽 접시로 빨려 든다.
 *                접시 속 빛 구슬이 차오르고(stored/cap), 왼쪽 접시가 그만큼 기울어 내려간다.
 *  · 심판      : 끝나는 순간 저울대가 반대쪽으로 확 넘어가며 왼쪽 구슬이 터지고, 오른쪽 접시에서 과녁마다 빛줄기가 뻗어
 *                땅에 빛의 칼날이 꽂힌다 (엔진이 남긴 빛줄기 탄환 자리 그대로). 큰 고리가 퍼지고 천칭은 부풀며 사라진다.
 *  엑스마키나(누운 금빛 톱니 해바퀴·하늘에서 내리꽂는 빛기둥)와 달리: 선 저울과 눈금판, 접시에서 옆으로 뻗는 빛줄기, 내리꽂히는 칼날.
 *
 * 성능: 천칭은 쓰는 쪽(player/allyAI)마다 하나를 만들어 두고 돌려 쓴다. 빛줄기·칼날은 미리 만든 칸(24)을 돌려 쓴다.
 */
import { drapeFlat } from '../drape';
import * as THREE from 'three';
import type { BattleState, UnitState } from '../../engine/types';
import { SCALES_LIGHT } from '../../engine/aurea';
import { unitById } from '../../data/registry';
import { K, S, clamp01, easeOut, glowMat } from '../skillVfx';
import { CParts, cTex, hash, matsOf, onTop, op } from './cKit';
import type { UltVfx, VfxCtx } from './types';

type ScalesRun = Extract<NonNullable<BattleState['ultRuns']>[number], { kind: 'lastScales' }>;
type Who = ScalesRun['who'];

const GOLD = new THREE.Color(0xffe2a0);
const GOLD_DEEP = new THREE.Color(0xb98a32);
const WHITE = new THREE.Color(0xfffaf0);
const SKYB = new THREE.Color(0xcfe6ff);

/** 천칭 받침점 높이(m, 땅 위) */
const H = 21;
/** 저울대 반 길이(m) */
const ARM = 11;
/** 접시가 매달린 깊이(m) */
const HANG = 6.5;
/** 빛줄기·칼날 칸 수 */
const BOLT_MAX = 24;
/** 심판 뒤 남는 시간(초) */
const VERDICT_LIFE = 2.2;
/** 빛줄기·칼날 하나가 남는 시간(초) */
const BOLT_LIFE = 1.6;
/** 천칭을 카메라 눈길 쪽으로 당기는 정도 (0 = 받침점 바로 위, 1 = 받침점과 겹쳐 보임) */
const SIGHT = 0.55;

/* ───── 그림 ───── */
let tex: { dial: THREE.Texture | null; blade: THREE.Texture | null; seal: THREE.Texture | null } | null = null;
function T() {
  if (tex) return tex;
  tex = {
    // 세로로 선 저울판: 바깥 테 + 눈금(긴 것·짧은 것) + 안쪽 테 + 위쪽 반달 눈금 띠
    dial: cTex(512, 512, (g) => {
      const c = 256;
      g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round';
      const glow = g.createRadialGradient(c, c, c * 0.5, c, c, c);
      glow.addColorStop(0, 'rgba(255,255,255,0)'); glow.addColorStop(0.85, 'rgba(255,255,255,0.12)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = glow; g.fillRect(0, 0, 512, 512); g.fillStyle = '#fff';
      g.lineWidth = 5; g.beginPath(); g.arc(c, c, c * 0.95, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 2; g.beginPath(); g.arc(c, c, c * 0.88, 0, Math.PI * 2); g.stroke();
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * Math.PI * 2, long = i % 6 === 0;
        g.lineWidth = long ? 4 : 1.6;
        const r0 = c * (long ? 0.74 : 0.8), r1 = c * 0.88;
        g.beginPath(); g.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0); g.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1); g.stroke();
        if (long) { g.beginPath(); g.arc(c + Math.cos(a) * c * 0.68, c + Math.sin(a) * c * 0.68, 4.5, 0, Math.PI * 2); g.fill(); }
      }
      g.lineWidth = 2.5; g.beginPath(); g.arc(c, c, c * 0.6, 0, Math.PI * 2); g.stroke();
      // 가운데 가면: 눈구멍 둘을 낸 아몬드 꼴 (아우레아의 가면)
      g.lineWidth = 3;
      g.beginPath(); g.ellipse(c, c, c * 0.26, c * 0.34, 0, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.ellipse(c - c * 0.1, c - c * 0.04, c * 0.07, c * 0.03, -0.25, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(c + c * 0.1, c - c * 0.04, c * 0.07, c * 0.03, 0.25, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(c, c + c * 0.05); g.lineTo(c, c + c * 0.24); g.stroke();
    }),
    // 빛의 칼날: 위로 가늘어지는 마름모 (가운데 흰 심지)
    blade: cTex(64, 256, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(32, 0); g.lineTo(58, 200); g.lineTo(32, 256); g.lineTo(6, 200); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,1)'; g.fillRect(29, 60, 6, 196);
    }),
    // 바닥 심판 인장: 두 겹 원 + 저울 눈금 + 네 갈래 십자
    seal: cTex(256, 256, (g) => {
      const c = 128;
      g.strokeStyle = '#fff'; g.lineCap = 'round';
      g.lineWidth = 4; g.beginPath(); g.arc(c, c, c * 0.94, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 2; g.beginPath(); g.arc(c, c, c * 0.8, 0, Math.PI * 2); g.stroke();
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        g.lineWidth = i % 9 === 0 ? 4 : 1.5;
        g.beginPath(); g.moveTo(c + Math.cos(a) * c * 0.8, c + Math.sin(a) * c * 0.8); g.lineTo(c + Math.cos(a) * c * 0.94, c + Math.sin(a) * c * 0.94); g.stroke();
      }
      g.lineWidth = 2.5;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        g.beginPath(); g.moveTo(c + Math.cos(a) * c * 0.2, c + Math.sin(a) * c * 0.2); g.lineTo(c + Math.cos(a) * c * 0.74, c + Math.sin(a) * c * 0.74); g.stroke();
      }
    }),
  };
  return tex;
}

let geo: { box: THREE.BoxGeometry; flat: THREE.PlaneGeometry; vflat: THREE.PlaneGeometry; bowl: THREE.SphereGeometry; torus: THREE.TorusGeometry; mote: THREE.BufferGeometry; diamond: THREE.OctahedronGeometry } | null = null;
function G() {
  if (geo) return geo;
  geo = {
    box: new THREE.BoxGeometry(1, 1, 1),
    flat: new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    vflat: new THREE.PlaneGeometry(2, 2),
    // 아래로 오목한 접시: 반구를 뒤집어 납작하게
    bowl: new THREE.SphereGeometry(1, 24, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    torus: new THREE.TorusGeometry(1, 0.06, 6, 48).rotateX(Math.PI / 2),
    mote: new THREE.OctahedronGeometry(1, 0).scale(0.22, 1, 0.22),
    diamond: new THREE.OctahedronGeometry(1, 0),
  };
  return geo;
}

/* ───── 접시 하나 (사슬 셋 + 오목한 접시 + 테 + 안의 빛 구슬) ───── */
class Pan {
  readonly root = new THREE.Group();
  readonly chains: THREE.Mesh[] = [];
  readonly bowl: THREE.Mesh; readonly rim: THREE.Mesh; readonly orb: THREE.Mesh; readonly orbHot: THREE.Mesh;
  constructor() {
    const sh = S(), g = G();
    const chainMat = new THREE.MeshBasicMaterial({ color: GOLD_DEEP, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const m = new THREE.Mesh(sh.col, chainMat);
      // 매단 점(0,0,0) → 접시 테로 내려가는 가는 줄
      const dx = Math.cos(a) * 3, dz = Math.sin(a) * 3;
      const L = Math.hypot(dx, HANG, dz);
      m.position.set(dx, -HANG, dz);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-dx, HANG, -dz).normalize());
      m.scale.set(0.07, L, 0.07);
      this.chains.push(m);
    }
    this.bowl = new THREE.Mesh(g.bowl, new THREE.MeshBasicMaterial({ color: GOLD_DEEP, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
    this.bowl.scale.set(3.2, 1.1, 3.2); this.bowl.position.y = -HANG;
    this.rim = new THREE.Mesh(g.torus, glowMat(WHITE));
    this.rim.scale.setScalar(3.2); this.rim.position.y = -HANG;
    this.orb = new THREE.Mesh(sh.ball, glowMat(GOLD));
    this.orbHot = new THREE.Mesh(sh.ball, glowMat(WHITE));
    this.orb.position.y = this.orbHot.position.y = -HANG + 0.2;
    this.root.add(this.bowl, this.rim, this.orb, this.orbHot, ...this.chains);
  }
}

/* ───── 천칭 한 벌 ───── */
class Scales {
  readonly root = new THREE.Group();
  readonly face = new THREE.Group();     // 화면 쪽을 보게 돌리는 판
  readonly beamPivot = new THREE.Group();
  readonly left = new Pan(); readonly right = new Pan();
  private beam: THREE.Mesh; private beamCore: THREE.Mesh; private post: THREE.Mesh; private crown: THREE.Mesh; private gem: THREE.Mesh;
  private dial: THREE.Mesh; private dialGlow: THREE.Mesh; private col: THREE.Mesh; private colCore: THREE.Mesh;
  private floor: THREE.Mesh; private seal: THREE.Mesh; private needle: THREE.Mesh;
  /** 돌아가는 상태 */
  run: ScalesRun | null = null;
  key = '';
  x = 0; z = 0; gy = 0;
  tilt = 0; tiltV = 0;
  fill = 0; lastStored = 0;
  verdict = -1;          // 심판 뒤 흐른 시간 (-1 = 아직)
  hit = 0;               // 심판 섬광 세기
  age = 0;
  active = false;
  constructor() {
    const sh = S(), t = T(), g = G();
    const solid = (c: THREE.Color) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false });
    this.beam = new THREE.Mesh(g.box, solid(GOLD_DEEP));
    this.beam.scale.set(ARM * 2, 0.55, 0.55);
    this.beamCore = new THREE.Mesh(g.box, glowMat(GOLD));
    this.beamCore.scale.set(ARM * 2 + 0.4, 0.3, 0.7);
    this.needle = new THREE.Mesh(g.diamond, glowMat(WHITE));
    this.needle.scale.set(0.35, 2.6, 0.16); this.needle.position.y = 3;
    this.left.root.position.x = -ARM; this.right.root.position.x = ARM;
    this.beamPivot.add(this.beam, this.beamCore, this.needle, this.left.root, this.right.root);
    this.post = new THREE.Mesh(sh.col, glowMat(GOLD, sh.fade));
    this.post.rotation.x = Math.PI; this.post.scale.set(0.35, 9, 0.35);
    this.crown = new THREE.Mesh(g.diamond, glowMat(WHITE));
    this.crown.scale.set(1.1, 1.6, 1.1); this.crown.position.y = 0.2;
    this.gem = new THREE.Mesh(sh.ball, glowMat(SKYB));
    this.gem.scale.setScalar(2.6);
    this.dial = new THREE.Mesh(g.vflat, solid(GOLD_DEEP)); (this.dial.material as THREE.MeshBasicMaterial).map = t.dial; (this.dial.material as THREE.MeshBasicMaterial).side = THREE.DoubleSide;
    this.dialGlow = new THREE.Mesh(g.vflat, glowMat(SKYB, t.dial));
    this.dial.position.z = this.dialGlow.position.z = -1.2;
    this.face.add(this.dial, this.dialGlow, this.post, this.gem, this.crown, this.beamPivot);
    // 받침 아래로 땅까지 드리우는 심판의 빛 (화면 쪽으로 돌리지 않는다)
    this.col = new THREE.Mesh(sh.col, glowMat(GOLD, sh.fade));
    this.colCore = new THREE.Mesh(sh.col, glowMat(WHITE, sh.fade));
    this.floor = new THREE.Mesh(sh.disc, glowMat(GOLD, sh.soft));
    this.seal = new THREE.Mesh(g.flat, glowMat(GOLD, t.seal));
    onTop(this.floor, this.seal);
    this.root.add(this.face, this.col, this.colCore, this.floor, this.seal);
    this.root.visible = false;
  }
  /** 왼쪽·오른쪽 접시가 지금 있는 자리(장면 좌표) */
  panWorld(right: boolean, out: THREE.Vector3): THREE.Vector3 {
    const p = right ? this.right : this.left;
    p.orb.getWorldPosition(out);
    return out;
  }
  start(r: ScalesRun, key: string): void {
    this.run = r; this.key = key; this.active = true; this.root.visible = true;
    this.tilt = 0; this.tiltV = 0; this.fill = 0; this.lastStored = 0; this.verdict = -1; this.hit = 0; this.age = 0;
  }
  /** 한 그림. 끝났으면 false */
  private up = new THREE.Vector3(0, 1, 0); private dv = new THREE.Vector3();
  tick(dt: number, t: number, cam: THREE.Vector3): boolean {
    this.age += dt;
    const r = this.run!;
    let open = easeOut(clamp01(this.age / 0.8));
    let fade = 1;
    if (this.verdict >= 0) {
      this.verdict += dt;
      fade = clamp01(1 - (this.verdict - 0.7) / (VERDICT_LIFE - 0.7));
      open = 1 + 0.25 * easeOut(clamp01((this.verdict - 0.6) / 1.2));
      if (this.verdict >= VERDICT_LIFE) { this.root.visible = false; this.active = false; return false; }
    }
    this.hit = Math.max(0, this.hit - dt * 2.2);
    // 기울기: 왼쪽 접시가 담은 만큼 내려간다 (심판 때는 반대로 확 넘어갔다 흔들리며 돌아온다)
    const want = this.verdict >= 0 ? -0.05 : 0.42 * this.fill + 0.03 * Math.sin(t * 1.7);
    const kSpring = 26, damp = 5.5;
    this.tiltV += ((want - this.tilt) * kSpring - this.tiltV * damp) * dt;
    this.tilt += this.tiltV * dt;
    // 하늘 자리: 받침점(병력 한가운데) 바로 위와, 카메라가 그 자리를 보는 눈길 위의 같은 높이 사이 (화면 안에 들게)
    const y = H + 6 * (1 - open);   // 위에서 내려선다
    const lift = Math.max(1, cam.y - this.gy);
    const f = SIGHT * Math.min(1, y / lift);
    this.root.position.set(this.x, this.gy, this.z);
    this.face.position.set((cam.x - this.x) * f, y, (cam.z - this.z) * f);
    this.face.rotation.y = Math.atan2(cam.x - this.x, cam.z - this.z);
    this.face.scale.setScalar(Math.max(0.001, open));
    this.beamPivot.rotation.z = this.tilt;
    // 접시는 늘 곧게 매달린다
    this.left.root.rotation.z = -this.tilt; this.right.root.rotation.z = -this.tilt;
    const pulse = 0.9 + 0.1 * Math.sin(t * 4);
    op(this.beam, 0.95 * fade); op(this.beamCore, (0.22 + 0.6 * this.hit) * pulse * fade);
    op(this.needle, (0.5 + this.hit) * fade);
    op(this.post, 0.35 * fade); op(this.crown, (0.5 + this.hit) * fade);
    this.gem.position.y = 0;
    op(this.gem, (0.1 + 0.25 * this.hit) * fade);
    const dialK = easeOut(clamp01(this.age / 1.1));
    this.dial.scale.setScalar(9.5 * dialK); this.dialGlow.scale.setScalar(9.5 * dialK);
    this.dial.rotation.z = this.dialGlow.rotation.z = (1 - dialK) * 2.5 + t * 0.12;
    op(this.dial, 0.5 * fade); op(this.dialGlow, (0.18 + 0.45 * this.hit) * pulse * fade);
    for (const p of [this.left, this.right]) {
      for (const c of p.chains) op(c, 0.9 * fade);
      op(p.bowl, 0.6 * fade); op(p.rim, (0.35 + 0.8 * this.hit) * fade);
    }
    // 왼쪽 접시의 빛 구슬: 담은 만큼 커진다. 심판 때 터져 사라진다
    const orbK = this.verdict >= 0 ? this.fill * clamp01(1 - this.verdict / 0.25) : this.fill;
    const orbR = 0.3 + 2.4 * Math.sqrt(orbK);
    this.left.orb.scale.setScalar(orbR * 1.35); op(this.left.orb, (orbK > 0.001 ? 0.4 : 0) * pulse * fade);
    this.left.orbHot.scale.setScalar(orbR * 0.75); op(this.left.orbHot, (orbK > 0.001 ? 0.8 : 0) * fade);
    // 오른쪽 접시는 심판 때 환해진다
    const rk = this.verdict >= 0 ? clamp01(1 - this.verdict / 0.9) : 0;
    this.right.orb.scale.setScalar(1 + 1.4 * rk); op(this.right.orb, 0.35 * rk);
    this.right.orbHot.scale.setScalar(0.5 + 0.8 * rk); op(this.right.orbHot, 0.7 * rk);
    // 땅으로 드리우는 빛과 바닥 인장
    // 받침 → 땅(병력 한가운데)으로 비스듬히 드리우는 빛
    this.dv.copy(this.face.position).setY(this.face.position.y - 4);
    const colH = this.dv.length();
    this.col.quaternion.setFromUnitVectors(this.up, this.dv.normalize()); this.colCore.quaternion.copy(this.col.quaternion);
    this.col.position.set(0, 0, 0); this.colCore.position.set(0, 0, 0);
    this.col.scale.set(2.4 * open, colH, 2.4 * open); op(this.col, (0.08 + 0.2 * this.hit) * fade);
    this.colCore.scale.set(0.55 * open, colH, 0.55 * open); op(this.colCore, (0.18 + 0.5 * this.hit) * fade);
    this.floor.position.set(0, 0.05, 0); this.floor.scale.setScalar(10 * open); op(this.floor, (0.15 + 0.5 * this.hit) * fade);
    this.seal.position.set(0, 0.07, 0); this.seal.scale.setScalar(9 * open + 3 * this.hit); this.seal.rotation.y = -t * 0.3;
    op(this.seal, (0.4 + 0.6 * this.hit) * fade);
    void r;
    return true;
  }
}

/* ───── 심판의 빛줄기 하나: 오른쪽 접시 → 과녁, 땅에 꽂히는 칼날, 바닥 고리 ───── */
class Bolt {
  readonly root = new THREE.Group();
  age = 9;
  private ray = new THREE.Group(); private rayCore: THREE.Mesh; private rayGlow: THREE.Mesh;
  private blade: THREE.Mesh; private blade2: THREE.Mesh; private ring: THREE.Mesh; private ring2: THREE.Mesh; private floor: THREE.Mesh;
  private from = new THREE.Vector3(); private to = new THREE.Vector3(); private delay = 0;
  private tmp = new THREE.Vector3(); private up = new THREE.Vector3(0, 1, 0);
  constructor() {
    const sh = S(), t = T();
    this.rayCore = new THREE.Mesh(sh.col, glowMat(WHITE));
    this.rayGlow = new THREE.Mesh(sh.col, glowMat(GOLD));
    this.ray.add(this.rayCore, this.rayGlow);
    // 칼날 몸은 보통 섞기 금빛(눈밭 위에서도 또렷), 그 위에 덧칠 흰 빛을 한 겹
    this.blade = new THREE.Mesh(G().vflat, new THREE.MeshBasicMaterial({ color: GOLD_DEEP, map: t.blade, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
    this.blade2 = new THREE.Mesh(G().vflat, glowMat(WHITE, t.blade));
    this.blade2.position.z = 0.05;
    this.ring = new THREE.Mesh(sh.ring, glowMat(GOLD, sh.halo));
    this.ring2 = new THREE.Mesh(sh.thin, glowMat(GOLD));
    this.floor = new THREE.Mesh(sh.disc, glowMat(GOLD, sh.soft));
    onTop(this.ring, this.ring2, this.floor);
    this.root.add(this.ray, this.blade, this.blade2, this.ring, this.ring2, this.floor);
    this.root.visible = false;
  }
  get live(): boolean { return this.age < BOLT_LIFE + this.delay; }
  start(from: THREE.Vector3, to: THREE.Vector3, delay: number): void {
    this.from.copy(from); this.to.copy(to); this.delay = delay; this.age = 0; this.root.visible = true;
  }
  tick(dt: number): void {
    if (!this.root.visible) return;
    this.age += dt;
    const a = this.age - this.delay;
    if (a >= BOLT_LIFE) { this.root.visible = false; return; }
    if (a < 0) { this.root.children.forEach((c) => { c.visible = false; }); return; }
    this.root.children.forEach((c) => { c.visible = true; });
    // 접시 → 과녁 빛줄기: 0.08초 만에 뻗고, 0.35초 머문 뒤 가늘어지며 사라진다
    const reach = easeOut(clamp01(a / 0.08));
    const hold = clamp01(1 - (a - 0.75) / 0.4);   // 엔진 화면 번쩍임이 가신 뒤에도 보이게 오래 머문다
    this.tmp.subVectors(this.to, this.from);
    const L = this.tmp.length() * reach;
    this.ray.position.copy(this.from);
    this.ray.quaternion.setFromUnitVectors(this.up, this.tmp.normalize());
    this.rayCore.scale.set(0.16 * (0.4 + 0.6 * hold), L, 0.16 * (0.4 + 0.6 * hold)); op(this.rayCore, 0.9 * hold);
    this.rayGlow.scale.set(0.5 * (0.6 + 0.4 * hold), L, 0.5 * (0.6 + 0.4 * hold)); op(this.rayGlow, 0.3 * hold);
    // 칼날: 위에서 내리꽂혀 땅에 박혔다가 사라진다
    const d = easeOut(clamp01((a - 0.04) / 0.12));
    const bk = clamp01(1 - (a - 1.0) / 0.6);
    const bh = 10;
    for (const m of [this.blade, this.blade2]) {
      m.position.set(this.to.x, this.to.y + bh * 0.5 - 1.5 + 10 * (1 - d) - 3 * (1 - bk), this.to.z + (m === this.blade2 ? 0.05 : 0));
      m.scale.set(m === this.blade2 ? 0.8 : 1.3, bh * 0.5, 1);
    }
    op(this.blade, (a > 0.04 ? 0.95 : 0) * bk); op(this.blade2, (a > 0.04 ? 0.9 : 0) * bk);
    const h = a - 0.15;
    const s1 = easeOut(clamp01(h / 0.5));
    this.ring.position.set(this.to.x, this.to.y + 0.06, this.to.z);
    this.ring.scale.setScalar(0.5 + 5.5 * s1); op(this.ring, h > 0 ? 1.1 * (1 - s1) : 0);
    // 늦게 한 번 더: 번쩍임이 가신 뒤 칼날 둘레에 금빛 고리
    const s2 = easeOut(clamp01((a - 0.55) / 0.6));
    this.ring2.position.set(this.to.x, this.to.y + 0.07, this.to.z);
    this.ring2.scale.setScalar(0.8 + 3.2 * s2); op(this.ring2, a > 0.55 ? 1.0 * (1 - s2) : 0);
    this.floor.position.set(this.to.x, this.to.y + 0.05, this.to.z);
    this.floor.scale.setScalar(3.2); op(this.floor, h > 0 ? 0.3 * clamp01(1 - h / 1.3) : 0);
  }
}

/* ───── 심판 고리: 천칭 아래에서 크게 퍼진다 ───── */
class Wave {
  readonly root = new THREE.Group();
  age = 9;
  private w1: THREE.Mesh; private w2: THREE.Mesh;
  constructor() {
    const sh = S();
    this.w1 = new THREE.Mesh(sh.ring, glowMat(WHITE, sh.halo));
    this.w2 = new THREE.Mesh(sh.thin, glowMat(GOLD));
    onTop(this.w1, this.w2);
    this.root.add(this.w1, this.w2);
    this.root.visible = false;
  }
  start(x: number, y: number, z: number): void { this.root.position.set(x, y + 0.08, z); this.age = 0; this.root.visible = true; }
  tick(dt: number): void {
    if (!this.root.visible) return;
    this.age += dt;
    const a = this.age;
    if (a > 1.6) { this.root.visible = false; return; }
    const k1 = easeOut(clamp01(a / 0.9)), k2 = easeOut(clamp01((a - 0.15) / 1.4));
    this.w1.scale.setScalar(3 + 38 * k1); op(this.w1, 1.1 * (1 - k1));
    this.w2.scale.setScalar(3 + 52 * k2); op(this.w2, a > 0.15 ? 0.9 * (1 - k2) : 0);
  }
}

const isStructure = (u: UnitState): boolean => !!unitById.get(u.defId)?.tags.includes('structure');

export class AureaUlt implements UltVfx {
  readonly group = new THREE.Group();
  kick = 0;
  private rigs: Scales[] = [];
  private bolts: Bolt[] = [];
  private waves: Wave[] = [];
  private parts: CParts | null = null;
  private lastT = -1;
  private seq = 0;
  private v = new THREE.Vector3(); private v2 = new THREE.Vector3(); private camP = new THREE.Vector3();
  private seen = new Set<string>();

  private busy(): boolean {
    return this.rigs.some((r) => r.active) || this.bolts.some((b) => b.live) || this.waves.some((w) => w.root.visible) || (this.parts?.size ?? 0) > 0;
  }

  update(s: BattleState, ctx: VfxCtx): void {
    let any = false;
    if (s.ultRuns) for (const r of s.ultRuns) if (r.kind === 'lastScales') { any = true; break; }
    if (!any && !this.busy()) { this.lastT = -1; return; }
    const t = s.time, dt = this.lastT < 0 ? 0 : Math.max(0, Math.min(0.1, t - this.lastT));
    this.lastT = t;
    ctx.camera.getWorldPosition(this.camP);
    this.seen.clear();
    for (const r of s.ultRuns ?? []) {
      if (r.kind !== 'lastScales') continue;
      const key = `${r.who}:${r.start}`;
      this.seen.add(key);
      let rig = this.rigs.find((x) => x.active && x.key === key);
      if (!rig) {
        rig = this.rigs.find((x) => !x.active) ?? this.newRig();
        rig.start(r, key);
        this.placeAt(rig, s, r.who, ctx, true);
        this.kick += 0.25;
      }
      rig.run = r;
      this.placeAt(rig, s, r.who, ctx, false, dt);
      // 담은 피해가 늘면 다친 병력에게서 빛 알갱이가 솟아 왼쪽 접시로
      const gain = r.stored - rig.lastStored;
      rig.lastStored = r.stored;
      // 보이는 차오름: 처음에 빨리 차고 cap 근처에서 천천히 (몇 백만 담아도 기울어 보이게)
      rig.fill = clamp01((1 - Math.exp(-r.stored / 1400)) / (1 - Math.exp(-r.cap / 1400)));
      if (gain > 0) this.feed(s, rig, r.who, gain, ctx);
    }
    for (const rig of this.rigs) {
      if (!rig.active) continue;
      if (rig.verdict < 0 && !this.seen.has(rig.key)) this.judge(s, rig, ctx);
      rig.tick(dt, t, this.camP);
    }
    for (const b of this.bolts) b.tick(dt);
    for (const w of this.waves) w.tick(dt);
    this.parts?.tick(dt);
  }

  dispose(): void {
    this.parts?.dispose(); this.parts = null;
    for (const m of matsOf(this.group)) m.dispose();
  }

  private newRig(): Scales { const r = new Scales(); this.rigs.push(r); drapeFlat(r.root); this.group.add(r.root); return r; }
  private part(): CParts {
    if (!this.parts) { this.parts = new CParts(G().mote, 220); this.group.add(this.parts.mesh); }
    return this.parts;
  }

  /** 내 병력 한가운데 (엔진 ctxCenter 와 같은 셈) 로 천천히 따라간다 */
  private placeAt(rig: Scales, s: BattleState, who: Who, ctx: VfxCtx, snap: boolean, dt = 0): void {
    let sx = 0, sy = 0, n = 0;
    for (const u of s.units) if (u.controller === who && u.hp > 0 && !isStructure(u)) { sx += u.pos.x; sy += u.pos.y; n++; }
    if (!n) return;
    const X = (sx / n) * K, Z = (sy / n) * K;
    const f = snap ? 1 : 1 - Math.exp(-dt * 1.5);
    rig.x += (X - rig.x) * f; rig.z += (Z - rig.z) * f;
    rig.gy = ctx.ground(rig.x, rig.z);
  }

  private feed(s: BattleState, rig: Scales, who: Who, gain: number, ctx: VfxCtx): void {
    rig.root.updateMatrixWorld(true);
    const pan = rig.panWorld(false, this.v);
    const mine: UnitState[] = [];
    for (const u of s.units) if (u.controller === who && u.hp > 0 && !isStructure(u) && u.hp < u.stats.maxHp) mine.push(u);
    if (!mine.length) return;
    const n = Math.min(ctx.heavy ? 6 : 3, Math.max(1, Math.round(gain / 60)));
    const P = this.part();
    for (let i = 0; i < n; i++) {
      const j = this.seq++;
      const u = mine[Math.floor(hash(j) * mine.length)];
      const x = u.pos.x * K, z = u.pos.y * K, y = ctx.ground(x, z) + ctx.topOf(u);
      const life = 0.7 + 0.4 * hash(j + 3);
      const p = P.take();
      p.x = x; p.y = y; p.z = z;
      // 위로 둥글게 솟았다가 접시로: 처음 속도에 위쪽을 더하고 중력을 거꾸로 걸어 맞춘다
      const up = 10 + 6 * hash(j + 5);
      p.vx = (pan.x - x) / life; p.vz = (pan.z - z) / life;
      p.vy = (pan.y - y) / life + up * 0.5; p.g = up / life;
      p.life = life; p.s = 0.45 + 0.25 * hash(j + 7); p.stretch = 2.4;
      const c = j % 3 === 0 ? WHITE : j % 3 === 1 ? GOLD : SKYB;
      p.r = c.r * 1.8; p.gg = c.g * 1.8; p.b = c.b * 1.8;
    }
    rig.hit = Math.max(rig.hit, 0.25);
  }

  /** 심판: 빛줄기 탄환(엔진 ray) 자리마다 오른쪽 접시에서 빛줄기 + 칼날 */
  private judge(s: BattleState, rig: Scales, ctx: VfxCtx): void {
    rig.verdict = 0; rig.hit = 1;
    rig.tiltV -= 9;                                  // 저울대가 반대쪽으로 확 넘어간다
    rig.root.updateMatrixWorld(true);
    const from = rig.panWorld(true, this.v2);
    const left = rig.panWorld(false, this.v);
    let n = 0;
    for (const p of s.projectiles) {
      const d = p.def;
      if (d.style !== 'rail' || d.color !== SCALES_LIGHT || d.fromY !== 30 || p.ownerUid !== -1) continue;
      const x = p.pos.x * K, z = p.pos.y * K;
      const b = this.bolts.find((q) => !q.live) ?? (this.bolts.length < BOLT_MAX ? this.newBolt() : null);
      if (!b) break;
      b.start(from, this.v.set(x, ctx.ground(x, z), z), 0.05 + 0.03 * n);
      n++;
    }
    // 왼쪽 구슬이 터지는 빛 조각
    rig.panWorld(false, left);
    const P = this.part();
    const burst = rig.fill > 0.02 ? (ctx.heavy ? 26 : 13) : 0;
    for (let i = 0; i < burst; i++) {
      const j = this.seq++;
      const a = (i / burst) * Math.PI * 2, sp = 6 + 8 * hash(j);
      const p = P.take();
      p.x = left.x; p.y = left.y; p.z = left.z;
      p.vx = Math.cos(a) * sp; p.vz = Math.sin(a) * sp; p.vy = 4 + 8 * hash(j + 1);
      p.g = 9; p.drag = 1.8; p.life = 0.6 + 0.4 * hash(j + 2); p.s = 0.5; p.stretch = 1.8;
      const c = i % 2 ? WHITE : GOLD;
      p.r = c.r * 2; p.gg = c.g * 2; p.b = c.b * 2;
    }
    const w = this.waves.find((q) => !q.root.visible) ?? this.newWave();
    w.start(rig.x, rig.gy, rig.z);
    this.kick += n ? 0.55 : 0.2;
  }
  private newBolt(): Bolt { const b = new Bolt(); this.bolts.push(b); drapeFlat(b.root); this.group.add(b.root); return b; }
  private newWave(): Wave { const w = new Wave(); this.waves.push(w); drapeFlat(w.root); this.group.add(w.root); return w; }
}
