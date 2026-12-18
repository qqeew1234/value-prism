# [value-prism] Step 5 검수 리포트: 배포 전 최종 점검 (Pre-Flight)

- **최종 배포 판정:** Conditional Go
- **대상 릴리즈:** `main @ 3f7a324` (`package.json` version `1.0.0`)
- **저장 파일:** `reports/value-prism_step5_report.md`
- **요약:** Blocker 0건, Major 3건, Minor 2건, 확인 불가 4건. 클린 빌드·타입체크·린트·125개 테스트·E2E 9개·`npm audit` 모두 통과했고 `ENVIRONMENT=production` fail-closed 설정과 배포 워크플로 게이트도 정상이다. 다만 배치 실행 구조에 대한 문서 불일치, 0005 마이그레이션의 비가역 DELETE와 백업/롤백 런북 부재, 영구 `degraded`로 고정되는 동기화 헬스·알람 부재가 배포 전 정비 대상이다.

## 1. 빌드 및 사전 검증 실행 결과

| 항목 | 실행 명령 | 결과 | 비고 |
| :--- | :--- | :--- | :--- |
| Typecheck | `npm run typecheck` | Pass (exit 0) | 오류 0 |
| Lint | `npm run lint` (`CI=true` 재확인) | Pass (exit 0) | 경고/오류 0 |
| Unit/Integration/Audit | `npm test` | Pass (exit 0) | Vitest 16 files / 125 tests passed |
| Build | `npm run build` | Pass (exit 0) | `vite build && node scripts/strip-build-secrets.mjs`; Worker 546.85kB, 클라이언트 청크 경고 0; `dist/` 내 소스맵·`.dev.vars`·`.env*` 0건 |
| E2E | `npm run test:e2e` | Pass (exit 0) | Playwright Chromium 9/9 |
| Dependency audit | `npm audit` | Pass | `found 0 vulnerabilities` (CI는 `--audit-level=high`) |
| Local migration | `npm run db:migrate:local` | Pass (exit 0) | "No migrations to apply" |
| CF binding types | `npm run cf-typegen` | Pass (exit 0) | 생성된 미추적 `worker-configuration.d.ts`는 검수 후 삭제 |
| 환경 변수 템플릿 대조 | `.env.example` vs `src/`·`scripts/` grep | 조건부 Pass | 핵심 런타임 키 13종은 모두 정의. 코드 참조 선택/스크립트 키 7종 누락 → Minor S5-04 |
| 운영 env/디버그 잔재 | `wrangler.jsonc`, `.github/workflows/*.yml`, 운영 응답 | Pass | `wrangler.jsonc:7-19` `ENVIRONMENT: "production"`, `GEMINI_ENABLED: "true"`; deploy `--var ENVIRONMENT:production`; 스테이징 URL·`DEBUG=true`·운영 noindex 메타/헤더 없음 |
| 배포 워크플로 | `.github/workflows/deploy.yml:16-117` | Pass (게이트 존재) | push→typecheck→lint→test→build→시크릿/소스맵 검사→`Apply remote D1 migrations`(`:75-79`)→`SESSION_SECRET`/`PRO_TIER_EMAILS` 벌크 동기화(`:84-111`)→`wrangler deploy --var ENVIRONMENT:production`(`:117`). 단, 수동 승인 환경 없음·롤백 스텝 없음(S5-02/S5-05) |
| 배치 스케줄 | `.github/workflows/sync-daily.yml:8` `cron: '0 6 * * 1-5'`, `sync-ishares-csv.yml:8` `cron: '30 6 * * 1-5'` | Pass | 소스맵/시크릿은 GitHub Secrets, Worker에는 `SESSION_SECRET`·`PRO_TIER_EMAILS`만 동기화 |
| 헬스체크 | `GET /api/health`, `GET /api/sync/health` | Pass (기능 존재) | `no-store` 헬스 API 존재. 상세 모니터링 이슈는 S5-03 |

## 2. 발견된 배포 리스크 및 결함

