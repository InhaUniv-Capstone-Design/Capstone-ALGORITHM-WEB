// 화면 일부에서 예상 못 한 오류가 나도 앱 전체가 흰 화면이 되지 않게 막는다.
// resetKey가 바뀌면(예: 새 추천 결과) 오류 상태를 자동으로 지우고 다시 그려 본다.
import { Component, type ErrorInfo, type ReactNode } from 'react';
import Icon from './Icon';
import s from './errorBoundary.module.css';

interface Props {
  children: ReactNode;
  /** 어떤 영역인지(안내 문구에 씀). 예: "그래프" */
  area: string;
  /** 이 값이 바뀌면 오류 상태를 지우고 다시 그린다 */
  resetKey?: unknown;
  /** 전체 화면용: '처음 화면으로' 버튼이 페이지를 새로 불러온다 */
  fullPage?: boolean;
}

interface State {
  error: Error | null;
  key: unknown;
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, key: this.props.resetKey };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    // 입력이 바뀌면 이전 오류는 지우고 새로 그려 본다
    if (props.resetKey !== state.key) return { key: props.resetKey, error: null };
    return null;
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[${this.props.area}] 화면을 그리는 중 오류`, error, info.componentStack);
  }

  private retry = () => {
    if (this.props.fullPage) window.location.reload();
    else this.setState({ error: null });
  };

  render() {
    if (!this.state.error) return this.props.children;
    const { area, fullPage } = this.props;
    return (
      <div className={fullPage ? s.full : s.box} role="alert">
        <span className={s.icon} aria-hidden="true">
          <Icon name="alert" size={22} />
        </span>
        <p className={s.title}>{area} 표시 중 문제가 생겼습니다</p>
        <p className={s.text}>
          {fullPage
            ? '화면을 새로 불러오면 처음 상태로 돌아갑니다.'
            : '나머지 화면은 그대로 쓸 수 있습니다. 다시 시도하거나 질환·처방을 바꿔 보세요.'}
        </p>
        <button type="button" className={s.btn} onClick={this.retry}>
          <Icon name="refresh" size={15} />
          {fullPage ? '처음 화면으로' : '다시 시도'}
        </button>
      </div>
    );
  }
}
