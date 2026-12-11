# 검색엔진 등록

대표 주소: https://cheongyak-one-five.vercel.app/

## 현재 제공하는 정보

- HTML 제목·설명, canonical, Open Graph/Twitter 공유 정보, WebSite JSON-LD.
- JavaScript 실행 전에도 읽을 수 있는 서비스 소개. React가 시작되면 기존 앱으로 대체된다.
- `/robots.txt`: 공개 화면 수집 허용 및 sitemap 위치 제공. API 경로 제외는 크롤링 안내일 뿐 접근 제어가 아니다.
- `/sitemap.xml`: 대표 홈페이지 한 곳만 포함. 공고별 팝업/검색 조건 URL을 개별 검색 문서로 등록하지 않는다.
- 동적 공고 목록은 기존 React/API 로딩 방식이다. 개별 공고의 서버 렌더링 또는 사전 렌더링은 아직 구현하지 않았다.

## 소유자가 진행할 등록

1. 네이버 https://searchadvisor.naver.com/ → 웹마스터 도구에서 대표 주소를 사이트로 추가한다.
2. 소유 확인 방식 중 HTML 태그를 선택한다. 발급된 `naver-site-verification` 메타 태그를 개발자에게 전달한다. 로그인 비밀번호나 API 비밀키는 전달하지 않는다.
3. 메타 태그 배포 후 소유 확인을 완료한다. 사이트맵 제출에 `https://cheongyak-one-five.vercel.app/sitemap.xml`을 입력하고 홈페이지 수집을 요청한다.
4. 구글 https://search.google.com/search-console → URL 접두어 속성으로 대표 주소를 추가한다. vercel.app 도메인 전체를 소유하는 방식이 아니다.
5. HTML 태그 방식의 `google-site-verification` 메타 태그를 전달한다. 배포 후 소유 확인을 완료하고 사이트맵 제출 및 홈페이지 URL 검사에서 색인 생성을 요청한다.

검증용 메타 태그는 원래 공개 HTML에 게시하는 값이다. 실제 발급값을 받기 전에는 임의 값/빈 인증 태그를 추가하지 않는다. 인증 이후에도 태그를 유지한다.

## 미완료 및 후속 작업

- 네이버/구글 소유 인증·사이트맵 제출·색인 생성은 계정에서 확인해야 하며 배포 성공만으로 완료 처리하지 않는다.
- 등록은 검색 노출이나 특정 순위를 보장하지 않는다. 색인과 검색 결과 반영 시점은 검색엔진에 달려 있다.
- 공고명 검색까지 확장하려면 공개 상세 URL, 공고별 HTML/메타 정보, 동적 사이트맵 및 종료·삭제 공고의 응답 정책이 필요하다.
- SPA의 알 수 없는 경로가 홈페이지로 응답하는 현상(soft 404)은 후속 라우팅 개선 대상이다.
- 별도 도메인 도입 시 canonical/공유 URL/JSON-LD/robots/sitemap을 함께 변경하고 이전 주소 리디렉션과 검색엔진 속성을 정리한다.
