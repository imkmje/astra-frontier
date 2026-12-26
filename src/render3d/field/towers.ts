/**
 * 거점 구조물 (5.43.0): 신호탑과 점령형 시설 셋(추출기·포탑 제어소·궤도 레이더).
 * 주인이 없으면 접혀 잠들어 있고, 차지하면 펼쳐져 움직인다. 차지하는 중에는 진행만큼 펼쳐진다.
 * 크기는 반지름 1 을 기준으로 만들고 부르는 쪽에서 맞춘다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { beam } from './shared';
import { spireGeo } from './growth';

export interface TowerKit {
  root: THREE.Group;
  /** 주인 색으로 빛나는 재질 */
  glow: THREE.MeshStandardMaterial;
  /** open 0(접힘)~1(펼침), t 시각, run = 차지되어 돌아가는 정도 */
  pose(open: number, t: number, run: number): void;
  /** 주인이 바뀔 때 겉모습이 달라지는 시설 (깃발) */
  side?(owner: 'player' | 'enemy' | null): void;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const flat = (g: THREE.BufferGeometry) => { const o = g.index ? g.toNonIndexed() : g; o.deleteAttribute('uv'); o.deleteAttribute('color'); return o; };

export class Kit {
  /** 돌·나무처럼 쇠가 아닌 거점은 색과 결을 바꾼다 */
  tint(s: number, d: number, y: number, metal = 0.05, rough = 0.85): this {
    [[this.steel, s], [this.dark, d], [this.trim, y]].forEach(([m, c]) => { const q = m as THREE.MeshStandardMaterial; q.color.setHex(c as number); q.metalness = metal; q.roughness = rough; });
    return this;
  }
  readonly steel = new THREE.MeshStandardMaterial({ color: 0x929daa, roughness: 0.42, metalness: 0.6, flatShading: true });
  readonly dark = new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.6, metalness: 0.45, flatShading: true });
  readonly trim = new THREE.MeshStandardMaterial({ color: 0xc98f1e, roughness: 0.5, metalness: 0.3, flatShading: true });
  readonly glow = new THREE.MeshStandardMaterial({ color: 0xd8dde2, emissive: 0xd8dde2, emissiveIntensity: 1.2, roughness: 0.3 });
  /** 재질마다 한 덩이로 합쳐 묶음을 만든다 */
  part(parent: THREE.Object3D, p: { s?: THREE.BufferGeometry[]; d?: THREE.BufferGeometry[]; y?: THREE.BufferGeometry[]; l?: THREE.BufferGeometry[] }): THREE.Group {
    const g = new THREE.Group();
    for (const [gs, m] of [[p.s, this.steel], [p.d, this.dark], [p.y, this.trim], [p.l, this.glow]] as const) {
      if (!gs?.length) continue;
      const o = new THREE.Mesh(mergeGeometries(gs.map(flat), false)!, m); o.castShadow = m !== this.glow; o.receiveShadow = true; g.add(o);
    }
    parent.add(g);
    return g;
  }
}

/** 여섯 모 받침: 계단 둘, 모서리 버팀, 둘레 등 */
export function plinth(sides: number, R: number): { s: THREE.BufferGeometry[]; d: THREE.BufferGeometry[]; y: THREE.BufferGeometry[]; l: THREE.BufferGeometry[] } {
  const s: THREE.BufferGeometry[] = [], d: THREE.BufferGeometry[] = [], y: THREE.BufferGeometry[] = [], l: THREE.BufferGeometry[] = [];
  d.push(new THREE.CylinderGeometry(R, R * 1.1, 0.16, sides).translate(0, 0.06, 0));
  s.push(new THREE.CylinderGeometry(R * 0.76, R * 0.84, 0.13, sides).translate(0, 0.2, 0));
  for (let i = 0; i < sides; i++) {
    const a = ((i + 0.5) / sides) * 6.2832, a0 = (i / sides) * 6.2832;
    d.push(new THREE.BoxGeometry(0.2, 0.2, 0.13).translate(R * 1.02, 0.1, 0).rotateY(-a0 - Math.PI / 2 + Math.PI / 2));
    y.push(new THREE.BoxGeometry(0.03, 0.05, 0.14).translate(R * 1.125, 0.17, 0).rotateY(-a0));
    l.push(new THREE.BoxGeometry(0.035, 0.03, R * (sides === 6 ? 0.62 : 0.46)).translate(R * Math.cos(Math.PI / sides) * 0.97, 0.15, 0).rotateY(-a));
  }
  return { s, d, y, l };
}

