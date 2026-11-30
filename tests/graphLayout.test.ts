import { describe, expect, it } from 'vitest';
import { computeLayout, countOverlaps, optionsFor } from '../src/components/graphLayout';
import { mockHospital } from '../src/data/mockHospital';
import { Rng } from '../src/solver/rng';

const D = mockHospital.diseases;
const countOverlapsFor = (L: ReturnType<typeof computeLayout>) => countOverlaps(L, optionsFor(L.groups.length));
const layoutFor = (order: number[]) =>
  computeLayout(
    order.map((i) => D[i].treatments.length),
    order.map((i) => D[i].name),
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
