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
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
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
  const { L, W, root, dur } = beamFrame(e, ground);
  const scorch = floorPlane(EMBER.clone(), S().soft); root.add(scorch);
  const nozzle = new THREE.Sprite(spriteMat(FIRE_HOT.clone().lerp(WHITE, 0.5))); nozzle.position.set(0.4, 1.1, 0); root.add(nozzle);
  // 불꽃 혀: 앞으로 누워 날아가며 자란다. 끝의 검은 연기만 둥근 김으로 둔다
  const N = 46, tongues = new THREE.InstancedMesh(tongueGeo(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.92, side: THREE.DoubleSide }), N);
  tongues.frustumCulled = false; root.add(tongues);
  const puffs = sprites(16, SMOKE.clone(), root, true);
  const glows = sprites(18, FIRE_HOT.clone(), root);
  return {
    root, tail: 0.6,
    tick(live, after, t) {
      const el = live ? live.elapsed : dur + after;
      const grow = easeOut(clamp01(el / 0.18));
      const fade = live ? 1 : clamp01(1 - after / 0.45);
      const len = L * grow;
      scorch.scale.set(len, W * 0.9, 1); scorch.position.x = len / 2; op(scorch, 0.32 * fade);
      nozzle.scale.setScalar(1.6 + 0.4 * Math.sin(t * 41)); op(nozzle, 0.9 * fade);
      for (let i = 0; i < N; i++) {
        const h1 = hash(i), p = (t * (1.7 + h1 * 0.9) + hash(i + 50)) % 1, x = p * L * 0.9, off = x > len + 0.5 || fade <= 0;
        const s = (0.5 + p * W * 0.42) * (0.75 + 0.5 * h1) * Math.min(1, p / 0.06) * clamp01((1 - p) / 0.25) * fade;
        _rm.compose(_rp.set(x + 0.3, (off ? -60 : 0.8) + p * 1.1 + Math.sin(t * 9 + i) * 0.2 * p, (hash(i + 99) - 0.5) * W * (0.25 + p * 0.85)), _rq.setFromEuler(_re.set(i * 1.9 + t * 3, 0.16 * Math.sin(t * 11 + i), -Math.PI / 2 + 0.35 * p + 0.14 * Math.sin(t * 15 + i * 2))), _rs.set(Math.max(0.01, s * 0.62), Math.max(0.01, s * 1.9), Math.max(0.01, s * 0.62)));
        tongues.setMatrixAt(i, _rm);
      }
      tongues.instanceMatrix.needsUpdate = true;
      puffs.forEach((s, i) => {
        const q = (t * (0.7 + hash(i) * 0.4) + hash(i + 50)) % 1, x = L * (0.6 + 0.4 * hash(i + 31)) + q * 1.5;
        if (x > len + 2) { op(s, 0); return; }
        const k = 1.2 + q * W * 0.4; s.position.set(x, 1.2 + k * 0.5 + q * 3, (hash(i + 99) - 0.5) * W * 0.9); s.scale.setScalar(k); op(s, Math.sin(q * Math.PI) * 0.4 * fade);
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

/** 쇳물: 달군 쇳물 줄기가 포물선으로 쏟아져 땅을 길게 덮고, 겉이 검게 굳어 간다 */
function moltenBeam(e: ActiveEffectState, ground: Ground): Show {
  const { L, W, root, dur } = beamFrame(e, ground), H = Math.min(4.6, L * 0.12);
  const HOT = new THREE.Color(0xffa636), RED = new THREE.Color(0xe8501a), CRUST = new THREE.Color(0x2a1f1c);
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(1.2, H, 0), new THREE.Vector3(L * 0.24, H * 0.95, 0), new THREE.Vector3(L * 0.36, 0.1, 0));
  const pour = new THREE.TubeGeometry(curve, 28, Math.max(0.3, W * 0.085), 8, false);
  const stream = new THREE.Mesh(pour, new THREE.MeshStandardMaterial({ color: 0xff9a3c, emissive: 0xff7a22, emissiveIntensity: 1.5, roughness: 0.4 })); stream.userData.ownGeo = true; root.add(stream);
  // 바닥 쇳물: 울퉁불퉁한 덩이가 이어져 길게 흐른다
  const N = 34, blob = new THREE.SphereGeometry(1, 10, 6), pool = new THREE.InstancedMesh(blob, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.55, metalness: 0.2 }), N);
  pool.userData.ownGeo = true; pool.frustumCulled = false; pool.receiveShadow = true; root.add(pool);
  const hot = new THREE.InstancedMesh(blob, new THREE.MeshBasicMaterial({ color: 0xffffff }), N); hot.frustumCulled = false; root.add(hot);
  const glow = floorPlane(RED.clone(), S().soft); root.add(glow);
  const sparks = sprites(20, HOT.clone(), root), smoke = sprites(9, SMOKE.clone(), root, true);
  const cP = pour.index?.count ?? 0, c = new THREE.Color();
  return {
    root, tail: 1.8,
    tick(live, after, t) {
      const el = live ? live.elapsed : dur + after, grow = easeOut(clamp01(el / 0.3)), off = live ? 0 : clamp01(after / 0.25), sink = clamp01((after - 0.9) / 0.9);
      if (live) { const X = live.pos.x * K, Z = live.pos.y * K; root.position.set(X, ground(X, Z) + 0.08, Z); root.rotation.y = -live.dir; } // 걷는 거신을 따라간다
      const a = Math.floor((cP * off) / 6) * 6; pour.setDrawRange(a, Math.max(0, Math.floor((cP * grow) / 6) * 6 - a));
      for (let i = 0; i < N; i++) {
        const u = (i + 0.5) / N, x = L * (0.3 + 0.68 * u), own = easeOut(clamp01((el - 0.25 - u * 0.55) / 0.35)), s = W * (0.2 + 0.14 * hash(i + 5)) * own * (1 - 0.35 * u);
        const z = (hash(i + 9) - 0.5) * W * 0.5 * (1 - 0.3 * u), cool = clamp01(u * 0.45 + (live ? 0 : after * 0.7) + 0.2 * Math.sin(t * 2.3 + i * 1.7)), y = own > 0 ? 0 : -60;
        _rq.setFromEuler(_re.set(0, (hash(i) - 0.5) * 0.7, 0));
        _rm.compose(_rp.set(x, y - sink * 0.6, z), _rq, _rs.set(Math.max(0.01, s * 1.25), Math.max(0.01, 0.42 * own), Math.max(0.01, s))); pool.setMatrixAt(i, _rm);
        pool.setColorAt(i, c.copy(RED).lerp(CRUST, 0.35 + 0.65 * cool));
        const h = 1 - 0.75 * cool; // 가운데는 아직 달아 있다
        _rm.compose(_rp.set(x, y + 0.13 - sink * 0.6, z), _rq, _rs.set(Math.max(0.01, s * 1.5 * h), Math.max(0.01, 0.34 * own), Math.max(0.01, s * 0.72 * h))); hot.setMatrixAt(i, _rm);
        hot.setColorAt(i, c.copy(HOT).lerp(RED, clamp01(cool * 1.3)));
      }
      for (const m of [pool, hot]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
      glow.scale.set(L * 0.8 * grow, W * 1.5, 1); glow.position.x = L * 0.62; op(glow, 0.4 * (1 - clamp01(after / 1.2)));
      sparks.forEach((s, i) => {
        const q = (t * (1.5 + hash(i) * 0.7) + hash(i + 7)) % 1, an = hash(i + 3) * Math.PI * 2, r = q * W * 0.7;
        s.position.set(L * 0.36 + Math.cos(an) * r, 0.3 + q * (1 - q) * 9 * (0.5 + hash(i + 4)), Math.sin(an) * r); s.scale.setScalar(0.32); op(s, live && el > 0.25 ? 1 - q : 0);
      });
      smoke.forEach((s, i) => {
        const q = (t * 0.5 + hash(i + 21)) % 1, k = 1.4 + q * 1.8; s.position.set(L * (0.35 + 0.6 * hash(i + 23)), 0.8 + k * 0.5 + q * 3, (hash(i + 25) - 0.5) * W); s.scale.setScalar(k); op(s, Math.sin(q * Math.PI) * 0.32 * grow * (1 - sink));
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
let jetGeo: THREE.BufferGeometry | null = null;
/** 5.111 기총 소사를 하는 전투기 (앞 +x, 길이 약 5): 뾰족한 코, 뒤로 젖힌 날개, 꼬리날개 둘, 달아오른 노즐 */
function strafeJet(): THREE.BufferGeometry {
  if (jetGeo) return jetGeo;
  const part = (g: THREE.BufferGeometry, hex: number, k = 1): THREE.BufferGeometry => {
    const o = g.index ? g.toNonIndexed() : g, c = new THREE.Color(hex).multiplyScalar(k), n = o.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    o.setAttribute('color', new THREE.BufferAttribute(a, 3)); o.deleteAttribute('uv'); return o;
  };
  const wing = (pts: Array<[number, number]>, d: number): THREE.BufferGeometry => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: d, bevelEnabled: false }).rotateX(Math.PI / 2);
  const parts = [
    part(new THREE.LatheGeometry([[0, -2.4], [0.3, -2.3], [0.42, -1.2], [0.44, 0.2], [0.26, 1.7], [0, 2.8]].map(([x, y]) => new THREE.Vector2(x, y)), 8).rotateZ(-Math.PI / 2).scale(1, 0.72, 1.1), 0x46536f),
    part(new THREE.SphereGeometry(0.3, 8, 6).scale(2.1, 0.8, 0.8).translate(1.05, 0.28, 0), 0x101622),
    part(new THREE.CylinderGeometry(0.26, 0.2, 0.3, 8).rotateZ(Math.PI / 2).translate(-2.42, 0, 0), 0xffa040, 3),
  ];
  for (const s of [1, -1]) {
    parts.push(part(wing([[0.7, 0.25 * s], [-0.9, 2.5 * s], [-1.7, 2.5 * s], [-1.5, 0.25 * s]], 0.1), 0x55648a));
    parts.push(part(wing([[-0.86, 2.2 * s], [-1.0, 2.5 * s], [-1.7, 2.5 * s], [-1.66, 2.2 * s]], 0.13).translate(0, 0.02, 0), 0xf0b43c));
    parts.push(part(new THREE.BoxGeometry(0.85, 0.8, 0.07).rotateX(0.35 * s).translate(-1.75, 0.5, 0.45 * s), 0x46536f));
    parts.push(part(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 6).rotateZ(Math.PI / 2).translate(0.35, -0.1, 0.75 * s), 0x20242c));
  }
  return (jetGeo = mergeGeometries(parts, false)!);
}

function strafeBeam(e: ActiveEffectState, ground: Ground): Show {
  const { L, W, root, col, dur } = beamFrame(e, ground);
  const N = 22;
  const hits = sprites(N, new THREE.Color(0x8d7f72), root, true);
  // 탄착마다 튀어 오르는 흙덩이 다섯
  const PER = 5, clods = new THREE.InstancedMesh(S().rock, new THREE.MeshStandardMaterial({ color: 0x4b4038, roughness: 1, flatShading: true }), N * PER);
  clods.frustumCulled = false; clods.castShadow = true; root.add(clods);
  const cm = new THREE.Matrix4(), cp = new THREE.Vector3(), cq = new THREE.Quaternion(), cs = new THREE.Vector3(), ce = new THREE.Euler();
  const tracers: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) { const g = glowMat(new THREE.Color(0xffa63a)); g.blending = THREE.NormalBlending; const m = new THREE.Mesh(S().col, g); root.add(m); tracers.push(m); }
  const scar = floorPlane(new THREE.Color(0x2a1a10), S().soft); (scar.material as THREE.MeshBasicMaterial).blending = THREE.NormalBlending; root.add(scar);
  const up = new THREE.Vector3(0, 1, 0), dv = new THREE.Vector3();
  const pass = Math.max(0.3, dur * 0.85);
  // 5.111 두 대가 나란히 지나간다. 탄은 기수 아래에서 앞쪽 땅으로 박힌다
  const jetMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.35, side: THREE.DoubleSide });
  const jets = [0, 1].map(() => { const m = new THREE.Mesh(strafeJet(), jetMat); m.castShadow = true; m.scale.setScalar(1.15); root.add(m); return m; });
  const burst = sprites(2, col.clone().lerp(WHITE, 0.5), root);
  const LEAD = 9, HIGH = 9;
  return {
    root, tail: 1.3,
    tick(live, after, t) {
      void t;
      const el = live ? live.elapsed : dur + after;
      const fade = live ? 1 : clamp01(1 - after / 0.8);
      const head = clamp01(el / pass) * L;
      scar.scale.set(Math.max(0.01, head), W * 0.5, 1); scar.position.set(head / 2, 0.02, 0); op(scar, 0.3 * fade);
      hits.forEach((s, i) => {
        const at = (i / N) * pass, a = el - at;
        const x = ((i + 0.5) / N) * L, z = (hash(i) - 0.5) * W * 0.8;
        const q = clamp01(a / 0.6), on = a >= 0 && a <= 0.6;
        s.position.set(x, 0.4 + q * 1.5, z); s.scale.set(1 + q * 1.5, 1.4 + q * 2, 1); op(s, on ? (1 - q) * 0.75 : 0);
        for (let k = 0; k < PER; k++) {
          const h = (m: number): number => hash(i * 7 + k * 13 + m), an = (k + h(1)) / PER * Math.PI * 2, far = (0.6 + h(2) * 1.3) * (0.2 + 0.8 * q), sz = on ? (0.09 + 0.13 * h(3)) * (1 - clamp01((q - 0.75) * 4)) : 0;
          cm.compose(cp.set(x + Math.cos(an) * far + q * 0.5, Math.max(0, (6 + 4 * h(4)) * a - 17 * a * a), z + Math.sin(an) * far), cq.setFromEuler(ce.set(a * 9 + k, a * 7, i)), cs.set(sz * 1.3, sz * 0.8, sz).addScalar(0.001));
          clods.setMatrixAt(i * PER + k, cm);
        }
      });
      clods.instanceMatrix.needsUpdate = true;
      tracers.forEach((m, i) => {
        const j = i % 2, z = (j ? 1 : -1) * W * 0.2, q = (el * 9 + i * 0.37) % 1;
        const foot = new THREE.Vector3(Math.min(L, head + (i - 1.5) * 1.1), 0.2, z), from = new THREE.Vector3(head - LEAD - j * 2.6 + 2.4, HIGH - 0.2, (j ? 1 : -1) * W * 0.42);
        dv.subVectors(from, foot).normalize(); m.quaternion.setFromUnitVectors(up, dv);
        m.position.lerpVectors(from, foot, 0.12 + 0.8 * q); m.scale.set(0.09, 1.7, 0.09);
        op(m, live && el < pass ? 1 : 0);
      });
      // 멀리서 낮게 들어와 끝에서 기수를 들고 빠져나간다
      jets.forEach((m, j) => {
        const run = (el / pass) * L, x = run - LEAD - j * 2.6, out = Math.max(0, run - L) / L, s = j ? 1 : -1;
        m.position.set(x, HIGH + out * out * 26 + Math.sin(el * 5 + j) * 0.15, s * W * 0.42);
        m.rotation.set(s * 0.12 + out * s * 0.7, 0, Math.min(0.7, out * 1.3) - 0.06);
        m.visible = after < 1.25;
        burst[j].position.set(x + 2.2, m.position.y - 0.2, m.position.z); burst[j].scale.setScalar(1.3); op(burst[j], live && el < pass && Math.sin(el * 70 + j * 2) > 0 ? 1 : 0);
      });
    },
  };
}

/** 5.116 크쉬르의 땅 가르기: 땅에 틈이 벌어지며 뻗고, 양옆으로 바위가 솟고, 맨 앞을 땅속 짐승의 등가시가 가르며 달린다 */
export function rendShow(e: ActiveEffectState, ground: Ground): Show {
  const { L, W, root, dur } = beamFrame(e, ground);
  const c = Math.cos(e.dir), s = Math.sin(e.dir), y0 = root.position.y, X = e.pos.x * K, Z = e.pos.y * K;
  const at = (x: number, z: number) => ground(X + c * x - s * z, Z + s * x + c * z) - y0;
  const Q = 40, pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= Q; j++) {
    const x = (j / Q) * L, mid = (hash(j) - 0.5) * W * 0.22, w = W * (0.1 + 0.09 * hash(j + 7)) * Math.min(1, (Q - j) / 5 + 0.1);
    for (const z of [mid - w, mid + w]) pos.push(x, at(x, z) + 0.07, z);
    if (j < Q) idx.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 2, j * 2 + 1, j * 2 + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const pit = new THREE.MeshBasicMaterial({ color: 0x140a0a, transparent: true, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const crack = new THREE.Mesh(g, pit); crack.userData.ownGeo = true; crack.frustumCulled = false; crack.renderOrder = 2; root.add(crack);
  const N = 54, rockMat = new THREE.MeshStandardMaterial({ color: 0x5b4a45, roughness: 0.95, flatShading: true });
  const rocks = new THREE.InstancedMesh(G().rock, rockMat, N); rocks.castShadow = true; rocks.frustumCulled = false; root.add(rocks);
  const F = 7, finMat = new THREE.MeshStandardMaterial({ color: 0x6d1420, roughness: 0.45, flatShading: true, emissive: new THREE.Color(0x4a0a10), emissiveIntensity: 0.5 });
  const fins = Array.from({ length: F }, () => { const m = new THREE.Mesh(G().spike, finMat); m.castShadow = true; root.add(m); return m; });
  const dust = sprites(16, new THREE.Color(0x8d7f78), root, true);
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), eu = new THREE.Euler(), sc = new THREE.Vector3(), run = 0.55;
  return {
    root, tail: 1.7,
    tick(live, after, t) {
      const el = live ? live.elapsed : dur + after, head = clamp01(el / run) * L, out = clamp01((el - 1.5) / 0.6);
      g.setDrawRange(0, Math.floor((head / L) * Q) * 6); pit.opacity = 0.9 * (1 - out);
      for (let i = 0; i < N; i++) {
        const x = ((i + 0.5) / N) * L, side = i % 2 ? 1 : -1, z = side * W * (0.2 + 0.26 * hash(i)), a = el - (x / L) * run, k = clamp01(a / 0.16), size = (0.35 + 0.5 * hash(i + 4)) * Math.min(1, W / 6);
        // 솟을 때 튀어 올랐다가 기울어 박히고, 끝에 가라앉는다
        const hop = a > 0 && a < 0.45 ? Math.sin((a / 0.45) * Math.PI) * (0.5 + hash(i + 8)) : 0;
        p.set(x, at(x, z) + hop + size * 0.35 * k - out * size * 1.6, z);
        m4.compose(p, q.setFromEuler(eu.set(side * (0.5 + hash(i + 2)) * k, hash(i + 3) * 6, hop * 0.6)), sc.set(size * 0.8, size * 1.5, size).multiplyScalar(Math.max(0.001, a <= 0 ? 0 : k))); rocks.setMatrixAt(i, m4);
      }
      rocks.instanceMatrix.needsUpdate = true;
      const dive = clamp01((el - run) / 0.28);
      fins.forEach((m, i) => {
        const x = head + dive * 2 - i * 0.85, tall = [1.5, 2.5, 3.1, 2.8, 2.2, 1.6, 1][i];
        m.visible = x > 0 && dive < 1; m.scale.set(0.42, tall, 0.26);
        m.position.set(x, at(Math.min(x, L), 0) - 0.3 - dive * tall * 1.3 + Math.sin(t * 22 + i) * 0.12, Math.sin(x * 0.9) * W * 0.06); m.rotation.z = 0.55;
      });
      dust.forEach((d, i) => {
        const x = ((i + 0.5) / 16) * L, a = clamp01((el - (x / L) * run) / 0.9), z = (hash(i) - 0.5) * W * 0.6;
        d.position.set(x, at(x, z) + 0.5 + a * 2.2, z); d.scale.setScalar(1 + a * 2.6); op(d, a <= 0 || a >= 1 ? 0 : 0.42 * (1 - a));
      });
    },
  };
}

export function lookBeam(e: ActiveEffectState, ground: Ground, look: SkillLook | undefined): Show | null {
  switch (look) {
    case 'flame': return e.sourceSkillId?.startsWith('brn_') ? moltenBeam(e, ground) : flameBeam(e, ground);
    case 'water': return waterBeam(e, ground);
    case 'ice': return iceBeam(e, ground);
    case 'rift': return riftBeam(e, ground);
    case 'solar': return skyBeam(e, ground, true);
    case 'tech': return e.sourceSkillId?.startsWith('srp_') ? strafeBeam(e, ground) : skyBeam(e, ground, false);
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

/** 압착한 고철 덩어리 (반지름 약 1): 구겨진 철판 몸통에 톱니·철근·관·바퀴가 박혀 있다 */
let lumpGeo: THREE.BufferGeometry | null = null;
export function scrapLump(): THREE.BufferGeometry {
  if (lumpGeo) return lumpGeo;
  const parts: THREE.BufferGeometry[] = [], v = new THREE.Vector3(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const add = (geo: THREE.BufferGeometry, hex: number): void => { const o = geo.index ? geo.toNonIndexed() : geo; o.deleteAttribute('uv'); const c = new THREE.Color(hex), n = o.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); o.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(o); };
  /** 덩어리 겉의 i 번째 자리로 옮기고 바깥을 보게 돌린다 */
  const seat = (geo: THREE.BufferGeometry, i: number, r: number, spin = 0): THREE.BufferGeometry => { const y = 1 - (i + 0.5) / 26 * 1.7, w = i * 2.39996, k = Math.sqrt(Math.max(0, 1 - y * y)); v.set(Math.cos(w) * k, y, Math.sin(w) * k); return geo.rotateY(spin).applyQuaternion(q.setFromUnitVectors(up, v)).translate(v.x * r, v.y * r * 0.85, v.z * r); };
  const TONE = [0x6b5a49, 0x54585c, 0x7d4a2c, 0x3f4347, 0x8a6a3a, 0x5d6a63];
  add(new THREE.DodecahedronGeometry(0.72, 0).scale(1, 0.85, 1), 0x35322f);
  for (let i = 0; i < 26; i++) {
    const h = hash(i + 50), hex = TONE[Math.floor(hash(i + 71) * TONE.length)];
    if (i % 6 === 2) { add(seat(new THREE.CylinderGeometry(0.05, 0.05, 0.75 + h * 0.5, 6), i, 0.82), 0x5c5f63); continue; }
    if (i % 7 === 3) { add(seat(new THREE.TorusGeometry(0.24, 0.09, 6, 12).rotateX(Math.PI / 2), i, 0.86), 0x24262a); add(seat(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 8), i, 0.86), 0x8c8f92); continue; }
    if (i % 5 === 4) { for (let j = 0; j < 4; j++) add(seat(new THREE.BoxGeometry(0.66, 0.11, 0.14).rotateY(j * Math.PI / 4), i, 0.88), 0x8f6d3a); add(seat(new THREE.CylinderGeometry(0.23, 0.23, 0.13, 10), i, 0.88), 0x8f6d3a); continue; }
    const w = 0.42 + h * 0.3, d = 0.3 + hash(i + 33) * 0.3;
    add(seat(new THREE.BoxGeometry(w, 0.1, d).rotateX((hash(i + 12) - 0.5) * 0.9), i, 0.76, h * 6), hex);
    add(seat(new THREE.BoxGeometry(w * 0.9, 0.05, 0.05).translate(0, 0.07, 0), i, 0.8, h * 6), 0x9a9da0);
  }
  lumpGeo = mergeGeometries(parts, false)!; lumpGeo.computeVertexNormals(); return lumpGeo;
}
function scrapStrike(R: number, col: THREE.Color): Extra {
  const root = new THREE.Group();
  const mat = metalMat();
  // 5.118 압착한 고철 덩어리 하나: 떨어져 비스듬히 박힌 채 남았다가 가라앉는다
  const lump = new THREE.Mesh(scrapLump(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.45, flatShading: true, side: THREE.DoubleSide }));
  const size = Math.min(R * 0.34, 4.2); lump.scale.setScalar(size); lump.castShadow = true; root.add(lump);
  const debris: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(G().box, mat); const s = 0.2 + hash(i + 10) * 0.45; m.scale.set(s, s * 0.5, s * 0.8); root.add(m); debris.push(m); }
  const sparks = sprites(14, col.clone().lerp(new THREE.Color(0xffd27a), 0.5), root);
  return {
    root, tail: 2.6,
    tick(pre, a, t) {
      if (pre !== null) {
        fall(lump, pre, 26); lump.position.y += size * 0.5; lump.rotation.set(0.35 - (1 - pre) * 1.6, 0.6 - (1 - pre) * 1.1, 0.28 + (1 - pre) * 0.9);
        for (const m of debris) m.visible = false; for (const s of sparks) op(s, 0);
        mat.opacity = 1;
        return;
      }
      // 박히며 한 번 덜컥 튀고, 1.7초부터 땅으로 가라앉는다
      const sink = clamp01((a - 1.7) / 0.8), hop = Math.abs(Math.sin(Math.min(1, a / 0.32) * Math.PI)) * 0.12 * (1 - clamp01(a / 0.32));
      lump.visible = sink < 1; lump.position.y = size * (0.36 + hop - 1.75 * sink * sink); lump.rotation.set(0.35 + hop * 0.5, 0.6, 0.28);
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

/** 5.111 불무더기 하나: 크고 작은 갈래 일곱이 밑에서 엉켜 저마다 휘어 오른다. 밑은 노랗고 끝은 검붉다. 높이 약 1 */
let tongue: THREE.BufferGeometry | null = null;
function tongueGeo(): THREE.BufferGeometry {
  if (tongue) return tongue;
  const parts: THREE.BufferGeometry[] = [], c = new THREE.Color(), lo = new THREE.Color(1.7, 1.2, 0.45), mid = new THREE.Color(1.4, 0.4, 0.04), hi = new THREE.Color(0.5, 0.05, 0.015);
  for (let k = 0; k < 7; k++) {
    const h = k ? 0.38 + 0.42 * hash(k + 41) : 1, w = k ? 0.6 + 0.35 * hash(k + 43) : 0.9, an = k * 1.05 + hash(k) * 0.5, off = k ? 0.17 + 0.1 * hash(k + 47) : 0, bend = 0.16 + 0.16 * hash(k + 53), turn = hash(k + 59) * 6.28;
    const g = new THREE.LatheGeometry([[0.12, 0], [0.2, 0.06], [0.23, 0.16], [0.19, 0.32], [0.115, 0.54], [0.05, 0.76], [0, 1]].map(([x, y]) => new THREE.Vector2(x * w, y * h)), 7).toNonIndexed(), p = g.attributes.position, rgb = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), q = y / h, s = bend * Math.sin(q * 3.6) * q;
      p.setXYZ(i, p.getX(i) + Math.cos(turn) * s + Math.cos(an) * off * (1 + q * 0.5), y, p.getZ(i) * 0.8 + Math.sin(turn) * s + Math.sin(an) * off * (1 + q * 0.5));
      c.copy(lo).lerp(mid, clamp01(q / 0.45)).lerp(hi, clamp01((q - 0.45) / 0.5)); rgb.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3)); parts.push(g);
  }
  tongue = mergeGeometries(parts, false)!; return tongue;
}
function flames(R: number, n: number, parent: THREE.Object3D, lie?: Lie): { tick(a: number, len: number, t: number): void } {
  const mesh = new THREE.InstancedMesh(tongueGeo(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.92, side: THREE.DoubleSide }), n);
  mesh.frustumCulled = false; parent.add(mesh);
  return {
    tick(a, len, t) {
      mesh.visible = a >= 0 && a < len;
      if (!mesh.visible) return;
      for (let i = 0; i < n; i++) {
        const d = Math.sqrt((i + 0.4) / n), an = i * 2.39996, x = Math.cos(an) * R * 0.92 * d, z = Math.sin(an) * R * 0.92 * d, own = clamp01((a - d * 0.18) / 0.16) * clamp01((len * (0.62 + 0.38 * hash(i + 3)) - a) / 0.35), lick = 0.75 + 0.25 * Math.sin(t * 13 + i * 1.7) + 0.12 * Math.sin(t * 23 + i), h = (1.6 + 2.6 * hash(i + 7) * (1.15 - 0.5 * d)) * Math.min(1.6, 0.7 + R * 0.05) * own * lick, w = Math.max(0.01, Math.min((2.4 + 1.6 * hash(i + 9)) * (0.4 + 0.6 * own), h * 1.15));
        _rm.compose(_rp.set(x, (own > 0 ? 0 : -50) + (lie?.(x, z) ?? 0) - 0.1, z), _rq.setFromEuler(_re.set(0.12 * Math.sin(t * 5 + i), i * 1.9 + Math.sin(t * 4 + i) * 0.5, 0.14 * Math.sin(t * 6 + i * 2))), _rs.set(w, Math.max(0.01, h), w)); mesh.setMatrixAt(i, _rm);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export function flameStrike(R: number, col: THREE.Color, lie?: Lie): Extra {
  const root = new THREE.Group();
  const fire = flames(R, Math.max(12, Math.min(44, Math.round(R * 2.6))), root, lie);
  const smoke = sprites(10, col.clone(), root, true);
  const embers = sprites(16, FIRE_HOT.clone(), root);
  return {
    root, tail: 1.5,
    tick(pre, a, t) {
      fire.tick(pre !== null ? -1 : a, 1.25, t);
      if (pre !== null) { for (const s of [...smoke, ...embers]) op(s, 0); return; }
      smoke.forEach((s, i) => {
        // 불 위로 피어오르는 검은 연기. 땅에 잘리지 않게 제 크기만큼 띄운다
        const q = clamp01((a - 0.25 - hash(i) * 0.3) / 1.0), an = hash(i + 1) * Math.PI * 2, r = R * 0.7 * Math.sqrt(hash(i + 2)), k = Math.min(3.4, 1.4 + R * 0.1) * (0.8 + 1.1 * q);
        s.position.set(Math.cos(an) * r, 1.6 + k * 0.5 + q * 4, Math.sin(an) * r); s.scale.setScalar(k);
        (s.material as THREE.SpriteMaterial).color.copy(SMOKE); op(s, Math.sin(q * Math.PI) * 0.5);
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
  // 5.111 빛뿐이던 셋(항성·위상·잔향)은 닿는 순간 실물이 둘레에 솟았다 가라앉는다
  const n = e.sourceSkillId !== 'cha_chains' && (look === 'solar' || look === 'rift' || look === 'echo') ? Math.max(7, Math.min(14, Math.round(R * 1.3))) : 0, stand = n ? risers(propOf(e.sourceSkillId, look!, true), col, R, n, base.root) : null;
  const delay = fx.delay ?? 0;
  const ex = extra;
  return {
    root: base.root, tail: Math.max(base.tail, ex.tail, n ? 1.6 : 0),
    tick(live, after, t) {
      base.tick(live, after, t);
      if (stand) {
        const a = live ? live.elapsed - delay : after;
        for (let i = 0; i < n; i++) { const q = a - stand.at(i) * 0.22, out = clamp01((q - 0.85) / 0.45); stand.put(i, q <= 0 || out >= 1 ? 0 : popUp(q / 0.2) * (1 - out), t); }
        stand.done();
      }
      if (live && live.elapsed < delay) ex.tick(clamp01(live.elapsed / Math.max(0.01, delay)), 0, t);
      else ex.tick(null, live ? live.elapsed - delay : after, t);
    },
  };
}

/* ═══════════════════════ 5.111 기원마다 솟는 실물 ═══════════════════════
 * 고리만 퍼지면 사령관이 달라도 똑같아 보이고, 밝은 땅에서는 빛이 묻힌다.
 * 밑동이 y=0, 높이가 대략 1 인 물건을 기원마다 하나씩 두고 파동·지대가 함께 쓴다. */
type Prop = SkillLook | 'page' | 'shell' | 'blood' | 'scale' | 'mirror' | 'chain' | 'eclipse';
const riseGeo = new Map<Prop, THREE.BufferGeometry>();
/** 기원 공통 말고 저만의 물건을 쓰는 스킬 */
const propOf = (id: string | undefined, look: SkillLook, good: boolean): Prop => (id?.startsWith('cn_') ? 'page' : id === 'kt_harden' ? 'shell' : id === 'zrk_boil' ? 'blood' : id?.startsWith('nox_') ? 'eclipse' : id?.startsWith('au_') ? 'scale' : id?.startsWith('cc_') ? 'mirror' : id === 'cha_chains' ? 'chain' : look === 'tech' && !good ? 'quake' : look); // 포탄·충격은 발신기가 아니라 땅덩이가 튀어 오른다
function riser(look: Prop): THREE.BufferGeometry {
  let g = riseGeo.get(look); if (g) return g;
  const join = (...a: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(a.map((q) => { const o = q.index ? q.toNonIndexed() : q; o.deleteAttribute('uv'); return o; }), false)!;
  const tube = (pts: Array<[number, number, number]>, r: number, seg = 14): THREE.BufferGeometry => {
    // 끝으로 갈수록 가늘어지는 관
    const c = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), b = new THREE.TubeGeometry(c, seg, r, 6, false), at = b.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) { const o = c.getPointAt(i / seg), k = 1 - 0.88 * (i / seg) ** 1.4; for (let j = 0; j <= 6; j++) { const n = i * 7 + j; v.fromBufferAttribute(at, n).sub(o).multiplyScalar(k).add(o); at.setXYZ(n, v.x, v.y, v.z); } }
    return b;
  };
  const cone = (r: number, h: number, x: number, z: number, tx: number, tz: number, n = 5): THREE.BufferGeometry => new THREE.ConeGeometry(r, h, n).translate(0, h / 2, 0).rotateX(tx).rotateZ(tz).translate(x, 0, z);
  const paint = (q: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => { const o = q.index ? q.toNonIndexed() : q, c = new THREE.Color(hex), n = o.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); o.setAttribute('color', new THREE.BufferAttribute(a, 3)); return o; };
  switch (look) {
    case 'ice': g = join(cone(0.17, 1, 0, 0, 0.05, 0.12, 6), cone(0.12, 0.62, 0.16, 0.06, 0.2, -0.42, 6), cone(0.1, 0.46, -0.15, -0.05, -0.2, 0.5, 6)); break;
    case 'tech': // 낮게 뜬 작은 드론: 납작한 몸통, 네 팔 끝의 회전 고리, 아래로 단 눈. 세워 둔 발신기는 두건 쓴 사람처럼 보였다
      g = join(new THREE.CylinderGeometry(0.17, 0.22, 0.07, 6).translate(0, 0.5, 0), new THREE.CylinderGeometry(0.08, 0.17, 0.05, 6).translate(0, 0.56, 0), new THREE.SphereGeometry(0.075, 8, 6).scale(1, 0.8, 1).translate(0, 0.45, 0),
        ...[0, 1, 2, 3].flatMap((i) => { const w = Math.PI / 4 + (i * Math.PI) / 2, x = Math.cos(w) * 0.4, z = Math.sin(w) * 0.4;
          return [new THREE.BoxGeometry(0.34, 0.03, 0.05).translate(0.25, 0.51, 0).rotateY(-w), new THREE.TorusGeometry(0.15, 0.022, 5, 14).rotateX(Math.PI / 2).translate(x, 0.53, z), new THREE.BoxGeometry(0.27, 0.01, 0.035).rotateY(w * 1.7).translate(x, 0.54, z)]; })); break;
    case 'scrap': { // 땅에 박힌 톱니와 철근
      const s = new THREE.Shape(), N = 9;
      for (let i = 0; i < N; i++) for (const [o, r] of [[0, 0.3], [0.25, 0.42], [0.5, 0.42], [0.75, 0.3]] as const) { const a = ((i + o) / N) * Math.PI * 2; if (i || o) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      const h = new THREE.Path(); h.absarc(0, 0, 0.14, 0, Math.PI * 2, true); s.holes.push(h);
      g = join(new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false, curveSegments: 6 }).translate(0, 0.42, -0.05), new THREE.CylinderGeometry(0.035, 0.035, 0.95, 5).rotateZ(0.35).translate(0.24, 0.42, 0.1)); break;
    }
    case 'rift': g = join(new THREE.OctahedronGeometry(0.2, 0).scale(1, 2.3, 0.7).rotateZ(0.12).translate(0, 0.52, 0), new THREE.OctahedronGeometry(0.1, 0).scale(1, 2, 1).translate(0.26, 0.78, 0.05), new THREE.OctahedronGeometry(0.08, 0).scale(1, 2, 1).translate(-0.24, 0.3, 0)); break;
    case 'shell': { // 층층이 겹친 등딱지: 반쪽으로 선 넓은 껍질. 층마다 아랫단이 바깥으로 삐져나와 마디가 보인다
      const prof: THREE.Vector2[] = [], T = 5;
      for (let i = 0; i < T; i++) { const y = (i / T) * 0.62, rr = 0.6 * Math.sqrt(1 - ((i + 0.1) / (T + 0.3)) ** 2); prof.push(new THREE.Vector2(rr + 0.06, y), new THREE.Vector2(rr + 0.045, y + 0.05), new THREE.Vector2(0.6 * Math.sqrt(1 - ((i + 1) / (T + 0.3)) ** 2) + 0.005, y + 0.62 / T)); }
      prof.push(new THREE.Vector2(0.02, 0.68));
      const spine = [0, 1, 2, 3].map((i) => new THREE.ConeGeometry(0.06, 0.2, 5).rotateX(0.9 - i * 0.2).translate(0, 0.14 + i * 0.14, 0.62 - i * i * 0.035));
      g = join(new THREE.LatheGeometry(prof, 18, -Math.PI * 0.42, Math.PI * 0.84), ...spine); break;
    }
    case 'scale': { // 접시저울: 굽 달린 기둥, 눈금 바늘이 선 가로대, 양 끝에 줄로 매단 접시. 한쪽이 살짝 무겁다
      const arm = 0.46, tilt = 0.13, end = (k: number): [number, number] => [k * arm * Math.cos(tilt), 0.98 - k * arm * Math.sin(tilt)];
      const pan = (k: number): THREE.BufferGeometry[] => { const [x, y] = end(k), low = y - 0.42;
        return [new THREE.LatheGeometry([[0, 0], [0.1, 0.01], [0.19, 0.05], [0.23, 0.11], [0.21, 0.11], [0.1, 0.045], [0, 0.035]].map(([a, b]) => new THREE.Vector2(a, b)), 16).translate(x, low, 0),
          ...[0, 1, 2].map((i) => { const w = i / 3 * Math.PI * 2 + 0.5, px = Math.cos(w) * 0.2, pz = Math.sin(w) * 0.2, h = 0.32, len = Math.hypot(0.2, h); return new THREE.CylinderGeometry(0.011, 0.011, len, 4).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-px, h, -pz).normalize())).translate(x + px / 2, low + 0.1 + h / 2, pz / 2); })]; };
      g = join(new THREE.LatheGeometry([[0, 0], [0.24, 0], [0.24, 0.05], [0.1, 0.1], [0.045, 0.2], [0.035, 0.6], [0.05, 0.9], [0.03, 1.0], [0, 1.02]].map(([a, b]) => new THREE.Vector2(a, b)), 12), new THREE.CylinderGeometry(0.028, 0.028, arm * 2, 6).rotateZ(Math.PI / 2 - tilt).translate(0, 0.98, 0),
        new THREE.SphereGeometry(0.065, 10, 8).translate(0, 0.98, 0), new THREE.ConeGeometry(0.03, 0.2, 5).translate(0, 1.13, 0), ...pan(1), ...pan(-1)); break;
    }
    case 'blood': // 끓어 솟는 핏방울: 아래가 둥글고 위가 뾰족한 방울 여럿
      g = join(...[0, 1, 2, 3, 4].map((i) => new THREE.LatheGeometry([[0, 0], [0.1, 0.05], [0.13, 0.14], [0.08, 0.27], [0, 0.44]].map(([x, y]) => new THREE.Vector2(x, y)), 9).scale(1 - i * 0.13, 1 - i * 0.1, 1 - i * 0.13).translate(Math.cos(i * 2.4) * 0.24 * Math.min(1, i), 0.12 + i * 0.2, Math.sin(i * 2.4) * 0.24 * Math.min(1, i)))); break;
    case 'page': { // 봉인된 문서: 위아래로 말린 종이에 글줄과 붉은 봉인
      const roll = (y: number): THREE.BufferGeometry => paint(new THREE.CylinderGeometry(0.06, 0.06, 0.66, 9).rotateZ(Math.PI / 2).translate(0, y, 0.02), 0xcdb98a), knob = (x: number, y: number): THREE.BufferGeometry => paint(new THREE.SphereGeometry(0.065, 8, 6).translate(x, y, 0.02), 0xc8962e);
      g = join(paint(new THREE.BoxGeometry(0.58, 0.78, 0.025).translate(0, 0.55, 0), 0xf0e6cc), roll(0.95), roll(0.15), knob(0.36, 0.95), knob(-0.36, 0.95), knob(0.36, 0.15), knob(-0.36, 0.15),
        ...[0, 1, 2, 3].map((i) => paint(new THREE.BoxGeometry(i === 3 ? 0.24 : 0.42, 0.028, 0.04).translate(i === 3 ? -0.09 : 0, 0.81 - i * 0.11, 0), 0x5b4a38)), paint(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 12).rotateX(Math.PI / 2).translate(0.13, 0.35, 0), 0xb3231d)); break;
    }
    case 'echo': // 넋의 종: 떠서 흔들린다
      g = join(new THREE.LatheGeometry([[0, 0.98], [0.13, 0.95], [0.2, 0.84], [0.23, 0.62], [0.28, 0.46], [0.4, 0.34], [0.42, 0.3], [0.36, 0.31], [0.24, 0.46], [0, 0.6]].map(([x, y]) => new THREE.Vector2(x, y)), 14), new THREE.TorusGeometry(0.09, 0.03, 5, 12).translate(0, 1.05, 0), new THREE.TorusGeometry(0.265, 0.022, 5, 18).rotateX(Math.PI / 2).translate(0, 0.52, 0), new THREE.SphereGeometry(0.085, 8, 6).translate(0, 0.27, 0)); break;
    case 'spore': // 끝이 말린 덩굴 셋
      g = join(tube([[0, 0, 0], [0.05, 0.45, 0], [0.2, 0.85, 0], [0.42, 0.92, 0], [0.48, 0.74, 0], [0.36, 0.7, 0]], 0.075), tube([[0, 0, 0], [-0.1, 0.3, 0.05], [-0.28, 0.55, 0.1], [-0.42, 0.48, 0.12], [-0.38, 0.36, 0.12]], 0.055), tube([[0, 0, 0], [0.02, 0.25, -0.12], [0, 0.48, -0.3], [-0.04, 0.44, -0.42]], 0.05)); break;
    case 'water': { // 튀어 오른 물: 벌어진 물관과 그 위의 물방울
      const N = 24, H = 5, pos: number[] = [], ix: number[] = [], drops: THREE.BufferGeometry[] = [];
      for (let i = 0; i <= H; i++) for (let j = 0; j <= N; j++) { const a = (j / N) * Math.PI * 2, k = i / H, tooth = 0.5 + 0.5 * Math.cos(a * 7), r = 0.17 + 0.05 * (1 - k) ** 3 + 0.22 * k * k + 0.05 * k * tooth; pos.push(Math.cos(a) * r, k * (0.2 + 0.2 * tooth * k), Math.sin(a) * r); if (i < H && j < N) { const q = i * (N + 1) + j; ix.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); } }
      const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); c.setIndex(ix); c.computeVertexNormals();
      for (let j = 0; j < 7; j++) { const a = (j / 7) * Math.PI * 2; drops.push(new THREE.IcosahedronGeometry(0.05 + 0.02 * hash(j), 1).translate(Math.cos(a) * 0.5, 0.42 + 0.14 * hash(j + 4), Math.sin(a) * 0.5)); }
      g = join(c, ...drops, new THREE.IcosahedronGeometry(0.09, 1).scale(0.8, 1.3, 0.8).translate(0, 0.5, 0)); break;
    }
    case 'solar': // 햇살 문양: 가는 대 위에 둥근 해와 길고 짧은 빛살 열둘
      g = join(new THREE.ConeGeometry(0.05, 0.62, 5).rotateX(Math.PI).translate(0, 0.3, 0), new THREE.CylinderGeometry(0.19, 0.19, 0.07, 20).rotateX(Math.PI / 2).translate(0, 0.8, 0), new THREE.TorusGeometry(0.235, 0.025, 5, 24).translate(0, 0.8, 0),
        ...Array.from({ length: 12 }, (_, i) => { const w = (i / 12) * Math.PI * 2, L = i % 2 ? 0.13 : 0.23; return new THREE.ConeGeometry(0.05, L, 4).scale(1, 1, 0.5).translate(0, 0.27 + L / 2, 0).rotateZ(w).translate(0, 0.8, 0); })); break;
    case 'eclipse': { // 가려진 해: 검은 원반 둘레로 새어 나온 가는 빛테. 해 문양과 헷갈리지 않게 빛살은 짧고 어둡다
      const DARK = 0x0d0b18, RIM = 0xffc765, DIM = 0x6b4a8c;
      g = join(paint(new THREE.SphereGeometry(0.33, 22, 12).scale(1, 1, 0.22).translate(0, 0.82, 0), DARK),
        paint(new THREE.TorusGeometry(0.35, 0.03, 6, 34).translate(0, 0.82, 0), RIM), paint(new THREE.SphereGeometry(0.075, 8, 6).translate(0.25, 1.07, 0.02), 0xfff2c8),
        ...Array.from({ length: 10 }, (_, i) => { const L = 0.1 + 0.12 * hash(i + 2); return paint(new THREE.ConeGeometry(0.055, L, 4).scale(1, 1, 0.4).translate(0, 0.37 + L / 2, 0).rotateZ((i / 10) * Math.PI * 2 + 0.2).translate(0, 0.82, 0), DIM); })); break;
    }
    case 'chain': { // 넋 사슬: 땅에서 솟아 휘어 다시 땅에 박힌 굵은 사슬. 고리가 번갈아 엇갈린다
      const N = 7, link = new THREE.TorusGeometry(0.12, 0.05, 6, 12).scale(1, 1.45, 1);
      g = join(...Array.from({ length: N }, (_, i) => { const w = Math.PI * ((i + 0.3) / (N - 0.4)); return link.clone().rotateY(i % 2 ? Math.PI / 2 : 0).rotateZ(w).translate(Math.cos(w) * 0.62, Math.sin(w) * 0.6 + 0.02, 0); }),
        ...[1, -1].map((k) => new THREE.ConeGeometry(0.13, 0.26, 5).translate(k * 0.62, 0.05, 0))); break;
    }
    case 'mirror': { // 받침 위에 선 둥근 거울: 금테와 밝은 거울면, 비스듬한 빛줄 둘. 세울 때 위로 늘어나는 만큼 미리 눌러 둔다
      const GOLD = 0xb98a34, GLASS = 0xdfeeff, q = 0.74, streak = (x: number, w: number): THREE.BufferGeometry => paint(new THREE.BoxGeometry(w, 0.4, 0.02).rotateZ(-0.6).scale(1, q, 1).translate(x, 0.6, 0.065), 0xffffff);
      g = join(paint(new THREE.LatheGeometry([[0, 0], [0.2, 0], [0.2, 0.04], [0.07, 0.08], [0.04, 0.24], [0, 0.26]].map(([a, b]) => new THREE.Vector2(a, b)), 12), GOLD), paint(new THREE.TorusGeometry(0.4, 0.055, 7, 28).scale(1, q, 1).translate(0, 0.6, 0), GOLD),
        paint(new THREE.SphereGeometry(0.38, 20, 12).scale(1, q, 0.14).translate(0, 0.6, 0), GLASS), streak(-0.06, 0.08), streak(0.1, 0.035), ...[0, 1, 2].map((i) => paint(new THREE.ConeGeometry(0.06, 0.18, 4).translate(0, 0.53, 0).rotateZ((i - 1) * 0.5).scale(1, q, 1).translate(0, 0.6, 0), GOLD))); break;
    }
    default: g = join(new THREE.DodecahedronGeometry(0.26, 0).scale(1, 1.3, 1).translate(0, 0.24, 0), new THREE.DodecahedronGeometry(0.15, 0).translate(0.26, 0.1, 0.1), new THREE.DodecahedronGeometry(0.11, 0).translate(-0.22, 0.08, 0.12)); // 불·땅: 갈라져 솟은 돌
  }
  g.computeVertexNormals(); riseGeo.set(look, g); return g;
}
function riserMat(look: Prop, col: THREE.Color): THREE.MeshStandardMaterial {
  if (look === 'mirror') return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.25, side: THREE.DoubleSide });
  if (look === 'eclipse') return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15, emissive: new THREE.Color(0xffc765), emissiveIntensity: 0.03, side: THREE.DoubleSide });
  if (look === 'page') return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
  const [base, mix, rough, metal, glow, a] = ({
    ice: [0xbfe6f7, 0.25, 0.18, 0.1, 0.35, 0.92], tech: [0x59636f, 0.12, 0.45, 0.6, 0.22, 1], scrap: [0x80644a, 0.1, 0.7, 0.6, 0.06, 1], rift: [0x16294f, 0.12, 0.2, 0.3, 0.3, 1], echo: [0x3d4458, 0.3, 0.3, 0.75, 0.22, 1],
    spore: [0x3f5a34, 0.45, 0.6, 0.02, 0.18, 1], water: [0x3f9fc4, 0.3, 0.08, 0, 0.2, 0.85], solar: [0xd29a32, 0.2, 0.3, 0.8, 0.35, 1], flame: [0x3a2620, 0.1, 0.9, 0, 0.5, 1], quake: [0x6a5c4e, 0, 1, 0, 0, 1],
    shell: [0xb9ab8c, 0.2, 0.5, 0.05, 0.08, 1], scale: [0xd6a544, 0.12, 0.3, 0.85, 0.22, 1], chain: [0x4a4d63, 0.2, 0.35, 0.85, 0.25, 1], blood: [0x8a1220, 0.15, 0.2, 0, 0.3, 1],
  } as Record<Exclude<Prop, 'page' | 'mirror' | 'eclipse'>, [number, number, number, number, number, number]>)[look];
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(base).lerp(col, mix), roughness: rough, metalness: metal, emissive: col.clone(), emissiveIntensity: glow, transparent: a < 1, opacity: a, side: THREE.DoubleSide, flatShading: look === 'ice' || look === 'rift' || look === 'quake' || look === 'flame' });
}
const _rm = new THREE.Matrix4(), _rp = new THREE.Vector3(), _rq = new THREE.Quaternion(), _re = new THREE.Euler(), _rs = new THREE.Vector3();
/** 솟는 물건 한 무리. 자리는 가운데서 바깥으로 고르게(해바라기 씨 배열) */
function risers(look: Prop, col: THREE.Color, R: number, n: number, parent: THREE.Object3D, lie: Lie | undefined = parent.userData.lie as Lie | undefined): { put(i: number, up: number, t: number, lift?: number): void; done(): void; at(i: number): number } {
  const mesh = new THREE.InstancedMesh(riser(look), riserMat(look, col), n);
  mesh.castShadow = true; mesh.frustumCulled = false; parent.add(mesh);
  const at = (i: number): number => Math.sqrt((i + 0.7) / n) * 0.94, spot = (i: number): [number, number] => { const a = i * 2.39996 + 0.4, r = at(i) * R; return [Math.cos(a) * r, Math.sin(a) * r]; };
  const foot = Array.from({ length: n }, (_, i) => lie?.(...spot(i)) ?? 0);
  return {
    at,
    put(i, up, t, lift = 0) {
      const a = i * 2.39996 + 0.4, r = at(i) * R, s = (0.95 + 0.75 * hash(i + 11)) * Math.min(2, 1 + R * 0.06), k = Math.max(0.001, up);
      const sway = look === 'echo' ? Math.sin(t * 7 + i * 0.9) * 0.34 : look === 'spore' ? Math.sin(t * 2.6 + i) * 0.12 : look === 'tech' ? Math.sin(t * 2.2 + i * 2.1) * 0.14 : 0;
      // 바깥으로 살짝 기운다. 드론은 가운데를 바라보고 선다
      const flat = look === 'page' || look === 'solar' || look === 'mirror' || look === 'eclipse'; // 납작한 물건은 보는 쪽으로 세운다
      _re.set(flat ? -0.22 : sway, flat ? (hash(i + 3) - 0.5) * 0.9 : look === 'scale' ? 0.7 + (hash(i + 3) - 0.5) * 0.7 : look === 'tech' ? Math.PI / 2 - a : hash(i + 3) * 6.28, look === 'ice' ? (hash(i + 5) - 0.5) * 0.5 : sway * 0.6, 'YXZ');
      const float = look === 'rift' ? 0.25 + Math.sin(t * 2 + i) * 0.12 : look === 'echo' ? 0.7 : look === 'tech' ? 0.55 + Math.sin(t * 3 + i * 1.7) * 0.1 : look === 'page' ? 0.25 + Math.sin(t * 2.2 + i) * 0.08 : 0;
      mesh.setMatrixAt(i, _rm.compose(_rp.set(Math.cos(a) * r, (up <= 0 ? -50 : foot[i]) + (float * k + lift) * s, Math.sin(a) * r), _rq.setFromEuler(_re), _rs.set(s * 1.25 * (0.5 + 0.5 * k), s * 1.7 * k, s * 1.25 * (0.5 + 0.5 * k))));
    },
    done() { mesh.instanceMatrix.needsUpdate = true; },
  };
}
/** 튀어나오듯 솟기 (조금 넘쳤다 자리 잡는다) */
const popUp = (q: number): number => { const x = clamp01(q) - 1; return 1 + 2.4 * x * x * x + 1.4 * x * x; };

