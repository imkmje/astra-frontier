/**
 * 5.113 무영의 탈 셋. 병력 모델(얼굴)과 연출(머리 위·던지기·한마당)이 같은 모양을 쓴다.
 * 앞이 +x, 위가 +y, 크기 1 = 이마 끝까지의 절반쯤. 조각마다 색이 하나다.
 *  - 붉은 탈: 불거진 눈썹과 큰 코, 이를 드러낸 너털웃음, 둘레의 검은 갈기
 *  - 검은 탈: 찌푸린 눈썹과 뭉툭한 코, 비뚤어진 입, 이마의 흰 점, 푸른 두건 끈
 *  - 흰 탈: 가는 눈웃음과 작은 입, 이마와 두 볼의 붉은 점, 올린 머리
 */
import * as THREE from 'three';

export interface MaskPart { geo: THREE.BufferGeometry; color: number }
const HX = 0.5, HY = 1.15, HZ = 0.88;
/** 턱으로 갈수록 좁아지는 얼굴 면의 앞쪽 x */
const taper = (y: number) => 1 - 0.3 * Math.max(0, -y / HY) ** 1.4;
const front = (y: number, z: number) => HX * Math.sqrt(Math.max(0, 1 - (y / HY) ** 2 - (z / (HZ * taper(y))) ** 2));

function shellGeo(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 20, 14, Math.PI / 2, Math.PI), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) * HY; p.setXYZ(i, p.getX(i) * HX, y, p.getZ(i) * HZ * taper(y)); }
  g.computeVertexNormals(); return g;
}
const blob = (sx: number, sy: number, sz: number, y: number, z: number, out = 0, rx = 0, seg = 10): THREE.BufferGeometry =>
  new THREE.SphereGeometry(1, seg, 8).scale(sx, sy, sz).rotateX(rx).translate(front(y, z) + out, y, z);
/** 얼굴 면을 따라 휜 굵은 줄: pts = [y, z] */
function line(pts: Array<[number, number]>, r: number, out = 0.01, seg = 14): THREE.BufferGeometry {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([y, z]) => new THREE.Vector3(front(y, z) + out, y, z))), seg, r, 6);
}

