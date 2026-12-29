/**
 * 영웅의 몸을 적은 횟수로 그리기. 재질마다 한 번씩(영웅 하나에 스물 몇 번) 내던 그리기 명령을 셰이더가 같은 것끼리 한 번으로 묶는다.
 * 재질마다 다른 것은 색 · 거칠기 · 빛과 무늬의 숫자뿐이므로, 그 숫자를 작은 표(그림)에 한 줄씩 적어 두고 점마다 제 줄 번호(aSlot)를 지닌다.
 * 모습은 바뀌지 않는다. 부품이 싸움 중에 재질의 색이나 빛을 바꾸면 그리기 직전에 표를 고쳐 적는다.
 */
import * as THREE from 'three';

type Std = THREE.MeshStandardMaterial;
type Sketch = Parameters<THREE.Material['onBeforeCompile']>[0];
/** 표에 적는 값이라 달라도 되는 것 */
const FREE = new Set(['uuid', 'id', 'name', 'version', 'userData', 'color', 'emissive', 'emissiveIntensity', 'roughness', 'metalness', '_listeners', 'onBeforeCompile', 'customProgramCacheKey', 'defines']);
/** 재질마다 따로 쥐는 그늘 붙들기 값 (shade.ts). 한 몸은 모두 같은 때에 같은 값을 받는다 */
const INK = new Set(['uInk', 'uBoneWas', 'uBack', 'uLit']);

/** 함께 그려도 되는 재질인지 가리는 이름. 묶을 수 없으면 null */
function kin(m: Std, uniforms: Record<string, unknown>, ids: Map<unknown, number>): string | null {
  if (!m.isMeshStandardMaterial || !m.userData.shared || m.transparent || !m.visible) return null; const out: unknown[] = [m.type, m.customProgramCacheKey()];
  for (const k of Object.keys(m).sort()) {
    if (FREE.has(k)) continue; const v = (m as unknown as Record<string, unknown>)[k];
    if (typeof v === 'function') continue; if (v && typeof v === 'object') { if ((v as THREE.Texture).isTexture) return null; const a = (v as THREE.Vector2).toArray?.(); if (!a) return null; out.push(k, a); } else out.push(k, v);
  }
  // 부품이 따로 단 값은 바로 그 값을 나눠 쓸 때만 같다
  for (const k of Object.keys(uniforms).sort()) { if (INK.has(k)) continue; const u = uniforms[k]; if (!ids.has(u)) ids.set(u, ids.size); out.push(k, ids.get(u)); }
  return JSON.stringify(out);
}

/** 재질의 숫자를 표에서 읽게 셰이더를 고친다. k: 무늬 숫자의 수 */
export function slotted(vert: string, frag: string, k: number): { vert: string; frag: string } {
  const rows = Math.ceil(k / 4), read = Array.from({ length: rows }, (_, i) => `gSlot[${i}]=texelFetch(uSlots,ivec2(${i + 2},vSlot),0);`).join('');
  let f = frag.replace(/uniform float uLit\[\d+\];\n?/, '').replace(/uLit\[(\d+)\]/g, (_, i) => `gSlot[${+i >> 2}][${+i & 3}]`);
  for (const [was, now] of [['uniform vec3 diffuse;', 'vec3 diffuse;'], ['uniform vec3 emissive;', 'vec3 emissive;'], ['uniform float roughness;', 'float roughness;'], ['uniform float metalness;', 'float metalness;']]) f = f.replace(was, now);
  f = `flat varying int vSlot; uniform highp sampler2D uSlots;${rows ? ` vec4 gSlot[${rows}];` : ''}\n${f}`.replace('void main() {', `void main() {\n{ vec4 a=texelFetch(uSlots,ivec2(0,vSlot),0),b=texelFetch(uSlots,ivec2(1,vSlot),0); diffuse=a.rgb; roughness=a.a; emissive=b.rgb; metalness=b.a; ${read} }`);
  return { vert: `attribute float aSlot; flat varying int vSlot;\n${vert}`.replace('void main() {', 'void main() {\nvSlot=int(aSlot+.5);'), frag: f };
}

