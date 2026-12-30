/** 판을 멈추면 싸움 소리는 잦아들고 단추 소리는 난다. 본편의 소리 길에는 손대지 않는다 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** 소리를 내지 않고 이어진 길과 크기만 적는 가짜 소리 판. 크기는 마지막으로 정한 값으로 본다 */
interface Node { id: number; kind: string; out: Set<Node>; gain: Param; [k: string]: unknown }
interface Param { value: number; log: string[]; setTargetAtTime(v: number, t: number, tau: number): void; setValueAtTime(v: number, t: number): void; exponentialRampToValueAtTime(v: number, t: number): void; cancelScheduledValues(t: number): void }
let made: Fake;
class Fake {
  currentTime = 0; state = 'running'; sampleRate = 100; nodes: Node[] = []; destination: Node; wires: string[] = [];
  constructor() { made = this; this.destination = this.node('dest'); }
  param(v = 1): Param { const p: Param = { value: v, log: [], setTargetAtTime: (x, t, tau) => { p.value = x; p.log.push(`T${x},${t},${tau}`); }, setValueAtTime: (x, t) => { p.value = x; p.log.push(`V${x},${t}`); }, exponentialRampToValueAtTime: (x) => { p.log.push(`E${x}`); }, cancelScheduledValues: () => { p.log.push('C'); } }; return p; }
  node(kind: string): Node {
    const n: Node = { id: this.nodes.length, kind, out: new Set(), gain: this.param(), frequency: this.param(), Q: this.param(), playbackRate: this.param(), threshold: this.param(), ratio: this.param(), pan: this.param(),
      connect: (to: Node) => { n.out.add(to); this.wires.push(`${kind}${n.id}>${to.kind}${to.id}`); return to; }, disconnect: () => { n.out.clear(); this.wires.push(`${kind}${n.id}x`); }, start: () => { n.on = true; }, stop: () => { /* 끝나는 때는 보지 않는다 */ } };
    this.nodes.push(n); return n;
  }
  createGain = () => this.node('gain'); createDynamicsCompressor = () => this.node('comp'); createWaveShaper = () => this.node('shape'); createConvolver = () => this.node('verb'); createBiquadFilter = () => this.node('filter'); createStereoPanner = () => this.node('pan'); createOscillator = () => this.node('osc'); createBufferSource = () => this.node('buf'); createMediaElementSource = () => this.node('media');
  createBuffer = (_: number, n: number) => ({ getChannelData: () => new Float32Array(n) });
  resume = () => { this.state = 'running'; return Promise.resolve(); }; suspend = () => { this.state = 'suspended'; return Promise.resolve(); };
}
/** 이 마디에서 스피커까지 가는 가장 큰 길의 크기 */
const loud = (n: Node): number => (n.kind === 'dest' ? 1 : Math.max(0, ...[...n.out].map((o) => loud(o))) * (n.kind === 'gain' && ![...n.out].some((o) => o.kind === 'shape') ? n.gain.value : 1)); // 넘침 막이 앞의 1/3 은 막이가 되돌리므로 셈에서 뺀다
const boot = async (soft: boolean) => { vi.resetModules(); const { sfx, HUSH } = await import('../src/audio/sfx'); sfx.soft = soft; sfx.prefs = { master: 1, sfx: 1, music: 1, muted: false }; sfx.unlock(); return { sfx, HUSH }; };
type Sfx = Awaited<ReturnType<typeof boot>>['sfx'];
/** 낸 소리의 첫 마디. lead 는 내 영웅의 소리 */
const ring = (sfx: Sfx, lead: boolean): Node => { const n = made.nodes.length; expect(sfx.custom((k, t, v) => k.tone('sine', 100, 100, t, 8, v), 1, 0, 0, 0.5, lead)).not.toBeNull(); return made.nodes.slice(n).find((x) => x.kind === 'osc')!; };
const ear = (o: Node): number => { const env = [...o.out][0]; return Math.max(0, ...[...env.out].map(loud)); };
const press = (sfx: Sfx): Node => { made.currentTime += 1; const n = made.nodes.length; sfx.ui('tap'); return made.nodes.slice(n).find((x) => x.kind === 'osc')!; };

beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('window', { AudioContext: Fake, setTimeout }); vi.stubGlobal('fetch', () => Promise.resolve({ ok: false })); vi.stubGlobal('Audio', class { paused = true; play = () => { this.paused = false; return Promise.resolve(); }; pause = () => { this.paused = true; }; load = () => { /* 없음 */ }; removeAttribute = () => { /* 없음 */ }; }); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('멈춤 화면의 소리', () => {
  it('멈추면 내 소리도 남의 소리도 울림도 잠기고, 단추 소리는 그대로 난다', async () => {
    const { sfx } = await boot(true), l = [ring(sfx, true), ring(sfx, false)]; for (const o of l) expect(ear(o)).toBe(1);
    sfx.hush(true); for (const o of l) expect(ear(o)).toBe(0); expect(ear(press(sfx))).toBe(1);
  });
  it('길게 멈췄다 이으면 울리던 소리는 되살아나지 않고, 새 소리는 온전하게 난다', async () => {
    const { sfx } = await boot(true), old = ring(sfx, true); sfx.hush(true); made.currentTime += 3; sfx.hush(false);
    expect(ear(old)).toBe(0); expect(ear(ring(sfx, true))).toBe(1); expect(ear(ring(sfx, false))).toBe(1);
  });
  it('아주 짧게 멈췄으면 울리던 소리가 이어진다', async () => {
    const { sfx, HUSH } = await boot(true), old = ring(sfx, true); sfx.hush(true); made.currentTime += HUSH.slack / 2; sfx.hush(false); expect(ear(old)).toBe(1);
  });
  it('배경음은 낮아졌다가 돌아오고, 멈춘 채 크기를 바꿔도 낮은 채로 따른다', async () => {
    const { sfx, HUSH } = await boot(true); sfx.startMusic(); const m = made.nodes.find((n) => n.kind === 'media')!, bus = [...[...m.out][0].out][0];
    const full = bus.gain.value; sfx.hush(true); expect(bus.gain.value).toBeCloseTo(full * HUSH.music, 6); expect(bus.gain.value).toBeGreaterThan(0);
    sfx.setPrefs({ music: 0.5 }); expect(bus.gain.value).toBeCloseTo(full * 0.5 * HUSH.music, 6); sfx.hush(false); expect(bus.gain.value).toBeCloseTo(full * 0.5, 6);
  });
  it('화면을 벗어났다 돌아와도 소리가 죽지 않는다', async () => {
    const { sfx } = await boot(true); sfx.startMusic(); const old = ring(sfx, true), g = made.nodes.filter((n) => n.kind === 'gain');
    sfx.rest(true); sfx.hush(true, true); expect(made.state).toBe('suspended'); expect(g.some((n) => n.gain.log.includes('V0,0'))).toBe(true); // 잦아들 틈 없이 닫는다
    made.state = 'interrupted'; sfx.rest(false); expect(made.state).toBe('running'); expect(ear(old)).toBe(0); expect(ear(press(sfx))).toBe(1);
    made.currentTime += 2; sfx.hush(false); expect(ear(ring(sfx, true))).toBe(1);
  });
  it('손이 닿기 전에 멈춰 있었어도 소리가 풀린 뒤 제대로 잠기고 열린다', async () => {
    vi.resetModules(); const { sfx } = await import('../src/audio/sfx'); sfx.soft = true; sfx.prefs = { master: 1, sfx: 1, music: 1, muted: false }; sfx.hush(true); sfx.unlock();
    expect(ear(ring(sfx, true))).toBe(0); made.currentTime += 1; sfx.hush(false); expect(ear(ring(sfx, true))).toBe(1);
  });
  it('본편에는 멈춤 길이 없고, 싸움 소리가 전처럼 효과음 길로 곧장 간다', async () => {
    const { sfx } = await boot(false), a = made.nodes.length, o = ring(sfx, true), wires = made.wires.length; sfx.hush(true); expect(made.wires.length).toBe(wires); expect(ear(o)).toBe(1);
    await boot(true); expect(made.nodes.length - a).toBe(3); // 아레나에만 있는 것: 넘침 막이 둘과 멈춤 길 하나
  });
});
