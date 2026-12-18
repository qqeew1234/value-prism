# [value-prism] Step 4 검수 리포트: 성능·호환성·SEO·보안

- **최종 판정:** Conditional Go
- **검수 기준:** `main @ 3f7a324` / `npm run build`, `npm audit`, `tests/unit/static-audit.test.ts`, Playwright production probe (`https://valueprism.yunyun.page`)
- **저장 파일:** `reports/value-prism_step4_report.md`
- **요약:** Blocker 0건, Major 4건, Minor 4건, 확인 불가 5건. 의존성 취약점 0, 하드코딩 시크릿/인젝션 싱크 없음, 보안 헤더·컴플라이언스 고지는 양호하다. 다만 SPA soft 404(noindex 부재), 프로덕션 CLS 0.1 초과(3개 측정 라우트), 자격 증명 없는 세션 발급·D1 쓰기, 개인정보처리방침/이용약관 부재가 주요 리스크다.

## 1. 보안 및 비기능 결함 목록

| ID | 심각도 | 분류 (보안/성능/SEO/법무) | 위치 (`파일:라인`) | 원문 코드 인용 | 영향 / 공격·장애 경로 | 권고 조치 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| S4-01 | Major | SEO | `wrangler.jsonc:20-24`, `index.html:12`, `src/client/pages/NotFoundPage.tsx`, `src/client/components/layout/AppShell.tsx:124-131` | `wrangler.jsonc:22` `"not_found_handling": "single-page-application"`; `index.html:12` `<link rel="canonical" href="https://valueprism.yunyun.page/" />` | 운영 `GET /this-does-not-exist` → **HTTP 200**, `text/html`, 원본 HTML canonical `/`, `X-Robots-Tag` 없음, `meta robots noindex` 없음. 무한한 가짜 URL이 200으로 응답해 검색엔진에 soft 404로 인덱싱될 수 있음 (실측 2026-12-18 09:06 UTC) | Worker 또는 Cloudflare Rules에서 비-API 미존재 경로에 404 상태 + `X-Robots-Tag: noindex`를 반환하거나, SPA 셸에 `noindex` 주입 로직 추가 후 회귀 테스트. |
| S4-02 | Major | 성능 (Core Web Vitals) | `src/client/components/AsyncState.tsx:6-19` 스켈레톤, `src/client/components/layout/AppShell.tsx`(비동기 데이터 렌더) | 프로덕션 Playwright 실측 CLS: `/` **0.221**, `/etfs/IWVL` **0.141~0.209**, `/wire` **0.112~0.324**, `/screener` 0.09. Layout shift 소스: `footer.border-t.mt-6.py-4` 및 비동기 데이터 도착 후 삽입되는 `div.grid.grid-cols-1...` | 데이터 로딩 후 콘텐츠·푸터가 밀려 CLS 목표(<0.1) 위반. 느린 네트워크에서 체감 흔들림 악화 | 스켈레톤 높이를 실제 카드 높이와 일치시키고, 푸터를 초기 레이아웃에서 하단 고정 또는 최소 높이 예약. 차트/그리드 영역 `min-height` 예약. |
| S4-03 | Major | 보안 (인가) | `src/worker/routes/account.ts:32-76`, `src/worker/schemas.ts:4-8`, `src/worker/lib/auth.ts:134-139` | `account.ts:53-62` `"const userId = await deriveUserId(email); ... await repo.upsertUser({...}); const token = await signSessionToken(...)"`; `schemas.ts:5` `"email: z.string().email().default('analyst@valueprism.app')"` | 인증 없이 임의 이메일로 (1) D1 `users` 행을 무제한 upsert(스토리지/비용 고갈), (2) 타인 이메일의 userId로 서명 세션을 발급받아 `GET /api/watchlist`·`POST/DELETE /api/watchlist/:figi`로 해당 사용자 데이터 조회·변조, (3) 빈 바디로 시드 계정 세션 획득. 레이트리밋·이메일 소유 검증·CSRF/Origin 검사 없음 | 자격 증명 검증(OAuth/매직링크) 도입, `POST /api/auth/session` 및 Watchlist 변경 라우트에 Rate limiting·Origin 검증 적용, 데모 세션이라면 격리된 네임스페이스와 만료 정책 명시. |
| S4-04 | Major | 법무 (필수 고지) | `src/client/components/layout/AppShell.tsx` 푸터·라우트 목록, `src/client/App.tsx` | 저장소 전체에서 개인정보처리방침·이용약관·`privacy`·`terms` 라우트/링크 0건. 반면 `users` 테이블에 이메일·표시명을 저장(`migrations/0004_auth_watchlist_forensic.sql`) | 공개 운영 시 개인정보(이메일) 수집·보관에 대한 처리방침/동의 절차 부재. 필수 법적 고지 해당 여부는 관할 법무 확인 필요 | 개인정보처리방침·이용약관·쿠키/세션 고지 페이지와 푸터 링크 추가, 계정 생성 시 동의 흐름 정의. 법무 검토 후 확정. |
| S4-05 | Minor | SEO | `index.html:13-26` | `og:title`/`og:description`/`og:url`/`twitter:card=summary`는 있으나 `og:image`·`twitter:image` 0건 | 소셜/메신저 공유 시 이미지 없는 카드로 노출, CTR 저하 | 대표 1200×630 OG 이미지 제작·정적 자산 추가 및 `og:image`/`twitter:image`/`twitter:card=summary_large_image` 지정. |
| S4-06 | Minor | 보안 (헤더 정합) | `src/shared/securityHeaders.ts:66-68`, `public/_headers:18` vs 운영 응답 | 정책 `'Strict-Transport-Security': 'max-age=31536000; includeSubDomains'` vs 운영 `strict-transport-security: max-age=15552000; includeSubDomains` | Cloudflare 존 HSTS 설정이 앱 정책(365일)보다 짧은 180일로 덮어씀. `preload` 미포함 | Cloudflare HSTS 설정을 12개월로 맞추거나 정책 상수를 180일로 내려 단일화. |
| S4-07 | Minor | SEO (SPA 메타) | `index.html:6-26`, `src/client/components/layout/AppShell.tsx:120-176` | 원본 HTML은 모든 경로에서 동일한 4,296B 셸(`<title>Value Prism — Global Developed Value ETF Intelligence Terminal</title>`, canonical `/`). 클라이언트 JS 실행 후에만 `"document.title = `Value Prism — ${label}`"` 및 canonical/description/OG 갱신 | JS를 실행하지 않는 소셜 크롤러/일부 봇은 `/etfs/IWVL` 등 모든 공유 링크를 홈으로 인식. Googlebot은 렌더링하지만 초기 HTML 메타는 부정확 | 주요 라우트에 대해 엣지 프리렌더/동적 메타 주입 또는 `og:url`·canonical을 Worker HTML 리라이트로 제공. |
| S4-08 | Minor | 모니터링/보안 | `src/shared/securityHeaders.ts:37-58`, `public/_headers` vs 운영 HTML | 운영 HTML에 Cloudflare가 주입한 인라인 스크립트(`sha256-Rs79XFj8Sogo3H+bp1XNx5veZbu75TMB3IR4UHlT/QY=`)와 `https://static.cloudflareinsights.com/beacon.min.js/...`가 CSP(`script-src 'self' 'sha256-ZdfDsi...'`)에 의해 차단됨 | 페이지 로드마다 콘솔 CSP 오류 2건 발생, Cloudflare Web Analytics 전송 차단(수집 0). 보안 정책 자체는 의도대로 동작 | Cloudflare Web Analytics를 유지하려면 CSP `script-src`/`connect-src`에 `https://static.cloudflareinsights.com` 허용(또는 비컨 비활성화)하고, CF 자동 주입 스크립트 정책을 문서화. 상세는 Step 6 S6-04. |

