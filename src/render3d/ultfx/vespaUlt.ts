/**
 * 베스파 궁극기 「군락 점령」 입체 연출 (그림만)
 * 읽는 값: state.ult[쪽] {commanderId:'vespa', lastAt}, 궁극기가 남긴 바닥 고리(particles 의 ring, 크기 260) 자리,
 *          그 순간 생긴 숙주(infested · spawnedAt === lastAt · expireAt)
 *
 *  · 여는 순간 : 고른 곳에 검붉은 군락 막이 핏줄을 뻗으며 반지름 260 만큼 번진다 (분홍 핏줄이 맥박친다).
 *               막 가운데에서 분홍 촉수가 숙주마다 휘어 날아가 꽂히고, 꽂힌 자리에서 분홍 빛기둥이 솟는다.
 *  · 내내     : 숙주마다 발밑에 작은 군락 막이 돌고, 머리 위에 기생체 심장이 분홍빛으로 뛴다.
 *               숙주와 숙주 사이를 가는 핏줄 실이 이어 '한 군락'임을 보여 준다. 남은 시간이 2초 아래면 심장이 빨리 뛰며 흐려진다.
 *  · 끝       : 군락 막은 3.5초쯤 지나 스며들 듯 사라진다.
 */
import * as THREE from 'three';
import type { BattleState, MechanicOwner, UnitState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, GroundDecal, Sprites, bandTex, canvasTex, softDot, smooth, hash, disposeTex } from './kitB';

const PINK = new THREE.Color(0xff6fb5);
const PINK_HOT = new THREE.Color(0xffb8dc);
const CRIMSON = new THREE.Color(0x5a0f2e);
const VIOLET = new THREE.Color(0xc06bff);
const OWNERS: MechanicOwner[] = ['player', 'allyAI'];
const CAST_MAX = 4;
const HOST_MAX = 8;
/** 궁극기 반지름 (엔진 px). 고리 크기가 이것이다 */
const RING_PX = 260;
const MEMBRANE_LIFE = 3.5;
const SEG = 5;

interface Cast { slot: number; at: number; x: number; z: number; R: number; hosts: number[]; who: MechanicOwner }

