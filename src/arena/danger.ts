/**
 * 적이 깔아 둔 위험한 자리. 스킬 그림은 저마다 빛깔이 달라 난전에서는 누구 것인지 알기 어렵다.
 * 그래서 서 있으면 다치는 적의 자리에는 모두 똑같은 붉은 테를 스킬 그림 위에 두른다. 규칙은 읽기만 하고, 우리 편 눈에 안 보이는 것은 알려 주지 않는다.
 */
import type { Side, Vec2 } from '../engine/types';
import { inView } from './groundfx';
import { segD2 } from './ground';
import { coming, isLine, type Rove } from './rove';
import { coming as nearing } from './trek';
import { blowR, lasting } from './vigil';
import { FLOCK, HOURS } from './errand';
import { annalZones } from './annalzone';
import { frontZones } from './frontzone';
import { rowZones } from './rowzone';
import { surgeZones } from './surgezone';
import { boltZones } from './boltzone';
import { duskZones } from './duskzone';
import { towZones } from './towzone';
import { HUNT, THRUST, lasting as hunting } from './hunt';
import { LINE, PUSH, STONE, endsOf, frontOf, pending, standing as bounded } from './bound';
import { ATTEN, VEIL, coming as mustering, lasting as standing } from './muster';
import { FALLING, coming as fated, lasting as hung } from './fate';
import { TWIST, blowing, frontAt } from './gust';
import { signOf } from './signfx';
import type { ArenaState } from './rules';

export interface Zone { pos: Vec2; r: number; /** 짙기 0~1 */ k: number; /** 줄이면 끝점과 반폭 */ to?: Vec2; wide?: number }
interface Laid { kind: string; side: Side; pos: Vec2; r: number; born?: number; at: number; until: number; gone?: number; lit?: number }

/** 머무르면 거듭 다치거나 곧 터지는 것들 (지뢰와 덫은 숨겨진 것이라 넣지 않는다) */
const HOT = { elems: ['blizzard', 'iceage', 'smelter', 'storm'], tides: ['whirl', 'field'], hatch: ['acid'], relics: ['wail', 'nade', 'storm'], posts: ['rain', 'rift', 'big'], orbits: ['shroud', 'guns'], glades: ['sun', 'mist'] } as const;
/** 카야·무영·시구르의 것: 떨어지기 전까지만 두르는 것과, 이어지는 동안 내내 두르는 것 */
const SOON: ReadonlySet<Rove['kind']> = new Set(['lasso', 'toss', 'aim', 'timber', 'tree', 'ice']), LONG: ReadonlySet<Rove['kind']> = new Set(['noon', 'revel']);
/** 자리의 가장자리까지 남은 거리 (안이면 0 아래) */
export const gapTo = (z: Zone, p: Vec2): number => (z.to ? Math.sqrt(segD2(p, z.pos, z.to)) - z.wide! : Math.hypot(z.pos.x - p.x, z.pos.y - p.y) - z.r);
/** in 테가 떠오르는 시간 · out 스러지는 시간 (초) · cap 한꺼번에 두르는 수 */
export const DANGER = { in: 0.18, out: 0.25, cap: 8 };

