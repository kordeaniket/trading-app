import axios from 'axios';
import type {
  ChartTimeframe,
  MarketChartResponse,
  MarketCode,
  StockSearchResult
} from '../types/market.types';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const searchCache = new Map<string, CacheEntry<StockSearchResult[]>>();
const chartCache = new Map<string, CacheEntry<MarketChartResponse>>();
const inflightChartRequests = new Map<string, Promise<MarketChartResponse>>();

export async function searchStocks(
  query: string,
  market: MarketCode | 'ALL' = 'ALL',
  signal?: AbortSignal
): Promise<StockSearchResult[]> {
  const key = `${market}:${query.trim().toUpperCase()}`;
  const cached = searchCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const response = await axios.get<{ status: string; data: StockSearchResult[] }>(
    `${API_BASE}/api/market/search`,
    {
      params: { q: query, market },
      signal
    }
  );

  const results = response.data?.data || [];
  searchCache.set(key, {
    data: results,
    expiresAt: Date.now() + 2 * 60 * 1000
  });
  return results;
}

export async function fetchChartData(
  symbol: string,
  market: MarketCode,
  timeframe: ChartTimeframe,
  signal?: AbortSignal,
  forceRefresh = false
): Promise<MarketChartResponse> {
  const cleanSymbol = symbol.trim().toUpperCase().replace(/\.(NS|BO)$/i, '');
  const key = `${market}:${cleanSymbol}:${timeframe}`;

  if (!forceRefresh) {
    const cached = chartCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    const inflight = inflightChartRequests.get(key);
    if (inflight) {
      return inflight;
    }
  }

  const requestPromise = axios
    .get<MarketChartResponse>(`${API_BASE}/api/market/chart`, {
      params: { symbol: cleanSymbol, market, timeframe },
      signal
    })
    .then((res) => {
      const payload = res.data;
      const isIntraday = ['1m', '3m', '5m', '15m', '30m', '1h', '4h'].includes(timeframe);
      const ttl = isIntraday ? 30 * 1000 : 3 * 60 * 1000;
      if (payload.status === 'success') {
        chartCache.set(key, {
          data: payload,
          expiresAt: Date.now() + ttl
        });
      }
      return payload;
    })
    .finally(() => {
      inflightChartRequests.delete(key);
    });

  inflightChartRequests.set(key, requestPromise);
  return requestPromise;
}
