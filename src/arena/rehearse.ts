/**
 * 예행연습: 불러오기 화면 뒤에서 이번 판의 여섯 영웅이 모든 스킬을 한 번씩 써 보고, 그때 나오는 그림의 셰이더를 미리 만든다.
 * 하지 않으면 스킬을 처음 쓰는 순간 만드느라 화면이 멈칫한다. 게다가 스킬 그림은 끝나면 재질을 버리므로, 그대로 두면 쓸 때마다 다시 만든다.
 * 그래서 셰이더마다 재질 하나를 판이 끝날 때까지 붙들어 둔다. 진짜 판의 상태는 건드리지 않는다: 똑같은 구성의 가짜 판을 따로 돌린다.
 */
import * as THREE from 'three';
import type { Battle3D } from '../render3d/battle3d';
import { BroodFx } from './broodfx';
import { bush, sprout, sway, tree } from './hero/garden';
import { Husk } from './hero/husk';
import { openSpot } from './links';
import { MAP, MAP_W, laneY } from './map';
import { Props } from './props';
import { bodyOf, cast, type ArenaState } from './rules';
import { createArena, stepArena, STEP } from './sim';

/** 스킬 그림 하나하나 (UltFx, GroundFx …) 를 화면에 맞추고 버리는 방법 */
export interface Act { show(a: ArenaState, real: number, dt: number): void; dispose(): void }
/** 한 차례에 돌려 보는 길이(초). 궁극기는 길다 */
const LONG = [2.4, 2.4, 2.4, 5];
/** 이보다 오래 걸리는 기기에서는 남은 차례를 건너뛴다 (ms) */
const PATIENCE = 6000;

/** 여섯 영웅이 마주 선 가짜 판. 병사와 괴수는 나오지 않는다 */
export function stageArena(a: ArenaState): ArenaState {
  const keys = (s: 'player' | 'enemy') => a.heroes.filter((h) => h.side === s).map((h) => h.def.key), f = createArena({ hero: a.heroes[0].def.key, seed: 5, teams: { player: keys('player'), enemy: keys('enemy') }, map: MAP.id });
  f.nextWave = 1e9; for (const c of f.camps) c.at = 1e9;
  for (const h of f.heroes) { h.ai = false; h.level = 14; } return f;
}
/** 한 편의 영웅이 slot 번 스킬을 쓴다. 두 번 눌러야 하는 스킬이 있어 조금 뒤에 다시 부른다 */
export function castAll(f: ArenaState, side: 'player' | 'enemy', slot: number): void {
  for (const h of f.heroes) { const u = bodyOf(f, h); if (!u || h.side !== side) continue; const foe = f.heroes.map((o) => bodyOf(f, o)).find((o) => o && o.side !== side); h.cds[slot] = 0; cast(f, h, slot, foe ? { x: foe.pos.x, y: foe.pos.y } : { x: u.pos.x + 100, y: u.pos.y }); }
}
/** 여섯을 길 가운데로 다시 모으고 체력을 채운다 */
export function gather(f: ArenaState): void {
  const x = MAP_W / 2, c = openSpot({ x, y: laneY(0, x) }, { x, y: laneY(0, x) });
  f.heroes.forEach((h, i) => { const u = bodyOf(f, h); if (!u) return; const k = i % 3; u.pos = openSpot({ x: c.x + (i < 3 ? -1 : 1) * (60 + 45 * k), y: c.y + (k - 1) * 55 }, c); u.stats.maxHp = 1e6; u.hp = 1e6; u.facing = i < 3 ? 0 : Math.PI; });
}

/** 셰이더마다 재질 하나씩을 붙들고 있는 것. 판이 끝나면 놓는다 */
export class Pins {
  private held = new Map<string, THREE.Material>(); private met = new WeakSet<THREE.Material>();
  /** 새로 나온 재질인가 */
  fresh(o: THREE.Object3D): THREE.Material[] { const out: THREE.Material[] = []; o.traverse((q) => { const m = (q as THREE.Mesh).material; if (m) for (const x of Array.isArray(m) ? m : [m]) if (!this.met.has(x)) { this.met.add(x); out.push(x); } }); return out; }
  /** key: 이 재질이 쓰는 셰이더. 처음 보는 셰이더면 재질을 버리지 못하게 잡아 둔다 */
  hold(m: THREE.Material, key: string): void { if (this.held.has(key)) return; this.held.set(key, m); m.dispose = () => { /* release 때 버린다 */ }; }
  get size(): number { return this.held.size; }
  release(): void { for (const m of this.held.values()) { delete (m as { dispose?: () => void }).dispose; m.dispose(); } this.held.clear(); }
}

