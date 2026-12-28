/**
 * 5.96 풀·덤불·나뭇잎이 전투에 반응한다 (그림만. 엔진 상태는 읽기만 한다).
 *   얼음판·눈보라·얼음 궁극기 안 = 하얗게 얼어 흔들림이 멎고, 걷히면 천천히 녹는다
 *   불·포격이 남긴 흔적 지도(scars.ts)의 그을음 = 까맣게 타 주저앉는다 · 서리 = 옅게 언다
 */
import * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import { mechanicOf, mechanicOwners, mstate } from '../../engine/mechanics';
import { lookOf } from '../../data/skillLooks';

/** 한꺼번에 다루는 추운 자리 수 */
export const COLD_MAX = 6;
export const PIT_MAX = 12;
/** 어는 데 · 녹는 데 걸리는 초 */
const FREEZE = 0.9, THAW = 5;

const black = new THREE.DataTexture(new Uint8Array(4), 1, 1); black.needsUpdate = true;
/** 모든 식물 재질이 함께 보는 값. coldAt = (x, z, 반지름, 얼어붙은 정도) */
export const plantU = {
  coldN: { value: 0 },
  coldAt: { value: Array.from({ length: COLD_MAX }, () => new THREE.Vector4()) },
  /** 5.187 무너진 구덩이 (x, z, 지금 반지름): 그 안의 풀은 그리지 않는다 */
  pitN: { value: 0 },
  pitAt: { value: Array.from({ length: PIT_MAX }, () => new THREE.Vector3()) },
  plantScar: { value: black as THREE.Texture },
  plantRect: { value: new THREE.Vector4(0, 0, 1, 1) },
};

/** 흔적 지도를 잇는다 (없으면 타지 않는다) */
function setPlantScars(tex: THREE.Texture | null, rect?: THREE.Vector4): void {
  plantU.plantScar.value = tex ?? black;
  if (rect) plantU.plantRect.value.copy(rect);
}

export interface Cold { key: string; x: number; z: number; r: number; /** 가장 세게 얼었을 때 0~1 */ k: number }

/** 지금 땅을 얼리고 있는 자리들. K: 엔진 좌표 → 장면 단위 */
export function coldSpots(s: BattleState, K: number): Cold[] {
  const out: Cold[] = [], t = s.time;
  for (const who of mechanicOwners(s)) {
    const ms = mstate(s, who), m = mechanicOf(s, who);
    const put = (kind: string, e: { x: number; y: number; until: number }, r: number, k: number) => {
      if (e.until > t) out.push({ key: `${who}:${kind}:${Math.round(e.until * 10)}`, x: e.x * K, z: e.y * K, r: r * K, k });
    };
    if (m?.type === 'blizzard' && ms.blizzard) put('blizzard', ms.blizzard, m.radius, 0.85);
    if (m?.type === 'iceHunt' && ms.hunt) put('hunt', ms.hunt, m.radius, 1);
    if (m?.type === 'frostSanctum' && ms.sanctum) put('sanctum', ms.sanctum, m.radius, 0.8);
    if (ms.ultHunt) put('ultHunt', ms.ultHunt, ms.ultHunt.r, 0.6);
  }
  for (const e of s.effects) {
    if (e.effect.kind !== 'zone' || e.effect.spin || lookOf(e.sourceSkillId) !== 'ice') continue;
    out.push({ key: `fx:${e.id}`, x: e.pos.x * K, z: e.pos.y * K, r: e.effect.radius * K, k: 0.9 });
  }
  return out;
}

/** 어는 자리와 녹는 자리를 이어서 기억한다 */
export class PlantCold {
  readonly live = new Map<string, Cold & { now: number }>();
  constructor(private readonly tex: THREE.Texture | null = null, rect?: THREE.Vector4) { setPlantScars(tex, rect); }
  update(s: BattleState, K: number, dt: number): void {
    const on = coldSpots(s, K);
    if (!on.length && !this.live.size) { plantU.coldN.value = 0; return; }
    const seen = new Set<string>();
    for (const c of on) {
      seen.add(c.key);
      const l = this.live.get(c.key);
      if (l) Object.assign(l, c); else this.live.set(c.key, { ...c, now: 0 });
    }
    for (const [key, l] of this.live) {
      l.now = seen.has(key) ? Math.min(l.k, l.now + (l.k * dt) / FREEZE) : l.now - (l.k * dt) / THAW;
      if (l.now <= 0 && !seen.has(key)) this.live.delete(key);
    }
    const top = [...this.live.values()].sort((a, b) => b.now - a.now).slice(0, COLD_MAX);
    plantU.coldN.value = top.length;
    top.forEach((l, i) => plantU.coldAt.value[i].set(l.x, l.z, l.r, l.now));
  }
  dispose(): void { this.live.clear(); if (plantU.plantScar.value !== (this.tex ?? black)) return; /* 다음 전투가 이미 이어받았다 */ plantU.coldN.value = 0; setPlantScars(null); }
}

/** 꼭짓점 셰이더: 선언 */
export const PLANT_PARS = /* glsl */ `
  uniform int coldN; uniform vec4 coldAt[${COLD_MAX}]; uniform int pitN; uniform vec3 pitAt[${PIT_MAX}]; uniform sampler2D plantScar; uniform vec4 plantRect; varying vec2 vWx;
  float plantGone(vec2 p) { for (int i = 0; i < ${PIT_MAX}; i++) { if (i >= pitN) break; if (distance(p, pitAt[i].xy) < pitAt[i].z) return 0.0; } return 1.0; }
  vec2 plantWeather(vec2 p) {
    float j = sin(p.x * 2.3 + p.y * 1.1) * 0.5 + sin(p.y * 3.7 - p.x * 0.9) * 0.5, ice = 0.0;
    for (int i = 0; i < ${COLD_MAX}; i++) {
      if (i >= coldN) break;
      vec4 c = coldAt[i];
      ice = max(ice, c.w * (1.0 - smoothstep(c.z * 0.88, c.z, distance(p, c.xy) + j * 0.6)));
    }
    vec4 s = textureLod(plantScar, (p - plantRect.xy) / plantRect.zw, 0.0);
    return vec2(max(ice, smoothstep(0.05, 0.8, s.a) * 0.8), smoothstep(0.12, 0.7, s.r + s.g * 0.6));
  }`;
/** 조각 셰이더: 색 */
export const PLANT_COLOR = /* glsl */ `
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.026, 0.023), vWx.y * 0.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.62, 0.74) * (0.55 + 0.6 * vBh), vWx.x * 0.88);`;