/**
 * 5.137 깃발: 자갈을 두른 받침에 높은 깃대. 주인이 생기면 천이 깃대를 타고 올라가 주인 색으로 나부낀다.
 * 천은 물결을 꼭짓점에 직접 준다 (열 칸이라 가볍다).
 */
export function buildFlag(): TowerKit {
  const K = new Kit(), root = new THREE.Group();
  const H = 3.5, W = 1.75, T = 1.05, N = 12;
  const b = plinth(8, 0.8);
  b.s.push(new THREE.CylinderGeometry(0.05, 0.075, H, 8).translate(0, H / 2, 0));
  b.d.push(new THREE.CylinderGeometry(0.13, 0.2, 0.5, 8).translate(0, 0.45, 0));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.2832 + 0.78; b.d.push(beam(V(Math.cos(a) * 0.5, 0.2, Math.sin(a) * 0.5), V(0, 0.95, 0), 0.05, 0.05)); }
  b.y.push(new THREE.SphereGeometry(0.12, 10, 8).translate(0, H + 0.06, 0), new THREE.CylinderGeometry(0.1, 0.1, 0.05, 8).translate(0, H - 0.05, 0));
  K.part(root, b);
  const cloth = new THREE.PlaneGeometry(W, T, N, 4).translate(W / 2, 0, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0xe8e8e8, emissive: 0x000000, emissiveIntensity: 0.3, roughness: 0.85, side: THREE.DoubleSide });
  const flag = new THREE.Mesh(cloth, mat); flag.castShadow = true; root.add(flag);
  const stripe = new THREE.Mesh(new THREE.PlaneGeometry(W, T * 0.2, N, 1).translate(W / 2, 0, 0), new THREE.MeshStandardMaterial({ color: 0xf6f1e4, roughness: 0.85, side: THREE.DoubleSide }));
  root.add(stripe);
  const wave = (g: THREE.BufferGeometry, t: number, k: number, off: number) => {
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), u = x / W; p.setZ(i, Math.sin(u * 5.2 - t * 5.4) * 0.2 * u * k + off); }
    p.needsUpdate = true; g.computeVertexNormals();
  };
  // 앞뒤로 보이도록 줄무늬는 천보다 살짝 크게 두 겹
  const back = new THREE.Mesh(stripe.geometry.clone(), stripe.material); root.add(back);
  // 색이 비슷한 사령관(붉은색·주황색)도 알아보게: 상대 깃발은 끝이 제비꼬리로 갈라지고 줄무늬가 검다
  const base = [cloth, stripe.geometry, back.geometry].map((g) => Float32Array.from(g.attributes.position.array));
  let was: 'player' | 'enemy' | null | undefined;
  return {
    root, glow: K.glow,
    side(owner) {
      if (owner === was) return; was = owner;
      const foe = owner === 'enemy';
      stripe.material.color.setHex(foe ? 0x17120f : 0xf6f1e4);
      [cloth, stripe.geometry, back.geometry].forEach((g, n) => {
        const pos = g.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) { const x = base[n][i * 3], v = Math.abs(base[n][i * 3 + 1]) / (T / 2); pos.setX(i, foe ? x * (1 - 0.34 * (1 - v)) : x); }
      });
    },
    pose(o, t, run) {
      const y = mix(0.95, H - T / 2 - 0.12, o), k = 0.45 + 0.55 * run;
      flag.position.y = stripe.position.y = back.position.y = y;
      mat.color.copy(K.glow.emissive).lerp(new THREE.Color(0x20242a), 0.12); mat.emissive.copy(K.glow.emissive);
      wave(cloth, t, k, 0); wave(stripe.geometry, t, k, 0.02); wave(back.geometry, t, k, -0.02);
    },
  };
}

