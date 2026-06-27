const express = require('express');
const router = express.Router();
const db = require('../db/db');
const { ATTENDANCE_STATUSES, EARLY_LEAVE_STATUSES } = require('../constants/attendance');

// 모두 공용 화면용 공개 엔드포인트 (JWT 불필요, 교과 선생님 PIN으로 인증)

// PIN으로 교과 선생님 인증 → 과목·이름 반환
router.post('/auth', (req, res) => {
  const { pin } = req.body;
  if (!pin) return res.status(400).json({ error: 'PIN을 입력해주세요.' });

  const teacher = db.prepare('SELECT id, name, subject FROM subject_teachers WHERE pin = ?').get(String(pin));
  if (!teacher) return res.status(401).json({ error: '등록되지 않은 PIN입니다.' });

  res.json(teacher);
});

// 특정 날짜·교시의 학생별 출결 목록 (번호순)
router.get('/', (req, res) => {
  const date = req.query.date || new Date().toISOString().slice(0, 10);
  const period = Number(req.query.period);
  if (!period) return res.status(400).json({ error: '교시(period)가 필요합니다.' });

  const rows = db.prepare(`
    SELECT
      s.id, s.name, s.number, s.is_consignment,
      pa.status         AS status,
      pa.note           AS note,
      pa.checked_out_at AS checked_out_at,
      st.name           AS checked_by
    FROM students s
    LEFT JOIN period_attendance pa
      ON pa.student_id = s.id AND pa.date = ? AND pa.period = ?
    LEFT JOIN subject_teachers st
      ON pa.subject_teacher_id = st.id
    ORDER BY s.number
  `).all(date, period);

  res.json(rows);
});

// 교시별 출결 체크/수정 (PIN 인증)
router.post('/checkin', (req, res) => {
  const { pin, student_id, period, status, note, checked_out_at } = req.body;

  const teacher = db.prepare('SELECT id FROM subject_teachers WHERE pin = ?').get(String(pin || ''));
  if (!teacher) return res.status(401).json({ error: '등록되지 않은 PIN입니다.' });

  if (!student_id || !period || !status) {
    return res.status(400).json({ error: 'student_id, period, status가 필요합니다.' });
  }
  if (!ATTENDANCE_STATUSES.includes(status)) {
    return res.status(400).json({ error: '유효하지 않은 출결 상태입니다.' });
  }

  const student = db.prepare('SELECT id FROM students WHERE id = ?').get(student_id);
  if (!student) return res.status(404).json({ error: '학생을 찾을 수 없습니다.' });

  const date = new Date().toISOString().slice(0, 10);
  const checkedOut = EARLY_LEAVE_STATUSES.includes(status) ? (checked_out_at || null) : null;

  db.prepare(`
    INSERT INTO period_attendance (student_id, date, period, status, subject_teacher_id, note, checked_out_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(student_id, date, period) DO UPDATE SET
      status = excluded.status,
      subject_teacher_id = excluded.subject_teacher_id,
      note = excluded.note,
      checked_out_at = excluded.checked_out_at,
      updated_at = CURRENT_TIMESTAMP
  `).run(student_id, date, period, status, teacher.id, note || null, checkedOut);

  const saved = db.prepare(
    'SELECT * FROM period_attendance WHERE student_id = ? AND date = ? AND period = ?'
  ).get(student_id, date, period);

  res.json(saved);
});

module.exports = router;
