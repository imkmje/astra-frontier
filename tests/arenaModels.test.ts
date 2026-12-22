import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { HEROES, HERO_KEYS } from '../src/arena/heroes';
import type { Act } from '../src/arena/hero/actor';
import { BEAST_LOOKS, Creature } from '../src/arena/hero/beasts';
import { DESIGNS } from '../src/arena/hero/index';
import { readRig } from '../src/arena/hero/rig';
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
    const r = bakeReel(R, 'ug_shield'), d = r.tex.image.data as unknown as Float32Array, W = r.bones * 12; expect(d.every(Number.isFinite)).toBe(true); expect(r.dead.from + r.dead.n).toBe(r.frames); expect(r.hit).toBeLessThan(r.atk.sec);
    // 되풀이되는 달리기는 끝과 처음의 차이가 이웃한 두 장면의 차이와 비슷해야 한다
    const gap = (a: number, b: number) => { let m = 0; for (let i = 0; i < r.bones; i++) m = Math.max(m, Math.hypot(...[3, 7, 11].map((c) => d[a * W + i * 12 + c] - d[b * W + i * 12 + c]))); return m; };
    let near = 0; for (let i = 0; i < r.run.n - 1; i++) near = Math.max(near, gap(r.run.from + i, r.run.from + i + 1)); expect(gap(r.run.from + r.run.n - 1, r.run.from)).toBeLessThan(near * 1.8 + 0.02);
  });
  it('괴수의 발은 걸어도 몸에서 너무 멀어지지 않는다', () => {
    const c = new Creature('en_carapace', 0.4), k = BEAST_LOOKS.en_carapace.k, at = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, tall: 1 }; let worst = 0;
    for (let i = 1; i < 240; i++) { at.x += 1.5 * k / 60; c.update(null, at, i / 60); if (i < 60) continue; const feet = (c as unknown as { feet: Array<{ now: { x: number; z: number }; home: { x: number; y: number; z: number } }> }).feet; for (const f of feet) worst = Math.max(worst, Math.hypot(f.now.x - (at.x + f.home.z * k), f.now.z - (at.z - f.home.x * k)) / k); }
    expect(worst).toBeLessThan(0.75);
  });
});
