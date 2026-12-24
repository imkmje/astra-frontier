/**
 * 4.75.1 스킬 연출 계열별 3D 모양 (skillLooks.ts 의 계열 표를 따른다).
 *
 *  광선   · 불: 노즐에서 퍼지는 불길 원뿔   · 물: 포물선 물줄기와 물보라   · 얼음: 날아가는 얼음 조각 폭풍
 *         · 위상: 땅이 갈라지는 공간 균열   · 항성: 하늘에서 비스듬히 꽂히는 햇빛 기둥
 *         · 기계: 궤도에서 내리꽂혀 줄을 긋는 레이저 / 기총 소사(탄착이 줄을 따라 튄다)
 *  범위 타격 (바닥 원·충격파는 공용, 떨어지는 것·솟는 것만 계열별)
 *         · 얼음 창과 솟는 얼음 가시 · 작은 태양과 햇살 · 안으로 접히는 고리와 튀는 조각 · 퍼지는 소리 고리와 넋
 *         · 포자 주머니와 포자 구름 · 떨어지는 고철 덩이와 파편 · 불꽃 · 물기둥
 *  지대   · 전자 방전/지뢰 · 포자 구름 · 메아리 물결 · 시계 고리(정지장) · 자기장 고리 · 서리 바닥과 얼음 결정
 *  강화·치유: 공용 고리 위에 계열 모양이 솟는다 (얼음 결정·햇살·소리 고리·포자·부품·조각·불티·물방울)
 */
import * as THREE from 'three';
import type { ActiveEffectState } from '../engine/types';
import type { SkillLook } from '../data/skillLooks';
import { S, crackle, glowMat, clamp01, easeOut, colorOf, strikeShow, pulseShow, K, type Ground, type Show } from './skillVfx';

const WHITE = new THREE.Color(1, 1, 1);
const FIRE_HOT = new THREE.Color(0xffd24a), EMBER = new THREE.Color(0xc23a10);
const hash = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
type Op = { opacity: number };
const op = (o: THREE.Object3D, v: number) => { ((o as THREE.Mesh).material as unknown as Op).opacity = Math.max(0, v); };

function spriteMat(col: THREE.Color, map: THREE.Texture | null = S().soft, solid = false): THREE.SpriteMaterial {
  // solid: 빛을 더하지 않고 제 색으로 덮는다 (눈밭처럼 밝은 바닥에서도 불길·연기·물보라가 보이게)
  return new THREE.SpriteMaterial({ color: col, map, transparent: true, opacity: 0, blending: solid ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
}
function sprites(n: number, col: THREE.Color, parent: THREE.Object3D, solid = false): THREE.Sprite[] {
  const out: THREE.Sprite[] = [];
  for (let i = 0; i < n; i++) { const s = new THREE.Sprite(spriteMat(col.clone(), S().soft, solid)); parent.add(s); out.push(s); }
  return out;
}
const SMOKE = new THREE.Color(0x3a302a);
/** 바닥에 눕힌 판 (x 가 길이) */
function floorPlane(col: THREE.Color, map: THREE.Texture | null): THREE.Mesh {
  const m = new THREE.Mesh(S().plane, glowMat(col, map)); m.rotation.x = -Math.PI / 2; return m;
}

/* 공용 작은 도형 */
let geo: { octa: THREE.OctahedronGeometry; tetra: THREE.TetrahedronGeometry; spike: THREE.ConeGeometry; box: THREE.BoxGeometry; arc: THREE.TorusGeometry; mine: THREE.CylinderGeometry; rock: THREE.DodecahedronGeometry } | null = null;
function G() {
  return (geo ??= {
    octa: new THREE.OctahedronGeometry(1, 0),
    tetra: new THREE.TetrahedronGeometry(1, 0),
    spike: new THREE.ConeGeometry(0.5, 1, 6).translate(0, 0.5, 0),
    box: new THREE.BoxGeometry(1, 1, 1),
    arc: new THREE.TorusGeometry(1, 0.035, 4, 28, Math.PI),
    mine: new THREE.CylinderGeometry(0.45, 0.55, 0.22, 8),
    rock: new THREE.DodecahedronGeometry(1, 0),
  });
}
const iceMat = () => new THREE.MeshStandardMaterial({ color: 0xd6f2ff, emissive: 0x3d8fb8, emissiveIntensity: 0.7, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.9, flatShading: true, fog: false });
const metalMat = (c = 0x6e665e) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.7, flatShading: true, transparent: true, opacity: 1, fog: false });

/* 균열 무늬: 가운데 들쭉날쭉한 빛 줄 (가로가 광선 방향) */
let riftTex: THREE.Texture | null | undefined;
function rift(): THREE.Texture | null {
  if (riftTex !== undefined) return riftTex;
  if (typeof document === 'undefined') return (riftTex = null);
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d'); if (!g) return (riftTex = null);
  const path = () => { g.beginPath(); g.moveTo(0, 32); for (let x = 8; x <= 256; x += 8) g.lineTo(x, 32 + (hash(x) - 0.5) * 26 * Math.sin((x / 256) * Math.PI)); };
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 16; path(); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 7; path(); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,1)'; g.lineWidth = 2.5; path(); g.stroke();
  for (let i = 0; i < 14; i++) { // 잔금
    const x = 16 + hash(i * 3) * 224, y = 32 + (hash(i * 5) - 0.5) * 18;
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y);
    g.lineTo(x + (hash(i * 7) - 0.5) * 30, y + (hash(i * 11) > 0.5 ? 1 : -1) * (8 + hash(i) * 14)); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return (riftTex = t);
}

/* ═══════════════════════ 광선 ═══════════════════════ */
type BeamFx = Extract<ActiveEffectState['effect'], { kind: 'beam' }>;
function beamFrame(e: ActiveEffectState, ground: Ground) {
  const fx = e.effect as BeamFx;
  const L = fx.length * K, W = fx.width * K;
  const X = e.pos.x * K, Z = e.pos.y * K;
  const ex = X + Math.cos(e.dir) * L, ez = Z + Math.sin(e.dir) * L;
  const root = new THREE.Group();
  root.position.set(X, Math.max(ground(X, Z), (ground(X, Z) + ground(ex, ez) + ground((X + ex) / 2, (Z + ez) / 2)) / 3) + 0.08, Z);
  root.rotation.y = -e.dir;
  return { fx, L, W, root, col: colorOf(e), dur: fx.duration };
}

/** 불길: 노즐에서 앞으로 퍼지는 불덩이 원뿔 + 뜨거운 심지 + 그을린 바닥 */
function flameBeam(e: ActiveEffectState, ground: Ground): Show {
  const { L, W, root, col, dur } = beamFrame(e, ground);
  const scorch = floorPlane(EMBER.clone(), S().soft); root.add(scorch);
  const nozzle = new THREE.Sprite(spriteMat(FIRE_HOT.clone().lerp(WHITE, 0.5))); nozzle.position.set(0.4, 1.1, 0); root.add(nozzle);
  const puffs = sprites(54, col, root, true);
  const glows = sprites(18, FIRE_HOT.clone(), root);
  const tmp = new THREE.Color();
  return {
    root, tail: 0.6,
    tick(live, after, t) {
      const el = live ? live.elapsed : dur + after;
      const grow = easeOut(clamp01(el / 0.18));
      const fade = live ? 1 : clamp01(1 - after / 0.45);
      const len = L * grow;
      scorch.scale.set(len, W * 0.9, 1); scorch.position.x = len / 2; op(scorch, 0.32 * fade);
      nozzle.scale.setScalar(1.6 + 0.4 * Math.sin(t * 41)); op(nozzle, 0.9 * fade);
      puffs.forEach((s, i) => {
        const h1 = hash(i), h2 = hash(i + 50), h3 = hash(i + 99);
        const p = (t * (1.7 + h1 * 0.9) + h2) % 1;
        const x = p * L;
        if (x > len + 0.5) { op(s, 0); return; }
        const z = (h3 - 0.5) * W * (0.3 + p * 1.0);
        s.position.set(x + 0.4, 0.9 + p * 1.5 + Math.sin(t * 9 + i) * 0.2 * p, z);
        s.scale.setScalar((0.7 + p * W * 0.45) * (0.8 + 0.4 * h1));
        // 노즐 앞은 노랗고 뜨겁게, 가며 주황 → 붉은 불 → 끝은 검은 연기
        if (p < 0.25) tmp.copy(FIRE_HOT).lerp(WHITE, 0.4 * (1 - p / 0.25));
        else if (p < 0.55) tmp.copy(FIRE_HOT).lerp(col, (p - 0.25) / 0.3);
        else if (p < 0.8) tmp.copy(col).lerp(EMBER, (p - 0.55) / 0.25);
        else tmp.copy(EMBER).lerp(SMOKE, (p - 0.8) / 0.2);
        (s.material as THREE.SpriteMaterial).color.copy(tmp);
        op(s, Math.min(1, p / 0.06) * (p < 0.8 ? 0.85 : 0.85 * (1 - (p - 0.8) / 0.2) * 0.7) * fade);
      });
      glows.forEach((s, i) => {
        const p = (t * (2.0 + hash(i + 200) * 0.6) + hash(i + 201)) % 1;
        const x = p * L * 0.75;
        if (x > len) { op(s, 0); return; }
        s.position.set(x + 0.4, 1.1 + p * 1.0, (hash(i + 202) - 0.5) * W * 0.5 * p);
        s.scale.setScalar(1 + p * W * 0.4); op(s, (1 - p) * 0.5 * fade);
      });
    },
  };
}

