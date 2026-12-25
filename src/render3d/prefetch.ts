/**
 * 4.7: 전장 미리 받기. 작전 고르기·출격 준비 화면에 있는 동안 그 작전의 3D 자원(하늘빛·땅 재질·바위·보행 기계)과
 * 전투 화면 코드를 미리 받아 브라우저 저장소(HTTP 캐시)에 넣어 둔다 → '출격'을 누른 뒤 기다리는 시간이 준다.
 * 3D 라이브러리를 부르지 않는 가벼운 모듈 (주소만 만든다).
 */
import type { MissionDef } from '../engine/types';
import { BIOMES } from './biomes';

const BASE = import.meta.env.BASE_URL + 'assets3d/';
const GROUND = ['dry_ground_rocks', 'aerial_rocks_02', 'gravelly_sand', 'burned_ground_01'];
const MODELS = ['namaqualand_boulder_02', 'rock_09', 'dead_tree_trunk'];

/** 그 작전에 필요한 3D 자원 주소 (battle3d.create 가 실제로 부르는 것과 같아야 한다 — 시험으로 확인) */
export function battleAssetUrls(m: MissionDef): string[] {
  const bio = BIOMES[m.map.terrain.biome ?? 'dust'];
  const tex = bio.tex ?? GROUND, dir = bio.half ? 'tex/half/' : 'tex/';
  return [
    `${BASE}hdri/${bio.hdri ?? 'dry_cracked_lake'}_1k.hdr`,
    ...tex.map((n) => `${BASE}${dir}${n}_diff.jpg`),
    ...tex.slice(0, 2).map((n) => `${BASE}${dir}${n}_nor.jpg`),
    // 5.43 꾸민 지형은 바위를 직접 깎아 만들어 바위 모델을 받지 않는다
    ...(bio.dress ? [] : MODELS).flatMap((n) => [`${BASE}models/${n}/${n}.gltf`, `${BASE}models/${n}/${n}.bin`,
      ...['diff', 'nor_gl', 'arm'].map((k) => `${BASE}models/${n}/textures/${n}_${k}_1k.jpg`)]),
    ...['leela', 'mike', 'george'].map((n) => `${BASE}mechs/${n}.glb`),
    ...['bob', 'striker', 'insurgent', 'executioner'].map((n) => `${BASE}ships/${n}.glb`),
    ...['laserDouble', 'upwards'].map((n) => `${BASE}turrets/${n}.glb`),
  ];
}

const done = new Set<string>();
/** 한 번 받은 주소는 다시 받지 않는다. 실패해도 조용히 넘어간다(실제 전투에서 다시 받음). more: 함께 받을 것 (assets3d/ 아래 경로) · skip: 받지 않을 것 */
export function prefetchBattle(m: MissionDef, more: string[] = [], skip?: RegExp): void {
  for (const u of [...battleAssetUrls(m), ...more.map((f) => BASE + f)]) {
    if (done.has(u) || skip?.test(u)) continue;
    done.add(u);
    fetch(u, { priority: 'low' } as RequestInit).catch(() => done.delete(u));
  }
}
