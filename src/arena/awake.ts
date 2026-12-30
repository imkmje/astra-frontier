/**
 * 싸우는 동안 화면이 저절로 꺼지지 않게 한다 (화면 켜 두기, Wake Lock). 조이스틱을 쥔 채 지켜보거나 쓰러져 기다리는 동안 화면이 어두워지는 일이 있어서다.
 * 판을 멈추거나 나가거나 끝나면 놓는다. 다른 앱에 다녀오면 브라우저가 스스로 놓아 버리므로 돌아왔을 때 다시 쥔다.
 * 지원하지 않거나 거절되면(배터리 절약 등) 아무 일 없이 넘어간다.
 */
import { useEffect } from 'react';

interface Lock { released?: boolean; release: () => Promise<void> }
export interface Host { hidden: () => boolean; ask?: () => Promise<Lock>; watch: (f: () => void) => () => void }
const here = (): Host => ({
  hidden: () => document.hidden,
  ask: typeof navigator !== 'undefined' && 'wakeLock' in navigator ? () => navigator.wakeLock.request('screen') : undefined,
  watch: (f) => { document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); },
});

/** 쥔다. 돌려주는 것을 부르면 놓는다 */
export function stayAwake(h: Host = here()): () => void {
  if (!h.ask) return () => { /* 없는 기기 */ };
  const ask = h.ask; let on = true, busy = false, lock: Lock | null = null;
  const free = (l: Lock) => { l.release().catch(() => { /* 이미 놓였다 */ }); };
  const take = async () => {
    if (!on || busy || h.hidden() || (lock && !lock.released)) return;
    busy = true;
    try { const l = await ask(); if (on) lock = l; else free(l); } catch { /* 거절되면 그냥 둔다 */ }
    busy = false;
  };
  const off = h.watch(() => { void take(); }); void take();
  return () => { on = false; off(); if (lock) free(lock); lock = null; };
}

export function useAwake(on: boolean): void { useEffect(() => (on ? stayAwake() : undefined), [on]); }
