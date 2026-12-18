# [value-prism] Step 1 검수 리포트: 기획·범위 정합성

- **최종 판정:** No-Go
- **검수 기준:** `main @ 3f7a324` / `docs/IMPLEMENTATION_PLAN.md` (+ `AGENTS.md` 도메인 규칙)
- **저장 파일:** `reports/value-prism_step1_report.md`
- **요약:** Blocker 1건, Major 3건, Minor 2건, 확인 불가 4건. 기획서는 Worker 내 Cron·`POST /api/jobs/sync`·실시세 전제를 명시하지만 실제 코드는 GitHub Actions 배치로 이관되어 문서와 불일치하고, 운영 차트 45종목 중 38종목에 합성 시드 봉이 무라벨로 공급되고 있다. 세션 API는 빈 바디로도 시드 계정 세션을 발급하며 이메일만으로 임의 사용자 세션을 얻을 수 있다.

## 1. 인수 기준(AC) 매핑 결과

| AC ID | 요구사항 요약 | 구현 위치 (`파일:라인`) | 테스트 존재 여부 | 판정 |
| :--- | :--- | :--- | :--- | :--- |
| AC-01 | 23개 ISO 국가·24개 MIC 화이트리스트 강제 | `src/shared/allowlist.ts` (23 ISO / 24 MIC 토큰 확인) | `tests/unit/allowlist.test.ts` | Pass |
| AC-02 | 7개 앵커 ETF · 23개국 · 45개 종목 유니버스 | `src/worker/db/seedData.ts:1` 계열, `/api/health` 실측 45 securities / 0 non-allowlisted / 23 countries / 45 FTS | `tests/integration/api.test.ts` | Pass |
| AC-03 | 다중 통화 정규화(GBX÷100) · Frankfurter ECB FX · UTC 초 | `src/shared/currency.ts`, `src/shared/timezone.ts` | `tests/unit/currency-timezone.test.ts` | Pass |
| AC-04 | Piotroski F-Score 9대 시그널 | `src/shared/piotroski.ts` | `tests/unit/piotroski.test.ts` | Pass |
| AC-05 | D1 마이그레이션 + FTS5 `securities_fts` + 스크리너 인덱스 | `migrations/0001~0005`, `0003_indexing_fts5.sql`; `npm run db:migrate:local` → "No migrations to apply"; `GET /api/search?q=toyota` → `d1-fts5` | 마이그레이션/검색 통합 테스트 | Pass |
| AC-06 | 7단계 장애 격리 일배치 파이프라인 | `src/worker/services/sync/pipeline.ts` (`ALL_SYNC_STAGES`); 실행은 `.github/workflows/sync-daily.yml:8`·`sync-ishares-csv.yml:8` | `tests/unit/sync-pipeline.test.ts` | Pass (문서 불일치 S1-02) |
| AC-07 | Worker Cron `0 6 * * 1-5` 및 `POST /api/jobs/sync`(SHA-256 토큰 보호) | `src/worker/index.ts:83-89` — `"NOTE: no scheduled (cron) handler is exported and there are no\n// POST /api/jobs/* trigger endpoints."`; `tests/integration/api.test.ts:449-462`는 404 단언 | 404 단언 테스트만 존재 | Fail (문서 불일치 S1-02) |
| AC-08 | Web Crypto HMAC-SHA256 HttpOnly 세션 · 프로덕션 fail-closed | `src/worker/lib/auth.ts:34-43` (`ProductionSecretError`), `src/worker/routes/account.ts:32-75` | `tests/integration/api.test.ts:334-447` | Pass (엣지 S1-03) |
| AC-09 | Free/Pro 티어 · `PRO_TIER_EMAILS` 허용목록 · 미허용 Pro 강등 | `src/worker/lib/requestAuth.ts:35-57` (`tierDowngraded`) | `tests/integration/api.test.ts:375-447` | Pass |
| AC-10 | Watchlist CRUD 및 `watchlistOnly` 필터 | `src/worker/routes/account.ts:84-109`, `src/worker/schemas.ts:41-44` | `tests/integration/api.test.ts:152-173, 288-312` | Pass (권한경계 S1-04) |
| AC-11 | Gemini 6개 무료 모델 화이트리스트 · `withModelCascade` · `GEMINI_ENABLED` 킬스위치 | `src/shared/model-policy.ts:11-17,40-46`, `src/worker/services/gemini/client.ts` | `tests/unit/compliance-model-policy.test.ts`, `tests/unit/gemini-pipeline.test.ts` | Pass |
| AC-12 | 핵심 화면 라우트(계획 6개 + `/compare`, `/sync`) | `src/client/App.tsx` — `/`, `/screener`, `/compare`, `/stocks/:figi`, `/etfs`, `/etfs/:ticker`, `/wire`, `/sync`, `*` | `tests/e2e/terminal.spec.ts` (9 시나리오) | Pass |
| AC-13 | TradingView Lightweight Charts v5 전용 API · `attributionLogo: true` | `src/client/components/charts/ValuePrismChart.tsx:112,165,248` (`CandlestickSeries`, `createSeriesMarkers`, `attributionLogo: true`) | `tests/unit/static-audit.test.ts:53` (v4 API 금지) | Pass |
| AC-14 | 컴플라이언스: SEC Publisher's Exclusion, EU AI Act Art. 50, EU DSM Art. 15 | `src/shared/compliance.ts`, `src/client/components/compliance/AiProvenanceBadge.tsx`, `src/worker/db/` DDL | `tests/unit/static-audit.test.ts:116-125`, `tests/unit/compliance-model-policy.test.ts:39` | Pass |
| AC-15 | 인터랙티브 Copilot·포렌식 감사 제거(AI는 배치 전용) | `src/worker/index.ts:70-77` 라우트 미등록 | `tests/integration/api.test.ts:152-161` (404) | Pass |
| AC-16 | 보안 헤더 단일 소스 + `public/_headers` 패리티 | `src/shared/securityHeaders.ts`, `public/_headers` | `tests/unit/static-audit.test.ts:137-150` | Pass |
| AC-17 | 기획서 기재 검증 수치(문서 주장: `9파일 43테스트`, `0001~0004`) | 실제 `npm test`: 16파일 125테스트, `migrations/0005_daily_briefings_unique_scope.sql` 존재 | — | Minor 불일치(S1-05) |
| AC-18 | 실 다중 거래소 시세·차트 데이터 무결성 | 기획서 §4 `:85-86` 실데이터 전제 vs `src/worker/db/bootstrap.ts:403-426`·`seedData.ts:2258-2263` 합성 봉 자동 시딩 | — | Fail (S1-01) |

