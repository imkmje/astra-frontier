/**
 * 사람형 몸 굽기 (5단계 모델 다듬기 1단계): Quaternius 'Universal Animation Library' 1·2 (CC0) 의
 * 마네킹 몸과 동작을 게임에서 바로 쓸 작은 파일 하나로 만든다.
 *
 *   node scripts/models/bakeHumans.mjs <UAL1.glb> <UAL2.glb>   →  public/assets3d/humans/ual.bin
 *
 * 파일 안에 담는 것
 *  - 몸 한 벌: 줄인 마네킹 그물(정점 위치·뼈 번호·뼈 무게·면). 몸(M_Main)과 마디(M_Joints) 두 묶음
 *  - 뼈 24개의 '처음 자세 되돌리기' 행렬
 *  - 동작 묶음: 이름 → 자세 여러 장 (자세마다 뼈 24개의 위치·방향 행렬)
 * 게임은 이 파일을 한 번 읽고, 자세마다 뼈를 따라 정점을 옮겨(스키닝) 굳은 모형을 만든다.
 * 동작 원본 수십 MB 가 아니라 필요한 자세만 담으므로 파일이 작다.
 */
import fs from 'fs';
import path from 'path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier } from 'meshoptimizer';

globalThis.self = globalThis;
const [ual1, ual2] = process.argv.slice(2);
const OUT = path.resolve('public/assets3d/humans/ual.bin');

/** 게임에서 쓰는 뼈 (손가락·끝 뼈는 손·부모 뼈로 합친다) */
const BONES = ['root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head',
  'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r',
  'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r'];

/**
 * 동작 묶음: [이름, 고리 여부, 구간들]. 구간 = [원본 동작, 시작(0~1), 끝(0~1), 장 수].
 * 고리(걷기·숨쉬기)는 끝 장이 처음과 이어지도록 끝 시각을 빼고 고르게 나눈다.
 * 공격 6장은 frontierModels.swingAt 과 같은 뜻: 감기 · 휘두르는 중 · 맞는 순간 · 이어 휘두름 · 거두기 · 거의 제자리.
 * 그래서 '휘두르기' 동작의 뒷부분 4장 + '되돌아오기(_Rec)' 동작 2장을 이어 붙인다.
 */
const SETS = [
  ['rest', false, [['Idle_Loop', 0, 0, 1]]],
  ['walk', true, [['Walk_Loop', 0, 1, 8]]],
  ['jog', true, [['Jog_Fwd_Loop', 0, 1, 8]]],
  ['zwalk', true, [['Zombie_Walk_Fwd_Loop', 0, 1, 8]]],
  ['idle', true, [['Idle_Loop', 0, 1, 6]]],
  ['swordIdle', true, [['Sword_Idle', 0, 1, 6]]],
  ['zidle', true, [['Zombie_Idle_Loop', 0, 1, 6]]],
  ['slashLight', false, [['Sword_Light_A', 0.3, 1, 4], ['Sword_Light_A_Rec', 0.35, 0.85, 2]]],
  ['slashRegular', false, [['Sword_Regular_A', 0.25, 1, 4], ['Sword_Regular_A_Rec', 0.35, 0.85, 2]]],
  ['slashHeavy', false, [['Sword_Heavy_A', 0.3, 1, 4], ['Sword_Heavy_A_Rec', 0.35, 0.85, 2]]],
  ['hook', false, [['Melee_Hook', 0.1, 1, 4], ['Melee_Hook_Rec', 0.3, 0.9, 2]]],
  // 격투: 시각을 직접 고른다 (원본 동작의 0~1 위치)
  ['jab', false, [['Punch_Jab', [0.08, 0.22, 0.34, 0.42, 0.6, 0.88]]]],
  ['cross', false, [['Punch_Cross', [0.1, 0.24, 0.36, 0.46, 0.64, 0.9]]]],
  // 싸움 자세 숨쉬기: 잽 시작 직전 자세 근처를 조금씩 오간다
  ['guard', true, [['Punch_Jab', [0, 0.02, 0.04, 0.06, 0.04, 0.02]]]],
  ['scratch', false, [['Zombie_Scratch', 0.12, 0.6, 4], ['Zombie_Scratch', 0.75, 0.95, 2]]],
];

function load(f) {
  const buf = fs.readFileSync(f);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return new Promise((res, rej) => new GLTFLoader().parse(ab, '', res, rej));
}

const g1 = await load(ual1), g2 = await load(ual2);
const clips = new Map([...g1.animations, ...g2.animations].map((a) => [a.name, a]));
const scene = g1.scene;
const skinned = [];
scene.traverse((o) => { if (o.isSkinnedMesh) skinned.push(o); });
const skel = skinned[0].skeleton;
const boneIdx = new Map(skel.bones.map((b, i) => [b.name, i]));
/** 원본 뼈 → 게임 뼈 번호 (가장 가까운 조상 중 BONES 에 있는 것) */
const remap = skel.bones.map((b) => {
  let o = b;
  while (o && !BONES.includes(o.name)) o = o.parent;
  return o ? BONES.indexOf(o.name) : 0;
});

