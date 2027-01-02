/**
 * 3D 전장 (2.3.0): 실제 전투 상태를 Three.js 로 그린다.
 *  - 지형: 미션 지도에서 만든 높이 격자 + 바닥 표시 덧칠층(선택 고리·조준 원·장판은 2D 그리기 코드를 그대로 쓴다)
 *  - 유닛: 병종별 모델을 '같은 모양 한 번에 그리기(InstancedMesh)'로
 *  - 효과: 상태 변화를 보고 만든다 (사라진 유닛 → 폭발, 포구 섬광 → 연기, 사라진 포탄 → 명중 불꽃)
 *  - 카메라: 2D 카메라(중심·배율)를 그대로 따라간다. 기울기는 고정, 회전 없음.
 */
import { lookOf } from '../data/skillLooks';
import { DropPods, PODS, podLook, type PodLook } from './dropPods';
import * as THREE from 'three';
import { snapSun } from './sunGrid';
import { UNIT_LIFT } from './unitLift';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FramePipe } from './framePipe';
import { LampPool } from './lampPool';
import { Pacer, type Pace } from './pacer';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { solidOf } from '../engine/fieldWorks';
import { FieldWorks3D, hasWorks } from './field/works';
import { rockSkin } from './field/rocks';
import { ScarMap, stampOf } from './scars';
import { PlantCold } from './field/plantWeather';
import { SkillScars } from './skillScars';
import { buildTerrainMesh, Heightfield, loadTerrainTextures, S, type DecalUniforms } from './terrain3d';
import { thumpOf } from './heavyHit';
import { UnitLayer, diveOffset, unitLook } from './units3d';
import { HeroAuraLayer } from './heroAura';
import { makeThumbs } from './thumbs';
import { drapeFlat, setDrapeGround } from './drape';
import { DiveVfx, FireVfx, ShipVfx, SkillVfx, WaterVfx } from './skillVfx';
import { MechVfx, PileVfx } from './mechVfx';
import { EGG_HATCH } from '../engine/archeDoc';
import { GenesisVfx } from './genesisVfx';
import { Sinkholes } from './sinkholes';
import { makeUltVfx } from './ultfx';
import type { UltVfx } from './ultfx/types';
const NO_VFX = typeof location !== 'undefined' && new URLSearchParams(location.search).has('novfx');
import { masteredMechanic } from '../data/mastery';
import { scaleMechanic } from '../engine/areaScale';
import { commanderById } from '../data/roster';
import { defenseListOf } from '../engine/defenses';
import { LOOKS, currentLook, type LookDef } from './looks';
import * as F from './frontierModels';
import * as P from './props3d';
import { FieldDress, type DressAmount } from './field/dress';
import { spawnFoe } from '../data/foeKind';
import { arrivalOf, breachMood } from './arrive';
import { buildBreach, type BreachKit } from './field/breach';
import { buildCart, buildMessGate, type CartKit } from './field/cart';
import { evacShipSpot } from '../engine/evacShip';
import { buildEvacShip, type EvacShipKit } from './field/evacShip';
import { cartPos, pushEnds } from '../engine/push';
import type { BattleCtx } from '../engine/combat';
import { buildPost, postFacing } from './field/posts';
import { buildExtractor, buildRadar, buildFlag, buildRelay, buildTurretControl, type TowerKit, buildBridgeControl, buildMirror, buildRecord, buildHandhold, buildHearth } from './field/towers';
import { buildAlloyNode, buildEtherNode, type NodeKit } from './field/nodes';
import { bake } from './bake';
import { BIOMES, type BiomeDef } from './biomes';
import { loadMechs } from './mechKit';
import { loadHumans } from './humanKit';
import { loadShips } from './shipKit';
import { loadTurrets } from './turretKit';
import { FX } from '../mockup/fx';
import { ShockRing } from './shockRing';
import { CELL } from './puffs';
import { FlameJets, holdOf } from './flameJet';
import { ShotMarks, drawsMark, shotLook, type ShotLook } from './shotLooks';
import { FLIGHT, type Flight } from '../data/flight';
import { Flights } from './flights';
import { Falls } from './falls';
import { fallOf, type FallLook } from '../data/fall';
import { isClose } from '../data/combatSound';
import { landDelay } from '../data/attackMotion';
import * as M from '../mockup/models';
import { spawnUnit } from '../engine/spawn';
import { prewarmList } from './prewarmList';
import { buildTarget, type TargetKit } from './field/targets';
import { buildOriginBase } from './field/bases';
import { ShadowKinds } from './shadowKinds';
import { motionUrlOff } from './motion';
import { letGoFused } from './fuse';
import { leanSetup, upload } from './lean';
import { DecalBake } from './decalBake';
import { frameLock } from './frameLock';
import { groundRingStyle, renderGroundLayer, renderScreenOverlay } from '../engine/renderer';
import { commanders, unitById } from '../data/roster';
import { DroneFlock } from './droneFlock';
import type { BattleState, Camera, MapPointDef, MissionDef, WaveDef, Origin, RenderOverlay, RenderTheme, UnitDef, UnitState, Vec2, Viewport } from '../engine/types';

leanSetup(); // 재질이 하나라도 만들어지기 전에. 예전에는 생성자 안에서 불러, 첫 판에서만 궁극기 연출의 재질이 두 번씩 그려지고 셰이더도 두 벌씩 만들어졌다
/** 땅이 무너지는 작전인가: 정해진 붕괴가 있거나, 땅속으로 잠기는 적이 나온다 */
const phase3Bits = (m: MissionDef): boolean => !!m.collapses?.length || !!m.tunnels?.length || (m.chapter ?? 0) >= 13 || m.id === 'endlessFront';
/** 이 묶음에 지금 그릴 것이 하나라도 있나 */
const drawn = (o: THREE.Object3D): boolean => {
  if (!o.visible) return false;
  const m = o as THREE.InstancedMesh;
  return (!!m.material && (!m.isInstancedMesh || m.count > 0) && m.geometry?.drawRange.count !== 0) || o.children.some(drawn);
};

const BASE = import.meta.env.BASE_URL + 'assets3d/';
/** 카메라 기울기(수직에서 잰 각, rad) — 시안과 같다 */
const VFOV = 30;

export type Quality3D = 'high' | 'normal' | 'low';

/** 5.89 번질 빛의 밝기 상한: 폭발이 겹칠 때 화면이 하얗게 덮이지 않게 한다 */
const GLOW_CAP = 1.7;
/**
 * 품질 단계별 설정 (2.6.0 성능 작업)
 *  4.32: 보통도 레티나에서 해상도 1.5배 + 테두리 매끄럽게(전에는 1배라 병력이 도트처럼 깨져 보였다). 느려지면 자동 해상도가 낮춘다
 *  pr: 화면 해상도 상한(기기 배율과 비교해 작은 쪽) · msaa: 테두리 매끄럽게 · bloom: 빛 번짐 해상도 배율(0 = 끔)
 *  shadow: 그림자 지도 크기(0 = 끔) · every: 그림자·바닥 표시를 몇 장면마다 다시 그릴지 · decal: 바닥 표시 캔버스 크기
 */
const QUALITY: Record<Quality3D, { pr: number; msaa: number; bloom: number; shadow: number; every: number; decal: [number, number]; smallLights: boolean; lamps: number; grade: boolean; shade: number }> = {
  high: { pr: 2, msaa: 2, bloom: 0.5, shadow: 2048, every: 2, decal: [1280, 960], smallLights: true, lamps: 4, grade: true, shade: 10 }, // shade: 맞닿은 곳 그늘을 잴 때 둘레를 살피는 횟수
  normal: { pr: 1.5, msaa: 2, bloom: 0.5, shadow: 1024, every: 2, decal: [1024, 768], smallLights: false, lamps: 2, grade: true, shade: 6 },
  low: { pr: 0.8, msaa: 0, bloom: 0, shadow: 0, every: 2, decal: [768, 576], smallLights: false, lamps: 1, grade: false, shade: 0 },
};

const colorCache = new Map<string, THREE.Color>();
/** 5.147 수레 모형의 크기 (모형 길이 2.6 → 전장에서 120쯤. 병력 무리에 묻히지 않게 넉넉히) */
/** 철수 수송선 크기 (길이 약 10 × 이 값) */
const SHIP_SCALE = 1.7;
const CART_SCALE = 4.6;

function col(c: string): THREE.Color {
  let v = colorCache.get(c);
  if (!v) { v = new THREE.Color(); try { v.setStyle(c); } catch { v.set(0xffffff); } colorCache.set(c, v); }
  return v;
}

const MAX_SEG = 1200;
interface ShotPath { x: number; y: number; z: number; end: number; air: boolean }

