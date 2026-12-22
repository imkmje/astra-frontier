/**
 * 아레나 병사 그물 굽기: src/arena/hero/soldiers.ts 의 설계를 짓고, 멀리서 볼 크기에 맞게 세모 수를 줄여 한 덩이로 묶는다.
 *   node scripts/models/bakeArenaTroops.mjs [세모 수=5200]  →  public/assets3d/arena/troops.bin
 * 담는 것(병사마다): 자리·결·색(+빛)·거칠기와 쇠붙이·뼈 번호와 무게·면
 */
import fs from 'fs';
import * as THREE from 'three';
import { MeshoptSimplifier as MS } from 'meshoptimizer';
import { createServer } from 'vite';
const WANT = +(process.argv[2] ?? 5200), OUT = 'public/assets3d/arena/troops.bin';
/** 멀리서 보는 병사는 뼈 둘이면 넉넉하다 */
const two = (l) => { const [a, b] = l.sort((p, q) => q[1] - p[1]), k = a[1] + b[1]; return { j: [a[0], b[0]], w: [a[1] / k, b[1] / k] }; };
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const { readRig } = await vite.ssrLoadModule('/src/arena/hero/rig.ts'), { suitOf } = await vite.ssrLoadModule('/src/arena/hero/index.ts'), { SOLDIERS } = await vite.ssrLoadModule('/src/arena/hero/soldiers.ts'); await MS.ready;
  const raw = fs.readFileSync('public/assets3d/arena/rig.bin'), R = readRig(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)), head = {}, parts = []; let at = 0;
  const put = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), o = at; parts.push(b); at += b.length; const pad = (4 - at % 4) % 4; if (pad) { parts.push(Buffer.alloc(pad)); at += pad; } return [a.constructor.name, o, a.length]; };
  for (const id of Object.keys(SOLDIERS)) {
    const s = suitOf(R, id, 0.5), g = s.geo, A = g.attributes, ix = g.index ? Array.from(g.index.array) : [...Array(A.position.count).keys()], key = new Map(), V = [], I = [];
    for (const gr of g.groups) { const L = s.looks[gr.materialIndex], c = new THREE.Color(L.color), glow = L.kind === 'glow' ? Math.min(255, (L.glow ?? 2.4) * 50) : 0; for (let i = gr.start; i < gr.start + gr.count; i++) { const v = ix[i], ao = A.color ? A.color.getX(v) : 1, k = [A.position.getX(v).toFixed(3), A.position.getY(v).toFixed(3), A.position.getZ(v).toFixed(3), ...['getX', 'getY', 'getZ'].map((q) => Math.round(A.normal[q](v) * 3.4)), gr.materialIndex].join(); let n = key.get(k); if (n === undefined) { key.set(k, n = V.length); const q = glow ? 1 : Math.min(1.05, ao); V.push({ p: [A.position.getX(v), A.position.getY(v), A.position.getZ(v)], n: [A.normal.getX(v), A.normal.getY(v), A.normal.getZ(v)], c: [c.r * q, c.g * q, c.b * q], glow, s: [L.rough ?? 0.5, L.metal ?? 0], ...two([0, 1, 2, 3].map((e) => [A.skinIndex.getComponent(v, e), A.skinWeight.getComponent(v, e)])) }); } I.push(n); } }
    const P = Float32Array.from(V.flatMap((v) => v.p)), Q = Float32Array.from(V.flatMap((v) => [...v.n, ...v.c.map(Math.sqrt), v.glow / 255])); const [J, err] = MS.simplifyWithAttributes(Uint32Array.from(I), P, 3, Q, 7, [0.25, 0.25, 0.25, 1, 1, 1, 1], null, WANT * 3, 0.05, ['Prune']);
    const use = new Map(), idx = Uint16Array.from(J, (v) => { if (!use.has(v)) use.set(v, use.size); return use.get(v); }), W = [...use.keys()].map((v) => V[v]); if (W.length > 65535) throw new Error('점이 너무 많다'); const u8 = (x) => Math.max(0, Math.min(255, Math.round(x * 255)));
    head[id] = { pos: put(Int16Array.from(W.flatMap((v) => v.p.map((x) => Math.round(x * 12000))))), nor: put(Int8Array.from(W.flatMap((v) => v.n.map((x) => Math.round(x * 127))))), col: put(Uint8Array.from(W.flatMap((v) => [...v.c.map((x) => u8(Math.sqrt(Math.min(1, x)))), Math.round(v.glow)]))), srf: put(Uint8Array.from(W.flatMap((v) => v.s.map(u8)))), si: put(Uint8Array.from(W.flatMap((v) => v.j))), sw: put(Uint8Array.from(W.flatMap((v) => v.w.map(u8)))), ix: put(idx) };
    console.log(id, `세모 ${I.length / 3} → ${idx.length / 3}, 점 ${W.length}, 어긋남 ${err.toFixed(4)}`);
  }
  let js = Buffer.from(JSON.stringify(head)); if ((4 + js.length) % 4) js = Buffer.concat([js, Buffer.alloc(4 - (4 + js.length) % 4, 32)]); const n = Buffer.alloc(4); n.writeUInt32LE(js.length); fs.writeFileSync(OUT, Buffer.concat([n, js, ...parts])); console.log(OUT, (fs.statSync(OUT).size / 1024).toFixed(0) + ' KB');
} finally { await vite.close(); }