/* ═══════════════════════ 지대 ═══════════════════════ */
type ZoneFx = Extract<ActiveEffectState['effect'], { kind: 'zone' }>;
interface ZoneParts { tick(el: number, fade: number, t: number): void }

function zoneFrame(e: ActiveEffectState, ground: Ground, build: (root: THREE.Group, R: number, col: THREE.Color) => ZoneParts, floorK = 0.16): Show {
  const fx = e.effect as ZoneFx;
  const R = fx.radius * K, col = colorOf(e);
  const X = e.pos.x * K, Z = e.pos.y * K;
  const root = new THREE.Group(); root.position.set(X, ground(X, Z) + 0.05, Z); root.userData.lie = lieOf(ground, X, Z);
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
  const stand = risers('tech', col, R, 9, root);
  return {
    tick(el, fade, t) {
      for (let i = 0; i < 9; i++) stand.put(i, popUp((el - stand.at(i) * 0.45) / 0.35) * clamp01(fade * 4), t); stand.done();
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
  // 5.116 땅의 높낮이를 따라 얹는다 (평평하다고 보고 놓아 대부분 묻혀 있었다). 넓은 몸통 위에 눌리는 뚜껑과 붉은 등
  const mat = metalMat(0x59624a), capMat = metalMat(0x23262a), lie = root.userData.lie as Lie | undefined;
  const mines: THREE.Group[] = [], lights: THREE.Sprite[] = [], seat: number[] = [], N = 13;
  for (let i = 0; i < N; i++) {
    const a = i * 2.39996 + hash(i) * 0.6, r = R * 0.9 * Math.sqrt((i + 0.5) / N), x = Math.cos(a) * r, z = Math.sin(a) * r, y = lie?.(x, z) ?? 0;
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = hash(i + 2) * 6;
    const body = new THREE.Mesh(G().mine, mat); body.scale.set(1.7, 1.5, 1.7); body.position.y = 0.14; body.castShadow = true;
    const cap = new THREE.Mesh(G().mine, capMat); cap.scale.set(0.85, 1, 0.85); cap.position.y = 0.36; g.add(body, cap);
    for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(G().box, capMat), w = (k / 4) * Math.PI * 2; f.scale.set(0.5, 0.12, 0.2); f.position.set(Math.cos(w) * 1, 0.1, Math.sin(w) * 1); f.rotation.y = -w; g.add(f); }
    root.add(g); mines.push(g); seat.push(y);
    const l = new THREE.Sprite(spriteMat(new THREE.Color(0xff3a2a))); l.position.set(x, y + 0.6, z); root.add(l); lights.push(l);
  }
  return {
    tick(el, fade, t) {
      mines.forEach((m, i) => {
        // 하나씩 떨어져 박힌다
        const k = clamp01((el - hash(i) * 0.35) / 0.28); m.visible = k > 0; m.position.y = seat[i] + (1 - k * k) * 5;
      });
      mat.opacity = capMat.opacity = fade < 0.25 ? fade * 4 : 1;
      lights.forEach((l, i) => { l.scale.setScalar(0.9); op(l, el < 0.7 ? 0 : Math.sin(t * 6 + i * 1.7) > 0.3 ? 0.9 * fade : 0.1 * fade); });
    },
  };
}

function sporeZone(root: THREE.Group, R: number, col: THREE.Color): ZoneParts {
  const puffs = sprites(16, col.clone(), root, true);
  const motes = sprites(18, col.clone().lerp(new THREE.Color(0xfff2a0), 0.5), root);
  const stand = risers('spore', col, R, 11, root);
  return {
    tick(el, fade, t) {
      for (let i = 0; i < 11; i++) stand.put(i, popUp((el - stand.at(i) * 0.45) / 0.35) * clamp01(fade * 4), t); stand.done();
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
  for (let i = 0; i < 2; i++) { const r = new THREE.Mesh(S().thin, glowMat(col.clone().lerp(WHITE, 0.3))); r.position.y = 0.08; root.add(r); rings.push(r); }
  const wisps = sprites(14, col.clone().lerp(WHITE, 0.5), root);
  const stand = risers('echo', col, R, 9, root);
  return {
    tick(el, fade, t) {
      for (let i = 0; i < 9; i++) stand.put(i, popUp((el - stand.at(i) * 0.45) / 0.35) * clamp01(fade * 4), t); stand.done();
      rings.forEach((r, i) => { const q = (t * 0.5 + i / 2) % 1; r.scale.setScalar(R * (0.1 + 0.9 * q)); op(r, Math.sin(q * Math.PI) * 0.4 * fade); });
      wisps.forEach((s, i) => {
        const q = (t * (0.3 + hash(i) * 0.2) + hash(i + 2)) % 1, a = hash(i + 4) * Math.PI * 2 + q * 4, r = R * (0.25 + 0.6 * hash(i + 6)) * (1 - q * 0.4);
        s.position.set(Math.cos(a) * r, 0.4 + q * 5.5, Math.sin(a) * r); s.scale.set(0.7, 1.6 + q, 1); op(s, Math.sin(q * Math.PI) * 0.5 * fade);
      });
      void el;
    },
  };
}

function clockZone(root: THREE.Group, R: number, col: THREE.Color): ZoneParts {
  const steel = new THREE.MeshStandardMaterial({ color: 0x1d3358, roughness: 0.35, metalness: 0.6, emissive: col.clone(), emissiveIntensity: 0.25, transparent: true });
  const dial = new THREE.Group(); dial.position.y = 0.1; root.add(dial);
  const inner = new THREE.Mesh(S().thin, glowMat(col.clone().lerp(WHITE, 0.3))); inner.scale.setScalar(R * 0.72); dial.add(inner);
  const ticks: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(G().box, steel); m.castShadow = true;
    const p = new THREE.Group(); p.rotation.y = (i / 12) * Math.PI * 2; m.position.set(R * 0.86, 0.08, 0); m.scale.set(R * (i % 3 === 0 ? 0.16 : 0.08), 0.22, i % 3 === 0 ? 0.42 : 0.24); p.add(m); dial.add(p); ticks.push(m);
  }
  const hands = [0.62, 0.42].map((len, i) => {
    const p = new THREE.Group(); p.position.y = 0.12 + i * 0.02;
    const m = new THREE.Mesh(G().box, steel); m.castShadow = true; m.scale.set(R * len, 0.16, i ? 0.5 : 0.28); m.position.set(R * len * 0.42, 0.1 + i * 0.18, 0); p.add(m); root.add(p); return { p, m };
  });
  const motes: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(S().ball, glowMat(col.clone().lerp(WHITE, 0.5), null, THREE.FrontSide)); root.add(m); motes.push(m); }
  const stand = risers('rift', col, R, 13, root);
  return {
    tick(el, fade, t) {
      for (let i = 0; i < 13; i++) stand.put(i, popUp((el - stand.at(i) * 0.45) / 0.35) * clamp01(fade * 4), t); stand.done();
      dial.rotation.y = -t * 0.15;
      op(inner, 0.5 * fade); steel.opacity = clamp01(fade * 3); void ticks;
      hands[0].p.rotation.y = -t * 0.5; hands[1].p.rotation.y = -t * 0.06;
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

/** 웅덩이 겉의 잔물결 (법선 그림, 이어 붙여도 티가 안 난다) */
let ripple: THREE.DataTexture | null = null;
function rippleTex(): THREE.DataTexture {
  if (ripple) return ripple;
  const N = 128, d = new Uint8Array(N * N * 4), W: Array<[number, number, number, number]> = Array.from({ length: 22 }, (_, i) => { const a = hash(i + 50) * 6.28, f = 1.5 + 8 * hash(i + 90); return [Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), hash(i + 130) * 6.28, 2.6 / (f + 1)]; });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let nx = 0, ny = 0;
    for (const [u, v, ph, amp] of W) { const c = Math.cos(((u * x + v * y) / N) * Math.PI * 2 + ph) * amp * 0.09; nx += c * u; ny += c * v; }
    const l = Math.hypot(nx, ny, 1), i = (y * N + x) * 4; d[i] = (nx / l * 0.5 + 0.5) * 255; d[i + 1] = (ny / l * 0.5 + 0.5) * 255; d[i + 2] = (0.5 / l + 0.5) * 255; d[i + 3] = 255;
  }
  ripple = new THREE.DataTexture(d, N, N); ripple.wrapS = ripple.wrapT = THREE.RepeatWrapping; ripple.magFilter = THREE.LinearFilter; ripple.minFilter = THREE.LinearMipmapLinearFilter; ripple.generateMipmaps = true; ripple.needsUpdate = true; return ripple;
}
/** 땅의 높낮이를 읽는 법. 뿌리의 자리를 기준으로 한 높이를 준다 */
export type Lie = (x: number, z: number) => number;
export const lieOf = (ground: Ground, X: number, Z: number): Lie => { const y0 = ground(X, Z); return (x, z) => ground(X + x, Z + z) - y0; };

/** 5.111 고인 것(기름·물·산): 땅의 높낮이를 따라 덮이는 번들거리는 웅덩이. 가운데가 깊고 가장자리는 얇게 풀린다 */
export interface Puddle { mesh: THREE.Mesh; /** 반지름을 정한다 (땅에 다시 덮는다) */ spread(r: number): void; tick(t: number, k: number): void }
export function puddle(ground: Ground, X: number, Z: number, R: number, color: number, opacity = 0.92, rough = 0.12, metal = 0.35, lift = 0.05): Puddle {
  const RN = 12, SN = 60, V = (RN + 1) * SN, pos = new Float32Array(V * 3), nor = new Float32Array(V * 3), uv = new Float32Array(V * 2), rgba = new Float32Array(V * 4), idx: number[] = [], base = new THREE.Color(color), lie = lieOf(ground, X, Z), seed = hash(Math.round(X * 7 + Z * 13)) * 6;
  const ring = [0, 0.14, 0.28, 0.42, 0.55, 0.67, 0.77, 0.85, 0.91, 0.95, 0.975, 0.99, 1];
  for (let i = 0; i <= RN; i++) for (let j = 0; j < SN; j++) {
    const n = i * SN + j, k = ring[i], deep = 0.62 + 0.5 * k * k, rim = k >= 0.95 && k < 0.99 ? 1.35 : 1;
    rgba.set([base.r * deep * rim, base.g * deep * rim, base.b * deep * rim, i === RN ? 0 : i === RN - 1 ? 0.75 : 1], n * 4);
    if (i < RN) { const m = i * SN + ((j + 1) % SN); idx.push(n, m, n + SN, m, m + SN, n + SN); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(rgba, 4)); g.setIndex(idx);
  const normalMap = rippleTex().clone(); normalMap.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: rough, metalness: metal, normalMap, normalScale: new THREE.Vector2(0.3, 0.3), transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData.ownGeo = true;
  mat.addEventListener('dispose', () => normalMap.dispose());
  let was = -1;
  const spread = (r: number): void => {
    if (Math.abs(r - was) < R * 0.004) return;
    was = r;
    for (let i = 0; i <= RN; i++) for (let j = 0; j < SN; j++) {
      const n = i * SN + j, a = (j / SN) * Math.PI * 2, k = ring[i], edge = 0.93 + k * (0.05 * Math.sin(a * 3 + 1 + seed) + 0.035 * Math.sin(a * 7 + 2.4 - seed) + 0.018 * Math.sin(a * 13)), x = Math.cos(a) * k * edge * r, z = Math.sin(a) * k * edge * r, b = k > 0.93 && k < 1 ? 0.45 : 0;
      pos.set([x, lie(x, z) + lift, z], n * 3); nor.set([Math.cos(a) * b, 1, Math.sin(a) * b], n * 3); uv.set([(X + x) * 0.083 + (Z + z) * 0.031, (Z + z) * 0.083 - (X + x) * 0.031], n * 2);
    }
    for (const q of ['position', 'normal', 'uv']) g.attributes[q].needsUpdate = true;
  };
  spread(R);
  return { mesh, spread, tick(t, k) { mat.opacity = opacity * k; mesh.visible = k > 0.004; normalMap.offset.set(t * 0.02, t * 0.013); } };
}

/** 덮치는 물마루: 앞으로 말린 옆모습을 z 로 늘인 벽. 높이 1, 폭 2, 양 끝이 낮다 */
let crest: THREE.BufferGeometry | null = null;
function crestGeo(): THREE.BufferGeometry {
  if (crest) return crest;
  const prof: Array<[number, number]> = [[-1.1, 0], [-0.7, 0.16], [-0.35, 0.48], [-0.08, 0.82], [0.2, 1], [0.5, 0.96], [0.62, 0.78], [0.5, 0.7], [0.3, 0.68], [0.2, 0.45], [0.26, 0.2], [0.45, 0]], NZ = 44, P = prof.length, pos: number[] = [], idx: number[] = [], rgb: number[] = [], deep = new THREE.Color(0x17587a), mid = new THREE.Color(0x4fb4d6), top = new THREE.Color(0xf4fcff), c = new THREE.Color();
  for (let i = 0; i <= NZ; i++) {
    const z = (i / NZ) * 2 - 1, k = (1 - z * z) ** 0.6 * (0.84 + 0.1 * Math.sin(z * 9 + 1) + 0.07 * Math.sin(z * 23));
    prof.forEach(([x, y], j) => {
      // 마루로 갈수록 들쭉날쭉하고 희다
      const rag = y > 0.6 ? 0.16 * (hash(i * 7 + j) - 0.5) : 0; pos.push(x * (0.35 + 0.65 * k) - z * z * 1.1 + rag, Math.max(0, y * k + rag * 0.5 * k), z);
      c.copy(deep).lerp(mid, clamp01(y / 0.75)).lerp(top, clamp01((y - 0.72 + 0.2 * (hash(i + j * 3) - 0.5)) / 0.18)); rgb.push(c.r, c.g, c.b);
    });
  }
  for (let i = 0; i < NZ; i++) for (let j = 0; j < P - 1; j++) { const n = i * P + j; idx.push(n, n + P, n + 1, n + 1, n + P, n + P + 1); }
  crest = new THREE.BufferGeometry(); crest.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); crest.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3)); crest.setIndex(idx); crest.computeVertexNormals(); return crest;
}

