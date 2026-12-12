# Value Prism — 최종 구현 계획 및 아키텍처 설계서

## 1. 제품 개요

**Value Prism**은 MSCI World 23개 선진국 시장의 7대 글로벌 가치주 앵커 ETF(`IWVL`, `XDEV`, `EFV`, `VLUE`, `VTV`, `DFIV`, `AVDV`) 공개 보유종목 합집합만을 엄격히 추적하여, 다중 거래소 시세·환율·1차 규제 공시·중복 제거 촉매 뉴스·Google Gemini AI 가치 함정(Value Trap) 진단을 통합 제공하는 기관급 금융 리서치 웹 터미널이다.

하나의 저평가 종목을 **4대 가치 스펙트럼(Sector-Relative / Deep Absolute / Small-Cap / Cap-Weighted)**, **7-ETF 동시 편입도(Consensus Overlap)**, **Piotroski F-Score 9대 시그널**, **AI Value Thesis vs. Value Trap 진단**으로 분광(Prism)해 분석한다.

---

## 2. 최종 기술 스택 및 원안 대비 아키텍처 결정

| 영역 | 최종 채택 기술 | 채택 이유 |
| :--- | :--- | :--- |
| **엣지 런타임 & API** | **Cloudflare Workers + Workers Static Assets** (`@cloudflare/vite-plugin`, `Hono`, `Zod`) | 로컬 `workerd`에서 D1·KV·Cron을 1:1 에뮬레이션하고 1-명령어로 글로벌 엣지 배포 |
| **데이터베이스 & 전문 검색** | **Cloudflare D1 (SQLite)** (`migrations/0001~0004.sql`) + **SQLite FTS5 (`securities_fts`)** + 복합 스크리너 인덱스 | SQL 레벨 필터·정렬·페이징 및 고속 전문 검색 지원, 1,500종목 이상 확장 대응 |
| **캐시 & 쿼터 제어** | **Cloudflare KV (`VALUE_PRISM_KV`)** (`KvCacheStore` / `InMemoryCacheStore` 추상화) | 시세 Fan-out 캐시(개장 60초 / 폐장 6시간), 모델별 일일 사용량 카운터(태평양 날짜 기준 RPD) |
| **프론트엔드** | **Vite 6 + React 19 + React Router v7 + TypeScript (strict) + Tailwind CSS v4 + Lucide + TradingView `lightweight-charts` v5** | `React.lazy` 라우트 코드 스플리팅 + `manualChunks`로 500kB 청크 경고 0건, 메인 청크 ~21kB |
| **시각 테마** | **가독성 최우선 Light Institutional Editorial 기본** (`#F8FAFC`/`#FFFFFF`, `#0F172A` 17:1 대비, `Inter` + `JetBrains Mono tabular-nums`) + **1-클릭 Dark Terminal** & **EN/KO 토글** | 장시간 금융 리서치·다중 수치 스캔 가독성 극대화 |
| **AI SDK** | **`@google/genai >= 3.5.0`** (현재 `3.7.0`, `Interactions API v1` + `Decisions API v1beta`) | 무료 티어 모델 6종만 허용 (`GEMINI_ENABLED` 킬스위치 내장, 현재 true) |

---

## 3. 시스템 아키텍처

