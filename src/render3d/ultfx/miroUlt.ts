/**
 * 5.26 미로 궁극기 「접힌 저편」 입체 연출 (그림만: 보내기·돌려보내기는 엔진 rift.ts 그대로 읽는다)
 *
 *  · 찢김    : 고른 자리 위 하늘에 세로로 갈라진 틈(속은 별빛 어둠, 가장자리는 청록 빛)이 쩍 벌어진다.
 *              둘레에는 빛 장막이 땅에서 솟아 안쪽으로 접히듯 오므라들고, 바닥 고리 셋이 차례로 가운데로 빨려 든다.
 *  · 빨려 듦 : 보내진 적 자리마다 청록 혼(늘어진 빛)이 나선을 그리며 틈 속으로 끌려 들어가 작아진다.
 *  · 떠 있음 : 적이 저편에 있는 동안 틈은 반쯤 닫힌 채 공중에 떠서 숨 쉬듯 일렁이고, 갇힌 수만큼 빛 조각이 둘레를 돈다.
 *              돌아올 때가 가까울수록 빨리 떨린다.
 *  · 돌아옴  : 돌아오는 적마다 그 자리에 작은 틈이 번쩍 열렸다 닫히며 빛 조각이 튄다. 모두 돌아오면 큰 틈이 탁 닫힌다.
 *
 * 엔진에서 읽는 것: s.effects 의 kind 'banish'(ult) 효과(pos·radius·pulled·elapsed), 유닛의 riftHeld.banish(from)·releaseAt.
 */
import * as THREE from 'three';
import type { ActiveEffectState, BattleState } from '../../engine/types';
import { K, S, clamp01, easeOut, glowMat } from '../skillVfx';
import type { UltVfx, VfxCtx } from './types';
import { Clock, Sparks, canvasTex, rimDot, softDot } from './sparks';

const CYAN = new THREE.Color(0x7fe9ff);
const PALE = new THREE.Color(0xdffbff);
const VIOLET = new THREE.Color(0x8a7cff);
/** 보통 섞기 알갱이 색 (눈밭에서도 색이 남게 채도를 높이고, 어두운 바닥에선 1 넘는 값으로 빛나게) */
const P_CYAN = new THREE.Color(0.1, 1.0, 1.9);
const P_VIOLET = new THREE.Color(0.7, 0.35, 1.9);
const P_PALE = new THREE.Color(0.75, 1.3, 1.9);
const P_DEEP = new THREE.Color(0.15, 0.3, 1.6);

/** 한꺼번에 그릴 수 있는 시전 수 (플레이어 + AI 아군) */
const CASTS = 3;
/** 빨려 드는 혼 칸 수 */
const GHOSTS = 24;
/** 돌아올 때 열리는 작은 틈 칸 수 */
const POPS = 16;
/** 찢김이 다 벌어지는 시간 · 빨려 드는 시간 */
const TEAR_T = 0.35;
const PULL_T = 1.2;

