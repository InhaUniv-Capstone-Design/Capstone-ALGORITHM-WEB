// 목 데이터 → Instance 변환, 합성 사례 생성(gen.py 단순화)
import { mockHospital, type MockHospital } from '../data/mockHospital';
import type { DrugWeights } from './evaluate';
import { Rng } from './rng';
import type { Instance } from './types';

export interface BuiltInstance {
  inst: Instance;
  /** 치료법(전역 인덱스)별 약물 번호 목록 */
  treatmentDrugs: number[][];
  W: DrugWeights;
}

/**
 * 질병별 치료법(약물 번호 목록)과 약물 가중치로부터 치료법 간 충돌 CSR을 만든다.
 * C[s][t] = Σ_{a∈s} Σ_{b∈t} w(a,b), 같은 질병 내부는 0(저장 안 함).
 */
export function buildInstance(diseases: number[][][], W: DrugWeights): BuiltInstance {
  const M = diseases.length;
  const start = new Int32Array(M + 1);
  const treatmentDrugs: number[][] = [];
  const dis: number[] = [];
  for (let d = 0; d < M; d++) {
    start[d + 1] = start[d] + diseases[d].length;
    for (const t of diseases[d]) {
      treatmentDrugs.push(t);
      dis.push(d);
    }
  }
  const T = start[M];
  // 약물 → 치료법 역색인
  const byDrug = new Map<number, number[]>();
  treatmentDrugs.forEach((ds, t) => {
    for (const a of ds) {
      const arr = byDrug.get(a);
      if (arr) arr.push(t);
      else byDrug.set(a, [t]);
    }
  });
  // 쓰이는 약물 사이의 충돌만 인접 리스트로
  const adj = new Map<number, { b: number; w: number }[]>();
  for (const [key, w] of W.map) {
    const a = Math.floor(key / W.P);
    const b = key % W.P;
    if (!byDrug.has(a) || !byDrug.has(b)) continue;
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a)!.push({ b, w });
    adj.get(b)!.push({ b: a, w });
  }
  const indptr = new Int32Array(T + 1);
  const idx: number[] = [];
  const val: number[] = [];
  for (let s = 0; s < T; s++) {
    const row = new Map<number, number>();
    for (const a of treatmentDrugs[s]) {
      for (const { b, w } of adj.get(a) ?? []) {
        for (const t of byDrug.get(b)!) {
          if (dis[t] === dis[s]) continue;
          row.set(t, (row.get(t) ?? 0) + w);
        }
      }
    }
    const keys = [...row.keys()].sort((x, y) => x - y);
    for (const t of keys) {
      idx.push(t);
      val.push(row.get(t)!);
    }
    indptr[s + 1] = idx.length;
  }
  return {
    inst: { M, T, start, cIndptr: indptr, cIndices: Int32Array.from(idx), cData: Int32Array.from(val) },
    treatmentDrugs,
    W,
  };
}

// ───────────────────────── 목 데이터(체험하기) ─────────────────────────

export const MOCK_DRUG_IDS = Object.keys(mockHospital.drugs).sort();

export function mockWeights(data: MockHospital = mockHospital): DrugWeights {
  const ids = Object.keys(data.drugs).sort();
  const P = ids.length;
  const map = new Map<number, number>();
  for (const c of data.conflicts) {
    const a = ids.indexOf(c.a);
    const b = ids.indexOf(c.b);
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    map.set(lo * P + hi, c.weight);
  }
  return { P, map };
}

export interface MockInstance extends BuiltInstance {
  /** 위치 → 원래 질병 번호(mockHospital.diseases의 인덱스) */
  diseaseIdx: number[];
  /** 전역 치료법 인덱스 → (원래 질병 번호, 원래 치료법 번호) */
  treatmentRef: { disease: number; treatment: number }[];
}

/**
 * @param order 선택한 질병의 원래 번호를 우선순위 순서대로
 * @param pins 원래 질병 번호 → 고정한 치료법 번호
 */
