/**
 * 볼코바 궁극기 「군집 폭풍」 입체 연출 (그림만. 읽는 값: state.droneStorm {until, owner}, state.droneZaps 의 big 레이저)
 *
 *  · 여는 순간 : 내 병력 한가운데에서 청록 육각 격자 물결이 바닥을 훑으며 퍼져 나간다 (드론 떼가 전장을 '훑어 보는' 신호).
 *  · 폭풍 벽 : 병력 무리를 둘러싸고 검은 눈알 드론 수십 기가 태풍의 눈벽처럼 돈다 (하늘에서 소용돌이치며 내려와 자리 잡는다).
 *               드론마다 청록 빛 꼬리가 남고, 공중에 데이터 고리 두 겹이 엇갈려 돌며, 바닥에는 땅 굴곡을 따라 휜 경계 고리가 돈다.
 *               가운데(병력과 싸움)는 비워 두어 전투가 그대로 보인다.
 *  · 조준 표지 : 폭풍 레이저(0.5초마다)에 맞은 적 발밑에 네모 조준 틀이 조여들며 번쩍인다.
 *  · 끝      : 드론 벽이 넓어지며 위로 흩어져 사라진다.
 * 병력 곁을 빠르게 도는 드론과 레이저 줄기는 droneFlock·battle3d 가 그대로 그린다 (겹치지 않게 하늘과 바닥만 맡는다).
 */
import * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { eyePodGeos } from '../droneFlock';
import { GroundDecal, Sprites, canvasTex, softDot, smooth, hash, disposeTex } from './kitB';

const CYAN = new THREE.Color(0x4fd1e8);
const CYAN_HI = new THREE.Color(0x9ff4ff);
const WHITE = new THREE.Color(0xe8fdff);
/** 소용돌이 드론 수 (가벼운 그래픽은 절반) */
const POD_MAX = 96;
const LOCK_MAX = 32;
const LOCK_LIFE = 0.55;
const OPEN = 1.4;
const CLOSE = 1.2;

