// 전수 탐색 — bf.cpp의 DFS를 옮김(가지치기 없음). 조합 수가 상한을 넘으면 null.
import { BRUTE_FORCE_LIMIT, type Instance } from './types';

export function combinationCount(inst: Instance): number {
  let p = 1;
  for (let d = 0; d < inst.M; d++) p *= inst.start[d + 1] - inst.start[d];
  return p;
}

export interface BruteForceResult {
  best: number;
  bestSelection: number[];
  /** 최적값을 내는 조합의 수 */
  optimalCount: number;
  leaves: number;
}

export function bruteForce(
  inst: Instance,
  opts: { limit?: number; maximize?: boolean } = {},
): BruteForceResult | null {
  const limit = opts.limit ?? BRUTE_FORCE_LIMIT;
  if (combinationCount(inst) > limit) return null;
  const { M, T, start: st, cIndptr: ip, cIndices: ix, cData: dt } = inst;
  if (M === 0) return { best: 0, bestSelection: [], optimalCount: 1, leaves: 1 };
  const sign = opts.maximize ? -1 : 1;
  const ch = new Uint8Array(T);
  const pick = new Int32Array(M);
  const part = new Float64Array(M + 1);
  const flagged = new Uint8Array(M);
  let best = Infinity;
  let bestSel: number[] = [];
  let optimalCount = 0;
  let leaves = 0;
  let d = 0;
  pick[0] = st[0] - 1;
  while (d >= 0) {
    if (flagged[d]) {
      ch[pick[d]] = 0;
      flagged[d] = 0;
    }
    pick[d]++;
    if (pick[d] >= st[d + 1]) {
      d--;
      continue;
    }
    const t = pick[d];
    let c = part[d];
    for (let e = ip[t]; e < ip[t + 1]; e++) if (ch[ix[e]]) c += dt[e];
    ch[t] = 1;
    flagged[d] = 1;
    if (d === M - 1) {
      leaves++;
      const v = sign * c;
      if (v < best) {
        best = v;
        bestSel = Array.from(pick);
        optimalCount = 1;
      } else if (v === best) optimalCount++;
    } else {
      part[d + 1] = c;
      d++;
      pick[d] = st[d] - 1;
    }
  }
  return { best: sign * best, bestSelection: bestSel, optimalCount, leaves };
}
