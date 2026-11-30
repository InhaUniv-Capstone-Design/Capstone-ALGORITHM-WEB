import { describe, expect, it } from 'vitest';
import { arrangeGroups, computeLayout, countOverlaps } from '../src/components/graphLayout';
import { mockHospital } from '../src/data/mockHospital';
import { buildMockInstance, firstCandidateSelection } from '../src/solver/instance';
import { Rng } from '../src/solver/rng';

const D = mockHospital.diseases;
const countOverlapsFor = (L: ReturnType<typeof computeLayout>) => countOverlaps(L);

/** 기본 처방(각 질환 첫 치료법) 기준 질환 쌍 충돌 가중치 */
function baselineWeights(order: number[]): number[][] {
  const { inst } = buildMockInstance(order);
  const base = firstCandidateSelection(inst);
  const pair = (a: number, b: number) => {
    for (let e = inst.cIndptr[a]; e < inst.cIndptr[a + 1]; e++) if (inst.cIndices[e] === b) return inst.cData[e];
    return 0;
  };
  return order.map((_, i) => order.map((_, j) => (i === j ? 0 : pair(base[i], base[j]))));
}
const layoutFor = (order: number[]) =>
  computeLayout(
    order.map((i) => D[i].treatments.length),
    order.map((i) => D[i].name),
    baselineWeights(order),
  );

describe('충돌 그래프 자동 간격', () => {
  it('질환 전체(25개): 겹침 없음, 후보 많은 질환일수록 원호가 넓다', () => {
    const all = D.map((_, i) => i);
    const L = layoutFor(all);
    expect(countOverlapsFor(L)).toBe(0);
    const span = (d: number) => L.groups[d].endAngle - L.groups[d].startAngle;
    expect(span(0)).toBeGreaterThan(span(4)); // 고혈압(4개) > 우울증(2개)
    console.log(`${D.length}개: 반지름 ${L.R.toFixed(0)}`);
  });
  it('기본 7개·무작위 부분집합·무작위 순서 200가지 모두 겹침 없음', () => {
    expect(countOverlapsFor(layoutFor([0, 1, 2, 3, 4, 5, 6]))).toBe(0);
    const rng = new Rng(7);
    for (let k = 0; k < 200; k++) {
      const n = 2 + rng.nextInt(D.length - 1);
      const order = rng.permutation(D.length).slice(0, n);
      expect(countOverlapsFor(layoutFor(order)), order.join(',')).toBe(0);
    }
  });
  it('후보가 많은 질환끼리 붙어 있어도 겹침 없음', () => {
    // 후보 4·4·3·3·3·3 질환을 연달아
    expect(countOverlapsFor(layoutFor([0, 1, 2, 3, 8, 10, 14, 4, 5, 6, 7, 9, 11, 12, 13]))).toBe(0);
  });
});

describe('충돌이 있는 질환끼리 멀리 배치', () => {
  /** 원 위 두 질환 사이 각도 거리(0~π) */
  const sep = (L: ReturnType<typeof computeLayout>, i: number, j: number) => {
    const ai = (L.groups[i].startAngle + L.groups[i].endAngle) / 2;
    const aj = (L.groups[j].startAngle + L.groups[j].endAngle) / 2;
    const d = Math.abs(ai - aj) % (2 * Math.PI);
    return Math.min(d, 2 * Math.PI - d);
  };
  const weighted = (L: ReturnType<typeof computeLayout>, W: number[][]) => {
    let s = 0;
    for (let i = 0; i < W.length; i++) for (let j = i + 1; j < W.length; j++) s += W[i][j] * 2 * Math.sin(sep(L, i, j) / 2);
    return s;
  };

  it('기본 7개: 충돌 쌍의 평균 거리가 우선순위 순 배치보다 길고, 1위가 맨 위', () => {
    const order = [0, 1, 2, 3, 4, 5, 6];
    const W = baselineWeights(order);
    const sizes = order.map((i) => D[i].treatments.length);
    const names = order.map((i) => D[i].name);
    const plain = computeLayout(sizes, names); // 우선순위 순(가중치 없음)
    const smart = computeLayout(sizes, names, W);
    expect(weighted(smart, W)).toBeGreaterThan(weighted(plain, W));
    expect(smart.order[0]).toBe(0);
    const pairs: string[] = [];
    for (let i = 0; i < 7; i++)
      for (let j = i + 1; j < 7; j++)
        if (W[i][j] > 0) {
          pairs.push(`${D[i].name}-${D[j].name}(${W[i][j]}): ${((sep(plain, i, j) * 180) / Math.PI).toFixed(0)}° → ${((sep(smart, i, j) * 180) / Math.PI).toFixed(0)}°`);
          // 충돌 쌍은 바로 옆(한 칸 = 360/7 ≈ 51°)에 두지 않는다
          expect(sep(smart, i, j)).toBeGreaterThan(Math.PI / 3.5);
        }
    console.log('배치 순서', smart.order.map((d) => D[d].name).join(' → '));
    console.log(pairs.join('\n'));
  });

  it('결정적: 같은 입력이면 같은 배치', () => {
    const order = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
    const W = baselineWeights(order);
    const sizes = order.map((i) => D[i].treatments.length);
    expect(arrangeGroups(sizes, W)).toEqual(arrangeGroups(sizes, W));
  });

  it('충돌이 없으면 우선순위 순서 그대로', () => {
    const sizes = [2, 3, 2, 2, 3];
    const W = sizes.map(() => sizes.map(() => 0));
    expect(arrangeGroups(sizes, W)).toEqual([0, 1, 2, 3, 4]);
  });
});
