import { useRef, useState, type KeyboardEvent } from 'react';
import type { Fixed } from '../App';
import { mockHospital } from '../data/mockHospital';
import type { RecState, Recommendation } from '../hooks/useRecommendation';
import { combinationCount } from '../solver/bruteForce';
import { MOCK_DRUG_IDS } from '../solver/instance';
import { drugWeight } from '../solver/evaluate';
import { WEB_DEFAULT_BLOCK } from '../solver/types';
import ConflictGraph, { type FocusRequest } from './ConflictGraph';
import ErrorBoundary from './ErrorBoundary';
import { SEVERITY_LABEL, conflictReason, drugClass, drugName, fmt, fmtBig, fmtTime, severityOf, treatmentLabel, type Severity } from './format';
import Icon from './Icon';
import s from './workspace.module.css';

const { diseases } = mockHospital;

interface Props {
  order: number[];
  fixed: Fixed;
  state: RecState;
  onFix: (di: number, ti: number | undefined) => void;
  onRemove: (di: number) => void;
  onResetFixed: () => void;
}

interface Interaction {
  i: number; // 질환 위치
  j: number;
  a: string; // 약물 ID
  b: string;
  w: number;
  sev: Severity;
}

function interactionsOf(rec: Recommendation): Interaction[] {
  const { mi, run } = rec;
  const sel = run.selection;
  const out: Interaction[] = [];
  for (let i = 0; i < sel.length; i++)
    for (let j = i + 1; j < sel.length; j++)
      for (const a of mi.treatmentDrugs[sel[i]])
        for (const b of mi.treatmentDrugs[sel[j]]) {
          const w = drugWeight(mi.W, a, b);
          if (w > 0) out.push({ i, j, a: MOCK_DRUG_IDS[a], b: MOCK_DRUG_IDS[b], w, sev: severityOf(w) });
        }
  return out.sort((x, y) => y.w - x.w || x.i - y.i || x.j - y.j);
}

type Tab = 'list' | 'graph';

export default function Workspace({ order, fixed, state, onFix, onRemove, onResetFixed }: Props) {
  // 보던 탭과 그래프 강조 요청은 다시 계산해도 유지한다
  const [tab, setTab] = useState<Tab>('list');
  const [focusReq, setFocusReq] = useState<FocusRequest | null>(null);
  const rec = state.status === 'done' ? state.rec : state.status === 'computing' ? state.prev : null;
  const computing = state.status === 'computing';
  const showRec = rec && order.length >= 2;

  return (
    <main id="workspace" className={s.main} tabIndex={-1}>
      <div className={s.pageHead}>
        <div>
          <h2 className={s.pageTitle}>추천 처방</h2>
          <p className={s.pageSub}>
            질환마다 치료법을 하나씩 골라 약물 충돌이 가장 적은 조합을 추천하고, 질환이나 처방을 바꾸면 바로 다시 계산합니다.
          </p>
        </div>
        <StatusChip state={state} />
      </div>

      {order.length < 2 ? (
        <div className={s.emptyState}>
          <span className={s.emptyIcon}>
            <Icon name="list" size={28} />
          </span>
          <h3>질환을 2개 이상 선택해 주세요</h3>
          <p>
            {order.length === 0
              ? '왼쪽 “질환 추가”에서 환자가 앓는 질환을 등록하면 추천 처방이 계산됩니다.'
              : '질환이 1개뿐이면 약끼리 부딪힐 일이 없어 비교할 조합이 없습니다. 질환을 하나 더 추가해 주세요.'}
          </p>
        </div>
      ) : state.status === 'error' ? (
        <div className={s.errorBox} role="alert">
          <Icon name="alert" /> 계산 중 문제가 생겼습니다: {state.message}
        </div>
      ) : !showRec ? (
        <Skeleton />
      ) : (
        <div className={computing ? s.contentDim : s.content} aria-busy={computing}>
          <ErrorBoundary area="추천 처방" resetKey={rec}>
            <RecView
              rec={rec}
              fixed={fixed}
              onFix={onFix}
              onRemove={onRemove}
              onResetFixed={onResetFixed}
              tab={tab}
              setTab={setTab}
              focusReq={focusReq}
              setFocusReq={setFocusReq}
            />
          </ErrorBoundary>
        </div>
      )}
    </main>
  );
}

function StatusChip({ state }: { state: RecState }) {
  if (state.status === 'computing')
    return (
      <span className={s.status} role="status">
        <span className={s.spinner} aria-hidden="true" /> 계산 중…
      </span>
    );
  if (state.status === 'done')
    return (
      <span className={`${s.status} ${s.statusDone}`} role="status">
        <Icon name="check" size={14} /> 최신 결과 · {fmtTime(state.rec.run.elapsedMs)}
      </span>
    );
  return null;
}

