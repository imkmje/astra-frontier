import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DANGER, dangers } from '../src/arena/danger';
import { HEROES } from '../src/arena/heroes';
import type { HeroKey } from '../src/arena/heroes';
import { bodyOf, cast, type ArenaState } from '../src/arena/rules';
import { SignFx, signOf } from '../src/arena/signfx';
import { createArena, stepArena } from '../src/arena/sim';

/** 초기 영웅들의 스킬 그림: 보이는 크기가 판정과 같고, 맡은 것만 원작 그림에서 빼며, 다 쓰면 치워진다 */
const DROP: Array<[HeroKey, string]> = [['velo', 'vlo_leap'], ['lennox', 'lnx_dive'], ['charon', 'cha_toll'], ['charon', 'cha_chains'], ['halvar', 'hlv_sweep'], ['ion', 'ion_mark'], ['exmachina', 'exm_verdict'], ['valkyrie07', 'v07_pulseGrenadeField'], ['kshir', 'ksh_lure'], ['bran', 'brn_stomp'], ['ruen', 'ru_vineNet'], ['vespa', 'ves_sporeBurst'], ['vespa', 'ves_broodRain']];
const LINE: Array<[HeroKey, string]> = [['velo', 'vlo_wave'], ['ion', 'ion_slash'], ['zarkan', 'zrk_palm'], ['skadi', 'ska_frostVolley'], ['cecilia', 'cc_flare'], ['lennox', 'lnx_unibeam']];
const REST: Array<[HeroKey, string]> = [['lennox', 'lnx_swarm'], ['charon', 'cha_ashfall'], ['halvar', 'mech_halvar'], ['ion', 'mech_ion'], ['zarkan', 'zrk_stomp'], ['zarkan', 'zrk_boil'], ['exmachina', 'exm_sanctum'], ['exmachina', 'mech_exmachina'], ['teres', 'tr_harpoon'], ['teres', 'tr_scatter'], ['skadi', 'ska_chase'], ['cecilia', 'cc_polish'], ['bran', 'brn_overdrive'], ['orr', 'mech_orr'], ['canon', 'mech_canon'], ['ruen', 'ru_compost'], ['vespa', 'ves_feast']];
type Kit = Record<string, { mesh: THREE.InstancedMesh }>;
const stage = () => { const world = new THREE.Group(); return { world, fx: (lite = false) => new SignFx({ world, unit: 0.1, heightAt: () => 0 } as never, lite) }; };
const slotOf = (k: HeroKey, icon: string): number => HEROES[k].skills.findIndex((s) => s.icon === icon);
function scene(key: HeroKey, foe: boolean) {
  const mates: HeroKey[] = ['morgan', 'marta'], other: HeroKey[] = ['odra', 'grit', 'helia'], own = [key, ...mates.filter((m) => m !== key)] as [HeroKey, HeroKey, HeroKey];
  const a = createArena({ hero: foe ? other[0] : key, seed: 9, map: 'glacia', teams: foe ? { player: other, enemy: own } : { player: own, enemy: other } } as never) as ArenaState; a.nextWave = 1e9;
  for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.level = 10; } for (let i = 0; i < 20; i++) stepArena(a);
  const h = a.heroes.find((o) => o.def.key === key)!, u = bodyOf(a, h)!, foes = a.heroes.filter((o) => o.side !== h.side).map((o) => bodyOf(a, o)!), home = { ...u.pos }, line = () => { u.pos = { ...home }; foes.forEach((v, i) => { v.pos = { x: home.x + (foe ? -1 : 1) * (70 + i * 30), y: home.y + 20 * (i - 1) }; }); }; for (const v of [u, ...foes]) { v.stats.maxHp = v.hp = 1e7; v.cooldown = 1e9; } line();
  return { a, h, u, foes, line };
}
const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3();
const laid = (c: { mesh: THREE.InstancedMesh }) => Array.from({ length: c.mesh.count }, (_, i) => { c.mesh.getMatrixAt(i, M); M.decompose(P, Q, S); return { x: P.x, z: P.z, sx: S.x, sz: S.z }; });

