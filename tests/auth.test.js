const request = require('supertest');

let app;

beforeAll(() => {
  // 인메모리 DB로 앱 로드 (setup.js가 env 설정)
  jest.resetModules();
  const bcrypt = require('bcrypt');
  const db = require('../src/db/db');
  const hash = bcrypt.hashSync('test1234', 10);
  db.prepare(`INSERT OR IGNORE INTO teachers (name, email, password_hash, class_name) VALUES (?, ?, ?, ?)`)
    .run('김선생', 'teacher@school.kr', hash, '1학년 3반');
  app = require('../src/app');
});

describe('인증', () => {
  test('올바른 계정으로 로그인 → 200 + JWT 반환', async () => {
    const res = await request(app).post('/api/auth/login')
      .send({ email: 'teacher@school.kr', password: 'test1234' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.teacher.name).toBe('김선생');
  });

  test('틀린 비밀번호 → 401', async () => {
    const res = await request(app).post('/api/auth/login')
      .send({ email: 'teacher@school.kr', password: 'wrong' });
    expect(res.status).toBe(401);
  });

  test('존재하지 않는 이메일 → 401', async () => {
    const res = await request(app).post('/api/auth/login')
      .send({ email: 'nobody@school.kr', password: 'test1234' });
    expect(res.status).toBe(401);
  });

  test('JWT 없이 선생님 전용 API → 401', async () => {
    const res = await request(app).get('/api/students');
    expect(res.status).toBe(401);
  });

  test('헬스체크 → ok: true', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});
