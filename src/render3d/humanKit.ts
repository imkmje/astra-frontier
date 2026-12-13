/**
 * 사람형 몸 (5.0 모델 다듬기): Quaternius 'Universal Animation Library' 1·2 (CC0) 의 마네킹 몸과 동작.
 * scripts/models/bakeHumans.mjs 가 원본(수십 MB)에서 필요한 자세만 뽑아 ual.bin(약 180KB) 하나로 구워 둔다.
 * 여기서는 그 파일을 읽어, 자세 한 장마다 뼈를 따라 정점을 옮겨(스키닝) 굳은 몸 모형을 만든다.
 * 영웅 모델은 이 몸 위에 가면·칼날·뼈 가시 같은 장식을 뼈 위치에 붙여 완성한다.
 * 파일을 못 읽으면(또는 시험 환경) hasHumans() 가 거짓 → 예전 모델을 그대로 쓴다.
 */
import * as THREE from 'three';

interface Entry { key: string; type: string; off: number; len: number }
interface Data {
  bones: string[];
  groups: Array<[number, number]>;
  sets: Record<string, number>;
  pos: Float32Array; skinIndex: Uint8Array; skinWeight: Uint8Array; index: Uint16Array;
  invBind: Float32Array; bindMatrix: THREE.Matrix4;
  frames: Map<string, Float32Array>;
}

let data: Data | null = null;
let loading: Promise<void> | null = null;

/** 파일 내용을 읽어 등록한다 (시험에서는 파일을 직접 읽어 넣는다) */
export function registerHumans(buf: ArrayBuffer): void {
  const dv = new DataView(buf);
  const hl = dv.getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))) as { bones: string[]; groups: Array<[number, number]>; sets: Record<string, number>; entries: Entry[] };
  const start = 4 + hl + ((4 - ((4 + hl) % 4)) % 4);
  const T: Record<string, { new(b: ArrayBuffer, o: number, l: number): ArrayLike<number> }> = { Float32Array, Uint8Array, Uint16Array };
  const get = (k: string) => { const e = head.entries.find((x) => x.key === k)!; return new T[e.type](buf, start + e.off, e.len); };
  const frames = new Map<string, Float32Array>();
  for (const e of head.entries) if (e.key.startsWith('set:')) frames.set(e.key.slice(4), get(e.key) as Float32Array);
  data = {
    bones: head.bones, groups: head.groups, sets: head.sets,
    pos: get('pos') as Float32Array, skinIndex: get('skinIndex') as Uint8Array, skinWeight: get('skinWeight') as Uint8Array,
    index: get('index') as Uint16Array, invBind: get('invBind') as Float32Array,
    bindMatrix: new THREE.Matrix4().fromArray(get('bindMatrix') as Float32Array), frames,
  };
  poseCache.clear(); shapeCache.clear();
}

/** 전투 시작 전에 한 번 불러 둔다. 실패하면 예전 모델을 쓴다 */
export function loadHumans(base: string): Promise<void> {
  // ?oldmodels : 예전 모델과 견줘 보기
  if (data || (typeof location !== 'undefined' && new URLSearchParams(location.search).has('oldmodels'))) return Promise.resolve();
  loading ??= fetch(`${base}humans/ual.bin`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); })
    .then(registerHumans).catch((e) => { console.warn('[3D] 사람형 몸을 못 불러옴', e); loading = null; });
  return loading;
}

export function hasHumans(): boolean { return data !== null; }

/** 굳힌 자세 한 장: 몸 형상(몸·마디 두 묶음)과 뼈 행렬 (모두 마네킹 공간: 위 +y, 앞 +z, 키 약 1.83) */
export interface HumanPose {
  /** 몸(0)·마디(1) 형상: 재질이 달라 따로 준다 */
  geos: THREE.BufferGeometry[];
  bone(name: string): THREE.Matrix4;
  /** 뼈 위치 (마네킹 공간) */
  at(name: string): THREE.Vector3;
}

const poseCache = new Map<string, { pos: Float32Array; bones: THREE.Matrix4[] }>();

