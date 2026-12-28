/**
 * 4.42 스킬 입체 연출: 바닥에 그리던 원·선 위에, 하늘에서 내려오는 빛·떨어지는 포탄·솟는 막 같은 3D 움직임을 더한다.
 *
 *  · 범위 타격(지연 있음) : 예고 동안 하늘에서 빛기둥이 내려오며 좁아지고(에너지형), 또는 포탄이 비스듬히 떨어진다(포격형).
 *                          바닥 원은 0 에서 제 크기까지 차오른다. 맞는 순간 충격파 고리 + 위로 솟는 섬광.
 *  · 광선                : 하늘의 한 줄에서 바닥 선까지 빛의 장막이 드리우고, 바닥 띠가 시작점에서 끝까지 뻗어 나간다.
 *  · 지대                : 반투명 빛벽이 솟아오르고 안쪽에 떠오르는 빛 알갱이 고리가 돈다.
 *  · 방벽                : 반구 막이 아래에서 위로 차오르고, 맞아 깎이면 흐려진다.
 *  · 범위 강화·치유       : 퍼지는 바닥 고리와 위로 솟는 빛 고리.
 *  · 헬리아 집광 렌즈     : 하늘에 뜬 금빛 렌즈와 빛 원뿔. 옮기면 옛 자리는 접히듯 사라지고 새 자리에 렌즈가 하늘에서 내려와 점점 커진다.
 *
 * 화면 좌표(픽셀) → 3D(m) 는 전장과 같이 0.1 배. 시간은 전투 시간(일시정지·배속을 따른다).
 */
import { drapeFlat, flatGeo } from './drape';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ActiveEffectState, BattleState } from '../engine/types';
import { commanderById, skillById } from '../data/roster';
import { mechanicOf, mstate, mechanicOwners } from '../engine/mechanics';
import { DIVE_FALL_START, DIVE_RISE_END } from './units3d';
import { lookOf } from '../data/skillLooks';
import { lookBeam, lookStrike, lookZone, lookPulse, coalZone, sporeCloudZone, rendShow, puddle, flameStrike, lieOf, scrapLump } from './skillLooks3d';
import { buildSupplyCraft, buildTwilight, type Twilight } from './twilightModel';

export const K = 0.1;
const SPORE_CLOUD = new Set(['ev_sporeGrenade', 'ev_deputyGrenade', 'sel_sporeCloud', 'ves_sporeBurst']);
export type Ground = (x: number, z: number) => number;

/* ───── 공용 도형·그림 ───── */
let shared: {
  col: THREE.CylinderGeometry; disc: THREE.RingGeometry; ring: THREE.RingGeometry; thin: THREE.RingGeometry;
  plane: THREE.PlaneGeometry; dome: THREE.SphereGeometry; cone: THREE.ConeGeometry; ball: THREE.SphereGeometry; round: THREE.BufferGeometry; rock: THREE.BufferGeometry;
  fade: THREE.Texture | null; soft: THREE.Texture | null; hex: THREE.Texture | null; halo: THREE.Texture | null;
} | null = null;
export function S() {
  if (shared) return shared;
  const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.Texture | null => {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); if (!g) return null;
    draw(g);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  shared = {
    col: new THREE.CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, 0.5, 0),
    disc: flatGeo(new THREE.RingGeometry(0, 1, 48, 8).rotateX(-Math.PI / 2)),
    ring: flatGeo(new THREE.RingGeometry(0.5, 1, 64, 5).rotateX(-Math.PI / 2)),
    thin: flatGeo(new THREE.RingGeometry(0.95, 1, 64).rotateX(-Math.PI / 2)),
    plane: new THREE.PlaneGeometry(1, 1),
    dome: new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    cone: new THREE.ConeGeometry(1, 1, 32, 1, true).translate(0, -0.5, 0),
    ball: new THREE.SphereGeometry(1, 12, 8), round: roundGeo(), rock: new THREE.DodecahedronGeometry(1, 0),
    // 세로로 아래가 밝고 위로 사라지는 띠 (빛기둥·빛벽)
    fade: canvasTex(4, 128, (g) => {
      const gr = g.createLinearGradient(0, 128, 0, 0);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
    }),
    // 가운데가 밝은 둥근 빛 (바닥 원)
    soft: canvasTex(64, 64, (g) => {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    }),
    // 5.90 고리: 바깥 가장자리는 또렷하고 안쪽으로 부드럽게 옅어진다 (납작한 띠로 보이지 않게)
    halo: canvasTex(256, 256, (g) => {
      const gr = g.createRadialGradient(128, 128, 64, 128, 128, 128);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.12)'); gr.addColorStop(0.78, 'rgba(255,255,255,0.45)');
      gr.addColorStop(0.92, 'rgba(255,255,255,1)'); gr.addColorStop(0.975, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    }),
    // 방벽 육각 무늬
    hex: canvasTex(128, 128, (g) => {
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2;
      const s = 16, w = s * 1.5, h = s * Math.sqrt(3);
      for (let x = -s; x < 128 + s; x += w) for (let y = -h; y < 128 + h; y += h) {
        const oy = y + ((Math.round(x / w) & 1) ? h / 2 : 0);
        g.beginPath();
        for (let k = 0; k <= 6; k++) { const a = (k * Math.PI) / 3; const px = x + Math.cos(a) * s, py = oy + Math.sin(a) * s; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
        g.stroke();
      }
    }),
  };
  if (shared.hex) { shared.hex.wrapS = shared.hex.wrapT = THREE.RepeatWrapping; shared.hex.repeat.set(6, 3); }
  return shared;
}

export function glowMat(color: THREE.Color, map?: THREE.Texture | null, side: THREE.Side = THREE.DoubleSide): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, map: map ?? null, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side, toneMapped: false, fog: false });
  if (map && map === shared?.fade) softPillar(m);
  return m;
}
/** 5.95 빛기둥: 원통 옆면을 고르게 칠하면 유리컵처럼 보인다. 옆으로 돌아간 면일수록, 또 맨 밑동일수록 옅게 해 가운데가 밝은 빛줄기로 */
function softPillar(m: THREE.MeshBasicMaterial): void {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPil;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec3 pAx = normalize((modelViewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), pN = normalize(normalMatrix * normal), pV = normalize(-mvPosition.xyz);
        pV = pV - pAx * dot(pV, pAx);
        vPil = vec2(dot(pN, pV) / max(length(pV), 0.05), uv.y);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPil;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n float pF = min(abs(vPil.x), 1.0); diffuseColor.a *= pF * pF * smoothstep(0.0, 0.07, vPil.y);');
  };
  m.customProgramCacheKey = () => 'softPillar';
}
/** 5.95 바닥을 채우는 빛의 농도: 반지름 20m 까지는 그대로, 더 넓으면 넓은 만큼 옅게 (전장 전체가 한 색으로 덮이지 않게) */
export const wideFade = (R: number): number => Math.min(1, 20 / Math.max(1, R));
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const easeOut = (t: number) => 1 - (1 - t) ** 3;

/* ───── 연출 한 벌 ───── */
export interface Show {
  root: THREE.Group;
  /** live: 효과가 아직 살아 있는가. after: 효과가 끝난 뒤 흐른 시간(초) */
  tick(e: ActiveEffectState | null, after: number, t: number): void;
  /** 끝난 뒤 이만큼 더 보여 준다 */
  tail: number;
}

type Style = 'energy' | 'shell' | 'spark';
function styleOf(e: ActiveEffectState): Style {
  const p = e.sourceSkillId ? (e.sourceSkillId.startsWith('ult_') ? commanderById.get(e.sourceSkillId.slice(4))?.ultimate?.fx?.particles : skillById.get(e.sourceSkillId)?.fx?.particles) : undefined;
  if (p === 'debris' || p === 'smoke') return 'shell';
  if (p === 'sparks') return 'spark';
  if (e.drawId === 'nox_rain') return 'energy'; // 차광막 틈의 빛살: 물건이 아니라 빛이 내려온다
  if (!e.sourceSkillId) return 'shell'; // 포격의 낱발 포탄 등
  return 'energy';
}
/** 4.48 궁극기 효과(sourceSkillId 'ult_<사령관>')는 그 궁극기의 색 */
export function fxColorOf(id: string | undefined): string | undefined {
  if (!id) return undefined;
  if (id.startsWith('ult_')) return commanderById.get(id.slice(4))?.ultimate?.fx?.color;
  return skillById.get(id)?.fx?.color;
}
export function colorOf(e: ActiveEffectState): THREE.Color {
  const c = fxColorOf(e.sourceSkillId ?? e.drawId);
  if (c) {
    const out = new THREE.Color(c);
    // 5.97 포격의 낱발: 기계·고철의 쇠 포탄은 회백색 상징색 대신 달아오른 주황으로
    const look = e.sourceSkillId ? undefined : lookOf(e.drawId);
    if ((look === 'tech' || look === 'scrap') && Math.max(out.r, out.g, out.b) < 3 * Math.min(out.r, out.g, out.b)) return new THREE.Color(0xffc070);
    return out;
  }
  return new THREE.Color(e.side === 'enemy' ? 0xff6a4a : 0xffc070);
}

function mats(root: THREE.Object3D): THREE.MeshBasicMaterial[] {
  const out: THREE.MeshBasicMaterial[] = [];
  root.traverse((o) => { const m = (o as THREE.Mesh).material; if (m && !Array.isArray(m)) out.push(m as THREE.MeshBasicMaterial); });
  return out;
}

/** 5.106 포탄: 앞(−y)이 뾰족한 쇠 탄두, 뒤에 달아오른 꽁무니. 길이 약 3.4 */
function roundGeo(): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry([[0, -2], [0.34, -1.35], [0.58, -0.6], [0.62, 0], [0.7, 0.05], [0.7, 0.3], [0.62, 0.35], [0.62, 1.1], [0.42, 1.4], [0, 1.4]].map(([x, y]) => new THREE.Vector2(x, y)), 10).toNonIndexed();
  const p = g.getAttribute('position'), c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 3) { const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, v = y > 1.2 ? [6, 2.6, 0.8] : y > 0.02 && y < 0.33 ? [0.85, 0.5, 0.2] : [0.3, 0.31, 0.34]; for (let k = 0; k < 3; k++) c.set(v, (i + k) * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
  return g;
}
/** 5.118 쇠를 쏘지 않는 쪽의 낱발. 앞(−y)이 뾰족하다: 얼음 창 / 꼬리 잎이 달린 씨주머니 / 금빛 창 / 어긋난 위상 결정 */
const natural = new Map<string, THREE.BufferGeometry>();
function naturalRound(look: 'ice' | 'spore' | 'solar' | 'rift' | 'echo'): THREE.BufferGeometry {
  const old = natural.get(look); if (old) return old;
  const lathe = (pts: number[][], n: number): THREE.BufferGeometry => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n).toNonIndexed();
  const parts: THREE.BufferGeometry[] = [];
  if (look === 'ice') {
    parts.push(lathe([[0, -2.6], [0.55, -0.4], [0.42, 1], [0, 1.9]], 6));
    for (let i = 0; i < 3; i++) { const a = i * 2.1; parts.push(lathe([[0, -1.1], [0.24, 0], [0, 1.1]], 5).rotateZ(-0.28).translate(0.42, 0.5, 0).rotateY(a)); }
  } else if (look === 'spore') {
    parts.push(lathe([[0, -1.7], [0.5, -1.15], [0.78, -0.3], [0.66, 0.45], [0.3, 0.95], [0.2, 1.2], [0, 1.25]], 9));
    for (let i = 0; i < 4; i++) { const f = new THREE.ConeGeometry(0.2, 1.5, 4).scale(1, 1, 0.35).translate(0, 0.75, 0).rotateZ(-0.6).translate(0.18, 0.9, 0).rotateY(i * Math.PI / 2); parts.push(f.toNonIndexed()); }
  } else if (look === 'solar') {
    parts.push(lathe([[0, -2.6], [0.5, -1.2], [0.2, -0.9], [0.16, 1.9], [0, 2]], 4)); parts.push(new THREE.TorusGeometry(0.55, 0.12, 5, 14).rotateX(Math.PI / 2).translate(0, -0.6, 0).toNonIndexed());
  } else if (look === 'echo') { // 타다 남은 뼈 두 토막과 부서진 조각
    const bone = (len: number, k: number): THREE.BufferGeometry[] => [lathe([[0, -len], [0.2 * k, -len], [0.13 * k, 0], [0.2 * k, len], [0, len]], 6), ...[1, -1].flatMap((y) => [1, -1].map((x) => new THREE.IcosahedronGeometry(0.26 * k, 0).translate(x * 0.17 * k, y * len, 0)))];
    for (const g of bone(1.15, 1)) parts.push(g.rotateZ(0.5));
    for (const g of bone(0.8, 0.85)) parts.push(g.rotateX(1.1).rotateZ(-0.7).translate(0.35, 0.2, 0.3));
    for (let i = 0; i < 3; i++) parts.push(new THREE.TetrahedronGeometry(0.3, 0).scale(1, 1.6, 0.6).rotateX(i * 1.3).translate(Math.cos(i * 2.1) * 0.75, i * 0.35 - 0.4, Math.sin(i * 2.1) * 0.6));
  } else {
    parts.push(lathe([[0, -2.2], [0.6, -0.5], [0.6, 0], [0, 0.1]], 4)); parts.push(lathe([[0, 0.3], [0.55, 0.45], [0.45, 0.9], [0, 1.8]], 4).rotateY(0.6).translate(0.2, 0, 0.1));
  }
  const n = parts.reduce((k, g) => k + g.attributes.position.count, 0), pos = new Float32Array(n * 3); let at = 0;
  for (const g of parts) { pos.set(g.attributes.position.array as Float32Array, at); at += g.attributes.position.array.length; g.dispose(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals(); natural.set(look, g); return g;
}
/** 5.106 포격의 낱발을 빛 공 대신 입체 물건으로: 쇠를 쏘는 쪽은 탄두, 불을 다루는 쪽은 달군 바위. 나머지는 빛 공 그대로 */
function solidRound(e: ActiveEffectState): THREE.Mesh | null {
  const look = lookOf(e.sourceSkillId ?? e.drawId), sh = S();
  if (e.sourceSkillId && look !== 'tech') return null;
  if (look === 'flame') { const m = new THREE.Mesh(sh.rock, new THREE.MeshStandardMaterial({ color: 0x3a2a24, roughness: 0.95, emissive: 0xff4a10, emissiveIntensity: 0.55, flatShading: true })); m.castShadow = true; return m; }
  if (look === 'ice' || look === 'spore' || look === 'solar' || look === 'rift' || look === 'echo') {
    const col = colorOf(e), [base, rough, metal, glow] = ({ ice: [0xc4e9f8, 0.15, 0.1, 0.3], spore: [0x3e4a24, 0.5, 0.05, 0.1], solar: [0xd8a236, 0.3, 0.8, 0.45], rift: [0x1a2c56, 0.2, 0.4, 0.6], echo: [0xcfc7b2, 0.85, 0, 0.12] } as const)[look];
    const m = new THREE.Mesh(naturalRound(look), new THREE.MeshStandardMaterial({ color: new THREE.Color(base).lerp(col, 0.2), emissive: col, emissiveIntensity: glow, roughness: rough, metalness: metal, flatShading: true })); m.castShadow = true; return m;
  }
  if (look === 'scrap') { const m = new THREE.Mesh(scrapLump(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.45, flatShading: true, side: THREE.DoubleSide })); m.castShadow = true; return m; }
  if (look && look !== 'tech') return null;
  const m = new THREE.Mesh(sh.round, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.5 })); m.castShadow = true;
  return m;
}

