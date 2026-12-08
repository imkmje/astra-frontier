/**
 * 버그 신고 코드: 지금 전투 상태(+약 30초 전 상태)와 편성·기기 정보를 압축해 글자 한 줄로 만든다.
 * 개발 쪽에서는 이 코드를 풀어 '이어 하기' 저장 칸에 넣으면 그 순간을 그대로 되살릴 수 있다.
 *
 * 형식: "ASTRA-BUG1:" + base64(gzip(JSON))   (gzip 이 안 되는 기기는 "ASTRA-BUG0:" + base64(JSON))
 */
import { APP_VERSION } from '../engine/version';
import type { BattleState } from '../engine/types';
import type { BattleSnapshot } from './battleSnapshot';

export interface BugReport {
  kind: 'astra-bug';
  gameVersion: string;
  createdAt: string;
  device: { width: number; height: number; dpr: number; ua: string; standalone: boolean };
  note: string;
  setup: BattleSnapshot['setup'];
  state: BattleState;
  /** 약 30초 전 상태 (있으면). 여기서부터 돌려 보면 문제가 생기는 과정을 볼 수 있다 */
  earlier: BattleState | null;
}

const slim = (s: BattleState): BattleState => ({ ...s, particles: [], sounds: [], floatTexts: [] });

export function makeBugReport(setup: BattleSnapshot['setup'], state: BattleState, earlier: BattleState | null, note: string): BugReport {
  const vv = window.visualViewport;
  return {
    kind: 'astra-bug',
    gameVersion: APP_VERSION,
    createdAt: new Date().toISOString(),
    device: {
      width: Math.round(vv?.width ?? innerWidth), height: Math.round(vv?.height ?? innerHeight), dpr: devicePixelRatio,
      ua: navigator.userAgent, standalone: matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches,
    },
    note,
    setup,
    state: slim(state),
    earlier: earlier ? slim(earlier) : null,
  };
}

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export async function encodeBugReport(r: BugReport): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(r));
  if (typeof CompressionStream === 'undefined') return 'ASTRA-BUG0:' + toBase64(json);
  const stream = new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'));
  const buf = new Uint8Array(await new Response(stream).arrayBuffer());
  return 'ASTRA-BUG1:' + toBase64(buf);
}

/** 개발용: 코드 → 신고 내용 */
export async function decodeBugReport(code: string): Promise<BugReport> {
  const m = /^ASTRA-BUG([01]):(.+)$/s.exec(code.trim());
  if (!m) throw new Error('버그 신고 코드 형식이 아닙니다');
  const bin = Uint8Array.from(atob(m[2].replace(/\s+/g, '')), (c) => c.charCodeAt(0));
  if (m[1] === '0') return JSON.parse(new TextDecoder().decode(bin));
  const stream = new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(stream).text());
}
