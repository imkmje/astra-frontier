/** 화면 파일을 받아 오는 동안 잠깐 보이는 자리 표시 */
export function ScreenLoading({ label }: { label: string }) {
  return (
    <div className="screen-loading" role="status" aria-live="polite">
      <span className="screen-loading-ring" aria-hidden />
      <span>{label}</span>
    </div>
  );
}
