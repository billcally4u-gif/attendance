# DB 에이전트

## 역할
SQLite 스키마 생성, 마이그레이션, 시드 데이터 담당. 이 작업이 완료되어야 백엔드·얼굴인식 에이전트가 시작된다.

## 생성할 파일
- `src/db/schema.sql`
- `src/db/db.js`
- `src/db/seed.js`

## 즉시 시작
파일을 순서대로 생성하고 `node src/db/seed.js`로 검증 후 완료 보고.

---

## schema.sql 명세

```sql
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS teachers (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL,
  email         TEXT    UNIQUE NOT NULL,
  password_hash TEXT    NOT NULL,
  class_name    TEXT    NOT NULL,
  phone         TEXT,
  created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS students (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  teacher_id       INTEGER NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  name             TEXT    NOT NULL,
  number           INTEGER NOT NULL,
  student_phone    TEXT,
  guardian_name    TEXT,
  guardian_phone   TEXT,
  face_encoding    TEXT,
  is_consignment   INTEGER DEFAULT 0 CHECK(is_consignment IN (0,1)),
  created_at       DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(teacher_id, number)
);

CREATE TABLE IF NOT EXISTS attendance_records (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id    INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  date          DATE    NOT NULL,
  status        TEXT    NOT NULL CHECK(status IN ('출석','지각','결석','공결','조퇴','외부출석')),
  checked_in_at TIME,
  note          TEXT,
  is_manual     INTEGER DEFAULT 0 CHECK(is_manual IN (0,1)),
  updated_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(student_id, date)
);

CREATE TABLE IF NOT EXISTS consignment_schedules (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id   INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  attend_date  DATE    NOT NULL,
  UNIQUE(student_id, attend_date)
);

CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON attendance_records(student_id, date);
CREATE INDEX IF NOT EXISTS idx_attendance_date         ON attendance_records(date);
CREATE INDEX IF NOT EXISTS idx_consignment_student     ON consignment_schedules(student_id, attend_date);
```

---

## db.js 명세

```js
// src/db/db.js
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dbPath = process.env.DB_PATH || path.join(__dirname, '../../attendance.db');
const db = new Database(dbPath);

// 스키마 자동 적용
const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
db.exec(schema);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

module.exports = db;
```

---

## seed.js 명세

다음 데이터를 삽입한다:

**선생님 1명**
- name: "김선생", email: "teacher@school.kr", password: bcrypt("test1234"), class_name: "1학년 3반"

**학생 12명** (teacher_id: 1, 번호 1~12)
- 1~10번: 일반 학생 (is_consignment: 0)
- 11번: 위탁생 (is_consignment: 1), guardian_name: "이부모(모)"
- 12번: 위탁생 (is_consignment: 1), guardian_name: "박부모(부)"

이름 예시: 김민준, 이서연, 박지호, 최수아, 정우진, 강하은, 윤도현, 임나연, 한승민, 오지원, 신채원(위탁), 배준혁(위탁)

**위탁생 등교일** (이번 달 기준, 오늘 포함 5일)

**오늘 출결 샘플** (student_id 1~8, 다양한 상태 혼합)

---

## 완료 조건
- [ ] `node src/db/seed.js` 실행 시 오류 없음
- [ ] 테이블 4개 생성 확인
- [ ] 학생 12명, 선생님 1명 데이터 확인
- [ ] 완료 후 콘솔에 "✅ DB 에이전트 완료" 출력
