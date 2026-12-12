import { NGN_PER_USD } from './config.js';

/** Naira per 1 USD and where it came from. */
export interface NgnRate {
  ngnPerUsd: number;
  /** False only while we are on the fixed fallback (no feed reachable yet). */
  live: boolean;
  source: string;
  /** When the source last published this rate (ISO). */
  updatedAt: string | null;
}

interface Source {
  name: string;
  fetch: () => Promise<{ rate: number; updatedAt: string | null }>;
}

async function getJson(url: string): Promise<any> {
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/**
 * Free, keyless feeds, tried in order. Both publish once a day.
 * - ExchangeRate-API open access: attribution required ("Rates By Exchange Rate API").
 * - fawazahmed0/exchange-api: served from jsDelivr, with a Cloudflare Pages mirror.
 */
const SOURCES: Source[] = [
  {
    name: 'ExchangeRate-API',
    fetch: async () => {
      const d = await getJson('https://open.er-api.com/v6/latest/USD');
      if (d.result !== 'success') throw new Error(`result ${d.result}`);
      const updated = d.time_last_update_unix ? new Date(d.time_last_update_unix * 1000).toISOString() : null;
      return { rate: Number(d.rates?.NGN), updatedAt: updated };
    },
  },
  {
    name: 'fawazahmed0 currency-api',
    fetch: async () => {
      const path = 'v1/currencies/usd.json';
      const d = await getJson(`https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/${path}`).catch(() =>
        getJson(`https://latest.currency-api.pages.dev/${path}`),
      );
      return { rate: Number(d.usd?.ngn), updatedAt: d.date ? new Date(d.date).toISOString() : null };
    },
  },
];

const REFRESH_MS = 30 * 60_000;

let current: NgnRate = {
  ngnPerUsd: NGN_PER_USD,
  live: false,
  source: 'fixed fallback',
  updatedAt: null,
};

/** The rate to quote right now (cached; never waits on the network). */
export function currentRate(): NgnRate {
  return current;
}

export async function refreshRate(): Promise<NgnRate> {
  for (const source of SOURCES) {
    try {
      const { rate, updatedAt } = await source.fetch();
      // Sanity band: reject obviously broken values instead of pricing with them.
      if (!Number.isFinite(rate) || rate < 100 || rate > 100_000) throw new Error(`bad rate ${rate}`);
      current = { ngnPerUsd: Math.round(rate * 100) / 100, live: true, source: source.name, updatedAt };
      return current;
    } catch (err) {
      console.warn(`[rate] ${source.name} failed:`, err instanceof Error ? err.message : err);
    }
  }
  // Keep the last good live rate if we had one; otherwise stay on the fallback.
  return current;
}

/** Fetches once now, then every 30 minutes. */
export function startRateFeed(): void {
  const tick = () =>
    refreshRate().then((r) =>
      console.log(
        r.live
          ? `[rate] $1 = NGN ${r.ngnPerUsd} (${r.source}, published ${r.updatedAt ?? 'n/a'})`
          : `[rate] no live feed reachable: using fixed NGN ${r.ngnPerUsd}`,
      ),
    );
  void tick();
  setInterval(tick, REFRESH_MS).unref();
}