function waterZone(root: THREE.Group, R: number, ground: Ground, wave: boolean, dir: number): ZoneParts {
  const X = root.position.x, Z = root.position.z, lie = lieOf(ground, X, Z), pool = puddle(ground, X, Z, R, wave ? 0x2c7fa6 : 0x4a6e1e, wave ? 0.62 : 0.88, wave ? 0.1 : 0.16, wave ? 0.15 : 0.05); root.add(pool.mesh);
  const wall = wave ? new THREE.Mesh(crestGeo(), new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.25, metalness: 0, transparent: true, opacity: 0.94, side: THREE.DoubleSide })) : null;
  const arm = new THREE.Group(); arm.rotation.y = -dir; root.add(arm);
  const F = wave ? 60 : 26, foam = new THREE.InstancedMesh(S().ball, new THREE.MeshStandardMaterial({ color: wave ? 0xf2fbff : 0x9fd052, roughness: wave ? 0.8 : 0.15, transparent: true, opacity: 0.95 }), F);
  foam.frustumCulled = false; foam.castShadow = true; (wave ? arm : root).add(foam);
  if (wall) { wall.castShadow = true; arm.add(wall); }
  return {
    tick(el, fade, t) {
      const g = easeOut(clamp01(el / (wave ? 0.9 : 0.5)));
      pool.spread(R * (0.3 + 0.7 * g)); pool.tick(t, clamp01(fade * 1.4) * (wave ? clamp01((el - 0.25) * 3) : 1));
      if (wall) {
        // 한쪽 끝에서 일어나 가로질러 덮치고 반대쪽에서 무너진다
        const q = clamp01(el / 0.95), x = R * (-0.95 + 1.8 * q), h = 5 * Math.sin(Math.PI * Math.min(1, q * 1.05)) ** 0.7;
        wall.visible = q < 1; wall.position.set(x, 0, 0); wall.scale.set(3.4, Math.max(0.01, h), R * 0.92);
        for (let i = 0; i < F; i++) {
          const z = (hash(i) * 2 - 1) * 0.9, late = clamp01((el - 0.75) / 0.5), k = (1 - z * z) ** 0.6, s = q < 1 || late < 1 ? (0.12 + 0.3 * hash(i + 3) ** 2) * k * (1 - late) : 0;
          _rm.compose(_rp.set(x + 3.4 * (0.45 - z * z * 1.1) + (hash(i + 5) - 0.5) * 1.6 + late * 2, Math.max(0.1, h * (0.9 + 0.2 * hash(i + 7)) * k + Math.sin(t * 9 + i) * 0.2), z * R * 0.92), _rq.identity(), _rs.setScalar(Math.max(0.001, s))); foam.setMatrixAt(i, _rm);
        }
      } else for (let i = 0; i < F; i++) {
        // 부글거리는 거품: 부풀었다 터진다
        const q = (t * (0.5 + hash(i) * 0.5) + hash(i + 2)) % 1, n = Math.floor(t * (0.5 + hash(i) * 0.5) + hash(i + 2)), a = hash(i * 3 + n) * 6.28, d = R * 0.82 * Math.sqrt(hash(i * 5 + n + 1)) * g, s = (0.2 + 0.4 * hash(i + 6)) * (q < 0.9 ? Math.sqrt(q) : 0) * clamp01(fade * 2);
        _rm.compose(_rp.set(Math.cos(a) * d, lie(Math.cos(a) * d, Math.sin(a) * d) + 0.05 + s * 0.25, Math.sin(a) * d), _rq.identity(), _rs.setScalar(Math.max(0.001, s))); foam.setMatrixAt(i, _rm);
      }
      foam.instanceMatrix.needsUpdate = true;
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

/** 5.115 로코의 석탄: 한 삽 가득 날아와 흩어진 덩이가 달아올라 타다가 식는다. 불꽃은 밝은 땅에서도 보이게 칠한 조각으로 그린다 */
let coalFlame: THREE.BufferGeometry | null = null;
export function coalZone(e: ActiveEffectState, ground: Ground): Show {
  coalFlame ??= new THREE.LatheGeometry([[0, 0], [0.2, 0.1], [0.24, 0.26], [0.17, 0.52], [0.07, 0.8], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 7);
  const geo = coalFlame;
  return zoneFrame(e, ground, (root, R) => {
    const N = Math.max(20, Math.min(40, Math.round(R * 3))), F = Math.round(N * 0.5);
    const lie = root.userData.lie as Lie | undefined;
    const mat = new THREE.MeshStandardMaterial({ color: 0x1b1715, roughness: 0.95, flatShading: true, emissive: new THREE.Color(0xff4a10), emissiveIntensity: 0 });
    const coal = new THREE.InstancedMesh(S().rock, mat, N); coal.castShadow = true; coal.frustumCulled = false; root.add(coal);
    const fire = [0xf0600e, 0xffc64a].map((c) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.5), transparent: true, opacity: 0.9, depthWrite: false }), F); m.frustumCulled = false; root.add(m); return m; });
    const smoke = sprites(8, new THREE.Color(0x4a443f), root, true);
    const spot = (i: number): [number, number, number] => { const a = i * 2.39996 + hash(i) * 0.7, r = R * 0.92 * Math.sqrt((i + 0.4) / N), x = Math.cos(a) * r, z = Math.sin(a) * r; return [x, lie?.(x, z) ?? 0, z]; };
    const at = Array.from({ length: N }, (_, i) => spot(i));
    const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), eu = new THREE.Euler(), sc = new THREE.Vector3();
    return {
      tick(el, fade, t) {
        const live = clamp01(fade * 3);
        for (let i = 0; i < N; i++) {
          const k = clamp01((el - hash(i + 2) * 0.12) / 0.3), size = (0.24 + 0.24 * hash(i + 5)) * (0.4 + 0.6 * live), [x, y, z] = at[i];
          p.set(x * k, y + size * 0.35 + Math.sin(k * Math.PI) * 2.6 + (1 - k) * 1.2, z * k);
          m4.compose(p, q.setFromEuler(eu.set(hash(i) * 6 + (1 - k) * 9, hash(i + 7) * 6, (1 - k) * 7)), sc.set(size * 1.25, size, size * 1.05)); coal.setMatrixAt(i, m4);
        }
        coal.instanceMatrix.needsUpdate = true;
        mat.emissiveIntensity = (0.07 + 0.03 * Math.sin(t * 6)) * live;
        fire.forEach((m, j) => {
          for (let i = 0; i < F; i++) {
            const n = i * 2, [x, y, z] = at[n], up = clamp01((el - 0.3 - hash(n) * 0.25) / 0.25) * live;
            const h = (1.5 + 1.1 * hash(n + 3)) * (0.75 + 0.25 * Math.sin(t * (11 + 5 * hash(n)) + n)) * up * (j ? 0.6 : 1), w = (j ? 1.5 : 2.6) * (0.8 + 0.3 * hash(n + 9)) * up;
            p.set(x + (j ? 0.06 : 0), y + 0.1, z + (j ? 0.1 : 0));
            m4.compose(p, q.setFromEuler(eu.set(Math.sin(t * 7 + n) * 0.16, t * 0.6 + n, Math.cos(t * 6 + n * 2) * 0.16)), sc.set(w, h * 1.35, w).addScalar(0.001)); m.setMatrixAt(i, m4);
          }
          m.instanceMatrix.needsUpdate = true;
        });
        smoke.forEach((s, i) => {
          const u = (t * (0.3 + hash(i) * 0.15) + hash(i + 3)) % 1, [x, y, z] = at[(i * 5 + 1) % N];
          s.position.set(x + u * 0.8, y + 1 + u * 3.6, z); s.scale.setScalar(0.8 + u * 1.7); op(s, Math.sin(u * Math.PI) * 0.26 * clamp01((el - 0.4) * 2) * live);
        });
      },
    };
  }, 0.1);
}

