# [value-prism] Step 2 검수 리포트: UI/UX·반응형·접근성

- **최종 판정:** Conditional Go
- **검수 대상:** `http://localhost:5173` (Vite + workerd dev, 8개 라우트) / `https://valueprism.yunyun.page` 교차 확인
- **저장 파일:** `reports/value-prism_step2_report.md`
- **요약:** Blocker 0건, Major 3건, Minor 2건, 확인 불가 4건. 375~1440px 6개 폭 × 8개 라우트에서 페이지 가로 스크롤은 없고 단일 `<h1>`·헤딩 계층·포커스 링·다크 모드 본문 대비(18.1:1)는 통과했다. 다만 징크(zinc) 라이트 라우트 4곳의 muted 텍스트 대비 4.40:1, 트리맵 타일 일부 텍스트 3.56:1, 24×24px 미만 터치 타겟(최대 52개)이 WCAG AA 미달이다.

## 1. 결함 목록

| ID | 심각도 | 영역 (반응형/상태UI/카피/접근성) | 위치 (`파일:라인` 또는 `URL·셀렉터`) | 근거 인용 | 재현 조건 / 개선 제안 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| S2-01 | Major | 접근성 (명도 대비) | `src/client/index.css:125,158,188,216` — `/etfs`, `/etfs/:ticker`, `/wire`, `/sync` 라이트 테마 | `--ink-muted: #71717A;` / `--bg-surface-subtle: #F4F4F5;` → 실측 `rgb(113,113,122)` on `rgb(244,244,245)` = **4.40:1** (AA 4.5:1 미달). 발생 건수(1280×900): `/etfs` 47건, `/etfs/IWVL` 33건, `/sync` 18건, `/wire` 9건 | 라이트 테마에서 해당 4개 셸의 muted 색을 `#52525B` 이상으로 진하게(약 7:1) 조정하거나 `--bg-surface-subtle` 배경 위 소형 텍스트에는 사용 금지. 회귀 검사에 대비 자동 측정 추가. |
| S2-02 | Major | 접근성 (명도 대비) | `src/client/components/charts/ValueTreemap.tsx:41,192-204,229-231` — `/` 트리맵 타일 | `:41` `"if (row.dayChangePct >= 2) return { bg: '#15803D', border: '#14532D', ink: '#FFFFFF', sub: 'rgba(255,255,255,0.85)' };"`지만 타일 `<button>`(`:192-204`)에 `color`를 지정하지 않고 일부 텍스트가 상속색을 사용. 실측 `/`에서 `rgb(15,23,42)` on `rgb(21,128,61)` = **3.56:1** 2건 | 상승(≥2%) 타일 등 색상 배경에서 버튼·내부 텍스트 모두 명시적 `color: colors.ink`를 갖도록 수정. `countryCode` 칩(rgba 흰 배경)과 결합 대비도 함께 검증. |
| S2-03 | Major | 접근성 (터치 타겟) | 대표: `src/client/features/screener/components/ScreenerTable.tsx:85-112`(정렬 버튼, 실측 높이 15px), `:129-137`(체크박스 13×13), `:138-146`(Watchlist 별 버튼 p-1), `src/client/components/charts/ValuePrismChart.tsx:329,344,357,374,401`(모드/기간 버튼 18~20px·23px), `src/client/features/compare/components/ComparePicker.tsx:55-62`(제거 X 17×17) | 실측 24×24px 미만 요소: `/screener` 52개, `/stocks/...` 8개, `/compare` 7개, `/` 5개, `/etfs` 2개. 예: `"className=\"inline-flex items-center gap-1 cursor-pointer\""`만 지정된 정렬 버튼(`ScreenerTable.tsx:85`) | 모든 인터랙티브 요소에 최소 `min-h-6 min-w-6`(24px), 모바일 주요 조작은 44×44px 권장. 체크박스는 `w-5 h-5` 또는 라벨 클릭 영역 확장. |
| S2-04 | Minor | 카피 (i18n) | `src/client/features/screener/components/ScreenerTable.tsx:214-216` 외 하드코딩 리터럴 11건 — `ValueTrapCard.tsx` 헤딩 4건, `PipelineStatusStrip.tsx:134` `"Twelve Data Credits:"`, `AppShell.tsx` `"FX Reference: Frankfurter API v2 (ECB)"`, `AiProvenanceBadge.tsx:67` 등 | `ScreenerTable.tsx:214-216` `"No developed-market value securities match the active filters."`가 `t()`를 거치지 않아 KO 모드에서도 영문 노출. `tests/unit/i18n-parity.test.ts`는 사전 키만 검사 | 하드코딩 UI 문자열을 i18n 키로 이관하고 정적 감사에 영문 리터럴 검사 추가. 기술 용어(SMA 등)는 예외 목록으로 관리. |
| S2-05 | Minor | 접근성 (보조 정보) | `src/client/components/charts/ValueTreemap.tsx:181-183,204,224-225` | `"// Small tiles drop the truncating company name..."`, 정보는 `title` 속성(`:204`)에만 존재 (`title={...}`). 키보드/스크린리더 사용자는 `title`을 신뢰성 있게 듣지 못하고 종목명이 누락된 타일을 접함 | 타일 `<button>`에 `aria-label`로 종목명·국가·등락률·P/E·F-Score·ETF 수 전체를 제공하고, 시각적 툴팁은 유지. |

