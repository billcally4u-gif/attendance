// 출결 상태 (백엔드 src/constants/attendance.js 와 일치)

// 드롭다운 그룹 (optgroup 용)
export const STATUS_GROUPS = [
  { label: '출석', options: ['출석'] },
  { label: '출석인정', options: ['공결'] },
  { label: '외부출석', options: ['외부출석'] },
  { label: '지각', options: ['지각', '질병지각', '미인정지각', '기타지각'] },
  { label: '결석', options: ['결석', '질병결석', '미인정결석', '기타결석'] },
  { label: '조퇴', options: ['조퇴', '질병조퇴', '미인정조퇴', '기타조퇴'] },
  { label: '결과', options: ['출석인정결과', '결과', '질병결과', '미인정결과', '기타결과'] },
];

// 전체 상태 목록 (평탄화)
export const ALL_STATUSES = STATUS_GROUPS.flatMap(g => g.options);

// 조퇴 시각 입력이 필요한 상태 (조퇴 계열)
export const EARLY_LEAVE_STATUSES = ['조퇴', '질병조퇴', '미인정조퇴', '기타조퇴'];

// 상태별 색상 클래스 (기본 유형 기준으로 매핑)
export function statusColor(status) {
  if (!status) return 'bg-gray-100 text-gray-600';
  if (status === '출석') return 'bg-green-100 text-green-700';
  if (status === '공결' || status === '출석인정결과') return 'bg-blue-100 text-blue-700';
  if (status === '외부출석') return 'bg-purple-100 text-purple-700';
  if (status.includes('지각')) return 'bg-yellow-100 text-yellow-700';
  if (status.includes('결석')) return 'bg-red-100 text-red-600';
  if (status.includes('조퇴')) return 'bg-orange-100 text-orange-700';
  if (status.includes('결과')) return 'bg-teal-100 text-teal-700';
  return 'bg-gray-100 text-gray-600';
}
