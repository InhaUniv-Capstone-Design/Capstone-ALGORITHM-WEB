import { describe, expect, it } from 'vitest';
import { BlockSolver } from '../src/solver/blocks';
import { bruteForce, combinationCount } from '../src/solver/bruteForce';
import { objectiveOf, runCurrent } from '../src/solver/current';
import { evaluateByDrugs } from '../src/solver/evaluate';
import {
  buildMockInstance,
  firstCandidateSelection,
  makeSyntheticInstance,
} from '../src/solver/instance';
import { Rng } from '../src/solver/rng';
import { DEFAULT_DISEASES } from '../src/data/mockHospital';
import { PAPER_BLOCK, WEB_DEFAULT_BLOCK } from '../src/solver/types';

const ALL = [0, 1, 2, 3, 4, 5, 6];

function randomSelection(inst: { M: number; start: Int32Array }, rng: Rng): number[] {
  return Array.from({ length: inst.M }, (_, d) => inst.start[d] + rng.nextInt(inst.start[d + 1] - inst.start[d]));
}

describe('목 데이터(7장 검증용 정답)', () => {
  const m = buildMockInstance(ALL);
  it('조합 수 1,152', () => expect(combinationCount(m.inst)).toBe(1152));
  it('전수 탐색 최적값 8, 최적 조합 11개', () => {
    const bf = bruteForce(m.inst)!;
    expect(bf.best).toBe(8);
    expect(bf.optimalCount).toBe(11);
    expect(evaluateByDrugs(bf.bestSelection, m.treatmentDrugs, m.W)).toBe(8);
  });
  it('첫 후보 합 14', () => {
    const s = firstCandidateSelection(m.inst);
    expect(evaluateByDrugs(s, m.treatmentDrugs, m.W)).toBe(14);
  });
  it('최악 26', () => expect(bruteForce(m.inst, { maximize: true })!.best).toBe(26));
  it('문서 예시 최적 조합(T1,T1,T2,T2,T1,T2,T1)의 비용은 8', () => {
    const picks = [0, 0, 1, 1, 0, 1, 0];
    const sel = picks.map((p, d) => m.inst.start[d] + p);
    expect(evaluateByDrugs(sel, m.treatmentDrugs, m.W)).toBe(8);
  });
  it('알고리즘 = 8 (여러 시드, 웹/논문 설정 모두)', () => {
    for (const blk of [WEB_DEFAULT_BLOCK, PAPER_BLOCK])
      for (let seed = 0; seed < 10; seed++) {
        const r = runCurrent(m.inst, { ...blk, seed });
        expect(r.objective).toBe(8);
        expect(evaluateByDrugs(r.selection, m.treatmentDrugs, m.W)).toBe(8);
      }
  });
  it('과정 스냅샷: 단조 감소, 마지막 = 최종 결과, 검산 일치', () => {
    for (let seed = 0; seed < 10; seed++) {
      const r = runCurrent(m.inst, { seed, recordSnapshots: true });
      const snaps = r.snapshots!;
      expect(snaps[0].stage).toBe('firstPass');
      for (let i = 1; i < snaps.length; i++) expect(snaps[i].objective).toBeLessThan(snaps[i - 1].objective);
      expect(snaps[snaps.length - 1].objective).toBe(r.objective);
      expect(snaps[snaps.length - 1].selection).toEqual(r.selection);
      for (const sn of snaps) expect(evaluateByDrugs(sn.selection, m.treatmentDrugs, m.W)).toBe(sn.objective);
    }
  });
  it('objectiveOf = 독립 검산', () => {
    const s = firstCandidateSelection(m.inst);
    expect(objectiveOf(m.inst, s)).toBe(14);
  });
  it('핀 고정 시 그 치료법이 항상 선택된다', () => {
    const pins = { 3: 0, 6: 1 }; // 골관절염 T1, 심방세동 T2
    const pm = buildMockInstance(ALL, pins);
    for (let seed = 0; seed < 5; seed++) {
      const r = runCurrent(pm.inst, { seed });
      const refs = r.selection.map((t) => pm.treatmentRef[t]);
      expect(refs[3]).toEqual({ disease: 3, treatment: 0 });
      expect(refs[6]).toEqual({ disease: 6, treatment: 1 });
      expect(r.objective).toBe(bruteForce(pm.inst)!.best);
    }
  });
  it('확장 데이터: 병 15개 전체·여러 부분집합에서 최적과 일치, 검산 일치', () => {
    const all = Array.from({ length: 15 }, (_, i) => i);
    const sets = [all, [7, 8, 9, 10, 11, 12, 13, 14], [0, 8, 14, 9, 4, 6], [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3]];
    for (const order of sets) {
      const pm = buildMockInstance(order);
      const opt = bruteForce(pm.inst)!;
      const r = runCurrent(pm.inst, { seed: 0, recordSnapshots: true });
      console.log(`병 ${order.length}개: 조합 ${combinationCount(pm.inst)}, 최적 ${opt.best}, 알고리즘 ${r.objective}`);
      expect(r.objective).toBe(opt.best);
      expect(evaluateByDrugs(r.selection, pm.treatmentDrugs, pm.W)).toBe(r.objective);
    }
  });
  it('확장 데이터 2: 질환 25개 — 무작위 부분집합(전수 확인 가능)에서 최적과 일치, 전체 25개는 여러 시드에서 같은 값', () => {
    const rng = new Rng(3);
    let tested = 0;
    for (let k = 0; k < 40; k++) {
      const order = rng.permutation(25).slice(0, 14 + rng.nextInt(8));
      const pm = buildMockInstance(order);
      const opt = bruteForce(pm.inst);
      if (!opt) continue;
      tested++;
      expect(runCurrent(pm.inst, { seed: 0 }).objective).toBe(opt.best);
    }
    expect(tested).toBeGreaterThanOrEqual(15);
    const full = buildMockInstance(Array.from({ length: 25 }, (_, i) => i));
    expect(bruteForce(full.inst)).toBeNull(); // 34억 가지 → 화면은 "확인 생략"
    const vals = Array.from({ length: 10 }, (_, seed) => runCurrent(full.inst, { seed, K: 40 }).objective);
    const base = runCurrent(full.inst, { seed: 0 }).objective;
    console.log(`25개: 기본 설정 ${base}, K=40 여러 시드 최소 ${Math.min(...vals)}`);
    expect(base).toBeLessThanOrEqual(Math.min(...vals) + 1);
  });
  it('화면 기본 질환 10개: 알고리즘 = 전수 탐색 최저, 계산 과정 4단계', () => {
    const pm = buildMockInstance(DEFAULT_DISEASES);
    const opt = bruteForce(pm.inst)!;
    const r = runCurrent(pm.inst, { seed: 0, ...WEB_DEFAULT_BLOCK, recordSnapshots: true });
    const base = evaluateByDrugs(firstCandidateSelection(pm.inst), pm.treatmentDrugs, pm.W);
    console.log(
      `기본 10개: 조합 ${combinationCount(pm.inst)}, 기본 처방 ${base}, 최저 ${opt.best}(조합 ${opt.optimalCount}개), 알고리즘 ${r.objective}, 과정 ${[base, ...r.snapshots!.map((x) => x.objective)].join('→')}`,
    );
    expect(r.objective).toBe(opt.best);
    expect(evaluateByDrugs(r.selection, pm.treatmentDrugs, pm.W)).toBe(r.objective);
    expect([base, ...r.snapshots!.map((x) => x.objective)]).toEqual([18, 4, 1, 0]);
  });
  it('부분집합·우선순위 변경도 검산과 일치', () => {
    const order = [6, 3, 0, 4];
    const pm = buildMockInstance(order);
    const r = runCurrent(pm.inst, { seed: 1 });
    expect(r.objective).toBe(bruteForce(pm.inst)!.best);
    expect(evaluateByDrugs(r.selection, pm.treatmentDrugs, pm.W)).toBe(r.objective);
  });
});

