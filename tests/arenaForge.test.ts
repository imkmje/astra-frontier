import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { describe, expect, it } from 'vitest';
import { crate, freight, uncrate } from '../src/arena/hero/cargo';
import { DESIGNS, dress, tailor } from '../src/arena/hero/index';
import { readRig } from '../src/arena/hero/rig';
import { order } from '../src/arena/hero/smith';
import { weld } from '../src/arena/hero/weld';

const bin = readFileSync('public/assets3d/arena/rig.bin'), R = readRig(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer);
/** 동작에는 함수가 섞여 있으므로 글로 풀어 견준다 */
const text = (o: unknown): string => JSON.stringify(o, (_k, v: unknown) => (typeof v === 'function' ? String(v) : v));
const bytes = (a: ArrayLike<number>): string => { const v = a as unknown as Uint8Array; return `${v.length} ${createHash('md5').update(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)).digest('hex')}`; };
const same = (a: THREE.BufferGeometry, b: THREE.BufferGeometry): void => {
  expect(bytes(b.index!.array)).toBe(bytes(a.index!.array)); expect(Object.keys(b.attributes)).toEqual(Object.keys(a.attributes));
  for (const k of Object.keys(a.attributes)) { const p = a.attributes[k], q = b.attributes[k]; expect(q.array.constructor, k).toBe(p.array.constructor); expect([q.itemSize, q.normalized], k).toEqual([p.itemSize, p.normalized]); expect(bytes(q.array), k).toBe(bytes(p.array)); }
};

describe('아레나: 모형 짓기', () => {
  it('겹친 점 합치기는 three 의 것과 결과가 똑같다', () => {
    let s = 3; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, n = 3000, g = new THREE.BufferGeometry(), at = () => Math.round(rnd() * 4) / 4 - 0.5 + (rnd() - 0.5) * 1.1e-4;
    const pos = Float32Array.from({ length: n * 3 }, at); pos[30] = pos[60] = NaN;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('bindPos', new THREE.BufferAttribute(pos.slice(), 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(Uint8Array.from({ length: n * 4 }, () => (rnd() < 0.01 ? 1 : 0)), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(Uint8Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 255)), 4, true));
    const a = mergeVertices(g, 1e-4); expect(a.attributes.position.count).toBeLessThan(n * 0.8); same(a, weld(g));
    // bindPos 가 자리와 다르면 그것도 견준다
    (g.attributes.bindPos.array as Float32Array)[3] += 1; same(mergeVertices(g, 1e-4), weld(g));
  });
  it('일꾼이 지은 몸에 뼈대와 동작을 붙인 것이 통째로 지은 것과 같다', () => {
    for (const id of ['vlo_knight', 'jn_hero', 'odr_hero']) {
      const was = text(DESIGNS[id]), s = tailor(R, id, 0.65), sent = structuredClone({ geo: crate(s.geo), looks: s.looks!, tris: s.tris }), q = dress(R, id, { ...sent, geo: uncrate(sent.geo) }); expect(text(DESIGNS[id])).toBe(was);
      same(s.geo, q.geo); expect(q.geo.groups).toEqual(s.geo.groups); expect(q.geo.boundingSphere).toEqual(s.geo.boundingSphere);
      const rest = (o: typeof s) => { const { geo: _g, shade: _s, mats: _m, fig, wide, ...r } = o; void _g; void _s; void _m; return text({ ...r, names: fig.names, restP: fig.restP, restQ: fig.restQ, inv: fig.inv, wide: wide && fig.names.map(wide) }); };
      expect(rest(q)).toBe(rest(s)); expect(new Set(freight({ n: 1, body: sent })).size).toBe(freight({ n: 1, body: sent }).length);
    }
  }, 30000);
  it('일꾼을 못 부르는 곳에서는 빈손으로 돌려주어 직접 짓게 한다', async () => { expect(await order({ kind: 'hero', id: 'vlo_knight', fine: 0.65, error: 0.0018 })).toBeNull(); });
});
