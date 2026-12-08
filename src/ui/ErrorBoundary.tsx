/**
 * 화면 오류 방어 (1.0.0): 화면 코드에서 예상 못 한 오류가 나도 하얀 화면으로 굳지 않고 안내를 띄운다.
 * 끝내지 못한 전투는 5초마다 저장되므로, 다시 열면 [이어 하기]로 돌아갈 수 있다.
 */
import { Component, type ReactNode } from 'react';
import { APP_VERSION } from '../engine/version';
import { loadBattleSnapshot } from '../store/battleSnapshot';
import { encodeBugReport, makeBugReport } from '../store/bugReport';

interface State { error: Error | null; msg: string | null }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null, msg: null };

  static getDerivedStateFromError(error: Error): State {
    return { error, msg: null };
  }

  componentDidCatch(error: Error): void {
    console.error('[화면 오류]', error);
  }

  private copyReport = async () => {
    const e = this.state.error;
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
    const e = this.state.error;
    if (!e) return this.props.children;
    return (
      <div style={{ height: '100%', display: 'grid', placeItems: 'center', padding: 24, background: '#0f100e', color: '#ebe5d5' }}>
        <div style={{ width: 'min(600px, 92vw)', display: 'grid', gap: 14, padding: 24, background: '#1d1c17', borderRadius: 4, border: '1px solid #ff6b6b' }} role="alert">
          <b style={{ fontSize: 22 }}>화면에 문제가 생겼습니다</b>
          <p style={{ margin: 0, lineHeight: 1.55 }}>
            세이브는 안전합니다. 진행 중이던 전투가 있었다면 다시 열 때 [이어 하기]로 돌아갈 수 있습니다.
            [오류 내용 복사]로 보내 주시면 원인을 찾는 데 쓰겠습니다.
          </p>
          <code style={{ fontSize: 12, color: '#a7a191', whiteSpace: 'pre-wrap', maxHeight: 120, overflow: 'auto', userSelect: 'text' }}>{e.message}</code>
          {this.state.msg && <span style={{ color: '#7ddc8c' }}>{this.state.msg}</span>}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <button style={btn} onClick={this.copyReport}>오류 내용 복사</button>
            <button style={btn} onClick={() => this.setState({ error: null, msg: null })}>다시 시도</button>
            <button style={{ ...btn, background: '#e4a83c', color: '#22190a' }} onClick={() => location.reload()}>처음 화면으로</button>
          </div>
        </div>
      </div>
    );
  }
}

const btn = { minHeight: 52, padding: '0 18px', fontSize: 16, background: '#272721', color: '#ebe5d5', border: '1px solid #3d3c34', borderRadius: 4, font: 'inherit' } as const;
