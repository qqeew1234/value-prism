# [value-prism] Step 3 검수 리포트: 핵심 사용자 여정 및 기능

- **최종 판정:** No-Go
- **실행 환경:** `local dev http://localhost:5173 (Vite + workerd, D1/KV local) / read-only production probes → https://valueprism.yunyun.page / main @ 3f7a324`
- **저장 파일:** `reports/value-prism_step3_report.md`
- **요약:** Blocker 1건, Major 3건, Minor 0건, 확인 불가 3건. 단위·통합·E2E 테스트는 전부 통과(125 + 9)했고 인증·티어·Watchlist 기본 흐름과 API 오류 처리는 정상이다. 그러나 운영 차트 API가 45종목 중 38종목에 합성 봉(2026-12-04 종료)을 시드 데이터로 반환하며, 빈 바디 세션 발급·이메일만으로 타 사용자 Watchlist 접근 가능·SPA soft 404가 남아 있다.

## 1. 실행 명령 및 결과 로그

| 명령어 | 종료 코드 | 요약 (Pass / Fail / Skip) | 비고 |
| :--- | :--- | :--- | :--- |
| `npm test` (Vitest) | 0 | 16 files / 125 tests passed, 0 failed | 단위·통합·정적 감사 포함 |
| `npm run test:e2e` (Playwright, Chromium) | 0 | 9 / 9 passed (`E2E_PORT=5174` 재실행도 9/9) | 단일 시도에서 플레이키 없음 |
| `npm run typecheck` (`tsc --noEmit`) | 0 | 통과 | 오류 0 |
| `npm run lint` (`eslint src tests scripts`, `CI=true` 포함) | 0 | 통과 | 경고/오류 0 |
| `npm run build` | 0 | 성공 | worker 546.85 kB, 클라이언트 청크 경고 0 |
| `npm run db:migrate:local` | 0 | "No migrations to apply" | 로컬 D1 최신 상태 |
| `npm audit` | 0 | `found 0 vulnerabilities` | |
| `npm run cf-typegen` | 0 | 성공 | 생성된 `worker-configuration.d.ts`는 미추적 산출물로 검수 후 제거 |
| API probe: `GET /api/health` (dev) | 0 | 200; universeAudit 45 securities / 0 non-allowlisted / 23 countries / 45 FTS | |
| API probe: `GET /api/pulse`, `/api/etfs`, `/api/screener`, `/api/wire` (dev) | 0 | 모두 200; pulse 7 ETFs/45 treemap/8 clusters/6 filings; screener totalCount 45; `limit=201` → 400 | |
| API probe: `GET /api/search?q=toyota` | 0 | 200, `source: d1-fts5` | FTS5 동작 |
| API probe: `GET /api/sync/health` (dev/prod) | 0 | 200, `cache-control: no-store`; dev degraded(2 operational/8 not_configured/2 unknown), prod degraded(11 operational/1 not_configured) | prod 상세는 Step 6 |
| API probe: unknown `/api/*` | 0 | 404 JSON `{code:"NOT_FOUND"}` + 보안 헤더 | |
| RBAC: 익명 `POST/DELETE /api/watchlist/:figi` | 0 | 401 `AUTH_REQUIRED` | 서버 차단 확인 |
| RBAC: 위조/쓰레기 세션 쿠키 | 0 | 미인증 처리(200 `authenticated:false`) | |
| RBAC: `tier:"pro"` 셀프 가입 (비허용 이메일) | 0 | 200, `tier:"free"`, `tierDowngraded:true` | `PRO_TIER_EMAILS` 미설정 시 강등 |
| RBAC: Watchlist 추가→조회→삭제 (실 FIGI) | 0 | 200, 목록 반영 확인; 미존재 FIGI 추가 → 404; 잘못된 이메일 → 400 | 정리 완료 |
| API probe: `/api/compare` | 0 | 유효 요청 200(통합 테스트 `api.test.ts:626`), 무효 FIGI `a,b` → 404 `"At least 2 valid developed-market securities are required"` | 의도된 404 |

## 2. 발견된 기능 결함