```mermaid
flowchart TB
    subgraph External["외부 데이터 & 1차 공식 공시 어댑터"]
        ETF["7 Anchor ETFs CSV<br/>IWVL·XDEV·EFV·VLUE·VTV·DFIV·AVDV"]
        FIGI["OpenFIGI v3<br/>ShareClass FIGI ↔ Listing 1:N"]
        MD["MarketDataProvider<br/>TwelveData(/time_series) · EODHD(Dev) · Mock"]
        FX["Frankfurter API v2<br/>providers=ecb 고정"]
        NEWS["Marketaux News<br/>헤드라인 + ≤240자 스니펫"]
        FIL["4대 공식 공시<br/>SEC EDGAR · JP EDINET v2 · UK RNS · EU ESAP"]
    end

    subgraph Gate["거버넌스 & 정규화"]
        ALLOW["23개 선진국 ISO + 24개 MIC<br/>Allowlist Gate (100% 차단)"]
        NORM["GBX÷100 정규화 · UTC 초<br/>Piotroski F-Score · ETF Overlap"]
        DSM["EU DSM 제15조 필터<br/>본문 저장 원천 배제"]
    end

    subgraph Edge["Cloudflare Edge (Workers + D1 + KV + Cron)"]
        SYNC["7단계 배치 오케스트레이터<br/>scheduled() & POST /api/jobs/sync"]
        D1["Cloudflare D1 (0001~0004)<br/>15개 테이블 + FTS5 가상 테이블"]
        KV["Cloudflare KV<br/>시세 캐시 · 모델별 RPD 카운터"]
        AUTH["HMAC-SHA256 HttpOnly 세션<br/>Guest / Free(5/d) / Pro(50/d) + Watchlist"]
    end

    subgraph AI["Google Gemini 엔진 (무료 티어 캐스케이드)"]
        T0["Tier 0: gemini-decision-1 (v1beta)<br/>중요도 게이트 (출력 토큰 0)"]
        T1["Tier 1: gemini-3.5-flash-lite<br/>다국어 번역·촉매 JSON & Batch 오케스트레이터"]
        T4["Tier 4: gemini-embedding-2<br/>48h 코사인(≥0.86) 중복 클러스터링"]
        T2["Tier 2: gemini-4-hydrogen<br/>Value-Trap · 일일 브리핑 · 스트리밍 코파일럿<br/>(≥4,096 토큰 95% 암시적 캐싱 + Function Calling)"]
        T3["Tier 3: gemini-3.8-flash → gemini-3.6-flash<br/>고급 작업 캐스케이드 (hydrogen 소진 시)"]
    end

    subgraph UI["Value Prism 6대 라우트"]
        R1["/ Global Value Pulse"]
        R2["/screener Value Screener (SQL + Watchlist)"]
        R3["/stocks/:figi Equity Workbench + TV v5"]
        R4["/etfs Anchor ETFs 비교"]
        R5["/etfs/:ticker ETF 전용 상세"]
        R6["/wire Catalyst Wire + 7단계 배치 상태"]
    end

    ETF --> ALLOW
    FIGI --> ALLOW
    MD --> NORM
    FX --> NORM
    NEWS --> DSM
    FIL --> ALLOW
    ALLOW --> NORM --> SYNC --> D1
    DSM --> T0 --> T1 --> T4 --> D1
    D1 <--> KV
    AUTH --> UI
    D1 --> T2 --> UI
    D1 --> T3 --> UI
```

---

## 4. 구현 완료 범위 체크리스트

- [x] **23개 선진국·24개 MIC 화이트리스트 게이트** (`src/shared/allowlist.ts`) 및 23/23 선진국 전원 커버(45종목, 50개 리스팅, `AVDV` 실제 소형 가치주 11종목 분리)
- [x] **다중 통화·타임존·퀀트 계산기**: `GBX/GBp ÷ 100` 정규화, Frankfurter ECB 환율, UTC 초 검증, 6대 거래소 DST 안전 시계, Piotroski F-Score 9대 시그널
- [x] **Cloudflare D1 마이그레이션 4종**:
  - `0001_init.sql`: 12개 핵심 도메인 테이블 (EU DSM 제15조 준수: 기사 본문 컬럼 배제)
  - `0002_sync_runs.sql`: 배치 실행 감사 테이블
  - `0003_indexing_fts5.sql`: FTS5 전문 검색 가상 테이블(`securities_fts`) + 복합 스크리너 인덱스 4종
  - `0004_auth_watchlist_forensic.sql`: `users`, `watchlist_items`, `forensic_audits`
