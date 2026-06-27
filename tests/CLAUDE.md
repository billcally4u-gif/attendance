# QA 에이전트

## 역할
모든 에이전트 작업 완료 후 통합 테스트 및 엣지케이스 검증 담당.

## 생성할 파일
- `tests/setup.js`
- `tests/auth.test.js`
- `tests/attendance.test.js`
- `tests/consignment.test.js`
- `tests/edgecases.test.js`
- `tests/test-report.md`
- `jest.config.js`

---

## jest.config.js

```js
module.exports = {
  testEnvironment: 'node',
  setupFilesAfterFramework: ['./tests/setup.js'],
  testTimeout: 15000,
};
```

---

## tests/setup.js

```js
// 테스트용 인메모리 DB 초기화
process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'test-secret';
process.env.CLASS_START_TIME = '08:50';
process.env.LATE_THRESHOLD_MIN = '10';
```

---

## auth.test.js

```js
const request = require('supertest');
const app = require('../src/app');

describe('인증', () => {
  test('올바른 계정으로 로그인 → 200 + JWT 반환', async () => {
    const res = await request(app).post('/api/auth/login')
      .send({ email: 'teacher@school.kr', password: 'test1234' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
  });

  test('틀린 비밀번호 → 401', async () => {
    const res = await request(app).post('/api/auth/login')
      .send({ email: 'teacher@school.kr', password: 'wrong' });
    expect(res.status).toBe(401);
  });

  test('JWT 없이 선생님 전용 API → 401', async () => {
    const res = await request(app).get('/api/students');
    expect(res.status).toBe(401);
  });
});
```

---

## attendance.test.js

```js
describe('일반 학생 출결', () => {
  let token, studentId;

  beforeAll(async () => { /* 로그인 후 token 획득, 일반 학생 id 확인 */ });

  test('수업 시작 전 체크인 → 출석', async () => {
    // CLASS_START_TIME을 미래 시간으로 임시 설정
    const res = await request(app).post('/api/attendance/checkin')
      .send({ student_id: studentId });
    expect(res.body.status).toBe('출석');
  });

  test('수업 시작 후 체크인 → 지각', async () => {
    // CLASS_START_TIME을 과거 시간으로 임시 설정
    // ...
    expect(res.body.status).toBe('지각');
  });

  test('하루 2번 체크인 → 두 번째는 첫 번째 상태 유지', async () => {
    await request(app).post('/api/attendance/checkin').send({ student_id: studentId });
    const res2 = await request(app).post('/api/attendance/checkin').send({ student_id: studentId });
    expect(res2.status).toBeLessThan(409); // 409 or 200 (idempotent)
  });

  test('수동 수정 → is_manual: 1 저장', async () => {
    // PUT /api/attendance/:id { status: '공결', note: '독감' }
    // ...
    expect(res.body.is_manual).toBe(1);
    expect(res.body.note).toBe('독감');
  });
});
```

---

## consignment.test.js (위탁생 핵심 엣지케이스)

```js
describe('위탁생 출결 엣지케이스', () => {
  let consignmentStudentId;

  beforeAll(async () => { /* 위탁생 student id 확인 */ });

  test('비등교일 체크인 → 외부출석 (결석 아님)', async () => {
    // consignment_schedules에 오늘 날짜 없는 상태에서 체크인
    const res = await request(app).post('/api/attendance/checkin')
      .send({ student_id: consignmentStudentId });
    expect(res.body.status).toBe('외부출석');
  });

  test('등교일 수업 전 체크인 → 출석', async () => {
    // consignment_schedules에 오늘 날짜 추가 후 체크인
    // CLASS_START_TIME 미래로 설정
    expect(res.body.status).toBe('출석');
  });

  test('등교일 수업 후 체크인 → 지각', async () => {
    // CLASS_START_TIME 과거로 설정
    expect(res.body.status).toBe('지각');
  });

  test('자정 배치: 비등교일 미체크 → 외부출석', async () => {
    const { runMidnightBatch } = require('../src/services/attendanceService');
    runMidnightBatch();
    const record = /* DB에서 해당 학생 오늘 기록 조회 */;
    expect(record.status).toBe('외부출석');
  });

  test('자정 배치: 등교일 미체크 → 결석', async () => {
    // 오늘이 등교일인 위탁생의 미체크 → 결석
    expect(record.status).toBe('결석');
  });

  test('자정 배치: 일반 학생 미체크 → 결석', async () => {
    expect(record.status).toBe('결석');
  });

  test('위탁생 등교일 추가 → 즉시 조회 시 반영', async () => {
    const tomorrow = /* 내일 날짜 */;
    await api.post(`/api/consignment/${consignmentStudentId}`, { dates: [tomorrow] });
    const res = await api.get(`/api/consignment/${consignmentStudentId}`);
    expect(res.data).toContain(tomorrow);
  });
});
```

---

## edgecases.test.js

```js
describe('기타 엣지케이스', () => {
  test('존재하지 않는 학생 체크인 → 404', async () => {
    const res = await request(app).post('/api/attendance/checkin').send({ student_id: 99999 });
    expect(res.status).toBe(404);
  });

  test('CSV 내보내기 → Content-Type: text/csv', async () => {
    const res = await request(app)
      .get('/api/attendance/export?from=2026-06-01&to=2026-06-30')
      .set('Authorization', `Bearer ${token}`);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
  });

  test('전화번호 형식 확인 (보호자 전화 하이픈 포함 저장)', async () => {
    const students = await api.get('/api/students');
    students.data.forEach(s => {
      if (s.guardian_phone) {
        expect(s.guardian_phone).toMatch(/^\d{3}-\d{3,4}-\d{4}$/);
      }
    });
  });
});
```

---

## test-report.md 형식

테스트 완료 후 아래 형식으로 자동 생성:

```markdown
# 테스트 리포트 — YYYY-MM-DD

## 결과 요약
- 전체: N개
- 통과: N개
- 실패: 0개

## 위탁생 엣지케이스 (7개)
- [x] 비등교일 체크인 → 외부출석
- [x] 등교일 수업 전 → 출석
- [x] 등교일 수업 후 → 지각
- [x] 자정 배치: 비등교일 미체크 → 외부출석
- [x] 자정 배치: 등교일 미체크 → 결석
- [x] 자정 배치: 일반 학생 미체크 → 결석
- [x] 등교일 추가 즉시 반영

## 실패 항목
없음
```

---

## 완료 조건
- [ ] `npm test` 전체 통과
- [ ] 위탁생 엣지케이스 7개 전부 통과
- [ ] tests/test-report.md 생성 완료
- [ ] 완료 후 콘솔에 "✅ QA 에이전트 완료 — 전체 프로젝트 완성" 출력
