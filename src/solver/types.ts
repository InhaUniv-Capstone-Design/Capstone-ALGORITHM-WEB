/** 치료법×치료법 충돌 행렬(CSR). 같은 질병 내부는 0이며 저장하지 않는다. */
export interface Instance {
  M: number; // 질병 수
  T: number; // 전체 치료법 수 = start[M]
  start: Int32Array; // 길이 M+1, 질병 d의 치료법 = start[d] .. start[d+1]-1
  cIndptr: Int32Array; // 길이 T+1
  cIndices: Int32Array;
  cData: Int32Array;
}

/** Worker로 보내는 직렬화 형태(구조는 Instance와 같다. 배열은 Transferable). */
export type SerializedInstance = Instance;

export interface BlockOptions {
  X: number; // 블록당 최대 질병 수
  cap: number; // 블록 안 조합 수 상한
}

export interface ProgressInfo {
  elapsedMs: number;
  best: number;
  restart: number; // 0 = 흔들기 전(첫 정제 직후)
  restartsTotal: number;
}

export interface SolveOptions extends Partial<BlockOptions> {
  seed?: number;
  /** 재시작(흔들기) 횟수 K, 흔들기 비율 f */
  K?: number;
  frac?: number;
  /** 시간 상한(ms). 라운드/재시작 경계에서 확인한다. */
  timeLimitMs?: number;
  /** true면 해가 좋아질 때마다 선택 스냅샷을 기록한다(그래프 과정 재생용, 작은 사례 전용). */
  recordSnapshots?: boolean;
  onProgress?: (p: ProgressInfo) => void;
}

export interface SolveStats {
  rounds: number; // 반복 개선 라운드 총합
  blocks: number; // 첫 패스의 블록 수
  accepted: number; // 흔들기 재시작 중 채택된 횟수
  restarts: number; // 실제 수행한 재시작 횟수
  firstPassObjective: number; // 첫 패스 직후 값
  refinedObjective: number; // 첫 정제(흔들기 전) 직후 값
  timedOut: boolean;
}

export type SnapshotStage = 'firstPass' | 'refine' | 'restart';

export interface Snapshot {
  stage: SnapshotStage;
  restart: number; // stage === 'restart'일 때 몇 번째 흔들기(1부터)
  selection: number[];
  objective: number;
  /**
   * stage === 'firstPass'일 때만: 첫 패스에서 실제로 푼 묶음(질병 위치 목록, 우선순위 순).
   * 그래프 과정 재생에서 "어떤 질환끼리 묶었는지" 보여 주는 표시용이며 계산에는 쓰지 않는다.
   */
  blocks?: number[][];
}

export interface SolveResult {
  selection: number[]; // 질병별 선택 치료법의 전역 인덱스
  objective: number;
  elapsedMs: number;
  stats: SolveStats;
  trace: { elapsedMs: number; best: number }[];
  snapshots?: Snapshot[];
}

export const WEB_DEFAULT_BLOCK: BlockOptions = { X: 4, cap: 200_000 };
export const PAPER_BLOCK: BlockOptions = { X: 5, cap: 2_000_000 };
export const BRUTE_FORCE_LIMIT = 5_000_000;
export const TIME_LIMIT_MS = 60_000;

/** M≤12면 K=40, f=0.25 / 그 외 K=10, f=0.1 */
export function defaultIls(M: number): { K: number; frac: number } {
  return M <= 12 ? { K: 40, frac: 0.25 } : { K: 10, frac: 0.1 };
}
