/* 4.80.2 걸음 보폭: 다리가 땅을 미는 거리와 화면에서 실제로 나아가는 거리가 맞아야 발이 미끄러지지 않는다 */
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import * as THREE from 'three';
import { humanPose, registerHumans, setFrames } from '../src/render3d/humanKit';
import { COMMANDER_MODELS as CM } from '../src/render3d/commanderModels';
import { KNIGHT_STRIDE, SOLO_UNITS } from '../src/render3d/knightModel';
import { classify, strideOf } from '../src/render3d/units3d';
import { unitById } from '../src/data/registry';

const MODS = import.meta.glob<{ MODELS?: Record<string, (ph: number) => THREE.Group> }>('../src/render3d/models/*.ts', { eager: true });
const MODELS: Record<string, (ph: number) => THREE.Group> = Object.assign({}, CM, ...Object.values(MODS).map((m) => m.MODELS ?? {}));
/** 바퀴로 구르는 모델: 발이 없으므로, 한 바퀴에 나아가는 거리가 바퀴 둘레와 맞는지 본다 (값은 바퀴 반지름) */
const WHEELS: Record<string, number> = { tm_sailcar: 0.36, ir_cannon: 0.46 };
/** 땅을 딛지 않고 떠서 움직이는 모델 (보폭을 눈으로 맞춤) */
const FLOATING = new Set(['mar_serpent', 'rl_orrery', 'md_needle', 'nd_spire']);

/** 가장 낮은 점(땅에 닿은 발)의 앞뒤 위치 */
function contactX(g: THREE.Object3D): number {
  g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.set(1, 1, 1);
  g.updateMatrixWorld(true);
  const xs: number[] = [], ys: number[] = []; const v = new THREE.Vector3();
  g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); xs.push(v.x); ys.push(v.y); } });
  let mn = Infinity; for (const y of ys) mn = Math.min(mn, y);
  let sx = 0, n = 0; for (let i = 0; i < ys.length; i++) if (ys[i] < mn + 0.03) { sx += xs[i]; n++; }
  return sx / n;
}
/** 한 바퀴 동안 몸이 나아가는 거리 = 딛은 발이 뒤로 밀리는 평균 빠르기 × 한 바퀴 (발 바꾸는 순간은 뺀다) */
function stepsOf(xAt: (t: number) => number, N = 64): number {
  const d: number[] = []; let prev = xAt(0);
  for (let i = 1; i <= N; i++) { const x = xAt((i % N) / N); d.push(x - prev); prev = x; }
  const neg = d.filter((x) => x < 0).sort((a, b) => a - b);
  if (neg.length < N / 4) return 0;
  const med = neg[Math.floor(neg.length / 2)];
  const ok = neg.filter((x) => x > med * 2.5);
  return -ok.reduce((a, b) => a + b, 0) / ok.length * N;
}

describe('걸음 보폭 (4.80.2)', () => {
  // 일부 모델은 질감용 캔버스를 만든다: 시험에서는 빈 캔버스로 대신
  (globalThis as { document?: unknown }).document ??= { createElement: () => ({ getContext: () => ({ createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }) };
  const buf = fs.readFileSync('public/assets3d/humans/ual.bin');
  registerHumans(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));

  it('걷는 모델마다 보폭 값이 실제 다리 움직임과 25% 안쪽으로 맞다', () => {
    const bad: string[] = [];
    for (const [id, fn] of Object.entries(MODELS)) {
      const def = unitById.get(id); if (!def || FLOATING.has(id)) continue;
      let { kind } = classify(def); if (SOLO_UNITS.has(id) && kind === 'soldier') kind = 'walker';
      const stride = strideOf(kind, def); if (!stride) continue;
      if (WHEELS[id]) { if (Math.abs(stride / (Math.PI * 2 * WHEELS[id]) - 1) > 0.05) bad.push(`${id}: 바퀴 둘레와 다름 ${stride}`); continue; }
      const D = stepsOf((t) => contactX(fn(t)));
      if (D < 0.3) continue;   // 떠다니거나 다리가 땅을 밀지 않는 모델
      const r = stride / D;
      if (r < 0.75 || r > 1.25) bad.push(`${id}: 값 ${stride} / 실제 ${D.toFixed(2)}`);
    }
    expect(bad).toEqual([]);
  }, 300000);

  it('사람형 몸(이온) 달리기 보폭: 마네킹 달리기 × 1.25', () => {
    const n = setFrames('jog');
    const D = stepsOf((t) => { const p = humanPose('jog', t * n)!; const a = p.at('foot_l'), b = p.at('foot_r'); return a.y < b.y ? a.z : b.z; });
    const r = KNIGHT_STRIDE.ion_hero / (D * 1.25);
    expect(r).toBeGreaterThan(0.75); expect(r).toBeLessThan(1.25);
  });
});