/** 신호탑: 봉오리처럼 접힌 탑이 차지하면 위로 솟고, 버팀 날개와 신호 판 셋이 펼쳐진다 */
export function buildRelay(): TowerKit {
  const K = new Kit(), root = new THREE.Group();
  const b = plinth(6, 1);
  b.d.push(new THREE.CylinderGeometry(0.34, 0.46, 0.5, 6).translate(0, 0.5, 0));
  for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.2832; b.d.push(new THREE.BoxGeometry(0.34, 0.16, 0.2).translate(0.5, 0.32, 0).rotateY(-a)); }
  K.part(root, b);
  const mid = K.part(root, {
    d: [new THREE.CylinderGeometry(0.2, 0.25, 1.1, 6).translate(0, 0.55, 0)],
    s: [0, 1, 2].map((i) => new THREE.BoxGeometry(0.05, 1.05, 0.1).translate(0.235, 0.55, 0).rotateY((-(i + 0.5) / 3) * 6.2832)),
    l: [0.32, 0.86].map((y) => new THREE.CylinderGeometry(0.236, 0.243, 0.06, 6).translate(0, y, 0)),
  });
  const top = K.part(mid, {
    s: [new THREE.CylinderGeometry(0.12, 0.16, 0.95, 6).translate(0, 0.47, 0), new THREE.CylinderGeometry(0.24, 0.14, 0.16, 6).translate(0, 0.98, 0)],
    d: [new THREE.CylinderGeometry(0.17, 0.17, 0.08, 6).translate(0, 0.3, 0)],
  });
  const wings = [0, 1, 2].map((i) => {
    const hub = new THREE.Group(); hub.rotation.y = (-i / 3) * 6.2832; root.add(hub);
    const w = K.part(hub, {
      s: [beam(V(0, 0, 0), V(0.07, 0.8, 0), 0.1, 0.17), beam(V(0.07, 0.78, 0), V(-0.03, 1.42, 0), 0.075, 0.12)],
      d: [new THREE.CylinderGeometry(0.1, 0.1, 0.24, 8).rotateX(Math.PI / 2)],
      y: [new THREE.BoxGeometry(0.115, 0.1, 0.18).translate(0.06, 0.66, 0)],
      l: [beam(V(0.095, 0.2, 0), V(0.125, 0.56, 0), 0.02, 0.05)],
    });
    w.position.set(0.62, 0.36, 0);
    return w;
  });
  const head = new THREE.Group(); head.position.y = 1.02; top.add(head);
  const petals = [0, 1, 2].map((i) => {
    const hub = new THREE.Group(); hub.rotation.y = (-(i + 0.5) / 3) * 6.2832; head.add(hub);
    const shape = new THREE.Shape(); shape.moveTo(-0.09, 0); shape.lineTo(-0.23, 0.42); shape.lineTo(0, 0.74); shape.lineTo(0.23, 0.42); shape.lineTo(0.09, 0);
    const leaf = new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: false }).rotateY(Math.PI / 2);
    const w = K.part(hub, { s: [leaf], d: [beam(V(0.05, 0, 0), V(0.05, 0.6, 0), 0.04, 0.07)], l: [beam(V(-0.012, 0.1, 0), V(-0.012, 0.6, 0), 0.02, 0.045)] });
    w.position.x = 0.15;
    return w;
  });
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), K.glow); head.add(orb);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.016, 5, 30).rotateX(Math.PI / 2), K.glow); head.add(halo);
  return {
    root, glow: K.glow,
    pose(o, t, run) {
      mid.position.y = mix(0.12, 0.62, o); top.position.y = mix(0.12, 0.92, o);
      wings.forEach((w) => { w.rotation.z = mix(0.3, -0.06, o); });
      petals.forEach((p) => { p.rotation.z = mix(0.14, -0.98, o); });
      head.rotation.y = t * 0.55 * run;
      orb.position.y = mix(0.12, 0.42, o) + Math.sin(t * 2) * 0.04 * run; orb.rotation.y = t * 1.3; orb.scale.setScalar(mix(0.55, 1.15, o));
      halo.position.y = orb.position.y; halo.scale.setScalar(Math.max(0.01, mix(0.2, 1, o))); halo.visible = o > 0.2;
      halo.rotation.set(Math.sin(t * 0.9) * 0.3 * run, 0, Math.cos(t * 0.7) * 0.3 * run);
    },
  };
}