/** 5.111 착탄에 튀는 흙덩이: 바깥으로 포물선을 그리며 튀었다가 가라앉는다 */
const CLOD_N = 16, _cm = new THREE.Matrix4(), _cq = new THREE.Quaternion(), _ce = new THREE.Euler(), _cp = new THREE.Vector3(), _cs = new THREE.Vector3();
function clodBurst(R: number, X: number, Z: number, color = 0x4b4038): { mesh: THREE.InstancedMesh; tick(a: number): void } {
  const mesh = new THREE.InstancedMesh(S().rock, new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true }), CLOD_N);
  mesh.visible = false; mesh.castShadow = true; mesh.frustumCulled = false;
  const h = (i: number, k: number): number => { const v = Math.sin(i * 127.1 + k * 311.7 + X * 3.1 + Z * 7.3) * 43758.5453; return v - Math.floor(v); };
  return {
    mesh,
    tick(a) {
      mesh.visible = a < 0.7;
      if (!mesh.visible) return;
      for (let i = 0; i < CLOD_N; i++) {
        const an = (i + h(i, 1) * 0.8) / CLOD_N * Math.PI * 2, out = R * (0.35 + 0.5 * h(i, 2)), up = 7 + 7 * h(i, 3), s = R * (0.022 + 0.04 * h(i, 4) ** 2) * (1 - clamp01((a - 0.5) / 0.2));
        const q = 0.22 + 0.78 * clamp01(a / 0.65);
        _cm.compose(_cp.set(Math.cos(an) * out * q, Math.max(0, up * a - 17 * a * a), Math.sin(an) * out * q), _cq.setFromEuler(_ce.set(a * 9 + i, a * 7, i)), _cs.set(s * 1.3, s * 0.7, s).addScalar(0.001));
        mesh.setMatrixAt(i, _cm);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** 범위 타격 */
export function strikeShow(e: ActiveEffectState, ground: Ground, plain = false): Show {
  const sh = S();
  const fx = e.effect as Extract<ActiveEffectState['effect'], { kind: 'damageArea' }>;
  const R = fx.radius * K, delay = fx.delay ?? 0;
  const X = e.pos.x * K, Z = e.pos.y * K, Y = ground(X, Z);
  const col = colorOf(e), style = styleOf(e);
  const root = new THREE.Group(); root.position.set(X, Y + 0.05, Z);
  const fill = new THREE.Mesh(sh.disc, glowMat(col, sh.soft)); root.add(fill);
  const edge = new THREE.Mesh(sh.thin, glowMat(col)); edge.scale.setScalar(R); root.add(edge);
  const column = new THREE.Mesh(sh.col, glowMat(col, sh.fade)); root.add(column);
  const core = new THREE.Mesh(sh.col, glowMat(new THREE.Color(1, 1, 1), sh.fade)); root.add(core);
  const shock = new THREE.Mesh(sh.ring, glowMat(col, sh.halo)); root.add(shock);
  const flash = new THREE.Mesh(sh.col, glowMat(col.clone().lerp(new THREE.Color(1, 1, 1), 0.5), sh.fade)); root.add(flash);
  // 포격형: 비스듬히 떨어지는 포탄과 꼬리
  const shell = new THREE.Mesh(sh.ball, glowMat(col.clone().lerp(new THREE.Color(1, 1, 1), 0.4), null, THREE.FrontSide));
  // 병력을 함께 내려보내는 스킬은 포드가 곧 떨어지는 물건이다 (dropPods)
  const pod = !!e.sourceSkillId && skillById.get(e.sourceSkillId)?.effects.some((x) => x.kind === 'spawnUnits');
  const solid = style === 'shell' && !plain && !pod ? solidRound(e) : null;
  // 5.111 입체 포탄의 꼬리는 빛이 아니라 연기로 (밝은 땅에서도 보이게), 떨어진 자리에서는 흙덩이가 튄다
  const tumble = !!solid && (solid.geometry === sh.rock || solid.geometry === natural.get('echo') || solid.geometry === scrapLump()), smoky = !!solid && (tumble || solid.geometry === sh.round);
  const trail = new THREE.Mesh(sh.col, glowMat(smoky ? new THREE.Color(0x6a625a) : col, sh.fade));
  if (smoky) (trail.material as THREE.MeshBasicMaterial).blending = THREE.NormalBlending;
  const sprayLook = solid ? lookOf(e.sourceSkillId ?? e.drawId) : undefined, clods = solid ? clodBurst(R, X, Z, sprayLook === 'ice' ? 0xc8e6f2 : sprayLook === 'spore' ? 0x56682f : undefined) : null;
  if (style === 'shell' && !pod) { root.add(shell, trail); }
  if (solid && clods) { solid.visible = false; shell.visible = false; root.add(solid, clods.mesh); }
  // 4.75.1 계열 연출이 떨어지는 것·솟는 것을 따로 그릴 때는 바닥 원·충격파만 남긴다
  if (plain) column.visible = core.visible = flash.visible = shell.visible = trail.visible = false;
  const tilt = new THREE.Vector3(-0.45, 1, 0.3).normalize();
  const tailLen = Math.max(6, R * 3);
  return {
    root, tail: 0.7,
    tick(live, after, t) {
      const [mFill, mEdge, mCol, mCore, mShock, mFlash, mShell, mTrail] = [fill, edge, column, core, shock, flash, shell, trail].map((m) => m.material as THREE.MeshBasicMaterial);
      if (live && delay > 0 && live.elapsed < delay) {
        const k = clamp01(live.elapsed / delay);
        // 바닥 원이 0 → 제 크기로 차오른다
        fill.scale.setScalar(Math.max(0.01, R * easeOut(k))); mFill.opacity = 0.25 + 0.35 * k;
        mEdge.opacity = 0.55 + 0.35 * Math.sin(t * 14);
        mShock.opacity = 0; mFlash.opacity = 0;
        if (style === 'shell') {
          mCol.opacity = 0; mCore.opacity = 0;
          const h = (1 - k) ** 1.3 * 22;
          shell.position.copy(tilt).multiplyScalar(h); shell.scale.setScalar(Math.max(0.35, R * 0.12));
          mShell.opacity = k > 0.05 ? 1 : k * 20;
          if (solid) {
            const s = Math.max(0.55, shell.scale.x) * (tumble ? 1.9 : 1.45);
            solid.visible = true; solid.position.copy(shell.position); solid.scale.setScalar(s);
            if (tumble) solid.rotation.set(t * 6, t * 4 + X, 0); else solid.quaternion.setFromUnitVectors(UP, tilt);
          }
          trail.position.copy(shell.position); trail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tilt);
          const tw = solid ? solid.scale.x * 0.75 : shell.scale.x * 0.7; trail.scale.set(tw, tailLen * Math.min(1, k * 3), tw); mTrail.opacity = solid && !smoky ? 0.22 : 0.7;
        } else {
          // 하늘에서 빛이 내려온다: 아래 끝이 높은 곳에서 바닥까지 내려오고, 굵기는 넓게 시작해 좁아진다
          const bottom = (1 - easeOut(k)) * 16, top = 26;
          const w = R * (1.1 - 0.75 * k) * (style === 'spark' ? 0.5 : 1);
          column.position.y = bottom; column.scale.set(w, top - bottom, w);
          mCol.opacity = (0.06 + 0.2 * k) * (style === 'spark' ? 0.7 + 0.3 * Math.sin(t * 40) : 1);
          core.position.y = bottom; core.scale.set(w * 0.22, top - bottom, w * 0.22); mCore.opacity = 0.12 + 0.38 * k;
        }
        return;
      }
      // 맞는 순간 (지연 없는 타격은 처음부터 여기)
      const a = live && delay <= 0 ? live.elapsed : after + (live ? live.elapsed - delay : 0);
      const k = clamp01(a / 0.55);
      mFill.opacity = 0.45 * (1 - k); fill.scale.setScalar(R * (1 + 0.15 * k));
      mEdge.opacity = 0.8 * (1 - k);
      shock.scale.setScalar(R * (0.35 + 1.2 * easeOut(k))); mShock.opacity = 0.9 * (1 - k);
      const fw = R * (0.55 + 0.4 * k);
      flash.position.y = 0; flash.scale.set(fw * 0.7, 9 * (1 - 0.5 * k), fw * 0.7); mFlash.opacity = 0.5 * (1 - k) ** 1.5;
      mCol.opacity = 0; mCore.opacity = 0; mShell.opacity = 0; mTrail.opacity = 0; if (solid) solid.visible = false;
      clods?.tick(a);
    },
  };
}
const UP = new THREE.Vector3(0, 1, 0);

/** 광선 */
function beamShow(e: ActiveEffectState, ground: Ground): Show {
  const sh = S();
  const fx = e.effect as Extract<ActiveEffectState['effect'], { kind: 'beam' }>;
  const L = fx.length * K, W = fx.width * K;
  const X = e.pos.x * K, Z = e.pos.y * K;
  const ex = X + Math.cos(e.dir) * L, ez = Z + Math.sin(e.dir) * L;
  const col = colorOf(e);
  const root = new THREE.Group();
  const mid = new THREE.Vector3((X + ex) / 2, 0, (Z + ez) / 2);
  root.position.set(mid.x, ground(mid.x, mid.z) + 0.1, mid.z);
  root.rotation.y = -e.dir;
  // 바닥 띠 (x 축 방향으로 길다)
  const strip = new THREE.Mesh(sh.plane, glowMat(col, sh.soft)); strip.rotation.x = -Math.PI / 2; root.add(strip);
  const line = new THREE.Mesh(sh.plane, glowMat(new THREE.Color(1, 1, 1))); line.rotation.x = -Math.PI / 2; line.position.y = 0.05; root.add(line);
  // 하늘에서 드리우는 빛 장막 (세로 판)
  const curtain = new THREE.Mesh(sh.plane, glowMat(col, sh.fade)); root.add(curtain);
  const curtain2 = new THREE.Mesh(sh.plane, glowMat(col, sh.fade)); curtain2.rotation.y = Math.PI / 2; root.add(curtain2);
  const dur = fx.duration;
  return {
    root, tail: 0.45,
    tick(live, after, t) {
      const el = live ? live.elapsed : dur + after;
      const grow = easeOut(clamp01(el / 0.35));
      const fade = live ? 1 : clamp01(1 - after / 0.45);
      const flick = 0.85 + 0.15 * Math.sin(t * 31) * Math.sin(t * 17);
      const len = L * grow;
      // 띠는 시작점에서 끝으로 뻗어 나간다
      strip.scale.set(len, W * 1.6, 1); strip.position.x = -L / 2 + len / 2;
      line.scale.set(len, W * 0.18, 1); line.position.x = strip.position.x;
      (strip.material as THREE.MeshBasicMaterial).opacity = 0.4 * fade * flick;
      (line.material as THREE.MeshBasicMaterial).opacity = 0.9 * fade * flick;
      const h = 8;
      curtain.scale.set(len, h, 1); curtain.position.set(strip.position.x, h / 2, 0);
      (curtain.material as THREE.MeshBasicMaterial).opacity = 0.16 * fade * flick;
      // 장막 하나는 끝에서 살짝 비껴 서서 두께가 보이게
      curtain2.scale.set(W * 1.2, h, 1); curtain2.position.set(-L / 2 + len, h / 2, 0);
      (curtain2.material as THREE.MeshBasicMaterial).opacity = 0.22 * fade * flick;
    },
  };
}

/** 4.45 몸에서 나가는 광선 (레녹스 가슴 광선): 쏜 유닛의 가슴 높이에서 수평으로 뻗고, 유닛을 따라 움직인다 */
const CHEST_H = 2.3;
function chestBeamShow(e: ActiveEffectState, ground: Ground): Show {
  const sh = S();
  const fx = e.effect as Extract<ActiveEffectState['effect'], { kind: 'beam' }>;
  const L = fx.length * K, W = Math.min(1.3, Math.max(0.4, fx.width * K * 0.3));
  const col = colorOf(e);
  const root = new THREE.Group();
  // 광선 몸통: 바깥 빛 관 + 흰 심지 (원기둥을 x 축으로 눕힌다)
  const beam = new THREE.Group(); root.add(beam);
  const tube = new THREE.Mesh(sh.col, glowMat(col)); tube.rotation.z = -Math.PI / 2; beam.add(tube);
  const core = new THREE.Mesh(sh.col, glowMat(new THREE.Color(1, 1, 1))); core.rotation.z = -Math.PI / 2; beam.add(core);
  // 가슴의 빛 덩이와 끝의 불꽃
  const orb = new THREE.Mesh(sh.ball, glowMat(col)); root.add(orb);
  const tip = new THREE.Mesh(sh.ball, glowMat(new THREE.Color(1, 1, 1))); root.add(tip);
  const dur = fx.duration;
  return {
    root, tail: 0.25,
    tick(live, after, t) {
      const src = live ?? e;
      const X = src.pos.x * K, Z = src.pos.y * K;
      const g = ground(X, Z);
      root.position.set(X, g, Z);
      root.rotation.y = -src.dir;
      const el = live ? live.elapsed : dur + after;
      const grow = easeOut(clamp01(el / 0.12));
      const fade = live ? 1 : clamp01(1 - after / 0.25);
      const flick = 0.82 + 0.18 * Math.sin(t * 47) * Math.sin(t * 23);
      const len = L * grow;
      const w = W * (0.9 + 0.1 * Math.sin(t * 61));
      beam.position.set(0.4, CHEST_H, 0);
      beam.rotation.z = -Math.atan2(CHEST_H - 0.9, Math.max(1, L)); // 끝으로 갈수록 살짝 내려가 땅의 적에 닿는다
      tube.scale.set(w * 0.4, len, w * 0.4); core.scale.set(w * 0.13, len, w * 0.13);
      (tube.material as THREE.MeshBasicMaterial).opacity = 0.3 * fade * flick;
      (core.material as THREE.MeshBasicMaterial).opacity = 0.85 * fade * flick;
      orb.position.set(0.45, CHEST_H, 0); orb.scale.setScalar(w * 0.55 * flick);
      (orb.material as THREE.MeshBasicMaterial).opacity = 0.6 * fade;
      tip.position.set(len + 0.4, CHEST_H - (CHEST_H - 0.9) * (len / Math.max(1, L)), 0); tip.scale.setScalar(w * 0.45 * flick);
      (tip.material as THREE.MeshBasicMaterial).opacity = 0.8 * fade * grow;
    },
  };
}

/* ───── 4.47 대검: 열파 검기 · 회전 베기 ───── */
let crescentGeo: THREE.BufferGeometry | null = null;
let crescentThin: THREE.BufferGeometry | null = null;
/** 반지름 1 의 초승달 띠 (+x 쪽이 가운데, 바닥에 눕힘) */
function crescent(thin = false): THREE.BufferGeometry {
  if (thin) return (crescentThin ??= flatGeo(new THREE.RingGeometry(0.93, 1, 40, 1, -0.55, 1.1).rotateX(-Math.PI / 2)));
  return (crescentGeo ??= new THREE.RingGeometry(0.72, 1, 40, 1, -0.7, 1.4).rotateX(-Math.PI / 2));
}

/** 5.111 접힌 길 (미로): 들어가는 문과 나오는 문. 어두운 접힌 판 여섯이 둥글게 맞물린 틀, 속은 별이 비치는 막. 길을 따라 접힌 판이 차례로 넘어간다 */
let gateGeo: THREE.BufferGeometry | null = null;
function gateFrame(): THREE.BufferGeometry {
  if (gateGeo) return gateGeo;
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i + 0.5) / 6 * Math.PI * 2, paint = (g: THREE.BufferGeometry, c: number[]): THREE.BufferGeometry => { const o = g.toNonIndexed(), n = o.attributes.position.count, q = new Float32Array(n * 3); for (let k = 0; k < n; k++) q.set(c, k * 3); o.deleteAttribute('uv'); o.setAttribute('color', new THREE.BufferAttribute(q, 3)); return o; };
    parts.push(paint(new THREE.CylinderGeometry(0.1, 0.17, 1.02, 4).scale(1, 1, 1.5).rotateY(i % 2 ? 0.5 : -0.5), [0.07, 0.09, 0.17]).rotateZ(0.09).translate(0.92, 0, 0).rotateZ(a), paint(new THREE.BoxGeometry(0.03, 0.8, 0.07), [0.5, 2.2, 2.8]).translate(0.8, 0, 0).rotateZ(a));
  }
  gateGeo = mergeGeometries(parts, false)!; gateGeo.computeVertexNormals(); return gateGeo;
}
function foldShow(e: ActiveEffectState, ground: Ground): Show {
  const fx = e.effect as Extract<ActiveEffectState['effect'], { kind: 'foldPath' }>, R = fx.radius * K, root = new THREE.Group(), dur = fx.duration * e.scale;
  const frameMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.3, flatShading: true }), skin = new THREE.MeshStandardMaterial({ color: 0x0a1230, emissive: 0x1c7fa8, emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.82, side: THREE.DoubleSide });
  const gates = [0, 1].map(() => { const g = new THREE.Group(), f = new THREE.Mesh(gateFrame(), frameMat), s = new THREE.Mesh(new THREE.CircleGeometry(0.82, 6), skin); f.castShadow = true; s.userData.ownGeo = true; g.add(f, s); root.add(g); return g; });
  const N = 12, tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.06, 1), new THREE.MeshStandardMaterial({ color: 0x16204a, emissive: 0x2fb6e0, emissiveIntensity: 0.35, roughness: 0.4 }), N); tiles.frustumCulled = false; tiles.castShadow = true; tiles.userData.ownGeo = true; root.add(tiles);
  const x0 = e.pos.x * K, z0 = e.pos.y * K, m = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), sc = new THREE.Vector3();
  return {
    root, tail: 0.5,
    tick(live, after, t) {
      const el = live ? live.elapsed : dur + after, up = easeOut(clamp01(el / 0.35)) * (live ? 1 : 1 - clamp01(after / 0.45)), to = (live ?? e).foldTo, x1 = to ? to.x * K : x0 + Math.cos(e.dir) * fx.length * K, z1 = to ? to.y * K : z0 + Math.sin(e.dir) * fx.length * K, dir = Math.atan2(z1 - z0, x1 - x0), gap = Math.hypot(x1 - x0, z1 - z0), s = Math.min(3.2, Math.max(2.2, R * 0.45)), face = Math.atan2(Math.cos(dir) * 0.55, Math.sin(dir) * 0.55 + 0.9);
      gates.forEach((g, i) => { const x = i ? x1 : x0, z = i ? z1 : z0; g.position.set(x, ground(x, z) + s * 0.78 * up, z); g.rotation.set(-0.12, face, 0); g.scale.set(s * up + 0.001, s * up + 0.001, s); g.children[0].rotation.z = (i ? -1 : 1) * t * 0.5; });
      for (let i = 0; i < N; i++) {
        const f = (i + 1) / (N + 1), x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f, w = Math.min(1.3, gap / N * 0.55), flip = ((t * 1.1 - f * 1.6) % 1.6 + 1.6) % 1.6, turn = Math.min(1, flip / 0.4) * Math.PI;
        m.compose(v.set(x, ground(x, z) + 0.12 + Math.sin(turn) * w * 0.5, z), q.setFromEuler(eu.set(0, -dir, -turn)), sc.set(w * up + 0.001, 1, w * 1.3 * up + 0.001)); tiles.setMatrixAt(i, m);
      }
      tiles.instanceMatrix.needsUpdate = true;
    },
  };
}

