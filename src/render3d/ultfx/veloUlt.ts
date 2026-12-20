/**
 * 5.27 벨로 궁극기 「항성 낙인」 입체 연출 (그림만: 피해·버프는 엔진 effects 그대로 읽는다)
 *
 *  · 꽂음   : 쓰고 0.35초 뒤 달아오른 대검(낙인 검)이 벨로가 선 자리에 내리꽂힌다. 쿵 하는 순간 불티가 튀고,
 *             칼날 자리에서 용암 균열이 둘레(210)까지 갈라져 퍼진다.
 *  · 이어짐 : 원 안은 끓는 쇳물 웅덩이: 검게 굳은 껍질 사이로 쇳물 빛이 일렁이고, 거품이 터지며 불티가 피어오른다.
 *             검은 그 자리에 꽂힌 채 달아올라 있다. 벨로 몸 둘레에는 열기 오라(발밑 불 고리 · 일렁이는 불꽃 · 불티)가 따라다닌다.
 *  (5.27.1) 꽂는 순간의 무게감: 검이 높은 하늘에서 빛 꼬리를 끌며 떨어지고, 박히는 순간 흰 섬광 · 땅을 훑는 충격 고리 ·
 *             흙먼지 고리 · 튀는 불티. 균열은 처음에 확 달아올랐다가 은은히 맥동한다. 바닥 덮개(쇳물·껍질)는 옅게.
 *  · 식음   : 장판이 끝나면 쇳물 빛이 꺼지며 검은 껍질만 잠깐 남고, 검은 불티로 흩어진다.
 *
 * 엔진을 확인한 것: 궁극기 장판(zone)은 fromUid 없이 쓴 자리(영웅 자리)에 놓여 움직이지 않는다 → 원·검은 꽂은 자리에 남는다.
 *                   오라는 heroUnit(s, owner) 의 지금 자리를 매 프레임 따라간다(버프 10초 = 장판 10초).
 * 엔진에서 읽는 것: s.effects 중 sourceSkillId 'ult_velo' · ult 인 zone(자리·반지름·지속·경과)과 owner,
 *                  heroUnit(s, owner) 의 자리(플레이어·AI 아군).
 */
import * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import { heroUnit } from '../../engine/hero';
import { K, clamp01, easeOut } from '../skillVfx';
import type { UltVfx, VfxCtx } from './types';
import { Clock, Sparks, softDot } from './sparks';
import { Beams, GroundDecal, Sprites, bandTex, canvasTex, hash } from './kitB';
import { ZoneCasts, placeDecal, type DCast } from './dKit';

const TAIL = 1.8;
const DROP = 0.35;            // 검이 떨어지기 시작하는 때 (엔진 섬광 뒤)
const HIT = 0.55;             // 꽂히는 때
const CRACK_T = 0.8;          // 균열이 가장자리까지 가는 시간
const SWORD_K = 1.7;          // 검 크기
const DROP_H = 26;            // 검이 떨어지기 시작하는 높이(m)
const DUST = new THREE.Color(0.42, 0.36, 0.32);
const MOLTEN = new THREE.Color(1.0, 0.45, 0.08);
const HOT = new THREE.Color(1.4, 0.95, 0.35);
const DEEP = new THREE.Color(0.9, 0.2, 0.04);
const P_EMBER = new THREE.Color(1.7, 0.75, 0.2);
const P_SPARK = new THREE.Color(1.8, 1.3, 0.6);
const WHITE_HOT = new THREE.Color(1.5, 1.35, 1.1);

