// 체험하기용 목 데이터 — 전부 가상(교육·시연용). 실제 약 이름·금기 정보가 아니다.

export interface Drug {
  name: string;
  class: string;
}
export interface MockTreatment {
  id: string;
  drugs: string[];
}
export interface MockDisease {
  name: string;
  treatments: MockTreatment[];
}
export interface MockConflict {
  a: string;
  b: string;
  weight: number;
}
export interface MockHospital {
  drugs: Record<string, Drug>;
  diseases: MockDisease[];
  conflicts: MockConflict[];
}

/** 처음 화면에서 선택되어 있는 병(검증용 정답 7개: 최적 8, 첫 후보 14) */
export const DEFAULT_DISEASES = [0, 1, 2, 3, 4, 5, 6];

export const mockHospital: MockHospital = {
  drugs: {
    D01: { name: '베타닐', class: '혈압강하 계열 α' },
    D02: { name: '아르칸', class: '혈압강하 계열 β' },
    D03: { name: '하이드로벨', class: '이뇨 계열' },
    D04: { name: '메트론', class: '혈당강하 계열 α' },
    D05: { name: '글리페', class: '혈당강하 계열 β' },
    D06: { name: '시타린', class: '혈당강하 계열 γ' },
    D07: { name: '리포닌', class: '지질강하 계열 α' },
    D08: { name: '에제틱', class: '지질강하 계열 β' },
    D09: { name: '이부렌', class: '소염진통 계열 α' },
    D10: { name: '나프록', class: '소염진통 계열 β' },
    D11: { name: '세로닌', class: '항우울 계열 α' },
    D12: { name: '플루옥', class: '항우울 계열 β' },
    D13: { name: '오메졸린', class: '위산억제 계열 α' },
    D14: { name: '판토린', class: '위산억제 계열 β' },
    D15: { name: '코아글', class: '항응고 계열' },
    D16: { name: '아스피노', class: '항혈소판 계열' },
    // ── 확장(병 8~15) ──
    D17: { name: '티로렌', class: '갑상선호르몬 계열 α' },
    D18: { name: '티로맥스', class: '갑상선호르몬 계열 β' },
    D19: { name: '브론카', class: '기관지확장 계열' },
    D20: { name: '몬테린', class: '류코트리엔 계열' },
    D21: { name: '플루티솔', class: '흡입스테로이드 계열' },
    D22: { name: '졸피렌', class: '수면유도 계열 α' },
    D23: { name: '멜라노바', class: '수면유도 계열 β' },
    D24: { name: '알로퓨렌', class: '요산강하 계열 α' },
    D25: { name: '페북신', class: '요산강하 계열 β' },
    D26: { name: '콜키논', class: '항염 계열' },
    D27: { name: '본스트론', class: '골흡수억제 계열' },
    D28: { name: '칼시엠', class: '칼슘보충 계열' },
    D29: { name: '프로스탄', class: '알파차단 계열' },
    D30: { name: '듀타벨', class: '환원효소억제 계열' },
    D31: { name: '세티렌', class: '항히스타민 계열 α' },
    D32: { name: '로라벨', class: '항히스타민 계열 β' },
    D33: { name: '수마렌', class: '편두통약 계열' },
    D34: { name: '프로라놀', class: '편두통 예방 계열' },
  },
  diseases: [
    {
      name: '고혈압',
      treatments: [
        { id: 'T1', drugs: ['D01'] },
        { id: 'T2', drugs: ['D02'] },
        { id: 'T3', drugs: ['D01', 'D03'] },
        { id: 'T4', drugs: ['D02', 'D03'] },
      ],
    },
    {
      name: '당뇨병',
      treatments: [
        { id: 'T1', drugs: ['D04'] },
        { id: 'T2', drugs: ['D05'] },
        { id: 'T3', drugs: ['D06'] },
        { id: 'T4', drugs: ['D04', 'D06'] },
      ],
    },
    {
      name: '이상지질혈증',
      treatments: [
        { id: 'T1', drugs: ['D07'] },
        { id: 'T2', drugs: ['D08'] },
        { id: 'T3', drugs: ['D07', 'D08'] },
      ],
    },
    {
      name: '골관절염',
      treatments: [
        { id: 'T1', drugs: ['D09'] },
        { id: 'T2', drugs: ['D10'] },
        { id: 'T3', drugs: ['D16'] },
      ],
    },
    {
      name: '우울증',
      treatments: [
        { id: 'T1', drugs: ['D11'] },
        { id: 'T2', drugs: ['D12'] },
      ],
    },
    {
      name: '위식도역류질환',
      treatments: [
        { id: 'T1', drugs: ['D13'] },
        { id: 'T2', drugs: ['D14'] },
      ],
    },
    {
      name: '심방세동',
      treatments: [
        { id: 'T1', drugs: ['D15'] },
        { id: 'T2', drugs: ['D15', 'D14'] },
      ],
    },
    // ── 확장(기본으로는 선택되지 않음) ──
    {
      name: '갑상선기능저하증',
      treatments: [
        { id: 'T1', drugs: ['D17'] },
        { id: 'T2', drugs: ['D18'] },
      ],
    },
    {
      name: '천식',
      treatments: [
        { id: 'T1', drugs: ['D19'] },
        { id: 'T2', drugs: ['D20'] },
        { id: 'T3', drugs: ['D19', 'D21'] },
      ],
    },
    {
      name: '불면증',
      treatments: [
        { id: 'T1', drugs: ['D22'] },
        { id: 'T2', drugs: ['D23'] },
      ],
    },
    {
      name: '통풍',
      treatments: [
        { id: 'T1', drugs: ['D24'] },
        { id: 'T2', drugs: ['D25'] },
        { id: 'T3', drugs: ['D26'] },
      ],
    },
    {
      name: '골다공증',
      treatments: [
        { id: 'T1', drugs: ['D27'] },
        { id: 'T2', drugs: ['D27', 'D28'] },
      ],
    },
    {
      name: '전립선비대증',
      treatments: [
        { id: 'T1', drugs: ['D29'] },
        { id: 'T2', drugs: ['D30'] },
      ],
    },
    {
      name: '알레르기비염',
      treatments: [
        { id: 'T1', drugs: ['D31'] },
        { id: 'T2', drugs: ['D32'] },
      ],
    },
    {
      name: '편두통',
      treatments: [
        { id: 'T1', drugs: ['D33'] },
        { id: 'T2', drugs: ['D09'] },
        { id: 'T3', drugs: ['D34'] },
      ],
    },
  ],
  conflicts: [
    { a: 'D01', b: 'D09', weight: 2 },
    { a: 'D02', b: 'D09', weight: 3 },
    { a: 'D01', b: 'D10', weight: 2 },
    { a: 'D02', b: 'D10', weight: 3 },
    { a: 'D03', b: 'D09', weight: 2 },
    { a: 'D03', b: 'D04', weight: 2 },
    { a: 'D03', b: 'D05', weight: 1 },
    { a: 'D01', b: 'D05', weight: 1 },
    { a: 'D07', b: 'D15', weight: 2 },
    { a: 'D08', b: 'D15', weight: 1 },
    { a: 'D09', b: 'D15', weight: 3 },
    { a: 'D10', b: 'D15', weight: 3 },
    { a: 'D16', b: 'D15', weight: 3 },
    { a: 'D11', b: 'D15', weight: 2 },
    { a: 'D12', b: 'D15', weight: 2 },
    { a: 'D11', b: 'D09', weight: 2 },
    { a: 'D12', b: 'D09', weight: 1 },
    { a: 'D12', b: 'D10', weight: 2 },
    { a: 'D12', b: 'D07', weight: 2 },
    { a: 'D14', b: 'D12', weight: 2 },
    { a: 'D13', b: 'D15', weight: 1 },
    { a: 'D04', b: 'D09', weight: 1 },
    { a: 'D05', b: 'D09', weight: 2 },
    { a: 'D06', b: 'D08', weight: 1 },
    { a: 'D11', b: 'D16', weight: 2 },
    { a: 'D12', b: 'D16', weight: 1 },
    { a: 'D03', b: 'D07', weight: 1 },
    { a: 'D13', b: 'D11', weight: 1 },
    { a: 'D02', b: 'D06', weight: 1 },
    { a: 'D10', b: 'D05', weight: 1 },
    // ── 확장 약물 충돌(가상) ──
    { a: 'D17', b: 'D28', weight: 2 },
    { a: 'D17', b: 'D13', weight: 1 },
    { a: 'D17', b: 'D15', weight: 2 },
    { a: 'D18', b: 'D28', weight: 1 },
    { a: 'D18', b: 'D15', weight: 1 },
    { a: 'D19', b: 'D02', weight: 3 },
    { a: 'D19', b: 'D01', weight: 1 },
    { a: 'D19', b: 'D11', weight: 1 },
    { a: 'D20', b: 'D22', weight: 1 },
    { a: 'D21', b: 'D05', weight: 2 },
    { a: 'D21', b: 'D04', weight: 1 },
    { a: 'D22', b: 'D11', weight: 2 },
    { a: 'D22', b: 'D12', weight: 2 },
    { a: 'D23', b: 'D15', weight: 1 },
    { a: 'D24', b: 'D15', weight: 2 },
    { a: 'D24', b: 'D03', weight: 1 },
    { a: 'D25', b: 'D16', weight: 1 },
    { a: 'D26', b: 'D07', weight: 3 },
    { a: 'D26', b: 'D08', weight: 1 },
    { a: 'D27', b: 'D13', weight: 1 },
    { a: 'D27', b: 'D14', weight: 1 },
    { a: 'D27', b: 'D09', weight: 2 },
    { a: 'D29', b: 'D01', weight: 2 },
    { a: 'D29', b: 'D02', weight: 2 },
    { a: 'D30', b: 'D06', weight: 1 },
    { a: 'D31', b: 'D22', weight: 2 },
    { a: 'D32', b: 'D22', weight: 1 },
    { a: 'D32', b: 'D12', weight: 1 },
    { a: 'D33', b: 'D11', weight: 3 },
    { a: 'D33', b: 'D12', weight: 3 },
    { a: 'D33', b: 'D29', weight: 1 },
    { a: 'D34', b: 'D19', weight: 3 },
    { a: 'D34', b: 'D02', weight: 2 },
    { a: 'D34', b: 'D05', weight: 1 },
  ],
};
