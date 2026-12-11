/**
 * 개발용: 레녹스 강화복 시안 4가지 (models.html?suit=1). 고른 것만 commanderModels 로 옮긴다.
 * 앞은 +X, 위는 +Y. 몸 높이 약 2.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { glowMat, limb, lit, mesh } from '../render3d/frontierModels';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const kit = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const metal = (hex: number, rough = 0.22) => kit(new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0.9 }));
const rb = (x: number, y: number, z: number, r = 0.05) => new RoundedBoxGeometry(x, y, z, 2, r);
const sph = (sx: number, sy: number, sz: number) => new THREE.SphereGeometry(1, 18, 14).scale(sx, sy, sz);

interface Look { main: number; second: number; dark: number; glow: number }
interface Pose {
  bulk: number;              // 몸집 배율
  shoulder: number;          // 어깨 크기
  arms: Array<[THREE.Vector3, THREE.Vector3]>; // [팔꿈치, 손] (z 는 +쪽 팔 기준, 반대 팔은 뒤집는다)
  armR?: Array<[THREE.Vector3, THREE.Vector3]>; // 오른팔만 다르게 (z<0 쪽)
  legs: Array<[THREE.Vector3, THREE.Vector3]>; // [무릎, 발]
  legR?: Array<[THREE.Vector3, THREE.Vector3]>;
}

/** 불꽃: dir 방향으로 뿜는 원뿔 (안쪽 하얀 심 + 바깥 색 불꽃) */
function jet(g: THREE.Object3D, at: THREE.Vector3, dir: THREE.Vector3, r: number, len: number, col: number): void {
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), dir.clone().normalize());
  for (const [rr, ll, m] of [[r * 0.5, len * 0.6, glowMat(0xf2fffd, 4)], [r, len, glowMat(col, 2.6)]] as const) {
    const c = lit(new THREE.ConeGeometry(rr, ll, 12, 1, true).rotateX(Math.PI), m);
    c.quaternion.copy(q); c.position.copy(at).addScaledVector(dir.clone().normalize(), ll / 2); g.add(c);
  }
}