// ── 몸 그물: 묶음별로 정점 합치기 → 줄이기
const parts = [];
for (const sm of skinned) {
  let geo = sm.geometry.clone();
  for (const k of Object.keys(geo.attributes)) if (!['position', 'skinIndex', 'skinWeight'].includes(k)) geo.deleteAttribute(k);
  // 뼈 번호를 게임 뼈로 바꾸고 같은 뼈 무게는 더한다 (그래야 정점 합치기가 잘 된다)
  const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const nI = new Uint8Array(si.count * 4), nW = new Float32Array(si.count * 4);
  for (let i = 0; i < si.count; i++) {
    const acc = new Map();
    for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w <= 0) continue; const b = remap[si.getComponent(i, c)]; acc.set(b, (acc.get(b) ?? 0) + w); }
    const top = [...acc].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = top.reduce((s, [, w]) => s + w, 0) || 1;
    top.forEach(([b, w], c) => { nI[i * 4 + c] = b; nW[i * 4 + c] = Math.round((w / sum) * 255) / 255; });
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(nI, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(nW, 4));
  geo = mergeVertices(geo, 1e-4);
  parts.push({ name: sm.material.name, geo });
}

await MeshoptSimplifier.ready;
const RATIO = { M_Main: 0.32, M_Joints: 0.22 };
const pos = [], sI = [], sW = [], idx = [], groups = [];
for (const { name, geo } of parts) {
  const P = geo.attributes.position.array;
  const src = new Uint32Array(geo.index.array);
  const target = Math.floor((src.length * (RATIO[name] ?? 0.3)) / 3) * 3;
  const [dst] = MeshoptSimplifier.simplify(src, new Float32Array(P), 3, target, 0.01, ['LockBorder']);
  // 쓰는 정점만 남기기
  const used = new Map(); const base = pos.length / 3;
  for (const v of dst) {
    if (!used.has(v)) {
      used.set(v, base + used.size);
      pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
      for (let c = 0; c < 4; c++) { sI.push(geo.attributes.skinIndex.array[v * 4 + c]); sW.push(Math.round(geo.attributes.skinWeight.array[v * 4 + c] * 255)); }
    }
  }
  groups.push([idx.length, dst.length]);
  for (const v of dst) idx.push(used.get(v));
  console.log(name, 'faces', src.length / 3, '→', dst.length / 3, 'verts', used.size);
}

// ── 처음 자세 되돌리기 행렬: 게임 뼈 기준 (원본의 boneInverses 를 그대로)
const invBind = new Float32Array(BONES.length * 16);
BONES.forEach((n, i) => skel.boneInverses[boneIdx.get(n)].toArray(invBind, i * 16));
// 몸 그물 자체의 위치·방향(bindMatrix)도 함께 넣어 둔다
const bindM = skinned[0].bindMatrix.clone();

// ── 동작 묶음 굽기
const mixer = new THREE.AnimationMixer(scene);
const setFrames = [];
for (const [name, loop, segs] of SETS) {
  const n = segs.reduce((t, sg) => t + (Array.isArray(sg[1]) ? sg[1].length : sg[3]), 0);
  const arr = new Float32Array(n * BONES.length * 16);
  let f = 0;
  for (const sg of segs) {
    const [clipName, a, b, cnt0] = sg;
    const times = Array.isArray(a) ? a : null;
    const cnt = times ? times.length : cnt0;
    const clip = clips.get(clipName);
    if (!clip) throw new Error('동작 없음: ' + clipName);
    mixer.stopAllAction(); mixer.uncacheRoot(scene);
    mixer.clipAction(clip).reset().play();
    for (let k = 0; k < cnt; k++, f++) {
      const u = times ? times[k] : cnt === 1 ? a : loop ? a + ((b - a) * k) / cnt : a + ((b - a) * k) / (cnt - 1);
      mixer.setTime(u * clip.duration);
      scene.updateMatrixWorld(true);
      BONES.forEach((bn, i) => skel.bones[boneIdx.get(bn)].matrixWorld.toArray(arr, (f * BONES.length + i) * 16));
    }
  }
  setFrames.push({ name, n, data: arr });
}

// ── 파일 쓰기: [머리말 길이 u32][머리말 JSON][4바이트 맞춤][자료들]
const blobs = []; let off = 0;
const add = (key, typed) => { const pad = (4 - (off % 4)) % 4; off += pad; blobs.push({ pad, typed }); const e = { key, type: typed.constructor.name, off, len: typed.length }; off += typed.byteLength; return e; };
const entries = [
  add('pos', new Float32Array(pos)),
  add('skinIndex', new Uint8Array(sI)),
  add('skinWeight', new Uint8Array(sW)),
  add('index', new Uint16Array(idx)),
  add('invBind', invBind),
  add('bindMatrix', new Float32Array(bindM.toArray())),
  ...setFrames.map((s) => add('set:' + s.name, s.data)),
];
const header = Buffer.from(JSON.stringify({ v: 1, bones: BONES, groups, sets: Object.fromEntries(setFrames.map((s) => [s.name, s.n])), entries }));
const headLen = Buffer.alloc(4); headLen.writeUInt32LE(header.length);
const headPad = Buffer.alloc((4 - ((4 + header.length) % 4)) % 4);
const body = [];
for (const { pad, typed } of blobs) { body.push(Buffer.alloc(pad)); body.push(Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength)); }
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, Buffer.concat([headLen, header, headPad, ...body]));
console.log('verts', pos.length / 3, 'faces', idx.length / 3, '→', OUT, fs.statSync(OUT).size, 'bytes');
