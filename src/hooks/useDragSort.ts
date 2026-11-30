// 세로 목록 드래그 정렬(마우스·터치 공용, Pointer Events).
// 손잡이를 잡고 움직이면 잡은 항목은 포인터를 따라가고, 나머지 항목은 자리를 비켜 준다.
// 놓으면 onMove(from, to)를 호출한다. Esc나 포인터 취소 시 원래대로.
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';

interface DragState {
  from: number;
  to: number;
  dy: number; // 잡은 항목의 이동량(px)
  size: number; // 잡은 항목 높이 + 간격
}

export function useDragSort(count: number, onMove: (from: number, to: number) => void) {
  const listRef = useRef<HTMLOListElement | null>(null);
  const [drag, setDragState] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const setDrag = (d: DragState | null) => {
    dragRef.current = d;
    setDragState(d);
  };
  const info = useRef<{
    from: number;
    startY: number;
    startListTop: number;
    centers: number[]; // 목록 기준 각 항목 중심(드래그 시작 시)
    size: number;
    scroller: HTMLElement | Window;
    pointerId: number;
    lastY: number;
    raf: number;
  } | null>(null);

  const items = () => Array.from(listRef.current?.children ?? []) as HTMLElement[];

  const findScroller = (el: HTMLElement): HTMLElement | Window => {
    let p: HTMLElement | null = el.parentElement;
    while (p) {
      const oy = getComputedStyle(p).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) return p;
      p = p.parentElement;
    }
    return window;
  };

  const compute = useCallback((clientY: number) => {
    const st = info.current;
    if (!st || !listRef.current) return;
    const listTop = listRef.current.getBoundingClientRect().top;
    // 스크롤로 목록이 움직인 만큼 보정
    const dy = clientY - st.startY - (listTop - st.startListTop);
    const center = st.centers[st.from] + dy;
    let to = 0;
    st.centers.forEach((c, i) => {
      if (i !== st.from && c < center) to++;
    });
    setDrag({ from: st.from, to, dy, size: st.size });
  }, []);

  const autoScroll = useCallback(() => {
    const st = info.current;
    if (!st) return;
    const edge = 56;
    const y = st.lastY;
    let top: number;
    let bottom: number;
    if (st.scroller === window) {
      top = 60; // 상단 바 높이
      bottom = window.innerHeight;
    } else {
      const r = (st.scroller as HTMLElement).getBoundingClientRect();
      top = r.top;
      bottom = r.bottom;
    }
    let v = 0;
    if (y < top + edge) v = -Math.ceil(((top + edge - y) / edge) * 12);
    else if (y > bottom - edge) v = Math.ceil(((y - (bottom - edge)) / edge) * 12);
    if (v !== 0) {
      if (st.scroller === window) window.scrollBy(0, v);
      else (st.scroller as HTMLElement).scrollTop += v;
      compute(y);
    }
    st.raf = requestAnimationFrame(autoScroll);
  }, [compute]);

  const end = useCallback(
    (commit: boolean) => {
      const st = info.current;
      if (!st) return;
      cancelAnimationFrame(st.raf);
      info.current = null;
      const d = dragRef.current;
      setDrag(null);
      if (commit && d && d.to !== d.from) onMove(d.from, d.to);
    },
    [onMove],
  );

  useEffect(() => {
    if (!drag) return;
    const onPointerMove = (e: PointerEvent) => {
      const st = info.current;
      if (!st || e.pointerId !== st.pointerId) return;
      e.preventDefault();
      st.lastY = e.clientY;
      compute(e.clientY);
    };
    const onUp = (e: PointerEvent) => {
      if (info.current && e.pointerId === info.current.pointerId) end(true);
    };
    const onCancel = () => end(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') end(false);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKey);
    };
  }, [drag !== null, compute, end]);

  /** 손잡이에 붙일 핸들러 */
  const handleProps = (index: number) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      if (e.button !== 0 || count < 2 || !listRef.current) return;
      e.preventDefault();
      const els = items();
      const listTop = listRef.current.getBoundingClientRect().top;
      const rects = els.map((el) => el.getBoundingClientRect());
      const gap = rects.length > 1 ? rects[1].top - rects[0].bottom : 0;
      info.current = {
        from: index,
        startY: e.clientY,
        startListTop: listTop,
        centers: rects.map((r) => r.top - listTop + r.height / 2),
        size: rects[index].height + gap,
        scroller: findScroller(listRef.current),
        pointerId: e.pointerId,
        lastY: e.clientY,
        raf: 0,
      };
      setDrag({ from: index, to: index, dy: 0, size: info.current.size });
      info.current.raf = requestAnimationFrame(autoScroll);
    },
  });

  /** 각 항목의 이동 스타일 */
  const itemStyle = (index: number): CSSProperties | undefined => {
    if (!drag) return undefined;
    if (index === drag.from) return { transform: `translateY(${drag.dy}px)`, zIndex: 5, transition: 'none' };
    let shift = 0;
    if (drag.from < drag.to && index > drag.from && index <= drag.to) shift = -drag.size;
    if (drag.from > drag.to && index >= drag.to && index < drag.from) shift = drag.size;
    return { transform: `translateY(${shift}px)` };
  };

  return { listRef, drag, handleProps, itemStyle };
}
