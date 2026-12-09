import { useEffect, useRef, useState } from 'react';
import { Send, Sparkles, Globe, ShieldAlert, ExternalLink, PowerOff, Lock } from 'lucide-react';
import { useI18n } from '@/client/lib/i18n';
import { useAuth } from '@/client/lib/auth';
import { PUBLISHER_EXCLUSION_DISCLAIMER } from '@/shared/compliance';

interface CopilotPanelProps {
  figi?: string;
  securityName?: string;
  initialQuota?: {
    monthlyUsed: number;
    monthlyCap: number;
    dailyUsed: number;
    dailyCap: number;
  };
}

interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  modelId?: string;
  groundingActive?: boolean;
  citations?: Array<{ label: string; url: string }>;
}

export function ResearchCopilotPanel({ figi, securityName, initialQuota }: CopilotPanelProps) {
  const { t } = useI18n();
  const { authenticated, user, dailyCopilotLimit, dailyCopilotUsed, geminiEnabled, signInAsTier, refreshAuth } = useAuth();
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [enableGrounding, setEnableGrounding] = useState(false);
  const [mode, setMode] = useState<'standard' | 'deep'>('standard');
  const [quota, setQuota] = useState(
    initialQuota ?? { monthlyUsed: 0, monthlyCap: 4800, dailyUsed: 0, dailyCap: 1400 },
  );
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const quickPrompts = securityName
    ? [
        `Assess value-trap risk vs. shareholder yield for ${securityName}`,
        `Compare ${securityName} against developed sector peers`,
        `Summarize recent filings & ETF overlap for ${securityName}`,
      ]
    : [
        'Compare Sector-Relative (IWVL) vs Deep Value (DFIV) positioning',
        'Highlight highest Piotroski F-Score consensus global value stocks',
      ];

  async function sendPrompt(queryText: string) {
    const trimmed = queryText.trim();
    if (!trimmed || streaming) return;

    const userMsg: CopilotMessage = { id: `u-${Date.now()}`, role: 'user', content: trimmed };
    const assistantId = `a-${Date.now()}`;
    setMessages((prev) => [...prev, userMsg, { id: assistantId, role: 'assistant', content: '' }]);
    setInput('');
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await fetch('/api/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ figi, query: trimmed, mode, enableGrounding }),
        signal: controller.signal,
      });

      if (res.status === 403 || res.status === 429) {
        const errBody = (await res.json()) as { error?: string };
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: errBody.error ?? 'Access restricted.' } : m,
          ),
        );
        return;
      }

      if (!res.ok || !res.body) {
        throw new Error(`Copilot HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split('\n\n');
        buffer = frames.pop() ?? '';

        for (const frame of frames) {
          const eventMatch = frame.match(/^event:\s*(.+)$/m);
          const dataMatch = frame.match(/^data:\s*(.+)$/m);
          if (!eventMatch || !dataMatch) continue;

          const evType = eventMatch[1].trim();
          const data = JSON.parse(dataMatch[1]) as Record<string, unknown>;

          if (evType === 'meta') {
            if (data.groundingQuota) {
              setQuota(data.groundingQuota as typeof quota);
            }
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      modelId: String(data.modelId ?? 'gemini-4-hydrogen'),
                      groundingActive: Boolean(data.groundingActive),
                    }
                  : m,
              ),
            );
          } else if (evType === 'delta' && typeof data.text === 'string') {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + data.text } : m)),
            );
          } else if (evType === 'citations' && Array.isArray(data.citations)) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, citations: data.citations as Array<{ label: string; url: string }> }
                  : m,
              ),
            );
          }
        }
      }
    } catch {
      if (controller.signal.aborted) return;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? { ...m, content: 'Unable to reach Value Prism Copilot endpoint. Please retry.' }
            : m,
        ),
      );
    } finally {
      setStreaming(false);
      void refreshAuth();
    }
  }

  return (
    <div
      className="rounded-xl border flex flex-col overflow-hidden"
      style={{
        background: 'var(--bg-surface)',
        borderColor: 'var(--border-default)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      {/* Header */}
      <div className="px-4 py-3 border-b flex items-center justify-between gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4" style={{ color: 'var(--accent-ai)' }} aria-hidden="true" />
          <h3 className="text-sm font-bold" style={{ color: 'var(--ink-primary)' }}>
            {t('copilot.title')}
          </h3>
        </div>
        <span className="font-mono-num text-[11px] px-2 py-0.5 rounded-full" style={{ background: 'var(--accent-ai-soft)', color: 'var(--accent-ai)' }}>
          gemini-4-hydrogen
        </span>
      </div>

      {/* EU AI Act Art. 50 Mandatory Upfront AI Interaction Notice */}
      <div
        className="px-4 py-2.5 border-b text-xs leading-relaxed flex items-start gap-2"
        style={{ background: 'var(--accent-ai-soft)', borderColor: 'var(--accent-ai-border)', color: 'var(--ink-secondary)' }}
      >
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-ai)' }} aria-hidden="true" />
        <span>{t('copilot.notice')}</span>
      </div>

      {!geminiEnabled && (
        <div
          className="px-4 py-2 border-b text-xs flex items-center gap-2 font-medium"
          style={{ background: 'var(--warning-soft)', borderColor: 'var(--warning)', color: 'var(--warning-ink)' }}
        >
          <PowerOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Gemini Live API Disabled (`GEMINI_ENABLED=false`) — Local D1 Summary Mode</span>
        </div>
      )}

      {!authenticated && (
        <div
          className="px-4 py-2.5 border-b text-xs flex flex-wrap items-center justify-between gap-2"
          style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            Sign in to use Copilot:
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => void signInAsTier('free')}
              className="px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-default)', color: 'var(--accent-blue)' }}
            >
              Free (5/day)
            </button>
            <button
              type="button"
              onClick={() => void signInAsTier('pro')}
              className="px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer"
              style={{ background: 'var(--accent-blue)', borderColor: 'var(--accent-blue)', color: '#FFFFFF' }}
            >
              Pro (50/day)
            </button>
          </div>
        </div>
      )}

      {/* Controls: Mode + Live Grounding Circuit Breaker */}
      <div
        className="px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 text-xs"
        style={{ background: 'var(--bg-surface-subtle)', borderColor: 'var(--border-subtle)' }}
      >
        <label className="inline-flex items-center gap-2 cursor-pointer font-medium" style={{ color: 'var(--ink-secondary)' }}>
          <input
            type="checkbox"
            checked={enableGrounding}
            onChange={(e) => setEnableGrounding(e.target.checked)}
            className="rounded cursor-pointer"
          />
          <Globe className="w-3.5 h-3.5" style={{ color: 'var(--accent-blue)' }} aria-hidden="true" />
          <span>{t('copilot.grounding')}</span>
        </label>

        <div className="flex items-center gap-2">
          {authenticated && (
            <span className="font-mono-num text-[11px] font-semibold" style={{ color: 'var(--accent-blue)' }}>
              {user?.tier?.toUpperCase()} {dailyCopilotUsed}/{dailyCopilotLimit}
            </span>
          )}
          <span className="font-mono-num text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            Search {quota.monthlyUsed}/{quota.monthlyCap}
          </span>
          <button
            type="button"
            aria-pressed={mode === 'deep'}
            onClick={() => setMode((m) => (m === 'standard' ? 'deep' : 'standard'))}
            className="px-2 py-0.5 rounded border text-[11px] font-semibold cursor-pointer"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--border-default)',
              color: mode === 'deep' ? 'var(--accent-ai)' : 'var(--ink-secondary)',
            }}
          >
            {mode === 'deep' ? 'Deep Think' : 'Fast Lane'}
          </button>
        </div>
      </div>

      {/* Message Stream */}
      <div className="p-4 space-y-3 max-h-[380px] overflow-y-auto">
        {messages.length === 0 && (
          <div className="space-y-2">
            <div className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
              Suggested institutional prompts:
            </div>
            {quickPrompts.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => sendPrompt(p)}
                className="w-full text-left px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer transition-colors hover:opacity-90"
                style={{
                  background: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              >
                {p}
              </button>
            ))}
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`rounded-lg p-3 text-sm leading-relaxed ${msg.role === 'user' ? 'ml-6' : 'mr-2'}`}
            style={{
              background: msg.role === 'user' ? 'var(--accent-blue-soft)' : 'var(--bg-surface-subtle)',
              color: 'var(--ink-primary)',
            }}
          >
            <div className="text-[11px] font-semibold uppercase tracking-wider mb-1 flex items-center justify-between" style={{ color: 'var(--ink-muted)' }}>
              <span>{msg.role === 'user' ? 'Research Query' : `AI Synthesis · ${msg.modelId ?? 'gemini-4-hydrogen'}`}</span>
              {msg.groundingActive && (
                <span style={{ color: 'var(--accent-blue)' }}>Live Search Grounded</span>
              )}
            </div>
            <div className="whitespace-pre-wrap text-[13px] leading-relaxed">{msg.content || 'Streaming analysis…'}</div>
            {msg.citations && msg.citations.length > 0 && (
              <div className="mt-2.5 pt-2 border-t flex flex-wrap gap-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                {msg.citations.map((c) => (
                  <a
                    key={c.url}
                    href={c.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium hover:underline"
                    style={{ background: 'var(--bg-surface)', color: 'var(--accent-blue)' }}
                  >
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    {c.label}
                  </a>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendPrompt(input);
        }}
        className="p-3 border-t flex items-center gap-2"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          aria-label={t('copilot.inputLabel')}
          placeholder={t('copilot.placeholder')}
          disabled={streaming}
          className="flex-1 px-3 py-2 rounded-lg border text-sm outline-none"
          style={{
            background: 'var(--bg-canvas)',
            borderColor: 'var(--border-default)',
            color: 'var(--ink-primary)',
          }}
        />
        <button
          type="submit"
          disabled={streaming || !input.trim()}
          className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
          style={{ background: 'var(--accent-blue)' }}
          aria-label="Send research query"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
      <div className="px-4 pb-2.5 text-[10px] leading-snug" style={{ color: 'var(--ink-muted)' }}>
        {PUBLISHER_EXCLUSION_DISCLAIMER}
      </div>
    </div>
  );
}