/** 가짜 판을 돌리며 새 재질이 나올 때마다 셰이더를 만든다. acts 는 넘겨준 무대(가짜 장면)에 그리는 새 묶음이어야 한다 */
export async function rehearse(b3: Battle3D, a: ArenaState, troupe: (stage: Battle3D) => Act[], alive: () => boolean): Promise<Pins> {
  const pins = new Pins(), group = new THREE.Group(), set = { value: group }, olds = b3.tryout(group), stage = Object.create(b3, { world: set, scene: set, puff: { value: () => {} } }) as Battle3D, acts = troupe(stage), f = stageArena(a), t0 = performance.now(), wait: Array<Promise<unknown>> = [], dark = b3.shadowKinds(); let whole = true;
  const look = () => { dark?.note(group); const list = pins.fresh(group); if (!list.length) return; wait.push(b3.ready(group)); for (const m of list) { const key = b3.shaderOf(m); if (key) pins.hold(m, key); } };
  // 케흐트의 허물은 규칙이 세우므로 가짜 판의 그림 묶음에 없다. 하나를 따로 세워 본다
  if (a.heroes.some((h) => h.def.key === 'kecht')) { const k = new Husk(true); group.add(k.root); acts.push({ show: (_a, real) => k.update(real), dispose: () => k.dispose() }); }
  // 루엔의 식물은 자라야 다음 모습이 나오므로 세 단계를 한꺼번에 세운다. 모양과 재질은 진짜 판이 이어 쓰니 버리지 않는다
  for (const h of a.heroes) if (h.def.key === 'ruen') { const g = [sprout, bush, tree].map((grown) => grown(h.side === 'player')); group.add(...g); acts.push({ show: (_a, real) => sway(real), dispose: () => { for (const p of g) p.removeFromParent(); } }); }
  // 포자 구름·독 가루·빼앗긴 병사, 그리고 촉수·강하 포드·시계
  const brood = new BroodFx(stage, f), props = new Props(stage);
  acts.push({ show: (x, real) => brood.update(x, real), dispose: () => brood.dispose(true) }, { show: (x, real) => props.update(x.props, x.b.time, real), dispose: () => props.dispose() });
  try {
    for (const slot of [3, 0, 1, 2]) for (const side of ['player', 'enemy'] as const) {
      if (!alive() || performance.now() - t0 > PATIENCE) { whole = false; break; }
      gather(f); castAll(f, side, slot);
      const n = Math.round(LONG[slot] / STEP);
      for (let i = 1; i <= n; i++) { if (i === 36) castAll(f, side, slot); stepArena(f); f.cues = []; f.b.sounds = []; if (i % 3 === 0) { for (const x of acts) x.show(f, f.b.time, STEP * 3); olds.show(f.b, f.b.time); look(); } }
      await new Promise((r) => setTimeout(r)); // 불러오기 화면이 숨을 돌리게
    }
    await Promise.all(wait);
  } catch (e) { console.warn('[아레나] 예행연습을 다 못 했다', e); whole = false; }
  // 원작 궁극기 연출은 이번 영웅들이 쓰는 것만 장면에 올린다. 끝까지 해 보지 못했으면 무엇이 쓰일지 모르므로 모두 올린다
  if (alive()) { b3.unshelve(whole ? olds.used : undefined); if (!whole) await b3.ready(b3.world).catch(() => { /* 첫 장면에서 준비된다 */ }); }
  if (dark && alive()) try { b3.castKinds(dark); } catch { /* 처음 그릴 때 준비된다 */ }
  for (const x of acts) x.dispose(); olds.dispose();
  return pins;
}