| ID | 심각도 | 여정/모듈 | 위치 (`파일:라인` 또는 API 엔드포인트) | 재현 절차 및 근거 인용 | 권고 조치 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| S3-01 | Blocker | 종목 워크벤치 차트 / 데이터 정합성 | `GET /api/stocks/:figi/bars`; `src/worker/routes/securities.ts:140`; `src/worker/db/repository.ts:746-763`; `src/worker/db/bootstrap.ts:403-445`; `src/worker/db/seedData.ts:2258-2313` | 운영에서 45종목 `/api/stocks/:figi/bars?range=6M` 전수 조회 결과 최종 봉이 **2026-12-04 38종목**, 2026-12-11 6종목, 2026-12-14 1종목. 예: Toyota(`lst-7203-xtks`) 130봉, 최종 2026-12-04 close 2845 — `seedData.ts:2263` `"const endDate = new Date('2026-12-04T00:00:00Z');"` 하드코딩 종료일과 일치. `repository.ts:748` `"await ensureBarsForListing(this.db, listing.id);"` → `bootstrap.ts:426` `"const bars = generateDeterministicBarsForListing(listing, 180);"` 후 D1에 INSERT(`:427-438`), 프로덕션 가드 없음. 운영 `/api/sync/status`의 `quotes` 단계는 `"3 ETFs, 0 listings, 0 bars · credits 0/700 day (4 plan-skipped)"`. UI·API 어디에도 합성 표기 없음 | ① 시세 조회 실패/미존재 listing에 합성 봉을 생성하는 로직을 즉시 중단(운영 가드 또는 명시적 404/`dataStatus:"synthetic"`). ② 실데이터가 없는 거래소는 "차트 데이터 없음"을 표시하거나 Twelve Data 플랜/거래소 범위를 확대. ③ 합성 봉이 테스트 전용임을 단위 테스트로 고정. |
| S3-02 | Major | 인증 / 입력 엣지케이스 | `POST /api/auth/session`; `src/worker/schemas.ts:4-8`; `src/worker/routes/account.ts:32-37` | 빈 JSON `{}` 또는 바디 없이 요청 시 `AuthSessionBodySchema` 기본값(`email: z.string().email().default('analyst@valueprism.app')` `schemas.ts:5`)이 적용되고 `c.req.json().catch(() => ({}))`가 빈 객체로 폴백해 200으로 시드 계정 `analyst@valueprism.app` 세션 쿠키를 발급(개발 서버 실측). 빈 바디를 400으로 거부하는 테스트 없음 | 필수 필드로 승격해 빈 바디를 400 처리하거나 익명 세션을 명시적으로 분리. 기본 이메일 상수 제거 및 회귀 테스트 추가. |
| S3-03 | Major | 인증 / 권한 경계 (타 사용자 데이터) | `POST /api/auth/session`, `GET/POST/DELETE /api/watchlist*`; `src/worker/lib/auth.ts:134-139`; `src/worker/routes/account.ts:53-62,84-109` | `deriveUserId(email)`가 이메일 SHA-256 앞 32자로 결정되고 `POST /api/auth/session`에 임의 이메일을 보내면 해당 사용자 ID의 7일짜리 HMAC 세션 쿠키가 발급됨(자격 증명 검증 없음). 이후 `GET /api/watchlist`, `POST /api/watchlist/:figi`가 해당 이메일 소유자의 Watchlist를 조회·변경. 통합 테스트(`api.test.ts:152-173,288-312`)는 단일 테스트 사용자만 검증하며 타 사용자 격리·오남용을 다루지 않음 | 비밀번호/OAuth/매직링크 등 소유 증명 도입 전까지는 데모 전용으로 제한하고, 최소한 Origin 검증·레이트리밋·사용자 upsert 상한을 적용. 교차 사용자 접근 차단 테스트 추가. |
| S3-04 | Major | 라우팅 / 404 | `wrangler.jsonc:22` (`"not_found_handling": "single-page-application"`), `src/client/pages/NotFoundPage.tsx` | 운영 `GET /this-does-not-exist`, `GET /etfs/NOPE` 모두 HTTP 200 `text/html` SPA 셸 반환(149ms/215ms). 404 UI는 클라이언트 라우트에서만 렌더링되고 HTTP 상태·`X-Robots-Tag: noindex`·`<meta name="robots" content="noindex">` 모두 없음. `/api/*` 미존재 경로만 JSON 404 | Worker/엣지에서 비-API 미존재 경로를 판별해 404 상태와 `noindex`를 반환하거나 `not_found_handling` 커스텀 404 문서로 분리. E2E에 404 경로 검증 추가. |

## 3. 테스트 커버리지 공백 및 확인 불가 항목

- **자동화 테스트 공백**: (1) `POST /api/auth/session` 빈 바디/부분 바디 기본값 동작 미검증, (2) 서로 다른 이메일 간 Watchlist 격리·탈취 시나리오 미검증, (3) `NotFoundPage` 렌더링 및 404 HTTP 계약 미검증, (4) 차트 합성 봉 삽입(`ensureBarsForListing`)의 운영 가드 미검증. 반면 프로덕션 `SESSION_SECRET` 누락 503, `PRO_TIER_EMAILS` 허용/강등, `/api/jobs/sync` 404는 `tests/integration/api.test.ts:334-462`에서 커버됨(확인).
- **실 프로바이더 장애 복구**: Twelve Data·Marketaux·EDINET·Gemini 실키 호출은 GitHub Actions 배치에서만 실행되므로 본 검수에서 실제 장애·타임아웃 주입 테스트를 수행하지 못함(단위 테스트 mock 범위만 확인).
- **프로덕션 다중 사용자 동시성·정리**: 운영 D1에 실제 다중 사용자 Write 동시성·정리(Cleanup) 검증 불가. 테스트 중 생성한 로컬 Watchlist 데이터는 검수 후 삭제 완료.
- **파일 업로드/결제/알림 흐름**: 해당 기능이 제품 범위에 없어 검증 대상에서 제외(N/A).
