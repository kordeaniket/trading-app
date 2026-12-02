import type { ChartDrawing } from '../types/chart.types';
import type { MarketCode, WatchlistItem } from '../types/market.types';

const DRAWINGS_PREFIX = 'chart_drawings_v1';
const WATCHLIST_KEY = 'trading_watchlist_v1';

export function getDrawings(symbol: string, market: MarketCode): ChartDrawing[] {
  try {
    const key = `${DRAWINGS_PREFIX}:${market}:${symbol.toUpperCase()}`;
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveDrawings(symbol: string, market: MarketCode, drawings: ChartDrawing[]): void {
  try {
    const key = `${DRAWINGS_PREFIX}:${market}:${symbol.toUpperCase()}`;
    localStorage.setItem(key, JSON.stringify(drawings));
  } catch (err) {
    console.warn('Failed to persist drawings:', err);
  }
}

export function getWatchlist(): WatchlistItem[] {
  try {
    const raw = localStorage.getItem(WATCHLIST_KEY);
    if (!raw) {
      return [
        { symbol: 'RELIANCE', name: 'Reliance Industries', market: 'NSE', exchange: 'NSE', addedAt: new Date().toISOString() },
        { symbol: 'TCS', name: 'Tata Consultancy Services', market: 'NSE', exchange: 'NSE', addedAt: new Date().toISOString() },
        { symbol: 'AAPL', name: 'Apple Inc.', market: 'US', exchange: 'NASDAQ', addedAt: new Date().toISOString() }
      ];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveWatchlist(items: WatchlistItem[]): void {
  try {
    localStorage.setItem(WATCHLIST_KEY, JSON.stringify(items));
  } catch (err) {
    console.warn('Failed to save watchlist:', err);
  }
}

export function isInWatchlist(symbol: string, market: MarketCode): boolean {
  const clean = symbol.toUpperCase();
  return getWatchlist().some(item => item.symbol === clean && item.market === market);
}

export function toggleWatchlistItem(item: Omit<WatchlistItem, 'addedAt'>): WatchlistItem[] {
  const list = getWatchlist();
  const clean = item.symbol.toUpperCase();
  const idx = list.findIndex(w => w.symbol === clean && w.market === item.market);
  if (idx >= 0) {
    list.splice(idx, 1);
  } else {
    list.unshift({ ...item, symbol: clean, addedAt: new Date().toISOString() });
  }
  saveWatchlist(list);
  return list;
}