/** 추출기: 구덩이에 잠긴 결정을 네 집게가 들어 올린다 */
export function buildExtractor(): TowerKit {
  const K = new Kit(), root = new THREE.Group(), b = plinth(8, 1.05);
  b.d.push(new THREE.TorusGeometry(0.5, 0.09, 6, 16).rotateX(Math.PI / 2).translate(0, 0.27, 0));
  for (let i = 0; i < 4; i++) { const a = ((i + 0.5) / 4) * 6.2832; b.d.push(new THREE.BoxGeometry(0.3, 0.3, 0.3).translate(0.8, 0.34, 0).rotateY(-a)); }
  K.part(root, b);
  const arms = [0, 1, 2, 3].map((i) => {
    const hub = new THREE.Group(); hub.rotation.y = (-(i + 0.5) / 4) * 6.2832; root.add(hub);
    const w = K.part(hub, {
      s: [beam(V(0, 0, 0), V(0.16, 0.85, 0), 0.12, 0.19), beam(V(0.16, 0.83, 0), V(-0.12, 1.5, 0), 0.085, 0.14)],
      d: [new THREE.CylinderGeometry(0.12, 0.12, 0.28, 8).rotateX(Math.PI / 2), new THREE.CylinderGeometry(0.1, 0.1, 0.22, 8).rotateX(Math.PI / 2).translate(0.16, 0.84, 0)],
      y: [new THREE.BoxGeometry(0.14, 0.09, 0.2).translate(0.03, 0.22, 0)],
      l: [beam(V(0.16, 0.35, 0), V(0.205, 0.7, 0), 0.02, 0.06), new THREE.OctahedronGeometry(0.08).translate(-0.17, 1.55, 0)],
    });
    w.position.set(0.8, 0.46, 0);
    return w;
  });
  const core = new THREE.Group(); root.add(core);
  const crys = new THREE.Mesh(flat(new THREE.OctahedronGeometry(0.4, 0).scale(0.8, 1.7, 0.8)), K.glow); core.add(crys);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.02, 5, 32).rotateX(Math.PI / 2), K.glow); core.add(ring);
  const bits = new THREE.Mesh(flat(spireGeo(9).scale(0.8, 0.45, 0.8)), K.glow); bits.position.y = 0.2; root.add(bits);
  return {
    root, glow: K.glow,
    pose(o, t, run) {
      arms.forEach((a) => { a.rotation.z = mix(0.42, -0.04, o); });
      core.position.y = mix(0.3, 1.45, o) + Math.sin(t * 1.6) * 0.06 * run; crys.rotation.y = t * 0.5 * run;
      ring.scale.setScalar(Math.max(0.01, o)); ring.visible = o > 0.15; ring.rotation.set(Math.sin(t) * 0.25, 0, Math.cos(t * 0.8) * 0.25);
    },
  };
}

/** 포탑 제어소: 숙인 쌍포가 고개를 들고 둘레를 훑는다 */
export function buildTurretControl(): TowerKit {
  const K = new Kit(), root = new THREE.Group(), b = plinth(8, 1.05);
  b.s.push(new THREE.CylinderGeometry(0.52, 0.7, 0.62, 8).translate(0, 0.52, 0));
  b.d.push(new THREE.CylinderGeometry(0.6, 0.56, 0.14, 8).translate(0, 0.88, 0));
  for (let i = 0; i < 4; i++) { const a = ((i + 0.5) / 4) * 6.2832; b.d.push(new THREE.BoxGeometry(0.2, 0.55, 0.26).translate(0.68, 0.45, 0).rotateY(-a)); b.l.push(new THREE.BoxGeometry(0.02, 0.26, 0.08).translate(0.79, 0.48, 0).rotateY(-a)); }
  K.part(root, b);
  const yaw = new THREE.Group(); yaw.position.y = 0.96; root.add(yaw);
  K.part(yaw, {
    d: [new THREE.CylinderGeometry(0.42, 0.5, 0.2, 8).translate(0, 0.1, 0)],
    s: [-1, 1].map((k) => new THREE.BoxGeometry(0.62, 0.52, 0.13).translate(-0.02, 0.42, k * 0.4)),
    y: [-1, 1].map((k) => new THREE.BoxGeometry(0.2, 0.1, 0.14).translate(-0.18, 0.62, k * 0.4)),
    l: [-1, 1].map((k) => new THREE.BoxGeometry(0.34, 0.035, 0.02).translate(0.04, 0.36, k * 0.475)),
  });
  const gun = new THREE.Group(); gun.position.y = 0.48; yaw.add(gun);
  K.part(gun, { s: [new THREE.BoxGeometry(0.66, 0.36, 0.56).translate(0.02, 0, 0)], d: [new THREE.CylinderGeometry(0.14, 0.14, 0.72, 8).rotateX(Math.PI / 2), new THREE.BoxGeometry(0.24, 0.26, 0.42).translate(-0.38, 0.02, 0)], l: [new THREE.BoxGeometry(0.03, 0.09, 0.32).translate(0.36, 0.08, 0)] });
  const tube = K.part(gun, {
    s: [-1, 1].map((k) => new THREE.CylinderGeometry(0.06, 0.075, 0.95, 8).rotateZ(-Math.PI / 2).translate(0.7, -0.03, k * 0.15)),
    d: [-1, 1].flatMap((k) => [new THREE.CylinderGeometry(0.09, 0.09, 0.2, 8).rotateZ(Math.PI / 2).translate(1.16, -0.03, k * 0.15), new THREE.CylinderGeometry(0.1, 0.1, 0.24, 8).rotateZ(Math.PI / 2).translate(0.45, -0.03, k * 0.15)]),
    l: [-1, 1].map((k) => new THREE.CylinderGeometry(0.05, 0.05, 0.012, 8).rotateZ(Math.PI / 2).translate(1.267, -0.03, k * 0.15)),
  });
  return {
    root, glow: K.glow,
    pose(o, t, run) { yaw.position.y = mix(0.72, 0.97, o); gun.rotation.z = mix(-0.42, 0.24, o); tube.position.x = mix(-0.42, 0, o); yaw.rotation.y = Math.sin(t * 0.35) * 1.2 * run + 0.4; },
  };
}

