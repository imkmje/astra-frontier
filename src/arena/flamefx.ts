/**
 * 불꽃 재질. 네모난 판 위에서 잡음이 위로 흐르며 불길의 가장자리를 뜯어낸다.
 * 속은 희고 노랗고, 가장자리는 주황에서 검붉게 풀린다. 주황빛 땅에서도 보이도록 더하지 않고 덮어 칠한다.
 * lick: 위로 솟는 불길 · ball: 뭉친 불덩이 · twist: 감아 오르는 불기둥 (u 는 둘레, v 는 높이)
 */
import * as THREE from 'three';

const COMMON = /* glsl */`
varying vec2 fUv; varying float fSeed; uniform float uTime;
float fHash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float fNoise(vec2 p, float wrap) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = mod(i.x, wrap), b = mod(i.x + 1.0, wrap);
  return mix(mix(fHash(vec2(a, i.y)), fHash(vec2(b, i.y)), f.x), mix(fHash(vec2(a, i.y + 1.0)), fHash(vec2(b, i.y + 1.0)), f.x), f.y);
}
float fTurb(vec2 p, float wrap) { return 0.62 * fNoise(p, wrap) + 0.38 * fNoise(p * 2.0 + 7.0, wrap * 2.0); }
vec4 fHeat(float d, float hot) {
  float h = clamp(d + hot, 0.0, 1.0);
  vec3 c = mix(vec3(0.16, 0.012, 0.003), vec3(0.95, 0.15, 0.012), smoothstep(0.0, 0.3, h));
  c = mix(c, vec3(1.0, 0.5, 0.06), smoothstep(0.25, 0.55, h)); c = mix(c, vec3(1.0, 0.9, 0.5), smoothstep(0.52, 0.9, h));
  return vec4(c, smoothstep(0.0, 0.22, d));
}`;

const BODY = {
  lick: /* glsl */`
    float t = uTime * 1.9 + fSeed * 40.0; vec2 p = vec2((fUv.x - 0.5) * 2.0, fUv.y);
    p.x += (fNoise(vec2(fSeed * 31.0, p.y * 2.1 - t), 512.0) - 0.5) * 1.5 * p.y;
    float n = fTurb(vec2(p.x * 2.1 + fSeed * 19.0 + 60.0, p.y * 2.3 - t * 1.25), 512.0);
    float w = 0.74 * pow(1.0 - p.y, 0.72) * (0.72 + 0.28 * smoothstep(0.0, 0.22, p.y));
    float d = 1.0 - abs(p.x) / max(w, 0.02) + (n - 0.56) * (0.9 + 2.1 * p.y) - 0.35 * p.y;
    d *= smoothstep(1.0, 0.8, fUv.y) * smoothstep(0.0, 0.1, 0.5 - abs(fUv.x - 0.5));
    vec4 fl = fHeat(d, 0.1 - 0.3 * p.y); fl.a *= smoothstep(0.0, 0.1, fUv.y);`,
  ball: /* glsl */`
    float t = uTime * 1.3 + fSeed * 40.0; vec2 p = (fUv - 0.5) * 2.0;
    float n = fTurb(p * 2.0 + vec2(60.0 + fSeed * 17.0, 60.0 - t), 512.0);
    vec4 fl = fHeat((1.0 - length(p)) * 1.5 + (n - 0.62) * 1.7 * smoothstep(0.0, 0.5, length(p)) - 0.12, 0.06);
    fl.a *= smoothstep(1.0, 0.85, length(p));`,
  twist: /* glsl */`
    float t = uTime * 1.5 + fSeed * 9.0;
    float n = fTurb(vec2(fUv.x * 8.0 + fUv.y * 5.0 + 60.0, fUv.y * 4.2 - t * 1.4), 8.0), m = fNoise(vec2(fUv.x * 5.0 + fUv.y * 9.0, fUv.y * 2.0 - t * 0.8), 5.0);
    float d = (n - 0.4) * 1.9 + (m - 0.45) * 1.0 + 0.42 - 0.55 * fUv.y;
    vec4 fl = fHeat(d, 0.08 - 0.22 * fUv.y); fl.a *= smoothstep(0.0, 0.05, fUv.y) * smoothstep(1.0, 0.7, fUv.y);`,
};

/** 모든 불꽃이 함께 쓰는 시계. 장면마다 한 번 흘려 준다 */
export const FLAME_TIME = { value: 0 };

export function flame(kind: keyof typeof BODY, color = 0xffffff, seed = 0): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = FLAME_TIME; s.uniforms.uSeed = { value: seed };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 fUv; varying float fSeed; uniform float uSeed;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nfUv = uv; fSeed = uSeed;\n#ifdef USE_INSTANCING\nfSeed = fract(float(gl_InstanceID) * 0.6180340);\n#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ ${BODY[kind]}\n if (fl.a < 0.01) discard; diffuseColor *= fl; }`);
  };
  m.customProgramCacheKey = () => `flame-${kind}`;
  return m;
}
