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
import * as THREE from 'three';
import type { ActiveEffectState, BattleState } from '../engine/types';
import { commanderById, skillById } from '../data/registry';
import { mechanicOf, mstate, mechanicOwners } from '../engine/mechanics';
import { DIVE_FALL_START, DIVE_RISE_END } from './units3d';

const K = 0.1;
type Ground = (x: number, z: number) => number;

/* ───── 공용 도형·그림 ───── */
let shared: {
  col: THREE.CylinderGeometry; disc: THREE.CircleGeometry; ring: THREE.RingGeometry; thin: THREE.RingGeometry;
  plane: THREE.PlaneGeometry; dome: THREE.SphereGeometry; cone: THREE.ConeGeometry; ball: THREE.SphereGeometry;
  fade: THREE.Texture | null; soft: THREE.Texture | null; hex: THREE.Texture | null;
} | null = null;
function S() {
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
    disc: new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2),
    ring: new THREE.RingGeometry(0.82, 1, 64).rotateX(-Math.PI / 2),
    thin: new THREE.RingGeometry(0.95, 1, 64).rotateX(-Math.PI / 2),
    plane: new THREE.PlaneGeometry(1, 1),
    dome: new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    cone: new THREE.ConeGeometry(1, 1, 32, 1, true).translate(0, -0.5, 0),
    ball: new THREE.SphereGeometry(1, 12, 8),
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

function glowMat(color: THREE.Color, map?: THREE.Texture | null, side: THREE.Side = THREE.DoubleSide): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, map: map ?? null, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side, toneMapped: false, fog: false });
}
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/* ───── 연출 한 벌 ───── */
interface Show {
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
  if (!e.sourceSkillId) return 'shell'; // 포격의 낱발 포탄 등
  return 'energy';
}
/** 4.48 궁극기 효과(sourceSkillId 'ult_<사령관>')는 그 궁극기의 색 */
export function fxColorOf(id: string | undefined): string | undefined {
  if (!id) return undefined;
  if (id.startsWith('ult_')) return commanderById.get(id.slice(4))?.ultimate?.fx?.color;
  return skillById.get(id)?.fx?.color;
}
function colorOf(e: ActiveEffectState): THREE.Color {
  const c = fxColorOf(e.sourceSkillId);
  if (c) return new THREE.Color(c);
  return new THREE.Color(e.side === 'enemy' ? 0xff6a4a : 0xffc070);
}

function mats(root: THREE.Object3D): THREE.MeshBasicMaterial[] {
  const out: THREE.MeshBasicMaterial[] = [];
  root.traverse((o) => { const m = (o as THREE.Mesh).material; if (m && !Array.isArray(m)) out.push(m as THREE.MeshBasicMaterial); });
  return out;
}

