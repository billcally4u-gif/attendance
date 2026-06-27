# 출석 체크 웹앱 — Claude Code 팀 AI 에이전트

## 프로젝트 개요

고등학교 교실용 출석 체크 웹앱.
- 교실 태블릿: 학생이 이름 선택 후 얼굴 인식으로 출석 체크
- 선생님 모바일/PC: 출결 현황 확인, 수동 수정, 보호자 전화 연결
- 위탁생(외부기관 등교 학생) 별도 처리 로직 포함

## 기술 스택

- **프론트**: React 18, Tailwind CSS, React Router v6
- **백엔드**: Node.js 20, Express 4, better-sqlite3
- **인증**: JWT (jsonwebtoken), bcrypt
- **얼굴인식**: face-api.js (브라우저)
- **배치**: node-cron
- **테스트**: Jest, Supertest

## 에이전트 실행 규칙

이 프로젝트는 아래 순서로 각 에이전트 CLAUDE.md를 참조하며 작업한다.
각 단계가 완료되면 다음 단계로 자동 진행한다.

```
1단계 (단독):  DB 에이전트        → src/db/CLAUDE.md
2단계 (병렬):  백엔드 에이전트    → src/CLAUDE.md
               얼굴인식 에이전트  → src/lib/CLAUDE.md
3단계 (병렬):  태블릿 UI 에이전트 → client/src/pages/tablet/CLAUDE.md
               관리자 UI 에이전트 → client/src/pages/admin/CLAUDE.md
4단계 (단독):  QA 에이전트        → tests/CLAUDE.md
```

## 완료 기준 체크리스트

각 단계 완료 후 아래를 확인하고 다음 단계로 진행한다.

- [ ] 1단계: `node src/db/seed.js` 오류 없이 실행
- [ ] 2단계: `npm run dev` 서버 실행, 모든 API 엔드포인트 응답
- [ ] 3단계: `npm run build` 빌드 성공, 화면 정상 렌더링
- [ ] 4단계: `npm test` 전체 테스트 통과

## 환경 변수 (.env)

```
PORT=3001
JWT_SECRET=your-secret-key-change-in-production
CLASS_START_TIME=08:50
LATE_THRESHOLD_MIN=10
DB_PATH=./attendance.db
```

## 폴더 구조

```
attendance-app/
├── CLAUDE.md                   ← 지금 이 파일 (오케스트레이터)
├── .env.example
├── package.json
├── src/
│   ├── CLAUDE.md               ← 백엔드 에이전트
│   ├── app.js
│   ├── cron.js
│   ├── db/
│   │   ├── CLAUDE.md           ← DB 에이전트
│   │   ├── schema.sql
│   │   ├── db.js
│   │   └── seed.js
│   ├── routes/
│   ├── middleware/
│   ├── services/
│   └── lib/
│       ├── CLAUDE.md           ← 얼굴인식 에이전트
│       └── faceRecognition.js
├── client/
│   └── src/
│       ├── pages/
│       │   ├── tablet/
│       │   │   └── CLAUDE.md   ← 태블릿 UI 에이전트
│       │   └── admin/
│       │       └── CLAUDE.md   ← 관리자 UI 에이전트
│       └── components/
└── tests/
    └── CLAUDE.md               ← QA 에이전트
```

## 공유 컨텍스트 (모든 에이전트가 참조)

### 출결 상태값
`출석` | `지각` | `결석` | `공결` | `조퇴` | `외부출석`

### 위탁생 처리 규칙
1. `is_consignment = 1`인 학생은 기본적으로 결석 처리 대상에서 제외
2. `consignment_schedules` 테이블에 오늘 날짜가 있으면 → 일반 학생과 동일 처리
3. 오늘 날짜가 없으면 → 자동으로 `외부출석` 처리

### API Base URL
- 개발: `http://localhost:3001/api`
- 프론트에서 `/api` 로 프록시 설정 (Vite config)

### 인증 방식
- 선생님 전용 엔드포인트: `Authorization: Bearer <JWT>` 헤더 필수
- 태블릿 체크인 엔드포인트(`POST /api/attendance/checkin`): 인증 불필요

---

> 작업 시작: `1단계부터 순서대로 진행해줘` 라고 입력하면 DB 에이전트부터 자동 시작.