export function maskParts(face: 0 | 1 | 2): MaskPart[] {
  const out: MaskPart[] = [], add = (color: number, ...geos: THREE.BufferGeometry[]) => { for (const geo of geos) out.push({ geo, color }); };
  const S2 = [-1, 1];
  const skin = [0xc7331f, 0x23262f, 0xefe4c8][face], dark = 0x120a08;
  add(skin, shellGeo());
  // 가장자리 테: 얇은 판이 아니라 깎은 나무로 보이게
  add([0x6d1710, 0x4a5b96, 0xb99b62][face], new THREE.TorusGeometry(1, 0.055, 6, 32).rotateY(Math.PI / 2).scale(1, HY, HZ * 0.93).translate(0, 0, 0));
  if (face === 0) {
    for (const s of S2) {
      add(0x1c0f0c, line([[0.42, s * 0.1], [0.62, s * 0.36], [0.5, s * 0.68]], 0.1, 0.05)); // 불거진 눈썹
      add(0xf2c14a, blob(0.07, 0.17, 0.23, 0.24, s * 0.36, 0.02)); add(dark, blob(0.075, 0.135, 0.19, 0.235, s * 0.36, 0.035)); // 눈은 뚫린 구멍: 금빛 테만 두르고 속은 비었다
      add(0xdf4a2e, blob(0.17, 0.2, 0.2, -0.16, s * 0.46, -0.02)); // 광대
      add(0xf4ead2, blob(0.05, 0.06, 0.06, 0.78, s * 0.24, 0.02, 0, 6));
    }
    add(0xd6452c, blob(0.32, 0.17, 0.2, -0.02, 0, 0.12), blob(0.2, 0.3, 0.12, 0.2, 0, 0.02));
    add(0x8a1a12, line([[-0.28, -0.54], [-0.62, -0.36], [-0.8, 0], [-0.62, 0.36], [-0.28, 0.54]], 0.075, 0.03)); // 귀까지 찢어진 입: 붉은 입술, 검은 속, 이
    add(dark, blob(0.1, 0.2, 0.44, -0.55, 0, 0.0, 0, 14));
    for (let i = 0; i < 6; i++) { const z = (i - 2.5) * 0.135, k = Math.abs(i - 2.5) * 0.028; add(0xf6efdc, new THREE.BoxGeometry(0.07, 0.11, 0.1).translate(front(-0.46 + k, z) + 0.09, -0.46 + k, z)); if (i % 2) add(0xf6efdc, new THREE.BoxGeometry(0.07, 0.1, 0.1).translate(front(-0.66 + k, z) + 0.09, -0.66 + k, z)); }
    for (let i = 0; i < 13; i++) { const a = Math.PI * (-0.12 + i * 0.1033), c = Math.cos(a), n = Math.sin(a); add(0x231512, new THREE.ConeGeometry(0.13, 0.5, 5).rotateX(Math.PI / 2 - a + Math.PI * 0).translate(-0.06, n * HY * 1.13, c * HZ * 1.13)); }
  } else if (face === 1) {
    for (const s of S2) {
      add(0xb9c6ee, line([[0.2, s * 0.1], [0.44, s * 0.34], [0.62, s * 0.62]], 0.075, 0.04)); // 치켜 올라간 눈썹
      add(0x9fb4ff, blob(0.06, 0.12, 0.2, 0.12, s * 0.38, 0.02, s * 0.35)); add(dark, blob(0.065, 0.09, 0.165, 0.12, s * 0.38, 0.032, s * 0.35));
      add(0x343947, blob(0.14, 0.13, 0.18, -0.2, s * 0.44, 0));
    }
    add(0x3a4050, blob(0.24, 0.2, 0.25, -0.1, 0, 0.08), blob(0.14, 0.3, 0.1, 0.14, 0, 0.02));
    add(0xb23a2c, line([[-0.46, -0.42], [-0.56, -0.12], [-0.6, 0.12], [-0.76, 0.34]], 0.085, 0.03));
    for (const [y, z] of [[0.72, 0], [0.6, -0.26], [0.6, 0.26], [-0.86, 0]] as const) add(0xf2f2f6, blob(0.05, 0.075, 0.075, y, z, 0.02, 0, 7));
    add(0x4a62b4, new THREE.TorusGeometry(1, 0.11, 6, 26).rotateX(Math.PI / 2).scale(0.55, 1, HZ * 0.83).translate(0.02, 0.9, 0));
    for (const s of S2) add(0x4a62b4, new THREE.BoxGeometry(0.05, 0.9, 0.17).rotateX(s * 0.16).translate(-0.06, 0.42, s * 1.0));
  } else {
    for (const s of S2) {
      add(0x3a2a22, line([[0.42, s * 0.14], [0.54, s * 0.38], [0.44, s * 0.64]], 0.035, 0.02));
      add(dark, line([[0.14, s * 0.18], [0.25, s * 0.38], [0.14, s * 0.6]], 0.052, 0.015)); // 눈웃음
      add(0xd23a2a, blob(0.045, 0.14, 0.14, -0.24, s * 0.46, 0.005));
      add(0x2a1c18, new THREE.SphereGeometry(0.3, 9, 7).scale(0.8, 1, 0.9).translate(-0.12, 0.66, s * 0.72));
    }
    add(0xe2d2ae, blob(0.13, 0.3, 0.1, 0.02, 0, 0.02));
    add(0xd23a2a, blob(0.045, 0.1, 0.1, 0.74, 0, 0.01), line([[-0.5, -0.2], [-0.58, 0], [-0.5, 0.2]], 0.06, 0.02));
    add(0x2a1c18, new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(0.42, 0.46, 0.84).translate(-0.1, 0.8, 0), new THREE.SphereGeometry(0.28, 10, 8).scale(1, 0.8, 1.2).translate(-0.12, 1.36, 0));
    add(0xe0b44c, new THREE.CylinderGeometry(0.035, 0.035, 1.2, 6).rotateX(Math.PI / 2).translate(-0.06, 1.34, 0));
  }
  return out;
}

/** 조각을 한 덩이로: 색은 꼭짓점에 담는다 (연출용) */
export function maskGeometry(face: 0 | 1 | 2): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], c = new THREE.Color();
  for (const { geo, color } of maskParts(face)) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.getAttribute('position'), n = g.getAttribute('normal'); c.set(color);
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b); }
    geo.dispose(); if (g !== geo) g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