| ID | 심각도 | 영역 (설정/DB/롤백/모니터링) | 위치 (`파일:라인`) | 근거 인용 | 배포 전 필수 조치 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| S5-01 | Major | 설정/문서 정합 | `docs/IMPLEMENTATION_PLAN.md:92,141` vs `src/worker/index.ts:83-88`, `src/worker/routes/sync.ts:12-16`, `.env.example` | 기획서 `:141` `"SYNC_ADMIN_TOKEN (필수): 프로덕션에서 미설정이면 POST /api/jobs/sync가 503 SYNC_TOKEN_REQUIRED로 거부된다"` vs 코드 `index.ts:83-84` `"NOTE: no scheduled (cron) handler is exported and there are no POST /api/jobs/* trigger endpoints."`, `sync.ts:14-15` `"there is no HTTP trigger endpoint to protect."`; `.env.example`에 `SYNC_ADMIN_TOKEN` 없음 | 배포 절차서·기획서에서 Worker Cron/`/api/jobs/sync`/`SYNC_ADMIN_TOKEN` 절차를 삭제하고 GitHub Actions 실행·시크릿 목록으로 교체. |
| S5-02 | Major | DB/롤백 | `migrations/0005_daily_briefings_unique_scope.sql:14-19`, `.github/workflows/deploy.yml:75-79` | `0005` `"DELETE FROM daily_briefings WHERE rowid NOT IN (SELECT MAX(rowid) FROM daily_briefings GROUP BY scope);"` 후 `"CREATE UNIQUE INDEX IF NOT EXISTS idx_daily_briefings_scope ON daily_briefings(scope);"` — 중복 행을 비가역 삭제. `deploy.yml:79` `run: npx wrangler d1 migrations apply value-prism-db --remote`가 배포마다 자동 실행되며 사전 `d1 export`/스냅샷 스텝·다운 마이그레이션·롤백 런북 없음 | 배포 전 `wrangler d1 export`(또는 D1 Time Travel 북마크 기록) 백업 스텝과 실패 시 복구 절차를 워크플로/런북에 추가. 0005의 삭제 범위(중복 briefing 행)를 릴리즈 노트에 명시. |
| S5-03 | Major | 모니터링 | `src/worker/routes/sync.ts:167`, `src/worker/services/sync/health.ts:253-259,423-430`, `wrangler.jsonc:45-50` | `sync.ts:167` `"hasOpenFigi: false,"` 하드코딩 → `health.ts:259` `"status: config.hasOpenFigi ? 'unknown' : 'not_configured'"` → `health.ts:428` `notConfigured > 0`이면 `overallStatus = 'degraded'`. 운영 실측 `/api/sync/health` `overall: degraded` (11 operational / 1 not_configured, openfigi). 또한 Worker `/api/health`는 `geminiMode: "deterministic-fallback"`를 보고하지만 `/api/sync/health` 최신 단계는 `gemini ... live-api`로 불일치 | OpenFIGI not_configured를 의도된 `n/a`로 분리해 overallStatus에서 제외(또는 batch-health로 이동). Gemini 모드 지표를 배치 실행 기록 기준으로 통일. 오류율/5xx/스케줄 실패 알람(Sentry 또는 CF 알림)과 온콜 경로를 저장소에 문서화. |
| S5-04 | Minor | 설정 | `.env.example` vs `src/worker/services/market-data/index.ts:505-506,515-516`, `scripts/run-sync-direct.ts:122-132`, `scripts/sync-ishares-csv.mjs:123-125`, `scripts/dev-remote.mjs:4` | `.env.example`에 없는 코드 참조 키: `TWELVE_DATA_DAILY_CAP`, `TWELVE_DATA_MINUTE_CAP`(선택, 기본 700/7), `CLOUDFLARE_D1_DATABASE_ID`, `CLOUDFLARE_KV_NAMESPACE_ID`, `HOLDINGS_CSV_DIR`, `DRY_RUN`, `VITE_API_PROXY_TARGET` | `.env.example`에 선택 키/스크립트 키를 주석으로 추가하거나 "GitHub Actions 전용" 섹션으로 분리 문서화. |
| S5-05 | Minor | 릴리즈/롤백 운영 | `.github/workflows/deploy.yml:1-117` | push to `main`마다 검증 후 자동 운영 배포되며 GitHub Environment 보호 규칙·수동 승인(`environment:`)·`npx wrangler rollback` 스텝이 없음. 릴리즈 노트/알려진 이슈 문서 없음(`docs/`는 `IMPLEMENTATION_PLAN.md` 1개) | 릴리즈 노트·Known Issues 템플릿 추가, 프로덕션 Environment 보호 규칙 및 이전 배포 ID 기반 롤백 명령(`wrangler deployments`/`wrangler rollback`)을 런북에 기재. |

## 3. 운영자 수동 확인 필요 항목 (Human-in-the-Loop)

- **운영 D1 스냅샷/백업**: 배포 직전 `wrangler d1 export value-prism-db --remote`(또는 D1 Time Travel 북마크 시각) 완료 여부와 백업 보관 위치 확인 — 운영 DB 접근 권한이 있는 담당자만 확인 가능.
- **Cloudflare/GitHub 시크릿 등록 확인(값 비출력)**: GitHub Secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `SESSION_SECRET`, `PRO_TIER_EMAILS`, `GEMINI_API_KEY`, `TWELVE_DATA_API_KEY`, `MARKETAUX_API_KEY`, `OPENFIGI_API_KEY`, `EDINET_API_KEY`, `SEC_EDGAR_USER_AGENT` 및 Cloudflare Worker Secret `SESSION_SECRET`·`PRO_TIER_EMAILS` 존재 여부를 대시보드에서 키 이름만 확인.
- **Cloudflare 존 설정**: HSTS `max-age`(운영 180일 vs 정책 365일, Step 4 S4-06)와 Web Analytics 자동 주입/CSP 차단(S6-04) 정책 결정 및 반영 확인.
- **배포·롤백 담당자**: 온콜 담당자 대기, 배포 후 스모크 테스트(Step 6 체크리스트) 실행 승인자 지정, 이전 배포 ID 롤백 명령 숙지.
- **Actions 실행 환경 확인**: `sync-daily.yml`/`sync-ishares-csv.yml`의 06:00/06:30 스케줄 활성 상태와 최근 실행 성공 여부 확인(저장소 외 GitHub 설정).

## 확인 불가 항목 (Unverified)

- GitHub Actions 원격 CI 실행 이력·그린 상태(명령은 로컬에서 동일 스크립트로만 재현).
- 실제 프로덕션 D1에 `0005`까지 마이그레이션이 적용되었는지 여부(Worker API만으로는 스키마 버전 조회 불가).
- GitHub/Cloudflare 시크릿 실제 등록 여부 및 값(보안상 조회·출력하지 않음).
- Cloudflare Worker 배포 이력·이전 버전 롤백 가능 상태(대시보드/API 토큰 미보유).
