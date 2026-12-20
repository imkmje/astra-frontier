/**
 * 5.27 헬리아 궁극기 「인공 태양」 입체 연출 (그림만: 피해·때·자리는 엔진 effects 그대로 읽는다)
 *
 *  · 점화   : 쓰고 0.45초 뒤(엔진 흰 섬광이 걷힌 뒤) 고른 곳 높은 하늘에서 빛점이 번쩍 부풀어 작은 태양이 된다.
 *  · 이어짐 : 이글거리는 원반 · 천천히 도는 코로나 · 가장자리에서 솟는 홍염 고리. 아래로 옅은 열기 원뿔과
 *             흔들리는 빛줄기가 내리쬐고, 땅은 점점 그을리며 가운데부터 녹은 빛이 번진다. 아지랑이 알갱이가 피어오른다.
 *  · 붕괴   : 끝나기 0.9초 전 태양이 오그라들며 하얗게 달아오르고, 마지막 0.25초에 땅으로 내리꽂힌다.
 *  · 폭발   : 장판이 끝나는 순간(엔진의 큰 폭발과 같은 때) 불덩이 · 충격파 고리(끝 폭발 반지름) · 불티가 터지고 그을음만 남는다.
 *
 * 태양은 땅 위 17m(병력 머리 위로 한참)에 떠 있고, 덧칠 빛이라 아래 병력을 덮지 않는다.
 * 엔진에서 읽는 것: s.effects 중 sourceSkillId 'ult_helia' · ult 인 zone(자리·반지름·지속·경과)과
 *                  같은 자리 damageArea(끝 폭발 반지름), 효과의 owner(플레이어·AI 아군).
 */
import * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import { S, clamp01, easeOut } from '../skillVfx';
import type { UltVfx, VfxCtx } from './types';
import { Clock, Sparks, softDot } from './sparks';
import { Beams, GroundDecal, bandTex, canvasTex, hash } from './kitB';
import { ZoneCasts, placeDecal, type DCast } from './dKit';

const H = 17;                 // 태양 높이(m)
const IGNITE = 0.45;          // 점화 때 (엔진 섬광 뒤)
const COLLAPSE = 0.9;         // 끝나기 몇 초 전부터 오그라드는가
const PLUNGE = 0.25;          // 마지막 내리꽂힘
const TAIL = 3.2;             // 끝난 뒤 남는 시간 (폭발 · 그을음)

const SUN = new THREE.Color(1.0, 0.78, 0.45);
const GOLD = new THREE.Color(1.0, 0.62, 0.16);
const RED = new THREE.Color(1.0, 0.32, 0.08);
const WHITE = new THREE.Color(1.3, 1.2, 1.0);
const P_EMBER = new THREE.Color(1.6, 0.7, 0.18);
const P_HEAT = new THREE.Color(0.4, 0.2, 0.06);

