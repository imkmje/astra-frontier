/**
 * 아레나 영웅의 뼈대·몸·동작 굽기. 원본: Quaternius 'Universal Animation Library' 1·2 (CC0, opengameart.org 배포본)
 *   node scripts/models/bakeArenaRig.mjs <1편.glb> <2편.glb> <여자 몸.glb>  →  public/assets3d/arena/rig.bin
 * 담는 것: 뼈 나무(처음 자세), 몸 그물 둘(남·여), 동작(뼈마다 회전 + 골반 자리, 1초 30장).
 * 1편은 뼈 이름과 뼈 축이 달라서, '처음 자세에서 얼마나 돌았나'를 재어 2편 뼈대로 옮긴다.
 */
import fs from 'fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
globalThis.self = globalThis;
const load = (f) => { const b = fs.readFileSync(f); return new Promise((ok, no) => new GLTFLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '', ok, no)); };
const [f1, f2, f3] = process.argv.slice(2), [g1, g2, g3] = await Promise.all([f1, f2, f3].map(load));
const FPS = 30, OUT = 'public/assets3d/arena/rig.bin';
const skins = (g) => { const l = []; g.scene.updateMatrixWorld(true); g.scene.traverse((o) => o.isSkinnedMesh && l.push(o)); return l; };
const S2 = skins(g2), sk2 = S2[0].skeleton, S1 = skins(g1), sk1 = S1[0].skeleton;
const NAMES = sk2.bones.map((b) => b.name).filter((n) => !/leaf/.test(n)), idx2 = new Map(sk2.bones.map((b, i) => [b.name, i]));
const FINGER = /index|middle|ring|pinky|thumb/;
/** 2편 이름 → 1편 이름 */
const old = (n) => { const s = n.match(/_([lr])$/)?.[1].toUpperCase(), b = n.replace(/_[lr]$/, '');
  const M = { root: 'root', pelvis: 'DEF-hips', spine_01: 'DEF-spine001', spine_02: 'DEF-spine002', spine_03: 'DEF-spine003', neck_01: 'DEF-neck', Head: 'DEF-head' }; if (M[b]) return M[b];
  const L = { clavicle: 'shoulder', upperarm: 'upper_arm', lowerarm: 'forearm', hand: 'hand', thigh: 'thigh', calf: 'shin', foot: 'foot', ball: 'toe' }; if (L[b]) return `DEF-${L[b]}${s}`;
  const f = b.match(/^(\w+)_0(\d)$/); return `DEF-${f[1] === 'thumb' ? 'thumb' : `f_${f[1]}`}0${f[2]}${s}`; };
const bindW = (sk, i) => sk.boneInverses[i].clone().invert();
const rot = (m) => { const q = new THREE.Quaternion(); m.decompose(new THREE.Vector3(), q, new THREE.Vector3()); return q; }, at = (m) => new THREE.Vector3().setFromMatrixPosition(m);
const idx1 = new Map(sk1.bones.map((b, i) => [b.name, i])); let worst = 0;
for (const n of NAMES) { if (n === 'root') continue; const i = idx1.get(old(n)); if (i === undefined) throw new Error(`${n} ${old(n)}: ${[...idx1.keys()].slice(0, 9)}`); worst = Math.max(worst, at(bindW(sk1, i)).distanceTo(at(bindW(sk2, idx2.get(n))))); }
console.log('두 뼈대의 처음 자리 차이(가장 큰 값, m):', worst.toFixed(4));
// 뼈 나무: 처음 자세의 부모 기준 자리와 회전
const parent = NAMES.map((n) => { let p = sk2.bones[idx2.get(n)].parent; while (p && !NAMES.includes(p.name)) p = p.parent; return p ? NAMES.indexOf(p.name) : -1; });
const W = NAMES.map((n) => bindW(sk2, idx2.get(n))), restP = [], restQ = [];
NAMES.forEach((_, i) => { const m = parent[i] < 0 ? W[i].clone() : W[parent[i]].clone().invert().multiply(W[i]); restP.push(...at(m).toArray()); restQ.push(...rot(m).toArray()); });

