# [value-prism] Step 6 검수 리포트: 오픈 직후 운영(Production) 검증

- **운영 상태 판정:** Degraded (부분 이상 - 핫픽스 필요)
- **검증 시각:** `2026-12-18 18:07 KST` (`2026-12-18T09:06:48Z` ~ `09:08Z` UTC 수집)
- **대상 도메인:** `https://valueprism.yunyun.page`
- **저장 파일:** `reports/value-prism_step6_report.md`
- **요약:** Blocker 0건, Major 5건, Minor 4건, 확인 불가 5건. 핵심 페이지 8개·robots·sitemap·주요 API는 모두 200이고 HTTPS 강제·TLS 체인은 정상이다. 다만 운영 시세 45종목 중 38종목 차트가 2026-12-04 종료 합성 봉으로 고정, `/api/sync/health`가 OpenFIGI 미구성으로 영구 `degraded`, 404 경로가 200 SPA 셸 반환, CSP가 Cloudflare Analytics 비컨을 차단, 3개 라우트 CLS 0.1 초과 상태다.

## 1. 엔드포인트 및 리다이렉트 점검 결과

| URL | 기대 결과 | 실제 HTTP 상태 / 최종 URL | 응답 시간 | 판정 |
| :--- | :--- | :--- | :--- | :--- |
| `http://valueprism.yunyun.page/` | 301 → https | 301 → `https://valueprism.yunyun.page/` → 200 | - | Pass |
| `/` | 200 OK | 200, 4,296 B, `text/html`, CF `HIT` | 146 ms | Pass |
| `/screener` | 200 OK | 200, 4,296 B SPA 셸, CF `HIT` | 147 ms | Pass |
| `/compare` | 200 OK | 200, 4,296 B SPA 셸, CF `HIT` | 148 ms | Pass |
| `/etfs` | 200 OK | 200, 4,296 B SPA 셸, CF `HIT` | 150 ms | Pass |
| `/etfs/IWVL` | 200 OK | 200, 4,296 B SPA 셸, CF `HIT` | 160 ms | Pass |
| `/stocks/BBG001S5V8V9` | 200 OK | 200, 4,296 B SPA 셸, CF `HIT` | 200 ms | Pass |
| `/wire` | 200 OK | 200, 4,296 B SPA 셸, CF `HIT` | 170 ms | Pass |
| `/sync` | 200 OK | 200, 4,296 B SPA 셸, CF `HIT` | 215 ms | Pass |
| `/robots.txt` | 200 OK | 200, 76 B, `text/plain` | - | Pass |
| `/sitemap.xml` | 200 OK | 200, 2,110 B, `application/xml` (13 URL: 정적 라우트 + ETF 7종) | - | Pass |
| `/api/health` | 200 OK | 200, 1,078 B, `no-store` 계열 | 831 ms | Pass (지표 불일치 S6-08) |
| `/api/pulse` | 200 OK | 200, 89,736 B, `public, max-age=60, stale-while-revalidate=300` | 389 ms | Pass (데이터 신선도 S6-02) |
| `/api/sync/health` | 200 OK | 200, 12,811 B, `no-store`, `overallStatus: "degraded"` | 616 ms | Fail (S6-01) |
| `/api/auth/me` | 200 OK | 200, 56 B (`authenticated: false`) | 164 ms | Pass |
| `/this-does-not-exist` | 404 (또는 noindex) | **200**, SPA 셸, canonical `/`, `X-Robots-Tag` 없음, `noindex` 없음 | - | Fail (S6-03) |
| `/etfs/NOPE` | 404 (또는 noindex) | **200**, SPA 셸, canonical `/`, `X-Robots-Tag` 없음, `noindex` 없음 | - | Fail (S6-03) |
| `https://www.valueprism.yunyun.page/` | 301 → apex | DNS `ENOTFOUND` (해석 불가; 인증서 SAN에는 `*.valueprism.yunyun.page` 포함) | - | Fail (S6-06) |
| TLS 인증서 | 유효 체인 | issuer Google Trust Services, CN `yunyun.page`, SAN `valueprism.yunyun.page`·`*.valueprism.yunyun.page`, 유효 2026-12-07 ~ 2027-03-07, 검증 통과 | - | Pass |
| 보안 헤더 (운영 HTML/API) | 정책 일치 | CSP·`X-Frame-Options: DENY`·`X-Content-Type-Options: nosniff`·`Referrer-Policy`·`Permissions-Policy`·`COOP` 확인. HSTS는 `max-age=15552000; includeSubDomains`로 앱 정책(31536000)과 불일치 | - | Pass (S6-07) |
| HTML 캐시 헤더 | 정상 캐시 정책 | `public, max-age=0, must-revalidate` (CF `HIT`) | - | Pass |
| 404/noindex 제거 여부 | 운영은 noindex 없음 | 운영 정상 라우트 `meta robots` 없음(의도대로). JS 하이드레이션 후 라우트별 title/canonical/description 갱신 확인(`/` → `Value Prism — Pulse`, `/etfs/IWVL` → `Value Prism — ETFs`, `/wire` → `Value Prism — Wire`). 초기 HTML은 모든 라우트 공통 canonical `/` | - | Pass (S6-03/S6-09) |

