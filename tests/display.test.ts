// 화면 표시용으로 추가한 정보(첫 정리 묶음, 충돌 이유)가 계산 결과를 바꾸지 않고 올바른지 확인
import { describe, expect, it } from 'vitest';
import { BlockSolver } from '../src/solver/blocks';
import { runCurrent } from '../src/solver/current';
import { buildMockInstance } from '../src/solver/instance';
import { Rng } from '../src/solver/rng';
import { DEFAULT_DISEASES, mockHospital } from '../src/data/mockHospital';
import { WEB_DEFAULT_BLOCK } from '../src/solver/types';
import { conflictReason } from '../src/components/format';

describe('계산 과정: 첫 정리 묶음 기록', () => {
  const orders = [DEFAULT_DISEASES, [0, 1, 2, 3, 4, 5, 6], mockHospital.diseases.map((_, i) => i)];
  const rng = new Rng(3);
  for (let k = 0; k < 5; k++) orders.push(rng.permutation(25).slice(0, 4 + rng.nextInt(18)));

  it('첫 정리 스냅샷에만 묶음이 있고, 0..M-1을 우선순위 순서대로 정확히 한 번씩 나눈다', () => {
    for (const order of orders) {
      const { inst } = buildMockInstance(order);
      const r = runCurrent(inst, { seed: 0, ...WEB_DEFAULT_BLOCK, recordSnapshots: true });
      const [first, ...rest] = r.snapshots!;
      expect(first.stage).toBe('firstPass');
      expect(rest.every((s) => s.blocks === undefined)).toBe(true);
      expect(first.blocks!.flat()).toEqual(Array.from({ length: inst.M }, (_, i) => i));
      // 알고리즘이 실제로 쓰는 묶음 나누기와 같다
      const S = new BlockSolver(inst, WEB_DEFAULT_BLOCK);
      expect(first.blocks).toEqual(S.makeBlocks(Array.from({ length: inst.M }, (_, i) => i)));
      expect(first.blocks!.length).toBe(r.stats.blocks);
    }
  });

  it('기록 여부와 관계없이 결과가 같다', () => {
    for (const order of orders) {
      const { inst } = buildMockInstance(order);
      const a = runCurrent(inst, { seed: 0, ...WEB_DEFAULT_BLOCK, recordSnapshots: true });
      const b = runCurrent(inst, { seed: 0, ...WEB_DEFAULT_BLOCK });
      expect(a.selection).toEqual(b.selection);
      expect(a.objective).toBe(b.objective);
      expect(a.stats).toEqual(b.stats);
    }
  });

  it('화면 기본 10개: 묶음 1~4위 · 5~8위 · 9~10위', () => {
    const { inst } = buildMockInstance(DEFAULT_DISEASES);
    const r = runCurrent(inst, { seed: 0, ...WEB_DEFAULT_BLOCK, recordSnapshots: true });
    expect(r.snapshots![0].blocks).toEqual([
      [0, 1, 2, 3],
      [4, 5, 6, 7],
      [8, 9],
    ]);
  });
});

describe('충돌 이유(가상 설명)', () => {
  it('모든 충돌에 이유가 있고, 약 순서와 관계없이 찾을 수 있다', () => {
    for (const c of mockHospital.conflicts) {
      expect(c.reason.trim().length).toBeGreaterThan(0);
      expect(conflictReason(c.a, c.b)).toBe(c.reason);
      expect(conflictReason(c.b, c.a)).toBe(c.reason);
    }
  });
  it('충돌이 없는 약 쌍은 이유가 없다', () => {
    expect(conflictReason('D01', 'D02')).toBeNull();
  });
  it('같은 약 쌍이 두 번 정의되지 않았다', () => {
    const keys = mockHospital.conflicts.map((c) => [c.a, c.b].sort().join('|'));
    expect(new Set(keys).size).toBe(keys.length);
  });
});
