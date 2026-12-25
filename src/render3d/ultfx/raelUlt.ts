/**
 * 라엘 「별자리 잇기」 · 별똥별 · 별빛 내리기 · 궁극기 「북극성」 입체 연출 (그림만, 5.102)
 * 읽는 값: state.mechanic.stars (떠 있는 별), state.starFx (떠오름·이어짐·짐·떨어짐·별똥별·별빛), state.ultRuns 의 poleStar.
 *
 *  · 뜬 별     : 땅에서 HIGH 만큼 위에 네 갈래 별. 발밑까지 가는 빛줄기와 바닥의 작은 자리 표시로 어디 떠 있는지 알린다. 지기 5초 전부터 깜빡인다.
 *  · 별자리    : 별 사이를 잇는 선(하늘)과 바닥에 드리운 같은 모양의 옅은 빛. 세게 그린 별자리(작은 것)일수록 선이 밝고 바닥이 진하다.
 *  · 옮기기    : 별이 포물선을 그리며 새 자리로 날아간다. 긴 빛 꼬리가 남고, 닿으면 고리가 퍼진다.
 *  · 떨어짐    : 하늘에서 비스듬히 떨어지는 빛 꼬리와 닿는 자리의 고리.
 *  · 북극성    : 화면 위 하늘에 큰 별 하나, 땅에는 천천히 도는 별빛 무늬가 깔리고 잔별이 떠오른다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BattleState, SkyStar } from '../../engine/types';
import { ringOf, starPower } from '../../engine/stars';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, Sprites, bandTex, canvasTex, softDot, smooth, hash, disposeTex, lookPoint } from './kitB';
import { Clock, Sparks } from './sparks';
import { thinRing } from './fKit';

const STAR = new THREE.Color(0xc9d4ff);
const HOT = new THREE.Color(1.5, 1.6, 2.1);
const GOLD = new THREE.Color(0xffe2a0);
const HIGH = 6.5;
const SHOW = 1.6;
/** 별이 새 자리로 날아가는 시간 */
const FLY = 0.7;
/** 바닥 빛: 별 넷까지 (삼각형을 잘게 나눠 땅 굴곡을 따른다) */
const SEG = 14;
const FILL_VERTS = 4 * SEG * SEG * 3;

