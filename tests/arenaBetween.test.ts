import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLog } from '../src/engine/types';
import { GangWatch } from '../src/arena/coach';
import { nextDay, onNewDay } from '../src/arena/day';
import { GATES, type GateKind, type GatePlan } from '../src/arena/gate';
import { gateTitle, took } from '../src/arena/GateRoom';
import { enter, newRun, reopen } from '../src/arena/gates';
import { gateTally } from '../src/arena/gatewhy';
import { flip } from '../src/arena/practice';
import { rowHint } from '../src/arena/Records';
import { Unfinished } from '../src/arena/ResumeCard';
import { bodyOf, look, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';

beforeEach(() => { const m = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }); });

describe('연습 판의 조언', () => {
  const said = (a: ArenaState) => a.feed.filter((f) => f.text.includes('물러나세요')).length;
  it('가만히 선 허수아비를 두고 물러나라고 하지 않는다. 맞서 싸우게 켜면 알린다', () => {
    const a = createArena({ hero: 'lennox', seed: 3, practice: true }), w = new GangWatch(); for (let i = 0; i < 30; i++) { stepArena(a); w.step(a); }
    const u = bodyOf(a, a.heroes[0])!, close = () => { for (const h of a.heroes) if (h.side === 'enemy') { const v = bodyOf(a, h)!; v.pos = { x: u.pos.x + 150, y: u.pos.y }; } look(a); }; close(); w.step(a); expect(said(a)).toBe(0);
    flip(a, 'fight'); close(); w.step(a); expect(said(a)).toBe(1);
  });
});

describe('날짜가 바뀔 때', () => {
  it('다음 자정까지 남은 시간을 기기의 시각으로 잰다', () => {
    expect(nextDay(new Date(2026, 11, 31, 23, 59, 30))).toBe(30_000); expect(nextDay(new Date(2026, 0, 1, 0, 0, 0))).toBe(24 * 3600_000);
  });
  it('켜 둔 채 자정을 넘기거나, 재웠다 켜면 새 날을 알린다. 같은 날이면 조용하다', () => {
    vi.useFakeTimers(); const doc = new EventTarget(); vi.stubGlobal('document', doc); const got: string[] = [];
    try {
      vi.setSystemTime(new Date(2026, 11, 29, 23, 50)); const off = onNewDay((d) => got.push(d));
      doc.dispatchEvent(new Event('visibilitychange')); expect(got).toEqual([]);
      vi.advanceTimersByTime(11 * 60_000); expect(got).toEqual(['2026-12-30']);
      vi.setSystemTime(new Date(2027, 0, 2, 8, 0)); doc.dispatchEvent(new Event('visibilitychange')); expect(got).toEqual(['2026-12-30', '2027-01-02']); // 자는 동안에는 시계가 울리지 않는다
      off(); vi.setSystemTime(new Date(2027, 0, 5)); doc.dispatchEvent(new Event('visibilitychange')); expect(got).toHaveLength(2);
    } finally { vi.useRealTimers(); }
  });
  it('지난 날의 관문은 며칠 것인지 적는다', () => {
    const climb = newRun('velo', 'normal', 5, '2020-03-04'), html = renderToStaticMarkup(createElement(Unfinished, { run: null, climb, back: 'gate', onPick: () => {}, onDropRun: () => {}, onDropClimb: () => {} }));
    expect(html).toContain('3월 4일 관문'); expect(gateTitle(climb)).toContain('3월 4일');
  });
});

describe('관문 도중의 화면', () => {
  const gate = (kind: GateKind) => { const plan: GatePlan = { kind, map: 'horizon', foes: ['bran', 'ion', 'canon'], seed: 5, pick: 1 }; return createArena({ hero: 'velo', seed: 5, teams: { player: ['velo', 'halvar', 'seraph'], enemy: plan.foes }, gate: { run: 'x', n: 1, tries: 0, plan, boons: [], kit: [] } }); };
  it('멈춤 창은 관문마다 이길 조건을 얼마나 채웠는지 적는다', () => {
    for (const k of Object.keys(GATES) as GateKind[]) {
      const a = gate(k), g = a.gate!; g.us = 1.7; const t = gateTally(a); expect(t.name, k).not.toBe('');
      if (k === 'hold') expect(t).toMatchObject({ us: '100%', them: null }); else expect(t.us, k).toBe(`1 / ${g.need}`);
      if (['hunt', 'giant', 'zone', 'last'].includes(k)) expect(t.them, k).toMatch(/^0 \/ \d+$/); else expect(t.them, k).toBeNull();
    }
  });
  it('싸우던 판이 남아 있지 않으면 진 것으로 치지 않고 그 관문 앞에 세운다', () => {
    const r = enter({ ...newRun('velo', 'normal', 5), n: 2, falls: 1 }); expect(reopen(r)).toEqual({ ...r, stage: 'ready' });
  });
  it('깬 시간은 시각이 아니라 걸린 시간으로 읽힌다', () => { expect(took(202)).toBe('3분 22초 만에 돌파'); expect(took(240)).toBe('4분 만에 돌파'); });
});

describe('전적의 안내', () => {
  const log = (v?: unknown) => ({ at: '2026-01-01T00:00:00.000Z', m: 'x', c: 'velo', w: true, t: 1, k: 0, d: 0, s: 0, l: 1, ...(v ? { v } : {}) }) as ArenaLog;
  it('돌아볼 수 있는 판이 표에 있을 때만 줄을 누르라고 한다', () => { expect(rowHint([log({}), log()])).toContain('줄을 누르면'); expect(rowHint([log()])).not.toContain('누르면'); });
});
