const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const db = require('../db/db');
const { getClassStartTime, getLateThresholdMin } = require('../services/attendanceService');

router.use(auth);

// 현재 설정 조회
router.get('/', (req, res) => {
  res.json({
    class_start_time: getClassStartTime(),
    late_threshold_min: getLateThresholdMin(),
  });
});

// 설정 변경 (출석시간, 지각기준)
router.put('/', (req, res) => {
  const { class_start_time, late_threshold_min } = req.body;
  const upsert = db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `);

  if (class_start_time !== undefined) {
    if (!/^\d{2}:\d{2}$/.test(class_start_time)) {
      return res.status(400).json({ error: '출석시간 형식이 올바르지 않습니다. (HH:MM)' });
    }
    upsert.run('class_start_time', class_start_time);
  }

  if (late_threshold_min !== undefined) {
    const n = Number(late_threshold_min);
    if (!Number.isInteger(n) || n < 0) {
      return res.status(400).json({ error: '지각 기준(분)이 올바르지 않습니다.' });
    }
    upsert.run('late_threshold_min', String(n));
  }

  res.json({
    class_start_time: getClassStartTime(),
    late_threshold_min: getLateThresholdMin(),
  });
});

module.exports = router;
