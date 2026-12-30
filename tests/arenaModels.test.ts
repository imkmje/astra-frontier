import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { HEROES, HERO_KEYS } from '../src/arena/heroes';
import * as THREE from 'three';
import { Actor, type Act } from '../src/arena/hero/actor';
import { reshape } from '../src/arena/hero/physique';
import { BEAST_LOOKS, Creature } from '../src/arena/hero/beasts';
import { DESIGNS } from '../src/arena/hero/index';
import { figureOf, readRig } from '../src/arena/hero/rig';
import { SOLDIERS } from '../src/arena/hero/soldiers';
import { bakeReel, readTroops } from '../src/arena/hero/troops';
import { BEASTS } from '../src/arena/rules';
import { TROOPS } from '../src/arena/sim';

const file = (p: string): ArrayBuffer => { const b = readFileSync(p); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
const R = readRig(file('public/assets3d/arena/rig.bin')), T = readTroops(file('public/assets3d/arena/troops.bin'));
const sound = (a: Act, who: string) => { let t = -1; for (const [s, clip, at] of a.keys) { expect(s, who).toBeGreaterThan(t); t = s; const c = R.clips.get(clip); expect(c, `${who}: 동작 ${clip}`).toBeTruthy(); expect(at, `${who}: ${clip} 길이`).toBeLessThanOrEqual(c!.sec + 0.05); } if (a.hit !== undefined) expect(a.hit).toBeLessThan(t); };

describe('아레나 새 모형', () => {
  it('영웅마다 모형이 있고, 스킬 넷의 동작이 다 있다', () => {
    for (const k of HERO_KEYS) { const h = HEROES[k], D = DESIGNS[h.unitId]; expect(D, h.name).toBeTruthy(); h.skills.forEach((s, i) => expect(D.moves.casts[i === 3 ? 'ult' : s.icon], `${h.name} ${s.name}`).toBeTruthy()); }
  });
  it('쓰는 동작이 모두 동작 자료에 있고 시간 순서가 맞다', () => {
    for (const [id, D] of [...Object.entries(DESIGNS), ...Object.entries(SOLDIERS)]) { const M = D.moves; for (const c of [M.idle, M.run, M.calm]) if (c) expect(R.clips.has(c), `${id} ${c}`).toBe(true); expect(M.attacks.length, id).toBeGreaterThan(0); for (const a of [...M.attacks, ...Object.values(M.casts), ...(M.death ? [M.death] : [])]) sound(a, id); }
  });
  it('병사·망령·괴수도 새 모형이 있다', () => {
    for (const id of [...Object.values(TROOPS).flatMap((t) => [t.def.player, t.def.enemy]), 'cha_wraith']) { expect(SOLDIERS[id], id).toBeTruthy(); const h = T.head[id]; expect(h, `${id} 굽기`).toBeTruthy(); const n = h.pos[2] / 3, ix = T.get(h.ix); expect(h.ix[2] / 3, id).toBeLessThan(6000); let top = 0; for (const i of ix) top = Math.max(top, i); expect(top).toBeLessThan(n); }
    for (const b of Object.values(BEASTS)) expect(BEAST_LOOKS[b.def], b.name).toBeTruthy();
  });
  it('병사 동작표가 끊기지 않고 이어진다', () => {
    const r = bakeReel(R, 'ug_shield'), d = r.tex.image.data as unknown as Float32Array, W = r.bones * 12; expect(d.every(Number.isFinite)).toBe(true); const last = r.deads[r.deads.length - 1]; expect(last.from + last.n).toBe(r.frames); expect(r.atks.length).toBe(r.hits.length); r.atks.forEach((a, i) => expect(r.hits[i]).toBeLessThan(a.sec));
    // 되풀이되는 달리기는 끝과 처음의 차이가 이웃한 두 장면의 차이와 비슷해야 한다
    const gap = (a: number, b: number) => { let m = 0; for (let i = 0; i < r.bones; i++) m = Math.max(m, Math.hypot(...[3, 7, 11].map((c) => d[a * W + i * 12 + c] - d[b * W + i * 12 + c]))); return m; };
    let near = 0; for (let i = 0; i < r.run.n - 1; i++) near = Math.max(near, gap(r.run.from + i, r.run.from + i + 1)); expect(gap(r.run.from + r.run.n - 1, r.run.from)).toBeLessThan(near * 1.8 + 0.02);
  });
  it('괴수의 발은 걸어도 몸에서 너무 멀어지지 않는다', () => {
    const c = new Creature('en_carapace', 0.4), k = BEAST_LOOKS.en_carapace.k, at = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, tall: 1 }; let worst = 0;
    for (let i = 1; i < 240; i++) { at.x += 1.5 * k / 60; c.update(null, at, i / 60); if (i < 60) continue; const feet = (c as unknown as { feet: Array<{ now: { x: number; z: number }; home: { x: number; y: number; z: number } }> }).feet; for (const f of feet) worst = Math.max(worst, Math.hypot(f.now.x - (at.x + f.home.z * k), f.now.z - (at.z - f.home.x * k)) / k); }
    expect(worst).toBeLessThan(0.75);
  });
  it('영웅마다 키와 몸의 비율이 뚜렷이 다르다', () => {
    const t = Object.values(DESIGNS).map((d) => d.tall); expect(Math.max(...t) / Math.min(...t)).toBeGreaterThan(1.6);
    const seen = new Set<string>(); for (const [id, d] of Object.entries(DESIGNS)) { expect(d.shape, id).toBeTruthy(); seen.add(JSON.stringify(d.shape)); } expect(seen.size).toBe(t.length);
  });
  it('몸을 늘여도 달릴 때 발이 땅에 붙어 거의 쓸리지 않고 무릎이 거꾸로 꺾이지 않는다', () => {
    const blank = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 0, 0.1, 1, 0, 0, 1.1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4)); g.setIndex([0, 1, 2]); return g; };
    // 발 앞꿈치가 땅에 붙어 있는 동안 앞뒤로 움직인 빠르기 (몸 빠르기에 대한 비율)
    const run = (a: Actor, tall: number, speed: number) => {
      const at = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, tall }, u = { uid: 1, cooldown: 0, recoil: 0, targetUid: null, cast: null, hp: 1, stats: { maxHp: 1, attackCooldown: 1 } } as never, f = ['ball_l', 'ball_r'].map((n) => a.doll.bones.find((b) => b.name === n)!), log: Array<[number, number]>[] = [[], []], leg = ['thigh', 'calf', 'foot'].map((n) => a.doll.bones.find((b) => b.name === `${n}_l`)!); let knee = 9;
      for (let i = 0; i < 480; i++) { const t = i / 60; at.x += speed * tall / 60; a.update(u, at, t, t, {}); a.group.updateMatrixWorld(true); if (i > 120) { const [h, q, n] = leg.map((b) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld)), w = n.clone().sub(h).normalize(), o = q.sub(h); knee = Math.min(knee, o.addScaledVector(w, -o.dot(w)).x / tall); } if (i > 120) f.forEach((b, k) => { const e = b.matrixWorld.elements; log[k].push([e[12], e[13] / tall]); }); }
      const low = Math.min(...log.flat().map((p) => p[1])); let slide = 0, n = 0; for (const L of log) for (let i = 1; i < L.length; i++) if (L[i][1] < low + 0.012 && L[i - 1][1] < low + 0.012) { slide += Math.abs(L[i][0] - L[i - 1][0]) * 60 / (speed * tall); n++; }
      return { slide: slide / Math.max(1, n), low, knee };
    };
    for (const [id, D] of Object.entries(DESIGNS)) {
      const v = Object.values(HEROES).find((h) => h.unitId === id)!.speed * 0.1 / D.tall, fig = figureOf(R, D.frame), g = blank(), mats = () => [new THREE.MeshBasicMaterial()], B = reshape(R, D.frame, D.shape!, fig, g, D.moves); expect([...B.geo.attributes.position.array].every(Number.isFinite), id).toBe(true); expect(B.fig.at('foot_l').y, id).toBeCloseTo(B.fig.at('foot_r').y, 2);
      const a = run(new Actor(R, { fig, geo: g, mats, tris: 1 }, D.moves), 1.83, v), b = run(new Actor(R, { ...B, habit: D.habit, mats, tris: 1 }, D.moves), B.top, v); if (process.env.SHOW) console.log(id, v.toFixed(2), a.slide.toFixed(2), b.slide.toFixed(2), a.low.toFixed(3), b.low.toFixed(3), b.knee.toFixed(3));
      // 떠다니는 영웅(hover)은 걷지 않는다
      expect(b.knee, `${id} 무릎`).toBeGreaterThan(-0.02);
      if (!D.moves.hover && !D.moves.rise && D.moves.run !== 'idle') { expect(b.slide, `${id} 발 미끄러짐`).toBeLessThan(0.45); expect(b.low, `${id} 발끝`).toBeGreaterThan(-0.01); expect(b.low, `${id} 발끝`).toBeLessThan(0.05); }
    }
  }, 2500 * Object.keys(DESIGNS).length); // 영웅 수만큼 재므로 제한 시간도 함께 는다
});