/** 5.116 포자 구름(에반·셀린·베스파):  가운데에서 튀어 나간 포자 주머니가 부풀었다 터지며 누런 구름을 뿜고, 구름이 땅에 낮게 깔려 천천히 돈다 */
export function sporeCloudZone(e: ActiveEffectState, ground: Ground): Show {
  return zoneFrame(e, ground, (root, R) => {
    const lie = root.userData.lie as Lie | undefined, N = 36, C = 60, col = colorOf(e).lerp(new THREE.Color(0x5e564a), 0.4), shade = (k: number) => col.clone().multiplyScalar(k);
    const podMat = new THREE.MeshStandardMaterial({ color: shade(0.5).lerp(new THREE.Color(0x3a3a30), 0.35), roughness: 0.85, emissive: shade(0.8), emissiveIntensity: 0.08 }), lipMat = new THREE.MeshStandardMaterial({ color: col.clone().lerp(new THREE.Color(0xffffff), 0.15), roughness: 0.6, emissive: col.clone(), emissiveIntensity: 0.5 });
    const pods = new THREE.InstancedMesh(S().ball, podMat, N), lips = new THREE.InstancedMesh(S().ball, lipMat, N); pods.castShadow = true;
    for (const m of [pods, lips]) { m.frustumCulled = false; root.add(m); }
    const cloud = sprites(C, shade(0.95), root, true), dark = sprites(14, shade(0.5), root, true), motes = sprites(22, col.clone().lerp(new THREE.Color(0xffffff), 0.4), root);
    const at = Array.from({ length: N }, (_, i): [number, number, number] => { const g = Math.floor(i / 4), b = i % 4, a = g * 2.39996 + hash(g) * 0.8, r = R * 0.8 * Math.sqrt((g + 0.4) / (N / 4)), w = b * 2.1 + g, d = b ? 0.75 : 0, x = Math.cos(a) * r + Math.cos(w) * d, z = Math.sin(a) * r + Math.sin(w) * d; return [x, lie?.(x, z) ?? 0, z]; });
    const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    return {
      tick(el, fade, t) {
        const live = clamp01(fade * 3), grow = easeOut(clamp01(el / 0.7));
        for (let i = 0; i < N; i++) {
          const [x, y, z] = at[i], k = clamp01((el - hash(i + 2) * 0.1) / 0.3), beat = (t * (0.45 + 0.25 * hash(i)) + hash(i + 6)) % 1, swell = beat < 0.75 ? 0.75 + beat * 0.5 : 1.13 - (beat - 0.75) * 1.5, w = (i % 4 ? 0.28 + 0.2 * hash(i + 4) : 0.72) * (0.35 + 0.65 * k) * live;
          p.set(x * k, y + Math.sin(k * Math.PI) * 2.4 + w * 0.5, z * k); m4.compose(p, q, sc.set(w * swell, w * swell * 0.95, w * swell).addScalar(0.001)); pods.setMatrixAt(i, m4);
          p.y += w * swell * 0.82; m4.compose(p, q, sc.set(w * 0.42 * (beat > 0.75 ? 1.5 : 1), w * 0.2, w * 0.42 * (beat > 0.75 ? 1.5 : 1)).addScalar(0.001)); lips.setMatrixAt(i, m4);
        }
        pods.instanceMatrix.needsUpdate = lips.instanceMatrix.needsUpdate = true;
        cloud.forEach((s, i) => {
          const a = i * 2.39996 + t * (0.1 + 0.1 * hash(i)), r = R * 0.84 * Math.sqrt((i + 0.5) / C) * grow, x = Math.cos(a) * r, z = Math.sin(a) * r;
          s.position.set(x, (lie?.(x, z) ?? 0) + 0.7 + 0.7 * hash(i + 4) + 0.2 * Math.sin(t + i), z); s.scale.setScalar(R * (0.3 + 0.14 * hash(i + 6)) * (0.5 + 0.5 * grow)); op(s, 0.4 * grow * live);
        });
        dark.forEach((s, i) => { const a = i * 2.39996 - t * 0.14, r = R * 0.7 * Math.sqrt(hash(i + 1)) * grow; s.position.set(Math.cos(a) * r, 0.6 + 0.4 * hash(i), Math.sin(a) * r); s.scale.setScalar(R * 0.3); op(s, 0.2 * grow * live); });
        motes.forEach((s, i) => { const u = (t * (0.35 + hash(i) * 0.25) + hash(i + 3)) % 1, [x, y, z] = at[i % N]; s.position.set(x + Math.sin(u * 5 + i) * 0.4, y + 0.7 + u * 3, z); s.scale.setScalar(0.26); op(s, Math.sin(u * Math.PI) * 0.85 * live * grow); });
      },
    };
  }, 0.1);
}