### 운영 스모크·브라우저 관측 요약

- **Playwright Chromium 1280×900 운영 실측**: `/` LCP 1,508 ms·CLS **0.221**·TTFB 465 ms·transfer 148 KB(decoded 508 KB); `/screener` LCP 216 ms·CLS 0.090; `/etfs/IWVL` LCP 220 ms·CLS **0.141**; `/wire` LCP 200 ms·CLS **0.112**. CLS 원인은 초기 레이아웃 이후 삽입되는 `footer.border-t`·비동기 `div.grid`·SVG 마커.
- **콘솔 오류(운영 `/` 로드)**: 2건 모두 CSP 차단 — (1) Cloudflare가 주입한 인라인 스크립트(`sha256-Rs79XFj8Sogo3H+bp1XNx5veZbu75TMB3IR4UHlT/QY=`)가 앱 CSP(`script-src 'self' 'sha256-ZdfDsiqvUmg8zJyNixYBJKqPYdArT3biX++jX5vQNDg='`)에 차단, (2) `https://static.cloudflareinsights.com/beacon.min.js/vce701823e78c4301a35b7e07294d87301792088814092` 차단 → Cloudflare Web Analytics 비컨 미전송.
- **데이터 신선도 실측**: `/api/pulse`에서 `IWVL`·`XDEV` `lastSyncedAt: "2026-12-06T06:00:00.000Z"`(시드 타임스탬프), `AVDV` `2026-12-16T16:48Z`, 나머지 `2026-12-17`; 시세 단계 `"3 ETFs, 0 listings, 0 bars · credits 0/700 day (4 plan-skipped)"`. `/api/screener?limit=45` 전수 → `/api/stocks/:figi/bars?range=6M` 조회 시 최종 봉이 **2026-12-04 38종목**, 2026-12-11 6종목, 2026-12-14 1종목. 예: Toyota(`BBG001S5K8S5`) 130봉 최종 2026-12-04 close 2845, Shell(`BBG001S5V8V9`) 최종 2026-12-04. `bootstrap.ts:426` 합성 봉 INSERT 경로와 일치.
- **동기화 헬스 실측**: `overallStatus: "degraded"`, 단계별 11 operational / 1 not_configured(`openfigi`: "OpenFIGI resolution runs in the GitHub Actions batch only (no Worker key); synthetic FIGIs cover the gaps."), `hasOpenFigi: false` 하드코딩(`sync.ts:167`)으로 항상 degraded.
- **계정/쓰기 스모크**: 운영 테스트 계정이 지정되지 않아 운영 D1의 사용자 데이터·Watchlist는 변경·생성하지 않음. `/api/auth/me` 읽기 전용 200 확인. 로컬 dev에서 동일 코드 경로의 세션 발급·Watchlist 추가/삭제 및 정리 완료(Step 3 참조).