/** 물대포: 포물선 물줄기 + 따라 날아가는 물방울 + 끝의 물보라·거품 고리 */
function waterBeam(e: ActiveEffectState, ground: Ground): Show {
  const { L, W, root, col, dur } = beamFrame(e, ground);
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.6, 1.6, 0), new THREE.Vector3(L * 0.45, 3.4, 0), new THREE.Vector3(L, 0.3, 0));
  const tubeA = new THREE.TubeGeometry(curve, 48, Math.max(0.35, W * 0.09), 8, false);
  const tubeB = new THREE.TubeGeometry(curve, 48, Math.max(0.15, W * 0.035), 6, false);
  const outer = new THREE.Mesh(tubeA, glowMat(col)); outer.userData.ownGeo = true; root.add(outer);
  (outer.material as THREE.MeshBasicMaterial).blending = THREE.NormalBlending; // 밝은 바닥에서도 물줄기가 보이게
  const inner = new THREE.Mesh(tubeB, glowMat(col.clone().lerp(WHITE, 0.7))); inner.userData.ownGeo = true; root.add(inner);
  const wet = floorPlane(col.clone(), S().soft); root.add(wet);
  const foam = new THREE.Mesh(S().ring, glowMat(col.clone().lerp(WHITE, 0.6), S().halo)); foam.position.set(L, 0.1, 0); root.add(foam);
  const drops = sprites(30, col.clone().lerp(WHITE, 0.4), root, true);
  const spray = sprites(26, new THREE.Color(0xeaf8ff), root, true);
  const cA = tubeA.index?.count ?? 0, cB = tubeB.index?.count ?? 0;
  const p3 = new THREE.Vector3();
  return {
    root, tail: 0.55,
    tick(live, after, t) {
      const el = live ? live.elapsed : dur + after;
      const grow = easeOut(clamp01(el / 0.22));
      const fade = live ? 1 : clamp01(1 - after / 0.5);
      tubeA.setDrawRange(0, Math.floor((cA * grow) / 6) * 6); tubeB.setDrawRange(0, Math.floor((cB * grow) / 6) * 6);
      const fl = 0.85 + 0.15 * Math.sin(t * 29);
      op(outer, 0.55 * fade * fl); op(inner, 0.7 * fade * fl);
      wet.scale.set(L * grow * 0.6, W * 0.8, 1); wet.position.x = L * (1 - grow * 0.3); op(wet, 0.22 * fade);
      const fq = (t * 2.2) % 1;
      foam.scale.setScalar(W * (0.25 + 0.55 * fq)); op(foam, grow >= 1 ? (1 - fq) * 0.7 * fade : 0);
      drops.forEach((s, i) => {
        const p = (t * (2.2 + hash(i) * 0.8) + hash(i + 7)) % 1;
        if (p > grow) { op(s, 0); return; }
        curve.getPoint(p, p3);
        s.position.set(p3.x, p3.y + (hash(i + 3) - 0.5) * 0.6, (hash(i + 5) - 0.5) * W * 0.22);
        s.scale.setScalar(0.5 + hash(i + 9) * 0.5); op(s, 0.75 * fade);
      });
      spray.forEach((s, i) => {
        const q = (t * (1.4 + hash(i + 20) * 0.6) + hash(i + 30)) % 1;
        const a = hash(i + 40) * Math.PI * 2, r = q * W * (0.35 + hash(i + 50) * 0.4);
        s.position.set(L + Math.cos(a) * r, 0.3 + q * (1 - q) * 9 * (0.5 + hash(i + 60)), Math.sin(a) * r);
        s.scale.setScalar(0.4 + q * 1.1); op(s, grow >= 1 ? (1 - q) * 0.7 * fade : 0);
      });
    },
  };
}

/** 얼음 조각 폭풍: 길쭉한 얼음 조각이 돌며 줄을 따라 날아가고, 바닥엔 서리 띠와 바람 줄 */
function iceBeam(e: ActiveEffectState, ground: Ground): Show {
  const { L, W, root, col, dur } = beamFrame(e, ground);
  const frost = floorPlane(col.clone(), S().soft); root.add(frost);
  const streaks: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(S().plane, glowMat(WHITE.clone())); m.rotation.x = -Math.PI / 2; root.add(m); streaks.push(m); }
  const shards: THREE.Mesh[] = [];
  const mat = iceMat();
  for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(G().octa, mat); root.add(m); shards.push(m); }
  const glints = sprites(14, col.clone().lerp(WHITE, 0.5), root);
  return {
    root, tail: 0.5,
    tick(live, after, t) {
      const el = live ? live.elapsed : dur + after;
      const grow = easeOut(clamp01(el / 0.25));
      const fade = live ? 1 : clamp01(1 - after / 0.5);
      const len = L * grow;
      frost.scale.set(len, W * 1.1, 1); frost.position.x = len / 2; op(frost, 0.35 * fade);
      streaks.forEach((m, i) => {
        const q = (t * 1.8 + hash(i)) % 1;
        m.scale.set(L * 0.25, 0.12, 1); m.position.set(q * L, 0.05 + i * 0.01, (hash(i + 3) - 0.5) * W);
        op(m, Math.sin(q * Math.PI) * 0.35 * fade * grow);
      });
      mat.opacity = 0.9 * fade;
      shards.forEach((m, i) => {
        const p = (t * (1.1 + hash(i) * 0.7) + hash(i + 11)) % 1;
        const x = p * L;
        m.visible = x <= len && fade > 0.02;
        m.position.set(x, 0.6 + hash(i + 13) * 2.4 + Math.sin(t * 5 + i) * 0.25, (hash(i + 17) - 0.5) * W * 0.95);
        const s = 0.25 + hash(i + 19) * 0.3;
        m.scale.set(s * 3.2, s, s);
        m.rotation.set(t * (6 + hash(i) * 6) + i, 0, (hash(i + 23) - 0.5) * 0.4);
      });
      glints.forEach((s, i) => {
        const p = (t * 1.6 + hash(i + 70)) % 1;
        s.position.set(p * len, 1 + hash(i + 71) * 2, (hash(i + 72) - 0.5) * W * 0.8);
        s.scale.setScalar(0.8 + 0.6 * Math.sin(t * 20 + i)); op(s, 0.6 * fade);
      });
    },
  };
}