/** 삽화 방향: 깊이 차이로 먹선을 긋고 밝기를 몇 단계로 묶는다 */
const InkShader = {
  uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, texel: { value: new THREE.Vector2(1, 1) }, near: { value: 1 }, far: { value: 100 }, strength: { value: 1 }, levels: { value: 6 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform sampler2D tDepth; uniform vec2 texel; uniform float near; uniform float far; uniform float strength; uniform float levels; varying vec2 vUv;
    float lin(vec2 uv){ float d = texture2D(tDepth, uv).x; return near * far / (far - d * (far - near)); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      float z = lin(vUv);
      float zl = lin(vUv - vec2(texel.x, 0.0)), zr = lin(vUv + vec2(texel.x, 0.0));
      float zu = lin(vUv - vec2(0.0, texel.y)), zd = lin(vUv + vec2(0.0, texel.y));
      float e = (abs(zl + zr - 2.0 * z) + abs(zu + zd - 2.0 * z)) / z;
      float edge = smoothstep(0.003, 0.016, e);
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      if (levels > 0.0) { float lq = (floor(l * levels) + 0.5) / levels; c.rgb *= mix(1.0, lq / max(l, 1e-3), 0.65); }
      c.rgb *= 1.0 - edge * 0.85 * strength;
      gl_FragColor = c;
    }`,
};

/** 목표 지점 빛기둥: 위로 갈수록 옅어지는 원통 (더해지는 빛) */
const BeaconShader = {
  uniforms: { color: { value: new THREE.Color(1, 1, 1) }, k: { value: 1 } },
  vertexShader: 'varying vec2 vUv; varying float vF; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vec3 n = normalize(normalMatrix * normal); vF = abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'uniform vec3 color; uniform float k; varying vec2 vUv; varying float vF; void main(){ float a = pow(1.0 - vUv.y, 2.2) * (0.35 + 0.65 * (1.0 - vF)) * k; gl_FragColor = vec4(color * a, a); }',
};

/** 5.42 화질별 전장 꾸미기 양 (낮음: 풀·알갱이 없음) */
const DRESS_AMOUNT: Record<Quality3D, DressAmount> = { high: { grass: 1, rock: 1, motes: 1 }, normal: { grass: 0.55, rock: 1, motes: 0.6 }, low: { grass: 0, rock: 0.3, motes: 0 } };

/** 5.76 이 기기에서 지난 전투가 끝날 때의 해상도 배율 (다음 전투는 여기서 시작한다) */
const lastScale = new Map<Quality3D, number>();

const DAY_GOLD = new THREE.Color();
/** 낙하 껍데기의 꼬리빛 */
const POD_TAIL = Object.fromEntries(Object.entries(PODS).map(([k, v]) => [k, new THREE.Color(v.tail)])) as Record<PodLook, THREE.Color>;

/** 5.133 별 조각: 스무 면마다 뾰족한 가시가 솟은 별 */
function starShard(): THREE.BufferGeometry {
  const src = new THREE.IcosahedronGeometry(0.62, 0).getAttribute('position'), out: number[] = [];
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], tip = new THREE.Vector3();
  for (let i = 0; i < src.count; i += 3) {
    v.forEach((p, k) => p.fromBufferAttribute(src, i + k));
    tip.copy(v[0]).add(v[1]).add(v[2]).normalize().multiplyScalar((i / 3) % 3 === 0 ? 1.75 : 1.15);
    for (let k = 0; k < 3; k++) out.push(...v[k].toArray(), ...v[(k + 1) % 3].toArray(), ...tip.toArray());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  g.computeVertexNormals();
  return g;
}

/** 5.140 본기지에서 불이 나는 자리 (기지 반지름 1 기준, 다치는 차례대로) */
const HOME_SPOTS: Array<[number, number]> = [[0.6, -0.42], [-0.62, 0.42], [0.68, 0.5], [-0.33, -0.27], [0.1, 0.45]];

export class Battle3D {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(VFOV, 1, 2, 1600);
  private pipe: FramePipe;
  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private sunK = 1;
  /** 5.46 켠 거울탑 비율 (부드럽게 따라간다) */
  private day = 0;
  /** 아레나의 거울탑이 비추는 만큼 0~1 (아레나가 적는다) */ shineTo = 0; private shine = 0;
  private hf: Heightfield;
  private fx: FX;
  /** 5.24 볼코바 드론 (3D) */
  private drones = new DroneFlock();
  private units: UnitLayer;
  private heroAura: HeroAuraLayer;
  private fog: THREE.FogExp2;
  // 바닥 표시층
  private decalCv = document.createElement('canvas');
  private decalG: CanvasRenderingContext2D;
  private decalTex: THREE.CanvasTexture;
  private decalU: DecalUniforms;
  private scars: ScarMap | null = null;
  /** 5.96 어는 풀 (외전 아레나는 쓰지 않는다) */
  private plantCold: PlantCold | null = null;
  private skillScars: SkillScars | null = null;
  private decalRect = { x: 0, y: 0, w: 1, h: 1 };
  // 포탄 선
  // 사격 줄기: 선분 하나 = 카메라를 향한 납작한 띠(사각형 하나)
  private segPos = new Float32Array(MAX_SEG * 12);
  private segCol = new Float32Array(MAX_SEG * 12);
  private segGeo = new THREE.BufferGeometry();
  // 상태 변화 추적
  private alive = new Map<number, { x: number; y: number; r: number; bio: boolean; air: boolean; /** 보병: 쓰러져도 불타는 잔해가 남지 않는다 */ foot?: boolean; /** 5.154 몸의 재질대로 쓰러진다 (아레나는 옛 모습 그대로) */ fall?: FallLook; tint?: string; dark?: boolean }>();
  private aliveNext = new Map<number, { x: number; y: number; r: number; bio: boolean; air: boolean; /** 보병: 쓰러져도 불타는 잔해가 남지 않는다 */ foot?: boolean; /** 5.154 몸의 재질대로 쓰러진다 (아레나는 옛 모습 그대로) */ fall?: FallLook; tint?: string; dark?: boolean }>();
  private muzzlePrev = new Map<number, number>();
  private jets: FlameJets; private jetT = -1;
  /** 5.150 탄이 아닌 공격의 자국과, 병력마다 무엇으로 때리는지 */
  private marks: ShotMarks; private looks = new Map<number, { look: ShotLook; style: string; flight?: Flight }>(); private flights: Flights; private falls: Falls;
  /** 5.150 병력마다 마지막으로 쏜 포구 자리, 날고 있는 탄마다 떠난 자리와 닿을 높이 (전에는 모두 땅에서 1.6 높이로 나갔다) */
  private guns = new Map<number, { at: THREE.Vector3; t: number }>();
  private paths = new Map<number, ShotPath>(); private pathsOld = new Map<number, ShotPath>();
  private shots = new Map<number, { x: number; y: number; splash: number; style: string; color: string; end: number; flight?: Flight }>();
  private shotsNext = new Map<number, { x: number; y: number; splash: number; style: string; color: string; end: number; flight?: Flight }>();
  private seenParticles = new WeakSet<object>();
  private hiveLights: THREE.PointLight[] = [];
  private lamps: LampPool;
  /** 5.139 본기지에서 움직이는 조각 */
  private homes: Array<{ id: string; body: THREE.Group; live?: THREE.Group; pose?: (t: number) => void; r: number; at: THREE.Vector3; boomed: number; /** 무너진 정도 0~1. 없으면 아직 서 있다 */ fall?: number }> = [];
  /** (3.28) 적 핵심(둥지·전초 기지): 부서지면 무너진 잔해로 바꾼다. 그래서 고정 장식 합치기에서 뺀다 */
  private cores: Array<{ id: string; root: THREE.Object3D; light: THREE.PointLight; dead: boolean; kit?: TargetKit; /** 무너진 정도 0~1 과 처음 자리 */ fall?: number; y0?: number; s0?: number; ry?: number; r: number }> = [];
  /** 화면 방향 (그래픽 개편 시안) */
  readonly L: LookDef;
  /** 5.42 새 전장 꾸미기 (지형 정보에 dress 가 있을 때만) */
  private dress: FieldDress | null = null;
  /** 5.147 수레 밀기의 수레: at 은 그려진 자리(부드럽게 따라간다), roll 은 굴러간 거리 */
  private lander: { kit: EvacShipKit; index: number; x: number; z: number; ground: number; air: number; door: number } | null = null;
  private cart: { kit: CartKit; x: number; z: number; roll: number; yaw: number } | null = null;
  /** 수레 자리를 셈하는 데 쓰는 작전 정보 (엔진의 셈을 그대로 쓴다) */
  private ctxLike = null as unknown as BattleCtx;
  private breaches: Array<{ kit: BreachKit; x: number; y: number; r: number; k: number; waves: WaveDef[]; dim: number }> = [];
  private nodes: Array<{ id: string; kit: NodeKit; up: number; light: THREE.PointLight | null }> = [];
  private towers: Array<{ id: string; glow: THREE.MeshStandardMaterial; spin: THREE.Object3D | null; kit?: TowerKit; up: number; run: number; clock: number; light: THREE.PointLight | null }> = [];
  private beacons: Array<{ id: string; kind: string; mat: THREE.ShaderMaterial; base: THREE.Color }> = [];
  private Q: (typeof QUALITY)[Quality3D];
  private frame = 0;
  /** 자동 해상도 배율 (느려지면 0.6 까지 낮춘다) */
  private pacer = new Pacer(1);
  private lastFrameAt = -1;
  // 강하 포드 (발키리 신호기·스킬 증원)
  private pods = new DropPods();
  private crateMesh: THREE.InstancedMesh | null = null;
  /** 5.24 로코 선로: 쪽마다 지금 깔린 선로 그림 (선로 번호가 바뀌면 다시 깐다) */
  private trackGfx: Partial<Record<'player' | 'allyAI', { id: number; group: THREE.Group }>> = {};
  private podsSeen = new Map<object, { look: PodLook; sc: number }>();
  private podsNow = new Map<object, { look: PodLook; sc: number }>();
  // 방벽 스킬: 반투명 반구
  private domes: THREE.Mesh[] = [];
  /** 위상 관문 (3.5): 서 있는 고리 + 안쪽 물빛 막 */
  private gates: Array<{ g: THREE.Group; ring: THREE.Mesh; film: THREE.Mesh }> = [];
  // 묵직한 폭발: 땅에 퍼지는 충격파 고리, 잔해에 남는 불길
  private waves: ShockRing[] = [];
  private wrecks: Array<{ p: THREE.Vector3; left: number; k: number; /** 불 없이 연기만 */ cold?: boolean }> = [];
  /** 파편 조각: 기체가 터지면 튀어 올랐다 땅에 튕기며 떨어진다 */
  private chunks: THREE.InstancedMesh | null = null;
  private chunkSt: Array<{ x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; ry: number; s: number; life: number }> = [];
  /** 큰 폭발 때 잠깐 더하는 화면 흔들림(엔진 상태와 별개, 3D 화면만) */
  private kick = 0;
  private lastT = -1;
  private vp: Viewport = { width: 1, height: 1, dpr: 1 };
  private zoom = 1;
  private shadowHalf = 0;
  /** 병력이 딛는 높이: 골짜기는 메운 것으로 본다 (다리 위·공중) */
  private readonly ground = (x: number, z: number): number => this.hf.surfaceAt(x, z);
  private works: FieldWorks3D | null = null;
  private readonly bio: BiomeDef;
  /** 한 프레임에 든 시간(ms, 이동 평균) — 성능 점검용 */
  readonly perf = { update: 0, decal: 0, gl: 0, overlay: 0 };
  /** 그리기 프로그램(셰이더) 만들기 실패 횟수 — 기기 한도에 걸리면 그 물체가 통째로 안 보인다 */
  private shaderErrors = 0;
  /** 해를 그림자 지도의 칸에 맞춰 옮긴다. 화면이 움직일 때 나무와 건물 그림자의 가장자리가 떨리지 않는다 */
  calmSun = true;

  private constructor(readonly mission: MissionDef, readonly quality: Quality3D, hf: Heightfield) {
    this.hf = hf; setDrapeGround(hf);
    const Q = this.Q = QUALITY[quality];
    const bio = this.bio = BIOMES[mission.map.terrain.biome ?? 'dust'];
    UNIT_LIFT.value = bio.unitLift ?? 0.06;
    const L = this.L = LOOKS[currentLook()];
    unitLook.scale = L.unitScale; unitLook.allyCool = L.allyCool; unitLook.rim = L.rim; unitLook.player = L.player; unitLook.enemy = L.enemy; unitLook.frontier = L.towers;
    // 5.14 움직임 1차(공격 동작·숨쉬기·움찔): 화질 '낮음'이나 ?nomotion 이면 끈다 (자세를 덜 구워 가볍게)
    unitLook.motion = quality !== 'low' && !motionUrlOff;
    Object.assign(groundRingStyle, { fill: L.ringFill, stroke: L.ringStroke, width: L.ringWidth, player: L.player, enemy: L.enemy });
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.canvas = this.renderer.domElement;
    const prevErr = this.renderer.debug.onShaderError;
    this.renderer.debug.onShaderError = (gl, prog, vs, fs) => {
      this.shaderErrors++;
      console.error('[3D] 셰이더 실패', gl.getProgramInfoLog(prog), gl.getShaderInfoLog(fs));
      prevErr?.(gl, prog, vs, fs);
    };
    this.renderer.shadowMap.enabled = Q.shadow > 0; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false; // 몇 장면마다 한 번만 다시 그린다
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = bio.exposure * L.exposure;
    // 고유 재질을 가진 지형(얼음·밀림·화산·결정)은 화면 색감의 안개·햇빛·땅색을 덮어쓰지 않는다
    const ownLook = !!bio.tex;
    const fogColor = new THREE.Color(ownLook ? bio.fog : L.fog ?? bio.fog);
    this.fog = new THREE.FogExp2(fogColor, 0.0024);
    this.scene.fog = this.fog; this.scene.background = fogColor;

    this.sun = new THREE.DirectionalLight(ownLook ? bio.sun.color : L.sunColor ?? bio.sun.color, bio.sun.k * L.sun);
    this.lamps = new LampPool(Q.lamps); this.scene.add(this.lamps.group);
    this.sun.castShadow = Q.shadow > 0;
    const sz = Math.max(256, Q.shadow); this.sun.shadow.mapSize.set(sz, sz);
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(bio.hemi.sky, bio.hemi.ground, bio.hemi.k * L.hemi);
    this.scene.add(this.hemi); this.sunK = this.sun.intensity;

    this.decalCv.width = Q.decal[0]; this.decalCv.height = Q.decal[1];
    this.decalG = this.decalCv.getContext('2d')!;
    this.decalTex = new THREE.CanvasTexture(this.decalCv);
    this.decalTex.generateMipmaps = false; this.decalTex.minFilter = THREE.LinearFilter;
    this.decalU = { decalTex: { value: this.decalTex }, decalRect: { value: new THREE.Vector4(0, 0, 1, 1) }, decalOn: { value: 1 }, decalLinear: { value: 1 }, decalSoft: { value: ['grove', 'dusk', 'floe', 'skyway', 'plaza'].includes(mission.map.terrain.biome ?? '') ? 0 : 1 } };
    // 5.81 전투 흔적 (절전 화질은 뺀다)
    if (quality !== 'low') {
      const sc = this.scars = new ScarMap(mission.map.width * S, mission.map.height * S);
      // 외전 아레나 지형은 스킬이 쉴 새 없이 나와 바닥이 금세 더러워지므로 뺀다
      if (!['grove', 'dusk', 'floe', 'skyway', 'plaza'].includes(mission.map.terrain.biome ?? '')) {
        this.skillScars = new SkillScars(S, (s) => sc.add(s));
        this.plantCold = new PlantCold(sc.target.texture, sc.rect);
      }
      Object.assign(this.decalU, { scarTex: { value: sc.target.texture }, scarRect: { value: sc.rect }, scarStep: { value: new THREE.Vector2(1 / sc.target.width, 1 / sc.target.height) } });
    }

    this.fx = new FX(this.ground, Q.smallLights ? 4 : 2); this.scene.add(this.fx.group); this.fx.setFog(this.fog); this.jets = new FlameJets(this.fx); this.marks = new ShotMarks(this.fx, (x, z) => this.hf.at(x, z)); this.flights = new Flights(this.fx); this.scene.add(this.flights.group); this.falls = new Falls(this.fx, this.ground); this.scene.add(this.falls.group);
    this.scene.add(this.vfx.group);
    this.scene.add(this.dive.group);
    this.scene.add(this.water.group);
    this.scene.add(this.mech.group);
    this.scene.add(this.pile.group);
    this.scene.add(this.fire.group);
    this.scene.add(this.genesis.group);
    groundRingStyle.pits = quality !== 'low' && phase3Bits(mission);
    if (groundRingStyle.pits) { this.sinks = new Sinkholes(bio.tint, this.ground, (x, z, r) => this.dress?.swallow(x, z, r)); if (mission.tunnels) this.sinks.addMouths(mission.tunnels); this.scene.add(this.sinks.group); }
    for (const v of this.ultVfx) this.scene.add(v.group);
    this.scene.add(this.ship.group);
    // 5.27.1 연출 묶음은 그림자를 드리우지 않는다 (아래 placePoints 의 일괄 그림자 켜기에서 뺀다).
    // 빛 판(네모 평면)이 그림자를 드리우면 궁극기 둘레 땅에 어둡고 빗금진 네모가 깔린다.
    for (const g of [this.fx.group, this.vfx.group, this.dive.group, this.water.group, this.fire.group, this.genesis.group, this.ship.group, this.mech.group, ...this.ultVfx.map((v) => v.group)]) g.userData.noShadow = true;
    // 병종 → 사령관 (소환물은 id 앞머리로 찾는다: sel_broodling → selin)
    const own = new Map<string, string>();
    const prefix = new Map<string, string>();
    for (const c of commanders) for (const u of c.units) { own.set(u.id, c.id); prefix.set(u.id.split('_')[0], c.id); }
    this.units = new UnitLayer(this.scene, (id) => own.get(id) ?? prefix.get(id.split('_')[0]));
    this.heroAura = new HeroAuraLayer(this.scene);

    this.segGeo.setAttribute('position', new THREE.BufferAttribute(this.segPos, 3).setUsage(THREE.DynamicDrawUsage));
    this.segGeo.setAttribute('color', new THREE.BufferAttribute(this.segCol, 3).setUsage(THREE.DynamicDrawUsage));
    const idx = new Uint16Array(MAX_SEG * 6);
    for (let i = 0; i < MAX_SEG; i++) { const v = i * 4, j = i * 6; idx[j] = v; idx[j + 1] = v + 1; idx[j + 2] = v + 2; idx[j + 3] = v + 2; idx[j + 4] = v + 1; idx[j + 5] = v + 3; }
    this.segGeo.setIndex(new THREE.BufferAttribute(idx, 1));
    const seg = new THREE.Mesh(this.segGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    seg.frustumCulled = false; seg.renderOrder = 4; this.scene.add(seg);

    this.scene.add(this.pods.group);
    this.scene.add(this.drones.group);
    if (mission.loot || mission.starfall) {
      const star = !!mission.starfall;
      const crateMat = star
        ? new THREE.MeshStandardMaterial({ color: 0xdcecff, roughness: 0.18, metalness: 0.1, emissive: 0x5f9cff, emissiveIntensity: 1.1, flatShading: true })
        : new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.45, metalness: 0.55, emissive: 0x6b4a10, emissiveIntensity: 0.8 });
      this.crateMesh = new THREE.InstancedMesh(star ? starShard() : new THREE.BoxGeometry(2, 1.6, 2), crateMat, 64);
      this.crateMesh.castShadow = true; this.crateMesh.frustumCulled = false; this.crateMesh.count = 0; this.scene.add(this.crateMesh);
    }

    const ringGeo = new THREE.TorusGeometry(1, 0.09, 10, 40);
    const filmGeo = new THREE.CircleGeometry(0.93, 40);
    for (let i = 0; i < 4; i++) { // 0·1 = 플레이어, 2·3 = AI 아군 (3.9)
      const g = new THREE.Group();
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshStandardMaterial({ color: 0x2c4a55, emissive: 0x7ff0ff, emissiveIntensity: 1.4, roughness: 0.3, metalness: 0.7 }));
      const film = new THREE.Mesh(filmGeo, new THREE.MeshBasicMaterial({ color: 0x7ff0ff, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      ring.castShadow = true; film.renderOrder = 5;
      g.add(ring, film); g.visible = false; this.scene.add(g);
      this.gates.push({ g, ring, film });
    }
    const domeGeo = new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(domeGeo, new THREE.MeshPhysicalMaterial({ color: 0x7fe8ff, emissive: 0x2a8cb0, emissiveIntensity: 0.6, roughness: 0.1, transmission: 0, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }));
      m.visible = false; m.renderOrder = 5; this.scene.add(m); this.domes.push(m);
    }
    if (L.heavyFx) {
      for (let i = 0; i < 10; i++) { const w = new ShockRing(this.ground, this.fx.soil, this.fog); this.scene.add(w.mesh); this.waves.push(w); }
      const cg = new THREE.BoxGeometry(1, 0.45, 0.7);
      this.chunks = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.6, metalness: 0.5 }), 96);
      this.chunks.count = 0; this.chunks.castShadow = true; this.chunks.frustumCulled = false; this.chunks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.scene.add(this.chunks);
    }

    const q = new URLSearchParams(location.search), shade = L.ink > 0 ? 0 : q.get('shade') ? Number(q.get('shade')) : Q.shade; // ?shade=0: 그늘 없이 비교
    const ink = L.ink > 0 ? new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.clone(InkShader.uniforms), vertexShader: InkShader.vertexShader, fragmentShader: InkShader.fragmentShader, depthTest: false, depthWrite: false, toneMapped: false }) : null;
    if (ink) { ink.uniforms.strength.value = L.ink; ink.uniforms.levels.value = L.posterize; }
    const gr = bio.grade;
    this.pipe = new FramePipe(this.renderer, this.scene, this.camera, {
      samples: ink ? 0 : Q.msaa, shadeTaps: shade, bloom: Q.bloom, ink, lean: q.get('lean') !== '0',
      grade: Q.grade || L !== LOOKS.base ? { sat: L.sat * gr.sat, contrast: L.contrast * gr.con, lo: gr.lo, hi: gr.hi, cool: gr.cool ?? 0 } : null,
    });
    this.pipe.bloom?.ease(GLOW_CAP); this.fx.flashK = bio.flash ?? 1; this.fx.flashShare = true;
    this.pacer = new Pacer(lastScale.get(quality) ?? 1);
  }

  /** 자원(지형 재질·하늘 빛·바위 모델)을 불러와 장면을 만든다. early: 셰이더를 여기서 준비하나. 만든 뒤에 조명을 더 다는 쪽(아레나)은 끈다: 조명 수가 바뀌면 여기서 만든 셰이더를 모두 버리고 다시 만든다. old: 보행 기계·비행 기체 모델도 받나. 새 모형이 대신 서는 쪽(아레나)은 끄고, 필요해지면 loadOld 로 받는다 */
  static async create(mission: MissionDef, quality: Quality3D, early = true, old = true, origin?: Origin): Promise<Battle3D> {
    const bio = BIOMES[mission.map.terrain.biome ?? 'dust'];
    const rich = !!bio.dress && LOOKS[currentLook()].towers && !new URLSearchParams(location.search).has('oldfield'); // ?oldfield: 예전 모습과 비교
    const hf = new Heightfield(mission, rich);
    const b = new Battle3D(mission, quality, hf);
    const gl = new GLTFLoader();
    const loadModel = async (n: string) => (await gl.loadAsync(`${BASE}models/${n}/${n}.gltf`)).scene;
    const W = hf.w + 140, D = hf.d + 140;
    const [hdr, tex] = await Promise.all([
      b.loadSky(),
      loadTerrainTextures(BASE, W / 9, D / 9, b.bio.tex, b.bio.half),
      loadTurrets(BASE), loadHumans(BASE), old || !b.L.towers ? Battle3D.loadOld() : null,
    ]);
    b.bakeSky(hdr); b.scene.environmentIntensity = b.bio.env * b.L.env;
    if (b.L.towers) b.canvas.addEventListener('webglcontextrestored', b.relight); // 아레나는 제 쪽에서 되살린다
    drapeFlat(b.scene);
    b.scene.add(buildTerrainMesh(hf, tex, b.decalU, { ...b.bio, tint: b.bio.tint.map((v, i) => v * b.L.groundBright * (b.bio.tex ? 1 : b.L.tint[i])) as [number, number, number] }, b.L.groundSat, b.L.bump, b.L.towers && !b.bio.tex ? 0.85 : 0));
    { const m = Math.min(0.62, Math.max(0.2, tex.mean[0] * 1.5)), t = b.bio.tint, top = Math.max(...t); b.fx.soil.setRGB(m * (t[0] / top), m * (t[1] / top) * 0.94, m * (t[2] / top) * 0.82); }
    if (b.L.towers) b.units.setSoil(tex.soil.map((v, i) => v * b.bio.tint[i] * b.L.groundBright) as [number, number, number]);
    const from = b.scene.children.length;
    if (rich) {
      b.dress = new FieldDress(bio.dress!, mission, hf, tex.diff[1], DRESS_AMOUNT[quality], tex.mean[1]);
    } else b.scatterRocks(...await Promise.all([loadModel('namaqualand_boulder_02'), loadModel('rock_09'), loadModel('dead_tree_trunk')]));
    b.placePoints(origin);
    b.placeRails();
    b.mergeStatics(from);
    for (const c of b.cores) b.scene.add(c.root);
    for (const h of b.homes) { b.scene.add(h.body); if (h.live) b.scene.add(h.live); }
    for (const n of b.nodes) b.scene.add(n.kit.wild, n.kit.rig);
    for (const q of b.breaches) b.scene.add(q.kit.root);
    b.placeCart();
    b.placeShip();
    if (b.dress) b.scene.add(b.dress.group);
    if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { __b3d: b });
    if (hasWorks(mission)) {
      const st = bio.dress?.rock ?? { cuts: 10, strata: 0.4, cracks: 0.5 };
      b.works = new FieldWorks3D(mission, hf, b.decalU, b.dress?.skin ?? rockSkin(tex.diff[1], [1, 1, 1], [1, 1, 1], 0, tex.mean[1]), st, { player: b.L.player, enemy: b.L.enemy });
      b.scene.add(b.works.group);
    }
    b.placeBeacons();
    if (b.L.towers) b.placeTowers();
    // 4.7: 그림자·재질 셰이더를 불러오기 화면이 떠 있는 동안 미리 준비한다.
    // (예전엔 첫 장면을 그리는 순간 한꺼번에 준비하느라 화면이 몇 초 멈췄다. 기기가 지원하면 병렬로 준비)
    if (early) try { await b.ready(b.scene); } catch { /* 못 해도 첫 장면에서 준비됨 */ }
    return b;
  }

  /** 원작 보행 기계·비행 기체 모델을 받는다 (이미 받았으면 곧바로 끝난다) */
  static loadOld(): Promise<unknown> { return Promise.all([loadMechs(BASE), loadShips(BASE)]); }

  /**
   * 셰이더를 미리 준비한다. 장면은 늘 그리기 장치(pipe)의 중간 그림에 그려지므로 그 그림을 건 채 준비해야 한다.
   * 걸지 않으면 화면에 바로 그릴 때 쓰는 다른 셰이더가 만들어져, 쓰이지도 않으면서 첫 장면에서 또 만든다.
   */
  ready(o: THREE.Object3D): Promise<unknown> {
    const r = this.renderer, was = r.getRenderTarget(); r.setRenderTarget(this.pipe.target);
    try { return r.compileAsync(o, this.camera, this.scene); } finally { r.setRenderTarget(was); }
  }
  /** 그림자를 드리우는 물건의 갈래를 모으는 것. 그림자를 끈 화질에는 없다 */
  shadowKinds(): ShadowKinds | null { return this.Q.shadow > 0 ? new ShadowKinds(this.sun) : null; }
  /** 모은 갈래의 그림자 셰이더를 만든다. 진짜 장면에서 한 번 그려야 등불 수까지 같은 셰이더가 나온다 */
  castKinds(k: ShadowKinds): void {
    const r = this.renderer, was = r.getRenderTarget(); k.note(this.scene); r.setRenderTarget(this.pipe.target); r.shadowMap.needsUpdate = true;
    try { k.draw(this.scene, () => r.render(this.scene, this.camera)); } finally { r.setRenderTarget(was); }
  }
  /** 이 재질이 쓰는 셰이더의 이름표 (ready 뒤에). 아레나가 셰이더를 붙들어 둘 때 쓴다 */
  shaderOf(m: THREE.Material): string | undefined { return (this.renderer as unknown as { properties: { get(m: THREE.Material): { currentProgram?: { cacheKey: string } } } }).properties.get(m).currentProgram?.cacheKey; }

  /**
   * 5.3.1 예열: 이번 판에 나올 수 있는 병력(내 사령관·부관·AI 아군·작전의 적·방어 시설·소환물)을 한 마리씩
   * 화면 가운데에 세워 몇 장면을 그려 본다. 불러오기 화면이 덮고 있을 때 부른다.
   * 자세 굽기·그리는 방법(셰이더) 준비·그림자·그림 재료 올리기를 전투 전에 끝내 첫 몇 초의 멈칫을 없앤다.
   */
  async prewarm(state: BattleState, cam: Camera, vp: Viewport, overlay: RenderOverlay, theme: RenderTheme): Promise<number> {
    const want = prewarmList(state, this.mission);
    let fake: BattleState;
    try { fake = structuredClone(state); } catch { return 0; }
    fake.units = []; fake.effects = []; fake.nextId = 10_000_000;
    const center = this.toWorld(vp.width / 2, vp.height / 2, cam, vp);
    const n = want.length, cols = Math.max(1, Math.ceil(Math.sqrt(n)));
    want.forEach((w, i) => {
      const at = { x: center.x + ((i % cols) - cols / 2) * 46, y: center.y + (Math.floor(i / cols) - cols / 2) * 46 };
      try { spawnUnit(fake, w.id, w.side, w.ctl, at); } catch { /* 못 만들면 건너뛴다 */ }
    });
    const uids = fake.units.map((u) => u.uid);
    const frame = (t: number, draw = true) => this.render(fake, cam, vp, overlay, theme, t, null, draw);
    // 0) 그리지 않고 세워만 둔 뒤 셰이더를 한꺼번에 준비한다. 바로 그리면 하나 만들고 기다리기를 되풀이한다
    frame(0.05, false);
    try { await this.ready(this.scene); } catch { /* 첫 장면에서 준비됨 */ }
    this.scars?.warm(this.renderer);
    this.pipe.dab(true);
    try {
      // 1) 서 있는 모습으로 한 번 그리면 병종마다 자세 굽기 줄이 선다 → 2) 모두 굽고 → 3) 움직임 묶음까지 그린다
      frame(0.1);
      const idle = () => new Promise<void>((r) => setTimeout(r, 0));
      while (this.units.bakeStep(40)) await idle();
      frame(0.2);
      // 걷기·쏘기 자세도 한 번씩 그리도록 상태를 바꿔 가며 그린다
      for (const u of fake.units) { u.vel = { x: 30, y: 0 }; }
      frame(0.4);
      for (const u of fake.units) { u.vel = { x: 0, y: 0 }; u.recoil = 1; }
      frame(0.6);
      while (this.units.bakeStep(40)) await idle();
      frame(0.8);
      try { await this.ready(this.scene); } catch { /* 첫 장면에서 준비됨 */ }
      frame(1.0);
    } finally { this.pipe.dab(false); }
    this.units.forget(uids);
    this.settle(); // 5.137 본편은 이것을 부르지 않아, 모든 전투가 기지 앞에 불이 난 채로 시작했다
    this.lastT = -1; this.lastFrameAt = -1;
    return n;
  }

  /** 병력의 따로 그리는 자세까지 셰이더를 준비한다 (prewarm 뒤에. 아레나가 쓴다) */
  loosen(): Promise<unknown> { this.units.loosen(); this.pipe.spare(); return this.ready(this.world); }
  /** 미리 그린 가짜 병력을 잊는다. 부르지 않으면 첫 장면에서 그들이 터진 것으로 보고 불과 연기를 낸다 */
  settle(): void { this.alive.clear(); this.aliveNext.clear(); this.muzzlePrev.clear(); this.jets.clear(); this.marks.clear(); this.falls?.clear(); this.looks.clear(); this.guns.clear(); this.paths.clear(); }

  /* ───────────── 배치 ───────────── */

  private scatterRocks(boulder: THREE.Object3D, rock: THREE.Object3D, tree: THREE.Object3D): void {
    const m = this.mission.map;
    let seed = (m.terrain.contourSeed % 997) + 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // 개척 전선: 실사 스캔 바위 대신 각진 사암 바위(기체와 같은 화풍)
    const kinds = this.L.towers
      ? [bake(P.buildRockCluster(3, 0.75), { bare: true }), bake(new THREE.Mesh(P.rockGeo(8, 0.6), P.rockMat()), { bare: true }), bake(tree, { bare: true })]
      : [bake(boulder, { bare: true }), bake(rock, { bare: true }), bake(tree, { bare: true })];
    const lists: THREE.Matrix4[][] = [[], [], []];
    const put = (k: number, x: number, z: number, s: number, sink = 0.15) => {
      const mm = new THREE.Matrix4().compose(new THREE.Vector3(x, this.hf.at(x, z) - sink * s, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.28), new THREE.Vector3(s, s, s));
      lists[k].push(mm);
    };
    // 장애물 테두리를 따라 큰 바위, 안쪽에 몇 개
    for (const poly of solidOf(this.mission)) {
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], c = poly[(i + 1) % poly.length];
        const len = Math.hypot(c.x - a.x, c.y - a.y) * S;
        const n = Math.max(1, Math.floor(len / 9));
        for (let j = 0; j < n; j++) {
          const t = (j + rnd()) / n;
          put(rnd() < 0.55 ? 0 : 1, (a.x + (c.x - a.x) * t) * S + (rnd() - 0.5) * 3, (a.y + (c.y - a.y) * t) * S + (rnd() - 0.5) * 3, 2 + rnd() * 3.5);
        }
      }
      const cx = poly.reduce((s, v) => s + v.x, 0) / poly.length * S, cz = poly.reduce((s, v) => s + v.y, 0) / poly.length * S;
      for (let i = 0; i < 3; i++) put(0, cx + (rnd() - 0.5) * 8, cz + (rnd() - 0.5) * 8, 4 + rnd() * 4);
      if (this.L.towers) {
        // 개척 전선: 언덕 안쪽도 각진 바위로 덮는다 (실사 이끼 질감이 드러나지 않게)
        const xs = poly.map((v) => v.x * S), zs = poly.map((v) => v.y * S);
        const inside = (x: number, z: number) => { let o = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { if ((zs[i] > z) !== (zs[j] > z) && x < ((xs[j] - xs[i]) * (z - zs[i])) / (zs[j] - zs[i]) + xs[i]) o = !o; } return o; };
        for (let x = Math.min(...xs); x < Math.max(...xs); x += 6) for (let z = Math.min(...zs); z < Math.max(...zs); z += 6) {
          const px = x + (rnd() - 0.5) * 4, pz = z + (rnd() - 0.5) * 4;
          if (inside(px, pz)) put(rnd() < 0.6 ? 0 : 1, px, pz, 3 + rnd() * 3, 0.3);
        }
      }
    }
    // 맵 가장자리 바깥(산자락)과 빈 들판에 잔돌·고사목
    const w = this.hf.w, d = this.hf.d;
    for (let i = 0; i < 60; i++) {
      const side = i % 4; const t = rnd();
      const off = 4 + rnd() * 26;
      const x = side === 0 ? t * w : side === 1 ? t * w : side === 2 ? -off : w + off;
      const z = side === 0 ? -off : side === 1 ? d + off : t * d;
      put(rnd() < 0.5 ? 0 : 1, x, z, 3 + rnd() * 6);
    }
    const clear = (x: number, z: number) => m.points.every((p) => Math.hypot(p.pos.x * S - x, p.pos.y * S - z) > p.radius * S + 8);
    for (let i = 0; i < Math.round(w * d / 900); i++) {
      const x = rnd() * w, z = rnd() * d;
      if (!clear(x, z) || rnd() > this.L.rocks) continue;
      if (rnd() < 0.15 * this.bio.trees) put(2, x, z, 2.6 + rnd(), 0.05); else put(1, x, z, 0.6 + rnd() * 1.4);
    }
    // 지도 분위기: 외계 식물·결정 무리
    for (let i = 0; i < this.bio.flora.count; i++) {
      const x = rnd() * w, z = rnd() * d;
      if (!clear(x, z)) continue;
      const f = M.buildFlora(i + 11, this.bio.flora.color); f.position.set(x, this.hf.at(x, z), z); f.scale.setScalar(0.8 + rnd() * 1.2); this.scene.add(f);
    }
    for (let i = 0; i < this.bio.crystals; i++) {
      const x = rnd() * w, z = rnd() * d;
      if (!clear(x, z)) continue;
      const c = M.buildCrystals(i + 5); c.position.set(x, this.hf.at(x, z) - 0.3, z); c.scale.setScalar(0.6 + rnd() * 0.9); c.rotation.y = rnd() * 6; this.scene.add(c);
    }
    kinds.forEach((k, i) => {
      const L = lists[i]; if (!L.length) return;
      if (this.L.rockShade !== 1) for (const m of (Array.isArray(k.hull.mats) ? k.hull.mats : [k.hull.mats])) (m as THREE.MeshStandardMaterial).color?.multiplyScalar(this.L.rockShade);
      const rt = this.bio.rockTint;
      if (rt) for (const m of (Array.isArray(k.hull.mats) ? k.hull.mats : [k.hull.mats])) {
        // 지형에 맞춰 바위 색을 바꾼다: 원래 무늬의 밝기만 남기고 색을 입힌다
        m.onBeforeCompile = (sh) => {
          sh.uniforms.rockTint = { value: new THREE.Vector3(...rt) };
          sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform vec3 rockTint;')
            .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))) * rockTint * 1.8;');
        };
        m.customProgramCacheKey = () => 'rockTint';
        m.needsUpdate = true;
      }
      const im = new THREE.InstancedMesh(k.hull.geo, k.hull.mats, L.length);
      L.forEach((mm, j) => im.setMatrixAt(j, mm));
      im.castShadow = true; im.receiveShadow = true;
      im.computeBoundingSphere();
      this.scene.add(im);
    });
  }

  /** 목표 지점(중계탑·에테르·자재·적 핵심) 위에 빛기둥 — 누가 잡고 있는지 색으로 */
  private placeBeacons(): void {
    if (this.L.beacons <= 0) return;
    const geo = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, 0.5, 0);
    const base: Record<string, number> = { relay: 0xf2f2f2, etherNode: 0xb48cff, alloyNode: 0xe8e4da, core: 0xff7a2f, relic: 0xffd36b };
    for (const p of this.mission.map.points) {
      if ((!(p.kind in base) && !p.ally) || p.bare) continue;
      const x = p.pos.x * S, z = p.pos.y * S;
      const mat = new THREE.ShaderMaterial({ ...BeaconShader, uniforms: THREE.UniformsUtils.clone(BeaconShader.uniforms), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const m = new THREE.Mesh(geo, mat);
      const r = p.radius * S * (p.kind === 'core' ? 0.6 : 0.45);
      m.scale.set(r, p.kind === 'relay' || p.kind === 'core' || p.kind === 'relic' ? 34 : 20, r);
      m.position.set(x, this.hf.at(x, z) - 0.3, z); m.renderOrder = 6;
      this.scene.add(m);
      this.beacons.push({ id: p.id, kind: p.kind, mat, base: new THREE.Color(base[p.kind] ?? this.L.player) });
    }
  }

  /**
   * 중계탑을 3D 구조물로 세운다 (개척 전선 방향). 허리띠·꼭대기 등이 잡은 쪽 색으로 빛난다.
   * 색을 바꿔야 하므로 정적 합치기(mergeStatics) 뒤에 둔다.
   */
  private placeTowers(): void {
    const steel = new THREE.MeshStandardMaterial({ color: 0x8b96a3, roughness: 0.42, metalness: 0.65 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.6, metalness: 0.5 });
    for (const p of this.mission.map.points) {
      if (p.relic === 'flag' || (this.dress && (p.kind === 'relic' || p.kind === 'relay'))) { this.placeKit(p); continue; }
      if (p.kind === 'relic') { this.placeRelic(p, steel, dark); continue; }
      if (p.kind !== 'relay') continue;
      const x = p.pos.x * S, z = p.pos.y * S, y = this.hf.at(x, z);
      const R = Math.max(4, p.radius * S * 0.5);
      const glow = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, emissive: 0xf2f2f2, emissiveIntensity: 2.2, roughness: 0.3 });
      const g = new THREE.Group();
      const add = (geo: THREE.BufferGeometry, m: THREE.Material, py: number) => { const o = new THREE.Mesh(geo, m); o.position.y = py; o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
      add(new THREE.CylinderGeometry(R, R * 1.12, 0.9, 6), dark, 0.45);                   // 육각 받침
      add(new THREE.CylinderGeometry(R * 0.72, R * 0.8, 0.5, 6), steel, 1.15);
      add(new THREE.TorusGeometry(R * 0.92, 0.14, 6, 6).rotateX(Math.PI / 2).rotateY(Math.PI / 6), glow, 0.95); // 바닥 빛 테
      for (let i = 0; i < 3; i++) {                                                          // 세 다리
        const a = (i / 3) * Math.PI * 2;
        const leg = add(new THREE.BoxGeometry(0.5, R * 2.6, 0.7), steel, 1.2 + R * 1.2);
        leg.position.x = Math.cos(a) * R * 0.36; leg.position.z = Math.sin(a) * R * 0.36;
        leg.rotation.y = -a; leg.rotation.z = 0.16;
      }
      add(new THREE.CylinderGeometry(R * 0.2, R * 0.34, R * 2.9, 8), dark, 1.4 + R * 1.45);   // 기둥
      add(new THREE.CylinderGeometry(R * 0.36, R * 0.36, 0.35, 12), glow, 1.4 + R * 1.6);    // 허리 빛띠
      add(new THREE.CylinderGeometry(R * 0.3, R * 0.3, 0.3, 12), glow, 1.4 + R * 2.4);
      const spin = new THREE.Group(); spin.position.y = 1.4 + R * 2.95; g.add(spin);           // 꼭대기: 도는 접시
      const dish = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.55, R * 0.15, 0.5, 10), steel); dish.rotation.z = 0.35; dish.castShadow = true; spin.add(dish);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(R * 0.16, 12, 8), glow); orb.position.y = 0.6; spin.add(orb);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, R * 1.1, 5), steel); ant.position.set(R * 0.3, R * 0.5, 0); spin.add(ant);
      g.position.set(x, y - 0.1, z); g.rotation.y = p.pos.x * 0.013;
      this.scene.add(g);
      let light: THREE.PointLight | null = null;
      if (this.Q.smallLights) { light = new THREE.PointLight(0xffffff, 40, R * 7, 1.6); light.position.set(x, y + 1.4 + R * 2.4, z); this.lamps.add(light); }
      this.towers.push({ id: p.id, glow, spin, up: 0, run: 0, clock: 0, light });
    }
  }

  /** 4.81 점령형 중립 시설: 추출기(빛나는 결정과 네 기둥) · 포탑 제어소(쌍포 포탑) · 궤도 레이더(큰 접시) */
  private placeRelic(p: MapPointDef, steel: THREE.Material, dark: THREE.Material): void {
    const x = p.pos.x * S, z = p.pos.y * S, y = this.hf.at(x, z);
    const R = Math.max(4, p.radius * S * 0.5);
    const glow = new THREE.MeshStandardMaterial({ color: 0xd8dde2, emissive: 0xd8dde2, emissiveIntensity: 1.2, roughness: 0.3 });
    const g = new THREE.Group();
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, py: number, parent: THREE.Object3D = g) => { const o = new THREE.Mesh(geo, m); o.position.y = py; o.castShadow = true; o.receiveShadow = true; parent.add(o); return o; };
    add(new THREE.CylinderGeometry(R * 1.1, R * 1.25, 0.8, 8), dark, 0.4);
    add(new THREE.TorusGeometry(R * 1.05, 0.16, 6, 8).rotateX(Math.PI / 2), glow, 0.85);
    const spin = new THREE.Group(); g.add(spin);
    if (p.relic === 'extractor') {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const pyl = add(new THREE.BoxGeometry(0.7, R * 2.4, 0.7), steel, 0.8 + R * 1.2);
        pyl.position.x = Math.cos(a) * R * 0.8; pyl.position.z = Math.sin(a) * R * 0.8; pyl.rotation.y = -a;
        const cap = add(new THREE.OctahedronGeometry(0.45), glow, 0.8 + R * 2.45); cap.position.x = pyl.position.x; cap.position.z = pyl.position.z;
      }
      spin.position.y = 0.8 + R * 1.4;
      const crys = new THREE.Mesh(new THREE.OctahedronGeometry(R * 0.55), glow); crys.scale.y = 1.9; spin.add(crys);
    } else if (p.relic === 'turretControl') {
      add(new THREE.CylinderGeometry(R * 0.5, R * 0.7, R * 1.2, 8), steel, 0.8 + R * 0.6);
      spin.position.y = 0.8 + R * 1.3;
      add(new THREE.SphereGeometry(R * 0.62, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), dark, 0, spin);
      for (const side of [-1, 1]) {
        const b = add(new THREE.CylinderGeometry(0.22, 0.28, R * 1.6, 8).rotateZ(Math.PI / 2), steel, R * 0.3, spin);
        b.position.x = R * 0.9; b.position.z = side * R * 0.25;
      }
      add(new THREE.BoxGeometry(R * 0.5, 0.25, R * 0.9), glow, R * 0.55, spin);
    } else {
      add(new THREE.CylinderGeometry(R * 0.18, R * 0.3, R * 2.2, 8), steel, 0.8 + R * 1.1);
      spin.position.y = 0.8 + R * 2.2;
      const dish = new THREE.Mesh(new THREE.SphereGeometry(R * 1.1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 3.2), steel);
      dish.rotation.x = Math.PI * 0.62; dish.castShadow = true;
      (dish.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      spin.add(dish);
      const feed = new THREE.Mesh(new THREE.SphereGeometry(R * 0.16, 10, 8), glow); feed.position.set(0, R * 0.35, R * 0.55); spin.add(feed);
    }
    g.position.set(x, y - 0.1, z); g.rotation.y = p.pos.x * 0.011;
    this.scene.add(g);
    let light: THREE.PointLight | null = null;
    if (this.Q.smallLights) { light = new THREE.PointLight(0xffffff, 30, R * 7, 1.6); light.position.set(x, y + R * 2.2, z); this.lamps.add(light); }
    this.towers.push({ id: p.id, glow, spin, up: 0, run: 0, clock: 0, light });
  }

  /** 5.43 신호탑·점령 시설: 접혀 있다가 차지하면 펼쳐진다 */
  private placeKit(p: MapPointDef): void {
    const x = p.pos.x * S, z = p.pos.y * S, y = this.hf.at(x, z), R = Math.max(4, p.radius * S * 0.5);
    const kit = p.kind === 'relay' ? (p.post ? buildPost(p.post, Math.round(p.pos.x + p.pos.y)) : buildRelay()) : p.relic === 'flag' ? buildFlag() : p.relic === 'extractor' ? buildExtractor() : p.relic === 'turretControl' ? buildTurretControl() : p.relic === 'hearth' ? buildHearth() : p.relic === 'record' ? buildRecord() : p.relic === 'handhold' ? buildHandhold() : p.relic === 'mirror' ? buildMirror(this.mirrorFace(p)) : p.relic === 'bridgeControl' ? buildBridgeControl() : buildRadar();
    kit.root.scale.setScalar(R * (p.kind === 'relay' ? 1.08 : 1)); kit.root.position.set(x, y - 0.1, z); kit.root.rotation.y = p.post ? postFacing(p.post, p.pos.x) : p.relic && ['mirror', 'bridgeControl', 'record', 'handhold', 'hearth', 'flag'].includes(p.relic) ? 0 : p.pos.x * 0.013;
    this.scene.add(kit.root);
    let light: THREE.PointLight | null = null;
    if (this.Q.smallLights) { light = new THREE.PointLight(0xffffff, 30, R * 7, 1.6); light.position.set(x, y + R * 2.4, z); this.lamps.add(light); }
    this.towers.push({ id: p.id, glow: kit.glow, spin: null, kit, up: 0, run: 0, clock: p.pos.y * 0.01, light });
  }

  /** 거울이 볼 쪽: 이어진 탑들의 가운데 */
  private mirrorFace(p: MapPointDef): number {
    const other = this.mission.map.points.filter((q) => q.relic === 'mirror' && (p.links?.includes(q.id) || q.links?.includes(p.id)));
    const x = other.reduce((s, q) => s + q.pos.x - p.pos.x, 0), y = other.reduce((s, q) => s + q.pos.y - p.pos.y, 0);
    return other.length ? Math.atan2(y, x) : 0;
  }

  /** 5.42 자원지: 자연물은 늘 보이고, 장비는 차지한 뒤에 솟는다 */
  private placeNode(p: MapPointDef, x: number, y: number, z: number): void {
    const st = this.bio.dress!.rock, seed = Math.round(p.pos.x + p.pos.y), ether = p.kind === 'etherNode';
    const kit = (ether ? buildEtherNode : buildAlloyNode)(seed, st, this.dress!.skin);
    const s = p.radius * S * (ether ? 0.86 : 0.92);
    for (const g of [kit.wild, kit.rig]) { g.scale.setScalar(s); g.position.set(x, y - 0.05, z); g.rotation.y = ether ? p.pos.x * 0.01 : -0.35 + Math.sin(p.pos.x) * 0.4; }
    kit.rig.visible = false;
    let light: THREE.PointLight | null = null;
    if (ether && this.Q.smallLights) { light = new THREE.PointLight(0xa070ff, 40, 20, 2); light.position.set(x, y + 3, z); this.lamps.add(light); }
    this.nodes.push({ id: p.id, kit, up: 0, light });
  }

  /** 5.46 거울탑을 켤수록 푸른 어둠이 금빛 낮으로 바뀐다 */
  private updateDay(state: BattleState, dt: number): void {
    if (this.bio.dusk !== undefined) { // 외전 아레나의 광장: 정해 둔 어스름에, 켠 거울만큼만 조금 밝아진다
      this.shine += Math.max(-dt * 0.8, Math.min(dt * 0.8, this.shineTo - this.shine)); this.day = this.bio.dusk + (1 - this.bio.dusk) * this.shine; this.sun.intensity = this.sunK * (1 + 0.16 * this.shine); return;
    }
    const n = this.mission.map.points.filter((p) => p.relic === 'mirror').length, goal = n ? (state.fw?.lit ?? 0) / n : 1;
    this.day += Math.max(-dt * 0.35, Math.min(dt * 0.35, goal - this.day));
    const k = this.day; this.sun.intensity = this.sunK * (0.36 + 0.74 * k); this.sun.color.setHex(0x9db2e6).lerp(DAY_GOLD.setHex(this.bio.sun.color), Math.min(1, k * 1.4));
    this.hemi.intensity = this.bio.hemi.k * this.L.hemi * (0.85 + 0.35 * k); this.fog.color.setHex(this.bio.fog).lerp(DAY_GOLD.setHex(0x8a7a5c), k * 0.75);
  }

  /** 5.47 깨운 기록석·문의 힘만큼 회당이 밝아진다 */
  private updateHall(state: BattleState, dt: number): void {
    const own = (k: string) => { const l = this.mission.map.points.filter((p) => p.relic === k); return l.length ? l.filter((p) => state.points[p.id]?.owner === 'player').length / l.length : 0; };
    const goal = this.mission.strain ? (state.fw?.hold !== undefined ? state.fw.hold / 100 : 0.25 + own('handhold') * 0.4) : own('record');
    this.day += Math.max(-dt * 0.3, Math.min(dt * 0.3, goal - this.day));
    this.sun.intensity = this.sunK * (0.62 + 0.5 * this.day); this.hemi.intensity = this.bio.hemi.k * this.L.hemi * (0.85 + 0.35 * this.day);
  }

  /** 5.48 돌려준 빛만큼 동이 튼다: 푸른 밤 → 붉은 새벽 → 금빛 아침 */
  private updateDawn(state: BattleState, dt: number): void {
    const goal = this.mission.giveBack ? (state.fw?.given ?? 0) / 100 : this.mission.torch ? 0.95 * (state.torch?.lit ?? 0) / this.mission.torch.need : state.convoy?.arrived ? 0.14 : 0;
    this.day += Math.max(-dt * 0.3, Math.min(dt * 0.3, goal - this.day));
    const k = this.day, a = Math.min(1, k * 1.8), b = Math.max(0, (k - 0.5) * 2);
    this.sun.intensity = this.sunK * (0.62 + 1.5 * k); this.sun.color.setHex(this.bio.sun.color).lerp(DAY_GOLD.setHex(0xff9a5a), a).lerp(DAY_GOLD.setHex(0xffe0a8), b);
    this.hemi.intensity = this.bio.hemi.k * this.L.hemi * (0.8 + 1.5 * k); this.hemi.color.setHex(this.bio.hemi.sky).lerp(DAY_GOLD.setHex(0xffc4a0), k * 0.8);
    this.fog.color.setHex(this.bio.fog).lerp(DAY_GOLD.setHex(0x8a4a3a), a * 0.75).lerp(DAY_GOLD.setHex(0xf0c494), b * 0.85);
    this.renderer.toneMappingExposure = this.bio.exposure * this.L.exposure * (1 + 0.22 * b);
  }

  /** 5.143 적이 쏟아져 나오는 동안 그 자리의 빛이 세차게 뛴다 */
  /** 5.147 수레 밀기: 한가운데에 수레를, 양쪽 끝에 식당 문을 세운다 (움직이고 색이 바뀌므로 정적 합치기 뒤에) */
  private placeCart(): void {
    const def = this.mission.push, a = def && this.mission.map.points.find((p) => p.id === def.from)?.pos, b = def && this.mission.map.points.find((p) => p.id === def.to)?.pos;
    if (!def || !a || !b) return;
    const yaw = -Math.atan2(b.y - a.y, b.x - a.x), kit = buildCart();
    this.ctxLike = { mission: this.mission, pointDefs: new Map(this.mission.map.points.map((p) => [p.id, p])) } as unknown as BattleCtx;
    kit.root.scale.setScalar(CART_SCALE); kit.root.rotation.y = yaw;
    kit.mine.color.set(this.L.player);
    const x = ((a.x + b.x) / 2) * S, z = ((a.y + b.y) / 2) * S;
    kit.root.position.set(x, this.hf.at(x, z), z);
    this.scene.add(kit.root);
    this.cart = { kit, x, z, roll: 0, yaw };
    // 식당 문: 길 끝에서 조금 물러난 자리에, 수레가 오는 쪽을 보고 선다
    for (const [end, dir, c] of [[a, -1, this.L.player], [b, 1, this.L.enemy]] as const) {
      const g = buildMessGate(), len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const gx = (end.x + ((b.x - a.x) / len) * 95 * dir) * S, gz = (end.y + ((b.y - a.y) / len) * 95 * dir) * S;
      g.root.scale.setScalar(CART_SCALE * 1.15); g.root.rotation.y = yaw + (dir > 0 ? Math.PI : 0);
      g.root.position.set(gx, this.hf.at(gx, gz) - 0.05, gz);
      g.cloth.color.set(c);
      this.scene.add(g.root);
    }
  }
  private updateCart(state: BattleState, t: number, dt: number): void {
    const c = this.cart!, at = cartPos(state, this.ctxLike), e = pushEnds(this.ctxLike), p = state.push;
    if (!at || !e) return;
    const tx = at.x * S, tz = at.y * S, k = this.frame < 3 ? 1 : Math.min(1, dt * 10);
    const nx = c.x + (tx - c.x) * k, nz = c.z + (tz - c.z) * k;
    // 굴러간 거리: 상대 쪽(+)으로 가면 바퀴가 앞으로 돈다
    c.roll += ((nx - c.x) * (e.b.x - e.a.x) + (nz - c.z) * (e.b.y - e.a.y)) / e.len / CART_SCALE;
    c.x = nx; c.z = nz;
    c.kit.root.position.set(nx, this.hf.at(nx, nz), nz);
    const v = p ? Math.max(-1, Math.min(1, p.v / (this.mission.push!.speed || 1))) : 0;
    c.kit.pose(c.roll, v, t);
    const g = c.kit.glow, mine = p?.mine ?? 0, theirs = p?.theirs ?? 0;
    if (mine > theirs) g.emissive.set(this.L.player); else if (mine < theirs) g.emissive.set(this.L.enemy); else g.emissive.setHex(0xd8dde2);
    g.color.copy(g.emissive); g.emissiveIntensity = mine === theirs ? 0.9 : 2 + 0.6 * Math.sin(t * 6);
  }

  /** 5.177 철수 작전: 철수 지점 바로 바깥(기지 반대쪽)에 내려앉을 수송선. 굴로 빠져나가는 작전에는 없다 */
  private placeShip(): void {
    const at = evacShipSpot(this.mission);
    if (!at) return;
    const kit = buildEvacShip(), x = at.pos.x * S, z = at.pos.y * S;
    kit.root.scale.setScalar(SHIP_SCALE); kit.root.rotation.y = -at.yaw;
    kit.band.color.set(this.L.player); kit.root.visible = false;
    this.scene.add(kit.root);
    this.lander = { kit, index: at.index, x, z, ground: this.hf.at(x, z), air: 1, door: 0 };
  }
  private updateShip(state: BattleState, t: number, dt: number): void {
    const c = this.lander!, on = state.objectiveIndex === c.index && state.outcome === 'running';
    // 내려올 때는 4초쯤, 떠날 때는 문부터 닫고 떠오른다
    if (on && this.frame < 3) { c.air = 0; c.door = 1; }
    else if (on) { c.air = Math.max(0, c.air - dt / 4.2); if (c.air <= 0) c.door = Math.min(1, c.door + dt / 0.9); }
    else { c.door = Math.max(0, c.door - dt / 0.6); if (c.door <= 0) c.air = Math.min(1, c.air + dt / 3.2); }
    const { root, glow, pose } = c.kit;
    root.visible = c.air < 1;
    if (!root.visible) return;
    const e = c.air * c.air, yaw = root.rotation.y, bob = c.air > 0 ? Math.sin(t * 2.6) * 0.25 : 0;
    root.position.set(c.x + Math.cos(yaw) * e * 60, c.ground + e * 75 + bob, c.z - Math.sin(yaw) * e * 60);
    root.rotation.z = Math.min(0.16, c.air * 0.5) * (on ? 1 : 0.7);
    pose(c.air, c.door, t);
    const hold = on && !!state.escape?.extra;
    glow.emissive.setHex(hold ? 0xff9a3a : 0x7fe0ff); glow.color.copy(glow.emissive);
    glow.emissiveIntensity = hold ? 2 + Math.sin(t * 7) * 1.2 : 1.1 + Math.min(1, c.air * 6) * 2.4;
    // 땅 가까이에서는 엔진 바람에 흙먼지가 둥글게 밀려난다
    if (c.air > 0 && e * 75 < 14 && Math.random() < dt * 30) {
      const a = Math.random() * 6.2832, q = this.fx.soil, r = 3 + Math.random() * 4;
      this.fx.smoke.add({ x: c.x + Math.cos(a) * r, y: c.ground + 0.5, z: c.z + Math.sin(a) * r, vx: Math.cos(a) * 11, vy: 0.8, vz: Math.sin(a) * 11, drag: 1.6, rise: 0.4, life: 1.1 + Math.random() * 0.6, s0: 1.6, s1: 6, r: q.r, g: q.g, b: q.b, a: 0.4 });
    }
  }

  private updateBreaches(state: BattleState, t: number, dt: number): void {
    for (const b of this.breaches) {
      const on = state.units.some((u) => u.side === 'enemy' && Math.abs(u.pos.x - b.x) < b.r && Math.abs(u.pos.y - b.y) < b.r);
      b.k += Math.max(-dt * 0.8, Math.min(dt * 3, (on ? 1 : 0) - b.k));
      // 5.145 곧 공세가 올 자리는 느리게 맥박치며 밝아지고, 올 공세가 다 지나간 자리는 빛이 꺼진다
      const mood = breachMood(state, b.waves);
      b.dim += Math.max(-dt * 0.8, Math.min(dt * 0.5, (mood.spent && !on ? 1 : 0) - b.dim));
      b.kit.glow.color.setHex(b.kit.color).multiplyScalar(1 - b.dim * 0.75);
      const beat = mood.warn * (0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * (2.5 + mood.warn * 4))));
      b.kit.glow.emissiveIntensity = (0.6 + Math.sin(t * 1.5 + b.x) * 0.15) * (1 - b.dim * 0.85) + beat + b.k * (1.1 + Math.sin(t * 9) * 0.35);
      b.kit.pose?.(t, b.k);
      // 5.144 막 나온 적이 있으면 흙먼지·김이 인다
      if (b.k > 0.3 && Math.random() < dt * 7 && state.units.some((u) => u.side === 'enemy' && state.time - u.spawnedAt < 0.6 && Math.abs(u.pos.x - b.x) < b.r && Math.abs(u.pos.y - b.y) < b.r)) {
        const a = Math.random() * 6.28, d = b.r * S * 0.35; this.puff('smoke', b.x * S + Math.cos(a) * d, this.hf.at(b.x * S, b.y * S) + 0.6, b.y * S + Math.sin(a) * d, 1.1);
      }
    }
  }

  private updateNodes(state: BattleState, t: number, dt: number): void {
    for (const n of this.nodes) {
      const ps = state.points[n.id], own = ps?.owner ?? null, prog = Math.abs(ps?.captureProgress ?? 0);
      // 차지하는 중에는 진행만큼 반쯤, 차지하면 끝까지 솟는다
      const goal = own ? 1 : prog * 0.45;
      if (this.frame < 3) n.up = goal; else n.up += Math.max(-dt * 0.9, Math.min(dt * 0.9, goal - n.up));
      const { rig, glow, heart } = n.kit, H = rig.scale.x * 1.55;
      rig.visible = n.up > 0.01;
      const e = 1 - (1 - n.up) ** 2;
      rig.position.y = n.kit.wild.position.y - H * (1 - e);
      const c = glow.emissive;
      const side = own ?? (prog < 0.02 ? null : (ps?.captureProgress ?? 0) > 0 ? 'player' : 'enemy');
      c.set(side === 'player' ? this.L.player : side === 'enemy' ? this.L.enemy : '#d8dde2'); glow.color.copy(c);
      glow.emissiveIntensity = own ? 2.4 : 1.2 + Math.sin(t * 7) * 0.6;
      const run = own ? n.up : 0;
      for (const q of n.kit.spin) { q.o.rotation.y += dt * q.k * run; if (q.bob) { q.o.userData.y0 ??= q.o.position.y; q.o.position.y = q.o.userData.y0 + Math.sin(t * 2.2) * q.bob * run; } }
      if (heart) heart.emissiveIntensity = 0.85 + run * 0.5 + Math.sin(t * 1.7 + n.kit.wild.position.x) * 0.12;
      if (n.light) n.light.intensity = 34 + run * 26;
    }
  }

  private updateTowers(state: BattleState, t: number, dt: number): void {
    for (const tw of this.towers) {
      const ps = state.points[tw.id];
      const c = tw.glow.emissive;
      if (ps?.owner === 'player') c.set(this.L.player); else if (ps?.owner === 'enemy') c.set(this.L.enemy); else c.setHex(0xd8dde2);
      tw.glow.color.copy(c);
      const prog = Math.abs(ps?.captureProgress ?? 0);
      const contested = prog > 0.02 && prog < 0.98;
      tw.glow.emissiveIntensity = (!ps?.owner ? 1.2 : 2.6) * (contested ? 0.7 + 0.5 * Math.sin(t * 7) : 1);
      if (tw.kit) {
        const own = !!ps?.owner, goal = own ? 1 : prog * 0.5, first = this.frame < 3;
        tw.up = first ? goal : tw.up + Math.max(-dt * 0.8, Math.min(dt * 0.8, goal - tw.up));
        tw.run = first ? (own ? 1 : 0) : tw.run + Math.max(-dt, Math.min(dt, (own ? 1 : 0) - tw.run));
        tw.clock += dt * (0.15 + tw.run * 0.85);
        if (!own) tw.glow.emissiveIntensity *= 0.55;
        tw.kit.side?.(ps?.owner === 'player' || ps?.owner === 'enemy' ? ps.owner : null);
        tw.kit.pose(tw.up * tw.up * (3 - 2 * tw.up), tw.clock, tw.run);
      }
      if (tw.spin) tw.spin.rotation.y += dt * (ps?.owner === 'player' || ps?.owner === 'enemy' ? 0.9 : 0.25);
      if (tw.light) { tw.light.color.copy(c); tw.light.intensity = ps?.owner ? 60 : 15; }
    }
  }

  /** (3.28) 부서진 적 핵심: 주저앉아 기울고, 검게 그을리고, 불빛은 꺼져 가는 잔불만 남는다 */
  private updateCores(state: BattleState, t: number, dt: number): void {
    for (const c of this.cores) {
      const ps = state.points[c.id], hp = ps?.hp, max = this.mission.map.points.find((p) => p.id === c.id)?.hp ?? 1;
      const dead = hp !== null && hp !== undefined && hp <= 0;
      if (!dead) {
        const k = Math.min(1, (hp ?? max) / max);
        c.light.intensity = (200 + Math.sin(t * 2.2) * 40) * (c.kit?.light ?? 1);
        c.kit?.pose(t, k);
        // 5.138 다친 목표물: 60% 아래면 연기가, 30% 아래면 불길도 피어오른다
        if (c.kit && k < 0.6 && Math.random() < dt * (k < 0.3 ? 9 : 4)) {
          const a = Math.random() * 6.28, d = c.r * (0.2 + Math.random() * 0.45), x = c.root.position.x + Math.cos(a) * d, z = c.root.position.z + Math.sin(a) * d;
          this.puff(k < 0.3 && Math.random() < 0.45 ? 'fire' : 'smoke', x, c.root.position.y + c.r * (0.3 + Math.random() * 0.4), z, 1.2);
        }
        continue;
      }
      if (!c.dead) {
        c.dead = true; c.s0 = c.root.scale.x; c.y0 = c.root.position.y; c.ry = c.root.rotation.y;
        const first = this.frame < 3; c.fall = c.kit && !first ? 0 : 1; // 이어하기로 들어온 판은 이미 무너진 모습
        this.scorch(c.root, c.kit ? 0.34 : 0.22);
        if (c.kit && !first) for (let i = 0; i < 4; i++) {
          const a = i * 1.9 + 0.5, d = c.r * (i ? 0.55 : 0);
          this.boom(this.tmpB.set(c.root.position.x + Math.cos(a) * d, c.root.position.y + c.r * (i ? 0.25 : 0.6), c.root.position.z + Math.sin(a) * d).clone(), i ? 1.1 : 2.1, i === 0);
        }
        // 둘레에 흩어진 전함 조각 (전함 모양일 때만)
        for (let i = 0; i < (c.kit ? 0 : 4); i++) {
          const w = M.buildWreck(); const a = i * 1.7 + 0.4, r = c.s0 * 9;
          const x = c.root.position.x + Math.cos(a) * r, z = c.root.position.z + Math.sin(a) * r;
          w.position.set(x, this.hf.at(x, z) - 0.3, z); w.rotation.y = a; w.scale.setScalar(0.8 + (i % 2) * 0.5);
          this.scene.add(w);
        }
        this.settleCore(c);
      }
      if (c.fall! < 1) { c.fall = Math.min(1, c.fall! + dt / 1.1); this.settleCore(c); }
      c.light.intensity = 25 + Math.sin(t * 9) * 8 + Math.sin(t * 3.1) * 6; // 꺼져 가는 잔불
    }
  }

  /** 무너진 건물을 검게 그을리고 불빛을 끈다 */
  private scorch(root: THREE.Object3D, dark: number): void {
    const done = new Map<THREE.Material, THREE.Material>();
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || Array.isArray(m.material)) return;
      let n = done.get(m.material);
      if (!n) {
        const k = m.material.clone() as THREE.MeshStandardMaterial;
        k.onBeforeCompile = m.material.onBeforeCompile; k.customProgramCacheKey = m.material.customProgramCacheKey; // 같은 셰이더를 쓰게: 무너지는 순간 새로 만들면 멈칫한다
        if (k.color) k.color.multiplyScalar(dark);
        if (k.emissive) { k.emissive.setHex(0x3a1206); k.emissiveIntensity = 0.6; }
        if ('roughness' in k) k.roughness = 0.95;
        done.set(m.material, (n = k));
      }
      m.material = n;
    });
  }

  /**
   * 5.140 본기지: 내구도가 70% 아래로 떨어지면 건물마다 차례로 연기가 오르고, 40% 아래면 불길도 난다.
   * 부서지면 여기저기서 터지며 2.2초에 걸쳐 주저앉는다.
   */
  private updateHomes(state: BattleState, t: number, dt: number): void {
    for (const h of this.homes) {
      const hp = state.points[h.id]?.hp, max = this.mission.map.points.find((p) => p.id === h.id)?.hp ?? 1, k = Math.min(1, (hp ?? max) / max);
      const spot = (i: number, y: number): THREE.Vector3 => { const [sx, sz] = HOME_SPOTS[i % HOME_SPOTS.length], c = Math.cos(0.5), s = Math.sin(0.5); return new THREE.Vector3(h.at.x + (sx * c + sz * s) * h.r, h.at.y + y * h.r, h.at.z + (sz * c - sx * s) * h.r); };
      if (hp !== null && hp !== undefined && hp <= 0) {
        if (h.fall === undefined) { h.fall = 0; this.scorch(h.body, 0.4); }
        if (h.fall < 1) {
          h.fall = Math.min(1, h.fall + dt / 2.2);
          while (h.boomed < 8 && h.fall > h.boomed * 0.1) { this.boom(spot(h.boomed * 3, 0.18), h.boomed ? 1.5 : 2.4, h.boomed % 3 === 0); h.boomed++; }
          const f = h.fall ** 2; h.body.scale.set(1 + 0.04 * f, 1 - 0.58 * f, 1 + 0.04 * f); h.body.rotation.set(0.012 * f, 0, -0.016 * f); h.body.position.y = h.at.y + 0.3 * f; // 바닥 판이 땅에 묻히지 않게 살짝 띄운다
          if (h.live) { h.live.position.y = h.at.y - h.r * 0.75 * f; h.live.rotation.z = 0.5 * f; h.live.visible = h.fall < 0.75; }
        }
        if (Math.random() < dt * 12) { const p = spot(Math.floor(Math.random() * 5), 0.12); this.puff(Math.random() < 0.4 ? 'fire' : 'smoke', p.x, p.y, p.z, 1.7); }
        continue;
      }
      h.pose?.(t);
      if (k >= 0.7) continue;
      const n = Math.min(HOME_SPOTS.length, Math.ceil((0.7 - k) / 0.13));
      for (let i = 0; i < n; i++) {
        if (Math.random() < dt * 6) { const p = spot(i, 0.2); this.puff('smoke', p.x, p.y, p.z, 1.8); }
        if (k < 0.4 && i < n - 2 && Math.random() < dt * 9) { const p = spot(i, 0.14); this.puff('fire', p.x + Math.random() - 0.5, p.y, p.z + Math.random() - 0.5, 1.3); }
      }
    }
  }

  /** 무너진 정도에 맞춘 자세. 탑은 윗부분이 옆으로 넘어가고, 나머지는 주저앉는다 */
  private settleCore(c: Battle3D['cores'][number]): void {
    const k = c.fall! ** 2, s = c.s0!, tall = c.kit?.tall;
    if (tall) {
      tall.rotation.z = -1.42 * k; tall.position.x = 0.25 * k; tall.position.y = 0.36 - 0.1 * k;
      c.root.rotation.x = 0.05 * k; return;
    }
    c.root.scale.set(s * (1 + 0.15 * k), s * (1 - 0.68 * k), s * (1 + 0.15 * k));
    c.root.rotation.set(0.18 * k, c.ry! + (c.kit ? 0.15 : 0.7) * k, -0.12 * k);
    c.root.position.y = c.y0! - 0.8 * k;
  }

  private updateBeacons(state: BattleState, t: number): void {
    const P = new THREE.Color(this.L.player), E = new THREE.Color(this.L.enemy);
    for (const b of this.beacons) {
      const ps = state.points[b.id];
      const c = b.mat.uniforms.color.value as THREE.Color;
      let k = this.L.beacons * 0.55;
      if (b.kind === 'core' && ps?.hp !== null && ps?.hp !== undefined && ps.hp <= 0) { b.mat.uniforms.k.value = 0; continue; }
      if (b.kind === 'core') c.copy(E);
      else if (ps?.owner === 'player') c.copy(P);
      else if (ps?.owner === 'enemy') c.copy(E);
      else c.copy(b.base);
      const prog = ps?.captureProgress ?? 0;
      // 쟁탈 중이면 깜빡인다
      if (ps && Math.abs(prog) > 0.02 && Math.abs(prog) < 0.98) k *= 0.75 + 0.45 * Math.sin(t * 6);
      b.mat.uniforms.k.value = k;
    }
  }

  /**
   * 움직이지 않는 장식(기지·군체 둥지·식물·결정·잔해)의 작은 부품 수백 개를
   * 겉모습이 같은 재질끼리 한 덩어리로 합친다 → 그리기 호출이 수백 번에서 수십 번으로.
   * 특수 셰이더·반투명 재질은 그대로 둔다.
   */
  private mergeStatics(from: number): void {
    this.fuse(this.scene.children.slice(from).filter((o) => !(o as THREE.Light).isLight && !(o as THREE.InstancedMesh).isInstancedMesh), this.scene);
  }

  private fuse(roots: THREE.Object3D[], into: THREE.Object3D): void {
    const groups = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[]; cast: boolean }>();
    const keep: THREE.Mesh[] = [];
    for (const r of roots) r.updateMatrixWorld(true);
    for (const r of roots) r.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.MeshPhysicalMaterial;
      if (Array.isArray(m.material) || (mat as unknown as THREE.ShaderMaterial).isShaderMaterial || mat.transparent || m.matrixWorld.determinant() < 0) { keep.push(m); return; }
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.applyMatrix4(m.matrixWorld);
      const attrs = Object.keys(g.attributes).sort().map((k) => `${k}${g.attributes[k].itemSize}`).join('.');
      const key = [mat.type, mat.color?.getHex(), mat.emissive?.getHex(), mat.emissiveIntensity, mat.roughness, mat.metalness,
        mat.map?.uuid, mat.normalMap?.uuid, mat.roughnessMap?.uuid, mat.metalnessMap?.uuid, mat.emissiveMap?.uuid, mat.aoMap?.uuid,
        mat.side, mat.vertexColors, mat.flatShading, mat.clearcoat, mat.clearcoatRoughness, mat.sheen, mat.sheenColor?.getHex(), mat.transmission,
        mat.toneMapped, mat.fog, mat.envMapIntensity, mat.opacity, mat.alphaTest, mat.depthWrite, m.castShadow, attrs].join(',');
      let e = groups.get(key);
      if (!e) groups.set(key, (e = { mat, geos: [], cast: m.castShadow }));
      e.geos.push(g);
    });
    for (const m of keep) if (into === this.scene) into.attach(m); else { m.matrixWorld.decompose(m.position, m.quaternion, m.scale); into.add(m); } // 따로 합칠 때는 뿌리가 원점에 있다
    for (const r of roots) {
      r.removeFromParent();
      r.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !keep.includes(m)) m.geometry.dispose(); });
    }
    for (const { mat, geos, cast } of groups.values()) {
      const g = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (!g) continue;
      if (geos.length > 1) for (const x of geos) x.dispose();
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = cast; mesh.receiveShadow = true;
      into.add(mesh);
    }
  }

  /** 5.4 열차 선로: 웨이브가 달리는 경로에 침목과 레일을 깐다 (정적 → 합쳐 그린다) */
  private placeRails(): void {
    const ids = new Set(this.mission.waves.flatMap((w) => (w.pathId ? [w.pathId] : [])));
    if (!ids.size || this.bio.plain) return;
    const wood = new THREE.MeshStandardMaterial({ color: 0x3e3127, roughness: 0.95 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x9ba2a8, roughness: 0.32, metalness: 0.85 });
    const sleeper = new THREE.BoxGeometry(0.7, 0.2, 3.4);
    const bar = new THREE.BoxGeometry(1, 0.24, 0.24);
    const at = new Map(this.mission.map.points.map((q) => [q.id, q.pos]));
    for (const path of this.mission.map.paths) {
      if (!ids.has(path.id)) continue;
      for (let k = 0; k + 1 < path.points.length; k++) {
        const a = at.get(path.points[k]), b = at.get(path.points[k + 1]);
        if (!a || !b) continue;
        const ax = a.x * S, az = a.y * S, dx = b.x * S - ax, dz = b.y * S - az;
        const len = Math.hypot(dx, dz);
        if (len < 0.5) continue;
        const rot = -Math.atan2(dz, dx), nx = -dz / len, nz = dx / len;
        for (let i = 0, n = Math.ceil(len / 1.7); i <= n; i++) {
          const X = ax + (dx * i) / n, Z = az + (dz * i) / n;
          const m = new THREE.Mesh(sleeper, wood);
          m.position.set(X, this.hf.at(X, Z) + 0.08, Z); m.rotation.y = rot; m.receiveShadow = true;
          this.scene.add(m);
        }
        for (let i = 0, n = Math.ceil(len / 3); i < n; i++) {
          const t = (i + 0.5) / n, X = ax + dx * t, Z = az + dz * t;
          for (const side of [-1.1, 1.1]) {
            const x = X + nx * side, z = Z + nz * side;
            const m = new THREE.Mesh(bar, steel);
            m.position.set(x, this.hf.at(x, z) + 0.3, z); m.rotation.y = rot; m.scale.x = len / n + 0.05; m.castShadow = true;
            this.scene.add(m);
          }
        }
      }
    }
  }

  /** 5.24 로코 선로: 깔린 선로마다 침목·레일을 한 번 짓고(인스턴스 둘), 걷히면 치운다. 꺼질 무렵 깜빡인다 */
  private updateTracks(state: BattleState): void {
    for (const who of ['player', 'allyAI'] as const) {
      const tr = state.rails?.[who];
      const live = tr && tr.until > state.time ? tr : null;
      const have = this.trackGfx[who];
      if (have && (!live || have.id !== live.id)) {
        this.scene.remove(have.group);
        have.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
        delete this.trackGfx[who];
      }
      if (!live) continue;
      if (!this.trackGfx[who]) {
        const group = new THREE.Group();
        const ax = live.a.x * S, az = live.a.y * S, dx = live.b.x * S - ax, dz = live.b.y * S - az;
        const len = Math.hypot(dx, dz) || 1;
        const rot = -Math.atan2(dz, dx), nx = -dz / len, nz = dx / len;
        const nSl = Math.max(2, Math.ceil(len / 1.7)), nBar = Math.max(1, Math.ceil(len / 3));
        const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.2, 3.4), new THREE.MeshStandardMaterial({ color: 0x3a2e24, roughness: 0.95 }), nSl + 1);
        const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.24, 0.24), new THREE.MeshStandardMaterial({ color: 0xa8aeb4, roughness: 0.3, metalness: 0.85 }), nBar * 2);
        const o = new THREE.Object3D();
        for (let i = 0; i <= nSl; i++) {
          const X = ax + (dx * i) / nSl, Z = az + (dz * i) / nSl;
          o.position.set(X, this.hf.at(X, Z) + 0.1, Z); o.rotation.set(0, rot, 0); o.scale.set(1, 1, 1); o.updateMatrix();
          sleepers.setMatrixAt(i, o.matrix);
        }
        let k = 0;
        for (let i = 0; i < nBar; i++) {
          const tt = (i + 0.5) / nBar, X = ax + dx * tt, Z = az + dz * tt;
          for (const side of [-1.1, 1.1]) {
            const x = X + nx * side, z = Z + nz * side;
            o.position.set(x, this.hf.at(x, z) + 0.32, z); o.rotation.set(0, rot, 0); o.scale.set(len / nBar + 0.05, 1, 1); o.updateMatrix();
            bars.setMatrixAt(k++, o.matrix);
          }
        }
        sleepers.receiveShadow = true; bars.castShadow = true;
        group.add(sleepers, bars);
        this.scene.add(group);
        this.trackGfx[who] = { id: live.id, group };
      }
      // 걷히기 5초 전부터 깜빡여 알린다
      const left = live.until - state.time;
      this.trackGfx[who]!.group.visible = left > 5 || Math.floor(left * 4) % 2 === 0;
    }
  }

  /** 5.4 외전 보급 상자: 둥실 떠서 천천히 돈다. 사라지기 5초 전부터 깜빡인다 */
  private drawCrates(state: BattleState, t: number): void {
    const list = state.crates ?? [];
    let c = 0;
    for (const k of list) {
      if (c >= 64) break;
      const left = k.until - state.time;
      if (left < 5 && Math.floor(t * 6) % 2 === 0) continue;
      const X = k.pos.x * S, Z = k.pos.y * S;
      const y = this.hf.at(X, Z) + 1.6 + Math.sin(t * 3 + k.id) * 0.35;
      const sc = 0.8 + Math.min(1, k.amount / 120) * 0.6;
      this.m4.compose(this.tmpA.set(X, y, Z), this.q4.setFromAxisAngle(this.tmpB.set(0, 1, 0), t * 1.4 + k.id), this.s4.setScalar(sc));
      this.crateMesh!.setMatrixAt(c++, this.m4);
      if (this.frame % 6 === 0) this.fx.glow.add({ x: X, y: y, z: Z, life: 0.25, s0: 3.2 * sc, s1: 2.2 * sc, ...(this.mission.starfall ? { r: 0.6, g: 0.8, b: 1 } : { r: 1, g: 0.8, b: 0.35 }), a: 0.5 });
    }
    // 5.133 조각을 싣고 달아나는 차량: 지붕 위에 실은 조각이 보인다
    if (this.mission.thieves) for (const u of state.units) {
      if (!u.carry || u.hp <= 0 || c >= 64) continue;
      const X = u.pos.x * S, Z = u.pos.y * S, y = this.hf.at(X, Z) + 4.6 + Math.sin(t * 4 + u.uid) * 0.2;
      this.m4.compose(this.tmpA.set(X, y, Z), this.q4.setFromAxisAngle(this.tmpB.set(0, 1, 0), t * 2.4), this.s4.setScalar(1.05));
      this.crateMesh!.setMatrixAt(c++, this.m4);
      if (this.frame % 6 === 0) this.fx.glow.add({ x: X, y, z: Z, life: 0.25, s0: 3.6, s1: 2.6, r: 1, g: 0.55, b: 0.35, a: 0.55 });
    }
    this.crateMesh!.count = c; this.crateMesh!.instanceMatrix.needsUpdate = true;
  }

  private placePoints(origin?: Origin): void {
    const fit = (o: THREE.Object3D, r: number, span: number) => { o.scale.setScalar((r * S * 2) / span); };
    for (const p of this.mission.map.points) {
      const x = p.pos.x * S, z = p.pos.y * S, y = this.hf.at(x, z);
      if (p.bare) continue;
      if (p.kind === 'playerBase') {
        const own = this.L.towers ? buildOriginBase(origin) : null; // 5.139 기원마다 다른 기지 (강철은 전부터 쓰던 군사 기지)
        const kit = own ?? (this.L.towers ? F.buildBase() : M.buildBase()); fit(kit.root, p.radius, this.L.towers ? 40 : 36); kit.root.rotation.y = 0.5;
        // 5.140 무너질 수 있게 다른 장식과 따로 합친다. 장면에는 합치기 뒤에 넣는다
        const body = new THREE.Group(), live = own?.live && new THREE.Group(); body.position.set(x, y, z);
        if (live) { live.copy(kit.root, false); live.position.set(x, y, z); live.add(own!.live!); }
        this.fuse([kit.root], body); this.homes.push({ id: p.id, body, live, pose: own?.pose, r: p.radius * S, at: new THREE.Vector3(x, y, z), boomed: 0 });
      } else if (p.kind === 'core') {
        const kit = p.look ? buildTarget(p.look, Math.round(p.pos.x + p.pos.y * 3)) : undefined;
        const h = kit?.root ?? M.buildHive(); fit(h, p.radius, kit ? 2 : 26); h.position.set(x, y, z);
        if (kit) h.rotation.y = p.look === 'hangar' || p.look === 'engine' ? -1.0 : (Math.round(p.pos.x + p.pos.y) % 7) * 0.12;
        const l = new THREE.PointLight(kit ? kit.glow.color : 0xff6a20, 220, 60, 1.8); l.position.set(x, y + 8, z); this.lamps.add(l);
        this.cores.push({ id: p.id, root: h, light: l, dead: false, kit, r: p.radius * S }); // 장면에는 합치기 뒤에 넣는다
      } else if (this.dress && (p.kind === 'etherNode' || p.kind === 'alloyNode')) {
        this.placeNode(p, x, y, z); // 장면에는 합치기 뒤에 넣는다
      } else if (p.kind === 'etherNode' && this.L.towers) {
        const c = P.buildEtherCluster(Math.round(p.pos.x + p.pos.y)); fit(c, p.radius, 5.5); c.position.set(x, y - 0.1, z); c.rotation.y = p.pos.x * 0.01; this.scene.add(c);
        if (this.Q.smallLights) { const l = new THREE.PointLight(0xa070ff, 40, 20, 2); l.position.set(x, y + 3, z); this.lamps.add(l); }
      } else if (p.kind === 'alloyNode' && this.L.towers) {
        const w = P.buildAlloyNode(Math.round(p.pos.x + p.pos.y)); fit(w, p.radius, 4.6); w.position.set(x, y - 0.05, z); w.rotation.y = p.pos.x * 0.01; this.scene.add(w);
      } else if (p.kind === 'etherNode') {
        for (let i = 0; i < 3; i++) {
          const a = i * 2.1 + p.pos.x; const c = M.buildCrystals(i + Math.round(p.pos.x));
          const cx = x + Math.cos(a) * p.radius * S * 0.35, cz = z + Math.sin(a) * p.radius * S * 0.35;
          c.position.set(cx, this.hf.at(cx, cz) - 0.2, cz); c.scale.setScalar(0.9 + i * 0.25); this.scene.add(c);
        }
        if (this.Q.smallLights) { const l = new THREE.PointLight(0x7fd0e0, 30, 18, 2); l.position.set(x, y + 3, z); this.lamps.add(l); }
      } else if (p.kind === 'alloyNode') {
        const w = M.buildWreck(); w.position.set(x, y - 0.3, z); w.rotation.y = p.pos.x * 0.01; this.scene.add(w);
      } else if (p.kind === 'spawn' && this.dress) {
        // 5.143 적이 나오는 자리: 세력마다 다르게. 전장 안쪽을 바라본다 (파수대·적 공세가 없는 자리는 dress 의 선돌)
        const foe = spawnFoe(this.mission, p.id); if (!foe || foe === 'sentinel') continue;
        const kit = buildBreach(foe, Math.round(p.pos.x + p.pos.y)), m = this.mission.map;
        kit.root.scale.setScalar(Math.max(5.5, p.radius * S * 1.1)); kit.root.position.set(x, y - 0.05, z); 
        const face = -Math.atan2(m.height / 2 - p.pos.y, m.width / 2 - p.pos.x); kit.root.rotation.y = foe === 'agwi' ? -Math.PI / 2 + Math.cos(face) * 0.5 : face; // 찢긴 틈은 납작해서 늘 화면 쪽을 본다
        this.breaches.push({ kit, x: p.pos.x, y: p.pos.y, r: Math.max(80, p.radius * 1.3), k: 0, dim: 0, waves: this.mission.waves.filter((w) => w.spawnPointId === p.id && !w.allied) });
        const how = arrivalOf(foe, kit.root.rotation.y, kit.root.scale.x);
        for (const w of this.mission.waves) if (w.spawnPointId === p.id && !w.allied && !w.pathId && !w.tunnelId && !w.fromCollapse) (this.units.arrivals ??= new Map()).set(w.id, how);
      } else if (p.kind === 'spawn') {
        for (let i = 0; i < 6; i++) {
          const a = i * 1.05 + 0.4, r = p.radius * S + 3 + (i % 3) * 3;
          const fx = x + Math.cos(a) * r, fz = z + Math.sin(a) * r;
          const f = M.buildFlora(i + 3, 0xb46cff); f.position.set(fx, this.hf.at(fx, fz), fz); f.scale.setScalar(1 + (i % 2)); this.scene.add(f);
        }
      }
    }
    // 땅에 놓인 것들에 그림자를 켠다. 연출 묶음(userData.noShadow)과 반투명 판은 건너뛴다:
    // 그림자 지도는 투명도를 모르므로 둥근 빛 그림이 그려진 네모 판이 통째로 네모 그림자를 드리운다.
    const shade = (o: THREE.Object3D): void => {
      if (o.userData.noShadow) return;
      const mm = o as THREE.Mesh;
      if (mm.isMesh && !(mm as unknown as THREE.InstancedMesh).isInstancedMesh) {
        const mats = Array.isArray(mm.material) ? mm.material : [mm.material];
        const see = mats.some((m) => m.transparent || m.blending === THREE.AdditiveBlending);
        mm.castShadow = !see; mm.receiveShadow = true;
      }
      for (const c of o.children) shade(c);
    };
    shade(this.scene);
  }

  /* ───────────── 카메라 · 좌표 변환 ───────────── */

  /** 최대 확대: 화면 방향이 이미 당겨 둔 만큼 덜 허용한다 (실제 배율 2.4 까지) */
  get maxZoom(): number { return 2.4 / this.L.camZoom; }
  get viewMag(): number { return this.L.camZoom; }

  /** 지금 실제로 쓰는 해상도 배율 */
  get pixelRatio(): number { return Math.min(this.vp.dpr || 1, this.Q.pr * this.grain) * this.pacer.scale * this.press; }
  private press = 1; private grain = 1;
  /** 외전 아레나: 작은 화면은 점을 더 촘촘히 그리고, 선명도를 낮추고 되돌리는 문턱도 따로 쓴다 (arena/sharp.ts). 이어서 resize 를 부른다 */
  fine(grain: number, pace: Pace): void { this.grain = grain; this.pacer.pace = pace; }
  /** 외전 아레나가 아주 느린 기기에서 선명도를 바닥보다 더 낮추는 몫 (본편은 늘 1) */
  set squeeze(k: number) { if (k !== this.press) { this.press = k; this.applyResolution(); } }

  resize(width: number, height: number, dpr: number): void {
    this.vp = { width, height, dpr };
    this.applyResolution();
  }

  private applyResolution(): void {
    const { width, height } = this.vp;
    const pr = this.pixelRatio;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(width, height, false);
    this.pipe.setSize(Math.max(1, Math.floor(width * pr)), Math.max(1, Math.floor(height * pr)));
    const s = this.pacer.scale;
    if (this.pipe.shade) this.pipe.shade.enabled = s > 0.76; // 많이 느릴 때는 그늘부터 끈다
    this.dress?.thin(s > 0.8 ? 1 : s > 0.65 ? 0.5 : 0);
    this.fx.viewH.value = height * pr;
  }

  private loadSky(): Promise<THREE.DataTexture> { return new HDRLoader().loadAsync(`${BASE}hdri/${this.bio.hdri ?? 'dry_cracked_lake'}_1k.hdr`); }
  private bakeSky(hdr: THREE.DataTexture): void {
    const pm = new THREE.PMREMGenerator(this.renderer); hdr.mapping = THREE.EquirectangularReflectionMapping;
    this.scene.environment = pm.fromEquirectangular(hdr).texture; hdr.dispose(); pm.dispose();
  }
  private gone = false;
  /** 다른 앱에 다녀오면 기기가 그림 장치를 거두었다가 돌려줄 수 있다. 하늘에서 오는 빛은 장치 안에서만 구운 것이라, 다시 굽지 않으면 판이 끝날 때까지 어둡다 */
  private relight = (): void => {
    void this.loadSky().then((hdr) => { if (this.gone || this.renderer.getContext().isContextLost()) hdr.dispose(); else this.bakeSky(hdr); }, () => { /* 못 읽으면 어두운 채로라도 이어 한다 */ });
  };

  /** 일부러 한 장 걸렀다. 그 틈을 느려진 것으로 보고 해상도를 낮추지 않게 한다 */
  skipped(): void { this.lastFrameAt = -1; }

  /** 장면 간격을 보고 해상도를 자동으로 낮추거나 되돌린다 */
  private adapt(realTime: number): void {
    if (this.watchLock && this.lastFrameAt >= 0 && realTime > this.lastFrameAt) this.pacer.hold = frameLock.step((realTime - this.lastFrameAt) * 1000, this.pacer.stuck && this.pacer.scale > this.pacer.pace.floor + 1e-6);
    if (this.lastFrameAt >= 0 && realTime > this.lastFrameAt && this.pacer.tick(realTime - this.lastFrameAt)) {
      lastScale.set(this.quality, this.pacer.scale);
      this.applyResolution();
    }
    this.lastFrameAt = realTime;
  }

  /** 화면에 띄울 상태: 초당 장면 수 · 해상도 배율 */
  get status(): { fps: number; scale: number; floor: number; stuck: boolean; shaderErrors: number } { return { fps: this.pacer.fps, scale: this.pacer.scale, floor: this.pacer.pace.floor, stuck: this.pacer.stuck, shaderErrors: this.shaderErrors }; }
  /** 외전 아레나가 느린 기기에서 그림자와 바닥 표시를 몇 장면 더 묵히는 수 (본편은 늘 0) */
  spare = 0;
  /** 6.0.8 본편: 화면이 1초 30번에 묶였는지 스스로 살핀다 (frameLock.ts). 외전 아레나는 제 박자기로 살펴 capped 로 알린다 */
  watchLock = false;
  /** 외전 아레나: 화면이 1초 30번에 묶였으니 해상도를 낮춰 보지 않는다 (pacer.ts) */
  set capped(on: boolean) { this.pacer.hold = on; }
  /** 외전 아레나: 바닥 표시 그림을 뒤집지 않고 올린다. 뒤집는 일은 장면마다 백만 점을 다시 쓰는 셈이라, 대신 읽는 쪽의 자리를 거꾸로 잡는다 */
  set flatDecal(on: boolean) { this.decalTex.flipY = !on; }
  /** 외전 아레나와 본편(6.0.8): 바닥 고리를 그림 장치가 직접 찍고, 그림판은 붓이 닿은 자리만 올린다 (decalBake.ts). */
  leanDecal(): void { this.decalTex.flipY = false; this.bake ??= new DecalBake(this.decalCv, this.decalG); this.decalU.decalTex.value = this.bake.texture; }
  private bake: DecalBake | null = null;
  private readonly stamp = (im: HTMLCanvasElement, x: number, y: number, R: number, facing: number, alpha: number): boolean => { const r = this.decalRect; return this.bake!.ring(im, (x - r.x) / r.w, (y - r.y) / r.h, R / r.w, R / r.h, facing, alpha); };

  /** 4.81 궁극기 순간 카메라가 살짝 다가갔다가 돌아온다 (0~1) */
  private ultPunch = 0;
  private ultPunchAt = -1;
  private ultSeenAt: number | undefined | null = null;
  private updateUltPunch(state: BattleState, realTime: number): void {
    const at = state.ult?.player?.lastAt;
    if (this.ultSeenAt === null) this.ultSeenAt = at;
    else if (at !== this.ultSeenAt) { this.ultSeenAt = at; this.ultPunchAt = realTime; }
    const t = this.ultPunchAt < 0 ? 9 : realTime - this.ultPunchAt;
    this.ultPunch = t < 0.15 ? t / 0.15 : t < 1.3 ? 1 - ((t - 0.15) / 1.15) ** 2 : 0;
  }
  private placeCamera(cam: Camera, vp: Viewport, jx = 0, jy = 0): void {
    const aspect = vp.width / Math.max(1, vp.height);
    this.camera.aspect = aspect;
    const W = (vp.width / (cam.zoom * this.L.camZoom)) * S; // 화면 가운데 가로 폭(m) — 2D 배율 × 화면 방향의 당김
    const d = W / (2 * Math.tan((VFOV * Math.PI) / 360) * aspect) * (1 - this.ultPunch * 0.08);
    const tx = cam.x * S + jx, tz = cam.y * S + jy;
    const pol = this.L.pol;
    this.camera.position.set(tx, Math.cos(pol) * d, tz + Math.sin(pol) * d);
    this.camera.near = Math.max(1, d * 0.3); this.camera.far = d * 3 + 300;
    this.camera.lookAt(tx, 0, tz);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    // 안개: 멀리 볼수록 옅게 (너무 뿌옇지 않게)
    this.fog.density = 0.0024 * this.bio.fogK * (this.bio.plain ? 1 + this.day * 0.6 : 1) * this.L.fogK * Math.min(1.4, 170 / d);
    this.fx.setFog(this.fog);
    // 해: 카메라가 보는 곳을 따라다닌다 → 그림자 해상도를 화면에만 쓴다
    const half = Math.ceil(W * 0.85 / 10) * 10;
    const sd = this.bio.sun.dir;
    this.fx.setSun(this.tmpA.set(sd[0], sd[1], sd[2]));
    const far = this.tmpA.set(sd[0], sd[1] + d * 0.1, sd[2]), at = this.sun.target.position.set(tx, 0, tz);
    if (this.calmSun) snapSun(at, far, half * 2 / this.sun.shadow.mapSize.x); this.sun.position.copy(at).add(far);
    if (half !== this.shadowHalf) {
      this.shadowHalf = half;
      Object.assign(this.sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 10, far: 400 + half });
      this.sun.shadow.camera.updateProjectionMatrix();
    }
  }

  private v = new THREE.Vector3();
  /** 월드 px + 높이(m) → 화면 CSS px */
  project(x: number, y: number, h = 0): { x: number; y: number } | null {
    const X = x * S, Z = y * S;
    this.v.set(X, this.hf.at(X, Z) + h, Z).project(this.camera);
    if (this.v.z > 1) return null;
    return { x: (this.v.x + 1) / 2 * this.vp.width, y: (1 - this.v.y) / 2 * this.vp.height };
  }

  private ray = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  /** 화면 CSS px → 월드 px (지면과 만나는 곳). cam 을 주면 그 카메라로 계산 */
  toWorld(sx: number, sy: number, cam?: Camera, vp?: Viewport): Vec2 {
    if (cam) this.placeCamera(cam, vp ?? this.vp);
    const v = vp ?? this.vp;
    this.ndc.set((sx / v.width) * 2 - 1, -(sy / v.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    const o = this.ray.ray.origin, d = this.ray.ray.direction;
    let h = 0, X = 0, Z = 0;
    for (let i = 0; i < 4; i++) {
      const t = (h - o.y) / (d.y || -1e-6);
      X = o.x + d.x * t; Z = o.z + d.z * t;
      h = this.hf.surfaceAt(X, Z);
    }
    return { x: X / S, y: Z / S };
  }

  toScreen(p: Vec2, cam?: Camera, vp?: Viewport): Vec2 {
    if (cam) this.placeCamera(cam, vp ?? this.vp);
    return this.project(p.x, p.y, 0) ?? { x: -9999, y: -9999 };
  }

  anchorOf(u: UnitState): Vec2 {
    return this.project(u.pos.x, u.pos.y, this.topOf(u) * 0.5) ?? { x: -9999, y: -9999 };
  }

  private updateGates(state: BattleState, t: number): void {
    const sets = [state.mechanic.gates ?? [], state.ally?.mechanic?.gates ?? []];
    this.gates.forEach((o, k) => {
      const gs = sets[k >> 1], i = k & 1;
      const live = gs.length === 2;
      const p = gs[i];
      o.g.visible = !!p;
      if (!p) return;
      const X = p.x * S, Z = p.y * S, R = 70 * S * 0.62;
      o.g.position.set(X, this.hf.at(X, Z) + R * 1.05, Z);
      o.g.scale.setScalar(R);
      // 카메라 쪽을 바라보게 (수평으로만 돈다)
      o.g.rotation.y = Math.atan2(this.camera.position.x - X, this.camera.position.z - Z);
      o.ring.rotation.z = t * (i ? -0.8 : 0.8);
      (o.film.material as THREE.MeshBasicMaterial).opacity = live ? 0.22 + 0.1 * Math.sin(t * 3 + i * 2) : 0.06;
      (o.ring.material as THREE.MeshStandardMaterial).emissiveIntensity = live ? 1.4 : 0.4;
    });
  }

  /* ───────────── 그리기 ───────────── */

  /** 4.41 생산·건설 버튼에 쓸 병력 사진을 (처음 보는 병종만) 찍어 둔다 */
  private thumbAsked = new Set<string>();
  /** 4.42 스킬 입체 연출 */
  private vfx = new SkillVfx();
  private dive = new DiveVfx();
  /** 4.74 마렌: 격류 소용돌이 · 물보라 샘 */
  private water = new WaterVfx();
  private fire = new FireVfx();
  /** 5.8.2 엑스마키나 제네시스: 하늘 후광 · 룬 원 예고 · 빛기둥 · 마무리 반구 */
  private genesis = new GenesisVfx();
  /** 5.187 무너진 구덩이 (땅이 무너지는 작전에만) */
  private sinks: Sinkholes | null = null;
  /** 5.26 사령관별 궁극기·고유 장치 입체 연출 */
  private ultVfx: UltVfx[] = makeUltVfx();
  private ship = new ShipVfx();
  /** 5.30 눈보라·빙판 사냥터·서리 성소·결투장·일식 입체 연출 */
  private mech = new MechVfx();
  /** 5.30.1 아르케 알 · 그리트 잔해 입체 모양 */
  private pile = new PileVfx(EGG_HATCH);
  /** 장면에서 빼 둔 연출 묶음 (shelve). 쓰일 때 장면에 올린다 */
  private shelf: THREE.Object3D[] = [];
  /**
   * 원작 사령관들의 궁극기 연출을 장면에서 빼 둔다 (외전 아레나). 한 판에 나오는 것은 여섯 영웅뿐인데 서른 가지 연출의 셰이더를 모두 준비하느라 오래 걸렸다.
   * 그릴 것이 생기면 스스로 장면에 오르므로 빠지는 그림은 없다. 멈칫하지 않으려면 tryout 으로 미리 골라 unshelve 한다
   */
  shelve(): void { for (const v of [...this.ultVfx, this.pile]) { v.group.removeFromParent(); this.shelf.push(v.group); } }
  /** 빼 둔 묶음을 장면에 올린다. pick: 묶음 번호. 없으면 모두 */
  unshelve(pick?: ReadonlySet<number>): void { [...this.ultVfx, this.pile].forEach((v, i) => { const at = this.shelf.indexOf(v.group); if (at >= 0 && (!pick || pick.has(i))) { this.shelf.splice(at, 1); this.scene.add(v.group); } }); }
  /** 똑같은 연출 묶음을 새로 만들어 가짜 판에 돌려 본다: 그릴 것이 생긴 묶음만 group 에 오르고 used 에 번호가 적힌다 */
  tryout(group: THREE.Object3D): { used: Set<number>; show(state: BattleState, realTime: number): void; dispose(): void } {
    const all = NO_VFX ? [] : [...makeUltVfx(), new PileVfx(EGG_HATCH)], common = new SkillVfx(), used = new Set<number>(), ctx = { ground: this.ground, camera: this.camera, realTime: 0, heavy: this.L.heavyFx, topOf: (u: UnitState) => this.topOf(u) };
    const base = [new WaterVfx(), new FireVfx(), new GenesisVfx(), new MechVfx(), new DiveVfx()]; for (const v of base) group.add(v.group); // 묶음에 들지 않고 늘 장면에 있는 원작 연출 (render 가 부르는 것과 같은 때에 부른다)
    group.add(common.group); // 스킬들이 함께 쓰는 연출. 늘 장면에 있지만 재질은 쓸 때마다 새로 만들므로 여기서 미리 본다
    return {
      used,
      show: (state, realTime) => { ctx.realTime = realTime; common.update(state, this.ground, () => null); const [water, fire, genesis, mech, dive] = base as [WaterVfx, FireVfx, GenesisVfx, MechVfx, DiveVfx]; if (state.ultRuns?.length || water.busy()) water.update(state, this.ground); if (state.ultRuns?.length || fire.busy()) fire.update(state, this.ground); if (state.ultRuns?.length || genesis.busy()) genesis.update(state, this.ground, 0, this.L.heavyFx); if (mech.busy() || MechVfx.wants(state)) mech.update(state, this.ground); if (state.ultRuns?.length || dive.group.children.length) dive.update(state, this.ground, () => null); all.forEach((v, i) => { if (v instanceof PileVfx) v.update(state, this.ground); else v.update(state, ctx); if (!used.has(i) && drawn(v.group)) { used.add(i); group.add(v.group); } }); },
      dispose: () => { for (const v of [common, ...base]) v.group.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) for (const x of Array.isArray(m) ? m : [m]) x.dispose(); }); for (const v of all) { if (!(v instanceof PileVfx)) v.dispose(); v.group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); if (m.material) for (const x of Array.isArray(m.material) ? m.material : [m.material]) x.dispose(); }); } },
    };
  }
  private diveBusy = false;
  /** 생산 단추가 없는 화면(아레나)은 끈다 */
  thumbs = true;
  private queueThumbs(state: BattleState): void {
    if (!this.thumbs || state.time < 0.5) return;
    const want = [...state.buildable, ...defenseListOf(state).map((d) => d.id)].filter((id) => !this.thumbAsked.has(id));
    if (!want.length) return;
    for (const id of want) this.thumbAsked.add(id);
    void makeThumbs(want, (id) => { const d = unitById.get(id); return d ? this.units.thumbModel(d) : null; });
  }

  render(state: BattleState, cam: Camera, vp: Viewport, overlay: RenderOverlay, theme: RenderTheme, realTime: number, top: CanvasRenderingContext2D | null, draw = true): void {
    const dt = this.lastT < 0 ? 0.016 : Math.min(0.1, realTime - this.lastT);
    this.lastT = realTime;
    this.zoom = cam.zoom;
    const amp = state.shake * 1.4 + this.kick * 0.9;
    const jx = amp > 0 ? (Math.sin(realTime * 73.1) + Math.sin(realTime * 41.7 + 1.3)) * 0.5 * amp : 0;
    const jy = amp > 0 ? (Math.sin(realTime * 67.9 + 2.1) + Math.sin(realTime * 53.3)) * 0.5 * amp : 0;
    this.updateUltPunch(state, realTime);
    this.placeCamera(cam, vp, jx, jy);
    if (this.beacons.length) this.updateBeacons(state, realTime);
    if (this.towers.length) this.updateTowers(state, realTime, dt);
    if (this.breaches.length) this.updateBreaches(state, realTime, dt);
    if (this.cart) this.updateCart(state, realTime, dt);
    if (this.lander) this.updateShip(state, realTime, dt);
    if (this.nodes.length) this.updateNodes(state, realTime, dt);
    this.works?.update(state, dt);
    if (this.bio.city) this.updateDay(state, dt); else if (this.bio.hall) this.updateHall(state, dt); else if (this.bio.plain) this.updateDawn(state, dt);
    this.dress?.update(realTime, this.sun.target.position, (vp.height * this.pixelRatio) / (2 * Math.tan((VFOV * Math.PI) / 360)), this.day);
    this.dress?.see(this.camera);
    this.lamps.update(this.sun.target.position, this.shadowHalf, dt);
    this.adapt(realTime);
    this.frame++;
    const t0 = performance.now();
    this.units.hidden = this.hidden;
    this.units.update(state.units, (id) => unitById.get(id), this.ground, realTime, state.time);
    // 5.59 묵직한 한 방: 화면 안에서 터졌을 때만 살짝 흔들린다 (겹쳐도 THUMP_MAX 까지)
    const th = this.units.thump;
    if (th.k > 0) {
      const dx = th.x * 10 - cam.x, dy = th.z * 10 - cam.y;
      if (Math.abs(dx) < vp.width / 2 / cam.zoom && Math.abs(dy) < vp.height / 2 / cam.zoom) this.kick = Math.max(this.kick, thumpOf(th.k));
      th.k = 0;
    }
    this.heroAura.update(state, this.units, this.ground, realTime);
    this.queueThumbs(state);
    if (!NO_VFX) this.vfx.update(state, this.ground, (who) => {
      const cid = who === 'player' ? state.loadout.mainCommanderId : state.ally?.commanderId;
      const c = cid ? commanderById.get(cid) : undefined;
      const m = c && masteredMechanic(c, state.mastery?.[who]);
      const g = m && scaleMechanic(m, state.areaMul?.[who] ?? 1);
      const lr = who === 'player' ? state.mechanic.lensR : undefined; // 헬리아 교리: 반지름이 다르다
      return g && g.type === 'solarLens' ? lr ?? g.radius : null;
    });
    // 4.70.1 유성락: 떨어질 자리 · 꼬리 · 착지 충격파
    if (!NO_VFX && (state.ultRuns?.length || this.diveBusy)) {
      this.dive.update(state, this.ground, (uid) => {
        const u = state.units.find((x) => x.uid === uid);
        const d = u && diveOffset(u, state.time);
        if (!u || !d || u.diveAt === undefined || u.diveLand === undefined) return null;
        return { ...d, k: (state.time - u.diveAt) / Math.max(0.01, u.diveLand - u.diveAt) };
      });
      this.diveBusy = this.dive.group.children.length > 0;
    }
    if (!NO_VFX && (state.ultRuns?.length || this.water.busy() || state.mechanic.spring || state.ally?.mechanic?.spring)) this.water.update(state, this.ground);
    if (!NO_VFX && (this.mech.busy() || MechVfx.wants(state))) this.mech.update(state, this.ground);
    this.pile.update(state, this.ground);
    this.sinks?.update(state);
    if (!NO_VFX && (state.ultRuns?.length || this.fire.busy() || state.mechanic.furnace || state.ally?.mechanic?.furnace)) this.fire.update(state, this.ground);
    if (!NO_VFX && (state.ultRuns?.length || this.genesis.busy())) {
      this.genesis.update(state, this.ground, 0, this.L.heavyFx);
      if (this.genesis.kick > 0) { this.kick = Math.min(1, this.kick + this.genesis.kick); this.genesis.kick = 0; }
    }
    if (!NO_VFX && this.ultVfx.length) {
      const ctx = { ground: this.ground, camera: this.camera, realTime, heavy: this.L.heavyFx, topOf: (u: UnitState) => this.topOf(u) };
      for (const v of this.ultVfx) {
        v.update(state, ctx);
        if (v.kick > 0) { this.kick = Math.min(1, this.kick + v.kick); v.kick = 0; }
      }
    }
    // 4.71 아스테르: 하늘의 트와일라잇 · 지원이 내려올 자리
    this.ship.update(state, this.ground, this.camera, realTime);
    this.detectEvents(state);
    const run = state.time === this.jetT ? 0 : dt; this.jetT = state.time;
    this.jets.update(run, this.camera);
    this.drawShots(state, run);
    this.drones.update(state, this.ground, (u) => this.topOf(u), realTime);
    for (const tr of this.drones.trails) this.seg(tr[0], tr[1], tr[2], tr[3], tr[4], tr[5], this.zapC, 0.6 * tr[6], 4 * tr[6], 0.3);
    if (state.droneZaps?.length) this.drawZaps(state);
    this.drawPods(state, theme);
    if (this.crateMesh) this.drawCrates(state, realTime);
    if (state.rails || this.trackGfx.player || this.trackGfx.allyAI) this.updateTracks(state);
    let nd = 0;
    for (const e of state.effects) {
      if (!NO_VFX || e.done || e.effect.kind !== 'barrier' || nd >= this.domes.length) continue; // 새 연출이 막을 그린다
      const fx = e.effect;
      const d = this.domes[nd++];
      const ratio = Math.max(0, Math.min(1, e.hp / (fx.hp * e.scale || 1)));
      const X = e.pos.x * S, Z = e.pos.y * S, R = fx.radius * S;
      const grow = Math.min(1, e.elapsed / 0.35);
      d.position.set(X, this.hf.at(X, Z) - 0.2, Z); d.scale.set(R * grow, R * 0.7 * grow, R * grow);
      (d.material as THREE.MeshPhysicalMaterial).opacity = 0.08 + 0.16 * ratio + 0.03 * Math.sin(realTime * 5);
      d.visible = true;
    }
    for (let i = nd; i < this.domes.length; i++) this.domes[i].visible = false;
    this.updateGates(state, realTime);
    for (const l of this.hiveLights) l.intensity = 200 + Math.sin(realTime * 2.2) * 40;
    this.updateCores(state, realTime, dt);
    this.updateHomes(state, realTime, dt);
    this.updateHeavy(dt); this.falls.update(dt);
    this.fx.update(dt);
    if (this.shelf.length) for (const g of this.shelf.filter(drawn)) { this.shelf.splice(this.shelf.indexOf(g), 1); this.scene.add(g); }
    if (!draw) return;
    const t1 = performance.now();
    // 그림자와 바닥 표시는 번갈아 새로 그린다 (한 장면에 일이 몰리지 않게)
    const n = this.Q.every + this.spare, m = Math.min(n, 3), fresh = this.frame % n === 0;
    if (this.frame % m === m - 1 || this.frame < 3 || overlay.aim || overlay.dragBox) this.drawDecals(state, overlay, theme, realTime);
    if (this.Q.shadow > 0 && fresh) this.renderer.shadowMap.needsUpdate = true;
    const t2 = performance.now();
    this.skillScars?.update(state);
    this.plantCold?.update(state, S, dt);
    this.scars?.update(this.renderer, dt);
    this.pipe.render(realTime % 10);
    const t3 = performance.now();
    if (top) renderScreenOverlay(top, state, this.mission, cam.zoom, theme, vp, overlay, (x, y, h) => this.project(x, y, h), (u) => this.topOf(u));
    const t4 = performance.now();
    const P = this.perf, a = 0.1;
    P.update += (t1 - t0 - P.update) * a; P.decal += (t2 - t1 - P.decal) * a; P.gl += (t3 - t2 - P.gl) * a; P.overlay += (t4 - t3 - P.overlay) * a;
  }

  /** 밖에서 만든 건물을 땅에 맞춰 세운다 (외전 아레나의 본진) */
  /** 죽지 않았지만 지금은 그리지 않는 병력 (외전 아레나의 시야). 사라질 때 폭발을 띄우지 않는다 */
  hidden = new Set<number>();
  /** 지도 1px 이 장면에서 차지하는 길이 */
  readonly unit = S;
  /** 아레나: 스스로 움직이는 영웅 모형을 세울 무대 */
  get world(): THREE.Scene { return this.scene; }
  /** 빛 번짐의 상한과 세기 (아레나) */
  /** 전장의 안개 (아레나만 쓴다): 가로 w · 세로 h 인 싸움터의 밝기 그림 */
  veil(tex: THREE.Texture, w: number, h: number): void { this.pipe.veil(tex, new THREE.Vector4(0, 0, w * S, h * S), this.hf.over); }
  capGlow(max: number, strength: number): void { this.pipe.bloom?.ease(0); this.pipe.bloom?.cap(max, strength); this.fx.flashK = 1; this.fx.flashShare = false; }
  /** 장면의 밝기·햇빛·하늘빛을 곱한다 (아레나가 한 번 부른다) */
  mood(exposure: number, sun: number, sky: number, fog: number): void { this.renderer.toneMappingExposure *= exposure; this.sun.intensity *= sun; this.sunK = this.sun.intensity; this.hemi.intensity *= sky; this.fog.density *= fog; }
  /** 땅의 높이 (장면 좌표) */
  heightAt(x: number, z: number): number { return this.hf.at(x, z); }
  /** 보이는 틀 (화면 밖 것을 가려낼 때) */
  lens(): THREE.Frustum { this.camera.updateMatrixWorld(); return this.view.setFromProjectionMatrix(this.viewM.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse)); }
  private readonly view = new THREE.Frustum(); private readonly viewM = new THREE.Matrix4();
  /** 지금 살아 있는 셰이더들 */
  get programs(): THREE.WebGLProgram[] | null { return this.renderer.info.programs; }
  /** 연기·불꽃 조각이 덮는 넓이(m²)와, 심한 난전에서 남길 몫 (외전 아레나. 본편은 늘 1) */
  get puffArea(): number { return this.fx.smoke.area + this.fx.glow.area; }
  set puffShare(k: number) { this.fx.smoke.share = this.fx.glow.share = k; }
  /** 바닥 표시(고리·조준)를 땅 위에 깐 다른 물체에도 비추고 싶을 때 */
  get decals(): DecalUniforms { return this.decalU; }
  stand(o: THREE.Object3D, x: number, y: number): void { o.position.set(x * S, this.hf.at(x * S, y * S), y * S); this.scene.add(o); }
  /** 장면 좌표에 연기·불꽃·불티 하나 */
  puff(kind: 'smoke' | 'fire' | 'spark', x: number, y: number, z: number, k: number): void {
    const r = () => Math.random() - 0.5;
    if (kind === 'smoke') this.fx.smoke.add({ x, y, z, vx: r() * 1.6, vy: 2.4 + Math.random() * 1.6, vz: r() * 1.6, drag: 0.5, rise: 0.6, life: 1.8 + Math.random(), s0: 1.6 * k, s1: 5.5 * k, r: 0.2, g: 0.18, b: 0.18, a: 0.7, heat: 0.4 });
    else if (kind === 'fire') this.fx.glow.add({ x, y, z, vx: r(), vy: 3 + Math.random() * 2, vz: r(), drag: 1.2, life: 0.5 + Math.random() * 0.4, cell: CELL.tongue + Math.floor(Math.random() * CELL.tongues), heat: 1, rot: r() * 0.6, spin: 0, s0: 2.4 * k, s1: 3.4 * k, r: 1, g: 0.44, b: 0.12, a: 0.95 });
    else this.fx.glow.add({ x, y, z, vx: r() * 16, vy: 3 + Math.random() * 7, vz: r() * 16, drag: 1.4, life: 0.7 + Math.random() * 0.5, s0: 0.8 * k, s1: 0.2, r: 1, g: 0.8, b: 0.45, a: 1.2 });
  }

  private topOf(u: UnitState): number {
    const def = unitById.get(u.defId);
    return def ? this.units.topOf(u, def) : 3;
  }

  private corner = new THREE.Vector3();
  private drawDecals(state: BattleState, overlay: RenderOverlay, theme: RenderTheme, t: number): void {
    // 화면 네 귀퉁이가 땅에 닿는 곳 → 바닥 표시층이 덮을 사각형
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    const o = this.camera.position;
    for (const [nx, ny] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      this.corner.set(nx, ny, 0.5).unproject(this.camera).sub(o).normalize();
      const k = this.corner.y < -0.02 ? -o.y / this.corner.y : 2000;
      const X = o.x + this.corner.x * Math.min(k, 2000), Z = o.z + this.corner.z * Math.min(k, 2000);
      x0 = Math.min(x0, X); x1 = Math.max(x1, X); z0 = Math.min(z0, Z); z1 = Math.max(z1, Z);
    }
    const m = this.mission.map;
    const pad = 6;
    x0 = Math.max(-40, x0 - pad); z0 = Math.max(-40, z0 - pad);
    x1 = Math.min(m.width * S + 40, x1 + pad); z1 = Math.min(m.height * S + 40, z1 + pad);
    const r = this.decalRect;
    r.x = x0 / S; r.y = z0 / S; r.w = Math.max(10, (x1 - x0) / S); r.h = Math.max(10, (z1 - z0) / S);
    groundRingStyle.dug = this.dugOf; // 전장이 두 번 만들어져도 지금 그리는 쪽을 본다
    groundRingStyle.stamp = this.bake ? this.stamp : undefined; this.bake?.begin();
    renderGroundLayer(this.decalG, state, this.mission, r, this.decalCv.width, this.decalCv.height, this.zoom, overlay, theme, t);
    groundRingStyle.stamp = undefined;
    if (this.decalTex.flipY) this.decalU.decalRect.value.set(r.x * S, r.y * S, r.w * S, r.h * S); else this.decalU.decalRect.value.set(r.x * S, (r.y + r.h) * S, r.w * S, -r.h * S);
    if (this.bake) this.bake.bake(this.renderer); else this.decalTex.needsUpdate = true;
  }

  /* ───────────── 상태 변화 → 효과 ───────────── */

  private tmpA = new THREE.Vector3();
  private tmpB = new THREE.Vector3();

  /** 큰 폭발: 기존 불꽃·연기에 밝은 불덩이, 충격파 고리, (기계면) 잔해 불길을 더한다 */
  private boom(p: THREE.Vector3, size: number, wreck: boolean): void {
    this.fx.explosion(p, size);
    this.scars?.add(stampOf(p.x, p.z, wreck ? size * 0.8 : size, p.y - this.hf.at(p.x, p.z)));
    if (!this.L.heavyFx) return;
    // 5.94 둥근 빛 여섯 장을 겹치면 어두운 땅에서 하얀 공으로 뭉쳤다: 빛은 한 장만 옅게, 나머지는 울퉁불퉁한 불덩이 조각으로
    this.fx.glow.add({ x: p.x, y: p.y + 1 + 0.5 * size, z: p.z, life: 0.16, s0: 5 * size, s1: 7 * size, r: 1, g: 0.55, b: 0.24, a: 0.4 });
    for (let i = 0; i < 4; i++) this.fx.glow.add({ cell: Math.floor(Math.random() * 4), heat: 0.25, x: p.x + (Math.random() - 0.5) * 2.2 * size, y: p.y + 0.8 + Math.random() * 1.4 * size, z: p.z + (Math.random() - 0.5) * 2.2 * size, vy: 3, drag: 2, life: 0.26 + Math.random() * 0.16, s0: 2.6 * size, s1: 5.2 * size, r: 1, g: 0.55, b: 0.2, a: 0.42 });
    this.waves.reduce((a, b) => (b.done > a.done ? b : a)).start(p.x, p.z, size);
    // 파편: 크기에 비례해 4~12 조각
    for (let i = 0, n = Math.round(4 + size * 4); i < n && this.chunks; i++) {
      if (this.chunkSt.length >= 96) this.chunkSt.shift();
      const a = Math.random() * 6.28, sp = (4 + Math.random() * 8) * Math.sqrt(size);
      this.chunkSt.push({ x: p.x, y: p.y + 1, z: p.z, vx: Math.cos(a) * sp, vy: 7 + Math.random() * 9 * size, vz: Math.sin(a) * sp, rx: Math.random() * 6, ry: Math.random() * 6, s: (0.25 + Math.random() * 0.45) * Math.min(1.6, size), life: 2.2 + Math.random() * 1.2 });
    }
    if (size > 1.1) this.kick = Math.min(1, this.kick + (size - 0.9) * 0.45);
    // 5.100 한곳에서 여럿이 쓰러지면 불길·연기가 겹쳐 싸움이 가려진다: 가까운 불은 둘까지, 오래된 것부터 서둘러 꺼진다
    if (this.L.towers && (wreck || size > 0.7)) { // 아레나(towers 없음)는 그대로
      let near = 0;
      for (let i = this.wrecks.length - 1; i >= 0; i--) { const w = this.wrecks[i]; if ((w.p.x - p.x) ** 2 + (w.p.z - p.z) ** 2 < 100 && ++near >= 2) w.left = Math.min(w.left, 0.7); }
    }
    if (wreck) { this.wrecks.push({ p: p.clone().setY(this.hf.at(p.x, p.z) + 0.4), left: 3 + size * 2, k: Math.min(1.4, 0.5 + size * 0.5) }); if (this.wrecks.length > 14) this.wrecks.shift(); }
    // 5.78 큰 포탄이 떨어진 자리에는 연기가 잠시 피어오른다
    else if (size > 0.7) { this.wrecks.push({ p: p.clone(), left: 1.5 + size * 1.5, k: Math.min(1, size * 0.8), cold: true }); if (this.wrecks.length > 14) this.wrecks.shift(); }
  }

  private updateChunks(dt: number): void {
    const im = this.chunks; if (!im) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    let n = 0;
    for (let i = this.chunkSt.length - 1; i >= 0; i--) {
      const c = this.chunkSt[i];
      c.life -= dt;
      if (c.life <= 0) { this.chunkSt.splice(i, 1); continue; }
      c.vy -= 30 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
      const g = this.hf.at(c.x, c.z) + c.s * 0.2;
      if (c.y < g) { c.y = g; c.vy = Math.abs(c.vy) * 0.3; c.vx *= 0.55; c.vz *= 0.55; if (c.vy < 1.2) c.vy = 0; } // 튕김 → 멈춤
      const moving = c.vy !== 0 || Math.abs(c.vx) > 0.3;
      if (moving) { c.rx += dt * 9; c.ry += dt * 7; }
      const k = Math.min(1, c.life / 0.6); // 끝에 작아지며 사라짐
      m.compose(v.set(c.x, c.y, c.z), q.setFromEuler(e.set(c.rx, c.ry, 0)), sc.setScalar(c.s * k));
      im.setMatrixAt(n++, m);
    }
    im.count = n; im.instanceMatrix.needsUpdate = true;
  }

  private updateHeavy(dt: number): void {
    this.updateChunks(dt);
    this.kick = Math.max(0, this.kick - dt * 3);
    for (const w of this.waves) w.update(dt);
    for (let i = this.wrecks.length - 1; i >= 0; i--) {
      const r = this.wrecks[i]; r.left -= dt;
      if (r.left <= 0) { this.wrecks.splice(i, 1); continue; }
      const k = r.k * Math.min(1, r.left / 1.5);
      if (r.cold) this.fx.smolder(r.p, dt, k); else this.fx.fire(r.p, dt, k);
    }
  }

  /** 5.150 불 뿜기: 포구(tmpA)에서 노린 적까지, 부채꼴로 뿜는 병력은 부채꼴 끝까지 불길을 잇는다 */
  private breathe(state: BattleState, u: UnitState, def: UnitDef): void {
    const cl = def.projectile.cleave, foe = u.targetUid !== null ? state.units.find((e) => e.uid === u.targetUid) : undefined;
    const a = foe ? Math.atan2(foe.pos.y - u.pos.y, foe.pos.x - u.pos.x) : u.turretAngle;
    const far = cl ? cl.radius : foe ? Math.hypot(foe.pos.x - u.pos.x, foe.pos.y - u.pos.y) : u.stats.attackRange;
    const X = (u.pos.x + Math.cos(a) * far) * S, Z = (u.pos.y + Math.sin(a) * far) * S;
    this.jets.fire(u.uid, this.tmpA, this.tmpB.set(X, this.hf.at(X, Z) + 1.4, Z), holdOf(def), cl ? Math.tan((cl.arc * Math.PI) / 180) * 1.5 : 0.22, def.tags.includes('heavy') && u.radius > 18 ? 1.5 : 1);
  }

  /** 5.150 탄이 아닌 공격: 무기(tmpA)에서 노린 적의 몸 앞까지. 영웅과 내리찍기는 저마다 연출이 따로 있다 */
  private strike(state: BattleState, u: UnitState, def: UnitDef, look: ShotLook): void {
    const cl = def.projectile.cleave;
    if (def.tags.includes('hero') || cl?.slam) return;
    const foe = u.targetUid !== null ? state.units.find((e) => e.uid === u.targetUid) : undefined;
    const a = foe ? Math.atan2(foe.pos.y - u.pos.y, foe.pos.x - u.pos.x) : u.turretAngle;
    const gap = foe ? Math.max(u.radius, Math.hypot(foe.pos.x - u.pos.x, foe.pos.y - u.pos.y) - foe.radius * 0.9) : u.stats.attackRange;
    const X = (u.pos.x + Math.cos(a) * gap) * S, Z = (u.pos.y + Math.sin(a) * gap) * S, g = this.hf.at(X, Z);
    this.tmpB.set(X, foe ? g + Math.max(1.2, this.topOf(foe) * 0.45) : g + 2, Z);
    // 큰 적의 몸속에 묻히지 않도록 카메라 쪽으로 조금 당긴다
    if (foe) this.tmpB.addScaledVector(this.markV.subVectors(this.camera.position, this.tmpB).normalize(), foe.radius * S * 0.9);
    this.marks.add(look, this.tmpA, this.tmpB, col(def.projectile.color ?? '#ffd08a'), Math.max(0.7, Math.min(2.2, u.radius / 13)), isClose(def) ? cl?.delay ?? landDelay(def.id) : 0);
  }

  private detectEvents(state: BattleState): void {
    const next = this.aliveNext; next.clear();
    if (state.gone) for (const g of state.gone) this.hidden.add(g.uid); // 7.0 쓰러진 것이 아니라 합쳐지거나 실려 간 병력
    for (const u of state.units) {
      if (u.hp <= 0) continue;
      const def = unitById.get(u.defId);
      const air = !!def?.tags.includes('air');
      next.set(u.uid, { x: u.pos.x, y: u.pos.y, r: u.radius, bio: !!def && (def.tags.includes('bio') || (u.side === 'enemy' && !def.tags.some((t) => t === 'mech' || t === 'vehicle' || t === 'drone' || t === 'infantry' || t === 'structure'))), air, foot: this.L.towers && !!def?.tags.includes('infantry'), fall: this.L.towers && def ? fallOf(def) : undefined, tint: def?.projectile.color, dark: !!def?.id.startsWith('en_') });
      if (def && !this.looks.has(u.uid)) this.looks.set(u.uid, { look: shotLook(def), style: def.projectile.style, flight: FLIGHT[def.id] });
      // 포구 섬광이 새로 켜졌을 때 한 번
      const prev = this.muzzlePrev.get(u.uid) ?? 0;
      if (u.muzzleFlash > prev + 0.01 && def) {
        const big = def.projectile.style === 'shell' || (def.projectile.splashRadius ?? 0) > 0;
        this.units.muzzleOf(u, def, this.ground, this.tmpA);
        const gun = this.guns.get(u.uid); if (gun) { gun.at.copy(this.tmpA); gun.t = state.time; } else this.guns.set(u.uid, { at: this.tmpA.clone(), t: state.time });
        this.tmpB.set(Math.cos(u.turretAngle), 0, Math.sin(u.turretAngle));
        const look = shotLook(def);
        if (look === 'flame') this.breathe(state, u, def);
        else if (drawsMark(look)) this.strike(state, u, def, look);
        else if (FLIGHT[def.id]) this.flights.leave(FLIGHT[def.id], this.tmpA, this.tmpB, col(def.projectile.color ?? '#ffd08a'));
        else this.fx.muzzle(this.tmpA, this.tmpB, big, u.side === 'enemy' ? 0xff8a50 : 0xffb860);
      }
      this.muzzlePrev.set(u.uid, u.muzzleFlash);
    }
    for (const [uid, d] of this.alive) {
      if (next.has(uid) || this.hidden.has(uid)) continue;
      this.muzzlePrev.delete(uid);
      const X = d.x * S, Z = d.y * S;
      this.tmpA.set(X, this.hf.at(X, Z) + (d.air ? 6 : 0), Z);
      const size = Math.max(0.45, Math.min(2.2, d.r / 16));
      if (d.fall && d.fall !== 'blast' && d.fall !== 'beast') {
        this.falls.fall(d.fall, X, this.tmpA.y, Z, size, col(d.tint ?? '#cfe3ff'), d.dark);
      } else if (d.bio || d.fall === 'beast') {
        // 생물: 불꽃 대신 체액 튀김
        for (let i = 0; i < 12 * size; i++) {
          const a = Math.random() * 6.28;
          this.fx.smoke.add({ x: X, y: this.tmpA.y + 0.5, z: Z, vx: Math.cos(a) * 5 * size, vy: 2 + Math.random() * 4, vz: Math.sin(a) * 5 * size, drag: 3, life: 1 + Math.random(), s0: 1.2 * size, s1: 3.5 * size, r: 0.32, g: 0.2, b: 0.26, a: 0.8 });
        }
      } else {
        this.boom(this.tmpA, size, !d.air && !d.foot);
      }
    }
    // 바꿔 끼우기 (할당 없이)
    this.aliveNext = this.alive; this.alive = next;

    for (const q of state.particles) {
      if (this.seenParticles.has(q)) continue;
      this.seenParticles.add(q);
      if (q.kind === 'ring') continue;
      const X = q.pos.x * S, Z = q.pos.y * S, Y = this.hf.at(X, Z) + 0.8;
      const c = col(q.color);
      const life = q.maxLife;
      switch (q.kind) {
        case 'spark': case 'ember':
          this.fx.glow.add({ x: X, y: Y, z: Z, vx: q.vel.x * S, vy: 2 + Math.random() * 4, vz: q.vel.y * S, drag: 3, life, s0: Math.max(0.6, q.size * S * 3), s1: 0.3, r: c.r, g: c.g, b: c.b, a: 1.2 });
          break;
        case 'smoke':
          if (q.blow) break;
          if (this.L.towers && q.size > 24) {
            // 5.187 넓게 번지는 먼지: 한 조각이 너무 크면 땅에 박혀 밑동이 자로 자른 듯 끊긴다. 작은 조각 셋으로 나누고, 커지는 만큼 떠오르게 한다
            const s1 = Math.min(8.5, q.size * S * 2.2), s0 = s1 * 0.4, spread = q.size * S * 0.8, L2 = life * 1.4;
            for (let i = 0; i < 3; i++) {
              const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * spread, px = X + Math.cos(a) * d, pz = Z + Math.sin(a) * d;
              this.fx.smoke.add({ x: px, y: this.hf.at(px, pz) + s0 * 0.45 + Math.random(), z: pz, vx: q.vel.x * S + Math.cos(a) * 1.6, vy: (s1 - s0) * 0.62, vz: q.vel.y * S + Math.sin(a) * 1.6, drag: 0.9, rise: 0.5, life: L2 * (0.75 + Math.random() * 0.4), s0, s1, r: 0.42, g: 0.4, b: 0.38, a: 0.4 });
            }
            break;
          }
          this.fx.smoke.add({ x: X, y: Y, z: Z, vx: q.vel.x * S, vy: 1.2, vz: q.vel.y * S, drag: 1.2, rise: 0.5, life: life * 1.4, s0: Math.max(1, q.size * S * 2), s1: Math.max(3, q.size * S * 5), r: 0.42, g: 0.4, b: 0.38, a: 0.55 });
          break;
        case 'debris':
          this.fx.smoke.add({ x: X, y: Y, z: Z, vx: q.vel.x * S, vy: 3, vz: q.vel.y * S, drag: 2, life: life, s0: 0.6, s1: 1.6, r: 0.25, g: 0.23, b: 0.2, a: 0.8 });
          break;
        case 'flash':
          this.tmpA.set(X, Y + 1.5, Z);
          if (q.blow) { // 5.150.1 앞발·망치로 친 자리: 작게 번쩍이고 끝
            this.fx.flash(this.tmpA, 22, 0.1, c.getHex());
            this.fx.glow.add({ x: X, y: Y + 0.6, z: Z, life: 0.1, s0: 2, s1: Math.max(2.6, Math.min(5, q.size * S * 0.7)), r: c.r, g: c.g, b: c.b, a: 0.6 });
            break;
          }
          this.fx.flash(this.tmpA, 40 + q.size * 0.6, Math.min(0.3, life), c.getHex());
          { // 5.91 아주 큰 번쩍임(궁극기)은 크기를 묶고 옅게: 화면을 하얗게 덮어 병력이 안 보이던 것
            // 5.150.1 작은 폭발도 적을 통째로 하얗게 가리던 것: 폭발 넓이에 맞추어 줄인다
            const w = Math.min(44, q.size * S * 2.4);
            this.fx.glow.add({ x: X, y: Y + 0.5, z: Z, life: Math.min(0.25, life), s0: Math.max(2, w * 0.7), s1: Math.max(3, w), r: c.r, g: c.g, b: c.b, a: 1 / Math.max(1, w / 14) });
          }
          break;
      }
    }
  }

  private nSeg = 0;
  private beamC = new THREE.Color(); private markV = new THREE.Vector3(); private pale = new THREE.Color(1, 1, 1);
  /** 사격 줄기 하나: a→b, 색 c, 양 끝 밝기 ka·kb, 굵기 w(m). 카메라 쪽으로 넓은 면을 돌린다 */
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, c: THREE.Color, ka: number, kb: number, w: number): void {
    if (this.nSeg >= MAX_SEG) return;
    const o = this.camera.position;
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const vx = o.x - ax, vy = o.y - ay, vz = o.z - az;
    // 옆 방향 = 줄기 방향 × 시선 방향
    let sx = dy * vz - dz * vy, sy = dz * vx - dx * vz, sz = dx * vy - dy * vx;
    const l = Math.hypot(sx, sy, sz) || 1; const h = (w * this.L.shot) / 2 / l;
    sx *= h; sy *= h; sz *= h;
    const P = this.segPos, C = this.segCol, i = this.nSeg * 12;
    P[i] = ax - sx; P[i + 1] = ay - sy; P[i + 2] = az - sz;
    P[i + 3] = ax + sx; P[i + 4] = ay + sy; P[i + 5] = az + sz;
    P[i + 6] = bx - sx; P[i + 7] = by - sy; P[i + 8] = bz - sz;
    P[i + 9] = bx + sx; P[i + 10] = by + sy; P[i + 11] = bz + sz;
    for (let k = 0; k < 2; k++) { const j = i + k * 3; C[j] = c.r * ka; C[j + 1] = c.g * ka; C[j + 2] = c.b * ka; }
    for (let k = 2; k < 4; k++) { const j = i + k * 3; C[j] = c.r * kb; C[j + 1] = c.g * kb; C[j + 2] = c.b * kb; }
    this.nSeg++;
  }

  /** 5.150 가운데가 밝고 가장자리로 갈수록 사라지는 줄기: 가운데 줄에서 양옆으로 반쪽씩 */
  private soft(ax: number, ay: number, az: number, bx: number, by: number, bz: number, c: THREE.Color, ka: number, kb: number, w: number): void {
    for (const sg of [-1, 1]) {
      const i = this.nSeg * 12; this.seg(ax, ay, az, bx, by, bz, c, ka, kb, w * sg);
      if (this.nSeg * 12 === i) return;
      const P = this.segPos, C = this.segCol;
      // 첫 꼭짓점(a-)과 셋째(b-)를 가운데 줄로 옮기고, 바깥쪽 둘은 어둡게
      P[i] = ax; P[i + 1] = ay; P[i + 2] = az; P[i + 6] = bx; P[i + 7] = by; P[i + 8] = bz;
      for (const j of [i + 3, i + 9]) C[j] = C[j + 1] = C[j + 2] = 0;
    }
  }

  private zapC = new THREE.Color(0x5fe3ff);
  private zapBig = new THREE.Color(0xbff6ff);
  /** 드론 레이저: 쏜 병력의 드론 하나에서 적 몸통으로. 짧게 번쩍이고 맞은 자리에 작은 빛 */
  private drawZaps(state: BattleState): void {
    for (const z of state.droneZaps ?? []) {
      const k = 1 - (state.time - z.at) / 0.18;
      if (k <= 0) continue;
      const bx = z.bx * S, bz = z.by * S, by = this.hf.at(bx, bz) + 1.2;
      const spots = z.u !== undefined ? this.drones.spots.get(z.u) : undefined;
      let ax: number, ay: number, az: number;
      if (spots?.length) {
        const p = spots[Math.floor(z.at * 997) % spots.length];
        ax = p.x; ay = p.y; az = p.z;
      } else { ax = z.ax * S; az = z.ay * S; ay = this.hf.at(ax, az) + 3; }
      const c = z.big ? this.zapBig : this.zapC;
      this.seg(ax, ay, az, bx, by, bz, c, 2.4 * k, 3.2 * k, z.big ? 0.32 : 0.2);
      if (k > 0.6) this.fx.glow.add({ x: bx, y: by, z: bz, life: 0.06, s0: z.big ? 1.6 : 1, s1: 0.4, r: c.r, g: c.g, b: c.b, a: 1.1 });
    }
  }

  /** 탄 하나가 떠난 자리(포구)와 닿을 높이(노린 몸의 가운데). 처음 보일 때 한 번만 정한다 */
  private pathOf(state: BattleState, p: BattleState['projectiles'][number]): ShotPath {
    const d = p.def, X = p.from.x * S, Z = p.from.y * S, g = this.hf.at(X, Z), gun = d.fromY === undefined ? this.guns.get(p.ownerUid) : undefined;
    const foe = p.targetUid !== null ? state.units.find((u) => u.uid === p.targetUid) : undefined;
    const end = foe ? Math.max(0.8, this.topOf(foe) * 0.45) : 0.8, air = !!foe && !!this.alive.get(foe.uid)?.air;
    if (gun && state.time - gun.t < 0.4 && Math.hypot(gun.at.x - X, gun.at.z - Z) < 8) return { x: gun.at.x, y: Math.max(g + 0.6, gun.at.y), z: gun.at.z, end, air };
    return { x: X, y: g + (d.fromY ?? 1.6), z: Z, end, air };
  }

  private drawShots(state: BattleState, run: number): void {
    this.nSeg = 0;
    const seg = this.seg.bind(this); this.flights.begin(state.time);
    const next = this.shotsNext; next.clear();
    const before = this.paths, paths = this.pathsOld; this.pathsOld = before; this.paths = paths; paths.clear();
    for (const p of state.projectiles) {
      const d = p.def, own = this.looks.get(p.ownerUid);
      if (own && drawsMark(own.look) && own.style === d.style) continue; // 탄이 아닌 공격은 ShotMarks 가 그린다
      const color = d.color ?? (p.side === 'player' ? '#ffd08a' : '#ff8a5a');
      const c = col(color);
      const known = before.get(p.id), path = known ?? this.pathOf(state, p); paths.set(p.id, path);
      const fx = path.x, fz = path.z, fy = path.y;
      const x = p.pos.x * S, z = p.pos.y * S;
      const tx = p.target.x * S, tz = p.target.y * S;
      const dx = tx - fx, dz = tz - fz; const dist = Math.hypot(dx, dz) || 1;
      const ux = dx / dist, uz = dz / dist;
      const lift = d.arc ? Math.sin(p.progress * Math.PI) * dist * 0.22 : 0;
      const y = (fy - this.hf.at(fx, fz)) * (1 - p.progress) + path.end * p.progress + this.hf.at(x, z) + lift;
      if (!p.impacted) next.set(p.id, { x: p.target.x, y: p.target.y, splash: d.splashRadius ?? 0, style: d.style, color, end: (d.splashRadius ?? 0) > 0 && !path.air ? 0.8 : path.end, flight: own && own.style === d.style ? own.flight : undefined });
      if (d.orb) {
        // 꼭대기에서 떨어지는 불덩이: 겹친 빛 셋 + 불티 꼬리
        if (p.impacted) continue;
        const k = p.progress, oy = (h: number, q: number) => h * (1 - q * q) + 1.4 * q * q, Y = this.hf.at(x, z) + oy(d.fromY ?? 1.6, k), R = d.orb;
        const kb = Math.max(0, k - 0.09), yb = this.hf.at(x, z) + oy(d.fromY ?? 1.6, kb), L = Math.min(dist * 0.09, 5);
        seg(x - ux * L, yb, z - uz * L, x, Y, z, c, 0, 1.6, R * 0.5);
        this.fx.glow.add({ x, y: Y, z, life: 0.12, s0: R * 4, s1: R * 1.6, r: c.r, g: c.g, b: c.b, a: 0.8 });
        this.fx.glow.add({ x, y: Y, z, life: 0.1, s0: R * 2.2, s1: R * 0.8, r: 1, g: 0.95, b: 0.8, a: 1.4 });
        if (Math.random() < 0.8) this.fx.glow.add({ x: x - ux * R, y: Y, z: z - uz * R, life: 0.35, s0: R * 1.3, s1: 0.1, r: c.r, g: c.g, b: c.b, a: 0.7 });
        continue;
      }
      if (own?.flight?.way && own.style === d.style && (d.style === 'beam' || d.style === 'rail')) { // 5.155 광선 자리의 채찍·갈고리·물줄기
        next.delete(p.id);
        if (!known) {
          const g = this.hf.at(tx, tz), root = own.flight.way !== 'limb' || own.flight.body ? undefined : state.units.find((u) => u.uid === p.ownerUid); // 뿌리 채찍은 흔들리는 끝이 아니라 몸 한가운데서 뻗는다
          const from = root ? { x: root.pos.x * S, y: this.hf.at(root.pos.x * S, root.pos.y * S) + this.topOf(root) * 0.35, z: root.pos.y * S } : path;
          this.flights.strike(own.flight, from, tx, g + path.end, tz, p.id, g, c, (d.splashRadius ?? 0) / 60);
        }
        if (own.flight.way !== 'jet') continue;
      } else if (own?.flight && own.style === d.style) { // 5.151 던지고 뱉는 것은 제 모양으로
        if (!p.impacted) this.flights.fly(own.flight, x, own.flight.way === 'ground' ? this.hf.at(x, z) : y, z, dx, (d.arc ? Math.cos(p.progress * Math.PI) * Math.PI * dist * 0.22 : 0) + path.end - (fy - this.hf.at(fx, fz)), dz, c, state.time, p.id, seg, path);
        continue;
      }
      switch (d.style) {
        case 'bullet': case 'tracer': {
          const L = d.style === 'tracer' ? 2.2 : 1.2;
          seg(x - ux * L, y, z - uz * L, x, y, z, c, 0, 3, d.style === 'tracer' ? 0.22 : 0.16);
          break;
        }
        case 'shell': case 'grenade': {
          const L = 1.2;
          const yb = y - (d.arc ? Math.cos(p.progress * Math.PI) * 0.6 : 0);
          seg(x - ux * L, yb, z - uz * L, x, y, z, c, 0.4, 4, 0.4);
          if (Math.random() < 0.5) this.fx.glow.add({ x, y, z, life: 0.08, s0: 1.4, s1: 0.6, r: c.r, g: c.g, b: c.b, a: 1 });
          break;
        }
        case 'missile': {
          seg(x - ux * 1.4, y, z - uz * 1.4, x, y, z, c, 0.6, 3, 0.3);
          if (Math.random() < 0.7) this.fx.smoke.add({ x: x - ux, y, z: z - uz, vy: 0.3, drag: 1, life: 1.2, s0: 0.5, s1: 2.2, r: 0.7, g: 0.68, b: 0.64, a: 0.35 });
          this.fx.glow.add({ x, y, z, life: 0.05, s0: 1.2, s1: 0.8, r: 1, g: 0.7, b: 0.4, a: 1 });
          break;
        }
        case 'rail': {
          const L = d.linger ?? 0.14, W = d.beamWidth ?? 1;
          const a = p.impacted ? Math.max(0, Math.min(1, p.fade / L)) : Math.max(0, 1 - p.progress * 0.7);
          // 5.97 가는 심지 + 옅은 겉빛. 쏜 쪽은 흐리고 맞는 쪽이 밝다 (전에는 처음부터 끝까지 굵은 흰 막대였다)
          const ey = this.hf.at(x, z) + path.end, b = a * Math.min(W, 1.6);
          seg(fx, fy, fz, x, ey, z, c, 0.18 * b, 0.75 * b, (0.34 + 0.3 * a) * Math.max(1, W * 0.8));
          seg(fx, fy, fz, x, ey, z, c, 0.7 * b, 2.8 * b, 0.13 + 0.1 * a * W);
          break;
        }
        case 'beam': {
          if (this.jets.has(p.ownerUid)) { next.delete(p.id); break; } // 불길은 FlameJets 가 그린다
          const fl = (0.75 + 0.25 * Math.sin(this.lastT * 70 + p.id)) * (p.impacted ? Math.max(0, Math.min(1, p.fade / 0.14)) : 1);
          // 5.150 납작한 띠 하나이던 것을 가는 심지와 옅은 겉빛 두 겹으로. 굵기(beamWidth)도 이제 보인다
          const W = d.beamWidth ?? 1, ty = this.hf.at(tx, tz) + path.end;
          seg(fx, fy, fz, tx, ty, tz, this.beamC.copy(c).lerp(this.pale, 0.55), 1.6 * fl, 2.6 * fl, 0.15 * W);
          this.soft(fx, fy, fz, tx, ty, tz, c, 1.5 * fl, 2.2 * fl, 0.7 * W);
          this.soft(fx, fy, fz, tx, ty, tz, c, 0.4 * fl, 0.7 * fl, 2 * W);
          if (!known) {
            this.fx.glow.add({ x: tx, y: ty, z: tz, life: 0.18, s0: 2.6 * W, s1: 1 * W, r: c.r, g: c.g, b: c.b, a: 0.9 });
            for (let i = 0; i < 3; i++) this.fx.glow.add({ x: tx, y: ty, z: tz, vx: (Math.random() - 0.5) * 12, vy: 2 + Math.random() * 5, vz: (Math.random() - 0.5) * 12, drag: 4, life: 0.25, s0: 0.8, s1: 0.2, r: c.r, g: c.g, b: c.b, a: 1 });
          }
          break;
        }
      }
    }
    this.marks.update(run, this.camera, seg); this.flights.end();
    // 사라진(착탄한) 포탄 → 명중 효과
    for (const [id, s] of this.shots) {
      if (next.has(id)) continue;
      const X = s.x * S, Z = s.y * S;
      this.tmpA.set(X, this.hf.at(X, Z) + s.end, Z);
      if (s.flight && !(s.flight.burst === 'fire' && s.splash > 0)) {
        this.flights.burst(s.flight.burst, this.tmpA, this.hf.at(X, Z), col(s.color), s.splash / 60);
        if (s.splash > 0 && s.flight.burst === 'stone') { this.scars?.add(stampOf(X, Z, Math.min(1, s.splash / 80), s.end)); this.waves.reduce((a, b) => (b.done > a.done ? b : a)).start(X, Z, Math.min(0.9, s.splash / 80)); }
      } else if (s.splash > 0) this.boom(this.tmpA, Math.max(0.35, Math.min(1.3, s.splash / 60)), false);
      else if (s.style === 'beam' || s.style === 'rail') this.fx.spark(this.tmpA, col(s.color).getHex());
      else this.fx.glow.add({ x: X, y: this.tmpA.y, z: Z, life: 0.1, s0: 1.2, s1: 0.4, r: 1, g: 0.8, b: 0.5, a: 1 });
    }
    this.shotsNext = this.shots; this.shots = next;
  }

  private m4 = new THREE.Matrix4();
  private q4 = new THREE.Quaternion();
  private s4 = new THREE.Vector3();
  /** 떨어지는 포드: 높이 = (1-진행)^1.6 × 70m, 불꽃 꼬리, 착지하면 흙먼지 폭발 */
  private drawPods(state: BattleState, theme: RenderTheme): void {
    const list: Array<{ key: object; x: number; y: number; p: number; side: 'player' | 'enemy'; look: PodLook; sc: number; fly?: boolean }> = [];
    for (const d of state.drops) list.push({ key: d, x: d.pos.x, y: d.pos.y, p: Math.max(0, Math.min(1, 1 - (d.at - state.time) / d.total)), side: 'player', look: 'tech', sc: 1 });
    for (const e of state.effects) {
      if (e.done || e.effect.kind !== 'spawnUnits') continue;
      const delay = e.effect.delay ?? 0;
      if (delay <= 0 || e.elapsed >= delay) continue;
      list.push({ key: e, x: e.pos.x, y: e.pos.y, p: e.elapsed / delay, side: e.side, look: podLook(lookOf(e.sourceSkillId)), sc: 1 + Math.min(6, e.effect.count) * 0.09, fly: unitById.get(e.effect.unitId)?.tags.includes('air') });
    }
    const now = this.podsNow; now.clear();
    this.pods.begin(state.time);
    for (const d of list) {
      if (d.fly) continue; // 나는 병력은 껍데기 없이 제 날개로 온다
      now.set(d.key, d);
      const X = d.x * S, Z = d.y * S, g = this.hf.at(X, Z);
      const h = Math.pow(1 - d.p, 1.6) * 70;
      this.pods.falling(d.look, X, g + h, Z, d.sc);
      const cc = d.side === 'player' ? POD_TAIL[d.look] : col(theme.enemy);
      this.seg(X, g + h + 3, Z, X, g + h + 16, Z, cc, 4, 0, 1.1);
      this.fx.glow.add({ x: X, y: g + h + 3.2, z: Z, life: 0.08, s0: 2.6, s1: 1.2, r: cc.r, g: cc.g, b: cc.b, a: 1.2 });
      if (Math.random() < 0.5) this.fx.smoke.add({ x: X, y: g + h + 5, z: Z, vy: 1, drag: 1, life: 1.6, s0: 1, s1: 3.5, r: 0.7, g: 0.68, b: 0.64, a: 0.3 });
    }
    // 착지한 포드
    for (const [k, v] of this.podsSeen) {
      if (now.has(k)) continue;
      const d = k as { pos: Vec2 };
      const X = d.pos.x * S, Z = d.pos.y * S;
      if (v.look === 'tech') this.boom(this.tmpA.set(X, this.hf.at(X, Z), Z), 0.55, false);
      this.pods.land(v.look, X, this.hf.at(X, Z), Z, v.sc, state.time);
      for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28; this.fx.smoke.add({ x: X, y: this.hf.at(X, Z) + 0.3, z: Z, vx: Math.cos(a) * 9, vy: 0.5, vz: Math.sin(a) * 9, drag: 2.2, life: 2.2, s0: 1.5, s1: 6, r: 0.55, g: 0.48, b: 0.38, a: 0.45 }); }
    }
    this.podsNow = this.podsSeen; this.podsSeen = now;
    this.pods.end(state.time);
    this.segGeo.setDrawRange(0, this.nSeg * 6);
    upload(this.segGeo.attributes.position as THREE.BufferAttribute, this.nSeg * 4);
    upload(this.segGeo.attributes.color as THREE.BufferAttribute, this.nSeg * 4);
  }

  private readonly dugOf = (u: UnitState): number | undefined => this.units.dug.get(u.uid);

  dispose(): void {
    this.gone = true; this.canvas.removeEventListener('webglcontextrestored', this.relight);
    if (groundRingStyle.dug === this.dugOf) groundRingStyle.dug = undefined;
    this.scars?.dispose(); this.plantCold?.dispose();
    this.units.dispose();
    this.heroAura.dispose();
    this.genesis.dispose(); this.sinks?.dispose();
    for (const v of this.ultVfx) v.dispose();
    this.unshelve(); // 빼 둔 것도 함께 버린다
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
    });
    letGoFused();
    this.decalTex.dispose(); this.bake?.dispose();
    this.pipe.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    // 여러 판이 나눠 쓰는 재질·그림이 이 그리기 장치를 계속 가리킨다. 장치에서 이 판으로 이어진 줄을 끊지 않으면 판마다 통째로 남는다 (약 100MB)
    this.renderer.debug.onShaderError = null; this.scene.clear();
  }
}