## 2. 발견된 결함 및 갭(Gap)

| ID | 심각도 | 구분 (누락/불일치/범위이탈/엣지케이스) | 근거 인용 (기획서 vs 코드) | 권고 조치 |
| :--- | :--- | :--- | :--- | :--- |
| S1-01 | Blocker | 범위이탈 / 데이터 무결성 | 기획서 §4 `docs/IMPLEMENTATION_PLAN.md:85-86`은 다중 거래소 시세·정규화 유니버스를 완료 범위로 명시. 그러나 `src/worker/db/bootstrap.ts:426` `"const bars = generateDeterministicBarsForListing(listing, 180);"`가 차트 요청 시 운영 D1에 합성 봉을 INSERT(`:427-438`)하고 `src/worker/db/repository.ts:748` `"await ensureBarsForListing(this.db, listing.id);"`가 프로덕션 여부와 무관하게 호출됨. 합성 봉 종료일은 `seedData.ts:2263` `"const endDate = new Date('2026-12-04T00:00:00Z');"`. 운영 실측: `/api/stocks/:figi/bars` 45종목 스윕 결과 38종목 최종 봉이 2026-12-04, 6종목 2026-12-11, 1종목 2026-12-14이며 UI에 합성/데모 라벨 없음. | 합성 봉 생성·시딩을 비프로덕션으로 가드하거나, 실데이터 부재 시 명시적 "데이터 없음"으로 응답하고 차트에 합성 데이터 라벨을 의무화. 기획서에 합성 폴백 정책을 명시하거나 제거. |
| S1-02 | Major | 불일치 (문서-코드) | 기획서 `:92` `"Cron(0 6 * * 1-5) 및 POST /api/jobs/sync(SHA-256 상수시간 토큰 보호)"`, `:141` `"SYNC_ADMIN_TOKEN (필수): 프로덕션에서 미설정이면 POST /api/jobs/sync가 503 SYNC_TOKEN_REQUIRED로 거부된다"` vs 실제 `src/worker/index.ts:83-88` `"no scheduled (cron) handler is exported and there are no POST /api/jobs/* trigger endpoints. The daily pipeline runs in GitHub Actions (scripts/run-sync-direct.ts ...)"`, `src/worker/routes/sync.ts:12-16` 동일 설명, `tests/integration/api.test.ts:449` 테스트명 `"POST /api/jobs/sync is 404 in production (no Worker-side batch trigger exists)"`. `SYNC_ADMIN_TOKEN` 참조는 `src/` 전체에 0건. | 기획서·배포 절차에서 `SYNC_ADMIN_TOKEN`, Worker Cron, `/api/jobs/sync` 항목을 제거하고 GitHub Actions(`sync-daily.yml` 06:00, `sync-ishares-csv.yml` 06:30 KST) 실행 구조로 갱신. |
| S1-03 | Major | 엣지케이스 | `src/worker/schemas.ts:4-7` `"email: z.string().email().default('analyst@valueprism.app')"` 등 기본값 + `src/worker/routes/account.ts:33` `"const raw = await c.req.json().catch(() => ({}));"` → 빈 바디 `POST /api/auth/session`이 200으로 시드 계정 `analyst@valueprism.app` 세션을 발급(개발 서버 실측). 기획서·AC에 빈 바디 처리 정의 없음. | 이메일·표시명 미지정 요청을 400으로 거부하거나, 익명 세션을 별도 스킴으로 분리하고 기본 이메일 상수 제거. 회귀 테스트 추가. |
| S1-04 | Major | 불일치 / 권한 경계 | `src/worker/lib/auth.ts:134-139` `deriveUserId`는 이메일 해시만으로 결정(`"const normalized = email.trim().toLowerCase(); ... return usr-${hex.slice(0, 32)}"`), `account.ts:53-62`는 임의 이메일로 세션을 서명. 비밀번호·이메일 소유 증명·OAuth·요청 제한이 없어, 타인 이메일로 `POST /api/auth/session` 후 `GET /api/watchlist`·`POST /api/watchlist/:figi`(`account.ts:84-109`)를 호출하면 해당 사용자 Watchlist를 조회·변경 가능. 기획서는 HMAC 세션만 언급하고 신원 증명 절차를 정의하지 않음. | 실제 자격 증명/OAuth 도입 또는 읽기 전용 데모 세션으로 축소. 최소한 `POST /api/auth/session` Origin 검증·레이트리밋·감사 로그 추가하고 위협 모델을 문서화. |
| S1-05 | Minor | 불일치 (문서 구식) | 기획서 `:103` `"Vitest (9파일 43테스트)"` vs 실측 16파일 125테스트; `:87` `"0001~0004"` vs `migrations/0005_daily_briefings_unique_scope.sql` 존재; `:54` 다이어그램 `"스트리밍 코파일럿"` vs `:96` 코파일럿 제거 서술. | 문서의 테스트/마이그레이션/아키텍처 다이어그램을 현행 코드 기준으로 갱신. |
| S1-06 | Minor | 불일치 (범위 목록) | 기획서 `:58-65` 제목 `"Value Prism 6대 라우트"` 및 6개 라우트 열거 vs `src/client/App.tsx` 실제 8개(`/compare`, `/sync` 추가) + `*` NotFound. | 라우트 인벤토리를 8개(+404)로 수정. |

## 3. 확인 불가 항목 (Unverified)

- **데이터 라이선스·재배포 권한**: Twelve Data·EODHD·Marketaux·iShares CSV의 상용 디스플레이 및 재배포 약관 준수 여부를 확인할 계약/라이선스 문서가 저장소에 없음. 계약 문서 확인 필요.
- **법무 검토**: SEC Publisher's Exclusion/EU AI Act 외에 각국 규제 및 일반 개인정보처리방침 적용 범위(이메일 저장)에 대한 법무 검토 자료 없음.
- **프로덕션 D1 스키마·마이그레이션 이력**: Worker API만으로 접근했으며 `migrations/0005` 적용 여부·데이터 상태를 직접 조회할 권한 없음. Cloudflare D1 메타데이터 확인 필요.
- **실사용자 트래픽·다중 사용자 시나리오**: 운영 트래픽·실제 계정 체계가 없어 권한 경계별 실사용자 검증은 미실시.