function rnd(seed: number): () => number { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

/** 용암 균열: 가운데서 갈라져 나가는 굵은 금과 잔금 */
function crackTex(): THREE.Texture | null {
  return canvasTex(512, (g, c) => {
    const r = rnd(17);
    g.lineCap = 'round'; g.lineJoin = 'round';
    const crack = (x: number, y: number, a: number, len: number, w: number, depth: number): void => {
      const seg = 7;
      const pts: Array<[number, number]> = [[x, y]];
      for (let k = 0; k < seg; k++) { a += (r() - 0.5) * 0.7; x += Math.cos(a) * len / seg; y += Math.sin(a) * len / seg; pts.push([x, y]); }
      for (const [ww, col] of [[w * 3.2, 'rgba(255,90,20,0.25)'], [w * 1.6, 'rgba(255,170,60,0.75)'], [w * 0.6, 'rgba(255,245,200,1)']] as Array<[number, string]>) {
        g.strokeStyle = col; g.lineWidth = ww;
        g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts) g.lineTo(p[0], p[1]); g.stroke();
      }
      if (depth > 0) for (let i = 2; i < seg; i += 2) if (r() < 0.75) crack(pts[i][0], pts[i][1], a + (r() < 0.5 ? 1 : -1) * (0.5 + r() * 0.6), len * 0.45, w * 0.6, depth - 1);
    };
    for (let i = 0; i < 11; i++) crack(c, c, (i / 11) * Math.PI * 2 + r() * 0.35, c * (0.8 + r() * 0.18), 4.5, 2);
    // 가운데 칼날 자리 (가장 뜨겁다)
    const gr = g.createRadialGradient(c, c, 0, c, c, c * 0.14);
    gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.5, 'rgba(255,170,60,0.7)'); gr.addColorStop(1, 'rgba(255,90,20,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
  });
}

/** 쇳물 웅덩이 빛 (얼룩진 덩어리, 가장자리 옅게) */
function poolTex(): THREE.Texture | null {
  return canvasTex(256, (g, c) => {
    const r = rnd(23);
    for (let i = 0; i < 46; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * c * 0.85, x = c + Math.cos(a) * d, y = c + Math.sin(a) * d, rr = 8 + r() * 20;
      const b = g.createRadialGradient(x, y, 0, x, y, rr);
      b.addColorStop(0, 'rgba(255,255,255,0.6)'); b.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = b; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
    }
    g.globalCompositeOperation = 'destination-in';
    const f = g.createRadialGradient(c, c, 0, c, c, c);
    f.addColorStop(0, 'rgba(0,0,0,1)'); f.addColorStop(0.82, 'rgba(0,0,0,0.85)'); f.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = f; g.fillRect(0, 0, c * 2, c * 2);
  });
}

/** 검게 굳은 껍질 (판 사이로 빛이 비치도록 금을 비워 둔다) */
function crustTex(): THREE.Texture | null {
  return canvasTex(256, (g, c) => {
    const r = rnd(61);
    g.fillStyle = 'rgba(28,14,8,0.85)'; g.beginPath(); g.arc(c, c, c * 0.98, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.strokeStyle = 'rgba(0,0,0,1)'; g.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      let x = r() * c * 2, y = r() * c * 2, a = r() * Math.PI * 2;
      g.lineWidth = 2 + r() * 4;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { a += (r() - 0.5) * 1.6; x += Math.cos(a) * 14; y += Math.sin(a) * 14; g.lineTo(x, y); }
      g.stroke();
    }
    g.globalCompositeOperation = 'destination-in';
    const f = g.createRadialGradient(c, c, c * 0.1, c, c, c);
    f.addColorStop(0, 'rgba(0,0,0,0.5)'); f.addColorStop(0.5, 'rgba(0,0,0,1)'); f.addColorStop(0.9, 'rgba(0,0,0,0.9)'); f.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = f; g.fillRect(0, 0, c * 2, c * 2);
  });
}

function rimTex(): THREE.Texture | null {
  return canvasTex(512, (g, c) => {
    const gr = g.createRadialGradient(c, c, c * 0.6, c, c, c);
    // 얇은 고리: 바깥 가장자리는 완전히 투명 (네모 판이 보이지 않게)
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.86, 'rgba(255,255,255,0.05)'); gr.addColorStop(0.95, 'rgba(255,255,255,0.3)'); gr.addColorStop(0.968, 'rgba(255,255,255,1)'); gr.addColorStop(0.98, 'rgba(255,255,255,0.3)'); gr.addColorStop(0.993, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
  });
}

/** 거품이 터지는 고리 */
function bubbleTex(): THREE.Texture | null {
  return canvasTex(64, (g, c) => {
    const gr = g.createRadialGradient(c, c, c * 0.4, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,0.15)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
  });
}

/** 불꽃 혀 (아래 넓고 위로 뾰족) */
function flameTex(): THREE.Texture | null {
  return canvasTex(64, (g, c) => {
    const gr = g.createRadialGradient(c, c * 1.45, 2, c, c * 1.2, c * 1.2);
    gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.35, 'rgba(255,160,60,0.75)'); gr.addColorStop(1, 'rgba(255,80,20,0)');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(c, 2); g.quadraticCurveTo(c * 1.75, c * 1.2, c, c * 2 - 2); g.quadraticCurveTo(c * 0.25, c * 1.2, c, 2); g.fill();
  });
}