/**
 * 몸매: 뼈 이름 → 굵기 배수. 숫자 하나는 뼈 둘레를 고르게, [옆, 앞뒤] 는 몸통처럼 세로 뼈를 옆·앞뒤 따로.
 * 예: 근육질 격투가는 어깨·가슴·팔을 키우고 허리는 줄인다 (역삼각).
 */
export interface BodyShape { id: string; k: Record<string, number | [number, number]> }
/** 뼈마다 굵기를 잴 축: 이 뼈에서 다음 뼈까지의 선분 */
const CHILD: Record<string, string> = {
  pelvis: 'spine_01', spine_01: 'spine_02', spine_02: 'spine_03', spine_03: 'neck_01', neck_01: 'Head',
  clavicle_l: 'upperarm_l', upperarm_l: 'lowerarm_l', lowerarm_l: 'hand_l', clavicle_r: 'upperarm_r', upperarm_r: 'lowerarm_r', lowerarm_r: 'hand_r',
  thigh_l: 'calf_l', calf_l: 'foot_l', thigh_r: 'calf_r', calf_r: 'foot_r',
};
const shapeCache = new Map<string, Float32Array>();
/** 처음 자세의 정점을 몸매대로 부풀리거나 줄인다 (자세를 만들기 전에 한 번) */
function shaped(D: Data, sh: BodyShape): Float32Array {
  const hit = shapeCache.get(sh.id);
  if (hit) return hit;
  const bw = D.bindMatrix, bwi = bw.clone().invert();
  const P = D.bones.map((_, i) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(D.invBind, i * 16).invert()));
  const seg = D.bones.map((n) => { const c = CHILD[n]; const j = c ? D.bones.indexOf(c) : -1; return j >= 0 ? P[j] : null; });
  const K = D.bones.map((n) => { const k = sh.k[n] ?? 1; return typeof k === 'number' ? [k, k] : k; });
  const V = D.pos.length / 3, out = new Float32Array(V * 3);
  const v = new THREE.Vector3(), q = new THREE.Vector3(), d = new THREE.Vector3(), acc = new THREE.Vector3(), ab = new THREE.Vector3();
  for (let i = 0; i < V; i++) {
    v.set(D.pos[i * 3], D.pos[i * 3 + 1], D.pos[i * 3 + 2]).applyMatrix4(bw); acc.set(0, 0, 0);
    let wsum = 0;
    for (let c = 0; c < 4; c++) {
      const w = D.skinWeight[i * 4 + c] / 255; if (w <= 0) continue;
      const b = D.skinIndex[i * 4 + c], a = P[b], e = seg[b];
      // 뼈 선분 위의 가장 가까운 점 q → 거기서 정점까지(d)를 배수만큼 늘린다
      if (e) { ab.subVectors(e, a); const t = Math.min(1, Math.max(0, d.subVectors(v, a).dot(ab) / ab.lengthSq())); q.copy(a).addScaledVector(ab, t); } else q.copy(a);
      d.subVectors(v, q);
      const [kx, kz] = K[b];
      const vertical = e ? Math.abs(ab.y) / ab.length() > 0.7 : false;
      if (vertical) { d.x *= kx; d.z *= kz; } else d.multiplyScalar(kx);
      acc.addScaledVector(q.add(d), w); wsum += w;
    }
    acc.multiplyScalar(1 / (wsum || 1)).applyMatrix4(bwi);
    out[i * 3] = acc.x; out[i * 3 + 1] = acc.y; out[i * 3 + 2] = acc.z;
  }
  shapeCache.set(sh.id, out);
  return out;
}

/** 동작 묶음의 장 수 (없으면 0) */
export function setFrames(set: string): number { return data?.sets[set] ?? 0; }

/**
 * 동작 묶음 set 의 frame 번째 자세. 장 사이 값(소수)을 주면 앞뒤 장의 뼈를 섞는다(고리 동작은 끝에서 처음으로 이어짐).
 * 형상은 매번 새로 만든다 (호출한 쪽이 합치거나 버린다).
 */
