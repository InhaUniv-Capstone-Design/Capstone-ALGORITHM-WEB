import { mockHospital } from '../data/mockHospital';

export const fmt = (n: number, digits = 0) =>
  n.toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** 1억 이상은 "약 34억"처럼 짧게 */
export function fmtBig(n: number): string {
  if (n >= 1e8) {
    const eok = n / 1e8;
    return `약 ${eok >= 100 ? fmt(eok) : fmt(eok, eok >= 10 ? 0 : 1)}억`;
  }
  return fmt(n);
}

export function fmtTime(ms: number): string {
  if (ms < 1) return '1ms 미만';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(ms < 10000 ? 2 : 1)}초`;
}

export type Severity = 'high' | 'mid' | 'low';

/** 약물 쌍 충돌 가중치 → 심각도(3 높음, 2 중간, 1 낮음) */
export function severityOf(w: number): Severity {
  return w >= 3 ? 'high' : w === 2 ? 'mid' : 'low';
}
export const SEVERITY_LABEL: Record<Severity, string> = { high: '높음', mid: '중간', low: '낮음' };
export const SEVERITY_COLOR: Record<Severity, string> = { high: '#b42318', mid: '#e04f16', low: '#dc8a06' };

const { drugs, diseases } = mockHospital;
export const drugName = (id: string) => drugs[id].name;
export const drugClass = (id: string) => drugs[id].class;
export const treatmentDrugs = (di: number, ti: number) => diseases[di].treatments[ti].drugs;
export const treatmentLabel = (di: number, ti: number) => treatmentDrugs(di, ti).map(drugName).join(' + ');

// 약물 쌍(순서 무관) → 충돌 이유(가상 설명)
const REASON = new Map<string, string>();
for (const c of mockHospital.conflicts) {
  REASON.set(`${c.a}|${c.b}`, c.reason);
  REASON.set(`${c.b}|${c.a}`, c.reason);
}
/** 두 약물 id의 충돌 이유. 충돌이 없으면 null */
export const conflictReason = (a: string, b: string): string | null => REASON.get(`${a}|${b}`) ?? null;
