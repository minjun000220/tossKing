# TossKing · 토익 스피킹 연습

강사와 학생이 함께 쓰는 TOEIC Speaking 연습 웹앱입니다. 강사가 진도에 맞춰 자료를 공개하고, 학생은 말하면 바로 **문항별 3점 만점 채점 + 예상 점수(200점 환산)·등급**을 받습니다.

## 주요 기능

- **학생 / 강사 계정**: 회원가입할 때 역할을 고릅니다. 비회원에게는 시작 페이지(기능 소개 + 한 문장 발음 체크 맛보기)만 보이고, 학습 자료 API는 모두 로그인이 필요합니다.
- **강사-학생 연결**: 학생이 강사 아이디로 요청 → 강사가 수락.
- **진도별 자료 공개**: 처음에는 아무것도 공개되지 않습니다. 강사가 *자료 공개* 화면에서 모의고사·파트별 연습·발음 단원을 하나씩(또는 묶음으로) 엽니다. 대상은 *내 학생 전체* 또는 *특정 학생만* 고를 수 있습니다.
- **모의고사 30회**: 기초 1~10회 / 중급 11~20회 / 고급 21~30회. 실제 시험과 같은 11문항·시간(준비·답변 타이머, 삐 소리, Part 4 정보 읽기 45초, Q10 두 번 듣기). 실전 모드(Part 4 질문은 듣기로만) / 연습 모드.
- **파트별 연습**: Part 1~5 각 20문제(난이도 표시). 모범 답안 제공.
- **Part 1 발음 자동 체크**: 지문을 읽으면 브라우저 음성 인식으로 받아 적어 단어 단위로 비교 → 어떤 단어가 **무엇으로 들렸는지** 표시하고, R/L·F/P·V/B·TH·Z/J·끝소리(-s, -ed) 등 원인별 교정 팁을 줍니다. 틀린 단어는 한 번에 약점 단어로 추가.
- **채점 (3점 만점) + 예상 점수**
  - AI 설정(`AI_PROXY_URL`+`AI_PROXY_KEY` 또는 `OPENAI_API_KEY`)이 있으면 **AI 채점**(문항별 점수, 한국어 피드백, 교정 표현, 개선 답안).
  - 키가 없거나 AI 호출이 실패하면 **자체 채점**(발음 정확도, 답변 길이·속도, 질문/사진/표 정보 관련도, 연결어 사용 등)으로 자동 전환.
  - 실제 시험 구성(문항 수, Q11 가중치)으로 200점 환산 → AH / AM / AL / IH / IM3 … 등급.
  - 강사는 학생 기록에서 문항별 점수를 고치고 피드백을 남길 수 있고, 고친 점수가 예상 점수에 반영됩니다.
- **발음 연습**: 10개 단원(R/L, F/P, V/B, TH, Z/J/SH, 강세, 묵음, 비즈니스 어휘, 긴 단어, 모음 길이·끝소리) 120단어. 듣기(보통/천천히) → 말하기 → 인식 결과와 팁. **강사가 학생별 약점 단어를 추가**하면 학생의 *내 약점 단어*에 나타납니다.
- **답안 템플릿·전략**: 파트별 기본 전략과 템플릿, 내 템플릿 저장. 강사 템플릿은 학생에게 공유 가능. 연습 화면 옆에 자동 표시.
- **친구 / 진행 상황 공유**: 학생끼리 친구 요청 → 수락하면 서로의 예상 점수, 파트별 평균, 연습량, 최근 기록을 볼 수 있습니다.
- **강사 대시보드**: 학생별 예상 점수·파트별 평균·모의고사 기록·Part 1 자주 틀린 단어.
- **PWA**: 휴대폰 홈 화면에 앱처럼 설치.

> 음성 인식은 브라우저 내장 Web Speech API를 씁니다. **크롬/엣지**를 권장하고, HTTPS(또는 localhost)에서만 마이크가 동작합니다. 녹음 파일은 서버에 저장하지 않고 결과 화면에서만 다시 들을 수 있습니다.

## Vercel 배포

opicclass 와 같은 방식입니다. Vercel은 서버리스라 **Postgres 데이터베이스를 연결해야 회원가입·로그인이 동작합니다.**

