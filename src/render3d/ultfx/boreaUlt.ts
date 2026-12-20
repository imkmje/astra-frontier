/**
 * 5.27 보레아 궁극기 「빙하기」 입체 연출 (그림만: 느려짐·피해·동결은 엔진 effects 그대로 읽는다)
 *
 *  · 몰아침 : 넓은 원(반지름 400) 위로 눈보라가 소용돌이친다. 눈송이와 바람 자국이 원을 따라 돌며 안쪽으로 감겨 들고,
 *             바닥에는 소용돌이 서리 무늬가 천천히 돌며, 가운데부터 서리 결정 무늬가 바깥으로 번져 나간다.
 *  · 동결   : 장판이 끝나는 순간(엔진의 4초 동결과 같은 때) 가운데에서 하얀 냉기 고리가 퍼지고,
 *             고리가 지나가는 자리마다 땅에서 얼음 송곳이 솟는다. 송곳은 동결이 풀릴 즈음 가라앉는다.
 *
 * 눈송이·바람은 낮게(땅 위 0.3~7m) 흩어져 있고 수가 적어 병력을 가리지 않는다. 바닥 무늬는 깊이 검사를 해 병력 아래에 깔린다.
 * 엔진에서 읽는 것: s.effects 중 sourceSkillId 'ult_borea' · ult 인 zone(자리·반지름·지속·경과), 효과의 owner(플레이어·AI 아군).
 *                  (같은 궁극기의 freeze 효과는 zone 이 끝나는 때 터지므로 zone 의 끝을 동결 순간으로 본다)
 */
import * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import { clamp01, easeOut } from '../skillVfx';
import type { UltVfx, VfxCtx } from './types';
import { Clock, Sparks, softDot } from './sparks';
import { Beams, GroundDecal, Sprites, bandTex, canvasTex, hash } from './kitB';
import { ZoneCasts, placeDecal, type DCast } from './dKit';

const TAIL = 3.6;            // 끝난 뒤 남는 시간 (송곳이 서 있다 가라앉는다)
const SPIKE_UP = 0.6;        // 동결 파도가 가장자리까지 가는 시간
const SPIKE_HOLD = 2.4;      // 송곳이 다 솟은 뒤 서 있는 시간
const FROST = new THREE.Color(0.75, 0.92, 1.0);
const ICE = new THREE.Color(0.45, 0.8, 1.0);
const WHITE = new THREE.Color(1.3, 1.4, 1.5);
const P_SHARD = new THREE.Color(1.1, 1.4, 1.7);