/** 검기 몸통: 앞날(반지름 1)은 얇고 가운데가 볼록하며 양 끝이 뾰족한 초승달. 높이 ±0.5 */
let blade3: THREE.BufferGeometry | null = null;
function bladeGeo(): THREE.BufferGeometry {
  if (blade3) return blade3;
  const n = 24, pos: number[] = [], p = (i: number, k: number): number[] => { const a = -0.72 + (1.44 * i) / n, w = Math.max(0.002, 1 - ((i / n) * 2 - 1) ** 2), r = k === 0 ? 1 : k === 2 ? 1 - 0.1 * w : 1 - 0.045 * w; return [Math.cos(a) * r, k === 1 ? 0.5 * w : k === 3 ? -0.5 * w : 0, Math.sin(a) * r]; };
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = p(i, k), b = p(i + 1, k), c = p(i + 1, (k + 1) % 4), d = p(i, (k + 1) % 4); pos.push(...a, ...b, ...c, ...a, ...c, ...d); }
  blade3 = new THREE.BufferGeometry(); blade3.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); blade3.computeVertexNormals();
  return blade3;
}

/** 빙창 투척: 긴 얼음 창이 땅을 스치듯 날아가 끝에 비스듬히 꽂히고, 지나간 길 양쪽으로 얼음 가시가 돋는다 */
function spearShow(e: ActiveEffectState, ground: Ground): Show {
  const fx = e.effect as Extract<ActiveEffectState['effect'], { kind: 'beam' }>;
  const L = fx.length * K, W = fx.width * K, col = colorOf(e), X0 = e.pos.x * K, Z0 = e.pos.y * K, cs = Math.cos(e.dir), sn = Math.sin(e.dir);
  const base = ground(X0, Z0), root = new THREE.Group(); root.position.set(X0, base, Z0); root.rotation.y = -e.dir;
  const lie = (x: number, z: number): number => { const wx = X0 + cs * x - sn * z, wz = Z0 + sn * x + cs * z; return ground(wx, wz) - base; };
  const ice = new THREE.MeshStandardMaterial({ color: 0xbfe6f7, emissive: col, emissiveIntensity: 0.5, roughness: 0.18, metalness: 0.1, flatShading: true, transparent: true });
  const wood = new THREE.MeshStandardMaterial({ color: 0x3c4a5c, roughness: 0.6, metalness: 0.3, transparent: true });
  // 창: 촉이 원점, 자루는 뒤(-x)로
  const spear = new THREE.Group(), tip = new THREE.Mesh(new THREE.ConeGeometry(0.34, 2.2, 6).rotateZ(-Math.PI / 2).translate(-1.1, 0, 0), ice), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 4.4, 7).rotateZ(Math.PI / 2).translate(-4.2, 0, 0), wood);
  spear.add(tip, pole);
  for (const k of [1, -1]) { const b = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1, 5).rotateZ(-Math.PI / 2 + k * 0.7).translate(-2.1, k * 0.36, 0), ice); spear.add(b); }
  spear.scale.set(1.9, 2.4, 2.4); root.add(spear); // 멀리서도 창으로 보이게 크게
  const wake = new THREE.Mesh(S().plane, glowMat(col.clone(), S().soft)); wake.rotation.x = -Math.PI / 2; root.add(wake);
  const N = 22, thorns = new THREE.InstancedMesh(new THREE.ConeGeometry(0.3, 1, 5).translate(0, 0.5, 0), ice, N); thorns.frustumCulled = false; thorns.castShadow = true; root.add(thorns);
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o !== wake) { o.userData.ownGeo = true; o.castShadow = true; } });
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), eu = new THREE.Euler(), s = new THREE.Vector3(), rnd = (i: number): number => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
  const dur = Math.max(0.2, fx.duration), endY = lie(L, 0);
  return {
    root, tail: 1.3,
    tick(live, after) {
      const el = live ? live.elapsed : dur + after, k = clamp01(el / dur), x = 2 + (L - 2) * k, stuck = clamp01((el - dur) / 0.08), gone = clamp01((after - 0.85) / 0.45);
      // 날아갈 때는 눕고, 끝에서 촉을 땅에 박는다
      spear.position.set(x, (2.2 * (1 - k) + 1.3 * k) * (1 - stuck) + (endY - 0.7) * stuck + lie(x, 0) * (1 - stuck) - gone * 4, 0);
      spear.rotation.set(0, 0, -0.06 - 0.5 * stuck + (stuck >= 1 ? Math.sin(after * 46) * 0.06 * Math.exp(-after * 6) : 0));
      wake.scale.set(Math.max(0.01, x), W * 0.8, 1); wake.position.set(x / 2, 0.12, 0); (wake.material as THREE.MeshBasicMaterial).opacity = 0.4 * (live ? 1 : clamp01(1 - after / 0.6));
      for (let i = 0; i < N; i++) {
        const u = (i + 0.6) / N, tx = 2 + (L - 2.5) * u, side = i % 2 ? 1 : -1, tz = side * W * (0.14 + 0.26 * rnd(i)), up = clamp01((k - u) * 8) * (1 - gone), h = (1.6 + 1.7 * rnd(i + 9)) * up;
        thorns.setMatrixAt(i, m.compose(p.set(tx, (up > 0 ? 0 : -50) + lie(tx, tz) - 0.05, tz), q.setFromEuler(eu.set(side * 0.35, rnd(i + 3) * 6, -0.45)), s.set(0.7 + up * 0.7, Math.max(0.01, h), 0.7 + up * 0.7)));
      }
      thorns.instanceMatrix.needsUpdate = true; ice.opacity = wood.opacity = 1 - gone * 0.7;
    },
  };
}

/** 열파 검기: 칼을 휘두른 자리에서 주황빛 초승달이 앞으로 뻗어 나가며 넓어지고 옅어진다 */
function waveShow(e: ActiveEffectState, ground: Ground): Show {
  const fx = e.effect as Extract<ActiveEffectState['effect'], { kind: 'beam' }>;
  const L = fx.length * K;
  const col = colorOf(e);
  const root = new THREE.Group();
  const outer = new THREE.Mesh(crescent(), glowMat(col)); root.add(outer);
  const core = new THREE.Mesh(crescent(true), glowMat(new THREE.Color(1, 0.95, 0.85))); root.add(core);
  const trail = new THREE.Mesh(crescent(), glowMat(col.clone().multiplyScalar(0.6))); root.add(trail);
  // 5.111 빛만으로는 밝은 땅에 묻힌다: 날 선 초승달 몸통과 앞날에서 튀는 흙
  const blade = new THREE.Mesh(bladeGeo(), new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(0.55), emissive: col, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.2, transparent: true, side: THREE.DoubleSide })); blade.castShadow = true; root.add(blade);
  const dur = Math.max(0.2, fx.duration);
  const X0 = e.pos.x * K, Z0 = e.pos.y * K;
  return {
    root, tail: 0.3,
    tick(live, after, t) {
      void t;
      const src = live ?? e;
      root.position.set(X0, ground(X0, Z0) + 1.1, Z0);
      root.rotation.y = -src.dir;
      const el = live ? live.elapsed : dur + after;
      const k = clamp01(el / (dur + 0.3));
      const r = 1.2 + (L - 1.2) * k * (1.25 - 0.25 * k);
      const fade = clamp01((1 - k) * 1.8) * (live ? 1 : clamp01(1 - after / 0.3));
      outer.scale.set(r, 1, r * (0.9 + 0.3 * k));
      core.scale.set(r * 1.01, 1, r * (0.9 + 0.3 * k));
      trail.scale.set(r * 0.8, 1, r * 0.8 * (0.9 + 0.3 * k)); trail.position.y = -0.15;
      blade.scale.set(r, Math.min(2.2, 0.6 + r * 0.06), r * (0.9 + 0.3 * k)); (blade.material as THREE.MeshStandardMaterial).opacity = Math.min(1, fade * 1.8); blade.castShadow = fade > 0.45;
      (outer.material as THREE.MeshBasicMaterial).opacity = 0.75 * fade;
      (core.material as THREE.MeshBasicMaterial).opacity = 0.95 * fade;
      (trail.material as THREE.MeshBasicMaterial).opacity = 0.3 * fade;
    },
  };
}

/** 5.172 부채꼴 (마르타 문짝 후려치기 · 테레스 뼈 산탄): 한순간에 끝나는 효과라 전에는 먼지 몇 알뿐이었다.
 *  실제 범위만큼의 부채꼴 바닥 빛 + 휩쓰는 쇠 초승달(마르타) 또는 뼛조각들(테레스) */
function coneShow(e: ActiveEffectState, ground: Ground): Show {
  const fx = e.effect as Extract<ActiveEffectState['effect'], { kind: 'cone' }>;
  const L = fx.range * K, half = (fx.arc * Math.PI) / 180, col = colorOf(e), shards = e.sourceSkillId === 'tr_scatter';
  const X0 = e.pos.x * K, Z0 = e.pos.y * K, base = ground(X0, Z0), root = new THREE.Group();
  root.position.set(X0, base, Z0); root.rotation.y = -e.dir;
  const fan = (r0: number, a: number): THREE.BufferGeometry => new THREE.RingGeometry(r0, 1, 32, 1, -a, a * 2).rotateX(-Math.PI / 2);
  const own = <T extends THREE.Object3D>(o: T): T => { o.userData.ownGeo = true; root.add(o); return o; };
  const floor = own(new THREE.Mesh(fan(0.12, half), glowMat(col.clone().multiplyScalar(0.7)))); floor.position.y = 0.14;
  const front = own(new THREE.Mesh(fan(0.9, half), glowMat(col))); front.position.y = 0.5;
  const TAIL = 0.6;
  if (!shards) {
    // 문짝이 지나간 자리: 두툼한 쇠 초승달이 한쪽에서 다른 쪽으로 휩쓴다
    const steel = new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(0.75), emissive: col, emissiveIntensity: 0.4, roughness: 0.35, metalness: 0.4, transparent: true, side: THREE.DoubleSide });
    const blade = new THREE.Mesh(bladeGeo(), steel); blade.castShadow = true; root.add(blade);
    const streak = own(new THREE.Mesh(fan(0.55, 0.62), glowMat(col.clone().lerp(new THREE.Color(1, 1, 1), 0.4))));
    return { root, tail: TAIL, tick(_live, after) {
      const k = easeOut(clamp01(after / 0.24)), out = clamp01(1 - (after - 0.14) / 0.22), yaw = (half - 0.3) * (1 - 2 * k);
      blade.rotation.y = yaw; blade.position.y = 1.5; blade.scale.set(L * 0.92, 2 * (0.4 + 0.6 * out), L * 0.92); steel.opacity = out;
      streak.rotation.y = yaw + 0.42; streak.position.y = 1.4; streak.scale.setScalar(L * 0.96); (streak.material as THREE.MeshBasicMaterial).opacity = 0.4 * out * (1 - k * 0.5);
      floor.scale.setScalar(L); (floor.material as THREE.MeshBasicMaterial).opacity = 0.13 * clamp01(1 - after / 0.4);
      const f = clamp01((after - 0.08) / 0.34); front.scale.setScalar(Math.max(0.01, L * (0.5 + 0.6 * easeOut(f)))); (front.material as THREE.MeshBasicMaterial).opacity = after < 0.08 ? 0 : 0.55 * (1 - f);
    } };
  }
  // 뼛조각: 저마다 다른 각도·빠르기로 날아가 끝에서 땅에 박힌다
  const N = 26, bone = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.25, roughness: 0.75, flatShading: true, transparent: true });
  const bits = own(new THREE.InstancedMesh(new THREE.ConeGeometry(0.2, 1.7, 5).rotateZ(-Math.PI / 2), bone, N)); bits.frustumCulled = false; bits.castShadow = true;
  const tails = own(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.22).rotateX(-Math.PI / 2).translate(-0.5, 0, 0), glowMat(col), N)); tails.frustumCulled = false;
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), s = new THREE.Vector3();
  const rnd = (i: number): number => { const v = Math.sin(i * 91.7 + 2.3) * 43758.5453; return v - Math.floor(v); };
  return { root, tail: TAIL + 0.3, tick(_live, after) {
    const gone = clamp01((after - 0.55) / 0.35);
    for (let i = 0; i < N; i++) {
      const a = half * ((i + 0.5) / N * 2 - 1) * 0.97, reach = L * (0.55 + 0.45 * rnd(i)), k = clamp01(after / (0.16 + 0.12 * rnd(i + 40))), d = 1 + (reach - 1) * k;
      const x = Math.cos(a) * d, z = Math.sin(a) * d, wx = X0 + Math.cos(e.dir) * x - Math.sin(e.dir) * z, wz = Z0 + Math.sin(e.dir) * x + Math.cos(e.dir) * z, y = ground(wx, wz) - base;
      const big = 0.9 + 0.8 * rnd(i + 80);
      bits.setMatrixAt(i, m.compose(p.set(x, y + 1.3 * (1 - k * k) + 0.45 - gone * 1.4, z), q.setFromEuler(eu.set(0, -a, -0.1 - 0.75 * clamp01((k - 0.8) * 5))), s.setScalar(big)));
      tails.setMatrixAt(i, m.compose(p.set(x, y + 1.3 * (1 - k * k) + 0.45, z), q.setFromEuler(eu.set(0, -a, 0)), s.set(Math.max(0.01, d * 0.4 * (1 - k)), 1, big)));
    }
    bits.instanceMatrix.needsUpdate = tails.instanceMatrix.needsUpdate = true; bone.opacity = 1 - gone;
    (tails.material as THREE.MeshBasicMaterial).opacity = 0.6;
    floor.scale.setScalar(L); (floor.material as THREE.MeshBasicMaterial).opacity = 0.13 * clamp01(1 - after / 0.4);
    const f = clamp01(after / 0.26); front.scale.setScalar(Math.max(0.01, L * easeOut(f))); (front.material as THREE.MeshBasicMaterial).opacity = 0.35 * (1 - f);
  } };
}

/** 회전 베기: 기사를 따라다니며 칼날 고리 두 개가 빠르게 돈다 */
function spinShow(e: ActiveEffectState, ground: Ground): Show {
  const sh = S();
  const fx = e.effect as Extract<ActiveEffectState['effect'], { kind: 'zone' }>;
  const R = fx.radius * K;
  const col = colorOf(e);
  const root = new THREE.Group();
  const blades = new THREE.Group(); root.add(blades);
  for (let i = 0; i < 2; i++) {
    const b = new THREE.Mesh(crescent(), glowMat(col)); b.rotation.y = i * Math.PI; b.scale.setScalar(R); blades.add(b);
    const c = new THREE.Mesh(crescent(true), glowMat(new THREE.Color(1, 0.95, 0.85))); c.rotation.y = i * Math.PI; c.scale.setScalar(R * 1.01); blades.add(c);
  }
  const floor = new THREE.Mesh(sh.disc, glowMat(col, sh.soft)); floor.scale.setScalar(R); root.add(floor);
  const rim = new THREE.Mesh(sh.thin, glowMat(col)); rim.scale.setScalar(R); root.add(rim);
  return {
    root, tail: 0.3,
    tick(live, after, t) {
      const src = live ?? e;
      const X = src.pos.x * K, Z = src.pos.y * K;
      const g = ground(X, Z);
      root.position.set(X, g + 0.05, Z);
      const el = live ? live.elapsed : fx.duration + after;
      const rise = easeOut(clamp01(el / 0.2));
      const fade = live ? clamp01((fx.duration - el) / 0.3 + 0.3) : clamp01(1 - after / 0.3) * 0.3;
      blades.position.y = 1.0;
      blades.rotation.y = -t * 14;
      blades.scale.setScalar(rise);
      for (const m of blades.children) (((m as THREE.Mesh).material) as THREE.MeshBasicMaterial).opacity = 0.8 * fade;
      (floor.material as THREE.MeshBasicMaterial).opacity = 0.25 * fade;
      (rim.material as THREE.MeshBasicMaterial).opacity = 0.5 * fade;
    },
  };
}

