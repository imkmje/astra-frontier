/**
 * 평타의 그림. 규칙은 읽기만 한다: 날아가는 탄(b.projectiles)과 휘두른 뒤 닿기를 기다리는 것(a.swings).
 *  · 원거리: 영웅마다 제 무기와 기원에 맞는 것이 무기 끝에서 나가 상대의 가슴으로 난다
 *  · 닿는 순간: 무기에 맞는 자국이 맞은 몸 앞에 잠깐 뜬다. 막히거나 빗나가면 자국 대신 먼지만 인다
 *  · 벼린 평타(사격의 눈금이 다 찬 뒤 영웅이나 괴수에게 가는 한 발): 꼬리가 굵어지고 앞이 희게 달아오른다
 *  · 세진 평타(제 공격력보다 센 만큼, 자르칸의 넷째 주먹)는 크고 밝으며 거친 고리가 하나 더 돈다
 * 평타는 스킬보다 늘 조용해야 한다: 자국은 몸통보다 작고 0.3초 안에 사라지며, 얼굴 높이에 걸리지 않는다. 빛(Light)은 켜지 않는다.
 * 그리기 명령은 아무리 많아도 둘(날아가는 것 하나, 무늬 하나)이다. 난전에서 연기를 접을 때(brawl.ts)는 곁들이는 무늬부터 뺀다.
 */
import { Seats } from './seats';
import * as THREE from 'three';
import type { ProjectileState, Side, UnitState, Vec2 } from '../engine/types';
import { upload } from '../render3d/lean';
import { FORM_LIST, KIND, formsGeometry, formsMaterial, marksMaterial, type Form, type Kind } from './basicart';
import { crush } from './brawl';
import { CLASS_RULE } from './classes';
import type { FinaleStage } from './finale';
import { inView } from './groundfx';
import type { HeroKey } from './heroes';
import { heroOf, kindOf, seen, unitOf, type ArenaState, type HeroSt } from './rules';

/** 닿는 자국: cut 날 · claw 발톱 · pierce 꿰뚫음 · blunt 둔기 · spark 빛과 총알 · ice 얼음 · soul 넋과 안개 · sound 소리 · wet 물과 독 · volt 번개 · blast 터짐 */
export type Touch = 'cut' | 'claw' | 'pierce' | 'blunt' | 'spark' | 'ice' | 'soul' | 'sound' | 'wet' | 'volt' | 'blast';
/** form 날아가는 물건 · wisp 물건 없이 무늬로 나는 것 · line 손에서 이어진 줄 · spin 제 축으로 도는 빠르기 · flip 납작하게 맴도는 빠르기 · size 크기 · tail 꼬리의 폭(0 이면 없음) */
export interface Basic { hue: number; touch: Touch; form?: Form; wisp?: Kind; line?: number; spin?: number; flip?: number; size?: number; tail?: number; arc?: number }

