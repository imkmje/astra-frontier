/**
 * 개발용 모델 확인 화면 (배포본에 들어가지 않는다: vite 개발 서버에서 /models.html).
 * 게임 최대 확대와 비슷한 거리·각도에서 개척 전선 모델을 늘어놓고 본다. ?only=tank 처럼 하나만 볼 수 있다.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as F from '../render3d/frontierModels';
import { COMMANDER_MODELS } from '../render3d/commanderModels';
import { DEFENSE_MODELS } from '../render3d/defenseModels';
import { humanPose, loadHumans } from '../render3d/humanKit';
import { buildShip, loadShips, SHIP_IDS } from '../render3d/shipKit';
import { buildKitTurret, loadTurrets, TURRET_IDS } from '../render3d/turretKit';
import { bake } from '../render3d/bake';
import { occlude } from '../render3d/occlusion';

const r = new THREE.WebGLRenderer({ antialias: true });
r.setPixelRatio(1); r.setSize(innerWidth, innerHeight);
r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xc9a988);
scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5;
const sun = new THREE.DirectionalLight(0xffe2c0, 4.5); sun.position.set(-60, 80, 40); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60 }); scene.add(sun);
scene.add(new THREE.HemisphereLight(0xb0c0d8, 0x6a5040, 0.5));
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0xb98a5c, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

const q = new URLSearchParams(location.search);
const only = q.get('only');
const items: Array<[string, (ph?: number) => THREE.Object3D]> = Object.entries(F)
  .filter(([k, v]) => k.startsWith('build') && typeof v === 'function')
  .map(([k, v]) => [k, (ph?: number) => { const o = (v as (p?: number) => unknown)(ph); return (o as { root?: THREE.Object3D }).root ?? (o as THREE.Object3D); }] as [string, (ph?: number) => THREE.Object3D]);
// ?cmd=sel_ : 사령관 전용 병력 모델을 id 앞머리로 골라 본다
const UPGRADED: Record<string, (ph: number) => THREE.Group> = Object.assign({}, ...Object.values(import.meta.glob<{ MODELS?: Record<string, (ph: number) => THREE.Group> }>('../render3d/models/*.ts', { eager: true })).map((m) => m.MODELS ?? {}));
const cmd = q.get('cmd');
if (cmd || q.get('humans')) await loadHumans('/assets3d/');
// ?humans=swordIdle:0,slashLight:2 : 사람형 몸 자세 + 손·머리 뼈 축(빨강 X·초록 Y·파랑 Z)
const humans = q.get('humans');
if (humans) items.splice(0, items.length, ...humans.split(',').map((s) => [s, () => {
  const [set, f] = s.split(':'); const p = humanPose(set, Number(f ?? 0))!;
  const g = new THREE.Group(); const body = new THREE.Group(); body.rotation.y = Math.PI / 2; g.add(body);
  body.add(new THREE.Mesh(p.geos[0], new THREE.MeshStandardMaterial({ color: 0x8899aa })), new THREE.Mesh(p.geos[1], new THREE.MeshStandardMaterial({ color: 0x334455 })));
  for (const b of ['hand_r', 'hand_l', 'Head', 'spine_03', 'lowerarm_r']) { const ax = new THREE.AxesHelper(0.3); ax.applyMatrix4(p.bone(b)); body.add(ax); }
  return g;
}] as [string, (ph?: number) => THREE.Object3D]));
// &stage=1~3 : 벼림 겉모습 단계 모양(FORGED)으로 본다
const FORGED: Record<string, (ph: number, stage: number) => THREE.Group> = Object.assign({}, ...Object.values(import.meta.glob<{ FORGED?: Record<string, (ph: number, stage: number) => THREE.Group> }>('../render3d/models/*.ts', { eager: true })).map((m) => m.FORGED ?? {}));
const stage = Number(q.get('stage') ?? 0);
if (stage) for (const [k, f] of Object.entries(FORGED)) UPGRADED[k] = (ph) => f(ph, stage);
if (cmd) items.splice(0, items.length, ...Object.entries({ ...COMMANDER_MODELS, ...UPGRADED, ...DEFENSE_MODELS }).filter(([k]) => cmd.split(',').some((c) => k.startsWith(c))).map(([k, b]) => [k, (ph?: number) => b(ph ?? -1)] as [string, (ph?: number) => THREE.Object3D]));
// ?ships=1 : 공개 우주선 모델(4.33)을 예전 수송선 옆에 놓고 본다
if (q.get('ships')) {
  await loadShips('/assets3d/');
  items.splice(0, items.length, ['oldDropship', () => F.buildDropship()], ...SHIP_IDS.map((id) => [id, () => buildShip(id, 12)!] as [string, (ph?: number) => THREE.Object3D]));
}
// ?turrets=1 : 공개 포탑 모델(4.34)을 예전 포탑 옆에 놓고 본다
if (q.get('turrets')) {
  await loadTurrets('/assets3d/');
  items.splice(0, items.length, ['oldTurret', () => F.buildTurret().root], ...TURRET_IDS.map((id) => [id, () => { const v = buildKitTurret(id, 4.2)!; F.shadeModel(v.root); return v.root; }] as [string, (ph?: number) => THREE.Object3D]));
}
// ?suit=1 : 레녹스 강화복 시안 (4.43)
if (q.get('suit')) {
  const { SUIT_DRAFTS } = await import('./suitDrafts');
  items.splice(0, items.length, ...SUIT_DRAFTS.map(([k, b]) => [k, () => b()] as [string, (ph?: number) => THREE.Object3D]));
}
// ?mech=1 : 사람 쪽 보행기 새 생김새 시안
if (q.get('mech')) {
  const { MECH_DRAFTS } = await import('./mechDrafts');
  items.splice(0, items.length, ...MECH_DRAFTS.map(([k, b]) => [k, () => b()] as [string, (ph?: number) => THREE.Object3D]));
}
// ?knight=1 : 벨로 결투 기사 시안 (4.47)
if (q.get('knight')) {
  const { KNIGHT_DRAFTS } = await import('./knightDrafts');
  items.splice(0, items.length, ...KNIGHT_DRAFTS.map(([k, b]) => [k, () => b()] as [string, (ph?: number) => THREE.Object3D]));
}
// ?origin=phase : 기원 전용 병력 모델(보병·차량·보행기갑)을 본다 (4.72)
const origin = q.get('origin');
if (origin) {
  const { buildOriginModel } = await import('../render3d/originModels');
  items.splice(0, items.length, ...(['soldier', 'apc', 'walker'] as const).map((k) => [`${origin}_${k}`, (ph?: number) => {
    const om = buildOriginModel(origin as 'phase', k, ph ?? -1, 0x7ff0ff)!;
    const root = 'group' in om ? om.group : om.vehicle.root; F.shadeModel(root); return root;
  }] as [string, (ph?: number) => THREE.Object3D]));
}
// ?targets=1 : 부숴야 하는 목표물 (5.138)
if (q.get('targets')) {
  const { buildTarget } = await import('../render3d/field/targets');
  items.splice(0, items.length, ...(['hive', 'sac', 'roots', 'burrow', 'beacon', 'mast', 'hangar', 'battery', 'fort', 'generator', 'engine'] as const).map((k, i) => [k, () => { const m = buildTarget(k, i * 31 + 7); m.pose(1.3, 1); m.root.scale.setScalar(6); const g = new THREE.Group(); g.add(m.root); return g; }] as [string, (ph?: number) => THREE.Object3D]));
}
// ?posts=1 : 차지하는 거점 (5.142). &open=0 이면 접힌 모습
if (q.get('posts')) {
  const { buildPost } = await import('../render3d/field/posts'), o = Number(q.get('open') ?? 1);
  items.splice(0, items.length, ...(['pillar', 'altar', 'tunnel', 'drill', 'pump', 'vent', 'signal', 'outpost', 'terminal', 'conduit', 'gate', 'lantern'] as const).map((k, i) => [k, () => { const m = buildPost(k, i * 31 + 7); m.pose(o, 1.3, o); if (o) { m.glow.color.setHex(0x3fb8ff); m.glow.emissive.setHex(0x3fb8ff); } m.root.scale.setScalar(5); return m.root; }] as [string, () => THREE.Object3D]));
}
// ?breach=1 : 적이 나오는 자리 (5.143)
if (q.get('breach')) {
  const { buildBreach } = await import('../render3d/field/breach');
  items.splice(0, items.length, ...(['wreck', 'union', 'hive', 'hunger', 'deep', 'cradle', 'coldsun', 'agwi', 'hollow'] as const).map((k, i) => [k, () => { const m = buildBreach(k, i * 31 + 7); m.pose?.(1.3, 0); m.root.scale.setScalar(5.5); return m.root; }] as [string, () => THREE.Object3D]));
}
// ?bases=1 : 기원마다의 본기지 (5.139)
if (q.get('bases')) {
  const { buildOriginBase, BASE_ORIGINS } = await import('../render3d/field/bases');
  items.splice(0, items.length, ...BASE_ORIGINS.map((o) => [o, () => { const k = buildOriginBase(o)!, g = new THREE.Group(); k.pose?.(1.3); g.add(k.root); if (k.live) g.add(k.live); g.rotation.y = 0.5; return g; }] as [string, () => THREE.Object3D]));
}
const skip = q.get('skip');
let list = items.filter(([k]) => (!only || k.toLowerCase().includes(only.toLowerCase())) && (!skip || !k.toLowerCase().includes(skip.toLowerCase())));
// ?phases=4 : 첫 모델의 걸음 자세를 n장 늘어놓는다
const phases = Number(q.get('phases') ?? 0);
if (phases > 0 && list[0]) { const [k, make] = list[0]; list = Array.from({ length: phases }, (_, i) => [k, () => make(i / phases)] as [string, (ph?: number) => THREE.Object3D]); }
// ?poses=-1,0.25,3,3.33 : 첫 모델을 주어진 자세(ph)들로 늘어놓는다 (3 이상 = 공격 자세)
const poses = q.get('poses');
if (poses && list[0]) { const [k, make] = list[0]; list = poses.split(',').map((v) => [k, () => make(Number(v))] as [string, (ph?: number) => THREE.Object3D]); }
const cols = Number(q.get('cols') ?? 0) || Math.ceil(Math.sqrt(list.length));
const gap = Number(q.get('gap') ?? 16);
// ?baked=1 : 게임처럼 굽고(장갑 무늬 포함) 본다. &nopanels 를 붙이면 무늬 없이
const baked = !!q.get('baked');
const aoMs: number[] = [];
(window as unknown as { __ao: number[] }).__ao = aoMs;
const asBaked = (src: THREE.Object3D): THREE.Object3D => {
  if (!q.get('noshade')) { F.shadeChitin(src); F.shadeModel(src); }
  if (!q.get('noao')) { const t0 = performance.now(); occlude(src); aoMs.push(Math.round(performance.now() - t0)); }
  const m = bake(src, {}), g = new THREE.Group();
  const hull = new THREE.Mesh(m.hull.geo, m.hull.mats); hull.castShadow = true; g.add(hull);
  if (m.turret) { const t = new THREE.Mesh(m.turret.geo, m.turret.mats); t.position.copy(m.turret.pivot); t.castShadow = true; g.add(t); }
  return g;
};
// ?fit=1 : 게임처럼 병종 크기(visual.size)에 맞춰 키운다 (위에서 본 폭 = 크기 × 0.34m)
const fit = !!q.get('fit');
const { unitById } = fit ? await import('../data/registry') : { unitById: new Map() };
// 보병(사람)은 게임에서 폭이 아니라 고정 배율(실제 사람 크기)로 그린다 → 여기서도 같게 (좁고 긴 몸이 부풀어 보이지 않게)
const { classify } = fit ? await import('../render3d/units3d') : { classify: undefined };
list.forEach(([key, make], i) => {
  const o = baked ? asBaked(make()) : make();
  if (fit) {
    const def = unitById.get(key) as (import('../engine/types').UnitDef) | undefined, size = def?.visual?.size;
    if (def && classify && classify(def).kind === 'soldier') o.scale.setScalar(1.25);
    else if (size) { const b = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()); o.scale.setScalar((size * 0.34) / Math.max(0.5, b.x, b.z)); }
  } o.position.set((i % cols - (cols - 1) / 2) * gap, 0, (Math.floor(i / cols) - (Math.ceil(list.length / cols) - 1) / 2) * gap);
  o.rotation.y = Number(q.get('rot') ?? 0.6); scene.add(o);
});
const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 1, 2000);
const d = Number(q.get('d') ?? 26 * cols); const pol = Number(q.get('pol') ?? 0.95);
const ty = Number(q.get('ty') ?? 1); cam.position.set(0, Math.cos(pol) * d + ty, Math.sin(pol) * d); cam.lookAt(0, ty, 0);
r.render(scene, cam);
(window as unknown as { __ready: boolean }).__ready = true;