/** 공간 균열: 땅이 들쭉날쭉 갈라지며 빛이 새고, 그 위로 세로 틈과 떠오르는 조각 */
function riftBeam(e: ActiveEffectState, ground: Ground): Show {
  const { L, W, root, col, dur } = beamFrame(e, ground);
  const tex = rift();
  const crack = floorPlane(col.clone().lerp(WHITE, 0.3), tex); root.add(crack);
  const glow = floorPlane(col.clone(), S().soft); root.add(glow);
  // 세로 틈: 어두운 속 + 빛 테두리 (위에서 내려다봐도 보이게 두 장을 X 자로)
  const dark = new THREE.Mesh(S().plane, new THREE.MeshBasicMaterial({ color: 0x03070c, map: tex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  root.add(dark);
  const rim = new THREE.Mesh(S().plane, glowMat(col.clone(), tex)); root.add(rim);
  const bits: THREE.Mesh[] = [];
  for (let i = 0; i < 22; i++) { const m = new THREE.Mesh(G().tetra, glowMat(col.clone().lerp(WHITE, hash(i) * 0.5))); root.add(m); bits.push(m); }
  return {
    root, tail: 0.6,
    tick(live, after, t) {
      const el = live ? live.elapsed : dur + after;
      const open = easeOut(clamp01(el / 0.2));
      const fade = live ? clamp01((dur - el) / 0.25 + 0.15) : clamp01(1 - after / 0.6) * 0.15;
      const len = L * open;
      crack.scale.set(len, W * 1.3, 1); crack.position.set(len / 2, 0.06, 0); op(crack, 0.95 * Math.max(fade, live ? 1 : 0) * (live ? 1 : clamp01(1 - after / 0.6)));
      glow.scale.set(len * 1.05, W * 2, 1); glow.position.set(len / 2, 0.04, 0); op(glow, 0.3 * fade * (0.8 + 0.2 * Math.sin(t * 13)));
      const h = 5 * open * (live ? 1 : clamp01(1 - after / 0.4));
      dark.scale.set(len, h, 1); dark.position.set(len / 2, h / 2, 0); dark.rotation.x = Math.PI / 2 - 0.35; op(dark, 0.65 * fade);
      rim.scale.set(len, h * 1.05, 1); rim.position.copy(dark.position); rim.rotation.x = dark.rotation.x; op(rim, 0.6 * fade);
      bits.forEach((m, i) => {
        const q = (t * (0.5 + hash(i) * 0.4) + hash(i + 5)) % 1;
        m.position.set(hash(i + 9) * len, 0.3 + q * 4.5, (hash(i + 13) - 0.5) * W * 0.5);
        m.scale.setScalar((0.15 + hash(i + 17) * 0.3) * (1 - q * 0.5));
        m.rotation.set(t * 3 + i, t * 2 + i * 2, 0);
        op(m, Math.sin(q * Math.PI) * 0.85 * fade);
      });
    },
  };
}

/** 하늘에서 비스듬히 내리꽂는 빛 (항성: 굵은 햇빛 기둥이 줄을 오가며 / 기계: 가는 궤도 레이저가 처음부터 끝까지 긋는다) */
function skyBeam(e: ActiveEffectState, ground: Ground, solar: boolean): Show {
  const { L, W, root, col, dur } = beamFrame(e, ground);
  const trail = floorPlane(col.clone(), S().soft); root.add(trail);
  const burn = floorPlane(col.clone().lerp(WHITE, 0.5), null); root.add(burn);
  const column = new THREE.Mesh(S().col, glowMat(col.clone(), S().fade)); root.add(column);
  const core = new THREE.Mesh(S().col, glowMat(WHITE.clone(), S().fade)); root.add(core);
  const spot = new THREE.Sprite(spriteMat(col.clone().lerp(WHITE, 0.5))); root.add(spot);
  const ring = new THREE.Mesh(S().ring, glowMat(col.clone(), S().halo)); root.add(ring);
  const motes = sprites(solar ? 22 : 12, col.clone().lerp(WHITE, 0.3), root);
  const up = new THREE.Vector3(0, 1, 0), dirV = new THREE.Vector3();
  const R = solar ? Math.max(1.6, W * 0.42) : Math.max(0.5, W * 0.14);
  const top = solar ? new THREE.Vector3(-14, 40, 8) : new THREE.Vector3(-3, 60, 2);
  return {
    root, tail: 0.5,
    tick(live, after, t) {
      const el = live ? live.elapsed : dur + after;
      const on = easeOut(clamp01(el / 0.25));
      const fade = live ? 1 : clamp01(1 - after / 0.5);
      // 빛이 닿는 자리: 항성은 줄을 따라 오가고, 레이저는 처음부터 끝까지 한 번 긋는다
      const k = solar ? 0.5 - 0.5 * Math.cos(Math.min(el, dur) / Math.max(0.3, dur) * Math.PI * 3) : clamp01(el / Math.max(0.2, dur * 0.9));
      const sx = k * L;
      const seen = solar ? L : sx;
      trail.scale.set(Math.max(0.01, seen), W * (solar ? 1.4 : 0.9), 1); trail.position.x = seen / 2; op(trail, (solar ? 0.3 : 0.4) * fade * on);
      burn.scale.set(Math.max(0.01, seen), Math.max(0.12, W * 0.06), 1); burn.position.set(seen / 2, 0.03, 0); op(burn, (solar ? 0.25 : 0.85) * fade * on);
      const foot = new THREE.Vector3(sx, 0, 0), head = new THREE.Vector3(sx + top.x, top.y, top.z);
      dirV.subVectors(head, foot); const d = dirV.length(); dirV.normalize();
      const fl = 0.85 + 0.15 * Math.sin(t * 43) * Math.sin(t * 17);
      for (const [m, r, o] of [[column, R, solar ? 0.42 : 0.5], [core, R * 0.3, 0.9]] as const) {
        m.position.copy(foot); m.quaternion.setFromUnitVectors(up, dirV);
        m.scale.set(r * on, d, r * on); op(m, o * fade * fl);
      }
      spot.position.set(sx, 0.4, 0); spot.scale.setScalar(R * 3.2 * fl); op(spot, 0.9 * fade * on);
      ring.position.set(sx, 0.08, 0); ring.scale.setScalar(R * (1.4 + 0.4 * Math.sin(t * 18))); op(ring, 0.7 * fade * on);
      motes.forEach((s, i) => {
        const q = (t * (0.7 + hash(i) * 0.5) + hash(i + 3)) % 1;
        const x = solar ? hash(i + 5) * L : sx - hash(i + 5) * Math.min(sx, 6);
        s.position.set(x, 0.3 + q * (solar ? 5 : 3), (hash(i + 7) - 0.5) * W);
        s.scale.setScalar(0.35 + 0.3 * hash(i + 9)); op(s, Math.sin(q * Math.PI) * 0.7 * fade * on);
      });
    },
  };
}

/** 기총 소사: 하늘에서 비스듬히 내리는 예광탄 줄 + 줄을 따라 차례로 튀는 탄착 */
function strafeBeam(e: ActiveEffectState, ground: Ground): Show {
  const { L, W, root, col, dur } = beamFrame(e, ground);
  const N = 22;
  const hits = sprites(N, col.clone().lerp(WHITE, 0.4), root);
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < N; i++) { const r = new THREE.Mesh(S().thin, glowMat(col.clone())); root.add(r); rings.push(r); }
  const tracers: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(S().col, glowMat(col.clone().lerp(WHITE, 0.6), S().fade)); root.add(m); tracers.push(m); }
  const scar = floorPlane(new THREE.Color(0x2a1a10), null); (scar.material as THREE.MeshBasicMaterial).blending = THREE.NormalBlending; root.add(scar);
  const up = new THREE.Vector3(0, 1, 0), dv = new THREE.Vector3();
  const pass = Math.max(0.3, dur * 0.85);
  return {
    root, tail: 0.8,
    tick(live, after, t) {
      void t;
      const el = live ? live.elapsed : dur + after;
      const fade = live ? 1 : clamp01(1 - after / 0.8);
      const head = clamp01(el / pass) * L;
      scar.scale.set(Math.max(0.01, head), W * 0.25, 1); scar.position.set(head / 2, 0.02, 0); op(scar, 0.45 * fade);
      hits.forEach((s, i) => {
        const at = (i / N) * pass, a = el - at;
        const x = ((i + 0.5) / N) * L, z = (hash(i) - 0.5) * W * 0.8;
        if (a < 0 || a > 0.45) { op(s, 0); op(rings[i], 0); return; }
        const q = a / 0.45;
        s.position.set(x, 0.5 + q * 1.2, z); s.scale.setScalar(1.2 + q * 1.8); op(s, (1 - q) * 0.95);
        rings[i].position.set(x, 0.06, z); rings[i].scale.setScalar(0.4 + q * 2.2); op(rings[i], (1 - q) * 0.8);
      });
      tracers.forEach((m, i) => {
        const x = Math.min(L, head + (i - 1) * 1.2), z = (i - 1) * W * 0.2;
        const foot = new THREE.Vector3(x, 0.2, z), from = new THREE.Vector3(x - 18, 26, z + 6);
        dv.subVectors(from, foot); const d = dv.length(); dv.normalize();
        m.position.copy(foot); m.quaternion.setFromUnitVectors(up, dv); m.scale.set(0.12, d, 0.12);
        op(m, live && el < pass ? 0.7 * (0.6 + 0.4 * Math.sin(el * 60 + i * 2)) : 0);
      });
    },
  };
}

export function lookBeam(e: ActiveEffectState, ground: Ground, look: SkillLook | undefined): Show | null {
  switch (look) {
    case 'flame': return flameBeam(e, ground);
    case 'water': return waterBeam(e, ground);
    case 'ice': return iceBeam(e, ground);
    case 'rift': return riftBeam(e, ground);
    case 'solar': return skyBeam(e, ground, true);
    case 'tech': return e.sourceSkillId === 'srp_strafingRun' ? strafeBeam(e, ground) : skyBeam(e, ground, false);
    default: return null;
  }
}

/* ═══════════════════════ 범위 타격 ═══════════════════════ */
type StrikeFx = Extract<ActiveEffectState['effect'], { kind: 'damageArea' }>;
interface Extra { root: THREE.Group; tail: number; tick(pre: number | null, a: number, t: number): void }

/** 떨어지는 물체 하나 (지연 동안 하늘에서 내려와 k=1 에 땅에 닿는다) */
function fall(o: THREE.Object3D, k: number, from = 24) {
  o.visible = k > 0 && k < 1;
  o.position.y = from * (1 - k * k);
}

function iceStrike(R: number): Extra {
  const root = new THREE.Group();
  const mat = iceMat();
  const spear = new THREE.Mesh(G().spike, mat); spear.rotation.x = Math.PI; spear.scale.set(R * 0.22, R * 1.1, R * 0.22); root.add(spear);
  const trail = new THREE.Mesh(S().col, glowMat(new THREE.Color(0xbfe9ff), S().fade)); root.add(trail);
  const spikes: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(G().spike, mat);
    const a = hash(i) * Math.PI * 2, r = i === 0 ? 0 : R * (0.3 + hash(i + 3) * 0.6);
    m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    m.rotation.set((hash(i + 5) - 0.5) * 0.6, 0, (hash(i + 7) - 0.5) * 0.6);
    m.userData.h = (i === 0 ? 1.6 : 0.6 + hash(i + 9) * 0.9) * Math.max(1.2, R * 0.45);
    m.userData.w = m.userData.h * 0.32;
    root.add(m); spikes.push(m);
  }
  const mist = sprites(10, new THREE.Color(0xe6f6ff), root);
  return {
    root, tail: 1.8,
    tick(pre, a) {
      if (pre !== null) {
        fall(spear, pre); spear.position.y += R * 1.1;
        trail.visible = spear.visible; trail.position.y = spear.position.y + R * 1.1; trail.scale.set(R * 0.12, 8, R * 0.12); op(trail, 0.5);
        for (const m of spikes) m.visible = false;
        for (const s of mist) op(s, 0);
        mat.opacity = 0.9;
        return;
      }
      spear.visible = false; trail.visible = false;
      const g = easeOut(clamp01(a / 0.14)), sink = clamp01((a - 1.0) / 0.7);
      for (const m of spikes) {
        m.visible = sink < 1;
        m.scale.set(m.userData.w, m.userData.h * g * (1 - sink * 0.9), m.userData.w);
      }
      mat.opacity = 0.9 * (1 - sink);
      mist.forEach((s, i) => {
        const q = clamp01(a / 1.2), an = hash(i + 20) * Math.PI * 2;
        s.position.set(Math.cos(an) * R * 0.8 * q, 0.5 + q * 1.5, Math.sin(an) * R * 0.8 * q);
        s.scale.setScalar(R * 0.5 * (0.5 + q)); op(s, (1 - q) * 0.35);
      });
    },
  };
}

