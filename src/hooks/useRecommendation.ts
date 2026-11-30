// 입력(질환·우선순위·처방 지정)이 바뀌면 Web Worker에서 추천 조합을 자동으로 다시 계산한다.
import { useEffect, useRef, useState } from 'react';
import { evaluateByDrugs } from '../solver/evaluate';
import { firstCandidateSelection, type MockInstance } from '../solver/instance';
import { WEB_DEFAULT_BLOCK } from '../solver/types';
import { CancelledError, SolverClient } from '../workers/client';
import type { WorkerMessage } from '../workers/protocol';

export interface Recommendation {
  mi: MockInstance;
  run: Extract<WorkerMessage, { type: 'done' }>;
  brute: Extract<WorkerMessage, { type: 'bruteDone' }>;
  /** 각 질환의 첫 후보를 그대로 쓴 기본 처방의 충돌 점수 */
  baseline: number;
  /** 약물 쌍 단위 독립 검산 값 */
  verified: number;
}

export type RecState =
  | { status: 'empty' }
  | { status: 'computing'; prev: Recommendation | null }
  | { status: 'done'; rec: Recommendation }
  | { status: 'error'; message: string };

const DEBOUNCE_MS = 180;

export function useRecommendation(mi: MockInstance, enabled: boolean): RecState {
  const clientRef = useRef<SolverClient | null>(null);
  const lastRef = useRef<Recommendation | null>(null);
  const [state, setState] = useState<RecState>({ status: enabled ? 'computing' : 'empty', prev: null } as RecState);

  useEffect(() => {
    clientRef.current = new SolverClient();
    return () => clientRef.current?.dispose();
  }, []);

  useEffect(() => {
    if (!enabled) {
      setState({ status: 'empty' });
      return;
    }
    let stale = false;
    setState({ status: 'computing', prev: lastRef.current });
    const timer = window.setTimeout(async () => {
      const client = clientRef.current;
      if (!client) return;
      if (client.busy) client.cancel();
      try {
        const run = await client.run(mi.inst, { seed: 0, ...WEB_DEFAULT_BLOCK, recordSnapshots: true });
        const brute = await client.bruteForce(mi.inst);
        if (stale) return;
        const rec: Recommendation = {
          mi,
          run,
          brute,
          baseline: evaluateByDrugs(firstCandidateSelection(mi.inst), mi.treatmentDrugs, mi.W),
          verified: evaluateByDrugs(run.selection, mi.treatmentDrugs, mi.W),
        };
        lastRef.current = rec;
        setState({ status: 'done', rec });
      } catch (e) {
        if (stale || e instanceof CancelledError) return;
        setState({ status: 'error', message: e instanceof Error ? e.message : String(e) });
      }
    }, DEBOUNCE_MS);
    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [mi, enabled]);

  return state;
}
