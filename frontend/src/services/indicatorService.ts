import type {
  BollingerPoint,
  CalculatedIndicators,
  IndicatorConfig,
  IndicatorId,
  LinePoint,
  MACDPoint,
  StochPoint,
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
  { id: 'bb', label: 'Bollinger Bands (20,2)', category: 'overlay', color: '#6366f1', minCandles: 20, description: 'Bollinger Bands (20, 2σ)' },
  { id: 'supertrend', label: 'Supertrend (10,3)', category: 'overlay', color: '#10b981', minCandles: 12, description: 'Supertrend ATR(10), Multiplier 3' },
  { id: 'psar', label: 'Parabolic SAR', category: 'overlay', color: '#f472b6', minCandles: 5, description: 'Parabolic Stop and Reverse (0.02, 0.2)' },
  { id: 'donchian', label: 'Donchian Channels (20)', category: 'overlay', color: '#14b8a6', minCandles: 20, description: '20-period High/Low Breakout Channels' },
  { id: 'rsi14', label: 'RSI (14)', category: 'oscillator', color: '#8b5cf6', minCandles: 15, description: 'Relative Strength Index (14)' },
  { id: 'macd', label: 'MACD (12,26,9)', category: 'oscillator', color: '#3b82f6', minCandles: 27, description: 'Moving Average Convergence Divergence' },
  { id: 'stoch', label: 'Stochastic (14,3,3)', category: 'oscillator', color: '#0ea5e9', minCandles: 17, description: 'Stochastic Oscillator (%K, %D)' },
  { id: 'adx14', label: 'ADX (14)', category: 'oscillator', color: '#f59e0b', minCandles: 28, description: 'Average Directional Index (Trend Strength)' },
  { id: 'cci20', label: 'CCI (20)', category: 'oscillator', color: '#ec4899', minCandles: 20, description: 'Commodity Channel Index (20)' },
  { id: 'atr14', label: 'ATR (14)', category: 'oscillator', color: '#f43f5e', minCandles: 15, description: 'Average True Range (Volatility)' },
  { id: 'obv', label: 'OBV', category: 'oscillator', color: '#10b981', minCandles: 2, description: 'On-Balance Volume' }
];

function computeEMA(candles: OHLCVCandle[], period: number): LinePoint[] {
  if (candles.length < period) return [];
  const k = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period; i++) sum += candles[i].close;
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
    if (i >= period) sum -= candles[i - period].close;
    if (i >= period - 1) result.push({ time: candles[i].time, value: Number((sum / period).toFixed(4)) });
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
    if (dayStr !== currentDay) {
      currentDay = dayStr;
      cumPV = 0;
      cumVol = 0;
    }
    const typical = (c.high + c.low + c.close) / 3;
    const vol = c.volume > 0 ? c.volume : 1;
    cumPV += typical * vol;
    cumVol += vol;
    result.push({ time: c.time, value: Number((cumPV / cumVol).toFixed(4)) });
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
    for (let j = i - period + 1; j <= i; j++) sqDiff += (candles[j].close - mean) ** 2;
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

function computeDonchian(candles: OHLCVCandle[], period = 20): BollingerPoint[] {
  if (candles.length < period) return [];
  const result: BollingerPoint[] = [];
  for (let i = period - 1; i < candles.length; i++) {
    let upper = -Infinity;
    let lower = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      if (candles[j].high > upper) upper = candles[j].high;
      if (candles[j].low < lower) lower = candles[j].low;
    }
    result.push({
      time: candles[i].time,
      upper: Number(upper.toFixed(4)),
      middle: Number(((upper + lower) / 2).toFixed(4)),
      lower: Number(lower.toFixed(4))
    });
  }
  return result;
}

