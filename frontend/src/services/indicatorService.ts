import type {
  BollingerPoint,
  CalculatedIndicators,
  IndicatorConfig,
  IndicatorId,
  LinePoint,
  MACDPoint,
  SupertrendPoint
} from '../types/indicator.types';
import type { OHLCVCandle } from '../types/market.types';

export const INDICATOR_CONFIGS: IndicatorConfig[] = [
  { id: 'ema9', label: 'EMA 9', category: 'ma', color: '#38bdf8', minCandles: 9, description: '9-period Exponential Moving Average' },
  { id: 'ema20', label: 'EMA 20', category: 'ma', color: '#f59e0b', minCandles: 20, description: '20-period Exponential Moving Average' },
  { id: 'ema50', label: 'EMA 50', category: 'ma', color: '#a855f7', minCandles: 50, description: '50-period Exponential Moving Average' },
  { id: 'ema100', label: 'EMA 100', category: 'ma', color: '#ec4899', minCandles: 100, description: '100-period Exponential Moving Average' },
  { id: 'ema200', label: 'EMA 200', category: 'ma', color: '#ef4444', minCandles: 200, description: '200-period Exponential Moving Average' },
  { id: 'sma20', label: 'SMA 20', category: 'ma', color: '#22c55e', minCandles: 20, description: '20-period Simple Moving Average' },
  { id: 'sma50', label: 'SMA 50', category: 'ma', color: '#06b6d4', minCandles: 50, description: '50-period Simple Moving Average' },
  { id: 'sma200', label: 'SMA 200', category: 'ma', color: '#f97316', minCandles: 200, description: '200-period Simple Moving Average' },
  { id: 'vwap', label: 'VWAP', category: 'overlay', color: '#eab308', minCandles: 2, description: 'Volume Weighted Average Price' },
  { id: 'bb', label: 'Bollinger (20,2)', category: 'overlay', color: '#6366f1', minCandles: 20, description: 'Bollinger Bands (20, 2σ)' },
  { id: 'supertrend', label: 'Supertrend (10,3)', category: 'overlay', color: '#10b981', minCandles: 12, description: 'Supertrend ATR(10), Multiplier 3' },
  { id: 'rsi14', label: 'RSI (14)', category: 'oscillator', color: '#8b5cf6', minCandles: 15, description: 'Relative Strength Index (14)' },
  { id: 'macd', label: 'MACD (12,26,9)', category: 'oscillator', color: '#3b82f6', minCandles: 27, description: 'Moving Average Convergence Divergence' },
  { id: 'atr14', label: 'ATR (14)', category: 'oscillator', color: '#f43f5e', minCandles: 15, description: 'Average True Range (14)' }
];

function computeEMA(candles: OHLCVCandle[], period: number): LinePoint[] {
  if (candles.length < period) return [];
  const k = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += candles[i].close;
  }
  let ema = sum / period;
  const result: LinePoint[] = [{ time: candles[period - 1].time, value: Number(ema.toFixed(4)) }];

  for (let i = period; i < candles.length; i++) {
    ema = (candles[i].close - ema) * k + ema;
    result.push({ time: candles[i].time, value: Number(ema.toFixed(4)) });
  }
  return result;
}

function computeSMA(candles: OHLCVCandle[], period: number): LinePoint[] {
  if (candles.length < period) return [];
  const result: LinePoint[] = [];
  let sum = 0;
  for (let i = 0; i < candles.length; i++) {
    sum += candles[i].close;
    if (i >= period) {
      sum -= candles[i - period].close;
    }
    if (i >= period - 1) {
      result.push({
        time: candles[i].time,
        value: Number((sum / period).toFixed(4))
      });
    }
  }
  return result;
}

function computeVWAP(candles: OHLCVCandle[]): LinePoint[] {
  if (candles.length < 2) return [];
  const result: LinePoint[] = [];
  let cumPV = 0;
  let cumVol = 0;
  let currentDay = '';

  for (const c of candles) {
    const dayStr = new Date(c.time * 1000).toISOString().slice(0, 10);
    // Reset session VWAP each trading day for intraday data
    if (dayStr !== currentDay) {
      currentDay = dayStr;
      cumPV = 0;
      cumVol = 0;
    }
    const typical = (c.high + c.low + c.close) / 3;
    const vol = c.volume > 0 ? c.volume : 1;
    cumPV += typical * vol;
    cumVol += vol;
    result.push({
      time: c.time,
      value: Number((cumPV / cumVol).toFixed(4))
    });
  }
  return result;
}

function computeBollinger(candles: OHLCVCandle[], period = 20, stdMult = 2): BollingerPoint[] {
  if (candles.length < period) return [];
  const result: BollingerPoint[] = [];
  for (let i = period - 1; i < candles.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += candles[j].close;
    const mean = sum / period;
    let sqDiff = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const diff = candles[j].close - mean;
      sqDiff += diff * diff;
    }
    const std = Math.sqrt(sqDiff / period);
    result.push({
      time: candles[i].time,
      upper: Number((mean + stdMult * std).toFixed(4)),
      middle: Number(mean.toFixed(4)),
      lower: Number((mean - stdMult * std).toFixed(4))
    });
  }
  return result;
}

