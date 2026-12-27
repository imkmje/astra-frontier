/** 연출용 파티클·흔들림. 시뮬레이션 상태에 쌓이므로 일시정지하면 함께 멈춘다 */
import { rand } from './rng';
import { landDelay } from '../data/attackMotion';
import { FLAME, feelOf, isClose, isThrown, materialOf, shotOf, toneOf, weaponOf, deathBodyOf } from '../data/combatSound';
import { unitById } from '../data/roster';
import type { BattleState, HitMaterial, ParticleKind, SoundKind, UnitDef, UnitState, Vec2 } from './types';

const MAX_PARTICLES = 700;

const MAX_SOUNDS = 48;
/** 소리 요청. 아무도 안 꺼내 가면(시험 실행 등) 오래된 것부터 버린다 */
export function sound(s: BattleState, kind: SoundKind, pos?: Vec2): void {
  if (s.sounds.length >= MAX_SOUNDS) s.sounds.shift();
  s.sounds.push(pos ? { kind, pos: { x: pos.x, y: pos.y } } : { kind });
}

/** 이보다 한 번에 많이 깎으면 묵직한 타격 */
export const BIG_HIT = 40;
/** 5.57 맞는 소리. 총격전에서 수십 개가 쏟아져도 경보·폭발을 밀어내지 않게, 줄이 반 넘게 차면 넣지 않는다 */
export function hitSound(s: BattleState, by: UnitDef | undefined, style: UnitDef['projectile']['style'], to: UnitDef | HitMaterial | undefined, pos: Vec2, damage: number): void {
  const lead = isLead(by) || (typeof to !== 'string' && isLead(to));
  if (!to || s.sounds.length >= (lead ? MAX_SOUNDS : MAX_SOUNDS / 2)) return;
  const w = weaponOf(by, style), tone = by && toneOf(by);
  s.sounds.push({
    kind: 'hit', pos: { x: pos.x, y: pos.y },
    hit: { w, m: typeof to === 'string' ? to : materialOf(to), big: damage >= BIG_HIT, feel: feelOf(by, w), ...(tone ? { tone } : {}) },
    ...(by && isClose(by) ? { delay: landDelay(by.id) } : {}), ...(lead ? { lead } : {}),
  });
}

/**
 * 5.59 묵직한 한 방의 흔적: 맞은 쪽은 맞은 방향으로 움찔 밀리고, 몸으로 친 쪽은 닿은 자세에서 잠깐 멈칫한다.
 * 화면(units3d)만 읽는다. 자리·속도·피해는 건드리지 않고 난수도 쓰지 않으므로 전투 결과는 같다.
 */
export function heavyMark(s: BattleState, by: UnitState | undefined, to: UnitState, from: Vec2, damage: number): void {
  if (damage < BIG_HIT) return;
  const def = by && unitById.get(by.defId), close = !!def && isClose(def), at = s.time + (close ? landDelay(def.id) : 0);
  // 같은 피해라도 덩치가 큰 적은 덜 밀린다
  const k = Math.min(1, 0.3 + damage / 260) * Math.min(1, 0.35 + (damage / Math.max(1, to.stats.maxHp)) * 3);
  if (!to.jolt || s.time - to.jolt.at > 0.15 || k > to.jolt.k) to.jolt = { at, dir: Math.atan2(to.pos.y - from.y, to.pos.x - from.x), k };
  if (close) by!.hitchAt = at;
}

/** 5.58 공격을 시작하는 소리: 몸으로 치면 바람 가르는 소리, 던지면 던지는 소리, 불을 뿜으면 불길. 나머지는 총성 */
export function attackSound(s: BattleState, by: UnitDef, shot: SoundKind, pos: Vec2, cleaves = false, style = by.projectile.style): void {
  if (by.projectile.cleave?.flame || FLAME.has(by.id)) sound(s, 'flame', pos);
  else if (by.tempo?.kind === 'drum') sound(s, 'drum', pos);
  else if (cleaves || isClose(by)) {
    if (s.sounds.length >= MAX_SOUNDS) return;
    s.sounds.push({ kind: 'swing', pos: { x: pos.x, y: pos.y }, hit: { w: weaponOf(by, by.projectile.style), m: materialOf(by), big: by.tags.includes('heavy') || by.tags.includes('armored') } });
  } else sound(s, isThrown(by) ? 'toss' : shotOf(by, style, shot), pos);
  if (isLead(by)) s.sounds[s.sounds.length - 1].lead = true;
}