/** 5.115 로코의 기적: 가운데에서 바깥으로 차례차례 흰 증기가 세차게 뿜어 오르고, 소리 고리 셋이 퍼진다 */
function whistlePulse(e: ActiveEffectState, ground: Ground, radius: number): Show {
  const R = radius * K, X = e.pos.x * K, Z = e.pos.y * K, root = new THREE.Group(); root.position.set(X, ground(X, Z) + 0.06, Z);
  const lie = lieOf(ground, X, Z), J = 14, P = 7, puffs = sprites(J * P, new THREE.Color(0xf4f6f8), root, true);
  const rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(S().thin, glowMat(new THREE.Color(0xfff0d0))); m.position.y = 0.05; root.add(m); return m; });
  const spot = Array.from({ length: J }, (_, i) => { const a = i * 2.39996, k = Math.sqrt((i + 0.3) / J), x = Math.cos(a) * k * R * 0.88, z = Math.sin(a) * k * R * 0.88; return { x, z, k, y: lie(x, z) }; });
  let age = 0, last = -1;
  return {
    root, tail: 2,
    tick(live, after, t) {
      void live; void after;
      if (last < 0) last = t;
      age += Math.max(0, Math.min(0.1, t - last)); last = t;
      rings.forEach((m, i) => { const k = clamp01((age - i * 0.16) / 0.75); m.scale.setScalar(Math.max(0.01, R * easeOut(k))); op(m, k <= 0 ? 0 : 0.8 * (1 - k)); });
      // 한 줄기는 일곱 덩이가 잇달아 솟는다: 밑은 가늘고 진하게, 위로 갈수록 퍼지며 옅어져 끊기지 않은 기둥으로 보인다
      puffs.forEach((s, n) => {
        const c = spot[Math.floor(n / P)], j = n % P, on = age - c.k * 0.3, u = (on / 0.55 + j / P) % 1, top = 5.5 + hash(Math.floor(n / P)) * 2;
        const jet = clamp01(on / 0.12) * clamp01((1.35 - on) / 0.5), h = u * Math.min(1, on / 0.3);
        s.position.set(c.x + (hash(n + 3) - 0.5) * u * 0.8 + u * u * 0.9, c.y + 0.3 + h * top, c.z + (hash(n + 5) - 0.5) * u * 0.8);
        s.scale.set(0.7 + u * 2, 1.7 + u * 1.6, 1); op(s, 0.85 * jet * (1 - u) ** 0.7);
      });
    },
  };
}