function rnd(seed: number): () => number { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

/** 이글거리는 태양 원반 (가장자리 어둡게, 쌀알 무늬) */
function sunTex(): THREE.Texture | null {
  return canvasTex(256, (g, c) => {
    const gr = g.createRadialGradient(c, c, 0, c, c, c);
    gr.addColorStop(0, 'rgba(255,250,225,1)'); gr.addColorStop(0.14, 'rgba(255,215,130,1)'); gr.addColorStop(0.34, 'rgba(255,150,50,1)'); gr.addColorStop(0.4, 'rgba(240,100,25,0.95)');
    gr.addColorStop(0.46, 'rgba(255,130,40,0.55)'); gr.addColorStop(0.7, 'rgba(255,100,30,0.12)'); gr.addColorStop(1, 'rgba(255,80,20,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
    const r = rnd(7);
    g.globalCompositeOperation = 'multiply';
    for (let i = 0; i < 70; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * c * 0.4, x = c + Math.cos(a) * d, y = c + Math.sin(a) * d, rr = 3 + r() * 7;
      const b = g.createRadialGradient(x, y, 0, x, y, rr);
      b.addColorStop(0, 'rgba(255,205,150,1)'); b.addColorStop(1, 'rgba(255,255,255,1)');
      g.fillStyle = b; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
    }
  });
}

/** 코로나 (바깥으로 뻗는 빛 줄기) */
function coronaTex(): THREE.Texture | null {
  return canvasTex(256, (g, c) => {
    const gr = g.createRadialGradient(c, c, c * 0.25, c, c, c);
    gr.addColorStop(0, 'rgba(255,230,170,0.9)'); gr.addColorStop(0.35, 'rgba(255,170,70,0.4)'); gr.addColorStop(0.7, 'rgba(255,120,40,0.08)'); gr.addColorStop(1, 'rgba(255,100,30,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
    const r = rnd(29);
    g.lineCap = 'round';
    for (let i = 0; i < 60; i++) {
      const a = r() * Math.PI * 2, len = 0.45 + r() * r() * 0.5, w = 1 + r() * 3;
      const x0 = c + Math.cos(a) * c * 0.3, y0 = c + Math.sin(a) * c * 0.3;
      const sg = g.createLinearGradient(x0, y0, c + Math.cos(a) * c * len, c + Math.sin(a) * c * len);
      sg.addColorStop(0, 'rgba(255,230,170,0.8)'); sg.addColorStop(1, 'rgba(255,140,50,0)');
      g.strokeStyle = sg; g.lineWidth = w;
      const bend = (r() - 0.5) * 0.3;
      g.beginPath(); g.moveTo(x0, y0);
      g.quadraticCurveTo(c + Math.cos(a + bend) * c * len * 0.7, c + Math.sin(a + bend) * c * len * 0.7, c + Math.cos(a + bend * 2) * c * len, c + Math.sin(a + bend * 2) * c * len);
      g.stroke();
    }
  });
}

/** 홍염: 원반 가장자리에서 솟았다 내려앉는 불 고리들 */
function promTex(): THREE.Texture | null {
  return canvasTex(256, (g, c) => {
    const r = rnd(91);
    g.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + r() * 0.6, span = 0.06 + r() * 0.1, hgt = 0.44 + r() * 0.12;
      const p0 = [c + Math.cos(a - span) * c * 0.38, c + Math.sin(a - span) * c * 0.38];
      const p1 = [c + Math.cos(a + span) * c * 0.38, c + Math.sin(a + span) * c * 0.38];
      const q0 = [c + Math.cos(a - span * 0.9) * c * hgt * 1.15, c + Math.sin(a - span * 0.9) * c * hgt * 1.15];
      const q1 = [c + Math.cos(a + span * 0.9) * c * hgt * 1.15, c + Math.sin(a + span * 0.9) * c * hgt * 1.15];
      for (const [w, col] of [[6, 'rgba(255,80,25,0.35)'], [2.5, 'rgba(255,150,60,0.85)'], [1, 'rgba(255,230,180,0.9)']] as Array<[number, string]>) {
        g.strokeStyle = col; g.lineWidth = w;
        g.beginPath(); g.moveTo(p0[0], p0[1]); g.bezierCurveTo(q0[0], q0[1], q1[0], q1[1], p1[0], p1[1]); g.stroke();
      }
    }
  });
}

/** 그을음 (가운데 짙고 얼룩진 검은 땅) */
function scorchTex(): THREE.Texture | null {
  return canvasTex(256, (g, c) => {
    const r = rnd(13);
    for (let i = 0; i < 60; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * c * 0.8, x = c + Math.cos(a) * d, y = c + Math.sin(a) * d, rr = 14 + r() * 34;
      const b = g.createRadialGradient(x, y, 0, x, y, rr);
      b.addColorStop(0, 'rgba(25,12,6,0.55)'); b.addColorStop(1, 'rgba(25,12,6,0)');
      g.fillStyle = b; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
    }
    g.globalCompositeOperation = 'destination-in';
    const f = g.createRadialGradient(c, c, c * 0.2, c, c, c);
    f.addColorStop(0, 'rgba(0,0,0,1)'); f.addColorStop(0.7, 'rgba(0,0,0,0.85)'); f.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = f; g.fillRect(0, 0, c * 2, c * 2);
  });
}

/** 녹는 빛 (얼룩 + 갈라진 금, 가장자리로 옅어짐) */
function meltTex(): THREE.Texture | null {
  return canvasTex(256, (g, c) => {
    const r = rnd(57);
    for (let i = 0; i < 34; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * c * 0.75, x = c + Math.cos(a) * d, y = c + Math.sin(a) * d, rr = 10 + r() * 22;
      const b = g.createRadialGradient(x, y, 0, x, y, rr);
      b.addColorStop(0, 'rgba(255,255,255,0.55)'); b.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = b; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      let x = c + (r() - 0.5) * c * 0.3, y = c + (r() - 0.5) * c * 0.3, a = r() * Math.PI * 2;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 8; k++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * c * 0.1; y += Math.sin(a) * c * 0.1; g.lineTo(x, y); }
      g.stroke();
    }
    g.globalCompositeOperation = 'destination-in';
    const f = g.createRadialGradient(c, c, 0, c, c, c);
    f.addColorStop(0, 'rgba(0,0,0,1)'); f.addColorStop(0.6, 'rgba(0,0,0,0.7)'); f.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = f; g.fillRect(0, 0, c * 2, c * 2);
  });
}

/** 바닥 테두리 (판정 범위: 은은한 금빛 고리) */
function rimTex(): THREE.Texture | null {
  return canvasTex(256, (g, c) => {
    const gr = g.createRadialGradient(c, c, c * 0.6, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.12)'); gr.addColorStop(0.93, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.97, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
  });
}

/** 불덩이 (흰 속 · 주황 겉 · 울퉁불퉁한 가장자리) */
function fireTex(): THREE.Texture | null {
  return canvasTex(256, (g, c) => {
    const r = rnd(5);
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2, d = r() * c * 0.35, x = c + Math.cos(a) * d, y = c + Math.sin(a) * d, rr = c * (0.3 + r() * 0.3);
      const b = g.createRadialGradient(x, y, 0, x, y, rr);
      b.addColorStop(0, 'rgba(255,220,150,0.35)'); b.addColorStop(0.6, 'rgba(255,120,40,0.15)'); b.addColorStop(1, 'rgba(255,80,20,0)');
      g.fillStyle = b; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
    }
    const gr = g.createRadialGradient(c, c, 0, c, c, c * 0.45);
    gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
  });
}