- [x] **7단계 장애 격리 일배치 파이프라인** (`src/worker/services/sync/pipeline.ts`): `etf_holdings` → `fx_ecb` → `quotes` → `filings` (EDINET v2 + SEC EDGAR) → `news_gemini` → `value_trap_refresh` → `daily_briefing`, Cron(`0 6 * * 1-5`) 및 `POST /api/jobs/sync`(SHA-256 상수시간 토큰 보호)
- [x] **인증·티어 & Watchlist**: Web Crypto HMAC-SHA256 서명 세션 쿠키, Watchlist CRUD 및 필터 (코파일럿 제거로 티어별 일일 AI 한도는 폐지)
- [x] **Google Gemini 5계층 아키텍처 + 킬스위치 (`GEMINI_ENABLED=true`, 무료 티어 키)**:
  - `gemini-decision-1`, `gemini-3.5-flash-lite`, `gemini-4-hydrogen`, `gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-embedding-2` 화이트리스트 강제 (carbon은 무료 티어 0 RPD라 제외)
  - 중앙 캐스케이드 라우터(`withModelCascade`): KV 모델별 RPD 카운터, 429 분류(quota 즉시 하강 / rate·burst 지수 백오프), 전 모델 소진 시 결정적 폴백. 코파일럿·포렌식 감사는 제거되어 AI는 평일 배치에서만 실행됨
  - `GEMINI_ENABLED=false`로 두면 전 작업이 결정적 폴백으로 전환되는 킬스위치 유지
- [x] **가독성 최우선 6대 화면 & TradingView Lightweight Charts v5**:
  - `/`, `/screener`, `/stocks/:figi`, `/etfs`, `/etfs/:ticker`, `/wire` + `Ctrl+K` D1 FTS5 빠른 검색
  - `CandlestickSeries`, `HistogramSeries`, `createSeriesMarkers`, `layout: { attributionLogo: true }` 엄수
- [x] **글로벌 컴플라이언스 가드 & 자동 검증**:
  - SEC Publisher's Exclusion 출력 필터 및 전역 면책, EU AI Act 제50조 배지/provenance, EU DSM 제15조 스니펫 절단·본문 차단
  - `typecheck` · `lint` · `Vitest (9파일 43테스트)` · `Vite Build (청크 경고 0건)` · `Playwright E2E` 전원 통과

---

## 5. Gemini API 활성화 및 Cloudflare 원격 배포 절차

### A. Gemini API 활성화 방법 (필요 시점에만 전환)
1. 로컬 개발: `.dev.vars` 파일에 아래 값 설정 (절대 Git 커밋 금지)
   ```dotenv
   GEMINI_ENABLED=true
   GEMINI_API_KEY=your-gemini-api-key
   ```
2. 프로덕션(Cloudflare Workers):
   - `wrangler.jsonc`의 `"GEMINI_ENABLED": "true"` 변경 후 `npx wrangler secret put GEMINI_API_KEY` 실행.

### B. Cloudflare 원격 리소스 생성 및 배포
```powershell
npx wrangler d1 create value-prism-db
npx wrangler kv namespace create VALUE_PRISM_KV
# 생성된 database_id 및 kv id를 wrangler.jsonc에 반영 후:
npx wrangler d1 migrations apply value-prism-db --remote
npx wrangler secret put SESSION_SECRET
npx wrangler secret put SYNC_ADMIN_TOKEN
# 프로덕션 보안 강화 모드 활성화 (아래 "프로덕션 fail-closed 가드" 참고):
npx wrangler vars put ENVIRONMENT production
# Pro 코파일럿 티어 허용 이메일 (쉼표 구분, 미설정 시 프로덕션에서 pro 요청은 전부 free로 강등):
npx wrangler vars put PRO_TIER_EMAILS "analyst@example.com,lead@example.com"
# 상용 데이터 API 키 준비 시 추가 등록:
# npx wrangler secret put TWELVE_DATA_API_KEY
# npx wrangler secret put MARKETAUX_API_KEY
# npx wrangler secret put OPENFIGI_API_KEY
# npx wrangler secret put EDINET_API_KEY
npm run build
npx wrangler deploy
```

