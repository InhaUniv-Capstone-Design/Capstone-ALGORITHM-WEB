// 처방 조합 최적화 알고리즘 — Python algo3.py Solver4.run4 / _refine 포팅
import { BlockSolver, EPS } from './blocks';
import { Rng } from './rng';
import { WEB_DEFAULT_BLOCK, defaultIls, type Instance, type Snapshot, type SolveOptions, type SolveResult } from './types';

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Python Solver4._refine: 경계 이동(홀수 라운드) + 무작위 재분할(짝수 라운드), 3번 연속 무개선이면 멈춤 */
export function refine(
  S: BlockSolver,
  rng: Rng,
  deadline: number,
  Rmax = 60,
  patience = 3,
): { objective: number; rounds: number; timedOut: boolean } {
  const M = S.inst.M;
  const order = Array.from({ length: M }, (_, i) => i);
  let stall = 0;
  let rounds = 0;
  let timedOut = false;
  for (let r = 1; r <= Rmax; r++) {
    if (now() > deadline) {
      timedOut = true;
      break;
    }
    const before = S.objective();
    // Python: offset = max(1, r % X + 1)
    const blocks = r % 2 ? S.makeBlocks(order, Math.max(1, (r % S.X) + 1)) : S.makeBlocks(rng.permutation(M));
    for (const ds of blocks) S.optimizeBlock(ds, true);
    rounds = r;
    stall = before - S.objective() < EPS ? stall + 1 : 0;
    if (stall >= patience) break;
  }
  return { objective: S.objective(), rounds, timedOut };
}

export function runCurrent(inst: Instance, opts: SolveOptions = {}): SolveResult {
  const X = opts.X ?? WEB_DEFAULT_BLOCK.X;
  const cap = opts.cap ?? WEB_DEFAULT_BLOCK.cap;
  const ils = defaultIls(inst.M);
  const K = opts.K ?? ils.K;
  const frac = opts.frac ?? ils.frac;
  const rng = new Rng(opts.seed ?? 0);
  const S = new BlockSolver(inst, { X, cap });
  const t0 = now();
  const deadline = t0 + (opts.timeLimitMs ?? Infinity);
  const { start, M } = inst;

  // 첫 패스(엄격하지 않게): 아무것도 고르지 않은 상태에서 블록을 순서대로 푼다.
  const firstBlocks = S.makeBlocks(Array.from({ length: M }, (_, i) => i));
  for (const ds of firstBlocks) S.optimizeBlock(ds, false);
  const firstPassObjective = S.objective();
  const snapshots: Snapshot[] | undefined = opts.recordSnapshots ? [] : undefined;
  const snap = (stage: Snapshot['stage'], restart: number, objective: number, blocks?: number[][]) =>
    snapshots?.push({ stage, restart, selection: Array.from(S.sel), objective, ...(blocks ? { blocks } : {}) });
  // 첫 패스 스냅샷에는 실제로 푼 묶음도 함께 남긴다(복사본, 표시용)
  snap('firstPass', 0, firstPassObjective, firstBlocks.map((b) => b.slice()));

  const r0 = refine(S, rng, deadline);
  if (r0.objective < firstPassObjective - EPS) snap('refine', 0, r0.objective);
  let best = r0.objective;
  let bsel = Int32Array.from(S.sel);
  let rounds = r0.rounds;
  let timedOut = r0.timedOut;
  const refinedObjective = best;
  const trace = [{ elapsedMs: now() - t0, best }];
  opts.onProgress?.({ elapsedMs: trace[0].elapsedMs, best, restart: 0, restartsTotal: K });

  let accepted = 0;
  let restarts = 0;
  const n = Math.max(2, Math.floor(frac * M));
  for (let k = 0; k < K && !timedOut; k++) {
    if (now() > deadline) {
      timedOut = true;
      break;
    }
    // 흔들기: 최선 해에서 질병 n개의 후보를 무작위로 바꾼다
    const s = Int32Array.from(bsel);
    for (const d of rng.choice(M, n)) s[d] = start[d] + rng.nextInt(start[d + 1] - start[d]);
    S.setAll(s);
    const r = refine(S, rng, deadline);
    rounds += r.rounds;
    if (r.timedOut) timedOut = true;
    restarts++;
    if (r.objective < best - EPS) {
      best = r.objective;
      bsel = Int32Array.from(S.sel);
      accepted++;
      snap('restart', k + 1, best);
    }
    const el = now() - t0;
    trace.push({ elapsedMs: el, best });
    opts.onProgress?.({ elapsedMs: el, best, restart: k + 1, restartsTotal: K });
  }
  S.setAll(bsel);
  return {
    selection: Array.from(S.sel),
    objective: S.objective(),
    elapsedMs: now() - t0,
    trace,
    stats: {
      rounds,
      blocks: firstBlocks.length,
      accepted,
      restarts,
      firstPassObjective,
      refinedObjective,
      timedOut,
    },
    snapshots,
  };
}

/** 주어진 선택의 충돌 합(질병 쌍 전체) */
export function objectiveOf(inst: Instance, selection: ArrayLike<number>): number {
  const S = new BlockSolver(inst, WEB_DEFAULT_BLOCK);
  S.setAll(selection);
  return S.objective();
}
