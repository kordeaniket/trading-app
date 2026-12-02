export type MarketCode = 'NSE' | 'BSE' | 'US';

export type ChartTimeframe =
  | '1m'
  | '3m'
  | '5m'
  | '15m'
  | '30m'
  | '1h'
  | '4h'
  | '1d'
  | '1wk'
  | '1mo';

export type DataQualityType =
  | 'REALTIME'
  | 'INTRADAY_DELAYED'
  | 'DELAYED'
  | 'HISTORICAL_EOD';

export interface OHLCVCandle {
  time: number; // Unix timestamp in seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface StockSearchResult {
  symbol: string;       // Base symbol e.g. RELIANCE, AAPL
  providerSymbol: string; // e.g. RELIANCE.NS, RELIANCE.BO, AAPL
  name: string;
  market: MarketCode;
  exchange: string;
  currency: string;
  type?: string;
}

export interface TimeframeSupportInfo {
  timeframe: ChartTimeframe;
  label: string;
  supported: boolean;
  reason?: string;
}

export interface MarketChartResponse {
  status: 'success' | 'unavailable' | 'error';
  symbol: string;
  providerSymbol: string;
  name: string;
  market: MarketCode;
  exchange: string;
  currency: string;
  timeframe: ChartTimeframe;
  supported: boolean;
  unavailableReason?: string;
  provider: string;
  dataQuality: DataQualityType;
  lastUpdated: string;
  latestPrice: number | null;
  previousClose: number | null;
  change: number | null;
  changePercent: number | null;
  supportedTimeframes: TimeframeSupportInfo[];
  candles: OHLCVCandle[];
}

export interface WatchlistItem {
  symbol: string;
  name: string;
  market: MarketCode;
  exchange?: string;
  addedAt: string;
}
