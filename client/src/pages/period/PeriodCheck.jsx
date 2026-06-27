import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { STATUS_GROUPS, EARLY_LEAVE_STATUSES, statusColor } from '../../constants/attendance';

const PERIODS = [1, 2, 3, 4, 5, 6, 7];

function PinScreen({ onAuth }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  function append(d) {
    if (pin.length < 6) setPin(pin + d);
    setError('');
  }

  async function submit() {
    try {
      const res = await axios.post('/api/periods/auth', { pin });
      onAuth(pin, res.data);
    } catch {
      setError('등록되지 않은 PIN입니다.');
      setPin('');
    }
  }

  return (
    <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center p-4">
      <h1 className="text-white text-2xl font-bold mb-2">교시별 출결 체크</h1>
      <p className="text-gray-400 text-sm mb-6">교과 선생님 PIN을 입력하세요</p>

      <div className="bg-gray-800 rounded-2xl p-6 w-72">
        <div className="bg-gray-700 rounded-lg h-14 flex items-center justify-center mb-4">
          <span className="text-white text-3xl tracking-[0.3em]">
            {pin.replace(/./g, '●') || <span className="text-gray-500 text-base tracking-normal">PIN</span>}
          </span>
        </div>
        {error && <p className="text-red-400 text-sm text-center mb-3">{error}</p>}
        <div className="grid grid-cols-3 gap-3">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => (
            <button
              key={n}
              onClick={() => append(String(n))}
              className="bg-gray-700 text-white text-xl py-3 rounded-lg hover:bg-gray-600 transition-colors"
            >
              {n}
            </button>
          ))}
          <button onClick={() => setPin('')} className="bg-gray-700 text-gray-300 text-sm py-3 rounded-lg hover:bg-gray-600">지움</button>
          <button onClick={() => append('0')} className="bg-gray-700 text-white text-xl py-3 rounded-lg hover:bg-gray-600">0</button>
          <button onClick={submit} className="bg-blue-500 text-white text-sm py-3 rounded-lg hover:bg-blue-600">확인</button>
        </div>
      </div>
    </div>
  );
}

function StatusSelect({ value, onChange }) {
  return (
    <select
      value={value || ''}
      onChange={e => onChange(e.target.value)}
      className="border rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
    >
      <option value="" disabled>선택</option>
      {STATUS_GROUPS.map(g => (
        <optgroup key={g.label} label={g.label}>
          {g.options.map(s => <option key={s} value={s}>{s}</option>)}
        </optgroup>
      ))}
    </select>
  );
}

export default function PeriodCheck() {
  const [pin, setPin] = useState(null);
  const [teacher, setTeacher] = useState(null);
  const [period, setPeriod] = useState(1);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [savedId, setSavedId] = useState(null);

  const today = new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });

  const loadStudents = useCallback(() => {
    if (!pin) return;
    setLoading(true);
    axios.get(`/api/periods?period=${period}`)
      .then(res => setStudents(res.data))
      .finally(() => setLoading(false));
  }, [pin, period]);

  useEffect(() => { loadStudents(); }, [loadStudents]);

  async function setStatus(student, status, checkedOut) {
    const res = await axios.post('/api/periods/checkin', {
      pin, student_id: student.id, period, status, checked_out_at: checkedOut,
    });
    setStudents(prev => prev.map(s => s.id === student.id
      ? { ...s, status: res.data.status, checked_out_at: res.data.checked_out_at, checked_by: teacher.name }
      : s));
    setSavedId(student.id);
    setTimeout(() => setSavedId(null), 1200);
  }

  if (!pin) {
    return <PinScreen onAuth={(p, t) => { setPin(p); setTeacher(t); }} />;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm px-4 md:px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-gray-800">
              {teacher.subject} · {teacher.name} 선생님
            </h1>
            <p className="text-xs text-gray-500">{today}</p>
          </div>
          <button
            onClick={() => { setPin(null); setTeacher(null); setStudents([]); }}
            className="text-sm bg-gray-100 text-gray-600 px-3 py-1.5 rounded-lg hover:bg-gray-200 transition-colors"
          >
            PIN 재입력
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-4 md:p-6">
        {/* 교시 선택 */}
        <div className="flex gap-2 mb-4 overflow-x-auto">
          {PERIODS.map(p => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${period === p ? 'bg-blue-500 text-white' : 'bg-white text-gray-600 border hover:bg-gray-50'}`}
            >
              {p}교시
            </button>
          ))}
        </div>

        <div className="bg-white rounded-xl shadow-sm divide-y">
          {loading ? (
            <div className="py-12 text-center text-gray-400">불러오는 중...</div>
          ) : students.map(s => (
            <div key={s.id} className="flex items-center gap-3 p-4">
              <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold text-sm shrink-0">
                {s.number}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-gray-800">{s.name}</span>
                  {s.is_consignment ? <span className="text-xs text-purple-600 bg-purple-50 px-1 rounded">위탁</span> : null}
                  {s.status && (
                    <span className={`text-xs px-2 py-0.5 rounded-full ${statusColor(s.status)}`}>{s.status}</span>
                  )}
                  {savedId === s.id && <span className="text-green-600 text-xs">✓ 저장됨</span>}
                </div>
                {s.checked_by && <p className="text-xs text-gray-400 mt-0.5">체크: {s.checked_by} 선생님</p>}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {EARLY_LEAVE_STATUSES.includes(s.status) && (
                  <input
                    type="time"
                    value={s.checked_out_at || ''}
                    onChange={e => setStatus(s, s.status, e.target.value)}
                    className="border rounded px-2 py-1 text-sm w-28 focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                )}
                <StatusSelect value={s.status} onChange={st => setStatus(s, st)} />
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
