import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import api from '../../hooks/useApi';
import StudentForm from '../../components/StudentForm';

export default function StudentManager() {
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const [students, setStudents] = useState([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editStudent, setEditStudent] = useState(null);

  useEffect(() => {
    if (!isLoggedIn) navigate('/login', { replace: true });
  }, [isLoggedIn, navigate]);

  function loadStudents() {
    api.get('/students').then(res => setStudents(res.data));
  }

  useEffect(() => {
    if (isLoggedIn) loadStudents();
  }, [isLoggedIn]);

  async function handleDelete(id, name) {
    if (!window.confirm(`${name} 학생을 삭제하시겠습니까?`)) return;
    await api.delete(`/students/${id}`);
    loadStudents();
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm px-4 md:px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/dashboard')} className="text-blue-600 hover:underline text-sm">
              ← 대시보드
            </button>
            <h1 className="text-lg font-bold text-gray-800">학생 관리</h1>
          </div>
          <button
            onClick={() => { setEditStudent(null); setFormOpen(true); }}
            className="bg-blue-500 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-blue-600 transition-colors"
          >
            + 학생 추가
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-4 md:p-6">
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-gray-50 text-gray-600">
                <th className="py-3 px-4 text-left">번호</th>
                <th className="py-3 px-4 text-left">이름</th>
                <th className="py-3 px-4 text-left">위탁</th>
                <th className="py-3 px-4 text-left">얼굴</th>
                <th className="py-3 px-4 text-left">관리</th>
              </tr>
            </thead>
            <tbody>
              {students.map(s => (
                <tr key={s.id} className="border-b hover:bg-gray-50">
                  <td className="py-3 px-4 text-gray-600">{s.number}</td>
                  <td className="py-3 px-4 font-medium text-gray-800">{s.name}</td>
                  <td className="py-3 px-4">
                    {s.is_consignment ? (
                      <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">위탁</span>
                    ) : (
                      <span className="text-xs text-gray-400">-</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {s.face_encoding ? (
                      <span className="text-green-500 text-sm">●</span>
                    ) : (
                      <span className="text-gray-300 text-sm">●</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex gap-2">
                      <button
                        onClick={() => { setEditStudent(s); setFormOpen(true); }}
                        className="text-xs text-blue-600 hover:underline"
                      >
                        수정
                      </button>
                      <button
                        onClick={() => handleDelete(s.id, s.name)}
                        className="text-xs text-red-500 hover:underline"
                      >
                        삭제
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>

      {formOpen && (
        <StudentForm
          student={editStudent}
          onSave={() => { loadStudents(); setFormOpen(false); }}
          onClose={() => setFormOpen(false)}
        />
      )}
    </div>
  );
}
