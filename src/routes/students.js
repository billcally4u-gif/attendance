const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const db = require('../db/db');

// 태블릿 체크인 화면용 공개 엔드포인트 (인증 불필요)
// 학생 목록 + 오늘 출결 상태 + 오늘 위탁 등교 여부를 번호순으로 한 번에 반환
router.get('/tablet', (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const students = db.prepare(`
    SELECT
      s.id, s.name, s.number, s.face_encoding, s.is_consignment,
      ar.status        AS status,
      ar.checked_in_at AS checked_in_at,
      CASE WHEN cs.attend_date IS NOT NULL THEN 1 ELSE 0 END AS consignment_today
    FROM students s
    LEFT JOIN attendance_records ar
      ON ar.student_id = s.id AND ar.date = ?
    LEFT JOIN consignment_schedules cs
      ON cs.student_id = s.id AND cs.attend_date = ?
    ORDER BY s.number
  `).all(today, today);
  res.json(students);
});

router.use(auth);

router.get('/', (req, res) => {
  const students = db.prepare(
    'SELECT * FROM students WHERE teacher_id = ? ORDER BY number'
  ).all(req.teacher.id);
  res.json(students);
});

router.post('/', (req, res) => {
  const { name, number, student_phone, guardian_name, guardian_phone, is_consignment } = req.body;
  if (!name || !number) {
    return res.status(400).json({ error: '이름과 번호는 필수입니다.' });
  }

  try {
    const result = db.prepare(`
      INSERT INTO students (teacher_id, name, number, student_phone, guardian_name, guardian_phone, is_consignment)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(req.teacher.id, name, number, student_phone || null, guardian_name || null, guardian_phone || null, is_consignment ? 1 : 0);

    const student = db.prepare('SELECT * FROM students WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(student);
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return res.status(409).json({ error: '같은 번호의 학생이 이미 있습니다.' });
    }
    throw err;
  }
});

router.put('/:id', (req, res) => {
  const student = db.prepare('SELECT * FROM students WHERE id = ? AND teacher_id = ?').get(req.params.id, req.teacher.id);
  if (!student) return res.status(404).json({ error: '학생을 찾을 수 없습니다.' });

  const { name, number, student_phone, guardian_name, guardian_phone, is_consignment } = req.body;
  db.prepare(`
    UPDATE students SET name=?, number=?, student_phone=?, guardian_name=?, guardian_phone=?, is_consignment=?
    WHERE id=?
  `).run(
    name ?? student.name,
    number ?? student.number,
    student_phone !== undefined ? student_phone : student.student_phone,
    guardian_name !== undefined ? guardian_name : student.guardian_name,
    guardian_phone !== undefined ? guardian_phone : student.guardian_phone,
    is_consignment !== undefined ? (is_consignment ? 1 : 0) : student.is_consignment,
    req.params.id
  );

  res.json(db.prepare('SELECT * FROM students WHERE id = ?').get(req.params.id));
});

router.delete('/:id', (req, res) => {
  const student = db.prepare('SELECT * FROM students WHERE id = ? AND teacher_id = ?').get(req.params.id, req.teacher.id);
  if (!student) return res.status(404).json({ error: '학생을 찾을 수 없습니다.' });

  db.prepare('DELETE FROM students WHERE id = ?').run(req.params.id);
  res.json({ message: '삭제되었습니다.' });
});

router.put('/:id/face', (req, res) => {
  const student = db.prepare('SELECT * FROM students WHERE id = ? AND teacher_id = ?').get(req.params.id, req.teacher.id);
  if (!student) return res.status(404).json({ error: '학생을 찾을 수 없습니다.' });

  const { face_encoding } = req.body;
  if (!face_encoding) return res.status(400).json({ error: 'face_encoding이 필요합니다.' });

  db.prepare('UPDATE students SET face_encoding = ? WHERE id = ?').run(face_encoding, req.params.id);
  res.json({ message: '얼굴 데이터가 업데이트되었습니다.' });
});

module.exports = router;
