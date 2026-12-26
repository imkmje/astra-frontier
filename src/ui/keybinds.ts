/**
 * 4.46 키보드 단축키: 동작 → 키. 기본값이 있고, 설정에서 바꿀 수 있다 (기기마다 따로 기억).
 * 키는 KeyboardEvent.code 로 저장한다 (한글 입력 상태에서도 같은 자판 위치로 동작하도록).
 */

export type KeyAction =
  | 'skill1' | 'skill2' | 'skill3' | 'skill4'
  | 'unit1' | 'unit2' | 'unit3' | 'unit4' | 'unit5' | 'unit6'
  | 'mechanic' | 'ultimate' | 'hero' | 'heroRecall' | 'ally' | 'build' | 'upgrade'
  | 'groupAll' | 'groupFront' | 'groupBack' | 'retreat' | 'defendBase' | 'defendSome' | 'dodge' | 'toGoal' | 'seeGoal' | 'rally' | 'attackMove'
  | 'pause' | 'speed' | 'autoProduce' | 'autoSkill'
  | 'panUp' | 'panDown' | 'panLeft' | 'panRight' | 'cancel';

export interface KeyActionInfo { id: KeyAction; label: string; group: string }

export const KEY_ACTIONS: KeyActionInfo[] = [
  { id: 'skill1', label: '스킬 1', group: '스킬·장치' },
  { id: 'skill2', label: '스킬 2', group: '스킬·장치' },
  { id: 'skill3', label: '스킬 3', group: '스킬·장치' },
  { id: 'skill4', label: '스킬 4', group: '스킬·장치' },
  { id: 'mechanic', label: '고유 장치', group: '스킬·장치' },
  { id: 'ultimate', label: '궁극기', group: '스킬·장치' },
  { id: 'hero', label: '사령관 기체로 이동', group: '스킬·장치' },
  { id: 'heroRecall', label: '영웅 귀환', group: '스킬·장치' },
  { id: 'ally', label: '동료 지원', group: '스킬·장치' },
  { id: 'autoSkill', label: '스킬 자동 사용 켜기/끄기', group: '스킬·장치' },
  { id: 'unit1', label: '병종 1 생산', group: '생산·건설' },
  { id: 'unit2', label: '병종 2 생산', group: '생산·건설' },
  { id: 'unit3', label: '병종 3 생산', group: '생산·건설' },
  { id: 'unit4', label: '병종 4 생산', group: '생산·건설' },
  { id: 'unit5', label: '병종 5 생산', group: '생산·건설' },
  { id: 'unit6', label: '병종 6 생산', group: '생산·건설' },
  { id: 'autoProduce', label: '자동 생산 켜기/끄기', group: '생산·건설' },
  { id: 'build', label: '방어 시설 건설', group: '생산·건설' },
  { id: 'upgrade', label: '업그레이드', group: '생산·건설' },
  { id: 'groupAll', label: '전체 선택', group: '부대' },
  { id: 'groupFront', label: '전열 선택', group: '부대' },
  { id: 'groupBack', label: '후열 선택', group: '부대' },
  { id: 'attackMove', label: '공격 이동 / 이동 (기본의 반대, 누른 뒤 땅 누르기)', group: '부대' },
  { id: 'retreat', label: '후퇴', group: '부대' },
  { id: 'defendBase', label: '전군 방어 (모두 기지로)', group: '부대' },
  { id: 'defendSome', label: '일부만 방어 (필요한 만큼 기지로)', group: '부대' },
  { id: 'dodge', label: '포격 피하기 (붉은 원 밖으로)', group: '부대' },
  { id: 'toGoal', label: '쉬는 병력을 목표로 보내기', group: '부대' },
  { id: 'seeGoal', label: '목표 자리 보기', group: '화면' },
  { id: 'rally', label: '집결지 정하기', group: '부대' },
  { id: 'pause', label: '일시정지/계속', group: '화면' },
  { id: 'speed', label: '1배속/2배속 바꾸기', group: '화면' },
  { id: 'panUp', label: '화면 위로', group: '화면' },
  { id: 'panDown', label: '화면 아래로', group: '화면' },
  { id: 'panLeft', label: '화면 왼쪽으로', group: '화면' },
  { id: 'panRight', label: '화면 오른쪽으로', group: '화면' },
  { id: 'cancel', label: '조준·창 취소', group: '화면' },
];

export type KeyMap = Record<KeyAction, string | null>;

export const DEFAULT_KEYS: KeyMap = {
  skill1: 'KeyQ', skill2: 'KeyW', skill3: 'KeyE', skill4: 'KeyR',
  mechanic: 'KeyF', ultimate: 'Backquote', hero: 'KeyG', heroRecall: 'KeyJ', ally: 'KeyH', autoSkill: 'KeyY',
  unit1: 'Digit1', unit2: 'Digit2', unit3: 'Digit3', unit4: 'Digit4', unit5: 'Digit5', unit6: 'Digit6',
  autoProduce: 'KeyA', build: 'KeyT', upgrade: 'KeyU',
  groupAll: 'KeyZ', groupFront: 'KeyX', groupBack: 'KeyC', retreat: 'KeyB', defendBase: 'KeyD', defendSome: 'KeyN', dodge: 'KeyM', toGoal: 'KeyK', seeGoal: 'KeyL', rally: 'KeyV', attackMove: 'KeyS',
  pause: 'Space', speed: 'Tab',
  panUp: 'ArrowUp', panDown: 'ArrowDown', panLeft: 'ArrowLeft', panRight: 'ArrowRight',
  cancel: 'Escape',
};

