import type { SerializedInstance, Snapshot, SolveOptions, SolveStats } from '../solver/types';

export type WorkerSolveOptions = Omit<SolveOptions, 'onProgress'>;

// main -> worker
export type WorkerRequest =
  | { type: 'run'; instance: SerializedInstance; options: WorkerSolveOptions }
  | { type: 'bruteForce'; instance: SerializedInstance };

// worker -> main
export type WorkerMessage =
  | { type: 'progress'; elapsedMs: number; best: number; restart: number; restartsTotal: number }
  | {
      type: 'done';
      selection: number[];
      objective: number;
      elapsedMs: number;
      stats: SolveStats;
      trace: { elapsedMs: number; best: number }[];
      snapshots?: Snapshot[];
    }
  | { type: 'bruteDone'; best: number | null; bestSelection?: number[]; optimalCount?: number; elapsedMs: number }
  | { type: 'error'; message: string };

export function transferList(inst: SerializedInstance): ArrayBuffer[] {
  return [inst.start.buffer, inst.cIndptr.buffer, inst.cIndices.buffer, inst.cData.buffer] as ArrayBuffer[];
}

/** 원본을 유지하고 복사본을 넘기기 위한 복제 */
export function cloneInstance(inst: SerializedInstance): SerializedInstance {
  return {
    M: inst.M,
    T: inst.T,
    start: inst.start.slice(),
    cIndptr: inst.cIndptr.slice(),
    cIndices: inst.cIndices.slice(),
    cData: inst.cData.slice(),
  };
}
