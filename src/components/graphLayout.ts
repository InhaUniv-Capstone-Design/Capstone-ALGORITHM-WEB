// 충돌 관계 그래프 배치: 질환(묶음)을 원 위에 놓되, 후보가 많은 질환일수록 원호를 더 넓게 준다.
// 배치 후 후보 원·질환 이름이 서로 겹치면 반지름을 키워 다시 배치한다(자동 간격 조절).

export interface LayoutOptions {
  nodeR: number; // 후보 원 반지름
  gap: number; // 같은 질환 안 후보 사이 간격(원호 길이)
  groupGap: number; // 질환 묶음 사이 최소 간격(원호 길이)
  labelOffset: number; // 원 바깥으로 질환 이름까지 거리
  fontSize: number; // 질환 이름 글자 크기
  minR: number;
}

export const DEFAULT_LAYOUT: LayoutOptions = {
  nodeR: 17,
  gap: 44,
  groupGap: 44,
  labelOffset: 46,
  fontSize: 17,
  minR: 200,
};

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface GraphLayout {
  R: number;
  cx: number;
  cy: number;
  nodes: { x: number; y: number; group: number; angle: number }[];
  groups: {
    startAngle: number;
    endAngle: number;
    lx: number;
    ly: number;
    anchor: 'start' | 'middle' | 'end';
    box: Box;
  }[];
  /** 모든 요소를 담는 영역(viewBox용) */
  bounds: Box;
  /** 원 위 배치 순서(맨 위에서 시계 방향으로 놓인 질환 번호) */
  order: number[];
}

/** 글자 폭 근사: 한글 1em, 그 외 0.6em */
export function textWidth(text: string, fontSize: number): number {
  let w = 0;
  for (const ch of text) w += /[ㄱ-힝]/.test(ch) ? fontSize : fontSize * 0.6;
  return w;
}

function labelBox(lx: number, ly: number, anchor: 'start' | 'middle' | 'end', w: number, fs: number): Box {
  const x0 = anchor === 'start' ? lx : anchor === 'end' ? lx - w : lx - w / 2;
  return { x0, y0: ly - fs * 0.95, x1: x0 + w, y1: ly + fs * 0.3 };
}

const intersects = (a: Box, b: Box, pad: number) =>
  a.x0 - pad < b.x1 && b.x0 - pad < a.x1 && a.y0 - pad < b.y1 && b.y0 - pad < a.y1;

const needOf = (sizes: number[], o: LayoutOptions) => sizes.map((n) => Math.max(0, n - 1) * o.gap + 2 * o.nodeR + o.groupGap);

/**
 * 원 위 배치 순서 정하기: 충돌 가중치 W[i][j]가 큰 질환 쌍일수록 원 위에서 멀리(현의 길이가 길게) 놓는다.
 * 목표 = Σ W[i][j] · 2·sin(각도차/2) 를 크게. 자리 바꾸기(2-swap) 지역 탐색, 결정적.
 * 마지막에 0번(우선순위 1위) 질환이 맨 위에 오도록 회전한다.
 */
export function arrangeGroups(sizes: number[], W: number[][] | undefined, o: LayoutOptions = DEFAULT_LAYOUT): number[] {
  const M = sizes.length;
  const ident = Array.from({ length: M }, (_, i) => i);
  if (!W || M <= 3 || !W.some((row) => row.some((v) => v > 0))) return ident;
  const need = needOf(sizes, o);
  const total = need.reduce((a, b) => a + b, 0);
  const angles = (perm: number[]) => {
    const th = new Array<number>(M);
    let acc = 0;
    for (const d of perm) {
      th[d] = ((acc + need[d] / 2) / total) * 2 * Math.PI;
      acc += need[d];
    }
    return th;
  };
  const score = (perm: number[]) => {
    const th = angles(perm);
    let sc = 0;
    for (let i = 0; i < M; i++)
      for (let j = i + 1; j < M; j++) if (W[i][j] > 0) sc += W[i][j] * 2 * Math.sin(Math.abs(th[i] - th[j]) / 2);
    return sc;
  };
  let perm = ident.slice();
  let best = score(perm);
  for (let pass = 0; pass < 60; pass++) {
    let improved = false;
    for (let a = 0; a < M; a++)
      for (let b = a + 1; b < M; b++) {
        [perm[a], perm[b]] = [perm[b], perm[a]];
        const sc = score(perm);
        if (sc > best + 1e-9) {
          best = sc;
          improved = true;
        } else [perm[a], perm[b]] = [perm[b], perm[a]];
      }
    if (!improved) break;
  }
  const k = perm.indexOf(0);
  perm = perm.slice(k).concat(perm.slice(0, k));
  return perm;
}