/** 갈라진 틈 그림: 들쭉날쭉한 세로 눈 모양. 속은 어둔 남빛과 별, 가장자리는 흰 청록 */
function seamTex(): THREE.Texture | null {
  return canvasTex(128, 512, (g) => {
    const W = 128, H = 512, cx = W / 2;
    const pts: Array<[number, number]> = [];
    const N = 28;
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    // 오른쪽 가장자리(위→아래), 왼쪽 가장자리(아래→위)
    for (let i = 0; i <= N; i++) { const f = i / N, w = Math.sin(f * Math.PI) ** 0.8 * W * 0.36; pts.push([cx + w * (0.7 + rnd() * 0.5), 8 + f * (H - 16)]); }
    for (let i = N; i >= 0; i--) { const f = i / N, w = Math.sin(f * Math.PI) ** 0.8 * W * 0.36; pts.push([cx - w * (0.7 + rnd() * 0.5), 8 + f * (H - 16)]); }
    const path = () => { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
    // 바깥 빛
    g.save(); g.shadowColor = 'rgba(127,233,255,1)'; g.shadowBlur = 22; g.strokeStyle = 'rgba(127,233,255,0.9)'; g.lineWidth = 10; path(); g.stroke(); g.restore();
    // 속: 어둔 남빛
    const gr = g.createLinearGradient(0, 0, W, 0);
    gr.addColorStop(0, 'rgba(10,14,60,1)'); gr.addColorStop(0.5, 'rgba(2,3,18,1)'); gr.addColorStop(1, 'rgba(10,14,60,1)');
    g.fillStyle = gr; path(); g.fill();
    // 별
    g.save(); path(); g.clip();
    for (let i = 0; i < 70; i++) {
      const x = cx + (rnd() - 0.5) * W * 0.6, y = 20 + rnd() * (H - 40), r = rnd() < 0.15 ? 2.2 : 1.1;
      g.fillStyle = rnd() < 0.5 ? 'rgba(200,240,255,0.95)' : 'rgba(160,140,255,0.9)';
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    // 속 소용돌이 줄
    g.strokeStyle = 'rgba(110,120,255,0.35)'; g.lineWidth = 2;
    for (let k = 0; k < 6; k++) { g.beginPath(); for (let y = 30; y < H - 30; y += 8) { const x = cx + Math.sin(y * 0.03 + k) * W * 0.12 * Math.sin((y / H) * Math.PI); if (y === 30) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); }
    g.restore();
    // 가장자리 흰 심
    g.strokeStyle = 'rgba(235,252,255,1)'; g.lineWidth = 3.2; path(); g.stroke();
  });
}

/** 바닥 고리 그림: 가는 테와 안쪽으로 번지는 빛 */
function foldRingTex(): THREE.Texture | null {
  return canvasTex(256, 256, (g) => {
    const c = 128;
    const gr = g.createRadialGradient(c, c, c * 0.6, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.25)'); gr.addColorStop(0.93, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    // 접힌 금 (짧은 각진 줄)
    g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      g.beginPath(); g.moveTo(c + Math.cos(a) * c * 0.92, c + Math.sin(a) * c * 0.92);
      g.lineTo(c + Math.cos(a + 0.05) * c * 0.78, c + Math.sin(a + 0.05) * c * 0.78); g.stroke();
    }
  });
}

/** 큰 틈 하나 (시전 하나) */
class Cast {
  readonly root = new THREE.Group();
  live = false;
  id = -1;
  x = 0; z = 0; y0 = 0; R = 0;
  /** 시전 시각(전투 시간) */
  t0 = 0;
  /** 다른 차원에 가 있는 적 */
  held: Array<{ uid: number; fx: number; fz: number; rel: number; done: boolean }> = [];
  pulled: Array<{ x: number; z: number; a: number; r: number }> = [];
  /** 큰 틈이 닫히기 시작한 때 (-1: 아직) */
  closeAt = -1;
  readonly seam: THREE.Mesh; readonly seamGlow: THREE.Mesh; readonly curtain: THREE.Mesh; readonly curtain2: THREE.Mesh;
  readonly rings: THREE.Mesh[] = []; readonly flash: THREE.Mesh; readonly core: THREE.Mesh; readonly beam: THREE.Mesh;
  readonly shards: THREE.InstancedMesh;
  constructor(seamT: THREE.Texture | null, ringT: THREE.Texture | null, dot: THREE.Texture | null, shardGeo: THREE.BufferGeometry) {
    const sh = S();
    this.seam = new THREE.Mesh(sh.plane, new THREE.MeshBasicMaterial({ map: seamT, color: new THREE.Color(1.25, 1.7, 2.1), transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
    this.seam.renderOrder = 8;
    this.seamGlow = new THREE.Mesh(sh.plane, glowMat(CYAN.clone().multiplyScalar(1.2), dot));
    (this.seamGlow.material as THREE.Material).depthTest = false; this.seamGlow.renderOrder = 7;
    this.curtain = new THREE.Mesh(sh.col, glowMat(CYAN.clone().multiplyScalar(1.6), sh.fade));
    this.curtain2 = new THREE.Mesh(sh.col, glowMat(VIOLET.clone().multiplyScalar(1.4), sh.fade));
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(sh.disc, glowMat(i === 1 ? PALE.clone().multiplyScalar(1.6) : CYAN.clone().multiplyScalar(2), ringT));
      m.material.depthTest = false; m.renderOrder = 5;
      this.rings.push(m);
    }
    this.flash = new THREE.Mesh(sh.disc, glowMat(PALE.clone().multiplyScalar(2), sh.soft));
    (this.flash.material as THREE.Material).depthTest = false; this.flash.renderOrder = 5;
    this.core = new THREE.Mesh(sh.ball, glowMat(PALE.clone().multiplyScalar(3), null));
    this.beam = new THREE.Mesh(sh.col, glowMat(CYAN.clone().multiplyScalar(1.5), sh.fade));
    const sm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 1.1, 2.0), transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, toneMapped: false, fog: false });
    this.shards = new THREE.InstancedMesh(shardGeo, sm, 24);
    this.shards.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shards.frustumCulled = false; this.shards.count = 0; this.shards.renderOrder = 8;
    this.root.add(this.curtain, this.curtain2, ...this.rings, this.flash, this.beam, this.seamGlow, this.seam, this.core, this.shards);
    this.root.visible = false;
  }
}

