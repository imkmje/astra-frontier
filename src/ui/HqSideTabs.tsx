/**
 * 정비 화면 오른쪽 아래 (4.17.1): 「오늘의 목표」와 「원정」을 탭 하나로 묶는다.
 * 둘을 위아래로 쌓으면 아이패드(1024 너비)에서 사령관 초상화가 눌려 작아졌다.
 * 원정이 진행 중이면 원정 탭을 먼저 연다.
 */
import { useState, type ReactNode } from 'react';

export function HqSideTabs({ daily, dailyLabel, expedition, expeditionLabel, expeditionAlert, preferExpedition }: {
  daily: ReactNode; dailyLabel: string;
  expedition: ReactNode; expeditionLabel: string;
  /** 보급 고르기처럼 원정 쪽에 할 일이 있을 때 점 표시 */
  expeditionAlert?: boolean;
  preferExpedition?: boolean;
}) {
  const [tab, setTab] = useState<'daily' | 'exp'>(preferExpedition ? 'exp' : 'daily');
  return (
    <section className="hq-side">
      <div className="hq-side-tabs" role="tablist" aria-label="오늘의 목표와 원정">
        <button role="tab" aria-selected={tab === 'daily'} onClick={() => setTab('daily')}>{dailyLabel}</button>
        <button role="tab" aria-selected={tab === 'exp'} onClick={() => setTab('exp')}>
          {expeditionLabel}{expeditionAlert && tab !== 'exp' && <i className="hq-dot" aria-label="할 일 있음" />}
        </button>
      </div>
      <div className="hq-side-body" role="tabpanel">{tab === 'daily' ? daily : expedition}</div>
    </section>
  );
}
