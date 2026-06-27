const request = require('supertest');

let app, token, db, studentId;

beforeAll(async () => {
  jest.resetModules();
  const bcrypt = require('bcrypt');
  db = require('../src/db/db');
  const hash = bcrypt.hashSync('test1234', 10);
  db.prepare(`INSERT OR IGNORE INTO teachers (name, email, password_hash, class_name) VALUES (?, ?, ?, ?)`)
    .run('김선생', 'teacher@school.kr', hash, '1학년 3반');
  const teacher = db.prepare('SELECT id FROM teachers WHERE email = ?').get('teacher@school.kr');
  db.prepare(`INSERT OR IGNORE INTO students (teacher_id, name, number) VALUES (?, ?, ?)`)
    .run(teacher.id, '김테스트', 1);
  studentId = db.prepare('SELECT id FROM students WHERE teacher_id = ? AND number = 1').get(teacher.id).id;

  // 설정 + 교과 선생님 시드
  db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('class_start_time', '08:50')`).run();
  db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('late_threshold_min', '10')`).run();
  db.prepare(`INSERT OR IGNORE INTO subject_teachers (name, subject, pin) VALUES (?, ?, ?)`)
    .run('김영어', '영어', '1111');

  app = require('../src/app');
  const res = await request(app).post('/api/auth/login').send({ email: 'teacher@school.kr', password: 'test1234' });
  token = res.body.token;
});

describe('설정(출석시간) 변경', () => {
  test('설정 조회 → 200', async () => {
    const res = await request(app).get('/api/settings').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.class_start_time).toBe('08:50');
  });

  test('출석시간 변경 후 출석/지각 판정에 반영', async () => {
    const today = new Date().toISOString().slice(0, 10);

    // 출석시간을 미래로 → 지금 체크인 = 출석
    await request(app).put('/api/settings').set('Authorization', `Bearer ${token}`)
      .send({ class_start_time: '23:59' });
    db.prepare('DELETE FROM attendance_records WHERE student_id = ? AND date = ?').run(studentId, today);
    let res = await request(app).post('/api/attendance/checkin').send({ student_id: studentId });
    expect(res.body.status).toBe('출석');

    // 출석시간을 과거로 → 지금 체크인 = 지각
    await request(app).put('/api/settings').set('Authorization', `Bearer ${token}`)
      .send({ class_start_time: '00:01' });
    db.prepare('DELETE FROM attendance_records WHERE student_id = ? AND date = ?').run(studentId, today);
    res = await request(app).post('/api/attendance/checkin').send({ student_id: studentId });
    expect(res.body.status).toBe('지각');
  });

  test('잘못된 시간 형식 → 400', async () => {
    const res = await request(app).put('/api/settings').set('Authorization', `Bearer ${token}`)
      .send({ class_start_time: '8시50분' });
    expect(res.status).toBe(400);
  });
});

describe('질병/미인정/기타 사유 + 조퇴 시각 + 보건실', () => {
  let recordId;
  beforeAll(async () => {
    const today = new Date().toISOString().slice(0, 10);
    db.prepare('DELETE FROM attendance_records WHERE student_id = ? AND date = ?').run(studentId, today);
    await request(app).post('/api/attendance/checkin').send({ student_id: studentId });
    recordId = db.prepare('SELECT id FROM attendance_records WHERE student_id = ? AND date = ?').get(studentId, today).id;
  });

  test('질병결석으로 수동 수정 → 저장', async () => {
    const res = await request(app).put(`/api/attendance/${recordId}`).set('Authorization', `Bearer ${token}`)
      .send({ status: '질병결석' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('질병결석');
    expect(res.body.is_manual).toBe(1);
  });

  test('미인정조퇴 + 조퇴 시각 저장', async () => {
    const res = await request(app).put(`/api/attendance/${recordId}`).set('Authorization', `Bearer ${token}`)
      .send({ status: '미인정조퇴', checked_out_at: '14:30' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('미인정조퇴');
    expect(res.body.checked_out_at).toBe('14:30');
  });

  test('조퇴가 아닌 상태로 바꾸면 조퇴 시각 자동 제거', async () => {
    const res = await request(app).put(`/api/attendance/${recordId}`).set('Authorization', `Bearer ${token}`)
      .send({ status: '출석인정결과' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('출석인정결과');
    expect(res.body.checked_out_at).toBeNull();
  });
});

describe('교시별 출결 (교과 선생님 PIN)', () => {
  test('올바른 PIN → 과목·이름 반환', async () => {
    const res = await request(app).post('/api/periods/auth').send({ pin: '1111' });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('김영어');
    expect(res.body.subject).toBe('영어');
  });

  test('잘못된 PIN → 401', async () => {
    const res = await request(app).post('/api/periods/auth').send({ pin: '0000' });
    expect(res.status).toBe(401);
  });

  test('PIN으로 교시 출결 체크 → 저장 + 조회 반영', async () => {
    const checkin = await request(app).post('/api/periods/checkin')
      .send({ pin: '1111', student_id: studentId, period: 3, status: '기타지각' });
    expect(checkin.status).toBe(200);
    expect(checkin.body.status).toBe('기타지각');

    const list = await request(app).get('/api/periods?period=3');
    expect(list.status).toBe(200);
    const me = list.body.find(s => s.id === studentId);
    expect(me.status).toBe('기타지각');
    expect(me.checked_by).toBe('김영어');
  });

  test('PIN 없이 교시 체크 → 401', async () => {
    const res = await request(app).post('/api/periods/checkin')
      .send({ student_id: studentId, period: 3, status: '출석' });
    expect(res.status).toBe(401);
  });
});
