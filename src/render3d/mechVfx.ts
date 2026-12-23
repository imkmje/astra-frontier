/**
 * 5.30 고유 장치 입체 연출: 바닥 그림(renderer.ts 의 2D 바닥 층)만 있던 장치에 3D 기둥·입자·벽을 얹는다.
 *  - 보레아 「눈보라」: 원 안을 도는 안개 벽 · 바람 띠 · 휘날리는 눈발
 *  - 스카디 「빙판 사냥터」: 원 가장자리에서 솟는 얼음 가시 · 낮게 깔린 서리 안개
 *  - 린네아 「서리 성소」: 천천히 도는 얼음 결정 기둥 여섯 · 옅은 얼음 반구
 *  - 벨로 「결투」: 결투장 둘레의 빛기둥 · 낮은 빛 울타리
 *  - 녹스 「일식」: 하늘에 뜬 검은 원반과 불꽃 테(코로나) · 아래로 내려앉는 어둠 기둥
 * 엔진 상태는 읽기만 한다 (mstate(s, who).blizzard · hunt · sanctum · duel · eclipse).
 */
import { drapeFlat } from './drape';
import * as THREE from 'three';
import type { BattleState } from '../engine/types';
import { mechanicOf, mechanicOwners, mstate } from '../engine/mechanics';
import { K, S, clamp01, easeOut, glowMat, type Ground } from './skillVfx';

type Kind = 'blizzard' | 'hunt' | 'sanctum' | 'duel' | 'eclipse';
interface Vis { root: THREE.Group; tick(t: number, k: number, left: number): void }

const mat = (m: THREE.Mesh) => m.material as THREE.MeshBasicMaterial;
const op = (m: THREE.Mesh | THREE.Points, v: number) => { (m.material as THREE.Material & { opacity: number }).opacity = v; };

/** 부드러운 둥근 점 (눈발·불티) */
function pointsMat(color: THREE.Color, size: number): THREE.PointsMaterial {
  return new THREE.PointsMaterial({ color, size, map: S().soft, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false, toneMapped: false });
}

/* ───── 눈보라 ───── */
function blizzard(x: number, z: number, R: number, ground: Ground): Vis {
  const sh = S(); const root = new THREE.Group(); root.position.set(x, ground(x, z), z);
  const ice = new THREE.Color(0xcfeaff), white = new THREE.Color(0xffffff);
  const wall = new THREE.Mesh(sh.col, glowMat(ice, sh.fade)); wall.scale.set(R, R * 0.55, R); root.add(wall);
  const bands = [0.18, 0.36, 0.55].map((h, i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 4, 64, Math.PI * 1.3).rotateX(Math.PI / 2), glowMat(white, null));
    m.position.y = R * h; m.scale.setScalar(R * (0.95 - i * 0.18)); root.add(m); return m;
  });
  const N = 140, pos = new Float32Array(N * 3), seed = Array.from({ length: N }, (_, i) => [((i * 0.618) % 1), ((i * 0.377) % 1), ((i * 0.733) % 1)]);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const flakes = new THREE.Points(geo, pointsMat(new THREE.Color(0xdff3ff), Math.max(0.6, R * 0.045))); root.add(flakes);
  return {
    root,
    tick(t, k) {
      op(wall, 0.1 * k); wall.rotation.y = t * 0.6;
      bands.forEach((b, i) => { b.rotation.y = -t * (1.4 + i * 0.5); op(b, (0.35 - i * 0.07) * k); });
      for (let i = 0; i < N; i++) {
        const [a0, r0, h0] = seed[i];
        const ph = (h0 + t * (0.35 + a0 * 0.3)) % 1;              // 위에서 아래로
        const a = a0 * Math.PI * 2 + t * (1.2 + r0);              // 원을 돌며
        const rr = R * (0.12 + 0.85 * Math.sqrt(r0));
        pos[i * 3] = Math.cos(a) * rr; pos[i * 3 + 1] = R * 0.6 * (1 - ph) + 0.2; pos[i * 3 + 2] = Math.sin(a) * rr;
      }
      geo.attributes.position.needsUpdate = true;
      op(flakes, 0.85 * k);
    },
  };
}

