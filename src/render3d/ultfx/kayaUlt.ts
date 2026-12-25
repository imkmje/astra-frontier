/**
 * 카야 「정조준」 · 올가미 던지기 · 연막 구르기 · 부관의 한 발 · 궁극기 「정오의 여섯 발」 입체 연출 (그림만, 5.112)
 * 읽는 값: state.mechanic.deadeye (겨누는 적·남은 발), state.smokes, state.bountyFx (짧은 그림), state.ultRuns 의 highNoon.
 *
 *  · 과녁     : 지금 쏘면 쓰러질 큰 적 위에 금빛 조준 표시. 이어 쏠 수 있을 때는 빠르게 뛴다.
 *  · 겨누기   : 총구에서 적까지 조준선이 서고, 커다란 조준 표시가 돌며 오므라든다.
 *  · 한 발    : 납작한 총구 불꽃과 먼지 고리, 긴 연기 자국. 쓰러뜨리면 금화가 튀고 「+4」가 뜬다.
 *  · 올가미   : 밧줄 고리가 날아가며 커졌다가 땅에서 확 조여든다. 묶인 적은 몸에 밧줄이 감긴다.
 *  · 연막     : 모래빛 연기가 뭉게뭉게 피어 자리를 덮는다.
 *  · 같이 잡자: 노린 적의 머리 위에 수배 전단이 붙는다.
 *  · 궁극기   : 머리 위로 한낮의 해가 떠오르고 땅에 시계 눈금 열둘이 선다. 시곗바늘이 정오에 닿으면 탄피 여섯이 차례로 튄다.
 */
import * as THREE from 'three';
import type { BattleState, UnitState } from '../../engine/types';
import { deadeyeMech, deadeyeOpen, deadeyeReach, deadeyeReady, killShot } from '../../engine/bounty';
import { heroUnit } from '../../engine/hero';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, Sprites, bandTex, canvasTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { puffTex, thinRing } from './fKit';
import { snowTex } from '../puffs';

const TAU = Math.PI * 2;
const GOLD = new THREE.Color(0xffc45c), WHITE = new THREE.Color(1, 1, 1), PALE = new THREE.Color(1.5, 1.35, 1), RED = new THREE.Color(0xff5a32), SMOKE = new THREE.Color(0xe6dccb), DARK = new THREE.Color(0x15100a);
/** 과녁을 달아 줄 만한 적의 체력 (작은 적까지 달면 화면이 어지럽다) */
const MARK_HP = 150, MARK_MAX = 8;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const std = (color: number, r: number, mt: number, em = 0, ei = 0, vertexColors = false) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: mt, emissive: em, emissiveIntensity: ei, flatShading: true, vertexColors, side: THREE.DoubleSide });

class Prop {
  readonly mesh: THREE.InstancedMesh; private n = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private readonly max: number, shadow = true) { this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.count = 0; }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, sx: number, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0): void {
    if (this.n >= this.max || sx < 0.02 || sy < 0.02) return;
    this.mesh.setMatrixAt(this.n++, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz)));
  }
  end(): void { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}

