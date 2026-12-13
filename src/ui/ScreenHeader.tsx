/**
 * 4.2: 정비 화면에서 들어가는 화면(브리핑·성장·기록)의 위쪽 띠. 정비 화면의 띠와 같은 모양.
 * 왼쪽 = 돌아가기 + 화면 이름, 가운데 = 탭(있으면), 오른쪽 = 그 화면의 요약 한 줄.
 */
import type { ReactNode } from 'react';
import { Icon } from './Icon';

export function ScreenHeader<T extends string>({ title, onBack, backLabel = '정비로', tabs, tab, onTab, right }: {
  title: string; onBack: () => void; backLabel?: string;
  tabs?: Array<[T, string] | [T, string, ReactNode]>; tab?: T; onTab?: (t: T) => void;
  right?: ReactNode;
}) {
  return (
    <header className="sub-top">
      <button className="sub-back" data-sfx="back" onClick={onBack}><Icon name="back" size={18} />{backLabel}</button>
      <h1>{title}</h1>
      {tabs && (
        <nav className="sub-tabs" role="tablist">
          {tabs.map(([k, label, extra]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => onTab?.(k)}>{label}{extra}</button>
          ))}
        </nav>
      )}
      {right && <span className="sub-right">{right}</span>}
    </header>
  );
}