describe('증분 목적함수 = 약물 쌍 독립 계산', () => {
  it('합성 사례 무작위 선택 200개', () => {
    const sy = makeSyntheticInstance({ M: 30, nRange: [3, 8], density: 'mid', seed: 7 });
    const S = new BlockSolver(sy.inst, WEB_DEFAULT_BLOCK);
    const rng = new Rng(1);
    for (let i = 0; i < 200; i++) {
      const sel = randomSelection(sy.inst, rng);
      if (i % 2) S.setAll(sel);
      else sel.forEach((t, d) => S.setSelection(d, t)); // 증분 경로
      expect(S.objective()).toBe(evaluateByDrugs(sel, sy.treatmentDrugs, sy.W));
    }
  });
});

describe('makeBlocks', () => {
  it('모든 질병 정확히 한 번, 블록 크기 ≤ X, 조합 곱 ≤ cap', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const sy = makeSyntheticInstance({ M: 60, nRange: [1, 12], density: 'low', seed });
      for (const opt of [WEB_DEFAULT_BLOCK, { X: 5, cap: 500 }]) {
        const S = new BlockSolver(sy.inst, opt);
        const rng = new Rng(seed);
        for (const offset of [0, 1, 2, 3, 5]) {
          const order = offset === 5 ? rng.permutation(60) : Array.from({ length: 60 }, (_, i) => i);
          const blocks = S.makeBlocks(order, offset === 5 ? 0 : offset);
          const flat = blocks.flat().sort((a, b) => a - b);
          expect(flat).toEqual(Array.from({ length: 60 }, (_, i) => i));
          for (const b of blocks) {
            expect(b.length).toBeLessThanOrEqual(opt.X);
            const prod = b.reduce((p, d) => p * S.candidates(d), 1);
            if (b.length > 1) expect(prod).toBeLessThanOrEqual(opt.cap);
          }
          if (offset > 0 && offset < 5) expect(blocks[0].length).toBeLessThanOrEqual(offset);
        }
      }
    }
  });
});

