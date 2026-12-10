# B안 필터 패널 적용

- 기준 커밋: `0d55fa2bd92e0d8c19415fb0d92d9d15356e8708` (PR #153 배포 완료).
- 목표: 사용자가 선택한 B안의 PC 왼쪽 조건 패널·모바일 하단 조건 창을 실제 탐색 UI에 적용하고 배포한다.
- 제외: API/DB/인증 계약, 수집/메시지 발송/운영 설정 변경. 기존 검색·관심·저장 조건·추천 기능 유지.
- 완료 기준: 조건을 쉽게 찾고 PC/모바일에서 동일하게 적용한다. 모바일 스크롤 중 제목·닫기·결과보기 유지, 닫기 후 초점 복원, 오류 범위 저장 차단, 필터 초기화 일관성, 가로 넘침 없음.

## 구현과 분업

- AGENTS auto 판단 parallel: 총괄은 App/컴포넌트/CSS/설정/문서·통합을 소유하고, 기본 서브에이전트는 E2E 파일만 보완 후 읽기 리뷰한다. 별도 역할 런타임은 없어 기본 에이전트에 범위를 전달했다. 재귀 위임 없음. 브라우저/하네스는 총괄 직렬 실행.
- `FilterSelectFields`를 공통으로 사용해 PC·모바일 지역/공급 방식/주택 유형/접수 상태가 같은 App 상태를 사용한다. 별도 검색 상태나 API를 만들지 않는다.
- PC 금액 상한 선택은 최소를 해제하고 선택 상한을 적용한다. 기존 직접 입력 범위는 custom 선택으로 보존한다. 상세 창의 범위 입력·오류·저장 조건 기능을 유지한다.
- 필터 초기화는 지역·공급·주택·상태·금액·면적·마감 포함을 해제하고 검색어·정렬은 유지한다. 검색 조건 전체 초기화의 기존 되돌리기도 유지한다.
- 모바일 1000px 이하에서 단일 강조 버튼과 하단 시트를 제공한다. 스크롤은 시트 본문에서만 처리하고 제목/닫기/결과보기는 고정한다. 기존 모달 포커스 순환·Escape·초점 복원 훅을 사용한다.
- iPhone 테스트 대상에 신규 filter-panel 시나리오를 추가한다. PC 전용 2개는 iPhone에서 명시적으로 제외한다.

## 검증

- 관련 순수 단위: `node --experimental-strip-types --test frontend/tests/{range-filter,notice-tools,saved-search-tools,recent-search-tools}.test.mjs` 24개 통과.
- E2E: 기존 선택 버튼 검사를 native select의 값/선택 상태 검사로 변경. PC 위치·공급/상한/상태 API/URL 동기화, custom 예산·초기화, 320/390/768px 시트 스크롤·제목/하단 버튼·초점·선택 유지·가로 넘침 회귀를 추가했다.
- 로컬 도구 제약: TypeScript/Vite 실행 파일과 프로젝트 Playwright 브라우저 미설치, Java21 JRE만 있고 Maven/JDK 준비 미완료. 빈 node_modules 디렉터리 때문에 doctor의 의존성 존재 결과만으로 빌드 가능을 판단하지 않는다. 최종 full --extended 하네스로 실패/차단 범위를 기록하고 승인된 PR CI에서 전체 검증한다.
- 실제 단말·스크린리더, 운영 회원별 설정 저장 쓰기는 미검증이며 이번 범위에서 실행하지 않는다.
- 최종 PR head의 CI 통과 후 main 병합·Vercel/Render 자동 배포 리비전/공개 응답을 확인한다. 결과만을 위한 추가 배포는 하지 않고 릴리스 증거와 완료 보고에 남긴다.

- 최종 로컬 `verify --base 0d55fa2b --scope full --extended`: 자체14개 통과, frontend `tsc: not found` 실패(exit127), Chromium/iPhone/Maven/실제 인증 단계 blocked. 보고서 `.harness/reports/2026-12-10T00-48-48-570Z-19861/report.json`. 독립 정적 리뷰 차단 결함 없음. 앱/테스트 지문은 `.harness/filter-b/source-hashes.json`으로 고정했고 결과 문서만 갱신 후 docs 검사를 별도 실행한다. 최종 PR CI로 보완 검증해야 하며 아직 배포 완료가 아니다.
