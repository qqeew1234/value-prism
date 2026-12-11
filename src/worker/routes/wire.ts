import { WireParamsSchema } from '../schemas';
import { repoOf, type ApiApp } from './helpers';

export function registerWireRoutes(app: ApiApp): void {
  app.get('/api/wire', async (c) => {
    const parsed = WireParamsSchema.safeParse(c.req.query());
    if (!parsed.success) {
      return c.json({ error: 'Invalid wire query parameters', issues: parsed.error.issues }, 400);
    }
    const p = parsed.data;
    const repo = repoOf(c);
    const [allNews, allFilings] = await Promise.all([repo.getNewsClusters(), repo.getFilings()]);

    const news = allNews.filter((n) => {
      if (p.catalystType && n.catalystType !== p.catalystType) return false;
      if (p.country && n.countryCode !== p.country.toUpperCase()) return false;
      if (p.sentiment && n.fundamentalImpact !== p.sentiment) return false;
      if (p.q && p.q.trim()) {
        const needle = p.q.trim().toLowerCase();
        if (!`${n.englishHeadline} ${n.securityName} ${n.primaryTicker}`.toLowerCase().includes(needle)) return false;
      }
      return true;
    });

    const filings = allFilings.filter((f) => {
      if (p.regime && f.regime !== p.regime) return false;
      if (p.catalystType && f.catalystTag !== p.catalystType) return false;
      if (p.country && f.countryCode !== p.country.toUpperCase()) return false;
      if (p.q && p.q.trim()) {
        const needle = p.q.trim().toLowerCase();
        if (!`${f.title} ${f.securityName} ${f.primaryTicker} ${f.docCode}`.toLowerCase().includes(needle)) return false;
      }
      return true;
    });

    return c.json({
      news: news.slice(0, p.limit),
      filings: filings.slice(0, p.limit),
      newsTotal: news.length,
      filingsTotal: filings.length,
    });
  });
}
