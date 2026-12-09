# 행복주택 탐색 1차

- 기준: `f5580e99a8838b02b4dc00f22bfd1abcccf8c1cd`, 시작 clean.
- 목표: 행복주택 공급유형 검색, 저장 조건/추천/알림 공통 매칭, 임대 정보 구분.
- 제외: 운영 동기화/키 등록, 월 임대료 추정, 소득·자산 자격심사, 커밋/푸시/배포.
- 계약: 기존 `SupplyType`에 `HAPPY_HOUSING` 추가. `rentType`의 양끝 ASCII 공백 제거 후 `행복주택` 정확 일치. 공식 원본 `suplyTyNm`을 수집 시 정규화하며 제목으로 분류하지 않는다. 공공임대는 행복주택을 포함하고 분양은 제외한다. 기존 저장 VARCHAR(20) 사용, migration 없음.
- 월 임대료: 공식 필드/단위 실응답 미확인이라 새 금액 필드 대신 원문 확인 안내. 기존 보증금 의미 유지.

## 분업

- AGENTS 자동 분업 지침에 따라 parallel. backend/frontend 역할 지침을 기본 에이전트에 전달; 각 `/workspace/happy-backend`, `/workspace/happy-frontend` 격리 worktree, 동일 기준.
- backend: Java 및 테스트. frontend: src/api.ts 포함 화면·단위·브라우저 테스트. 총괄: 계약/문서/통합/최종 하네스. 재귀 위임 없음.
- 포트 공유 E2E와 전체 하네스는 총괄만 직렬 수행.

## 확인 사항

- 2026-12-08 공개 `/api/v1/notices/freshness` 읽기: MYHOME_PUBLIC_RENTAL configured=false, UNAVAILABLE, 최근 시도 SKIPPED, 수집 0건. 운영 키 값은 조회하지 않았다.
- [마이홈 모집공고 API](https://www.data.go.kr/data/15108420/openapi.do)의 행복주택 구분을 기존 수집 경로에 활용한다. 실수집은 키 등록 후 별도 검증 필요.
- 기존 공공임대 minPrice만 있고 maxPrice 없을 때 가격 하한 필터에서 제외되는 제약은 이번에 변경하지 않는다.

## 검증

- 통합본에서 `node --experimental-strip-types frontend/tests/*.test.mjs`를 파일별 직접 실행: 35파일, 234개 최초 통과/실패0. `.harness/happy-housing/node-results.json` 및 파일별 로그. npm test의 TypeScript/Vite 빌드를 대체하지 않는다.
- `git diff --check` 통과. 총괄은 SQL/Java/TS 분류, enum 저장 VARCHAR(20), API 요청/응답, 기존 필터 매핑, 알림 금액 의미를 정적으로 검토했다. 독립 reviewer는 사용량 한도로 실행 실패하여 미완료.
- 추가 테스트: 프런트 단위4, 브라우저3(PC/모바일 필터·URL·북마크·상세/계산 차단), 백엔드 공통 SQL/메모리 계약·저장조건 roundtrip·추천/신규알림/중복 방지·카카오 금액 레이블. 백엔드와 브라우저 테스트는 미실행.
- 환경: registry.npmjs.org CONNECT 403, 추가 npm/Playwright 호스트 요청은 published configuration 허용 범위 밖으로 거절. 설정 변경 없음. Maven 배포본은 허용된 Apache 도메인에서 준비했지만 JRE만 있고 javac 없음. 의존성 준비 미완료 상태에서 다운로드 중단.
- PostgreSQL migration 없음. 추가한 SQL predicate의 실제 PostgreSQL 동작은 미검증. Java/H2·실제 인증·Chromium/iPhone·TypeScript/Vite·실수집·실카카오 수신도 미검증.
- 기본 auth E2E 8081은 현재 Cloud 예약 포트이므로 재개 시 ignored 로컬 설정에서 18081 등으로 변경한 뒤 실행해야 한다. 이번에는 인증 서버를 시작하지 않았다.
- 원격 반영 전 프런트·백엔드 동시 호환성 검증 필요: 구버전 API는 HAPPY_HOUSING 값을 받지 못한다.
- 구현/테스트/문서 고정 후 final full --extended 하네스 수행, 결과는 아래 추가.


### 최종 하네스 결과

- `node scripts/harness.mjs verify --base f5580e99a8838b02b4dc00f22bfd1abcccf8c1cd --scope full --extended`: **failed**, exit1. 보고서 `.harness/reports/2026-12-08T02-18-13-010Z-2507/report.json`.
- 하네스 자체14개 최초 통과. frontend는 `tsc: not found`로 exit127. npm 다운로드가 차단돼 빈 패키지 디렉터리만 있어 doctor 의존성 존재 검사가 준비 완료를 보장하지 못했다. Chromium/iPhone은 바이너리 없음, backend/auth-build는 실행 PATH의 Maven 준비 미완료로 blocked, auth-browsers는 선행 빌드/브라우저 부재로 blocked.
- 도구가 갖춰진 환경에서 새 백엔드/브라우저 회귀 및 최종 full --extended를 실행해야 한다. 위 단위234개 성공을 빌드/통합검증 성공으로 해석하지 않는다.
- 최종 실행 직후 하네스 전체 fingerprint 동일 확인. 문서 결과만 보충 후 `.harness/happy-housing/final-source-hashes.json`의 앱·테스트24파일 SHA256 동일 확인, docs 하네스 별도 실행.

### 다음 작업

1. JDK21/Maven·npm 패키지·Playwright Chromium/WebKit을 허용된 검증 환경에 준비하고 로컬 회귀 검증 및 미완료 독립 리뷰 수행.
2. 마이홈 API 활용신청/승인 후 Render 백엔드 환경변수 `MYHOME_API_KEY`에 해당 서비스 인증키 등록. 실제 운영 설정 변경은 이번 작업에서 하지 않음.
3. 키 등록·배포 후 별도로 승인된 실제 수집에서 행복주택 공급유형 값/보증금 단위/금액 누락을 확인. 월 임대료 필드와 단위를 확인한 뒤 별도 저장·표시 확장.
4. 소득·자산·대학생/청년/신혼부부별 사전점검은 공고별 공식 기준을 설계한 후 구현.

커밋·푸시·배포 미실행. 현재 로컬 변경만 있으며 DB schema/운영 설정 변경 없음.
