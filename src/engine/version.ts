/**
 * 게임 버전(N.N.N) 도구.
 *
 * MAJOR — 기존 세이브 호환이 깨지거나 게임 구조가 크게 바뀔 때
 * MINOR — 새 사령관·미션·시스템 등 콘텐츠/기능 추가
 * PATCH — 버그 수정, 밸런스 수치 조정, 문구 수정
 *
 * ※ 게임 버전과 saveVersion(세이브 형식 번호)은 별개다.
 *   세이브 형식이 바뀔 때만 saveVersion 이 오르고, 그때 게임 버전은 보통 MAJOR(또는 MINOR)가 오른다.
 */

export interface SemVer { major: number; minor: number; patch: number }
export type ReleaseKind = 'major' | 'minor' | 'patch';

export const APP_VERSION: string = __APP_VERSION__;

const SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export function parseSemver(v: string): SemVer | null {
  const m = SEMVER_RE.exec(v);
  return m ? { major: +m[1], minor: +m[2], patch: +m[3] } : null;
}

/** a < b 이면 음수, 같으면 0, a > b 이면 양수. 형식 오류는 가장 낮은 버전으로 취급 */
export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a) ?? { major: -1, minor: 0, patch: 0 };
  const pb = parseSemver(b) ?? { major: -1, minor: 0, patch: 0 };
  return pa.major - pb.major || pa.minor - pb.minor || pa.patch - pb.patch;
}

/**
 * prev → next 가 올바른 "한 단계" 올림인지 판정해 종류를 돌려준다.
 * 예) 0.1.0→0.1.1 patch, 0.1.3→0.2.0 minor, 0.9.2→1.0.0 major.
 * 건너뛰기(0.1.0→0.3.0)나 하위 자리 미초기화(0.1.2→0.2.2)는 null.
 */
export function releaseKind(prev: string, next: string): ReleaseKind | null {
  const p = parseSemver(prev);
  const n = parseSemver(next);
  if (!p || !n) return null;
  if (n.major === p.major + 1 && n.minor === 0 && n.patch === 0) return 'major';
  // 작은 판은 계획에서 뺀 번호를 건너뛸 수 있다 (예: 1.1 → 1.3). 되돌아가거나 같은 번호는 안 됨
  if (n.major === p.major && n.minor > p.minor && n.patch === 0) return 'minor';
  if (n.major === p.major && n.minor === p.minor && n.patch === p.patch + 1) return 'patch';
  return null;
}