/** 지대 (느리게 하기·지속 피해) */
function zoneShow(e: ActiveEffectState, ground: Ground): Show {
  const sh = S();
  const fx = e.effect as Extract<ActiveEffectState['effect'], { kind: 'zone' }>;
  const R = fx.radius * K;
  const X = e.pos.x * K, Z = e.pos.y * K;
  const col = colorOf(e);
  const root = new THREE.Group(); root.position.set(X, ground(X, Z) + 0.05, Z);
  const wall = new THREE.Mesh(sh.col, glowMat(col, sh.fade)); root.add(wall);
  const floor = new THREE.Mesh(sh.disc, glowMat(col, sh.soft)); floor.scale.setScalar(R); root.add(floor);
  const motes = new THREE.Group(); root.add(motes);
  const n = Math.min(18, 6 + Math.round(R));
  for (let i = 0; i < n; i++) { const b = new THREE.Mesh(sh.ball, glowMat(col.clone().lerp(new THREE.Color(1, 1, 1), 0.3), null, THREE.FrontSide)); b.userData.k = i / n; motes.add(b); }
  return {
    root, tail: 0.5,
    tick(live, after, t) {
      const el = live ? live.elapsed : fx.duration + after;
      const rise = easeOut(clamp01(el / 0.5));
      const fade = live ? clamp01(Math.min(1, (fx.duration - el) / 0.5 + 0.2)) : clamp01(1 - after / 0.5) * 0.2;
      wall.scale.set(R, 5 * rise, R); (wall.material as THREE.MeshBasicMaterial).opacity = 0.3 * fade;
      (floor.material as THREE.MeshBasicMaterial).opacity = 0.22 * fade * wideFade(R);
      motes.rotation.y = t * 0.5;
      for (const b of motes.children) {
        const k = b.userData.k as number;
        const a = k * Math.PI * 2, ph = (t * 0.4 + k * 3.7) % 1;
        b.position.set(Math.cos(a) * R * (0.35 + 0.6 * ((k * 7.3) % 1)), ph * 4.5, Math.sin(a) * R * (0.35 + 0.6 * ((k * 7.3) % 1)));
        b.scale.setScalar(0.18 + 0.12 * Math.sin(ph * Math.PI));
        (( b as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = Math.sin(ph * Math.PI) * 0.9 * fade;
      }
    },
  };
}

/* ───── 4.75 이그나: 불 웅덩이 · 기름 웅덩이 (바닥에 납작하게: 병력을 가리지 않는다) ───── */
const FIRE = new THREE.Color(0xff7a2e), FIRE_HOT = new THREE.Color(0xffd24a), EMBER_DEEP = new THREE.Color(0xc23a10);
let crackleTex: THREE.Texture | null | undefined;
/** 가장자리로 갈수록 옅어지는 쇳물 갈라짐 무늬 */
export function crackle(): THREE.Texture | null {
  if (crackleTex !== undefined) return crackleTex;
  if (typeof document === 'undefined') return (crackleTex = null);
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  if (!g) return (crackleTex = null);
  // 얼룩진 불씨 덩어리
  for (let i = 0; i < 26; i++) {
    const a = i * 2.399, r = 8 + ((i * 37) % 44);
    const x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, rr = 8 + (i % 4) * 5;
    const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
  }
  // 갈라진 금
  g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1.6;
  for (let i = 0; i < 9; i++) {
    let x = 64, y = 64, a = i * 0.7 + (i % 3);
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { a += ((k * 13 + i * 7) % 5 - 2) * 0.25; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); }
    g.stroke();
  }
  const fade = g.createRadialGradient(64, 64, 10, 64, 64, 64);
  fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(0.75, 'rgba(0,0,0,0.8)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = fade; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return (crackleTex = t);
}

/** 불 웅덩이·불바다·쇳물: 바닥에 붙은 갈라진 불빛 + 낮게 튀는 불티 */
function firePoolShow(e: ActiveEffectState, ground: Ground): Show {
  const sh = S();
  const fx = e.effect as Extract<ActiveEffectState['effect'], { kind: 'zone' }>;
  const R = fx.radius * K;
  const X = e.pos.x * K, Z = e.pos.y * K;
  const root = new THREE.Group(); root.position.set(X, ground(X, Z) + 0.06, Z);
  const glow = new THREE.Mesh(sh.disc, glowMat(EMBER_DEEP, sh.soft)); glow.scale.setScalar(R * 1.1);
  const crack = new THREE.Mesh(sh.disc, glowMat(FIRE, crackle())); crack.scale.setScalar(R); crack.rotation.y = (e.id % 7) * 0.9;
  const hot = new THREE.Mesh(sh.disc, glowMat(FIRE_HOT, sh.soft)); hot.scale.setScalar(R * 0.45);
  root.add(glow, crack, hot);
  onTop(glow, crack, hot);
  const sparks: THREE.Mesh[] = [];
  const n = Math.min(10, 3 + Math.round(R));
  for (let i = 0; i < n; i++) { const b = new THREE.Mesh(sh.ball, glowMat(i % 2 ? FIRE_HOT : FIRE)); b.userData.k = i / n; root.add(b); sparks.push(b); }
  return {
    root, tail: 0.5,
    tick(live, after, t) {
      const el = live ? live.elapsed : fx.duration + after;
      const rise = easeOut(clamp01(el / 0.3));
      const fade = live ? clamp01((fx.duration - el) / 0.8) : clamp01(1 - after / 0.5) * 0.3;
      const fl = 0.8 + 0.2 * Math.sin(t * 11 + e.id) * Math.sin(t * 7.3);
      crack.scale.setScalar(R * (0.6 + 0.4 * rise));
      (glow.material as THREE.MeshBasicMaterial).opacity = 0.18 * fade * rise;
      (crack.material as THREE.MeshBasicMaterial).opacity = 0.38 * fade * fl;
      (hot.material as THREE.MeshBasicMaterial).opacity = 0.1 * fade * fl;
      for (const b of sparks) {
        const k = b.userData.k as number, ph = (t * 0.9 + k * 2.3) % 1, a = k * Math.PI * 2 + e.id;
        const rr = R * (0.2 + 0.7 * ((k * 5.7) % 1));
        b.position.set(Math.cos(a) * rr, ph * 1.6, Math.sin(a) * rr);
        b.scale.setScalar(0.1 + 0.08 * (1 - ph));
        (b.material as THREE.MeshBasicMaterial).opacity = (1 - ph) * 0.9 * fade;
      }
    },
  };
}

/** 기름 웅덩이: 검고 번들거리는 막 + 무지갯빛 테. 불이 붙으면 확 타오르며 사라진다 */
function oilShow(e: ActiveEffectState, ground: Ground): Show {
  const sh = S();
  const fx = e.effect as Extract<ActiveEffectState['effect'], { kind: 'zone' }>;
  const R = fx.radius * K;
  const X = e.pos.x * K, Z = e.pos.y * K;
  const root = new THREE.Group(); root.position.set(X, ground(X, Z) + 0.05, Z);
  const slick = puddle(ground, X, Z, R, 0x14100b, 0.95, 0.1, 0.4); // 5.111 번들거리는 기름
  const sheen = new THREE.Mesh(sh.thin, glowMat(new THREE.Color(0x8a6a3a))); sheen.scale.setScalar(R * 0.92);
  const sheen2 = new THREE.Mesh(sh.thin, glowMat(new THREE.Color(0x5a7a6a))); sheen2.scale.setScalar(R * 0.6);
  const blaze = new THREE.Mesh(sh.col, glowMat(FIRE, sh.fade)); blaze.scale.set(R, 0.01, R);
  const flash = new THREE.Mesh(sh.disc, glowMat(FIRE_HOT, sh.soft)); flash.scale.setScalar(R * 1.2);
  root.add(slick.mesh, sheen, sheen2, blaze, flash);
  slick.mesh.renderOrder = 1; onTop(sheen, sheen2);
  const fire = flameStrike(R, FIRE.clone(), lieOf(ground, X, Z)); fire.root.visible = false; root.add(fire.root); // 5.111 밝은 땅에서도 보이는 불길
  let lit = false, litAt = 0;
  return {
    root, tail: 1.5,
    tick(live, after, t) {
      if (live && live.ignited === undefined) {
        const el = live.elapsed;
        const k = easeOut(clamp01(el / 0.4)) * clamp01((fx.duration - el) / 0.6);
        slick.spread(R * (0.5 + 0.5 * easeOut(clamp01(el / 0.4)))); slick.tick(t, k);
        (sheen.material as THREE.MeshBasicMaterial).opacity = (0.25 + 0.15 * Math.sin(t * 2)) * k * 0.6;
        (sheen2.material as THREE.MeshBasicMaterial).opacity = (0.2 + 0.15 * Math.sin(t * 2.6 + 1)) * k;
        sheen.rotation.y = t * 0.2; sheen2.rotation.y = -t * 0.3;
        return;
      }
      if (live && !lit) { lit = true; litAt = t; }
      // 끝: 불이 붙어 터졌으면 불길이 솟고, 그냥 마르면 옅어진다
      const a = lit ? t - litAt : after;
      const f = clamp01(1 - a / 0.9);
      slick.tick(t, f * (lit ? 0.6 : 0.4));
      (sheen.material as THREE.MeshBasicMaterial).opacity = lit ? 0 : 0.2 * f;
      (sheen2.material as THREE.MeshBasicMaterial).opacity = lit ? 0 : 0.15 * f;
      if (!lit) return;
      fire.root.visible = true; fire.tick(null, a, t);
      const up = easeOut(clamp01(a / 0.25));
      blaze.scale.set(R * (1 + 0.15 * up), 0.01 + 7 * up, R * (1 + 0.15 * up));
      (blaze.material as THREE.MeshBasicMaterial).opacity = 0.8 * f;
      (flash.material as THREE.MeshBasicMaterial).opacity = 0.9 * clamp01(1 - a / 0.4);
    },
  };
}

/** 방벽: 반구 막 */
function barrierShow(e: ActiveEffectState, ground: Ground): Show {
  const sh = S();
  const fx = e.effect as Extract<ActiveEffectState['effect'], { kind: 'barrier' }>;
  const R = fx.radius * K;
  const X = e.pos.x * K, Z = e.pos.y * K;
  const col = new THREE.Color(0x7fe8ff);
  const root = new THREE.Group(); root.position.set(X, ground(X, Z), Z);
  const dome = new THREE.Mesh(sh.dome, glowMat(col, sh.hex)); root.add(dome);
  const skin = new THREE.Mesh(sh.dome, glowMat(col, null, THREE.BackSide)); root.add(skin);
  const base = new THREE.Mesh(sh.ring, glowMat(col, sh.halo)); base.scale.setScalar(R); base.position.y = 0.06; root.add(base);
  let lastHp = -1, hit = 0;
  return {
    root, tail: 0.4,
    tick(live, after, t) {
      const el = live ? live.elapsed : fx.duration + after;
      const up = easeOut(clamp01(el / 0.45));
      const hpK = live ? clamp01(live.hp / (fx.hp * live.scale || 1)) : 0;
      if (live) { if (lastHp >= 0 && live.hp < lastHp) hit = 1; lastHp = live.hp; }
      hit = Math.max(0, hit - 0.08);
      const fade = live ? 1 : clamp01(1 - after / 0.4);
      dome.scale.set(R, R * 0.7 * up, R); skin.scale.copy(dome.scale).multiplyScalar(0.99);
      const map = (dome.material as THREE.MeshBasicMaterial).map; if (map) map.offset.y = -t * 0.05;
      (dome.material as THREE.MeshBasicMaterial).opacity = (0.18 + 0.3 * hpK + 0.4 * hit) * fade;
      (skin.material as THREE.MeshBasicMaterial).opacity = (0.05 + 0.08 * hpK) * fade;
      (base.material as THREE.MeshBasicMaterial).opacity = (0.5 + 0.3 * hpK) * fade;
    },
  };
}

/** 범위 강화·치유: 퍼지는 고리 + 솟는 빛 고리 */
export function pulseShow(e: ActiveEffectState, ground: Ground, radius: number): Show {
  const sh = S();
  const R = radius * K;
  const X = e.pos.x * K, Z = e.pos.y * K;
  const col = colorOf(e);
  const root = new THREE.Group(); root.position.set(X, ground(X, Z) + 0.08, Z);
  const wave = new THREE.Mesh(sh.ring, glowMat(col, sh.halo)); root.add(wave);
  const rings = [0, 1, 2].map(() => { const r = new THREE.Mesh(sh.thin, glowMat(col)); root.add(r); return r; });
  const pillar = new THREE.Mesh(sh.col, glowMat(col, sh.fade)); root.add(pillar);
  let age = 0, last = -1;
  return {
    root, tail: 1.2,
    tick(live, after, t) {
      if (last < 0) last = t;
      age += Math.max(0, Math.min(0.1, t - last)); last = t;
      const k = clamp01(age / 1.1);
      wave.scale.setScalar(R * easeOut(k)); (wave.material as THREE.MeshBasicMaterial).opacity = 0.65 * (1 - k);
      rings.forEach((r, i) => {
        const q = clamp01((age - i * 0.15) / 1.0);
        r.scale.setScalar(R * (0.85 - 0.2 * q)); r.position.y = q * 6;
        (r.material as THREE.MeshBasicMaterial).opacity = q > 0 ? 0.32 * Math.sin(q * Math.PI) : 0; // 5.99 세 겹이 겹치면 굵은 띠가 된다
      });
      pillar.scale.set(R * 0.5, 6, R * 0.5); (pillar.material as THREE.MeshBasicMaterial).opacity = 0.22 * (1 - k);
      void live; void after;
    },
  };
}

/* ───── 헬리아 집광 렌즈 ─────
 * 5.29.1 다듬기: 렌즈를 병력보다 높이(궤도 거울처럼) 작게 띄우고, 빛 원뿔은 렌즈에서 땅의 원(반지름 R)으로 퍼진다.
 * 전에는 원뿔이 뒤집혀 넓은 쪽이 하늘에 떠 회색 원판처럼 보였고, 낮고 큰 금빛 고리가 병력을 덮었다. */
class LensVis {
  root = new THREE.Group();
  private lens = new THREE.Group();
  private glass: THREE.Mesh; private rim: THREE.Mesh; private rim2: THREE.Mesh; private petals: THREE.Mesh[] = [];
  private cone: THREE.Mesh; private pool: THREE.Mesh; private core: THREE.Mesh; private shaft: THREE.Mesh;
  private motes: THREE.Mesh[] = [];
  /** 0 → 1 로 자라며 나타나고, 사라질 때는 1 → 0 */
  grow = 0; dying = false;
  constructor(public x: number, public z: number, public R: number, ground: Ground) {
    const sh = S(); const gold = new THREE.Color(0xffd75e); const pale = new THREE.Color(0xfff2c0);
    this.root.position.set(x, ground(x, z), z);
    this.glass = new THREE.Mesh(sh.disc, glowMat(pale, sh.soft));
    this.rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 6, 48).rotateX(Math.PI / 2), glowMat(gold, null, THREE.FrontSide));
    this.rim2 = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.025, 6, 48).rotateX(Math.PI / 2), glowMat(gold, null, THREE.FrontSide));
    this.lens.add(this.glass, this.rim, this.rim2);
    // 렌즈 둘레의 거울 조각 셋 (궤도 거울)
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(sh.plane, glowMat(gold.clone().lerp(pale, 0.4), sh.soft));
      const a = (i * Math.PI * 2) / 3;
      m.position.set(Math.cos(a) * 1.75, 0, Math.sin(a) * 1.75); m.rotation.set(-Math.PI / 2, 0, -a); m.scale.set(0.9, 0.45, 1);
      this.petals.push(m); this.lens.add(m);
    }
    this.cone = new THREE.Mesh(sh.cone, glowMat(gold, sh.fade)); // 꼭짓점이 렌즈, 넓은 쪽이 땅
    this.pool = new THREE.Mesh(sh.disc, glowMat(gold, sh.soft)); this.pool.position.y = 0.06;
    this.core = new THREE.Mesh(sh.disc, glowMat(pale, sh.soft)); this.core.position.y = 0.08;
    this.shaft = new THREE.Mesh(sh.col, glowMat(pale, sh.fade));
    this.root.add(this.lens, this.cone, this.pool, this.core, this.shaft);
    // 렌즈에서 땅으로 천천히 떨어지는 빛 알갱이
    for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(sh.ball, glowMat(pale, null, THREE.FrontSide)); this.motes.push(m); this.root.add(m); }
  }
  tick(dt: number, t: number): boolean {
    this.grow = this.dying ? Math.max(0, this.grow - dt / 0.6) : Math.min(1, this.grow + dt / 1.4);
    const g = easeOut(this.grow), R = this.R;
    const H = Math.max(9, R * 0.6) + (1 - g) * 20;                 // 렌즈는 병력보다 한참 위에서 내려와 멈춘다
    const lr = Math.max(0.01, R * 0.2 * g);
    this.lens.position.y = H; this.lens.scale.setScalar(lr);
    this.lens.rotation.y = t * 0.35; this.rim2.rotation.z = Math.sin(t * 0.7) * 0.12;
    (this.glass.material as THREE.MeshBasicMaterial).opacity = 0.35 * g;
    (this.rim.material as THREE.MeshBasicMaterial).opacity = 0.9 * g;
    (this.rim2.material as THREE.MeshBasicMaterial).opacity = 0.45 * g;
    this.petals.forEach((m, i) => { (m.material as THREE.MeshBasicMaterial).opacity = (0.45 + 0.2 * Math.sin(t * 1.6 + i * 2.1)) * g; });
    // 빛 원뿔: 렌즈가 자리를 잡은 뒤 땅으로 퍼진다
    const c = clamp01((this.grow - 0.35) / 0.65);
    this.cone.position.y = H; this.cone.scale.set(Math.max(0.01, R * c), H, Math.max(0.01, R * c));
    (this.cone.material as THREE.MeshBasicMaterial).opacity = (0.08 + 0.02 * Math.sin(t * 2)) * c;
    this.pool.scale.setScalar(Math.max(0.01, R * 1.05 * c)); (this.pool.material as THREE.MeshBasicMaterial).opacity = (0.13 + 0.03 * Math.sin(t * 1.3)) * c;
    this.core.scale.setScalar(Math.max(0.01, R * 0.45 * c)); (this.core.material as THREE.MeshBasicMaterial).opacity = 0.1 * c;
    // 렌즈 위로 하늘에서 내려오는 가는 빛줄기
    this.shaft.position.y = H; this.shaft.scale.set(lr * 0.35, 40, lr * 0.35);
    (this.shaft.material as THREE.MeshBasicMaterial).opacity = 0.3 * g;
    this.motes.forEach((m, i) => {
      const ph = (t * 0.22 + i / this.motes.length) % 1;               // 0 = 렌즈, 1 = 땅
      const a = i * 2.39996 + t * 0.15, rr = R * 0.85 * ph * (0.35 + 0.65 * ((i * 0.618) % 1));
      m.position.set(Math.cos(a) * rr, H * (1 - ph) + 0.3, Math.sin(a) * rr);
      m.scale.setScalar(Math.max(0.01, R * 0.018));
      (m.material as THREE.MeshBasicMaterial).opacity = 0.8 * c * Math.sin(ph * Math.PI);
    });
    return !(this.dying && this.grow <= 0);
  }
}

