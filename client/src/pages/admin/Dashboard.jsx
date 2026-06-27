import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import api from '../../hooks/useApi';
import AttendanceTable from '../../components/AttendanceTable';

function getDateRange(tab) {
  const today = new Date();
  const fmt = d => d.toISOString().slice(0, 10);

  if (tab === '오늘') {
    const t = fmt(today);
    return { from: t, to: t };
  }
  if (tab === '이번 주') {
    const mon = new Date(today);
    mon.setDate(today.getDate() - today.getDay() + 1);
    return { from: fmt(mon), to: fmt(today) };
  }
  // 이번 달
  const first = new Date(today.getFullYear(), today.getMonth(), 1);
  return { from: fmt(first), to: fmt(today) };
}

export default function Dashboard() {
  const { teacher, logout, isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('오늘');
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState({ class_start_time: '', late_threshold_min: '' });
  const [settingsSaved, setSettingsSaved] = useState(false);

  useEffect(() => {
    if (!isLoggedIn) navigate('/login', { replace: true });
  }, [isLoggedIn, navigate]);

  useEffect(() => {
    if (!isLoggedIn) return;
    const { from, to } = getDateRange(tab);
    setLoading(true);
    api.get(`/attendance?date=${from}`).then(res => {
      setRecords(res.data);
    }).finally(() => setLoading(false));
  }, [tab, isLoggedIn]);

  useEffect(() => {
    if (!isLoggedIn) return;
    api.get('/settings').then(res => setSettings({
      class_start_time: res.data.class_start_time,
      late_threshold_min: String(res.data.late_threshold_min),
    })).catch(() => {});
  }, [isLoggedIn]);

  // AttendanceTable에서 갱신된 레코드 전체를 받아 병합
  function handleStatusChange(updated) {
    setRecords(prev => prev.map(r => r.id === updated.id ? { ...r, ...updated } : r));
  }

  async function saveSettings() {
    const res = await api.put('/settings', {
      class_start_time: settings.class_start_time,
      late_threshold_min: Number(settings.late_threshold_min),
    });
    setSettings({
      class_start_time: res.data.class_start_time,
      late_threshold_min: String(res.data.late_threshold_min),
    });
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 2000);
  }

  async function handleExport() {
    const { from, to } = getDateRange(tab);
    const res = await api.get(`/attendance/export?from=${from}&to=${to}`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance_${from}_${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const summary = {
    전체: records.length,
    출석: records.filter(r => r.status === '출석').length,
    지각: records.filter(r => r.status && r.status.includes('지각')).length,
    결석: records.filter(r => r.status && r.status.includes('결석')).length,
  };

  const today = new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm px-4 md:px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-gray-800">{teacher?.class_name || '출석 관리'}</h1>
            <p className="text-xs text-gray-500">{today}</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowSettings(v => !v)}
              className="text-sm text-blue-600 hover:underline"
            >
              ⚙ 설정
            </button>
            <button
              onClick={() => navigate('/period')}
              className="text-sm text-blue-600 hover:underline"
            >
              교시별 체크
            </button>
            <button
              onClick={() => navigate('/students')}
              className="text-sm text-blue-600 hover:underline"
            >
              학생 관리
            </button>
            <button
              onClick={() => { logout(); navigate('/login', { replace: true }); }}
              className="text-sm bg-gray-100 text-gray-600 px-3 py-1.5 rounded-lg hover:bg-gray-200 transition-colors"
            >
              로그아웃
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 md:p-6">
        {showSettings && (
          <div className="bg-white rounded-xl shadow-sm p-4 md:p-6 mb-6">
            <h2 className="text-base font-bold text-gray-800 mb-1">출결 기준 설정</h2>
            <p className="text-xs text-gray-500 mb-4">태블릿 체크인 시 출석/지각 판정에 사용됩니다.</p>
            <div className="flex flex-wrap items-end gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">출석 시간 (이 시각 이후 = 지각)</label>
                <input
                  type="time"
                  value={settings.class_start_time}
                  onChange={e => setSettings(s => ({ ...s, class_start_time: e.target.value }))}
                  className="border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">지각 기준 (분)</label>
                <input
                  type="number"
                  min="0"
                  value={settings.late_threshold_min}
                  onChange={e => setSettings(s => ({ ...s, late_threshold_min: e.target.value }))}
                  className="border rounded-lg px-3 py-2 text-sm w-28 focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>
              <button
                onClick={saveSettings}
                className="bg-blue-500 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-blue-600 transition-colors"
              >
                저장
              </button>
              {settingsSaved && <span className="text-green-600 text-sm font-medium">저장 완료</span>}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {Object.entries(summary).map(([label, count]) => (
            <div key={label} className="bg-white rounded-xl shadow-sm p-4 text-center">
              <p className="text-2xl font-bold text-gray-800">{count}</p>
              <p className="text-sm text-gray-500 mt-1">{label}</p>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="flex border-b">
            {['오늘', '이번 주', '이번 달'].map(t => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 py-3 text-sm font-medium transition-colors ${tab === t ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
              >
                {t}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="py-12 text-center text-gray-400">불러오는 중...</div>
          ) : records.length === 0 ? (
            <div className="py-12 text-center text-gray-400">출결 기록이 없습니다.</div>
          ) : (
            <AttendanceTable records={records} onStatusChange={handleStatusChange} />
          )}

          <div className="p-4 border-t">
            <button
              onClick={handleExport}
              className="w-full md:w-auto bg-green-500 text-white px-6 py-2.5 rounded-xl text-sm font-medium hover:bg-green-600 transition-colors"
            >
              CSV 내보내기
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