## 2. 영역별 통과 현황

| 검수 영역 | 결과 | 비고 |
| :--- | :--- | :--- |
| 반응형 및 가로 스크롤 | Pass | 375/667/768/1024/1280/1440px × 8개 라우트 실측(Chromium): 모든 조합에서 `documentElement.scrollWidth - clientWidth = -15px`(`scrollbar-gutter: stable` 예약분)로 가로 오버플로 0. React Router lazy 라우트 전환 시 375px에서 초기 900ms 내 h1 미표시 사례 3건은 로딩 후 정상(단일 h1). |
| 상태 UI (로딩/빈/에러) | Pass | `src/client/components/AsyncState.tsx:6-19` 스켈레톤(`aria-hidden`), `:28` `ErrorState`(`role="alert"`, 재시도), `:74` `EmptyState`; 라우트 오류 경계 E2E(`tests/e2e/terminal.spec.ts:71-77`, `:176`) 통과. |
| 콘텐츠·카피·이미지 alt | Fail (Minor) | Lorem ipsum/TODO/FIXME 0건, `<img>`는 브랜드 허브 마크 1종으로 의도적 `alt=""`(장식). 다만 KO 모드 하드코딩 영문 11건(S2-04). |
| WCAG AA 접근성 | Fail (Major) | 헤딩: 전 라우트 단일 `<h1>` 및 순차 계층 확인. 포커스: `src/client/index.css:263-266` `:focus-visible { outline: 2px solid var(--accent-blue); outline-offset: 2px; }` 실측 적용, `outline: none` 단독 사용 0건. 폼 라벨/`aria-label`: 인터랙티브 아이콘 버튼 모두 접근명 확인. 명도 대비 S2-01·S2-02, 터치 타겟 S2-03 미달. |
| 다크 모드 가독성 | Pass | `index.css:41-73` 다크 토큰, 본문 `rgb(244,244,245)` on `rgb(9,9,11)` ≈ 18.1:1; 포커스 링 다크에서도 `--accent-blue`(#60A5FA) 사용. |
| 웹폰트 | Pass | `index.html:30-32` `display=swap` 포함, `index.css:252,259` 폴백 스택(`-apple-system`, `Segoe UI`, `monospace`) 지정. |

## 3. 확인 불가 항목 (Unverified)

- 실기기(iOS Safari, Android Chrome) 육안 확인 및 모바일 스크롤/줌 동작 — Chromium 에뮬레이션 뷰포트만 실측.
- 스크린리더(VoiceOver/TalkBack/NVDA) 실사용 낭독 검증 미실시.
- 200% 확대/텍스트 리플로우 및 고대비(Forced Colors) 모드 검증 미실시.
- Firefox/Safari 엔진별 CSS 렌더링 편차 미실측(정적 CSS 분석만 수행).
