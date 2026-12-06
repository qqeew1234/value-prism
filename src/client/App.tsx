import { Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './lib/theme';
import { I18nProvider } from './lib/i18n';
import { AppShell } from './components/layout/AppShell';
import { PulsePage } from './pages/PulsePage';
import { ScreenerPage } from './pages/ScreenerPage';
import { StockWorkbenchPage } from './pages/StockWorkbenchPage';
import { EtfsPage } from './pages/EtfsPage';
import { WirePage } from './pages/WirePage';

export default function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <AppShell>
          <Routes>
            <Route path="/" element={<PulsePage />} />
            <Route path="/screener" element={<ScreenerPage />} />
            <Route path="/stocks/:figi" element={<StockWorkbenchPage />} />
            <Route path="/etfs" element={<EtfsPage />} />
            <Route path="/wire" element={<WirePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </I18nProvider>
    </ThemeProvider>
  );
}
