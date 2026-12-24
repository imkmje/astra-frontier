/**
 * 겹친 점 합치기. three 의 mergeVertices 와 결과가 똑같고 훨씬 빠르다:
 * three 는 점마다 모든 값을 글로 이어 붙여 견주는데(영웅 한 벌에 수십만 글자), 여기서는 반올림한 수를 그대로 견준다.
 */
import * as THREE from 'three';

/** 허용 폭이 1e-4 인 mergeVertices(g, 1e-4). 면마다 펼친 형상(번호 없는 것)만 받는다. 값은 ±20만을 넘지 않아야 한다 (자리·방향·색·뼈 번호) */
export function weld(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const names = Object.keys(g.attributes), list = names.map((k) => g.attributes[k] as THREE.BufferAttribute), n = list[0].count, P = g.attributes.position?.array;
  // 자리를 그대로 베낀 것(bindPos)은 자리가 같으면 늘 같으므로 견주지 않는다
  const look = list.filter((a, j) => names[j] !== 'bindPos' || a.array.length !== P.length || !a.array.every((v, i) => v === P[i])), wide = look.reduce((s, a) => s + a.itemSize, 0);
  // three 와 같은 셈: 곱해서 더한 뒤 소수점 아래를 버린다. 셈이 안 되는 값(NaN)은 저희끼리 같은 것으로 본다
  const mul = Math.pow(10, Math.log10(1 / 1e-4)), add = 1e-4 * 0.5 * mul, Q = new Int32Array(n * wide); let at = 0;
  for (const a of look) { fill(Q, a.array, a.itemSize, wide, at, a.normalized ? top(a.array) : 1, mul, add); at += a.itemSize; }
  let size = 64; while (size < n * 2) size *= 2;
  const mask = size - 1, table = new Int32Array(size), first = new Int32Array(n), ix = n < 65536 ? new Uint16Array(n) : new Uint32Array(n); let m = 0;
  for (let i = 0; i < n; i++) {
    const o = i * wide; let h = 0; for (let c = 0; c < wide; c++) { h = Math.imul(h ^ Q[o + c], 0x5bd1e995); h ^= h >>> 15; }
    let s = Math.imul(h, 0x9e3779b1) >>> 7 & mask;
    for (;;) {
      const id = table[s]; if (!id) { table[s] = m + 1; first[m] = i; ix[i] = m++; break; }
      const p = first[id - 1] * wide; let c = 0; while (c < wide && Q[p + c] === Q[o + c]) c++;
      if (c === wide) { ix[i] = id - 1; break; } s = (s + 1) & mask;
    }
  }
  const q = new THREE.BufferGeometry(); q.setIndex(new THREE.BufferAttribute(m < 65536 ? ix : Uint32Array.from(ix), 1));
  names.forEach((k, j) => { const a = list[j], z = a.itemSize, A = a.array, B = new (A.constructor as new (n: number) => Float32Array)(m * z); pick(B, A as Float32Array, first, m, z); q.setAttribute(k, new THREE.BufferAttribute(B, z, a.normalized)); });
  return q;
}
/** 0~1 로 눌러 담은 정수의 가장 큰 값 */
const top = (A: ArrayLike<number>): number => (A instanceof Uint8Array ? 255 : A instanceof Uint16Array ? 65535 : A instanceof Int8Array ? 127 : A instanceof Int16Array ? 32767 : 1);
function fill(Q: Int32Array, A: ArrayLike<number>, z: number, wide: number, at: number, unit: number, mul: number, add: number): void {
  const low = unit === 127 || unit === 32767; for (let i = 0, k = 0, o = at; i < A.length / z; i++, o += wide) for (let c = 0; c < z; c++) { const x = A[k++] / unit, v = (low ? Math.max(x, -1) : x) * mul + add; Q[o + c] = v === v ? v : 0x7fffffff; }
}
function pick(B: Float32Array, A: Float32Array, first: Int32Array, m: number, z: number): void { for (let i = 0, k = 0; i < m; i++) { const o = first[i] * z; for (let c = 0; c < z; c++) B[k++] = A[o + c]; } }