describe('optimizeBlock(strict=true)', () => {
  it('목적함수를 증가시키지 않는다(무작위 사례 50개)', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const sy = makeSyntheticInstance({ M: 20, nRange: [2, 6], density: 'high', seed });
      const S = new BlockSolver(sy.inst, WEB_DEFAULT_BLOCK);
      const rng = new Rng(seed);
      S.setAll(randomSelection(sy.inst, rng));
      for (const ds of S.makeBlocks(rng.permutation(20))) {
        const before = S.objective();
        const gain = S.optimizeBlock(ds, true);
        const after = S.objective();
        expect(after).toBeLessThanOrEqual(before + 1e-9);
        expect(before - after).toBeCloseTo(gain, 9);
      }
    }
  });
  it('블록 = 전체이면 전수 탐색과 같은 값(사전식 첫 최소)', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const sy = makeSyntheticInstance({ M: 5, nRange: [2, 5], density: 'high', seed });
      const S = new BlockSolver(sy.inst, { X: 5, cap: 1e9 });
      S.optimizeBlock([0, 1, 2, 3, 4], false);
      const bf = bruteForce(sy.inst)!;
      expect(S.objective()).toBe(bf.best);
      expect(Array.from(S.sel)).toEqual(bf.bestSelection);
    }
  });
});

describe('runCurrent', () => {
  it('재시작 추적 값 단조 비증가 + 결정성', () => {
    const sy = makeSyntheticInstance({ M: 80, nRange: [3, 8], density: 'high', seed: 5 });
    const a = runCurrent(sy.inst, { seed: 42 });
    const b = runCurrent(sy.inst, { seed: 42 });
    for (let i = 1; i < a.trace.length; i++) expect(a.trace[i].best).toBeLessThanOrEqual(a.trace[i - 1].best);
    expect(a.selection).toEqual(b.selection);
    expect(a.objective).toBe(b.objective);
    expect(a.trace.map((t) => t.best)).toEqual(b.trace.map((t) => t.best));
    expect(evaluateByDrugs(a.selection, sy.treatmentDrugs, sy.W)).toBe(a.objective);
  });
  it('최종 결과는 첫 정리·흔들기 전 값보다 나쁘지 않다', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const sy = makeSyntheticInstance({ M: 60, nRange: [3, 8], density: 'high', seed });
      const c = runCurrent(sy.inst, { seed });
      expect(c.objective).toBeLessThanOrEqual(c.stats.refinedObjective);
      expect(c.stats.refinedObjective).toBeLessThanOrEqual(c.stats.firstPassObjective);
      expect(c.objective).toBeLessThanOrEqual(objectiveOf(sy.inst, firstCandidateSelection(sy.inst)));
    }
  });
});

describe('수용 기준 5: 소규모 합성 사례 20개 vs 전수 탐색', () => {
  it('90% 이상 일치', () => {
    let match = 0;
    const gaps: string[] = [];
    for (let seed = 1; seed <= 20; seed++) {
      const M = 8 + (seed % 3); // 8, 9, 10
      const sy = makeSyntheticInstance({ M, nRange: [3, 6], density: 'high', seed });
      const opt = bruteForce(sy.inst, { limit: Infinity })!; // 테스트는 상한 없이
      const cur = runCurrent(sy.inst, { seed });
      expect(cur.objective).toBeGreaterThanOrEqual(opt.best);
      if (cur.objective === opt.best) match++;
      else gaps.push(`seed ${seed}: 현재 ${cur.objective} vs 최적 ${opt.best}`);
    }
    console.log(`소규모 일치 ${match}/20`, gaps);
    expect(match).toBeGreaterThanOrEqual(18);
  });
});