/* ───── 빙판 사냥터 ───── */
function hunt(x: number, z: number, R: number, ground: Ground): Vis {
  const sh = S(); const root = new THREE.Group(); root.position.set(x, ground(x, z), z);
  const ice = new THREE.Color(0xbfe6ff), pale = new THREE.Color(0xeef8ff);
  const shardGeo = new THREE.ConeGeometry(1, 1, 5, 1).translate(0, 0.5, 0);
  const shards: Array<{ m: THREE.Mesh; h: number; d: number }> = [];
  const n = 18;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.sin(i * 7.3) * 0.12;
    const mat0 = new THREE.MeshBasicMaterial({ color: ice, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false });
    const m = new THREE.Mesh(shardGeo, mat0);
    const rr = R * (0.94 + 0.06 * Math.sin(i * 3.1));
    m.position.set(Math.cos(a) * rr, 0, Math.sin(a) * rr);
    m.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);       // 바깥으로 비스듬히
    shards.push({ m, h: R * (0.12 + 0.1 * ((i * 0.618) % 1)), d: (i % 5) * 0.05 }); root.add(m);
  }
  const mist = new THREE.Mesh(sh.col, glowMat(pale, sh.fade)); mist.scale.set(R, R * 0.12, R); root.add(mist);
  return {
    root,
    tick(t, k) {
      for (const s of shards) {
        const g = easeOut(clamp01(k * 1.4 - s.d));
        s.m.scale.set(s.h * 0.18 * g + 0.001, s.h * g + 0.001, s.h * 0.18 * g + 0.001);
        op(s.m, 0.55 * g);
      }
      op(mist, (0.12 + 0.03 * Math.sin(t * 1.7)) * k); mist.rotation.y = t * 0.2;
    },
  };
}