function Skeleton() {
  return (
    <div className={s.content} aria-hidden="true">
      <div className={s.metrics}>
        {[0, 1, 2, 3].map((k) => (
          <div key={k} className={`${s.metric} ${s.skel}`} style={{ height: 112 }} />
        ))}
      </div>
      <div className={`${s.card} ${s.skel}`} style={{ height: 320 }} />
    </div>
  );
}

function RecView({
  rec,
  fixed,
  onFix,
  onRemove,
  onResetFixed,
  tab,
  setTab,
  focusReq,
  setFocusReq,
}: {
  rec: Recommendation;
  fixed: Fixed;
  onFix: Props['onFix'];
  onRemove: Props['onRemove'];
  onResetFixed: Props['onResetFixed'];
  tab: Tab;
  setTab: (t: Tab) => void;
  focusReq: FocusRequest | null;
  setFocusReq: (f: FocusRequest | null) => void;
}) {
  const tabsRef = useRef<HTMLDivElement>(null);
  const tabRefs = { list: useRef<HTMLButtonElement>(null), graph: useRef<HTMLButtonElement>(null) };
  // 탭 바로 아래에서 그래프가 시작하도록 스크롤(이미 보이면 그대로)
  const scrollToTabs = () =>
    requestAnimationFrame(() => {
      const tabs = tabsRef.current;
      const panel = document.getElementById('panel-graph');
      if (!tabs || !panel) return;
      const stickyBottom = tabs.getBoundingClientRect().bottom;
      const top = panel.getBoundingClientRect().top;
      if (top < stickyBottom - 1 || top > window.innerHeight * 0.6) {
        window.scrollTo({ top: window.scrollY + top - stickyBottom - 8 });
      }
    });
  const selectTab = (t: Tab, focus = false) => {
    setTab(t);
    if (focus) tabRefs[t].current?.focus();
  };
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const keys: Record<string, Tab | undefined> = {
      ArrowRight: tab === 'list' ? 'graph' : 'list',
      ArrowLeft: tab === 'list' ? 'graph' : 'list',
      Home: 'list',
      End: 'graph',
    };
    const next = keys[e.key];
    if (next) {
      e.preventDefault();
      selectTab(next, true);
    }
  };
  /** 충돌 알림 → 그래프 탭에서 해당 충돌 강조 */
  const openInGraph = (i: number, j: number) => {
    setTab('graph');
    setFocusReq({ i, j, nonce: Date.now() });
    scrollToTabs();
  };

  const { mi, run, brute, baseline, verified } = rec;
  const inter = interactionsOf(rec);
  const count = { high: 0, mid: 0, low: 0 } as Record<Severity, number>;
  inter.forEach((x) => count[x.sev]++);
  const opt = brute.best;
  const reduction = baseline > 0 ? ((baseline - run.objective) / baseline) * 100 : 0;
  const combos = combinationCount(mi.inst);
  const names = mi.diseaseIdx.map((di) => diseases[di].name);
  // 지금 목록에서 직접 지정된 질환 수
  const fixedCount = mi.diseaseIdx.filter((di) => fixed[di] !== undefined).length;

  return (
    <>
      {/* 요약 지표 */}
      <section className={s.metrics} aria-label="요약">
        <div className={s.metric}>
          <span className={s.metricLabel}>총 충돌 점수</span>
          <span className={s.metricValue}>
            {fmt(run.objective)}
            <small>점</small>
          </span>
          {opt === null ? (
            <span className={`${s.pill} ${s.pillGray}`} title="조합이 500만 가지를 넘어 모든 조합을 다 따져 보는 확인은 생략했습니다">
              조합이 많아 최저 여부 확인 생략
            </span>
          ) : opt === run.objective ? (
            <span className={`${s.pill} ${s.pillOk}`}>
              <Icon name="check" size={12} /> 가능한 조합 중 최저
            </span>
          ) : (
            <span className={`${s.pill} ${s.pillMid}`}>
              최저 {opt}점보다 +{run.objective - opt}
            </span>
          )}
        </div>
        <div className={s.metric}>
          <span className={s.metricLabel}>약물 충돌</span>
          <span className={s.metricValue}>
            {inter.length}
            <small>건</small>
          </span>
          {inter.length === 0 ? (
            <span className={`${s.pill} ${s.pillOk}`}>충돌 없음</span>
          ) : (
            <span className={s.sevSummary}>
              {(['high', 'mid', 'low'] as Severity[])
                .filter((k) => count[k] > 0)
                .map((k) => (
                  <span key={k} className={s[`sev_${k}`]}>
                    {SEVERITY_LABEL[k]} {count[k]}
                  </span>
                ))}
            </span>
          )}
        </div>
        <div className={s.metric}>
          <span className={s.metricLabel}>기본 처방 대비</span>
          <span className={s.metricValue}>
            {reduction > 0 ? `−${fmt(reduction, 0)}` : '0'}
            <small>%</small>
          </span>
          <span className={s.metricHint}>
            각 질환 첫 치료법 그대로 {fmt(baseline)}점 → {fmt(run.objective)}점
          </span>
        </div>
        <div className={s.metric}>
          <span className={s.metricLabel}>가능한 조합</span>
          <span className={s.metricValue} title={`${fmt(combos)}가지`}>
            {fmtBig(combos)}
            <small>가지</small>
          </span>
          <span className={s.metricHint}>추천 계산 {fmtTime(run.elapsedMs)}</span>
        </div>
      </section>

      <div className={s.tabs} role="tablist" aria-label="추천 처방 보기" ref={tabsRef} onKeyDown={onTabKey}>
        <button
          ref={tabRefs.list}
          type="button"
          role="tab"
          id="tab-list"
          aria-controls="panel-list"
          aria-selected={tab === 'list'}
          tabIndex={tab === 'list' ? 0 : -1}
          className={s.tab}
          onClick={() => selectTab('list')}
        >
          <Icon name="list" size={18} />
          <span className={s.tabLabel}>처방 목록</span>
          <span className={s.tabCount}>{names.length}개 질환</span>
        </button>
        <button
          ref={tabRefs.graph}
          type="button"
          role="tab"
          id="tab-graph"
          aria-controls="panel-graph"
          aria-selected={tab === 'graph'}
          tabIndex={tab === 'graph' ? 0 : -1}
          className={s.tab}
          onClick={() => selectTab('graph')}
        >
          <Icon name="graph" size={18} />
          <span className={s.tabLabel}>
            <span className={s.tabLong}>충돌 관계 그래프</span>
            <span className={s.tabShort}>충돌 그래프</span>
          </span>
          <span className={inter.length ? `${s.tabCount} ${s[`tabCount_${inter[0].sev}`]}` : `${s.tabCount} ${s.tabCountOk}`}>
            {inter.length ? `${inter.length}건` : '충돌 없음'}
          </span>
        </button>
      </div>

      <div role="tabpanel" id="panel-list" aria-labelledby="tab-list" hidden={tab !== 'list'} className={s.panel}>
      <ErrorBoundary area="처방 목록" resetKey={rec}>
      <div className={s.twoCol}>
        {/* 추천 처방 목록 */}
        <section className={s.card} aria-labelledby="rx-title">
          <div className={s.cardHead}>
            <h3 id="rx-title" className={s.cardTitle}>
              질환별 추천 치료법
            </h3>
            <div className={s.cardHeadRight}>
              {fixedCount > 0 && (
                <button type="button" className={s.resetFixed} onClick={onResetFixed}>
                  <Icon name="refresh" size={14} />
                  모두 자동 추천으로
                  <span className={s.resetCount}>{fixedCount}</span>
                </button>
              )}
              <span className={s.cardMeta}>{names.length}개 질환</span>
            </div>
          </div>
          <ol className={s.rxList}>
            {run.selection.map((t, k) => {
              const ref = mi.treatmentRef[t];
              const di = ref.disease;
              const d = diseases[di];
              const tr = d.treatments[ref.treatment];
              const mine = inter.filter((x) => x.i === k || x.j === k);
              const worst = mine[0]?.sev;
              const isFixed = fixed[di] !== undefined;
              return (
                <li key={di} className={s.rxRow}>
                  <span className={s.rxRank} aria-hidden="true">
                    {k + 1}
                  </span>
                  <div className={s.rxMain}>
                    <div className={s.rxTitleLine}>
                      <span className={s.rxDisease}>{d.name}</span>
                      {isFixed && (
                        <span className={s.fixedTag}>
                          <Icon name="lock" size={11} /> 직접 지정
                        </span>
                      )}
                    </div>
                    <div className={s.drugs}>
                      {tr.drugs.map((x) => (
                        <span key={x} className={s.drug}>
                          <b>{drugName(x)}</b>
                          <span>{drugClass(x)}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className={s.rxSide}>
                    {mine.length === 0 ? (
                      <span className={s.rxOk}>
                        <Icon name="check" size={13} /> 충돌 없음
                      </span>
                    ) : (
                      <span className={s[`rxSev_${worst}`]}>
                        <Icon name="alert" size={13} /> 충돌 {mine.length}건
                      </span>
                    )}
                    <label className={s.selectWrap}>
                      <span className="sr-only">{d.name} 처방 지정</span>
                      <select
                        value={fixed[di] ?? ''}
                        onChange={(e) => onFix(di, e.target.value === '' ? undefined : Number(e.target.value))}
                      >
                        <option value="">자동 추천</option>
                        {d.treatments.map((tt, ti) => (
                          <option key={tt.id} value={ti}>
                            {tt.id} · {treatmentLabel(di, ti)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        {/* 충돌 알림 */}
        <section className={s.card} aria-labelledby="alert-title">
          <div className={s.cardHead}>
            <h3 id="alert-title" className={s.cardTitle}>
              약물 충돌 알림
            </h3>
            <span className={s.cardMeta}>{inter.length}건</span>
          </div>
          {inter.length === 0 ? (
            <div className={s.noAlert}>
              <Icon name="shield" size={28} />
              <p>추천 처방의 약물 사이에 알려진 충돌이 없습니다.</p>
            </div>
          ) : (
            <ul className={s.alerts}>
              {inter.map((x, k) => (
                <li key={k} className={s[`alert_${x.sev}`]}>
                  <span className={s.alertSev}>
                    <Icon name="alert" size={13} />
                    {SEVERITY_LABEL[x.sev]}
                  </span>
                  <div className={s.alertBody}>
                    <button
                      type="button"
                      className={s.alertLink}
                      onClick={() => openInGraph(x.i, x.j)}
                      aria-label={`${drugName(x.a)}와 ${drugName(x.b)} 충돌을 그래프에서 보기`}
                      title="그래프에서 보기"
                    >
                      <span className={s.alertPair}>
                        {drugName(x.a)} <span aria-hidden="true">↔</span> {drugName(x.b)}
                      </span>
                      <span className={s.alertGo}>
                        <Icon name="graph" size={13} /> 그래프에서 보기
                      </span>
                    </button>
                    {conflictReason(x.a, x.b) && <span className={s.alertReason}>{conflictReason(x.a, x.b)}</span>}
                    <span className={s.dxChips}>
                      {[x.i, x.j].map((p) => (
                        <span key={p} className={s.dxChip}>
                          <span className={s.dxRank} aria-label={`우선순위 ${p + 1}위`}>
                            {p + 1}위
                          </span>
                          <span className={s.dxName}>{names[p]}</span>
                          <button
                            type="button"
                            className={s.dxRemove}
                            onClick={() => onRemove(mi.diseaseIdx[p])}
                            aria-label={`${names[p]}을(를) 환자 질환 목록에서 빼기`}
                            title="환자 질환 목록에서 빼기"
                          >
                            <Icon name="x" size={12} strokeWidth={2.5} />
                          </button>
                        </span>
                      ))}
                    </span>
                  </div>
                  <span className={s.alertScore} title="충돌 점수">
                    +{x.w}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className={s.legendNote}>
            심각도는 가상 충돌 가중치 기준입니다(3 높음 · 2 중간 · 1 낮음). 점수 합계가 총 충돌 점수이며, 충돌 이유도 시연용 가상
            설명입니다.
          </p>
        </section>
      </div>

      <details className={s.details}>
        <summary>
          <Icon name="info" size={16} /> 계산 정보
        </summary>
        <dl className={s.calc}>
          <div>
            <dt>계산 방법</dt>
            <dd>
              질환을 우선순위 순서로 {WEB_DEFAULT_BLOCK.X}개씩 묶어 묶음 안의 모든 조합을 따진 뒤, 묶는 경계를 바꿔 가며
              반복하고, 일부를 흔들어 다시 풀어 더 나을 때만 채택했습니다.
            </dd>
          </div>
          <div>
            <dt>묶음 수 · 반복 라운드</dt>
            <dd>
              {run.stats.blocks}개 · {run.stats.rounds}회
            </dd>
          </div>
          <div>
            <dt>흔들어 다시 풀기</dt>
            <dd>
              {run.stats.restarts}번 중 {run.stats.accepted}번 개선
            </dd>
          </div>
          <div>
            <dt>최저 점수 확인</dt>
            <dd>
              {opt === null
                ? `조합이 ${fmt(combos)}가지라 전수 확인은 생략(500만 가지 이하일 때만 확인)`
                : `${fmt(combos)}가지 전수 확인 · 최저 ${opt}점 (최저 조합 ${brute.optimalCount ?? 1}개)`}
            </dd>
          </div>
          <div>
            <dt>검산</dt>
            <dd className={verified === run.objective ? s.ok : s.bad}>
              {verified === run.objective ? '약물 쌍 단위 재계산 일치' : `불일치(${verified}점)`}
            </dd>
          </div>
        </dl>
      </details>
      </ErrorBoundary>
      </div>

      <div role="tabpanel" id="panel-graph" aria-labelledby="tab-graph" hidden={tab !== 'graph'} className={s.panel}>
        <ErrorBoundary area="충돌 관계 그래프" resetKey={rec}>
          <ConflictGraph
            mi={mi}
            run={{ selection: run.selection, objective: run.objective, snapshots: run.snapshots, optimum: opt }}
            focusRequest={focusReq}
          />
        </ErrorBoundary>
      </div>
    </>
  );
}