/**
 * 5.119 그늘 장막: 구역 위에 커다란 가려진 해가 떠올라 그 아래를 어둡게 덮는다. 둘레로 새어 나온 빛테가 돌고,
 * 바닥에서는 그림자 자락이 가운데에서 밖으로 번진다.
 */
function shroudPulse(e: ActiveEffectState, ground: Ground, radius: number): Show {
  const R = radius * K, X = e.pos.x * K, Z = e.pos.y * K, root = new THREE.Group(); root.position.set(X, ground(X, Z) + 0.1, Z);
  const lie = lieOf(ground, X, Z), r = Math.min(4.2, R * 0.28), top = r + 5.5;
  const shadeMat = (o: THREE.Mesh): THREE.Mesh => { (o.material as THREE.MeshBasicMaterial).blending = THREE.NormalBlending; return o; };
  const shade = shadeMat(new THREE.Mesh(S().disc, glowMat(new THREE.Color(0x0b0a1c)))); shade.position.y = 0.06; root.add(shade);
  const edge = new THREE.Mesh(S().thin, glowMat(new THREE.Color(0xffc765))); edge.position.y = 0.08; root.add(edge);
  const sun = new THREE.Group(); root.add(sun);
  const disc = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 20), new THREE.MeshStandardMaterial({ color: 0x0c0a16, roughness: 0.9, transparent: true })); disc.userData.ownGeo = true; disc.scale.set(r, r, r * 0.35); sun.add(disc);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.03, 0.045, 7, 60), new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, toneMapped: false })); rim.userData.ownGeo = true; rim.scale.setScalar(r); sun.add(rim);
  const rayG = new THREE.ConeGeometry(0.1, 1, 4); rayG.translate(0, 0.5, 0);
  const rays = Array.from({ length: 18 }, (_, i) => { const m = new THREE.Mesh(rayG, new THREE.MeshBasicMaterial({ color: i % 3 ? 0x8a63c4 : 0xffc765, transparent: true, toneMapped: false })); m.userData.ownGeo = i === 0; const w = (i / 18) * Math.PI * 2; m.position.set(-Math.sin(w) * r * 1.02, Math.cos(w) * r * 1.02, 0); m.rotation.z = w; sun.add(m); return m; });
  const wisps = sprites(16, new THREE.Color(0x1a1533), root, true);
  let age = 0, last = -1;
  return {
    root, tail: 2.4,
    tick(live, after, t) {
      void live; void after;
      if (last < 0) last = t;
      age += Math.max(0, Math.min(0.1, t - last)); last = t;
      const rise = popUp(age / 0.45), out = clamp01((age - 1.6) / 0.65), show = clamp01(age / 0.12) * (1 - out);
      sun.position.y = 2 + (top - 2) * rise + out * 2.5; sun.scale.setScalar(Math.max(0.01, rise * (1 - 0.4 * out))); sun.rotation.set(-0.7, 0, t * 0.25);
      op(disc, show); op(rim, show); disc.castShadow = false;
      rays.forEach((m, i) => { const L = r * (0.22 + 0.2 * hash(i) + 0.12 * Math.sin(t * 5 + i * 2.3)); m.scale.set(r * 0.5, L, r * 0.25); op(m, show); });
      shade.scale.setScalar(Math.max(0.01, R * easeOut(clamp01(age / 0.5)))); op(shade, 0.42 * show);
      edge.scale.setScalar(Math.max(0.01, R * easeOut(clamp01(age / 0.4)))); op(edge, 0.32 * show);
      wisps.forEach((s, i) => { const q = clamp01((age - hash(i) * 0.4) / 1.3), an = (i / 16) * Math.PI * 2 + q * 0.7, d = R * (0.25 + 0.72 * easeOut(q)), x = Math.cos(an) * d, z = Math.sin(an) * d; s.position.set(x, lie(x, z) + 0.7, z); s.scale.set(3.4 + 2 * q, 1.7 + q, 1); op(s, Math.sin(q * Math.PI) * 0.55); });
    },
  };
}

