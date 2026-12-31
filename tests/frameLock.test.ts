import { describe, expect, it } from 'vitest';
import { FrameLock } from '../src/render3d/frameLock';
import { PACE, Pacer } from '../src/render3d/pacer';

/** seconds 초 동안 ms 간격으로 그린다. 해상도 배율이 바뀐 횟수를 돌려준다 */
function play(p: Pacer, l: FrameLock, ms: number, seconds: number, watch = true): number {
  let n = 0;
  for (let t = 0; t < seconds * 1000; t += ms) {
    if (watch) p.hold = l.step(ms, p.stuck && p.scale > PACE.floor + 1e-6);
    if (p.tick(ms / 1000)) n++;
  }
  return n;
}

describe('6.0.8 저전력 모드에서 화면이 흐려졌다 돌아오지 않는다', () => {
  it('살피지 않으면 쉬는 때가 끝날 때마다 다시 낮춰 본다', () => {
    const p = new Pacer(), l = new FrameLock();
    play(p, l, 1000 / 30, 20, false);
    expect(play(p, l, 1000 / 30, 300, false)).toBeGreaterThan(5);
  });
  it('30번에 묶인 것을 알면 처음 한 번만 낮춰 보고 만다', () => {
    const p = new Pacer(), l = new FrameLock();
    play(p, l, 1000 / 30, 20);
    expect(l.on).toBe(true);
    expect(p.scale).toBe(1);
    expect(play(p, l, 1000 / 30, 300)).toBe(0);
  });
  it('저전력 모드를 끄면 풀린다', () => {
    const p = new Pacer(), l = new FrameLock();
    play(p, l, 1000 / 30, 20); play(p, l, 1000 / 60, 5);
    expect(l.on).toBe(false);
  });
  it('그냥 느린 기기는 묶인 것으로 보지 않는다', () => {
    const p = new Pacer(), l = new FrameLock();
    for (let i = 0; i < 3000; i++) l.step([22, 41, 29, 48][i % 4], true);
    expect(l.on).toBe(false);
    expect(play(p, l, 1000 / 42, 6)).toBeGreaterThan(0); // 조절기는 그대로 일한다
  });
});
