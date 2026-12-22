/**
 * 케일(서리족) 병력 다시 지음: 서리족 보병 공용 몸(frostKit) 위에 무기·자세로 셋을 가른다.
 *  - hlv_spear 창잡이: 털 두건, 긴 얼음 창을 두 손으로 앞으로 겨눈다 (위에서 보면 앞으로 길게 뻗은 창)
 *  - hlv_javelin 투창병: 얼음 뿔 두건, 짧은 어깨 망토, 등에 투창 통, 오른손에 든 투창을 어깨 위로 젖혀 든다
 *  - hlv_shield 방패 전사: 넓은 몸·큰 어깨 결정, 결정 볏 투구, 왼팔에 얼음 덧댄 큰 방패, 오른손 짧은 창을 방패 위로
 * 앞이 +x, 위가 +y. ph: 0~1 걷기 위상, 음수 = 서 있기. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다(자세 섞기).
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { V, facePlate, lit, mesh, rod, type P2 } from '../formKit';
import { frostBody, shard, type FrostMats } from '../frostKit';

/** 창 한 자루: 뒤끝 a → 앞 방향 d, 길이 L. 얼음 날·날밑 결정·털 술 */
function spear(g: THREE.Object3D, M: FrostMats, a: THREE.Vector3, d: THREE.Vector3, L: number, blade = 0.42): void {
  const n = d.clone().normalize(), tip = a.clone().addScaledVector(n, L);
  rod(g, a, tip, 0.024, 0.02, M.leather, 6);
  rod(g, a.clone().addScaledVector(n, -0.04), a.clone().addScaledVector(n, 0.06), 0.032, 0.032, M.steel, 6);             // 물미
  // 날: 넓적한 깎인 얼음 잎 (위아래로 납작)
  const b = mesh(new THREE.OctahedronGeometry(1, 0).scale(0.065, blade / 2, 0.022), M.ice);
  b.position.copy(tip).addScaledVector(n, blade * 0.42); b.quaternion.setFromUnitVectors(V(0, 1, 0), n); g.add(b);
  const core = lit(new THREE.BoxGeometry(0.012, blade * 0.7, 0.03), M.glow);
  core.position.copy(b.position); core.quaternion.copy(b.quaternion); g.add(core);
  // 날밑: 양옆으로 갈라진 작은 결정
  for (const s of [-1, 1]) shard(g, M, tip.clone().addScaledVector(n, -0.02), n.clone().multiplyScalar(0.6).add(V(0, 0, s)), 0.12, 0.022);
  // 털 술
  const t = mesh(new THREE.ConeGeometry(0.045, 0.14, 5), M.fur); t.position.copy(tip).addScaledVector(n, -0.1).add(V(0, -0.07, 0)); g.add(t);
}

/* ─────────────── 창잡이 ─────────────── */
function spearman(ph: number): THREE.Group {
  const g = new THREE.Group(), k = strikeOf(ph); ph = k.ph;
  const { M, arm, bob } = frostBody(g, ph, { head: 'hood', cloak: 0.75, lean: k.n(0.12, -0.04, 0.34), split: k.on * (0.1 + 0.18 * k.lunge), twist: k.n(0, -0.45, 0.4) });
  // 긴 창을 허리 높이에서 앞으로 겨눈다 (창끝이 살짝 위)
  const y = 1.1 + bob * 0.6, z = 0.12, d = V(1, 0.1, -0.02);
  const back = V(-0.55, y - 0.075, z + 0.01).add(k.v(V(0, 0, 0), V(-0.42, 0.14, 0.1), V(0.62, 0.1, -0.04)));   // 뒤로 당겼다가 길게 찌른다
  spear(g, M, back, d, 2.55);
  const n = d.clone().normalize();
  const rh = back.clone().addScaledVector(n, 0.62), lh = back.clone().addScaledVector(n, 1.0);
  arm(1, rh, V(-0.3, -1, 0.7));
  arm(-1, lh.clone().add(V(0, 0, 0)), V(0.2, -1, -0.8));
  return g;
}