export function emit(
  s: BattleState, kind: ParticleKind, pos: Vec2, color: string,
  o: { count?: number; speed?: number; life?: number; size?: number; drag?: number; dir?: number; spread?: number } = {},
): void {
  const count = o.count ?? 1;
  for (let i = 0; i < count; i++) {
    if (s.particles.length >= MAX_PARTICLES) s.particles.shift(); // 오래된 것부터 버림
    const ang = o.dir !== undefined ? o.dir + (rand(s) - 0.5) * (o.spread ?? Math.PI) : rand(s) * Math.PI * 2;
    const sp = (o.speed ?? 0) * (0.4 + rand(s) * 0.8);
    const life = (o.life ?? 0.5) * (0.7 + rand(s) * 0.6);
    s.particles.push({
      kind, color, pos: { x: pos.x, y: pos.y },
      vel: { x: Math.cos(ang) * sp, y: Math.sin(ang) * sp },
      life, maxLife: life, size: o.size ?? 3, drag: o.drag ?? 2,
    });
  }
}

/** 명중 */
export function hitFx(s: BattleState, pos: Vec2, color: string, heavy: boolean): void {
  emit(s, 'spark', pos, color, { count: heavy ? 7 : 3, speed: heavy ? 220 : 160, life: 0.25, size: 2 });
  if (heavy) emit(s, 'ring', pos, color, { life: 0.3, size: 26 });
}

/** 폭발 (스플래시·스킬) */
export function explosionFx(s: BattleState, pos: Vec2, radius: number, color: string, quiet = false, blow: boolean | 'soft' = false): void {
  if (!quiet) sound(s, radius >= 90 ? 'boomBig' : 'boomSmall', pos);
  emit(s, 'flash', pos, '#ffffff', { life: 0.18, size: radius * 1.2 });
  if (blow) s.particles[s.particles.length - 1].blow = true;
  emit(s, 'ring', pos, color, { life: 0.45, size: radius });
  emit(s, 'spark', pos, color, { count: 10, speed: 320, life: 0.35, size: 2 });
  emit(s, 'ember', pos, blow ? color : '#ffcf7a', { count: 6, speed: 120, life: 0.7, size: 2.5 });
  emit(s, 'smoke', pos, '#56626e', { count: 4, speed: 30, life: 1.2, size: radius * 0.35, drag: 1 });
  if (blow === 'soft') for (const p of s.particles.slice(-4)) p.blow = true; // 5.151 산·물·빛에서는 잿빛 연기가 나지 않는다
  addShake(s, Math.min(0.6, radius / 300));
}

/** 5.61 소리를 먼저 들려줄 병력: 보스와 영웅 */
const isLead = (d: UnitDef | undefined): boolean => !!d && (d.tags.includes('boss') || d.tags.includes('hero'));

/** 유닛 파괴 */
export function deathFx(s: BattleState, pos: Vec2, size: number, color: string, def?: UnitDef): void {
  const body = def && deathBodyOf(def);
  sound(s, size >= 14 ? 'deathBig' : 'deathSmall', pos);
  if (body) s.sounds[s.sounds.length - 1].body = body;
  if (isLead(def)) s.sounds[s.sounds.length - 1].lead = true;
  emit(s, 'flash', pos, '#ffffff', { life: 0.15, size: size * 3 });
  emit(s, 'debris', pos, color, { count: Math.min(10, 3 + Math.round(size / 3)), speed: 140, life: 0.8, size: 3 });
  emit(s, 'smoke', pos, '#4a545e', { count: 3, speed: 20, life: 1.4, size: size, drag: 1 });
  if (size >= 14) addShake(s, Math.min(0.5, size / 60));
}

export function addShake(s: BattleState, amount: number): void {
  s.shake = Math.min(1, s.shake + amount);
}

export function updateParticles(s: BattleState, dt: number): void {
  const ps = s.particles;
  let w = 0;
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i];
    p.life -= dt;
    if (p.life <= 0) continue;
    const k = Math.max(0, 1 - p.drag * dt);
    p.vel.x *= k; p.vel.y *= k;
    p.pos.x += p.vel.x * dt; p.pos.y += p.vel.y * dt;
    ps[w++] = p;
  }
  ps.length = w;
  s.shake = Math.max(0, s.shake - dt * 2.2);
  s.flash = Math.max(0, s.flash - dt * 3);
}
