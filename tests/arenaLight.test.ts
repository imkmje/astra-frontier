/** 아레나 1.3.1: 처음 받는 양과 싸움 중 멈칫하는 순간을 지키는 시험 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HERO_KEYS } from '../src/arena/heroes';
import { BasicFx } from '../src/arena/basicfx';
import { bust, face } from '../src/arena/pics';
import { ARENA_MISSION, MAPS } from '../src/arena/map';
import { buildTerrainMesh, Heightfield } from '../src/render3d/terrain3d';
import type { Biome } from '../src/engine/types';
import { BIOMES } from '../src/render3d/biomes';
import { ShadowKinds } from '../src/render3d/shadowKinds';
import { battleAssetUrls } from '../src/render3d/prefetch';
import { missionOf } from '../src/data/missionBook';
import { missionById, missions } from '../src/data/registry';

const file = (url: string) => url.replace('./', 'public/');
/** webp 의 가로·세로 (손실 압축 꼴) */
const sizeOf = (f: string): [number, number] => { const b = readFileSync(f), at = b.indexOf('VP8 ') + 14; return [b.readUInt16LE(at) & 0x3fff, b.readUInt16LE(at + 2) & 0x3fff]; };

describe('작은 초상', () => {
  const marks = JSON.parse(readFileSync('scripts/arena/faces.json', 'utf-8')) as Record<string, string>;
  it('초상이 있는 영웅은 모두 작은 그림도 있고, 지금 초상에서 만든 것이다', () => {
    for (const k of HERO_KEYS) {
      expect(existsSync(file(bust(k))), `${k} 초상`).toBe(true);
      expect(existsSync(file(face(k))), `${k} 작은 그림이 없다. python3 scripts/arena/faces.py 를 돌린다`).toBe(true);
      expect(marks[k], `${k} 초상이 바뀌었다. python3 scripts/arena/faces.py 를 돌린다`).toBe(createHash('sha1').update(readFileSync(file(bust(k)))).digest('hex'));
    }
  });
  it('배율 2인 화면에서 110px 칸까지 또렷하고, 한 장에 평균 11KB 를 넘지 않는다', () => {
    for (const k of HERO_KEYS) expect(sizeOf(file(face(k))), k).toEqual([240, 300]);
    expect(HERO_KEYS.reduce((n, k) => n + statSync(file(face(k))).size, 0)).toBeLessThan(HERO_KEYS.length * 11_000) /* 영웅은 계속 늘어나므로 모두 합한 값이 아니라 한 사람 몫으로 잰다 */;
  });
});

describe('땅 사진', () => {
  const own = Object.values(MAPS).map((m) => m.mission.map.terrain.biome!);
  it('아레나의 전장은 모두 반으로 줄인 사진을 쓰고, 파일이 모두 있다', () => {
    for (const b of own) { expect(BIOMES[b].half, b).toBe(true); BIOMES[b].tex!.forEach((t, i) => { for (const k of i < 2 ? ['diff', 'nor'] : ['diff']) expect(existsSync(`public/assets3d/tex/half/${t}_${k}.jpg`), `${b} ${t}_${k}. python3 scripts/arena/ground.py 를 돌린다`).toBe(true); }); }
  });
  it('미리 받는 주소도 줄인 사진을 가리킨다 (두 벌 받지 않는다)', () => { for (const m of Object.values(MAPS)) { const urls = battleAssetUrls(m.mission).filter((u) => u.includes('/tex/')); expect(urls.length).toBe(6); expect(urls.every((u) => u.includes('/tex/half/'))).toBe(true); } });
  it('본편 지형은 원래 사진 그대로다', () => { for (const [b, d] of Object.entries(BIOMES)) if (!own.includes(b as never)) expect(d.half, b).toBeUndefined(); });
});