function solarStrike(R: number, col: THREE.Color): Extra {
  const root = new THREE.Group();
  const sun = new THREE.Sprite(spriteMat(col.clone().lerp(WHITE, 0.4))); root.add(sun);
  const halo = new THREE.Sprite(spriteMat(col.clone())); root.add(halo);
  const shaft = new THREE.Mesh(S().col, glowMat(col.clone(), S().fade)); root.add(shaft);
  const rays: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(S().plane, glowMat(col.clone().lerp(WHITE, 0.3), S().soft));
    m.rotation.x = -Math.PI / 2; m.rotation.z = (i / 12) * Math.PI * 2;
    const pivot = new THREE.Group(); pivot.rotation.y = (i / 12) * Math.PI * 2; pivot.add(m); m.rotation.z = 0; root.add(pivot); rays.push(m);
  }
  const corona = new THREE.Mesh(S().ring, glowMat(col.clone().lerp(WHITE, 0.5), S().halo)); root.add(corona);
  return {
    root, tail: 1.1,
    tick(pre, a, t) {
      if (pre !== null) {
        sun.position.y = 16 - 6 * pre; sun.scale.setScalar(R * (0.4 + 0.8 * pre) * (0.9 + 0.1 * Math.sin(t * 20))); op(sun, 0.5 + 0.5 * pre);
        halo.position.y = sun.position.y; halo.scale.setScalar(R * 2.2 * pre); op(halo, 0.35 * pre);
        shaft.scale.set(R * 0.3 * pre, sun.position.y, R * 0.3 * pre); op(shaft, 0.25 * pre);
        for (const r of rays) op(r, 0); op(corona, 0);
        return;
      }
      const q = clamp01(a / 0.9);
      op(sun, 0); op(halo, (1 - q) * 0.6); halo.position.y = 2; halo.scale.setScalar(R * (2 + q));
      op(shaft, 0);
      for (const r of rays) { r.scale.set(R * (0.6 + 1.6 * easeOut(q)), R * 0.16, 1); r.position.set(R * (0.3 + 0.8 * easeOut(q)), 0.1, 0); op(r, (1 - q) * 0.75); }
      corona.scale.setScalar(R * (0.6 + 0.9 * easeOut(q))); corona.position.y = 0.1; op(corona, (1 - q) * 0.9);
    },
  };
}

