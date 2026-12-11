import type { RegionGroup, ThesisStatus, ValueStyleTag } from '@/shared/types';
import { fetchEcbFxRates } from '../services/fx/frankfurter';
import { getAuthenticatedUser } from '../lib/requestAuth';
import { ScreenerParamsSchema } from '../schemas';
import { cacheOf, repoOf, type ApiApp } from './helpers';

export function registerScreenerRoutes(app: ApiApp): void {
  app.get('/api/screener', async (c) => {
    const parsed = ScreenerParamsSchema.safeParse(c.req.query());
    if (!parsed.success) {
      return c.json({ error: 'Invalid screener query parameters', issues: parsed.error.issues }, 400);
    }
    const p = parsed.data;
    const repo = repoOf(c);
    const cache = cacheOf(c);
    const fx = await fetchEcbFxRates(cache);

    let watchlistFigis: string[] | undefined;
    if (p.watchlistOnly) {
      const user = await getAuthenticatedUser(c);
      watchlistFigis = user ? await repo.getWatchlistFigis(user.userId) : [];
    }

    const { rows: pagedRows, totalCount } = await repo.queryScreenerSql(
      {
        countries: p.countries ? p.countries.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean) : undefined,
        sectors: p.sectors ? p.sectors.split(',').map((s) => s.trim()).filter(Boolean) : undefined,
        regions: p.regions
          ? (p.regions.split(',').map((s) => s.trim()).filter(Boolean) as RegionGroup[])
          : undefined,
        etfs: p.etfs ? p.etfs.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean) : undefined,
        styles: p.styles ? (p.styles.split(',').map((s) => s.trim()).filter(Boolean) as ValueStyleTag[]) : undefined,
        minOverlap: p.minOverlap,
        minFScore: p.minFScore,
        maxFwdPe: p.maxFwdPe,
        maxPb: p.maxPb,
        minFcfYield: p.minFcfYield,
        minShareholderYield: p.minShareholderYield,
        thesisStatus: p.thesisStatus as ThesisStatus | undefined,
        currency: p.currency,
        sortBy: p.sortBy,
        sortDir: p.sortDir,
        q: p.q,
        watchlistOnly: p.watchlistOnly,
        watchlistFigis,
        limit: p.limit,
        offset: p.offset,
      },
      fx.rates,
    );

    return c.json({
      count: pagedRows.length,
      totalCount,
      limit: p.limit,
      offset: p.offset,
      currency: p.currency,
      fx,
      rows: pagedRows,
    });
  });
}