/* ───── 서리 성소 ───── */
function sanctum(x: number, z: number, R: number, ground: Ground): Vis {
  const sh = S(); const root = new THREE.Group(); root.position.set(x, ground(x, z), z);
  const teal = new THREE.Color(0x8ff0dc), pale = new THREE.Color(0xd8fff6);
  const ring = new THREE.Group(); root.add(ring);
  const crystalGeo = new THREE.OctahedronGeometry(1, 0).scale(0.35, 1, 0.35);
  const crystals = Array.from({ length: 6 }, (_, i) => {
    const m = new THREE.Mesh(crystalGeo, new THREE.MeshBasicMaterial({ color: teal, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
    const a = (i / 6) * Math.PI * 2;
    m.position.set(Math.cos(a) * R * 0.72, 0, Math.sin(a) * R * 0.72); ring.add(m); return m;
  });
  const dome = new THREE.Mesh(sh.dome, glowMat(teal, null, THREE.BackSide)); dome.scale.set(R, R * 0.45, R); root.add(dome);
  const rim = new THREE.Mesh(sh.thin, glowMat(pale)); rim.position.y = 0.15; rim.scale.setScalar(R); root.add(rim);
  return {
    root,
    tick(t, k) {
      ring.rotation.y = t * 0.25;
      const g = easeOut(k);
      crystals.forEach((m, i) => {
        const s = R * 0.1 * g;
        m.scale.setScalar(Math.max(0.001, s));
        m.position.y = R * 0.14 + Math.sin(t * 1.3 + i) * R * 0.025;
        m.rotation.y = t * 0.8 + i;
        op(m, 0.6 * g);
      });
      op(dome, 0.07 * g); op(rim, 0.5 * g);
    },
  };
}

/* ───── 결투장 ───── */
function duel(x: number, z: number, R: number, ground: Ground): Vis {
  const sh = S(); const root = new THREE.Group(); root.position.set(x, ground(x, z), z);
  const gold = new THREE.Color(0xffb347), pale = new THREE.Color(0xffe6b8);
  const fence = new THREE.Mesh(sh.col, glowMat(gold, sh.fade)); fence.scale.set(R, R * 0.16, R); root.add(fence);
  const n = 10;
  const pillars = Array.from({ length: n }, (_, i) => {
    const m = new THREE.Mesh(sh.col, glowMat(pale, sh.fade));
    const a = (i / n) * Math.PI * 2;
    m.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); root.add(m); return m;
  });
  return {
    root,
    tick(t, k, left) {
      const blink = left < 2 ? 0.55 + 0.45 * Math.sin(t * 18) : 1;
      const g = easeOut(k);
      op(fence, 0.24 * g * blink); fence.rotation.y = t * 0.3;
      pillars.forEach((m, i) => {
        const h = R * (0.45 + 0.06 * Math.sin(t * 2 + i * 1.3)) * g;
        m.scale.set(R * 0.04, Math.max(0.01, h), R * 0.04);
        op(m, 0.7 * g * blink);
      });
    },
  };
}

/* ───── 일식 ───── */
function eclipse(x: number, z: number, R: number, ground: Ground): Vis {
  const sh = S(); const root = new THREE.Group(); root.position.set(x, ground(x, z), z);
  const amber = new THREE.Color(0xffb04a);
  const H = Math.max(7, R * 0.5); // (5.31.1) 너무 높으면 화면 위로 잘려 낮춘다
  const disc = new THREE.Mesh(sh.disc, new THREE.MeshBasicMaterial({ color: 0x07050c, transparent: true, opacity: 0, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  disc.position.y = H; disc.renderOrder = 8; root.add(disc);
  const corona = new THREE.Mesh(sh.disc, glowMat(amber, sh.soft)); corona.position.y = H - 0.05; corona.renderOrder = 7; root.add(corona); // 더하기 빛이 검은 원반 위에 덮이지 않게 먼저, 바닥 그림 층(4)보다는 뒤에 그린다
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1, 0.04, 6, 64).rotateX(Math.PI / 2), glowMat(amber, null)); halo.position.y = H; halo.renderOrder = 9; root.add(halo);
  const gloom = new THREE.Mesh(sh.col, new THREE.MeshBasicMaterial({ color: 0x0b0814, map: sh.fade, transparent: true, opacity: 0, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  gloom.scale.set(R, H, R); root.add(gloom);
  return {
    root,
    tick(t, k) {
      const g = easeOut(k), r = R * 0.16;
      disc.scale.setScalar(Math.max(0.01, r * 1.12 * g)); mat(disc).opacity = g;
      corona.scale.setScalar(Math.max(0.01, r * (2.1 + 0.15 * Math.sin(t * 2.2)) * g)); op(corona, 0.5 * g);
      halo.scale.setScalar(Math.max(0.01, r * 1.08 * g)); op(halo, 0.9 * g);
      mat(gloom).opacity = 0.24 * g;
    },
  };
}

const MAKERS: Record<Kind, (x: number, z: number, R: number, ground: Ground) => Vis> = { blizzard, hunt, sanctum, duel, eclipse };

/** 상태에서 장치 하나를 읽어 (자리 · 반지름 · 남은 시간 · 지속) 을 돌려준다 */
function read(s: BattleState, who: ReturnType<typeof mechanicOwners>[number], kind: Kind): { x: number; y: number; R: number; until: number; dur: number; move?: boolean } | null {
  const ms = mstate(s, who), m = mechanicOf(s, who);
  if (!m) return null;
  switch (kind) {
    case 'blizzard': { const e = ms.blizzard; return m.type === 'blizzard' && e ? { x: e.x, y: e.y, R: m.radius, until: e.until, dur: e.from !== undefined ? e.until - e.from : m.duration } : null; }
    case 'hunt': { const e = ms.hunt; return m.type === 'iceHunt' && e ? { x: e.x, y: e.y, R: m.radius, until: e.until, dur: m.duration } : null; }
    case 'sanctum': { const e = ms.sanctum; return m.type === 'frostSanctum' && e ? { x: e.x, y: e.y, R: m.radius, until: e.until, dur: m.duration } : null; }
    case 'duel': { const e = ms.duel; return m.type === 'duel' && e && !e.hunt ? { // 벨로 「사냥 선포」 낙인은 결투장을 세우지 않는다
      x: e.center.x, y: e.center.y, R: m.arenaRadius, until: e.until, dur: m.duration } : null; }
    // 녹스 교리: 반지름(r)·지속(from)이 다르고, 「그늘 사냥」은 적을 따라 움직인다(move)
    case 'eclipse': { const e = ms.eclipse; return m.type === 'eclipse' && e ? { x: e.x, y: e.y, R: e.r ?? m.radius, until: e.until, dur: e.from !== undefined ? e.until - e.from : m.duration, move: e.from !== undefined } : null; }
  }
}

export class MechVfx {
  readonly group = new THREE.Group();
  private live = new Map<string, Vis>();
  busy(): boolean { return this.live.size > 0; }
  /** 이 상태에 그릴 장치가 있는가 (없으면 update 를 건너뛰어도 된다) */
  static wants(s: BattleState): boolean {
    for (const who of mechanicOwners(s)) {
      const ms = mstate(s, who);
      if (ms.blizzard || ms.hunt || ms.sanctum || ms.duel || ms.eclipse) return true;
    }
    return false;
  }
  update(s: BattleState, ground: Ground): void {
    const t = s.time, seen = new Set<string>();
    for (const who of mechanicOwners(s)) {
      for (const kind of Object.keys(MAKERS) as Kind[]) {
        const e = read(s, who, kind);
        if (!e || e.until <= t) continue;
        // 보레아 「눈보라 행군」·린네아 「행진 성소」 교리: 눈보라·성소가 움직이므로 자리는 열쇠에 넣지 않고 매번 옮긴다
        const key = `${who}:${kind}:${Math.round(e.until * 10)}`;
        seen.add(key);
        let v = this.live.get(key);
        if (!v) { v = MAKERS[kind](e.x * K, e.y * K, e.R * K, ground); drapeFlat(v.root); this.live.set(key, v); this.group.add(v.root); }
        else if (kind === 'blizzard') { const x = e.x * K, z = e.y * K; if (v.root.position.x !== x || v.root.position.z !== z) v.root.position.set(x, ground(x, z), z); }
        else if (Math.abs(v.root.position.x - e.x * K) > 1e-3 || Math.abs(v.root.position.z - e.y * K) > 1e-3) v.root.position.set(e.x * K, ground(e.x * K, e.y * K), e.y * K);
        const left = e.until - t;
        const k = clamp01((t - (e.until - e.dur)) / 0.5) * clamp01(left / 0.6);
        v.tick(t, k, left);
      }
    }
    for (const [key, v] of this.live) {
      if (seen.has(key)) continue;
      this.group.remove(v.root);
      const shared = new Set<unknown>(Object.values(S()));
      v.root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.material && !Array.isArray(mesh.material)) (mesh.material as THREE.Material).dispose();
        if (mesh.geometry && !shared.has(mesh.geometry)) mesh.geometry.dispose();
      });
      this.live.delete(key);
    }
  }
}

/* ───── 5.30.1 바닥 그림만 있던 것들의 입체 모양 ─────
 *  - 아르케 「알 낳기」 교리의 알: 젖은 상아빛 알, 깰 때가 다가오면 부풀고 속이 연두빛으로 맥동한다
 *  - 그리트 「재조립」 잔해: 쓰러진 자리의 고철 조각 무더기, 오래될수록 가라앉는다
 * 수가 많을 수 있어 한 번에 그리는 묶음(InstancedMesh)으로 그린다. */
const EGG_MAX = 24, WRECK_MAX = 48, WRECK_BITS = 4;
const dummy = new THREE.Object3D();
const tint = new THREE.Color();

export class PileVfx {
  readonly group = new THREE.Group();
  private eggs: THREE.InstancedMesh;
  private bits: THREE.InstancedMesh;
  constructor(private hatch: number) {
    // (5.31.2) 빛나는 사탕처럼 보이던 것을 고쳐, 젖은 막이 낀 어두운 생체 알로: 바탕을 어둡게, 표면은 매끈하게, 빛은 깰 때만
    const eggMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.15, emissive: new THREE.Color(0x3c8a22), emissiveIntensity: 0 });
    this.eggs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10).scale(1, 1.3, 1), eggMat, EGG_MAX);
    this.eggs.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(EGG_MAX * 3), 3);
    const bitMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, metalness: 0.3, emissive: new THREE.Color(0xff7a1a), emissiveIntensity: 0.25 });
    this.bits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.5, 0.7), bitMat, WRECK_MAX * WRECK_BITS);
    this.bits.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(WRECK_MAX * WRECK_BITS * 3), 3);
    for (const m of [this.eggs, this.bits]) { m.count = 0; m.frustumCulled = false; m.castShadow = true; this.group.add(m); }
  }
  static wants(s: BattleState): boolean {
    if (s.arcEggs?.length) return true;
    for (const who of mechanicOwners(s)) if (mstate(s, who).wrecks?.length) return true;
    return false;
  }
  update(s: BattleState, ground: Ground): void {
    const t = s.time;
    // 알
    let n = 0;
    let glow = 0;
    for (const e of s.arcEggs ?? []) {
      if (n >= EGG_MAX) break;
      const k = clamp01(1 - (e.at - t) / this.hatch);                   // 0 → 1 (깰 때)
      const pop = easeOut(clamp01((t - e.born) / 0.4));
      const beat = 0.5 + 0.5 * Math.sin(t * (3 + k * 9) + e.x);
      const r = (0.42 + k * 0.16 + beat * k * 0.08) * pop;
      const x = e.x * K, z = e.y * K;
      dummy.position.set(x, ground(x, z) + r * 1.15, z);
      dummy.rotation.set(Math.sin(e.x) * 0.25, e.y, Math.cos(e.y) * 0.25);
      dummy.scale.setScalar(Math.max(0.001, r));
      dummy.updateMatrix(); this.eggs.setMatrixAt(n, dummy.matrix);
      tint.setRGB(0.26, 0.22, 0.13).lerp(new THREE.Color(0.22, 0.36, 0.12), 0.4 * k * beat); // 칙칙한 상아·이끼빛
      this.eggs.setColorAt(n, tint);
      glow = Math.max(glow, k * beat);
      n++;
    }
    this.eggs.count = n;
    (this.eggs.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.1 + 0.18 * glow * glow; // 갓 낳은 알은 빛이 없고, 깰 때가 되어야 속이 맥동한다
    this.eggs.instanceMatrix.needsUpdate = true; if (this.eggs.instanceColor) this.eggs.instanceColor.needsUpdate = true;
    // 고철 잔해
    let b = 0;
    for (const who of mechanicOwners(s)) {
      for (const w of mstate(s, who).wrecks ?? []) {
        if (b >= WRECK_MAX * WRECK_BITS) break;
        const age = t - w.at;
        const fade = Math.max(0.35, 1 - age / 60);
        const x0 = w.pos.x * K, z0 = w.pos.y * K;
        // 그리트 「재기동」 교리: 일어설 때가 다가오면 쇳조각이 떨며 한데 모인다
        //   「고철 지뢰」 교리: 불이 붙은 잔해는 터지기 전에 떤다
        const rk = w.rise !== undefined ? clamp01(1 - (w.rise - t) / Math.max(0.1, w.rise - w.at)) : w.boom !== undefined ? 0.4 + 0.6 * clamp01(1 - (w.boom - t) / 0.6) : 0;
        for (let i = 0; i < WRECK_BITS; i++) {
          const a = w.at * 3.1 + i * 2.2 + rk * Math.sin(t * 34 + i * 1.7) * 0.25, d = (i === 0 ? 0 : 0.35 + i * 0.32) * (1 - rk * 0.6);
          const x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d;
          const sz = (i === 0 ? 1.9 : 1.45 - i * 0.22) * fade; // (5.31.1) 눈 위에서 잘 안 보여 키움
          dummy.position.set(x, ground(x, z) + sz * (i === 0 ? 0.3 : 0.2), z);
          dummy.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a * 1.7) * 0.4);
          dummy.scale.setScalar(Math.max(0.001, sz));
          dummy.updateMatrix(); this.bits.setMatrixAt(b, dummy.matrix);
          if (i % 2) tint.setRGB(0.34, 0.17, 0.08); else tint.setRGB(0.12, 0.11, 0.1); // 녹슨 판과 검은 쇳덩이를 번갈아
          tint.multiplyScalar(0.85 + 0.3 * ((i * 0.37) % 1));
          this.bits.setColorAt(b, tint);
          b++;
        }
      }
    }
    this.bits.count = b;
    (this.bits.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.12 + 0.08 * Math.sin(t * 3); // 식어 가는 불씨
    this.bits.instanceMatrix.needsUpdate = true; if (this.bits.instanceColor) this.bits.instanceColor.needsUpdate = true;
  }
}
