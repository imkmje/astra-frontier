/**
 * 업데이트 기록 점검 — 형식·순서·종류·현재 버전 일치.
 * 기록 전체(수십 KB)가 첫 화면 파일에 실리지 않도록 registry 검사에서 떼어 냈다.
 * 자동 점검(tests)에서 부른다.
 */
import { changelog } from './changelog';
import { APP_VERSION, parseSemver, releaseKind } from '../engine/version';
import type { ValidationIssue } from './registry';

export function validateChangelog(): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const err = (where: string, message: string) => issues.push({ level: 'error', where, message });
  const warn = (where: string, message: string) => issues.push({ level: 'warn', where, message });
  if (changelog.length === 0) err('changelog', '업데이트 기록이 비어 있음');
  else if (changelog[0].version !== APP_VERSION) {
    err('changelog', `최신 기록(${changelog[0].version}) ≠ package.json 버전(${APP_VERSION})`);
  }
  changelog.forEach((entry, i) => {
    const w = `changelog:${entry.version}`;
    if (!parseSemver(entry.version)) err(w, '버전 형식은 N.N.N 이어야 함');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) err(w, '날짜 형식은 YYYY-MM-DD');
    if (entry.changes.length === 0) warn(w, '변경 내용이 비어 있음');
    const prev = changelog[i + 1];
    if (!prev) return;
    const kind = releaseKind(prev.version, entry.version);
    if (!kind) err(w, `${prev.version} → ${entry.version} 은 한 단계 올림이 아님 (순서·건너뛰기 확인)`);
    else if (kind !== entry.kind) err(w, `kind '${entry.kind}' 표기, 실제는 '${kind}'`);
    if (entry.date < prev.date) warn(w, '이전 버전보다 날짜가 빠름');
  });

  return issues;
}