/** 궤도 레이더: 하늘을 보고 누운 접시가 일어나 돈다 */
export function buildRadar(): TowerKit {
  const K = new Kit(), root = new THREE.Group(), b = plinth(8, 1.05);
  b.d.push(new THREE.CylinderGeometry(0.3, 0.48, 0.55, 8).translate(0, 0.5, 0), new THREE.BoxGeometry(0.42, 0.34, 0.5).translate(-0.72, 0.4, 0.28));
  b.l.push(new THREE.BoxGeometry(0.02, 0.05, 0.34).translate(-0.94, 0.46, 0.28));
  for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.2832; b.s.push(beam(V(Math.cos(a) * 0.72, 0.24, Math.sin(a) * 0.72), V(Math.cos(a) * 0.26, 0.86, Math.sin(a) * 0.26), 0.07, 0.1)); }
  K.part(root, b);
  const mast = K.part(root, { s: [new THREE.CylinderGeometry(0.17, 0.2, 0.9, 8).translate(0, 0.4, 0)], l: [new THREE.CylinderGeometry(0.182, 0.186, 0.05, 8).translate(0, 0.5, 0)] });
  const yaw = new THREE.Group(); yaw.position.y = 0.86; mast.add(yaw);
  K.part(yaw, { d: [new THREE.CylinderGeometry(0.26, 0.26, 0.14, 8), ...[-1, 1].map((k) => new THREE.BoxGeometry(0.2, 0.42, 0.08).translate(0, 0.22, k * 0.24))] });
  const tilt = new THREE.Group(); tilt.position.y = 0.36; yaw.add(tilt);
  // 접시: 얕은 그릇 (안팎 두 겹)과 뒤쪽 뼈대. 앞은 +y
  const R = 1.12, bowl = (y0: number) => Array.from({ length: 6 }, (_, i) => new THREE.Vector2((i / 5) * R, y0 + (i / 5) ** 2 * 0.34));
  const inner = new THREE.LatheGeometry(bowl(0.12), 20), outer = new THREE.LatheGeometry([...bowl(0.07)].reverse(), 20);
  const ribs = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 6.2832; return beam(V(Math.cos(a) * 0.12, 0.02, Math.sin(a) * 0.12), V(Math.cos(a) * R * 0.94, 0.33, Math.sin(a) * R * 0.94), 0.035, 0.05); });
  const plate = K.part(tilt, {
    s: [inner, outer], d: [...ribs, new THREE.CylinderGeometry(0.16, 0.2, 0.14, 8), new THREE.TorusGeometry(R, 0.028, 5, 24).rotateX(Math.PI / 2).translate(0, 0.44, 0)],
    y: [0, 1, 2].map((i) => { const a = (i / 3) * 6.2832; return beam(V(Math.cos(a) * R * 0.8, 0.3, Math.sin(a) * R * 0.8), V(0, 0.98, 0), 0.03); }),
    l: [new THREE.OctahedronGeometry(0.12).translate(0, 1.0, 0), new THREE.TorusGeometry(R * 0.62, 0.014, 4, 28).rotateX(Math.PI / 2).translate(0, 0.27, 0)],
  });
  plate.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.material === K.steel) { const s = K.steel.clone(); s.side = THREE.DoubleSide; m.material = s; } });
  return {
    root, glow: K.glow,
    pose(o, t, run) { mast.position.y = mix(0.3, 0.72, o); tilt.rotation.z = mix(0, -0.95, o); yaw.rotation.y = t * 0.45 * run + 2.4; },
  };
}

