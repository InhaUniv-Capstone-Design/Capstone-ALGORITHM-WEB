// 독립 검산 — 치료법 충돌 행렬을 쓰지 않고 약물 쌍 단위로 다시 계산한다(Python indep_objective 역할).

/** 약물 가중치 조회: 키 = min*P + max */
export interface DrugWeights {
  P: number;
  map: Map<number, number>;
}

export function drugWeight(W: DrugWeights, a: number, b: number): number {
  if (a === b) return 0;
  const lo = a < b ? a : b;
  const hi = a < b ? b : a;
  return W.map.get(lo * W.P + hi) ?? 0;
}

/**
 * @param selection 질병별 선택 치료법의 전역 인덱스
 * @param treatmentDrugs 치료법별 약물 번호 목록
 * @param W 약물 쌍 가중치
 * @returns 질병 쌍 전체의 충돌 합 Σ_{i<j} Σ_{a∈t_i} Σ_{b∈t_j} w(a,b)
 */
export function evaluateByDrugs(selection: ArrayLike<number>, treatmentDrugs: number[][], W: DrugWeights): number {
  let total = 0;
  for (let i = 0; i < selection.length; i++) {
    const di = treatmentDrugs[selection[i]];
    for (let j = i + 1; j < selection.length; j++) {
      const dj = treatmentDrugs[selection[j]];
      for (const a of di) for (const b of dj) total += drugWeight(W, a, b);
    }
  }
  return total;
}