/** 서 있는 사람 모양 강화복을 만든다 (몸 기준점: 발 높이 0) */
function figure(L: Look, P: Pose, extra?: (body: THREE.Group, m: Record<string, THREE.Material>) => void): THREE.Group {
  const body = new THREE.Group();
  const main = metal(L.main), second = metal(L.second, 0.3), dark = metal(L.dark, 0.5);
  const core = glowMat(0xd8fffa, 4.4), eye = glowMat(0xe8fffc, 3.6);
  const b = P.bulk;
  // 다리
  for (const s of [1, -1]) {
    const hip = V(0, 1.0, 0.17 * b * s);
    const [kn, ft] = (s < 0 && P.legR ? P.legR : P.legs)[0];
    const knee = V(kn.x, kn.y, kn.z * s), foot = V(ft.x, ft.y, ft.z * s);
    limb(body, hip, knee, 0.14 * b, 0.1 * b, main, 10);
    limb(body, knee, foot, 0.1 * b, 0.08 * b, second, 10);
    const boot = mesh(rb(0.24 * b, 0.14, 0.17 * b), dark); boot.position.copy(foot); body.add(boot);
    const dir = foot.clone().sub(knee).normalize();
    jet(body, foot.clone().addScaledVector(dir, 0.06), dir, 0.09 * b, 0.75, L.glow);
  }
  // 몸통: 잘록한 허리 → 역삼각 가슴
  body.add(mesh(new THREE.CylinderGeometry(0.15 * b, 0.17 * b, 0.24, 14), dark).translateY(1.08));
  body.add(mesh(new THREE.CylinderGeometry(0.34 * b, 0.19 * b, 0.5, 8).scale(0.72, 1, 1.15), main).translateY(1.42));
  body.add(mesh(rb(0.12, 0.3, 0.42 * b), second).translateX(0.17 * b).translateY(1.45));
  const reactor = lit(new THREE.CylinderGeometry(0.1 * b, 0.1 * b, 0.05, 24).rotateZ(Math.PI / 2), core); reactor.position.set(0.25 * b, 1.48, 0); body.add(reactor);
  const rim = mesh(new THREE.TorusGeometry(0.115 * b, 0.026, 8, 24).rotateY(Math.PI / 2), dark); rim.position.set(0.25 * b, 1.48, 0); body.add(rim);
  // 어깨 · 팔
  for (const s of [1, -1]) {
    const sh = V(0, 1.6, 0.4 * b * s);
    body.add(mesh(sph(0.17 * P.shoulder, 0.14 * P.shoulder, 0.17 * P.shoulder), second).translateX(sh.x).translateY(sh.y).translateZ(sh.z));
    const [el, hd] = (s < 0 && P.armR ? P.armR : P.arms)[0];
    const elbow = V(el.x, el.y, el.z * s), hand = V(hd.x, hd.y, hd.z * s);
    limb(body, sh, elbow, 0.085 * b, 0.07 * b, main, 10);
    limb(body, elbow, hand, 0.085 * b, 0.08 * b, second, 10);
    const fist = mesh(sph(0.075 * b, 0.075 * b, 0.075 * b), dark); fist.position.copy(hand); body.add(fist);
    const dir = hand.clone().sub(elbow).normalize();
    jet(body, hand.clone().addScaledVector(dir, 0.06), dir, 0.06 * b, 0.42, L.glow);
  }
  // 머리
  body.add(mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.1, 10), dark).translateY(1.7));
  body.add(mesh(sph(0.15, 0.18, 0.14), main).translateX(0.02).translateY(1.87));
  body.add(mesh(rb(0.05, 0.2, 0.2, 0.02), second).translateX(0.14).translateY(1.85));
  for (const s of [1, -1]) body.add(lit(new THREE.BoxGeometry(0.03, 0.022, 0.07), eye).translateX(0.17).translateY(1.86).translateZ(s * 0.055));
  extra?.(body, { main, second, dark, core });
  return body;
}

const ring = (g: THREE.Object3D, col: number) => {
  g.add(lit(new THREE.TorusGeometry(0.55, 0.025, 6, 32).rotateX(Math.PI / 2), glowMat(col, 1.6)).translateY(0.05));
};

/** A. 수평 비행: 몸을 거의 눕혀 앞으로 쏜살같이 나는 자세. 위에서 봐도 '날고 있다'가 바로 읽힌다 */
function draftA(): THREE.Group {
  const g = new THREE.Group();
  const body = figure({ main: 0xc3ccd4, second: 0x8e9aa6, dark: 0x252c33, glow: 0x62e0d0 }, {
    bulk: 1, shoulder: 1,
    arms: [[V(-0.08, 1.25, 0.5), V(-0.12, 0.9, 0.44)]],   // 팔을 몸 옆으로 붙여 뒤로 (손바닥 불꽃이 뒤로)
    armR: [[V(0.35, 1.75, -0.45), V(0.7, 1.85, -0.35)]],   // 한 팔은 앞으로 뻗음
    legs: [[V(0.02, 0.55, 0.16), V(-0.04, 0.08, 0.15)]],
  });
  body.rotation.z = -1.25; body.position.set(-0.9, 1.6, 0); g.add(body);
  ring(g, 0x62e0d0);
  return g;
}