/** 거울탑: 엎드린 큰 거울이 몸을 세워 이웃 탑을 마주 본다. face = 거울이 볼 방향(라디안) */
export function buildMirror(face: number): TowerKit {
  const K = new Kit(), root = new THREE.Group(), b = plinth(8, 1.05);
  const stone = (R0: number, R1: number, h: number, y: number) => new THREE.CylinderGeometry(R0, R1, h, 8).translate(0, y, 0);
  b.s.push(stone(0.5, 0.66, 0.5, 0.48));
  for (let i = 0; i < 4; i++) { const a = ((i + 0.5) / 4) * 6.2832; b.d.push(beam(V(Math.cos(a) * 0.86, 0.12, Math.sin(a) * 0.86), V(Math.cos(a) * 0.34, 1.0, Math.sin(a) * 0.34), 0.13, 0.2)); }
  K.part(root, b);
  const yaw = new THREE.Group(); yaw.rotation.y = -face; root.add(yaw);
  const stem = K.part(yaw, { d: [stone(0.26, 0.34, 0.9, 0)], y: [stone(0.31, 0.31, 0.08, 0.3)], l: [stone(0.3, 0.3, 0.04, 0.12)] });
  // 거울을 끼운 두 팔과, 팔 사이에서 고개를 드는 거울. 앞은 +x
  K.part(stem, { s: [-1, 1].flatMap((k) => [beam(V(0, 0.4, k * 0.2), V(0, 0.72, k * 0.86), 0.16, 0.13), beam(V(0, 0.7, k * 0.86), V(0, 1.2, k * 0.92), 0.13, 0.1)]), d: [-1, 1].map((k) => new THREE.CylinderGeometry(0.12, 0.12, 0.16, 8).rotateX(Math.PI / 2).translate(0, 1.16, k * 0.9)) });
  const tilt = new THREE.Group(); tilt.position.y = 1.16; stem.add(tilt);
  const R = 0.8, disc = (r: number, h: number, x: number) => new THREE.CylinderGeometry(r, r, h, 8).rotateY(Math.PI / 8).rotateZ(Math.PI / 2).translate(x, 0, 0);
  K.part(tilt, {
    d: [disc(R, 0.1, -0.05)], y: Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 6.2832; return new THREE.BoxGeometry(0.16, 0.14, 0.2).translate(0, R * 0.98, 0).rotateX(a); }),
    s: Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * 6.2832; return new THREE.BoxGeometry(0.14, 0.09, R * 0.74).translate(0, R * 0.93, 0).rotateX(a); }),
  });
  const glass = new THREE.MeshStandardMaterial({ color: 0xfff6de, metalness: 0.75, roughness: 0.16, envMapIntensity: 2, emissive: 0xffe2a0, emissiveIntensity: 0.1, flatShading: true });
  // 유리는 살짝 오목한 여덟 조각: 조각마다 하늘을 달리 비춘다
  const pane = new THREE.Mesh(flat(new THREE.ConeGeometry(R * 0.86, 0.09, 8, 1, true).rotateY(Math.PI / 8).rotateZ(Math.PI / 2).translate(0.04, 0, 0)), glass);
  glass.side = THREE.DoubleSide; pane.castShadow = false; tilt.add(pane);
  const heart = new THREE.Mesh(flat(new THREE.OctahedronGeometry(0.15).scale(0.7, 1, 1).translate(0.12, 0, 0)), K.glow); tilt.add(heart);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(R * 1.12, 0.018, 5, 32).rotateY(Math.PI / 2), K.glow); tilt.add(halo);
  return {
    root, glow: K.glow,
    pose(o, t, run) {
      stem.position.y = mix(0.62, 0.98, o); tilt.rotation.z = mix(1.25, 0, o) + Math.sin(t * 0.8) * 0.03 * run;
      halo.visible = o > 0.4; halo.scale.setScalar(mix(0.7, 1, o)); halo.rotation.x = t * 0.3; glass.emissiveIntensity = 0.1 + o * 0.45; heart.scale.setScalar(mix(0.6, 1.1 + Math.sin(t * 2) * 0.08, o));
    },
  };
}