const billboard = (map: THREE.Texture | null, order: number): THREE.Mesh => {
  const m = new THREE.Mesh(S().plane, new THREE.MeshBasicMaterial({ map, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
  m.renderOrder = order; m.frustumCulled = false;
  return m;
};
const op = (m: THREE.Mesh, v: number) => { (m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, v); };
const tint = (m: THREE.Mesh, c: THREE.Color, k = 1) => { (m.material as THREE.MeshBasicMaterial).color.copy(c).multiplyScalar(k); };

interface Tex { sun: THREE.Texture | null; corona: THREE.Texture | null; prom: THREE.Texture | null; scorch: THREE.Texture | null; melt: THREE.Texture | null; rim: THREE.Texture | null; fire: THREE.Texture | null; dot: THREE.Texture | null; band: THREE.Texture | null }
type Key = { x: number; z: number; R: number; rot: number } | undefined;

/** 한 번 쓴 궁극기의 그림 한 벌 */
class Rig {
  readonly root = new THREE.Group();
  readonly sky = new THREE.Group();
  readonly halo: THREE.Mesh; readonly corona: THREE.Mesh; readonly corona2: THREE.Mesh; readonly prom: THREE.Mesh; readonly prom2: THREE.Mesh; readonly core: THREE.Mesh;
  readonly star: THREE.Mesh; readonly fire: THREE.Mesh; readonly fire2: THREE.Mesh;
  readonly cone: THREE.Mesh;
  readonly scorch: GroundDecal; readonly melt: GroundDecal; readonly rim: GroundDecal; readonly shock: GroundDecal;
  k: Record<'scorch' | 'melt' | 'rim' | 'shock', Key> = { scorch: undefined, melt: undefined, rim: undefined, shock: undefined };
  constructor(tx: Tex, coneGeo: THREE.BufferGeometry) {
    this.halo = billboard(tx.dot, 20); this.corona = billboard(tx.corona, 21); this.corona2 = billboard(tx.corona, 21);
    this.prom = billboard(tx.prom, 22); this.prom2 = billboard(tx.prom, 22); this.core = billboard(tx.sun, 23);
    // 원반은 보통 섞기: 빛 번짐 속에서도 둥근 몸이 보이게
    (this.core.material as THREE.MeshBasicMaterial).blending = THREE.NormalBlending;
    this.star = billboard(tx.dot, 24);
    this.sky.add(this.halo, this.corona, this.corona2, this.prom, this.prom2, this.core, this.star);
    this.fire = billboard(tx.fire, 12); this.fire2 = billboard(tx.dot, 11);
    this.cone = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({ map: S().fade, color: RED.clone(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
    this.cone.renderOrder = 7; this.cone.frustumCulled = false;
    this.scorch = new GroundDecal(tx.scorch, new THREE.Color(1, 1, 1), false, 24, 4);
    this.melt = new GroundDecal(tx.melt, RED.clone(), true, 24, 5);
    this.rim = new GroundDecal(tx.rim, GOLD.clone(), true, 28, 5);
    this.shock = new GroundDecal(tx.rim, WHITE.clone(), true, 20, 6);
    this.root.add(this.sky, this.fire2, this.fire, this.cone, this.scorch.mesh, this.melt.mesh, this.rim.mesh, this.shock.mesh);
    this.root.visible = false;
  }
  hide(): void { this.root.visible = false; }
  dispose(): void { this.scorch.dispose(); this.melt.dispose(); this.rim.dispose(); this.shock.dispose(); for (const m of [this.halo, this.corona, this.corona2, this.prom, this.prom2, this.core, this.star, this.fire, this.fire2, this.cone]) (m.material as THREE.Material).dispose(); }
}

const _q = new THREE.Quaternion();
const _c = new THREE.Color();

export function makeHeliaUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const tx: Tex = { sun: sunTex(), corona: coronaTex(), prom: promTex(), scorch: scorchTex(), melt: meltTex(), rim: rimTex(), fire: fireTex(), dot: softDot(), band: bandTex() };
  // 열기 원뿔: 위(태양)는 좁고 아래(땅)는 넓다. 아래가 밝고 위로 사라지는 띠 그림
  const coneGeo = new THREE.CylinderGeometry(0.1, 1, 1, 32, 1, true).translate(0, 0.5, 0);
  const rigs = [new Rig(tx, coneGeo), new Rig(tx, coneGeo)];
  for (const r of rigs) group.add(r.root);
  const beams = new Beams(24, tx.band, true, 7);
  const sparks = new Sparks(240, tx.dot, true);
  group.add(beams.mesh, sparks.mesh);
  const casts = new ZoneCasts('ult_helia', TAIL);
  const clock = new Clock();

  function drawCast(c: DCast, rig: Rig, t: number, dt: number, ctx: VfxCtx): void {
    const cam = ctx.camera;
    const gy = ctx.ground(c.x, c.z);
    const el = t - c.start, after = c.live ? -1 : t - c.endAt;
    const left = c.dur - el;
    rig.root.visible = true;
    _q.copy(cam.quaternion);
    // ── 하늘의 태양 ──
    const ign = clamp01((el - IGNITE) / 0.55);
    const swell = easeOut(ign) * (1 + 0.35 * Math.max(0, 1 - Math.abs(el - IGNITE - 0.35) / 0.35));
    const col = clamp01((COLLAPSE - left) / (COLLAPSE - PLUNGE));       // 0→1 오그라듦
    const plunge = clamp01((PLUNGE - left) / PLUNGE);                     // 0→1 내리꽂힘
    const sunOn = after < 0 && el >= IGNITE;
    rig.sky.visible = sunOn;
    if (sunOn) {
      const y = gy + H * (1 - plunge * plunge);
      rig.sky.position.set(c.x, y, c.z);
      for (const m of rig.sky.children) m.quaternion.copy(_q);
      const sz = 4.6 * swell * (1 - 0.55 * col) * (1 + 0.03 * Math.sin(ctx.realTime * 7));
      const hot = col;                                                     // 붕괴할수록 하얗게
      rig.core.scale.setScalar(sz * 1.9); tint(rig.core, _c.copy(SUN).lerp(WHITE, hot), 1); op(rig.core, 0.92);
      rig.corona.scale.setScalar(sz * 3.4 * (1 - 0.3 * col)); rig.corona.rotateZ(ctx.realTime * 0.06); op(rig.corona, 0.55 * (1 - 0.6 * plunge)); tint(rig.corona, GOLD, 0.9);
      rig.corona2.scale.setScalar(sz * 2.8); rig.corona2.rotateZ(-ctx.realTime * 0.09 + 1.3); op(rig.corona2, 0.3 * (1 - plunge)); tint(rig.corona2, RED, 1);
      const spin = 0.15 + col * 2.4;
      rig.prom.scale.setScalar(sz * 2.25 * (1 + 0.05 * Math.sin(ctx.realTime * 1.7))); rig.prom.rotateZ(ctx.realTime * spin * 0.5); op(rig.prom, 1 - plunge); tint(rig.prom, RED, 1.6);
      rig.prom2.scale.setScalar(sz * 2.05 * (1 + 0.06 * Math.sin(ctx.realTime * 2.3 + 2))); rig.prom2.rotateZ(-ctx.realTime * spin * 0.4 + 2.1); op(rig.prom2, 0.8 * (1 - plunge)); tint(rig.prom2, GOLD, 1.1);
      rig.halo.scale.setScalar(sz * 5 * (1 + 0.5 * col)); op(rig.halo, 0.16 + 0.3 * col); tint(rig.halo, RED, 1);
      // 점화 섬광
      const fl = Math.max(0, 1 - Math.abs(el - IGNITE - 0.08) / 0.4) + col * 0.35;
      rig.star.scale.setScalar(sz * (4 + 6 * fl)); op(rig.star, Math.min(1, fl)); tint(rig.star, WHITE, 1);
    }
    // ── 열기 원뿔 · 빛줄기 ──
    const heat = sunOn ? ign * (1 - plunge) : 0;
    const sunY = gy + H * (1 - plunge * plunge);
    if (heat > 0.01) {
      rig.cone.visible = true;
      rig.cone.position.set(c.x, gy, c.z);
      rig.cone.scale.set(c.R * 0.95, sunY - gy, c.R * 0.95);
      op(rig.cone, (0.035 + 0.012 * Math.sin(ctx.realTime * 3)) * heat);
      const nb = ctx.heavy ? 9 : 5;
      for (let i = 0; i < nb; i++) {
        const a = hash(i, c.id) * Math.PI * 2 + t * (0.08 + 0.05 * hash(i, 3)) * (i % 2 ? 1 : -1);
        const rr = c.R * (0.25 + 0.65 * hash(i, 7));
        const fl = 0.5 + 0.5 * Math.sin(ctx.realTime * (1.3 + hash(i, 9)) + i * 2.1);
        beams.add(c.x, sunY, c.z, c.x + Math.cos(a) * rr, ctx.ground(c.x + Math.cos(a) * rr, c.z + Math.sin(a) * rr), c.z + Math.sin(a) * rr, 1.2 + 0.8 * hash(i, 4), GOLD, 0.11 * heat * fl);
      }
      // 마지막 내리꽂힘 꼬리
      if (plunge > 0) beams.add(c.x, gy + H, c.z, c.x, sunY, c.z, 3.5, SUN, 0.9);
      // 아지랑이 · 땅에서 피어오르는 열기 알갱이
      const rate = (ctx.heavy ? 22 : 9) * dt * heat;
      let n = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0);
      while (n-- > 0) {
        const a = Math.random() * Math.PI * 2, rr = c.R * Math.sqrt(Math.random()) * 0.95;
        const x = c.x + Math.cos(a) * rr, z = c.z + Math.sin(a) * rr;
        if (Math.random() < 0.45) sparks.emit(x, ctx.ground(x, z) + 0.3, z, (Math.random() - 0.5) * 0.6, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 0.6, 1.2 + Math.random(), 0.22 + Math.random() * 0.18, P_EMBER, 1, -0.5, 0.3, 1);
        else sparks.emit(x, ctx.ground(x, z) + 0.4, z, 0, 0.9 + Math.random() * 0.8, 0, 1.6, 1.6 + Math.random() * 1.4, P_HEAT, 0.6, 0, 0.2, 0);
      }
      // 태양에서 흘러내리는 불똥
      if (Math.random() < dt * (ctx.heavy ? 8 : 3)) {
        const a = Math.random() * Math.PI * 2;
        sparks.emit(c.x + Math.cos(a) * 1.6, sunY - 1, c.z + Math.sin(a) * 1.6, Math.cos(a) * 2, -1, Math.sin(a) * 2, 1.4, 0.35, P_EMBER, 1.2, 6, 0.4, 1.5);
      }
    } else rig.cone.visible = false;
    // ── 땅: 그을음 · 녹는 빛 · 테두리 ──
    const grow = clamp01((el - IGNITE) / 4);
    const tailFade = after < 0 ? 1 : clamp01(1 - after / TAIL);
    rig.k.scorch = placeDecal(rig.scorch, rig.k.scorch, c.x, c.z, c.R * 1.02, hash(c.id) * 6, 0.62 * easeOut(grow) * tailFade, ctx.ground, 0.18);
    const meltR = c.R * (0.35 + 0.6 * easeOut(clamp01((el - IGNITE) / 7)));
    const pulse = 0.85 + 0.15 * Math.sin(ctx.realTime * 2.6);
    const boom = after >= 0 ? Math.max(0, 1 - after / 1.6) : 0;
    rig.k.melt = placeDecal(rig.melt, rig.k.melt, c.x, c.z, Math.round(meltR * 4) / 4, hash(c.id, 2) * 6, (after < 0 ? 0.75 * grow * pulse * (1 + col * 0.6) : 1.2 * boom), ctx.ground, 0.22);
    const rimOn = after < 0 ? clamp01(el / 0.4) : clamp01(1 - after / 0.5);
    rig.k.rim = placeDecal(rig.rim, rig.k.rim, c.x, c.z, c.R, 0, 0.42 * rimOn * (0.85 + 0.15 * Math.sin(ctx.realTime * 2)), ctx.ground, 0.26);
    // ── 폭발 ──
    if (after >= 0 && !c.once.has('boom')) {
      c.once.add('boom');
      vfx.kick += 0.65;
      const nb = ctx.heavy ? 70 : 34;
      for (let i = 0; i < nb; i++) {
        const a = Math.random() * Math.PI * 2, up = 0.25 + Math.random() * 0.9, sp = 10 + Math.random() * 22;
        sparks.emit(c.x, gy + 1, c.z, Math.cos(a) * sp * (1 - up * 0.5), sp * up, Math.sin(a) * sp * (1 - up * 0.5), 0.8 + Math.random() * 0.9, 0.5 + Math.random() * 0.5, Math.random() < 0.3 ? WHITE : P_EMBER, 1.3, 16, 0.8, 1.6);
      }
    }
    const R2 = c.R2 || c.R * 1.18;
    if (after >= 0 && after < 1.8) {
      const fa = after;
      const fb = easeOut(clamp01(fa / 0.35));
      rig.fire.visible = rig.fire2.visible = true;
      rig.fire.position.set(c.x, gy + 2 + fb * 4, c.z); rig.fire.quaternion.copy(_q);
      rig.fire.scale.setScalar(R2 * (0.25 + 0.6 * fb)); op(rig.fire, clamp01(1 - fa / 1.3)); tint(rig.fire, fa < 0.25 ? WHITE : SUN, 1.1);
      rig.fire2.position.set(c.x, gy + 3, c.z); rig.fire2.quaternion.copy(_q);
      rig.fire2.scale.setScalar(R2 * 1.8 * fb); op(rig.fire2, 0.35 * clamp01(1 - fa / 0.9)); tint(rig.fire2, GOLD, 1);
      if (fa < 0.7) beams.add(c.x, gy, c.z, c.x, gy + 40, c.z, 6 * (1 - fa / 0.7) + 1, WHITE, 0.8 * (1 - fa / 0.7));
      const sr = R2 * (0.15 + 0.95 * easeOut(clamp01(fa / 0.65)));
      rig.k.shock = placeDecal(rig.shock, rig.k.shock, c.x, c.z, Math.round(sr * 2) / 2, 0, 1.1 * clamp01(1 - fa / 0.75), ctx.ground, 0.3);
    } else {
      rig.fire.visible = rig.fire2.visible = false;
      rig.shock.hide(); rig.k.shock = undefined;
    }
  }

  const vfx: UltVfx = {
    group, kick: 0,
    update(s: BattleState, ctx: VfxCtx) {
      const list = casts.scan(s);
      if (!list.length && !sparks.live && !group.visible) { clock.reset(); return; }
      const t = s.time;
      const dt = clock.step(t);
      group.visible = true;
      beams.begin(ctx.camera);
      const on = [false, false];
      for (const c of list) { on[c.slot] = true; drawCast(c, rigs[c.slot], t, dt, ctx); }
      for (let i = 0; i < 2; i++) if (!on[i]) { rigs[i].hide(); rigs[i].k = { scorch: undefined, melt: undefined, rim: undefined, shock: undefined }; }
      beams.end();
      sparks.tick(dt, ctx.camera);
      if (!list.length && !sparks.live) group.visible = false;
    },
    dispose() {
      for (const r of rigs) r.dispose();
      coneGeo.dispose(); beams.dispose(); sparks.dispose();
      for (const k of Object.values(tx)) k?.dispose();
    },
  };
  return vfx;
}
