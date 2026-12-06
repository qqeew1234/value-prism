import { createContext, useContext, useState, type ReactNode } from 'react';

export type Locale = 'en' | 'ko';

const DICTIONARY: Record<Locale, Record<string, string>> = {
  en: {
    'nav.pulse': 'Global Pulse',
    'nav.screener': 'Value Screener',
    'nav.etfs': 'Anchor ETFs',
    'nav.wire': 'Catalyst Wire',
    'nav.search': 'Search ticker, FIGI, or company…',
    'pulse.sessions': 'Developed Exchange Sessions (DST-Safe Local Time)',
    'pulse.briefing': 'Daily Global Value Rotation Brief',
    'pulse.treemap': 'Developed Value Universe Heatmap',
    'pulse.catalysts': 'High-Signal Catalyst Wire',
    'screener.title': 'Multi-Exchange Developed Value Screener',
    'screener.subtitle': 'Strictly scoped to 23 MSCI World Developed Markets & 7 Anchor Value ETFs',
    'screener.export': 'Export CSV',
    'screener.reset': 'Reset Filters',
    'etfs.title': 'Anchor Global Value ETFs & Rebalancing Tracker',
    'etfs.subtitle': 'Sector-Relative Enhanced Value vs. Deep Absolute Value Methodology Comparison',
    'wire.title': 'Global Catalyst News & Primary Regulatory Filings',
    'wire.subtitle': 'EU DSM Art. 15 compliant event clusters (outbound links only) & 4-regime official disclosures',
    'stock.peers': 'Global Developed Sector Peers',
    'stock.piotroski': 'Piotroski F-Score Quality Matrix (9 Signals)',
    'stock.msci': 'MSCI 3-Factor Value Scorecard vs. Sector Median',
    'copilot.title': 'Value Prism Research Copilot',
    'copilot.notice': 'EU AI Act Art. 50 Notice: You are interacting with an AI research assistant (gemini-4-hydrogen). Responses are impersonal analytical syntheses, not investment advice.',
    'copilot.placeholder': 'Ask about valuation multiples, buyback yield, filings, or value-trap risks…',
    'copilot.grounding': 'Live Web Verification',
  },
  ko: {
    'nav.pulse': '글로벌 펄스',
    'nav.screener': '가치주 스크리너',
    'nav.etfs': '앵커 ETF 7종',
    'nav.wire': '촉매 뉴스·공시',
    'nav.search': '티커, FIGI 또는 기업명 검색…',
    'pulse.sessions': '선진 6대 거래소 실시간 세션 (서머타임 자동 반영)',
    'pulse.briefing': '일일 글로벌 선진 가치주 로테이션 브리핑',
    'pulse.treemap': '선진 가치주 유니버스 히트맵',
    'pulse.catalysts': '고신호 펀더멘털 촉매 와이어',
    'screener.title': '다중 거래소 선진 가치주 스크리너',
    'screener.subtitle': 'MSCI World 23개 선진국 및 7개 앵커 가치주 ETF 구성종목 엄격 한정',
    'screener.export': 'CSV 내보내기',
    'screener.reset': '필터 초기화',
    'etfs.title': '7대 앵커 글로벌 가치주 ETF 및 리밸런싱 트래커',
    'etfs.subtitle': '섹터 중립(Enhanced Value) 대 절대 저평가(Deep Value) 구조적 비중 비교',
    'wire.title': '글로벌 촉매 뉴스 및 4대 선진권 공식 규제 공시',
    'wire.subtitle': 'EU DSM 제15조 준수 중복제거 사건 클러스터(원문 아웃바운드 링크 전용) 및 EDGAR·EDINET·RNS·ESAP',
    'stock.peers': '글로벌 선진 동종 섹터 피어 비교',
    'stock.piotroski': 'Piotroski F-Score 건전성 매트릭스 (9대 시그널)',
    'stock.msci': 'MSCI 3대 가치 팩터 스코어카드 (섹터 중앙값 대비)',
    'copilot.title': 'Value Prism 리서치 코파일럿',
    'copilot.notice': 'EU AI Act 제50조 고지: AI 리서치 시스템(gemini-4-hydrogen)과 대화 중입니다. 모든 응답은 비개인적 분석 정보이며 투자 자문이 아닙니다.',
    'copilot.placeholder': '밸류에이션 멀티플, 자사주 매입, 공시 또는 가치 함정 리스크를 질문하세요…',
    'copilot.grounding': '실시간 웹 검증',
  },
};

interface I18nContextValue {
  locale: Locale;
  toggleLocale: () => void;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'en',
  toggleLocale: () => {},
  t: (key) => key,
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(() => {
    try {
      return localStorage.getItem('value-prism-locale') === 'ko' ? 'ko' : 'en';
    } catch {
      return 'en';
    }
  });

  const toggleLocale = () => {
    setLocale((prev) => {
      const next: Locale = prev === 'en' ? 'ko' : 'en';
      try {
        localStorage.setItem('value-prism-locale', next);
      } catch {
        // ignore
      }
      return next;
    });
  };

  const t = (key: string) => DICTIONARY[locale][key] ?? DICTIONARY.en[key] ?? key;

  return <I18nContext.Provider value={{ locale, toggleLocale, t }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
