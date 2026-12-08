/**
 * 새 버전 알림: 배포본의 version.json 을 확인해 지금 실행 중인 버전보다 새것이 있으면 알린다.
 * 사파리는 첫 화면(index.html)을 최대 10분 동안 예전 것으로 보여 줄 수 있어서,
 * 새로고침할 때 주소 뒤에 ?v=버전 을 붙여 반드시 새 화면을 받게 한다.
 */
import { useEffect, useState } from 'react';
import { APP_VERSION, compareSemver } from '../engine/version';

async function fetchLatest(): Promise<string | null> {
  try {
    const r = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return null;
    const j = (await r.json()) as { version?: string };
    return typeof j.version === 'string' ? j.version : null;
  } catch {
    return null; // 오프라인·개발 서버: 조용히 넘어간다
  }
}

export function useLatestVersion(): string | null {
  const [latest, setLatest] = useState<string | null>(null);
  useEffect(() => {
    const check = () => void fetchLatest().then((v) => {
      if (v && compareSemver(v, APP_VERSION) > 0) setLatest(v);
    });
    check();
    const onVis = () => { if (!document.hidden) check(); };
    document.addEventListener('visibilitychange', onVis);
    const id = window.setInterval(check, 5 * 60 * 1000);
    return () => { document.removeEventListener('visibilitychange', onVis); window.clearInterval(id); };
  }, []);
  return latest;
}

export function reloadToVersion(v: string): void {
  const url = new URL(window.location.href);
  url.searchParams.set('v', v);
  window.location.replace(url.toString());
}

export function UpdateBanner({ latest }: { latest: string }) {
  return (
    <div role="status" style={{
      display: 'flex', alignItems: 'center', gap: 12, margin: '10px 18px 0', padding: '6px 6px 6px 16px',
      background: '#14303a', border: '1px solid #3fa3b7', borderRadius: 10, fontSize: 16,
    }}>
      <span style={{ flex: 1 }}>새 버전 v{latest} 이 나왔습니다. 지금은 v{APP_VERSION} 입니다.</span>
      <button onClick={() => reloadToVersion(latest)} style={{
        minHeight: 52, padding: '0 18px', background: '#1f4a3a', color: '#d8e2ec', border: '1px solid #3fa37a', borderRadius: 10, font: 'inherit', fontWeight: 700,
      }}>새로고침</button>
    </div>
  );
}
