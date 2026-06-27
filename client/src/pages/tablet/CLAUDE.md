# 태블릿 UI 에이전트

## 역할
교실 입구 태블릿에 항상 켜져 있는 학생용 출석 체크 React 화면 담당.
백엔드 에이전트 완료 후 관리자 UI 에이전트와 병렬 실행.

## 생성할 파일
- `client/src/pages/tablet/TabletApp.jsx`
- `client/src/components/StudentGrid.jsx`
- `client/src/components/CameraView.jsx`
- `client/src/components/ResultFeedback.jsx`
- `client/src/main.jsx`
- `client/index.html`
- `client/tailwind.config.js`
- `client/postcss.config.js`

---

## TabletApp.jsx 구조

```jsx
// 전체 흐름
// 1. 앱 마운트 시 학생 목록 로드 + face-api 모델 로드
// 2. 학생 그리드 표시
// 3. 학생 클릭 → selectedStudent 상태 업데이트
// 4. CameraView에서 얼굴 인식 → checkin API 호출
// 5. ResultFeedback 2.5초 표시 → 복귀
// 6. 60초 무조작 시 화면 보호기

export default function TabletApp() {
  const [students, setStudents] = useState([]);
  const [attendanceMap, setAttendanceMap] = useState({}); // { studentId: status }
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [feedback, setFeedback] = useState(null); // { status, name }
  const [isScreensaver, setIsScreensaver] = useState(false);
  const [consignmentToday, setConsignmentToday] = useState(new Set()); // 오늘 등교일인 위탁생 id 집합
  // ...
}
```

---

## StudentGrid.jsx 명세

Props: `{ students, attendanceMap, consignmentToday, onSelect, selectedId }`

학생 카드 상태별 스타일:
| 상태 | 배경 | 텍스트 |
|------|------|--------|
| 출석 | `bg-green-50 border-green-300` | `text-green-700` |
| 지각 | `bg-yellow-50 border-yellow-300` | `text-yellow-700` |
| 결석 | `bg-red-50 border-red-300` | `text-red-600` |
| 미확인 | `bg-white border-gray-200` | `text-gray-700` |
| 위탁(비등교) | `bg-gray-100 border-gray-200 opacity-40 cursor-not-allowed` | `text-gray-400` |
| 위탁(등교일) | 일반 카드 + `"위탁 등교일"` 보라 뱃지 |
| 선택됨 | `ring-2 ring-blue-400` |

카드 내용:
```jsx
<div>이름 이니셜 아바타 (원형)</div>
<div>학생 이름</div>
<div>상태 텍스트 or 뱃지</div>
```

---

## CameraView.jsx 명세

Props: `{ student, onSuccess, onCancel }`

```jsx
// 구성 요소
// 1. 선택된 학생 이름 표시
// 2. <video> 태그 (원형 클립, 320×320)
// 3. 얼굴 인식 중 초록 점선 링 애니메이션
// 4. "얼굴 인식으로 출석" 버튼
// 5. "취소" 버튼
// 6. 수업 시작·지각 기준 시간 안내

// useCamera, useFaceMatch 훅 사용
// student.face_encoding이 null이면 "얼굴이 등록되지 않은 학생입니다" 표시
```

---

## ResultFeedback.jsx 명세

Props: `{ result }` — `result`: `'출석' | '지각' | '외부출석' | 'failure' | null`

```jsx
// 출석: 초록 배경 + 체크 아이콘 + "출석 완료"
// 지각: 노란 배경 + 시계 아이콘 + "지각 처리"
// failure: 빨간 배경 + X 아이콘 + "인식 실패, 다시 시도해주세요"
// 2.5초 후 부모에서 null로 초기화
```

---

## 화면 보호기

```jsx
// 60초 무조작 → isScreensaver = true
// 화면: 검은 배경, 반 이름 + 현재 시각 (흰 텍스트, 가운데 정렬)
// 화면 클릭/터치 시 즉시 해제
useEffect(() => {
  const reset = () => { setIsScreensaver(false); clearTimeout(timer); startTimer(); };
  const startTimer = () => { timer = setTimeout(() => setIsScreensaver(true), 60000); };
  // mousemove, touchstart, click 이벤트에 reset 등록
}, []);
```

---

## API 호출

```js
// 앱 시작 시
GET /api/students          → 학생 목록 + face_encoding
GET /api/attendance?date=오늘 → 기존 출결 상태

// 위탁생 오늘 등교 여부 (위탁생 각각)
GET /api/consignment/:id   → attend_date 배열 → 오늘 날짜 포함 여부 확인

// 체크인 (인증 헤더 불필요)
POST /api/attendance/checkin  body: { student_id }
```

---

## main.jsx

```jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import TabletApp from './pages/tablet/TabletApp';
import Login from './pages/admin/Login';
import Dashboard from './pages/admin/Dashboard';
import StudentManager from './pages/admin/StudentManager';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <Routes>
      <Route path="/"            element={<TabletApp />} />
      <Route path="/login"       element={<Login />} />
      <Route path="/dashboard"   element={<Dashboard />} />
      <Route path="/students"    element={<StudentManager />} />
    </Routes>
  </BrowserRouter>
);
```

---

## 완료 조건
- [ ] 학생 그리드 렌더링 확인 (4열)
- [ ] 위탁생 비등교일 카드 비활성화 확인
- [ ] 학생 선택 → CameraView 전환 동작
- [ ] ResultFeedback 2.5초 표시 후 복귀
- [ ] 60초 화면 보호기 동작
- [ ] 태블릿(1024px 이상) 레이아웃 깨짐 없음
- [ ] 완료 후 콘솔에 "✅ 태블릿 UI 에이전트 완료" 출력