/* ─────────────── 투창병 ─────────────── */
function javelineer(ph: number): THREE.Group {
  const g = new THREE.Group(); const k = strikeOf(ph); ph = k.ph;
  const { M, up, arm, bob } = frostBody(g, ph, { head: 'horns', cloak: 0.15, lean: k.n(0.02, -0.16, 0.34), crystals: 0.8, split: -k.on * 0.16, twist: k.n(0, -0.45, 0.5) });
  // 등의 투창 통: 비스듬한 가죽 통, 위로 삐죽 나온 얼음 촉 셋
  const q = new THREE.Group(); q.position.set(-0.24, 0.45, -0.06); q.rotation.set(0.35, 0, 0.25); up.add(q);
  q.add(mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.55, 7), M.leather));
  q.add(mesh(new THREE.TorusGeometry(0.075, 0.018, 3, 8).rotateX(Math.PI / 2), M.fur, 0, 0.26, 0));
  for (const [dx, dz, h] of [[0.02, 0.02, 0.5], [-0.03, -0.02, 0.44], [0.0, -0.035, 0.38]] as const) {
    q.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 5), M.leather, dx, 0.18 + h * 0.3, dz));
    q.add(mesh(new THREE.OctahedronGeometry(1, 0).scale(0.03, 0.09, 0.012), M.ice, dx, 0.33 + h * 0.3 + 0.08, dz));
  }
  // 오른손: 투창을 어깨 위로 젖혀 든다 (창끝이 앞 위), 왼손: 앞으로 뻗어 겨눈다
  const rh = k.v(V(-0.2, 1.78 + bob * 0.5, 0.27), V(-0.42, 1.7, 0.4), V(0.66, 1.42, 0.06), V(0.12, 1.95, 0.24)), d = k.v(V(1, 0.3, -0.08), V(1, 0.45, -0.3), V(1, -0.3, 0), V(1, 0.12, -0.08));
  const J = new THREE.Group(); g.add(J);   // 창 묶음: 던지는 순간 손을 떠나고(작아지고) 거두며 새 창을 꺼내 든다
  const n = d.clone().normalize();
  const jb = rh.clone().addScaledVector(n, -0.62);
  rod(J, jb, jb.clone().addScaledVector(n, 1.45), 0.017, 0.015, M.leather, 5);
  const tip = mesh(new THREE.OctahedronGeometry(1, 0).scale(0.045, 0.16, 0.018), M.ice);
  tip.position.copy(jb).addScaledVector(n, 1.45 + 0.13); tip.quaternion.setFromUnitVectors(V(0, 1, 0), n); J.add(tip);
  const tg = lit(new THREE.BoxGeometry(0.01, 0.2, 0.025), M.glow); tg.position.copy(tip.position); tg.quaternion.copy(tip.quaternion); J.add(tg);
  for (const s of [-1, 1]) {                                                                                                  // 꼬리 깃 (얼음 조각)
    const f = mesh(new THREE.OctahedronGeometry(1, 0).scale(0.012, 0.06, 0.03), M.ice);
    f.position.copy(jb).addScaledVector(n, 0.05).add(V(0, 0, s * 0.025)); f.quaternion.setFromUnitVectors(V(0, 1, 0), n); J.add(f);
  }
  const left = 1 - 0.97 * k.n(0, 0, 1, 0); J.scale.setScalar(left); J.position.copy(rh).multiplyScalar(1 - left);
  arm(1, rh, V(-0.6, -0.4, 0.9));
  arm(-1, k.v(V(0.5, 1.3 + bob * 0.5, -0.2), V(0.5, 1.55, -0.08), V(-0.05, 1.15, -0.4)), V(-0.2, -1, -0.6));
  return g;
}