function rnd(seed: number): () => number { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

/** 소용돌이 (가운데로 감겨 드는 팔 몇 개) */
function swirlTex(): THREE.Texture | null {
  return canvasTex(256, (g, c) => {
    g.lineCap = 'round';
    const r = rnd(3);
    for (let arm = 0; arm < 5; arm++) {
      const a0 = (arm / 5) * Math.PI * 2;
      for (let k = 0; k < 3; k++) {
        g.strokeStyle = `rgba(255,255,255,${0.18 + 0.12 * k})`; g.lineWidth = 14 - k * 5;
        g.beginPath();
        for (let q = 0; q <= 40; q++) {
          const f = q / 40, rr = c * (0.12 + 0.85 * f), a = a0 + f * 2.6 + (r() - 0.5) * 0.02;
          const x = c + Math.cos(a) * rr, y = c + Math.sin(a) * rr;
          if (q) g.lineTo(x, y); else g.moveTo(x, y);
        }
        g.stroke();
      }
    }
    g.globalCompositeOperation = 'destination-in';
    const f = g.createRadialGradient(c, c, c * 0.05, c, c, c);
    f.addColorStop(0, 'rgba(0,0,0,0.2)'); f.addColorStop(0.3, 'rgba(0,0,0,1)'); f.addColorStop(0.85, 'rgba(0,0,0,0.8)'); f.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = f; g.fillRect(0, 0, c * 2, c * 2);
  });
}

/** 서리 결정 무늬 (가지 친 얼음 줄기) */
function frostTex(): THREE.Texture | null {
  return canvasTex(512, (g, c) => {
    const r = rnd(41);
    g.lineCap = 'round';
    const branch = (x: number, y: number, a: number, len: number, w: number, depth: number): void => {
      const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
      g.strokeStyle = `rgba(255,255,255,${0.35 + 0.15 * depth})`; g.lineWidth = w;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
      if (depth <= 0) return;
      const n = 3;
      for (let i = 1; i <= n; i++) {
        const f = i / (n + 1), bx = x + (x2 - x) * f, by = y + (y2 - y) * f;
        branch(bx, by, a + 0.9 + (r() - 0.5) * 0.3, len * 0.36, w * 0.6, depth - 1);
        branch(bx, by, a - 0.9 + (r() - 0.5) * 0.3, len * 0.36, w * 0.6, depth - 1);
      }
      branch(x2, y2, a + (r() - 0.5) * 0.5, len * 0.55, w * 0.75, depth - 1);
    };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + r() * 0.3;
      branch(c + Math.cos(a) * c * 0.05, c + Math.sin(a) * c * 0.05, a, c * 0.42, 4, 2);
    }
    // 흩어진 작은 결정
    for (let i = 0; i < 40; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * c * 0.9, x = c + Math.cos(a) * d, y = c + Math.sin(a) * d, s = 4 + r() * 8;
      g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1.2;
      for (let k = 0; k < 3; k++) { const b = (k / 3) * Math.PI + r() * 0.2; g.beginPath(); g.moveTo(x - Math.cos(b) * s, y - Math.sin(b) * s); g.lineTo(x + Math.cos(b) * s, y + Math.sin(b) * s); g.stroke(); }
    }
    g.globalCompositeOperation = 'destination-in';
    const f = g.createRadialGradient(c, c, 0, c, c, c);
    f.addColorStop(0, 'rgba(0,0,0,1)'); f.addColorStop(0.8, 'rgba(0,0,0,0.85)'); f.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = f; g.fillRect(0, 0, c * 2, c * 2);
  });
}

/** 바닥 테두리 고리 */
function rimTex(): THREE.Texture | null {
  return canvasTex(256, (g, c) => {
    const gr = g.createRadialGradient(c, c, c * 0.55, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.1)'); gr.addColorStop(0.94, 'rgba(255,255,255,0.85)'); gr.addColorStop(0.975, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
  });
}

type Key = { x: number; z: number; R: number; rot: number } | undefined;

class Rig {
  readonly root = new THREE.Group();
  readonly swirl: GroundDecal; readonly swirl2: GroundDecal; readonly frost: GroundDecal; readonly rim: GroundDecal; readonly shock: GroundDecal;
  readonly spikes: THREE.InstancedMesh;
  k: Record<'swirl' | 'swirl2' | 'frost' | 'rim' | 'shock', Key> = { swirl: undefined, swirl2: undefined, frost: undefined, rim: undefined, shock: undefined };
  /** 송곳 자리 (cast 마다 한 번 땅에 맞춘다) */
  sx: Float32Array; sz: Float32Array; sy: Float32Array; sr: Float32Array; sh: Float32Array; sw: Float32Array; tilt: Float32Array; yaw: Float32Array;
  spikeFor = -1;
  constructor(tx: Record<string, THREE.Texture | null>, spikeGeo: THREE.BufferGeometry, spikeMat: THREE.Material, readonly nSpike: number) {
    this.swirl = new GroundDecal(tx.swirl, FROST.clone(), true, 24, 4);
    this.swirl2 = new GroundDecal(tx.swirl, ICE.clone(), true, 24, 4);
    this.frost = new GroundDecal(tx.frost, WHITE.clone(), false, 28, 5);
    this.rim = new GroundDecal(tx.rim, ICE.clone(), true, 32, 5);
    this.shock = new GroundDecal(tx.rim, new THREE.Color(0.55, 0.9, 1.4), true, 24, 6);
    this.spikes = new THREE.InstancedMesh(spikeGeo, spikeMat, nSpike);
    this.spikes.count = 0; this.spikes.frustumCulled = false; this.spikes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const f = () => new Float32Array(nSpike);
    this.sx = f(); this.sz = f(); this.sy = f(); this.sr = f(); this.sh = f(); this.sw = f(); this.tilt = f(); this.yaw = f();
    this.root.add(this.swirl.mesh, this.swirl2.mesh, this.frost.mesh, this.rim.mesh, this.shock.mesh, this.spikes);
    this.root.visible = false;
  }
  reset(): void { this.root.visible = false; this.spikeFor = -1; this.k = { swirl: undefined, swirl2: undefined, frost: undefined, rim: undefined, shock: undefined }; }
  dispose(): void { this.swirl.dispose(); this.swirl2.dispose(); this.frost.dispose(); this.rim.dispose(); this.shock.dispose(); this.spikes.dispose(); }
}

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