function riftStrike(R: number, col: THREE.Color): Extra {
  const root = new THREE.Group();
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(S().thin, glowMat(col.clone().lerp(WHITE, 0.3 * i))); root.add(r); rings.push(r); }
  const hole = new THREE.Mesh(S().disc, new THREE.MeshBasicMaterial({ color: 0x02050a, map: S().soft, transparent: true, opacity: 0, depthWrite: false, fog: false })); hole.position.y = 0.07; root.add(hole);
  const bits: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(G().tetra, glowMat(col.clone().lerp(WHITE, hash(i) * 0.6))); root.add(m); bits.push(m); }
  const flash = new THREE.Sprite(spriteMat(col.clone().lerp(WHITE, 0.5))); root.add(flash);
  return {
    root, tail: 1.2,
    tick(pre, a, t) {
      if (pre !== null) {
        rings.forEach((r, i) => {
          const q = ((pre * 2 + i / 3) % 1);
          r.scale.setScalar(R * (1.4 - 1.3 * q)); r.position.y = 0.1 + q * 1.5; r.rotation.y = t * (2 + i); op(r, Math.sin(q * Math.PI) * 0.85);
        });
        hole.scale.setScalar(R * 0.7 * pre); op(hole, 0.55 * pre);
        for (const m of bits) m.visible = false; op(flash, 0);
        return;
      }
      for (const r of rings) op(r, 0);
      const q = clamp01(a / 1.1);
      hole.scale.setScalar(R * 0.7 * (1 - q)); op(hole, 0.55 * (1 - q));
      flash.position.y = 1.2; flash.scale.setScalar(R * (1.2 + q * 1.5)); op(flash, (1 - q) ** 2 * 0.9);
      bits.forEach((m, i) => {
        m.visible = q < 1;
        const an = hash(i) * Math.PI * 2, sp = R * (0.6 + hash(i + 3) * 0.8);
        m.position.set(Math.cos(an) * sp * easeOut(q), 0.5 + 6 * q * (1 - q) * (0.6 + hash(i + 5)), Math.sin(an) * sp * easeOut(q));
        m.scale.setScalar(0.3 + hash(i + 7) * 0.4); m.rotation.set(t * 6 + i, t * 4, 0);
        op(m, (1 - q) * 0.9);
      });
    },
  };
}

function echoStrike(R: number, col: THREE.Color): Extra {
  const root = new THREE.Group();
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(i === 0 ? S().ring : S().thin, glowMat(col.clone().lerp(WHITE, 0.25), i === 0 ? S().halo : null)); root.add(r); rings.push(r); }
  const wisps = sprites(12, col.clone().lerp(WHITE, 0.5), root);
  return {
    root, tail: 1.5,
    tick(pre, a, t) {
      if (pre !== null) {
        rings.forEach((r, i) => {
          const q = (pre * 3 + i / 4) % 1;
          r.scale.setScalar(R * (0.15 + 0.85 * q)); r.position.y = 0.1; op(r, (1 - q) * 0.45 * pre);
        });
        for (const s of wisps) op(s, 0);
        return;
      }
      rings.forEach((r, i) => {
        const q = clamp01((a - i * 0.13) / 0.8);
        r.scale.setScalar(R * (0.3 + 1.4 * easeOut(q))); r.position.y = 0.12 + i * 0.25; op(r, q > 0 ? (1 - q) * 0.85 : 0);
      });
      wisps.forEach((s, i) => {
        const q = clamp01((a - hash(i) * 0.3) / 1.3), an = hash(i + 4) * Math.PI * 2 + q * 2.5;
        const r = R * (0.2 + 0.6 * hash(i + 8));
        s.position.set(Math.cos(an) * r, 0.4 + q * 5, Math.sin(an) * r);
        s.scale.set(0.8, 1.8 + q * 1.5, 1); op(s, Math.sin(q * Math.PI) * 0.55);
      });
      void t;
    },
  };
}

function sporeStrike(R: number, col: THREE.Color): Extra {
  const root = new THREE.Group();
  const pod = new THREE.Mesh(S().ball, new THREE.MeshStandardMaterial({ color: 0x6b7a3a, emissive: 0x3b5a12, emissiveIntensity: 0.8, roughness: 0.8, transparent: true, opacity: 1, fog: false }));
  pod.scale.set(R * 0.18, R * 0.24, R * 0.18); root.add(pod);
  const puffs = sprites(16, col.clone(), root, true);
  const motes = sprites(20, col.clone().lerp(new THREE.Color(0xfff2a0), 0.5), root);
  return {
    root, tail: 2.0,
    tick(pre, a, t) {
      if (pre !== null) { fall(pod, pre); pod.rotation.y = t * 3; for (const s of [...puffs, ...motes]) op(s, 0); return; }
      pod.visible = false;
      const q = clamp01(a / 2.0);
      puffs.forEach((s, i) => {
        const an = hash(i) * Math.PI * 2, r = R * (0.15 + 0.7 * hash(i + 2)) * easeOut(clamp01(a / 0.5));
        s.position.set(Math.cos(an) * r, 0.8 + hash(i + 4) * 1.4 + q * 1.2, Math.sin(an) * r);
        s.scale.setScalar(R * (0.35 + 0.35 * hash(i + 6)) * (0.6 + 0.6 * q)); op(s, (1 - q) * 0.22);
      });
      motes.forEach((s, i) => {
        const an = hash(i + 30) * Math.PI * 2, sp = R * (0.4 + hash(i + 32) * 0.9);
        const k = clamp01(a / 0.8);
        s.position.set(Math.cos(an) * sp * easeOut(k), 0.4 + 5 * k * (1 - k) * (0.5 + hash(i + 34)), Math.sin(an) * sp * easeOut(k));
        s.scale.setScalar(0.35); op(s, (1 - q) * 0.9);
      });
    },
  };
}

function scrapStrike(R: number, col: THREE.Color): Extra {
  const root = new THREE.Group();
  const mat = metalMat();
  const chunks: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(G().box, mat);
    m.scale.set(R * (0.12 + hash(i) * 0.12), R * (0.08 + hash(i + 1) * 0.1), R * (0.1 + hash(i + 2) * 0.14));
    m.userData.ox = (hash(i + 3) - 0.5) * R * 0.4; m.userData.oz = (hash(i + 4) - 0.5) * R * 0.4;
    root.add(m); chunks.push(m);
  }
  const debris: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(G().box, mat); const s = 0.2 + hash(i + 10) * 0.45; m.scale.set(s, s * 0.5, s * 0.8); root.add(m); debris.push(m); }
  const sparks = sprites(14, col.clone().lerp(new THREE.Color(0xffd27a), 0.5), root);
  return {
    root, tail: 1.5,
    tick(pre, a, t) {
      if (pre !== null) {
        chunks.forEach((m, i) => { fall(m, pre, 24 + i * 2); m.position.x = m.userData.ox; m.position.z = m.userData.oz; m.position.y += 0.5; m.rotation.set(t * (2 + i), t * 1.5, t); });
        for (const m of debris) m.visible = false; for (const s of sparks) op(s, 0);
        mat.opacity = 1;
        return;
      }
      for (const m of chunks) m.visible = false;
      const q = clamp01(a / 1.3);
      mat.opacity = 1 - clamp01((a - 1.0) / 0.4);
      debris.forEach((m, i) => {
        const an = hash(i) * Math.PI * 2, sp = R * (0.5 + hash(i + 3) * 0.9), k = clamp01(a / 0.9);
        m.visible = q < 1;
        m.position.set(Math.cos(an) * sp * easeOut(k), Math.max(0.1, 0.3 + 7 * k * (1 - k) * (0.4 + hash(i + 5))), Math.sin(an) * sp * easeOut(k));
        m.rotation.set(t * 5 * (1 - k) + i, t * 3 * (1 - k), 0);
      });
      sparks.forEach((s, i) => {
        const an = hash(i + 40) * Math.PI * 2, k = clamp01(a / 0.5);
        s.position.set(Math.cos(an) * R * 0.9 * k, 0.5 + 2.5 * k * (1 - k) * 2, Math.sin(an) * R * 0.9 * k);
        s.scale.setScalar(0.5); op(s, (1 - k) * 0.95);
      });
    },
  };
}

