const request = require('supertest');

let app, token, db;

beforeAll(async () => {
  jest.resetModules();
  const bcrypt = require('bcrypt');
  db = require('../src/db/db');
  const hash = bcrypt.hashSync('test1234', 10);
  db.prepare(`INSERT OR IGNORE INTO teachers (name, email, password_hash, class_name) VALUES (?, ?, ?, ?)`)
    .run('김선생', 'teacher@school.kr', hash, '1학년 3반');
  const teacher = db.prepare('SELECT id FROM teachers WHERE email = ?').get('teacher@school.kr');
  db.prepare(`INSERT OR IGNORE INTO students (teacher_id, name, number, guardian_phone) VALUES (?, ?, ?, ?)`)
    .run(teacher.id, '김테스트', 1, '010-1234-5678');

  app = require('../src/app');
  const res = await request(app).post('/api/auth/login')
    .send({ email: 'teacher@school.kr', password: 'test1234' });
  token = res.body.token;
});

describe('기타 엣지케이스', () => {
  test('존재하지 않는 학생 체크인 → 404', async () => {
    const res = await request(app).post('/api/attendance/checkin')
      .send({ student_id: 99999 });
    expect(res.status).toBe(404);
  });

  test('student_id 없는 체크인 → 400', async () => {
    const res = await request(app).post('/api/attendance/checkin').send({});
    expect(res.status).toBe(400);
  });

  test('CSV 내보내기 → Content-Type: text/csv', async () => {
    const from = new Date().toISOString().slice(0, 10);
    const res = await request(app)
      .get(`/api/attendance/export?from=${from}&to=${from}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
  });

  test('JWT 없이 출결 수정 → 401', async () => {
    const res = await request(app).put('/api/attendance/1').send({ status: '결석' });
    expect(res.status).toBe(401);
  });

  test('유효하지 않은 출결 상태 수정 → 400', async () => {
    // 먼저 체크인으로 레코드 생성
    const students = await request(app).get('/api/students').set('Authorization', `Bearer ${token}`);
    const sid = students.body[0]?.id;
    if (!sid) return;
    const today = new Date().toISOString().slice(0, 10);
    db.prepare('DELETE FROM attendance_records WHERE student_id = ? AND date = ?').run(sid, today);
    await request(app).post('/api/attendance/checkin').send({ student_id: sid });

    const record = db.prepare('SELECT id FROM attendance_records WHERE student_id = ? AND date = ?').get(sid, today);
    if (!record) return;

    const res = await request(app)
      .put(`/api/attendance/${record.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: '무효한상태' });
    expect(res.status).toBe(400);
  });

  test('전화번호 형식 확인 (보호자 전화 하이픈 포함 저장)', async () => {
    const res = await request(app).get('/api/students').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    res.body.forEach(s => {
      if (s.guardian_phone) {
        expect(s.guardian_phone).toMatch(/^\d{3}-\d{3,4}-\d{4}$/);
      }
    });
  });
});