function computeATR(candles: OHLCVCandle[], period = 14): LinePoint[] {
  if (candles.length <= period) return [];
  const trs: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const prevClose = candles[i - 1].close;
    const tr = Math.max(
      candles[i].high - candles[i].low,
      Math.abs(candles[i].high - prevClose),
      Math.abs(candles[i].low - prevClose)
    );
    trs.push(tr);
  }

  let atr = trs.slice(0, period).reduce((a, b) => a + b, 0) / period;
  const result: LinePoint[] = [{ time: candles[period].time, value: Number(atr.toFixed(4)) }];

  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
    result.push({ time: candles[i + 1].time, value: Number(atr.toFixed(4)) });
  }
  return result;
}

function computeSupertrend(candles: OHLCVCandle[], period = 10, multiplier = 3): SupertrendPoint[] {
  if (candles.length < period + 2) return [];
  const atrPoints = computeATR(candles, period);
  const atrByTime = new Map<number, number>(atrPoints.map(p => [p.time, p.value]));

  const result: SupertrendPoint[] = [];
  let prevFinalUpper = 0;
  let prevFinalLower = 0;
  let prevDir: 1 | -1 = 1;

  for (let i = period; i < candles.length; i++) {
    const c = candles[i];
    const atr = atrByTime.get(c.time);
    if (atr === undefined) continue;

    const hl2 = (c.high + c.low) / 2;
    const basicUpper = hl2 + multiplier * atr;
    const basicLower = hl2 - multiplier * atr;
    const prevClose = candles[i - 1].close;

    const finalUpper =
      prevFinalUpper === 0
        ? basicUpper
        : basicUpper < prevFinalUpper || prevClose > prevFinalUpper
          ? basicUpper
          : prevFinalUpper;

    const finalLower =
      prevFinalLower === 0
        ? basicLower
        : basicLower > prevFinalLower || prevClose < prevFinalLower
          ? basicLower
          : prevFinalLower;

    let dir: 1 | -1 = prevDir;
    if (prevDir === 1 && c.close < finalLower) {
      dir = -1;
    } else if (prevDir === -1 && c.close > finalUpper) {
      dir = 1;
    }

    const value = dir === 1 ? finalLower : finalUpper;
    result.push({
      time: c.time,
      value: Number(value.toFixed(4)),
      direction: dir
    });

    prevFinalUpper = finalUpper;
    prevFinalLower = finalLower;
    prevDir = dir;
  }

  return result;
}

function computeRSI(candles: OHLCVCandle[], period = 14): LinePoint[] {
  if (candles.length <= period) return [];
  let avgGain = 0;
  let avgLoss = 0;

  for (let i = 1; i <= period; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    if (diff > 0) avgGain += diff;
    else avgLoss += -diff;
  }
  avgGain /= period;
  avgLoss /= period;

  const result: LinePoint[] = [];
  const firstRS = avgLoss === 0 ? 100 : avgGain / avgLoss;
  result.push({
    time: candles[period].time,
    value: Number((100 - 100 / (1 + firstRS)).toFixed(2))
  });

  for (let i = period + 1; i < candles.length; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    result.push({
      time: candles[i].time,
      value: Number((avgLoss === 0 ? 100 : 100 - 100 / (1 + rs)).toFixed(2))
    });
  }
  return result;
}

function computeMACD(candles: OHLCVCandle[]): MACDPoint[] {
  if (candles.length < 27) return [];
  const ema12 = computeEMA(candles, 12);
  const ema26 = computeEMA(candles, 26);

  const ema12Map = new Map<number, number>(ema12.map(p => [p.time, p.value]));
  const macdSeries: LinePoint[] = [];

  for (const p26 of ema26) {
    const v12 = ema12Map.get(p26.time);
    if (v12 !== undefined) {
      macdSeries.push({ time: p26.time, value: v12 - p26.value });
    }
  }

  if (macdSeries.length < 9) return [];

  const k = 2 / (9 + 1);
  let signal = macdSeries.slice(0, 9).reduce((s, p) => s + p.value, 0) / 9;
  const result: MACDPoint[] = [
    {
      time: macdSeries[8].time,
      macd: Number(macdSeries[8].value.toFixed(4)),
      signal: Number(signal.toFixed(4)),
      histogram: Number((macdSeries[8].value - signal).toFixed(4))
    }
  ];

  for (let i = 9; i < macdSeries.length; i++) {
    signal = (macdSeries[i].value - signal) * k + signal;
    const m = macdSeries[i].value;
    result.push({
      time: macdSeries[i].time,
      macd: Number(m.toFixed(4)),
      signal: Number(signal.toFixed(4)),
      histogram: Number((m - signal).toFixed(4))
    });
  }

  return result;
}

export function calculateAllIndicators(candles: OHLCVCandle[]): CalculatedIndicators {
  const warnings: Partial<Record<IndicatorId, string>> = {};
  const count = candles.length;

  for (const cfg of INDICATOR_CONFIGS) {
    if (count < cfg.minCandles) {
      warnings[cfg.id] = `${cfg.label} needs at least ${cfg.minCandles} candles (only ${count} available).`;
    }
  }

  return {
    ema9: computeEMA(candles, 9),
    ema20: computeEMA(candles, 20),
    ema50: computeEMA(candles, 50),
    ema100: computeEMA(candles, 100),
    ema200: computeEMA(candles, 200),
    sma20: computeSMA(candles, 20),
    sma50: computeSMA(candles, 50),
    sma200: computeSMA(candles, 200),
    vwap: computeVWAP(candles),
    bb: computeBollinger(candles, 20, 2),
    supertrend: computeSupertrend(candles, 10, 3),
    rsi14: computeRSI(candles, 14),
    macd: computeMACD(candles),
    atr14: computeATR(candles, 14),
    warnings
  };
}