/** 다리 장치: 누운 두 갈고리가 서면서 가운데 물레가 돈다 */
export function buildBridgeControl(): TowerKit {
  const K = new Kit(), root = new THREE.Group(), b = plinth(6, 1);
  b.d.push(new THREE.BoxGeometry(1.1, 0.34, 0.62).translate(0, 0.42, 0));
  b.s.push(...[-1, 1].map((k) => new THREE.BoxGeometry(0.62, 0.72, 0.14).translate(0, 0.86, k * 0.36)));
  b.y.push(...[-1, 1].map((k) => new THREE.BoxGeometry(0.66, 0.08, 0.16).translate(0, 1.1, k * 0.36)));
  K.part(root, b);
  const wheel = new THREE.Group(); wheel.position.y = 1.06; root.add(wheel);
  K.part(wheel, {
    d: [new THREE.CylinderGeometry(0.16, 0.16, 1.0, 8).rotateX(Math.PI / 2)],
    s: [-1, 1].flatMap((k) => [new THREE.TorusGeometry(0.46, 0.06, 5, 12).translate(0, 0, k * 0.5), ...[0, 1, 2].map((i) => new THREE.BoxGeometry(0.9, 0.07, 0.06).rotateZ((i / 3) * Math.PI).translate(0, 0, k * 0.5))]),
    l: [-1, 1].map((k) => new THREE.CylinderGeometry(0.1, 0.1, 0.03, 8).rotateX(Math.PI / 2).translate(0, 0, k * 0.55)),
  });
  const arms = [0, 1].map((i) => {
    const hub = new THREE.Group(); hub.rotation.y = i * Math.PI; root.add(hub);
    const w = K.part(hub, {
      s: [beam(V(0, 0, 0), V(0.12, 1.1, 0), 0.15, 0.24), beam(V(0.12, 1.06, 0), V(-0.24, 1.72, 0), 0.11, 0.18)],
      d: [new THREE.CylinderGeometry(0.15, 0.15, 0.36, 8).rotateX(Math.PI / 2)], y: [new THREE.BoxGeometry(0.18, 0.1, 0.26).translate(0.07, 0.6, 0)],
      l: [beam(V(0.13, 0.2, 0), V(0.19, 0.95, 0), 0.02, 0.07), new THREE.OctahedronGeometry(0.1).translate(-0.27, 1.8, 0)],
    });
    w.position.set(0.74, 0.34, 0); return w;
  });
  return { root, glow: K.glow, pose(o, t, run) { arms.forEach((a) => { a.rotation.z = mix(-0.55, -0.05, o); }); wheel.rotation.z = t * 0.8 * run + o * 2; } };
}

/** 5.47 기록석: 닫힌 두 판돌이 벌어지며 가운데 글돌이 떠오른다 */
export function buildRecord(): TowerKit {
  const K = new Kit(), root = new THREE.Group(), b = plinth(6, 1);
  K.steel.color.setHex(0x7a86a4); K.dark.color.setHex(0x343c52); K.trim.color.setHex(0xb89a5c);
  b.d.push(new THREE.CylinderGeometry(0.42, 0.56, 0.42, 6).translate(0, 0.42, 0)); K.part(root, b);
  const leaf = [-1, 1].map((s) => K.part(root, {
    s: [new THREE.BoxGeometry(0.16, 1.25, 0.6).translate(0, 0.62, 0)], d: [new THREE.BoxGeometry(0.2, 0.12, 0.68).translate(0, 0.06, 0)], y: [new THREE.BoxGeometry(0.19, 0.06, 0.64).translate(0, 1.2, 0)],
    l: [0, 1, 2].map((i) => new THREE.BoxGeometry(0.02, 0.7 - i * 0.14, 0.045).translate(-s * 0.09, 0.66 + i * 0.05, (i - 1) * 0.16)),
  }));
  const heart = K.part(root, { s: [new THREE.OctahedronGeometry(0.3).scale(0.55, 1.7, 0.9)], l: [new THREE.TorusGeometry(0.46, 0.025, 5, 28).rotateX(Math.PI / 2), new THREE.BoxGeometry(0.36, 0.05, 0.05), new THREE.BoxGeometry(0.05, 0.62, 0.5).scale(1, 1, 1.06)] });
  return { root, glow: K.glow, pose(o, t, run) { leaf.forEach((g, i) => { const s = i ? 1 : -1; g.position.set(s * mix(0.13, 0.5, o), 0.55, 0); g.rotation.z = -s * mix(0, 0.34, o); }); heart.position.y = mix(1.05, 1.95, o) + Math.sin(t * 1.4) * 0.05 * run; heart.rotation.y = t * 0.6 * run; heart.scale.setScalar(mix(0.55, 1, o)); } };
}

