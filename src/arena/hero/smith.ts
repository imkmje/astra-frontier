/**
 * 대장간 문간: 일감을 일꾼들에게 나눠 주고 다 지은 모형을 받는다.
 * 일꾼을 못 부르는 기기에서는 null 을 돌려주고, 그러면 부른 쪽이 예전처럼 직접 짓는다.
 */
import type { Job, Reply } from './cargo';

type Order = Omit<Job, 'n' | 'rig'>;
interface Hand { w: Worker; busy: number; dog?: ReturnType<typeof setTimeout> }
interface Task { job: Job; done: (r: Reply | null) => void }
/** 화면이 쓸 몫을 남기고 부른다. 일꾼마다 모형 코드와 뼈대를 따로 들고 있으므로 셋을 넘기지 않는다 */
const crew = (): number => Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 4) - 2));
/** 이만큼 일이 없으면 내보낸다 (ms). 일꾼이 쥔 메모리를 전투 내내 붙들지 않게 */
const IDLE = 15000;
/** 이만큼 답이 없으면 일꾼이 죽은 것으로 보고 직접 짓는다 (ms). 기기가 말없이 일꾼을 없애도 불러오기 화면에서 멈추지 않게 */
const LOST = 20000;

let hands: Hand[] = [], queue: Task[] = [], broken = false, count = 0, rest: ReturnType<typeof setTimeout> | undefined;
const live = new Map<number, Task>(), same = new Map<string, Promise<Reply | null>>();

function give(): void {
  clearTimeout(rest);
  while (queue.length && !broken) {
    let h = hands.find((q) => !q.busy); if (!h) { if (hands.length >= crew()) return; h = hire(); if (!h) return; }
    const t = queue.shift()!; live.set(t.job.n, t); h.busy = t.job.n; h.dog = setTimeout(quit, LOST); h.w.postMessage(t.job);
  }
  if (!live.size && hands.length) rest = setTimeout(dismiss, IDLE);
}
function hire(): Hand | undefined {
  try {
    const h: Hand = { w: new Worker(new URL('./smith.worker.ts', import.meta.url), { type: 'module' }), busy: 0 };
    h.w.onmessage = (e: MessageEvent<Reply>) => { const t = live.get(e.data.n); live.delete(e.data.n); h.busy = 0; clearTimeout(h.dog); if (e.data.fail) console.warn('[아레나] 일꾼이 모형을 못 지음', t?.job.id, e.data.fail); t?.done(e.data.fail ? null : e.data); give(); };
    h.w.onerror = (e) => { console.warn('[아레나] 일꾼을 못 부름', e.message); quit(); };
    hands.push(h); return h;
  } catch (e) { console.warn('[아레나] 일꾼을 못 부름', e); quit(); return undefined; }
}
/** 일꾼을 쓸 수 없는 기기: 남은 일감을 모두 돌려준다 */
function quit(): void { broken = true; const left = [...live.values(), ...queue]; dismiss(); for (const t of left) t.done(null); }
/** 일꾼을 모두 내보낸다. 하던 일이 있으면 부르지 않는다 */
function dismiss(): void { clearTimeout(rest); for (const h of hands) { clearTimeout(h.dog); h.w.terminate(); } hands = []; live.clear(); queue = []; }

/** 하나 맡긴다. 같은 일감을 이미 맡겼으면 그것을 함께 기다린다. first: 줄의 맨 앞에 세운다 */
export function order(o: Order, first = false): Promise<Reply | null> {
  if (broken || typeof Worker === 'undefined') return Promise.resolve(null);
  const key = `${o.kind}|${o.id}|${o.fine}|${o.error}`, old = same.get(key); if (old) return old;
  const rig = new URL(`${import.meta.env.BASE_URL}assets3d/arena/rig.bin`, document.baseURI).href;
  const p = new Promise<Reply | null>((done) => { const t: Task = { job: { ...o, n: ++count, rig }, done }; if (first) queue.unshift(t); else queue.push(t); give(); }).finally(() => same.delete(key));
  same.set(key, p); return p;
}
/** 아직 손대지 않은 일감을 거둔다 (불러오다가 나갔을 때) */
export function recallOrders(): void { const left = queue; queue = []; for (const t of left) t.done(null); }
/** 할 일이 끝났으면 곧바로 내보낸다 (전투가 시작될 때) */
export function closeShop(): void { if (!live.size && !queue.length) dismiss(); }
