// Python algo.py의 Solver(+ algo2.py의 set_all)를 옮긴 핵심 상태 클래스.
import type { BlockOptions, Instance } from './types';

const EPS = 1e-9;

export class BlockSolver {
  readonly inst: Instance;
  readonly X: number;
  readonly cap: number;
  /** 질병 d에서 고른 치료법의 전역 인덱스(-1 = 미선택) */
  readonly sel: Int32Array;
  /** Lall[t] = 현재 선택된 모든 치료법과 치료법 t 사이 충돌의 합 */
  readonly Lall: Float64Array;
  /** 블록 내부 위치 조회용 임시 배열(-1로 유지) */
  private readonly pos: Int32Array;
  /** 블록 최적화 호출 수(통계용) */
  blockEvals = 0;

  constructor(inst: Instance, opts: BlockOptions) {
    this.inst = inst;
    this.X = opts.X;
    this.cap = opts.cap;
    this.sel = new Int32Array(inst.M).fill(-1);
    this.Lall = new Float64Array(inst.T);
    this.pos = new Int32Array(inst.T).fill(-1);
  }

  /** Python objective(): 0.5 * Σ_{선택된 s} Lall[s] */
  objective(): number {
    let s = 0;
    const { sel, Lall } = this;
    for (let d = 0; d < sel.length; d++) if (sel[d] >= 0) s += Lall[sel[d]];
    return 0.5 * s;
  }

  /** Python _set(d, newt): 선택을 바꾸고 Lall을 증분 갱신한다. */
  setSelection(d: number, newt: number): void {
    const old = this.sel[d];
    if (old === newt) return;
    const { cIndptr, cIndices, cData } = this.inst;
    const L = this.Lall;
    if (old >= 0) {
      for (let e = cIndptr[old]; e < cIndptr[old + 1]; e++) L[cIndices[e]] -= cData[e];
    }
    for (let e = cIndptr[newt]; e < cIndptr[newt + 1]; e++) L[cIndices[e]] += cData[e];
    this.sel[d] = newt;
  }

  /** Python set_all(sel): 상태를 비우고 모든 질병의 선택을 다시 반영한다. */
  setAll(selection: ArrayLike<number>): void {
    this.sel.fill(-1);
    this.Lall.fill(0);
    for (let d = 0; d < selection.length; d++) this.setSelection(d, selection[d]);
  }

  candidates(d: number): number {
    return this.inst.start[d + 1] - this.inst.start[d];
  }

  /** Python _make_blocks(order, offset) */
  makeBlocks(order: ArrayLike<number>, offset = 0): number[][] {
    const blocks: number[][] = [];
    let cur: number[] = [];
    let prod = 1;
    let limit = offset > 0 ? offset : this.X;
    for (let i = 0; i < order.length; i++) {
      const d = order[i];
      const n = this.candidates(d);
      if (cur.length > 0 && (cur.length >= limit || prod * n > this.cap)) {
        blocks.push(cur);
        cur = [];
        prod = 1;
        limit = this.X;
      }
      cur.push(d);
      prod *= n;
    }
    if (cur.length > 0) blocks.push(cur);
    return blocks;
  }

  /**
   * Python optimize_block(ds, strict).
   * 블록 안 모든 조합을 깊이우선으로 빠짐없이 열거해(가지치기 없음)
   * "블록 밖 선택과의 충돌(L) + 블록 안 쌍 충돌"이 최소인 조합을 고른다.
   * 동률이면 사전식으로 첫 조합(numpy argmin과 같은 규칙).
   * @returns 개선량(gain). strict가 아니면 0.
   */
  optimizeBlock(ds: number[], strict: boolean): number {
    this.blockEvals++;
    const { start, cIndptr, cIndices, cData } = this.inst;
    const X = ds.length;
    const sizes = new Int32Array(X);
    const off = new Int32Array(X + 1);
    for (let k = 0; k < X; k++) {
      sizes[k] = start[ds[k] + 1] - start[ds[k]];
      off[k + 1] = off[k] + sizes[k];
    }
    const S = off[X];
    const pos = this.pos;
    // 블록 치료법의 블록 내 위치 표시
    for (let k = 0; k < X; k++) {
      const s0 = start[ds[k]];
      for (let j = 0; j < sizes[k]; j++) pos[s0 + j] = off[k] + j;
    }
    // 블록 내부 충돌을 작은 밀집 행렬로 복사
    const sub = new Float64Array(S * S);
    for (let k = 0; k < X; k++) {
      const s0 = start[ds[k]];
      for (let j = 0; j < sizes[k]; j++) {
        const t = s0 + j;
        const p = off[k] + j;
        for (let e = cIndptr[t]; e < cIndptr[t + 1]; e++) {
          const q = pos[cIndices[e]];
          if (q >= 0) sub[p * S + q] = cData[e];
        }
      }
    }
    // 선형항 L = Lall - (블록 안 현재 선택의 기여분)
    const L = new Float64Array(S);
    const curpos = new Int32Array(X);
    let allSelected = true;
    for (let k = 0; k < X; k++) {
      const s0 = start[ds[k]];
      for (let j = 0; j < sizes[k]; j++) L[off[k] + j] = this.Lall[s0 + j];
    }
    for (let k = 0; k < X; k++) {
      const d = ds[k];
      if (this.sel[d] >= 0) {
        const pk = off[k] + (this.sel[d] - start[d]);
        for (let p = 0; p < S; p++) L[p] -= sub[p * S + pk];
        curpos[k] = this.sel[d] - start[d];
      } else {
        curpos[k] = -1;
        allSelected = false;
      }
    }
    // 위치 표시 원상복구
    for (let k = 0; k < X; k++) {
      const s0 = start[ds[k]];
      for (let j = 0; j < sizes[k]; j++) pos[s0 + j] = -1;
    }

    // 반복형 깊이우선 열거: pick[k]는 질병 k의 후보 번호, partial[k]는 0..k-1까지의 누적 비용
    const pick = new Int32Array(X).fill(-1);
    const partial = new Float64Array(X + 1);
    const best = new Int32Array(X);
    let bestCost = Infinity;
    let k = 0;
    while (k >= 0) {
      pick[k]++;
      if (pick[k] >= sizes[k]) {
        pick[k] = -1;
        k--;
        continue;
      }
      const p = off[k] + pick[k];
      let c = partial[k] + L[p];
      for (let l = 0; l < k; l++) c += sub[(off[l] + pick[l]) * S + p];
      if (k === X - 1) {
        if (c < bestCost) {
          bestCost = c;
          best.set(pick);
        }
      } else {
        partial[k + 1] = c;
        k++;
      }
    }

    let gain = 0;
    if (strict && allSelected) {
      let curCost = 0;
      for (let a = 0; a < X; a++) {
        const pa = off[a] + curpos[a];
        curCost += L[pa];
        for (let b = 0; b < a; b++) curCost += sub[(off[b] + curpos[b]) * S + pa];
      }
      if (bestCost >= curCost - EPS) return 0;
      gain = curCost - bestCost;
    }
    for (let a = 0; a < X; a++) this.setSelection(ds[a], start[ds[a]] + best[a]);
    return gain;
  }
}

export { EPS };