/** 지금 붉은 테를 두를 자리들. near 에 가까운 것부터 cap 개까지. out 에 채워 돌려준다 */
export function dangers(a: ArenaState, near: Vec2, out: Zone[] = []): Zone[] {
  out.length = 0; const now = a.b.time;
  const add = (p: Omit<Laid, 'kind'>): void => {
    if (p.side !== 'enemy' || p.lit || p.gone) return;
    const k = Math.min(1, (now - (p.born ?? p.at)) / DANGER.in, (p.until - now) / DANGER.out); if (k > 0 && inView(a, p)) out.push({ pos: p.pos, r: p.r, k });
  };
  for (const key of Object.keys(HOT) as Array<keyof typeof HOT>) for (const p of a[key] as Laid[]) if ((HOT[key] as readonly string[]).includes(p.kind)) add(p);
  for (const c of a.clouds) add(c);
  for (const p of a.roves) {
    if (p.side !== 'enemy' || p.gone || !(LONG.has(p.kind) || SOON.has(p.kind) && coming(a, p)) || p.kind === 'toss' && p.face === 2) continue;
    const l = isLine(p.kind), k = Math.min(1, (now - p.born) / DANGER.in, ((LONG.has(p.kind) ? p.until : p.at) - now) / DANGER.out); if (k > 0 && inView(a, l ? p : { ...p, to: undefined })) out.push(l ? { pos: p.pos, r: p.r, k, to: p.to, wide: p.wide } : { pos: p.pos, r: p.r, k });
  }
  // 비아토르·나디르의 것: 떨어지기 전의 지팡이·들어 올리기·짓누르기·모으기, 열려 있는 길과 뒤집히는 하늘
  for (const p of a.treks) {
    const long = p.kind === 'road' || p.kind === 'flip', soon = p.kind === 'staff' || p.kind === 'lift' || p.kind === 'press' || p.kind === 'pull' || p.kind === 'drop';
    if (p.side !== 'enemy' || p.gone || !(long || soon && nearing(a, p))) continue; const end = long ? p.until : p.at;
    const k = Math.min(1, (now - p.born) / DANGER.in, (end - now) / DANGER.out); if (k <= 0) continue;
    if (p.kind === 'road') { if (inView(a, p)) out.push({ pos: p.pos, r: p.r, k, to: p.to, wide: p.wide }); } else if (inView(a, { ...p, to: undefined })) out.push({ pos: p.pos, r: p.r, k });
  }
  // 벨켄·레테의 것: 터뜨릴 만큼 찬 화구와 곧 터질 자리, 떨어질 돌과 용암, 이어지는 자장가와 밤
  for (const p of a.vigils) {
    if (p.side !== 'enemy' || !lasting(a, p) || p.kind === 'rest') continue;
    for (const f of p.falls) { const k = Math.min(1, (f.at - now) / DANGER.out); if (!f.hit && k > 0 && inView(a, { ...p, pos: f, r: f.r })) out.push({ pos: { x: f.x, y: f.y }, r: f.r, k }); }
    if (p.kind === 'bombs' || p.kind === 'mount' && now >= p.at || p.kind === 'vent' && p.press < 0.25) continue; const end = p.kind === 'mount' || p.kind === 'hush' || p.kind === 'stoke' || p.kind === 'blow' ? p.at : p.until, k = Math.min(1, (now - p.born) / DANGER.in, (end - now) / DANGER.out);
    if (k > 0 && inView(a, p)) out.push({ pos: p.pos, r: p.kind === 'vent' ? blowR(p) : p.kind === 'mount' ? 120 : p.r, k });
  }
  // 하겐·이바르의 것: 떨어질 포탄과 고드름, 부딪힐 자리, 구를 발, 드리운 장막과 닫힌 밤
  for (const p of a.musters) {
    if (p.side !== 'enemy' || !standing(a, p)) continue;
    for (const f of p.falls) { const k = Math.min(1, (f.at - now) / DANGER.out); if (!f.hit && k > 0 && inView(a, { ...p, to: undefined, pos: f, r: f.r })) out.push({ pos: { x: f.x, y: f.y }, r: f.r, k }); }
    const soon = (p.kind === 'charge' || p.kind === 'atten') && mustering(a, p); if (!soon && p.kind !== 'veil' && p.kind !== 'dome') continue;
    const k = Math.min(1, (now - p.born) / DANGER.in, ((soon ? p.at : p.until) - now) / DANGER.out); if (k <= 0) continue;
    if (p.kind === 'veil') { if (inView(a, p)) out.push({ pos: p.pos, r: p.r, k, to: p.to, wide: VEIL.wide }); } else if (inView(a, { ...p, to: undefined })) out.push({ pos: p.pos, r: p.kind === 'atten' ? ATTEN.r : p.r, k });
  }
  // 메리디아·누비의 것: 볕이 도는 해시계와 정오의 판, 떨어질 볕과 소포, 재채기, 내리는 답장, 머무는 홀씨 떼
  for (const p of a.errands) {
    if (p.side !== 'enemy' || p.gone || p.kind === 'wind' || p.kind === 'mail' || !inView(a, p as never)) continue; const end = p.kind === 'flare' ? p.at : p.kind === 'hours' ? p.at + HOURS.every * (HOURS.n - 1) + HOURS.last : p.until;
    const k = Math.min(1, (now - p.born) / DANGER.in, (end - now) / DANGER.out); if (k > 0) out.push({ pos: p.pos, r: p.r, k });
  }
  for (const h of a.heroes) { const f = h.side === 'enemy' ? h.errand.flock : null; if (f && f.mode === 'stay' && now < f.until && inView(a, { side: h.side, pos: f, r: FLOCK.r } as never)) out.push({ pos: { x: f.x, y: f.y }, r: FLOCK.r, k: Math.min(1, (f.until - now) / DANGER.out) }); }
  // 라엘·리코의 것: 떨어질 별과 주사위, 던져진 폭탄과 동전, 떠 있는 북극성
  for (const p of a.fates) {
    if (p.side !== 'enemy' || !hung(a, p)) continue;
    if (p.kind === 'pole' || p.kind === 'allin') for (const f of p.falls) { const k = Math.min(1, (f.at - now) / DANGER.out); if (!f.hit && k > 0 && inView(a, { ...p, to: undefined, pos: f, r: f.r })) out.push({ pos: { x: f.x, y: f.y }, r: f.r, k }); }
    const bomb = p.kind === 'play' && p.cards.includes('bomb') && p.n < 2, soon = (p.kind === 'fall' || p.kind === 'comet' || p.kind === 'stake') && fated(a, p); if (!soon && !bomb && p.kind !== 'pole') continue;
    const c = bomb ? p.to : p.pos, r = bomb ? 85 : p.kind === 'fall' ? FALLING.r : p.r, k = Math.min(1, (now - p.born) / DANGER.in, ((soon ? p.at : p.until) - now) / DANGER.out); if (k > 0 && inView(a, { ...p, to: undefined, pos: c, r })) out.push({ pos: c, r, k });
  }
  // 아레의 것: 그어질 선(그은 뒤에는 넘지 말라고 옅게), 떨어질 돌기둥, 미끄러져 올 돌벽의 길, 솟을 둥근 벽
  for (const p of a.bounds) {
    if (p.side !== 'enemy' || !bounded(a, p)) continue; const wait = pending(a, p), k = Math.min(1, (now - p.born) / 0.12);
    if (p.kind === 'line') { const [A, B] = endsOf(p); if (inView(a, { side: p.side, pos: A, to: B, r: LINE.wide } as never)) out.push({ pos: A, r: wait ? LINE.wide : 9, k: wait ? k : 0.45 * Math.min(1, (p.until - now) / DANGER.out), to: B, wide: wait ? LINE.wide : 9 }); }
    else if (p.kind === 'push') { const l = frontOf(p, now), q = (d: number): Vec2 => ({ x: p.pos.x + Math.cos(p.dir) * d, y: p.pos.y + Math.sin(p.dir) * d }), to = q(24 + PUSH.far), from = q(wait ? 24 : l); if (inView(a, { side: p.side, pos: from, to, r: PUSH.half } as never)) out.push({ pos: from, r: PUSH.half, k, to, wide: PUSH.half }); }
    else if (wait && inView(a, { side: p.side, pos: p.pos, r: p.r } as never)) out.push({ pos: p.pos, r: p.r, k: p.kind === 'stone' ? 0.4 + 0.6 * Math.min(1, (now - p.born) / STONE.late) : k });
  }
  // 도하의 것: 찌를 길, 날아오는 거수 창의 길, 내리찍을 자리, 고인 산
  for (const p of a.hunts) {
    if (p.side !== 'enemy' || !hunting(a, p) || p.kind === 'gain' || p.kind === 'hook' || p.kind === 'vault') continue;
    if (p.kind === 'spear' && p.met) { const r = p.up ? HUNT.jaw : HUNT.r; if (inView(a, { side: p.side, pos: p.to, r } as never)) out.push({ pos: p.to, r, k: 0.35 + 0.65 * Math.min(1, (now - p.met) / HUNT.bind) }); continue; } // 줄이 끊기면 내리찍을 자리
    const line = p.kind === 'thrust' || p.kind === 'spear', k = Math.min(1, (now - p.born) / DANGER.in, ((p.kind === 'drop' ? p.at : p.until) - now) / DANGER.out); if (k <= 0) continue;
    if (!line) { if (inView(a, { side: p.side, pos: p.pos, r: p.r } as never)) out.push({ pos: p.pos, r: p.r, k }); continue; }
    const to = { x: p.pos.x + Math.cos(p.dir) * p.r, y: p.pos.y + Math.sin(p.dir) * p.r }, wide = p.kind === 'spear' ? HUNT.wide : THRUST.wide; if (inView(a, { side: p.side, pos: p.pos, to, r: wide } as never)) out.push({ pos: p.pos, r: wide, k, to, wide });
  }
  duskZones(a, now, DANGER.in, DANGER.out, out); // 베스페르의 것
  towZones(a, now, DANGER.in, DANGER.out, out); // 타래의 것
  annalZones(a, now, DANGER.in, DANGER.out, out); // 칼릭스의 것
  frontZones(a, now, DANGER.in, DANGER.out, out); // 모스의 것
  rowZones(a, now, DANGER.in, DANGER.out, out); // 도르의 것
  surgeZones(a, now, DANGER.in, DANGER.out, out); // 라훈의 것
  boltZones(a, now, DANGER.in, DANGER.out, out); // 이르마의 것
  // 타마르의 것: 열리는 바람길, 작살이 쏟아질 자리, 나아가는 회오리, 폭풍 벽이 아직 지나지 않은 길
  for (const p of a.gusts) {
    if (p.side !== 'enemy' || !blowing(a, p) || p.kind === 'sail' || p.kind === 'arc' || p.kind === 'bolt') continue;
    const k = Math.min(1, (now - p.born) / DANGER.in, ((p.kind === 'wind' ? p.at : p.until) - now) / DANGER.out); if (k <= 0) continue;
    if (p.kind === 'rain' || p.kind === 'twister') { if (inView(a, { side: p.side, pos: p.pos, r: p.kind === 'twister' ? TWIST.r : p.r } as never)) out.push({ pos: p.pos, r: p.r, k }); continue; }
    const x = p.kind === 'front' ? frontAt(a, p) : 0, from = { x: p.pos.x + Math.cos(p.dir) * x, y: p.pos.y + Math.sin(p.dir) * x }; if (inView(a, { side: p.side, pos: from, to: p.to, r: p.r } as never)) out.push({ pos: from, r: p.r, k, to: p.to, wide: p.r });
  }
  // 원작에서 온 스킬: 곧 떨어질 자리와 머무는 구역, 이어지는 광선. 스스로 톱니 테를 두르는 것(signfx)은 뺀다
  for (const e of a.b.effects) {
    if (e.side !== 'enemy' || signOf(e)) continue; const f = e.effect; let r = 0, end = 0, to: Vec2 | undefined;
    if (f.kind === 'damageArea') { r = f.radius; end = f.delay ?? 0; } else if (f.kind === 'zone' && !f.spin && f.damagePerTick > 0) { r = f.radius; end = f.duration; } else if (f.kind === 'beam' && !f.wave) { r = f.width / 2; end = f.duration; to = { x: e.pos.x + Math.cos(e.dir) * f.length, y: e.pos.y + Math.sin(e.dir) * f.length }; }
    const k = Math.min(1, e.elapsed / DANGER.in, (end - e.elapsed) / DANGER.out); if (r > 0 && k > 0 && inView(a, { side: e.side, pos: e.pos, to, r })) out.push(to ? { pos: e.pos, r, k, to, wide: r } : { pos: e.pos, r, k });
  }
  if (out.length > DANGER.cap) { const far = (z: Zone) => gapTo(z, near); out.sort((p, q) => far(p) - far(q)); out.length = DANGER.cap; }
  return out;
}