/** 범위 타격 */
function strikeShow(e: ActiveEffectState, ground: Ground): Show {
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
  const shock = new THREE.Mesh(sh.ring, glowMat(col)); root.add(shock);
  const flash = new THREE.Mesh(sh.col, glowMat(col.clone().lerp(new THREE.Color(1, 1, 1), 0.5), sh.fade)); root.add(flash);
  // 포격형: 비스듬히 떨어지는 포탄과 꼬리
  const shell = new THREE.Mesh(sh.ball, glowMat(col.clone().lerp(new THREE.Color(1, 1, 1), 0.4), null, THREE.FrontSide));
  const trail = new THREE.Mesh(sh.col, glowMat(col, sh.fade));
  if (style === 'shell') { root.add(shell, trail); }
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
          trail.position.copy(shell.position); trail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tilt);
          trail.scale.set(shell.scale.x * 0.7, tailLen * Math.min(1, k * 3), shell.scale.x * 0.7); mTrail.opacity = 0.7;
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
      mCol.opacity = 0; mCore.opacity = 0; mShell.opacity = 0; mTrail.opacity = 0;
    },
  };
}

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
  if (thin) return (crescentThin ??= new THREE.RingGeometry(0.93, 1, 40, 1, -0.55, 1.1).rotateX(-Math.PI / 2));
  return (crescentGeo ??= new THREE.RingGeometry(0.72, 1, 40, 1, -0.7, 1.4).rotateX(-Math.PI / 2));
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
      const r = 1.2 + (L - 1.2) * easeOut(k);
      const fade = clamp01(1 - k) * (live ? 1 : clamp01(1 - after / 0.3));
      outer.scale.set(r, 1, r * (0.9 + 0.3 * k));
      core.scale.set(r * 1.01, 1, r * (0.9 + 0.3 * k));
      trail.scale.set(r * 0.8, 1, r * 0.8 * (0.9 + 0.3 * k)); trail.position.y = -0.15;
      (outer.material as THREE.MeshBasicMaterial).opacity = 0.75 * fade;
      (core.material as THREE.MeshBasicMaterial).opacity = 0.95 * fade;
      (trail.material as THREE.MeshBasicMaterial).opacity = 0.3 * fade;
    },
  };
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
      (floor.material as THREE.MeshBasicMaterial).opacity = 0.22 * fade;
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
  const base = new THREE.Mesh(sh.ring, glowMat(col)); base.scale.setScalar(R); base.position.y = 0.06; root.add(base);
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
function pulseShow(e: ActiveEffectState, ground: Ground, radius: number): Show {
  const sh = S();
  const R = radius * K;
  const X = e.pos.x * K, Z = e.pos.y * K;
  const col = colorOf(e);
  const root = new THREE.Group(); root.position.set(X, ground(X, Z) + 0.08, Z);
  const wave = new THREE.Mesh(sh.ring, glowMat(col)); root.add(wave);
  const rings = [0, 1, 2].map(() => { const r = new THREE.Mesh(sh.thin, glowMat(col)); root.add(r); return r; });
  const pillar = new THREE.Mesh(sh.col, glowMat(col, sh.fade)); root.add(pillar);
  let age = 0, last = -1;
  return {
    root, tail: 1.2,
    tick(live, after, t) {
      if (last < 0) last = t;
      age += Math.max(0, Math.min(0.1, t - last)); last = t;
      const k = clamp01(age / 1.1);
      wave.scale.setScalar(R * easeOut(k)); (wave.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - k);
      rings.forEach((r, i) => {
        const q = clamp01((age - i * 0.15) / 1.0);
        r.scale.setScalar(R * (0.85 - 0.2 * q)); r.position.y = q * 6;
        (r.material as THREE.MeshBasicMaterial).opacity = q > 0 ? 0.7 * Math.sin(q * Math.PI) : 0;
      });
      pillar.scale.set(R * 0.5, 6, R * 0.5); (pillar.material as THREE.MeshBasicMaterial).opacity = 0.22 * (1 - k);
      void live; void after;
    },
  };
}

/* ───── 헬리아 집광 렌즈 ───── */
class LensVis {
  root = new THREE.Group();
  private lens = new THREE.Group();
  private glass: THREE.Mesh; private rim: THREE.Mesh; private rim2: THREE.Mesh;
  private cone: THREE.Mesh; private pool: THREE.Mesh; private shaft: THREE.Mesh;
  /** 0 → 1 로 자라며 나타나고, 사라질 때는 1 → 0 */
  grow = 0; dying = false;
  /** 다 내려온 뒤 흐른 시간: 자리를 잡으면 유리면을 거의 투명하게 해 아래 유닛을 가리지 않는다 (4.42.2) */
  private settled = 0;
  constructor(public x: number, public z: number, private R: number, ground: Ground) {
    const sh = S(); const gold = new THREE.Color(0xffd75e);
    this.root.position.set(x, ground(x, z), z);
    this.glass = new THREE.Mesh(sh.disc, glowMat(new THREE.Color(0xfff2c0), sh.soft));
    this.rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 48).rotateX(Math.PI / 2), glowMat(gold, null, THREE.FrontSide));
    this.rim2 = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.025, 6, 48).rotateX(Math.PI / 2), glowMat(gold, null, THREE.FrontSide));
    this.lens.add(this.glass, this.rim, this.rim2);
    this.cone = new THREE.Mesh(sh.cone, glowMat(gold, sh.fade));
    this.cone.rotation.x = Math.PI; // 넓은 쪽이 아래
    this.pool = new THREE.Mesh(sh.disc, glowMat(gold, sh.soft)); this.pool.position.y = 0.06;
    this.shaft = new THREE.Mesh(sh.col, glowMat(new THREE.Color(0xfff2c0), sh.fade));
    this.root.add(this.lens, this.cone, this.pool, this.shaft);
  }
  tick(dt: number, t: number): boolean {
    this.grow = this.dying ? Math.max(0, this.grow - dt / 0.6) : Math.min(1, this.grow + dt / 1.4);
    const g = easeOut(this.grow), R = this.R;
    this.settled = this.grow >= 1 && !this.dying ? this.settled + dt : Math.max(0, this.settled - dt * 3);
    const st = easeOut(clamp01(this.settled / 0.8));
    const H = 9 + (1 - g) * 22;                                   // 렌즈가 하늘에서 내려온다
    this.lens.position.y = H; this.lens.scale.setScalar(Math.max(0.01, R * (0.45 - 0.13 * st) * g));
    this.lens.rotation.y = t * 0.4; this.rim2.rotation.z = Math.sin(t * 0.7) * 0.15;
    (this.glass.material as THREE.MeshBasicMaterial).opacity = (0.32 - 0.26 * st) * g;
    (this.rim.material as THREE.MeshBasicMaterial).opacity = (0.95 - 0.25 * st) * g;
    (this.rim2.material as THREE.MeshBasicMaterial).opacity = (0.6 - 0.3 * st) * g;
    // 렌즈에서 바닥으로 퍼지는 빛 원뿔: 다 자란 뒤에 내려온다
    const c = clamp01((this.grow - 0.35) / 0.65);
    this.cone.position.y = H; this.cone.scale.set(R * c, H * c, R * c);
    (this.cone.material as THREE.MeshBasicMaterial).opacity = (0.07 + 0.025 * Math.sin(t * 2)) * c * (1 - 0.4 * st);
    this.pool.scale.setScalar(Math.max(0.01, R * c)); (this.pool.material as THREE.MeshBasicMaterial).opacity = 0.16 * c;
    // 렌즈 위로 하늘에서 내려오는 가는 빛줄기
    this.shaft.position.y = H; this.shaft.scale.set(R * 0.06 * g, 30, R * 0.06 * g);
    (this.shaft.material as THREE.MeshBasicMaterial).opacity = 0.28 * g;
    return !(this.dying && this.grow <= 0);
  }
}