export function makeBoreaUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const tx = { swirl: swirlTex(), frost: frostTex(), rim: rimTex(), dot: softDot(), band: bandTex() };
  // 얼음 송곳: 다섯 모 뿔 (밑이 0). 빛을 받는 재질에 은은한 자체 빛
  const spikeGeo = new THREE.ConeGeometry(0.5, 1, 5, 1).translate(0, 0.5, 0);
  const spikeMat = new THREE.MeshStandardMaterial({ color: 0xcfeeff, emissive: 0x2f78b0, emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.05, transparent: true, opacity: 0.88, flatShading: true });
  const NS = 90;
  const rigs = [new Rig(tx, spikeGeo, spikeMat, NS), new Rig(tx, spikeGeo, spikeMat, NS)];
  for (const r of rigs) group.add(r.root);
  const flakes = new Sprites(360, tx.dot, false, true, 7);
  const mist = new Sprites(40, tx.dot, false, true, 6);
  const beams = new Beams(80, tx.band, true, 7);
  const sparks = new Sparks(200, tx.dot, true);
  group.add(mist.mesh, flakes.mesh, beams.mesh, sparks.mesh);
  const casts = new ZoneCasts('ult_borea', TAIL);
  const clock = new Clock();

  function drawCast(c: DCast, rig: Rig, t: number, ctx: VfxCtx): void {
    const el = t - c.start, after = c.live ? -1 : t - c.endAt;
    const R = c.R;
    rig.root.visible = true;
    const build = clamp01(el / 1.4);                                   // 눈보라가 차오름
    const storm = after < 0 ? build * clamp01((c.dur - el) / 0.3 + 0.25) : clamp01(1 - after / 0.6) * 0.25;
    // ── 바닥: 소용돌이 무늬 둘 (반대로 돌며 겹친다) · 서리 결정 · 테두리 ──
    const rot = el * 0.35;
    rig.k.swirl = placeDecal(rig.swirl, rig.k.swirl, c.x, c.z, R * 0.98, rot, 0.32 * storm, ctx.ground, 0.2);
    if (ctx.heavy) rig.k.swirl2 = placeDecal(rig.swirl2, rig.k.swirl2, c.x, c.z, R * 0.7, -rot * 1.6 + 1, 0.26 * storm, ctx.ground, 0.22);
    else rig.swirl2.hide();
    const fr = R * (0.15 + 0.9 * easeOut(clamp01(el / 3.2)));
    const frozen = after >= 0 ? clamp01(1 - (after - SPIKE_HOLD) / 1.2) : 1;
    const flash = after >= 0 ? Math.max(0, 1 - after / 0.8) : 0;
    rig.k.frost = placeDecal(rig.frost, rig.k.frost, c.x, c.z, Math.round(fr * 2) / 2, hash(c.id) * 6, (0.26 * build + 0.35 * flash) * frozen, ctx.ground, 0.16);
    const rimOn = after < 0 ? clamp01(el / 0.4) : clamp01(1 - after / 0.5);
    rig.k.rim = placeDecal(rig.rim, rig.k.rim, c.x, c.z, R, 0, 0.45 * rimOn * (0.85 + 0.15 * Math.sin(ctx.realTime * 2.2)), ctx.ground, 0.26);
    // ── 눈보라: 눈송이 · 바람 자국 · 낮은 안개 ──
    if (storm > 0.02) {
      const nf = Math.round((ctx.heavy ? 170 : 80) * Math.min(1, storm * 1.3));
      for (let i = 0; i < nf; i++) {
        const h0 = hash(i, c.id), h1 = hash(i, 11), h2 = hash(i, 23);
        const fall = (t * (0.16 + 0.1 * h1) + h2) % 1;
        const r0 = R * Math.sqrt(h0) * (1 - 0.18 * fall);
        const a = h1 * 6.283 + t * (1.25 - 0.6 * (r0 / R)) * (0.8 + 0.4 * h2);
        const x = c.x + Math.cos(a) * r0, z = c.z + Math.sin(a) * r0;
        const y = ctx.ground(x, z) + 0.3 + 7 * (1 - fall);
        flakes.add(x, y, z, 0.3 + 0.32 * h2, WHITE, 0.75 * storm * Math.sin(fall * Math.PI), 0, 1);
      }
      const nb = ctx.heavy ? 34 : 16;
      for (let i = 0; i < nb; i++) {
        const h0 = hash(i, 77), h1 = hash(i, 78), h2 = hash(i, 79);
        const life = (t * (0.45 + 0.3 * h2) + h1) % 1;
        const r0 = R * (0.25 + 0.75 * Math.sqrt(h0)) * (1 - 0.15 * life);
        const w = (1.25 - 0.6 * (r0 / R));
        const a1 = h1 * 6.283 + t * w * 1.4, a0 = a1 - (0.18 + 0.12 * h2) * (R / Math.max(r0, 4));
        const y = 0.6 + 3.2 * h2;
        const x0 = c.x + Math.cos(a0) * r0, z0 = c.z + Math.sin(a0) * r0, x1 = c.x + Math.cos(a1) * r0, z1 = c.z + Math.sin(a1) * r0;
        beams.add(x0, ctx.ground(x0, z0) + y, z0, x1, ctx.ground(x1, z1) + y + 0.3, z1, 0.35 + 0.3 * h0, FROST, 0.5 * storm * Math.sin(life * Math.PI));
      }
      const nm = ctx.heavy ? 14 : 6;
      for (let i = 0; i < nm; i++) {
        const a = hash(i, 50) * 6.283 + t * 0.45, r0 = R * (0.55 + 0.4 * hash(i, 51));
        const x = c.x + Math.cos(a) * r0, z = c.z + Math.sin(a) * r0;
        mist.add(x, ctx.ground(x, z) + 1.2, z, 9 + 6 * hash(i, 52), ICE, 0.12 * storm, 0, 0.55);
      }
    }
    // ── 동결 파도: 냉기 고리 · 얼음 송곳 ──
    if (after >= 0) {
      if (!c.once.has('freeze')) {
        c.once.add('freeze');
        vfx.kick += 0.5;
        const ns = ctx.heavy ? 60 : 26;
        for (let i = 0; i < ns; i++) {
          const a = Math.random() * 6.283, sp = 8 + Math.random() * 16;
          sparks.emit(c.x + Math.cos(a) * 2, ctx.ground(c.x, c.z) + 0.6, c.z + Math.sin(a) * 2, Math.cos(a) * sp, 3 + Math.random() * 6, Math.sin(a) * sp, 0.9 + Math.random() * 0.6, 0.35 + Math.random() * 0.3, P_SHARD, 1.2, 12, 0.6, 1.4);
        }
      }
      if (rig.spikeFor !== c.id) {
        rig.spikeFor = c.id;
        for (let i = 0; i < rig.nSpike; i++) {
          // 고르게 흩되(해바라기 배열) 조금씩 흔든다
          const f = (i + 0.5) / rig.nSpike, a = i * 2.39996 + hash(i, c.id) * 0.6, rr = R * Math.sqrt(f) * (0.92 + 0.08 * hash(i, 5));
          const x = c.x + Math.cos(a) * rr, z = c.z + Math.sin(a) * rr;
          rig.sx[i] = x; rig.sz[i] = z; rig.sy[i] = ctx.ground(x, z) - 0.15; rig.sr[i] = rr / R;
          rig.sh[i] = (2.2 + 3.4 * hash(i, 31)) * (1 - 0.3 * rr / R); rig.sw[i] = 0.9 + 0.8 * hash(i, 32);
          rig.tilt[i] = (hash(i, 33) - 0.5) * 0.7; rig.yaw[i] = hash(i, 34) * 6.283;
        }
      }
      const front = after / SPIKE_UP;                                    // 0→1: 고리가 가장자리까지
      const nUse = ctx.heavy ? rig.nSpike : Math.round(rig.nSpike / 2);
      const sink = clamp01((after - SPIKE_UP - SPIKE_HOLD) / 0.8);
      let n = 0;
      for (let i = 0; i < nUse; i++) {
        const k = ctx.heavy ? i : i * 2;
        const local = (front - rig.sr[k]) / 0.18;
        if (local <= 0) continue;
        const up = local < 1 ? easeOut(local) * (1 + 0.25 * Math.sin(local * Math.PI)) : 1;
        const h = rig.sh[k] * up * (1 - sink);
        if (h < 0.03) continue;
        _e.set(rig.tilt[k], rig.yaw[k], rig.tilt[k] * 0.6);
        _q.setFromEuler(_e);
        _m.compose(_p.set(rig.sx[k], rig.sy[k], rig.sz[k]), _q, _s.set(rig.sw[k], h, rig.sw[k]));
        rig.spikes.setMatrixAt(n++, _m);
      }
      rig.spikes.count = n;
      rig.spikes.instanceMatrix.needsUpdate = true;
      const sr = R * (0.08 + 1.0 * easeOut(clamp01(front)));
      rig.k.shock = placeDecal(rig.shock, rig.k.shock, c.x, c.z, Math.round(sr * 2) / 2, 0, 1.1 * clamp01(1.2 - front) * clamp01(1 - (after - 0.6) / 0.4), ctx.ground, 0.3);
      // 송곳이 가라앉을 때 얼음 가루
      if (sink > 0 && sink < 0.6 && Math.random() < (ctx.heavy ? 0.6 : 0.25)) {
        const i = Math.floor(Math.random() * nUse) * (ctx.heavy ? 1 : 2);
        sparks.emit(rig.sx[i], rig.sy[i] + 0.4, rig.sz[i], (Math.random() - 0.5) * 2, 1.5, (Math.random() - 0.5) * 2, 0.8, 0.4, P_SHARD, 0.8, 2, 0.5, 0);
      }
    } else { rig.spikes.count = 0; rig.shock.hide(); rig.k.shock = undefined; }
  }

  const vfx: UltVfx = {
    group, kick: 0,
    update(s: BattleState, ctx: VfxCtx) {
      const list = casts.scan(s);
      if (!list.length && !sparks.live && !group.visible) { clock.reset(); return; }
      const t = s.time;
      const dt = clock.step(t);
      group.visible = true;
      flakes.begin(ctx.camera); mist.begin(ctx.camera); beams.begin(ctx.camera);
      const on = [false, false];
      for (const c of list) { on[c.slot] = true; drawCast(c, rigs[c.slot], t, ctx); }
      for (let i = 0; i < 2; i++) if (!on[i]) rigs[i].reset();
      flakes.end(); mist.end(); beams.end();
      sparks.tick(dt, ctx.camera);
      if (!list.length && !sparks.live) group.visible = false;
    },
    dispose() {
      for (const r of rigs) r.dispose();
      spikeGeo.dispose(); spikeMat.dispose();
      flakes.dispose(); mist.dispose(); beams.dispose(); sparks.dispose();
      for (const k of Object.values(tx)) k?.dispose();
    },
  };
  return vfx;
}
