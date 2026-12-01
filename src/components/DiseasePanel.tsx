import { useEffect, useRef, useState } from 'react';
import type { Fixed } from '../App';
import { DEFAULT_DISEASES, mockHospital } from '../data/mockHospital';
import { useDragSort } from '../hooks/useDragSort';
import { treatmentLabel } from './format';
import Icon from './Icon';
import s from './diseasePanel.module.css';

const { diseases } = mockHospital;

interface Actions {
  add: (di: number) => void;
  remove: (di: number) => void;
  move: (idx: number, dir: -1 | 1) => void;
  reorder: (from: number, to: number) => void;
  preset: (list: number[], msg: string) => void;
}

export default function DiseasePanel({ order, fixed, actions }: { order: number[]; fixed: Fixed; actions: Actions }) {
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const addBtnRef = useRef<HTMLButtonElement>(null);
  const { listRef, drag, handleProps, itemStyle } = useDragSort(order.length, actions.reorder);

  // 드래그 중에는 놓았을 때의 순위를 미리 보여 준다
  const preview = (() => {
    if (!drag || drag.from === drag.to) return order;
    const next = order.slice();
    const [x] = next.splice(drag.from, 1);
    next.splice(drag.to, 0, x);
    return next;
  })();

  const available = diseases
    .map((d, i) => ({ i, name: d.name, n: d.treatments.length }))
    .filter((d) => !order.includes(d.i))
    .filter((d) => d.name.includes(query.trim()));

  useEffect(() => {
    if (adding) inputRef.current?.focus();
  }, [adding]);

  const closeAdd = () => {
    setAdding(false);
    setQuery('');
    addBtnRef.current?.focus();
  };

  return (
    <aside className={s.panel} aria-labelledby="disease-title">
      <div className={s.head}>
        <div>
          <h2 id="disease-title" className={s.title}>
            환자 질환 <span className={s.count}>{order.length}</span>
          </h2>
          <p className={s.sub}>위쪽일수록 우선순위가 높아요 · 끌어서 순서 변경</p>
        </div>
        <button
          ref={addBtnRef}
          type="button"
          className={s.addToggle}
          aria-expanded={adding}
          aria-controls="disease-add"
          onClick={() => (adding ? closeAdd() : setAdding(true))}
          disabled={!adding && order.length === diseases.length}
        >
          <Icon name={adding ? 'x' : 'plus'} size={16} />
          {adding ? '닫기' : '질환 추가'}
        </button>
      </div>

      {adding && (
        <div
          id="disease-add"
          className={s.addBox}
          onKeyDown={(e) => {
            if (e.key === 'Escape') closeAdd();
          }}
        >
          <label className={s.search}>
            <Icon name="search" size={16} />
            <span className="sr-only">질환 검색</span>
            <input
              ref={inputRef}
              type="search"
              placeholder="질환 이름으로 검색"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {available.length === 0 ? (
            <p className={s.addEmpty}>{query ? '검색 결과가 없습니다.' : '추가할 수 있는 질환을 모두 선택했습니다.'}</p>
          ) : (
            <ul className={s.addList} aria-label="추가할 수 있는 질환">
              {available.map((d) => (
                <li key={d.i}>
                  <button type="button" className={s.addItem} onClick={() => actions.add(d.i)}>
                    <span>{d.name}</span>
                    <span className={s.addMeta}>치료법 {d.n}개</span>
                    <Icon name="plus" size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {order.length === 0 ? (
        <div className={s.empty}>
          <p>선택한 질환이 없습니다.</p>
          <p className={s.sub}>“질환 추가”로 환자가 앓는 질환을 등록해 주세요.</p>
        </div>
      ) : (
        <ol ref={listRef} className={drag ? `${s.list} ${s.listDragging}` : s.list} aria-label="선택한 질환(우선순위 순)">
          {order.map((di, idx) => {
            const d = diseases[di];
            const f = fixed[di];
            return (
              <li
                key={di}
                className={drag?.from === idx ? `${s.item} ${s.itemDragging}` : s.item}
                style={itemStyle(idx)}
              >
                <span className={s.grip} {...handleProps(idx)} title="끌어서 순서 바꾸기" aria-hidden="true">
                  <Icon name="grip" size={16} />
                </span>
                <span className={s.rank} aria-hidden="true">
                  {preview.indexOf(di) + 1}
                </span>
                <div className={s.itemText}>
                  <span className={s.itemName}>{d.name}</span>
                  <span className={f !== undefined ? s.itemFixed : s.itemMeta}>
                    {f !== undefined ? (
                      <>
                        <Icon name="lock" size={12} /> {d.treatments[f].id} {treatmentLabel(di, f)} 지정
                      </>
                    ) : (
                      `후보 ${d.treatments.length}개 · 자동 추천`
                    )}
                  </span>
                </div>
                <div className={s.itemActions}>
                  <button
                    type="button"
                    className={s.iconBtn}
                    onClick={() => actions.move(idx, -1)}
                    disabled={idx === 0}
                    aria-label={`${d.name} 우선순위 올리기`}
                    title="우선순위 올리기"
                  >
                    <Icon name="up" size={16} />
                  </button>
                  <button
                    type="button"
                    className={s.iconBtn}
                    onClick={() => actions.move(idx, 1)}
                    disabled={idx === order.length - 1}
                    aria-label={`${d.name} 우선순위 내리기`}
                    title="우선순위 내리기"
                  >
                    <Icon name="down" size={16} />
                  </button>
                  <button
                    type="button"
                    className={`${s.iconBtn} ${s.removeBtn}`}
                    onClick={() => actions.remove(di)}
                    aria-label={`${d.name} 빼기`}
                    title="빼기"
                  >
                    <Icon name="x" size={16} />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <div className={s.presets} role="group" aria-label="빠른 선택">
        <button
          type="button"
          onClick={() => actions.preset(DEFAULT_DISEASES.slice(), `기본 질환 ${DEFAULT_DISEASES.length}개를 불러왔습니다.`)}
        >
          기본 {DEFAULT_DISEASES.length}개
        </button>
        <button type="button" onClick={() => actions.preset(diseases.map((_, i) => i), `질환 ${diseases.length}개를 모두 선택했습니다.`)}>
          전체 {diseases.length}개
        </button>
        <button type="button" onClick={() => actions.preset([], '선택한 질환을 모두 비웠습니다.')} disabled={order.length === 0}>
          모두 비우기
        </button>
      </div>
    </aside>
  );
}
