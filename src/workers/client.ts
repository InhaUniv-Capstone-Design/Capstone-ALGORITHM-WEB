// Worker를 한 작업씩 감싸는 얇은 클라이언트. 취소 = terminate() 후 다음 작업에서 새로 만든다.
import type { SerializedInstance } from '../solver/types';
import { cloneInstance, transferList, type WorkerMessage, type WorkerRequest, type WorkerSolveOptions } from './protocol';

type Done<T extends WorkerMessage['type']> = Extract<WorkerMessage, { type: T }>;
type Progress = Done<'progress'>;

export class CancelledError extends Error {
  constructor() {
    super('취소되었습니다');
  }
}

export class SolverClient {
  private worker: Worker | null = null;
  private reject: ((e: Error) => void) | null = null;

  private ensure(): Worker {
    if (!this.worker) {
      this.worker = new Worker(new URL('./solver.worker.ts', import.meta.url), { type: 'module' });
    }
    return this.worker;
  }

  private call<T extends WorkerMessage['type']>(
    req: WorkerRequest,
    transfer: Transferable[],
    doneType: T,
    onProgress?: (p: Progress) => void,
  ): Promise<Done<T>> {
    const w = this.ensure();
    return new Promise((resolve, reject) => {
      this.reject = reject;
      w.onmessage = (ev: MessageEvent<WorkerMessage>) => {
        const m = ev.data;
        if (m.type === 'progress') onProgress?.(m);
        else if (m.type === 'error') {
          this.reject = null;
          reject(new Error(m.message));
        } else if (m.type === doneType) {
          this.reject = null;
          resolve(m as Done<T>);
        }
      };
      w.onerror = (ev) => {
        this.reject = null;
        reject(new Error(ev.message || '계산 중 오류가 발생했습니다'));
      };
      w.postMessage(req, transfer);
    });
  }

  run(inst: SerializedInstance, options: WorkerSolveOptions, onProgress?: (p: Progress) => void) {
    const copy = cloneInstance(inst);
    return this.call({ type: 'run', instance: copy, options }, transferList(copy), 'done', onProgress);
  }

  bruteForce(inst: SerializedInstance) {
    const copy = cloneInstance(inst);
    return this.call({ type: 'bruteForce', instance: copy }, transferList(copy), 'bruteDone');
  }

  /** 계산이 진행 중인지 */
  get busy(): boolean {
    return this.reject !== null;
  }

  /** 진행 중인 작업을 즉시 중단한다. */
  cancel() {
    this.worker?.terminate();
    this.worker = null;
    const r = this.reject;
    this.reject = null;
    r?.(new CancelledError());
  }

  dispose() {
    this.cancel();
  }
}