function build(sizes: number[], labels: string[], R: number, o: LayoutOptions, perm: number[]): GraphLayout {
  const M = sizes.length;
  // 질환별로 필요한 원호 길이(후보 폭 + 묶음 간격), 남는 둘레는 묶음 사이에 고르게 나눈다
  const need = needOf(sizes, o);
  const total = need.reduce((a, b) => a + b, 0);
  const slack = Math.max(0, (2 * Math.PI * R - total) / Math.max(1, M));
  const cx = 0;
  const cy = 0;
  // 노드·묶음은 원래 번호(치료법 전역 번호, 질환 번호) 자리에 저장하고, 원 위 위치만 perm 순서를 따른다
  const startIdx: number[] = [];
  sizes.reduce((acc, n, d) => ((startIdx[d] = acc), acc + n), 0);
  const nodes: GraphLayout['nodes'] = new Array(sizes.reduce((a, b) => a + b, 0));
  const groups: GraphLayout['groups'] = new Array(M);
  let acc = 0;
  const firstCenter = (need[perm[0]] + slack) / 2;
  for (const d of perm) {
    const center = acc + (need[d] + slack) / 2;
    acc += need[d] + slack;
    const a = -Math.PI / 2 + (center - firstCenter) / R; // 첫 질환이 맨 위
    const n = sizes[d];
    for (let j = 0; j < n; j++) {
      const t = a + ((j - (n - 1) / 2) * o.gap) / R;
      nodes[startIdx[d] + j] = { x: cx + R * Math.cos(t), y: cy + R * Math.sin(t), group: d, angle: t };
    }
    const half = ((n - 1) / 2) * (o.gap / R);
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const anchor: 'start' | 'middle' | 'end' = Math.abs(cos) < 0.35 ? 'middle' : cos > 0 ? 'start' : 'end';
    // 위·아래쪽 이름은 원에서 조금 더 띄운다(가로로 길어서)
    const off = o.labelOffset + (anchor === 'middle' ? 4 : 0);
    const lx = cx + (R + off) * cos;
    const ly = cy + (R + off) * sin + (sin > 0.35 ? o.fontSize * 0.7 : sin < -0.35 ? 0 : o.fontSize * 0.35);
    const w = textWidth(labels[d], o.fontSize);
    groups[d] = { startAngle: a - half, endAngle: a + half, lx, ly, anchor, box: labelBox(lx, ly, anchor, w, o.fontSize) };
  }
  const bounds: Box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const grow = (b: Box) => {
    bounds.x0 = Math.min(bounds.x0, b.x0);
    bounds.y0 = Math.min(bounds.y0, b.y0);
    bounds.x1 = Math.max(bounds.x1, b.x1);
    bounds.y1 = Math.max(bounds.y1, b.y1);
  };
  for (const n of nodes) grow({ x0: n.x - o.nodeR - 12, y0: n.y - o.nodeR - 12, x1: n.x + o.nodeR + 12, y1: n.y + o.nodeR + 12 });
  for (const g of groups) grow(g.box);
  return { R, cx, cy, nodes, groups, bounds, order: perm };
}

/** 겹치는 곳이 있으면 그 개수(0이면 깔끔) */
export function countOverlaps(L: GraphLayout, o: LayoutOptions = DEFAULT_LAYOUT): number {
  let k = 0;
  const minDist = 2 * o.nodeR + 8;
  // 후보 원끼리(다른 질환)
  for (let i = 0; i < L.nodes.length; i++)
    for (let j = i + 1; j < L.nodes.length; j++) {
      const a = L.nodes[i];
      const b = L.nodes[j];
      const need = a.group === b.group ? 2 * o.nodeR + 2 : minDist;
      if (Math.hypot(a.x - b.x, a.y - b.y) < need) k++;
    }
  // 이름끼리
  for (let i = 0; i < L.groups.length; i++)
    for (let j = i + 1; j < L.groups.length; j++) if (intersects(L.groups[i].box, L.groups[j].box, 8)) k++;
  // 이름 ↔ 후보 원
  for (const g of L.groups)
    for (const n of L.nodes) {
      const nb: Box = { x0: n.x - o.nodeR, y0: n.y - o.nodeR, x1: n.x + o.nodeR, y1: n.y + o.nodeR };
      if (intersects(g.box, nb, 6)) k++;
    }
  return k;
}


/**
 * @param sizes 질환별 후보 수
 * @param labels 질환 이름
 * @param W 질환 쌍 충돌 가중치(주면 충돌이 큰 질환끼리 멀리 배치)
 */
export function computeLayout(
  sizes: number[],
  labels: string[],
  W?: number[][],
  o: LayoutOptions = DEFAULT_LAYOUT,
): GraphLayout {
  const M = sizes.length;
  const perm = arrangeGroups(sizes, W, o);
  const total = sizes.reduce((a, n) => a + Math.max(0, n - 1) * o.gap + 2 * o.nodeR + o.groupGap, 0);
  let R = Math.max(M <= 3 ? 150 : o.minR, total / (2 * Math.PI));
  let L = build(sizes, labels, R, o, perm);
  for (let iter = 0; iter < 60 && countOverlaps(L, o) > 0; iter++) {
    R *= 1.05;
    L = build(sizes, labels, R, o, perm);
  }
  return L;
}
