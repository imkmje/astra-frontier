/**
 * 쉼터 모형: 되살아나고 회복하고 물건을 사는 곳. 전장마다 다른 곳으로 짓는다.
 * 호라이즌 로드는 사막 오아시스, 실반 크로스는 이끼 샘과 버섯 상점, 글라시아는 얼음 사이의 온천, 스텔라 브리지는 별자리 관측대, 솔리스 스퀘어는 해시계 마당.
 * 편은 천과 빛의 색(우리 푸른빛, 적 붉은빛)으로 가른다. 바닥은 땅의 높낮이를 따라 눕힌다.
 */
import * as THREE from 'three';
import { FOUNTAIN_R, HAVEN_POS, HAVEN_SPOT, MAP, type MapId } from './map';
import { TAU, box, fuse, lathe, photoMat, rib } from './shapes';
import type { Battle3D } from '../render3d/battle3d';
import { capGeo, spireGeo, spireMat } from '../render3d/field/growth';
import { leafMat, placeLeaves, treeGeo } from '../render3d/field/plants';
import { instanced, trs } from '../render3d/field/shared';

/** 바닥 돌빛, 안쪽 고리, 물빛 */
const FLOOR: Record<MapId, { stone: [string, number]; ring: number; water: number }> = {
  horizon: { stone: ['brick', 0xe0b48a], ring: 0x8a4a2c, water: 0x2fb8b0 },
  sylvan: { stone: ['road', 0x8fa07c], ring: 0x2c4422, water: 0x3fd0a0 },
  glacia: { stone: ['marble', 0x8fa6ba], ring: 0xd8ecf8, water: 0x58c8e8 },
  stellar: { stone: ['marble', 0x46486a], ring: 0xd8b060, water: 0x9a8cff },
  solis: { stone: ['road', 0xd8b47c], ring: 0x6a4a28, water: 0x58c8c0 },
};