export function buildMockInstance(
  order: number[],
  pins: Record<number, number | undefined> = {},
  data: MockHospital = mockHospital,
): MockInstance {
  const ids = Object.keys(data.drugs).sort();
  const treatmentRef: MockInstance['treatmentRef'] = [];
  const diseases = order.map((di) => {
    const ts = data.diseases[di].treatments;
    const pin = pins[di];
    const chosen = pin !== undefined ? [pin] : ts.map((_, i) => i);
    return chosen.map((ti) => {
      treatmentRef.push({ disease: di, treatment: ti });
      return ts[ti].drugs.map((x) => ids.indexOf(x));
    });
  });
  const built = buildInstance(diseases, mockWeights(data));
  return { ...built, diseaseIdx: order.slice(), treatmentRef };
}

/** 각 질병의 첫 후보를 그대로 고른 선택 */
export function firstCandidateSelection(inst: Instance): number[] {
  return Array.from({ length: inst.M }, (_, d) => inst.start[d]);
}

// ───────────────────────── 합성 사례(규모 시뮬레이터) ─────────────────────────

export type Density = 'low' | 'mid' | 'high';
export const DENSITY_DEGREE: Record<Density, number> = { low: 30, mid: 100, high: 300 };

export interface SyntheticParams {
  M: number;
  nRange: [number, number];
  density: Density;
  seed: number;
}

export interface SyntheticInstance extends BuiltInstance {
  P: number;
  deg: number;
  edges: number;
}

function sampleCum(cum: Float64Array, rng: Rng): number {
  const u = rng.nextFloat() * cum[cum.length - 1];
  let lo = 0;
  let hi = cum.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] > u) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/**
 * gen.py 단순화: 허브형 약물 충돌 그래프(P = max(300, 20M), 평균 차수 deg ≤ P/4)
 * + 질병별 후보(nRange 균등) + 치료법(약 1개 70% / 2개 30%, 허브 가중치 비례, pop=1).
 */
export function makeSyntheticInstance(params: SyntheticParams): SyntheticInstance {
  const { M, nRange, density, seed } = params;
  const rng = new Rng(seed);
  const P = Math.max(300, 20 * M);
  const deg = Math.min(DENSITY_DEGREE[density], Math.floor(P / 4));
  // 허브 가중치 w_i = 1 + Pareto(1.8) = U^(-1/1.8)
  const cum = new Float64Array(P);
  let acc = 0;
  for (let i = 0; i < P; i++) {
    const u = 1 - rng.nextFloat(); // (0,1]
    acc += Math.pow(u, -1 / 1.8);
    cum[i] = acc;
  }
  const E = Math.floor((P * deg) / 2);
  const map = new Map<number, number>();
  for (let e = 0; e < E; e++) {
    const u = sampleCum(cum, rng);
    const v = sampleCum(cum, rng);
    if (u === v) continue;
    const lo = Math.min(u, v);
    const hi = Math.max(u, v);
    const key = lo * P + hi;
    if (map.has(key)) continue; // 중복 쌍 제거
    const r = rng.nextFloat();
    map.set(key, r < 0.5 ? 1 : r < 0.8 ? 2 : 3);
  }
  const [nLo, nHi] = nRange;
  const diseases: number[][][] = [];
  for (let d = 0; d < M; d++) {
    const n = nLo + rng.nextInt(nHi - nLo + 1);
    const ts: number[][] = [];
    for (let j = 0; j < n; j++) {
      const k = rng.nextFloat() < 0.7 ? 1 : 2;
      const a = sampleCum(cum, rng);
      if (k === 1) ts.push([a]);
      else {
        let b = sampleCum(cum, rng);
        let guard = 0;
        while (b === a && guard++ < 100) b = sampleCum(cum, rng);
        ts.push(b === a ? [a] : [a, b]);
      }
    }
    diseases.push(ts);
  }
  const built = buildInstance(diseases, { P, map });
  return { ...built, P, deg, edges: map.size };
}

/** 조합 수의 상용로그 */
export function log10Combinations(inst: Instance): number {
  let s = 0;
  for (let d = 0; d < inst.M; d++) s += Math.log10(inst.start[d + 1] - inst.start[d]);
  return s;
}
