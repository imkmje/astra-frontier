/**
 * 5.45 허공의 하늘: 돌길 아래 멀리 깔린 별과 옅은 성운. 땅이 없는 곳으로만 보인다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fieldRng, fieldTime } from './shared';

export function voidSky(w: number, d: number): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    depthWrite: false, uniforms: { fieldTime },
    vertexShader: 'varying vec2 vP; void main() { vec4 q = modelMatrix * vec4(position, 1.0); vP = q.xz; gl_Position = projectionMatrix * viewMatrix * q; }',
    fragmentShader: /* glsl */ `varying vec2 vP; uniform float fieldTime;
      float h(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      float star(vec2 p, float cell, float keep) {
        vec2 g = p / cell, i = floor(g), c = vec2(h(i + 3.1), h(i + 17.7)) * 0.7 + 0.15;
        float on = step(keep, h(i + 51.3)), tw = 0.7 + 0.3 * sin(fieldTime * (0.6 + h(i) * 1.6) + h(i + 9.0) * 6.28);
        return on * tw * smoothstep(0.075, 0.0, length(fract(g) - c));
      }
      void main() {
        vec2 q = vP * 0.011;
        float a = n(q + 4.0) * 0.55 + n(q * 2.3 + 9.0) * 0.3 + n(q * 5.1) * 0.15;
        float band = exp(-pow((vP.y * 0.8 + vP.x * 0.35 - 60.0) / 70.0 + (a - 0.5) * 1.4, 2.0));
        vec3 col = mix(vec3(0.006, 0.009, 0.026), vec3(0.035, 0.05, 0.13), a);
        col += band * a * vec3(0.10, 0.10, 0.20) + band * smoothstep(0.5, 0.85, a) * vec3(0.16, 0.10, 0.06);
        col += star(vP, 5.0, 0.62) * vec3(0.75, 0.85, 1.0) * 0.9 + star(vP + 31.0, 13.0, 0.6) * vec3(1.0, 0.92, 0.76) * 1.5 + star(vP + 7.0, 2.6, 0.72) * vec3(0.5, 0.6, 0.9) * 0.45 * (0.4 + band);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w + 900, d + 900).rotateX(-Math.PI / 2), mat);
  o.position.set(w / 2, -70, d / 2); o.renderOrder = -5; o.frustumCulled = false;
  return o;
}

/** 옛 회랑의 기둥: 0 = 성한 것, 1 = 허리가 부러진 것, 2 = 밑동 */
export function columnGeo(kind: number): THREE.BufferGeometry {
  const r = fieldRng(17 + kind), H = [7.2, 4.1, 1.5][kind], parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, y: number, c: number) => {
    const q = (g.index ? g.toNonIndexed() : g).translate(0, y, 0), n = q.attributes.position.count, col = new Float32Array(n * 3).fill(c);
    q.setAttribute('color', new THREE.BufferAttribute(col, 3)); q.deleteAttribute('uv'); q.computeVertexNormals(); parts.push(q);
  };
  add(new THREE.BoxGeometry(2.1, 0.45, 2.1), 0.22, 0.75); add(new THREE.CylinderGeometry(0.85, 1, 0.35, 16), 0.62, 0.95);
  const shaft = new THREE.CylinderGeometry(0.62, 0.74, H, 24, 6), p = shaft.attributes.position;
  for (let i = 0; i < p.count; i++) { // 세로 홈과 부러진 윗면
    const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), len = Math.hypot(x, z), k = len > 0.3 ? 1 - 0.11 * (Math.round((a / 6.2832) * 24) & 1) : 1;
    p.setX(i, x * k); p.setZ(i, z * k);
    if (kind && p.getY(i) > H / 2 - 0.01) p.setY(i, H / 2 - 0.2 - 0.55 * Math.abs(Math.sin(a * 1.5 + kind)) - r() * 0.25);
  }
  add(shaft, 0.8 + H / 2, 1);
  if (!kind) { add(new THREE.CylinderGeometry(1, 0.66, 0.5, 16), H + 1, 0.95); add(new THREE.BoxGeometry(2.2, 0.4, 2.2), H + 1.45, 0.8); }
  return mergeGeometries(parts)!;
}
