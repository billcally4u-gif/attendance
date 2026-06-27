# 백엔드 에이전트

## 역할
Express REST API 전체, JWT 인증, 출결 판단 로직, 자정 배치 작업 담당.
DB 에이전트 완료 후 얼굴인식 에이전트와 병렬로 실행.

## 생성할 파일
- `src/app.js`
- `src/cron.js`
- `src/routes/auth.js`
- `src/routes/students.js`
- `src/routes/attendance.js`
- `src/routes/consignment.js`
- `src/middleware/auth.js`
- `src/services/attendanceService.js`
- `.env.example`
- `package.json` (루트)

---

## package.json

```json
{
  "name": "attendance-app",
  "version": "1.0.0",
  "scripts": {
    "dev": "node --watch src/app.js",
    "start": "node src/app.js",
    "seed": "node src/db/seed.js",
    "test": "jest --runInBand"
  },
  "dependencies": {
    "bcrypt": "^5.1.1",
    "better-sqlite3": "^9.4.3",
    "cors": "^2.8.5",
    "dotenv": "^16.4.5",
    "express": "^4.18.3",
    "jsonwebtoken": "^9.0.2",
    "node-cron": "^3.0.3"
  },
  "devDependencies": {
    "jest": "^29.7.0",
    "supertest": "^7.0.0"
  }
}
```

---

## app.js

```js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/auth',         require('./routes/auth'));
app.use('/api/students',     require('./routes/students'));
app.use('/api/attendance',   require('./routes/attendance'));
app.use('/api/consignment',  require('./routes/consignment'));

app.get('/api/health', (_, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`서버 실행: http://localhost:${PORT}`));

module.exports = app;
```

---

## middleware/auth.js

JWT Bearer 토큰 검증. 유효하지 않으면 401 반환.
`req.teacher`에 `{ id, email, class_name }` 저장.

---

## routes/auth.js

### POST /api/auth/login
- body: `{ email, password }`
- bcrypt.compare 후 JWT 발급 (만료: 12h)
- 응답: `{ token, teacher: { id, name, class_name } }`

---

## routes/students.js

모든 엔드포인트 JWT 필수.

| 메서드 | 경로 | 동작 |
|--------|------|------|
| GET    | /    | 내 반(teacher_id) 학생 전체 반환. face_encoding 포함 |
| POST   | /    | 학생 등록 |
| PUT    | /:id | 정보 수정 |
| DELETE | /:id | 삭제 |
| PUT    | /:id/face | face_encoding JSON 문자열 업데이트 |

---

## routes/attendance.js

| 메서드 | 경로 | 인증 | 동작 |
|--------|------|------|------|
| GET    | /    | JWT  | `?date=YYYY-MM-DD` 날짜별 출결 목록 |
| POST   | /checkin | 없음 | 태블릿 체크인. body: `{ student_id }` |
| PUT    | /:id | JWT  | 수동 수정. body: `{ status, note }` → is_manual: 1 저장 |
| GET    | /export | JWT | `?from=&to=` CSV 다운로드 |

---

## services/attendanceService.js (핵심 로직)

```js
const db = require('../db/db');

function getStatus(checkinTime, classStartTime, lateThresholdMin) {
  const [ch, cm] = checkinTime.split(':').map(Number);
  const [sh, sm] = classStartTime.split(':').map(Number);
  const diff = (ch * 60 + cm) - (sh * 60 + sm);
  if (diff <= 0) return '출석';
  if (diff <= lateThresholdMin) return '지각';
  return '지각';
}

function processCheckin(studentId) {
  const student = db.prepare('SELECT * FROM students WHERE id = ?').get(studentId);
  if (!student) throw new Error('학생 없음');

  const today = new Date().toISOString().slice(0, 10);
  const now   = new Date().toTimeString().slice(0, 8);

  // 이미 체크인한 경우
  const existing = db.prepare(
    'SELECT * FROM attendance_records WHERE student_id = ? AND date = ?'
  ).get(studentId, today);
  if (existing && existing.status !== '외부출석') return existing;

  let status;
  if (student.is_consignment) {
    const schedule = db.prepare(
      'SELECT 1 FROM consignment_schedules WHERE student_id = ? AND attend_date = ?'
    ).get(studentId, today);
    if (!schedule) {
      status = '외부출석';
    } else {
      status = getStatus(now, process.env.CLASS_START_TIME || '08:50',
                         Number(process.env.LATE_THRESHOLD_MIN) || 10);
    }
  } else {
    status = getStatus(now, process.env.CLASS_START_TIME || '08:50',
                       Number(process.env.LATE_THRESHOLD_MIN) || 10);
  }

  const checkedInAt = status === '외부출석' ? null : now;
  db.prepare(`
    INSERT INTO attendance_records (student_id, date, status, checked_in_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(student_id, date) DO UPDATE SET status=excluded.status, checked_in_at=excluded.checked_in_at
  `).run(studentId, today, status, checkedInAt);

  return { studentId, date: today, status, checked_in_at: checkedInAt };
}

function runMidnightBatch() {
  const today = new Date().toISOString().slice(0, 10);
  const students = db.prepare('SELECT * FROM students').all();

  for (const s of students) {
    const existing = db.prepare(
      'SELECT 1 FROM attendance_records WHERE student_id = ? AND date = ?'
    ).get(s.id, today);
    if (existing) continue;

    let status = '결석';
    if (s.is_consignment) {
      const schedule = db.prepare(
        'SELECT 1 FROM consignment_schedules WHERE student_id = ? AND attend_date = ?'
      ).get(s.id, today);
      if (!schedule) status = '외부출석';
    }

    db.prepare(
      'INSERT OR IGNORE INTO attendance_records (student_id, date, status) VALUES (?, ?, ?)'
    ).run(s.id, today, status);
  }
  console.log(`[배치] ${today} 미처리 학생 결석/외부출석 처리 완료`);
}

module.exports = { processCheckin, runMidnightBatch, getStatus };
```

---

## cron.js

```js
require('dotenv').config();
const cron = require('node-cron');
const { runMidnightBatch } = require('./services/attendanceService');

// 매일 00:01 실행
cron.schedule('1 0 * * *', () => {
  console.log('[CRON] 자정 배치 시작');
  runMidnightBatch();
});

console.log('[CRON] 자정 배치 스케줄러 실행 중');
```

---

## routes/consignment.js

JWT 필수.

| 메서드 | 경로 | 동작 |
|--------|------|------|
| GET    | /:studentId | 등교일 목록 반환 (날짜 배열) |
| POST   | /:studentId | body: `{ dates: ['2026-06-05', ...] }` 일괄 추가 (upsert) |
| DELETE | /:studentId/:date | 특정 날짜 삭제 |

---

## .env.example

```
PORT=3001
JWT_SECRET=change-this-secret
CLASS_START_TIME=08:50
LATE_THRESHOLD_MIN=10
DB_PATH=./attendance.db
```

---

## 완료 조건
- [ ] `npm install` 후 `npm run dev` 실행 시 오류 없음
- [ ] `GET /api/health` → `{ ok: true }`
- [ ] `POST /api/auth/login` teacher@school.kr / test1234 → JWT 반환
- [ ] JWT 없이 `GET /api/students` → 401
- [ ] `POST /api/attendance/checkin` → 출결 상태 반환
- [ ] 완료 후 콘솔에 "✅ 백엔드 에이전트 완료" 출력
