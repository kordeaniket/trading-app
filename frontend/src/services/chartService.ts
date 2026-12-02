import type { ChartDrawing, PriceAlertItem } from '../types/chart.types';
import type { MarketCode, WatchlistItem } from '../types/market.types';

const DRAWINGS_PREFIX = 'chart_drawings_v1';
const WATCHLIST_KEY = 'trading_watchlist_v1';
const ALERTS_KEY = 'trading_price_alerts_v1';

export function getPriceAlerts(symbol?: string, market?: MarketCode): PriceAlertItem[] {
  try {
    const raw = localStorage.getItem(ALERTS_KEY);
    if (!raw) return [];
    const parsed: PriceAlertItem[] = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    if (symbol && market) {
      return parsed.filter(a => a.symbol === symbol.toUpperCase() && a.market === market);
    }
    return parsed;
  } catch {
    return [];
  }
}

export function addPriceAlert(alert: Omit<PriceAlertItem, 'id' | 'createdAt'>): PriceAlertItem[] {
  const all = getPriceAlerts();
  const next: PriceAlertItem[] = [
    {
      ...alert,
      symbol: alert.symbol.toUpperCase(),
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString()
    },
    ...all
  ];
  localStorage.setItem(ALERTS_KEY, JSON.stringify(next));
  return next;
}

export function removePriceAlert(id: string): PriceAlertItem[] {
  const next = getPriceAlerts().filter(a => a.id !== id);
  localStorage.setItem(ALERTS_KEY, JSON.stringify(next));
  return next;
}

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
