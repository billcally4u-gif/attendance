import { useState, useEffect } from 'react';
import api from '../hooks/useApi';

export default function ConsignmentCalendar({ studentId, onChange }) {
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth());
  const [selected, setSelected] = useState(new Set());
  const [toast, setToast] = useState(false);

  useEffect(() => {
    if (!studentId) return;
    api.get(`/consignment/${studentId}`).then(res => {
      setSelected(new Set(res.data));
    });
  }, [studentId]);

  function getDaysInMonth(y, m) {
    return new Date(y, m + 1, 0).getDate();
  }

  function getFirstDayOfMonth(y, m) {
    return new Date(y, m, 1).getDay();
  }

  function toDateStr(y, m, d) {
    return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  function toggleDate(dateStr, dayOfWeek) {
    if (dayOfWeek === 0 || dayOfWeek === 6) return;
    const next = new Set(selected);
    if (next.has(dateStr)) next.delete(dateStr);
    else next.add(dateStr);
    setSelected(next);
    onChange?.(Array.from(next));
  }

  function prevMonth() {
    if (month === 0) { setYear(y => y - 1); setMonth(11); }
    else setMonth(m => m - 1);
  }

  function nextMonth() {
    if (month === 11) { setYear(y => y + 1); setMonth(0); }
    else setMonth(m => m + 1);
  }

  async function save() {
    await api.post(`/consignment/${studentId}`, { dates: Array.from(selected) });
    setToast(true);
    setTimeout(() => setToast(false), 2000);
  }

  const days = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month);
  const cells = [];

  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= days; d++) cells.push(d);

  return (
    <div className="relative">
      <div className="flex items-center justify-between mb-3">
        <button onClick={prevMonth} className="p-1 hover:bg-gray-100 rounded">◀</button>
        <span className="font-semibold text-gray-700">{year}년 {month + 1}월</span>
        <button onClick={nextMonth} className="p-1 hover:bg-gray-100 rounded">▶</button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs text-gray-500 mb-1">
        {['일', '월', '화', '수', '목', '금', '토'].map(d => (
          <div key={d} className={d === '일' ? 'text-red-400' : d === '토' ? 'text-blue-400' : ''}>{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <div key={i} />;
          const dow = (firstDay + d - 1) % 7;
          const isWeekend = dow === 0 || dow === 6;
          const dateStr = toDateStr(year, month, d);
          const isSelected = selected.has(dateStr);

          return (
            <button
              key={d}
              onClick={() => toggleDate(dateStr, dow)}
              disabled={isWeekend}
              className={`
                h-8 w-full rounded-lg text-xs font-medium transition-colors
                ${isWeekend ? 'text-gray-300 cursor-not-allowed' : ''}
                ${isSelected ? 'bg-purple-600 text-white' : 'hover:bg-purple-100 text-gray-700'}
              `}
            >
              {d}
            </button>
          );
        })}
      </div>

      <button
        onClick={save}
        className="mt-3 w-full bg-purple-600 text-white py-2 rounded-lg text-sm font-semibold hover:bg-purple-700 transition-colors"
      >
        저장
      </button>

      {toast && (
        <div className="absolute bottom-12 left-0 right-0 flex justify-center">
          <span className="bg-gray-800 text-white text-xs px-4 py-2 rounded-full">저장 완료</span>
        </div>
      )}
    </div>
  );
}