function computeParabolicSAR(candles: OHLCVCandle[], step = 0.02, maxStep = 0.2): LinePoint[] {
  if (candles.length < 5) return [];
  const result: LinePoint[] = [];
  let isUp = candles[1].close >= candles[0].close;
  let sar = isUp ? candles[0].low : candles[0].high;
  let ep = isUp ? candles[1].high : candles[1].low;
  let af = step;

  for (let i = 2; i < candles.length; i++) {
    const c = candles[i];
    sar = sar + af * (ep - sar);
    if (isUp) {
      sar = Math.min(sar, candles[i - 1].low, candles[i - 2].low);
      if (c.low < sar) {
        isUp = false;
        sar = ep;
        ep = c.low;
        af = step;
      } else if (c.high > ep) {
        ep = c.high;
        af = Math.min(maxStep, af + step);
      }
    } else {
      sar = Math.max(sar, candles[i - 1].high, candles[i - 2].high);
      if (c.high > sar) {
        isUp = true;
        sar = ep;
        ep = c.high;
        af = step;
      } else if (c.low < ep) {
        ep = c.low;
        af = Math.min(maxStep, af + step);
      }
    }
    result.push({ time: c.time, value: Number(sar.toFixed(4)) });
  }
  return result;
}

function computeATR(candles: OHLCVCandle[], period = 14): LinePoint[] {
  if (candles.length <= period) return [];
  const trs: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const prevClose = candles[i - 1].close;
    trs.push(Math.max(candles[i].high - candles[i].low, Math.abs(candles[i].high - prevClose), Math.abs(candles[i].low - prevClose)));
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
    const finalUpper = prevFinalUpper === 0 ? basicUpper : basicUpper < prevFinalUpper || prevClose > prevFinalUpper ? basicUpper : prevFinalUpper;
    const finalLower = prevFinalLower === 0 ? basicLower : basicLower > prevFinalLower || prevClose < prevFinalLower ? basicLower : prevFinalLower;
    let dir: 1 | -1 = prevDir;
    if (prevDir === 1 && c.close < finalLower) dir = -1;
    else if (prevDir === -1 && c.close > finalUpper) dir = 1;
    result.push({ time: c.time, value: Number((dir === 1 ? finalLower : finalUpper).toFixed(4)), direction: dir });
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
  const result: LinePoint[] = [{ time: candles[period].time, value: Number((avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss)).toFixed(2)) }];
  for (let i = period + 1; i < candles.length; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    avgGain = (avgGain * (period - 1) + (diff > 0 ? diff : 0)) / period;
    avgLoss = (avgLoss * (period - 1) + (diff < 0 ? -diff : 0)) / period;
    result.push({ time: candles[i].time, value: Number((avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss)).toFixed(2)) });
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
    if (v12 !== undefined) macdSeries.push({ time: p26.time, value: v12 - p26.value });
  }
  if (macdSeries.length < 9) return [];
  const k = 2 / 10;
  let signal = macdSeries.slice(0, 9).reduce((s, p) => s + p.value, 0) / 9;
  const result: MACDPoint[] = [{
    time: macdSeries[8].time,
    macd: Number(macdSeries[8].value.toFixed(4)),
    signal: Number(signal.toFixed(4)),
    histogram: Number((macdSeries[8].value - signal).toFixed(4))
  }];
  for (let i = 9; i < macdSeries.length; i++) {
    signal = (macdSeries[i].value - signal) * k + signal;
    const m = macdSeries[i].value;
    result.push({ time: macdSeries[i].time, macd: Number(m.toFixed(4)), signal: Number(signal.toFixed(4)), histogram: Number((m - signal).toFixed(4)) });
  }
  return result;
}

function computeStochastic(candles: OHLCVCandle[], kPeriod = 14, dPeriod = 3): StochPoint[] {
  if (candles.length < kPeriod + dPeriod) return [];
  const rawK: { time: number; k: number }[] = [];
  for (let i = kPeriod - 1; i < candles.length; i++) {
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = i - kPeriod + 1; j <= i; j++) {
      if (candles[j].high > hh) hh = candles[j].high;
      if (candles[j].low < ll) ll = candles[j].low;
    }
    const k = hh === ll ? 50 : ((candles[i].close - ll) / (hh - ll)) * 100;
    rawK.push({ time: candles[i].time, k });
  }
  const result: StochPoint[] = [];
  for (let i = dPeriod - 1; i < rawK.length; i++) {
    let sum = 0;
    for (let j = i - dPeriod + 1; j <= i; j++) sum += rawK[j].k;
    result.push({
      time: rawK[i].time,
      k: Number(rawK[i].k.toFixed(2)),
      d: Number((sum / dPeriod).toFixed(2))
    });
  }
  return result;
}