type Key = { x: number; z: number; R: number; rot: number } | undefined;

/** 대검 한 자루 (칼끝이 0, 위로 자루) */
function buildSword(steel: THREE.Material, glow: THREE.Material): { root: THREE.Group; glowMeshes: THREE.Mesh[] } {
  const root = new THREE.Group();
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.62, 3.0, 0.12).translate(0, 1.5, 0), steel);
  // 칼끝을 뾰족하게: 맨 아래 꼭짓점 폭을 줄인다
  const pos = blade.geometry.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 0.01) pos.setX(i, pos.getX(i) * 0.08);
  blade.geometry.computeVertexNormals();
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.9, 0.16).translate(0, 1.5, 0), glow);  // 가운데 달군 홈
  const guard = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.2, 0.3).translate(0, 3.05, 0), steel);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.9, 8).translate(0, 3.6, 0), steel);
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8).translate(0, 4.1, 0), glow);
  root.add(blade, edge, guard, grip, pommel);
  for (const m of [blade, edge, guard, grip, pommel]) { m.userData.ownGeo = true; m.castShadow = false; }
  return { root, glowMeshes: [edge, pommel] };
}

class Rig {
  readonly root = new THREE.Group();
  readonly crack: GroundDecal; readonly pool: GroundDecal; readonly crust: GroundDecal; readonly rim: GroundDecal; readonly aura: GroundDecal; readonly shock: GroundDecal;
  readonly sword: THREE.Group;
  k: Record<'crack' | 'pool' | 'crust' | 'rim' | 'aura' | 'shock', Key> = { crack: undefined, pool: undefined, crust: undefined, rim: undefined, aura: undefined, shock: undefined };
  constructor(tx: Record<string, THREE.Texture | null>, steel: THREE.Material, glow: THREE.Material) {
    this.crust = new GroundDecal(tx.crust, new THREE.Color(1, 1, 1), false, 24, 4);
    this.pool = new GroundDecal(tx.pool, DEEP.clone(), true, 24, 5);
    this.crack = new GroundDecal(tx.crack, MOLTEN.clone(), true, 28, 5);
    this.rim = new GroundDecal(tx.rim, MOLTEN.clone(), true, 28, 5);
    this.aura = new GroundDecal(tx.rim, HOT.clone(), true, 10, 6);
    this.shock = new GroundDecal(tx.rim, HOT.clone(), true, 24, 6);
    this.sword = buildSword(steel, glow).root;
    this.root.add(this.crust.mesh, this.pool.mesh, this.crack.mesh, this.rim.mesh, this.aura.mesh, this.shock.mesh, this.sword);
    this.root.visible = false;
  }
  reset(): void { this.root.visible = false; this.k = { crack: undefined, pool: undefined, crust: undefined, rim: undefined, aura: undefined, shock: undefined }; }
  dispose(): void {
    this.crust.dispose(); this.pool.dispose(); this.crack.dispose(); this.rim.dispose(); this.aura.dispose(); this.shock.dispose();
    this.sword.traverse((o) => { if (o.userData.ownGeo) (o as THREE.Mesh).geometry.dispose(); });
  }
}