export const BASICS: Record<HeroKey, Basic> = {
  // 원거리
  lennox: { hue: 0x3fe0d0, touch: 'spark', tail: 0.85, wisp: 'glow' }, valkyrie07: { hue: 0x2fc4f4, touch: 'spark', tail: 0.6, wisp: 'glow' }, volkova: { hue: 0x5fe3ff, touch: 'spark' }, aster: { hue: 0xff7a34, touch: 'spark' },
  teres: { hue: 0xe8d8a8, touch: 'pierce', form: 'pike', tail: 0.3 }, skadi: { hue: 0x8fd4ff, touch: 'pierce', form: 'dart', tail: 0.42 }, tamar: { hue: 0x6fc8ff, touch: 'volt', form: 'bolt', tail: 0.4, spin: 9 },
  seraph: { hue: 0xffc048, touch: 'spark', form: 'round', tail: 0.4 }, kaya: { hue: 0xffb040, touch: 'pierce', form: 'round', tail: 0.45, size: 1.25 }, morgan: { hue: 0xff9a44, touch: 'spark', form: 'rivet', tail: 0.36, spin: 14 },
  ivar: { hue: 0x5fe8b0, touch: 'spark', wisp: 'burst', tail: 0.8 }, helia: { hue: 0xffc43c, touch: 'spark', form: 'beam', tail: 0.5, spin: 7 },
  bran: { hue: 0xff9a30, touch: 'blast', form: 'shell', tail: 0.7, spin: 5, arc: 0.05 }, ironclad: { hue: 0xff9c3a, touch: 'blast', form: 'shell', tail: 0.62, spin: 8, size: 0.92, arc: 0.03 }, velken: { hue: 0xff7224, touch: 'blast', form: 'rock', tail: 0.9, flip: 7, size: 0.95, arc: 0.1 },
  charon: { hue: 0xa078ff, touch: 'soul', wisp: 'puff', tail: 1.15 }, echo: { hue: 0x6fe0c8, touch: 'soul', wisp: 'puff', tail: 1 }, lethe: { hue: 0xb4b8ff, touch: 'soul', wisp: 'puff', tail: 0.95 },
  nox: { hue: 0x8a4cf0, touch: 'soul', form: 'sun', tail: 0.95, spin: 6 }, nadir: { hue: 0x7ea4ff, touch: 'blunt', form: 'plumb', tail: 0.4, spin: 5 }, janu: { hue: 0xff6ad5, touch: 'cut', form: 'shard', tail: 0.5, spin: 8 },
  tonica: { hue: 0x7fe8d0, touch: 'sound', wisp: 'arcs' }, oyeon: { hue: 0xc8b070, touch: 'sound', wisp: 'arcs' }, rien: { hue: 0xb09aff, touch: 'sound' },
  ursha: { hue: 0x58b4ec, touch: 'wet', line: 0.75, wisp: 'drops' }, silla: { hue: 0xfff0cc, touch: 'cut', line: 0.28, form: 'dart', size: 0.5 }, maren: { hue: 0x38c0ff, touch: 'wet', wisp: 'drops', tail: 0.95 }, vespa: { hue: 0xff5fa8, touch: 'wet', form: 'sting', tail: 0.42 },
  canon: { hue: 0xf6c64a, touch: 'pierce', form: 'quill', tail: 0.4 }, orr: { hue: 0x44dccc, touch: 'pierce', form: 'hand', tail: 0.42, flip: 16 }, meridia: { hue: 0xffc44a, touch: 'pierce', form: 'hand', tail: 0.42 },
  ruen: { hue: 0x96d048, touch: 'wet', form: 'thorn', tail: 0.42, spin: 6 }, evan: { hue: 0xffa038, touch: 'ice', form: 'shard', tail: 0.45, spin: 5 }, miro: { hue: 0x4fd8f0, touch: 'ice', form: 'shard', tail: 0.45, flip: 13, size: 0.95 }, veil: { hue: 0x7ff0ff, touch: 'ice' },
  borea: { hue: 0xa8dcff, touch: 'ice', form: 'ice', tail: 0.5 }, linnea: { hue: 0x84ecd8, touch: 'ice', form: 'ice', tail: 0.5, spin: 6, size: 0.9 },
  aurea: { hue: 0xf0cf7a, touch: 'blunt', form: 'coin', tail: 0.42, flip: 14 }, nubi: { hue: 0xb8e070, touch: 'soul', form: 'letter', tail: 0.36, flip: 11 }, rael: { hue: 0xb8c8ff, touch: 'spark', form: 'star', tail: 0.55, flip: 9 }, riko: { hue: 0xffc848, touch: 'cut', form: 'card', tail: 0.38, flip: 22 },
  arae: { hue: 0x5fd4f0, touch: 'cut', form: 'slate', tail: 0.42 },
  // 근거리
  velo: { hue: 0xff8a24, touch: 'cut' }, halvar: { hue: 0x78b8ff, touch: 'pierce' }, ion: { hue: 0x40dcff, touch: 'cut' }, zarkan: { hue: 0xff3c34, touch: 'blunt' }, exmachina: { hue: 0xffc84c, touch: 'cut' }, fornax: { hue: 0xff9a34, touch: 'blunt' }, grida: { hue: 0x94ccff, touch: 'blunt' },
  cecilia: { hue: 0xa8ccff, touch: 'cut' }, kshir: { hue: 0xf02c38, touch: 'claw' }, loco: { hue: 0xff9a44, touch: 'blunt' }, kecht: { hue: 0xd89a48, touch: 'claw' }, odra: { hue: 0xe8b83c, touch: 'claw' }, selin: { hue: 0xb878ff, touch: 'cut' }, igna: { hue: 0xff7c2c, touch: 'blunt' },
  logan: { hue: 0x8ea8ff, touch: 'blunt' }, marta: { hue: 0xf0a04c, touch: 'blunt' }, arche: { hue: 0xa8e048, touch: 'claw' }, grit: { hue: 0xffb044, touch: 'blunt' }, magna: { hue: 0xffc84a, touch: 'blunt' }, muyoung: { hue: 0xf4ead2, touch: 'cut' }, sigur: { hue: 0xa8ecdc, touch: 'cut' },
  viator: { hue: 0xe8a468, touch: 'blunt' }, hagen: { hue: 0xe0b050, touch: 'blunt' }, doha: { hue: 0xe8b048, touch: 'pierce' }, vesper: { hue: 0xf07c44, touch: 'cut' }, tarae: { hue: 0xd0705a, touch: 'blunt' }, calix: { hue: 0xe8c878, touch: 'blunt' }, irma: { hue: 0x8fd8ff, touch: 'volt', form: 'bolt', tail: 0.5, spin: 6 }, mos: { hue: 0xa8d4cc, touch: 'blunt' }, dor: { hue: 0xe0c48a, touch: 'blunt' }, rahun: { hue: 0x6fd0ff, touch: 'pierce' },
};