/** 5.27 묶음 E: 공용 바닥 원 대신 전용 연출(ultfx/veilUlt·urshaUlt·magnaUlt)이 그리는 궁극기 */
const ULT_OWN_FLOOR_E = new Set(['ult_veil', 'ult_ursha', 'ult_magna']);

/* ───── 묶음 ───── */
/** 5.27 묶음 D: 공용 장판·폭발 연출 대신 ultfx 전용 연출이 그리는 궁극기 */
const ULT_OWN_D = new Set(['ult_helia', 'ult_borea', 'ult_velo']);

export class SkillVfx {
  readonly group = new THREE.Group();
  private shows = new Map<number, { show: Show; after: number; seen: boolean }>();
  private lenses = new Map<string, LensVis[]>();
  private lastT = -1;

  update(s: BattleState, ground: Ground, lensRadius: (who: 'player' | 'allyAI') => number | null): void {
    const t = s.time;
    const dt = this.lastT < 0 ? 0 : Math.max(0, Math.min(0.1, t - this.lastT));
    this.lastT = t;
    for (const v of this.shows.values()) v.seen = false;
    for (const c of s.casts ?? []) {
      if (this.shows.has(c.e.id)) continue;
      const show = this.make(c.e, ground);
      if (show) { drapeFlat(show.root); this.shows.set(c.e.id, { show, after: 0, seen: false }); this.group.add(show.root); }
    }
    for (const e of s.effects) {
      let v = this.shows.get(e.id);
      if (!v) {
        const show = this.make(e, ground);
        if (!show) continue;
        v = { show, after: 0, seen: true };
        drapeFlat(show.root); this.shows.set(e.id, v); this.group.add(show.root);
      }
      v.seen = !e.done;
    }
    for (const [id, v] of this.shows) {
      const live = v.seen ? s.effects.find((e) => e.id === id) ?? null : null;
      if (!live) v.after += dt;
      v.show.tick(live, v.after, t);
      if (!live && v.after > v.show.tail) {
        this.group.remove(v.show.root);
        for (const m of mats(v.show.root)) m.dispose();
        v.show.root.traverse((o) => { if (o.userData.ownGeo) (o as THREE.Mesh).geometry.dispose(); if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); });
        this.shows.delete(id);
      }
    }
    this.updateLens(s, ground, lensRadius, dt, t);
  }

  private make(e: ActiveEffectState, ground: Ground): Show | null {
    if (e.sourceSkillId === 'ky_posse' && e.effect.kind === 'mark') return null; // 5.112 카야: 수배 전단은 ultfx/kayaUlt 가 그린다
    // 5.27 묶음 E: 이 궁극기들은 ultfx 의 전용 연출이 바닥(범위 테두리 포함)까지 그린다
    if (e.ult && e.sourceSkillId && ULT_OWN_FLOOR_E.has(e.sourceSkillId)) return null;
    // 5.27 묶음 D: 이 궁극기들은 ultfx 전용 연출(heliaUlt·boreaUlt·veloUlt)이 장판·폭발과 바닥 테두리까지 그린다
    if (e.ult && (e.effect.kind === 'zone' || e.effect.kind === 'damageArea') && ULT_OWN_D.has(e.sourceSkillId ?? '')) return null;
    switch (e.effect.kind) {
      // 4.75.1 사령관 개념에 맞춘 계열 연출이 있으면 그것을, 없으면 공용 연출
      case 'damageArea': return (e.ult || e.plain ? null : lookStrike(e, ground, lookOf(e.sourceSkillId))) ?? strikeShow(e, ground, e.plain);
      case 'foldPath': return foldShow(e, ground);
      case 'cone': return coneShow(e, ground);
      case 'beam': return e.sourceSkillId === 'ksh_rend' ? rendShow(e, ground) : e.effect.wave ? (e.sourceSkillId?.startsWith('hlv_') ? spearShow(e, ground) : waveShow(e, ground)) : e.fromUid !== undefined && !e.sourceSkillId?.startsWith('brn_') ? chestBeamShow(e, ground) : lookBeam(e, ground, lookOf(e.sourceSkillId)) ?? beamShow(e, ground);
      case 'zone': return e.effect.spin ? spinShow(e, ground) : e.effect.ignite ? oilShow(e, ground) : e.sourceSkillId === 'lc_coal' || e.sourceSkillId === 'lc_deputyCoal' ? coalZone(e, ground) : SPORE_CLOUD.has(e.sourceSkillId ?? '') ? sporeCloudZone(e, ground) : e.effect.burn ? firePoolShow(e, ground)
        : (e.ult ? null : lookZone(e, ground, lookOf(e.sourceSkillId))) ?? zoneShow(e, ground);
      case 'barrier': return barrierShow(e, ground);
      case 'buff': return e.effect.radius ? lookPulse(e, ground, e.effect.radius, lookOf(e.sourceSkillId)) : null;
      case 'heal': return e.effect.radius ? lookPulse(e, ground, e.effect.radius, lookOf(e.sourceSkillId)) : null;
      // 5.99 방해·표식: 어디에 걸렸는지 한 번 퍼지는 고리로
      case 'freeze': case 'mark': case 'strip': case 'fear': case 'shove': case 'web': case 'ward': case 'daze': case 'equalize': case 'sendBack': case 'tremor': case 'evidence': case 'refuge': case 'forgeShare': case 'layerSwap': case 'ruSnare': case 'glare': {
        const r = 'radius' in e.effect ? e.effect.radius : undefined;
        return r && e.sourceSkillId && !e.ult ? lookPulse(e, ground, r, lookOf(e.sourceSkillId)) : null;
      }
      default: return null;
    }
  }

  private updateLens(s: BattleState, ground: Ground, lensRadius: (who: 'player' | 'allyAI') => number | null, dt: number, t: number): void {
    for (const who of mechanicOwners(s)) {
      const R = lensRadius(who);
      const list = this.lenses.get(who) ?? [];
      const L = R ? mstate(s, who).lens : null;
      const cur = list.find((v) => !v.dying);
      if (L && R) {
        const x = L.x * K, z = L.y * K;
        if (cur) cur.R = R * K; // 헬리아 「한낮 진지」 교리: 머물수록 넓어진다
        if (cur && mstate(s, who).lensFollow) { cur.x = x; cur.z = z; cur.root.position.set(x, ground(x, z), z); } // 「행군하는 빛」: 무리를 따라 미끄러진다
        else if (!cur || Math.hypot(cur.x - x, cur.z - z) > 0.5) {
          if (cur) cur.dying = true;                  // 옛 자리는 접히듯 사라진다
          const v = new LensVis(x, z, R * K, ground);
          list.push(v); this.group.add(v.root);
        }
      } else if (cur) cur.dying = true;
      for (let i = list.length - 1; i >= 0; i--) {
        if (!list[i].tick(dt, t)) { this.group.remove(list[i].root); for (const m of mats(list[i].root)) m.dispose(); list.splice(i, 1); }
      }
      this.lenses.set(who, list);
    }
  }
}

/* ───── 4.70.1 유성락: 떨어질 자리 표시 · 낙하 꼬리 · 착지 충격파와 얼음 가시 ───── */
const ICE = new THREE.Color(0x9fdcff);
const ICE_WHITE = new THREE.Color(0xeaf7ff);
/** 울퉁불퉁한 눈밭에 바닥 고리가 묻히지 않게: 깊이 검사 없이 위에 그린다 */
function onTop(...ms: THREE.Mesh[]): void { for (const m of ms) { (m.material as THREE.Material).depthTest = false; m.renderOrder = 5; } }
type DiveRun = Extract<NonNullable<BattleState['ultRuns']>[number], { kind: 'meteorDive' }>;

/** 하늘에 떠 있는 동안: 바닥 표적(어두운 테 + 얼음빛 고리 + 안으로 모이는 고리) */
class DiveMark {
  readonly root = new THREE.Group();
  private dark: THREE.Mesh; private edge: THREE.Mesh; private fill: THREE.Mesh; private sweep: THREE.Mesh; private beam: THREE.Mesh;
  constructor(readonly x: number, readonly z: number, readonly R: number, ground: Ground) {
    const sh = S();
    this.root.position.set(x, ground(x, z) + 0.06, z);
    // 눈밭에서도 보이게 고리 바깥에 어두운 테를 깐다 (덧칠이 아니라 보통 섞기)
    this.dark = new THREE.Mesh(sh.ring, new THREE.MeshBasicMaterial({ color: 0x0a1626, map: sh.halo, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false }));
    this.dark.scale.setScalar(R * 1.06);
    this.edge = new THREE.Mesh(sh.ring, glowMat(ICE, sh.halo)); this.edge.scale.setScalar(R);
    this.fill = new THREE.Mesh(sh.disc, glowMat(ICE, sh.soft)); this.fill.scale.setScalar(R);
    this.sweep = new THREE.Mesh(sh.thin, glowMat(ICE_WHITE));
    this.beam = new THREE.Mesh(sh.col, glowMat(ICE, sh.fade));
    this.root.add(this.dark, this.fill, this.edge, this.sweep, this.beam);
    onTop(this.dark, this.fill, this.edge, this.sweep);
  }
  /** k: 0(뛰어오름) → 1(착지) */
  tick(k: number, t: number): void {
    const pulse = 0.85 + 0.15 * Math.sin(t * 14);
    (this.dark.material as THREE.MeshBasicMaterial).opacity = 0.6 * Math.min(1, k * 4);
    (this.edge.material as THREE.MeshBasicMaterial).opacity = (0.55 + 0.45 * k) * pulse;
    (this.fill.material as THREE.MeshBasicMaterial).opacity = 0.12 + 0.3 * k;
    this.sweep.scale.setScalar(this.R * Math.max(0.05, 1 - ((t * 1.6) % 1)));   // 바깥에서 가운데로 거듭 모인다
    (this.sweep.material as THREE.MeshBasicMaterial).opacity = 0.9;
    const w = this.R * (0.32 - 0.26 * k);                                       // 하늘빛 기둥이 착지 직전까지 가늘어진다
    this.beam.scale.set(w, 26, w);
    (this.beam.material as THREE.MeshBasicMaterial).opacity = 0.1 + 0.25 * k;
  }
}

/** 착지: 퍼지는 충격파 · 솟는 섬광 · 둘레에 솟았다 가라앉는 얼음 가시 (1.6초) */
class DiveImpact {
  readonly root = new THREE.Group();
  age = 0;
  private shock: THREE.Mesh; private shock2: THREE.Mesh; private flash: THREE.Mesh; private frost: THREE.Mesh;
  private spikes: Array<{ m: THREE.Mesh; h: number; delay: number }> = [];
  private iceMat: THREE.MeshStandardMaterial;
  constructor(x: number, z: number, readonly R: number, ground: Ground) {
    const sh = S();
    this.root.position.set(x, ground(x, z) + 0.05, z);
    this.shock = new THREE.Mesh(sh.ring, glowMat(ICE_WHITE, sh.halo));
    this.shock2 = new THREE.Mesh(sh.ring, glowMat(ICE, sh.halo));
    this.flash = new THREE.Mesh(sh.col, glowMat(ICE_WHITE, sh.fade));
    this.frost = new THREE.Mesh(sh.disc, new THREE.MeshBasicMaterial({ color: 0xdff2ff, map: sh.soft, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false }));
    this.frost.scale.setScalar(R * 1.05);
    this.root.add(this.frost, this.shock, this.shock2, this.flash);
    onTop(this.frost, this.shock, this.shock2);
    this.iceMat = new THREE.MeshStandardMaterial({ color: 0xcfeeff, emissive: 0x2f7fc4, emissiveIntensity: 0.9, roughness: 0.25, metalness: 0.05, transparent: true, opacity: 0.95, flatShading: true });
    const cone = new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0);
    const n = 22;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.sin(i * 12.9898) * 0.25;
      const ring = i % 3 === 0 ? 0.45 : 0.75 + 0.25 * Math.abs(Math.sin(i * 78.233));
      const px = Math.cos(a) * R * ring, pz = Math.sin(a) * R * ring;
      const m = new THREE.Mesh(cone, this.iceMat);
      const h = 2.6 + 2.6 * Math.abs(Math.sin(i * 3.7));
      m.position.set(px, ground(x + px, z + pz) - (this.root.position.y - 0.05), pz);
      m.rotation.set(Math.sin(i) * 0.35, a, Math.cos(i * 1.7) * 0.35);
      m.scale.set(0.001, 0.001, 0.001);
      this.root.add(m);
      this.spikes.push({ m, h, delay: ring * 0.12 });
    }
  }
  tick(dt: number): boolean {
    this.age += dt;
    const a = this.age, R = this.R;
    const s1 = easeOut(clamp01(a / 0.55)), s2 = easeOut(clamp01((a - 0.1) / 0.8));
    this.shock.scale.setScalar(R * (0.25 + 1.35 * s1));
    (this.shock.material as THREE.MeshBasicMaterial).opacity = 1.2 * (1 - s1);
    this.shock2.scale.setScalar(R * (0.2 + 1.0 * s2));
    (this.shock2.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - s2) * (a > 0.1 ? 1 : 0);
    const f = clamp01(1 - a / 0.35);
    this.flash.scale.set(R * (0.25 + 0.25 * (1 - f)), 18, R * (0.25 + 0.25 * (1 - f)));
    (this.flash.material as THREE.MeshBasicMaterial).opacity = 1.3 * f;
    (this.frost.material as THREE.MeshBasicMaterial).opacity = 0.55 * clamp01(a / 0.15) * clamp01((1.6 - a) / 0.5);
    for (const sp of this.spikes) {
      const t = a - sp.delay;
      const up = easeOut(clamp01(t / 0.14)), down = clamp01((a - 1.15) / 0.45);
      const k = up * (1 - down);
      sp.m.scale.set(0.62 * Math.max(0.001, k) + 0.001, sp.h * Math.max(0.001, k), 0.62 * Math.max(0.001, k) + 0.001);
    }
    this.iceMat.opacity = 0.95 * (1 - clamp01((a - 1.25) / 0.35));
    return a < 1.6;
  }
  dispose(): void { this.iceMat.dispose(); for (const sp of this.spikes) { sp.m.geometry.dispose(); break; } }
}

/** 낙하 꼬리: 하늘 위로 길게 남는 빛줄기 (오를 때는 아래로) */
class DiveTrail {
  readonly root = new THREE.Group();
  private col: THREE.Mesh; private core: THREE.Mesh;
  constructor() {
    const sh = S();
    this.col = new THREE.Mesh(sh.col, glowMat(ICE, sh.fade));
    this.core = new THREE.Mesh(sh.col, glowMat(ICE_WHITE, sh.fade));
    this.root.add(this.col, this.core);
  }
  set(x: number, y: number, z: number, down: boolean, strength: number): void {
    this.root.position.set(x, y + (down ? 0.6 : 0.2), z);
    this.root.rotation.set(down ? 0 : Math.PI, 0, 0);
    this.col.scale.set(0.55, 9, 0.55); this.core.scale.set(0.2, 7, 0.2);
    (this.col.material as THREE.MeshBasicMaterial).opacity = 0.7 * strength;
    (this.core.material as THREE.MeshBasicMaterial).opacity = 0.95 * strength;
  }
}

