/**
 * 컴퓨터(키보드·마우스) 조작. 규칙은 건드리지 않고 화면(ArenaView)의 조이스틱·조준·공격 자리에 값을 넣는다.
 * 오른쪽 클릭 그 자리로 가기(적이면 다가가 치기)·화살표 걷기 / 왼쪽 클릭·스페이스 공격 / Q W E R 또는 1~4 스킬 / T 포탑부터 치기 / B 귀환 / P 상점 / Tab 점수판 / Esc 메뉴
 */
import { useEffect, useRef, useState } from 'react';
import type { ArenaView } from './view';
import { upgrade } from './grade';
import { SIGNALS, SIGNAL_KEYS, signal } from './signals';

export const SKILL_KEYS = ['Q', 'W', 'E', 'R'];
const SLOT: Record<string, number> = { KeyQ: 0, KeyW: 1, KeyE: 2, KeyR: 3, Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3 };
const WALK: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
/** 안내에 쓰는 글쇠 목록 */
export const KEY_HELP: Array<[string, string]> = [['걷기', '오른쪽 클릭, 화살표'], ['공격', '왼쪽 클릭, 스페이스'], ['포탑부터 치기', '포탑 곁에서 T'], ['스킬 1, 2, 3', 'Q, W, E 또는 1, 2, 3'], ['궁극기', 'R 또는 4'], ['스킬 강화', 'Shift를 누른 채 Q, W, E'], ['조준 취소', '오른쪽 클릭, Esc'], ['귀환', 'B'], ['우리 편 신호', 'G 여기로, Z 모이자, X 밀자, C 물러나자, V 거수 잡자'], ['상점', 'P'], ['점수판', 'Tab 누르고 있기'], ['적 영웅 알아보기', '점수판에서 영웅 클릭'], ['잠시 멈춤', 'Esc']];

/** 눌린 걷기 글쇠 → 방향 (길이 1). 마주 보는 두 글쇠는 서로 지운다 */
/** 스킬을 마우스로 겨눌지: 끄면(기본) Q·W·E·R 이 언제나 알아서 적 영웅부터 노린다 */
const AIM_KEY = 'astra-frontier.arena.mouseAim';
export const mouseAim = (): boolean => { try { return localStorage.getItem(AIM_KEY) === '1'; } catch { return false; } };
export const setMouseAim = (on: boolean): void => { try { localStorage.setItem(AIM_KEY, on ? '1' : '0'); } catch { /* 저장이 막힌 곳 */ } };

export function walkOf(down: Iterable<string>): { x: number; y: number } {
  let x = 0, y = 0; for (const k of down) { const w = WALK[k]; if (w) { x += w[0]; y += w[1]; } }
  x = Math.sign(x); y = Math.sign(y); const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l };
}

/** 지금 마우스·키보드로 하고 있나. 화면을 손으로 만지면 꺼진다 */
export function usePc(): boolean {
  const [pc, set] = useState(() => matchMedia('(hover: hover) and (pointer: fine)').matches);
  useEffect(() => {
    const p = (e: PointerEvent) => { if (e.pointerType === 'mouse') set(true); else if (e.type === 'pointerdown') set(false); }, k = (e: KeyboardEvent) => { if (WALK[e.code] || e.code in SLOT) set(true); };
    window.addEventListener('pointerdown', p, true); window.addEventListener('pointermove', p, true); window.addEventListener('keydown', k, true);
    return () => { window.removeEventListener('pointerdown', p, true); window.removeEventListener('pointermove', p, true); window.removeEventListener('keydown', k, true); };
  }, []);
  return pc;
}

