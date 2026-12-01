import { useEffect, useMemo, useRef, useState } from 'react';
import { mockHospital } from '../data/mockHospital';
import { drugWeight } from '../solver/evaluate';
import { MOCK_DRUG_IDS, firstCandidateSelection, type MockInstance } from '../solver/instance';
import type { Snapshot } from '../solver/types';
import { SEVERITY_COLOR, SEVERITY_LABEL, conflictReason, fmt, severityOf } from './format';
import { DEFAULT_LAYOUT, computeLayout } from './graphLayout';
import Icon from './Icon';
import s from './graph.module.css';

const { drugs, diseases } = mockHospital;

export interface GraphRun {
  selection: number[];
  objective: number;
  snapshots?: Snapshot[];
  optimum: number | null;
}

type Mode = 'result' | 'first' | 'replay' | 'manual';

/** 바깥(충돌 알림)에서 보내는 강조 요청: 질환 위치 i, j. nonce가 바뀔 때마다 적용 */
export interface FocusRequest {
  i: number;
  j: number;
  nonce: number;
}

interface Step {
  title: string;
  desc: string;
  selection: number[];
  /** 첫 정리 단계에서 실제로 푼 묶음(질환 위치, 우선순위 순). 표시용 */
  blocks?: number[][];
}

/** 계산 과정에서 묶음을 구분하는 옅은 색(질환 묶음 띠 배경) */
const BLOCK_COLORS = ['#c9ece6', '#d6e0ff', '#ffdcc2', '#e6d6fb', '#fbd3df', '#d4efc0', '#fbe9a6', '#d3dde4'];

const NODE_R = DEFAULT_LAYOUT.nodeR;
const VIEW_PAD = 16;

const reduceMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export default function ConflictGraph({
  mi,
  run,
  focusRequest,
}: {
  mi: MockInstance;
  run: GraphRun;
  focusRequest?: FocusRequest | null;
}) {
  const inst = mi.inst;
  const M = inst.M;
  const baseline = useMemo(() => firstCandidateSelection(inst), [inst]);

  const [mode, setMode] = useState<Mode>('result');
  const [manualSel, setManualSel] = useState<number[]>(run.selection);
  const [rawStepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  // 강조 중인 충돌(질환 위치 쌍)
  const [focus, setFocus] = useState<{ i: number; j: number } | null>(null);
  const timer = useRef<number | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  // 좁은 화면에서 그래프가 가로로 넘치면 가운데부터 보이게(탭이 숨겨져 있다가 보일 때도)
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    let centered = false;
    const center = () => {
      if (el.clientWidth === 0) {
        centered = false;
        return;
      }
      if (!centered && el.scrollWidth > el.clientWidth) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
      centered = true;
    };
    center();
    const ro = new ResizeObserver(center);
    ro.observe(el);
    return () => ro.disconnect();
  }, [M]);

  // 새 추천이 들어오면 추천 처방 보기로
  useEffect(() => {
    setMode('result');
    setManualSel(run.selection);
    setStepIdx(0);
    setPlaying(false);
    setFocus(null);
  }, [run.selection]);

  // 충돌 알림에서 "그래프에서 보기"를 누르면 추천 처방 보기로 바꾸고 그 충돌을 강조
  useEffect(() => {
    if (!focusRequest || focusRequest.i >= M || focusRequest.j >= M) return;
    setMode('result');
    setPlaying(false);
    setFocus({ i: Math.min(focusRequest.i, focusRequest.j), j: Math.max(focusRequest.i, focusRequest.j) });
  }, [focusRequest?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  // 좌표(graphLayout.ts): 기본 처방(각 질환 첫 치료법) 기준으로 충돌이 큰 질환끼리 원 위에서 멀리 놓고,
  // 후보가 많은 질환일수록 원호를 넓게 주며, 겹침이 없을 때까지 원을 키운다.
  // 보기(추천/기본/과정/직접)를 바꿔도 배치는 그대로라 비교하기 쉽다.
  const layout = useMemo(() => {
    const sizes = Array.from({ length: M }, (_, d) => inst.start[d + 1] - inst.start[d]);
    const labels = mi.diseaseIdx.map((di) => diseases[di].name);
    const pair = (a: number, b: number) => {
      for (let e = inst.cIndptr[a]; e < inst.cIndptr[a + 1]; e++) if (inst.cIndices[e] === b) return inst.cData[e];
      return 0;
    };
    const W = Array.from({ length: M }, (_, i) => Array.from({ length: M }, (_, j) => (i === j ? 0 : pair(baseline[i], baseline[j]))));
    return computeLayout(sizes, labels, W);
  }, [inst, M, mi.diseaseIdx, baseline]);
  const vb = layout.bounds;
  const viewBox = `${vb.x0 - VIEW_PAD} ${vb.y0 - VIEW_PAD} ${vb.x1 - vb.x0 + VIEW_PAD * 2} ${vb.y1 - vb.y0 + VIEW_PAD * 2}`;
  /** 질환 묶음 배경: 후보들을 잇는 원호 */
  const bandPath = (d: number) => {
    const g = layout.groups[d];
    const p = (a: number) => `${layout.cx + layout.R * Math.cos(a)} ${layout.cy + layout.R * Math.sin(a)}`;
    return `M ${p(g.startAngle)} A ${layout.R} ${layout.R} 0 0 1 ${p(g.endAngle)}`;
  };

  const edges = useMemo(() => {
    const out: { a: number; b: number; c: number }[] = [];
    for (let t = 0; t < inst.T; t++)
      for (let e = inst.cIndptr[t]; e < inst.cIndptr[t + 1]; e++) {
        const u = inst.cIndices[e];
        if (u > t) out.push({ a: t, b: u, c: inst.cData[e] });
      }
    return out;
  }, [inst]);
  const cost = useMemo(() => {
    const m = new Map<number, number>();
    for (const e of edges) {
      m.set(e.a * inst.T + e.b, e.c);
      m.set(e.b * inst.T + e.a, e.c);
    }
    return (a: number, b: number) => m.get(a * inst.T + b) ?? 0;
  }, [edges, inst.T]);
  const scoreOf = (sel: number[]) => {
    const set = new Set(sel);
    return edges.reduce((acc, e) => acc + (set.has(e.a) && set.has(e.b) ? e.c : 0), 0);
  };

  const steps: Step[] = useMemo(() => {
    const list: Step[] = [
      { title: '기본 처방', desc: '각 질환의 첫 번째 치료법을 그대로 고른 상태입니다.', selection: baseline },
    ];
    for (const sn of run.snapshots ?? []) {
      list.push(
        sn.stage === 'firstPass'
          ? {
              title: '묶어서 첫 정리',
              desc: '질환을 우선순위 순서로 몇 개씩 묶고(띠 색이 같은 질환이 한 묶음), 묶음마다 모든 조합을 따져 가장 낮은 조합을 골랐습니다.',
              selection: sn.selection,
              blocks: sn.blocks,
            }
          : sn.stage === 'refine'
            ? { title: '경계를 바꿔 반복 개선', desc: '묶는 경계를 옮기고 순서를 섞어 다시 묶으며 더 나은 조합을 찾았습니다.', selection: sn.selection }
            : { title: `흔들기 ${sn.restart}회차 개선`, desc: '일부 질환의 선택을 일부러 흩뜨렸다가 다시 정리했더니 더 좋아져서 채택했습니다.', selection: sn.selection },
      );
    }
    return list;
  }, [run.snapshots, baseline]);
  // 다시 계산되어 단계 수가 줄어든 경우(예: 마지막 단계를 보다가 처방 지정) 없는 단계를 읽지 않도록 범위 안으로 맞춘다.
  // 상태 초기화 효과는 렌더 뒤에 돌기 때문에, 그 사이 한 번의 렌더에서도 안전해야 한다.
  const stepIdx = Math.min(rawStepIdx, steps.length - 1);

  useEffect(() => {
    if (!playing) return;
    timer.current = window.setTimeout(() => {
      if (stepIdx < steps.length - 1) setStepIdx(stepIdx + 1);
      else setPlaying(false);
    }, 1500);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [playing, stepIdx, steps.length]);

  const valid = (x: number[] | null | undefined): x is number[] =>
    !!x && x.length === M && x.every((t, d) => t >= inst.start[d] && t < inst.start[d + 1]);
  const candidate =
    mode === 'result'
      ? run.selection
      : mode === 'replay'
        ? steps[stepIdx].selection
        : mode === 'manual'
          ? manualSel
          : baseline;
  const sel = valid(candidate) ? candidate : baseline;
  const prevCand = mode === 'replay' && stepIdx > 0 ? steps[stepIdx - 1].selection : null;
  const prevSel = valid(prevCand) ? prevCand : null;
  // 계산 과정 '묶어서 첫 정리' 단계: 질환 위치 → 묶음 번호(묶음 정보가 지금 질환 수와 맞을 때만)
  const curBlocks = mode === 'replay' ? steps[stepIdx].blocks : undefined;
  const blockOf = (() => {
    if (!curBlocks) return null;
    const map = new Array<number>(M).fill(-1);
    let n = 0;
    for (let b = 0; b < curBlocks.length; b++)
      for (const d of curBlocks[b]) {
        if (d < 0 || d >= M || map[d] !== -1) return null;
        map[d] = b;
        n++;
      }
    return n === M ? map : null;
  })();
  const blockColor = (d: number) => (blockOf ? BLOCK_COLORS[blockOf[d] % BLOCK_COLORS.length] : undefined);
  // 계산 과정: 이전 단계와 비교해 바뀐 처방
  const changes = prevSel
    ? sel.flatMap((t, d) => (t !== prevSel[d] ? [{ d, from: prevSel[d], to: t }] : []))
    : [];
  const selected = new Set(sel);
  const active = edges.filter((e) => selected.has(e.a) && selected.has(e.b));
  const groupOf = (t: number) => layout.nodes[t].group;
  const focusEdge = focus
    ? active.find((e) => {
        const ga = groupOf(e.a);
        const gb = groupOf(e.b);
        return Math.min(ga, gb) === focus.i && Math.max(ga, gb) === focus.j;
      }) ?? null
    : null;
  const focusDrugs = focusEdge
    ? mi.treatmentDrugs[focusEdge.a]
        .flatMap((a) => mi.treatmentDrugs[focusEdge.b].map((b) => ({ a, b, w: drugWeight(mi.W, a, b) })))
        .filter((x) => x.w > 0)
        .sort((x, y) => y.w - x.w)
    : [];
  const diseaseName = (g: number) => diseases[mi.diseaseIdx[g]].name;
  const activeSorted = active
    .map((e) => ({ e, ga: Math.min(groupOf(e.a), groupOf(e.b)), gb: Math.max(groupOf(e.a), groupOf(e.b)) }))
    .sort((x, y) => y.e.c - x.e.c || x.ga - y.ga || x.gb - y.gb);
  // 충돌 점수 배지 위치: 선의 가운데에 두되, 다른 배지나 후보 원과 겹치면 선을 따라 옮긴다.
  const badgePos = (() => {
    const placed: { x: number; y: number }[] = [];
    const TRY = [0.5, 0.42, 0.58, 0.34, 0.66, 0.27, 0.73];
    const minBadge = 28;
    const minNode = NODE_R + 16;
    return active.map((e) => {
      const A = layout.nodes[e.a];
      const B = layout.nodes[e.b];
      const at = (t: number) => ({ x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t });
      const free = (p: { x: number; y: number }) =>
        placed.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= minBadge) &&
        layout.nodes.every((n) => Math.hypot(p.x - n.x, p.y - n.y) >= minNode);
      const p = TRY.map(at).find(free) ?? at(0.5);
      placed.push(p);
      return p;
    });
  })();
  const score = active.reduce((a, e) => a + e.c, 0);
  const optimum = run.optimum;

  const setView = (m: Mode) => {
    setMode(m);
    setPlaying(false);
    setFocus(null);
    if (m === 'replay') {
      setStepIdx(0);
      setPlaying(!reduceMotion());
    }
  };
  const pick = (t: number) => {
    const next = sel.slice();
    next[layout.nodes[t].group] = t;
    setManualSel(next);
    setMode('manual');
    setPlaying(false);
    setFocus(null);
  };

  const nodeName = (t: number) => {
    const ref = mi.treatmentRef[t];
    const tr = diseases[ref.disease].treatments[ref.treatment];
    return { disease: diseases[ref.disease].name, id: tr.id, drugs: tr.drugs.map((x) => drugs[x].name).join(' + ') };
  };

  const hoverInfo = (() => {
    if (hover === null || !layout.nodes[hover]) return null;
    const g = layout.nodes[hover].group;
    let total = 0;
    let cur = 0;
    for (let d = 0; d < M; d++)
      if (d !== g) {
        total += cost(hover, sel[d]);
        cur += cost(sel[g], sel[d]);
      }
    return { t: hover, g, total, cur, isSel: selected.has(hover) };
  })();

  const TABS: { m: Mode; label: string }[] = [
    { m: 'result', label: '추천 처방' },
    { m: 'first', label: '기본 처방' },
    { m: 'replay', label: '계산 과정' },
  ];
  const viewLabel = mode === 'manual' ? '직접 조합' : TABS.find((x) => x.m === mode)!.label;

  return (
    <section className={s.card} aria-labelledby="graph-title">
      <div className={s.head}>
        <div className={s.headText}>
          <h3 id="graph-title" className={s.title}>
            <Icon name="graph" size={18} /> 충돌 관계 그래프
          </h3>
          {/* 문장마다 줄을 나누고, 좁은 화면에서는 단어 단위로 줄바꿈 */}
          <p className={s.sub}>
            <span>원 하나는 치료법 후보, 묶음 하나는 질환이며, 이어진 선이 실제 충돌입니다.</span>{' '}
            <span>선 위 숫자를 더하면 총 충돌 점수이고, 원을 눌러 다른 조합과 비교할 수 있습니다.</span>
          </p>
        </div>
        <div className={s.headActions}>
          <div className={s.tabs} role="group" aria-label="그래프 보기">
            {TABS.filter((tab) => tab.m !== 'replay').map((tab) => (
              <button
                key={tab.m}
                type="button"
                aria-pressed={mode === tab.m}
                className={s.tab}
                onClick={() => setView(tab.m)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {/* 계산 과정은 '보기'가 아니라 재생 동작이라 따로 떼어 강조한다 */}
          <button type="button" aria-pressed={mode === 'replay'} className={s.replayBtn} onClick={() => setView('replay')}>
            <span className={s.replayIcon} aria-hidden="true">
              <Icon name="play" size={10} />
            </span>
            계산 과정 보기
            {steps.length > 1 && (
              <span className={s.replayDelta}>
                {scoreOf(steps[0].selection)}→{scoreOf(steps[steps.length - 1].selection)}점
              </span>
            )}
          </button>
        </div>
      </div>

      <div className={M > 12 ? s.bodyWide : s.body}>
        <div className={s.canvasCol}>
          <div className={s.canvas} ref={canvasRef}>
            <svg
              viewBox={viewBox}
              className={s.svg}
              role="group"
              aria-label={`충돌 관계 그래프: ${viewLabel}, 총 ${score}점, 충돌 ${active.length}건`}
            >
              {/* 질환 묶음 */}
              {layout.groups.map((g, d) => {
                const only = inst.start[d + 1] - inst.start[d] === 1 ? layout.nodes[inst.start[d]] : null;
                return (
                  <g key={`grp-${d}`}>
                    {only ? (
                      <circle
                        cx={only.x}
                        cy={only.y}
                        r={NODE_R + 6}
                        className={s.groupDot}
                        style={blockColor(d) ? { fill: blockColor(d) } : undefined}
                      />
                    ) : (
                      <path
                        d={bandPath(d)}
                        className={s.groupBand}
                        strokeWidth={NODE_R * 2 + 12}
                        fill="none"
                        style={blockColor(d) ? { stroke: blockColor(d) } : undefined}
                      />
                    )}
                    <text x={g.lx} y={g.ly} textAnchor={g.anchor} className={s.groupLabel}>
                      {diseases[mi.diseaseIdx[d]].name}
                    </text>
                  </g>
                );
              })}

              {/* 잠재 충돌 */}
              {edges.map((e) => {
                const A = layout.nodes[e.a];
                const B = layout.nodes[e.b];
                const hl = hover !== null && (e.a === hover || e.b === hover);
                return (
                  <line
                    key={`bg-${e.a}-${e.b}`}
                    x1={A.x}
                    y1={A.y}
                    x2={B.x}
                    y2={B.y}
                    className={hl ? s.edgeHover : s.edgeBg}
                  />
                );
              })}

              {/* 실제 충돌 */}
              {active.map((e, k) => {
                const A = layout.nodes[e.a];
                const B = layout.nodes[e.b];
                const { x: mx, y: my } = badgePos[k];
                const col = SEVERITY_COLOR[severityOf(e.c)];
                const isFocus = focusEdge === e;
                const dim = focusEdge !== null && !isFocus;
                return (
                  <g key={`ac-${e.a}-${e.b}`} className={s.activeEdge} opacity={dim ? 0.18 : 1}>
                    {isFocus && (
                      <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke={col} strokeWidth={16 + e.c * 2} strokeLinecap="round" opacity={0.18} />
                    )}
                    <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke={col} strokeWidth={(isFocus ? 4 : 2) + e.c * 1.3} strokeLinecap="round" />
                    <circle cx={mx} cy={my} r={12} fill="#fff" stroke={col} strokeWidth={2} />
                    <text x={mx} y={my + 4.5} textAnchor="middle" className={s.edgeLabel} fill={col}>
                      {e.c}
                    </text>
                  </g>
                );
              })}

              {/* 마우스를 올린 후보로 바꿨을 때 생기는 충돌 */}
              {hoverInfo &&
                !hoverInfo.isSel &&
                sel.map((t, d) => {
                  if (d === hoverInfo.g) return null;
                  const c = cost(hoverInfo.t, t);
                  if (!c) return null;
                  const A = layout.nodes[hoverInfo.t];
                  const B = layout.nodes[t];
                  return (
                    <g key={`hv-${d}`}>
                      <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} className={s.edgePreview} />
                      <text x={(A.x + B.x) / 2} y={(A.y + B.y) / 2 - 7} textAnchor="middle" className={s.previewLabel}>
                        +{c}
                      </text>
                    </g>
                  );
                })}

              {/* 노드 */}
              {layout.nodes.map((n, t) => {
                const on = selected.has(t);
                const changed = prevSel !== null && on && !prevSel.includes(t);
                const nm = nodeName(t);
                const single = inst.start[n.group + 1] - inst.start[n.group] === 1;
                return (
                  <g
                    key={`n-${t}`}
                    className={s.node}
                    tabIndex={0}
                    role="button"
                    aria-pressed={on}
                    aria-label={`${nm.disease} ${nm.id}, ${nm.drugs}${on ? ', 선택됨' : ''}`}
                    onClick={() => pick(t)}
                    onKeyDown={(ev) => {
                      if (ev.key === 'Enter' || ev.key === ' ') {
                        ev.preventDefault();
                        pick(t);
                      }
                    }}
                    onMouseEnter={() => setHover(t)}
                    onMouseLeave={() => setHover(null)}
                    onFocus={() => setHover(t)}
                    onBlur={() => setHover(null)}
                  >
                    <title>{`${nm.disease} ${nm.id}: ${nm.drugs}`}</title>
                    {changed && <circle cx={n.x} cy={n.y} r={NODE_R + 6} className={s.changedRing} />}
                    {focusEdge && (t === focusEdge.a || t === focusEdge.b) && (
                      <circle cx={n.x} cy={n.y} r={NODE_R + 7} className={s.focusRing} />
                    )}
                    <circle cx={n.x} cy={n.y} r={NODE_R} className={on ? s.nodeOn : s.nodeOff} />
                    <text x={n.x} y={n.y + 4.5} textAnchor="middle" className={on ? s.nodeLabelOn : s.nodeLabel}>
                      {nm.id}
                    </text>
                    {single && (
                      <g transform={`translate(${n.x + NODE_R - 6} ${n.y - NODE_R - 6})`} className={s.lockBadge}>
                        <circle r={8} cx={4} cy={4} />
                        {/* 자물쇠 전체(고리 위 0.4 ~ 몸통 아래 7.6)의 가운데가 원 중심(4, 4)에 오도록 맞춤 */}
                        <path d="M1 3.6h6v4H1zM2.3 3.6V2.1a1.7 1.7 0 0 1 3.4 0v1.5" />
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
          <p className={s.swipeHint}>그래프를 좌우로 밀어 전체를 볼 수 있습니다</p>
        </div>

        <aside className={s.side} aria-live="polite">
          <div className={s.scoreBox}>
            <span className={s.scoreLabel}>{viewLabel}</span>
            <span className={s.score}>
              {fmt(score)}
              <small>점</small>
            </span>
            {optimum !== null &&
              (score === optimum ? (
                <span className={s.okPill}>
                  <Icon name="check" size={12} /> 가능한 조합 중 최저
                </span>
              ) : (
                <span className={s.warnPill}>최저 {optimum}점보다 +{score - optimum}</span>
              ))}
          </div>

          {focusEdge && focus && (
            <div className={s.focusCard}>
              <div className={s.focusHead}>
                <span className={s.focusTitle}>강조 중인 충돌</span>
                <button type="button" className={s.linkBtn} onClick={() => setFocus(null)}>
                  강조 해제
                </button>
              </div>
              <div className={s.focusPair}>
                <span>
                  <b>{focus.i + 1}위</b> {diseaseName(focus.i)} · {nodeName(focusEdge.a).drugs}
                </span>
                <span>
                  <b>{focus.j + 1}위</b> {diseaseName(focus.j)} · {nodeName(focusEdge.b).drugs}
                </span>
              </div>
              <ul className={s.focusDrugs}>
                {focusDrugs.map((x, k) => (
                  <li key={k}>
                    <span className={s.focusDrugRow}>
                      <span>
                        {drugs[MOCK_DRUG_IDS[x.a]].name} ↔ {drugs[MOCK_DRUG_IDS[x.b]].name}
                      </span>
                      <span className={s[`sevTag_${severityOf(x.w)}`]}>
                        {SEVERITY_LABEL[severityOf(x.w)]} +{x.w}
                      </span>
                    </span>
                    {conflictReason(MOCK_DRUG_IDS[x.a], MOCK_DRUG_IDS[x.b]) && (
                      <span className={s.focusReason}>{conflictReason(MOCK_DRUG_IDS[x.a], MOCK_DRUG_IDS[x.b])} (가상)</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {mode !== 'replay' && (
            <div className={s.conflictBox}>
              <span className={s.boxTitle}>
                {active.length === 0 ? '이 조합에는 충돌이 없습니다' : `이 조합의 충돌 ${active.length}곳 · 눌러서 강조`}
              </span>
              {active.length > 0 && (
                <ul className={s.conflictList}>
                  {activeSorted.map(({ e, ga, gb }) => {
                    const on = focusEdge === e;
                    return (
                      <li key={`${e.a}-${e.b}`}>
                        <button
                          type="button"
                          aria-pressed={on}
                          onClick={() => setFocus(on ? null : { i: ga, j: gb })}
                        >
                          <i style={{ background: SEVERITY_COLOR[severityOf(e.c)] }} aria-hidden="true" />
                          <span className={s.clNames}>
                            {ga + 1}위 {diseaseName(ga)} ↔ {gb + 1}위 {diseaseName(gb)}
                          </span>
                          <b>+{e.c}</b>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {mode === 'replay' && (
            <div className={s.replay}>
              <ol className={s.steps}>
                {steps.map((st, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      aria-current={i === stepIdx ? 'step' : undefined}
                      onClick={() => {
                        setStepIdx(i);
                        setPlaying(false);
                      }}
                    >
                      <span className={s.stepDot} aria-hidden="true">
                        {i < stepIdx ? <Icon name="check" size={11} strokeWidth={3} /> : i + 1}
                      </span>
                      <span className={s.stepTitle}>{st.title}</span>
                      <b>{scoreOf(st.selection)}점</b>
                    </button>
                  </li>
                ))}
              </ol>
              <p className={s.stepDesc}>
                {steps[stepIdx].desc}
                {stepIdx > 0 && ' 테두리가 굵은 원이 이번 단계에서 바뀐 치료법입니다.'}
              </p>
              {blockOf && curBlocks && (
                <ul className={s.blockList} aria-label="이번 단계에서 묶은 질환">
                  {curBlocks.map((b, k) => (
                    <li key={k}>
                      <i style={{ background: BLOCK_COLORS[k % BLOCK_COLORS.length] }} aria-hidden="true" />
                      <span className={s.blockName}>
                        묶음 {k + 1} · {b.length === 1 ? `${b[0] + 1}위` : `${b[0] + 1}~${b[b.length - 1] + 1}위`}
                      </span>
                      <span className={s.blockMembers}>{b.map(diseaseName).join(', ')}</span>
                    </li>
                  ))}
                </ul>
              )}
              {stepIdx > 0 && (
                <div className={s.changeBox}>
                  <span className={s.changeTitle}>
                    {changes.length === 0 ? '바뀐 처방 없음' : `바뀐 처방 ${changes.length}개`}
                  </span>
                  {changes.length > 0 && (
                    <ul className={s.changeList}>
                      {changes.map(({ d, from, to }) => {
                        const a = nodeName(from);
                        const b = nodeName(to);
                        return (
                          <li key={d}>
                            <span className={s.changeDx}>
                              {d + 1}위 {a.disease}
                            </span>
                            <span className={s.changeTx}>
                              <span className={s.changeFrom}>
                                {a.id} {a.drugs}
                              </span>
                              <span aria-hidden="true">→</span>
                              <span className="sr-only">에서</span>
                              <b>
                                {b.id} {b.drugs}
                              </b>
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
              <div className={s.player}>
                <button
                  type="button"
                  className={s.iconBtn}
                  disabled={stepIdx === 0}
                  onClick={() => {
                    setStepIdx(stepIdx - 1);
                    setPlaying(false);
                  }}
                  aria-label="이전 단계"
                >
                  <Icon name="left" size={16} />
                </button>
                <button
                  type="button"
                  className={s.playBtn}
                  onClick={() => {
                    if (playing) setPlaying(false);
                    else if (stepIdx >= steps.length - 1) {
                      setStepIdx(0);
                      setPlaying(true);
                    } else setPlaying(true);
                  }}
                >
                  <Icon name={playing ? 'pause' : 'play'} size={14} />
                  {playing ? '일시정지' : stepIdx >= steps.length - 1 ? '처음부터 재생' : '재생'}
                </button>
                <button
                  type="button"
                  className={s.iconBtn}
                  disabled={stepIdx >= steps.length - 1}
                  onClick={() => {
                    setStepIdx(stepIdx + 1);
                    setPlaying(false);
                  }}
                  aria-label="다음 단계"
                >
                  <Icon name="right" size={16} />
                </button>
              </div>
            </div>
          )}

          {hoverInfo ? (
            <div className={s.infoBox}>
              <span className={s.infoTitle}>
                {nodeName(hoverInfo.t).disease} {nodeName(hoverInfo.t).id}
              </span>
              <span className={s.infoDrugs}>{nodeName(hoverInfo.t).drugs}</span>
              <span className={s.infoText}>
                {hoverInfo.isSel
                  ? `현재 선택된 치료법입니다. 다른 질환과의 충돌 합 ${hoverInfo.cur}점.`
                  : `이 치료법으로 바꾸면 총점이 ${score}점 → ${score - hoverInfo.cur + hoverInfo.total}점이 됩니다.`}
              </span>
            </div>
          ) : (
            <ul className={s.selList} aria-label="현재 그래프의 선택">
              {sel.map((t, d) => {
                const nm = nodeName(t);
                return (
                  <li key={d}>
                    <span>{nm.disease}</span>
                    <span>
                      <b>{nm.id}</b> {nm.drugs}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          <div className={s.legend} aria-hidden="true">
            <span>
              <i className={s.lgOn} /> 선택된 치료법
            </span>
            <span>
              <i className={s.lgOff} /> 다른 후보
            </span>
            <span>
              <i className={s.lgHot} /> 실제 충돌
            </span>
            <span>
              <i className={s.lgBg} /> 생길 수 있는 충돌
            </span>
          </div>
          {mode === 'manual' && (
            <button type="button" className={s.textBtn} onClick={() => setView('result')}>
              <Icon name="refresh" size={14} /> 추천 처방으로 되돌리기
            </button>
          )}
        </aside>
      </div>
      <p className="sr-only">
        {active.length === 0
          ? '선택된 치료법끼리 충돌이 없습니다.'
          : `충돌: ${active.map((e) => `${nodeName(e.a).disease}와 ${nodeName(e.b).disease} ${e.c}점`).join(', ')}`}
      </p>
    </section>
  );
}