const STORE = 'astra-frontier.keys';

/** 저장된 값을 기본값 위에 덮는다. 알 수 없는 동작·이상한 값은 버린다 */
export function parseKeys(raw: string | null): KeyMap {
  const out: KeyMap = { ...DEFAULT_KEYS };
  if (!raw) return out;
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    for (const a of KEY_ACTIONS) {
      const v = o[a.id];
      if (v === null || (typeof v === 'string' && v.length > 0 && v.length < 32)) out[a.id] = v;
    }
  } catch { /* 깨진 값이면 기본값 */ }
  return out;
}

export function loadKeys(): KeyMap {
  try { return parseKeys(localStorage.getItem(STORE)); } catch { return { ...DEFAULT_KEYS }; }
}

export function saveKeys(m: KeyMap): void {
  try { localStorage.setItem(STORE, JSON.stringify(m)); } catch { /* 저장 못 해도 이번 판엔 적용 */ }
}

/**
 * 한 동작에 키를 준다. 같은 키를 쓰던 다른 동작은 키를 잃는다 (겹침 방지).
 * 돌려주는 값: 새 지도와, 키를 빼앗긴 동작 (없으면 null)
 */
export function bindKey(m: KeyMap, action: KeyAction, code: string | null): { map: KeyMap; taken: KeyAction | null } {
  const map = { ...m };
  let taken: KeyAction | null = null;
  if (code) for (const a of KEY_ACTIONS) if (a.id !== action && map[a.id] === code) { map[a.id] = null; taken = a.id; }
  map[action] = code;
  return { map, taken };
}

/** 키 코드 → 동작 (없으면 null) */
export function actionFor(m: KeyMap, code: string): KeyAction | null {
  for (const a of KEY_ACTIONS) if (m[a.id] === code) return a.id;
  return null;
}

/** 바꿀 수 없는 키 (브라우저·운영체제가 쓰는 키) */
export function reservedKey(code: string): boolean {
  return /^(Meta|OS|F5|F11|F12|ContextMenu|CapsLock|NumLock|ScrollLock|Lang\d|HangulMode|Hanja)/.test(code)
    || code === 'ShiftLeft' || code === 'ShiftRight' || code === 'ControlLeft' || code === 'ControlRight' || code === 'AltLeft' || code === 'AltRight';
}

const NAMES: Record<string, string> = {
  Space: '스페이스', Escape: 'Esc', Tab: 'Tab', Enter: 'Enter', Backspace: '←지움', Backquote: '`', Minus: '-', Equal: '=',
  BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
};

/** 화면에 보일 키 이름 (KeyQ → Q, Digit1 → 1) */
export function keyName(code: string | null): string {
  if (!code) return '없음';
  if (NAMES[code]) return NAMES[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `숫자판 ${code.slice(6)}`;
  return code;
}

const SHORT: Record<string, string> = {
  Space: '스페이스', Backspace: '⌫', Enter: '⏎', NumpadEnter: 'N⏎', NumpadAdd: 'N+', NumpadSubtract: 'N-', NumpadMultiply: 'N*', NumpadDivide: 'N/', NumpadDecimal: 'N.',
  PageUp: 'PgU', PageDown: 'PgD', Insert: 'Ins', Delete: 'Del', Home: 'Hm', End: 'End',
};
/** 5.121 버튼 구석에 넣을 짧은 키 이름. 길면 비용·이름 글자를 덮는다 */
export function keyShort(code: string): string {
  return SHORT[code] ?? (code.startsWith('Numpad') ? `N${code.slice(6)}` : keyName(code));
}

// 앱 전체에서 같은 지도를 쓰도록 한곳에 둔다
let current: KeyMap | null = null;
export function keys(): KeyMap { return (current ??= loadKeys()); }
export function setKeys(m: KeyMap): void { current = m; saveKeys(m); }

/** 입력칸에 글을 쓰는 중이면 단축키를 쓰지 않는다 */
export function typingTarget(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (!el || !el.tagName) return false;
  return el.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button'].includes((el as HTMLInputElement).type)
    || el.tagName === 'TEXTAREA' || el.isContentEditable;
}

// 키보드를 한 번이라도 쓰면 버튼에 키 이름을 작게 보여 준다 (터치만 쓰면 화면이 어지럽지 않게 숨김)
let kbSeen = false;
const kbSubs = new Set<() => void>();
export function markKeyboard(): void { if (kbSeen) return; kbSeen = true; kbSubs.forEach((f) => f()); }
export function keyboardSeen(): boolean { return kbSeen; }
export function subscribeKeyboard(f: () => void): () => void { kbSubs.add(f); return () => { kbSubs.delete(f); }; }