/** 줄 번호를 단 그물. 점은 본디 그물의 것을 그대로 나눠 쓰고, 세모의 차례만 묶음끼리 모은다 */
const cuts = new WeakMap<THREE.BufferGeometry, Map<string, THREE.BufferGeometry | null>>();
export function regroup(g: THREE.BufferGeometry, sets: number[][]): THREE.BufferGeometry | null {
  const name = JSON.stringify(sets); let L = cuts.get(g); if (!L) cuts.set(g, L = new Map()); if (L.has(name)) return L.get(name)!;
  const make = (): THREE.BufferGeometry | null => {
    const ix = g.index; if (!ix || !g.groups.length) return null; const n = g.attributes.position.count, slot = new Uint8Array(n), own = new Int16Array(n).fill(-1), all = new (ix.array.constructor as new (n: number) => Uint16Array)(ix.count), q = new THREE.BufferGeometry(); let at = 0;
    for (const [to, set] of sets.entries()) {
      const from = at;
      for (const [row, mat] of set.entries()) for (const r of g.groups) if (r.materialIndex === mat) for (let i = r.start; i < r.start + r.count; i++) { const v = ix.getX(i); if (own[v] >= 0 && own[v] !== mat) return null; own[v] = mat; slot[v] = row; all[at++] = v; }
      q.addGroup(from, at - from, to);
    }
    if (at !== ix.count) return null; for (const k of Object.keys(g.attributes)) q.setAttribute(k, g.attributes[k]); q.setAttribute('aSlot', new THREE.BufferAttribute(slot, 1)); q.setIndex(new THREE.BufferAttribute(all, 1)); q.boundingSphere = g.boundingSphere; q.boundingBox = g.boundingBox; return q;
  };
  const q = make(); L.set(name, q); // 한 번 치우면 듣기도 뗀다. 남겨 두면 계속 쓰는 모형에 판마다 하나씩 쌓여 지난 판의 그물을 붙든다
  if (q) g.addEventListener('dispose', function off() { g.removeEventListener('dispose', off); q.dispose(); L!.delete(name); }); return q;
}

/** 표 한 줄: 색 · 거칠기 | 빛 · 쇠 느낌 | 무늬 숫자들 */
function write(to: Float32Array, at: number, m: Std): boolean {
  const e = m.emissiveIntensity, c = m.color, g = m.emissive, v = [c.r, c.g, c.b, m.roughness, g.r * e, g.g * e, g.b * e, m.metalness]; let news = false;
  for (let i = 0; i < 8; i++) { const x = Math.fround(v[i]); if (to[at + i] !== x) { to[at + i] = x; news = true; } } return news;
}
function weld(list: Std[], lits: number[][]): { m: Std; fresh: () => void } {
  const k = lits[0].length, w = 2 + Math.ceil(k / 4), data = new Float32Array(w * list.length * 4), tab = new THREE.DataTexture(data, w, list.length, THREE.RGBAFormat, THREE.FloatType), lead = list[0], keep = lead.userData, m = ((lead.userData = {}), lead.clone()); lead.userData = keep; m.userData = { shared: true, slots: list.length, lead: { m: lead }, ink: { how: { value: 0 }, bones: { value: null }, back: { value: new THREE.Matrix4() } } };
  list.forEach((s, i) => { write(data, i * w * 4, s); data.set(lits[i], (i * w + 2) * 4); }); tab.needsUpdate = true; const key = `slot${lead.customProgramCacheKey()}`, ink = m.userData.ink as Record<string, unknown>;
  m.onBeforeCompile = (s, r) => { lead.onBeforeCompile(s, r); const t = slotted(s.vertexShader, s.fragmentShader, k); s.vertexShader = t.vert; s.fragmentShader = t.frag; delete s.uniforms.uLit; s.uniforms.uSlots = { value: tab }; Object.assign(s.uniforms, { uInk: ink.how, uBoneWas: ink.bones, uBack: ink.back }); };
  m.customProgramCacheKey = () => key; m.addEventListener('dispose', () => { tab.dispose(); for (const s of list) s.dispose(); });
  return { m, fresh: () => { let news = false; list.forEach((s, i) => { if (write(data, i * w * 4, s)) news = true; }); if (news) tab.needsUpdate = true; } };
}

/** 몸 하나의 재질을 묶는다. 재질 나눠 쓰기(lean.ts 의 share)를 마친 뒤, 그늘 붙들기(shade.ts) 앞에 부른다. 돌려주는 것은 이제 몇 번 그리나 */
export function meld(mesh: THREE.Mesh): number {
  const mats = mesh.material as Std[]; if (!Array.isArray(mats) || mats.length < 2) return 1; const ids = new Map<unknown, number>(), by = new Map<string, number[]>(), lits: number[][] = [];
  mats.forEach((m, i) => {
    const lib = THREE.ShaderLib.physical, s = { uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader } as unknown as Sketch; if (m.isMeshStandardMaterial && m.userData.shared) m.onBeforeCompile(s, null as never);
    lits.push((s.uniforms.uLit?.value as number[] | undefined) ?? []); const k = kin(m, s.uniforms, ids) ?? `alone${i}`, L = by.get(k); if (L) L.push(i); else by.set(k, [i]);
  });
  const sets = [...by.values()]; if (sets.length === mats.length) return mats.length; const geo = regroup(mesh.geometry, sets); if (!geo) return mats.length;
  const jobs: Array<() => void> = []; mesh.geometry = geo; mesh.material = sets.map((set) => { if (set.length < 2) return mats[set[0]]; const w = weld(set.map((i) => mats[i]), set.map((i) => lits[i])); jobs.push(w.fresh); return w.m; });
  const old = mesh.onBeforeRender; let frame = -1; mesh.onBeforeRender = (...q) => { old.apply(mesh, q); const f = q[0].info.render.frame; if (f !== frame) { frame = f; for (const j of jobs) j(); } };
  return sets.length;
}