## 2. 발견된 운영 이상 및 결함

| ID | 심각도 | 영역 (도메인/기능/분석/에러율) | 관측 근거 (상태코드·로그·타임스탬프) | 즉시 조치 / 롤백 권고 |
| :--- | :--- | :--- | :--- | :--- |
| S6-01 | Major | 모니터링 (동기화 헬스) | 2026-12-18 09:07Z `GET /api/sync/health` 200, `overallStatus: "degraded"` (11 operational / 1 not_configured `openfigi`). `src/worker/routes/sync.ts:167` `"hasOpenFigi: false"` + `src/worker/services/sync/health.ts:428` `notConfigured > 0` → degraded 고정 | OpenFIGI를 `n/a`로 분리해 overallStatus에서 제외하거나 배치 헬스로 이관. 핫픽스 배포(롤백 사유 아님). |
| S6-02 | Major | 기능 (시세 데이터 신선도·무결성) | 2026-12-18 09:07Z `/api/pulse`·`/api/screener`·전 종목 bars 실측: 38/45종목 최종 봉 2026-12-04(합성 시드 종료일 `seedData.ts:2263`), IWVL/XDEV `lastSyncedAt` 2026-12-06, 4개 플랜 스킵으로 당일 크레딧 0/700 사용 | 프로덕션에서 합성 봉 자동 시딩(`bootstrap.ts:403-445`) 중단 및 Twelve Data 플랜/배치 커버리지 점검. 실데이터 백필 후 재배포. |
| S6-03 | Major | SEO (soft 404) | 2026-12-18 09:06Z `GET /this-does-not-exist`, `/etfs/NOPE` → HTTP **200**, SPA 셸(4,296 B), `X-Robots-Tag` 없음, `meta robots noindex` 없음 | 비-API 미존재 경로에 404 상태 + `X-Robots-Tag: noindex` 반환하도록 Worker/Cloudflare 규칙 핫픽스. |
| S6-04 | Major | 분석 (Analytics 미수집) | 운영 `/` Playwright 로드 콘솔: CSP가 `static.cloudflareinsights.com/beacon.min.js`와 CF 주입 인라인 스크립트 차단(2건). `src/shared/securityHeaders.ts:37-58` | Cloudflare Web Analytics를 사용할 거면 CSP에 `https://static.cloudflareinsights.com`(`script-src`/`connect-src`) 및 주입 스크립트 허용 규칙 추가, 아니면 CF Analytics 자동 주입 비활성화하고 대체 분석 도구 연동. |
| S6-05 | Major | 성능 (Core Web Vitals) | 운영 2026-12-18 측정: `/` CLS **0.221**, `/etfs/IWVL` **0.141**, `/wire` **0.112** (LCP는 200~1,508 ms로 양호). 비동기 데이터·푸터 삽입으로 레이아웃 시프트 | 스켈레톤 높이 예약·푸터 하단 예약·차트/그리드 `min-height` 고정 핫픽스. |
| S6-06 | Minor | 도메인 (www) | `www.valueprism.yunyun.page` DNS `ENOTFOUND`(인증서 SAN `*.valueprism.yunyun.page`는 포함). apex는 정상 200 | www → apex 301을 원하면 Cloudflare DNS에 `www` CNAME/프록시 레코드 + Redirect Rule 추가. 사용하지 않으면 현 상태 유지 문서화. |
| S6-07 | Minor | 보안 헤더 | 운영 `strict-transport-security: max-age=15552000; includeSubDomains` vs 앱 정책 `securityHeaders.ts:67` `"max-age=31536000; includeSubDomains"`, `preload` 없음 | Cloudflare HSTS 설정을 12개월로 맞추거나 앱 정책 상수를 180일로 정렬. |
| S6-08 | Minor | 모니터링 (지표 불일치) | 운영 `/api/health` `geminiMode: "deterministic-fallback"`, `marketDataProvider: "github-actions-batch"` vs `/api/sync/health` 최신 실행 `geminiMode: "live-api"`·어댑터 `twelve-data`, `marketaux-live`, `edinet-v2-live` | `/api/health`가 배치 최신 실행 상태를 참조하도록 지표 소스 통일. |
| S6-09 | Minor | SEO/메타 | 모든 라우트 초기 HTML 4,296 B 동일: `<title>Value Prism — Global Developed Value ETF Intelligence Terminal</title>`, canonical `https://valueprism.yunyun.page/`; JS 실행 후에만 라우트별 메타 갱신. `og:image` 없음 | 주요 라우트 엣지 프리렌더/메타 주입, 1200×630 OG 이미지 추가. |

