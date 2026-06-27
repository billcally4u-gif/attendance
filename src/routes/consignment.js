const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const db = require('../db/db');

router.use(auth);

router.get('/:studentId', (req, res) => {
  const student = db.prepare('SELECT id FROM students WHERE id = ? AND teacher_id = ?')
    .get(req.params.studentId, req.teacher.id);
  if (!student) return res.status(404).json({ error: '학생을 찾을 수 없습니다.' });

  const dates = db.prepare(
    'SELECT attend_date FROM consignment_schedules WHERE student_id = ? ORDER BY attend_date'
  ).all(req.params.studentId).map(r => r.attend_date);

  res.json(dates);
});

router.post('/:studentId', (req, res) => {
  const student = db.prepare('SELECT id FROM students WHERE id = ? AND teacher_id = ?')
    .get(req.params.studentId, req.teacher.id);
  if (!student) return res.status(404).json({ error: '학생을 찾을 수 없습니다.' });

  const { dates } = req.body;
  if (!Array.isArray(dates)) return res.status(400).json({ error: 'dates 배열이 필요합니다.' });

  const insert = db.prepare(
    'INSERT OR IGNORE INTO consignment_schedules (student_id, attend_date) VALUES (?, ?)'
  );
  const insertAll = db.transaction((datesArr) => {
    for (const d of datesArr) insert.run(req.params.studentId, d);
  });
  insertAll(dates);

  const updated = db.prepare(
    'SELECT attend_date FROM consignment_schedules WHERE student_id = ? ORDER BY attend_date'
  ).all(req.params.studentId).map(r => r.attend_date);

  res.json(updated);
});

router.delete('/:studentId/:date', (req, res) => {
  const student = db.prepare('SELECT id FROM students WHERE id = ? AND teacher_id = ?')
    .get(req.params.studentId, req.teacher.id);
  if (!student) return res.status(404).json({ error: '학생을 찾을 수 없습니다.' });

  db.prepare(
    'DELETE FROM consignment_schedules WHERE student_id = ? AND attend_date = ?'
  ).run(req.params.studentId, req.params.date);

  res.json({ message: '삭제되었습니다.' });
});

module.exports = router;
