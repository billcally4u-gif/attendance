require('dotenv').config();
const cron = require('node-cron');
const { runMidnightBatch } = require('./services/attendanceService');

cron.schedule('1 0 * * *', () => {
  console.log('[CRON] 자정 배치 시작');
  runMidnightBatch();
});

console.log('[CRON] 자정 배치 스케줄러 실행 중');
