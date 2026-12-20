/**
 * 5.26 스카디 궁극기 「대사냥」 입체 연출 (그림만: 얼음판·느려짐은 엔진 mechanics.ts 의 ultHunt 그대로 읽는다)
 *
 *  · 울부짖음 : 스카디(없으면 화면 가운데) 발밑에서 서릿발 충격파가 퍼지고, 지나간 자리마다 얼음 가시가 솟았다 가라앉는다.
 *               동시에 서리 혼으로 된 사냥개 떼가 튀어 나가 가까운 먹잇감에게 달려든다.
 *  · 사냥 중  : 느려진 적(먹잇감)마다 발밑에 도는 사냥 표식, 머리 위에 아래를 가리키는 얼음 결정이 뜬다.
 *               이따금 내 병력 곁에서 사냥개가 튀어 나가 먹잇감을 덮치고, 맞은 먹잇감에서는 얼음 조각이 부서져 튄다.
 *               움직이는 내 병력은 서리 자국을 남기고, 하늘에선 반짝이는 눈발이 흩날린다.
 *  · 끝남     : 표식이 깨지듯 사라진다.
 *
 * 엔진에서 읽는 것: mstate(s, who).ultHunt 의 until · dur, 유닛의 chilledUntil(느려진 적) · hitFlash(맞음) · vel, heroUnit.
 */
import * as THREE from 'three';
import type { BattleState, UnitState } from '../../engine/types';
import { mechanicOwners, mstate } from '../../engine/mechanics';
import { heroUnit } from '../../engine/hero';
import { K, S, clamp01, easeOut } from '../skillVfx';
import type { UltVfx, VfxCtx } from './types';
import { Clock, Sparks, canvasTex, groundDist, screenGround, softDot } from './sparks';

const FROST = new THREE.Color(0xe6f6ff);
/** 보통 섞기 색 (눈밭에서도 푸르게 남고, 어두운 바닥에선 1 넘는 값이라 빛난다) */
const P_ICE = new THREE.Color(0.3, 0.9, 2.0);
const P_FROST = new THREE.Color(0.8, 1.15, 1.9);
const P_DEEP = new THREE.Color(0.1, 0.4, 1.8);

const MARKS = 48;
const SPIKES = 90;
const HOUNDS = 12;

/** 서리 사냥개 (옆모습, 오른쪽을 보고 달린다) */
function houndTex(): THREE.Texture | null {
  return canvasTex(256, 128, (g) => {
    const pts: Array<[number, number]> = [
      [8, 38], [60, 50], [92, 42], [130, 38], [165, 40], [184, 32], [190, 12], [197, 4], [204, 20], [214, 24], [240, 34], [250, 41], [238, 48], [216, 50],
      [198, 60], [190, 72], [204, 88], [230, 98], [232, 105], [206, 100], [182, 84], [150, 72], [120, 70], [96, 78], [70, 96], [38, 110], [34, 104], [60, 88], [76, 68],
      [64, 60], [38, 50],
    ];
    const path = () => { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
    // 뒤로 흩날리는 서리 줄
    g.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const y = 34 + i * 9, x0 = 40 + (i % 3) * 18;
      const lg = g.createLinearGradient(x0 - 50, y, x0 + 40, y);
      lg.addColorStop(0, 'rgba(160,220,255,0)'); lg.addColorStop(1, 'rgba(200,240,255,0.6)');
      g.strokeStyle = lg; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x0 - 50, y); g.lineTo(x0 + 40, y); g.stroke();
    }
    g.save(); g.shadowColor = 'rgba(140,210,255,1)'; g.shadowBlur = 16;
    const fill = g.createLinearGradient(0, 0, 256, 0);
    fill.addColorStop(0, 'rgba(120,190,255,0.15)'); fill.addColorStop(0.5, 'rgba(170,225,255,0.55)'); fill.addColorStop(1, 'rgba(235,250,255,0.9)');
    g.fillStyle = fill; path(); g.fill(); g.restore();
    g.strokeStyle = 'rgba(240,252,255,1)'; g.lineWidth = 2.5; g.lineJoin = 'round'; path(); g.stroke();
    // 눈
    g.fillStyle = 'rgba(255,255,255,1)'; g.beginPath(); g.arc(222, 32, 3, 0, Math.PI * 2); g.fill();
  });
}