/** 5.90 발 구르기·땅울림: 바닥이 갈라지며 빛이 새고, 흙과 돌이 가운데서 바깥으로 차례로 솟는다 */
function quakeStrike(R: number, col: THREE.Color): Extra {
  const root = new THREE.Group();
  const crack = new THREE.Mesh(S().disc, glowMat(col.clone().lerp(new THREE.Color(0xffc890), 0.35), crackle())); root.add(crack);
  const mat = new THREE.MeshStandardMaterial({ color: 0x5c4e42, roughness: 0.95, metalness: 0, flatShading: true, transparent: true, opacity: 1, fog: false });
  const rocks: THREE.Mesh[] = [];
  for (let i = 0; i < 22; i++) {
    const m = new THREE.Mesh(G().rock, mat), s = 0.16 + hash(i + 10) * 0.42;
    m.scale.set(s, s * (0.6 + hash(i + 7) * 0.8), s * 0.9); m.castShadow = true; root.add(m); rocks.push(m);
  }
  const dust = sprites(14, new THREE.Color(0x8d7a66), root, true);
  return {
    root, tail: 1.5,
    tick(pre, a) {
      if (pre !== null) {
        crack.scale.setScalar(R * (0.2 + 0.5 * pre)); op(crack, 0.5 * pre);
        for (const m of rocks) m.visible = false; for (const s of dust) op(s, 0);
        return;
      }
      crack.scale.setScalar(R * (0.7 + 0.3 * easeOut(clamp01(a / 0.18)))); op(crack, 0.95 * (1 - clamp01((a - 0.1) / 1.1)));
      mat.opacity = 1 - clamp01((a - 1.0) / 0.4);
      rocks.forEach((m, i) => {
        const an = i * 2.4, d = Math.sqrt((i + 0.6) / rocks.length), wait = d * 0.16, k = clamp01((a - wait) / (0.5 + hash(i) * 0.3));
        m.visible = a > wait && a < 1.42;
        const r = R * d * (0.85 + 0.25 * k);
        m.position.set(Math.cos(an) * r, 0.1 + (2.2 + hash(i + 5) * 3.2) * (1 - d * 0.45) * 4 * k * (1 - k), Math.sin(an) * r);
        m.rotation.set(i + 6 * k, i * 2 + 4 * k, 0);
      });
      dust.forEach((s, i) => {
        const an = i * 2.4 + 1, d = Math.sqrt((i + 0.6) / dust.length), k = clamp01((a - d * 0.16) / 1.1);
        s.position.set(Math.cos(an) * R * d * (0.9 + 0.3 * k), 0.5 + 1.6 * easeOut(k), Math.sin(an) * R * d * (0.9 + 0.3 * k));
        s.scale.setScalar(R * (0.22 + 0.3 * easeOut(k))); op(s, a > d * 0.16 ? 0.42 * (1 - k) : 0);
      });
    },
  };
}

function flameStrike(R: number, col: THREE.Color): Extra {
  const root = new THREE.Group();
  const puffs = sprites(18, col.clone(), root, true);
  const embers = sprites(16, FIRE_HOT.clone(), root);
  const tmp = new THREE.Color();
  return {
    root, tail: 1.3,
    tick(pre, a) {
      if (pre !== null) { for (const s of [...puffs, ...embers]) op(s, 0); return; }
      const q = clamp01(a / 1.2);
      puffs.forEach((s, i) => {
        const an = hash(i) * Math.PI * 2, r = R * (0.1 + 0.6 * hash(i + 2)) * easeOut(clamp01(a / 0.3));
        s.position.set(Math.cos(an) * r, 0.6 + q * (2 + 3 * hash(i + 4)), Math.sin(an) * r);
        s.scale.setScalar(R * (0.3 + 0.25 * hash(i + 6)) * (0.7 + q));
        (s.material as THREE.SpriteMaterial).color.copy(tmp.copy(FIRE_HOT).lerp(col, clamp01(q * 2)).lerp(SMOKE, clamp01(q * 1.6 - 0.6)));
        op(s, (1 - q) * 0.8);
      });
      embers.forEach((s, i) => {
        const an = hash(i + 20) * Math.PI * 2, k = clamp01(a / 1.0);
        s.position.set(Math.cos(an) * R * 0.7 * k, 0.4 + k * 5 * (0.5 + hash(i + 22)), Math.sin(an) * R * 0.7 * k);
        s.scale.setScalar(0.3); op(s, (1 - k) * 0.95);
      });
    },
  };
}

function waterStrike(R: number, col: THREE.Color): Extra {
  const root = new THREE.Group();
  const drops = sprites(24, new THREE.Color(0xeaf8ff), root, true);
  const ripples: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(S().thin, glowMat(col.clone().lerp(WHITE, 0.5))); r.position.y = 0.08; root.add(r); ripples.push(r); }
  const column = new THREE.Mesh(S().col, glowMat(col.clone(), S().fade)); root.add(column);
  return {
    root, tail: 1.4,
    tick(pre, a) {
      if (pre !== null) { for (const s of drops) op(s, 0); for (const r of ripples) op(r, 0); op(column, 0); return; }
      const k = clamp01(a / 1.0);
      column.scale.set(R * 0.35 * (1 - k * 0.5), 7 * Math.sin(Math.min(1, a / 0.6) * Math.PI), R * 0.35); op(column, (1 - k) * 0.45);
      drops.forEach((s, i) => {
        const an = (i / drops.length) * Math.PI * 2 + hash(i) * 0.3, sp = R * (0.5 + hash(i + 3) * 0.6);
        s.position.set(Math.cos(an) * sp * k, 0.3 + 6 * k * (1 - k) * (0.5 + hash(i + 5)), Math.sin(an) * sp * k);
        s.scale.setScalar(0.5 + 0.4 * hash(i + 7)); op(s, (1 - k) * 0.8);
      });
      ripples.forEach((r, i) => { const q = clamp01((a - i * 0.2) / 1.0); r.scale.setScalar(R * (0.3 + 1.0 * q)); op(r, q > 0 ? (1 - q) * 0.7 : 0); });
    },
  };
}

export function lookStrike(e: ActiveEffectState, ground: Ground, look: SkillLook | undefined): Show | null {
  const fx = e.effect as StrikeFx;
  const R = fx.radius * K * (e.scale && e.scale > 1 ? 1 : 1), col = colorOf(e);
  let extra: Extra | null = null;
  switch (look) {
    case 'ice': extra = iceStrike(R); break;
    case 'solar': extra = solarStrike(R, col); break;
    case 'rift': extra = riftStrike(R, col); break;
    case 'echo': extra = echoStrike(R, col); break;
    case 'spore': extra = sporeStrike(R, col); break;
    case 'scrap': extra = scrapStrike(R, col); break;
    case 'quake': extra = quakeStrike(R, col); break;
    case 'flame': extra = flameStrike(R, col); break;
    case 'water': extra = waterStrike(R, col); break;
    default: return null;
  }
  const keepFall = look === 'flame' || look === 'water'; // 불·물은 공용 빛기둥/포탄을 그대로 두고 맞는 순간만 바꾼다
  const base = strikeShow(e, ground, !keepFall);
  base.root.add(extra.root);
  const delay = fx.delay ?? 0;
  const ex = extra;
  return {
    root: base.root, tail: Math.max(base.tail, ex.tail),
    tick(live, after, t) {
      base.tick(live, after, t);
      if (live && live.elapsed < delay) ex.tick(clamp01(live.elapsed / Math.max(0.01, delay)), 0, t);
      else ex.tick(null, live ? live.elapsed - delay : after, t);
    },
  };
}

/* ═══════════════════════ 지대 ═══════════════════════ */
type ZoneFx = Extract<ActiveEffectState['effect'], { kind: 'zone' }>;
interface ZoneParts { tick(el: number, fade: number, t: number): void }