export function humanPose(set: string, frame: number, loop = true, shape?: BodyShape): HumanPose | null {
  const D = data;
  if (!D) return null;
  const n = D.sets[set];
  if (!n) return null;
  const key = `${set}|${frame.toFixed(3)}|${loop ? 1 : 0}|${shape?.id ?? ''}`;
  let c = poseCache.get(key);
  if (!c) {
    const fr = D.frames.get(set)!, NB = D.bones.length;
    const f0 = Math.floor(frame), u = frame - f0;
    const a = loop ? ((f0 % n) + n) % n : Math.min(n - 1, Math.max(0, f0));
    const b = loop ? (a + 1) % n : Math.min(n - 1, a + 1);
    const bones: THREE.Matrix4[] = [];
    const pa = new THREE.Vector3(), qa = new THREE.Quaternion(), sa = new THREE.Vector3();
    const pb = new THREE.Vector3(), qb = new THREE.Quaternion(), sb = new THREE.Vector3();
    for (let i = 0; i < NB; i++) {
      const ma = new THREE.Matrix4().fromArray(fr, (a * NB + i) * 16);
      if (u > 1e-4 && b !== a) {
        ma.decompose(pa, qa, sa);
        new THREE.Matrix4().fromArray(fr, (b * NB + i) * 16).decompose(pb, qb, sb);
        ma.compose(pa.lerp(pb, u), qa.slerp(qb, u), sa.lerp(sb, u));
      }
      bones.push(ma);
    }
    // 뼈별 옮김 행렬 = 지금 뼈 × 처음 자세 되돌리기 × 몸 놓인 자리
    const skin = bones.map((m, i) => m.clone().multiply(new THREE.Matrix4().fromArray(D.invBind, i * 16)).multiply(D.bindMatrix));
    const base = shape ? shaped(D, shape) : D.pos;
    const V = base.length / 3, out = new Float32Array(V * 3);
    const v = new THREE.Vector3(), acc = new THREE.Vector3(), tmp = new THREE.Vector3();
    for (let i = 0; i < V; i++) {
      v.set(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]); acc.set(0, 0, 0);
      for (let k = 0; k < 4; k++) {
        const w = D.skinWeight[i * 4 + k] / 255;
        if (w > 0) acc.addScaledVector(tmp.copy(v).applyMatrix4(skin[D.skinIndex[i * 4 + k]]), w);
      }
      out[i * 3] = acc.x; out[i * 3 + 1] = acc.y; out[i * 3 + 2] = acc.z;
    }
    c = { pos: out, bones };
    if (poseCache.size > 400) poseCache.clear();
    poseCache.set(key, c);
  }
  const geos = D.groups.map(([s, len]) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(c!.pos.slice(), 3));
    geo.setIndex(new THREE.BufferAttribute(D.index.slice(s, s + len), 1));
    geo.computeVertexNormals();
    return geo;
  });
  const C = c;
  const bone = (name: string) => C.bones[Math.max(0, D.bones.indexOf(name))];
  return { geos, bone, at: (name) => new THREE.Vector3().setFromMatrixPosition(bone(name)) };
}

/**
 * 영웅 자세 번호(ph) → 동작 묶음과 장. 걷기 0~1 · 공격 ATTACK_POSE+i/6 · 숨쉬기 IDLE_POSE+i/6 · 서 있기 -1
 */
export function heroFrame(ph: number, walk: string, attack: string, idle: string, ATTACK_POSE: number, IDLE_POSE: number): { set: string; f: number; loop: boolean } {
  if (ph >= IDLE_POSE && ph < IDLE_POSE + 1) return { set: idle, f: (ph - IDLE_POSE) * (data?.sets[idle] ?? 6), loop: true };
  if (ph >= ATTACK_POSE && ph < IDLE_POSE) return { set: attack, f: Math.round((ph - ATTACK_POSE) * (data?.sets[attack] ?? 6)), loop: false };
  if (ph >= 0 && ph < 1) return { set: walk, f: ph * (data?.sets[walk] ?? 8), loop: true };
  return { set: idle, f: 0, loop: true };
}
