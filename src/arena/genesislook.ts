/**
 * 엑스마키나 궁극기 「제네시스」의 마무리 빛을 아레나에 맞게 다듬는다.
 * 원작의 마무리는 불투명한 금빛 반구(반지름 300)라, 화면이 가까운 아레나에서는 노란 원반이 되어 영웅과 바닥을 1초 남짓 가렸다.
 * 반구를 속이 비치는 빛의 껍질로 바꾼다: 테두리만 밝고, 꼭대기에서 빛줄기가 흘러내린다. 솟는 기둥과 물결은 그대로 둔다.
 * 원작 파일은 고치지 않는다. 아레나 화면을 열 때 한 번만 갈아 끼우므로 본편에는 닿지 않는다.
 */
import * as THREE from 'three';

/** 회복이 닿는 거리(400)에서 멈추도록 바깥 물결을 줄이는 몫 (원작은 490까지 퍼진다) */
const REACH = 40 / 49;
type Glow = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
interface Finale { tick(dt: number): boolean; dome: Glow; domeHot: Glow; w2: Glow; floor: Glow }
interface Genesis { finales: Finale[]; finale(...q: unknown[]): void; softened?: boolean }

/** 속이 비치는 껍질: 보는 쪽으로 비낀 곳만 밝다. 짙기는 원작이 넣는 opacity 를 그대로 따른다 */
export function shell(color: THREE.Color): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 sN,sV,sP;').replace('#include <project_vertex>', '#include <project_vertex>\nsN=normalize(normalMatrix*normal); sV=-mvPosition.xyz; sP=normalize(position);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 sN,sV,sP;').replace('#include <color_fragment>', `#include <color_fragment>
{ float f=1.-abs(dot(normalize(sN),normalize(sV))),a=atan(sP.z,sP.x); float veil=pow(.5+.5*sin(a*9.+1.7*sin(a*4.)),6.)*smoothstep(.98,.5,sP.y); diffuseColor.a*=.035+.95*pow(f,3.2)+.16*veil; }`);
  };
  m.customProgramCacheKey = () => 'arena-genesis-shell'; return m;
}

/** 이 화면의 제네시스 그림이 쓰는 마무리를 갈아 끼운다 (예행연습에 쓰는 가짜 무대의 것도 함께) */
export function softenGenesis(b3: object): void {
  const g = (b3 as { genesis?: Genesis }).genesis; if (!g) return; const proto = Object.getPrototypeOf(g) as Genesis; if (proto.softened || !proto.finale) return; proto.softened = true; const was = proto.finale;
  proto.finale = function (this: Genesis, ...q: unknown[]): void {
    was.apply(this, q); const f = this.finales[this.finales.length - 1]; if (!f?.dome) return;
    for (const o of [f.dome, f.domeHot]) { const old = o.material; o.material = shell(old.color); o.material.opacity = old.opacity; old.dispose(); }
    const tick = f.tick.bind(f); f.tick = (dt) => { const on = tick(dt); if (on) { f.w2.scale.multiplyScalar(REACH); f.floor.material.opacity *= 0.5; } return on; };
  };
}

type Tube = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
interface Bow { newRig(): { beam: Tube; beamCore: Tube; bulb: Tube; tick(...q: unknown[]): boolean }; softened?: boolean }
/** 테레스 궁극기의 빛줄기: 굵기는 그대로 두고, 속이 비쳐 줄 위에 선 영웅이 보이게 한다. 한가운데 심지는 남긴다 */
export function softenArrow(b3: object): void {
  for (const v of (b3 as { ultVfx?: Array<{ constructor: { name: string } }> }).ultVfx ?? []) {
    const t = v as unknown as Bow; if (!('ends' in v && 'spikes' in v && 'moteAt' in v) || typeof t.newRig !== 'function' || t.softened) continue; t.softened = true; const was = t.newRig.bind(t);
    t.newRig = () => { const r = was(), old = r.beam.material; r.beam.material = shell(old.color); r.beam.material.opacity = old.opacity; old.dispose(); const tick = r.tick.bind(r); r.tick = (...q) => { const on = tick(...q); if (on) { r.beam.material.opacity *= 2.2; r.beamCore.material.opacity *= 0.55; r.bulb.material.opacity *= 0.35; } return on; }; return r; };
  }
}