function zoneFrame(e: ActiveEffectState, ground: Ground, build: (root: THREE.Group, R: number, col: THREE.Color) => ZoneParts, floorK = 0.16): Show {
  const fx = e.effect as ZoneFx;
  const R = fx.radius * K, col = colorOf(e);
  const X = e.pos.x * K, Z = e.pos.y * K;
  const root = new THREE.Group(); root.position.set(X, ground(X, Z) + 0.05, Z);
  const floor = new THREE.Mesh(S().disc, glowMat(col.clone(), S().soft)); floor.scale.setScalar(R); root.add(floor);
  const edge = new THREE.Mesh(S().thin, glowMat(col.clone())); edge.scale.setScalar(R); edge.position.y = 0.04; root.add(edge);
  const parts = build(root, R, col);
  return {
    root, tail: 0.6,
    tick(live, after, t) {
      const el = live ? live.elapsed : fx.duration + after;
      const fade = live ? clamp01(Math.min(el / 0.4, (fx.duration - el) / 0.5 + 0.2, 1)) : clamp01(1 - after / 0.6) * 0.2;
      // 5.98 더하는 빛이라 어두운 땅에서 유독 짙다: 범위는 땅에 칠한 색이 보여 주니 빛은 옅게
      op(floor, floorK * 0.35 * fade); op(edge, 0.55 * fade);
      parts.tick(el, fade, t);
    },
  };
}

function electricZone(root: THREE.Group, R: number, col: THREE.Color): ZoneParts {
  const lines: THREE.Line[] = [];
  const P = 9;
  for (let i = 0; i < 6; i++) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P * 3), 3));
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: col.clone().lerp(WHITE, 0.5), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
    l.userData.ownGeo = true; root.add(l); lines.push(l);
  }
  const nodes = sprites(6, col.clone().lerp(WHITE, 0.4), root);
  let next = 0, seed = 1;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  return {
    tick(el, fade, t) {
      if (t >= next || t < next - 1) {
        next = t + 0.07;
        for (const l of lines) {
          const a0 = rnd() * Math.PI * 2, a1 = a0 + (rnd() - 0.5) * 2.5;
          const r0 = R * Math.sqrt(rnd()), r1 = R * Math.sqrt(rnd());
          const x0 = Math.cos(a0) * r0, z0 = Math.sin(a0) * r0, x1 = Math.cos(a1) * r1, z1 = Math.sin(a1) * r1;
          const pos = l.geometry.getAttribute('position') as THREE.BufferAttribute;
          for (let k = 0; k < P; k++) {
            const q = k / (P - 1), j = k === 0 || k === P - 1 ? 0 : 1;
            pos.setXYZ(k, x0 + (x1 - x0) * q + (rnd() - 0.5) * 1.4 * j, 0.3 + Math.sin(q * Math.PI) * 1.6 + (rnd() - 0.5) * 0.8 * j, z0 + (z1 - z0) * q + (rnd() - 0.5) * 1.4 * j);
          }
          pos.needsUpdate = true;
          (l.material as THREE.LineBasicMaterial).opacity = rnd() > 0.25 ? 0.9 : 0;
        }
      }
      for (const l of lines) (l.material as THREE.LineBasicMaterial).opacity *= fade > 0.05 ? 1 : 0;
      nodes.forEach((s, i) => {
        const a = hash(i) * Math.PI * 2, r = R * (0.3 + 0.6 * hash(i + 2));
        s.position.set(Math.cos(a) * r, 0.4, Math.sin(a) * r); s.scale.setScalar(1 + 0.5 * Math.sin(t * 25 + i)); op(s, 0.7 * fade);
      });
      void el;
    },
  };
}

function mineZone(root: THREE.Group, R: number): ZoneParts {
  const mat = metalMat(0x4a4640);
  const mines: THREE.Mesh[] = [], lights: THREE.Sprite[] = [];
  for (let i = 0; i < 11; i++) {
    const a = hash(i) * Math.PI * 2, r = R * (0.15 + 0.8 * Math.sqrt(hash(i + 3)));
    const m = new THREE.Mesh(G().mine, mat); m.position.set(Math.cos(a) * r, 0.1, Math.sin(a) * r); m.scale.setScalar(1.3); root.add(m); mines.push(m);
    const l = new THREE.Sprite(spriteMat(new THREE.Color(0xff3a2a))); l.position.set(m.position.x, 0.45, m.position.z); root.add(l); lights.push(l);
  }
  return {
    tick(el, fade, t) {
      const sink = clamp01(el / 0.35);
      mines.forEach((m) => { m.scale.set(1.3, 1.3 * sink, 1.3); });
      mat.opacity = fade < 0.25 ? fade * 4 : 1;
      lights.forEach((l, i) => { l.scale.setScalar(0.9); op(l, Math.sin(t * 6 + i * 1.7) > 0.3 ? 0.9 * fade : 0.1 * fade); });
    },
  };
}

function sporeZone(root: THREE.Group, R: number, col: THREE.Color): ZoneParts {
  const puffs = sprites(16, col.clone(), root, true);
  const motes = sprites(18, col.clone().lerp(new THREE.Color(0xfff2a0), 0.5), root);
  return {
    tick(el, fade, t) {
      const grow = easeOut(clamp01(el / 0.8));
      puffs.forEach((s, i) => {
        const a = hash(i) * Math.PI * 2 + t * 0.12 * (hash(i + 1) - 0.5), r = R * 0.75 * Math.sqrt(hash(i + 2)) * grow;
        s.position.set(Math.cos(a) * r, 0.9 + hash(i + 4) * 1.6 + Math.sin(t * 0.8 + i) * 0.3, Math.sin(a) * r);
        s.scale.setScalar(R * (0.3 + 0.35 * hash(i + 6)) * grow); op(s, 0.2 * fade);
      });
      motes.forEach((s, i) => {
        const q = (t * (0.25 + hash(i) * 0.2) + hash(i + 3)) % 1, a = hash(i + 5) * Math.PI * 2 + q * 2, r = R * 0.8 * hash(i + 7);
        s.position.set(Math.cos(a) * r, 0.3 + q * 4, Math.sin(a) * r); s.scale.setScalar(0.3); op(s, Math.sin(q * Math.PI) * 0.8 * fade);
      });
    },
  };
}

function echoZone(root: THREE.Group, R: number, col: THREE.Color): ZoneParts {
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(S().thin, glowMat(col.clone().lerp(WHITE, 0.3))); r.position.y = 0.08; root.add(r); rings.push(r); }
  const wisps = sprites(14, col.clone().lerp(WHITE, 0.5), root);
  return {
    tick(el, fade, t) {
      rings.forEach((r, i) => { const q = (t * 0.6 + i / 4) % 1; r.scale.setScalar(R * (0.1 + 0.9 * q)); op(r, Math.sin(q * Math.PI) * 0.6 * fade); });
      wisps.forEach((s, i) => {
        const q = (t * (0.3 + hash(i) * 0.2) + hash(i + 2)) % 1, a = hash(i + 4) * Math.PI * 2 + q * 4, r = R * (0.25 + 0.6 * hash(i + 6)) * (1 - q * 0.4);
        s.position.set(Math.cos(a) * r, 0.4 + q * 5.5, Math.sin(a) * r); s.scale.set(0.7, 1.6 + q, 1); op(s, Math.sin(q * Math.PI) * 0.5 * fade);
      });
      void el;
    },
  };
}

function clockZone(root: THREE.Group, R: number, col: THREE.Color): ZoneParts {
  const dial = new THREE.Group(); dial.position.y = 0.1; root.add(dial);
  const inner = new THREE.Mesh(S().thin, glowMat(col.clone().lerp(WHITE, 0.3))); inner.scale.setScalar(R * 0.72); dial.add(inner);
  const ticks: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(S().plane, glowMat(col.clone().lerp(WHITE, 0.4))); m.rotation.x = -Math.PI / 2;
    const p = new THREE.Group(); p.rotation.y = (i / 12) * Math.PI * 2; m.position.x = R * 0.86; m.scale.set(R * (i % 3 === 0 ? 0.16 : 0.08), 0.18, 1); p.add(m); dial.add(p); ticks.push(m);
  }
  const hands = [0.62, 0.42].map((len, i) => {
    const p = new THREE.Group(); p.position.y = 0.12 + i * 0.02;
    const m = new THREE.Mesh(S().plane, glowMat(col.clone().lerp(WHITE, 0.5))); m.rotation.x = -Math.PI / 2; m.scale.set(R * len, i ? 0.4 : 0.25, 1); m.position.x = R * len / 2; p.add(m); root.add(p); return { p, m };
  });
  const motes: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(S().ball, glowMat(col.clone().lerp(WHITE, 0.5), null, THREE.FrontSide)); root.add(m); motes.push(m); }
  return {
    tick(el, fade, t) {
      dial.rotation.y = -t * 0.15;
      op(inner, 0.5 * fade); for (const m of ticks) op(m, 0.7 * fade);
      hands[0].p.rotation.y = -t * 0.5; hands[1].p.rotation.y = -t * 0.06; for (const h of hands) op(h.m, 0.75 * fade);
      motes.forEach((m, i) => {
        const a = hash(i) * Math.PI * 2, r = R * 0.85 * Math.sqrt(hash(i + 2));
        m.position.set(Math.cos(a) * r, 0.6 + hash(i + 4) * 3 + Math.sin(t * 0.4 + i) * 0.08, Math.sin(a) * r);
        m.scale.setScalar(0.12 + 0.1 * hash(i + 6)); op(m, 0.8 * fade);
      });
      void el;
    },
  };
}