/** 5.47 붙드는 자리: 바닥에 새긴 손자국을 돌 손 둘이 감싸고, 차지하면 손을 모아 빛 기둥을 받친다 */
export function buildHandhold(): TowerKit {
  const K = new Kit(), root = new THREE.Group(), b = plinth(8, 1.05);
  K.steel.color.setHex(0x8f96a8); K.dark.color.setHex(0x3c4254); K.trim.color.setHex(0xc8a05a);
  b.l.push(new THREE.TorusGeometry(0.52, 0.03, 5, 28).rotateX(Math.PI / 2).translate(0, 0.3, 0)); K.part(root, b);
  const hands = [0, 1].map((i) => {
    const hub = new THREE.Group(); hub.rotation.y = i * Math.PI; root.add(hub);
    const s: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.15, 0.2, 0.5, 8).translate(0, 0.2, 0), new THREE.BoxGeometry(0.16, 0.44, 0.52).translate(0, 0.62, 0), beam(V(0, 0.5, 0.26), V(-0.2, 0.86, 0.42), 0.12, 0.13)];
    [-0.19, -0.065, 0.065, 0.19].forEach((z, k) => { const h = k === 0 || k === 3 ? 0.36 : 0.46; s.push(beam(V(0, 0.82, z), V(-0.06, 0.82 + h * 0.55, z * 1.1), 0.13, 0.105), beam(V(-0.06, 0.8 + h * 0.55, z * 1.1), V(-0.24, 0.82 + h, z * 1.1), 0.11, 0.095)); });
    const g = K.part(hub, { s, d: [new THREE.CylinderGeometry(0.24, 0.27, 0.2, 8)], y: [new THREE.CylinderGeometry(0.215, 0.215, 0.07, 8).translate(0, 0.34, 0)] }); g.position.set(0.66, 0.26, 0); return g;
  });
  const light = K.part(root, { l: [new THREE.CylinderGeometry(0.07, 0.07, 1.5, 8).translate(0, 0.75, 0), new THREE.OctahedronGeometry(0.2).translate(0, 1.65, 0)] }); light.position.y = 0.25;
  return { root, glow: K.glow, pose(o, t, run) { hands.forEach((g) => { g.rotation.z = mix(-0.75, 0.3, o); }); light.scale.set(mix(0.4, 1 + Math.sin(t * 2.2) * 0.08 * run, o), mix(0.12, 1, o), mix(0.4, 1, o)); } };
}

/** 5.48 화톳불 자리: 돌 화덕을 둘러싼 세 갈래 쇠다리가 벌어지고, 차지하면 불꽃이 솟는다 */
export function buildHearth(): TowerKit {
  const K = new Kit(), root = new THREE.Group(), b = plinth(7, 1);
  K.steel.color.setHex(0x5c5658); K.dark.color.setHex(0x2a262c); K.trim.color.setHex(0xa8743c);
  b.s.push(...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 6.2832; return new THREE.BoxGeometry(0.3, 0.3 + (i % 3) * 0.05, 0.24).rotateY(-a).translate(Math.cos(a) * 0.62, 0.42, Math.sin(a) * 0.62); }));
  b.d.push(new THREE.CylinderGeometry(0.5, 0.56, 0.24, 9).translate(0, 0.36, 0)); K.part(root, b);
  const legs = [0, 1, 2].map((i) => { const hub = new THREE.Group(); hub.rotation.y = (i / 3) * 6.2832; root.add(hub); const g = K.part(hub, { s: [beam(V(0, 0, 0), V(-0.18, 1.25, 0), 0.09, 0.14), beam(V(-0.18, 1.2, 0), V(0.1, 1.7, 0), 0.07, 0.11)], y: [new THREE.OctahedronGeometry(0.1).translate(0.12, 1.78, 0)] }); g.position.set(0.86, 0.24, 0); return g; });
  const flame = new THREE.MeshStandardMaterial({ color: 0xffa040, emissive: 0xff8a2a, emissiveIntensity: 2.6, roughness: 0.6 });
  const fire = new THREE.Group(); fire.position.y = 0.46; root.add(fire);
  const tongues = [0, 1, 2, 3, 4].map((i) => { const h = i ? 0.62 + (i % 2) * 0.24 : 1.25, o = new THREE.Mesh(new THREE.ConeGeometry(i ? 0.13 : 0.24, h, 6).translate(0, h / 2, 0), flame), a = i * 1.571; fire.add(o); if (i) o.position.set(Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24); return o; });
  return { root, glow: K.glow, pose(o, t, run) { flame.emissiveIntensity = 0.2 + o * 2.6; legs.forEach((g) => { g.rotation.z = mix(0.42, -0.08, o); }); fire.scale.set(mix(0.35, 1, o), mix(0.12, 1, o), mix(0.35, 1, o)); tongues.forEach((g, i) => { g.scale.y = 1 + Math.sin(t * (7 + i * 1.7) + i * 2) * 0.2 * run; g.rotation.set(Math.sin(t * 3.1 + i) * 0.1 * run, t * 0.7 * run + i, Math.cos(t * 2.7 + i * 1.3) * 0.1 * run); }); } };
}
