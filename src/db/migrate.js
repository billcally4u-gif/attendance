// attendance_records 테이블을 새 스키마(checked_out_at 컬럼 + 확장된 상태 CHECK)로
// 재구성하는 마이그레이션. 기존 데이터는 보존한다. 여러 번 실행해도 안전(idempotent).
require('dotenv').config();
const db = require('./db');

const cols = db.prepare('PRAGMA table_info(attendance_records)').all().map(c => c.name);

if (cols.includes('checked_out_at')) {
  console.log('이미 최신 스키마입니다. 마이그레이션 불필요.');
  process.exit(0);
}

const migrate = db.transaction(() => {
  db.exec('PRAGMA foreign_keys = OFF');

  db.exec(`
    CREATE TABLE attendance_records_new (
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
    )
  `);

  db.exec(`
    INSERT INTO attendance_records_new
      (id, student_id, date, status, checked_in_at, note, is_manual, updated_at)
    SELECT id, student_id, date, status, checked_in_at, note, is_manual, updated_at
    FROM attendance_records
  `);

  db.exec('DROP TABLE attendance_records');
  db.exec('ALTER TABLE attendance_records_new RENAME TO attendance_records');

  db.exec('CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON attendance_records(student_id, date)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance_records(date)');

  db.exec('PRAGMA foreign_keys = ON');
});

migrate();
console.log('✅ attendance_records 마이그레이션 완료 (checked_out_at 추가 + 상태 확장)');