/* ───── 묶음 ───── */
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
    for (const e of s.effects) {
      let v = this.shows.get(e.id);
      if (!v) {
        const show = this.make(e, ground);
        if (!show) continue;
        v = { show, after: 0, seen: true };
        this.shows.set(e.id, v); this.group.add(show.root);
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
        this.shows.delete(id);
      }
    }
    this.updateLens(s, ground, lensRadius, dt, t);
  }

  private make(e: ActiveEffectState, ground: Ground): Show | null {
    switch (e.effect.kind) {
      case 'damageArea': return strikeShow(e, ground);
      case 'beam': return e.effect.wave ? waveShow(e, ground) : e.fromUid !== undefined ? chestBeamShow(e, ground) : beamShow(e, ground);
      case 'zone': return e.effect.spin ? spinShow(e, ground) : zoneShow(e, ground);
      case 'barrier': return barrierShow(e, ground);
      case 'buff': return e.effect.radius ? pulseShow(e, ground, e.effect.radius) : null;
      case 'heal': return e.effect.radius ? pulseShow(e, ground, e.effect.radius) : null;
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
        if (!cur || Math.hypot(cur.x - x, cur.z - z) > 0.5) {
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
    this.dark = new THREE.Mesh(sh.ring, new THREE.MeshBasicMaterial({ color: 0x0a1626, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false }));
    this.dark.scale.setScalar(R * 1.06);
    this.edge = new THREE.Mesh(sh.ring, glowMat(ICE)); this.edge.scale.setScalar(R);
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
    this.shock = new THREE.Mesh(sh.ring, glowMat(ICE_WHITE));
    this.shock2 = new THREE.Mesh(sh.ring, glowMat(ICE));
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
    this.rim = new THREE.Mesh(sh.ring, glowMat(WATER)); this.rim.scale.setScalar(R);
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
    this.wave = new THREE.Mesh(sh.ring, glowMat(FOAM));
    this.wave2 = new THREE.Mesh(sh.ring, glowMat(WATER));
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
    this.ring = new THREE.Mesh(sh.ring, glowMat(WATER));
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

/* ───── 4.71 아스테르: 하늘에 늘 떠 있는 트와일라잇 · 지원이 내려올 자리 표시 · 보급 상자 ───── */
const SHIP_KIND_COL = { barrage: new THREE.Color(0xff6a3d), supply: new THREE.Color(0x7dffb0), shield: new THREE.Color(0xffc48a) } as const;

/** 트와일라잇 모형 (길이 약 20, 앞이 +x) */
function buildShip(accent: number): { root: THREE.Group; glows: THREE.MeshStandardMaterial[]; lights: THREE.Mesh[] } {
  const root = new THREE.Group();
  const hull = new THREE.MeshStandardMaterial({ color: 0x8c7866, roughness: 0.55, metalness: 0.55, flatShading: true, fog: false });
  const dark = new THREE.MeshStandardMaterial({ color: 0x3a2c26, roughness: 0.7, metalness: 0.4, flatShading: true, fog: false });
  const plate = new THREE.MeshStandardMaterial({ color: 0xb4a28c, roughness: 0.5, metalness: 0.5, flatShading: true, fog: false });
  const glow = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 2.6, roughness: 0.4, fog: false });
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2dc, emissiveIntensity: 3, fog: false });
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); root.add(o); return o;
  };
  const Z = Math.PI / 2;
  // 등뼈 선체: 뒤가 굵고 앞으로 좁아지는 팔각 기둥 + 뱃머리
  add(new THREE.CylinderGeometry(1.15, 1.7, 14, 8), hull, 0, 0, 0, 0, 0, -Z);
  add(new THREE.ConeGeometry(1.15, 4.5, 8), plate, 9.25, 0, 0, 0, 0, -Z);
  // 아래 용골과 위 장갑판
  add(new THREE.BoxGeometry(12, 0.5, 1.2), dark, -0.5, -1.45, 0);
  add(new THREE.BoxGeometry(9, 0.35, 2.2), plate, 0.5, 1.2, 0);
  // 양옆 화물칸 (보급 상자가 여기서 떨어진다)
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.75, 0.85, 9, 6), hull, -1.5, -0.4, s * 2.3, 0, 0, Z);
    add(new THREE.BoxGeometry(7, 0.25, 0.5), dark, -1.5, -0.4, s * 2.3 + s * 0.6);
    add(new THREE.BoxGeometry(1.2, 0.3, 1.6), dark, -1.5, -0.4, s * 1.5);
  }
  // 함교 탑
  add(new THREE.BoxGeometry(2.4, 1.6, 1.5), plate, -4.2, 1.9, 0);
  add(new THREE.BoxGeometry(1.6, 0.9, 1.1), hull, -4.4, 3.0, 0);
  add(new THREE.BoxGeometry(0.15, 2.2, 0.15), dark, -4.8, 4.3, 0);
  add(new THREE.BoxGeometry(1.7, 0.18, 1.55), white, -3.6, 2.15, 0);    // 함교 창 띠
  // 포탑 셋 (위)
  for (const x of [4.2, 1.6, -1.0]) {
    add(new THREE.CylinderGeometry(0.75, 0.9, 0.55, 8), dark, x, 1.65, 0);
    for (const z of [-0.22, 0.22]) add(new THREE.CylinderGeometry(0.11, 0.11, 2.2, 6), dark, x + 1.1, 1.75, z, 0, 0, -Z);
  }
  // 뒤 엔진 셋
  const glows: THREE.MeshStandardMaterial[] = [glow];
  for (const [y, z] of [[0, 0], [-0.3, 1.2], [-0.3, -1.2], [0.7, 0]] as const) {
    add(new THREE.CylinderGeometry(0.55, 0.7, 1.4, 10), dark, -7.4, y, z, 0, 0, -Z);
    add(new THREE.CircleGeometry(0.5, 12), glow, -8.12, y, z, 0, -Z, 0);
  }
  for (const s of [-1, 1]) add(new THREE.CircleGeometry(0.55, 10), glow, -6.02, -0.4, s * 2.3, 0, -Z, 0);
  // 옆 띠 표시등
  add(new THREE.BoxGeometry(10, 0.12, 0.08), glow, 0.5, 0.2, 1.62);
  add(new THREE.BoxGeometry(10, 0.12, 0.08), glow, 0.5, 0.2, -1.62);
  // 깜빡이는 항해등
  const lights: THREE.Mesh[] = [];
  const red = new THREE.MeshBasicMaterial({ color: 0xff4a3a, fog: false }), grn = new THREE.MeshBasicMaterial({ color: 0x6dff9a, fog: false });
  lights.push(add(new THREE.SphereGeometry(0.16, 8, 6), red, -1.5, -0.4, 3.2), add(new THREE.SphereGeometry(0.16, 8, 6), grn, -1.5, -0.4, -3.2), add(new THREE.SphereGeometry(0.14, 8, 6), white, 11.4, 0, 0));
  root.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
  return { root, glows, lights };
}

