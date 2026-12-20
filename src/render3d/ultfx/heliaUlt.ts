/**
 * 5.27 헬리아 궁극기 「인공 태양」 입체 연출 (그림만: 피해·때·자리는 엔진 effects 그대로 읽는다)
 *
 *  · 점화   : 쓰고 0.45초 뒤(엔진 흰 섬광이 걷힌 뒤) 고른 곳 높은 하늘에서 빛점이 번쩍 부풀어 작은 태양이 된다.
 *  · 이어짐 : (5.27.1) 납작한 원판 대신 하얗게 타는 작은 핵 + 겹겹이 퍼지는 부드러운 빛 번짐 + 옅게 도는 코로나 줄기.
 *             아래로 아주 옅은 열기 원뿔과 가는 빛줄기가 내리쬐고, 땅에는 얇은 빛 고리 · 은은한 열기 · 퍼져 나가는 아지랑이 고리.
 *  · 붕괴   : 끝나기 0.9초 전 태양이 오그라들며 하얗게 달아오르고, 마지막 0.25초에 땅으로 내리꽂힌다.
 *  · 폭발   : 장판이 끝나는 순간(엔진의 큰 폭발과 같은 때) 짧고 센 흰 섬광 · 얇은 충격 고리 두 겹(끝 폭발 반지름) · 잔불 알갱이, 옅은 그을음만 남는다.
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

/** 코로나 줄기: 가는 빛살만 (가운데 채움 없음 → 원판처럼 보이지 않게) */
function coronaTex(): THREE.Texture | null {
  return canvasTex(256, (g, c) => {
    const r = rnd(29);
    g.lineCap = 'round';
    for (let i = 0; i < 48; i++) {
      const a = r() * Math.PI * 2, len = 0.5 + r() * r() * 0.48, w = 0.8 + r() * 1.8;
      const x0 = c + Math.cos(a) * c * 0.12, y0 = c + Math.sin(a) * c * 0.12;
      const sg = g.createLinearGradient(x0, y0, c + Math.cos(a) * c * len, c + Math.sin(a) * c * len);
      sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.2, 'rgba(255,240,210,0.55)'); sg.addColorStop(1, 'rgba(255,200,120,0)');
      g.strokeStyle = sg; g.lineWidth = w;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(c + Math.cos(a) * c * len, c + Math.sin(a) * c * len); g.stroke();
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

/** 바닥 테두리 (판정 범위: 얇은 빛 고리 + 안쪽으로 번지는 옅은 빛). 가장자리 바깥은 투명 */
function rimTex(): THREE.Texture | null {
  return canvasTex(512, (g, c) => {
    const gr = g.createRadialGradient(c, c, 0, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.8, 'rgba(255,255,255,0.03)'); gr.addColorStop(0.93, 'rgba(255,255,255,0.16)');
    gr.addColorStop(0.965, 'rgba(255,255,255,1)'); gr.addColorStop(0.978, 'rgba(255,255,255,0.3)'); gr.addColorStop(0.992, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
  });
}

/** 열기: 가운데가 은은하고 가장자리로 완전히 사라지는 둥근 빛 (무늬 없음) */
function heatTex(): THREE.Texture | null {
  return canvasTex(256, (g, c) => {
    const gr = g.createRadialGradient(c, c, 0, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.45)'); gr.addColorStop(0.65, 'rgba(255,255,255,0.12)'); gr.addColorStop(0.97, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
  });
}

/** 하얗게 타는 핵 (가장자리 없이 부드럽게) */
function coreTex(): THREE.Texture | null {
  return canvasTex(128, (g, c) => {
    const gr = g.createRadialGradient(c, c, 0, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.22, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.45)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.08)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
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

interface Tex { core: THREE.Texture | null; corona: THREE.Texture | null; scorch: THREE.Texture | null; heat: THREE.Texture | null; rim: THREE.Texture | null; fire: THREE.Texture | null; dot: THREE.Texture | null; band: THREE.Texture | null }
type Key = { x: number; z: number; R: number; rot: number } | undefined;
type DKey = 'scorch' | 'heat' | 'rim' | 'shock' | 'shock2' | 'wave';

/** 한 번 쓴 궁극기의 그림 한 벌 */
class Rig {
  readonly root = new THREE.Group();
  readonly sky = new THREE.Group();
  readonly halo: THREE.Mesh; readonly bloom: THREE.Mesh; readonly glow: THREE.Mesh; readonly corona: THREE.Mesh; readonly corona2: THREE.Mesh; readonly core: THREE.Mesh;
  readonly star: THREE.Mesh; readonly flash: THREE.Mesh; readonly fire: THREE.Mesh;
  readonly cone: THREE.Mesh;
  readonly scorch: GroundDecal; readonly heat: GroundDecal; readonly rim: GroundDecal; readonly shock: GroundDecal; readonly shock2: GroundDecal; readonly wave: GroundDecal;
  k: Record<DKey, Key> = { scorch: undefined, heat: undefined, rim: undefined, shock: undefined, shock2: undefined, wave: undefined };
  constructor(tx: Tex, coneGeo: THREE.BufferGeometry) {
    // 모두 덧칠 빛: 바깥은 넓고 옅게, 안으로 갈수록 작고 밝게 겹친다 (테두리가 있는 원판이 없다)
    this.halo = billboard(tx.dot, 20); this.bloom = billboard(tx.dot, 21); this.glow = billboard(tx.core, 22);
    this.corona = billboard(tx.corona, 22); this.corona2 = billboard(tx.corona, 22); this.core = billboard(tx.core, 23);
    this.star = billboard(tx.dot, 24);
    this.sky.add(this.halo, this.bloom, this.corona, this.corona2, this.glow, this.core, this.star);
    this.fire = billboard(tx.fire, 12); this.flash = billboard(tx.core, 25);
    this.cone = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({ map: S().fade, color: RED.clone(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
    this.cone.renderOrder = 7; this.cone.frustumCulled = false;
    this.scorch = new GroundDecal(tx.scorch, new THREE.Color(1, 1, 1), false, 24, 4);
    this.heat = new GroundDecal(tx.heat, RED.clone(), true, 20, 5);
    this.rim = new GroundDecal(tx.rim, GOLD.clone(), true, 32, 5);
    this.wave = new GroundDecal(tx.rim, SUN.clone(), true, 24, 5);
    this.shock = new GroundDecal(tx.rim, WHITE.clone(), true, 24, 6);
    this.shock2 = new GroundDecal(tx.rim, GOLD.clone(), true, 24, 6);
    this.root.add(this.sky, this.fire, this.flash, this.cone, this.scorch.mesh, this.heat.mesh, this.rim.mesh, this.wave.mesh, this.shock.mesh, this.shock2.mesh);
    this.root.visible = false;
  }
  hide(): void { this.root.visible = false; }
  reset(): void { this.hide(); this.k = { scorch: undefined, heat: undefined, rim: undefined, shock: undefined, shock2: undefined, wave: undefined }; }
  dispose(): void {
    for (const d of [this.scorch, this.heat, this.rim, this.wave, this.shock, this.shock2]) d.dispose();
    for (const m of [this.halo, this.bloom, this.glow, this.corona, this.corona2, this.core, this.star, this.fire, this.flash, this.cone]) (m.material as THREE.Material).dispose();
  }
}

const _q = new THREE.Quaternion();
const _c = new THREE.Color();

export function makeHeliaUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const tx: Tex = { core: coreTex(), corona: coronaTex(), scorch: scorchTex(), heat: heatTex(), rim: rimTex(), fire: fireTex(), dot: softDot(), band: bandTex() };
  // 열기 원뿔: 위(태양)는 좁고 아래(땅)는 넓다. 아래가 밝고 위로 사라지는 띠 그림
  const coneGeo = new THREE.CylinderGeometry(0.1, 1, 1, 32, 1, true).translate(0, 0.5, 0);
  const rigs = [new Rig(tx, coneGeo), new Rig(tx, coneGeo)];
  for (const r of rigs) group.add(r.root);
  const beams = new Beams(24, tx.band, true, 7);
  const sparks = new Sparks(260, tx.dot, true);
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
    // ── 하늘의 태양: 밝은 핵 + 부드러운 빛 번짐 ──
    const ign = clamp01((el - IGNITE) / 0.55);
    const swell = easeOut(ign) * (1 + 0.3 * Math.max(0, 1 - Math.abs(el - IGNITE - 0.35) / 0.35));
    const col = clamp01((COLLAPSE - left) / (COLLAPSE - PLUNGE));       // 0→1 오그라듦
    const plunge = clamp01((PLUNGE - left) / PLUNGE);                     // 0→1 내리꽂힘
    const sunOn = after < 0 && el >= IGNITE;
    rig.sky.visible = sunOn;
    if (sunOn) {
      const y = gy + H * (1 - plunge * plunge);
      rig.sky.position.set(c.x, y, c.z);
      for (const m of rig.sky.children) m.quaternion.copy(_q);
      const flick = 1 + 0.04 * Math.sin(ctx.realTime * 7) + 0.025 * Math.sin(ctx.realTime * 12.3);
      const sz = 4.2 * swell * (1 - 0.5 * col) * flick;
      const hot = col;                                                     // 붕괴할수록 하얗게
      rig.core.scale.setScalar(sz * 1.15); tint(rig.core, _c.copy(SUN).lerp(WHITE, 0.55 + 0.45 * hot), 1.6); op(rig.core, 1);
      rig.glow.scale.setScalar(sz * 2.4); tint(rig.glow, _c.copy(GOLD).lerp(SUN, 0.4 + 0.6 * hot), 1); op(rig.glow, 0.75);
      rig.bloom.scale.setScalar(sz * 4.6 * (1 + 0.3 * col)); tint(rig.bloom, GOLD, 1); op(rig.bloom, 0.24 + 0.2 * col);
      rig.halo.scale.setScalar(sz * 7.5); tint(rig.halo, RED, 1); op(rig.halo, 0.07 * (1 - plunge));   // 화면 전체가 누렇게 물들지 않게 작고 옅게
      const spin = col * col * 1.2;                                         // 붕괴할 때 빛살이 휘감긴다
      rig.corona.scale.setScalar(sz * 4.4 * (1 + 0.04 * Math.sin(ctx.realTime * 1.7))); rig.corona.rotateZ(ctx.realTime * 0.05 + spin); op(rig.corona, 0.45 * (1 - plunge)); tint(rig.corona, SUN, 1);
      rig.corona2.scale.setScalar(sz * 3.3); rig.corona2.rotateZ(-ctx.realTime * 0.07 + 1.3 - spin * 0.7); op(rig.corona2, 0.3 * (1 - plunge)); tint(rig.corona2, GOLD, 1);
      // 점화 섬광
      const fl = Math.max(0, 1 - Math.abs(el - IGNITE - 0.08) / 0.35) + col * 0.3;
      rig.star.scale.setScalar(sz * (3 + 7 * fl)); op(rig.star, Math.min(1, fl)); tint(rig.star, WHITE, 1);
    }
    // ── 열기 원뿔 (아주 옅게) ──
    const heat = sunOn ? ign * (1 - plunge) : 0;
    const sunY = gy + H * (1 - plunge * plunge);
    if (heat > 0.01) {
      rig.cone.visible = true;
      rig.cone.position.set(c.x, gy, c.z);
      rig.cone.scale.set(c.R * 0.9, sunY - gy, c.R * 0.9);
      op(rig.cone, (0.02 + 0.008 * Math.sin(ctx.realTime * 3)) * heat);
      // (5.27.1) 땅에 꽂히는 가는 빛줄기는 위에서 보면 짧은 빗금처럼 보여 뺐다: 빛은 원뿔·땅 열기로만 내린다
      // 마지막 내리꽂힘 꼬리
      if (plunge > 0) beams.add(c.x, gy + H, c.z, c.x, sunY, c.z, 2.2, WHITE, 0.9);
      // 아지랑이 · 땅에서 피어오르는 열기 알갱이
      const rate = (ctx.heavy ? 18 : 8) * dt * heat;
      let n = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0);
      while (n-- > 0) {
        const a = Math.random() * Math.PI * 2, rr = c.R * Math.sqrt(Math.random()) * 0.95;
        const x = c.x + Math.cos(a) * rr, z = c.z + Math.sin(a) * rr;
        if (Math.random() < 0.5) sparks.emit(x, ctx.ground(x, z) + 0.3, z, (Math.random() - 0.5) * 0.5, 1.4 + Math.random() * 1.8, (Math.random() - 0.5) * 0.5, 1.2 + Math.random(), 0.14 + Math.random() * 0.12, P_EMBER, 1, -0.5, 0.3, 1);
        else sparks.emit(x, ctx.ground(x, z) + 0.4, z, 0, 0.8 + Math.random() * 0.7, 0, 1.6, 1.2 + Math.random() * 1.2, P_HEAT, 0.45, 0, 0.2, 0);
      }
      // 태양에서 흘러내리는 불똥
      if (Math.random() < dt * (ctx.heavy ? 6 : 2.5)) {
        const a = Math.random() * Math.PI * 2;
        sparks.emit(c.x + Math.cos(a) * 1.2, sunY - 0.8, c.z + Math.sin(a) * 1.2, Math.cos(a) * 1.6, -1, Math.sin(a) * 1.6, 1.4, 0.22, P_EMBER, 1.2, 6, 0.4, 1.5);
      }
    } else rig.cone.visible = false;
    // ── 땅: 옅은 그을음 · 은은한 열기 · 얇은 빛 고리 · 퍼져 나가는 아지랑이 고리 ──
    const grow = clamp01((el - IGNITE) / 4);
    const tailFade = after < 0 ? 1 : clamp01(1 - after / TAIL);
    rig.k.scorch = placeDecal(rig.scorch, rig.k.scorch, c.x, c.z, c.R * 0.9, hash(c.id) * 6, 0.38 * easeOut(grow) * tailFade, ctx.ground, 0.18);
    const pulse = 0.85 + 0.15 * Math.sin(ctx.realTime * 2.6);
    const boom = after >= 0 ? Math.max(0, 1 - after / 1.2) : 0;
    rig.k.heat = placeDecal(rig.heat, rig.k.heat, c.x, c.z, c.R * 0.85, 0, (after < 0 ? 0.24 * heat * pulse * (1 + col) : 0.9 * boom * boom), ctx.ground, 0.22);
    const rimOn = after < 0 ? clamp01(el / 0.4) : clamp01(1 - after / 0.5);
    rig.k.rim = placeDecal(rig.rim, rig.k.rim, c.x, c.z, c.R, 0, 0.55 * rimOn * (0.85 + 0.15 * Math.sin(ctx.realTime * 2)), ctx.ground, 0.26);
    // 아지랑이 고리: 가운데서 천천히 퍼지며 사라진다 (2.2초마다 한 번)
    if (heat > 0.05) {
      const ph = ((el - IGNITE) / 2.2) % 1;
      rig.k.wave = placeDecal(rig.wave, rig.k.wave, c.x, c.z, Math.round(c.R * (0.15 + 0.85 * easeOut(ph)) * 4) / 4, 0, 0.35 * heat * Math.sin(ph * Math.PI), ctx.ground, 0.24);
    } else { rig.wave.hide(); rig.k.wave = undefined; }
    // ── 폭발: 짧고 센 섬광 · 충격 고리 두 겹 · 잔불 ──
    if (after >= 0 && !c.once.has('boom')) {
      c.once.add('boom');
      vfx.kick += 0.7;
      const nb = ctx.heavy ? 90 : 44;
      for (let i = 0; i < nb; i++) {
        const a = Math.random() * Math.PI * 2, up = 0.15 + Math.random() * 0.8, sp = 12 + Math.random() * 24;
        sparks.emit(c.x, gy + 0.8, c.z, Math.cos(a) * sp * (1 - up * 0.5), sp * up, Math.sin(a) * sp * (1 - up * 0.5), 0.5 + Math.random() * 0.8, 0.25 + Math.random() * 0.35, Math.random() < 0.35 ? WHITE : P_EMBER, 1.5, 18, 1.2, 2.2);
      }
      // 잔불: 낮게 깔려 천천히 떠오르다 꺼진다
      const ne = ctx.heavy ? 40 : 18;
      for (let i = 0; i < ne; i++) {
        const a = Math.random() * Math.PI * 2, rr = c.R * Math.sqrt(Math.random()) * 0.9;
        const x = c.x + Math.cos(a) * rr, z = c.z + Math.sin(a) * rr;
        sparks.emit(x, ctx.ground(x, z) + 0.3, z, (Math.random() - 0.5) * 0.8, 0.8 + Math.random() * 1.6, (Math.random() - 0.5) * 0.8, 1.4 + Math.random() * 1.4, 0.16 + Math.random() * 0.14, P_EMBER, 1.1, -0.3, 0.5, 0.8);
      }
    }
    const R2 = c.R2 || c.R * 1.18;
    if (after >= 0 && after < 1.2) {
      const fa = after;
      // 섬광: 0.18초 안에 확 터졌다 사라진다
      const fk = Math.max(0, 1 - fa / 0.22);
      rig.flash.visible = fk > 0;
      rig.flash.position.set(c.x, gy + 3, c.z); rig.flash.quaternion.copy(_q);
      rig.flash.scale.setScalar(R2 * (0.9 + 0.8 * (1 - fk))); op(rig.flash, fk * fk); tint(rig.flash, WHITE, 1.6);
      // 불덩이: 짧게 부풀었다 꺼진다
      const fb = easeOut(clamp01(fa / 0.25));
      rig.fire.visible = fa < 0.7;
      rig.fire.position.set(c.x, gy + 1.5 + fb * 3, c.z); rig.fire.quaternion.copy(_q);
      rig.fire.scale.setScalar(R2 * (0.2 + 0.45 * fb)); op(rig.fire, clamp01(1 - fa / 0.7)); tint(rig.fire, fa < 0.15 ? WHITE : SUN, 1.1);
      if (fa < 0.3) beams.add(c.x, gy, c.z, c.x, gy + 34, c.z, 4 * (1 - fa / 0.3) + 0.6, WHITE, 0.85 * (1 - fa / 0.3));
      const sr = R2 * (0.1 + 0.95 * easeOut(clamp01(fa / 0.45)));
      rig.k.shock = placeDecal(rig.shock, rig.k.shock, c.x, c.z, Math.round(sr * 2) / 2, 0, 1.4 * clamp01(1 - fa / 0.55), ctx.ground, 0.3);
      const sr2 = R2 * (0.05 + 0.8 * easeOut(clamp01((fa - 0.08) / 0.6)));
      rig.k.shock2 = placeDecal(rig.shock2, rig.k.shock2, c.x, c.z, Math.round(sr2 * 2) / 2, 0, fa < 0.08 ? 0 : 0.8 * clamp01(1 - (fa - 0.08) / 0.7), ctx.ground, 0.28);
    } else {
      rig.fire.visible = rig.flash.visible = false;
      rig.shock.hide(); rig.k.shock = undefined; rig.shock2.hide(); rig.k.shock2 = undefined;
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
      for (let i = 0; i < 2; i++) if (!on[i]) rigs[i].reset();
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