/** B. 중장갑: 어깨·가슴이 크게 부푼 두툼한 강화복. 꼿꼿이 떠서 버틴다 (금속 회색 + 주황 불꽃) */
function draftB(): THREE.Group {
  const g = new THREE.Group();
  const body = figure({ main: 0x7f8a95, second: 0x56606a, dark: 0x1c2126, glow: 0xffa24a }, {
    bulk: 1.35, shoulder: 1.7,
    arms: [[V(0.12, 1.2, 0.62), V(0.05, 0.85, 0.66)]],
    legs: [[V(0.06, 0.52, 0.26), V(-0.04, 0.05, 0.26)]],
  }, (b, m) => {
    for (const s of [1, -1]) {
      b.add(mesh(rb(0.36, 0.12, 0.3, 0.04), m.second).translateY(1.8).translateZ(s * 0.55));     // 어깨 장갑판
      b.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 10).rotateZ(Math.PI / 2), m.dark).translateX(0.1).translateY(1.9).translateZ(s * 0.55)); // 어깨 포
    }
    b.add(mesh(rb(0.3, 0.55, 0.62), m.dark).translateX(-0.32).translateY(1.35));               // 큰 등 추진팩
  });
  body.rotation.z = -0.12; body.position.y = 1.0; g.add(body);
  ring(g, 0xffa24a);
  return g;
}

/** C. 날개 추진팩: 가벼운 흰 강화복 등에 접이식 날개 두 장. 위에서 보면 V자 날개가 또렷하다 */
function draftC(): THREE.Group {
  const g = new THREE.Group();
  const body = figure({ main: 0xe9eef2, second: 0x9fb3c4, dark: 0x2b3a4a, glow: 0x6fb8ff }, {
    bulk: 0.95, shoulder: 0.9,
    arms: [[V(0.05, 1.25, 0.5), V(-0.02, 0.92, 0.5)]],
    legs: [[V(0.0, 0.55, 0.15), V(-0.12, 0.08, 0.13)]],
  }, (b, m) => {
    b.add(mesh(rb(0.18, 0.5, 0.36), m.dark).translateX(-0.25).translateY(1.4));
    for (const s of [1, -1]) {
      // 날개: 등에서 바깥·뒤로 비스듬히 뻗은 얇은 판 두 겹
      for (const [len, wd, y, sw, k] of [[1.1, 0.32, 1.62, 0.45, 0.22], [0.75, 0.24, 1.42, 0.8, 0.16]] as const) {
        const w = mesh(rb(wd, 0.035, len, 0.015), m.second);
        w.rotation.order = 'YXZ'; w.rotation.y = s * sw; w.rotation.x = -s * k;
        w.position.set(-0.3 - Math.sin(sw) * len * 0.5, y + Math.sin(k) * len * 0.5, s * (0.22 + Math.cos(sw) * len * 0.5)); b.add(w);
      }
      b.add(lit(new THREE.BoxGeometry(0.4, 0.02, 0.03), glowMat(0x6fb8ff, 3)).translateX(-0.62).translateY(1.75).translateZ(s * 0.62));
      jet(b, V(-0.3, 1.15, s * 0.12), V(-0.2, -1, 0), 0.07, 0.5, 0x6fb8ff);
    }
  });
  body.rotation.z = -0.45; body.position.set(-0.2, 1.3, 0); g.add(body);
  ring(g, 0x6fb8ff);
  return g;
}

/** D. 착지 직전: 한쪽 무릎을 구부리고 주먹을 앞으로 내민 공격 자세 (짙은 검정 + 청록) */
function draftD(): THREE.Group {
  const g = new THREE.Group();
  const body = figure({ main: 0x3a424a, second: 0x5a6670, dark: 0x15191d, glow: 0x3ff0d8 }, {
    bulk: 1.1, shoulder: 1.2,
    arms: [[V(-0.3, 1.25, 0.5), V(-0.5, 0.95, 0.5)]],     // 왼팔 뒤로 (손바닥 추진)
    armR: [[V(0.35, 1.45, -0.42), V(0.75, 1.35, -0.3)]],  // 오른 주먹 앞으로
    legs: [[V(0.45, 0.65, 0.2), V(0.3, 0.15, 0.2)]],      // 앞 무릎 구부림
    legR: [[V(-0.25, 0.5, -0.18), V(-0.6, 0.25, -0.18)]], // 뒷다리 뒤로 뻗음
  }, (b, m) => {
    for (const s of [1, -1]) b.add(lit(new THREE.BoxGeometry(0.02, 0.5, 0.02), glowMat(0x3ff0d8, 3)).translateX(0.19).translateY(1.4).translateZ(s * 0.16)); // 가슴 빛줄
    b.add(mesh(rb(0.2, 0.4, 0.4), m.dark).translateX(-0.25).translateY(1.4));
  });
  body.rotation.z = -0.35; body.position.set(0, 1.0, 0); g.add(body);
  ring(g, 0x3ff0d8);
  return g;
}