export class DiveVfx {
  readonly group = new THREE.Group();
  private marks = new Map<string, { mark: DiveMark; run: DiveRun; trail: DiveTrail }>();
  private impacts: DiveImpact[] = [];
  private lastT = -1;
  update(s: BattleState, ground: Ground, diveOf: (uid: number) => { x: number; y: number; lift: number; k: number } | null): void {
    const t = s.time, dt = this.lastT < 0 ? 0 : Math.max(0, Math.min(0.1, t - this.lastT));
    this.lastT = t;
    const seen = new Set<string>();
    for (const r of s.ultRuns ?? []) {
      if (r.kind !== 'meteorDive') continue;
      const key = `${r.uid}:${r.land}`;
      seen.add(key);
      let v = this.marks.get(key);
      if (!v) {
        v = { mark: new DiveMark(r.to.x * K, r.to.y * K, r.radius * K, ground), run: r, trail: new DiveTrail() };
        this.marks.set(key, v); this.group.add(v.mark.root, v.trail.root);
      }
      const d = diveOf(r.uid);
      const k = d ? d.k : 1;
      v.mark.tick(clamp01(k), t);
      if (d && d.lift > 0.3) {
        const X = d.x * K, Z = d.y * K;
        v.trail.set(X, ground(X, Z) + d.lift, Z, k >= DIVE_FALL_START, k < DIVE_RISE_END ? 0.8 : k < DIVE_FALL_START ? 0.25 : 1);
        v.trail.root.visible = true;
      } else v.trail.root.visible = false;
    }
    for (const [key, v] of this.marks) {
      if (seen.has(key)) continue;
      this.group.remove(v.mark.root, v.trail.root);
      for (const m of [...mats(v.mark.root), ...mats(v.trail.root)]) m.dispose();
      this.marks.delete(key);
      if (t >= v.run.land - 0.1) {           // 착지로 끝났다 (영웅이 쓰러져 끊긴 것은 빼고)
        const imp = new DiveImpact(v.run.to.x * K, v.run.to.y * K, v.run.radius * K, ground);
        this.impacts.push(imp); this.group.add(imp.root);
      }
    }
    for (let i = this.impacts.length - 1; i >= 0; i--) {
      const imp = this.impacts[i];
      if (!imp.tick(dt)) {
        this.group.remove(imp.root);
        for (const m of mats(imp.root)) m.dispose();
        imp.dispose();
        this.impacts.splice(i, 1);
      }
    }
  }
}

/* ───── 4.74 마렌: 격류 소용돌이 (깔때기 물벽이 돌며 끝에 물기둥) · 물보라 샘 물줄기 ───── */
const WATER = new THREE.Color(0x38c8ff);
const FOAM = new THREE.Color(0xe6fbff);
const DEEP = new THREE.Color(0x0b3550);
type WhirlRun = Extract<NonNullable<BattleState['ultRuns']>[number], { kind: 'maelstrom' }>;

let swirlTex: THREE.Texture | null | undefined;
/** 비스듬한 물결 줄무늬 (깔때기 벽에 감아 돌린다) */
function swirl(): THREE.Texture | null {
  if (swirlTex !== undefined) return swirlTex;
  if (typeof document === 'undefined') return (swirlTex = null);
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  if (!g) return (swirlTex = null);
  g.clearRect(0, 0, 128, 64);
  for (let i = 0; i < 9; i++) {
    const x0 = (i / 9) * 128;
    g.strokeStyle = `rgba(255,255,255,${0.35 + 0.5 * ((i * 7) % 3) / 2})`;
    g.lineWidth = 2 + (i % 3) * 2;
    g.beginPath(); g.moveTo(x0, 64); g.bezierCurveTo(x0 + 14, 40, x0 + 30, 22, x0 + 46, 0); g.stroke();
  }
  const fade = g.createLinearGradient(0, 64, 0, 0);
  fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(0.15, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = fade; g.fillRect(0, 0, 128, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1);
  return (swirlTex = t);
}

/** 소용돌이: 위가 넓고 아래가 좁은 깔때기 물벽 두 겹이 반대로 돌고, 바닥에 짙은 물빛 원 */
class Whirl {
  readonly root = new THREE.Group();
  private outer: THREE.Mesh; private inner: THREE.Mesh; private pool: THREE.Mesh; private rim: THREE.Mesh;
  private drops: THREE.Mesh[] = [];
  constructor(readonly run: WhirlRun, ground: Ground) {
    const sh = S();
    const x = run.pos.x * K, z = run.pos.y * K, R = run.radius * K;
    this.root.position.set(x, ground(x, z) + 0.05, z);
    const funnel = new THREE.CylinderGeometry(1, 0.18, 1, 40, 1, true).translate(0, 0.5, 0);
    const tex = swirl();
    this.outer = new THREE.Mesh(funnel, glowMat(WATER, tex)); this.outer.scale.set(R, R * 0.32, R);
    const tex2 = tex?.clone(); if (tex2) { tex2.needsUpdate = true; tex2.repeat.set(4, 1); }
    this.inner = new THREE.Mesh(funnel, glowMat(FOAM, tex2)); this.inner.scale.set(R * 0.6, R * 0.42, R * 0.6);
    this.pool = new THREE.Mesh(sh.disc, new THREE.MeshBasicMaterial({ color: DEEP, map: sh.soft, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false }));
    this.pool.scale.setScalar(R);
    this.rim = new THREE.Mesh(sh.ring, glowMat(WATER, sh.halo)); this.rim.scale.setScalar(R);
    this.root.add(this.pool, this.rim, this.outer, this.inner);
    onTop(this.pool, this.rim);
    for (let i = 0; i < 16; i++) {
      const d = new THREE.Mesh(sh.ball, glowMat(FOAM));
      d.scale.setScalar(0.18 + (i % 3) * 0.08);
      this.root.add(d); this.drops.push(d);
    }
  }
  tick(t: number): void {
    const r = this.run, R = r.radius * K;
    const age = t - r.start, left = r.until - t;
    const k = clamp01(age / 0.6) * clamp01(left / 0.25 + 0.15);
    const spin = age * (2.2 + Math.min(3, age * 0.6));
    this.outer.rotation.y = -spin;
    this.inner.rotation.y = -spin * 1.7;
    (this.outer.material as THREE.MeshBasicMaterial).opacity = 0.75 * k;
    (this.inner.material as THREE.MeshBasicMaterial).opacity = 0.6 * k;
    // 끝으로 갈수록 깔때기가 높아진다 (물기둥이 차오르는 느낌)
    const grow = 1 + 0.5 * clamp01(age / (r.until - r.start));
    this.outer.scale.set(R, R * 0.32 * grow, R);
    this.inner.scale.set(R * 0.6, R * 0.42 * grow, R * 0.6);
    (this.pool.material as THREE.MeshBasicMaterial).opacity = 0.55 * k;
    (this.rim.material as THREE.MeshBasicMaterial).opacity = (0.5 + 0.3 * Math.sin(t * 6)) * k;
    this.drops.forEach((d, i) => {
      const f = ((age * 0.45 + i / this.drops.length) % 1);         // 바깥(0) → 가운데(1)로 감겨 든다
      const a = i * 2.399 + spin * (1 + f);
      const rr = R * (0.95 - 0.85 * f);
      d.position.set(Math.cos(a) * rr, 0.3 + R * 0.3 * (1 - f) * grow, Math.sin(a) * rr);
      (d.material as THREE.MeshBasicMaterial).opacity = 0.9 * k * (1 - f * 0.6);
    });
  }
}

/** 끝: 가운데서 솟는 물기둥 + 퍼지는 물결 (1.4초) */
class Geyser {
  readonly root = new THREE.Group();
  age = 0;
  private col: THREE.Mesh; private core: THREE.Mesh; private wave: THREE.Mesh; private wave2: THREE.Mesh;
  private spray: Array<{ m: THREE.Mesh; vx: number; vy: number; vz: number }> = [];
  constructor(x: number, z: number, readonly R: number, ground: Ground) {
    const sh = S();
    this.root.position.set(x, ground(x, z) + 0.05, z);
    this.col = new THREE.Mesh(sh.col, glowMat(WATER, sh.fade));
    this.core = new THREE.Mesh(sh.col, glowMat(FOAM, sh.fade));
    this.wave = new THREE.Mesh(sh.ring, glowMat(FOAM, sh.halo));
    this.wave2 = new THREE.Mesh(sh.ring, glowMat(WATER, sh.halo));
    this.root.add(this.wave, this.wave2, this.col, this.core);
    onTop(this.wave, this.wave2);
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(sh.ball, glowMat(i % 3 ? WATER : FOAM));
      m.scale.setScalar(0.22 + (i % 4) * 0.08);
      const a = i * 2.399, sp = 3 + (i % 5) * 1.6;
      this.spray.push({ m, vx: Math.cos(a) * sp, vy: 9 + (i % 7) * 2.2, vz: Math.sin(a) * sp });
      this.root.add(m);
    }
  }
  tick(dt: number): boolean {
    this.age += dt;
    const a = this.age, R = this.R;
    const up = easeOut(clamp01(a / 0.3)), fall = clamp01((a - 0.5) / 0.8);
    const h = 16 * up * (1 - fall * 0.85);
    this.col.scale.set(R * 0.42, Math.max(0.01, h), R * 0.42);
    this.core.scale.set(R * 0.2, Math.max(0.01, h * 1.15), R * 0.2);
    (this.col.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - fall);
    (this.core.material as THREE.MeshBasicMaterial).opacity = 1.1 * (1 - fall);
    const w1 = easeOut(clamp01(a / 0.7)), w2 = easeOut(clamp01((a - 0.15) / 0.9));
    this.wave.scale.setScalar(R * (0.3 + 1.3 * w1));
    (this.wave.material as THREE.MeshBasicMaterial).opacity = 1.1 * (1 - w1);
    this.wave2.scale.setScalar(R * (0.2 + 1.1 * w2));
    (this.wave2.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - w2) * (a > 0.15 ? 1 : 0);
    for (const p of this.spray) {
      const tt = Math.max(0, a - 0.05);
      p.m.position.set(p.vx * tt, Math.max(0, p.vy * tt - 9.8 * tt * tt), p.vz * tt);
      (p.m.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - clamp01((a - 0.8) / 0.6));
    }
    return a < 1.4;
  }
}

/** 물보라 샘 가운데의 작은 물줄기 (물보라가 터질 때 높이 솟는다) */
class Fountain {
  readonly root = new THREE.Group();
  private col: THREE.Mesh; private ring: THREE.Mesh;
  constructor(readonly x: number, readonly z: number, readonly R: number, ground: Ground) {
    const sh = S();
    this.root.position.set(x, ground(x, z) + 0.05, z);
    this.col = new THREE.Mesh(sh.col, glowMat(FOAM, sh.fade));
    this.ring = new THREE.Mesh(sh.ring, glowMat(WATER, sh.halo));
    this.root.add(this.col, this.ring);
    onTop(this.ring);
  }
  tick(t: number, toPulse: number, every: number, alpha: number): void {
    const since = every - toPulse;                       // 지난 물보라부터 흐른 시간
    const burst = since < 0.6 ? 1 - since / 0.6 : 0;
    this.col.scale.set(0.5 + 0.9 * burst, 2.2 + 7 * burst + 0.4 * Math.sin(t * 9), 0.5 + 0.9 * burst);
    (this.col.material as THREE.MeshBasicMaterial).opacity = (0.45 + 0.5 * burst) * alpha;
    const w = clamp01(since / 0.8);
    this.ring.scale.setScalar(this.R * (0.15 + 0.9 * w));
    (this.ring.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - w) * alpha;
  }
}

export class WaterVfx {
  readonly group = new THREE.Group();
  private whirls = new Map<string, Whirl>();
  private geysers: Geyser[] = [];
  private fountains = new Map<string, Fountain>();
  private lastT = -1;
  busy(): boolean { return this.group.children.length > 0; }
  update(s: BattleState, ground: Ground): void {
    const t = s.time, dt = this.lastT < 0 ? 0 : Math.max(0, Math.min(0.1, t - this.lastT));
    this.lastT = t;
    const seen = new Set<string>();
    for (const r of s.ultRuns ?? []) {
      if (r.kind !== 'maelstrom') continue;
      const key = `${r.who}:${r.start}`;
      seen.add(key);
      let w = this.whirls.get(key);
      if (!w) { w = new Whirl(r, ground); this.whirls.set(key, w); this.group.add(w.root); }
      w.tick(t);
    }
    for (const [key, w] of this.whirls) {
      if (seen.has(key)) continue;
      this.group.remove(w.root);
      for (const m of mats(w.root)) m.dispose();
      this.whirls.delete(key);
      const g = new Geyser(w.run.pos.x * K, w.run.pos.y * K, w.run.burstRadius * K, ground);
      this.geysers.push(g); this.group.add(g.root);
    }
    for (let i = this.geysers.length - 1; i >= 0; i--) {
      const g = this.geysers[i];
      if (g.tick(dt)) continue;
      this.group.remove(g.root);
      for (const m of mats(g.root)) m.dispose();
      this.geysers.splice(i, 1);
    }
    // 물보라 샘
    const live = new Set<string>();
    for (const who of mechanicOwners(s)) {
      const m = mechanicOf(s, who);
      const e = mstate(s, who).spring;
      if (m?.type !== 'tideSpring' || !e || e.until <= t) continue;
      const key = `${who}:${e.x}:${e.y}`;
      live.add(key);
      let f = this.fountains.get(key);
      if (!f) { f = new Fountain(e.x * K, e.y * K, m.radius * K, ground); this.fountains.set(key, f); this.group.add(f.root); }
      f.tick(t, Math.max(0, e.next - t), m.pulseEvery, clamp01((e.until - t) / 0.4));
    }
    for (const [key, f] of this.fountains) {
      if (live.has(key)) continue;
      this.group.remove(f.root);
      for (const m of mats(f.root)) m.dispose();
      this.fountains.delete(key);
    }
  }
}

/* ───── 4.75 이그나: 불기둥(걸어가는 불 회오리) · 이동 용광로 · 용광로 폭발 ───── */
type StormRun = Extract<NonNullable<BattleState['ultRuns']>[number], { kind: 'firestorm' }>;

/** 아래가 좁고 위로 넓어지는 불 회오리. 지나간 자리는 불바다(바닥 효과)가 맡는다 */
class FireTwister {
  readonly root = new THREE.Group();
  private outer: THREE.Mesh; private inner: THREE.Mesh; private core: THREE.Mesh; private base: THREE.Mesh; private scorch: THREE.Mesh;
  private embers: THREE.Mesh[] = [];
  constructor(public run: StormRun) {
    const sh = S();
    const R = run.radius * K;
    const funnel = new THREE.CylinderGeometry(1, 0.22, 1, 36, 1, true).translate(0, 0.5, 0);
    const tex = swirl();
    this.outer = new THREE.Mesh(funnel, glowMat(FIRE, tex)); this.outer.scale.set(R * 0.9, R * 1.6, R * 0.9);
    const tex2 = tex?.clone(); if (tex2) { tex2.needsUpdate = true; tex2.repeat.set(3, 1); }
    this.inner = new THREE.Mesh(funnel, glowMat(FIRE_HOT, tex2)); this.inner.scale.set(R * 0.5, R * 1.9, R * 0.5);
    this.core = new THREE.Mesh(sh.col, glowMat(FIRE_HOT, sh.fade)); this.core.scale.set(R * 0.16, R * 2.1, R * 0.16);
    this.base = new THREE.Mesh(sh.disc, glowMat(FIRE, sh.soft)); this.base.scale.setScalar(R);
    this.scorch = new THREE.Mesh(sh.ring, glowMat(EMBER_DEEP, sh.halo)); this.scorch.scale.setScalar(R);
    this.root.add(this.base, this.scorch, this.core, this.outer, this.inner);
    onTop(this.base, this.scorch);
    for (let i = 0; i < 22; i++) {
      const d = new THREE.Mesh(sh.ball, glowMat(i % 3 ? FIRE : FIRE_HOT));
      d.scale.setScalar(0.16 + (i % 3) * 0.08);
      this.root.add(d); this.embers.push(d);
    }
  }
  tick(t: number, ground: Ground): void {
    const r = this.run, R = r.radius * K;
    const dur = Math.max(0.01, r.until - r.start), age = t - r.start;
    const p = clamp01(age / dur);
    void p;
    const x = r.pos.x * K, z = r.pos.y * K;
    this.root.position.set(x, ground(x, z) + 0.05, z);
    const k = clamp01(age / 0.5) * clamp01((r.until - t) / 0.35 + 0.1);
    const spin = age * 5;
    this.outer.rotation.y = -spin; this.inner.rotation.y = -spin * 1.6;
    // 위가 흔들리며 휘청이는 회오리
    const sway = Math.sin(t * 2.3) * 0.12;
    this.outer.rotation.z = sway; this.inner.rotation.z = sway * 1.3; this.core.rotation.z = sway;
    const rise = easeOut(clamp01(age / 0.6));
    this.outer.scale.set(R * 0.9, R * 1.6 * rise, R * 0.9);
    this.inner.scale.set(R * 0.5, R * 1.9 * rise, R * 0.5);
    this.core.scale.set(R * 0.16, R * 2.1 * rise, R * 0.16);
    const fl = 0.85 + 0.15 * Math.sin(t * 13);
    (this.outer.material as THREE.MeshBasicMaterial).opacity = 0.4 * k * fl;
    (this.inner.material as THREE.MeshBasicMaterial).opacity = 0.32 * k;
    (this.core.material as THREE.MeshBasicMaterial).opacity = 0.22 * k * fl;
    (this.base.material as THREE.MeshBasicMaterial).opacity = 0.22 * k;
    (this.scorch.material as THREE.MeshBasicMaterial).opacity = (0.4 + 0.2 * Math.sin(t * 7)) * k;
    this.embers.forEach((d, i) => {
      const f = ((age * 0.7 + i / this.embers.length) % 1);           // 바닥(0) → 꼭대기(1)로 감겨 오른다
      const a = i * 2.399 + spin * 1.3;
      const rr = R * (0.3 + 0.75 * f);
      d.position.set(Math.cos(a) * rr, R * 1.8 * f * rise, Math.sin(a) * rr);
      (d.material as THREE.MeshBasicMaterial).opacity = 0.95 * k * (1 - f * 0.7);
    });
  }
}