function magnetZone(root: THREE.Group, R: number, col: THREE.Color): ZoneParts {
  const arcs = new THREE.Group(); root.add(arcs);
  const am: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(G().arc, glowMat(col.clone().lerp(WHITE, 0.3)));
    const p = new THREE.Group(); p.rotation.y = (i / 6) * Math.PI; m.scale.set(R * 0.5, R * 0.32, R * 0.5); m.position.x = 0; p.add(m); arcs.add(p); am.push(m);
  }
  const mat = metalMat(0x7a7168);
  const bits: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(G().box, mat); const s = 0.25 + hash(i) * 0.35; m.scale.set(s, s * 0.4, s * 0.7); root.add(m); bits.push(m); }
  return {
    tick(el, fade, t) {
      arcs.rotation.y = t * 0.8;
      am.forEach((m, i) => op(m, (0.35 + 0.25 * Math.sin(t * 6 + i)) * fade));
      mat.opacity = fade;
      bits.forEach((m, i) => {
        const a = hash(i + 3) * Math.PI * 2 + t * (0.8 + hash(i + 5)), r = R * (0.35 + 0.55 * hash(i + 7));
        m.position.set(Math.cos(a) * r, 0.8 + hash(i + 9) * 2 + Math.sin(t * 2 + i) * 0.3, Math.sin(a) * r);
        m.rotation.set(t * 2 + i, t * 3, 0);
      });
      void el;
    },
  };
}

function frostZone(root: THREE.Group, R: number, col: THREE.Color): ZoneParts {
  const mat = iceMat();
  const crystals: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const a = hash(i) * Math.PI * 2, r = R * (0.2 + 0.75 * Math.sqrt(hash(i + 2)));
    const m = new THREE.Mesh(G().spike, mat); m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    m.rotation.set((hash(i + 4) - 0.5) * 0.7, 0, (hash(i + 6) - 0.5) * 0.7);
    m.userData.h = 0.6 + hash(i + 8) * 1.3; root.add(m); crystals.push(m);
  }
  const snow = sprites(20, col.clone().lerp(WHITE, 0.7), root);
  return {
    tick(el, fade, t) {
      const g = easeOut(clamp01(el / 0.35));
      for (const m of crystals) { const h = m.userData.h as number; m.scale.set(h * 0.38, h * g, h * 0.38); }
      mat.opacity = 0.85 * Math.min(1, fade * 1.5);
      snow.forEach((s, i) => {
        const q = (t * (0.3 + hash(i) * 0.2) + hash(i + 3)) % 1, a = hash(i + 5) * Math.PI * 2, r = R * 0.9 * Math.sqrt(hash(i + 7));
        s.position.set(Math.cos(a) * r + Math.sin(t + i) * 0.3, 5 * (1 - q), Math.sin(a) * r); s.scale.setScalar(0.25); op(s, Math.sin(q * Math.PI) * 0.8 * fade);
      });
    },
  };
}

export function lookZone(e: ActiveEffectState, ground: Ground, look: SkillLook | undefined): Show | null {
  switch (look) {
    case 'tech': return e.sourceSkillId === 'mrg_minefield' ? zoneFrame(e, ground, (r, R) => mineZone(r, R), 0.08) : zoneFrame(e, ground, electricZone);
    case 'spore': return zoneFrame(e, ground, sporeZone, 0.12);
    case 'echo': return zoneFrame(e, ground, echoZone);
    case 'rift': return zoneFrame(e, ground, clockZone, 0.12);
    case 'scrap': return zoneFrame(e, ground, magnetZone);
    case 'ice': return zoneFrame(e, ground, frostZone, 0.22);
    default: return null;
  }
}

/* ═══════════════════════ 강화·치유 ═══════════════════════ */
export function lookPulse(e: ActiveEffectState, ground: Ground, radius: number, look: SkillLook | undefined): Show {
  const base = pulseShow(e, ground, radius);
  if (!look) return base;
  const R = radius * K, col = colorOf(e);
  const g = new THREE.Group(); base.root.add(g);
  const items: THREE.Object3D[] = [];
  let ice: THREE.MeshStandardMaterial | null = null, metal: THREE.MeshStandardMaterial | null = null;
  for (let i = 0; i < 14; i++) {
    let o: THREE.Object3D;
    switch (look) {
      case 'ice': o = new THREE.Mesh(G().octa, ice ??= iceMat()); break;
      case 'solar': { const m = new THREE.Mesh(S().plane, glowMat(col.clone().lerp(WHITE, 0.4), S().fade)); o = m; break; }
      case 'echo': o = new THREE.Mesh(S().thin, glowMat(col.clone().lerp(WHITE, 0.3))); break;
      case 'scrap': case 'tech': o = new THREE.Mesh(G().box, metal ??= metalMat(look === 'tech' ? 0x9aa3ad : 0x7a7168)); break;
      case 'rift': o = new THREE.Mesh(G().tetra, glowMat(col.clone().lerp(WHITE, 0.3))); break;
      case 'water': o = new THREE.Mesh(S().ball, glowMat(col.clone().lerp(WHITE, 0.5), null, THREE.FrontSide)); break;
      default: o = new THREE.Sprite(spriteMat(look === 'flame' ? FIRE_HOT.clone() : col.clone())); break; // 불티·포자
    }
    g.add(o); items.push(o);
  }
  let age = 0, last = -1;
  return {
    root: base.root, tail: Math.max(base.tail, 1.5),
    tick(live, after, t) {
      base.tick(live, after, t);
      if (last < 0) last = t;
      age += Math.max(0, Math.min(0.1, t - last)); last = t;
      const kAll = clamp01(age / 1.4);
      items.forEach((o, i) => {
        const q = clamp01((age - hash(i) * 0.35) / 1.1);
        const a = hash(i + 3) * Math.PI * 2, r = R * 0.75 * Math.sqrt(hash(i + 5));
        o.visible = q > 0 && q < 1;
        const y = 0.3 + q * (look === 'echo' ? 3 : 5);
        o.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
        const s = look === 'ice' ? 0.35 : look === 'solar' ? 1 : look === 'echo' ? 0.9 : look === 'water' ? 0.3 : look === 'rift' ? 0.3 : look === 'scrap' || look === 'tech' ? 0.35 : 0.6;
        if (look === 'solar') o.scale.set(0.25, 3 * Math.sin(q * Math.PI), 1);
        else o.scale.setScalar(s * (look === 'echo' ? 0.5 + q : 1));
        if (look === 'ice' || look === 'rift' || look === 'scrap' || look === 'tech') o.rotation.set(t * 3 + i, t * 2, 0);
        if (look === 'solar') o.lookAt(o.position.x * 2, y, o.position.z * 2);
        const v = Math.sin(q * Math.PI) * 0.85;
        if ((o as THREE.Mesh).material && !(look === 'ice' || look === 'scrap' || look === 'tech')) op(o, v);
      });
      if (ice) ice.opacity = 0.9 * (1 - kAll);
      if (metal) metal.opacity = 1 - kAll;
    },
  };
}
