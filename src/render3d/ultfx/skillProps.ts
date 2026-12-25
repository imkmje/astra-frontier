/**
 * 5.106 스킬 소품 (그림만). 빛만으로 그린 연출은 눈밭·모래처럼 밝은 땅에서 거의 보이지 않는다.
 * 그래서 스킬마다 그림자가 지는 입체 물건을 하나씩 둔다. 읽는 값은 엔진이 남기는 짧은 그림 기록(…Fx)뿐이다.
 *
 *  나디르   짓누르기: 거꾸로 매달린 돌추 일곱이 꽂혔다가 하늘로 되돌아간다 · 한데 모으기: 돌이 바닥을 끌려 검은 구슬로 · 가벼운 몸: 병사마다 작은 추가 떨어져 나가 위로
 *  메리디아 한낮: 금빛 눈금 열둘이 둘레에 차례로 꽂힌다 · 태엽 감기: 맞물린 톱니 · 차양: 펼쳐지는 천 지붕
 *  레테     속삭임: 흔들리는 등과 보랏빛 안개 · 꿈 찢기: 찢긴 천 조각 · 단잠: 조각보가 땅에 깔린다
 *  벨켄     압력 돋우기: 솟는 돌기둥 · 더운 김: 흰 김
 *  라엘     별빛 내리기: 천천히 내려오는 별 조각
 */
import * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Sprites, disposeTex, hash, smooth, softDot } from './kitB';
import { puffTex } from './fKit';

const TAU = Math.PI * 2;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