/**
 * 5.115 우르샤의 촉수. drag: 가운데에서 바깥으로 땅을 훑어 뻗었다가 적을 감아 활처럼 휘며 끌고 들어온다.
 * coil: 구역 곳곳에서 솟아 나사처럼 감아 죄고, 묶는 시간이 끝나면 땅속으로 빠진다. 매 틱 관의 점을 다시 놓는다.
 */
function tentaclePulse(e: ActiveEffectState, ground: Ground, radius: number): Show {
  const R = radius * K, X = e.pos.x * K, Z = e.pos.y * K, lie = lieOf(ground, X, Z), coil = e.effect.kind === 'freeze';
  const hold = coil ? (e.effect as { seconds?: number }).seconds ?? 2 : 0.75, end = coil ? 0.35 + hold + 0.45 : 1.5;
  const root = new THREE.Group(); root.position.set(X, ground(X, Z) + 0.03, Z);
  const T = coil ? 11 : 9, Q = 22, M = 7, V = T * (Q + 1) * M;
  const pos = new Float32Array(V * 3), nor = new Float32Array(V * 3), colr = new Float32Array(V * 3), idx: number[] = [];
  const dark = new THREE.Color(0x16294a), mid = new THREE.Color(0x2f5f94), pale = new THREE.Color(0xa9ecff), c = new THREE.Color();
  for (let i = 0; i < T; i++) for (let j = 0; j <= Q; j++) for (let k = 0; k < M; k++) {
    const v = (i * (Q + 1) + j) * M + k;
    c.copy(dark).lerp(mid, j / Q); if (k === 0 && j % 2 === 0) c.lerp(pale, 0.85); else if (j > Q - 3) c.lerp(pale, 0.5);
    c.toArray(colr, v * 3);
    if (j < Q) { const a = v, b = v - k + ((k + 1) % M); idx.push(a, a + M, b, b, a + M, b + M); }
  }
  const g = new THREE.BufferGeometry(); g.setIndex(idx);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(colr, 3));
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.1, side: THREE.DoubleSide }));
  mesh.userData.ownGeo = true; mesh.castShadow = true; mesh.frustumCulled = false; root.add(mesh);
  const edge = new THREE.Mesh(S().thin, glowMat(new THREE.Color(0x8fdcff))); edge.scale.setScalar(R); edge.position.y = 0.04; root.add(edge);
  const seat = Array.from({ length: T }, (_, i) => {
    const a = (i / T) * Math.PI * 2 + hash(i) * 0.4;
    if (!coil) return { a, x: 0, z: 0 };
    const b = i * 2.39996, r = R * 0.86 * Math.sqrt((i + 0.35) / T); return { a, x: Math.cos(b) * r, z: Math.sin(b) * r };
  });
  const P = Array.from({ length: Q + 1 }, () => new THREE.Vector3()), tan = new THREE.Vector3(), n1 = new THREE.Vector3(), n2 = new THREE.Vector3(), o = new THREE.Vector3(), side = new THREE.Vector3();
  let age = 0, last = -1;
  return {
    root, tail: end + 0.1,
    tick(live, after, t) {
      void live; void after;
      if (last < 0) last = t;
      age += Math.max(0, Math.min(0.1, t - last)); last = t;
      op(edge, 0.6 * clamp01(age / 0.15) * clamp01((end - age) / 0.4));
      for (let i = 0; i < T; i++) {
        const s = seat[i], at = age - hash(i + 4) * 0.1, ca = Math.cos(s.a), sa = Math.sin(s.a), sink = clamp01((age - end + 0.45) / 0.45);
        let fat = coil ? 0.42 : 0.5;
        if (coil) {
          const up = easeOut(clamp01(at / 0.35)) * (1 - sink), squeeze = clamp01((at - 0.35) / 0.4), H = 4.2 + hash(i) * 1.4, girth = 1.5 - 0.55 * squeeze - 0.06 * Math.sin(t * 9 + i) * squeeze;
          for (let j = 0; j <= Q; j++) {
            const q = j / Q, w = s.a + q * Math.PI * 4.6 * (0.55 + 0.45 * squeeze), r = girth * (1 - 0.35 * q) + (1 - squeeze) * Math.sin(q * 5 + t * 5) * 0.25;
            P[j].set(s.x + Math.cos(w) * r, lie(s.x, s.z) - 0.4 + q * H * up, s.z + Math.sin(w) * r);
          }
          fat *= Math.min(1, up * 2);
        } else {
          const out = easeOut(clamp01(at / 0.24)), back = clamp01((at - 0.26) / 0.62), L = R * (out - 0.78 * back * back * (3 - 2 * back)), arch = 0.7 + (1 - L / R) * R * 0.34;
          for (let j = 0; j <= Q; j++) {
            const q = j / Q, r = q * L, wave = Math.sin(q * 7 - t * 8 + i) * (0.25 + 0.5 * back) * q, x = ca * r - sa * wave, z = sa * r + ca * wave;
            // 끝은 갈고리처럼 안쪽 아래로 말린다
            P[j].set(x, lie(x, z) + 0.25 + Math.sin(Math.min(1, q * 1.08) * Math.PI) * arch * (1 - sink) - sink * 1.6, z);
          }
          fat *= clamp01(at / 0.08) * (1 - sink * 0.6);
        }
        for (let j = 0; j <= Q; j++) {
          const q = j / Q, rad = fat * (1 - q) ** 0.75 + 0.04 * Math.min(1, fat * 5);
          tan.subVectors(P[Math.min(Q, j + 1)], P[Math.max(0, j - 1)]); if (tan.lengthSq() < 1e-8) tan.set(0, 1, 0); tan.normalize();
          side.set(-sa, 0, ca); n1.crossVectors(tan, side); if (n1.lengthSq() < 1e-4) n1.set(0, 1, 0); n1.normalize(); n2.crossVectors(tan, n1);
          for (let k = 0; k < M; k++) {
            const w = (k / M) * Math.PI * 2, v = ((i * (Q + 1) + j) * M + k) * 3;
            o.copy(n1).multiplyScalar(Math.cos(w)).addScaledVector(n2, Math.sin(w)); o.toArray(nor, v);
            pos[v] = P[j].x + o.x * rad; pos[v + 1] = P[j].y + o.y * rad; pos[v + 2] = P[j].z + o.z * rad;
          }
        }
      }
      g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
    },
  };
}

