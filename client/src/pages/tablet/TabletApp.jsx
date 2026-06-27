import { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import StudentGrid from '../../components/StudentGrid';
import CameraView from '../../components/CameraView';
import ResultFeedback from '../../components/ResultFeedback';
import { loadFaceModels } from '../../hooks/useFaceMatch';

export default function TabletApp() {
  const [students, setStudents] = useState([]);
  const [attendanceMap, setAttendanceMap] = useState({});
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [isScreensaver, setIsScreensaver] = useState(false);
  const [consignmentToday, setConsignmentToday] = useState(new Set());
  const [className, setClassName] = useState('');
  const [currentTime, setCurrentTime] = useState(new Date());
  const timerRef = useRef(null);

  const startScreensaverTimer = useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setIsScreensaver(true), 60000);
  }, []);

  const resetScreensaver = useCallback(() => {
    setIsScreensaver(false);
    startScreensaverTimer();
  }, [startScreensaverTimer]);

  useEffect(() => {
    const events = ['mousemove', 'touchstart', 'click', 'keydown'];
    events.forEach(e => window.addEventListener(e, resetScreensaver));
    startScreensaverTimer();
    return () => {
      events.forEach(e => window.removeEventListener(e, resetScreensaver));
      clearTimeout(timerRef.current);
    };
  }, [resetScreensaver, startScreensaverTimer]);

  useEffect(() => {
    const tick = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    loadFaceModels().catch(console.error);

    // 태블릿 공개 엔드포인트: 학생 목록 + 오늘 상태 + 위탁 등교 여부 한 번에 로드
    axios.get('/api/students/tablet').then(res => {
      setStudents(res.data);

      const map = {};
      const todayConsignment = new Set();
      res.data.forEach(s => {
        if (s.status) map[s.id] = s.status;
        if (s.consignment_today) todayConsignment.add(s.id);
      });
      setAttendanceMap(map);
      setConsignmentToday(todayConsignment);
    }).catch(console.error);
  }, []);

  async function handleCheckin(studentId) {
    try {
      const res = await axios.post('/api/attendance/checkin', { student_id: studentId });
      setAttendanceMap(prev => ({ ...prev, [studentId]: res.data.status }));
      setSelectedStudent(null);
      setFeedback(res.data.status);
      setTimeout(() => setFeedback(null), 2500);
    } catch (err) {
      setSelectedStudent(null);
      setFeedback('failure');
      setTimeout(() => setFeedback(null), 2500);
    }
  }

  const formatTime = (d) => d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const formatDate = (d) => d.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });

  if (isScreensaver) {
    return (
      <div
        className="fixed inset-0 bg-black flex flex-col items-center justify-center cursor-pointer"
        onClick={resetScreensaver}
      >
        <p className="text-white text-3xl font-light mb-4">{className || '1학년 3반'}</p>
        <p className="text-white text-7xl font-thin tracking-widest">{formatTime(currentTime)}</p>
        <p className="text-gray-400 text-lg mt-4">{formatDate(currentTime)}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800">{className || '출석 체크'}</h1>
          <p className="text-sm text-gray-500">{formatDate(currentTime)}</p>
        </div>
        <p className="text-2xl font-mono text-gray-700">{formatTime(currentTime)}</p>
      </header>

      <StudentGrid
        students={students}
        attendanceMap={attendanceMap}
        consignmentToday={consignmentToday}
        onSelect={(student) => {
          // 이미 출결 처리된 학생은 다시 체크인할 수 없음
          if (attendanceMap[student.id]) return;
          setSelectedStudent(student);
        }}
        selectedId={selectedStudent?.id}
      />

      {selectedStudent && (
        <CameraView
          student={selectedStudent}
          onSuccess={handleCheckin}
          onCancel={() => setSelectedStudent(null)}
        />
      )}

      <ResultFeedback result={feedback} />
    </div>
  );
}
