/**
 * 베스파·케흐트가 전장에 남기는 것의 그림: 허물 모형, 포자 구름과 독 가루, 빼앗긴 병사의 분홍 표시.
 * 규칙은 brood.ts. 구름은 가장자리가 풀리는 바닥 빛 위에 떠도는 알갱이 두 겹으로 그린다.
 */
import * as THREE from 'three';
import type { UnitState } from '../engine/types';
import type { Cloud } from './brood';
import { dot, light, pond, type FinaleStage } from './finale';
import { inView } from './groundfx';
import { Husk, disposeHusks, readyHusks } from './hero/husk';
import { seen, unitOf, type ArenaState } from './rules';

type Stage = FinaleStage & { stand(o: THREE.Object3D, x: number, y: number): void };
interface Puff { root: THREE.Group; floor: THREE.Mesh; grains: THREE.Points[]; mats: THREE.Material[]; c: Cloud; r: number }
const TINT = { spore: { floor: 0xff5fae, grain: 0xffb3dc }, venom: { floor: 0x9fd94a, grain: 0xe2ff9a } } as const;
const PINK = 0xff6fb5;
/** 구름이 피어나고 걷히는 시간 */
const IN = 0.35, OUT = 0.7;

export class BroodFx {
  private husks = new Map<number, { m: Husk; hp: number; max: number }>();
  private puffs = new Map<number, Puff>();
  private marks = new Map<number, THREE.Mesh>();
  private disc: THREE.BufferGeometry | null = null; private tex: THREE.DataTexture | null = null; private markMat: THREE.Material | null = null;
  constructor(private st: Stage, a: ArenaState) { if (a.heroes.some((h) => h.def.key === 'kecht')) readyHusks(); }

  /** 허물의 지금 키 (체력 막대 높이). 허물이 아니면 undefined */
  top(uid: number): number | undefined { return this.husks.get(uid)?.m.top; }

  /** 화면마다: 판의 허물·구름·빼앗긴 병사에 그림을 맞춘다. real 은 멈춰도 흐르는 시계 */
  update(a: ArenaState, real: number): void {
    const now = a.b.time;
    // 허물: 서면 돋고, 맞으면 휘청이고, 깨지면 터지고, 시간이 다하면 바스러진다
    if (a.husks || this.husks.size) {
      for (const u of a.b.units) {
        const i = a.info.get(u.uid); if (!i?.husk || u.hp <= 0) continue;
        let k = this.husks.get(u.uid);
        if (!k) { k = { m: new Husk(u.side === 'player', u.uid), hp: u.hp, max: u.stats.maxHp }; this.husks.set(u.uid, k); this.st.stand(k.m.root, u.pos.x, u.pos.y); k.m.rise(now); }
        if (u.hp < k.hp - 0.5) k.m.hit(now, Math.min(1, 0.4 + (k.hp - u.hp) / k.max * 3));
        k.hp = u.hp; k.m.health(u.hp / k.max); k.m.root.visible = seen(a, 'player', u);
      }
      for (const [uid, k] of this.husks) {
        const u = unitOf(a, uid);
        if (!u || u.hp <= 0) { if (a.info.get(uid)?.husk?.end === 'fade') k.m.fade(now); else k.m.smash(now); }
        k.m.update(now); if (k.m.gone) { k.m.dispose(); this.husks.delete(uid); }
      }
    }
    // 구름
    if (a.clouds.length || this.puffs.size) {
      const live = new Set<number>();
      for (const c of a.clouds) { live.add(c.id); if (!this.puffs.has(c.id)) this.puffs.set(c.id, this.puff(c)); }
      for (const [id, p] of this.puffs) {
        const c = p.c, k = Math.max(0, Math.min(1, (now - c.at) / IN, (c.until - now) / OUT));
        if (!live.has(id) || k <= 0 && now > c.at + IN) { p.root.removeFromParent(); for (const m of p.mats) m.dispose(); for (const g of p.grains) g.geometry.dispose(); this.puffs.delete(id); continue; }
        p.root.visible = inView(a, c); if (!p.root.visible) continue;
        (p.floor.material as THREE.MeshBasicMaterial).opacity = k * (0.5 + 0.08 * Math.sin(real * 2.3 + id));
        p.floor.scale.setScalar(p.r * (0.86 + 0.14 * k + 0.02 * Math.sin(real * 1.7 + id)));
        p.grains.forEach((g, n) => { g.rotation.y = real * (n ? -0.22 : 0.31) + id; g.position.y = 0.25 * Math.sin(real * (1.1 + n * 0.5) + id); (g.material as THREE.PointsMaterial).opacity = k * (n ? 0.55 : 0.85); });
      }
    }
    // 빼앗긴 병사: 발밑의 분홍빛
    if (a.thralls || this.marks.size) {
      const live = new Set<number>();
      for (const u of a.b.units) {
        if (u.hp <= 0 || !a.info.get(u.uid)?.thrall) continue;
        live.add(u.uid); let m = this.marks.get(u.uid);
        if (!m) { m = new THREE.Mesh(this.disc ??= pond(1), this.markMat ??= light(PINK, 0.9, 1.5)); m.renderOrder = 3; this.marks.set(u.uid, m); this.st.world.add(m); }
        this.place(m, u, 0.12); m.scale.setScalar(u.radius * this.st.unit * (1.9 + 0.2 * Math.sin(real * 5 + u.uid))); m.visible = seen(a, 'player', u);
      }
      for (const [uid, m] of this.marks) if (!live.has(uid)) { m.removeFromParent(); this.marks.delete(uid); }
    }
  }
  private place(o: THREE.Object3D, u: UnitState, up: number): void { const S = this.st.unit; o.position.set(u.pos.x * S, this.st.heightAt(u.pos.x * S, u.pos.y * S) + up, u.pos.y * S); }

