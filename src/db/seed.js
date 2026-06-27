require('dotenv').config();
const bcrypt = require('bcrypt');
const db = require('./db');

const today = new Date().toISOString().slice(0, 10);

function getDateOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const insertTeacher = db.prepare(`
  INSERT OR IGNORE INTO teachers (name, email, password_hash, class_name)
  VALUES (?, ?, ?, ?)
`);

const insertStudent = db.prepare(`
  INSERT OR IGNORE INTO students (teacher_id, name, number, guardian_name, guardian_phone, is_consignment)
  VALUES (?, ?, ?, ?, ?, ?)
`);

const insertConsignment = db.prepare(`
  INSERT OR IGNORE INTO consignment_schedules (student_id, attend_date)
  VALUES (?, ?)
`);

const insertAttendance = db.prepare(`
  INSERT OR IGNORE INTO attendance_records (student_id, date, status, checked_in_at)
  VALUES (?, ?, ?, ?)
`);

const upsertSetting = db.prepare(`
  INSERT INTO settings (key, value) VALUES (?, ?)
  ON CONFLICT(key) DO UPDATE SET value = excluded.value
`);

const insertSubjectTeacher = db.prepare(`
  INSERT OR IGNORE INTO subject_teachers (name, subject, pin) VALUES (?, ?, ?)
`);

// 지금 출석 테스트가 가능하도록 출석시간을 현재시각 +5분으로 설정 (현재 체크인 시 '출석')
function classStartForTest() {
  const d = new Date();
  d.setMinutes(d.getMinutes() + 5);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const passwordHash = bcrypt.hashSync('test1234', 10);

const seedAll = db.transaction(() => {
  insertTeacher.run('김선생', 'teacher@school.kr', passwordHash, '1학년 3반');

  const teacher = db.prepare('SELECT id FROM teachers WHERE email = ?').get('teacher@school.kr');
  const tid = teacher.id;

  const studentNames = [
    { name: '김민준', number: 1 },
    { name: '이서연', number: 2 },
    { name: '박지호', number: 3 },
    { name: '최수아', number: 4 },
    { name: '정우진', number: 5 },
    { name: '강하은', number: 6 },
    { name: '윤도현', number: 7 },
    { name: '임나연', number: 8 },
    { name: '한승민', number: 9 },
    { name: '오지원', number: 10 },
    { name: '신채원', number: 11, isConsignment: true, guardianName: '이부모(모)', guardianPhone: '010-1111-2222' },
    { name: '배준혁', number: 12, isConsignment: true, guardianName: '박부모(부)', guardianPhone: '010-3333-4444' },
  ];

  for (const s of studentNames) {
    insertStudent.run(
      tid,
      s.name,
      s.number,
      s.guardianName || null,
      s.guardianPhone || null,
      s.isConsignment ? 1 : 0
    );
  }

  const students = db.prepare('SELECT * FROM students WHERE teacher_id = ? ORDER BY number').all(tid);

  // 위탁생 등교일: 이번 달 기준 오늘 포함 5일 (주중)
  const consignmentStudents = students.filter(s => s.is_consignment);
  const consignmentDates = [
    getDateOffset(-8), getDateOffset(-6), getDateOffset(-4), getDateOffset(-2), today
  ];

  for (const cs of consignmentStudents) {
    for (const d of consignmentDates) {
      insertConsignment.run(cs.id, d);
    }
  }

  // 오늘 출결 샘플: 대시보드 확인용으로 9·10번만 미리 입력.
  // 1~8번은 미확인 상태로 두어 '지금 출석 테스트'가 가능하게 함.
  insertAttendance.run(students[8].id, today, '미인정결석', null);   // 9번
  insertAttendance.run(students[9].id, today, '공결', null);         // 10번

  // 앱 설정 (관리자 화면에서 변경 가능)
  upsertSetting.run('class_start_time', classStartForTest());
  upsertSetting.run('late_threshold_min', '10');

  // 교과 선생님 (PIN 인증) — 교시별 출결용
  insertSubjectTeacher.run('김영어', '영어', '1111');
  insertSubjectTeacher.run('이수학', '수학', '2222');
  insertSubjectTeacher.run('박과학', '과학', '3333');
});

seedAll();

const teacherCount = db.prepare('SELECT COUNT(*) as cnt FROM teachers').get().cnt;
const studentCount = db.prepare('SELECT COUNT(*) as cnt FROM students').get().cnt;
const subjectCount = db.prepare('SELECT COUNT(*) as cnt FROM subject_teachers').get().cnt;
const tableCount = db.prepare("SELECT COUNT(*) as cnt FROM sqlite_master WHERE type='table'").get().cnt;
const classStart = db.prepare("SELECT value FROM settings WHERE key='class_start_time'").get().value;

console.log(`선생님: ${teacherCount}명, 학생: ${studentCount}명, 교과교사: ${subjectCount}명, 테이블: ${tableCount}개`);
console.log(`출석시간(테스트용): ${classStart} (이 시각 전 체크인=출석, 이후=지각)`);
console.log('교과교사 PIN: 김영어=1111, 이수학=2222, 박과학=3333');
console.log('✅ DB 에이전트 완료');
