import { useMemo, useState } from 'react';
import DiseasePanel from './components/DiseasePanel';
import TopBar from './components/TopBar';
import Workspace from './components/Workspace';
import { DEFAULT_DISEASES, mockHospital } from './data/mockHospital';
import { useRecommendation } from './hooks/useRecommendation';
import { buildMockInstance } from './solver/instance';
import s from './app.module.css';

export type Fixed = Record<number, number | undefined>;

export default function App() {
  // 선택한 질환(원래 번호)을 우선순위 순서대로
  const [order, setOrder] = useState<number[]>(() => DEFAULT_DISEASES.slice());
  // 질환 → 의사가 지정한 치료법 번호(없으면 자동 추천)
  const [fixed, setFixed] = useState<Fixed>({});
  const [announce, setAnnounce] = useState('');

  const mi = useMemo(() => buildMockInstance(order, fixed), [order, fixed]);
  const state = useRecommendation(mi, order.length >= 2);

  const say = (msg: string) => setAnnounce(msg);
  const name = (di: number) => mockHospital.diseases[di].name;

  const actions = {
    add: (di: number) => {
      setOrder((o) => [...o, di]);
      say(`${name(di)}을(를) 추가했습니다.`);
    },
    remove: (di: number) => {
      setOrder((o) => o.filter((x) => x !== di));
      setFixed((f) => ({ ...f, [di]: undefined }));
      say(`${name(di)}을(를) 뺐습니다.`);
    },
    move: (idx: number, dir: -1 | 1) => {
      const j = idx + dir;
      if (j < 0 || j >= order.length) return;
      const next = order.slice();
      [next[idx], next[j]] = [next[j], next[idx]];
      setOrder(next);
      say(`${name(order[idx])}의 우선순위를 ${j + 1}번째로 바꿨습니다.`);
    },
    reorder: (from: number, to: number) => {
      if (from === to) return;
      const next = order.slice();
      const [di] = next.splice(from, 1);
      next.splice(to, 0, di);
      setOrder(next);
      say(`${name(di)}의 우선순위를 ${to + 1}번째로 바꿨습니다.`);
    },
    preset: (list: number[], msg: string) => {
      setOrder(list);
      setFixed({});
      say(msg);
    },
    fix: (di: number, ti: number | undefined) => {
      setFixed((f) => ({ ...f, [di]: ti }));
      say(ti === undefined ? `${name(di)}을(를) 자동 추천으로 바꿨습니다.` : `${name(di)}의 처방을 직접 지정했습니다.`);
    },
  };

  return (
    <div className={s.app}>
      <a className="skip-link" href="#workspace">
        추천 처방으로 건너뛰기
      </a>
      <TopBar onReset={() => actions.preset(DEFAULT_DISEASES.slice(), '처음 상태로 되돌렸습니다.')} />
      <div className={s.body}>
        <DiseasePanel order={order} fixed={fixed} actions={actions} />
        <Workspace order={order} fixed={fixed} state={state} onFix={actions.fix} onRemove={actions.remove} />
      </div>
      <footer className={s.footer}>
        <p>
          <strong>약연</strong> 처방 조합 도우미 · 팀 감초 캡스톤 프로젝트
        </p>
        <p>
          이 화면의 약물·질환·충돌 정보는 모두 시연용 가상 데이터이며 실제 처방에 사용할 수 없습니다. 실제 의료 현장에서
          쓰려면 별도의 인허가와 임상 검증이 필요합니다. 모든 계산은 이 브라우저 안에서만 이뤄집니다.
        </p>
      </footer>
      <div className="sr-only" aria-live="polite">
        {announce}
      </div>
    </div>
  );
}