/** [이름, 어느 편, 원본 이름, 시작, 끝(초, 없으면 끝까지), 고리] */
const CLIPS = [
  ['idle', 1, 'Idle_Loop', 0, 0, 1], ['swordIdle', 1, 'Sword_Idle', 0, 0, 1], ['shieldIdle', 2, 'Idle_Shield_Loop', 0, 0, 1], ['zombieIdle', 2, 'Zombie_Idle_Loop', 0, 0, 1], ['spellIdle', 1, 'Spell_Simple_Idle_Loop', 0, 0, 1],
  ['walk', 1, 'Walk_Loop', 0, 0, 1], ['jog', 1, 'Jog_Fwd_Loop', 0, 0, 1], ['sprint', 1, 'Sprint_Loop', 0, 0, 1], ['stalk', 2, 'Zombie_Walk_Fwd_Loop', 0, 0, 1], ['crouchWalk', 1, 'Crouch_Fwd_Loop', 0, 0, 1],
  ['slashA', 2, 'Sword_Regular_A'], ['slashAr', 2, 'Sword_Regular_A_Rec'], ['slashB', 2, 'Sword_Regular_B'], ['slashBr', 2, 'Sword_Regular_B_Rec'], ['slashC', 2, 'Sword_Regular_C'], ['swordDash', 2, 'Sword_Dash_RM'], ['chop', 2, 'TreeChopping_Loop'],
  ['jab', 1, 'Punch_Jab'], ['cross', 1, 'Punch_Cross'], ['hook', 2, 'Melee_Hook'], ['hookr', 2, 'Melee_Hook_Rec'], ['throw', 2, 'OverhandThrow'], ['scratch', 2, 'Zombie_Scratch'],
  ['spellIn', 1, 'Spell_Simple_Enter'], ['spellShoot', 1, 'Spell_Simple_Shoot'], ['shoot', 1, 'Pistol_Shoot'], ['aim', 1, 'Pistol_Aim_Neutral'], ['shieldHit', 2, 'Shield_OneShot'],
  ['jumpUp', 2, 'NinjaJump_Start'], ['jumpAir', 2, 'NinjaJump_Idle_Loop', 0, 0, 1], ['jumpLand', 2, 'NinjaJump_Land'], ['roar', 2, 'Chest_Open'], ['kneel', 1, 'Fixing_Kneeling', 0, 1.6], ['roll', 1, 'Roll'],
  ['death', 1, 'Death01'], ['hit', 1, 'Hit_Chest'], ['knock', 2, 'Hit_Knockback'], ['swim', 1, 'Swim_Fwd_Loop', 0, 0, 1],
];
const mix = [null, new THREE.AnimationMixer(g1.scene), new THREE.AnimationMixer(g2.scene)], G = [null, g1, g2], q = new THREE.Quaternion(), out = [], fingers = {};
for (const [name, lib, src, a = 0, b = 0, loop = 0] of CLIPS) {
  const clip = G[lib].animations.find((c) => c.name === src); if (!clip) throw new Error('동작 없음 ' + src);
  const m = mix[lib]; m.stopAllAction(); m.uncacheRoot(G[lib].scene); m.clipAction(clip).play();
  const end = b || clip.duration, n = Math.max(2, Math.round((end - a) * FPS) + (loop ? 0 : 1)), body = NAMES.filter((x) => !FINGER.test(x) && x !== 'root'), Q = new Int16Array(n * body.length * 4), P = new Float32Array(n * 3);
  for (let f = 0; f < n; f++) {
    m.setTime(Math.min(clip.duration - 1e-4, a + (end - a) * f / (loop ? n : n - 1))); G[lib].scene.updateMatrixWorld(true);
    const world = NAMES.map((x) => {
      if (lib === 2) return rot(sk2.bones[idx2.get(x)].matrixWorld);
      const i = idx1.get(old(x)); if (i === undefined || x === 'root') return rot(W[NAMES.indexOf(x)]);
      return rot(sk1.bones[i].matrixWorld).multiply(rot(bindW(sk1, i)).invert()).multiply(rot(W[NAMES.indexOf(x)]));   // 처음 자세에서 돈 만큼
    });
    const loc = (x) => { const i = NAMES.indexOf(x); return q.copy(world[parent[i]] ?? new THREE.Quaternion()).invert().multiply(world[i]).normalize(); };
    body.forEach((x, k) => { loc(x); const s = q.w < 0 ? -1 : 1; [q.x, q.y, q.z, q.w].forEach((v, c) => { Q[(f * body.length + k) * 4 + c] = Math.round(v * s * 32767); }); });
    at(lib === 2 ? sk2.bones[idx2.get('pelvis')].matrixWorld : sk1.bones[idx1.get('DEF-hips')].matrixWorld).toArray(P, f * 3);
    // 손 모양 둘: 쥔 손(칼) · 편 손
    if (f === 0 && (name === 'swordIdle' || name === 'idle')) fingers[name === 'idle' ? 'open' : 'fist'] = NAMES.filter((x) => FINGER.test(x)).map((x) => loc(x).toArray().map((v) => +v.toFixed(4)));
  }
  out.push({ name, n, loop, sec: end - a, Q, P });
}
// 몸 그물: 이음 묶음도 하나로. 자리는 처음 자세의 실제 좌표
const blobs = []; let off = 0; const add = (t) => { off += (4 - off % 4) % 4; const e = [t.constructor.name, off, t.length]; blobs.push([off, t]); off += t.byteLength; return e; };
const meshes = {};
for (const [key, g] of [['m', g2], ['f', g3]]) {
  const list = skins(g), geo = [];
  for (const s of list) {
    const o = new THREE.BufferGeometry(), sk = s.skeleton, n = s.geometry.attributes.position.count, si = s.geometry.attributes.skinIndex, sw = s.geometry.attributes.skinWeight, I = new Uint8Array(n * 4), Wt = new Uint8Array(n * 4);
    const re = sk.bones.map((b) => { while (b && !NAMES.includes(b.name)) b = b.parent; return b ? NAMES.indexOf(b.name) : 0; });
    for (let i = 0; i < n; i++) { const m = new Map(); for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > 0) { const b = re[si.getComponent(i, c)]; m.set(b, (m.get(b) ?? 0) + w); } }
      let left = 255; const t = [...m].sort((x, y) => y[1] - x[1]), sum = t.reduce((x, y) => x + y[1], 0); t.forEach(([b, w], c) => { const v = c === t.length - 1 ? left : Math.min(left, Math.round(w / sum * 255)); left -= v; I[i * 4 + c] = b; Wt[i * 4 + c] = v; }); }
    o.setAttribute('position', s.geometry.attributes.position.clone().applyMatrix4(s.bindMatrix)); o.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); o.setAttribute('skinWeight', new THREE.BufferAttribute(Wt, 4)); o.setIndex(s.geometry.index);
    geo.push(mergeVertices(o, 1e-4));
  }
  const box = new THREE.Box3(); for (const o of geo) { o.computeBoundingBox(); box.union(o.boundingBox); }
  const lo = box.min, sz = box.getSize(new THREE.Vector3()), quant = (p) => Uint16Array.from({ length: p.count * 3 }, (_, i) => Math.round((p.array[i] - lo.getComponent(i % 3)) / sz.getComponent(i % 3) * 65535));
  meshes[key] = { lo: lo.toArray(), size: sz.toArray(), parts: geo.map((o) => ({ pos: add(quant(o.attributes.position)), si: add(o.attributes.skinIndex.array), sw: add(o.attributes.skinWeight.array), ix: add(Uint16Array.from(o.index.array)) })) };
  console.log(key, '키', sz.y.toFixed(2), geo.map((o) => `점 ${o.attributes.position.count} 면 ${o.index.count / 3}`).join(' · '));
  // 여자 몸의 뼈 자리
  if (key === 'f') meshes[key].rest = NAMES.map((n) => { const i = list[0].skeleton.bones.findIndex((b) => b.name === n); return at(bindW(list[0].skeleton, i)).toArray().map((v) => +v.toFixed(5)); });
}
const head = Buffer.from(JSON.stringify({ bones: NAMES, parent, restP: restP.map((v) => +v.toFixed(6)), restQ: restQ.map((v) => +v.toFixed(6)), fingers, meshes, body: NAMES.filter((x) => !FINGER.test(x) && x !== 'root'), clips: out.map((c) => ({ name: c.name, n: c.n, loop: c.loop, sec: +c.sec.toFixed(4), q: add(c.Q), p: add(c.P) })) }));
const base = 4 + head.length + (4 - (4 + head.length) % 4) % 4, buf = Buffer.alloc(base + off); buf.writeUInt32LE(head.length); head.copy(buf, 4);
for (const [o, t] of blobs) Buffer.from(t.buffer, t.byteOffset, t.byteLength).copy(buf, base + o);
fs.writeFileSync(OUT, buf); console.log(out.length, '동작 →', OUT, buf.length);