/** 사냥 표식: 끊긴 원 + 안쪽을 가리키는 네 개의 송곳 */
function markTex(): THREE.Texture | null {
  return canvasTex(256, 256, (g) => {
    const c = 128;
    g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round';
    g.lineWidth = 9;
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.25; g.beginPath(); g.arc(c, c, c * 0.8, a, a + Math.PI / 2 - 0.5); g.stroke(); }
    g.lineWidth = 3; g.beginPath(); g.arc(c, c, c * 0.58, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      g.save(); g.translate(c, c); g.rotate(a);
      g.beginPath(); g.moveTo(c * 0.98, 0); g.lineTo(c * 0.62, -9); g.lineTo(c * 0.5, 0); g.lineTo(c * 0.62, 9); g.closePath(); g.fill();
      g.restore();
    }
    const gr = g.createRadialGradient(c, c, 0, c, c, c * 0.6);
    gr.addColorStop(0, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(c, c, c * 0.6, 0, Math.PI * 2); g.fill();
  });
}

/** 서릿발 충격파 고리 (안쪽에 금 간 무늬) */
function waveTex(): THREE.Texture | null {
  return canvasTex(512, 512, (g) => {
    const c = 256;
    const gr = g.createRadialGradient(c, c, c * 0.55, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.18)'); gr.addColorStop(0.94, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 2;
    let seed = 5;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 40; i++) {
      const a = rnd() * Math.PI * 2;
      let r = c * 0.96, x = c + Math.cos(a) * r, y = c + Math.sin(a) * r;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 3; k++) { r -= c * (0.05 + rnd() * 0.08); const aa = a + (rnd() - 0.5) * 0.12; x = c + Math.cos(aa) * r; y = c + Math.sin(aa) * r; g.lineTo(x, y); }
      g.stroke();
    }
  });
}

interface Hound { live: boolean; x0: number; z0: number; x1: number; z1: number; t0: number; dur: number; uid: number; mesh: THREE.Mesh }

const _m4 = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _g = new THREE.Vector3(), _right = new THREE.Vector3();
const FLAT = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
const op = (m: THREE.Mesh, v: number) => { (m.material as THREE.MeshBasicMaterial).opacity = v; };