/** 병사와 괴수의 평타 (병력 번호 → 모습). near: 맞붙어 치는 몸이라 규칙의 탄은 그리지 않고 닿은 자국만 남긴다 · k: 자국의 크기. 영웅의 평타보다 작고, 무늬가 많이 쌓이면 이것부터 뺀다 */
export const TROOP_BASICS: Record<string, Basic & { near?: boolean; k: number }> = {
  lgn_bulwarkGuard: { hue: 0x9fd4ff, touch: 'cut', near: true, k: 0.62 }, ug_shield: { hue: 0xff8a5c, touch: 'cut', near: true, k: 0.62 },
  v07_shockRifleman: { hue: 0x6fd0ff, touch: 'spark', tail: 0.34, k: 0.42 }, ug_guard: { hue: 0xff7a40, touch: 'spark', tail: 0.34, k: 0.42 },
  icl_siegeWalker: { hue: 0x7cc8ff, touch: 'blast', wisp: 'glow', tail: 0.72, arc: 0.1, k: 0.85 }, ug_lancer: { hue: 0xff7a30, touch: 'blast', wisp: 'glow', tail: 0.72, arc: 0.1, k: 0.85 },
  sel_brood: { hue: 0xc98bff, touch: 'claw', near: true, k: 0.5 }, // 군체충은 문다: 총구 불꽃 대신 물린 자국
  en_carapace: { hue: 0xc58bff, touch: 'blunt', near: true, k: 0.85 }, cd_maw: { hue: 0xffa64a, touch: 'blunt', near: true, k: 1.25 }, en_spitter: { hue: 0xb6ff3a, touch: 'wet', wisp: 'drops', tail: 0.55, arc: 0.16, k: 0.7 },
};
const basicOf = (key: string): Basic & { near?: boolean; k?: number } => BASICS[key as HeroKey] ?? TROOP_BASICS[key];

/** 자국이 떠 있는 시간(초) · 자국의 반지름(m) · 센 평타로 치는 배수의 시작과 끝 · 가장 많이 그리는 무늬와 물건 */
export const BLOW = { life: 0.27, size: 2.5, from: 1.08, full: 1.4, marks: 96, forms: 32, hits: 28 };
/** 제 공격력의 몇 배로 치는가 → 0(보통)~1(센 평타) */
export const mightOf = (dmg: number, atk: number): number => (atk > 0 ? Math.min(1, Math.max(0, (dmg / atk - BLOW.from) / (BLOW.full - BLOW.from))) : 0);

