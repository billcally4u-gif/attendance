// 출결 상태 정의 (백엔드 검증 + 스키마 CHECK 제약과 반드시 일치)
//
// - 자동 생성 상태: 출석, 지각(태블릿), 결석/외부출석(자정 배치)
// - 공결 = 출석인정
// - 보건실 = 출석인정결과
// - 결석/지각/조퇴/결과에 질병·미인정·기타 사유 변형 제공

const REASONS = ['질병', '미인정', '기타']; // 공결(출석인정) 제외

// 사유 변형이 붙는 기본 유형
const BASE_TYPES = ['결석', '지각', '조퇴', '결과'];

// 사유 변형 목록 생성: 결석, 질병결석, 미인정결석, 기타결석, ...
function withReasons(base) {
  return [base, ...REASONS.map(r => r + base)];
}

const ATTENDANCE_STATUSES = [
  '출석',
  '공결',          // 출석인정
  '외부출석',
  ...withReasons('지각'),
  ...withReasons('결석'),
  ...withReasons('조퇴'),
  '출석인정결과',   // 보건실 등
  ...withReasons('결과'),
];

// 조퇴 시각(checked_out_at) 입력이 의미 있는 상태 (조퇴 계열)
const EARLY_LEAVE_STATUSES = withReasons('조퇴');

module.exports = { ATTENDANCE_STATUSES, EARLY_LEAVE_STATUSES, BASE_TYPES, REASONS };