/** 같은 모양 여러 개 (칸이 모자라면 버린다) */
export class Pool {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private readonly max: number, shadow = true) {
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.count = 0;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
  }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0, col?: THREE.Color): void {
    if (this.n >= this.max || sx < 0.02 || sy < 0.02 || sz < 0.02) return;
    this.mesh.setMatrixAt(this.n, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)));
    this.mesh.setColorAt(this.n, col ?? WHITE); this.n++;
  }
  end(): void { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
const WHITE = new THREE.Color(1, 1, 1), LILAC = new THREE.Color(0xc9b4f2), VIOLET = new THREE.Color(0x5d3f9c), MIST = new THREE.Color(0x9a7fd6), STEAM = new THREE.Color(0xf4f1ec), SHADE = new THREE.Color(0x141021), GLOW = new THREE.Color(0xd9b8ff);

/** 추: 납작한 윗면, 아래로 뾰족. 끝이 y=0, 높이 1 */
function bobGeo(): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry([[0, 0], [0.13, 0.2], [0.3, 0.5], [0.4, 0.74], [0.42, 0.82], [0.36, 0.86], [0.42, 0.9], [0.4, 0.95], [0.12, 0.97], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 7).toNonIndexed();
  // 끝은 쇠, 몸은 돌, 목에 청록 띠
  const pos = g.getAttribute('position'), c = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 3) { const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3, h = hash(i, 3) * 0.12, v = y < 0.16 ? [0.6, 0.55, 0.46] : y > 0.825 && y < 0.89 ? [0.3, 1.7, 2.3] : [0.1 + h, 0.105 + h, 0.13 + h]; for (let k = 0; k < 3; k++) c.set(v, (i + k) * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
  return g;
}
/** 톱니바퀴: 눕힌 것, 지름 2 */
function gearGeo(): THREE.BufferGeometry {
  const sh = new THREE.Shape(), N = 14;
  for (let i = 0; i < N; i++) for (const [o, r] of [[0, 0.82], [0.22, 1], [0.5, 1], [0.72, 0.82]] as const) { const a = (i + o) / N * TAU; if (i || o) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  sh.closePath();
  for (let i = 0; i < 5; i++) { const h = new THREE.Path(), a = i / 5 * TAU; h.absarc(Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0.17, 0, TAU, true); sh.holes.push(h); }
  return new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 1, curveSegments: 5 }).rotateX(-Math.PI / 2);
}
/** 눈금: 위가 넓고 아래로 뾰족한 납작한 쐐기. 끝이 y=0 */
const bladeGeo = (): THREE.BufferGeometry => new THREE.CylinderGeometry(0.5, 0, 1, 4).translate(0, 0.5, 0).scale(1, 1, 0.35);

export function makeSkillProps(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const std = (color: number, rough: number, metal: number, emissive = 0, ei = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive, emissiveIntensity: ei, flatShading: true });
  const cloth = (op: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, side: THREE.DoubleSide, transparent: op < 1, opacity: op, depthWrite: op >= 1, flatShading: true });
  const bobs = new Pool(bobGeo(), Object.assign(std(0xffffff, 0.75, 0.1), { vertexColors: true }), 60);
  const rocks = new Pool(new THREE.DodecahedronGeometry(1, 0), std(0x3a3f4c, 0.95, 0), 60);
  const orb = new Pool(new THREE.SphereGeometry(1, 24, 16), std(0x05060c, 0.25, 0.2, 0x123a66, 0.5), 4);
  const blades = new Pool(bladeGeo(), std(0xd9a441, 0.35, 0.8, 0x7a4a08, 0.5), 60);
  const gears = new Pool(gearGeo(), std(0xc78f35, 0.4, 0.8, 0x5a3406, 0.45), 8);
  const roof = new Pool(new THREE.ConeGeometry(1, 0.34, 10, 1, true), cloth(0.42), 4);
  const poles = new Pool(new THREE.CylinderGeometry(0.5, 0.5, 1, 6).translate(0, 0.5, 0), std(0xc78f35, 0.4, 0.8), 40);
  const chain = new Pool(new THREE.CylinderGeometry(0.5, 0.5, 1, 5).translate(0, 0.5, 0), std(0x3b3f49, 0.5, 0.6), 60, false);
  const lamp = new Pool(new THREE.CylinderGeometry(0.5, 0.36, 1, 6), std(0x8f6fe0, 0.5, 0.1, 0xb48cff, 1.1), 4);
  const quilt = new Pool(new THREE.SphereGeometry(1, 12, 8), cloth(1), 128, false);
  const patch = new Pool(new THREE.BoxGeometry(1, 0.05, 1), cloth(1), 200, false);
  const column = new Pool(new THREE.CylinderGeometry(0.5, 0.56, 1, 6).translate(0, 0.5, 0), std(0x2b2523, 0.9, 0.05, 0xff5a14, 0.18), 60);
  const star = new Pool(new THREE.OctahedronGeometry(1, 0), std(0xfff0c2, 0.3, 0.2, 0xffd470, 0.9), 90, false);
  const pools = [bobs, chain, rocks, orb, blades, gears, roof, poles, lamp, patch, quilt, column, star];
  const puffT = puffTex(3), dot = softDot();
  const mist = new Sprites(140, puffT, false, false, 7), shade = new Sprites(12, dot, true, false, 4), lite = new Sprites(8, dot, false, true, 9);
  const sprites = [mist, shade, lite];
  group.add(...pools.map((p) => p.mesh), ...sprites.map((p) => p.mesh));

  const vfx: UltVfx = {
    group, kick: 0,
    update(st: BattleState, ctx: VfxCtx): void {
      const t = st.time;
      const fresh = <T extends { at: number }>(l: T[] | undefined, sec: number): boolean => !!l?.length && t - l[l.length - 1].at < sec && t >= l[l.length - 1].at;
      if (!fresh(st.gravFx, 3) && !fresh(st.dialFx, 3) && !fresh(st.dreamFx, 3) && !fresh(st.ventFx, 3) && !fresh(st.starFx, 3)) { group.visible = false; return; }
      group.visible = true;
      for (const p of pools) p.begin();
      for (const p of sprites) p.begin(ctx.camera);
      const G = ctx.ground, half = ctx.heavy ? 1 : 0.6;

      for (const f of st.gravFx ?? []) {
        const age = t - f.at, x = f.x * S, z = f.y * S, R = f.r * S;
        if (age < 0 || age > 3) continue;
        if (f.kind === 'press' && age < 1.7) {
          for (let i = 0; i < 7; i++) {
            const a = i / 6 * TAU + 0.4, r = i === 6 ? 0 : R * 0.66, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, h = i === 6 ? 6.4 : 3.9, d = Math.max(0, age - (i === 6 ? 0 : 0.03 + i * 0.015));
            const down = Math.min(1, d / 0.13), up = Math.max(0, age - 0.95 - hash(i, 2) * 0.15), y = G(px, pz) - 1.1 + 30 * (1 - down * down) + up * up * 60;
            const w = h * 0.95 * Math.min(1, Math.max(0, 1 - (up - 0.4) * 5));
            bobs.put(px, y, pz, w, h, w, up ? 0 : Math.sin(d * 40) * 0.05 * Math.exp(-d * 6), i);
            if (w > 0.1) chain.put(px, y + h * 0.98, pz, 0.2, 26, 0.2);
          }
        } else if (f.kind === 'pull') {
          const d = Math.max(0.8, f.k); if (age > d + 0.35) continue;
          const y = G(x, z), k = smooth(age / 0.25) * (1 - smooth((age - d) / 0.3));
          orb.put(x, y + 3.4, z, 1.9 * k, 1.9 * k, 1.9 * k); shade.add(x, y + 0.12, z, R * 1.2, SHADE, 0.55 * k);
          const n = Math.round(30 * half);
          for (let j = 0; j < n; j++) {
            const q = (age / d * 1.3 + hash(j, 4)) % 1; if (age > d) break;
            const e = 1 - q * q, a = hash(j, 1) * TAU + q * 2.2, r = R * 0.95 * e, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, lift = Math.max(0, q - 0.7) / 0.3, s = (0.35 + hash(j, 6) * 0.6) * Math.min(1, q * 6) * (1 - lift * 0.7);
            rocks.put(px, G(px, pz) + s * 0.4 + lift * lift * 3.2, pz, s, s * 0.8, s, t * 5 + j, j, t * 3);
            if (j % 2 === 0) mist.add(px + Math.cos(a) * 1.2, G(px, pz) + 0.5, pz + Math.sin(a) * 1.2, 2.2, DUST, 0.3 * e * k);
          }
        } else if (f.kind === 'light' && age < 1.5) {
          let n = 0;
          for (const u of st.units) {
            if (u.side !== 'player' || u.hp <= 0 || u.stats.moveSpeed <= 0 || (u.pos.x - f.x) ** 2 + (u.pos.y - f.y) ** 2 > (f.r + 40) ** 2) continue;
            if (++n > 26) break;
            const px = u.pos.x * S, pz = u.pos.y * S, top = ctx.topOf(u), q = smooth(age / 0.3), k = q * (1 - smooth((age - 1.1) / 0.4)), h = 1.9 * k;
            bobs.put(px, G(px, pz) + top * 0.75 + age * age * 2.4, pz, h * 0.9, h, h * 0.9, 0, t * 3 + n);
          }
        }
      }

      for (const f of st.dialFx ?? []) {
        const age = t - f.at, x = f.x * S, z = f.y * S, R = f.r * S;
        if (age < 0 || age > 3) continue;
        const y = G(x, z);
        if (f.kind === 'flare' && age < 1.5) {
          for (let i = 0; i < 12; i++) {
            const a = i / 12 * TAU - Math.PI / 2, px = x + Math.cos(a) * R * 0.92, pz = z + Math.sin(a) * R * 0.92, q = Math.min(1, Math.max(0, age - i * 0.022) / 0.12), out = smooth((age - 1.05) / 0.4), big = i % 3 === 0 ? 1.35 : 1, h = 5.6 * big;
            if (q > 0) blades.put(px, G(px, pz) - 0.8 + 16 * (1 - q * q) - out * h, pz, 1.5 * big, h, 1.5 * big, 0, -a + Math.PI / 2, 0);
          }
        } else if (f.kind === 'wind' && age < 2.4) {
          const k = smooth(age / 0.3) * (1 - smooth((age - 2) / 0.4)), sp = t * 3.4;
          gears.put(x, y + 0.5, z, 3.7 * k, 3.4 * k, 3.7 * k, 0, sp); gears.put(x + 5.6, G(x + 5.6, z) + 0.4, z, 2.05 * k, 2.8 * k, 2.05 * k, 0, -sp * 1.8 + 0.2); gears.put(x - 3.3, G(x - 3.3, z - 4) + 0.4, z - 4, 1.7 * k, 2.8 * k, 1.7 * k, 0, -sp * 2.2);
        } else if (f.kind === 'awning' && age < 2.8) {
          const k = smooth(age / 0.35) * (1 - smooth((age - 2.4) / 0.4)), w = R * 0.52 * k, H = 6.6;
          roof.put(x, y + H + 0.8, z, w, 7 * (0.6 + 0.4 * k), w, 0, 0.3, 0, CLOTH);
          for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.3, px = x + Math.sin(a) * w * 0.98, pz = z + Math.cos(a) * w * 0.98, g = G(px, pz); poles.put(px, g, pz, 0.26, (y + H - 0.3 - g) * k, 0.26); }
        }
      }

      for (const f of st.dreamFx ?? []) {
        const age = t - f.at, x = f.x * S, z = f.y * S, R = f.r * S;
        if (age < 0 || age > 3) continue;
        const y = G(x, z);
        if (f.kind === 'hush' && age < 2) {
          const k = smooth(age / 0.25) * (1 - smooth((age - 1.5) / 0.5)), sw = Math.sin(age * 5) * 0.55, len = 7, ty = y + 13;
          const lx = x + Math.sin(sw) * len, ly = ty - Math.cos(sw) * len;
          lamp.put(lx, ly, z, 2.6 * k, 3.2 * k, 2.6 * k, 0, 0, sw); poles.put(lx, ly, z, 0.12, len * k, 0.12, 0, 0, sw); lite.add(lx, ly, z, 9, GLOW, 0.7 * k);
          const n = Math.round(26 * half);
          for (let j = 0; j < n; j++) { const a = hash(j, 1) * TAU + age * (0.5 + hash(j, 2) * 0.5), r = R * Math.sqrt(hash(j, 3)) * smooth(age / 0.5), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; mist.add(px, G(px, pz) + 0.9 + hash(j, 5), pz, 5 + hash(j, 6) * 3, MIST, 0.42 * k, a); }
        } else if (f.kind === 'tear' && age < 1.2) {
          const g = y + 1.6;
          for (let j = 0; j < 7; j++) {
            const a = hash(j, f.x) * TAU, v = 5 + hash(f.y, j) * 6, r = v * age * (1 - age * 0.3), s = (0.7 + hash(j, 7) * 0.8) * (1 - smooth((age - 0.7) / 0.5));
            patch.put(x + Math.cos(a) * r, Math.max(y + 0.1, g + 7 * age - 9 * age * age), z + Math.sin(a) * r, s, 1, s * 1.7, age * 9 + j, j, age * 7, j % 2 ? VIOLET : LILAC);
          }
        } else if (f.kind === 'rest' && age < 2.8) {
          // 둥근 조각보: 작은 천 조각을 촘촘히, 채도를 낮춰 병력이 묻히지 않게
          const c = R * 1.5 / 11;
          for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) {
            if (i * i + j * j > 27) continue;
            const d = age - Math.hypot(i, j) * 0.04, q = smooth(d / 0.35), out = smooth((age - 2.1) / 0.6), px = x + i * c, pz = z + j * c, s = c * 0.68 * q * (1 - out);
            quilt.put(px, G(px, pz) + 0.05 + 7 * (1 - q) + 0.12 * Math.sin(i * 0.9 + j * 0.6 + age * 2), pz, s, 0.42 * q * (1 - out), s, 0, 0, 0, QUILT[Math.floor(hash(i + 9, j + 20) * QUILT.length)]);
          }
        }
      }

      for (const f of st.ventFx ?? []) {
        const age = t - f.at, x = f.x * S, z = f.y * S;
        if (age < 0 || age > 3) continue;
        if (f.kind === 'stoke' && age < 1.7) {
          for (let i = 0; i < 12; i++) {
            const a = i / 12 * TAU + hash(i, 1) * 0.3, r = 5.2 + (i % 2) * 1.5, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, q = smooth((age - (i % 4) * 0.05) / 0.16) * (1 - smooth((age - 1.1) / 0.55)), h = (3 + hash(i, 5) * 2.8) * q;
            column.put(px, G(px, pz) - 0.3, pz, 1.7, h, 1.7, Math.sin(a) * 0.16, i, -Math.cos(a) * 0.16);
          }
        } else if (f.kind === 'steam' && age < 2.4) {
          const n = Math.round(44 * half), R = f.r * S;
          for (let j = 0; j < n; j++) { const a = j / n * TAU + hash(j, 2), q = smooth(age / 1.5), r = R * (0.08 + 0.55 * hash(j, 3)) * q, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, k = smooth(age / 0.2) * (1 - smooth((age - 1.1) / 1.2)); mist.add(px, G(px, pz) + 1 + age * (1 + hash(j, 4) * 2.2), pz, 6 + hash(j, 7) * 3 + age * 3, STEAM, 0.2 * k, a + age * 0.4); }
        }
      }

      for (const f of st.starFx ?? []) {
        const age = t - f.at, x = f.x * S, z = f.y * S, R = f.r * S;
        if (f.kind !== 'shower' || age < 0 || age > 2) continue;
        const n = Math.round(22 * half);
        for (let j = 0; j < n; j++) { const d = age - hash(j, 3) * 0.7; if (d < 0 || d > 1.25) continue; const a = hash(j, 1) * TAU, r = R * 0.9 * Math.sqrt(hash(j, 2)), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, q = d / 1.25, s = 0.55 * (1 - smooth((q - 0.8) / 0.2)); star.put(px, G(px, pz) + 0.5 + 13 * (1 - q) ** 1.6, pz, s, s * 1.8, s, 0, t * 4 + j); }
      }
      for (const p of pools) p.end();
      for (const p of sprites) p.end();
    },
    dispose(): void { for (const p of pools) p.dispose(); for (const p of sprites) p.dispose(); disposeTex(puffT, dot); },
  };
  return vfx;
}
const QUILT = [0x5a5464, 0x74697a, 0x8c7f86, 0x4c4a5c, 0x9a8d8e, 0x67606e].map((c) => new THREE.Color(c));
const DUST = new THREE.Color(0xa7a29b), CLOTH = new THREE.Color(0xf0c878);