interface Shot { p: ProjectileState; key: string; from: THREE.Vector3; /** 나간 때 (화면 시각) */ born: number; might: number; seed: number; live: boolean; foe: number; /** 사격 영웅의 탄이면 그 영웅. 눈금이 다 차 있고 이 탄이 영웅이나 괴수에게 가면 keen */ by?: HeroSt; keen?: boolean }
interface Hit { key: string; at: number; pos: THREE.Vector3; dir: THREE.Vector3; might: number; k: number; seed: number; hue: number; /** 막히거나 빗나감 */ dud: boolean }
const V = new THREE.Vector3(), W = new THREE.Vector3(), T = new THREE.Vector3(), D = new THREE.Object3D(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
const C01 = (x: number) => Math.min(1, Math.max(0, x)), rnd = (i: number) => { const v = Math.sin(i * 91.7 + 4.1) * 43758.5453; return v - Math.floor(v); };
const DUST = 0x8d8272, IRON = 0xffd9a0, FOE = 0xff7a5e;
/** 부스러기가 쇳불이 아니라 제 빛깔로 튀는 둔기: 얼음 망치, 충격 방패, 추 */ const MAGIC = new Set<string>(['grida', 'logan', 'nadir']);
/** 상대 편이 쓰면 탄이 붉어지는 영웅 (hatchfx) */ const RED = new Set<string>(['volkova']);

export class BasicFx {
  /** 영웅마다 무기 끝 (포구, 무기의 끝, 없으면 두 손) */ private guns = new Seats<THREE.Object3D[]>(); private bodies = new Seats<THREE.Object3D>();
  private shots = new Map<number, Shot>(); private swings = new Map<ArenaState['swings'][number], { key: HeroKey; might: number; pos: Vec2; foe: number }>(); private hits: Hit[] = []; private flashes: Array<{ uid: number; at: number; hue: number; size: number }> = [];
  /** 병사의 총구 (hero/troops.ts 의 tipOf 를 view 가 이어 준다) */ troopTip: (uid: number, out: THREE.Vector3) => THREE.Vector3 | null = () => null;
  private forms: THREE.InstancedMesh; private pick: THREE.InstancedBufferAttribute; private marks: THREE.Mesh; private rows: THREE.InstancedBufferAttribute[]; private nf = 0; private nm = 0; private n = 0; private a: ArenaState | null = null; private cap: number;
  /** 물건과 무늬를 처음부터 세워 둔다: 첫 탄이 나갈 때 셰이더를 만드느라 멈칫하지 않는다 */
  constructor(private st: FinaleStage, private lite = false) {
    this.cap = lite ? 56 : BLOW.marks; const g = formsGeometry(); this.pick = new THREE.InstancedBufferAttribute(new Float32Array(BLOW.forms), 1); g.setAttribute('aPick', this.pick);
    this.forms = new THREE.InstancedMesh(g, formsMaterial(), BLOW.forms); this.forms.setColorAt(0, C.set(0xffffff)); this.forms.count = 0; this.forms.renderOrder = 6;
    const m = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); m.setAttribute('position', q.attributes.position); m.setIndex(q.index); this.rows = [4, 4, 3, 4].map((k) => new THREE.InstancedBufferAttribute(new Float32Array(this.cap * k), k)); ['iA', 'iB', 'iC', 'iD'].forEach((k, i) => m.setAttribute(k, this.rows[i])); m.instanceCount = 0;
    this.marks = new THREE.Mesh(m, marksMaterial()); this.marks.renderOrder = 8; this.marks.name = 'basic-marks'; this.forms.name = 'basic-forms';
    for (const o of [this.forms, this.marks]) { o.visible = false; o.frustumCulled = false; st.world.add(o); } for (const o of [this.pick, ...this.rows]) o.setUsage(THREE.DynamicDrawUsage);
  }

  /** 몸이 서거나 바뀔 때 무기 끝을 찾아 둔다 */
  seat(a: ArenaState, u: UnitState, root: THREE.Object3D): void {
    const h = heroOf(a, u); if (!h || this.bodies.get(u.uid) === root) return; this.bodies.set(h.id, u.uid, root); const gun = (root.userData.muzzle ?? root.userData.tip) as THREE.Object3D | undefined, l = (gun ? [gun] : [root.getObjectByName('hand_r'), root.getObjectByName('hand_l')]).filter((o): o is THREE.Object3D => !!o); if (l.length) this.guns.set(h.id, u.uid, l); else this.guns.delete(u.uid);
  }
  /** 무기 끝의 지금 자리. 맨손으로 쏘는 영웅은 몸에서 더 멀리 내민 손이 쏘는 손이다 */
  tipOf(uid: number, out: THREE.Vector3): THREE.Vector3 | null {
    const g = this.guns.get(uid), root = this.bodies.get(uid); if (!g || !root) return this.troopTip(uid, out); let far = -1; root.getWorldPosition(W);
    const from = root.userData.from as THREE.Object3D | undefined; for (const o of from ? [from] : g) { o.updateWorldMatrix(true, false); T.setFromMatrixPosition(o.matrixWorld); const d = Math.hypot(T.x - W.x, T.z - W.z); if (d > far) { far = d; out.copy(T); } } return out;
  }
  /** 총구의 번쩍임을 여기서 그리는 몸 (원작의 주황 불꽃을 끈다) */
  armed(u: UnitState): boolean { return this.guns.has(u.uid) || u.defId in TROOP_BASICS; }
  /** 여기서 그리는 탄을 가져오고 남은 탄을 돌려준다 (view 가 원작 그림에서 뺀다) */
  take(list: ProjectileState[]): ProjectileState[] { const own = (p: ProjectileState) => this.guns.has(p.ownerUid) || this.shots.has(p.id); return list.some(own) ? list.filter((p) => !own(p)) : list; }
  /** 지금 그린 수 (시험과 재기에 쓴다) */
  get load(): { forms: number; marks: number; hits: number } { return { forms: this.nf, marks: this.nm, hits: this.hits.length }; }

  private chest(a: ArenaState, u: UnitState | undefined, p: Vec2, out: THREE.Vector3): THREE.Vector3 {
    const U = this.st.unit, k = u ? kindOf(a, u) : 'melee', up = k === 'hero' ? 5.2 : k === 'tower' || k === 'core' ? 6.5 : k === 'beast' ? 4.6 : 2.7; return out.set(p.x * U, this.st.heightAt(p.x * U, p.y * U) + up, p.y * U);
  }
  private mark(kind: Kind, a: THREE.Vector3, b: THREE.Vector3, size: number, alpha: number, hue: number, age: number, seed: number, rot = 0): void {
    if (this.nm >= this.cap || alpha <= 0.01) return; const n = this.nm++, [A, B, H, X] = this.rows; A.setXYZW(n, a.x, a.y, a.z, size); B.setXYZW(n, b.x, b.y, b.z, alpha); C.set(hue); H.setXYZ(n, C.r, C.g, C.b); X.setXYZW(n, KIND[kind], C01(age), seed, rot); if (kind !== 'comet' && kind !== 'lash' && kind !== 'volt') crush.area += size * size * 2;
  }

  update(a: ArenaState, real: number): void {
    if (this.a !== a) { this.a = a; this.shots.clear(); this.swings.clear(); this.hits.length = this.flashes.length = 0; }
    this.nf = this.nm = 0; this.watch(a, real);
    for (const s of this.shots.values()) this.fly(a, s, real);
    for (let i = this.flashes.length; i--;) { const f = this.flashes[i], t = (real - f.at) / 0.1, at = t < 1 && t >= 0 ? this.tipOf(f.uid, V) : null; if (!at) { this.flashes.splice(i, 1); continue; } this.mark('glow', at, at, f.size, 0.85, f.hue, t, 0); }
    let w = 0; for (const h of this.hits) { const t = (real - h.at) / BLOW.life; if (t >= 1 || t < 0) continue; this.hits[w++] = h; this.land(h, t); } this.hits.length = w;
    this.forms.count = this.nf; this.forms.visible = this.nf > 0; if (this.nf) { upload(this.forms.instanceMatrix, this.nf); upload(this.forms.instanceColor!, this.nf); upload(this.pick, this.nf); }
    (this.marks.geometry as THREE.InstancedBufferGeometry).instanceCount = this.nm; this.marks.visible = this.nm > 0; if (this.nm) for (const r of this.rows) upload(r, this.nm);
  }

  /** 새로 나간 것을 적어 두고, 사라진 것이 닿았는지 막혔는지 본다 */
  private watch(a: ArenaState, real: number): void {
    for (const s of this.shots.values()) s.live = false;
    for (const p of a.b.projectiles) {
      let s = this.shots.get(p.id); if (s) { s.live = !p.impacted; if (s.live && s.by) s.keen = this.keen(a, s.by, s.foe); continue; } if (p.impacted) continue; const u = unitOf(a, p.ownerUid), h = u && heroOf(a, u), B = u && !h ? TROOP_BASICS[u.defId] : undefined;
      if (u && B) { if (!seen(a, 'player', u)) continue; const from = (B.near ? null : this.tipOf(u.uid, new THREE.Vector3())) ?? this.chest(a, u, u.pos, new THREE.Vector3()); this.shots.set(p.id, { p, key: u.defId, from, born: real, might: 0, seed: this.n++, live: true, foe: p.targetUid ?? -1 }); if (!B.near && kindOf(a, u) !== 'beast') this.flashes.push({ uid: u.uid, at: real, hue: B.hue, size: B.touch === 'blast' ? 2.1 : 1 }); continue; }
      if (!u || !h || !this.guns.has(u.uid)) continue;
      const from = this.tipOf(u.uid, new THREE.Vector3())!, extra = !!(p as ProjectileState & { extra?: boolean }).extra; // 딸린 탄(드론)은 세지 않는다
      this.shots.set(p.id, s = { p, key: h.def.key, from, born: real, might: extra ? 0 : mightOf(p.damage, u.stats.attackDamage), seed: this.n++, live: true, foe: p.targetUid ?? -1 }); if (!extra && h.def.cls === 'marksman') { s.by = h; s.keen = this.keen(a, h, s.foe); } const own = !!this.bodies.get(u.uid)?.userData.muzzle; if (!own && !extra) this.flashes.push({ uid: u.uid, at: real, hue: BASICS[h.def.key].hue, size: 1.7 });
    }
    for (const [id, s] of this.shots) if (!s.live) { this.shots.delete(id); const t = s.foe < 0 ? undefined : unitOf(a, s.foe) ?? undefined, ok = s.p.impacted && (!t || t.hitFlash > 0); this.strike(a, s.key, s.p.side, real, t, s.p.impacted ? s.p.target : s.p.pos, s.p.from, s.might, TROOP_BASICS[s.key]?.k ?? ((s.p as ProjectileState & { extra?: boolean }).extra ? 0.62 : 1), !ok); }
    const live = new Set(a.swings); // 휘두른 것
    for (const w of a.swings) { const old = this.swings.get(w), t = unitOf(a, w.target); if (old) { if (t) old.pos = t.pos; continue; } const u = unitOf(a, w.uid), h = u && heroOf(a, u); if (!u || !h || !t) continue; this.swings.set(w, { key: h.def.key, might: w.twin ? 0 : mightOf(w.dmg, u.stats.attackDamage), pos: t.pos, foe: u.uid }); }
    for (const [w, s] of this.swings) if (!live.has(w)) {
      this.swings.delete(w); const u = unitOf(a, s.foe), h = u && heroOf(a, u), t = unitOf(a, w.target) ?? undefined; if (!u || !h || t && t.hitFlash <= 0) continue; // 헛친 것은 칼자취만 남는다
      this.strike(a, s.key, h.side, real, t, s.pos, u.pos, s.key === 'zarkan' && h.combo > 0 && h.combo % 4 === 0 ? 1 : s.might, w.twin ? 0.8 : 1, false);
    }
  }
  /** 지금 닿으면 「집중」이 실리는 탄인가. 앞 탄이 먼저 닿아 눈금을 쓰면 뒤 탄은 도로 가늘어진다 */
  private keen(a: ArenaState, h: HeroSt, foe: number): boolean { if (h.trait.pips < CLASS_RULE.marksman.hits || foe < 0) return false; const t = unitOf(a, foe), k = t && kindOf(a, t); return k === 'hero' || k === 'beast'; }
  private strike(a: ArenaState, key: string, side: Side, real: number, t: UnitState | undefined, pos: Vec2, from: Vec2, might: number, k: number, dud: boolean): void {
    if (t ? !seen(a, 'player', t) : !inView(a, { side: 'enemy', pos, r: 40 })) return; const U = this.st.unit, w = Math.atan2(pos.y - from.y, pos.x - from.x), at = this.chest(a, t, pos, new THREE.Vector3()), back = (t ? t.radius : 8) * U * (dud ? 1.6 : 0.7);
    at.x -= Math.cos(w) * back; at.z -= Math.sin(w) * back; const plain = key in TROOP_BASICS; if (plain && (dud || this.hits.length >= BLOW.hits * 0.6)) return; if (this.hits.length >= BLOW.hits) this.hits.shift(); const seed = this.n++; at.y += (rnd(seed) - 0.5) * 1.1;
    this.hits.push({ key, at: real, pos: at, dir: new THREE.Vector3(Math.cos(w), 0, Math.sin(w)), might, k: k * (t && kindOf(a, t) !== 'hero' && kindOf(a, t) !== 'beast' && t.radius < 14 ? 0.72 : 1), seed, hue: side === 'enemy' && RED.has(key) ? FOE : basicOf(key).hue, dud });
    if (!dud && !plain && BASICS[key as HeroKey].touch === 'blast') { this.st.puff('fire', at.x, at.y - 1, at.z, 0.7); this.st.puff('smoke', at.x, at.y - 1, at.z, 0.42); }
  }

  /** 날아가는 중 */
  private fly(a: ArenaState, s: Shot, real: number): void {
    const B = basicOf(s.key), p = s.p, foe = s.foe < 0 ? undefined : unitOf(a, s.foe) ?? undefined, done = Math.hypot(p.pos.x - p.from.x, p.pos.y - p.from.y), left = Math.hypot(p.target.x - p.pos.x, p.target.y - p.pos.y), k = C01(done / Math.max(1, done + left)); if (!B.form && !B.wisp && !B.line && !(B.tail && s.key in TROOP_BASICS)) { if (s.keen) this.blaze(p, B.hue, real, s.seed); return; } if (s.key in TROOP_BASICS && this.nm > this.cap * 0.7) return;
    // 쉬다가 처음 쏘는 탄은 무기를 미처 들기 전에 나간다. 드는 동안은 뿌리가 무기 끝을 따라가, 허리춤에서 나간 것처럼 보이지 않는다
    if (real - s.born < 0.12 && !(s.key in TROOP_BASICS)) { const tip = this.tipOf(p.ownerUid, D.position); if (tip && tip.distanceTo(s.from) < 9) s.from.lerp(tip, 0.6); }
    this.chest(a, foe, foe?.pos ?? p.target, T); const far = T.distanceTo(s.from), bow = (B.arc ?? 0) * far; V.lerpVectors(s.from, T, k); V.y += Math.sin(k * Math.PI) * bow; W.subVectors(T, s.from).normalize(); W.y += Math.cos(k * Math.PI) * bow * 3 / Math.max(1, far); W.normalize();
    const gone = V.distanceTo(s.from), g = s.might, big = (B.size ?? 1) * (1 + 0.3 * g) * (s.keen ? 1.3 : 1), age = (real * 1.7 + s.seed * 0.37) % 1;
    if (B.tail && gone > 0.3) { const L = Math.min(gone, 6.5 + 3 * g + (s.keen ? 3.5 : 0)); D.position.copy(V).addScaledVector(W, -L); this.mark('comet', V.addScaledVector(W, 0.7), D.position, B.tail * (1 + 0.55 * g) * (s.keen ? 1.75 : 1), s.keen ? 1.3 : 0.95, B.hue, age, s.seed * 3.1); if (s.keen) this.hot(V, B.hue); V.addScaledVector(W, -0.7);
      if (g > 0.6) this.mark('volt', V, D.position, 1.1, 0.8 * g, B.hue, age * 0.5, s.seed); }
    if (B.line) { const hand = this.tipOf(p.ownerUid, D.position) ?? s.from; this.mark('lash', V, hand, B.line, 0.95, B.hue, 0, s.seed * 2.3 + real * 9, B.line > 0.5 ? 0.9 : 0.12); }
    if (B.wisp) { const e = D.position.copy(V).add(W); if (B.wisp === 'arcs') { this.mark('arcs', V, e, 2 * big, 1, B.hue, 0.12 + 0.35 * k, s.seed); } else if (B.wisp === 'glow') this.mark('glow', V, e, 1.15 * big, 1, B.hue, 0, 0); else if (B.wisp === 'burst') { this.mark('burst', V, e, 1.7 * big, 1, B.hue, 0.18 + 0.2 * age, s.seed + Math.floor(real * 24)); this.mark('glow', V, e, 1.3, 0.9, B.hue, 0, 0); } else this.mark(B.wisp, V, e, (B.wisp === 'puff' ? 1.5 : 1.35) * big, 1, B.hue, B.wisp === 'puff' ? 0.12 + 0.1 * Math.sin(real * 20 + s.seed) : 0.3 + 0.25 * age, s.seed * 1.7 + (B.wisp === 'puff' ? real * 2 : 0)); }
    if (B.form && this.nf < BLOW.forms) {
      D.position.copy(V); D.scale.setScalar(big); D.quaternion.setFromUnitVectors(Z, W); if (B.spin) D.quaternion.multiply(Q.setFromAxisAngle(Z, real * B.spin + s.seed)); if (B.flip) { D.quaternion.multiply(Q.setFromAxisAngle(Z, 0.45)).multiply(Q.setFromAxisAngle(Y, real * B.flip + s.seed)); }
      D.updateMatrix(); this.forms.setMatrixAt(this.nf, D.matrix); this.forms.setColorAt(this.nf, C.set(B.form === 'shard' || B.form === 'dart' ? B.hue : 0xffffff)); this.pick.setX(this.nf++, FORM_LIST.indexOf(B.form));
    }
  }

  /** 벼린 탄의 앞머리 */
  private hot(at: THREE.Vector3, hue: number): void { this.mark('glow', at, at, 2.3, 1.1, hue, 0, 0); this.mark('glow', at, at, 1.1, 1.2, 0xfff6e4, 0, 0); }
  /** 제 탄줄기를 다른 묶음이 그리는 영웅(볼코바, 아스테르): 그 줄기 위에 굵은 꼬리를 덧댄다 */
  private blaze(p: ProjectileState, hue: number, real: number, seed: number): void {
    const U = this.st.unit, x = p.target.x - p.pos.x, z = p.target.y - p.pos.y, l = Math.hypot(x, z) || 1, L = Math.min(10, Math.hypot(p.pos.x - p.from.x, p.pos.y - p.from.y) * U); if (L < 0.3) return; V.set(p.pos.x * U, this.st.heightAt(p.pos.x * U, p.pos.y * U) + 6.7, p.pos.y * U); D.position.set(V.x - x / l * L, V.y, V.z - z / l * L);
    this.mark('comet', V, D.position, 1.5, 1.2, hue, (real * 1.7 + seed * 0.37) % 1, seed * 3.1); this.hot(V, hue);
  }

  /** 닿은 자국. t 0~1 */
  private land(h: Hit, t: number): void {
    if (h.key in TROOP_BASICS && this.nm > this.cap * 0.7) return; const B = basicOf(h.key), c = h.hue, g = h.might, z = BLOW.size * h.k * (1 + 0.34 * g), o = h.pos, e = D.position.copy(o).add(h.dir), more = !this.lite && crush.keep > 0.7 && !(h.key in TROOP_BASICS && B.touch !== 'blunt'), tilt = (h.seed % 2 ? 1 : -1) * (0.5 + 0.35 * rnd(h.seed + 7)), sd = h.seed * 1.31 % 40;
    if (h.dud) { this.mark('puff', o, e, 1.5, 0.6, DUST, t, sd); return; }
    switch (B.touch) {
      case 'cut': this.mark('cut', o, e, z * 1.22, 1, c, t, sd, Math.PI / 2 + tilt); if (more) this.mark('burst', o, e, z * 0.8, 0.8, c, t, sd); break;
      case 'claw': this.mark('claw', o, e, z * 1.2, 1, c, t, sd, Math.PI / 2 + tilt * 0.9); if (more) this.mark('drops', o, e, z * 0.85, 0.8, c, t, sd); break;
      case 'pierce': { W.copy(o).addScaledVector(h.dir, 1.5 + 2.6 * Math.min(1, t * 3)); V.copy(o).addScaledVector(h.dir, -2.4 + 3.4 * t); this.mark('comet', W, V, 0.62 * h.k * (1 + 0.4 * g), 1 - t, c, t, sd); this.mark('burst', o, e, z * 0.92, 1, c, t, sd); break; }
      case 'blunt': this.mark('burst', o, e, z * 0.9, 0.9, c, t, sd); this.mark('chips', o, e, z * 1.05, 0.9, MAGIC.has(h.key) ? c : IRON, t, sd); if (more) this.mark('shock', o, e, z, 0.7, c, t, sd); break;
      case 'spark': this.mark('burst', o, e, z, 1, c, t, sd); this.mark('glow', o, e, z * 0.75, 0.9, c, t, sd); break;
      case 'ice': this.mark('chips', o, e, z * 1.2, 1, c, t, sd); this.mark('burst', o, e, z * 0.7, 0.85, c, t, sd); if (more) this.mark('puff', o, e, z * 0.7, 0.5, c, t, sd); break;
      case 'soul': this.mark('puff', o, e, z * (h.key === 'charon' ? 1.05 : 0.92), 0.85, c, t, sd); if (more) this.mark('glow', o, e, z * 0.7, 0.8, c, t, sd); break;
      case 'sound': this.mark('arcs', o, e, z * 1.1, 1, c, t, sd); if (more) this.mark('glow', o, e, z * 0.6, 0.7, c, t, sd); break;
      case 'wet': this.mark('drops', o, e, z * 1.05, 1, c, t, sd); if (more) this.mark('puff', o, e, z * 0.65, 0.45, c, t, sd); break;
      case 'volt': W.copy(o).addScaledVector(h.dir, 1.9); W.y += 1.4; V.copy(o).addScaledVector(h.dir, -1.6); V.y -= 1.6; this.mark('volt', W, V, 0.9, 1, c, t, sd); this.mark('burst', o, e, z * 0.85, 0.9, c, t, sd); break;
      case 'blast': this.mark('burst', o, e, z * 1.25, 1, c, t, sd); this.mark('glow', o, e, z * 1.1, 1, c, t, sd); this.mark('shock', o, e, z * 1.3, 0.8, c, t, sd); this.mark('chips', o, e, z * 1.2, 0.9, 0xa08468, t, sd); break;
    }
    if (g > 0.25) { this.mark('shock', o, e, z * 1.2, 0.95 * g, c, t, sd + 5); this.mark('glow', o, e, z * 0.85, 0.65 * g, c, t, sd); if (g > 0.6 && B.touch !== 'spark' && B.touch !== 'pierce') this.mark('burst', o, e, z * 1.05, 0.9, c, t, sd + 3); }
  }

  dispose(): void { for (const o of [this.forms, this.marks]) { o.removeFromParent(); o.geometry.dispose(); (o.material as THREE.Material).dispose(); } this.forms.dispose(); this.guns.clear(); this.bodies.clear(); this.shots.clear(); this.swings.clear(); this.hits.length = 0; }
}
