export default function StudentGrid({ students, attendanceMap, consignmentToday, onSelect, selectedId }) {
  function getCardStyle(student) {
    const status = attendanceMap[student.id];
    const isConsignmentAbsent = student.is_consignment && !consignmentToday.has(student.id);

    if (isConsignmentAbsent) {
      return 'bg-gray-100 border-gray-200 opacity-40 cursor-not-allowed';
    }
    // 이미 출결 처리된 학생은 다시 누를 수 없음 (cursor-not-allowed)
    if (status === '출석') return 'bg-green-50 border-green-300 cursor-not-allowed';
    if (status && status.includes('지각')) return 'bg-yellow-50 border-yellow-300 cursor-not-allowed';
    if (status && status.includes('결석')) return 'bg-red-50 border-red-300 cursor-not-allowed';
    if (status) return 'bg-gray-50 border-gray-300 cursor-not-allowed';
    return 'bg-white border-gray-200 cursor-pointer hover:bg-blue-50';
  }

  function getStatusText(student) {
    const status = attendanceMap[student.id];
    if (!status) return '미확인';
    return status;
  }

  function getStatusColor(student) {
    const status = attendanceMap[student.id];
    if (status === '출석') return 'text-green-700';
    if (status && status.includes('지각')) return 'text-yellow-700';
    if (status && status.includes('결석')) return 'text-red-600';
    return 'text-gray-700';
  }

  function getInitial(name) {
    return name.charAt(0);
  }

  return (
    <div className="grid grid-cols-4 gap-3 p-4">
      {students.map(student => {
        const isConsignmentAbsent = student.is_consignment && !consignmentToday.has(student.id);
        const isConsignmentPresent = student.is_consignment && consignmentToday.has(student.id);
        const isSelected = selectedId === student.id;
        const isDone = !!attendanceMap[student.id]; // 이미 출결 처리됨
        const isLocked = isConsignmentAbsent || isDone;

        return (
          <div
            key={student.id}
            onClick={() => !isLocked && onSelect(student)}
            className={`
              relative border-2 rounded-xl p-3 flex flex-col items-center gap-2 transition-all select-none
              ${getCardStyle(student)}
              ${isSelected ? 'ring-2 ring-blue-400 ring-offset-1' : ''}
            `}
          >
            {isDone && (
              <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-green-500 flex items-center justify-center">
                <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              </span>
            )}
            <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold text-xl">
              {getInitial(student.name)}
            </div>
            <div className={`font-semibold text-sm ${getStatusColor(student)}`}>{student.name}</div>
            <div className="flex flex-col items-center gap-1">
              <span className={`text-xs font-medium ${getStatusColor(student)}`}>
                {getStatusText(student)}
              </span>
              {isConsignmentPresent && (
                <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full font-medium">
                  위탁 등교일
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
