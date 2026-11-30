/// <reference lib="webworker" />
import { bruteForce } from '../solver/bruteForce';
import { runCurrent } from '../solver/current';
import { TIME_LIMIT_MS } from '../solver/types';
import type { WorkerMessage, WorkerRequest } from './protocol';

const ctx = self as unknown as DedicatedWorkerGlobalScope;
const post = (m: WorkerMessage, transfer: Transferable[] = []) => ctx.postMessage(m, transfer);

ctx.onmessage = (ev: MessageEvent<WorkerRequest>) => {
  const req = ev.data;
  try {
    if (req.type === 'run') {
      const opts = { timeLimitMs: TIME_LIMIT_MS, ...req.options };
      const res = runCurrent(req.instance, { ...opts, onProgress: (p) => post({ type: 'progress', ...p }) });
      post({
        type: 'done',
        selection: res.selection,
        objective: res.objective,
        elapsedMs: res.elapsedMs,
        stats: res.stats,
        trace: res.trace,
        snapshots: res.snapshots,
      });
    } else if (req.type === 'bruteForce') {
      const t0 = performance.now();
      const r = bruteForce(req.instance);
      post({
        type: 'bruteDone',
        best: r ? r.best : null,
        bestSelection: r?.bestSelection,
        optimalCount: r?.optimalCount,
        elapsedMs: performance.now() - t0,
      });
    }
  } catch (e) {
    post({ type: 'error', message: e instanceof Error ? e.message : String(e) });
  }
};