/* ───────── 2차 시안 (날렵·정교): 공 관절 대신 각진 장갑 마디, 얇은 판·빛줄·지느러미 ───────── */
interface Kit { armor: THREE.Material; plate: THREE.Material; under: THREE.Material; seam: THREE.Material; flame: number }
const _up = V(0, 1, 0);
/** a→b 로 뻗은 각진 장갑 마디: 팔각 몸통(앞뒤로 납작) + 앞 장갑판 + 양옆 빛줄 + 끝 고리 */
function seg(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, k: Kit, fwd = 1): void {
  const d = b.clone().sub(a), L = d.length();
  const o = new THREE.Group(); o.position.copy(a); o.quaternion.setFromUnitVectors(_up, d.normalize()); g.add(o);
  o.add(mesh(new THREE.CylinderGeometry(r2, r1, L, 8).scale(1, 1, 0.82), k.under).translateY(L / 2));            // 속 몸통
  o.add(mesh(new THREE.CylinderGeometry(r2 * 1.06, r1 * 1.08, L * 0.78, 6, 1, false, -Math.PI * 0.42, Math.PI * 0.84).scale(1, 1, 0.9), k.armor).translateY(L * 0.5)); // 바깥 장갑(앞쪽 반)
  o.add(mesh(rb(r1 * 0.5, L * 0.5, r1 * 0.9, 0.015), k.plate).translateX(fwd * r1 * 0.92).translateY(L * 0.52));    // 앞 장갑판
  for (const s of [1, -1]) o.add(lit(new THREE.BoxGeometry(0.012, L * 0.62, 0.012), k.seam).translateY(L * 0.5).translateZ(s * r1 * 0.86)); // 옆 빛줄
  o.add(mesh(new THREE.CylinderGeometry(r2 * 0.92, r2 * 0.92, 0.04, 10), k.under).translateY(L));                 // 끝 고리
}
/** 날렵한 사람형 강화복 (발 높이 0, 앞 +X). opt 로 지느러미·날개를 고른다 */
function sleek(k: Kit, opt: { fins?: 'blade' | 'jet' | 'none'; lean?: number; helm?: 'blade' | 'round' }): THREE.Group {
  const body = new THREE.Group();
  const core = glowMat(0xdffffb, 4.6), eye = glowMat(0xeafffd, 4);
  // 다리: 앞다리는 살짝 굽히고 뒷다리는 뒤로 흘린다 (나는 자세)
  const legs: Array<[number, THREE.Vector3, THREE.Vector3]> = [[1, V(0.16, 0.56, 0.15), V(0.02, 0.08, 0.14)], [-1, V(-0.02, 0.52, -0.15), V(-0.28, 0.12, -0.14)]];
  for (const [s, knee, foot] of legs) {
    const hip = V(0, 1.0, 0.13 * s);
    seg(body, hip, knee, 0.1, 0.072, k);
    body.add(mesh(new THREE.ConeGeometry(0.06, 0.16, 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.8), k.plate).translateX(knee.x + 0.07).translateY(knee.y).translateZ(knee.z)); // 무릎 뿔판
    seg(body, knee, foot, 0.072, 0.05, k);
    body.add(mesh(new THREE.BoxGeometry(0.03, 0.22, 0.012).translate(0, 0.11, 0), k.plate).translateX(knee.x - 0.06).translateY((knee.y + foot.y) / 2 - 0.08).translateZ(knee.z + s * 0.06)); // 종아리 지느러미
    body.add(mesh(rb(0.2, 0.07, 0.1, 0.02), k.under).translateX(foot.x + 0.04).translateY(foot.y - 0.04).translateZ(foot.z)); // 발
    jet(body, V(foot.x, foot.y - 0.08, foot.z), V(-0.25, -1, 0), 0.06, 0.8, k.flame);
  }
  // 골반 · 잘록한 허리 · 역삼각 가슴
  body.add(mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.14, 8).scale(0.8, 1, 1.1), k.under).translateY(0.98));
  body.add(mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.2, 8).scale(0.8, 1, 1), k.under).translateY(1.12));
  for (let i = 0; i < 3; i++) body.add(mesh(rb(0.05, 0.035, 0.2 - i * 0.02, 0.01), k.plate).translateX(0.11).translateY(1.06 + i * 0.05)); // 복부 판
  body.add(mesh(new THREE.CylinderGeometry(0.3, 0.15, 0.42, 6).scale(0.62, 1, 1.15), k.armor).translateY(1.42));
  for (const s of [1, -1]) {
    body.add(mesh(rb(0.06, 0.26, 0.16, 0.015), k.plate).translateX(0.15).translateY(1.46).translateZ(s * 0.11).rotateX(s * 0.12)); // 가슴판 두 장
    body.add(lit(new THREE.BoxGeometry(0.01, 0.22, 0.01), k.seam).translateX(0.17).translateY(1.36).translateZ(s * 0.2));
  }
  const rx = 0.19;
  body.add(lit(new THREE.CylinderGeometry(0.065, 0.065, 0.03, 20).rotateZ(Math.PI / 2), core).translateX(rx).translateY(1.5));
  body.add(mesh(new THREE.TorusGeometry(0.078, 0.016, 6, 20).rotateY(Math.PI / 2), k.under).translateX(rx).translateY(1.5));
  // 등: 얇은 추진기 두 개 + 지느러미/날개
  for (const s of [1, -1]) {
    body.add(mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.32, 8), k.under).translateX(-0.17).translateY(1.38).translateZ(s * 0.09));
    jet(body, V(-0.17, 1.2, s * 0.09), V(-0.35, -1, 0), 0.045, 0.45, k.flame);
    if (opt.fins === 'blade') {
      const f = mesh(new THREE.BoxGeometry(0.34, 0.03, 0.07), k.plate); f.position.set(-0.28, 1.62, s * 0.16); f.rotation.set(s * 0.5, s * 0.5, 0.55); body.add(f);
      const f2 = mesh(new THREE.BoxGeometry(0.26, 0.025, 0.05), k.armor); f2.position.set(-0.26, 1.5, s * 0.2); f2.rotation.set(s * 0.7, s * 0.6, 0.35); body.add(f2);
    } else if (opt.fins === 'jet') {
      // 날개: 뿌리는 등에, 끝은 바깥·뒤로 (뿌리→끝 두 점 사이에 얇은 판)
      const root = V(-0.2, 1.56, s * 0.1), tip = V(-0.62, 1.68, s * 0.7);
      const mid = root.clone().lerp(tip, 0.5), span = root.distanceTo(tip);
      const w = mesh(new THREE.BoxGeometry(0.2, 0.025, span), k.plate); w.position.copy(mid); w.lookAt(mid.clone().add(tip.clone().sub(root))); body.add(w);
      const sl = lit(new THREE.BoxGeometry(0.012, 0.012, span * 0.8), k.seam); sl.position.copy(mid).add(V(0.09, 0.02, 0)); sl.lookAt(sl.position.clone().add(tip.clone().sub(root))); body.add(sl);
    }
  }
  // 어깨 장갑(각진 판) · 팔: 손바닥을 뒤·아래로 향해 몸을 민다
  for (const s of [1, -1]) {
    const sh = V(0, 1.58, 0.3 * s);
    body.add(mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.12, 6).scale(1.2, 1, 1), k.armor).translateX(0).translateY(1.62).translateZ(0.31 * s).rotateX(-s * 0.35));
    body.add(mesh(rb(0.16, 0.025, 0.1, 0.01), k.plate).translateY(1.69).translateZ(0.33 * s));
    const el = V(-0.08, 1.28, 0.36 * s), hd = V(-0.2, 1.02, 0.38 * s);
    seg(body, sh, el, 0.06, 0.05, k);
    seg(body, el, hd, 0.055, 0.06, k);
    body.add(mesh(rb(0.08, 0.06, 0.08, 0.015), k.under).translateX(hd.x - 0.02).translateY(hd.y - 0.04).translateZ(hd.z));
    jet(body, V(hd.x - 0.03, hd.y - 0.08, hd.z), V(-0.55, -1, 0), 0.04, 0.42, k.flame);
  }
  // 머리: 좁고 날카로운 투구 + 가는 눈빛
  body.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.08, 8), k.under).translateY(1.7));
  if (opt.helm === 'round') body.add(mesh(sph(0.11, 0.13, 0.1), k.armor).translateX(0.01).translateY(1.82));
  else {
    body.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.22, 6).scale(1.15, 1, 0.9), k.armor).translateY(1.83));
    body.add(mesh(new THREE.BoxGeometry(0.16, 0.025, 0.02).rotateZ(0.5), k.plate).translateX(-0.06).translateY(1.92)); // 투구 볏
  }
  body.add(mesh(new THREE.BoxGeometry(0.05, 0.09, 0.15), k.plate).translateX(0.09).translateY(1.78));          // 턱판
  body.add(lit(new THREE.BoxGeometry(0.02, 0.014, 0.13), eye).translateX(0.11).translateY(1.85));               // 눈띠
  body.rotation.z = -(opt.lean ?? 0.3);
  return body;
}
const kitOf = (armor: number, plate: number, under: number, seam: number, flame: number): Kit =>
  ({ armor: metal(armor, 0.2), plate: metal(plate, 0.28), under: metal(under, 0.55), seam: glowMat(seam, 3.2), flame });