export function raiseHavens(b3: Battle3D, root: THREE.Group, junk: Array<{ dispose(): void }>): void {
  const S = b3.unit, id = MAP.id, F = FLOOR[id], y = (x: number, z: number) => b3.heightAt(x, z), R = FOUNTAIN_R * S;
  const keep = <T extends { dispose(): void }>(m: T): T => { junk.push(m); return m; };
  const lit = (c: number, k: number) => { const m = keep(new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.4 })); m.userData.lit = true; return m; };
  const cloth = (c: number) => keep(new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, side: THREE.DoubleSide, vertexColors: true }));
  const floor = keep(photoMat(F.stone[0], { color: F.stone[1], roughness: 0.85 }, 1)), stone = keep(photoMat('marble', { color: { horizon: 0xd8a47c, sylvan: 0x8a9a78, glacia: 0xa8bccc, stellar: 0xd8d4e8, solis: 0xd8b070 }[id], roughness: 0.8 }, 1));
  const wood = keep(new THREE.MeshStandardMaterial({ color: id === 'glacia' ? 0x5a4636 : 0x6e4c30, roughness: 0.9, vertexColors: true })), gold = keep(photoMat('iron', { color: 0xd0a04c, roughness: 0.35, metalness: 0.9 })), ringM = keep(new THREE.MeshStandardMaterial({ color: F.ring, roughness: 0.7, metalness: id === 'stellar' ? 0.7 : 0 }));
  const pale = cloth(id === 'horizon' ? 0xf0dcb4 : 0xe8e4dc), snow = cloth(0xeef6fc), clay = cloth(0xb0633a), leaf = cloth(0x4c8c3a), water = keep(new THREE.MeshStandardMaterial({ color: F.water, emissive: F.water, emissiveIntensity: 0.35, roughness: 0.08, metalness: 0.1 })); water.userData.lit = true;

  for (const side of ['player', 'enemy'] as const) {
    const c = HAVEN_POS[side], cx = c.x * S, cz = c.y * S, d = side === 'player' ? 1 : -1, blue = side === 'player';
    const glow = lit(blue ? 0x2f8fe0 : 0xe0401c, 0.9), dye = cloth(blue ? 0x2c6fc0 : 0xb03424);
    const part = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, py = 0, z = 0, turn?: [number, number, number]): THREE.Mesh => { const o = new THREE.Mesh(g, m); o.position.set(x, py, z); if (turn) o.rotation.set(...turn); return o; };
    /** 땅에 눕힌 고리 (r1 만 물결치게 할 수 있다) */
    const lay = (r0: number, r1: number, up: number, m: THREE.Material, ox = 0, oz = 0, wave = 0): void => {
      const n = 72, k = Math.max(1, Math.round((r1 - r0) / 1.1)), pos: number[] = [], uv: number[] = [], idx: number[] = [], g = keep(new THREE.BufferGeometry());
      for (let i = 0; i <= k; i++) for (let j = 0; j <= n; j++) {
        const a = j / n * TAU, rr = r0 + (r1 - r0) * i / k, r = rr * (1 + wave * (Math.sin(a * 3 + 1) * 0.6 + Math.sin(a * 7) * 0.4)), x = cx + ox + Math.cos(a) * r, z = cz + oz + Math.sin(a) * r; pos.push(x, y(x, z) + up, z); uv.push(x * 0.16, z * 0.16);
        if (i < k && j < n) { const q = i * (n + 1) + j; idx.push(q, q + n + 2, q + n + 1, q, q + 1, q + n + 2); }
      }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(0.85), 3)); g.setIndex(idx); g.computeVertexNormals();
      const o = new THREE.Mesh(g, m); o.receiveShadow = true; root.add(o);
    };
    /** 쉼터 한가운데에서 (x, z) 만큼 떨어진 곳에 세운다. 재질마다 한 덩이로 합친다 */
    const set = (g: THREE.Group, x: number, z: number, turn = 0, k = 1.3): void => {
      const o = fuse(g, 0.3, 0.3); g.traverse((m) => (m as THREE.Mesh).geometry?.dispose()); const wx = cx + x, wz = cz + z; o.position.set(wx, y(wx, wz) - 0.05, wz); o.rotation.y = turn; o.scale.setScalar(k); root.add(o); for (const m of o.children as THREE.Mesh[]) junk.push(m.geometry);
    };
    const jar = (x: number, py: number, z: number, m: THREE.Material, k = 1) => part(lathe([[0, 0], [0.2, 0], [0.26, 0.3], [0.1, 0.48], [0.13, 0.62], [0, 0.62]], 10).scale(k, k, k), m, x, py, z);
    const crate = (g: THREE.Group, x: number, z: number, s: number, py = 0) => g.add(part(box(s, s, s), wood, x, py + s / 2, z), part(box(s * 1.04, s * 0.12, s * 1.04), gold, x, py + s * 0.8, z));
    const goods = (g: THREE.Group, py: number, z: number) => { for (let i = 0; i < 6; i++) g.add(jar(-2 + i * 0.8, py, z, i % 2 ? gold : glow)); };
    /** 테두리 둘레의 자리 (드나드는 길 쪽은 비운다) */
    const rim = [0.62, 0.86, 1.14, 1.38, 1.62].map((a) => [Math.cos(a * Math.PI) * R * d, Math.sin(a * Math.PI) * R] as const), shop = new THREE.Group(), { shop: P, spring: Q } = HAVEN_SPOT, SX = d * R * P.x, SZ = R * P.y, WX = d * R * Q.x, WZ = R * Q.y;

    lay(0, R * 0.96, 0.07, floor, 0, 0, id === 'sylvan' ? 0.03 : 0); lay(R * 0.96, R, 0.12, glow);

    if (id === 'horizon') {
      lay(R * 0.55, R * 0.6, 0.1, ringM); lay(R * 0.63, R * 0.645, 0.1, ringM);
      // 오아시스: 모래 위로 고인 물과 둘레 돌, 야자수 셋
      lay(0, 3.7, 0.3, water, WX, WZ, 0.05);
      const pool = new THREE.Group(); for (let i = 0; i < 15; i++) { const a = i / 15 * TAU, k = 0.7 + (i * 7 % 5) * 0.13; pool.add(part(box(1.3 * k, 0.8 * k, 1 * k, 0.25), stone, Math.cos(a) * 3.8, 0.15, Math.sin(a) * 3.8, [0, -a + 0.3, 0.1])); } set(pool, WX, WZ, 0, 1);
      for (const [x, z, h, turn] of [[-3.6, -2.4, 7.6, 0.4], [2.6, -3.4, 6.4, 2.4], [-4.8, 1, 5.2, 3.6]] as const) {
        const g = new THREE.Group(); g.add(part(rib([[0, 0, 0.8, 0.8], [0.25, h * 0.35, 0.55, 0.55], [0.75, h * 0.7, 0.46, 0.46], [1.5, h, 0.4, 0.4]], 14), wood));
        for (let i = 0; i < 9; i++) { const f = part(rib([[0, 0, 0.1, 0.35], [1.1, 0.5, 0.08, 0.95], [2.3, 0.1, 0.06, 0.75], [3.1, -1.1, 0.03, 0.05]], 10), leaf, 1.5, h, 0); f.rotation.y = i / 9 * TAU + (i % 2) * 0.2; g.add(f); }
        for (let i = 0; i < 3; i++) g.add(part(new THREE.SphereGeometry(0.24, 8, 6), clay, 1.5 + Math.cos(i * 2.1) * 0.3, h - 0.35, Math.sin(i * 2.1) * 0.3)); set(g, WX + x, WZ + z, turn, 1);
      }
      // 대상의 천막: 가운데가 솟은 줄무늬 지붕과 양탄자, 항아리
      for (let i = 0; i < 16; i++) shop.add(part(new THREE.CylinderGeometry(0.25, 3.5, 2.2, 3, 3, true, i / 16 * TAU, TAU / 16), i % 2 ? pale : dye, 0, 4.4, 0), part(new THREE.CylinderGeometry(3.5, 3.6, 0.55, 2, 1, true, i / 16 * TAU, TAU / 16), i % 2 ? dye : pale, 0, 3.05, 0));
      for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; shop.add(part(new THREE.CylinderGeometry(0.11, 0.14, 3.2, 7), wood, Math.cos(a) * 3.3, 1.6, Math.sin(a) * 3.3)); }
      shop.add(part(new THREE.CylinderGeometry(0.16, 0.2, 6, 8), wood, 0, 3, 0), part(new THREE.OctahedronGeometry(0.35).scale(1, 1.5, 1), glow, 0, 6, 0), part(box(6, 0.08, 2.6, 0.03), dye, 0, 0.12, 3.6), part(box(5.4, 0.1, 2, 0.03), pale, 0, 0.13, 3.6), part(box(4.4, 1.1, 1.1), wood, 0, 0.6, 1.9), part(box(4.7, 0.14, 1.4), gold, 0, 1.2, 1.9));
      goods(shop, 1.27, 1.9); shop.add(jar(-4.4, 0, 1.6, clay, 2.4), jar(-5.2, 0, 0.5, clay, 1.8), jar(4.3, 0, 2, clay, 2)); crate(shop, 4.6, 0.4, 1.3); set(shop, SX, SZ);
      for (const [x, z] of rim.slice(0, 4)) { const g = new THREE.Group(); g.add(part(lathe([[0, 0], [0.8, 0], [0.62, 0.5], [0.5, 1.9], [0.78, 2.2], [0.86, 2.6], [0.6, 2.6], [0, 2.3]], 9), clay), part(new THREE.ConeGeometry(0.42, 1.2, 7), glow, 0, 3, 0)); set(g, x, z); }
    } else if (id === 'sylvan') {
      lay(R * 0.5, R * 0.62, 0.09, ringM, 0, 0, 0.06); lay(R * 0.86, R * 0.95, 0.09, ringM, 0, 0, 0.03);
      // 샘: 이끼 낀 바위 틈에서 솟아 돌그릇 셋을 타고 내린다
      const well = new THREE.Group(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, k = 0.8 + (i * 5 % 4) * 0.25; well.add(part(new THREE.DodecahedronGeometry(1.15 * k, 1).scale(1.1, 0.8, 1), i % 3 ? stone : leaf, Math.cos(a) * 3.1, 0.3, Math.sin(a) * 2.6 - (Math.sin(a) < 0 ? 0.5 : 0), [i, i * 2, 0])); }
      for (const [x, h, z, r] of [[0, 3.1, -2, 1.3], [0.5, 1.9, -0.7, 1.6], [0, 0.75, 0.9, 2.2]] as const) well.add(part(lathe([[0, -0.7], [r * 0.5, -0.6], [r, 0], [r, 0.22], [r * 0.86, 0.22], [r * 0.8, 0.05], [0, 0]], 18), stone, x, h, z), part(new THREE.CylinderGeometry(r * 0.84, r * 0.84, 0.06, 18), water, x, h + 0.14, z), part(box(0.7, h > 1 ? 1.15 : 0.1, 0.1, 0.04), water, x, h - 0.45, z + r * 0.95));
      well.add(part(new THREE.DodecahedronGeometry(1.7, 1).scale(1.2, 1.3, 0.9), stone, 0, 1.5, -2.7)); set(well, WX, WZ, 0, 1.15);
      const t = treeGeo(4), bark = wood, lv = keep(leafMat(0x0c2012)), at = [[WX - d * 4, WZ - 3.4, 1.15], [SX + d * 7.6, SZ - 1.6, 0.95]].map(([x, z, k]) => trs(cx + x, y(cx + x, cz + z) - 0.3, cz + z, x, k)); keep(t.trunk); keep(t.crown); root.add(instanced(t.trunk, bark, at), placeLeaves(t.crown, lv, at, [0x34683a, 0x4a6c2c], 7));
      // 버섯 상점: 굵은 버섯 줄기 속을 파낸 가게
      const spots = [[1.3, 5.5, 1.5], [-1.6, 5.1, 1.8], [0.1, 6.05, 0.7], [2.5, 4.55, -0.2], [-2.7, 4.5, 0.2], [0, 4.7, 2.7]] as const;
      shop.add(part(lathe([[0, 0], [2.1, 0], [1.75, 0.8], [1.55, 2.4], [1.7, 3.6], [0, 3.6]], 22), pale), part(lathe([[0, 6.3], [1.2, 6.1], [2.6, 5.3], [3.6, 4], [3.75, 3.45], [3.4, 3.2], [1.6, 3.55], [0, 3.6]], 30), dye)); for (const [x, py, z] of spots) shop.add(part(new THREE.SphereGeometry(0.42, 10, 6).scale(1, 0.5, 1), pale, x, py, z));
      shop.add(part(new THREE.CylinderGeometry(0.75, 0.75, 0.2, 20).rotateX(Math.PI / 2), glow, 0, 2.55, 1.6), part(new THREE.TorusGeometry(0.8, 0.12, 6, 22), wood, 0, 2.55, 1.7), part(box(4.4, 0.24, 1.3, 0.1), wood, 0, 1.35, 2.5), part(lathe([[0, 0], [0.5, 0], [0.4, 1.3], [0, 1.3]], 8), wood, -1.5, 0, 2.5), part(lathe([[0, 0], [0.5, 0], [0.4, 1.3], [0, 1.3]], 8), wood, 1.5, 0, 2.5));
      goods(shop, 1.47, 2.5); crate(shop, 3.6, 1.6, 1.1); shop.add(jar(-3.3, 0, 1.9, clay, 1.9)); set(shop, SX, SZ);
      const cap = capGeo(3); keep(cap.body); keep(cap.glow); const m = rim.map(([x, z], i) => trs(cx + x, y(cx + x, cz + z) - 0.1, cz + z, i * 1.7, 2.1 + (i % 2) * 0.8)); root.add(instanced(cap.body, pale, m), instanced(cap.glow, glow, m, false));
    } else if (id === 'glacia') {
      lay(R * 0.58, R * 0.61, 0.1, ringM); lay(R * 0.9, R * 0.95, 0.1, snow, 0, 0, 0.01);
      // 온천: 얼음 기둥이 병풍처럼 둘러선 더운물. 김은 물 위에 낮게 깔린 흰 띠로 그린다
      lay(0, 4, 0.3, water, WX, WZ, 0.05); const steam = keep(new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.22, depthWrite: false })); for (const [r, h] of [[2.9, 0.9], [2, 1.6], [1.2, 2.4]]) { const o = part(keep(new THREE.SphereGeometry(r, 16, 8).scale(1, 0.28, 0.8)), steam, cx + WX, y(cx + WX, cz + WZ) + h, cz + WZ); root.add(o); }
      const pool = new THREE.Group(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, k = 0.75 + (i * 7 % 5) * 0.12; pool.add(part(box(1.4 * k, 0.8 * k, 1.1 * k, 0.25), i % 3 ? stone : snow, Math.cos(a) * 4.1, 0.15, Math.sin(a) * 4.1, [0, -a, 0.1])); } set(pool, WX, WZ, 0, 1);
      const ice = keep(spireMat(0x9adcff, 0.35)), sp = keep(spireGeo(11)); root.add(instanced(sp, ice, [[-4.6, -2.6, 1.3], [-2, -4.6, 1.7], [1.4, -5, 1.35], [4, -3.7, 0.9], [-5.4, 0.6, 0.8]].map(([x, z, k], i) => trs(cx + WX + x, y(cx + WX + x, cz + WZ + z) - 0.3, cz + WZ + z, i * 1.9, k))));
      // 눈집 상점: 눈벽돌 둥근 지붕, 안에서 비치는 불빛, 가죽 차양
      shop.add(part(new THREE.SphereGeometry(3.4, 26, 12, 0, TAU, 0, Math.PI / 2).scale(1, 1.05, 0.9), snow), part(new THREE.CylinderGeometry(1.35, 1.35, 1.6, 20, 1, false, 0, TAU).rotateX(Math.PI / 2), snow, 0, 0.9, 2.9), part(new THREE.CircleGeometry(1.1, 20), glow, 0, 0.95, 3.72));
      for (let i = 1; i < 4; i++) { const r = 3.42 * Math.cos(i * 0.36); shop.add(part(new THREE.TorusGeometry(r, 0.05, 4, 40).rotateX(Math.PI / 2).scale(1, 1, 0.9), stone, 0, 3.57 * Math.sin(i * 0.36), 0)); }
      shop.add(part(box(3.6, 0.12, 2.2, 0.04), dye, -3.9, 2.9, 1.6, [0.24, 0, 0]), part(box(3.7, 0.2, 0.4, 0.1), snow, -3.9, 2.66, 2.65)); for (const x of [-5.5, -2.3]) shop.add(part(new THREE.CylinderGeometry(0.1, 0.13, 2.7, 7), wood, x, 1.35, 2.5)); shop.add(part(box(3.4, 1.05, 1), wood, -3.9, 0.55, 2), part(box(3.7, 0.14, 1.3), gold, -3.9, 1.12, 2));
      for (let i = 0; i < 4; i++) shop.add(jar(-5.1 + i * 0.8, 1.19, 2, i % 2 ? gold : glow)); crate(shop, 4.1, 1.4, 1.3); crate(shop, 4, 1.3, 0.8, 1.3); set(shop, SX + d * 1.5, SZ, 0, 1.2);
      // 화로
      for (const [x, z] of rim.slice(0, 4)) { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; g.add(part(rib([[0.75, 0, 0.14, 0.14], [0.35, 1.1, 0.12, 0.12], [0.55, 1.9, 0.12, 0.12]], 6), wood, 0, 0, 0, [0, a, 0])); } g.add(part(lathe([[0, 1.3], [0.6, 1.5], [0.85, 2], [0.7, 2], [0, 1.7]], 14), gold), part(new THREE.ConeGeometry(0.5, 1.5, 7), glow, 0, 2.6, 0)); set(g, x, z); }
    } else if (id === 'solis') {
      // 해시계 마당: 눈금을 새긴 바닥
      for (const k of [0.34, 0.6, 0.86]) lay(R * k, R * k + (k === 0.6 ? 0.3 : 0.16), 0.11, ringM); const dial = new THREE.Group();
      for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, l = i % 6 ? (i % 2 ? 0.9 : 1.5) : 2.6; dial.add(part(box(l, 0.06, i % 6 ? 0.16 : 0.34, 0.02), i % 6 ? stone : gold, Math.cos(a) * (R * 0.84 - l / 2), 0.24, Math.sin(a) * (R * 0.84 - l / 2), [0, -a, 0])); } set(dial, 0, 0, 0, 1);
      // 회복 샘: 기울인 거울 접시에서 물이 떨어지는 우물
      const well = new THREE.Group(); well.add(part(lathe([[0, 0], [2.9, 0], [2.9, 0.4], [2.6, 0.5], [2.6, 1.05], [2.85, 1.15], [2.85, 1.35], [2.3, 1.35], [2.2, 1.05], [0, 1]], 8), stone), part(new THREE.CylinderGeometry(2.3, 2.3, 0.1, 24), water, 0, 1.18, 0), part(lathe([[0.55, 1], [0.4, 1.4], [0.32, 3.6], [0.5, 3.8], [0, 3.9]], 8), stone), part(lathe([[0, -0.3], [1.3, -0.12], [1.75, 0.2], [1.62, 0.24], [1.2, 0.02], [0, -0.14]], 24), gold, 0, 4.3, 0, [0.5, 0, 0]), part(new THREE.CylinderGeometry(1.45, 1.45, 0.05, 24), glow, 0, 4.42, 0.02, [0.5, 0, 0]), part(box(0.5, 2.6, 0.08, 0.03), water, 0, 2.6, 1.6));
      for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * TAU; well.add(part(box(0.7, 1.7, 0.7), stone, Math.cos(a) * 2.9, 0.85, Math.sin(a) * 2.9), part(new THREE.OctahedronGeometry(0.3), glow, Math.cos(a) * 2.9, 2.05, Math.sin(a) * 2.9)); } set(well, WX, WZ, 0, 1.15);
      // 상점: 아치창이 난 돌집, 둥근 거울 지붕, 편의 빛깔로 물들인 차양
      shop.add(part(box(6.4, 0.5, 5), stone, 0, 0.2, 0), part(box(5.6, 3.4, 4.2), stone, 0, 2, -0.2), part(box(6.1, 0.4, 4.7), gold, 0, 3.8, -0.2), part(lathe([[2.05, 0], [2.05, 0.5], [0, 0.5]], 20), stone, 0, 3.95, -0.2), part(new THREE.SphereGeometry(1.95, 24, 9, 0, TAU, 0, Math.PI / 2).scale(1, 0.85, 1), gold, 0, 4.4, -0.2), part(new THREE.ConeGeometry(0.16, 1.1, 6), gold, 0, 6.5, -0.2));
      for (const x of [-1.9, 0, 1.9]) shop.add(part(box(1.1, 1.7, 0.12), glow, x, 2.2, 1.92), part(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), glow, x, 3.05, 1.92));
      for (let i = 0; i < 7; i++) shop.add(part(box(0.86, 0.08, 1.9, 0.02), i % 2 ? pale : dye, -2.58 + i * 0.86, 2.95, 2.75, [0.36, 0, 0]), part(new THREE.CylinderGeometry(0.43, 0.43, 0.07, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).rotateZ(Math.PI), i % 2 ? pale : dye, -2.58 + i * 0.86, 2.62, 3.64)); for (const x of [-2.9, 2.9]) shop.add(part(new THREE.CylinderGeometry(0.09, 0.12, 2.7, 7), wood, x, 1.35, 3.55));
      shop.add(part(box(4.8, 1, 0.95), wood, 0, 0.55, 2.9), part(box(5.1, 0.14, 1.25), gold, 0, 1.1, 2.9)); goods(shop, 1.17, 2.9); crate(shop, 4.1, 1.6, 1.2); shop.add(jar(-4, 0, 1.9, clay, 2.1)); set(shop, SX, SZ, 0, 1.2);
      // 둘레: 거울 접시를 얹은 등
      for (const [x, z] of rim) { const g = new THREE.Group(); g.add(part(lathe([[0, 0], [0.75, 0], [0.75, 0.3], [0.42, 0.5], [0.24, 2.3], [0.42, 2.5], [0, 2.5]], 8), stone), part(new THREE.SphereGeometry(0.42, 12, 8), glow, 0, 2.95, 0), part(new THREE.CylinderGeometry(0.85, 0.85, 0.08, 20), gold, 0, 3.75, -0.2, [0.45, 0, 0]), part(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 5), gold, 0, 3.2, -0.5)); set(g, x, z); }
    } else {
      // 별자리판: 금줄을 그은 바닥, 별 여섯과 그 사이의 선
      for (const k of [0.3, 0.6, 0.63, 0.88]) lay(R * k, R * k + (k === 0.6 ? 0.28 : 0.13), 0.11, ringM); const chart = new THREE.Group(), st = [[-0.62, 0.1], [-0.3, 0.42], [0.05, 0.16], [0.4, 0.5], [0.66, 0.02], [0.24, -0.34], [-0.28, -0.26]].map(([x, z]) => [x * R * d, z * R]);
      st.forEach(([x, z], i) => { chart.add(part(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 4), glow, x, 0.3, z, [0, i, 0])); const n = st[(i + 1) % st.length], l = Math.hypot(n[0] - x, n[1] - z); if (i < 6) chart.add(part(box(l, 0.05, 0.1, 0.02), gold, (x + n[0]) / 2, 0.27, (z + n[1]) / 2, [0, -Math.atan2(n[1] - z, n[0] - x), 0])); }); set(chart, 0, 0, 0, 1);
      // 회복 샘: 떠 있는 수정과 혼천의 고리
      const orb = new THREE.Group(); orb.add(part(lathe([[0, 0], [2.7, 0], [2.7, 0.35], [2.2, 0.55], [2.1, 1.1], [2.5, 1.3], [2.5, 1.6], [2.05, 1.6], [1.9, 1.25], [0, 1.2]], 32), stone), part(new THREE.CylinderGeometry(2, 2, 0.1, 30), water, 0, 1.4, 0), part(new THREE.TorusGeometry(2.6, 0.06, 6, 40).rotateX(Math.PI / 2), gold, 0, 1.5, 0), part(new THREE.OctahedronGeometry(0.85).scale(1, 1.7, 1), glow, 0, 4.5, 0));
      for (const [r, a, b] of [[2.1, 1.2, 0.2], [1.75, 0.4, 0.9], [2.4, 1.7, -0.5]]) orb.add(part(new THREE.TorusGeometry(r, 0.075, 6, 44), gold, 0, 4.5, 0, [a, 0, b])); set(orb, WX, WZ, 0, 1.2);
      // 관측대 상점: 갈라진 둥근 지붕 사이로 망원경이 나와 있다
      shop.add(part(lathe([[0, 0], [2.9, 0], [2.9, 0.4], [2.6, 0.5], [2.6, 3], [2.85, 3.15], [2.85, 3.4], [0, 3.4]], 30), stone), part(new THREE.SphereGeometry(2.75, 28, 12, Math.PI * 0.6, TAU - Math.PI * 0.2, 0, Math.PI / 2), dye, 0, 3.4, 0), part(new THREE.TorusGeometry(2.8, 0.1, 6, 40).rotateX(Math.PI / 2), gold, 0, 3.4, 0));
      for (const k of [0.35, 0.75, 1.15]) shop.add(part(new THREE.TorusGeometry(2.77 * Math.cos(k), 0.05, 5, 36).rotateX(Math.PI / 2), gold, 0, 3.4 + 2.77 * Math.sin(k), 0)); shop.add(part(lathe([[0, 0], [0.55, 0], [0.45, 2.4], [0.62, 2.5], [0.62, 3], [0.5, 3], [0, 2.9]], 16), gold, 0.3, 4.3, 0.8, [0.75, 0, -0.5]));
      shop.add(part(box(2.6, 1.5, 0.3), glow, 0, 1.9, 2.42), part(box(4.4, 0.95, 1), stone, 0, 0.5, 3.2), part(box(4.8, 0.16, 1.4), gold, 0, 1.05, 3.2)); goods(shop, 1.13, 3.2); crate(shop, 3.9, 1.6, 1.1); set(shop, SX, SZ);
      for (const [x, z] of rim) { const g = new THREE.Group(); g.add(part(lathe([[0, 0], [0.7, 0], [0.7, 0.3], [0.4, 0.5], [0.3, 1.7], [0.55, 1.95], [0, 2]], 12), stone), part(new THREE.OctahedronGeometry(0.45).scale(1, 1.8, 1), glow, 0, 3.2, 0), part(new THREE.TorusGeometry(0.62, 0.05, 5, 22).rotateX(Math.PI / 2), gold, 0, 3.2, 0)); set(g, x, z); }
    }
  }
}
