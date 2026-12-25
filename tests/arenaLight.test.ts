/** 아레나 1.3.1: 처음 받는 양과 싸움 중 멈칫하는 순간을 지키는 시험 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HERO_KEYS } from '../src/arena/heroes';
import { PhaseFx } from '../src/arena/phasefx';
import { bust, face } from '../src/arena/pics';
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
  it('배율 2인 화면에서 110px 칸까지 또렷하고, 모두 더해 700KB 를 넘지 않는다', () => {
    for (const k of HERO_KEYS) expect(sizeOf(file(face(k))), k).toEqual([240, 300]);
    expect(HERO_KEYS.reduce((n, k) => n + statSync(file(face(k))).size, 0)).toBeLessThan(700_000);
  });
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
    const world = new THREE.Scene(), fx = new PhaseFx({ world, unit: 0.05, heightAt: () => 0 } as never), m = world.children[0] as THREE.InstancedMesh;
    expect(m.isInstancedMesh).toBe(true); expect(m.instanceColor).not.toBeNull(); expect(m.visible).toBe(false);
    fx.dispose(); expect(world.children.length).toBe(0);
  });
});