const hover = (body: THREE.Group, h: number, col: number) => { const g = new THREE.Group(); body.position.y = h; g.add(body); ring(g, col); return g; };

/** E. 칼날 지느러미: 은회색 + 청록. 등에 칼날 같은 지느러미 네 장 */
const draftE = () => hover(sleek(kitOf(0xc9d1d8, 0x8d99a4, 0x262d33, 0x5ff0dc, 0x62e0d0), { fins: 'blade', lean: 0.32 }), 1.05, 0x62e0d0);
/** F. 전투기 날개: 진주빛 흰색 + 코발트. 등의 뒤로 젖힌 날개 한 쌍 */
const draftF = () => hover(sleek(kitOf(0xeef2f5, 0x9fb2c4, 0x22303e, 0x6fb8ff, 0x6fb8ff), { fins: 'jet', lean: 0.42 }), 1.15, 0x6fb8ff);
/** G. 스텔스: 무광 흑철 + 가는 청록 빛줄, 지느러미 없이 가장 날렵 */
const draftG = () => hover(sleek(kitOf(0x3a4148, 0x575f68, 0x14181c, 0x3ff0d8, 0x3ff0d8), { fins: 'none', lean: 0.25 }), 1.0, 0x3ff0d8);
/** H. 건메탈 + 주황 불꽃, 칼날 지느러미 + 둥근 투구 */
const draftH = () => hover(sleek(kitOf(0x7d8790, 0xb8c0c8, 0x1e2328, 0xffb35a, 0xffa24a), { fins: 'blade', lean: 0.38, helm: 'round' }), 1.1, 0xffa24a);

export const SUIT_DRAFTS: Array<[string, () => THREE.Object3D]> = [
  ['E 칼날 지느러미', draftE], ['F 전투기 날개', draftF], ['G 스텔스', draftG], ['H 건메탈', draftH],
  ['A 수평 비행', draftA], ['B 중장갑', draftB], ['C 날개 추진팩', draftC], ['D 강하 공격 자세', draftD],
];
