# 마감일 경과 공고 자동 분류와 검색

- 기준 커밋 `fe8d36de7341ee851f4a1d9c1a9dd35f3feb3404`
- 목표는 한국 날짜가 접수 종료일을 지나면 수집 시점의 접수중·예정 상태가 남아 있어도 기본 탐색에서 숨기고 접수 상태 필터로 다시 찾게 하는 것이다.
- 제외 범위는 원본 데이터 일괄 변경, 마감 시각 추정, 회원 검색 조건 API 확장과 운영 반영이다. 스키마·인증·운영 설정 변경이 없다.
- 완료 기준은 당일 포함, 다음 날 기본 검색·추천에서 제외, 접수마감 조회 및 상세·관심청약 표기 일치다.

## 구현과 검증

### 분업 결정

- auto에서 병렬 작업을 선택했다. 같은 기준의 별도 worktree `/workspace/notice-expiry-backend`에서 서버와 회귀 테스트를 담당하고 별도 읽기 전용 검토를 진행했다. 총괄은 화면·공통 계약·문서와 통합을 맡았다. 서버 변경을 통합한 뒤 공용 포트가 필요한 검사를 직렬 실행했다.
- 기존 activeOnly, status=CLOSED, 제한 없는 검색 계약을 유지했다. 저장 상태와 종료일을 함께 판단해 집계·페이지 계산 전 적용한다. 검토에서 발견한 당첨자 발표 예정 문구의 오분류도 회귀 검사에 포함했다.

| 항목 | 명령 또는 확인 방법 | 결과/증거 |
| --- | --- | --- |
| 변경 전 | 행복주택의 종료일과 접수중 응답 대조 | 종료일이 과거인 공고도 수집 시점 상태로 조회됨 |
| 서버 | 격리된 PostgreSQL 18.7에서 Maven backend test, Java 21 source/target | 244건 통과, 건너뜀 없음. PostgreSQL 12건 포함. `.harness/expiry/full-backend.log` |
| 화면 | `node --experimental-strip-types --test frontend/tests/*.test.mjs` | 239건 통과 |
| 대체 브라우저 검사 | TypeScript 변환본·React 19.2.6·모의 API·시스템 Chromium | 관련 49건 통과. 390px·1440px에서 자정 전환, 필터, 공유 주소, 관심 목록 등 확인. `.harness/expiry/related.log` |
| 대체 타입 검사 | TypeScript 5.9.3, WebJars 의존성 | 앱 검사 통과. React 타입과 Vite 클라이언트 선언 버전이 잠금 파일과 달라 정식 빌드와 구분한다. |

- 변경 파일 지문은 `git ls-files -m -o --exclude-standard -- frontend backend | sort | xargs sha256sum | sha256sum` 기준 `c4c8ba2bc761f5ea4d1e9b39cbe4572af0355b9bf8fcfeb23b74d58114e46cb8`이다.

## 인수인계

- 서버는 NoticeStatusCriteria, SubscriptionNotice, 목록·상세 응답, 회원 매칭과 마이홈 수집을 변경했다. 화면은 App, 공통 필터, 상태 표시, 날짜별 캐시와 검색 복원을 변경했다.
- 종료일이 비어 있으면 원본 상태를 유지한다. 발표 완료 공고는 전체(마감 포함)에서 조회한다.
- 12월 23일 배포 요청을 받았다. 검증한 변경 파일 지문과 원격 main 기준 커밋이 일치한다. PR CI와 병합 후 운영 검증 결과는 해당 PR 및 워크플로에 연결한다.

### 최종 검사

- `node scripts/harness.mjs plan --base fe8d36d` 후 `node scripts/harness.mjs verify --base fe8d36d --scope full --extended` 실행. 하네스 자체 검사, 서버 232건, 인증용 패키징 통과. 하네스에서 건너뛴 PostgreSQL 12건은 같은 소스의 별도 임시 DB 검사에서 통과했다.
- 전체 결과는 실패다. npm 레지스트리 접근이 거부되어 프로젝트용 tsc를 설치하지 못해 빌드 실패. Playwright용 브라우저가 없어 표준 Chromium·iPhone과 실제 인증 검사를 실행하지 못했다. 보고서는 `.harness/reports/2026-12-17T09-08-53-684Z-7229/report.json`이다.
- 다음에는 잠금 파일 기준 의존성과 Playwright 브라우저가 설치된 환경에서 정식 Vite 빌드 및 브라우저 검사를 실행한다. 실제 공공데이터 연동과 배포 후 운영 조회는 미검증이다.

### PR #157 배포 검증

- CI #381에서 오래된 링크의 상충 조건을 그대로 복원하라는 검사와 iPhone 추천 이유 표시 검사가 실패했다. 정식 프런트 빌드·서버·PostgreSQL·실제 로그인 등은 통과했다.
- 특정 상태 우선 규칙에 맞춰 URL 정규화와 초기화 전후 선택값을 확인하고, 마감 포함 및 마감 단독 복원을 따로 검증한다. 추천 공고는 접수 기간 내로 시간을 고정하고 터치 기기에서 탭으로 해당 공고의 추천 설명이 실제 펼쳐졌는지 검사한다.
- 대체 Chromium에서 상세 요소의 검사 범위를 바로잡은 뒤 관련 검사 9건이 통과했다. 앱 코드와 CI 기준은 유지했다. 최종 검증은 갱신된 PR의 전체 CI와 병합 후 운영 검증을 따른다.
