const request = require('supertest');

let app, token, consignmentStudentId, normalStudentId, db;
const today = new Date().toISOString().slice(0, 10);

function getDateOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

beforeAll(async () => {
  jest.resetModules();
  const bcrypt = require('bcrypt');
  db = require('../src/db/db');
  const hash = bcrypt.hashSync('test1234', 10);
  db.prepare(`INSERT OR IGNORE INTO teachers (name, email, password_hash, class_name) VALUES (?, ?, ?, ?)`)
    .run('김선생', 'teacher@school.kr', hash, '1학년 3반');
  const teacher = db.prepare('SELECT id FROM teachers WHERE email = ?').get('teacher@school.kr');

  db.prepare(`INSERT OR IGNORE INTO students (teacher_id, name, number, is_consignment) VALUES (?, ?, ?, 1)`)
    .run(teacher.id, '위탁생A', 11);
  db.prepare(`INSERT OR IGNORE INTO students (teacher_id, name, number, is_consignment) VALUES (?, ?, ?, 0)`)
    .run(teacher.id, '일반생B', 1);

  const cs = db.prepare('SELECT id FROM students WHERE teacher_id = ? AND number = ?').get(teacher.id, 11);
  const ns = db.prepare('SELECT id FROM students WHERE teacher_id = ? AND number = ?').get(teacher.id, 1);
  consignmentStudentId = cs.id;
  normalStudentId = ns.id;

  app = require('../src/app');
  const res = await request(app).post('/api/auth/login')
    .send({ email: 'teacher@school.kr', password: 'test1234' });
  token = res.body.token;
});

beforeEach(() => {
  db.prepare('DELETE FROM attendance_records WHERE student_id IN (?, ?)')
    .run(consignmentStudentId, normalStudentId);
});

describe('위탁생 출결 엣지케이스', () => {
  test('비등교일 체크인 → 외부출석 (결석 아님)', async () => {
    // consignment_schedules에 오늘 날짜 없음
    db.prepare('DELETE FROM consignment_schedules WHERE student_id = ? AND attend_date = ?')
      .run(consignmentStudentId, today);

    const res = await request(app).post('/api/attendance/checkin')
      .send({ student_id: consignmentStudentId });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('외부출석');
  });

  test('등교일 수업 전 체크인 → 출석', async () => {
    process.env.CLASS_START_TIME = '23:59';
    db.prepare(`INSERT OR IGNORE INTO consignment_schedules (student_id, attend_date) VALUES (?, ?)`)
      .run(consignmentStudentId, today);

    const res = await request(app).post('/api/attendance/checkin')
      .send({ student_id: consignmentStudentId });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('출석');
  });

  test('등교일 수업 후 체크인 → 지각', async () => {
    process.env.CLASS_START_TIME = '00:01';
    db.prepare(`INSERT OR IGNORE INTO consignment_schedules (student_id, attend_date) VALUES (?, ?)`)
      .run(consignmentStudentId, today);

    const res = await request(app).post('/api/attendance/checkin')
      .send({ student_id: consignmentStudentId });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('지각');
  });

  test('자정 배치: 비등교일 미체크 → 외부출석', () => {
    db.prepare('DELETE FROM consignment_schedules WHERE student_id = ? AND attend_date = ?')
      .run(consignmentStudentId, today);

    const { runMidnightBatch } = require('../src/services/attendanceService');
    runMidnightBatch();

    const record = db.prepare('SELECT * FROM attendance_records WHERE student_id = ? AND date = ?')
      .get(consignmentStudentId, today);
    expect(record).toBeTruthy();
    expect(record.status).toBe('외부출석');
  });

  test('자정 배치: 등교일 미체크 → 결석', () => {
    db.prepare(`INSERT OR IGNORE INTO consignment_schedules (student_id, attend_date) VALUES (?, ?)`)
      .run(consignmentStudentId, today);

    const { runMidnightBatch } = require('../src/services/attendanceService');
    runMidnightBatch();

    const record = db.prepare('SELECT * FROM attendance_records WHERE student_id = ? AND date = ?')
      .get(consignmentStudentId, today);
    expect(record).toBeTruthy();
    expect(record.status).toBe('결석');
  });

  test('자정 배치: 일반 학생 미체크 → 결석', () => {
    const { runMidnightBatch } = require('../src/services/attendanceService');
    runMidnightBatch();

    const record = db.prepare('SELECT * FROM attendance_records WHERE student_id = ? AND date = ?')
      .get(normalStudentId, today);
    expect(record).toBeTruthy();
    expect(record.status).toBe('결석');
  });

  test('위탁생 등교일 추가 → 즉시 조회 시 반영', async () => {
    const tomorrow = getDateOffset(1);
    await request(app)
      .post(`/api/consignment/${consignmentStudentId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ dates: [tomorrow] });

    const res = await request(app)
      .get(`/api/consignment/${consignmentStudentId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body).toContain(tomorrow);
  });
});
