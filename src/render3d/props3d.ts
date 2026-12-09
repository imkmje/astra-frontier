/**
 * 개척 전선 전장 소품: 각진 사암 바위, 에테르 결정 군락, 합금 광맥(채굴 장비).
 * 실사 스캔 바위 대신 기체와 같은 '덩어리 + 각진 면' 화풍으로 맞춘다.
 */
import * as THREE from 'three';

function rng(seed: number): () => number {
  let s = (Math.abs(Math.round(seed * 7919)) % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const SAND = { dark: new THREE.Color(0x3e281c), mid: new THREE.Color(0x734a30), light: new THREE.Color(0x9c6e48), dust: new THREE.Color(0xb68c62) };

/**
 * 각진 바위 한 덩이(지름 약 2, 바닥 y=0).
 * 둥근 덩어리를 몇 번 평면으로 잘라 넓은 면을 만들고, 높이에 따라 지층 띠 색을 칠한다.
 * tall: 키 배율(절벽 기둥은 크게), cuts: 잘라 낼 면 수
 */
export function rockGeo(seed: number, tall = 0.7, cuts = 8): THREE.BufferGeometry {
  const r = rng(seed);
  const g = new THREE.IcosahedronGeometry(1, 1);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const planes = Array.from({ length: cuts }, () => {
    const n = new THREE.Vector3(r() - 0.5, (r() - 0.3) * 0.8, r() - 0.5).normalize();
    return { n, c: 0.55 + r() * 0.3 };
  });
  const ph = [r() * 6, r() * 6, r() * 6];
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // 위치로만 정해지는 울퉁불퉁함 (같은 꼭짓점은 같은 값 → 면이 찢어지지 않는다)
    const k = 1 + 0.12 * Math.sin(v.x * 3.1 + ph[0]) * Math.sin(v.y * 2.7 + ph[1]) + 0.08 * Math.sin(v.z * 4.3 + ph[2]);
    v.multiplyScalar(k);
    for (const p of planes) { const d = v.dot(p.n); if (d > p.c) v.addScaledVector(p.n, p.c - d); } // 평면으로 깎기
    v.y = Math.max(v.y, -0.35) * tall;
    pos.setXYZ(i, v.x, v.y + 0.35 * tall, v.z);
  }
  g.computeVertexNormals();
  // 색: 지층 띠 + 윗면은 모래 먼지
  const nor = g.getAttribute('normal') as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const top = 1.4 * tall;
  for (let i = 0; i < pos.count; i += 3) {
    const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const ny = (nor.getY(i) + nor.getY(i + 1) + nor.getY(i + 2)) / 3;
    const h = y / top;
    const band = Math.floor(h * 5 + seed) % 2 ? 0.92 : 1.04;
    c.copy(SAND.dark).lerp(SAND.mid, Math.min(1, h * 1.6)).lerp(SAND.light, Math.max(0, h - 0.5));
    c.multiplyScalar(band);
    if (ny > 0.75) c.lerp(SAND.dust, 0.7);
    for (let j = 0; j < 3; j++) col.set([c.r, c.g, c.b], (i + j) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

export const rockMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92, metalness: 0 });

/** 바위 무리: 큰 덩이 하나 + 기대어 선 작은 덩이 + 부스러기 */
export function buildRockCluster(seed: number, tall = 0.7): THREE.Group {
  const r = rng(seed + 3), m = rockMat(), g = new THREE.Group();
  const big = new THREE.Mesh(rockGeo(seed, tall), m); g.add(big);
  for (let i = 0; i < 2; i++) {
    const a = r() * 6.28, s = 0.35 + r() * 0.25;
    const o = new THREE.Mesh(rockGeo(seed * 3 + i + 1, 0.8), m);
    o.scale.setScalar(s); o.position.set(Math.cos(a) * 1.05, 0, Math.sin(a) * 1.05); o.rotation.y = r() * 6; g.add(o);
  }
  for (let i = 0; i < 4; i++) {
    const a = r() * 6.28, s = 0.1 + r() * 0.1;
    const o = new THREE.Mesh(rockGeo(seed * 7 + i + 9, 0.7, 4), m);
    o.scale.setScalar(s); o.position.set(Math.cos(a) * (1.3 + r() * 0.5), 0, Math.sin(a) * (1.3 + r() * 0.5)); g.add(o);
  }
  return g;
}

/** 육각 결정 하나: 기둥 + 뾰족한 끝 (바닥 y=0, 위로 길이 h) */
function crystalGeo(rad: number, h: number): THREE.BufferGeometry {
  const body = new THREE.CylinderGeometry(rad, rad * 1.1, h, 6).translate(0, h / 2, 0);
  const tip = new THREE.ConeGeometry(rad, rad * 1.8, 6).translate(0, h + rad * 0.9, 0);
  const a = body.toNonIndexed(), b = tip.toNonIndexed();
  const out = new THREE.BufferGeometry();
  const merge = (k: string) => {
    const x = a.getAttribute(k).array as Float32Array, y = b.getAttribute(k).array as Float32Array;
    const z = new Float32Array(x.length + y.length); z.set(x); z.set(y, x.length);
    out.setAttribute(k, new THREE.BufferAttribute(z, a.getAttribute(k).itemSize));
  };
  merge('position'); out.computeVertexNormals();
  return out;
}

/** 에테르 결정 군락: 각진 암반 위로 보랏빛 육각 결정이 비스듬히 솟는다 (지름 약 4) */
export function buildEtherCluster(seed: number): THREE.Group {
  const r = rng(seed + 11), g = new THREE.Group();
  const core = new THREE.MeshStandardMaterial({ color: 0x8a5cff, emissive: 0x7a4cff, emissiveIntensity: 1.6, roughness: 0.15, metalness: 0.1, flatShading: true });
  const pale = new THREE.MeshStandardMaterial({ color: 0xd6c2ff, emissive: 0xb48cff, emissiveIntensity: 1.1, roughness: 0.1, flatShading: true });
  const base = new THREE.Mesh(rockGeo(seed, 0.35, 7), rockMat()); base.scale.set(1.6, 1, 1.6); g.add(base);
  const n = 7 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = i === 0 ? 0 : 0.3 + r() * 1.1;
    const h = (i === 0 ? 2.6 : 0.8 + r() * 1.6) * (1 - d * 0.25);
    const c = new THREE.Mesh(crystalGeo(0.16 + r() * 0.14 + (i === 0 ? 0.12 : 0), h), i % 3 === 2 ? pale : core);
    c.position.set(Math.cos(a) * d, 0.25, Math.sin(a) * d);
    c.rotation.set((r() - 0.5) * 0.5 + Math.sin(a) * d * 0.35, r() * 6, -Math.cos(a) * d * 0.35);
    g.add(c);
  }
  // 바닥 틈새로 새어 나오는 빛
  const glow = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.7, 7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9a6cff, transparent: true, opacity: 0.28, depthWrite: false }));
  glow.position.y = 0.06; g.add(glow);
  return g;
}