/** 5.116 실라의 거미줄: 펼쳐진 그물이 위에서 내려앉아 땅의 굴곡을 따라 들러붙고, 묶는 시간이 끝나면 가운데부터 삭아 사라진다 */
function webPulse(e: ActiveEffectState, ground: Ground, radius: number): Show {
  const R = radius * K, X = e.pos.x * K, Z = e.pos.y * K, lie = lieOf(ground, X, Z), hold = (e.effect as { seconds?: number }).seconds ?? 2, end = 0.35 + hold + 0.5;
  const root = new THREE.Group(); root.position.set(X, ground(X, Z) + 0.05, Z);
  const SP = 14, RG = 8, xs: number[] = [], zs: number[] = [], ups: number[] = [], idx: number[] = [];
  const thread = (a: [number, number], b: [number, number], w: number, sag: number, seg: number) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = (-dz / l) * w, nz = (dx / l) * w, c = Math.hypot((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) || 1;
    for (let i = 0; i <= seg; i++) {
      // 가로줄은 가운데 쪽으로 처지고, 단면은 지붕꼴이라 빛을 받아 도드라진다
      const q = i / seg, s = Math.sin(q * Math.PI) * sag, x = a[0] + dx * q - ((a[0] + b[0]) / 2 / c) * s, z = a[1] + dz * q - ((a[1] + b[1]) / 2 / c) * s, n = xs.length;
      xs.push(x - nx, x, x + nx); zs.push(z - nz, z, z + nz); ups.push(0.02, 0.02 + w * 1.5, 0.02);
      if (i < seg) for (const k of [0, 1]) idx.push(n + k, n + k + 1, n + k + 3, n + k + 3, n + k + 1, n + k + 4);
    }
  };
  const ang = Array.from({ length: SP }, (_, i) => ((i + (hash(i) - 0.5) * 0.35) / SP) * Math.PI * 2);
  const dot = (i: number, r: number): [number, number] => [Math.cos(ang[i % SP]) * r, Math.sin(ang[i % SP]) * r];
  for (let i = 0; i < SP; i++) thread([0, 0], dot(i, R * (0.96 + 0.06 * hash(i + 3))), 0.11, 0, 12);
  for (let j = 1; j <= RG; j++) for (let i = 0; i < SP; i++) thread(dot(i, R * 0.92 * ((j - 0.1 + i / SP / 3) / RG) ** 1.1), dot(i + 1, R * 0.92 * ((j - 0.1 + ((i + 1) % SP) / SP / 3) / RG) ** 1.1), 0.065, R * 0.022, 5);
  const N = xs.length, pos = new Float32Array(N * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
  const land = xs.map((x, i) => lie(x, zs[i]) + ups[i]), set = (drop: number, open: number) => { for (let i = 0; i < N; i++) { const r = Math.hypot(xs[i], zs[i]) / R; pos[i * 3] = xs[i] * open; pos[i * 3 + 1] = land[i] + drop * (1 - 0.35 * r * r); pos[i * 3 + 2] = zs[i] * open; } g.attributes.position.needsUpdate = true; };
  set(0, 1); g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0xf6f2ff, emissive: new THREE.Color(0xb9a8e8), emissiveIntensity: 0.35, roughness: 0.3, side: THREE.DoubleSide, transparent: true });
  const web = new THREE.Mesh(g, mat); web.userData.ownGeo = true; web.castShadow = true; web.frustumCulled = false; root.add(web);
  // 그물에 붙어 반짝이는 이슬
  const dew = sprites(16, new THREE.Color(0xd9ccff), root);
  let age = 0, last = -1, laid = false;
  return {
    root, tail: end + 0.1,
    tick(live, after, t) {
      void live; void after;
      if (last < 0) last = t;
      age += Math.max(0, Math.min(0.1, t - last)); last = t;
      const k = clamp01(age / 0.32), off = clamp01((age - end + 0.5) / 0.5);
      if (!laid) { set(7 * (1 - k * k), 0.35 + 0.65 * easeOut(k)); laid = k >= 1; }
      mat.opacity = Math.min(1, k * 3) * (1 - off);
      dew.forEach((d, i) => { const n = Math.floor(hash(i) * (N - 3)); d.position.set(xs[n], land[n] + 0.1, zs[n]); d.scale.setScalar(0.5); op(d, laid ? Math.max(0, Math.sin(t * 4 + i * 2)) * 0.8 * (1 - off) : 0); });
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
    case 'water': return zoneFrame(e, ground, (r, R) => waterZone(r, R, ground, e.sourceSkillId?.startsWith('mar_') ?? false, e.dir || 0), 0.05);
    default: return null;
  }
}

/* ═══════════════════════ 강화·치유 ═══════════════════════ */
/** 5.111 파동이 지나가는 자리마다 기원의 실물이 솟았다가, 이로운 스킬이면 떠오르며 사라지고 해로운 스킬이면 땅으로 가라앉는다 */
/** 5.117 크쉬르의 미끼 울음: 소리 고리가 바깥에서 가운데로 거푸 조여들고, 흙먼지와 돌이 그 소리를 따라 끌려 들어간다 */
function lurePulse(e: ActiveEffectState, ground: Ground, radius: number): Show {
  const R = radius * K, X = e.pos.x * K, Z = e.pos.y * K, col = colorOf(e), lie = lieOf(ground, X, Z), root = new THREE.Group(); root.position.set(X, ground(X, Z) + 0.06, Z);
  const rings = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(S().thin, glowMat(col.clone().lerp(WHITE, 0.25))); m.position.y = 0.05; root.add(m); return m; });
  const N = 44, rocks = new THREE.InstancedMesh(S().rock, new THREE.MeshStandardMaterial({ color: 0x5b4a45, roughness: 0.95, flatShading: true }), N); rocks.castShadow = true; rocks.frustumCulled = false; root.add(rocks);
  const dust = sprites(34, new THREE.Color(0x8d7f78), root, true), core = sprites(3, col.clone(), root);
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), eu = new THREE.Euler(), sc = new THREE.Vector3();
  let age = 0, last = -1;
  return {
    root, tail: 2,
    tick(live, after, t) {
      void live; void after;
      if (last < 0) last = t;
      age += Math.max(0, Math.min(0.1, t - last)); last = t;
      rings.forEach((m, i) => { const k = clamp01((age - i * 0.2) / 0.75); m.scale.setScalar(Math.max(0.01, R * (1 - k * k * 0.94))); op(m, k <= 0 || k >= 1 ? 0 : 0.85 * Math.min(1, k * 5) * (1 - k * 0.4)); });
      const gone = clamp01((age - 1.25) / 0.5);
      for (let i = 0; i < N; i++) {
        const a = i * 2.39996, r0 = R * (0.45 + 0.52 * hash(i)), k = clamp01((age - 0.12 - hash(i + 3) * 0.3) / 0.7), r = r0 * (1 - 0.82 * k * k), x = Math.cos(a) * r, z = Math.sin(a) * r, size = (0.14 + 0.2 * hash(i + 5)) * (1 - gone) * clamp01(age * 6);
        p.set(x, (lie?.(x, z) ?? 0) + size * 0.5 + Math.abs(Math.sin(k * 9 + i)) * 0.35 * (k > 0 && k < 1 ? 1 : 0), z);
        m4.compose(p, q.setFromEuler(eu.set(k * 8 + i, a, k * 5)), sc.setScalar(Math.max(0.001, size))); rocks.setMatrixAt(i, m4);
      }
      rocks.instanceMatrix.needsUpdate = true;
      dust.forEach((s, i) => { const a = i * 2.39996 + 0.5, k = clamp01((age - 0.1 - hash(i) * 0.4) / 0.8), r = R * (0.95 - 0.75 * k * k), x = Math.cos(a) * r, z = Math.sin(a) * r; s.position.set(x, (lie?.(x, z) ?? 0) + 0.5 + k * 0.7, z); s.scale.setScalar(1.2 + k * 1.8); op(s, Math.sin(k * Math.PI) * 0.4); });
      core.forEach((s, i) => { const k = (age * 1.6 + i / 3) % 1; s.position.set(0, 0.9, 0); s.scale.setScalar(1 + k * 3.4); op(s, (1 - k) * 0.55 * clamp01((1.3 - age) * 3)); });
    },
  };
}

export function lookPulse(e: ActiveEffectState, ground: Ground, radius: number, look: SkillLook | undefined): Show {
  const show = pulseOf(e, ground, radius, look), wait = 'delay' in e.effect ? e.effect.delay ?? 0 : 0;
  if (wait < 0.35 || (e.effect.kind === 'shove' && e.effect.distance < 0)) return show;
  // 5.118 몇 초 뒤에 걸리는 효과는 그때 시작한다 (포탄이 닿기도 전에 돌이 솟던 것)
  show.root.visible = false;
  return { root: show.root, tail: show.tail, tick(live, after, t) { if (live && live.elapsed < wait) return; show.root.visible = true; show.tick(live, after, t); } };
}
function pulseOf(e: ActiveEffectState, ground: Ground, radius: number, look: SkillLook | undefined): Show {
  if (!look) return pulseShow(e, ground, radius);
  if (/^urs_(drag|coil|deputyCoil)$/.test(e.sourceSkillId ?? '')) return tentaclePulse(e, ground, radius);
  if (e.effect.kind === 'web') return webPulse(e, ground, radius);
  if (e.sourceSkillId === 'nox_shroud') return shroudPulse(e, ground, radius);
  if (e.sourceSkillId === 'ksh_lure') return lurePulse(e, ground, radius);
  if (e.sourceSkillId === 'lc_whistle') return whistlePulse(e, ground, radius);
  const R = radius * K, col = colorOf(e), X = e.pos.x * K, Z = e.pos.y * K, kind = e.effect.kind, good = kind === 'buff' || kind === 'heal' || kind === 'ward' || kind === 'equalize' || kind === 'forgeShare' || kind === 'layerSwap' || kind === 'refuge';
  const root = new THREE.Group(); root.position.set(X, ground(X, Z) + 0.06, Z); root.userData.lie = lieOf(ground, X, Z);
  const wave = new THREE.Mesh(S().ring, glowMat(col.clone(), S().halo)); root.add(wave);
  const edge = new THREE.Mesh(S().thin, glowMat(col.clone())); edge.position.y = 0.03; root.add(edge);
  const n = Math.max(12, Math.min(26, Math.round(R * 1.5))), stand = risers(propOf(e.sourceSkillId, look, good || e.effect.kind === 'mark'), col, R, n, root), fire = look === 'flame' ? flames(R, Math.round(n * 1.3), root, root.userData.lie as Lie) : null;
  const motes = sprites(10, col.clone().lerp(WHITE, 0.3), root, true);
  let age = 0, last = -1;
  return {
    root, tail: 2.1,
    tick(live, after, t) {
      void live; void after;
      if (last < 0) last = t;
      age += Math.max(0, Math.min(0.1, t - last)); last = t;
      const k = clamp01(age / 0.7);
      wave.scale.setScalar(Math.max(0.01, R * easeOut(k))); op(wave, 0.5 * (1 - k));
      edge.scale.setScalar(R); op(edge, 0.45 * clamp01(age / 0.3) * clamp01((1.7 - age) / 0.6));
      for (let i = 0; i < n; i++) {
        const a = age - stand.at(i) * 0.4, out = clamp01((a - 1) / 0.5);
        stand.put(i, fire || a <= 0 || out >= 1 ? 0 : popUp(a / 0.3) * (1 - out), t, good ? out * out * 2.4 : 0);
      }
      stand.done(); fire?.tick(age, 1.7, t);
      motes.forEach((s, i) => {
        const q = clamp01((age - 0.2 - hash(i) * 0.4) / 1.1), an = hash(i + 3) * Math.PI * 2, r = R * 0.8 * Math.sqrt(hash(i + 5));
        s.position.set(Math.cos(an) * r, 0.3 + q * 3.2, Math.sin(an) * r); s.scale.setScalar(0.5); op(s, Math.sin(q * Math.PI) * 0.7);
      });
    },
  };
}
