/** 시드 고정 난수(mulberry32). Python과 난수열은 다르지만 같은 시드면 같은 결과를 낸다. */
export class Rng {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0;
  }
  /** [0,1) */
  nextFloat(): number {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** 0..n-1 균등 정수 */
  nextInt(n: number): number {
    return Math.floor(this.nextFloat() * n);
  }
  /** 0..M-1의 무작위 순열 (Fisher–Yates) */
  permutation(M: number): number[] {
    const a = Array.from({ length: M }, (_, i) => i);
    for (let i = M - 1; i > 0; i--) {
      const j = this.nextInt(i + 1);
      const t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }
  /** 0..M-1에서 비복원 n개 */
  choice(M: number, n: number): number[] {
    const a = Array.from({ length: M }, (_, i) => i);
    const k = Math.min(n, M);
    for (let i = 0; i < k; i++) {
      const j = i + this.nextInt(M - i);
      const t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a.slice(0, k);
  }
}

export function mulberry32(seed: number): Rng {
  return new Rng(seed);
}