/** 빨려 드는 혼 */
interface Ghost { live: boolean; cast: Cast | null; sx: number; sz: number; sy: number; a0: number; r0: number; delay: number; mesh: THREE.Mesh }
/** 돌아올 때의 작은 틈 */
interface Pop { live: boolean; x: number; y: number; z: number; t: number; seam: THREE.Mesh; ring: THREE.Mesh }

const _m4 = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

export function makeMiroUlt(): UltVfx {
  const group = new THREE.Group();
  const seamT = seamTex(), ringT = foldRingTex(), dot = softDot(), wisp = rimDot('rgba(6,8,36,0.95)', 'rgba(127,233,255,1)');
  const shardGeo = new THREE.OctahedronGeometry(1, 0).scale(0.22, 0.7, 0.22);
  const casts: Cast[] = [];
  for (let i = 0; i < CASTS; i++) { const c = new Cast(seamT, ringT, dot, shardGeo); casts.push(c); group.add(c.root); }
  const sh = S();
  const ghosts: Ghost[] = [];
  for (let i = 0; i < GHOSTS; i++) {
    // 빨려 드는 혼: 속은 어둡고 테가 빛난다 (보통 섞기: 밝은 눈밭에서도 보인다)
    const m = new THREE.Mesh(sh.plane, new THREE.MeshBasicMaterial({ map: wisp, color: new THREE.Color(0.8, 1.4, 1.9), transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
    m.renderOrder = 7; m.visible = false;
    group.add(m);
    ghosts.push({ live: false, cast: null, sx: 0, sz: 0, sy: 0, a0: 0, r0: 0, delay: 0, mesh: m });
  }
  const pops: Pop[] = [];
  for (let i = 0; i < POPS; i++) {
    const seam = new THREE.Mesh(sh.plane, new THREE.MeshBasicMaterial({ map: seamT, color: new THREE.Color(1.6, 2.2, 2.6), transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
    seam.renderOrder = 8;
    const ring = new THREE.Mesh(sh.disc, glowMat(CYAN.clone().multiplyScalar(2.2), ringT));
    ring.material.depthTest = false; ring.renderOrder = 5;
    seam.visible = ring.visible = false;
    group.add(seam, ring);
    pops.push({ live: false, x: 0, y: 0, z: 0, t: 0, seam, ring });
  }
  const sparks = new Sparks(360, dot, false);
  group.add(sparks.mesh);
  const clock = new Clock();
  const seen = new Set<number>();
  let busy = false;

  const vfx: UltVfx = {
    group, kick: 0,
    update(s: BattleState, ctx: VfxCtx) {
      // 할 일이 있는가: 새 접힌 저편 효과, 또는 그리는 중
      let fresh: ActiveEffectState | null = null;
      for (const e of s.effects) if (e.effect.kind === 'banish' && e.ult && e.ticks > 0 && !seen.has(e.id)) { fresh = e; break; }
      if (!fresh && !busy) { clock.reset(); return; }
      const dt = clock.step(s.time);
      const t = s.time, cam = ctx.camera;
      const heavy = ctx.heavy;
      lastTime = t;
      while (fresh) {
        seen.add(fresh.id);
        start(fresh, s, ctx);
        fresh = null;
        for (const e of s.effects) if (e.effect.kind === 'banish' && e.ult && e.ticks > 0 && !seen.has(e.id)) { fresh = e; break; }
      }
      if (seen.size > 64) { const keep = new Set(s.effects.map((e) => e.id)); for (const id of seen) if (!keep.has(id)) seen.delete(id); }

      let any = false;
      for (const c of casts) {
        if (!c.live) continue;
        any = true;
        const age = t - c.t0;
        // 적이 돌아왔는가
        let left = 0, nextRel = Infinity;
        for (const h of c.held) {
          if (h.done) continue;
          const u = s.units.find((x) => x.uid === h.uid);
          const away = !!u && u.hp > 0 && !!u.riftHeld?.banish;
          if (away) { left++; nextRel = Math.min(nextRel, u!.riftHeld!.releaseAt); continue; }
          h.done = true;
          const x = u ? u.pos.x * K : h.fx, z = u ? u.pos.y * K : h.fz;
          pop(x, z, ctx, heavy);
        }
        if (left === 0 && c.closeAt < 0 && age > PULL_T + 0.1) { c.closeAt = t; vfx.kick += 0.35; burst(c, heavy); }
        draw(c, age, left, nextRel, t, ctx, heavy, dt);
      }
      // 혼
      for (const g of ghosts) {
        if (!g.live || !g.cast) continue;
        any = true;
        const c = g.cast;
        const k = (t - c.t0 - g.delay) / PULL_T;
        if (k < 0) { g.mesh.visible = false; continue; }
        if (k >= 1) { g.live = false; g.mesh.visible = false; continue; }
        const e = k * k;                                  // 처음엔 느리게, 갈수록 빨리 빨려 든다
        const a = g.a0 + e * 5.5;
        const r = g.r0 * (1 - e);
        const tx = c.x + Math.cos(a) * r, tz = c.z + Math.sin(a) * r;
        const ty = g.sy + (c.y0 + 7 - g.sy) * e;
        g.mesh.visible = true;
        g.mesh.position.set(tx, ty, tz);
        g.mesh.quaternion.copy(cam.quaternion);
        const sz = 4 * (1 - e * 0.8);
        g.mesh.scale.set(sz, sz * (1 + 2.5 * e), 1);
        (g.mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(1, k * 6) * (1 - e * 0.5);
        if (dt > 0 && Math.random() < (heavy ? 0.9 : 0.45)) sparks.emit(tx, ty, tz, 0, 0.4, 0, 0.45, 0.9, P_CYAN, 1);
      }
      // 작은 틈
      for (const p of pops) {
        if (!p.live) continue;
        any = true;
        const a = t - p.t;
        if (a > 1.1 || a < 0) { p.live = false; p.seam.visible = p.ring.visible = false; continue; }
        const open = a < 0.12 ? easeOut(a / 0.12) : clamp01(1 - (a - 0.25) / 0.6);
        p.seam.visible = open > 0.01;
        p.seam.position.set(p.x, p.y + 2.0, p.z);
        p.seam.quaternion.copy(cam.quaternion);
        p.seam.scale.set(2.0 * open, 4.8 * (0.6 + 0.4 * open), 1);
        (p.seam.material as THREE.MeshBasicMaterial).opacity = open;
        const rk = clamp01(a / 0.6);
        p.ring.visible = true;
        p.ring.position.set(p.x, p.y + 0.08, p.z);
        p.ring.scale.setScalar(0.6 + 3.2 * easeOut(rk));
        (p.ring.material as THREE.MeshBasicMaterial).opacity = (1 - rk) * 0.9;
      }
      sparks.tick(dt, cam);
      if (sparks.live) any = true;
      busy = any;
    },
    dispose() {
      seamT?.dispose(); ringT?.dispose(); dot?.dispose(); wisp?.dispose(); shardGeo.dispose();
      sparks.dispose();
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.material) (m.material as THREE.Material).dispose();
        if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
      });
    },
  };

  function start(e: ActiveEffectState, s: BattleState, ctx: VfxCtx): void {
    const c = casts.find((q) => !q.live) ?? casts.reduce((a, b) => (a.t0 < b.t0 ? a : b));
    const fx = e.effect.kind === 'banish' ? e.effect : null;
    if (!fx) return;
    c.live = true; c.id = e.id;
    c.x = e.pos.x * K; c.z = e.pos.y * K; c.y0 = ctx.ground(c.x, c.z); c.R = fx.radius * K;
    c.t0 = s.time - e.elapsed; c.closeAt = -1;
    c.root.visible = true;
    c.held.length = 0;
    const r2 = (fx.radius + 40) ** 2;
    for (const u of s.units) {
      const b = u.riftHeld?.banish;
      if (!b || u.hp <= 0) continue;
      if ((b.from.x - e.pos.x) ** 2 + (b.from.y - e.pos.y) ** 2 > r2) continue;
      if (casts.some((o) => o !== c && o.live && o.held.some((h) => h.uid === u.uid))) continue;
      c.held.push({ uid: u.uid, fx: b.from.x * K, fz: b.from.y * K, rel: u.riftHeld!.releaseAt, done: false });
    }
    // 빨려 드는 혼: 엔진이 적어 둔 pulled (없으면 지금 보낸 적 자리)
    const src = e.pulled?.length ? e.pulled.map((p) => ({ x: p.x * K, z: p.y * K })) : c.held.map((h) => ({ x: h.fx, z: h.fz }));
    let gi = 0;
    for (let i = 0; i < src.length; i++) {
      while (gi < GHOSTS && ghosts[gi].live) gi++;
      if (gi >= GHOSTS) break;
      const g = ghosts[gi];
      const dx = src[i].x - c.x, dz = src[i].z - c.z;
      g.live = true; g.cast = c; g.sx = src[i].x; g.sz = src[i].z; g.sy = ctx.ground(g.sx, g.sz) + 1.2;
      g.a0 = Math.atan2(dz, dx); g.r0 = Math.hypot(dx, dz); g.delay = Math.min(0.35, (g.r0 / Math.max(1, c.R)) * 0.3);
      // 그 자리에서 튀는 빛
      const n = ctx.heavy ? 10 : 5;
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2;
        sparks.emit(g.sx, g.sy, g.sz, Math.cos(a) * 3, 2 + Math.random() * 4, Math.sin(a) * 3, 0.5, 0.8, P_PALE, 1, 6, 1.5);
      }
    }
    // 찢기는 순간
    vfx.kick += 0.5;
    const n = ctx.heavy ? 70 : 35;
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, sp = 6 + Math.random() * 16;
      sparks.emit(c.x, c.y0 + 7 + (Math.random() - 0.5) * 8, c.z, Math.cos(a) * sp, (Math.random() - 0.3) * 6, Math.sin(a) * sp, 0.7 + Math.random() * 0.4, 1.1, k % 3 ? P_CYAN : P_VIOLET, 1, 0, 2.5, 1);
    }
    busy = true;
  }

  function pop(x: number, z: number, ctx: VfxCtx, heavy: boolean): void {
    const p = pops.find((q) => !q.live) ?? pops[0];
    p.live = true; p.x = x; p.z = z; p.y = ctx.ground(x, z); p.t = lastTime;
    vfx.kick = Math.min(1, vfx.kick + 0.06);
    const n = heavy ? 14 : 7;
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, sp = 4 + Math.random() * 7;
      sparks.emit(x, p.y + 1.5, z, Math.cos(a) * sp, 1 + Math.random() * 5, Math.sin(a) * sp, 0.55, 0.9, k % 2 ? P_CYAN : P_PALE, 1, 8, 1.8, 1);
    }
  }

  function burst(c: Cast, heavy: boolean): void {
    const n = heavy ? 60 : 30;
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, sp = 8 + Math.random() * 14;
      sparks.emit(c.x, c.y0 + 7, c.z, Math.cos(a) * sp, (Math.random() - 0.5) * 8, Math.sin(a) * sp, 0.6, 1.1, k % 2 ? P_PALE : P_CYAN, 1, 0, 2.5, 1);
    }
  }

  let lastTime = 0;
  function draw(c: Cast, age: number, left: number, nextRel: number, t: number, ctx: VfxCtx, heavy: boolean, dt: number): void {
    const cam = ctx.camera;
    const Y = c.y0 + 7;
    // 큰 틈: 벌어짐 → (빨려 든 뒤) 반쯤 닫혀 떠 있음 → 닫힘
    const openIn = easeOut(clamp01(age / TEAR_T));
    const settle = clamp01((age - PULL_T) / 0.5);
    let w = openIn * (1 - 0.35 * settle), h = 18 - 5 * settle;
    let op = 1;
    const remain = Number.isFinite(nextRel) ? nextRel - t : 99;
    const urgency = clamp01(1 - remain / 2.5);
    if (c.closeAt < 0) w *= 1 + Math.sin(t * (3 + urgency * 22)) * (0.06 + urgency * 0.18);
    if (c.closeAt >= 0) {
      const a = t - c.closeAt;
      const k = clamp01(a / 0.25);
      w *= 1 - k; h *= 1 + k * 0.3; op = 1 - clamp01((a - 0.15) / 0.3);
      if (a > 1.0) { c.live = false; c.root.visible = false; return; }
    }
    if (c.held.length === 0 && age > 3) { c.live = false; c.root.visible = false; return; }
    c.seam.position.set(c.x, Y, c.z);
    c.seam.quaternion.copy(cam.quaternion);
    c.seam.scale.set(Math.max(0.01, 8.5 * w), h, 1);
    (c.seam.material as THREE.MeshBasicMaterial).opacity = op;
    c.seamGlow.position.copy(c.seam.position);
    c.seamGlow.quaternion.copy(cam.quaternion);
    c.seamGlow.scale.set(14 * w + 2, h * 1.5, 1);
    (c.seamGlow.material as THREE.MeshBasicMaterial).opacity = 0.55 * op * (0.8 + 0.2 * Math.sin(t * 5));
    // 가운데 빛 (찢기는 순간 크게)
    const ck = clamp01(1 - age / 0.5);
    c.core.position.set(c.x, Y, c.z);
    c.core.scale.setScalar(0.5 + 3 * ck);
    (c.core.material as THREE.MeshBasicMaterial).opacity = ck * 0.9;
    // 땅에서 틈까지 이어진 가는 빛줄기 (떠 있는 동안)
    c.beam.position.set(c.x, c.y0, c.z);
    c.beam.scale.set(0.35 + 0.15 * Math.sin(t * 7), 7, 0.35 + 0.15 * Math.sin(t * 7));
    (c.beam.material as THREE.MeshBasicMaterial).opacity = 0.5 * op * openIn;
    // 빛 장막: 땅에서 솟아 안쪽으로 접히며 오므라든다
    const fk = clamp01(age / PULL_T);
    const cr = c.R * (1 - 0.92 * easeOut(fk));
    const ch = 9 * Math.sin(Math.min(1, fk * 1.4) * Math.PI) + 0.01;
    c.curtain.visible = c.curtain2.visible = fk < 1;
    c.curtain.position.set(c.x, c.y0 - 0.5, c.z);
    c.curtain.scale.set(cr, ch, cr);
    c.curtain.rotation.y = age * 2;
    (c.curtain.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - fk * 0.5);
    c.curtain2.position.set(c.x, c.y0 - 0.5, c.z);
    c.curtain2.scale.set(cr * 1.06, ch * 0.6, cr * 1.06);
    (c.curtain2.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - fk);
    // 바닥 고리 셋이 차례로 가운데로 빨려 든다 (떠 있는 동안에는 작은 고리가 천천히 돈다)
    for (let i = 0; i < 3; i++) {
      const m = c.rings[i];
      const rk = clamp01((age - i * 0.2) / 0.9);
      const pulling = rk < 1;
      const r = pulling ? c.R * (1 - easeOut(rk)) + 0.6 : 2.5 + i * 1.6 + Math.sin(t * 2 + i) * 0.3;
      const o = pulling ? (rk > 0 ? 0.9 * Math.min(1, rk * 6) : 0) : 0.45 * op * (left > 0 ? 1 : 0);
      m.position.set(c.x, c.y0 + 0.1 + i * 0.02, c.z);
      m.scale.setScalar(r);
      m.rotation.y = (i % 2 ? -1 : 1) * t * 0.8;
      (m.material as THREE.MeshBasicMaterial).opacity = o;
    }
    // 바닥 섬광
    const fl = clamp01(1 - age / 0.6);
    c.flash.position.set(c.x, c.y0 + 0.12, c.z);
    c.flash.scale.setScalar(c.R * (0.4 + 0.8 * (1 - fl)));
    (c.flash.material as THREE.MeshBasicMaterial).opacity = fl * fl * 0.45;
    // 갇힌 수만큼 빛 조각이 틈 둘레를 돈다
    const n = c.closeAt < 0 && age > PULL_T * 0.6 ? Math.min(24, left) : 0;
    for (let i = 0; i < n; i++) {
      const a = (i / Math.max(1, n)) * Math.PI * 2 + t * (1.2 + urgency * 3);
      const rr = 5.5 + Math.sin(t * 2 + i * 1.7) * 1.2;
      _p.set(c.x + Math.cos(a) * rr, Y + Math.sin(t * 1.5 + i) * 3, c.z + Math.sin(a) * rr);
      _q.setFromEuler(_e.set(t * 2 + i, a, 0.4));
      const ss = 2.6 + urgency * 1.2;
      _m4.compose(_p, _q, _s.set(ss, ss, ss));
      c.shards.setMatrixAt(i, _m4);
    }
    c.shards.count = n;
    c.shards.instanceMatrix.needsUpdate = true;
    // 떠 있는 동안 틈에서 이따금 새어 나오는 빛
    if (c.closeAt < 0 && Math.random() < dt * (heavy ? 30 : 14)) {
      const a = Math.random() * Math.PI * 2;
      sparks.emit(c.x + (Math.random() - 0.5) * 2 * w, Y + (Math.random() - 0.5) * h * 0.8, c.z, Math.cos(a) * 1.5, -0.5, Math.sin(a) * 1.5, 1.0, 0.7, Math.random() < 0.5 ? P_CYAN : P_DEEP, 1);
    }
  }

  return vfx;
}