1. Vercel에서 이 저장소를 Import 합니다. **Root Directory 는 비워 두세요.**
2. **Storage** 탭 → **Create Database** → **Neon (Serverless Postgres)** → 프로젝트에 Connect (`DATABASE_URL` 자동 추가).
3. **Settings → Environment Variables**
   - `JWT_SECRET`: 길고 무작위인 문자열 (권장)
   - `AI_PROXY_URL` + `AI_PROXY_KEY`: 아벤어학원 레벨테스트 사이트의 AI 로 채점 (권장). 또는 `OPENAI_API_KEY` 로 직접.
  - 둘 다 없으면 자체 채점.
   - `OPENAI_MODEL` (선택): 기본 `gpt-4o-mini`
4. **Deployments → Redeploy** (환경 변수는 다시 배포해야 적용됩니다).
5. `/api/health` → `{"ok":true,"db":"postgres"}`, `/api/config` → `{"aiGrading":true,...}` 이면 성공.

테이블은 첫 요청 때 자동으로 만들어집니다. TossKing 테이블은 모두 `tk_` 로 시작하므로, 다른 앱(opicclass 등)과 같은 데이터베이스를 쓰더라도 회원·학생 연결이 섞이지 않습니다. 그래도 **앱마다 데이터베이스를 따로 만드는 것을 권장**합니다.

## 로컬 실행

Node.js 22.13 이상. `DATABASE_URL` 이 없으면 내장 SQLite(`data/tossking.db`)에 저장합니다.

```bash
npm install
npm run build      # 프론트엔드 빌드 (dist/)
npm start          # http://localhost:3000
```

개발 모드는 터미널 두 개에서:

```bash
npm run dev          # API 서버 :3000
npm run dev:client   # Vite :5173 (/api 를 :3000 으로 프록시)
```

## 환경 변수

| 이름 | 설명 |
| --- | --- |
| `PORT` | 서버 포트 (기본 3000) |
| `DATABASE_URL` | Postgres 접속 주소 (`POSTGRES_URL` 도 인식). 없으면 SQLite. Vercel 필수 |
| `DATA_DIR` | SQLite 저장 폴더 (기본 `./data`) |
| `JWT_SECRET` | 로그인 토큰 서명 키 (권장) |
| `AI_PROXY_URL` | 아벤어학원 레벨테스트 사이트 주소 (예: `https://xxx.vercel.app`). `AI_PROXY_KEY` 와 함께 넣으면 그 사이트의 AI 로 채점 (OpenAI 키 필요 없음) |
| `AI_PROXY_KEY` | 레벨테스트 사이트의 `PARTNER_API_KEYS` 에 등록한 이 사이트용 키 |
| `OPENAI_API_KEY` | (AI_PROXY 대신) OpenAI 를 직접 쓸 때. 둘 다 없으면 자체 채점 (`OPEN_AI_KEY` 도 인식) |
| `OPENAI_MODEL` | AI 채점 모델 (기본 `gpt-4o-mini`) |
| `ADMIN_PASSWORD` | (선택) 최고 관리자(`minjun0220`) 비밀번호를 이 값으로 재설정 |
| `OPENAI_BASE_URL` | OpenAI 호환 API 주소 (기본 `https://api.openai.com/v1`) |

## 구조

```
api/             Vercel 서버리스 진입점 (server/app.js)
server/          Express API: 인증, 강사-학생 연결, 친구, 자료 공개, 기록/채점, 템플릿, 약점 단어
server/content/  학습 자료 (모의고사 문항 풀, 파트별 연습, 발음 단원, 전략) — 서버에만 있고 로그인+공개된 것만 응답
server/grader.js AI 채점 (OpenAI)
shared/          서버·클라이언트 공용 (예상 점수 환산, 문항 구성)
client/          React + Vite 프론트엔드 (자체 채점·발음 비교는 client/src/lib)
```

자료 구성: Part 1 지문 80개, Part 2 사진 80장, Part 3 세트 50개, Part 4 표 50개, Part 5 질문 50개 (연습 20개씩 + 모의고사 30회분).
Part 2 사진은 이모지 장면으로 그려지며, 강사가 실제 사진 URL로 바꿀 수 있습니다(문제 화면의 📷 버튼).