/** 꼬인 밧줄 고리: 밝은 가닥과 어두운 가닥이 번갈아 */
function ropeGeo(): THREE.BufferGeometry {
  const g = new THREE.TorusGeometry(1, 0.032, 5, 72).rotateX(Math.PI / 2).toNonIndexed(), p = g.getAttribute('position'), c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 3) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), k = Math.floor((a / TAU + 1) * 36 + (p.getY(i) > 0 ? 0.5 : 0)) % 2 ? 1 : 0.5;
    for (let j = 0; j < 3; j++) { c[(i + j) * 3] = 0.93 * k; c[(i + j) * 3 + 1] = 0.76 * k; c[(i + j) * 3 + 2] = 0.48 * k; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
  return g;
}
/** 해: 도톰한 원판과 둘레의 햇살 열여섯 */
function rayGeo(): THREE.BufferGeometry {
  const v: number[] = [];
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, w = i % 2 ? 0.05 : 0.08, L = i % 2 ? 1.5 : 1.85, r = 1.14; v.push(Math.cos(a - w) * r, Math.sin(a - w) * r, 0, Math.cos(a + w) * r, Math.sin(a + w) * r, 0, Math.cos(a) * L, Math.sin(a) * L, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); g.computeVertexNormals(); return g;
}
/** 조준 표시: 네 귀퉁이 꺾쇠 + 가운데 점 (어두운 테를 둘러 밝은 땅에서도 보인다) */
const reticle = (): THREE.Texture | null => canvasTex(128, (g, c) => {
  const draw = (w: number, col: string) => {
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
    for (let i = 0; i < 4; i++) { const sx = i % 2 ? 1 : -1, sy = i > 1 ? 1 : -1, o = 46, k = 24; g.beginPath(); g.moveTo(c + sx * (o - k), c + sy * o); g.lineTo(c + sx * o, c + sy * o); g.lineTo(c + sx * o, c + sy * (o - k)); g.stroke(); }
    g.beginPath(); g.arc(c, c, 3 + w * 0.35, 0, TAU); g.fill();
  };
  draw(17, 'rgba(20,14,6,0.85)'); draw(8, '#ffffff');
});
/** 커다란 조준 표시: 원 둘 + 눈금 열둘 + 십자 */
const scope = (): THREE.Texture | null => canvasTex(256, (g, c) => {
  const draw = (w: number, col: string) => {
    g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(c, c, 104, 0, TAU); g.stroke(); g.lineWidth = w * 0.6; g.beginPath(); g.arc(c, c, 66, 0, TAU); g.stroke();
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r = i % 3 ? 92 : 78; g.beginPath(); g.moveTo(c + Math.cos(a) * r, c + Math.sin(a) * r); g.lineTo(c + Math.cos(a) * 104, c + Math.sin(a) * 104); g.stroke(); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; g.beginPath(); g.moveTo(c + Math.cos(a) * 20, c + Math.sin(a) * 20); g.lineTo(c + Math.cos(a) * 60, c + Math.sin(a) * 60); g.stroke(); }
  };
  draw(17, 'rgba(20,14,6,0.8)'); draw(8, '#ffffff');
});

/** 수배 전단: 누런 종이에 「수배」, 투구 쓴 그림자, 붉은 줄 */
const poster = (): THREE.Texture | null => canvasTex(256, (g) => {
  g.translate(38, 8);
  g.fillStyle = 'rgba(16,10,4,0.9)'; g.fillRect(-5, -5, 190, 250);
  g.fillStyle = '#ecd7a4'; g.beginPath(); g.moveTo(2, 2); g.lineTo(178, 4); g.lineTo(177, 214); g.lineTo(150, 238); g.lineTo(3, 236); g.closePath(); g.fill();
  g.fillStyle = '#b8955a'; g.beginPath(); g.moveTo(177, 214); g.lineTo(150, 238); g.lineTo(152, 212); g.closePath(); g.fill();
  g.strokeStyle = '#7a5528'; g.lineWidth = 4; g.strokeRect(13, 13, 154, 186);
  g.fillStyle = '#3a1c0c'; g.font = '900 50px "Pretendard Variable", Pretendard, "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('수 배', 90, 45);
  g.fillStyle = '#5a3a1e'; g.beginPath(); g.arc(90, 112, 27, 0, TAU); g.fill(); g.beginPath(); g.moveTo(38, 186); g.quadraticCurveTo(44, 142, 90, 140); g.quadraticCurveTo(136, 142, 142, 186); g.closePath(); g.fill();
  g.fillStyle = '#ecd7a4'; g.fillRect(74, 108, 32, 7);
  g.fillStyle = '#c23a1e'; g.fillRect(18, 203, 118, 22);
  g.fillStyle = '#2a2018'; for (const [x, y] of [[12, 11], [168, 12]]) { g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); }
});

/** 짧은 글자판 (「+4」): 글자가 바뀔 때만 다시 그린다 */
class Plate {
  readonly sprite: THREE.Sprite; private readonly cv: HTMLCanvasElement | null; private readonly tex: THREE.CanvasTexture | null; private key = '';
  constructor() {
    this.cv = typeof document === 'undefined' ? null : document.createElement('canvas');
    if (this.cv) { this.cv.width = 192; this.cv.height = 96; }
    this.tex = this.cv ? new THREE.CanvasTexture(this.cv) : null; if (this.tex) this.tex.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); this.sprite.renderOrder = 30; this.sprite.visible = false;
  }
  show(text: string, x: number, y: number, z: number, h: number, k: number): void {
    if (text !== this.key) {
      this.key = text; const g = this.cv?.getContext('2d');
      if (g && this.tex) { g.clearRect(0, 0, 192, 96); g.font = '800 60px "Pretendard Variable", Pretendard, "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(18,13,4,0.92)'; g.lineWidth = 13; g.strokeText(text, 96, 50); g.fillStyle = '#ffd277'; g.fillText(text, 96, 50); this.tex.needsUpdate = true; }
    }
    this.sprite.visible = k > 0.01; this.sprite.position.set(x, y, z); this.sprite.scale.set(h * 2, h, 1); this.sprite.material.opacity = k;
  }
  dispose(): void { this.tex?.dispose(); this.sprite.material.dispose(); }
}

