import api from '../hooks/useApi';
import { STATUS_GROUPS, EARLY_LEAVE_STATUSES, statusColor } from '../constants/attendance';

function PhoneLink({ phone, label }) {
  if (!phone) return null;
  return (
    <a
      href={`tel:${phone.replace(/-/g, '')}`}
      className="inline-flex items-center gap-1 bg-green-50 text-green-700 rounded-full px-3 py-1 text-xs font-medium min-h-[44px] min-w-[44px] justify-center"
    >
      📞 {label}
    </a>
  );
}

function StatusBadge({ status }) {
  return (
    <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusColor(status)}`}>
      {status || '미확인'}
    </span>
  );
}

function StatusSelect({ value, onChange }) {
  return (
    <select
      value={value || '출석'}
      onChange={e => onChange(e.target.value)}
      className="border rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
    >
      {STATUS_GROUPS.map(g => (
        <optgroup key={g.label} label={g.label}>
          {g.options.map(s => <option key={s} value={s}>{s}</option>)}
        </optgroup>
      ))}
    </select>
  );
}

export default function AttendanceTable({ records, onStatusChange }) {
  async function updateRecord(recordId, body) {
    const res = await api.put(`/attendance/${recordId}`, body);
    onStatusChange(res.data); // 갱신된 레코드 전체 반환
  }

  const sorted = [...records].sort((a, b) => {
    const priority = (s) => (s && s.includes('결석') ? 0 : s && s.includes('지각') ? 1 : 2);
    const pa = priority(a.status);
    const pb = priority(b.status);
    if (pa !== pb) return pa - pb;
    return a.number - b.number;
  });

  return (
    <>
      {/* Desktop table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-gray-50 text-gray-600">
              <th className="py-3 px-4 text-left">이름</th>
              <th className="py-3 px-4 text-left">번호</th>
              <th className="py-3 px-4 text-left">상태</th>
              <th className="py-3 px-4 text-left">체크인</th>
              <th className="py-3 px-4 text-left">조퇴시각</th>
              <th className="py-3 px-4 text-left">학생 전화</th>
              <th className="py-3 px-4 text-left">보호자 전화</th>
              <th className="py-3 px-4 text-left">변경</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map(r => (
              <tr key={r.id} className="border-b hover:bg-gray-50">
                <td className="py-3 px-4 font-medium">
                  {r.name}
                  {r.is_consignment ? <span className="ml-1 text-xs text-purple-600 bg-purple-50 px-1 rounded">위탁</span> : null}
                </td>
                <td className="py-3 px-4 text-gray-600">{r.number}</td>
                <td className="py-3 px-4"><StatusBadge status={r.status} /></td>
                <td className="py-3 px-4 text-gray-600">{r.checked_in_at || '-'}</td>
                <td className="py-3 px-4">
                  {EARLY_LEAVE_STATUSES.includes(r.status) ? (
                    <input
                      type="time"
                      value={r.checked_out_at || ''}
                      onChange={e => updateRecord(r.id, { status: r.status, checked_out_at: e.target.value })}
                      className="border rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                    />
                  ) : (
                    <span className="text-gray-400">-</span>
                  )}
                </td>
                <td className="py-3 px-4"><PhoneLink phone={r.student_phone} label={r.student_phone} /></td>
                <td className="py-3 px-4"><PhoneLink phone={r.guardian_phone} label={r.guardian_phone} /></td>
                <td className="py-3 px-4">
                  <StatusSelect value={r.status} onChange={s => updateRecord(r.id, { status: s })} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden flex flex-col gap-3 p-4">
        {sorted.map(r => {
          const borderColor = r.status && r.status.includes('결석') ? 'border-l-4 border-red-400'
            : r.status && r.status.includes('지각') ? 'border-l-4 border-yellow-400' : '';
          return (
            <div key={r.id} className={`bg-white rounded-xl shadow-sm p-4 ${borderColor}`}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-gray-800">{r.name}</span>
                  {r.is_consignment && <span className="text-xs text-purple-600 bg-purple-50 px-1 rounded">위탁</span>}
                </div>
                <StatusBadge status={r.status} />
              </div>
              {r.checked_in_at && (
                <p className="text-xs text-gray-500 mb-1">체크인: {r.checked_in_at}</p>
              )}
              {EARLY_LEAVE_STATUSES.includes(r.status) && (
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs text-gray-500">조퇴시각</span>
                  <input
                    type="time"
                    value={r.checked_out_at || ''}
                    onChange={e => updateRecord(r.id, { status: r.status, checked_out_at: e.target.value })}
                    className="border rounded px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                </div>
              )}
              <div className="flex items-center gap-2 flex-wrap">
                <PhoneLink phone={r.student_phone} label="학생" />
                <PhoneLink phone={r.guardian_phone} label="보호자" />
                <div className="ml-auto">
                  <StatusSelect value={r.status} onChange={s => updateRecord(r.id, { status: s })} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
