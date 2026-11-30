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

function build(sizes: number[], labels: string[], R: number, o: LayoutOptions): GraphLayout {
  const M = sizes.length;
  // 질환별로 필요한 원호 길이(후보 폭 + 묶음 간격), 남는 둘레는 묶음 사이에 고르게 나눈다
  const need = sizes.map((n) => Math.max(0, n - 1) * o.gap + 2 * o.nodeR + o.groupGap);
  const total = need.reduce((a, b) => a + b, 0);
  const slack = Math.max(0, (2 * Math.PI * R - total) / Math.max(1, M));
  const cx = 0;
  const cy = 0;
  const nodes: GraphLayout['nodes'] = [];
  const groups: GraphLayout['groups'] = [];
  let acc = 0;
  const firstCenter = (need[0] + slack) / 2;
  for (let d = 0; d < M; d++) {
    const center = acc + (need[d] + slack) / 2;
    acc += need[d] + slack;
    const a = -Math.PI / 2 + (center - firstCenter) / R; // 첫 질환이 맨 위
    const n = sizes[d];
    for (let j = 0; j < n; j++) {
      const t = a + ((j - (n - 1) / 2) * o.gap) / R;
      nodes.push({ x: cx + R * Math.cos(t), y: cy + R * Math.sin(t), group: d, angle: t });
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
    groups.push({ startAngle: a - half, endAngle: a + half, lx, ly, anchor, box: labelBox(lx, ly, anchor, w, o.fontSize) });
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
  return { R, cx, cy, nodes, groups, bounds };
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

/** 질환이 많을수록 묶음 사이·후보 사이 간격을 좁혀 그래프가 작아지지 않게 한다(겹침 검사는 그대로). */
export function optionsFor(M: number): LayoutOptions {
  if (M <= 12) return DEFAULT_LAYOUT;
  return { ...DEFAULT_LAYOUT, gap: M > 18 ? 39 : 41, groupGap: M > 18 ? 26 : 32, labelOffset: 42 };
}

/**
 * @param sizes 질환별 후보 수
 * @param labels 질환 이름
 */
export function computeLayout(sizes: number[], labels: string[], o: LayoutOptions = optionsFor(sizes.length)): GraphLayout {
  const M = sizes.length;
  const total = sizes.reduce((a, n) => a + Math.max(0, n - 1) * o.gap + 2 * o.nodeR + o.groupGap, 0);
  let R = Math.max(M <= 3 ? 150 : o.minR, total / (2 * Math.PI));
  let L = build(sizes, labels, R, o);
  for (let iter = 0; iter < 60 && countOverlaps(L, o) > 0; iter++) {
    R *= 1.05;
    L = build(sizes, labels, R, o);
  }
  return L;
}