export function makeRaelUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const ringT = thinRing(0.07), dot = softDot(), band = bandTex();
  const starT = canvasTex(128, (g, c) => {
    // 네 갈래 별: 긴 십자 + 짧은 엇십자 + 둥근 속
    const ray = (L: number, w: number, rot: number, al: number) => {
      g.save(); g.translate(c, c); g.rotate(rot); g.globalAlpha = al; g.fillStyle = '#fff';
      for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -w); g.lineTo(L, 0); g.lineTo(0, w); g.closePath(); g.fill(); }
      g.restore();
    };
    ray(c * 0.98, c * 0.09, 0, 1); ray(c * 0.5, c * 0.07, Math.PI / 4, 0.8);
    const gr = g.createRadialGradient(c, c, 0, c, c, c * 0.42); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
  });
  const rings = new Sprites(48, ringT, true, true, 6);
  const glows = new Sprites(80, dot, false, true, 8);
  const stars = new Sprites(96, starT, false, true, 9);
  const flat = new Sprites(2, starT, true, true, 5);
  const beams = new Beams(64, band, true, 7);
  const sparks = new Sparks(360, dot, true);
  // 단단한 별 조각: 밝은 눈밭에서도 보이도록 빛 위에 면이 있는 몸을 얹는다 (긴 네 갈래)
  const gemGeo = mergeGeometries([[1, 0], [0.62, Math.PI / 4]].flatMap(([k, r]) => [0, 1].map((i) => new THREE.OctahedronGeometry(1, 0).scale(0.2 * k, k, 0.2 * k).rotateZ(r + i * Math.PI / 2))), false)!;
  const gems = new THREE.InstancedMesh(gemGeo, new THREE.MeshStandardMaterial({ color: 0x9db4ff, emissive: 0x5a7cff, emissiveIntensity: 0.9, roughness: 0.2, metalness: 0.2, flatShading: true }), 40);
  gems.frustumCulled = false; gems.castShadow = true; gems.count = 0;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _z = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), AX = new THREE.Vector3(0, 0, 1);
  const fillGeo = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array(FILL_VERTS * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const col = new THREE.BufferAttribute(new Float32Array(FILL_VERTS * 3), 3).setUsage(THREE.DynamicDrawUsage);
  fillGeo.setAttribute('position', pos); fillGeo.setAttribute('color', col); fillGeo.setDrawRange(0, 0);
  const fillMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  const fill = new THREE.Mesh(fillGeo, fillMat); fill.frustumCulled = false; fill.renderOrder = 5;
  group.add(gems, fill, flat.mesh, rings.mesh, glows.mesh, stars.mesh, beams.mesh, sparks.mesh);

  const clock = new Clock(), burst = new Set<string>(), look = new THREE.Vector3(), right = new THREE.Vector3();

  /** 별자리 바닥: 가운데 점에서 각 변까지의 삼각형들. 가장자리로 갈수록 밝아 테두리가 읽힌다 */
  const floor = (ring: SkyStar[], k: number, t: number, ctx: VfxCtx): number => {
    const n = ring.length, cx = ring.reduce((a, p) => a + p.x, 0) / n * S, cz = ring.reduce((a, p) => a + p.y, 0) / n * S;
    const P = pos.array as Float32Array, C = col.array as Float32Array;
    let v = 0;
    const put = (ax: number, az: number, bx: number, bz: number, i: number, j: number) => {
      const r = (i + j) / SEG, q = i + j ? j / (i + j) : 0;
      const x = cx + (ax + (bx - ax) * q - cx) * r, z = cz + (az + (bz - az) * q - cz) * r;
      P[v * 3] = x; P[v * 3 + 1] = ctx.ground(x, z) + 0.16; P[v * 3 + 2] = z;
      const b = (0.08 + 0.2 * r ** 5) * k * (0.9 + 0.1 * Math.sin(t * 2 + x * 0.3 + z * 0.2));
      C[v * 3] = 0.62 * b; C[v * 3 + 1] = 0.72 * b; C[v * 3 + 2] = 1.15 * b; v++;
    };
    for (let e = 0; e < Math.min(4, n); e++) {
      const p = ring[e], q = ring[(e + 1) % n], ax = p.x * S, az = p.y * S, bx = q.x * S, bz = q.y * S;
      for (let i = 0; i < SEG; i++) for (let j = 0; i + j < SEG; j++) {
        put(ax, az, bx, bz, i, j); put(ax, az, bx, bz, i + 1, j); put(ax, az, bx, bz, i, j + 1);
        if (i + j < SEG - 1) { put(ax, az, bx, bz, i + 1, j); put(ax, az, bx, bz, i + 1, j + 1); put(ax, az, bx, bz, i, j + 1); }
      }
    }
    pos.needsUpdate = col.needsUpdate = true;
    return v;
  };

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time, dt = clock.step(t), list = state.starFx;
      // 내 별이 없으면 컴퓨터 아군의 별을 그린다
      const who = !state.mechanic.stars?.length && state.ally?.mechanic?.stars?.length ? 'allyAI' : 'player', st = who === 'player' ? state.mechanic : state.ally!.mechanic!, live = st.stars ?? [];
      const pole = state.ultRuns?.find((r) => r.kind === 'poleStar');
      if (!list?.length && !live.length && !pole && sparks.live === 0) { if (group.visible) group.visible = false; return; }
      group.visible = true;
      rings.begin(ctx.camera); flat.begin(ctx.camera); glows.begin(ctx.camera); stars.begin(ctx.camera); beams.begin(ctx.camera);
      right.setFromMatrixColumn(ctx.camera.matrixWorld, 0);
      let ng = 0;
      const gem = (x: number, y: number, z: number, size: number, rot: number): void => { if (ng >= 40 || size < 0.05) return; gems.setMatrixAt(ng++, _m.compose(_p.set(x, y, z), _q.copy(ctx.camera.quaternion).multiply(_z.setFromAxisAngle(AX, rot)), _s.setScalar(size))); };
      const flying = (p: SkyStar) => list?.find((f) => f.kind === 'fly' && f.to && t - f.at < FLY && t >= f.at && Math.abs(f.to.x - p.x) < 1 && Math.abs(f.to.y - p.y) < 1);
      const once = (key: string): boolean => { if (burst.has(key)) return false; burst.add(key); return true; };
      const spray = (x: number, y: number, z: number, n: number, c: THREE.Color, sp: number, up: number, size = 0.4): void => {
        const cnt = Math.ceil(n * (ctx.heavy ? 1 : 0.5));
        for (let j = 0; j < cnt; j++) { const a = hash(j, x + z) * Math.PI * 2, q = sp * (0.5 + hash(z, j)); sparks.emit(x, y, z, Math.cos(a) * q, up * (0.5 + hash(j, 5)), Math.sin(a) * q, size, 0.6, c, 1, 8, 0.6, 0.8); }
      };
      /** 비스듬히 떨어지는 별 한 줄기. q: 0 하늘 → 1 땅 */
      const streak = (x: number, z: number, g: number, q: number, size: number, hot: THREE.Color): void => {
        const h = 30, dx = right.x * 11, dz = right.z * 11, at = (p: number): [number, number, number] => [x - dx * (1 - p), g + 0.6 + h * (1 - p), z - dz * (1 - p)];
        const [ax, ay, az] = at(Math.max(0, q - 0.42)), [bx, by, bz] = at(q);
        beams.add(ax, ay, az, bx, by, bz, size * 0.55, hot, 0.9); beams.add(ax, ay, az, bx, by, bz, size * 0.2, HOT, 1.2);
        glows.add(bx, by, bz, size * 2.4, hot, 0.8); stars.add(bx, by, bz, size * 2.2, HOT, 1, q * 4);
      };

      // 떠 있는 별과 별자리
      let verts = 0;
      if (live.length >= 3) {
        const ring = ringOf(live) as SkyStar[], k = starPower(state, who, live), age = t - (st.starLinkAt ?? -9);
        const draw = smooth(age / 0.5), bright = 0.45 + 0.4 * k + Math.max(0, 1 - age / 0.8) * 0.8;
        verts = floor(ring, k * draw * (1 + Math.max(0, 1 - age / 0.8)), t, ctx);
        ring.forEach((p, i) => {
          const q = ring[(i + 1) % ring.length], ax = p.x * S, az = p.y * S, bx = q.x * S, bz = q.y * S, ga = ctx.ground(ax, az), gb = ctx.ground(bx, bz);
          const mx = ax + (bx - ax) * draw, mz = az + (bz - az) * draw, ya = ga + HIGH, yb = ya + (gb - ga) * draw;
          beams.add(ax, ya, az, mx, yb, mz, 0.14, STAR, bright * 0.5);
          // 바닥에도 같은 선: 안팎을 가르는 진짜 경계는 여기다
          beams.add(ax, ga + 0.3, az, mx, ga + 0.3 + (gb - ga) * draw, mz, 0.42, STAR, bright * 0.85);
          // 선을 따라 흐르는 잔별
          const f = (t * 0.22 + i * 0.37) % 1; stars.add(ax + (bx - ax) * f, ya + (gb - ga) * f, az + (bz - az) * f, 0.7, HOT, 0.8 * draw, t);
        });
      }
      fillGeo.setDrawRange(0, verts); fill.visible = verts > 0;
      for (const p of live) {
        if (flying(p)) continue;
        const x = p.x * S, z = p.y * S, g = ctx.ground(x, z), up = smooth((t - p.born) / 0.6), left = p.until - t;
        const blink = left < 5 ? 0.45 + 0.55 * Math.abs(Math.sin(t * (left < 2 ? 9 : 5))) : 1, y = g + 0.5 + (HIGH - 0.5) * up + Math.sin(t * 1.4 + p.born) * 0.12;
        stars.add(x, y, z, 2.7, HOT, 0.95 * blink, Math.sin(t * 0.5 + p.born) * 0.12);
        gem(x, y, z, 1.45 * up * (0.75 + 0.25 * blink), Math.sin(t * 0.5 + p.born) * 0.12);
        glows.add(x, y, z, 3.6, STAR, 0.4 * blink);
        beams.add(x, g + 0.1, z, x, y, z, 0.28, STAR, 0.32 * blink);
        rings.add(x, g + 0.14, z, 1.9, STAR, 0.75 * blink, 0);
      }

      if (list) for (const f of list) {
        const age = t - f.at;
        if (age < 0) continue;
        const x = f.x * S, z = f.y * S, g = ctx.ground(x, z), R = f.r * S, key = `${f.kind}:${f.at}:${f.x | 0}:${f.y | 0}`;
        if (f.kind === 'rise') {
          if (age < 0.7) { rings.add(x, g + 0.14, z, 1.5 + 5 * smooth(age / 0.7), STAR, 1.1 * (1 - age / 0.7), 0); if (once(key)) spray(x, g + 0.5, z, 9, HOT, 2.5, 7); }
        } else if (f.kind === 'link') {
          if (age < 0.7) glows.add(x, g + HIGH, z, 7 * (1 - age / 0.7) + 2, STAR, 0.8 * (1 - age / 0.7));
        } else if (f.kind === 'fade') {
          if (age < 0.6) stars.add(x, g + HIGH, z, 2.6 * (1 - age / 0.6), HOT, 1 - age / 0.6, age * 2);
        } else if (f.kind === 'fly') {
          const tx = (f.to?.x ?? f.x) * S, tz = (f.to?.y ?? f.y) * S, tg = ctx.ground(tx, tz), arc = 3 + Math.hypot(tx - x, tz - z) * 0.18;
          const at = (q: number): [number, number, number] => [x + (tx - x) * q, g + HIGH + (tg - g) * q + arc * 4 * q * (1 - q), z + (tz - z) * q];
          const q = smooth(age / FLY), k = age < FLY ? 1 : 1 - (age - FLY) / 0.7;
          if (k > 0) for (let i = 0; i < 9; i++) { const a = q * i / 9, b = q * (i + 1) / 9; beams.add(...at(a), ...at(b), 0.25 + 1.1 * (i + 1) / 9, i > 5 ? HOT : STAR, (0.25 + 0.75 * (i + 1) / 9) * k); }
          if (age < FLY) { const [px, py, pz] = at(q); gem(px, py, pz, 2.1, age * 9); stars.add(px, py, pz, 4.4, HOT, 1, age * 9); glows.add(px, py, pz, 6, STAR, 0.8); rings.add(tx, tg + 0.14, tz, 3 + 4 * (1 - q), STAR, 1, 0); if (ctx.heavy || Math.floor(t * 30) % 2) sparks.emit(px, py, pz, (hash(age * 90, 1) - 0.5) * 4, -1 - hash(age * 90, 2) * 3, (hash(age * 90, 3) - 0.5) * 4, 0.45, 0.7, STAR, 1, 5, 0.6, 0.8); }
          else if (age < FLY + 0.7) { const h = (age - FLY) / 0.7; if (once(key)) spray(tx, tg + HIGH, tz, 14, HOT, 6, 3, 0.45); rings.add(tx, tg + 0.14, tz, 2 + 8 * smooth(h), HOT, 1.2 * (1 - h), 0); beams.add(tx, tg, tz, tx, tg + HIGH, tz, 1.4 * (1 - h), STAR, 1 - h); }
        } else if (f.kind === 'shower') {
          // 별빛 내리기: 별에서 아래로 쏟아지는 가는 빛줄기들
          if (age > SHOW) continue;
          const k = 1 - age / SHOW;
          for (let i = 0; i < (ctx.heavy ? 14 : 7); i++) {
            const a = hash(i, f.x) * Math.PI * 2, d = Math.sqrt(hash(f.y, i)) * R, q = (age * 1.3 + hash(i, 9)) % 1, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, gy = ctx.ground(px, pz), y = gy + HIGH * 1.3 * (1 - q);
            beams.add(px, y + 1.6, pz, px, y, pz, 0.14, GOLD, 0.9 * k); stars.add(px, y, pz, 0.6, GOLD, k, i);
          }
          rings.add(x, g + 0.14, z, R * 2 * smooth(age / 0.5), GOLD, 0.7 * k, 0);
        } else { // drop: 떠 있던 자리에서 곧장 · meteor: 하늘에서 비스듬히
          const land = f.kind === 'drop' ? 0.22 : f.land ?? 0.3;
          if (age < land) {
            const q = age / land;
            if (f.kind === 'drop') { const y = g + HIGH * (1 - q * q); gem(x, y, z, 1.5, q * 5); stars.add(x, y, z, 2.4, HOT, 1, 0); beams.add(x, y + 2.4, z, x, y, z, 0.8, STAR, 0.9); }
            else { const w = 11 * (1 - q); gem(x - right.x * w, g + 0.6 + 30 * (1 - q), z - right.z * w, Math.max(1.6, R * 0.16), q * 6); streak(x, z, g, q, Math.max(1.3, R * 0.16), STAR); rings.add(x, g + 0.13, z, R * 2, STAR, 0.5 * (0.4 + 0.6 * q), 0); }
          } else if (age < land + 0.55) {
            const h = (age - land) / 0.55;
            if (once(key)) { spray(x, g + 0.6, z, R > 10 ? 20 : 12, HOT, 7, 6, 0.45); vfx.kick = Math.max(vfx.kick, R > 10 ? 0.035 : 0.015); }
            rings.add(x, g + 0.15, z, R * 2.1 * smooth(h), HOT, 1.1 * (1 - h), 0);
            glows.add(x, g + 0.9, z, R * 1.5, STAR, 0.9 * (1 - h) ** 2);
            stars.add(x, g + 1.2, z, R * 1.3 * (1 - h * 0.5), HOT, (1 - h) ** 2, 0.3);
          }
        }
      }

      if (pole) {
        // 북극성: 보고 있는 곳 위 먼 하늘에 큰 별 + 땅에서 떠오르는 잔별
        const k = smooth((t - pole.start) / 0.8) * smooth((pole.until - t) / 0.8);
        lookPoint(ctx.camera, look);
        const back = right.clone().cross(new THREE.Vector3(0, 1, 0)).multiplyScalar(-1), y = ctx.ground(look.x, look.z) + 9, px = look.x + back.x * 9, pz = look.z + back.z * 9;
        stars.add(px, y, pz, 13 * k, HOT, 0.9 * k, 0); glows.add(px, y, pz, 11 * k, STAR, 0.5 * k);
        // 땅에 드리운 별빛 무늬: 천천히 도는 큰 네 갈래 별
        flat.add(look.x, ctx.ground(look.x, look.z) + 0.3, look.z, 46 * k, STAR, 0.34 * k, t * 0.12);
        beams.add(px, y, pz, look.x, ctx.ground(look.x, look.z), look.z, 5, STAR, 0.16 * k);
        for (let i = 0; i < (ctx.heavy ? 34 : 16); i++) {
          const x = look.x + (hash(i, 1) - 0.5) * 70, z = look.z + (hash(i, 2) - 0.5) * 50, q = (t * 0.18 + hash(i, 3)) % 1;
          stars.add(x, ctx.ground(x, z) + 0.4 + q * 6, z, 0.75 + hash(i, 4) * 0.5, STAR, k * Math.sin(q * Math.PI), t * 0.5 + i);
        }
      }
      if (burst.size > 256) burst.clear();
      gems.count = ng; gems.instanceMatrix.needsUpdate = true;
      rings.end(); flat.end(); glows.end(); stars.end(); beams.end();
      sparks.tick(dt, ctx.camera);
    },
    dispose(): void {
      rings.dispose(); flat.dispose(); glows.dispose(); stars.dispose(); beams.dispose(); sparks.dispose(); fillGeo.dispose(); fillMat.dispose(); gemGeo.dispose(); (gems.material as THREE.Material).dispose(); gems.dispose();
      disposeTex(ringT, dot, band, starT);
    },
  };
  return vfx;
}
