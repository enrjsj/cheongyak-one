# 상세 팝업의 사용할 수 없는 기능 미노출

- 기준 HEAD: `f5580e99a8838b02b4dc00f22bfd1abcccf8c1cd`. 이전 행복주택 구현 및 기록의 미커밋 변경을 그대로 보존했다.
- 요청: 임대 공고의 필요 현금 계산기 미적용 안내와 AI 연결 준비 안내가 불필요하면 숨긴다.
- 모드: single. 두 컴포넌트의 단순 조건부 렌더링과 관련 테스트만 수정하며 API·DB 계약은 유지한다. React skill의 훅 순서/조건부 렌더링/오류 복구를 점검했다.
- 변경: CashPlanCalculator는 임대 판정 시 null 반환. AiConsultationPanel은 비로그인, 가용성 확인 중, available=false이면 null 반환한다. 가용성이 true인 상담 기능과 연결 확인 실패·상담 오류의 기존 복구 동작은 유지한다. 모든 훅은 조건부 반환보다 먼저 실행된다.
- 테스트: 기존 임대 접근성/행복주택 E2E를 박스·이동 버튼 부재로 갱신. AI 비로그인/미연결 숨김 및 분양 계산기 유지, 확인 중 숨김→가용성 true 후 표시 시나리오 추가. 기존 동의·상담·401·503 재시도 시나리오 유지.
- 개발 중 검증: `node --experimental-strip-types frontend/tests/cashPlan.test.mjs` 14개, `frontend/tests/happy-housing.test.mjs` 4개 최초 통과. 처음 cash-plan.test.mjs 경로로 시도한 명령은 파일명 오류로 미실행, 실제 camelCase 파일명을 확인해 실행했다. `git diff --check` 통과.
- 검증 한계: 순수 분류/계산18개 통과는 React 렌더링 검증을 대체하지 않는다. frontend 의존성/tsc와 Playwright 바이너리 미준비, Java 컴파일러 및 Maven 실행 경로 미준비로 빌드·브라우저·실제 인증 검증은 제약이 있다. 기존 네트워크 제한 변경은 요청하지 않았다.
- 최종 검증: 현재 통합 변경을 고정한 후 full --extended 하네스를 수행하고 아래에 결과를 남긴다. 이전 UI 결과를 변경 후 통과로 재사용하지 않는다.
- 범위 제외: 운영 수집/삭제/AI 호출, 커밋·푸시·배포. 마이홈 승인 서비스 불일치 이슈는 별개이며 운영 계정의 단지정보 HWSPR04 승인이 모집공고 HWSPR02 승인을 대체하지 않는다.


## 최종 결과

- `node scripts/harness.mjs verify --base f5580e99a8838b02b4dc00f22bfd1abcccf8c1cd --scope full --extended`: **failed**. `.harness/reports/2026-12-09T00-52-19-589Z-11204/report.json`.
- 하네스 자체14개 통과. frontend 빌드는 `tsc: not found`/exit127, Chromium·iPhone은 브라우저 미설치로 blocked, backend/auth-build는 Maven 실행 경로 미준비로 blocked, 실제 인증은 선행 빌드·브라우저 미준비로 blocked. 새 화면 테스트 실행/화면 렌더링/모바일 실제 동작은 미검증.
- 최종 실행 직후 전체 fingerprint 동일 확인. 결과 Markdown만 추가하고 앱/테스트 파일 SHA256 동일 확인 후 docs 하네스 별도 실행. 증거 `.harness/dec09-detail-visibility/`.
- 다음 검증: 의존성이 준비된 환경에서 core-flows의 AI 관련 테스트, accessibility의 임대 아파트 테스트(Chromium/iPhone), happy-housing 및 기존 분양 현금계획 흐름을 실행하고 최종 통합 검사를 완료한다. 운영 AI 호출은 사용하지 않는다.