/** 이동 용광로: 쇠 화덕(몸통·굴뚝·벌건 아궁이) + 바닥 열기 원. 끝이 가까우면 벌겋게 달아오른다 */
class Furnace {
  readonly root = new THREE.Group();
  private heat: THREE.Mesh; private rim: THREE.Mesh; private mouthMat: THREE.MeshStandardMaterial; private haze: THREE.Mesh; private pulse: THREE.Mesh;
  private smoke: THREE.Mesh[] = [];
  constructor(x: number, z: number, readonly R: number, ground: Ground) {
    const sh = S();
    this.root.position.set(x, ground(x, z), z);
    const iron = new THREE.MeshStandardMaterial({ color: 0x4a3c34, roughness: 0.75, metalness: 0.55, flatShading: true });
    const rust = new THREE.MeshStandardMaterial({ color: 0x7a4a2a, roughness: 0.85, metalness: 0.35, flatShading: true });
    this.mouthMat = new THREE.MeshStandardMaterial({ color: 0xff7a2e, emissive: 0xff7a2e, emissiveIntensity: 2.4, roughness: 0.5 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 2.6, 8), iron); body.position.y = 1.3;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, 0.35, 8), rust); band.position.y = 0.5;
    const band2 = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.62, 0.3, 8), rust); band2.position.y = 2.2;
    const dome = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1.1, 8), iron); dome.position.y = 3.15;
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 2.2, 6), rust); stack.position.set(0.5, 4.3, 0.2);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.36, 0.25, 6), iron); cap.position.set(0.5, 5.45, 0.2);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 0.3), this.mouthMat); mouth.position.set(0, 1.2, 1.62);
    const top = new THREE.Mesh(new THREE.CircleGeometry(0.42, 6).rotateX(-Math.PI / 2), this.mouthMat); top.position.set(0.5, 5.58, 0.2);
    for (const m of [body, band, band2, dome, stack, cap]) { m.castShadow = true; m.receiveShadow = true; }
    // 아궁이 쇠창살
    const grill = new THREE.Group();
    for (let i = -1; i <= 1; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 0.08), iron); b.position.set(i * 0.32, 1.2, 1.78); grill.add(b); }
    this.heat = new THREE.Mesh(sh.disc, glowMat(EMBER_DEEP, sh.soft)); this.heat.scale.setScalar(R); this.heat.position.y = 0.06;
    this.rim = new THREE.Mesh(sh.thin, glowMat(FIRE)); this.rim.scale.setScalar(R); this.rim.position.y = 0.07;
    this.pulse = new THREE.Mesh(sh.ring, glowMat(FIRE_HOT, sh.halo)); this.pulse.position.y = 0.08;
    this.haze = new THREE.Mesh(sh.col, glowMat(FIRE, sh.fade)); this.haze.scale.set(2.3, 3.5, 2.3);
    onTop(this.heat, this.rim, this.pulse);
    this.root.add(this.heat, this.rim, this.pulse, body, band, band2, dome, stack, cap, mouth, top, grill, this.haze);
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(sh.ball, new THREE.MeshBasicMaterial({ color: 0x3a302a, transparent: true, opacity: 0, depthWrite: false, fog: false }));
      p.userData.k = i / 6; this.root.add(p); this.smoke.push(p);
    }
  }
  /** left: 남은 초, toHeat: 다음 열기까지 초, k: 나타나기 */
  tick(t: number, left: number, toHeat: number, k: number): void {
    const R = this.R;
    const hot = left < 3 ? 1 - left / 3 : 0;                             // 터지기 직전 달아오름
    const throb = 0.5 + 0.5 * Math.sin(t * (hot > 0 ? 18 : 5));
    this.mouthMat.emissiveIntensity = 2 + throb * 1.2 + hot * 3;
    (this.heat.material as THREE.MeshBasicMaterial).opacity = (0.3 + 0.2 * hot) * k;
    (this.rim.material as THREE.MeshBasicMaterial).opacity = (0.55 + 0.35 * (hot > 0 ? throb : 0)) * k;
    (this.haze.material as THREE.MeshBasicMaterial).opacity = (0.18 + 0.25 * hot) * k;
    // 열기가 한 번 퍼질 때마다 고리가 바깥으로 번진다
    const ph = clamp01(1 - toHeat);
    this.pulse.scale.setScalar(R * (0.2 + 0.8 * ph));
    (this.pulse.material as THREE.MeshBasicMaterial).opacity = 0.35 * (1 - ph) * k;
    const sc = 1 + hot * 0.08 * throb;
    this.root.scale.set(sc, 1, sc);
    for (const p of this.smoke) {
      const f = (t * 0.35 + (p.userData.k as number)) % 1;
      p.position.set(0.5 + Math.sin(f * 5 + t) * 0.4 * f, 5.6 + f * 5, 0.2);
      p.scale.setScalar(0.4 + f * 1.4);
      (p.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - f) * k;
    }
  }
}

/** 용광로가 터질 때: 벌건 섬광 + 퍼지는 불고리 + 사방으로 튀는 쇳물 (1.2초) */
class FireBurst {
  readonly root = new THREE.Group();
  age = 0;
  private flash: THREE.Mesh; private wave: THREE.Mesh; private col: THREE.Mesh;
  private drops: Array<{ m: THREE.Mesh; vx: number; vy: number; vz: number }> = [];
  constructor(x: number, z: number, readonly R: number, private ground: Ground) {
    const sh = S();
    this.root.position.set(x, ground(x, z) + 0.05, z);
    this.flash = new THREE.Mesh(sh.disc, glowMat(FIRE_HOT, sh.soft));
    this.wave = new THREE.Mesh(sh.ring, glowMat(FIRE, sh.halo));
    this.col = new THREE.Mesh(sh.col, glowMat(FIRE, sh.fade));
    onTop(this.flash, this.wave);
    this.root.add(this.flash, this.wave, this.col);
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(sh.ball, glowMat(i % 3 ? FIRE : FIRE_HOT));
      m.scale.setScalar(0.2 + (i % 4) * 0.07);
      const a = i * 2.399, sp = R * (0.7 + (i % 5) * 0.12);
      this.drops.push({ m, vx: Math.cos(a) * sp, vy: 7 + (i % 6) * 1.6, vz: Math.sin(a) * sp });
      this.root.add(m);
    }
  }
  tick(dt: number): boolean {
    this.age += dt;
    const a = this.age, R = this.R;
    if (a > 1.2) return false;
    this.flash.scale.setScalar(R * (0.6 + 0.8 * easeOut(clamp01(a / 0.3))));
    (this.flash.material as THREE.MeshBasicMaterial).opacity = 0.9 * clamp01(1 - a / 0.5);
    this.wave.scale.setScalar(R * easeOut(clamp01(a / 0.5)));
    (this.wave.material as THREE.MeshBasicMaterial).opacity = 0.8 * clamp01(1 - a / 0.8);
    const up = easeOut(clamp01(a / 0.25));
    this.col.scale.set(R * 0.35, 9 * up, R * 0.35);
    (this.col.material as THREE.MeshBasicMaterial).opacity = 0.7 * clamp01(1 - a / 0.7);
    for (const d of this.drops) {
      const tt = Math.min(a, 0.9);
      d.m.position.set(d.vx * tt, Math.max(0.1, d.vy * tt - 14 * tt * tt), d.vz * tt);
      (d.m.material as THREE.MeshBasicMaterial).opacity = clamp01(1 - a / 1.2);
    }
    void this.ground;
    return true;
  }
}

/* ───── 4.84 자르칸 대맥동: 기 모으기(붉은 기둥·모여드는 고리) · 일격(거대 섬광 반구·충격파 넷·갈라진 땅·튀는 바윗덩이) ───── */
const HEART = new THREE.Color(0xff3a4e);
const HEART_HOT = new THREE.Color(0xffd6da);
type HeartRun = Extract<NonNullable<BattleState['ultRuns']>[number], { kind: 'heartbeat' }>;

let crackTex: THREE.Texture | null | undefined;
/** 가운데서 사방으로 뻗는 들쭉날쭉한 금 (빛나는 균열) */
function cracks(): THREE.Texture | null {
  if (crackTex !== undefined) return crackTex;
  if (typeof document === 'undefined') return (crackTex = null);
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); if (!g) return (crackTex = null);
  const glow = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  glow.addColorStop(0, 'rgba(255,255,255,0.75)'); glow.addColorStop(0.18, 'rgba(255,255,255,0.25)'); glow.addColorStop(0.45, 'rgba(255,255,255,0)');
  g.fillStyle = glow; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(255,255,255,1)'; g.lineCap = 'round';
  const branch = (x: number, y: number, a: number, len: number, w: number, depth: number, seed: number) => {
    let px = x, py = y;
    const steps = 6;
    g.lineWidth = w; g.beginPath(); g.moveTo(px, py);
    for (let i = 0; i < steps; i++) {
      a += Math.sin(seed * 12.9 + i * 4.1) * 0.45;
      px += Math.cos(a) * len / steps; py += Math.sin(a) * len / steps;
      g.lineTo(px, py);
      if (depth > 0 && i === 3) { g.stroke(); branch(px, py, a + (seed % 2 ? 0.7 : -0.7), len * 0.45, w * 0.6, depth - 1, seed * 1.7 + 1); g.lineWidth = w; g.beginPath(); g.moveTo(px, py); }
    }
    g.stroke();
  };
  for (let i = 0; i < 11; i++) branch(128, 128, (i / 11) * Math.PI * 2 + Math.sin(i * 7.7) * 0.2, 70 + 45 * Math.abs(Math.sin(i * 3.3)), 2.4, 1, i + 1);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return (crackTex = t);
}

/** 기 모으기: 발밑에 붉은 빛이 차오르고, 고리가 바깥에서 몸으로 거듭 모이며, 붉은 기둥이 점점 굵어진다 */
class HeartCharge {
  readonly root = new THREE.Group();
  private glow: THREE.Mesh; private edge: THREE.Mesh; private sweeps: THREE.Mesh[] = []; private aura: THREE.Mesh; private core: THREE.Mesh;
  private mark: THREE.Mesh; private markEdge: THREE.Mesh;
  constructor(readonly R: number) {
    const sh = S();
    this.glow = new THREE.Mesh(sh.disc, glowMat(HEART, sh.soft));
    this.edge = new THREE.Mesh(sh.ring, glowMat(HEART, sh.halo));
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(sh.thin, glowMat(HEART_HOT)); this.sweeps.push(m); }
    this.aura = new THREE.Mesh(sh.col, glowMat(HEART, sh.fade));
    this.core = new THREE.Mesh(sh.col, glowMat(HEART_HOT, sh.fade));
    this.mark = new THREE.Mesh(sh.disc, glowMat(HEART, sh.soft));
    this.markEdge = new THREE.Mesh(sh.ring, glowMat(HEART, sh.halo));
    onTop(this.glow, this.edge, ...this.sweeps, this.mark, this.markEdge);
    this.root.add(this.glow, this.edge, ...this.sweeps, this.aura, this.core, this.mark, this.markEdge);
  }
  /** k: 0(시작) → 1(일격 직전) */
  tick(r: HeartRun, hx: number, hz: number, ax: number, az: number, ground: Ground, t: number): void {
    const k = clamp01((t - r.start) / Math.max(0.01, r.hit - r.start));
    const y = ground(hx, hz) + 0.06;
    const R = this.R, beat = 0.75 + 0.25 * Math.abs(Math.sin(t * (6 + 10 * k)));
    for (const m of [this.glow, this.edge, ...this.sweeps, this.aura, this.core]) m.position.set(hx, y, hz);
    this.glow.scale.setScalar(R * (0.4 + 0.5 * k) * beat);
    (this.glow.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.45 * k;
    this.edge.scale.setScalar(R * (0.45 + 0.55 * k));
    (this.edge.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.5 * k;
    this.sweeps.forEach((m, i) => {
      const f = 1 - ((t * (1.4 + 2.2 * k) + i / 3) % 1);           // 바깥 → 몸으로 모인다, 갈수록 빨라진다
      m.scale.setScalar(R * 1.6 * Math.max(0.05, f));
      (m.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - f * 0.6);
    });
    const w = 0.9 + 1.6 * k;
    this.aura.scale.set(w * beat, 7 + 9 * k, w * beat);
    (this.aura.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.45 * k;
    this.core.scale.set(w * 0.4, 6 + 8 * k, w * 0.4);
    (this.core.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.5 * k;
    // 내려칠 자리 표시
    const my = ground(ax, az) + 0.06;
    this.mark.position.set(ax, my, az); this.markEdge.position.set(ax, my, az);
    this.mark.scale.setScalar(R); this.markEdge.scale.setScalar(R * (1.05 - 0.05 * beat));
    (this.mark.material as THREE.MeshBasicMaterial).opacity = 0.12 + 0.25 * k;
    (this.markEdge.material as THREE.MeshBasicMaterial).opacity = (0.4 + 0.6 * k) * beat;
  }
}

/** 일격: 하얀 섬광 반구 → 하늘로 솟는 붉은 기둥 → 충격파 넷(공격 반지름의 3.5배까지) → 빛나는 균열 → 튀는 바윗덩이 (2.8초) */
class HeartImpact {
  readonly root = new THREE.Group();
  age = 0;
  private dome: THREE.Mesh; private column: THREE.Mesh; private colCore: THREE.Mesh; private crack: THREE.Mesh; private scorch: THREE.Mesh;
  private waves: Array<{ m: THREE.Mesh; delay: number; dur: number; reach: number; op: number }> = [];
  private rocks: Array<{ m: THREE.Mesh; vx: number; vy: number; vz: number; spin: number }> = [];
  private rockMat: THREE.MeshStandardMaterial; private rockGeo: THREE.BufferGeometry; private crackMat: THREE.MeshBasicMaterial;
  constructor(x: number, z: number, readonly R: number, ground: Ground) {
    const sh = S();
    this.root.position.set(x, ground(x, z) + 0.05, z);
    this.dome = new THREE.Mesh(sh.dome, glowMat(HEART));
    this.column = new THREE.Mesh(sh.col, glowMat(HEART, sh.fade));
    this.colCore = new THREE.Mesh(sh.col, glowMat(HEART_HOT, sh.fade));
    this.scorch = new THREE.Mesh(sh.disc, new THREE.MeshBasicMaterial({ color: 0x1a0608, map: sh.soft, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false }));
    this.scorch.scale.setScalar(R * 1.5);
    this.crackMat = glowMat(HEART, cracks());
    this.crack = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), this.crackMat);
    this.crack.scale.setScalar(R * 0.95);
    onTop(this.scorch, this.crack);
    this.root.add(this.scorch, this.crack, this.dome, this.column, this.colCore);
    const W: Array<[THREE.Color, number, number, number, number]> = [
      [HEART_HOT, 0, 0.45, 1.6, 0.8], [HEART, 0.05, 0.75, 2.4, 0.9], [HEART, 0.18, 1.0, 3.0, 0.8], [new THREE.Color(0xffa0aa), 0.32, 1.3, 3.6, 0.6],
    ];
    for (const [c, delay, dur, reach, op] of W) {
      const m = new THREE.Mesh(sh.ring, glowMat(c, sh.halo)); onTop(m);
      this.root.add(m); this.waves.push({ m, delay, dur, reach, op });
    }
    this.rockMat = new THREE.MeshStandardMaterial({ color: 0x5a463c, emissive: 0x7a1018, emissiveIntensity: 0.6, roughness: 0.9, flatShading: true, transparent: true });
    this.rockGeo = new THREE.DodecahedronGeometry(1, 0);
    for (let i = 0; i < 30; i++) {
      const m = new THREE.Mesh(this.rockGeo, this.rockMat);
      m.scale.setScalar(0.35 + 0.5 * Math.abs(Math.sin(i * 5.3)));
      const a = i * 2.399, sp = R * (0.5 + 0.7 * Math.abs(Math.sin(i * 1.9)));
      this.rocks.push({ m, vx: Math.cos(a) * sp, vy: 10 + 9 * Math.abs(Math.sin(i * 3.1)), vz: Math.sin(a) * sp, spin: 4 + (i % 5) });
      this.root.add(m);
    }
  }
  tick(dt: number): boolean {
    this.age += dt;
    const a = this.age, R = this.R;
    if (a > 2.8) return false;
    const d = easeOut(clamp01(a / 0.3));
    this.dome.scale.set(R * (0.3 + 1.1 * d), R * (0.25 + 0.75 * d), R * (0.3 + 1.1 * d));
    (this.dome.material as THREE.MeshBasicMaterial).opacity = 0.32 * clamp01(1 - a / 0.45); // 5.95 예전 1.1 은 화면 절반을 하얗게 덮었다
    const up = easeOut(clamp01(a / 0.18)), fade = clamp01(1 - (a - 0.15) / 0.75);
    this.column.scale.set(R * 0.42 * (1 + 0.6 * (1 - fade)), 40 * up, R * 0.42 * (1 + 0.6 * (1 - fade)));
    (this.column.material as THREE.MeshBasicMaterial).opacity = 0.85 * fade;
    this.colCore.scale.set(R * 0.16, 46 * up, R * 0.16);
    (this.colCore.material as THREE.MeshBasicMaterial).opacity = 1.2 * fade;
    for (const w of this.waves) {
      const k = clamp01((a - w.delay) / w.dur);
      w.m.visible = a >= w.delay;
      w.m.scale.setScalar(R * (0.2 + w.reach * easeOut(k)));
      (w.m.material as THREE.MeshBasicMaterial).opacity = w.op * (1 - k);
    }
    this.crackMat.opacity = 0.95 * easeOut(clamp01(a / 0.12)) * clamp01((1.9 - a) / 1.2);
    (this.scorch.material as THREE.MeshBasicMaterial).opacity = 0.7 * clamp01(a / 0.2) * clamp01((2.8 - a) / 1.0);
    const tt = Math.min(a, 1.5);
    for (const r of this.rocks) {
      const yy = r.vy * tt - 24 * tt * tt;
      r.m.position.set(r.vx * tt, Math.max(0.2, yy), r.vz * tt);
      r.m.rotation.set(r.spin * tt, r.spin * 0.7 * tt, 0);
    }
    this.rockMat.opacity = clamp01((2.6 - a) / 0.6);
    return true;
  }
  dispose(): void { this.rockMat.dispose(); this.rockGeo.dispose(); this.crack.geometry.dispose(); }
}

/** 이 연출만 쓰는 모양(공용 S() 모양 말고)도 버린다 */
function disposeOwnGeo(root: THREE.Object3D): void {
  const shared = new Set<unknown>(Object.values(S()));
  root.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g && !shared.has(g)) g.dispose(); });
}