/* ─────────────── 방패 전사 ─────────────── */
/** 앞에서 본 방패 윤곽: 위가 넓고 아래가 둥글게 좁아지는 큰 방패 (반폭 W, 높이 H) */
const shieldOutline = (W: number, H: number): P2[] => [
  [-W, H * 0.42], [-W * 0.55, H * 0.5], [W * 0.55, H * 0.5], [W, H * 0.42], [W * 0.98, -H * 0.05], [W * 0.75, -H * 0.32], [W * 0.35, -H * 0.47], [0, -H * 0.5],
  [-W * 0.35, -H * 0.47], [-W * 0.75, -H * 0.32], [-W * 0.98, -H * 0.05],
];
function shieldman(ph: number): THREE.Group {
  const g = new THREE.Group(), k = strikeOf(ph); ph = k.ph;
  const { M, arm, bob } = frostBody(g, ph, { build: 1.16, head: 'helm', cloak: 0.9, lean: k.n(0.08, 0, 0.3), crystals: 1.35, split: k.on * (0.08 + 0.16 * k.lunge), twist: k.n(0, -0.4, 0.35) });
  // 큰 방패: 왼쪽 앞에 세워 든다. 짙은 나무 판 + 쇠 테 + 얼음 덧판 + 가운데 결정 돌기
  const sh = new THREE.Group(); sh.position.set(k.n(0.42, 0.5, 0.36), 0.98 + bob * 0.7, k.n(-0.06, 0, -0.3)); sh.rotation.set(0, k.n(0.22, 0.05, 0.6), -0.06); g.add(sh);   // 찌를 때 방패를 옆으로 젖힌다
  const W = 0.36, H = 1.05;
  sh.add(mesh(facePlate(shieldOutline(W, H), 0.07, 0.02), M.steel));
  sh.add(mesh(facePlate(shieldOutline(W * 0.88, H * 0.9), 0.06, 0.015), M.leather, 0.03, -0.01, 0));
  // 얼음 덧판: 위 두 모서리·아래 끝을 덮는 깎인 결정판
  for (const [pts, x] of [
    [[[-W * 0.85, H * 0.4], [-W * 0.3, H * 0.45], [-W * 0.45, H * 0.15], [-W * 0.85, H * 0.05]] as P2[], 0.065],
    [[[W * 0.85, H * 0.4], [W * 0.3, H * 0.45], [W * 0.45, H * 0.15], [W * 0.85, H * 0.05]] as P2[], 0.065],
    [[[-W * 0.4, -H * 0.2], [W * 0.4, -H * 0.2], [W * 0.25, -H * 0.4], [0, -H * 0.46], [-W * 0.25, -H * 0.4]] as P2[], 0.065],
  ] as const) sh.add(mesh(facePlate(pts as P2[], 0.04, 0.012), M.ice, x, 0, 0));
  sh.add(mesh(new THREE.OctahedronGeometry(1, 0).scale(0.11, 0.15, 0.11), M.ice, 0.1, 0.04, 0));                       // 가운데 결정 돌기
  sh.add(lit(new THREE.TorusGeometry(0.13, 0.012, 3, 12).rotateY(Math.PI / 2), M.glow, 0.075, 0.04, 0));
  for (const z of [-0.18, 0, 0.18]) shard(sh, M, V(0.02, H * 0.47, z), V(0.15, 1, z * 1.5), 0.16 + (z === 0 ? 0.06 : 0), 0.03);  // 위 가장자리 고드름 가시
  // 오른손: 짧은 창을 방패 위로 내밀어 아래로 겨눈다
  const rh = k.v(V(0.12, 1.5 + bob * 0.6, 0.24), V(-0.3, 1.78, 0.42), V(0.62, 1.36, 0.1), V(0.2, 1.68, 0.28)), d = k.v(V(1, -0.18, -0.12), V(1, -0.1, -0.2), V(1, -0.3, -0.05));
  spear(g, M, rh.clone().addScaledVector(d.clone().normalize(), -0.45), d, 1.35, 0.3);
  arm(1, rh, V(-0.5, 0.2, 1));
  sh.updateMatrixWorld(true);
  arm(-1, sh.localToWorld(V(-0.1, 0.05, 0.02)), V(-0.3, -1, -0.8));
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { hlv_spear: spearman, hlv_javelin: javelineer, hlv_shield: shieldman };