export function makeSkadiUlt(): UltVfx {
  const group = new THREE.Group();
  const tx = { hound: houndTex(), mark: markTex(), wave: waveTex(), dot: softDot() };
  const sh = S();
  // 표식 (바닥) · 얼음 결정 (머리 위)
  const markMat = new THREE.MeshBasicMaterial({ map: tx.mark, color: new THREE.Color(0.2, 0.75, 2.0), transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, toneMapped: false, fog: false, side: THREE.DoubleSide });
  const marks = new THREE.InstancedMesh(sh.plane, markMat, MARKS);
  marks.renderOrder = 5; marks.frustumCulled = false; marks.count = 0; marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const crystalGeo = new THREE.OctahedronGeometry(1, 0).scale(0.45, 1, 0.45);
  const crystalMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.95, 2.2), transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, toneMapped: false, fog: false });
  const crystals = new THREE.InstancedMesh(crystalGeo, crystalMat, MARKS);
  crystals.frustumCulled = false; crystals.renderOrder = 7; crystals.count = 0; crystals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // 얼음 가시
  const spikeGeo = new THREE.ConeGeometry(1, 1, 5, 1).translate(0, 0.5, 0);
  const spikeMat = new THREE.MeshStandardMaterial({ color: 0xd8f2ff, emissive: 0x3f9fff, emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.1, flatShading: true, transparent: true, opacity: 0.92 });
  const spikes = new THREE.InstancedMesh(spikeGeo, spikeMat, SPIKES);
  spikes.frustumCulled = false; spikes.count = 0; spikes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const sp = { x: new Float32Array(SPIKES), z: new Float32Array(SPIKES), y: new Float32Array(SPIKES), d: new Float32Array(SPIKES), h: new Float32Array(SPIKES), w: new Float32Array(SPIKES), tx: new Float32Array(SPIKES), tz: new Float32Array(SPIKES) };
  let spikeN = 0;
  // 충격파 (두 겹)
  const wave = new THREE.Mesh(sh.plane, new THREE.MeshBasicMaterial({ map: tx.wave, color: new THREE.Color(0.35, 0.95, 2.2), transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
  wave.quaternion.copy(FLAT); wave.renderOrder = 5; wave.frustumCulled = false;
  const wave2 = new THREE.Mesh(sh.plane, new THREE.MeshBasicMaterial({ map: tx.wave, color: new THREE.Color(0.1, 0.4, 1.8), transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
  wave2.quaternion.copy(FLAT); wave2.renderOrder = 5; wave2.frustumCulled = false;
  const pillar = new THREE.Mesh(sh.col, new THREE.MeshBasicMaterial({ map: sh.fade, color: FROST.clone().multiplyScalar(1.4), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  // 사냥개
  const hounds: Hound[] = [];
  for (let i = 0; i < HOUNDS; i++) {
    const m = new THREE.Mesh(sh.plane, new THREE.MeshBasicMaterial({ map: tx.hound, color: new THREE.Color(0.3, 0.75, 2.1), transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
    m.renderOrder = 9; m.visible = false; m.frustumCulled = false;
    group.add(m);
    hounds.push({ live: false, x0: 0, z0: 0, x1: 0, z1: 0, t0: 0, dur: 1, uid: -1, mesh: m });
  }
  const sparks = new Sparks(420, tx.dot, false);
  group.add(marks, crystals, spikes, wave, wave2, pillar, sparks.mesh);
  group.visible = false;
  const clock = new Clock();
  const hitAt = new Float32Array(2048);
  let lastStart = -1, waveAt = -1, waveX = 0, waveZ = 0, waveY = 0, waveR = 60;
  let nextHound = 0;
  const prey: UnitState[] = [];
  let dtNow = 0;

  const vfx: UltVfx = {
    group, kick: 0,
    update(s: BattleState, ctx: VfxCtx) {
      let e: { until: number; dur: number } | null = null, who: 'player' | 'allyAI' = 'player';
      for (const w of mechanicOwners(s)) {
        const u = mstate(s, w).ultHunt;
        if (u && u.until > s.time && (!e || u.until > e.until)) { e = u; who = w; }
      }
      const busy = sparks.live > 0 || hounds.some((h) => h.live) || waveAt >= 0;
      if (!e && !busy) { if (group.visible) { group.visible = false; marks.count = crystals.count = spikes.count = 0; } clock.reset(); return; }
      group.visible = true;
      const t = s.time, dt = clock.step(t), cam = ctx.camera, heavy = ctx.heavy;
      cam.updateMatrixWorld();
      _right.setFromMatrixColumn(cam.matrixWorld, 0);
      const gd = groundDist(cam, 0);
      screenGround(cam, 0, 0, 0, _g);
      const fx = _g.x, fz = _g.z;
      const view2 = (gd * 1.1) ** 2;
      // 먹잇감: 느려진 적 (화면 둘레만)
      prey.length = 0;
      if (e) {
        for (const u of s.units) {
          if (u.side !== 'enemy' || u.hp <= 0 || u.riftHeld || (u.chilledUntil ?? 0) <= t) continue;
          const x = u.pos.x * K, z = u.pos.y * K;
          if ((x - fx) ** 2 + (z - fz) ** 2 > view2) continue;
          prey.push(u);
          if (prey.length >= MARKS) break;
        }
      }
      if (e) {
        const start = e.until - e.dur, age = t - start, remain = e.until - t;
        if (Math.abs(start - lastStart) > 0.01) { lastStart = start; begin(s, ctx, who, gd); }
        const fade = clamp01(age / 0.6) * clamp01(remain / 0.8);
        // 표식 · 결정
        let n = 0;
        for (const u of prey) {
          const x = u.pos.x * K, z = u.pos.y * K, y = ctx.ground(x, z);
          const r = Math.max(1.4, u.radius * K * 2.4) * (1 + 0.08 * Math.sin(ctx.realTime * 4 + u.uid));
          _q.setFromEuler(_e.set(-Math.PI / 2, 0, ctx.realTime * 1.4 + u.uid));
          _m4.compose(_p.set(x, y + 0.12, z), _q, _s.set(r * fade, r * fade, 1));
          marks.setMatrixAt(n, _m4);
          const top = ctx.topOf(u) + 0.9 + Math.sin(ctx.realTime * 3 + u.uid * 1.3) * 0.25;
          _q.setFromEuler(_e.set(Math.PI, ctx.realTime * 2 + u.uid, 0));
          const cs = 0.55 * fade;
          _m4.compose(_p.set(x, top + 0.6, z), _q, _s.set(cs, cs, cs));
          crystals.setMatrixAt(n, _m4);
          n++;
          // 맞으면 얼음 조각이 부서져 튄다
          const k = u.uid & 2047;
          if (u.hitFlash > 0.05 && t - hitAt[k] > 0.35) {
            hitAt[k] = t;
            const m = heavy ? 9 : 4;
            for (let i = 0; i < m; i++) {
              const a = Math.random() * Math.PI * 2, v = 3 + Math.random() * 5;
              sparks.emit(x, top - 0.5, z, Math.cos(a) * v, 3 + Math.random() * 5, Math.sin(a) * v, 0.6, 0.45, i % 2 ? P_FROST : P_ICE, 1, 18, 0.5, 1);
            }
          }
        }
        marks.count = crystals.count = n;
        marks.instanceMatrix.needsUpdate = crystals.instanceMatrix.needsUpdate = true;
        markMat.opacity = 0.9; crystalMat.opacity = 0.95;
        // 사냥개: 이따금 내 병력 곁에서 튀어 나가 먹잇감을 덮친다
        if (t >= nextHound && prey.length && age > 1.5) {
          nextHound = t + (heavy ? 0.7 : 1.2) + Math.random() * 0.6;
          const target = prey[Math.floor(Math.random() * prey.length)];
          let src: UnitState | null = null, best = Infinity;
          for (const u of s.units) {
            if (u.controller !== who || u.hp <= 0) continue;
            const d = (u.pos.x - target.pos.x) ** 2 + (u.pos.y - target.pos.y) ** 2;
            if (d < best && d > 60 * 60) { best = d; src = u; }
          }
          if (src && best < 700 * 700) launch(src.pos.x * K, src.pos.y * K, target, t);
        }
        // 서리 자국: 움직이는 내 병력 발밑
        const trailP = (heavy ? 7 : 3) * dt;
        for (const u of s.units) {
          if (u.controller !== who || u.hp <= 0 || u.vel.x * u.vel.x + u.vel.y * u.vel.y < 100) continue;
          if (Math.random() > trailP) continue;
          const x = u.pos.x * K, z = u.pos.y * K;
          if ((x - fx) ** 2 + (z - fz) ** 2 > view2) continue;
          sparks.emit(x + (Math.random() - 0.5) * 0.8, ctx.ground(x, z) + 0.25, z + (Math.random() - 0.5) * 0.8, 0, 0.3, 0, 1.4, 0.7, P_ICE, 1);
        }
        // 눈발
        const rate = (heavy ? 30 : 14) * dt * fade;
        let m = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0);
        while (m-- > 0) {
          screenGround(cam, (Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 2.2, 0, _p);
          sparks.emit(_p.x, ctx.ground(_p.x, _p.z) + 6 + Math.random() * 10, _p.z, 1.5 + Math.random(), -2 - Math.random() * 1.5, (Math.random() - 0.5), 3, 0.22 + Math.random() * 0.2, P_FROST, 1);
        }
      } else { marks.count = crystals.count = 0; }
      dtNow = dt;
      drawWave(t, ctx);
      drawHounds(t, ctx);
      sparks.tick(dt, cam);
    },
    dispose() {
      for (const k of Object.values(tx)) k?.dispose();
      crystalGeo.dispose(); spikeGeo.dispose();
      sparks.dispose(); marks.dispose(); crystals.dispose(); spikes.dispose();
      group.traverse((o) => { const m = o as THREE.Mesh; if (m.material) (m.material as THREE.Material).dispose(); });
    },
  };

  function begin(s: BattleState, ctx: VfxCtx, who: 'player' | 'allyAI', gd: number): void {
    // 시작점: 영웅, 없으면 화면 안 내 병력의 가운데, 그것도 없으면 화면 가운데
    const h = heroUnit(s, who);
    screenGround(ctx.camera, 0, 0, 0, _g);
    if (h) { waveX = h.pos.x * K; waveZ = h.pos.y * K; }
    else {
      let n = 0, sx = 0, sz = 0;
      const v2 = (gd * 0.8) ** 2;
      for (const u of s.units) {
        if (u.controller !== who || u.hp <= 0) continue;
        const x = u.pos.x * K, z = u.pos.y * K;
        if ((x - _g.x) ** 2 + (z - _g.z) ** 2 > v2) continue;
        sx += x; sz += z; n++;
      }
      if (n) { waveX = sx / n; waveZ = sz / n; } else { waveX = _g.x; waveZ = _g.z; }
    }
    waveY = ctx.ground(waveX, waveZ);
    waveAt = s.time; waveR = Math.max(40, gd * 1.4);
    vfx.kick += 0.4;
    // 얼음 가시: 충격파가 지나는 때에 솟는다
    spikeN = ctx.heavy ? SPIKES : Math.floor(SPIKES / 2);
    for (let i = 0; i < spikeN; i++) {
      const a = Math.random() * Math.PI * 2, r = 3 + Math.sqrt(Math.random()) * waveR * 0.85;
      sp.x[i] = waveX + Math.cos(a) * r; sp.z[i] = waveZ + Math.sin(a) * r; sp.y[i] = ctx.ground(sp.x[i], sp.z[i]);
      sp.d[i] = easeInv(r / waveR) * 1.6; sp.h[i] = 1.5 + Math.random() * 3.5; sp.w[i] = 0.25 + Math.random() * 0.35;
      sp.tx[i] = Math.cos(a) * 0.35 + (Math.random() - 0.5) * 0.3; sp.tz[i] = Math.sin(a) * 0.35 + (Math.random() - 0.5) * 0.3;
    }
    // 사냥개 떼: 둘레의 먹잇감(없으면 사방)으로
    const n = ctx.heavy ? 8 : 5;
    const near = s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && !u.riftHeld)
      .map((u) => ({ u, d: (u.pos.x * K - waveX) ** 2 + (u.pos.y * K - waveZ) ** 2 }))
      .sort((a, b) => a.d - b.d).slice(0, n);
    for (let i = 0; i < n; i++) {
      const tg = near[i]?.u;
      if (tg && near[i].d < (waveR * 1.2) ** 2) launch(waveX, waveZ, tg, s.time + i * 0.06);
      else {
        const a = (i / n) * Math.PI * 2 + 0.3;
        launchTo(waveX, waveZ, waveX + Math.cos(a) * 28, waveZ + Math.sin(a) * 28, -1, s.time + i * 0.06);
      }
    }
    // 솟는 서리 빛
    const m = ctx.heavy ? 60 : 30;
    for (let i = 0; i < m; i++) {
      const a = Math.random() * Math.PI * 2, v = 8 + Math.random() * 14;
      sparks.emit(waveX, waveY + 1, waveZ, Math.cos(a) * v, 2 + Math.random() * 6, Math.sin(a) * v, 0.8, 0.9, i % 3 ? P_FROST : P_DEEP, 1, 6, 1.2, 1);
    }
  }
  /** 0~1 거리 → 충격파가 닿는 때의 비율 (easeOut 의 역) */
  function easeInv(f: number): number { return 1 - Math.cbrt(1 - clamp01(f)); }

  function launch(x0: number, z0: number, target: UnitState, t0: number): void {
    launchTo(x0, z0, target.pos.x * K, target.pos.y * K, target.uid, t0);
  }
  function launchTo(x0: number, z0: number, x1: number, z1: number, uid: number, t0: number): void {
    const h = hounds.find((q) => !q.live);
    if (!h) return;
    // 너무 가까우면 뒤에서 달려 나오게 (달리는 모습이 보이도록 12m 이상)
    let d = Math.hypot(x1 - x0, z1 - z0);
    if (d < 12) {
      const ux = d > 0.01 ? (x1 - x0) / d : 1, uz = d > 0.01 ? (z1 - z0) / d : 0;
      x0 = x1 - ux * 12; z0 = z1 - uz * 12; d = 12;
    }
    h.live = true; h.x0 = x0; h.z0 = z0; h.x1 = x1; h.z1 = z1; h.t0 = t0; h.dur = Math.max(0.5, d / 26); h.uid = uid;
  }

  function drawHounds(t: number, ctx: VfxCtx): void {
    const cam = ctx.camera;
    for (const h of hounds) {
      if (!h.live) continue;
      const k = (t - h.t0) / h.dur;
      if (k < 0) { h.mesh.visible = false; continue; }
      if (k >= 1) {
        // 덮침: 먹잇감 자리에서 서리가 터진다
        h.live = false; h.mesh.visible = false;
        const y = ctx.ground(h.x1, h.z1);
        const m = ctx.heavy ? 18 : 9;
        for (let i = 0; i < m; i++) {
          const a = Math.random() * Math.PI * 2, v = 4 + Math.random() * 8;
          sparks.emit(h.x1, y + 1, h.z1, Math.cos(a) * v, 2 + Math.random() * 6, Math.sin(a) * v, 0.6, 0.8, i % 2 ? P_FROST : P_ICE, 1, 12, 1.5, 1);
        }
        vfx.kick = Math.min(1, vfx.kick + 0.05);
        continue;
      }
      const x = h.x0 + (h.x1 - h.x0) * k, z = h.z0 + (h.z1 - h.z0) * k;
      const leap = Math.abs(Math.sin(k * Math.PI * Math.max(2, h.dur * 3)));
      const y = ctx.ground(x, z) + 1.4 + leap * 1.2;
      h.mesh.visible = true;
      h.mesh.position.set(x, y, z);
      h.mesh.quaternion.copy(cam.quaternion);
      // 화면에서 오른쪽으로 달리는가 (그림은 오른쪽을 본다)
      const dir = (h.x1 - h.x0) * _right.x + (h.z1 - h.z0) * _right.z;
      const W = 6.4;
      h.mesh.scale.set(dir >= 0 ? W : -W, W * 0.5, 1);
      // 앞으로 기울임 (뛰어오를 때 들린다)
      h.mesh.rotateZ((dir >= 0 ? 1 : -1) * (leap - 0.5) * 0.25);
      op(h.mesh, Math.min(1, k * 5) * (k > 0.85 ? (1 - k) / 0.15 : 1));
      if (dtNow > 0 && Math.random() < (ctx.heavy ? 0.9 : 0.5)) sparks.emit(x - (h.x1 - h.x0) * 0.02, y - 0.6, z - (h.z1 - h.z0) * 0.02, 0, 0.6, 0, 0.8, 1.0, P_ICE, 1);
    }
  }

  function drawWave(t: number, ctx: VfxCtx): void {
    if (waveAt < 0) { op(wave, 0); op(wave2, 0); op(pillar, 0); spikes.count = 0; return; }
    const a = t - waveAt;
    if (a > 3.4 || a < 0) { waveAt = -1; op(wave, 0); op(wave2, 0); op(pillar, 0); spikes.count = 0; return; }
    const k = clamp01(a / 1.6);
    const r = 1 + waveR * easeOut(k);
    wave.position.set(waveX, waveY + 0.2, waveZ); wave.scale.set(r * 2, r * 2, 1);
    op(wave, (1 - k) * 0.95);
    const k2 = clamp01((a - 0.15) / 1.6), r2 = 1 + waveR * 0.8 * easeOut(k2);
    wave2.position.set(waveX, waveY + 0.18, waveZ); wave2.scale.set(r2 * 2, r2 * 2, 1);
    op(wave2, (1 - k2) * 0.7 * (k2 > 0 ? 1 : 0));
    const pk = clamp01(1 - a / 0.9);
    pillar.position.set(waveX, waveY, waveZ); pillar.scale.set(1.2 + 2 * (1 - pk), 18 * pk + 0.01, 1.2 + 2 * (1 - pk));
    op(pillar, pk * 0.45);
    // 얼음 가시
    let n = 0;
    for (let i = 0; i < spikeN; i++) {
      const ta = a - sp.d[i];
      if (ta <= 0) continue;
      const up = easeOut(clamp01(ta / 0.18));
      const down = clamp01((ta - 1.1) / 0.6);
      const hh = sp.h[i] * up * (1 - down);
      if (hh <= 0.02) continue;
      _q.setFromEuler(_e.set(sp.tz[i], i, -sp.tx[i]));
      _m4.compose(_p.set(sp.x[i], sp.y[i] - 0.2 - down * 0.5, sp.z[i]), _q, _s.set(sp.w[i], hh, sp.w[i]));
      spikes.setMatrixAt(n++, _m4);
      if (dtNow > 0 && ta < 0.05 && ctx.heavy && Math.random() < 0.5) sparks.emit(sp.x[i], sp.y[i] + 0.5, sp.z[i], 0, 4, 0, 0.5, 0.7, P_FROST, 1);
    }
    spikes.count = n;
    spikes.instanceMatrix.needsUpdate = true;
  }

  return vfx;
}