/** 그 파일에서 가져오기를 따라가며 닿는 파일들. 형만 가져오는 줄은 뺀다. later: 나중에 받는 것(import())까지 */
function reach(start: string, later: boolean): Set<string> {
  const met = new Set<string>(), find = (from: string, to: string) => { const p = normalize(join(dirname(from), to)); return [p, `${p}.ts`, `${p}.tsx`, `${p}/index.ts`].find((f) => existsSync(f) && statSync(f).isFile()); };
  const go = (f: string | undefined): void => {
    if (!f || met.has(f) || !/\.tsx?$/.test(f)) return; met.add(f); const text = readFileSync(f, 'utf-8');
    for (const m of text.matchAll(/^(?:import|export)\s+(?!type\b)(?:([^;'"]*?)\sfrom\s*)?'(\.[^']+)'/gm)) { const names = /^\{([^}]*)\}$/.exec((m[1] ?? '').trim()); if (!names || names[1].split(',').some((x) => x.trim() && !/^\s*type\s/.test(x))) go(find(f, m[2])); }
    if (later) for (const m of text.matchAll(/import\('(\.[^']+)'\)/g)) go(find(f, m[1]));
    for (const m of text.matchAll(/import\.meta\.glob[^(]*\('(\.[^'*]+)\*\.ts'/g)) { const d = normalize(join(dirname(f), m[1])); for (const x of readdirSync(d)) go(join(d, x)); }
  };
  go(start); return met;
}

describe('아레나가 받는 코드', () => {
  it('본편의 작전 자료를 끌어오지 않는다 (전투 화면까지)', () => {
    const met = [...reach('src/arena/main.tsx', true)];
    expect(met).toContain('src/arena/view.ts'); expect(met).toContain('src/render3d/battle3d.ts'); expect(met).toContain('src/data/roster.ts');
    expect(met.filter((f) => f.startsWith('src/data/missions/') || f === 'src/data/registry.ts')).toEqual([]);
  });
  it('본편에서는 같은 작전을 그대로 찾는다', () => {
    expect([...reach('src/main.tsx', true)]).toContain('src/data/registry.ts');
    expect(missions.length).toBeGreaterThan(60);
    for (const m of missions) expect(missionOf(m.id)).toBe(missionById.get(m.id));
    expect(missionOf('없는 작전')).toBeUndefined();
  });
});

describe('싸움 중 멈칫', () => {
  it('영웅의 탄은 첫 발 전에 이미 장면에 서 있다 (빛깔 칸까지)', () => {
    const world = new THREE.Scene(), fx = new BasicFx({ world, unit: 0.05, heightAt: () => 0, puff: () => {} } as never), m = world.children[0] as THREE.InstancedMesh;
    expect(m.isInstancedMesh).toBe(true); expect(m.instanceColor).not.toBeNull(); expect(m.visible).toBe(false);
    fx.dispose(); expect(world.children.length).toBe(0);
  });
});

describe('땅 셰이더', () => {
  it('지형마다 셰이더 글에 채우지 못한 자리가 남지 않고, 줄인 사진은 한 단계 앞을 읽는다', () => {
    const map = { ...ARENA_MISSION.map, width: 400, height: 300, points: [] };
    for (const biome of Object.keys(BIOMES) as Biome[]) {
      const b = BIOMES[biome], hf = new Heightfield({ ...ARENA_MISSION, map: { ...map, terrain: { ...map.terrain, blockers: [], biome } } }, !!b.dress);
      for (const w of [512, 1024]) { const pic = () => { const t = new THREE.Texture(); t.image = { width: w } as never; return t; };
      const mat = buildTerrainMesh(hf, { diff: [pic(), pic(), pic(), pic()], nor: [pic(), pic()], mean: [0.2, 0.2, 0.2, 0.2] }, { decalTex: { value: null }, decalRect: { value: new THREE.Vector4() }, decalOn: { value: 0 }, decalLinear: { value: 1 } }, b).material as THREE.MeshStandardMaterial;
      const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader }; mat.onBeforeCompile(sh as never, null as never);
      expect(sh.fragmentShader.includes('${') || sh.vertexShader.includes('${'), biome).toBe(false);
      if (b.dress?.detile) expect(sh.fragmentShader.match(/tuv, [56]\.5\)/g), biome).toEqual(w === 512 ? ['tuv, 5.5)', 'tuv, 5.5)'] : ['tuv, 6.5)', 'tuv, 6.5)']); }
    }
  });
});

describe('그림자용 셰이더', () => {
  const sun = new THREE.DirectionalLight(), box = new THREE.BoxGeometry(), mesh = (side: THREE.Side) => { const m = new THREE.Mesh(box, new THREE.MeshStandardMaterial({ side })); m.castShadow = true; return m; };
  it('그림자를 드리우는 갈래마다 대역이 서고, 안 보이는 물건도 센다', () => {
    const k = new ShadowKinds(sun), g = new THREE.Group(), many = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial(), 2), off = mesh(THREE.DoubleSide), none = new THREE.SkinnedMesh(box, new THREE.MeshStandardMaterial());
    many.castShadow = true; off.visible = false; g.add(mesh(THREE.FrontSide), mesh(THREE.FrontSide), many, off, none); k.note(g);
    const all = k.cast(); expect(all.length).toBe(4); expect(all.filter((m) => m.isInstancedMesh).length).toBe(2); expect(all.some((m) => m.isSkinnedMesh)).toBe(false);
  });
  it('대역은 화면에는 그려지지 않고 그림자를 그릴 때만 불리며, 끝나면 장면에서 사라진다', () => {
    const k = new ShadowKinds(sun), g = new THREE.Group(), world = new THREE.Scene(); g.add(mesh(THREE.FrontSide)); k.note(g); let seen = 0;
    k.draw(world, () => { const m = world.children[0].children[0] as THREE.Mesh; seen++; expect(m.intersectsFrustum(new THREE.Frustum())).toBe(false); expect(m.intersectsFrustum(sun.shadow.getFrustum())).toBe(true); const d = new THREE.MeshDepthMaterial(), v = d.version; m.onBeforeShadow(null as never, m, null as never, null as never, m.geometry, d, null as never); expect(d.version).toBe(v + 1); });
    expect(seen).toBe(1); expect(world.children.length).toBe(0);
  });
});