export interface PcActs { shop: () => void; shopOpen: boolean; pause: (on: boolean) => void; menu: boolean; home: () => void; /** 점수판 보이기 */ board: (on: boolean) => void; /** 열린 영웅 카드 닫기. 없으면 null */ card: (() => void) | null }
export function usePcPlay(view: ArenaView | null, o: PcActs): void {
  const { shop, shopOpen, pause, menu, home, board } = o, card = useRef(o.card); card.current = o.card; // 카드를 여닫아도 걷던 것이 끊기지 않게 따로 둔다
  useEffect(() => {
    if (!view) return;
    const down = new Set<string>(); let held = '', right = false, heldAt = 0, swept = 0, hit = false;
    const TAP = 220; // 이보다 짧게 누르고 마우스를 안 움직였으면 '톡'
    const walk = () => { view.stick = walkOf(down); };
    const drop = () => { held = ''; view.aim = null; };
    // 상점을 보는 동안에도 걷기는 되지만, 스킬과 공격은 멈춘다
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Escape') { if (e.repeat || view.a.winner) return; e.preventDefault(); if (view.pointing) view.pointing = false; else if (held) drop(); else if (shopOpen) shop(); else if (card.current) card.current(); else pause(!menu); return; }
      if (menu || view.a.winner) return;
      if (e.code === 'Tab' && !shopOpen) { e.preventDefault(); if (!e.repeat) board(true); return; }
      if (WALK[e.code] || e.code in SLOT || e.code === 'Space') e.preventDefault();
      if (e.repeat) return;
      if (WALK[e.code]) { down.add(e.code); walk(); return; }
      if (e.code === 'KeyP') { shop(); return; }
      if (e.code === 'KeyB') { home(); return; }
      if (e.shiftKey && SLOT[e.code] < 3) { upgrade(view.a, view.a.heroes[0], SLOT[e.code]); return; }
      const sign = SIGNAL_KEYS.find((k) => e.code === `Key${SIGNALS[k].key}`); if (sign) { if (sign === 'here') view.point(); else signal(view.a, sign); return; }
      if (shopOpen) return;
      if (e.code === 'KeyT') { view.pressSiege(); return; }
      if (e.code === 'Space') { view.prey = null; hit = true; view.pressAttack(true); return; }
      const n = SLOT[e.code]; if (n === undefined) return;
      if (!view.mouse || !mouseAim()) { view.quickCast(n); return; } // 마우스로 겨누기를 꺼 두었거나 마우스를 안 쓰면 알아서 노린다
      if (view.aimAt(n)) { held = e.code; heldAt = performance.now(); swept = 0; }
    };
    const off = (e: KeyboardEvent) => {
      if (e.code === 'Tab') { board(false); return; }
      if (e.code === 'Space') { hit = false; view.pressAttack(false); return; }
      // 짧게 톡 누르면 알아서(영웅부터) 노리고, 누른 채 마우스로 겨누면 그 자리로 쏜다
      if (held && e.code === held) { const tap = performance.now() - heldAt < TAP && swept < 12; held = ''; if (tap) { view.aim = null; view.quickCast(SLOT[e.code]); } else view.release(); return; }
      if (down.delete(e.code)) walk();
    };
    const field = (e: PointerEvent) => e.pointerType === 'mouse' && e.target instanceof Element && !e.target.closest('button, .ar-modal, .hc, .ar-mini, .ar-me, .ar-cover, .ar-point');
    const press = (e: PointerEvent) => {
      if (!field(e) || menu || shopOpen) return;
      view.mouse = { x: e.clientX, y: e.clientY };
      if (e.button === 2) { if (held) { drop(); return; } right = true; view.order(); }
      else if (e.button === 0 && !held) { view.strikeAt(); hit = true; view.pressAttack(true); }
    };
    const move = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; if (held) swept += Math.abs(e.movementX) + Math.abs(e.movementY); view.mouse = { x: e.clientX, y: e.clientY }; if (right && !(e.buttons & 2)) right = false; if (right) view.order(true);
      if ((e.buttons & 1) && !view.a.winner && view.a.heroes[0].uid === null && field(e)) view.pull(e.movementX, e.movementY); };
    const up = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; if (e.button === 2) right = false; if (e.button === 0) { hit = false; view.pressAttack(false); } };
    // 손으로 만지면 마우스 자리는 잊는다
    const touch = (e: PointerEvent) => { if (e.pointerType !== 'mouse') { view.mouse = null; view.walkTo = null; view.prey = null; } };
    const blur = () => { board(false); down.clear(); right = false; hit = false; if (held) drop(); view.stick = { x: 0, y: 0 }; view.pressAttack(false); };
    // 상점이나 멈춤 창을 여닫을 때는 글쇠와 마우스로 하던 것만 놓는다. 손가락으로 걷거나 치던 것은 손을 뗄 때까지 이어진다
    const letGo = () => { if (down.size) { down.clear(); view.stick = { x: 0, y: 0 }; } right = false; if (held) drop(); if (hit) { hit = false; view.pressAttack(false); } };
    window.addEventListener('keydown', on); window.addEventListener('keyup', off); window.addEventListener('blur', blur);
    window.addEventListener('pointerdown', press); window.addEventListener('pointerdown', touch); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    return () => {
      letGo();
      window.removeEventListener('keydown', on); window.removeEventListener('keyup', off); window.removeEventListener('blur', blur);
      window.removeEventListener('pointerdown', press); window.removeEventListener('pointerdown', touch); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
    };
  }, [view, menu, shopOpen, shop, pause, home, board]);
}