/** 떨어질 자리: 지원 색 고리 + 안으로 모이는 테 + 가운데 십자 */
class CallMark {
  readonly root = new THREE.Group();
  private edge: THREE.Mesh; private dark: THREE.Mesh; private fill: THREE.Mesh; private sweep: THREE.Mesh; private cross: THREE.Mesh[] = [];
  crate: THREE.Mesh | null = null;
  constructor(readonly x: number, readonly z: number, readonly R: number, readonly kind: keyof typeof SHIP_KIND_COL, readonly from: number, readonly at: number, ground: Ground) {
    const sh = S(), col = SHIP_KIND_COL[kind];
    this.root.position.set(x, ground(x, z) + 0.06, z);
    this.dark = new THREE.Mesh(sh.ring, new THREE.MeshBasicMaterial({ color: 0x140c08, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false, fog: false }));
    this.dark.scale.setScalar(R * 1.05);
    this.edge = new THREE.Mesh(sh.ring, glowMat(col)); this.edge.scale.setScalar(R);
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
  private ship: ReturnType<typeof buildShip> | null = null;
  private shadow: THREE.Mesh | null = null;
  private marks = new Map<string, CallMark>();
  private flash = 0;
  private lastT = -1;
  private placed = false;
  private anchor = new THREE.Vector3();
  private tmp = new THREE.Vector3();
  /** 화면에서 트와일라잇이 떠 있는 곳 (NDC) */
  static readonly SCREEN = { x: 0.36, y: 0.64, depth: 0.5 };

  update(s: BattleState, ground: Ground, camera: THREE.PerspectiveCamera, realTime: number): void {
    const owners = mechanicOwners(s).filter((w) => mechanicOf(s, w)?.type === 'orbitalShip');
    if (!owners.length) {
      if (this.ship) { this.group.remove(this.ship.root); this.ship = null; }
      if (this.shadow) { this.group.remove(this.shadow); this.shadow = null; }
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
      this.ship = buildShip(new THREE.Color(c?.themeColor ?? '#ff7b54').getHex());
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
    root.scale.setScalar(camD * 0.0062);
    // 땅에 드리운 큰 그림자: 배가 높이 떠 있다는 것이 보인다
    const sx = this.anchor.x, sz = this.anchor.z;
    this.shadow.position.set(sx + camD * 0.02, ground(sx, sz) + 0.08, sz + camD * 0.03);
    this.shadow.scale.set(camD * 0.11, 1, camD * 0.045);
    this.shadow.rotation.y = root.rotation.y;
    root.rotation.set(Math.sin(realTime * 0.5) * 0.03, -0.35 + Math.sin(realTime * 0.13) * 0.04, Math.sin(realTime * 0.37) * 0.025);
    // 엔진 숨쉬기 · 항해등 깜빡임 · 포문 번쩍임
    this.flash = Math.max(0, this.flash - dt * 2.5);
    for (const g of this.ship.glows) g.emissiveIntensity = 2 + 0.4 * Math.sin(realTime * 3) + this.flash * 3;
    this.ship.lights.forEach((l, i) => { l.visible = Math.sin(realTime * 3 + i * 2.1) > 0.2; });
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
          if (v.crate) this.group.add(v.crate);
          this.flash = 1;
        }
        v.tick(t);
        if (v.crate) {
          // 보급 상자: 함선 배에서 떨어져 표시 가운데로 (끝에 갈수록 빨라진다)
          const k = clamp01((t - v.from) / Math.max(0.01, v.at - v.from)), e = k * k;
          const gy = ground(v.x, v.z) + 0.6;
          v.crate.visible = true;
          v.crate.position.set(this.anchor.x + (v.x - this.anchor.x) * e, this.anchor.y + (gy - this.anchor.y) * e, this.anchor.z + (v.z - this.anchor.z) * e);
          v.crate.scale.setScalar(1 + 1.5 * (1 - k));
          v.crate.rotation.set(t * 2, t * 1.3, 0);
        }
      }
    }
    for (const [key, v] of this.marks) {
      if (seen.has(key)) continue;
      this.group.remove(v.root);
      for (const m of mats(v.root)) m.dispose();
      if (v.crate) { this.group.remove(v.crate); v.crate.geometry.dispose(); (v.crate.material as THREE.Material).dispose(); }
      this.marks.delete(key);
    }
  }
}