## 3. 후속 모니터링 항목 (오픈 후 24시간~1주)

- **24시간 내**: `/api/sync/health` `overallStatus`가 `degraded`로 고정되는지, `sync-daily.yml`(06:00 KST)·`sync-ishares-csv.yml`(06:30 KST) 성공/실패 이력, 5xx 및 Worker 예외율(0% 유지), `/api/pulse` 응답 크기(89.7 KB)·p95 지연 시간 회귀 여부.
- **24시간 내**: 실데이터 반영 후 종목별 최종 봉 날짜 분포 재측정 — 2026-12-04 고정 종목이 감소하는지, 합성 봉 종료일(2026-12-04) 고정 종목 비율 38/45 → 0% 목표.
- **48시간 내**: Cloudflare Zinc/Web Analytics 실시간 페이지뷰·Core Web Vitals(CLS) 수집 복구 확인(S6-04 해소 후), 검색엔진 크롤링 시 `/this-does-not-exist` 200 노출 여부, Google Search Console soft 404 리포트.
- **1주 내**: CLS 필드 데이터(3개 라우트 <0.1 목표), INP 필드 값, `/api/auth/session`·Watchlist 경로 비정상 트래픽(이메일 추측/대량 요청) 징후, Cloudflare WAF·레이트리밋 로그.
- **1주 내**: `www` 호스트 유입/리다이렉트 필요성, HSTS 180일 설정 유지 여부, OG 이미지 적용 후 소셜 카드 미리보기, 의존성 보안 알림 및 D1 저장소 사용량 추이.
- **롤백 트리거**: 핵심 라우트 5xx/404 발생, SSL/도메인 접속 불가, 세션/Watchlist 전면 오류, 배치 실패로 시세 48시간 이상 정지 시 `wrangler deployments`/`wrangler rollback` 절차 검토(이번 검수 시점에는 핵심 페이지 200·TLS 정상이므로 즉시 롤백 권고 없음).

## 4. 확인 불가 항목 (Unverified)

- **배포 전후 에러율·p95 추이**: Cloudflare/Sentry 등 대시보드·API 접근 권한이 없어 시계열 5xx 비율·p95·Worker CPU/메모리 지표를 비교하지 못함(단발 HTTP 응답 시간만 실측).
- **실시간 Analytics 대시보드**: Cloudflare Web Analytics가 CSP 차단 상태이고 GA4 등 별도 도구 설정도 확인되지 않아 실제 페이지뷰·전환 이벤트 수집량을 확인할 수 없음.
- **실사용자 로그인/폼 제출 스모크**: 운영 테스트 전용 계정이 지정되지 않아 운영 환경에서 고객 데이터 무수정 원칙에 따라 로그인·Watchlist 쓰기 흐름은 운영에서 실행하지 않음(로컬 dev 동일 코드 경로만 검증).
- **GitHub Actions 운영 실행 이력**: `sync-daily.yml`/`sync-ishares-csv.yml` 최근 성공 여부·소요 시간은 저장소 외 GitHub 설정이므로 확인 불가.
- **Search Console/검색 인덱싱 및 DNS 전파**: Google Search Console·Cloudflare DNS 존 전체 레코드(예: `www` 미설정 의도 여부)·WAF 규칙은 권한 없이 확인 불가.