/** 합금 광맥: 금속 결이 박힌 암반 + 굴착 장비(삼각 비계, 드릴, 경광등) + 광석 더미 (지름 약 5) */
export function buildAlloyNode(seed: number): THREE.Group {
  const r = rng(seed + 29), g = new THREE.Group();
  const ore = new THREE.MeshStandardMaterial({ color: 0x9fb2c4, roughness: 0.3, metalness: 0.85, flatShading: true });
  const steel = new THREE.MeshStandardMaterial({ color: 0x4a5058, roughness: 0.5, metalness: 0.6 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xd9a21b, roughness: 0.55, metalness: 0.2 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xffb040, emissive: 0xff9a20, emissiveIntensity: 2.4 });
  const rock = new THREE.Mesh(rockGeo(seed, 0.55, 7), rockMat()); rock.scale.set(1.5, 1, 1.3); rock.position.x = -0.6; g.add(rock);
  for (let i = 0; i < 6; i++) { // 드러난 금속 광맥
    const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.22 + r() * 0.2, 0), ore);
    const a = r() * 6.28;
    o.position.set(-0.6 + Math.cos(a) * 1.1, 0.35 + r() * 0.5, Math.sin(a) * 0.95); o.scale.y = 0.6 + r() * 0.6; o.rotation.set(r(), r(), r()); g.add(o);
  }
  // 굴착 비계
  const rig = new THREE.Group(); rig.position.set(1.3, 0, 0.2); g.add(rig);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.12), yellow);
    leg.position.set(Math.cos(a) * 0.55, 1.2, Math.sin(a) * 0.55); leg.rotation.set(Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22); rig.add(leg);
  }
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.35, 0.6), steel); head.position.y = 2.45; rig.add(head);
  const drill = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.0, 8), steel); drill.position.y = 1.3; rig.add(drill);
  const bit = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.4, 8).rotateX(Math.PI), steel); bit.position.y = 0.25; rig.add(bit);
  const l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), lamp); l.position.y = 2.7; rig.add(l);
  // 광석 상자·더미
  const bin = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 0.6), steel); bin.position.set(0.9, 0.22, -1.1); bin.rotation.y = 0.3; g.add(bin);
  for (let i = 0; i < 5; i++) {
    const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.12 + r() * 0.08, 0), ore);
    o.position.set(0.9 + (r() - 0.5) * 0.6, 0.5, -1.1 + (r() - 0.5) * 0.35); o.rotation.set(r(), r(), r()); g.add(o);
  }
  for (const o of g.children) o.traverse((q) => { (q as THREE.Mesh).castShadow = true; (q as THREE.Mesh).receiveShadow = true; });
  return g;
}