export class FireVfx {
  readonly group = new THREE.Group();
  private twisters = new Map<string, FireTwister>();
  private furnaces = new Map<string, { f: Furnace; x: number; z: number; R: number }>();
  private bursts: FireBurst[] = [];
  /** 4.84 자르칸 대맥동도 여기서 그린다 (불·땅 계열 궁극기 연출 묶음) */
  private hearts = new Map<string, { c: HeartCharge; run: HeartRun }>();
  private heartHits: HeartImpact[] = [];
  private lastT = -1;
  busy(): boolean { return this.group.children.length > 0; }
  update(s: BattleState, ground: Ground): void {
    const t = s.time, dt = this.lastT < 0 ? 0 : Math.max(0, Math.min(0.1, t - this.lastT));
    this.lastT = t;
    const seen = new Set<string>();
    for (const r of s.ultRuns ?? []) {
      if (r.kind !== 'firestorm') continue;
      const key = `${r.who}:${r.start}`;
      seen.add(key);
      let w = this.twisters.get(key);
      if (!w) { w = new FireTwister(r); this.twisters.set(key, w); this.group.add(w.root); }
      w.run = r; w.tick(t, ground);
    }
    // 대맥동: 기 모으는 동안 / 끝나면 일격
    const hs = new Set<string>();
    for (const r of s.ultRuns ?? []) {
      if (r.kind !== 'heartbeat') continue;
      const key = `${r.uid}:${r.start}`;
      hs.add(key);
      let v = this.hearts.get(key);
      if (!v) { v = { c: new HeartCharge(r.radius * K), run: r }; this.hearts.set(key, v); this.group.add(v.c.root); }
      v.run = r;
      v.c.tick(r, r.anchor.x * K, r.anchor.y * K, r.at.x * K, r.at.y * K, ground, t);
    }
    for (const [key, v] of this.hearts) {
      if (hs.has(key)) continue;
      this.group.remove(v.c.root);
      for (const m of mats(v.c.root)) m.dispose();
      this.hearts.delete(key);
      if (t >= v.run.hit - 0.1) {
        const imp = new HeartImpact(v.run.at.x * K, v.run.at.y * K, v.run.radius * K, ground);
        this.heartHits.push(imp); this.group.add(imp.root);
      }
    }
    for (let i = this.heartHits.length - 1; i >= 0; i--) {
      const h = this.heartHits[i];
      if (h.tick(dt)) continue;
      this.group.remove(h.root);
      for (const m of mats(h.root)) m.dispose();
      h.dispose();
      this.heartHits.splice(i, 1);
    }
    for (const [key, w] of this.twisters) {
      if (seen.has(key)) continue;
      this.group.remove(w.root);
      for (const m of mats(w.root)) m.dispose();
      disposeOwnGeo(w.root);
      this.twisters.delete(key);
    }
    // 이동 용광로
    const live = new Set<string>();
    for (const who of mechanicOwners(s)) {
      const m = mechanicOf(s, who);
      const e = mstate(s, who).furnace;
      if (m?.type !== 'furnace' || !e || e.until <= t) continue;
      const key = `${who}:${e.x}:${e.y}`;
      live.add(key);
      let v = this.furnaces.get(key);
      if (!v) { v = { f: new Furnace(e.x * K, e.y * K, m.radius * K, ground), x: e.x * K, z: e.y * K, R: m.burstRadius * K }; this.furnaces.set(key, v); this.group.add(v.f.root); }
      v.f.tick(t, e.until - t, Math.max(0, e.next - t) / Math.max(0.1, m.heatEvery), clamp01((t - (e.until - m.duration)) / 0.4));
    }
    for (const [key, v] of this.furnaces) {
      if (live.has(key)) continue;
      this.group.remove(v.f.root);
      for (const m of mats(v.f.root)) m.dispose();
      disposeOwnGeo(v.f.root);
      this.furnaces.delete(key);
      const b = new FireBurst(v.x, v.z, v.R, ground);
      this.bursts.push(b); this.group.add(b.root);
    }
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      if (b.tick(dt)) continue;
      this.group.remove(b.root);
      for (const m of mats(b.root)) m.dispose();
      this.bursts.splice(i, 1);
    }
  }
}

/* ───── 4.71 아스테르: 하늘에 늘 떠 있는 트와일라잇 · 지원이 내려올 자리 표시 · 보급 상자 ───── */
const SHIP_KIND_COL = { barrage: new THREE.Color(0xff6a3d), supply: new THREE.Color(0x7dffb0), shield: new THREE.Color(0xffc48a) } as const;

/** 떨어질 자리: 지원 색 고리 + 안으로 모이는 테 + 가운데 십자 */
class CallMark {
  readonly root = new THREE.Group();
  private edge: THREE.Mesh; private dark: THREE.Mesh; private fill: THREE.Mesh; private sweep: THREE.Mesh; private cross: THREE.Mesh[] = [];
  crate: THREE.Mesh | null = null;
  /** 5.5 보급 상자를 매달고 내려오는 함재기 */
  craft: ReturnType<typeof buildSupplyCraft> | null = null;
  constructor(readonly x: number, readonly z: number, readonly R: number, readonly kind: keyof typeof SHIP_KIND_COL, readonly from: number, readonly at: number, ground: Ground) {
    const sh = S(), col = SHIP_KIND_COL[kind];
    this.root.position.set(x, ground(x, z) + 0.06, z);
    this.dark = new THREE.Mesh(sh.ring, new THREE.MeshBasicMaterial({ color: 0x140c08, map: sh.halo, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false, fog: false }));
    this.dark.scale.setScalar(R * 1.05);
    this.edge = new THREE.Mesh(sh.ring, glowMat(col, sh.halo)); this.edge.scale.setScalar(R);
    this.fill = new THREE.Mesh(sh.disc, glowMat(col, sh.soft)); this.fill.scale.setScalar(R);
    this.sweep = new THREE.Mesh(sh.thin, glowMat(col.clone().lerp(new THREE.Color(1, 1, 1), 0.5)));
    this.root.add(this.dark, this.fill, this.edge, this.sweep);
    for (let i = 0; i < 2; i++) {
      const b = new THREE.Mesh(sh.plane, glowMat(col)); b.rotation.x = -Math.PI / 2; b.rotation.z = i * Math.PI / 2; b.scale.set(R * 0.5, Math.max(0.12, R * 0.03), 1);
      this.cross.push(b); this.root.add(b);
    }
    onTop(this.dark, this.fill, this.edge, this.sweep, ...this.cross);
    if (kind === 'supply') {
      this.crate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.4), new THREE.MeshStandardMaterial({ color: 0x9a8a70, roughness: 0.6, metalness: 0.4, emissive: 0x2a6a44, emissiveIntensity: 0.6, fog: false }));
      this.crate.visible = false;
    }
  }
  tick(t: number): void {
    const k = clamp01((t - this.from) / Math.max(0.01, this.at - this.from));
    const pulse = 0.8 + 0.2 * Math.sin(t * 16);
    (this.edge.material as THREE.MeshBasicMaterial).opacity = (0.6 + 0.4 * k) * pulse;
    (this.fill.material as THREE.MeshBasicMaterial).opacity = 0.1 + 0.28 * k;
    this.sweep.scale.setScalar(this.R * Math.max(0.05, 1 - ((t * 1.4) % 1)));
    (this.sweep.material as THREE.MeshBasicMaterial).opacity = 0.85;
    for (const c of this.cross) (c.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.4 * k;
    this.root.rotation.y = t * 0.6;
  }
}

/** 하늘의 트와일라잇. 카메라가 어디를 보든 화면 위쪽에 떠 있고(천천히 따라온다), 지원을 부르면 포문이 번쩍인다 */
export class ShipVfx {
  readonly group = new THREE.Group();
  private ship: Twilight | null = null;
  private shadow: THREE.Mesh | null = null;
  private marks = new Map<string, CallMark>();
  private flash = 0;
  private lastT = -1;
  private placed = false;
  private anchor = new THREE.Vector3();
  private tmp = new THREE.Vector3();
  /** 화면에서 트와일라잇이 떠 있는 곳 (NDC) */
  static readonly SCREEN = { x: 0.26, y: 0.66, depth: 0.5 };

  update(s: BattleState, ground: Ground, camera: THREE.PerspectiveCamera, realTime: number): void {
    const owners = mechanicOwners(s).filter((w) => mechanicOf(s, w)?.type === 'orbitalShip');
    if (!owners.length) {
      if (this.ship) { this.group.remove(this.ship.root); this.ship.dispose(); this.ship = null; }
      if (this.shadow) { this.group.remove(this.shadow); (this.shadow.material as THREE.Material).dispose(); this.shadow = null; }
      return;
    }
    const t = s.time, dt = this.lastT < 0 ? 0 : Math.max(0, Math.min(0.1, t - this.lastT));
    this.lastT = t;
    if (!this.shadow) {
      this.shadow = new THREE.Mesh(S().disc, new THREE.MeshBasicMaterial({ color: 0x000000, map: S().soft, transparent: true, opacity: 0.32, depthWrite: false, fog: false }));
      this.shadow.renderOrder = 2;
      this.group.add(this.shadow);
    }
    if (!this.ship) {
      const c = commanderById.get(owners[0] === 'player' ? s.loadout.mainCommanderId : s.ally?.commanderId ?? '');
      this.ship = buildTwilight(new THREE.Color(c?.themeColor ?? '#ff7b54').getHex());
      this.group.add(this.ship.root);
    }
    // 화면 위쪽 한 점을 지나는 시선 위, 카메라와 땅 사이 절반쯤에 띄운다
    const camD = camera.position.y;
    this.tmp.set(ShipVfx.SCREEN.x + Math.sin(realTime * 0.11) * 0.04, ShipVfx.SCREEN.y + Math.sin(realTime * 0.17) * 0.015, 0.5).unproject(camera);
    const dir = this.tmp.sub(camera.position).normalize();
    const want = camera.position.clone().addScaledVector(dir, camD * ShipVfx.SCREEN.depth / Math.max(0.2, -dir.y));
    if (!this.placed) { this.anchor.copy(want); this.placed = true; }
    else this.anchor.lerp(want, 1 - Math.exp(-2.2 * Math.max(dt, 1 / 60)));
    const root = this.ship.root;
    root.position.copy(this.anchor);
    root.scale.setScalar(camD * 0.0093);
    // 땅에 드리운 큰 그림자: 배가 높이 떠 있다는 것이 보인다
    const sx = this.anchor.x, sz = this.anchor.z;
    this.shadow.position.set(sx + camD * 0.02, ground(sx, sz) + 0.08, sz + camD * 0.03);
    this.shadow.scale.set(camD * 0.165, 1, camD * 0.07);
    this.shadow.rotation.y = root.rotation.y;
    root.rotation.set(0.4 + Math.sin(realTime * 0.5) * 0.03, -0.35 + Math.sin(realTime * 0.13) * 0.04, Math.sin(realTime * 0.37) * 0.025);
    // 엔진 숨쉬기 · 항해등 깜빡임 · 포문 번쩍임
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.ship.tick(realTime, dt, this.flash);
    // 내려올 자리 표시
    const seen = new Set<string>();
    for (const who of owners) {
      for (const c of mstate(s, who).shipCalls ?? []) {
        const key = `${who}:${c.kind}:${c.from}:${c.x}:${c.y}`;
        seen.add(key);
        let v = this.marks.get(key);
        if (!v) {
          v = new CallMark(c.x * K, c.y * K, c.r * K, c.kind, c.from, c.at, ground);
          this.marks.set(key, v); this.group.add(v.root);
          if (v.crate) {
            this.group.add(v.crate);
            v.craft = buildSupplyCraft(new THREE.Color(SHIP_KIND_COL.supply).getHex());
            this.group.add(v.craft.root);
          }
          this.flash = 1;
        }
        v.tick(t);
        if (v.crate) {
          // 5.5 보급: 트와일라잇의 함재기가 상자를 매달고 표시 위까지 내려와 떨어뜨리고, 그대로 날아올라 돌아간다
          const k = clamp01((t - v.from) / Math.max(0.01, v.at - v.from));
          const gy = ground(v.x, v.z) + 0.6, hy = gy + camD * 0.08, REL = 0.62;
          const dx = v.x - this.anchor.x, dz = v.z - this.anchor.z;
          const e = Math.min(1, k / REL), ee = 1 - (1 - e) * (1 - e);
          const cx = this.anchor.x + dx * ee, cz = this.anchor.z + dz * ee;
          const cy = k < REL ? this.anchor.y + (hy - this.anchor.y) * ee : hy + (k - REL) * camD * 0.45;
          const fx = k < REL ? cx : v.x + dx * (k - REL) * 0.8, fz = k < REL ? cz : v.z + dz * (k - REL) * 0.8;
          if (v.craft) {
            const c = v.craft.root;
            c.visible = k < 0.97;
            c.position.set(fx, cy, fz);
            c.rotation.set(0, Math.atan2(-dz, dx), 0, 'YXZ');
            c.rotateZ(k < REL ? -0.35 * (1 - e) : 0.6);
            c.scale.setScalar(camD * 0.02 * (k > 0.85 ? (1 - k) / 0.15 : 1) + 0.001);
            v.craft.trail.scale.x = 2.4 + 0.5 * Math.sin(t * 30);
          }
          v.crate.visible = true;
          if (k < REL) v.crate.position.set(cx, cy - camD * 0.006, cz);
          else { const f = (k - REL) / (1 - REL); v.crate.position.set(v.x, hy + (gy - hy) * f * f, v.z); }
          v.crate.scale.setScalar(1);
          v.crate.rotation.set(k < REL ? 0 : (k - REL) * 6, t * 1.3, 0);
        }
      }
    }
    for (const [key, v] of this.marks) {
      if (seen.has(key)) continue;
      this.group.remove(v.root);
      for (const m of mats(v.root)) m.dispose();
      if (v.crate) { this.group.remove(v.crate); v.crate.geometry.dispose(); (v.crate.material as THREE.Material).dispose(); }
      if (v.craft) { this.group.remove(v.craft.root); v.craft.dispose(); }
      this.marks.delete(key);
    }
  }
}
