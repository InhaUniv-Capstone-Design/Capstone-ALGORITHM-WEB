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
  /** 왜 부딪히는지 한 줄 설명(가상, 표시용). 계산에는 쓰지 않는다. */
  reason: string;
}
export interface MockHospital {
  drugs: Record<string, Drug>;
  diseases: MockDisease[];
  conflicts: MockConflict[];
}

/**
 * 처음 화면에서 선택되어 있는 질환 10개(우선순위 순):
 * 위식도역류질환, 고혈압, 통풍, 류마티스관절염, 심방세동, 전립선비대증, 협심증, 당뇨병, 편두통, 우울증
 * 계산 과정이 기본 처방 18 → 첫 정리 5 → 반복 개선 3 → 흔들기 2 로 단계마다 보이고,
 * 피할 수 없는 충돌 1건(코아글 ↔ 세로닌, 심방세동 · 우울증)이 남도록 고른 조합
 * (기획서 검증용 7개 — 최적 8, 첫 후보 14 — 는 테스트에서 [0..6]으로 따로 확인한다)
 */
export const DEFAULT_DISEASES = [5, 0, 10, 22, 6, 12, 17, 1, 14, 4];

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
    // ── 확장 2(질환 16~25) ──
    D35: { name: '네프로텍', class: '신장보호 계열' },
    D36: { name: '칼리바인', class: '인결합 계열' },
    D37: { name: '카디오렌', class: '강심 계열' },
    D38: { name: '스피로넬', class: '칼륨보존이뇨 계열' },
    D39: { name: '나이트로벨', class: '혈관확장 계열' },
    D40: { name: '암로칸', class: '칼슘채널차단 계열' },
    D41: { name: '레비텔', class: '항경련 계열 α' },
    D42: { name: '카바렌', class: '항경련 계열 β' },
    D43: { name: '레보돌', class: '도파민 보충 계열' },
    D44: { name: '프라미넬', class: '도파민 작용 계열' },
    D45: { name: '도네필', class: '인지기능 개선 계열 α' },
    D46: { name: '메모란', class: '인지기능 개선 계열 β' },
    D47: { name: '알프라렌', class: '항불안 계열' },
    D48: { name: '메토렉신', class: '면역조절 계열' },
    D49: { name: '하이드록솔', class: '항류마티스 계열' },
    D50: { name: '페로빈', class: '철분보충 계열' },
    D51: { name: '폴리엔', class: '비타민 보충 계열' },
    D52: { name: '솔리페닌', class: '방광 항콜린 계열' },
    D53: { name: '미로벡', class: '방광 이완 계열' },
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
    // ── 확장 2(질환 16~25, 기본으로는 선택되지 않음) ──
    {
      name: '만성신장병',
      treatments: [
        { id: 'T1', drugs: ['D35'] },
        { id: 'T2', drugs: ['D36'] },
        { id: 'T3', drugs: ['D35', 'D36'] },
      ],
    },
    {
      name: '심부전',
      treatments: [
        { id: 'T1', drugs: ['D37'] },
        { id: 'T2', drugs: ['D38'] },
        { id: 'T3', drugs: ['D37', 'D38'] },
      ],
    },
    {
      name: '협심증',
      treatments: [
        { id: 'T1', drugs: ['D39'] },
        { id: 'T2', drugs: ['D40'] },
      ],
    },
    {
      name: '뇌전증',
      treatments: [
        { id: 'T1', drugs: ['D41'] },
        { id: 'T2', drugs: ['D42'] },
      ],
    },
    {
      name: '파킨슨병',
      treatments: [
        { id: 'T1', drugs: ['D43'] },
        { id: 'T2', drugs: ['D44'] },
      ],
    },
    {
      name: '치매',
      treatments: [
        { id: 'T1', drugs: ['D45'] },
        { id: 'T2', drugs: ['D46'] },
      ],
    },
    {
      name: '불안장애',
      treatments: [
        { id: 'T1', drugs: ['D47'] },
        { id: 'T2', drugs: ['D11'] },
      ],
    },
    {
      name: '류마티스관절염',
      treatments: [
        { id: 'T1', drugs: ['D48'] },
        { id: 'T2', drugs: ['D49'] },
        { id: 'T3', drugs: ['D10'] },
      ],
    },
    {
      name: '빈혈',
      treatments: [
        { id: 'T1', drugs: ['D50'] },
        { id: 'T2', drugs: ['D51'] },
      ],
    },
    {
      name: '과민성방광',
      treatments: [
        { id: 'T1', drugs: ['D52'] },
        { id: 'T2', drugs: ['D53'] },
      ],
    },
  ],
  conflicts: [
    { a: 'D01', b: 'D09', weight: 2, reason: '혈압 조절 효과 감소' },
    { a: 'D02', b: 'D09', weight: 3, reason: '혈압 조절 효과 감소' },
    { a: 'D01', b: 'D10', weight: 2, reason: '혈압 조절 효과 감소' },
    { a: 'D02', b: 'D10', weight: 3, reason: '혈압 조절 효과 감소' },
    { a: 'D03', b: 'D09', weight: 2, reason: '이뇨 효과 감소·신장 부담' },
    { a: 'D03', b: 'D04', weight: 2, reason: '혈당 조절 방해' },
    { a: 'D03', b: 'D05', weight: 1, reason: '혈당 조절 방해' },
    { a: 'D01', b: 'D05', weight: 1, reason: '저혈당 증상이 가려짐' },
    { a: 'D07', b: 'D15', weight: 2, reason: '항응고 효과 증가' },
    { a: 'D08', b: 'D15', weight: 1, reason: '항응고 효과 증가' },
    { a: 'D09', b: 'D15', weight: 3, reason: '출혈 위험 증가' },
    { a: 'D10', b: 'D15', weight: 3, reason: '출혈 위험 증가' },
    { a: 'D16', b: 'D15', weight: 3, reason: '출혈 위험 크게 증가' },
    { a: 'D11', b: 'D15', weight: 2, reason: '출혈 위험 증가' },
    { a: 'D12', b: 'D15', weight: 2, reason: '출혈 위험 증가' },
    { a: 'D11', b: 'D09', weight: 2, reason: '위장 출혈 위험 증가' },
    { a: 'D12', b: 'D09', weight: 1, reason: '위장 출혈 위험 증가' },
    { a: 'D12', b: 'D10', weight: 2, reason: '위장 출혈 위험 증가' },
    { a: 'D12', b: 'D07', weight: 2, reason: '약물 농도 상승' },
    { a: 'D14', b: 'D12', weight: 2, reason: '약물 농도 상승' },
    { a: 'D13', b: 'D15', weight: 1, reason: '항응고 효과 변동' },
    { a: 'D04', b: 'D09', weight: 1, reason: '신장 부담 증가' },
    { a: 'D05', b: 'D09', weight: 2, reason: '저혈당 위험 증가' },
    { a: 'D06', b: 'D08', weight: 1, reason: '약효 감소' },
    { a: 'D11', b: 'D16', weight: 2, reason: '출혈 위험 증가' },
    { a: 'D12', b: 'D16', weight: 1, reason: '출혈 위험 증가' },
    { a: 'D03', b: 'D07', weight: 1, reason: '근육 부작용 위험' },
    { a: 'D13', b: 'D11', weight: 1, reason: '약물 농도 상승' },
    { a: 'D02', b: 'D06', weight: 1, reason: '저혈당 증상이 가려짐' },
    { a: 'D10', b: 'D05', weight: 1, reason: '저혈당 위험 증가' },
    // ── 확장 약물 충돌(가상) ──
    { a: 'D17', b: 'D28', weight: 2, reason: '갑상선호르몬 흡수 감소' },
    { a: 'D17', b: 'D13', weight: 1, reason: '갑상선호르몬 흡수 감소' },
    { a: 'D17', b: 'D15', weight: 2, reason: '항응고 효과 증가' },
    { a: 'D18', b: 'D28', weight: 1, reason: '갑상선호르몬 흡수 감소' },
    { a: 'D18', b: 'D15', weight: 1, reason: '항응고 효과 증가' },
    { a: 'D19', b: 'D02', weight: 3, reason: '기관지 확장 효과 상쇄' },
    { a: 'D19', b: 'D01', weight: 1, reason: '기관지 확장 효과 감소' },
    { a: 'D19', b: 'D11', weight: 1, reason: '심박수 증가' },
    { a: 'D20', b: 'D22', weight: 1, reason: '졸음 증가' },
    { a: 'D21', b: 'D05', weight: 2, reason: '혈당 상승' },
    { a: 'D21', b: 'D04', weight: 1, reason: '혈당 상승' },
    { a: 'D22', b: 'D11', weight: 2, reason: '진정 작용 증가' },
    { a: 'D22', b: 'D12', weight: 2, reason: '진정 작용 증가' },
    { a: 'D23', b: 'D15', weight: 1, reason: '항응고 효과 변동' },
    { a: 'D24', b: 'D15', weight: 2, reason: '항응고 효과 증가' },
    { a: 'D24', b: 'D03', weight: 1, reason: '피부 과민반응 위험' },
    { a: 'D25', b: 'D16', weight: 1, reason: '요산 배출 방해' },
    { a: 'D26', b: 'D07', weight: 3, reason: '근육 손상 위험 증가' },
    { a: 'D26', b: 'D08', weight: 1, reason: '근육 부작용 위험' },
    { a: 'D27', b: 'D13', weight: 1, reason: '골흡수억제제 흡수 감소' },
    { a: 'D27', b: 'D14', weight: 1, reason: '골흡수억제제 흡수 감소' },
    { a: 'D27', b: 'D09', weight: 2, reason: '위장 자극 증가' },
    { a: 'D29', b: 'D01', weight: 2, reason: '기립성 저혈압·어지럼' },
    { a: 'D29', b: 'D02', weight: 2, reason: '기립성 저혈압·어지럼' },
    { a: 'D30', b: 'D06', weight: 1, reason: '약물 대사 방해' },
    { a: 'D31', b: 'D22', weight: 2, reason: '졸음 증가' },
    { a: 'D32', b: 'D22', weight: 1, reason: '졸음 증가' },
    { a: 'D32', b: 'D12', weight: 1, reason: '진정 작용 증가' },
    { a: 'D33', b: 'D11', weight: 3, reason: '세로토닌 과다 위험' },
    { a: 'D33', b: 'D12', weight: 3, reason: '세로토닌 과다 위험' },
    { a: 'D33', b: 'D29', weight: 1, reason: '혈압 변동' },
    { a: 'D34', b: 'D19', weight: 3, reason: '기관지 수축 위험' },
    { a: 'D34', b: 'D02', weight: 2, reason: '서맥·저혈압 위험' },
    { a: 'D34', b: 'D05', weight: 1, reason: '저혈당 증상이 가려짐' },
    // ── 확장 2 약물 충돌(가상) ──
    { a: 'D35', b: 'D09', weight: 3, reason: '신장 기능 저하' },
    { a: 'D35', b: 'D10', weight: 2, reason: '신장 기능 저하' },
    { a: 'D35', b: 'D38', weight: 2, reason: '고칼륨혈증 위험' },
    { a: 'D36', b: 'D17', weight: 2, reason: '갑상선호르몬 흡수 감소' },
    { a: 'D36', b: 'D28', weight: 1, reason: '칼슘 과다 위험' },
    { a: 'D37', b: 'D03', weight: 2, reason: '전해질 불균형·부정맥 위험' },
    { a: 'D37', b: 'D19', weight: 2, reason: '부정맥 위험' },
    { a: 'D37', b: 'D15', weight: 1, reason: '약물 농도 변동' },
    { a: 'D38', b: 'D02', weight: 2, reason: '고칼륨혈증 위험' },
    { a: 'D38', b: 'D01', weight: 1, reason: '고칼륨혈증 위험' },
    { a: 'D39', b: 'D29', weight: 3, reason: '심한 저혈압 위험' },
    { a: 'D39', b: 'D33', weight: 2, reason: '혈관 작용 상충' },
    { a: 'D40', b: 'D07', weight: 1, reason: '근육 부작용 위험' },
    { a: 'D40', b: 'D01', weight: 1, reason: '저혈압 위험' },
    { a: 'D41', b: 'D22', weight: 1, reason: '진정 작용 증가' },
    { a: 'D42', b: 'D15', weight: 3, reason: '항응고 효과 감소' },
    { a: 'D42', b: 'D17', weight: 1, reason: '갑상선호르몬 효과 감소' },
    { a: 'D42', b: 'D12', weight: 2, reason: '약물 농도 변동' },
    { a: 'D42', b: 'D45', weight: 1, reason: '인지기능 개선 효과 감소' },
    { a: 'D43', b: 'D13', weight: 1, reason: '흡수 감소' },
    { a: 'D43', b: 'D47', weight: 1, reason: '운동 증상 악화' },
    { a: 'D44', b: 'D22', weight: 2, reason: '졸음 증가' },
    { a: 'D44', b: 'D31', weight: 1, reason: '졸음 증가' },
    { a: 'D45', b: 'D52', weight: 3, reason: '서로 약효 상쇄' },
    { a: 'D45', b: 'D19', weight: 1, reason: '서로 약효 상쇄' },
    { a: 'D45', b: 'D02', weight: 1, reason: '서맥 위험' },
    { a: 'D46', b: 'D03', weight: 1, reason: '약물 배출 변동' },
    { a: 'D47', b: 'D22', weight: 3, reason: '과도한 진정·호흡 억제' },
    { a: 'D47', b: 'D32', weight: 1, reason: '졸음 증가' },
    { a: 'D48', b: 'D09', weight: 2, reason: '면역조절제 독성 증가' },
    { a: 'D48', b: 'D10', weight: 2, reason: '면역조절제 독성 증가' },
    { a: 'D48', b: 'D24', weight: 1, reason: '골수 억제 위험' },
    { a: 'D48', b: 'D50', weight: 1, reason: '흡수 방해' },
    { a: 'D49', b: 'D11', weight: 1, reason: '심전도 이상 위험' },
    { a: 'D50', b: 'D13', weight: 2, reason: '철분 흡수 감소' },
    { a: 'D50', b: 'D14', weight: 1, reason: '철분 흡수 감소' },
    { a: 'D50', b: 'D17', weight: 1, reason: '갑상선호르몬 흡수 감소' },
    { a: 'D51', b: 'D41', weight: 1, reason: '항경련 효과 감소' },
    { a: 'D52', b: 'D11', weight: 1, reason: '항콜린 부작용 증가' },
    { a: 'D52', b: 'D22', weight: 1, reason: '졸음·혼동 증가' },
    { a: 'D53', b: 'D12', weight: 1, reason: '약물 농도 상승' },
  ],
};