export function makeVeloUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const tx = { crack: crackTex(), pool: poolTex(), crust: crustTex(), rim: rimTex(), bubble: bubbleTex(), flame: flameTex(), dot: softDot(), band: bandTex() };
  // 검 재질은 두 벌이 같이 쓴다 (두 궁극기가 동시에 서로 다른 밝기일 일은 드물어 함께 고친다)
  const steel = new THREE.MeshStandardMaterial({ color: 0x6a5c52, emissive: 0xff5a14, emissiveIntensity: 0.2, roughness: 0.4, metalness: 0.6, transparent: true, opacity: 1 });
  const glow = new THREE.MeshBasicMaterial({ color: HOT.clone(), transparent: true, opacity: 1, toneMapped: false, fog: false });
  const rigs = [new Rig(tx, steel, glow), new Rig(tx, steel, glow)];
  for (const r of rigs) group.add(r.root);
  const bubbles = new Sprites(40, tx.bubble, true, true, 6, true);
  const flames = new Sprites(40, tx.flame, false, true, 7);
  const glows = new Sprites(12, tx.dot, false, true, 6);
  const sparks = new Sparks(300, tx.dot, true);
  // 흙먼지: 보통 섞기 (밝은 눈밭에서도 보이는 어두운 먼지)
  const dust = new Sparks(80, tx.dot, false);
  const trails = new Beams(4, tx.band, true, 7);
  group.add(bubbles.mesh, flames.mesh, glows.mesh, sparks.mesh, dust.mesh, trails.mesh);
  const casts = new ZoneCasts('ult_velo', TAIL);
  const clock = new Clock();

  function drawCast(s: BattleState, c: DCast, rig: Rig, t: number, dt: number, ctx: VfxCtx): void {
    const el = t - c.start, after = c.live ? -1 : t - c.endAt;
    const R = c.R, gy = ctx.ground(c.x, c.z);
    rig.root.visible = true;
    const cool = after < 0 ? 0 : clamp01(after / 1.2);              // 0→1 식음
    const live = after < 0 ? clamp01((c.dur - el) / 0.6) : 0;
    // ── 검: 떨어져 꽂힌다 ──
    const fall = clamp01((el - DROP) / (HIT - DROP));
    const swordOn = el >= DROP && cool < 1;
    rig.sword.visible = swordOn;
    if (swordOn) {
      const drop = (1 - fall * fall) * DROP_H;
      // 병력(2m 안팎)보다 큰 낙인 검: 위에서 내려다봐도 칼자루·날밑이 보이게 키우고 화면 쪽으로 조금 기울인다
      rig.sword.scale.setScalar(SWORD_K);
      rig.sword.position.set(c.x, gy - 0.9 * SWORD_K + drop, c.z);
      rig.sword.rotation.set(0.28, hash(c.id) * 0.8 - 0.4, -0.1);
      const heat = after < 0 ? 0.75 + 0.25 * Math.sin(ctx.realTime * 3.2) : 1 - cool;
      steel.emissiveIntensity = 0.1 + 0.25 * heat;
      steel.opacity = 1 - clamp01((after - 0.6) / 0.6);
      (glow as THREE.MeshBasicMaterial).opacity = heat * steel.opacity;
      // 검 밑동의 빛 (꽂힌 뒤 은은하게)
      glows.add(c.x, gy + 1.2, c.z, 6 + 1.5 * Math.sin(ctx.realTime * 4), HOT, 0.4 * heat * (fall >= 1 ? 1 : 0.2));
      // 떨어지는 동안: 검 뒤로 하늘까지 빛 꼬리
      if (fall < 1) trails.add(c.x, gy + drop + 4, c.z, c.x, gy + drop + 4 + 10 + 14 * fall, c.z, 1.1, HOT, 0.9 * (0.4 + 0.6 * fall));
    }
    // ── 꽂히는 순간의 무게: 흰 섬광 · 땅을 훑는 충격 고리 ──
    const sinceHit = el - HIT;
    if (sinceHit >= 0 && sinceHit < 0.5 && after < 0) {
      const fk = Math.max(0, 1 - sinceHit / 0.2);
      // 화면을 보는 판이 땅에 반쯤 묻히지 않게 판 크기만큼 띄운다
      const fs = R * 0.8 * (0.7 + 0.5 * (1 - fk));
      glows.add(c.x, gy + fs * 0.3, c.z, fs, WHITE_HOT, fk * fk * 1.4);
      glows.add(c.x, gy + R * 0.12, c.z, R * 0.4, HOT, 0.9 * Math.max(0, 1 - sinceHit / 0.45));
      if (sinceHit < 0.12) trails.add(c.x, gy, c.z, c.x, gy + 30, c.z, 3 * (1 - sinceHit / 0.12) + 0.5, WHITE_HOT, 0.9 * (1 - sinceHit / 0.12));
    }
    if (sinceHit >= 0 && sinceHit < 0.6) {
      const sr = R * (0.08 + 1.0 * easeOut(clamp01(sinceHit / 0.45)));
      rig.k.shock = placeDecal(rig.shock, rig.k.shock, c.x, c.z, Math.round(sr * 2) / 2, 0, 1.5 * clamp01(1 - sinceHit / 0.55), ctx.ground, 0.3);
    } else { rig.shock.hide(); rig.k.shock = undefined; }
    // 꽂히는 순간
    if (el >= HIT && !c.once.has('hit')) {
      c.once.add('hit');
      vfx.kick += 0.8;
      const n = ctx.heavy ? 90 : 40;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, up = 0.3 + Math.random() * 0.8, sp = 8 + Math.random() * 20;
        sparks.emit(c.x, gy + 0.5, c.z, Math.cos(a) * sp * (1 - up * 0.5), sp * up, Math.sin(a) * sp * (1 - up * 0.5), 0.5 + Math.random() * 0.7, 0.22 + Math.random() * 0.26, Math.random() < 0.45 ? P_SPARK : P_EMBER, 1.4, 22, 0.6, 2.2);
      }
      // 낮게 깔려 퍼지는 흙먼지 고리
      const nd = ctx.heavy ? 40 : 20;
      for (let i = 0; i < nd; i++) {
        const a = (i / nd) * 6.283 + Math.random() * 0.2, sp = 9 + Math.random() * 6;
        dust.emit(c.x + Math.cos(a) * 1.5, gy + 0.6, c.z + Math.sin(a) * 1.5, Math.cos(a) * sp, 0.6 + Math.random() * 1.2, Math.sin(a) * sp, 0.9 + Math.random() * 0.5, 2.4 + Math.random() * 1.6, DUST, 1, 0, 2.2, 0);
      }
    }
    // ── 땅: 균열이 퍼지고 쇳물이 고인다 ──
    const spread = easeOut(clamp01((el - HIT) / CRACK_T));
    const pulse = 0.85 + 0.15 * Math.sin(ctx.realTime * 2.4 + c.id);
    const glowK = after < 0 ? live : 1 - cool;
    // 균열: 갈라지는 동안 하얗게 달아올랐다가(1.7) 가라앉아 천천히 숨쉬듯 맥동한다(0.5~0.85)
    const flare = Math.max(0, 1 - (el - HIT) / 0.9);
    const breathe = 0.68 + 0.17 * Math.sin(ctx.realTime * 2.2 + c.id);
    rig.k.crack = placeDecal(rig.crack, rig.k.crack, c.x, c.z, Math.max(0.1, Math.round(R * spread * 4) / 4), hash(c.id, 1) * 6, (breathe + 1.0 * flare * flare) * glowK * (spread > 0 ? 1 : 0), ctx.ground, 0.24);
    const poolK = clamp01((el - HIT - 0.3) / 1.2);
    rig.k.pool = placeDecal(rig.pool, rig.k.pool, c.x, c.z, R * 0.92, hash(c.id, 2) * 6, 0.3 * poolK * glowK * (0.8 + 0.2 * Math.sin(ctx.realTime * 1.7)), ctx.ground, 0.2);
    rig.k.crust = placeDecal(rig.crust, rig.k.crust, c.x, c.z, R * 0.92, hash(c.id, 3) * 6, 0.38 * poolK * (after < 0 ? 1 : 1 - clamp01((after - 0.6) / 1.2)), ctx.ground, 0.17);
    const rimOn = after < 0 ? clamp01((el - HIT) / 0.5) : clamp01(1 - after / 0.6);
    rig.k.rim = placeDecal(rig.rim, rig.k.rim, c.x, c.z, R, 0, 0.5 * rimOn * pulse, ctx.ground, 0.26);
    // 거품 · 불티
    if (after < 0 && poolK > 0) {
      const nb = ctx.heavy ? 10 : 5;
      for (let i = 0; i < nb; i++) {
        const ph = (t * (0.6 + 0.5 * hash(i, 4)) + hash(i, 5)) % 1;
        const cyc = Math.floor(t * (0.6 + 0.5 * hash(i, 4)) + hash(i, 5));
        const a = hash(i, cyc) * 6.283, rr = R * 0.9 * Math.sqrt(hash(i + 50, cyc));
        const x = c.x + Math.cos(a) * rr, z = c.z + Math.sin(a) * rr;
        bubbles.add(x, ctx.ground(x, z) + 0.3, z, 0.4 + 1.2 * ph, HOT, (1 - ph) * 0.6 * poolK, 0);
        if (ph > 0.9 && Math.random() < 0.5) sparks.emit(x, ctx.ground(x, z) + 0.3, z, (Math.random() - 0.5) * 1.5, 3 + Math.random() * 3, (Math.random() - 0.5) * 1.5, 0.6, 0.25, P_EMBER, 1.2, 8, 0.3, 1);
      }
      const rate = (ctx.heavy ? 18 : 7) * dt;
      let n = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0);
      while (n-- > 0) {
        const a = Math.random() * 6.283, rr = R * Math.sqrt(Math.random());
        const x = c.x + Math.cos(a) * rr, z = c.z + Math.sin(a) * rr;
        sparks.emit(x, ctx.ground(x, z) + 0.2, z, (Math.random() - 0.5) * 0.8, 1.6 + Math.random() * 2.2, (Math.random() - 0.5) * 0.8, 1 + Math.random() * 0.9, 0.18 + Math.random() * 0.16, P_EMBER, 1, -0.6, 0.4, 1);
      }
    }
    // 식을 때 검이 불티로 흩어진다
    if (after >= 0 && after < 1 && Math.random() < (ctx.heavy ? 0.8 : 0.35)) {
      sparks.emit(c.x + (Math.random() - 0.5) * 0.6, gy + Math.random() * 3.2, c.z + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 1.5, 1 + Math.random() * 2, (Math.random() - 0.5) * 1.5, 0.9, 0.22, P_EMBER, 0.9, -1, 0.5, 0);
    }
    // ── 벨로 몸 둘레 열기 오라 (지금 자리를 따라간다) ──
    const hero = heroUnit(s, c.owner);
    const auraK = after < 0 ? clamp01((el - HIT) / 0.4) * live : 0;
    if (hero && auraK > 0.01) {
      const hx = hero.pos.x * K, hz = hero.pos.y * K, hy = ctx.ground(hx, hz);
      const top = ctx.topOf(hero);
      const ar = hero.radius * K * 2.4 + 0.8;
      rig.k.aura = placeDecal(rig.aura, rig.k.aura, Math.round(hx * 10) / 10, Math.round(hz * 10) / 10, ar, 0, 0.95 * auraK * pulse, ctx.ground, 0.3);
      const nf = ctx.heavy ? 9 : 5;
      for (let i = 0; i < nf; i++) {
        const a = (i / nf) * 6.283 + ctx.realTime * 1.6;
        const ph = (ctx.realTime * (1.4 + 0.4 * hash(i, 8)) + hash(i, 9)) % 1;
        const x = hx + Math.cos(a) * ar * 0.75, z = hz + Math.sin(a) * ar * 0.75;
        flames.add(x, hy + 0.5 + ph * top * 0.7, z, (1.1 + 0.8 * (1 - ph)) * (0.8 + 0.4 * hash(i, 10)), MOLTEN, 0.9 * auraK * Math.sin(ph * Math.PI), 0, 1.7);
      }
      glows.add(hx, hy + top * 0.5, hz, ar * 2.4, MOLTEN, 0.3 * auraK);
      if (Math.random() < dt * (ctx.heavy ? 14 : 6)) {
        const a = Math.random() * 6.283;
        sparks.emit(hx + Math.cos(a) * ar * 0.6, hy + Math.random() * top, hz + Math.sin(a) * ar * 0.6, (Math.random() - 0.5) * 0.6, 1.5 + Math.random() * 1.5, (Math.random() - 0.5) * 0.6, 0.9, 0.2, P_EMBER, 1.1, -0.5, 0.3, 1);
      }
    } else { rig.aura.hide(); rig.k.aura = undefined; }
  }

  const vfx: UltVfx = {
    group, kick: 0,
    update(s: BattleState, ctx: VfxCtx) {
      const list = casts.scan(s);
      if (!list.length && !sparks.live && !dust.live && !group.visible) { clock.reset(); return; }
      const t = s.time;
      const dt = clock.step(t);
      group.visible = true;
      bubbles.begin(ctx.camera); flames.begin(ctx.camera); glows.begin(ctx.camera); trails.begin(ctx.camera);
      const on = [false, false];
      for (const c of list) { on[c.slot] = true; drawCast(s, c, rigs[c.slot], t, dt, ctx); }
      for (let i = 0; i < 2; i++) if (!on[i]) rigs[i].reset();
      bubbles.end(); flames.end(); glows.end(); trails.end();
      sparks.tick(dt, ctx.camera); dust.tick(dt, ctx.camera);
      if (!list.length && !sparks.live && !dust.live) group.visible = false;
    },
    dispose() {
      for (const r of rigs) r.dispose();
      steel.dispose(); glow.dispose();
      bubbles.dispose(); flames.dispose(); glows.dispose(); sparks.dispose(); dust.dispose(); trails.dispose();
      for (const k of Object.values(tx)) k?.dispose();
    },
  };
  return vfx;
}