  /** 구름 하나: 바닥의 부드러운 빛과, 서로 다르게 도는 알갱이 두 겹 */
  private puff(c: Cloud): Puff {
    const S = this.st.unit, r = c.r * S, t = TINT[c.kind], root = new THREE.Group(), mats: THREE.Material[] = [];
    const fm = light(t.floor, 0, 1.3); mats.push(fm);
    const floor = new THREE.Mesh(this.disc ??= pond(1), fm); floor.scale.setScalar(r); floor.position.y = 0.1; floor.renderOrder = 3; root.add(floor);
    const grains: THREE.Points[] = [];
    for (let n = 0; n < 2; n++) {
      const N = n ? 26 : 44, pos = new Float32Array(N * 3); let s = c.id * 7 + n * 13 + 1;
      const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      for (let i = 0; i < N; i++) { const w = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r * 0.92; pos[i * 3] = Math.cos(w) * d; pos[i * 3 + 1] = 0.3 + rnd() * rnd() * (n ? 4.2 : 2.2); pos[i * 3 + 2] = Math.sin(w) * d; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const m = new THREE.PointsMaterial({ map: this.tex ??= dot(), color: t.grain, size: n ? 1.5 : 0.8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false }); mats.push(m);
      const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 4; grains.push(p); root.add(p);
    }
    root.position.set(c.pos.x * S, this.st.heightAt(c.pos.x * S, c.pos.y * S), c.pos.y * S); this.st.world.add(root);
    return { root, floor, grains, mats, c, r };
  }

  /** shared: 허물의 모양은 남긴다 (예행연습이 끝난 뒤 진짜 판이 이어 쓴다) */
  dispose(shared = false): void {
    for (const k of this.husks.values()) k.m.dispose(); this.husks.clear(); if (!shared) disposeHusks();
    for (const p of this.puffs.values()) { p.root.removeFromParent(); for (const m of p.mats) m.dispose(); for (const g of p.grains) g.geometry.dispose(); } this.puffs.clear();
    for (const m of this.marks.values()) m.removeFromParent(); this.marks.clear();
    this.disc?.dispose(); this.tex?.dispose(); this.markMat?.dispose(); this.disc = null; this.tex = null; this.markMat = null;
  }
}