function computeADX(candles: OHLCVCandle[], period = 14): LinePoint[] {
  if (candles.length < period * 2) return [];
  const tr: number[] = [];
  const plusDM: number[] = [];
  const minusDM: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const up = candles[i].high - candles[i - 1].high;
    const down = candles[i - 1].low - candles[i].low;
    plusDM.push(up > down && up > 0 ? up : 0);
    minusDM.push(down > up && down > 0 ? down : 0);
    tr.push(Math.max(candles[i].high - candles[i].low, Math.abs(candles[i].high - candles[i - 1].close), Math.abs(candles[i].low - candles[i - 1].close)));
  }

  let smTR = tr.slice(0, period).reduce((a, b) => a + b, 0);
  let smPlus = plusDM.slice(0, period).reduce((a, b) => a + b, 0);
  let smMinus = minusDM.slice(0, period).reduce((a, b) => a + b, 0);
  const dx: { time: number; val: number }[] = [];

  for (let i = period; i < tr.length; i++) {
    smTR = smTR - smTR / period + tr[i];
    smPlus = smPlus - smPlus / period + plusDM[i];
    smMinus = smMinus - smMinus / period + minusDM[i];
    const pDI = smTR > 0 ? (smPlus / smTR) * 100 : 0;
    const mDI = smTR > 0 ? (smMinus / smTR) * 100 : 0;
    const sumDI = pDI + mDI;
    dx.push({ time: candles[i + 1].time, val: sumDI > 0 ? (Math.abs(pDI - mDI) / sumDI) * 100 : 0 });
  }

  if (dx.length < period) return [];
  let adx = dx.slice(0, period).reduce((a, b) => a + b.val, 0) / period;
  const result: LinePoint[] = [{ time: dx[period - 1].time, value: Number(adx.toFixed(2)) }];
  for (let i = period; i < dx.length; i++) {
    adx = (adx * (period - 1) + dx[i].val) / period;
    result.push({ time: dx[i].time, value: Number(adx.toFixed(2)) });
  }
  return result;
}

function computeCCI(candles: OHLCVCandle[], period = 20): LinePoint[] {
  if (candles.length < period) return [];
  const tps = candles.map(c => (c.high + c.low + c.close) / 3);
  const result: LinePoint[] = [];
  for (let i = period - 1; i < tps.length; i++) {
    const slice = tps.slice(i - period + 1, i + 1);
    const sma = slice.reduce((a, b) => a + b, 0) / period;
    const md = slice.reduce((a, b) => a + Math.abs(b - sma), 0) / period;
    const cci = md === 0 ? 0 : (tps[i] - sma) / (0.015 * md);
    result.push({ time: candles[i].time, value: Number(cci.toFixed(2)) });
  }
  return result;
}

function computeOBV(candles: OHLCVCandle[]): LinePoint[] {
  if (candles.length < 2) return [];
  let obv = 0;
  const result: LinePoint[] = [{ time: candles[0].time, value: 0 }];
  for (let i = 1; i < candles.length; i++) {
    if (candles[i].close > candles[i - 1].close) obv += candles[i].volume;
    else if (candles[i].close < candles[i - 1].close) obv -= candles[i].volume;
    result.push({ time: candles[i].time, value: obv });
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
    psar: computeParabolicSAR(candles),
    donchian: computeDonchian(candles, 20),
    rsi14: computeRSI(candles, 14),
    macd: computeMACD(candles),
    atr14: computeATR(candles, 14),
    stoch: computeStochastic(candles, 14, 3),
    adx14: computeADX(candles, 14),
    cci20: computeCCI(candles, 20),
    obv: computeOBV(candles),
    warnings
  };
}
