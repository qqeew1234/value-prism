import { buildTriageBatchJsonl, TriageOutputSchema, type TriageInputItem, type TriageOutput } from './triage';
import { validateModel } from './client';

export interface BatchJobSubmission {
  jobId: string;
  modelId: 'gemini-3.5-flash-lite';
  itemCount: number;
  status: 'disabled_dry_run' | 'submitted' | 'completed';
  jsonlPayload: string;
}

export interface BatchParsedRow {
  key: string;
  output?: TriageOutput;
  error?: string;
}

/**
 * Gemini 50%-Discounted Batch API Orchestrator for scheduled multilingual news triage.
 * Strictly respects GEMINI_ENABLED=false kill-switch — never submits external jobs when disabled.
 */
export class GeminiBatchOrchestrator {
  constructor(
    private readonly geminiEnabled: boolean,
    private readonly apiKey?: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async submitTriageBatch(items: TriageInputItem[]): Promise<BatchJobSubmission> {
    const modelId = validateModel('gemini-3.5-flash-lite');
    const jsonlPayload = buildTriageBatchJsonl(items);

    if (!this.geminiEnabled || !this.apiKey) {
      return {
        jobId: `batch-dryrun-${crypto.randomUUID()}`,
        modelId,
        itemCount: items.length,
        status: 'disabled_dry_run',
        jsonlPayload,
      };
    }

    const res = await this.fetchImpl(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:batchGenerateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.apiKey,
        },
        body: JSON.stringify({
          batch: {
            display_name: `value-prism-triage-${new Date().toISOString().slice(0, 10)}`,
            input_config: {
              requests: {
                requests: items.map((item) => ({
                  metadata: { key: item.id },
                  request: {
                    contents: [{ parts: [{ text: `${item.headline}\n${item.shortSnippet}` }] }],
                  },
                })),
              },
            },
          },
        }),
      },
    );

    if (!res.ok) {
      throw new Error(`Gemini Batch API submission failed: HTTP ${res.status}`);
    }
    const payload = (await res.json()) as { name?: string };
    return {
      jobId: payload.name ?? `batch-${crypto.randomUUID()}`,
      modelId,
      itemCount: items.length,
      status: 'submitted',
      jsonlPayload,
    };
  }

  parseBatchResultsJsonl(jsonlOutput: string): BatchParsedRow[] {
    const lines = jsonlOutput
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    return lines.map((line) => {
      try {
        const parsed = JSON.parse(line) as { key: string; response?: { text?: string }; error?: string };
        if (parsed.error) {
          return { key: parsed.key, error: parsed.error };
        }
        const validated = TriageOutputSchema.parse(JSON.parse(parsed.response?.text ?? '{}'));
        return { key: parsed.key, output: validated };
      } catch (err) {
        return { key: 'unknown', error: err instanceof Error ? err.message : 'Batch parse error' };
      }
    });
  }
}
