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
  status        TEXT    NOT NULL CHECK(status IN (
                  '출석','공결','외부출석',
                  '지각','질병지각','미인정지각','기타지각',
                  '결석','질병결석','미인정결석','기타결석',
                  '조퇴','질병조퇴','미인정조퇴','기타조퇴',
                  '출석인정결과','결과','질병결과','미인정결과','기타결과'
                )),
  checked_in_at  TIME,
  checked_out_at TIME,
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

-- 앱 설정 (출석시간, 지각기준 등) key-value 저장
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- 교과 선생님 (PIN 인증)
CREATE TABLE IF NOT EXISTS subject_teachers (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  subject    TEXT NOT NULL,
  pin        TEXT UNIQUE NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 교시별 출결 (교과 선생님이 각 수업시간에 체크)
CREATE TABLE IF NOT EXISTS period_attendance (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id         INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  date               DATE    NOT NULL,
  period             INTEGER NOT NULL,
  status             TEXT    NOT NULL CHECK(status IN (
                       '출석','공결','외부출석',
                       '지각','질병지각','미인정지각','기타지각',
                       '결석','질병결석','미인정결석','기타결석',
                       '조퇴','질병조퇴','미인정조퇴','기타조퇴',
                       '출석인정결과','결과','질병결과','미인정결과','기타결과'
                     )),
  subject_teacher_id INTEGER REFERENCES subject_teachers(id) ON DELETE SET NULL,
  note               TEXT,
  checked_out_at     TIME,
  updated_at         DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(student_id, date, period)
);

CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON attendance_records(student_id, date);
CREATE INDEX IF NOT EXISTS idx_attendance_date         ON attendance_records(date);
CREATE INDEX IF NOT EXISTS idx_consignment_student     ON consignment_schedules(student_id, attend_date);
CREATE INDEX IF NOT EXISTS idx_period_date             ON period_attendance(date, period);
CREATE INDEX IF NOT EXISTS idx_period_student          ON period_attendance(student_id, date, period);