export function makeKayaUlt(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const dot = softDot(), ringT = thinRing(0.07), hoopT = thinRing(0.018), band = bandTex(), puffT = puffTex(4), billows = [0, 1, 2].map((k) => snowTex(k, [0.45, 0.36, 0.26], [0.98, 0.92, 0.82])), postT = poster(), retT = reticle(), scopeT = scope();
  const rings = new Sprites(60, ringT, true, true, 6), glows = new Sprites(60, dot, false, true, 9), pools = new Sprites(6, dot, true, false, 4), hoops = new Sprites(4, hoopT, true, true, 6), cloud = new Sprites(220, puffT, false, false, 8), heaps = billows.map((b) => new Sprites(40, b, false, false, 8)), posts = new Sprites(6, postT, false, false, 15), marks = new Sprites(24, retT, false, false, 13), scopes = new Sprites(10, scopeT, false, false, 14);
  const lines = new Beams(40, band, false, 7), beams = new Beams(60, band, true, 8), sparks = new Sparks(300, dot, true);
  const ropeMat = () => std(0xffffff, 0.95, 0, 0x5a4424, 0.45, true), brass = () => std(0xd9a24a, 0.3, 0.85, 0x5a3608, 0.4);
  const rope = new Prop(ropeGeo(), ropeMat(), 40), cord = new Prop(new THREE.CylinderGeometry(0.13, 0.13, 1, 5).translate(0, 0.5, 0), std(0xd2ab6c, 0.95, 0, 0x4a3818, 0.4), 60);
  const coin = new Prop(new THREE.CylinderGeometry(1, 1, 0.22, 12), std(0xffc23e, 0.25, 0.9, 0x8a5200, 0.55), 160), shard = new Prop(new THREE.ConeGeometry(0.4, 1, 4).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0xffd98a, toneMapped: false }), 90, false);
  const slug = new Prop(new THREE.CapsuleGeometry(0.16, 1.5, 3, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff0c8, toneMapped: false }), 12, false);
  const round = new Prop(new THREE.CylinderGeometry(0.3, 0.32, 1.1, 10), brass(), 16), tip = new Prop(new THREE.ConeGeometry(0.3, 0.62, 10).translate(0, 0.86, 0), std(0xc06a3a, 0.35, 0.8, 0x3a1406, 0.4), 12);
  const post = new Prop(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), brass(), 14), hand = new Prop(new THREE.CylinderGeometry(0, 1, 1, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.45).translate(0, 0.5, 0).rotateX(Math.PI / 2), brass(), 2);
  const sunMat = () => new THREE.MeshBasicMaterial({ color: 0xfff0be, toneMapped: false, side: THREE.DoubleSide }), sun = new Prop(new THREE.CircleGeometry(1, 40), sunMat(), 1, false), rim = new Prop(new THREE.TorusGeometry(1.06, 0.05, 6, 44), std(0xe89a34, 0.4, 0.6, 0xc06410, 1), 1, false), rays = new Prop(rayGeo(), new THREE.MeshBasicMaterial({ color: 0xffb648, toneMapped: false, side: THREE.DoubleSide }), 1, false);
  const props = [rope, cord, coin, shard, slug, round, tip, post, hand, sun, rim, rays], sprites = [rings, hoops, glows, pools, cloud, ...heaps, marks, scopes, posts], plates = Array.from({ length: 8 }, () => new Plate());
  group.add(...props.map((p) => p.mesh), ...sprites.map((p) => p.mesh), lines.mesh, beams.mesh, sparks.mesh, ...plates.map((p) => p.sprite));
  const clock = new Clock(), burst = new Set<string>(), posted = new Map<string, number>(), tint = new THREE.Color();

  const vfx: UltVfx = {
    group, kick: 0,
    update(st: BattleState, ctx: VfxCtx): void {
      const t = st.time, dt = clock.step(t), run = st.ultRuns?.find((r) => r.kind === 'highNoon'), mech = deadeyeMech(st, 'player');
      if (!mech && !run && !st.smokes?.length && !st.bountyFx?.length && sparks.live === 0) { if (group.visible) group.visible = false; return; }
      group.visible = true;
      for (const p of props) p.begin(); for (const p of sprites) p.begin(ctx.camera); lines.begin(ctx.camera); beams.begin(ctx.camera); for (const p of plates) p.sprite.visible = false;
      const G = ctx.ground, n3 = ctx.heavy ? 1 : 0.55, once = (k: string): boolean => { if (burst.has(k)) return false; burst.add(k); return true; };
      const byId = (uid: number | undefined): UnitState | undefined => (uid === undefined ? undefined : st.units.find((u) => u.uid === uid));
      const cq = ctx.camera.quaternion;
      /** 막대를 두 점 사이에 (밧줄) */
      const tie = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number) => { const dx = bx - ax, dy = by - ay, dz = bz - az, h = Math.hypot(dx, dz), L = Math.hypot(h, dy); cord.put(ax, ay, az, w, L, w, Math.atan2(h, dy), Math.atan2(dx, dz), 0); };
      /** 총구: 몸 앞, 어깨 높이 */
      const muzzle = (h: UnitState, a: number): [number, number, number] => { const top = ctx.topOf(h), x = h.pos.x * S + Math.cos(a) * top * 0.6, z = h.pos.y * S + Math.sin(a) * top * 0.6; return [x, G(h.pos.x * S, h.pos.y * S) + top * 0.72, z]; };

      // ── 지금 쏘면 쓰러질 큰 적 ──
      const hero = heroUnit(st, 'player'), aim = st.mechanic?.deadeye?.aim;
      if (mech && hero && !aim && deadeyeReady(st)) {
        const open = deadeyeOpen(st), R = deadeyeReach(st, mech, 'player');
        const list = st.units.filter((u) => u.side === 'enemy' && u.hp > 0 && u.stats.maxHp >= MARK_HP && Math.hypot(u.pos.x - hero.pos.x, u.pos.y - hero.pos.y) <= R + u.radius && killShot(st, mech, u)).sort((a, b) => b.hp - a.hp || a.uid - b.uid).slice(0, MARK_MAX);
        const beat = open ? 1 + 0.16 * Math.abs(Math.sin(t * 9)) : 1 + 0.05 * Math.sin(t * 4);
        for (const u of list) { const x = u.pos.x * S, z = u.pos.y * S; marks.add(x, G(x, z) + ctx.topOf(u) * 0.55, z, (u.radius * S * 2.3 + 1.6) * beat, GOLD, open ? 1 : 0.85, 0); }
      }
      // ── 겨누기 ──
      const mark = byId(aim?.uid);
      if (aim && mark && hero) {
        const x = mark.pos.x * S, z = mark.pos.y * S, y = G(x, z) + ctx.topOf(mark) * 0.55, q = Math.min(1, Math.max(0, (t - aim.start) / Math.max(0.05, aim.at - aim.start))), e = smooth(q), size = mark.radius * S * 2.4 + 2.2, [mx, my, mz] = muzzle(hero, hero.turretAngle);
        scopes.add(x, y, z, size * (3.1 - 2.1 * e), tint.copy(GOLD).lerp(RED, e), 0.35 + 0.65 * e, (1 - e) * 1.9); marks.add(x, y, z, size * (0.75 + 0.1 * Math.sin(t * 30)), RED, e);
        lines.add(mx, my, mz, x, y, z, 0.1 + 0.26 * e, DARK, 1); lines.add(mx, my, mz, x, y, z, 0.05 + 0.15 * e, RED, 1); glows.add(mx, my, mz, 1.2 + 1.8 * e, GOLD, 0.8 * e);
      }

      // ── 같이 잡자: 노린 적 머리 위의 수배 전단 ──
      for (const u of st.units) {
        if (u.side !== 'enemy' || u.hp <= 0) continue; const b = u.buffs.find((q) => q.from === 'ky_posse'); if (!b) continue;
        const x = u.pos.x * S, z = u.pos.y * S, top = G(x, z) + ctx.topOf(u), key = `${u.uid}`, first = posted.get(key) ?? t; if (!posted.has(key)) posted.set(key, t);
        const age = t - first, on = smooth(age / 0.14), out = smooth((b.until - t) / 0.4), slam = 1 + 1.6 * (1 - on), h = 4.2 + 0.2 * u.radius * S;
        posts.add(x, Math.min(top, G(x, z) + 6.5) + h * 0.5, z + 0.6, h * slam * (0.4 + 0.6 * out), WHITE, on * out, 0.05 * Math.sin(t * 2.2 + u.uid) + 0.22 * Math.sin(age * 26) * Math.max(0, 1 - age / 0.5)); marks.add(x, top - ctx.topOf(u) * 0.45, z, u.radius * S * 2.4 + 2 + 0.3 * Math.sin(t * 5), RED, 0.95 * out);
        if (age > 0.12 && age < 0.6) rings.add(x, G(x, z) + 0.2, z, 5 + 13 * smooth((age - 0.12) / 0.48), GOLD, 1.4 * (1 - (age - 0.12) / 0.48), 0);
        if (age > 0.12 && once(`post:${u.uid}:${first}`)) vfx.kick = Math.max(vfx.kick, 0.04);
      }
      for (const [k] of posted) if (!st.units.some((u) => `${u.uid}` === k && u.hp > 0 && u.buffs.some((q) => q.from === 'ky_posse'))) posted.delete(k);

      // ── 연막 ──
      for (const k of st.smokes ?? []) {
        const age = t - k.at, left = k.until - t, x = k.x * S, z = k.y * S, R = k.r * S, a = smooth(age / 0.3) * smooth(left / 1.1), n = Math.round(46 * n3);
        for (let i = 0; i < n; i++) { // 가장자리는 짙고 높게, 안쪽은 옅고 낮게: 안에 선 병력이 보여야 한다
          const q = Math.sqrt((i + 0.5) / n), b = i * 2.4 + t * 0.05 * (i % 2 ? 1 : -1), r = R * 0.92 * q * (0.25 + 0.75 * smooth(age / 0.45)), px = x + Math.cos(b) * r, pz = z + Math.sin(b) * r, w = R * (0.5 + 0.2 * hash(i, 4)) * (0.55 + 0.45 * smooth(age / 0.5)) * (1.12 - 0.3 * q) * (1 + 0.05 * Math.sin(t * 1.1 + i));
          heaps[i % 3].add(px, G(px, pz) + 0.5 + 1.3 * q * q + (1 - smooth(left / 1.1)) * 1.6, pz, w, WHITE, (0.2 + 0.42 * q * q) * a, 0.3 * Math.sin(t * 0.35 + i * 1.7));
        }
      }

      // ── 짧은 그림 ──
      let np = 0;
      for (const f of st.bountyFx ?? []) {
        const age = t - f.at; if (age < 0) continue;
        const x = f.x * S, z = f.y * S, x2 = (f.x2 ?? f.x) * S, z2 = (f.y2 ?? f.y) * S, key = `${f.kind}:${f.at}:${f.x2 ?? f.x | 0}`, a = Math.atan2(z2 - z, x2 - x);
        if (f.kind === 'shot' || f.kind === 'far') {
          if (age > 0.9) continue;
          const far = f.kind === 'far', h = byId(f.uid), top = h ? ctx.topOf(h) : 2.4, mx = far ? x : x + Math.cos(a) * top * 0.6, mz = far ? z : z + Math.sin(a) * top * 0.6, my = far ? G(x, z) + 26 : G(x, z) + top * 0.72, y2 = G(x2, z2) + 1.4, fly = Math.min(1, age / 0.07), k = 1 - age / 0.9;
          const hx = mx + (x2 - mx) * fly, hy = my + (y2 - my) * fly, hz = mz + (z2 - mz) * fly;
          if (fly < 1) slug.put(hx, hy, hz, 1.5, 1.5, 2.6, Math.atan2(my - y2, Math.hypot(x2 - mx, z2 - mz)), Math.atan2(x2 - mx, z2 - mz));
          // 총알이 지나간 자국: 가는 빛이 먼저 꺼지고 흐린 연기가 남아 넓어진다
          lines.add(mx, my, mz, hx, hy, hz, 0.75 * k * k, SMOKE, 1); if (age < 0.24) { lines.add(mx, my, mz, hx, hy, hz, 0.5 * (1 - age / 0.24), PALE, 1); beams.add(mx, my, mz, hx, hy, hz, 1.6, GOLD, 1.5 * (1 - age / 0.24)); }
          if (age < 0.13 && !far) { const e = 1 - age / 0.13; for (let j = 0; j < 7; j++) { const b = j ? (j / 6 - 0.58) * 2.6 : 0, L = (j ? 2 : 5) * (0.5 + 0.5 * e) * (j ? 0.7 + 0.5 * hash(j, f.at) : 1); shard.put(mx, my, mz, 0.9 * e, L, 0.9 * e, Math.PI / 2 - (j ? 0.35 * (hash(j, 7) - 0.3) : 0), Math.PI / 2 - (a + b)); } glows.add(mx, my, mz, 8 * e, GOLD, 1.2 * e); }
          if (!far) for (let j = 0; j < 9; j++) { const b = a + (hash(j, 5) - 0.5) * 1.6, d = (1 - (1 - Math.min(1, age / 0.7)) ** 3) * (1.2 + 2.6 * hash(j, 6)); cloud.add(mx + Math.cos(b) * d, my + age * 1.3 * hash(j, 8), mz + Math.sin(b) * d, 1.1 + 2.6 * age, SMOKE, 0.5 * k, j); }
          if (age < 0.5 && !far) rings.add(x, G(x, z) + 0.15, z, 3 + 9 * smooth(age / 0.5), GOLD, 0.9 * (1 - age / 0.5), 0);
          if (age > 0.06) { // 맞은 자리
            const g = age - 0.06, e = Math.max(0, 1 - g / 0.3), big = f.k ? 1.5 : 1;
            if (e > 0) { glows.add(x2, y2, z2, 6 * big * e, GOLD, 1.3 * e); for (let j = 0; j < 9 * big; j++) { const b = hash(j, f.at) * TAU, up = 0.3 + hash(j, 3) * 1, d = 0.6 + g * 14 * big; shard.put(x2 + Math.cos(b) * Math.cos(up) * d, y2 + Math.sin(up) * d, z2 + Math.sin(b) * Math.cos(up) * d, 0.6 * e, 1.9 * e * big, 0.6 * e, Math.PI / 2 - up, Math.PI / 2 - b); } }
            if (g < 0.45) rings.add(x2, G(x2, z2) + 0.18, z2, 10 * big * smooth(g / 0.45), f.k ? PALE : GOLD, 1.4 * (1 - g / 0.45), 0);
            if (once(key)) { vfx.kick = Math.max(vfx.kick, f.k ? 0.06 : 0.035); for (let j = 0; j < Math.ceil(22 * n3 * big); j++) { const b = a + (hash(j, 11) - 0.5) * 1.5, v = 8 + hash(j, 12) * 16; sparks.emit(x2, y2, z2, Math.cos(b) * v, 2 + hash(j, 13) * 9, Math.sin(b) * v, 0.35 + hash(j, 14) * 0.3, 0.5, GOLD, 1.6, 20, 1.5, 0.6); } }
          }
        } else if (f.kind === 'pay') {
          if (age > 1.7) continue;
          const y = G(x, z), rich = f.k ?? 4, n = Math.min(26, rich >= 100 ? 26 : rich >= 20 ? 14 : 6), out = 1 - smooth((age - 1.35) / 0.35);
          for (let i = 0; i < n; i++) { // 튀어 올랐다가 떨어져 한 번 튄다
            const b = hash(i, f.at) * TAU, v = 1.5 + hash(i, 2) * (2 + n * 0.12), up = 9 + hash(i, 3) * 6, T = 2 * up / 26, g = age, first = g < T, tt = first ? g : Math.min(g - T, T * 0.45), h = first ? up * g - 13 * g * g : Math.max(0, up * 0.45 * tt - 13 * tt * tt), d = v * Math.min(g, T * 1.45), rest = g > T * 1.45, s = (rich >= 20 ? 0.62 : 0.5) * out;
            const px = x + Math.cos(b) * d, pz = z + Math.sin(b) * d; coin.put(px, G(px, pz) + 0.3 + h + (first ? 1 * (1 - g / T) : 0), pz, s, s, s, rest ? 0.12 : g * (9 + i % 5), i * 1.7, rest ? 0 : g * 4);
          }
          if (np < plates.length) { const e = smooth(age / 0.12), hgt = rich >= 100 ? 3.4 : rich >= 20 ? 2.7 : 2.1; plates[np++].show(`+${rich}`, x, y + 3.4 + 2.2 * smooth(age / 0.9), z, hgt * (e + 0.35 * Math.max(0, 1 - Math.abs(age - 0.12) / 0.1)), e * out); }
          if (rich >= 20 && age < 0.6) rings.add(x, y + 0.2, z, 14 * smooth(age / 0.6), GOLD, 1.5 * (1 - age / 0.6), 0);
        } else if (f.kind === 'lasso') {
          const R = (f.r ?? 100) * S, stun = f.k ?? 1.5, T = 0.26, y2 = G(x2, z2); if (age > stun + 0.45) continue;
          const h = heroUnit(st, 'player'), hy = G(x, z) + (h ? ctx.topOf(h) * 0.75 : 2);
          if (age < T) { // 날아가며 커진다: 비스듬히 누운 고리가 돈다
            const q = age / T, e = smooth(q), lx = x + (x2 - x) * e, lz = z + (z2 - z) * e, ly = hy + (y2 + 0.6 - hy) * e + Math.sin(q * Math.PI) * 6, r = 1.4 + (R - 1.4) * e;
            rope.put(lx, ly, lz, r, 7 + 4 * e, r, 0.5 * (1 - e), age * 14, 0.35 * (1 - e)); tie(x, hy, z, lx - Math.cos(a) * r, ly, lz - Math.sin(a) * r, 1);
          } else { // 땅에 닿아 확 조여든다
            const g = age - T, pull = 1 - (1 - Math.min(1, g / 0.32)) ** 3, r = R * (1 - 0.66 * pull), out = 1 - smooth((age - stun) / 0.4), jig = 1 + 0.03 * Math.sin(t * 26) * out;
            for (let i = 0; i < 2; i++) rope.put(x2, y2 + 0.55 + i * 0.75, z2, r * jig * (1 - i * 0.07), 11 * out, r * jig * (1 - i * 0.07), 0, t * 0.4 + i, 0.03 * Math.sin(t * 9 + i));
            tie(x2 - Math.cos(a) * r, y2 + 0.7, z2 - Math.sin(a) * r, x2 - Math.cos(a) * (r + 5 * out + 1), y2 + 0.15, z2 - Math.sin(a) * (r + 5 * out + 1) + 0.8 * Math.sin(t * 7), 0.9 * out);
            // 묶인 적의 몸에 감긴 밧줄
            let m = 0; for (const u of st.units) { if (u.side !== 'enemy' || u.hp <= 0 || u.slowFactor > 0 || t >= u.slowUntil || Math.hypot(u.pos.x - f.x2!, u.pos.y - f.y2!) > (f.r ?? 100) + u.radius || ++m > 14) continue; const ux = u.pos.x * S, uz = u.pos.y * S, w = u.radius * S * 0.78, H = ctx.topOf(u); rope.put(ux, G(ux, uz) + H * 0.48, uz, w, 7, w, 0.14, u.uid, 0.1); rope.put(ux, G(ux, uz) + H * 0.62, uz, w * 0.94, 7, w * 0.94, -0.12, u.uid + 1, -0.08); }
            if (g < 0.6) { const n = Math.round(22 * n3); for (let i = 0; i < n; i++) { const b = i / n * TAU, d = R * (1 - 0.62 * pull) + hash(i, 4), px = x2 + Math.cos(b) * d, pz = z2 + Math.sin(b) * d; heaps[i % 3].add(px, G(px, pz) + 0.5 + g * 1.4, pz, 2 + 2.6 * g, WHITE, 0.75 * (1 - g / 0.6), 0.2 * i); } rings.add(x2, y2 + 0.18, z2, R * 2 * (1 - 0.6 * pull), GOLD, 1.3 * (1 - g / 0.6), 0); }
            if (once(key)) vfx.kick = Math.max(vfx.kick, 0.045);
          }
        } else if (f.kind === 'roll') {
          if (age > 1.1) continue; const k = 1 - age / 1.1, n = Math.round(20 * n3);
          for (let i = 0; i < n; i++) { const q = i / (n - 1 || 1), d = age - q * 0.18; if (d < 0) continue; const px = x + (x2 - x) * q + (hash(i, 3) - 0.5) * 1.6, pz = z + (z2 - z) * q + (hash(i, 5) - 0.5) * 1.6; heaps[i % 3].add(px, G(px, pz) + 0.5 + d * 1.2, pz, 2 + 3 * d, WHITE, 0.85 * k, 0.2 * i); }
          if (age < 0.35) glows.add(x, G(x, z) + 1.2, z, 9 * (1 - age / 0.35), GOLD, 0.9 * (1 - age / 0.35));
        }
      }

      // ── 정오의 여섯 발 ──
      if (run) {
        const age = t - run.start, rise = Math.max(0.1, run.fire - run.start), left = run.until - t, out = smooth(left / 0.5), h = byId(run.uid), x = (h?.pos.x ?? run.x) * S, z = (h?.pos.y ?? run.y) * S, y = G(x, z), q = smooth(age / rise), R = 12.5;
        // 해: 화면 안쪽 위로 떠오른다. 늘 카메라를 본다
        _e.setFromQuaternion(cq, 'YXZ'); const sr = 3.3 * smooth(age / (rise * 0.7)) * out, sy = y + 2 + 5.5 * q, sz = z - 11; sun.put(x, sy, sz, sr, sr, sr, _e.x, _e.y); rim.put(x, sy, sz, sr, sr, sr, _e.x, _e.y); rays.put(x, sy, sz, sr * (1 + 0.07 * Math.sin(t * 7)), sr * (1 + 0.07 * Math.sin(t * 7)), sr, _e.x, _e.y, t * 0.35); glows.add(x, sy, sz, sr * 6, GOLD, 0.55 * q * out);
        pools.add(x, y + 0.08, z, R * 3.6, GOLD, 0.2 * q * out); hoops.add(x, y + 0.18, z, R * 2.24, GOLD, 1.1 * q * out, 0);
        // 시계 눈금 열둘과 바늘: 정오(화면 위쪽)에 닿으면 멎는다
        for (let i = 0; i < 12; i++) { const a = i / 12 * TAU - Math.PI / 2, g = smooth((age - i * 0.03) / 0.22) * out, big = i % 3 === 0, px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R; post.put(px, G(px, pz) + 0.05, pz, big ? 0.75 : 0.45, (big ? 1.5 : 0.8) * g, (big ? 2.6 : 1.5) * g, 0, Math.PI / 2 - a); }
        const turn = -Math.PI / 2 - (1 - q) * 4.4 + (q >= 1 ? 0.02 * Math.sin(t * 40) * Math.max(0, 1 - (age - rise) / 0.3) : 0); hand.put(x, y + 0.5, z, 0.75 * out, 0.75, R * 0.86 * smooth(age / 0.25) * out, 0, Math.PI / 2 - turn); hand.put(x, y + 0.42, z, 0.95 * out, 0.8, R * 0.55 * smooth(age / 0.25) * out, 0, Math.PI / 2 - (-Math.PI / 2 - (1 - q) * 0.9));
        // 머리 위에서 도는 탄환 여섯: 쏠 때마다 하나씩 탄피만 튄다
        const top = y + (h ? ctx.topOf(h) : 3) + 2.4;
        for (let i = 0; i < run.shots; i++) {
          const a = i / run.shots * TAU + t * 0.9, g = smooth((age - 0.15 - i * 0.08) / 0.2), shot = i < run.n, px = x + Math.cos(a) * 3.1, pz = z + Math.sin(a) * 3.1;
          if (!shot) { round.put(px, top, pz, g * 1.35, g * 1.35, g * 1.35, 0.25, -a); tip.put(px, top, pz, g * 1.35, g * 1.35, g * 1.35, 0.25, -a); }
          else { const d = t - (run.fire + i * run.gap); if (d < 0.8) round.put(px + Math.cos(a) * d * 5, top + 5 * d - 14 * d * d, pz + Math.sin(a) * d * 5, 1.2, 0.95, 1.2, d * 13, i, d * 9); }
        }
        // 과녁 여섯: 떠오르는 동안 하나씩 새겨진다
        for (let i = run.n; i < run.picks.length; i++) { const u = byId(run.picks[i]); if (!u || u.hp <= 0) continue; const g = smooth((age - 0.2 - i * 0.1) / 0.18); if (g <= 0) continue; const ux = u.pos.x * S, uz = u.pos.y * S, uy = G(ux, uz) + ctx.topOf(u) * 0.55, size = u.radius * S * 2.4 + 2.4, next = i === run.n && t > run.fire - run.gap; scopes.add(ux, uy, uz, size * (2.4 - 1.3 * g) * (next ? 1 + 0.08 * Math.sin(t * 34) : 1), next ? RED : GOLD, g, (1 - g) * 1.6 + (next ? t * 1.5 : 0)); }
        if (once(`noon:${run.start}`)) vfx.kick = Math.max(vfx.kick, 0.05);
        if (q >= 1 && once(`noon12:${run.start}`)) { vfx.kick = Math.max(vfx.kick, 0.09); for (let j = 0; j < Math.ceil(40 * n3); j++) { const b = j / 40 * TAU, v = 12 + hash(j, 2) * 8; sparks.emit(x + Math.cos(b) * R, y + 0.6, z + Math.sin(b) * R, Math.cos(b) * v, 3 + hash(j, 3) * 4, Math.sin(b) * v, 0.5, 0.55, GOLD, 1.5, 12, 1.5, 0.6); } }
        const since = age - rise; if (since > 0 && since < 0.8) rings.add(x, y + 0.2, z, R * 2 + 70 * smooth(since / 0.8), PALE, 1.4 * (1 - since / 0.8), 0);
      }
      if (burst.size > 300) burst.clear();
      for (const p of props) p.end(); for (const p of sprites) p.end(); lines.end(); beams.end(); sparks.tick(dt, ctx.camera);
    },
    dispose(): void { for (const p of props) p.dispose(); for (const p of sprites) p.dispose(); for (const p of plates) p.dispose(); lines.dispose(); beams.dispose(); sparks.dispose(); disposeTex(dot, ringT, hoopT, band, puffT, postT, ...billows, retT, scopeT); },
  };
  return vfx;
}
