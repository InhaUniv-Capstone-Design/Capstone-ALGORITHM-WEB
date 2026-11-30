// 화면 아래 "되돌리기" 알림. 10초 뒤 자동으로 사라지며, 마우스를 올리거나 포커스가 있으면 멈춘다.
import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import s from './undoToast.module.css';

const DURATION = 10_000;

export default function UndoToast({ message, onUndo, onClose }: { message: string; onUndo: () => void; onClose: () => void }) {
  const [paused, setPaused] = useState(false);
  const left = useRef(DURATION);
  const started = useRef(Date.now());

  useEffect(() => {
    if (paused) return;
    started.current = Date.now();
    const t = window.setTimeout(onClose, left.current);
    return () => {
      window.clearTimeout(t);
      left.current -= Date.now() - started.current;
    };
  }, [paused, onClose]);

  return (
    <div
      className={s.toast}
      role="status"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span className={s.icon} aria-hidden="true">
        <Icon name="check" size={16} />
      </span>
      <span className={s.msg}>{message}</span>
      <button type="button" className={s.undo} onClick={onUndo}>
        <Icon name="undo" size={15} /> 되돌리기
      </button>
      <button type="button" className={s.close} onClick={onClose} aria-label="알림 닫기">
        <Icon name="x" size={16} />
      </button>
      <span className={s.bar} style={{ animationDuration: `${DURATION}ms`, animationPlayState: paused ? 'paused' : 'running' }} />
    </div>
  );
}
