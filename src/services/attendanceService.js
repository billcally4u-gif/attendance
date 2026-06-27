const db = require('../db/db');

// 설정값을 DB(settings 테이블)에서 읽고, 없으면 환경변수 → 기본값 순으로 폴백
function getSetting(key, fallback) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

function getClassStartTime() {
  return getSetting('class_start_time', process.env.CLASS_START_TIME || '08:50');
}

function getLateThresholdMin() {
  return Number(getSetting('late_threshold_min', process.env.LATE_THRESHOLD_MIN || 10));
}

function getStatus(checkinTime, classStartTime, lateThresholdMin) {
  const [ch, cm] = checkinTime.split(':').map(Number);
  const [sh, sm] = classStartTime.split(':').map(Number);
  const diff = (ch * 60 + cm) - (sh * 60 + sm);
  if (diff <= 0) return '출석';
  return '지각';
}

function processCheckin(studentId) {
  const student = db.prepare('SELECT * FROM students WHERE id = ?').get(studentId);
  if (!student) throw new Error('학생 없음');

  const today = new Date().toISOString().slice(0, 10);
  const now   = new Date().toTimeString().slice(0, 8);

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
      status = getStatus(now, getClassStartTime(), getLateThresholdMin());
    }
  } else {
    status = getStatus(now, getClassStartTime(), getLateThresholdMin());
  }

  const checkedInAt = status === '외부출석' ? null : now;
  db.prepare(`
    INSERT INTO attendance_records (student_id, date, status, checked_in_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(student_id, date) DO UPDATE SET status=excluded.status, checked_in_at=excluded.checked_in_at
  `).run(studentId, today, status, checkedInAt);

  return db.prepare('SELECT * FROM attendance_records WHERE student_id = ? AND date = ?').get(studentId, today);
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

module.exports = {
  processCheckin, runMidnightBatch, getStatus,
  getSetting, getClassStartTime, getLateThresholdMin,
};
