// 3.0 시안 — 3D 전장 한 장면: 빛·그림자·안개·후처리, 배치, 움직임(연출), 카메라 조작
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { buildTerrain, heightAt, loadTerrainTextures, PLAYER_BASE, HIVE } from './terrain';
import * as M from './models';
import { FX } from './fx';

const BASE = import.meta.env.BASE_URL + 'assets3d/';

/** 색보정·주변부 어둡게·필름 낟알 */
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, amount: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float time; uniform float amount; varying vec2 vUv;
    float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time) * 43758.5453); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.299,0.587,0.114));
      c = mix(vec3(l), c, 0.86);                                  // 채도 살짝 빼기
      c = mix(c * vec3(0.93,0.98,1.04), c * vec3(1.05,1.0,0.92), smoothstep(0.2,0.8,l)); // 그늘은 차게, 밝은 곳은 따뜻하게
      c = (c - 0.5) * 1.08 + 0.5;                                 // 대비
      vec2 d = vUv - 0.5; c *= 1.0 - dot(d,d) * 0.75 * amount;    // 주변부 어둡게
      c += (rnd(vUv * 731.0) - 0.5) * 0.035 * amount;            // 낟알
      gl_FragColor = vec4(clamp(c,0.0,1.0), 1.0);
    }`,
};

type Side = 'ally' | 'enemy';
interface Ent { kind: string; side: Side; obj: THREE.Object3D; pos: THREE.Vector3; heading: number; hp: number; maxHp: number; speed: number; cd: number; v?: M.Vehicle; c?: M.Creature; dest?: THREE.Vector3; recoil: number; ring?: THREE.Mesh; dead?: boolean; t: number }

export interface SceneApi {
  setMode(m: 'battle' | 'home' | 'briefing'): void;
  armArtillery(on: boolean): void;
  onArtilleryDone?: () => void;
  stats(): { allies: number; enemies: number; fps: number };
  project(p: THREE.Vector3): { x: number; y: number } | null;
  pips(): { x: number; z: number; ally: boolean }[];
  view(): { x: number; z: number; w: number; h: number };
}

export async function createScene(host: HTMLElement, onProgress: (k: number, label: string) => void): Promise<SceneApi> {
  const quality = new URLSearchParams(location.search).get('q') ?? 'high';
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, quality === 'low' ? 1 : 1.6));
  renderer.setSize(host.clientWidth, host.clientHeight);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const fogColor = new THREE.Color(0x9a96a0); // 살짝 보랏빛 외계 대기
  scene.fog = new THREE.FogExp2(fogColor, 0.0024);
  scene.background = fogColor;

  const camera = new THREE.PerspectiveCamera(30, host.clientWidth / host.clientHeight, 2, 900);

  onProgress(0.1, '하늘 빛 불러오는 중');
  const pmrem = new THREE.PMREMGenerator(renderer);
  const hdr = await new HDRLoader().loadAsync(BASE + 'hdri/dry_cracked_lake_1k.hdr');
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = pmrem.fromEquirectangular(hdr).texture; scene.environmentIntensity = 0.34;
  hdr.dispose();

  // 해: 낮게 뜬 서남서쪽 햇빛 → 긴 그림자
  const sun = new THREE.DirectionalLight(0xffeedd, 4.4);
  sun.position.set(-130, 62, 40); sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  const sz = quality === 'low' ? 1024 : 2048; sun.shadow.mapSize.set(sz, sz);
  Object.assign(sun.shadow.camera, { left: -105, right: 105, top: 90, bottom: -90, near: 20, far: 360 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(0xb0c0d8, 0x4a4040, 0.24));

  onProgress(0.3, '지형 재질 불러오는 중');
  const terrain = buildTerrain(await loadTerrainTextures(BASE));
  scene.add(terrain);

  onProgress(0.6, '바위·잔해 불러오는 중');
  const gl = new GLTFLoader();
  const loadModel = async (n: string) => (await gl.loadAsync(`${BASE}models/${n}/${n}.gltf`)).scene;
  const [boulder, rock, barrier, crate, deadTree] = await Promise.all(['namaqualand_boulder_02', 'rock_09', 'concrete_road_barrier', 'old_military_crate', 'dead_tree_trunk'].map(loadModel));
  for (const m of [boulder, rock, barrier, crate, deadTree]) m.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const place = (src: THREE.Object3D, x: number, z: number, s: number, ry: number, sink = 0.15) => {
    const o = src.clone(); o.position.set(x, heightAt(x, z) - sink * s, z); o.scale.setScalar(s); o.rotation.y = ry; scene.add(o); return o;
  };
  // 능선을 따라 바위
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 46; i++) {
    const t = rnd() * 240 - 120; const off = (rnd() - 0.5) * 22;
    const x = t * 0.84 + off * 0.55, z = -t * 0.55 + off * 0.84 - 6 * 0.84;
    if (Math.hypot(x - 4, z - 2) < 20) continue; // 고개는 비운다
    place(rnd() < 0.5 ? boulder : rock, x, z, rnd() < 0.5 ? 2 + rnd() * 3 : 4 + rnd() * 5, rnd() * 6);
  }
  for (let i = 0; i < 26; i++) { const x = rnd() * 240 - 120, z = rnd() * 160 - 80; place(rock, x, z, 1 + rnd() * 2.5, rnd() * 6); }
  for (const [x, z, r] of [[-36, -40, 0.4], [54, 30, 2], [-70, -10, 1.2], [20, 52, 3]] as const) place(deadTree, x, z, 3.2, r, 0.05);

  onProgress(0.8, '부대 배치 중');
  // ---- 아군 전진 기지 ----
  const baseKit = M.buildBase(); const base = baseKit.root;
  base.position.set(PLAYER_BASE.x, heightAt(PLAYER_BASE.x, PLAYER_BASE.y), PLAYER_BASE.y); base.rotation.y = 0.5;
  scene.add(base);
  // 외계 식물: 둥지 둘레는 보라, 결정 둘레는 청록
  for (let i = 0; i < 26; i++) {
    const near = i < 16; const a = rnd() * 6.28, r = near ? 22 + rnd() * 26 : 0;
    const x = near ? HIVE.x + Math.cos(a) * r : rnd() * 240 - 120, z = near ? HIVE.y + Math.sin(a) * r : rnd() * 160 - 80;
    const f = M.buildFlora(i + 3, near ? 0xb46cff : 0x6fe0d0); f.position.set(x, heightAt(x, z), z); f.scale.setScalar(1 + rnd()); scene.add(f);
  }
  for (let i = 0; i < 6; i++) place(barrier, -40 + i * 2.6, 34 - i * 1.1, 1, 0.4 + Math.PI / 2, 0);
  for (let i = 0; i < 5; i++) place(crate, -72 + (i % 3) * 1.4, 30 + Math.floor(i / 3) * 1.2, 1.2, rnd() * 0.3, 0);

  // ---- 군체 둥지 ----
  const hive = M.buildHive(); hive.position.set(HIVE.x, heightAt(HIVE.x, HIVE.y), HIVE.y); scene.add(hive);
  const hiveLight = new THREE.PointLight(0xff6a20, 220, 60, 1.8); hiveLight.position.set(HIVE.x, heightAt(HIVE.x, HIVE.y) + 8, HIVE.y); scene.add(hiveLight);

  // ---- 결정 ----
  for (const [x, z, s] of [[-44, 2, 1.3], [-50, -4, 0.9], [34, 34, 1.1], [-66, -26, 1.2], [60, -6, 1]] as const) {
    const c = M.buildCrystals(Math.round(x)); c.position.set(x, heightAt(x, z) - 0.2, z); c.scale.setScalar(s); scene.add(c);
  }
  const crystalLight = new THREE.PointLight(0x7fd0e0, 30, 18, 2); crystalLight.position.set(-46, heightAt(-46, 0) + 3, 0); scene.add(crystalLight);

  // ---- 잔해 ----
  const wreck = M.buildWreck(); wreck.position.set(4, heightAt(4, 6) - 0.3, 6); wreck.rotation.y = 2.2; scene.add(wreck);

  const fx = new FX(heightAt); scene.add(fx.group); fx.setFog(scene.fog as THREE.FogExp2);

  // ---- 표식 고리(아군 푸른 회색 / 적 붉은 흙색) ----
  const ringGeo = new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2);
  const ringMat = { ally: new THREE.MeshBasicMaterial({ color: 0x8fc3e0, transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), enemy: new THREE.MeshBasicMaterial({ color: 0xe0644a, transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }) };

  const ents: Ent[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const groundNormal = (x: number, z: number) => new THREE.Vector3(heightAt(x - 1, z) - heightAt(x + 1, z), 2, heightAt(x, z - 1) - heightAt(x, z + 1)).normalize();
  const pose = (e: Ent) => {
    e.pos.y = heightAt(e.pos.x, e.pos.z);
    e.obj.position.copy(e.pos);
    if (e.v?.hover) e.obj.position.y += e.v.hover + Math.sin(e.t * 2.3) * 0.12;
    const qn = new THREE.Quaternion().setFromUnitVectors(up, groundNormal(e.pos.x, e.pos.z));
    const qy = new THREE.Quaternion().setFromAxisAngle(up, e.heading);
    e.obj.quaternion.copy(qn.multiply(qy));
    if (e.ring) { e.ring.position.set(e.pos.x, e.pos.y + 0.08, e.pos.z); }
  };
  const spawn = (kind: string, side: Side, obj: THREE.Object3D, x: number, z: number, heading: number, hp: number, speed: number, ringR: number, extra: Partial<Ent> = {}) => {
    const e: Ent = { kind, side, obj, pos: new THREE.Vector3(x, 0, z), heading, hp, maxHp: hp, speed, cd: Math.random() * 3, recoil: 0, t: Math.random() * 10, ...extra };
    if (ringR > 0) { e.ring = new THREE.Mesh(ringGeo, ringMat[side]); e.ring.scale.setScalar(ringR); scene.add(e.ring); }
    scene.add(obj); pose(e); ents.push(e); return e;
  };
  const toHive = Math.atan2(-(HIVE.y - 20), HIVE.x + 20);
  for (const [x, z] of [[-18, 18], [-6, 25], [-30, 27]]) { const v = M.buildTank(); spawn('tank', 'ally', v.root, x, z, toHive, 30, 1.2, 4.2, { v, dest: new THREE.Vector3(x + 9, 0, z - 6) }); }
  for (const [x, z] of [[-34, 38], [-16, 36]]) { const v = M.buildAPC(); spawn('apc', 'ally', v.root, x, z, toHive, 20, 1.6, 3.6, { v, dest: new THREE.Vector3(x + 8, 0, z - 6) }); }
  for (const [x, z] of [[-64, 40], [-60, 50]]) { const v = M.buildArtillery(); spawn('arty', 'ally', v.root, x, z, toHive + 0.1, 20, 0, 5.6, { v }); }
  for (const [x, z] of [[-40, 22]]) { const v = M.buildWalker(); spawn('walker', 'ally', v.root, x, z, toHive, 30, 1.5, 4.2, { v, dest: new THREE.Vector3(x + 12, 0, z - 10) }); }
  for (const [x, z] of [[-26, 14], [-12, 30]]) { const v = M.buildTurret(); spawn('turret', 'ally', v.root, x, z, toHive, 30, 0, 2.6, { v }); }
  // 보병: 한 번에 그리는 묶음
  const soldierMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const soldiers = new THREE.InstancedMesh(M.soldierGeometry(), soldierMat, 30); soldiers.castShadow = true; soldiers.receiveShadow = true; scene.add(soldiers);
  const visors = new THREE.InstancedMesh(M.visorGeometry(), M.visorMaterial(), 30); scene.add(visors);
  const squad: { p: THREE.Vector3; off: THREE.Vector2; phase: number; cd: number }[] = [];
  for (let s = 0; s < 5; s++) for (let i = 0; i < 6; i++) {
    const c = [[-10, 14], [-22, 22], [0, 20], [-36, 20], [-4, 32]][s];
    squad.push({ p: new THREE.Vector3(c[0], 0, c[1]), off: new THREE.Vector2((i % 3) * 1.6 - 1.6 + (s % 2) * 0.5, Math.floor(i / 3) * 1.7), phase: Math.random() * 6, cd: Math.random() * 2 });
  }
  // 적
  const enemySpawn = () => new THREE.Vector3(48 + Math.random() * 22, 0, -24 - Math.random() * 20);
  const front = () => new THREE.Vector3(-8 + Math.random() * 18, 0, 6 + Math.random() * 10);
  for (let i = 0; i < 3; i++) { const c = M.buildCrusher(); const p = i === 0 ? new THREE.Vector3(22, 0, -8) : enemySpawn(); spawn('crusher', 'enemy', c.root, p.x, p.z, 0, 14, 2.6, 4.4, { c, dest: front() }); }
  const mites = new THREE.InstancedMesh(M.miteGeometry(), M.miteMaterial(), 48); mites.castShadow = true; scene.add(mites);
  const miteList: { p: THREE.Vector3; d: THREE.Vector3; hp: number; ph: number; sp: number }[] = [];
  for (let i = 0; i < 48; i++) { const p = i < 20 ? new THREE.Vector3(6 + Math.random() * 30, 0, -12 + Math.random() * 18) : enemySpawn(); miteList.push({ p, d: front(), hp: 2, ph: Math.random() * 6, sp: 5 + Math.random() * 2.5 }); }
  for (let i = 0; i < 3; i++) { const c = M.buildWraith(); const e = spawn('wraith', 'enemy', c.root, 30 + i * 12, -20 + i * 8, 0, 8, 9, 0, { c }); e.t = i * 2.1; }

  // ---- 카메라 ----
  const cam = { target: new THREE.Vector3(-6, 0, 10), dist: 150, pol: 0.82, az: 0.1, goal: null as null | { target: THREE.Vector3; dist: number; pol: number; az: number }, orbit: 0 };
  const placeCam = () => {
    const ty = heightAt(cam.target.x, cam.target.z) * 0.5;
    camera.position.set(cam.target.x + Math.sin(cam.az) * Math.sin(cam.pol) * cam.dist, ty + Math.cos(cam.pol) * cam.dist, cam.target.z + Math.cos(cam.az) * Math.sin(cam.pol) * cam.dist);
    camera.lookAt(cam.target.x, ty, cam.target.z);
  };

  // ---- 후처리 ----
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: quality === 'low' ? 0 : 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.55, 0.92); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); composer.addPass(grade);
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    fx.viewH.value = h * renderer.getPixelRatio();
  };
  addEventListener('resize', resize); resize();

  // ---- 조작: 끌기(이동) · 두 손가락(확대) · 휠 ----
  const ptrs = new Map<number, { x: number; y: number }>();
  let pinch0 = 0, dist0 = 0, moved = 0;
  let artilleryArmed = false;
  const el = renderer.domElement; el.style.touchAction = 'none';
  const ray = new THREE.Raycaster();
  el.addEventListener('pointerdown', (e) => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); dist0 = cam.dist; } });
  el.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (ptrs.size === 1 && mode === 'battle') {
      const k = cam.dist / host.clientHeight * 0.95;
      cam.target.x -= (dx * Math.cos(cam.az) + dy * Math.sin(cam.az)) * k;
      cam.target.z -= (-dx * Math.sin(cam.az) + dy * Math.cos(cam.az)) * k / Math.cos(cam.pol) * 0.75;
      cam.target.x = THREE.MathUtils.clamp(cam.target.x, -130, 130); cam.target.z = THREE.MathUtils.clamp(cam.target.z, -85, 85);
    } else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()]; cam.dist = THREE.MathUtils.clamp(dist0 * pinch0 / Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), 40, 210);
    }
  });
  const end = (e: PointerEvent) => {
    if (ptrs.size === 1 && moved < 8 && artilleryArmed) {
      const r = el.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      const hit = ray.intersectObject(terrain)[0];
      if (hit) { barrage(hit.point); artilleryArmed = false; api.onArtilleryDone?.(); }
    }
    ptrs.delete(e.pointerId);
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('wheel', (e) => { e.preventDefault(); cam.dist = THREE.MathUtils.clamp(cam.dist * (1 + e.deltaY * 0.001), 40, 210); }, { passive: false });

  // ---- 포격 지원 ----
  const marker = new THREE.Mesh(new THREE.RingGeometry(9, 9.6, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 }));
  scene.add(marker);
  const pending: { t: number; fn: () => void }[] = [];
  let clock = 0;
  const later = (dt: number, fn: () => void) => pending.push({ t: clock + dt, fn });
  function barrage(p: THREE.Vector3) {
    marker.position.copy(p).setY(p.y + 0.2); (marker.material as THREE.MeshBasicMaterial).opacity = 0.9;
    for (const a of ents.filter((e) => e.kind === 'arty')) { a.cd = 0.01; }
    for (let i = 0; i < 9; i++) later(1.8 + i * 0.28 + Math.random() * 0.2, () => {
      const q = p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 16, 0, (Math.random() - 0.5) * 16)); q.y = heightAt(q.x, q.z);
      fx.explosion(q, 1.3); hurtArea(q, 7, 6);
    });
    later(5, () => { (marker.material as THREE.MeshBasicMaterial).opacity = 0; });
  }
  function hurtArea(p: THREE.Vector3, r: number, dmg: number) {
    for (const e of ents) if (e.side === 'enemy' && !e.dead && e.pos.distanceTo(p) < r) hit(e, dmg);
    for (const m of miteList) if (m.hp > 0 && m.p.distanceTo(p) < r) killMite(m);
  }
  function killMite(m: typeof miteList[0]) {
    m.hp = 0;
    for (let i = 0; i < 5; i++) fx.smoke.add({ x: m.p.x, y: m.p.y + 0.5, z: m.p.z, vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 2, vz: (Math.random() - 0.5) * 4, drag: 2, life: 1.2, s0: 0.8, s1: 2.4, r: 0.3, g: 0.18, b: 0.14, a: 0.7 });
    later(2 + Math.random() * 3, () => { m.p.copy(enemySpawn()); m.d.copy(front()); m.hp = 2; });
  }
  function hit(e: Ent, dmg: number) {
    e.hp -= dmg;
    if (e.hp <= 0 && !e.dead) {
      e.dead = true; fx.explosion(e.pos.clone(), 1.1);
      e.obj.visible = false; if (e.ring) e.ring.visible = false;
      later(6, () => { const p = enemySpawn(); e.pos.copy(p); e.hp = e.maxHp; e.dead = false; e.obj.visible = true; if (e.ring) e.ring.visible = true; e.dest = front(); });
    }
  }
  const nearestEnemy = (p: THREE.Vector3, range: number) => {
    let best: { p: THREE.Vector3; e?: Ent; m?: typeof miteList[0] } | null = null; let bd = range;
    for (const e of ents) if (e.side === 'enemy' && !e.dead && e.kind !== 'wraith') { const d = e.pos.distanceTo(p); if (d < bd) { bd = d; best = { p: e.pos, e }; } }
    for (const m of miteList) if (m.hp > 0) { const d = m.p.distanceTo(p) + 8; if (d < bd) { bd = d; best = { p: m.p, m }; } }
    return best;
  };

  // ---- 화면 모드별 카메라 ----
  let mode: 'battle' | 'home' | 'briefing' = 'battle';
  const views = {
    battle: () => ({ target: new THREE.Vector3(-6, 0, 10), dist: 150, pol: 0.82, az: 0.1 }),
    home: () => ({ target: new THREE.Vector3(PLAYER_BASE.x - Math.cos(0.75) * 34, 0, PLAYER_BASE.y + Math.sin(0.75) * 34), dist: 80, pol: 1.1, az: 0.75 }),
    briefing: () => ({ target: new THREE.Vector3(46, 0, -2), dist: 440, pol: 0.1, az: 0 }),
  };

  // ---- 매 장면 ----
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), s1 = new THREE.Vector3(1, 1, 1);
  let last = performance.now(), fpsAcc = 0, fpsN = 0, fps = 60;
  const step = (dt: number) => {
    clock += dt;
    for (let i = pending.length - 1; i >= 0; i--) if (pending[i].t <= clock) { const p = pending[i]; pending.splice(i, 1); p.fn(); }
    for (const e of ents) {
      if (e.dead) continue;
      e.t += dt; e.cd -= dt;
      if (e.kind === 'wraith') {
        const a = e.t * 0.35; const cx = 22, cz = -12;
        e.pos.set(cx + Math.cos(a) * 26, 0, cz + Math.sin(a) * 18);
        e.obj.position.set(e.pos.x, heightAt(e.pos.x, e.pos.z) + 14 + Math.sin(e.t * 1.3) * 1.5, e.pos.z);
        e.obj.rotation.set(0, -a - Math.PI / 2 + Math.PI, Math.sin(e.t) * 0.25);
        e.c!.legs.forEach((w, i) => (w.rotation.x = Math.sin(e.t * 5) * 0.35 * (i ? 1 : -1)));
        continue;
      }
      // 이동
      if (e.dest && e.speed > 0) {
        tmp.subVectors(e.dest, e.pos).setY(0); const d = tmp.length();
        if (d > 1.2) {
          const want = Math.atan2(-tmp.z, tmp.x); let dh = want - e.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
          e.heading += THREE.MathUtils.clamp(dh, -dt * 0.8, dt * 0.8);
          const sp = e.speed * Math.max(0.2, Math.cos(dh));
          e.pos.x += Math.cos(e.heading) * sp * dt; e.pos.z -= Math.sin(e.heading) * sp * dt;
          e.v?.wheels.forEach((w) => (w.rotation.z -= sp * dt / 0.5));
          e.v?.legs?.forEach(([th, kn], i) => { const ph = e.t * 2.6 + i * Math.PI; th.rotation.z = Math.sin(ph) * 0.38; kn.rotation.z = Math.max(0, -Math.cos(ph)) * 0.5; });
          if (e.v?.legs) (e.v.turret!.parent as THREE.Object3D).position.y = 4.0 + Math.abs(Math.sin(e.t * 2.6)) * 0.18;
          if (e.side === 'ally') fx.dust(e.obj.position, dt, 5);
          if (e.c) { e.c.legs.forEach((l, i) => (l.rotation.z = Math.sin(e.t * 6 + i * 1.7) * 0.35)); e.c.body.position.y = 1.6 + Math.abs(Math.sin(e.t * 6)) * 0.12; fx.dust(e.obj.position, dt, 6); }
        } else if (e.side === 'ally') {
          // 전선에서 조금씩 위치 바꾸기
          if (Math.random() < dt * 0.06) e.dest!.add(new THREE.Vector3((Math.random() - 0.5) * 8, 0, (Math.random() - 0.5) * 8));
        } else { e.dest = front(); }
      }
      pose(e);
      // 사격
      const v = e.v;
      if (v?.turret && e.side === 'ally') {
        const range = e.kind === 'arty' ? 999 : e.kind === 'tank' || e.kind === 'walker' ? 75 : 55;
        const tgt = e.kind === 'arty' ? null : nearestEnemy(e.pos, range);
        if (tgt) {
          tmp.subVectors(tgt.p, e.pos);
          const want = Math.atan2(-tmp.z, tmp.x) - e.heading; let cur = v.turret.rotation.y; let dh = want - cur; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
          cur += THREE.MathUtils.clamp(dh, -dt * 1.2, dt * 1.2); v.turret.rotation.y = cur;
          if (Math.abs(dh) < 0.05 && e.cd <= 0) {
            const tip = v.barrelTip!.getWorldPosition(tmp2); const aim = tgt.p.clone().setY(tgt.p.y + 1);
            const w = v.weapon;
            const dir = aim.clone().sub(tip).normalize();
            if (w === 'rail') {
              // 레일건: 순간 광선 + 잔광, 맞은 자리에 푸른 불꽃
              e.recoil = 1; e.cd = 3.5 + Math.random() * 2.5;
              fx.muzzle(tip, dir, true, 0x9fe8ff); fx.beam(tip, aim, 0xbfefff, 0.5);
              const target = tgt; later(0.03, () => { fx.spark(aim, 0x9fe8ff); fx.explosion(aim.clone().setY(aim.y - 0.8), 0.5); if (target.e) hit(target.e, 4); if (target.m) killMite(target.m); });
            } else if (w === 'cannon') {
              // 보행기갑: 주황 포탄 두 발
              e.recoil = 1; e.cd = 2.4 + Math.random();
              fx.muzzle(tip, dir, true);
              for (const k of [0, 0.18]) later(k, () => { fx.tracer(tip, aim, 140, 0xffa050, 2.6); });
              const target = tgt; later(tip.distanceTo(aim) / 140 + 0.1, () => { fx.explosion(aim.clone().setY(aim.y - 0.8), 0.45); if (target.e) hit(target.e, 3); if (target.m) killMite(target.m); });
            } else {
              const plasma = w === 'plasma';
              fx.muzzle(tip, dir, false, plasma ? 0x7fd6e8 : 0x9fd8ff);
              e.cd = plasma ? 0.35 : 0.14; if (Math.random() < 0.08) e.cd = 1.6;
              const jit = new THREE.Vector3((Math.random() - 0.5) * 2, Math.random(), (Math.random() - 0.5) * 2);
              const tp = aim.clone().add(jit); fx.tracer(tip, tp, plasma ? 120 : 220, plasma ? 0x7fd6e8 : 0x9fd8ff, plasma ? 2.4 : 3.5);
              const target = tgt; later(tip.distanceTo(tp) / 220, () => {
                fx.smoke.add({ x: tp.x, y: tp.y - 0.5, z: tp.z, vy: 1, life: 0.6, s0: 0.6, s1: 1.6, r: 0.5, g: 0.45, b: 0.38, a: 0.5 });
                if (Math.random() < 0.18) { if (target.m && target.m.hp > 0) killMite(target.m); else if (target.e) hit(target.e, 1); }
              });
            }
          }
        }
        if (e.recoil > 0) { e.recoil = Math.max(0, e.recoil - dt * 3); v.gun!.position.x = -e.recoil * e.recoil * 0.7; }
      }
      if (e.kind === 'arty' && e.cd <= 0) {
        e.cd = 7 + Math.random() * 3;
        const tip = v!.barrelTip!.getWorldPosition(tmp2).clone(); const dir = new THREE.Vector3(Math.cos(e.heading), 0.6, -Math.sin(e.heading)).normalize();
        fx.muzzle(tip, dir, true, 0x9fe8ff); fx.muzzle(tip, dir, true, 0x9fe8ff); fx.beam(tip, tip.clone().addScaledVector(dir, 40), 0xbfefff, 0.35);
        const land = enemySpawn().lerp(new THREE.Vector3(20, 0, -10), 0.5 + Math.random() * 0.3); land.y = heightAt(land.x, land.z);
        later(3.2, () => { fx.explosion(land, 1.4); hurtArea(land, 7, 6); });
      }
      if (e.kind === 'crusher' && e.dest && e.pos.distanceTo(e.dest) < 3) {
        e.cd <= 0 && (e.cd = 1.5, fx.smoke.add({ x: e.pos.x + 3, y: e.pos.y + 0.5, z: e.pos.z, vy: 2, life: 1.4, s0: 2, s1: 5, r: 0.5, g: 0.43, b: 0.33, a: 0.5 }));
      }
    }
    // 보병
    squad.forEach((sd, i) => {
      sd.phase += dt * 4; sd.cd -= dt;
      const ox = sd.p.x + sd.off.x, oz = sd.p.z + sd.off.y;
      const walk = Math.sin(sd.phase) * 0.12;
      const tgt = nearestEnemy(tmp.set(ox, 0, oz), 48);
      let yaw = toHive;
      if (tgt) {
        yaw = Math.atan2(-(tgt.p.z - oz), tgt.p.x - ox);
        if (sd.cd <= 0) {
          sd.cd = 0.4 + Math.random() * 1.4;
          const muzzle = new THREE.Vector3(ox + Math.cos(yaw) * 0.8, heightAt(ox, oz) + 1.25, oz - Math.sin(yaw) * 0.8);
          const tp = tgt.p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 0.5 + Math.random(), (Math.random() - 0.5) * 3));
          fx.tracer(muzzle, tp, 200, 0x9fd8ff, 2.2); fx.muzzle(muzzle, tp.clone().sub(muzzle).normalize(), false, 0x9fd8ff);
          if (Math.random() < 0.05 && tgt.m) later(0.25, () => tgt.m!.hp > 0 && killMite(tgt.m!));
        }
      }
      mtx.compose(tmp.set(ox, heightAt(ox, oz) + Math.abs(walk) * 0.3, oz), q.setFromAxisAngle(up, yaw), s1);
      soldiers.setMatrixAt(i, mtx); visors.setMatrixAt(i, mtx);
    });
    soldiers.instanceMatrix.needsUpdate = true; visors.instanceMatrix.needsUpdate = true;
    // 진드기 떼
    miteList.forEach((m, i) => {
      if (m.hp <= 0) { mtx.makeScale(0, 0, 0); mites.setMatrixAt(i, mtx); return; }
      m.ph += dt * 14;
      tmp.subVectors(m.d, m.p).setY(0);
      if (tmp.length() < 2) { m.d.copy(front()); }
      tmp.normalize();
      m.p.addScaledVector(tmp, m.sp * dt); m.p.y = heightAt(m.p.x, m.p.z) + Math.abs(Math.sin(m.ph)) * 0.15;
      if (m.p.x < 2 && Math.random() < dt * 0.25) killMite(m); // 전선에 닿으면 쓰러짐(연출)
      mtx.compose(m.p, q.setFromAxisAngle(up, Math.atan2(-tmp.z, tmp.x)), tmp2.set(1.15, 1.15, 1.15));
      mites.setMatrixAt(i, mtx);
    });
    mites.instanceMatrix.needsUpdate = true;
    // 잔해의 불길, 둥지 맥박
    fx.fire(wreck.position.clone().setY(wreck.position.y + 1.6), dt, 1);
    fx.fire(new THREE.Vector3(6, heightAt(6, -2) + 0.3, -2), dt, 0.45);
    hiveLight.intensity = 200 + Math.sin(clock * 2.1) * 60;
    baseKit.shield.uniforms.t.value = clock;
    baseKit.beacon.visible = clock % 1.6 < 0.25;
    // 수송선: 착륙장 위로 천천히 내려앉았다 다시 뜬다
    const dc = (clock % 24) / 24; const dh = dc < 0.4 ? 12 - dc / 0.4 * 11 : dc < 0.6 ? 1 : 1 + (dc - 0.6) / 0.4 * 11;
    baseKit.dropship.position.y = dh + 0.9 + Math.sin(clock * 1.7) * 0.15; baseKit.dropship.rotation.z = Math.sin(clock * 0.9) * 0.02;
    if (dh < 6) { const wp = baseKit.dropship.getWorldPosition(tmp); fx.dust(tmp2.set(wp.x, heightAt(wp.x, wp.z), wp.z), dt, 14 * (1 - dh / 6)); }
    fx.update(dt);
  };

  const loop = () => {
    const now = performance.now(); const dt = Math.min(0.05, (now - last) / 1000); last = now;
    fpsAcc += dt; fpsN++; if (fpsAcc > 1) { fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }
    step(dt);
    if (cam.goal) {
      const g = cam.goal; const k = 1 - Math.exp(-dt * 2.2);
      cam.target.lerp(g.target, k); cam.dist += (g.dist - cam.dist) * k; cam.pol += (g.pol - cam.pol) * k; cam.az += (g.az - cam.az) * k;
      if (cam.target.distanceTo(g.target) < 0.3 && Math.abs(g.dist - cam.dist) < 0.5 && Math.abs(g.az - cam.az) < 0.01) cam.goal = null;
    }
    if (mode === 'home' && !cam.goal) { cam.orbit += dt * 0.05; cam.az = 0.75 + Math.sin(cam.orbit) * 0.1; }
    placeCam();
    grade.uniforms.time.value = (now % 10000) / 1000;
    composer.render();
    requestAnimationFrame(loop);
  };
  placeCam();
  // 첫 장면 전에 셰이더를 미리 만든다(처음 몇 초 끊김 방지)
  renderer.compile(scene, camera);
  onProgress(1, '');
  requestAnimationFrame(loop);

  const api: SceneApi = {
    setMode(m) { mode = m; cam.goal = views[m](); grade.uniforms.amount.value = m === 'briefing' ? 0.3 : 1; (scene.fog as THREE.FogExp2).density = m === 'briefing' ? 0.0007 : 0.0024; fx.setFog(scene.fog as THREE.FogExp2); },
    armArtillery(on) { artilleryArmed = on; },
    stats: () => ({ allies: ents.filter((e) => e.side === 'ally').length + squad.length, enemies: ents.filter((e) => e.side === 'enemy' && !e.dead).length + miteList.filter((m) => m.hp > 0).length, fps }),
    pips: () => [
      ...ents.filter((e) => !e.dead && e.kind !== 'turret').map((e) => ({ x: e.pos.x, z: e.pos.z, ally: e.side === 'ally' })),
      ...squad.filter((_, i) => i % 6 === 0).map((s) => ({ x: s.p.x, z: s.p.z, ally: true })),
      ...miteList.filter((m, i) => m.hp > 0 && i % 4 === 0).map((m) => ({ x: m.p.x, z: m.p.z, ally: false })),
    ],
    view: () => { const h = 2 * cam.dist * Math.tan((camera.fov * Math.PI) / 360); return { x: cam.target.x, z: cam.target.z, w: h * camera.aspect, h: h / Math.cos(cam.pol) * 0.8 }; },
    project(p) { const v = p.clone().project(camera); if (v.z > 1) return null; return { x: (v.x + 1) / 2 * host.clientWidth, y: (1 - v.y) / 2 * host.clientHeight }; },
  };
  return api;
}