describe('초기 영웅들의 스킬 그림', () => {
  it('적힌 스킬이 모두 실제로 있다', () => { for (const [k, icon] of [...DROP, ...LINE, ...REST.filter(([, i]) => !['brn_overdrive', 'mech_orr', 'mech_canon'].includes(i))]) expect(slotOf(k, icon), `${k} ${icon}`).toBeGreaterThanOrEqual(0); });
  it('떨어지는 스킬의 테는 판정 반지름과 같고, 적의 것은 톱니다', () => {
    for (const foe of [false, true]) for (const [k, icon] of DROP) {
      const s = stage(), fx = s.fx(), { a, h, foes } = scene(k, foe), i = slotOf(k, icon); h.cds.fill(0); cast(a, h, i, { ...foes[0].pos }); for (let n = 0; n < 5; n++) stepArena(a);
      const e = a.b.effects.filter((o) => o.sourceSkillId === icon && o.effect.kind === 'damageArea'); expect(e.length, icon).toBeGreaterThan(0); fx.update(a, 1); fx.update(a, 1.1); const kit = (fx as unknown as { kit: Kit }).kit, all = laid(foe ? kit.saw : kit.rim);
      for (const o of e) { const r = (o.effect as { radius: number }).radius * 0.1; expect(all.some((m) => Math.hypot(m.x - o.pos.x * 0.1, m.z - o.pos.y * 0.1) < 0.05 && Math.abs(m.sx - r) < 0.02), `${icon} ${foe} ${r}`).toBe(true); expect(signOf(o), icon).toBeTruthy(); }
      if (!foe) expect(kit.saw.mesh.count, icon).toBe(0); fx.dispose();
    }
  }, 120000);
  it('길게 뻗는 스킬의 바닥 폭은 판정 폭과 같고, 길이를 넘지 않는다', () => {
    for (const foe of [false, true]) for (const [k, icon] of LINE) {
      const s = stage(), fx = s.fx(), { a, h, foes } = scene(k, foe), i = slotOf(k, icon); h.cds.fill(0); cast(a, h, i, { ...foes[0].pos }); let seen = 0;
      for (let n = 0; n < 12; n++) { stepArena(a); const e = a.b.effects.find((o) => o.sourceSkillId === icon && o.effect.kind === 'beam'); fx.update(a, n * 0.1); if (!e || e.effect.kind !== 'beam') continue; const kit = (fx as unknown as { kit: Kit }).kit, w = e.effect.width * 0.1, l = e.effect.length * 0.1; for (const m of laid(kit.lane)) { seen++; expect(m.sz, icon).toBeCloseTo(w, 2); expect(m.sx, icon).toBeLessThan(l + 0.01); } expect(laid(kit.hem).length > 0, `${icon} ${foe}`).toBe(foe && laid(kit.lane).length > 0); }
      expect(seen, icon).toBeGreaterThan(0); fx.dispose();
    }
  }, 120000);
  it('맡은 것만 원작 그림에서 빼고, 판 상태는 건드리지 않는다', () => {
    const { a, h, foes } = scene('lennox', false), fx = stage().fx(); h.cds.fill(0); cast(a, h, slotOf('lennox', 'lnx_swarm'), { ...foes[0].pos }); for (let n = 0; n < 12; n++) stepArena(a); const was = JSON.stringify(a.b.effects); fx.update(a, 1); const k = fx.keep(a);
    expect(k.effects.some((e) => e.sourceSkillId === 'lnx_swarm')).toBe(false); expect(JSON.stringify(a.b.effects)).toBe(was); expect(a.b.effects.length).toBeGreaterThan(k.effects.length);
    const b = scene('tonica', false); b.h.cds.fill(0); cast(b.a, b.h, 0, { ...b.foes[0].pos }); stepArena(b.a); expect(fx.keep(b.a).effects).toBe(b.a.b.effects);
  });
  it('모든 스킬에서 멀쩡하고, 다 쓰면 비고, 치우면 남는 것이 없다', () => {
    for (const foe of [false, true]) for (const key of new Set([...DROP, ...LINE, ...REST].map(([k]) => k))) {
      const s = stage(), fx = s.fx(foe), { a, h, foes, line } = scene(key, foe); let real = 0;
      const sane = () => s.world.traverse((o) => { const q = o as THREE.InstancedMesh; if (q.isInstancedMesh) for (let i = 0; i < q.count * 16; i++) if (!Number.isFinite(q.instanceMatrix.array[i])) throw new Error(`${key} 흐트러진 자리`); });
      for (const i of [0, 1, 2, 3]) { h.cds.fill(0); line(); cast(a, h, i, { ...foes[0].pos }); for (let j = 0; j < 50; j++) { stepArena(a); if (j % 2 === 0) fx.update(a, real += 0.07); if (j % 10 === 0) sane(); } }
      const m = s.world.children[0]?.children as THREE.InstancedMesh[]; expect(m, key).toBeTruthy(); for (let j = 0; j < 330; j++) stepArena(a); fx.update(a, real += 1); fx.update(a, real += 1); expect(m.reduce((n, o) => n + o.count, 0), key).toBe(0); expect(m.length).toBeLessThan(45); expect(m.every((o) => !(o as unknown as THREE.Light).isLight)).toBe(true); fx.dispose(); expect(s.world.children.length).toBe(0);
    }
  }, 240000);
  it('적이 떨어뜨린 원작 스킬에도 붉은 테를 두르고, 우리 것과 스스로 테를 두르는 것은 뺀다', () => {
    const t = scene('nox', true); t.h.cds.fill(0); cast(t.a, t.h, 0, { ...t.foes[0].pos }); for (let i = 0; i < 6; i++) stepArena(t.a); const z = dangers(t.a, t.foes[0].pos), e = t.a.b.effects.find((o) => o.effect.kind === 'damageArea')!; expect(e).toBeTruthy(); expect(z.some((q) => q.r === (e.effect as { radius: number }).radius)).toBe(true); expect(z.length).toBeLessThanOrEqual(DANGER.cap);
    const c = scene('charon', true); c.h.cds.fill(0); cast(c.a, c.h, 0, { ...c.foes[0].pos }); for (let i = 0; i < 6; i++) stepArena(c.a); expect(dangers(c.a, c.foes[0].pos).length).toBe(0);
    const o = scene('nox', false); o.h.cds.fill(0); cast(o.a, o.h, 0, { ...o.foes[0].pos }); for (let i = 0; i < 6; i++) stepArena(o.a); expect(dangers(o.a, o.foes[0].pos).length).toBe(0);
  });
});