#### 프로덕션 fail-closed 보안 가드 (2026-12 하드닝)
- **`SESSION_SECRET` (필수)**: `ENVIRONMENT=production`에서 미설정이면 세션 서명/검증이 전면 차단된다(`503 SESSION_SECRET_REQUIRED`). 로컬 개발 폴백 시크릿으로 서명된 세션은 프로덕션에서 전부 무효 처리된다. (`src/worker/lib/auth.ts` `resolveSessionSecret`)
- **`SYNC_ADMIN_TOKEN` (필수)**: 프로덕션에서 미설정이면 `POST /api/jobs/sync`가 `503 SYNC_TOKEN_REQUIRED`로 거부된다. 미설정 시 토큰 없이 배치를 트리거할 수 있는 fail-open 동작은 제거되었다.
- **Pro 티어 셀프 승격 차단**: `POST /api/auth/session`의 `tier: "pro"` 요청은 `PRO_TIER_EMAILS` 허용목록 이메일만 수용되며, 나머지는 오류 대신 `free`로 강등된다(`tierDowngraded: true`). 프로덕션에서 허용목록이 없으면 시드 데모 계정(`pro.analyst@valueprism.app`)도 `free`로 강등된다.
- **보안 헤더 이중 적용**: 워커 생성 응답(`/api/*`)은 Hono 미들웨어가, 정적 자산 응답(SPA 문서·`/assets/*`)은 `public/_headers`가 동일 정책(CSP·X-Frame-Options·nosniff·Referrer-Policy·Permissions-Policy·COOP)을 부여한다. 두 정책은 `src/shared/securityHeaders.ts` 단일 소스에서 파생되며 정적 감사 테스트가 불일치를 차단한다.
  - 프로덕션 CSP의 `script-src`는 `index.html` 인라인 테마 부트스트랩 스크립트의 SHA-256 해시만 허용한다. 해당 스크립트 수정 시 `src/shared/securityHeaders.ts`의 `INLINE_THEME_SCRIPT_SHA256`과 `public/_headers`를 함께 갱신해야 한다(감사 테스트가 기대 해시와 함께 실패로 알려준다).
  - yunyun.page 플로팅 허브 위젯(`nav.js`)은 제거되었다. 헤더 브랜드의 이중 로고(`[윤윤 로고] | [Value Prism]`, CSS 수직선 구분자·동일 크기 32px(모바일 28px) 로고, `AppShell.tsx`)가 허브 마크 이미지(`logo-mark.svg`/`favicon.svg`)만 `https://yunyun.page`에서 불러오므로 프로덕션 CSP는 `img-src`에 해당 origin만 허용한다(`YUNYUN_HUB_ORIGIN`, 스크립트/fetch/와일드카드 서브도메인은 불허; 정적 감사 테스트가 위젯 부재와 함께 고정). `style-src-elem 'unsafe-inline'`는 TradingView 어트리뷰션 로고가 런타임에 주입하는 `<style>` 요소 때문에 유지된다.
  - `/assets/*` 해시 파일명 번들은 `Cache-Control: public, max-age=31536000, immutable`로 상시 캐시된다.
- **세션 쿠키 `Secure` 플래그**: `ENVIRONMENT=production`일 때만 부여되므로, 배포 시 반드시 위 `wrangler vars put ENVIRONMENT production`을 실행한다. 누락 여부는 `GET /api/health`의 `environment` 필드로 즉시 확인할 수 있다.

---

## 6. 중장기 로드맵 (2027+)
- **영국 FCA MIRA (2027)** 및 **EU ESAP (2027년 7월)** 공식 무료 공시 API 전환 (`src/worker/services/filings/ukEuAdapters.ts` 확장)
- **Tier 5 오디오 확장**: `gemini-3.8-flash-tts` 3분 개장 전 오디오 브리핑 및 `gemini-3.5-transcribe-live` 어닝콜 실시간 전사
- **상용 외부 OAuth / 결제 연동**: 현재 Web Crypto HMAC 세션 계층에 OAuth/Stripe 구독 웹훅 연결
