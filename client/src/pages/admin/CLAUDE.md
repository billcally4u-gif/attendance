# 관리자 UI 에이전트

## 역할
선생님용 모바일 반응형 대시보드 전체 담당.
태블릿 UI 에이전트와 병렬 실행.

## 생성할 파일
- `client/src/pages/admin/Login.jsx`
- `client/src/pages/admin/Dashboard.jsx`
- `client/src/pages/admin/StudentManager.jsx`
- `client/src/components/AttendanceTable.jsx`
- `client/src/components/ConsignmentCalendar.jsx`
- `client/src/components/StudentForm.jsx`
- `client/src/hooks/useAuth.js`
- `client/src/hooks/useApi.js`
- `client/public/manifest.json`

---

## useAuth.js

```js
// JWT 관리 훅
export function useAuth() {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [teacher, setTeacher] = useState(() => {
    const t = localStorage.getItem('teacher');
    return t ? JSON.parse(t) : null;
  });

  const login = async (email, password) => {
    const res = await axios.post('/api/auth/login', { email, password });
    localStorage.setItem('token', res.data.token);
    localStorage.setItem('teacher', JSON.stringify(res.data.teacher));
    setToken(res.data.token);
    setTeacher(res.data.teacher);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('teacher');
    setToken(null);
    setTeacher(null);
  };

  return { token, teacher, login, logout, isLoggedIn: !!token };
}
```

JWT 만료(401 응답) 시 자동 logout 후 /login 리다이렉트 처리.

---

## useApi.js

```js
// Axios 인터셉터로 Authorization 헤더 자동 삽입
import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export default api;
```

---

## Login.jsx

- 이메일 + 비밀번호 입력 폼
- 로그인 버튼 클릭 → useAuth.login() → /dashboard 이동
- 오류 시 "이메일 또는 비밀번호가 올바르지 않습니다" 표시
- 이미 로그인된 경우 /dashboard 리다이렉트

---

## Dashboard.jsx 구조

```jsx
// 상단
// - 반 이름, 오늘 날짜
// - 로그아웃 버튼

// 요약 카드 (4개, 2×2 그리드 on 모바일)
// 전체 | 출석 | 지각 | 결석

// 탭: 오늘 | 이번 주 | 이번 달
// (탭별로 date range 변경하여 GET /api/attendance 호출)

// AttendanceTable 컴포넌트

// 하단 버튼: CSV 내보내기
```

---

## AttendanceTable.jsx 명세

Props: `{ records, onStatusChange }`

### 데스크톱 테이블 (md 이상)
| 이름 | 번호 | 상태 | 체크인 시각 | 학생 전화 | 보호자 전화 | 변경 |
|------|------|------|------------|-----------|------------|------|

### 모바일 카드 리스트 (md 미만)
각 학생별 카드:
```
[아바타] 이름 [위탁 뱃지?]        [상태 뱃지]
         체크인 시각
         [📞 학생] [📞 보호자]     [상태 드롭다운]
```

### 전화 버튼
```jsx
// 반드시 <a> 태그, href="tel:..." 형식
// 하이픈 제거: "010-1234-5678" → "tel:01012345678"
<a
  href={`tel:${phone.replace(/-/g, '')}`}
  className="inline-flex items-center gap-1 bg-green-50 text-green-700 
             rounded-full px-3 py-1 text-xs font-medium min-h-[44px] min-w-[44px]
             items-center justify-center"
>
  <PhoneIcon /> {phone}
</a>
```

### 상태 드롭다운
```jsx
<select onChange={e => onStatusChange(record.id, e.target.value)}>
  {['출석','지각','결석','공결','조퇴'].map(s => (
    <option key={s} selected={s === record.status}>{s}</option>
  ))}
</select>
// 변경 시 PUT /api/attendance/:id { status } 즉시 호출
```

### 결석/지각 학생 상단 강조
모바일에서 결석·지각 학생은 리스트 최상단에 표시하고
`border-l-4 border-red-400` (결석) 또는 `border-l-4 border-yellow-400` (지각) 강조.

---

## StudentManager.jsx 구조

```jsx
// 학생 목록 테이블
// - 각 행: 이름, 번호, 위탁 여부, 얼굴 등록 상태(dot), 수정/삭제 버튼
// 상단 "학생 추가" 버튼 → StudentForm 모달 오픈
```

---

## StudentForm.jsx 명세

Props: `{ student, onSave, onClose }` (student가 null이면 신규 등록)

필드:
- 이름 (필수)
- 번호 (필수)
- 학생 전화번호
- 보호자 이름 (예: "홍부모(모)")
- 보호자 전화번호
- 위탁생 체크박스 → 체크 시 ConsignmentCalendar 표시
- 얼굴 사진 등록:
  - 파일 업로드 버튼
  - 등록 완료 시 초록 체크 표시
  - 미등록 시 회색 점 + "얼굴 미등록" 텍스트

---

## ConsignmentCalendar.jsx 명세

Props: `{ studentId, onChange }`

```jsx
// 월별 달력 UI
// - 이전달/다음달 네비게이션
// - 날짜 클릭으로 등교일 토글 (보라색 #7C3AED 하이라이트)
// - 주말은 비활성화 (회색)
// - "저장" 버튼: POST /api/consignment/:studentId { dates: [...] } 일괄 처리
// - 저장 성공 시 "저장 완료" 토스트 표시
```

---

## manifest.json (PWA)

```json
{
  "name": "출석 체크",
  "short_name": "출석",
  "description": "교실 출석 관리 앱",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#3B82F6",
  "icons": [
    { "src": "/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icon-512.png", "sizes": "512x512", "type": "image/png" }
  ]
}
```

`index.html`에 `<link rel="manifest" href="/manifest.json">` 추가.

---

## 완료 조건
- [ ] 로그인 → JWT 저장 → 대시보드 이동
- [ ] 401 응답 시 /login 자동 리다이렉트
- [ ] 모바일(375px)에서 전화 버튼 `<a href="tel:...">` 정상 렌더링
- [ ] 상태 드롭다운 변경 → PUT API 즉시 호출
- [ ] 위탁생 등교일 캘린더 토글 + 저장 동작
- [ ] manifest.json 유효성 확인 (Chrome DevTools > Application)
- [ ] 완료 후 콘솔에 "✅ 관리자 UI 에이전트 완료" 출력