export function makeVespaUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const veinTex = canvasTex(512, (g, c) => {
    // 군락 막의 핏줄: 가운데에서 가지 치며 뻗는 굽은 선 + 세포 무늬 점
    g.strokeStyle = '#fff'; g.lineCap = 'round';
    const branch = (x: number, y: number, a: number, len: number, w: number, d: number, seed: number) => {
      if (d > 4 || len < 8) return;
      g.lineWidth = w; g.beginPath(); g.moveTo(x, y);
      let cx = x, cy = y, ca = a;
      const steps = 6;
      for (let i = 0; i < steps; i++) {
        ca += (hash(seed, i) - 0.5) * 0.6;
        cx += Math.cos(ca) * len / steps; cy += Math.sin(ca) * len / steps;
        g.lineTo(cx, cy);
      }
      g.stroke();
      branch(cx, cy, ca - 0.45, len * 0.62, w * 0.65, d + 1, seed * 1.7 + 1);
      branch(cx, cy, ca + 0.5, len * 0.58, w * 0.65, d + 1, seed * 2.3 + 2);
    };
    for (let i = 0; i < 9; i++) branch(c, c, (i / 9) * Math.PI * 2 + hash(i, 1) * 0.4, c * 0.42, 9, 0, i + 1);
    g.lineWidth = 3; g.beginPath(); g.arc(c, c, c * 0.95, 0, Math.PI * 2); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.6)';
    for (let i = 0; i < 70; i++) {
      const a = hash(i, 4) * Math.PI * 2, r = c * 0.9 * Math.sqrt(hash(i, 5));
      g.beginPath(); g.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, 2 + hash(i, 6) * 5, 0, Math.PI * 2); g.fill();
    }
  });
  const fleshTex = canvasTex(256, (g, c) => {
    const gr = g.createRadialGradient(c, c, 0, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.8, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
  });
  const heartTex = canvasTex(128, (g, c) => {
    // 기생체 심장: 둥근 빛 + 세 갈래 촉수 그림자
    const gr = g.createRadialGradient(c, c, 0, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
    g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 4; g.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.3;
      g.beginPath(); g.moveTo(c, c);
      g.quadraticCurveTo(c + Math.cos(a + 0.5) * c * 0.5, c + Math.sin(a + 0.5) * c * 0.5, c + Math.cos(a) * c * 0.85, c + Math.sin(a) * c * 0.85); g.stroke();
    }
  });
  const band = bandTex();
  const dot = softDot();

  // 군락 막: 궁극기 한 번마다 검붉은 막(보통 섞기) + 분홍 핏줄(빛) 한 벌, 땅 굴곡을 따른다
  const memUnder: GroundDecal[] = [], memVeins: GroundDecal[] = [];
  for (let i = 0; i < CAST_MAX; i++) { memUnder.push(new GroundDecal(fleshTex, CRIMSON, false, 30, 4)); memVeins.push(new GroundDecal(veinTex, PINK.clone().multiplyScalar(1.6), true, 30, 5)); }
  const veins = new Sprites(CAST_MAX * HOST_MAX, veinTex, true, true, 5, true);      // 숙주 발밑 작은 막
  const hearts = new Sprites(CAST_MAX * HOST_MAX * 2, heartTex, false, true, 8);
  const tendrils = new Beams(CAST_MAX * HOST_MAX * SEG * 2 + CAST_MAX * HOST_MAX, band, true, 7);
  const glows = new Sprites(CAST_MAX * HOST_MAX * 4, dot, false, true, 8);
  group.add(...memUnder.map((d) => d.mesh), ...memVeins.map((d) => d.mesh), veins.mesh, tendrils.mesh, hearts.mesh, glows.mesh);

  const casts: Cast[] = [];
  const lastAt: Record<MechanicOwner, number> = { player: -1, allyAI: -1 };
  const byUid = new Map<number, UnitState>();
  const px = new Float32Array(SEG + 1), py = new Float32Array(SEG + 1), pz = new Float32Array(SEG + 1);

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time;
      // 새로 쓴 궁극기 찾기
      for (const who of OWNERS) {
        const u = state.ult?.[who];
        if (!u || u.commanderId !== 'vespa' || u.lastAt === undefined) continue;
        if (u.lastAt === lastAt[who]) continue;
        const first = lastAt[who] < 0 && t - u.lastAt > 0.5;   // 장면을 막 열었을 때 옛 기록은 건너뛴다
        lastAt[who] = u.lastAt;
        if (first || t - u.lastAt > 1) continue;
        const hosts: number[] = [];
        let hx = 0, hz = 0;
        for (const h of state.units) if (h.infested && h.controller === who && h.spawnedAt === u.lastAt && hosts.length < HOST_MAX) { hosts.push(h.uid); hx += h.pos.x; hz += h.pos.y; }
        // 고른 곳 = 궁극기 바닥 고리 자리 (없으면 숙주 한가운데)
        let x = NaN, z = NaN;
        for (let i = state.particles.length - 1; i >= 0 && i >= state.particles.length - 80; i--) {
          const p = state.particles[i];
          if (p.kind === 'ring' && p.size === RING_PX) { x = p.pos.x; z = p.pos.y; break; }
        }
        if (Number.isNaN(x)) { if (!hosts.length) continue; x = hx / hosts.length; z = hz / hosts.length; }
        const R = RING_PX * (state.areaMul?.[who] ?? 1) * S;
        if (casts.length >= CAST_MAX) casts.shift();
        let slot = 0;
        while (casts.some((k) => k.slot === slot)) slot++;
        casts.push({ slot, at: t, x: x * S, z: z * S, R, hosts, who });
        vfx.kick = Math.max(vfx.kick, 0.25);
      }
      if (!casts.length) { if (group.visible) { group.visible = false; for (const d of memUnder) d.hide(); for (const d of memVeins) d.hide(); } return; }
      group.visible = true;
      byUid.clear();
      for (const u of state.units) if (u.infested && u.hp > 0) byUid.set(u.uid, u);
      for (let i = 0; i < CAST_MAX; i++) if (!casts.some((k) => k.slot === i)) { memUnder[i].hide(); memVeins[i].hide(); }
      veins.begin(ctx.camera); hearts.begin(ctx.camera); tendrils.begin(ctx.camera); glows.begin(ctx.camera);
      for (let ci = casts.length - 1; ci >= 0; ci--) {
        const c = casts[ci];
        if (t < c.at) c.at = t;
        const age = t - c.at;
        let alive = 0;
        // 군락 막
        if (age < MEMBRANE_LIFE) {
          const spread = 1 - (1 - smooth(age / 0.55)) ** 2;
          const out = smooth((age - (MEMBRANE_LIFE - 1)) / 1);
          const beat = 0.75 + 0.25 * Math.sin(age * 9);
          memUnder[c.slot].place(c.x, c.z, c.R * spread, age * 0.15, 0.55 * (1 - out), ctx.ground, 0.2);
          memVeins[c.slot].place(c.x, c.z, c.R * 1.02 * spread, age * 0.15, Math.min(1, (0.75 + (age < 0.4 ? 0.25 * (1 - age / 0.4) : 0)) * beat * (1 - out)), ctx.ground, 0.25);
          alive++;
        } else { memUnder[c.slot].hide(); memVeins[c.slot].hide();
        }
        const cy = ctx.ground(c.x, c.z) + 1.2;
        for (let hi = 0; hi < c.hosts.length; hi++) {
          const h = byUid.get(c.hosts[hi]);
          if (!h) continue;
          const left = (h.expireAt ?? t + 99) - t;
          if (left <= 0) continue;
          alive++;
          const x = h.pos.x * S, z = h.pos.y * S, g = ctx.ground(x, z), top = ctx.topOf(h);
          const delay = 0.12 + hi * 0.08;
          const a = age - delay;
          // 촉수: 가운데에서 숙주로 휘어 날아가 꽂히고, 1.6초 뒤 걷힌다
          if (a > -delay && a < 1.8) {
            const reach = smooth(a / 0.3);
            const back = smooth((a - 1.2) / 0.6);
            const hy = g + top * 0.6;
            const dx = x - c.x, dz = z - c.z, len = Math.hypot(dx, dz);
            const lift = 3 + len * 0.25;
            const s0 = back, s1 = Math.max(s0, reach);
            for (let i = 0; i <= SEG; i++) {
              const p = s0 + (s1 - s0) * (i / SEG);
              const wob = Math.sin(p * 9 + age * 14 + hi) * 0.5 * (1 - p);
              px[i] = c.x + dx * p - dz / Math.max(1, len) * wob; pz[i] = c.z + dz * p + dx / Math.max(1, len) * wob;
              py[i] = cy + (hy - cy) * p + lift * 4 * p * (1 - p);
            }
            for (let i = 0; i < SEG; i++) {
              const w = 0.9 * (1 - (i / SEG) * 0.5);
              tendrils.add(px[i], py[i], pz[i], px[i + 1], py[i + 1], pz[i + 1], w, PINK, 1.6);
              tendrils.add(px[i], py[i], pz[i], px[i + 1], py[i + 1], pz[i + 1], w * 0.3, PINK_HOT, 2.2);
            }
            if (reach >= 1 && a < 0.9) {
              // 꽂힌 자리: 빛기둥 + 섬광
              const k = (a - 0.3) / 0.6;
              tendrils.add(x, g, z, x, g + 14 * smooth(k * 3), z, 3.2 * (1 - k), PINK, 2.2 * (1 - k));
              glows.add(x, hy, z, 6 * (1 - k) + 2, PINK_HOT, 2.5 * (1 - k));
            }
          }
          // 숙주 표지: 발밑 작은 막 + 머리 위 심장
          const show = smooth((a - 0.4) / 0.5);
          if (show > 0) {
            const urgent = left < 2;
            const fade = urgent ? 0.4 + 0.6 * (left / 2) : 1;
            const rate = urgent ? 14 : 5;
            const beat = Math.max(0, Math.sin(t * rate + h.uid)) ** 3;
            const rr = (h.radius * S * 2.6 + 1.2);
            veins.add(x, g + 0.15, z, rr * 2, PINK, 0.9 * show * fade * (0.7 + 0.3 * beat), -t * 0.4 + h.uid);
            const hy2 = g + top + 1.1 + 0.15 * Math.sin(t * 2 + h.uid);
            hearts.add(x, hy2, z, (1.3 + 0.5 * beat) * (0.6 + h.radius * S * 0.25), PINK_HOT, (1.6 + 1.4 * beat) * show * fade, t * 0.8);
            glows.add(x, hy2, z, 3.2 + beat, VIOLET, 0.6 * show * fade);
            // 같은 군락끼리 이어진 가는 핏줄
            const n2 = c.hosts[(hi + 1) % c.hosts.length];
            if (c.hosts.length > 1 && (hi + 1 < c.hosts.length || c.hosts.length > 2)) {
              const o = byUid.get(n2);
              if (o) {
                const ox = o.pos.x * S, oz = o.pos.y * S, oy = ctx.ground(ox, oz) + ctx.topOf(o) + 1.1;
                const mx = (x + ox) / 2, mz = (z + oz) / 2, my = Math.max(hy2, oy) + 1.5;
                tendrils.add(x, hy2, z, mx, my, mz, 0.25, PINK, 1.2 * show * fade);
                tendrils.add(mx, my, mz, ox, oy, oz, 0.25, PINK, 1.2 * show * fade);
                const p = (t * 0.7 + hi * 0.37) % 1;
                const q = p < 0.5 ? p * 2 : (p - 0.5) * 2;
                if (p < 0.5) glows.add(x + (mx - x) * q, hy2 + (my - hy2) * q, z + (mz - z) * q, 0.9, PINK_HOT, 2 * show * fade);
                else glows.add(mx + (ox - mx) * q, my + (oy - my) * q, mz + (oz - mz) * q, 0.9, PINK_HOT, 2 * show * fade);
              }
            }
          }
        }
        if (!alive && age > 1) { memUnder[c.slot].hide(); memVeins[c.slot].hide(); casts.splice(ci, 1); }
      }
      veins.end(); hearts.end(); tendrils.end(); glows.end();
    },
    dispose(): void {
      for (const sp of [veins, hearts, glows]) sp.dispose();
      for (const d of [...memUnder, ...memVeins]) d.dispose();
      tendrils.dispose();
      disposeTex(veinTex, fleshTex, heartTex, band, dot);
    },
  };
  return vfx;
}
