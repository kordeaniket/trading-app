export type IndicatorId =
  | 'ema9'
  | 'ema20'
  | 'ema50'
  | 'ema100'
  | 'ema200'
  | 'sma20'
  | 'sma50'
  | 'sma200'
  | 'vwap'
  | 'bb'
  | 'supertrend'
  | 'psar'
  | 'donchian'
  | 'rsi14'
  | 'macd'
  | 'atr14'
  | 'stoch'
  | 'adx14'
  | 'cci20'
  | 'obv';

export interface IndicatorConfig {
  id: IndicatorId;
  label: string;
  category: 'ma' | 'overlay' | 'oscillator';
  color: string;
  minCandles: number;
  description: string;
}

export interface LinePoint {
  time: number;
  value: number;
}

export interface BollingerPoint {
  time: number;
  upper: number;
  middle: number;
  lower: number;
}

export interface MACDPoint {
  time: number;
  macd: number;
  signal: number;
  histogram: number;
}

export interface SupertrendPoint {
  time: number;
  value: number;
  direction: 1 | -1;
}

export interface StochPoint {
  time: number;
  k: number;
  d: number;
}

export interface CalculatedIndicators {
  ema9: LinePoint[];
  ema20: LinePoint[];
  ema50: LinePoint[];
  ema100: LinePoint[];
  ema200: LinePoint[];
  sma20: LinePoint[];
  sma50: LinePoint[];
  sma200: LinePoint[];
  vwap: LinePoint[];
  bb: BollingerPoint[];
  supertrend: SupertrendPoint[];
  psar: LinePoint[];
  donchian: BollingerPoint[];
  rsi14: LinePoint[];
  macd: MACDPoint[];
  atr14: LinePoint[];
  stoch: StochPoint[];
  adx14: LinePoint[];
  cci20: LinePoint[];
  obv: LinePoint[];
  warnings: Partial<Record<IndicatorId, string>>;
}