## 2. 실행한 스캔·측정 결과

| 도구/명령 | 결과 요약 | 비고 |
| :--- | :--- | :--- |
| `npm audit` | `found 0 vulnerabilities` | high+ CI 게이트(`.github/workflows/ci.yml:36-37`) 통과 |
| `npm run build` | 성공 | Worker SSR `dist/value_prism/index.js` 546,847B; 클라이언트: `react-vendor` 262,875B(gzip 83.50kB), `charts-vendor` 185,839B(gzip 60.02kB), `index` 61,753B, 라우트 청크 12~35kB, CSS 34,231B. 500kB 초과 청크 경고 0건 |
| 빌드 산출물 시크릿/소스맵 검사 | 누출 0건 | `dist/` 내 `*.map`, `.dev.vars`, `.env*` 없음(CI `ci.yml:51-68`·`deploy.yml:45-62` 게이트와 동일); `npm run build`가 `strip-build-secrets.mjs` 실행 |
| 정적 보안 감사 (`tests/unit/static-audit.test.ts`) | 통과 | 하드코딩 API 키/시크릿 0건(`:127-135`), `public/_headers` CSP 패리티(`:137-150`), `addCandlestickSeries` v4 API 0건(`:53`), `news_source_articles` 본문 컬럼 0건(`:116-125`) |
| SQL/주입 정적 점검 | 위험 0건 | `repository.ts`의 동적 SQL은 `IN (${placeholders})` 자리표시자 반복뿐이며 모든 값 `.bind(...)`; `dangerouslySetInnerHTML`/`innerHTML =`/`eval(`/`new Function` 0건 (문자열 `.exec(` 정규식 2건은 `sync.ts:43`, `secNportAdapter.ts:93`). 사용자 입력 URL fetch 없음(SSRF 표면 없음) |
| TLS/HTTPS·보안 헤더 (운영) | 통과 | `http://` → 301 → https; 운영 응답에 `content-security-policy`, `x-frame-options: DENY`, `x-content-type-options: nosniff`, `referrer-policy: strict-origin-when-cross-origin`, `permissions-policy`, `cross-origin-opener-policy: same-origin` 확인. TLS 인증서 `CN=yunyun.page`, SAN `valueprism.yunyun.page`, `*.valueprism.yunyun.page`, 유효 2026-12-07 ~ 2027-03-07, 검증 통과 |
| 프로덕션 성능 실측 (Playwright Chromium 1280×900) | `/`: TTFB 465ms, LCP 1508ms, CLS 0.221, transfer 148KB; `/screener`: LCP 216ms, CLS 0.09, transfer 14KB; `/etfs/IWVL`: LCP 220ms, CLS 0.141, transfer 11KB; `/wire`: LCP 200ms, CLS 0.112, transfer 16KB | LCP <2.5s 충족, CLS 3개 라우트 목표 초과(S4-02) |
| 컴플라이언스 정적·API 점검 | 통과 | `/api/pulse`에 `disclaimer`·`universeNotice` 포함; AI 출력 응답에 `aiProvenance`(`EU_AI_ACT_ART_50`, 모델 ID) 존재; `AiProvenanceBadge`가 BriefingCard/CatalystWire/StockDetailTabs/ValueTrapCard/WireNewsList에서 사용; 최대 뉴스 스니펫 137자 ≤ 240; `news_source_articles`에 `body`/`full_text` 컬럼 없음 |
| 하드코딩 시크릿/환경변수 노출 점검 | 통과 | 클라이언트 번들에 서버 전용 키 이름/값 없음; `import.meta.env`는 `VITE_*`만 사용; 시크릿 로그 마스킹 `src/worker/lib/logger.ts:1` |

## 3. 확인 불가 항목 (Unverified)

- **INP(Interaction to Next Paint)**: 실사용 RUM/상호작용 추적 데이터가 없어 실측 불가(랩 측정만 수행).
- **저속 네트워크/실기기 Core Web Vitals**: 3G/4G 스로틀링 및 모바일 실기기 Lighthouse 미실행.
- **운영 부하·동시성 테스트**: D1/KV 동시 요청 부하, Worker CPU/서브리퀘스트 한도 소진 시나리오 미검증.
- **외부 인프라 보안 설정**: Cloudflare WAF/봇 관리/방화벽 규칙, DNSSEC, TLS 구성 등급(SSL Labs 등) 미점검(대시보드 접근 권한 없음).
- **법적 고지 의무 범위**: 개인정보처리방침·이용약관 필수 여부 및 데이터 라이선스(Twelve Data 등) 법적 검토 문서 미확인 — 법무 검토 필요.
