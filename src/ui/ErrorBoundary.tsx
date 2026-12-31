/**
 * 화면 오류 방어 (1.0.0): 화면 코드에서 예상 못 한 오류가 나도 하얀 화면으로 굳지 않고 안내를 띄운다.
 * 끝내지 못한 전투는 5초마다 저장되므로, 다시 열면 [이어 하기]로 돌아갈 수 있다.
 */
import { Component, type ReactNode } from 'react';
import { APP_VERSION } from '../engine/version';
import { loadBattleSnapshot } from '../store/battleSnapshot';
import { encodeBugReport, makeBugReport } from '../store/bugReport';

interface State { error: Error | null; msg: string | null; /** 오류가 난 때 */ at: Date | null; /** 복사가 막혔을 때 손으로 고르게 보여 줄 글 */ text: string | null }
/** report: 복사할 글을 화면마다 따로 만든다 (아레나). 없으면 본편의 전투 상태를 복사한다. back: 하던 판으로 돌아가는 단추의 이름 */
interface Props { children: ReactNode; report?: (e: Error, at: Date) => string; back?: string }
const NONE: State = { error: null, msg: null, at: null, text: null };

export class ErrorBoundary extends Component<Props, State> {
  state: State = NONE;

  static getDerivedStateFromError(error: Error): State {
    return { ...NONE, error, at: new Date() };
  }

  componentDidCatch(error: Error): void {
    console.error('[화면 오류]', error);
  }

  private copyReport = async () => {
    const e = this.state.error;
    if (this.props.report && e) {
      const text = this.props.report(e, this.state.at ?? new Date());
      try { await navigator.clipboard.writeText(text); this.setState({ msg: '복사했습니다. 대화창에 붙여 넣어 보내 주세요.', text: null }); }
      catch { this.setState({ msg: '복사가 막혔습니다. 위의 글을 모두 골라 복사한 뒤 보내 주세요.', text }); }
      return;
    }
    const note = `[화면 오류] ${e?.message ?? ''}\n${e?.stack ?? ''}`.slice(0, 3000);
    let text = `ASTRA ${APP_VERSION} 화면 오류\n${note}`;
    const snap = loadBattleSnapshot();
    if (snap) {
      try { text = await encodeBugReport(makeBugReport(snap.setup, snap.state, null, note)); } catch { /* 글자 그대로 */ }
    }
    try { await navigator.clipboard.writeText(text); this.setState({ msg: '복사했습니다. 대화창에 붙여 넣어 보내 주세요.' }); }
    catch { this.setState({ msg: '복사가 막혔습니다. 아래 내용을 길게 눌러 복사해 주세요.' }); }
  };

  render() {
    const e = this.state.error, text = this.state.text, r = this.props.report ? 0 : 3; // 아레나는 모서리를 둥글리지 않는다
    if (!e) return this.props.children;
    return (
      <div style={{ height: '100%', display: 'grid', placeItems: 'center', padding: 24, background: '#0f100e', color: '#f3f5f8' }}>
        <div style={{ width: 'min(600px, 92vw)', display: 'grid', gap: 14, padding: 24, background: '#1d1c17', borderRadius: r, border: '1px solid #ff6b6b' }} role="alert">
          <b style={{ fontSize: 22 }}>화면에 문제가 생겼습니다</b>
          <p style={{ margin: 0, lineHeight: 1.55 }}>
            세이브는 안전합니다. 진행 중이던 전투가 있었다면 다시 열 때 [{this.props.back ?? '이어 하기'}]로 돌아갈 수 있습니다.
            [오류 내용 복사]로 보내 주시면 원인을 찾는 데 쓰겠습니다.
          </p>
          {text === null ? <code style={{ fontSize: 12, color: '#a5afbe', whiteSpace: 'pre-wrap', maxHeight: 120, overflow: 'auto', userSelect: 'text' }}>{e.message}</code>
            : <textarea readOnly value={text} aria-label="오류 내용" ref={(t) => { t?.focus({ preventScroll: true }); t?.setSelectionRange(0, text.length); }} style={{ height: 'min(160px, 25vh)', boxSizing: 'border-box', padding: 8, fontSize: 12, lineHeight: 1.5, color: '#a5afbe', background: '#0f100e', border: '1px solid #2c3848', borderRadius: 0, resize: 'none', userSelect: 'text', WebkitUserSelect: 'text' }} />}
          {this.state.msg && <span style={{ color: '#7ddc8c' }}>{this.state.msg}</span>}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <button style={{ ...btn, borderRadius: r }} onClick={this.copyReport}>오류 내용 복사</button>
            <button style={{ ...btn, borderRadius: r }} onClick={() => this.setState(NONE)}>다시 시도</button>
            <button style={{ ...btn, borderRadius: r, background: '#4fd1e8', color: '#0a0e15' }} onClick={() => location.reload()}>처음 화면으로</button>
          </div>
        </div>
      </div>
    );
  }
}

const btn = { minHeight: 52, padding: '0 18px', fontSize: 16, background: '#202a38', color: '#f3f5f8', border: '1px solid #2c3848', borderRadius: 3, font: 'inherit' } as const;
