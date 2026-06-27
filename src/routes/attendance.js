const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const db = require('../db/db');
const { processCheckin } = require('../services/attendanceService');
const { ATTENDANCE_STATUSES, EARLY_LEAVE_STATUSES } = require('../constants/attendance');

router.get('/', auth, (req, res) => {
  const date = req.query.date || new Date().toISOString().slice(0, 10);
  const records = db.prepare(`
    SELECT ar.*, s.name, s.number, s.student_phone, s.guardian_name, s.guardian_phone, s.is_consignment
    FROM attendance_records ar
    JOIN students s ON ar.student_id = s.id
    WHERE s.teacher_id = ? AND ar.date = ?
    ORDER BY s.number
  `).all(req.teacher.id, date);
  res.json(records);
});

router.post('/checkin', (req, res) => {
  const { student_id } = req.body;
  if (!student_id) return res.status(400).json({ error: 'student_id가 필요합니다.' });

  try {
    const result = processCheckin(student_id);
    res.json(result);
  } catch (err) {
    if (err.message === '학생 없음') {
      return res.status(404).json({ error: '학생을 찾을 수 없습니다.' });
    }
    throw err;
  }
});

router.put('/:id', auth, (req, res) => {
  const record = db.prepare(`
    SELECT ar.* FROM attendance_records ar
    JOIN students s ON ar.student_id = s.id
    WHERE ar.id = ? AND s.teacher_id = ?
  `).get(req.params.id, req.teacher.id);

  if (!record) return res.status(404).json({ error: '출결 기록을 찾을 수 없습니다.' });

  const { status, note, checked_out_at } = req.body;
  if (status && !ATTENDANCE_STATUSES.includes(status)) {
    return res.status(400).json({ error: '유효하지 않은 출결 상태입니다.' });
  }

  const newStatus = status ?? record.status;
  // 조퇴 계열이면 조퇴 시각 저장, 조퇴가 아니면 시각 제거
  let newCheckedOut = record.checked_out_at;
  if (checked_out_at !== undefined) {
    newCheckedOut = checked_out_at || null;
  }
  if (!EARLY_LEAVE_STATUSES.includes(newStatus)) {
    newCheckedOut = null;
  }

  db.prepare(`
    UPDATE attendance_records
    SET status = ?, note = ?, checked_out_at = ?, is_manual = 1, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(newStatus, note !== undefined ? note : record.note, newCheckedOut, req.params.id);

  res.json(db.prepare('SELECT * FROM attendance_records WHERE id = ?').get(req.params.id));
});

router.get('/export', auth, (req, res) => {
  const { from, to } = req.query;
  const fromDate = from || new Date().toISOString().slice(0, 10);
  const toDate = to || fromDate;

  const records = db.prepare(`
    SELECT s.number, s.name, ar.date, ar.status, ar.checked_in_at, ar.checked_out_at, ar.note, ar.is_manual
    FROM attendance_records ar
    JOIN students s ON ar.student_id = s.id
    WHERE s.teacher_id = ? AND ar.date BETWEEN ? AND ?
    ORDER BY ar.date, s.number
  `).all(req.teacher.id, fromDate, toDate);

  const header = '번호,이름,날짜,상태,체크인시각,조퇴시각,비고,수동수정\n';
  const rows = records.map(r =>
    `${r.number},${r.name},${r.date},${r.status},${r.checked_in_at || ''},${r.checked_out_at || ''},${r.note || ''},${r.is_manual}`
  ).join('\n');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="attendance_${fromDate}_${toDate}.csv"`);
  res.send('﻿' + header + rows);
});

module.exports = router;
