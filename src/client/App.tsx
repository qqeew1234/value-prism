export default function App() {
  return (
    <div className="min-h-screen flex items-center justify-center p-8" style={{ background: 'var(--bg-canvas)', color: 'var(--ink-primary)' }}>
      <div className="max-w-xl w-full rounded-xl p-8 border" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-card)' }}>
        <div className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--accent-blue)' }}>
          Value Prism · Cloudflare Workers
        </div>
        <h1 className="text-2xl font-bold mb-2">Global Developed Value ETF Intelligence Terminal</h1>
        <p className="text-sm" style={{ color: 'var(--ink-secondary)' }}>
          Initializing D1 schema, multi-exchange data adapters, Gemini 5-tier engine, and 5 terminal views...
        </p>
      </div>
    </div>
  );
}