export function makeVolkovaUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  // 텍스처
  const hexTex = canvasTex(512, (g, c) => {
    // 육각 격자 + 가장자리로 흐려지는 둥근 가림
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2;
    const s = 18, w = s * 1.5, h = s * Math.sqrt(3);
    for (let x = -s; x < c * 2 + s; x += w) for (let y = -h; y < c * 2 + h; y += h) {
      const oy = y + ((Math.round(x / w) & 1) ? h / 2 : 0);
      g.beginPath();
      for (let k = 0; k <= 6; k++) { const a = (k * Math.PI) / 3; const px = x + Math.cos(a) * s * 0.9, py = oy + Math.sin(a) * s * 0.9; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
      g.stroke();
    }
    g.globalCompositeOperation = 'destination-in';
    const gr = g.createRadialGradient(c, c, 0, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,0.15)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.93, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
  });
  const dataTex = canvasTex(256, (g, c) => {
    // 데이터 고리: 끊긴 호 + 눈금
    g.strokeStyle = '#fff'; g.lineCap = 'butt';
    for (let i = 0; i < 14; i++) {
      const a0 = (i / 14) * Math.PI * 2, len = 0.18 + hash(i, 3) * 0.22;
      g.lineWidth = 3 + hash(i, 5) * 4;
      g.beginPath(); g.arc(c, c, c * 0.9, a0, a0 + len); g.stroke();
    }
    g.lineWidth = 1.5;
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2, r0 = c * (i % 6 === 0 ? 0.72 : 0.78);
      g.beginPath(); g.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0); g.lineTo(c + Math.cos(a) * c * 0.83, c + Math.sin(a) * c * 0.83); g.stroke();
    }
  });
  const lockTex = canvasTex(128, (g, c) => {
    // 네모 조준 틀: 네 귀퉁이 꺾쇠 + 가운데 점
    g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = 'square';
    const r = c * 0.78, l = c * 0.4;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      g.beginPath(); g.moveTo(c + sx * r, c + sy * (r - l)); g.lineTo(c + sx * r, c + sy * r); g.lineTo(c + sx * (r - l), c + sy * r); g.stroke();
    }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(c, c, 6, 0, Math.PI * 2); g.fill();
  });
  const dot = softDot();

  // 바닥 격자 물결 (한 장)
  const flatGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const hex = new GroundDecal(hexTex, CYAN.clone().multiplyScalar(2.2), true, 40);
  const edge = new GroundDecal(dataTex, CYAN.clone().multiplyScalar(2.4), true, 32);
  // 공중 데이터 고리 두 겹 (바닥 경계 고리는 땅을 따라 휜다)
  const ringMats: THREE.MeshBasicMaterial[] = [];
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const m = new THREE.MeshBasicMaterial({ color: (i === 0 ? CYAN_HI : CYAN).clone().multiplyScalar(2.4), map: dataTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
    ringMats.push(m); const r = new THREE.Mesh(flatGeo, m); rings.push(r);
  }
  // 소용돌이 드론
  const pod = eyePodGeos(1.25);
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x23272d, roughness: 0.35, metalness: 0.8, emissive: 0x0c3a44, emissiveIntensity: 0.6 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: CYAN_HI.clone().multiplyScalar(3), toneMapped: false });
  const hull = new THREE.InstancedMesh(pod.hull, hullMat, POD_MAX);
  const eye = new THREE.InstancedMesh(pod.glow, eyeMat, POD_MAX);
  pod.spin.dispose();
  for (const im of [hull, eye]) { im.count = 0; im.frustumCulled = false; }
  // 빛 점 (소용돌이 사이 반짝임 · 조준 섬광)
  const sparks = new Sprites(POD_MAX * 2 + LOCK_MAX, dot);
  const locks = new Sprites(LOCK_MAX, lockTex, true, true, 7, true);
  group.add(hex.mesh, edge.mesh, ...rings, hull, eye, sparks.mesh, locks.mesh);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  // 상태
  let until = -1, startAt = -1, endAt = -1;
  let cx = 0, cz = 0, have = false, Rw = -1;
  let lastZap = -1;
  const lockX = new Float32Array(LOCK_MAX), lockZ = new Float32Array(LOCK_MAX), lockAt = new Float32Array(LOCK_MAX).fill(-99);
  let lockI = 0;

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const st = state.droneStorm;
      const t = state.time;
      const live = !!st && t < st.until;
      if (!live && endAt < 0 && startAt < 0) { if (group.visible) group.visible = false; return; }
      if (live && st!.until !== until) {
        // 새 폭풍 (또는 늘어난 폭풍)
        if (startAt < 0 || endAt >= 0) { startAt = t; vfx.kick = 0.25; have = false; Rw = -1; lastZap = t - 0.01; }
        until = st!.until; endAt = -1;
      }
      if (!live && startAt >= 0 && endAt < 0) endAt = t;
      if (endAt >= 0 && t - endAt > CLOSE) { startAt = -1; endAt = -1; until = -1; group.visible = false; hull.count = eye.count = 0; return; }
      group.visible = true;
      const owner = st?.owner ?? 'player';
      // 병력 무리 한가운데 (천천히 따라간다)
      let sx = 0, sz = 0, n = 0;
      for (const u of state.units) if (u.controller === owner && u.hp > 0 && u.stats.drone) { sx += u.pos.x; sz += u.pos.y; n++; }
      if (!n) for (const u of state.units) if (u.controller === owner && u.hp > 0) { sx += u.pos.x; sz += u.pos.y; n++; }
      if (n) {
        const tx = (sx / n) * S, tz = (sz / n) * S;
        if (!have) { cx = tx; cz = tz; have = true; } else { cx += (tx - cx) * 0.04; cz += (tz - cz) * 0.04; }
      }
      if (t < startAt) startAt = t;   // 전투 시간이 되감기면(다시 시작 등) 그때부터 센다
      const age = t - startAt;
      const open = smooth(age / OPEN);
      const close = endAt >= 0 ? smooth((t - endAt) / CLOSE) : 0;
      const gy = ctx.ground(cx, cz);
      const fade = 1 - close;

      // 바닥 격자 물결: 0 → 70m, 한 번 퍼지고 사라진다
      const wave = Math.min(1, age / 1.6);
      if (wave < 1) hex.place(cx, cz, 4 + 66 * (1 - (1 - wave) ** 2), 0, (wave < 0.1 ? wave / 0.1 : 1) * (1 - wave) * 0.6, ctx.ground, 0.3);
      else hex.hide();

      // 폭풍 벽: 병력 무리를 둘러싸고 드론 떼가 태풍 눈벽처럼 돈다 (가운데는 비워 싸움이 보이게)
      let far = 0;
      for (const u of state.units) if (u.controller === owner && u.hp > 0) far = Math.max(far, Math.hypot(u.pos.x * S - cx, u.pos.y * S - cz));
      const want = Math.max(13, Math.min(30, far + 8));
      Rw = Rw < 0 ? want : Rw + (want - Rw) * 0.03;
      const spread = 0.3 + 0.7 * open;
      const heavy = ctx.heavy;
      const cnt = heavy ? POD_MAX : POD_MAX / 2;
      let c = 0;
      sparks.begin(ctx.camera);
      if (fade > 0.02) for (let i = 0; i < cnt; i++) {
        const h = hash(i, 1);
        const R = Rw * (0.82 + 0.36 * hash(i, 3)) * spread * (1 + close * 0.8);
        const w = (1.1 + 0.9 * hash(i, 5)) * (i % 7 === 0 ? -0.6 : 1);
        const a = hash(i, 2) * Math.PI * 2 + age * w + (1 - open) * 5;
        // 하늘에서 소용돌이치며 내려와 자리 잡고, 끝나면 위로 흩어진다
        const y = gy + 2.2 + h * 7 + 0.6 * Math.sin(age * 2.2 + i) + (1 - open) * 22 * (0.5 + h) + close * 14 * hash(i, 4);
        const x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R;
        const dx = -Math.sin(a) * Math.sign(w), dz = Math.cos(a) * Math.sign(w);
        // 머리 = 도는 방향, 눈은 안쪽(병력 쪽) 아래를 본다
        eul.set(0, -Math.atan2(dz, dx) + 0.6 * Math.sign(w), -0.45);
        q.setFromEuler(eul);
        const sc = (0.85 + 0.4 * hash(i, 6)) * (0.5 + 0.5 * open) * fade;
        m4.compose(p.set(x, y, z), q, one.set(sc, sc, sc));
        hull.setMatrixAt(c, m4); eye.setMatrixAt(c, m4);
        c++;
        // 지나온 자리의 빛 꼬리 (점 둘)
        for (let k = 1; k <= 2; k++) {
          const ta = a - Math.sign(w) * 0.09 * k;
          sparks.add(cx + Math.cos(ta) * R, y, cz + Math.sin(ta) * R, 1.3 - k * 0.3, CYAN, (0.9 - k * 0.3) * fade * open);
        }
      }
      hull.count = eye.count = c;
      hull.instanceMatrix.needsUpdate = true; eye.instanceMatrix.needsUpdate = true;

      // 데이터 고리: 바닥(폭풍 경계) · 허리 · 위 세 겹이 엇갈려 돈다
      edge.place(cx, cz, Rw * 1.12 * spread * (1 + close * 0.8), age * 0.5, 0.8 * open * fade * (0.8 + 0.2 * Math.sin(age * 3)), ctx.ground, 0.3);
      for (let i = 0; i < 2; i++) {
        const r = rings[i];
        r.position.set(cx, gy + 3 + i * 3.5, cz);
        r.scale.setScalar(Rw * (1 - i * 0.05) * spread * (1 + close * 0.8));
        r.rotation.set(0, (i % 2 ? 1 : -1) * age * (0.4 - i * 0.1), 0);
        ringMats[i].opacity = 0.4 * open * fade * (0.8 + 0.2 * Math.sin(age * 3 + i * 2));
      }

      // 조준 표지: 새 폭풍 레이저(big) 마다 하나
      const zs = state.droneZaps;
      if (zs && live) {
        let newest = lastZap;
        for (const z of zs) {
          if (!z.big || z.at <= lastZap) continue;
          if (z.at > newest) newest = z.at;
          lockX[lockI] = z.bx * S; lockZ[lockI] = z.by * S; lockAt[lockI] = t; lockI = (lockI + 1) % LOCK_MAX;
        }
        lastZap = newest;
      }
      locks.begin(ctx.camera);
      for (let i = 0; i < LOCK_MAX; i++) {
        const a = t - lockAt[i];
        if (a < 0 || a > LOCK_LIFE) continue;
        const k = a / LOCK_LIFE;
        const x = lockX[i], z = lockZ[i], y = ctx.ground(x, z) + 0.25;
        const size = 7 - 4.2 * smooth(k * 2.2);
        locks.add(x, y, z, size, CYAN_HI, 2.4 * (1 - k * k), Math.PI / 4 * (1 - smooth(k * 2)));
        if (a < 0.15) sparks.add(x, y + 1, z, 5 * (1 - a / 0.15), WHITE, 1.6);
      }
      locks.end(); sparks.end();
    },
    dispose(): void {
      flatGeo.dispose(); hex.dispose(); edge.dispose(); for (const m of ringMats) m.dispose();
      pod.hull.dispose(); pod.glow.dispose(); hullMat.dispose(); eyeMat.dispose(); hull.dispose(); eye.dispose();
      sparks.dispose(); locks.dispose();
      disposeTex(hexTex, dataTex, lockTex, dot);
    },
  };
  return vfx;
}
