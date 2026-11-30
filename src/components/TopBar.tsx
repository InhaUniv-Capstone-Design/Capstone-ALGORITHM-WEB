import Icon from './Icon';
import s from './topbar.module.css';

export default function TopBar({ onReset }: { onReset: () => void }) {
  return (
    <header className={s.bar}>
      <div className={s.brand}>
        <span className={s.logo} aria-hidden="true">
          <Icon name="pill" size={18} strokeWidth={2.2} />
        </span>
        <span className={s.name}>약연</span>
        <span className={s.divider} aria-hidden="true" />
        <h1 className={s.product}>처방 조합 도우미</h1>
      </div>
      <div className={s.right}>
        <span className={s.demo} role="note">
          <Icon name="info" size={14} />
          <span>
            시연용 가상 데이터<span className={s.demoLong}> · 실제 처방에 사용할 수 없습니다</span>
          </span>
        </span>
        <button type="button" className={s.reset} onClick={onReset}>
          <Icon name="refresh" size={15} />
          <span className={s.resetText}>처음으로</span>
        </button>
      </div>
    </header>
  );
}
