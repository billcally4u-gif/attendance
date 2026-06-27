const request = require('supertest');

let app, token, studentId, db;

beforeAll(async () => {
  jest.resetModules();
  process.env.CLASS_START_TIME = '23:59'; // 수업 시작을 미래로 → 출석
  const bcrypt = require('bcrypt');
  db = require('../src/db/db');
  const hash = bcrypt.hashSync('test1234', 10);
  db.prepare(`INSERT OR IGNORE INTO teachers (name, email, password_hash, class_name) VALUES (?, ?, ?, ?)`)
    .run('김선생', 'teacher@school.kr', hash, '1학년 3반');
  const teacher = db.prepare('SELECT id FROM teachers WHERE email = ?').get('teacher@school.kr');
  db.prepare(`INSERT OR IGNORE INTO students (teacher_id, name, number) VALUES (?, ?, ?)`)
    .run(teacher.id, '김테스트', 1);
  const student = db.prepare('SELECT id FROM students WHERE teacher_id = ? AND number = ?').get(teacher.id, 1);
  studentId = student.id;

  app = require('../src/app');
  const res = await request(app).post('/api/auth/login')
    .send({ email: 'teacher@school.kr', password: 'test1234' });
  token = res.body.token;
});

describe('일반 학생 출결', () => {
  test('수업 시작 전 체크인 → 출석', async () => {
    process.env.CLASS_START_TIME = '23:59';
    // 기존 레코드 삭제
    const today = new Date().toISOString().slice(0, 10);
    db.prepare('DELETE FROM attendance_records WHERE student_id = ? AND date = ?').run(studentId, today);

    const res = await request(app).post('/api/attendance/checkin')
      .send({ student_id: studentId });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('출석');
  });

  test('수업 시작 후 체크인 → 지각', async () => {
    process.env.CLASS_START_TIME = '00:01';
    const today = new Date().toISOString().slice(0, 10);
    db.prepare('DELETE FROM attendance_records WHERE student_id = ? AND date = ?').run(studentId, today);

    const res = await request(app).post('/api/attendance/checkin')
      .send({ student_id: studentId });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('지각');
  });

  test('하루 2번 체크인 → 두 번째는 첫 번째 상태 유지', async () => {
    process.env.CLASS_START_TIME = '23:59';
    const today = new Date().toISOString().slice(0, 10);
    db.prepare('DELETE FROM attendance_records WHERE student_id = ? AND date = ?').run(studentId, today);

    await request(app).post('/api/attendance/checkin').send({ student_id: studentId });
    const res2 = await request(app).post('/api/attendance/checkin').send({ student_id: studentId });
    expect(res2.status).toBe(200);
    // 두 번째 체크인은 이미 출석 상태이므로 기존 레코드 반환
    expect(res2.body.status).toBe('출석');
  });

  test('수동 수정 → is_manual: 1 저장', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const record = db.prepare('SELECT id FROM attendance_records WHERE student_id = ? AND date = ?').get(studentId, today);
    expect(record).toBeTruthy();

    const res = await request(app)
      .put(`/api/attendance/${record.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: '공결', note: '독감' });
    expect(res.status).toBe(200);
    expect(res.body.is_manual).toBe(1);
    expect(res.body.note).toBe('독감');
    expect(res.body.status).toBe('공결');
  });

  test('날짜별 출결 조회 → 배열 반환', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const res = await request(app)
      .get(`/api/attendance?date=${today}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});
