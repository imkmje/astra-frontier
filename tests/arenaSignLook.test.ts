import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DANGER, dangers } from '../src/arena/danger';
import { HEROES } from '../src/arena/heroes';
import type { HeroKey } from '../src/arena/heroes';
import { bodyOf, cast, type ArenaState } from '../src/arena/rules';
import { SignFx, signOf } from '../src/arena/signfx';
import { softenArrow, softenGenesis } from '../src/arena/genesislook';
import { GenesisVfx } from '../src/render3d/genesisVfx';
import { TeresUlt } from '../src/render3d/ultfx/teresUlt';
import { createArena, stepArena } from '../src/arena/sim';

/** 초기 영웅들의 스킬 그림: 보이는 크기가 판정과 같고, 맡은 것만 원작 그림에서 빼며, 다 쓰면 치워진다 */
const DROP: Array<[HeroKey, string]> = [['velo', 'vlo_leap'], ['lennox', 'lnx_dive'], ['charon', 'cha_toll'], ['charon', 'cha_chains'], ['halvar', 'hlv_sweep'], ['ion', 'ion_mark'], ['exmachina', 'exm_verdict'], ['valkyrie07', 'v07_pulseGrenadeField'], ['kshir', 'ksh_lure'], ['bran', 'brn_stomp'], ['ruen', 'ru_vineNet'], ['vespa', 'ves_sporeBurst'], ['vespa', 'ves_broodRain'], ['nox', 'nox_flare'], ['silla', 'sl_webThrow'], ['odra', 'odr_quake'], ['teres', 'tr_tremor'], ['valkyrie07', 'v07_orbitalLaser'], ['loco', 'lc_whistle']];
const LINE: Array<[HeroKey, string]> = [['velo', 'vlo_wave'], ['ion', 'ion_slash'], ['zarkan', 'zrk_palm'], ['skadi', 'ska_frostVolley'], ['cecilia', 'cc_flare'], ['lennox', 'lnx_unibeam']];
const REST: Array<[HeroKey, string]> = [['lennox', 'lnx_swarm'], ['charon', 'cha_ashfall'], ['halvar', 'mech_halvar'], ['ion', 'mech_ion'], ['zarkan', 'zrk_stomp'], ['zarkan', 'zrk_boil'], ['exmachina', 'exm_sanctum'], ['exmachina', 'mech_exmachina'], ['teres', 'tr_harpoon'], ['teres', 'tr_scatter'], ['skadi', 'ska_chase'], ['cecilia', 'cc_polish'], ['bran', 'brn_overdrive'], ['orr', 'mech_orr'], ['canon', 'mech_canon'], ['ruen', 'ru_compost'], ['vespa', 'ves_feast'], ['skadi', 'ska_shardStorm'], ['ironclad', 'icl_siegeVolley'], ['ruen', 'mech_ruen'], ['evan', 'mech_evan'], ['selin', 'sel_frenzy'], ['morgan', 'mrg_overclock'], ['hagen', 'hg_order']];
type Kit = Record<string, { mesh: THREE.InstancedMesh }>;
const stage = () => { const world = new THREE.Group(); return { world, fx: (lite = false) => new SignFx({ world, unit: 0.1, heightAt: () => 0 } as never, lite) }; };
const slotOf = (k: HeroKey, icon: string): number => HEROES[k].skills.findIndex((s) => s.icon === icon);
function scene(key: HeroKey, foe: boolean) {
  const mates: HeroKey[] = ['morgan', 'marta', 'tonica'], other: HeroKey[] = ['odra', 'grit', 'helia'], own = [key, ...mates.filter((m) => m !== key)].slice(0, 3) as [HeroKey, HeroKey, HeroKey];
  const a = createArena({ hero: foe ? other[0] : key, seed: 9, map: 'glacia', teams: foe ? { player: other, enemy: own } : { player: own, enemy: other } } as never) as ArenaState; a.nextWave = 1e9;
  for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.level = 10; } for (let i = 0; i < 20; i++) stepArena(a);
  const h = a.heroes.find((o) => o.def.key === key && o.side === (foe ? 'enemy' : 'player'))!, u = bodyOf(a, h)!, foes = a.heroes.filter((o) => o.side !== h.side).map((o) => bodyOf(a, o)!), home = { ...u.pos }, line = () => { u.pos = { ...home }; foes.forEach((v, i) => { v.pos = { x: home.x + (foe ? -1 : 1) * (70 + i * 30), y: home.y + 20 * (i - 1) }; }); }; for (const v of [u, ...foes]) { v.stats.maxHp = v.hp = 1e7; v.cooldown = 1e9; } line();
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
  it('울퉁불퉁한 땅에서는 퍼지는 물결을 토막으로 땅에 붙여, 끊긴 데 없이 두른다', () => {
    const hill = (x: number, z: number) => 1.2 * Math.sin(x * 0.5) + 0.8 * Math.cos(z * 0.6), world = new THREE.Group(), fx = new SignFx({ world, unit: 0.1, heightAt: hill } as never), { a, h, u } = scene('loco', false), i = slotOf('loco', 'lc_whistle'); h.cds.fill(0); cast(a, h, i, { ...u.pos }); let seen = 0;
    for (let n = 0; n < 40; n++) { stepArena(a); fx.update(a, n / 30); const c = (fx as unknown as { kit: Kit }).kit?.swell.mesh; if (!c) continue; expect(c.count % 32).toBe(0); expect(c.count).toBeLessThan(c.instanceMatrix.count);
      for (let k = 0; k < c.count; k += 32) { const at = Array.from({ length: 32 }, (_, j) => { c.getMatrixAt(k + j, M); M.decompose(P, Q, S); expect(P.y - hill(P.x, P.z)).toBeGreaterThan(0.1); expect(P.y - hill(P.x, P.z)).toBeLessThan(0.6); expect(new THREE.Vector3(0, 1, 0).applyQuaternion(Q).y).toBeGreaterThan(0.3); return { x: P.x, z: P.z, w: S.x }; }); at.forEach((p, j) => { const q = at[(j + 1) % 32]; expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeLessThan(p.w + 0.02); }); seen++; } }
    expect(seen).toBeGreaterThan(3); fx.dispose();
  });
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
    const t = scene('nox', true); t.h.cds.fill(0); cast(t.a, t.h, 0, { ...t.foes[0].pos }); for (let i = 0; i < 6; i++) stepArena(t.a); expect(dangers(t.a, t.foes[0].pos).length).toBe(0); /* 이제 스스로 테를 두른다. 맡지 않은 스킬이라고 치면 테가 떠야 한다 */ for (const o of t.a.b.effects) o.sourceSkillId = 'unknown'; const z = dangers(t.a, t.foes[0].pos), e = t.a.b.effects.find((o) => o.effect.kind === 'damageArea')!; expect(e).toBeTruthy(); expect(z.some((q) => q.r === (e.effect as { radius: number }).radius)).toBe(true); expect(z.length).toBeLessThanOrEqual(DANGER.cap);
    const c = scene('charon', true); c.h.cds.fill(0); cast(c.a, c.h, 0, { ...c.foes[0].pos }); for (let i = 0; i < 6; i++) stepArena(c.a); expect(dangers(c.a, c.foes[0].pos).length).toBe(0);
    const o = scene('nox', false); o.h.cds.fill(0); cast(o.a, o.h, 0, { ...o.foes[0].pos }); for (let i = 0; i < 6; i++) stepArena(o.a); for (const q of o.a.b.effects) q.sourceSkillId = 'unknown'; expect(dangers(o.a, o.foes[0].pos).length).toBe(0);
  });
  it('흩뿌리는 스킬은 어미 대신 낱발만 그리고, 낱발마다 제 자리와 반지름을 알린다', () => {
    for (const [k, icon, n] of [['skadi', 'ska_shardStorm', 10], ['ironclad', 'icl_siegeVolley', 1]] as const) { const { a, h, foes } = scene(k, false), fx = stage().fx(); h.cds.fill(0); cast(a, h, slotOf(k, icon), { ...foes[0].pos }); const met = new Set<number>(); for (let i = 0; i < 60; i++) { stepArena(a); fx.update(a, i / 30); const q = fx.keep(a).effects; expect(q.some((e) => e.sourceSkillId === icon), icon).toBe(false); for (const e of a.b.effects) if (e.sourceSkillId === icon && e.effect.kind === 'damageArea') met.add(e.id); } expect(met.size, icon).toBe(n); fx.dispose(); }
  });
  it('초신성의 흰 공은 원작 그림에서 빼고 고리로 그리며, 판 상태는 그대로 둔다', () => {
    const { a, h, foes } = scene('fornax', false), fx = stage().fx(); h.cds.fill(0); cast(a, h, slotOf('fornax', 'ult_fornax'), { ...foes[0].pos }); let big = 0;
    for (let i = 0; i < 260; i++) { stepArena(a); fx.update(a, i / 30); const was = JSON.stringify(a.b.forgeFx), q = fx.keep(a); expect(JSON.stringify(a.b.forgeFx)).toBe(was); if (a.b.forgeFx?.some((f) => f.kind === 'core' && f.r >= 150)) { big++; expect(q.forge!.some((f) => f.r >= 150)).toBe(false); } } expect(big).toBeGreaterThan(0); fx.dispose();
  });
  it('벨로의 쇳물 바닥은 남이 쓴 것만 여기서 그리고, 판정 반지름과 같으며 끝나면 사라진다', () => {
    const { a, h, foes } = scene('velo', true), fx = stage().fx(); h.cds.fill(0); cast(a, h, 3, { ...foes[0].pos }); for (let i = 0; i < 40; i++) { stepArena(a); fx.update(a, i / 30); } const e = a.b.effects.find((o) => o.sourceSkillId === 'ult_velo')!; expect(signOf(e)).toBe('melt'); expect(signOf({ ...e, ult: true })).toBe(null); const kit = (fx as unknown as { kit: Kit }).kit; expect(laid(kit.saw).some((m) => Math.abs(m.sx - 21) < 0.02)).toBe(true); expect(fx.keep(a).effects.includes(e)).toBe(false); for (let i = 0; i < 300; i++) { stepArena(a); fx.update(a, 2 + i / 30); } expect(kit.saw.mesh.count + kit.crack.mesh.count).toBe(0); fx.dispose();
  });
  it('빛깔이 붉은 영웅의 스킬도 우리 편이면 테가 붉지 않다', () => {
    for (const foe of [false, true]) { const { a, h, foes } = scene('kshir', foe), fx = stage().fx(), c = new THREE.Color(); h.cds.fill(0); cast(a, h, slotOf('kshir', 'ksh_lure'), { ...foes[0].pos }); for (let i = 0; i < 6; i++) stepArena(a); fx.update(a, 1); fx.update(a, 1.1); const g = (fx as unknown as { kit: Kit }).kit[foe ? 'saw' : 'rim'].mesh, seen: boolean[] = []; for (let i = 0; i < g.count; i++) { g.getMatrixAt(i, M); M.decompose(P, Q, S); g.getColorAt(i, c); if (c.r + c.g + c.b > 0.3) seen.push(c.r > c.b * 2); } expect(seen.length).toBeGreaterThan(0); expect(seen.every((v) => v === foe), String(foe)).toBe(true); fx.dispose(); }
  });
  it('기운 땅에서 넓은 테는 땅의 높낮이를 따라 두르고, 바깥선은 판정 반지름을 넘지 않는다', () => {
    const world = new THREE.Group(), up = (x: number) => 1.6 * Math.sin(x * 0.35), fx = new SignFx({ world, unit: 0.1, heightAt: up } as never), { a, h, foes } = scene('teres', false); h.cds.fill(0); cast(a, h, slotOf('teres', 'tr_tremor'), { ...foes[0].pos }); for (let i = 0; i < 6; i++) stepArena(a); fx.update(a, 1); fx.update(a, 1.1); const e = a.b.effects.find((o) => o.sourceSkillId === 'tr_tremor')!, kit = (fx as unknown as { kit: Kit }).kit; let n = 0;
    for (let i = 0; i < kit.line.mesh.count; i++) { kit.line.mesh.getMatrixAt(i, M); M.decompose(P, Q, S); const d = Math.hypot(P.x - e.pos.x * 0.1, P.z - e.pos.y * 0.1); if (Math.abs(d - 17) > 0.5) continue; n++; expect(d).toBeLessThan(17.01); expect(Math.abs(P.y - up(P.x) - 0.35)).toBeLessThan(0.5); } expect(n).toBeGreaterThanOrEqual(48); fx.dispose();
  });
  it('제네시스의 마무리 반구는 속이 비치는 껍질이고, 물결은 회복이 닿는 400 에서 멈춘다', () => {
    const g = new GenesisVfx(), x = g as unknown as { finale(...q: unknown[]): void; finales: Array<{ tick(dt: number): boolean; dome: THREE.Mesh; w2: THREE.Mesh }> }; softenGenesis({ genesis: g }); softenGenesis({ genesis: g }); const hero = { uid: 1, side: 'player', hp: 1, pos: { x: 100, y: 100 } }; x.finale({ units: [hero] }, hero, () => 0, false); const f = x.finales[0]; expect((f.dome.material as THREE.Material).customProgramCacheKey()).toBe('arena-genesis-shell'); let top = 0; for (let i = 0; i < 100 && f.tick(0.02); i++) top = Math.max(top, f.w2.scale.x); expect(top).toBeGreaterThan(35); expect(top).toBeLessThanOrEqual(40.1); g.dispose();
    const t = new TeresUlt(), q = t as unknown as { newRig(): { beam: THREE.Mesh } }; softenArrow({ ultVfx: [t] }); softenArrow({ ultVfx: [t] }); expect((q.newRig().beam.material as THREE.Material).customProgramCacheKey()).toBe('arena-genesis-shell'); t.dispose();
  });
});
