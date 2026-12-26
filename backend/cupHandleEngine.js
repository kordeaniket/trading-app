/**
 * Quantitative Cup & Handle Detection, Scoring, Retest & Failure Engine
 * Pure mathematical functions with zero look-ahead bias.
 */

export const DEFAULT_CUP_HANDLE_CONFIG = {
    // Data & duration
    minDailyCandles: 220,
    minWeeklyCandles: 80,        // ~1.5+ years of weekly candles (up to 10y)
    minMonthlyCandles: 36,       // 3+ years of monthly candles (up to 30+ yrs)
    cupMinLenDaily: 35,
    cupMaxLenDaily: 130,
    cupMinLenWeekly: 24,         // ~6 months to 8+ years on Weekly
    cupMaxLenWeekly: 420,
    cupMinLenMonthly: 14,        // ~1.2 years to 20+ years on Monthly
    cupMaxLenMonthly: 240,
    handleMinLen: 5,
    handleMaxLen: 25,
    handleMinLenMonthly: 2,
    handleMaxLenMonthly: 18,
    handleMinLenWeekly: 4,
    handleMaxLenWeekly: 35,
    preferLargeHandleVolume: true,

    // Prior uptrend
    minPriorAdvancePct: 20,

    // Cup geometry
    preferredCupDepthMin: 12,
    preferredCupDepthMax: 33,
    relaxedCupDepthMin: 10,
    relaxedCupDepthMax: 40,
    preferredRimDiffMax: 3,
    acceptableRimDiffMax: 5,
    hardRejectRimDiffMax: 8,
    minDurationBalance: 0.5,

    // Shape / V-shape rejection
    minR2Preferred: 0.45,
    minBottomZoneCandles: 4,
    maxSingleCandleMoveRatio: 0.42, // Reject if 1 candle accounts for >42% of cup drop/recovery

    // Handle geometry & volume
    preferredHandleRetraceMin: 5,
    preferredHandleRetraceMax: 12,
    maxHandleRetracePct: 16,
    minHandlePosition: 0.5,
    strongHandlePosition: 0.65,
    maxVolumeContractionRatio: 0.80,

    // Breakout
    breakoutBufferPct: 0.2,
    preferredBreakoutVolRatio: 1.5,
    minBodyPct: 50,
    minClosePosition: 0.70,
    maxBreakoutExtensionATR: 2.5,

    // Retest & False Breakout
    retestToleranceMinPct: 0.5,
    retestToleranceMaxPct: 1.5,
    falseBreakoutWindow: 10,

    // Risk & Liquidity
    minLiquidityAvgVol50: 100000,
    minRewardRiskRatio: 2.0,
    atrStopMultiplier: 0.25,
    defaultCapital: 100000,
    defaultRiskPct: 1.0,
    maxCapitalAllocationPct: 25
};

// ==================== INDICATOR HELPERS ====================

export function calcSMAArray(values, period) {
    const out = new Array(values.length).fill(null);
    if (values.length < period || period <= 0) return out;
    let sum = 0;
    for (let i = 0; i < values.length; i++) {
        sum += values[i];
        if (i >= period) sum -= values[i - period];
        if (i >= period - 1) out[i] = sum / period;
    }
    return out;
}

export function calcEMAArray(values, period) {
    const out = new Array(values.length).fill(null);
    if (values.length < period || period <= 0) return out;
    let sum = 0;
    for (let i = 0; i < period; i++) sum += values[i];
    let ema = sum / period;
    out[period - 1] = ema;
    const k = 2 / (period + 1);
    for (let i = period; i < values.length; i++) {
        ema = (values[i] - ema) * k + ema;
        out[i] = ema;
    }
    return out;
}

export function calcRSIArray(closes, period = 14) {
    const out = new Array(closes.length).fill(null);
    if (closes.length <= period) return out;
    let avgGain = 0;
    let avgLoss = 0;
    for (let i = 1; i <= period; i++) {
        const d = closes[i] - closes[i - 1];
        if (d > 0) avgGain += d;
        else avgLoss += -d;
    }
    avgGain /= period;
    avgLoss /= period;
    out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

    for (let i = period + 1; i < closes.length; i++) {
        const d = closes[i] - closes[i - 1];
        const g = d > 0 ? d : 0;
        const l = d < 0 ? -d : 0;
        avgGain = (avgGain * (period - 1) + g) / period;
        avgLoss = (avgLoss * (period - 1) + l) / period;
        out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    }
    return out;
}

export function calcMACDArray(closes) {
    const ema12 = calcEMAArray(closes, 12);
    const ema26 = calcEMAArray(closes, 26);
    const macdLine = new Array(closes.length).fill(null);
    const signalLine = new Array(closes.length).fill(null);
    const histogram = new Array(closes.length).fill(null);

    const validMacd = [];
    const validIndices = [];
    for (let i = 0; i < closes.length; i++) {
        if (ema12[i] !== null && ema26[i] !== null) {
            const m = ema12[i] - ema26[i];
            macdLine[i] = m;
            validMacd.push(m);
            validIndices.push(i);
        }
    }

    const sig = calcEMAArray(validMacd, 9);
    for (let j = 0; j < validIndices.length; j++) {
        const idx = validIndices[j];
        if (sig[j] !== null) {
            signalLine[idx] = sig[j];
            histogram[idx] = macdLine[idx] - sig[j];
        }
    }
    return { macdLine, signalLine, histogram };
}

export function calcATRArray(candles, period = 14) {
    const out = new Array(candles.length).fill(null);
    if (candles.length <= period) return out;
    const tr = new Array(candles.length).fill(0);
    for (let i = 1; i < candles.length; i++) {
        const prevClose = candles[i - 1].close;
        tr[i] = Math.max(
            candles[i].high - candles[i].low,
            Math.abs(candles[i].high - prevClose),
            Math.abs(candles[i].low - prevClose)
        );
    }
    let atr = 0;
    for (let i = 1; i <= period; i++) atr += tr[i];
    atr /= period;
    out[period] = atr;
    for (let i = period + 1; i < candles.length; i++) {
        atr = (atr * (period - 1) + tr[i]) / period;
        out[i] = atr;
    }
    return out;
}

// ==================== QUADRATIC REGRESSION (U-SHAPE) ====================

export function fitQuadraticRegression(normalizedPrices) {
    const n = normalizedPrices.length;
    if (n < 5) return { a: 0, b: 0, c: 0, r2: 0 };

    // Map index i to x in [-1, 1] for numerical stability
    let s0 = n, s1 = 0, s2 = 0, s3 = 0, s4 = 0;
    let sy = 0, sxy = 0, sx2y = 0;

    for (let i = 0; i < n; i++) {
        const x = n === 1 ? 0 : (2 * i) / (n - 1) - 1;
        const y = normalizedPrices[i];
        const x2 = x * x;
        s1 += x;
        s2 += x2;
        s3 += x2 * x;
        s4 += x2 * x2;
        sy += y;
        sxy += x * y;
        sx2y += x2 * y;
    }

    // Solve 3x3 linear system via Gaussian elimination
    const M = [
        [s4, s3, s2, sx2y],
        [s3, s2, s1, sxy],
        [s2, s1, s0, sy]
    ];

    for (let col = 0; col < 3; col++) {
        let maxRow = col;
        for (let r = col + 1; r < 3; r++) {
            if (Math.abs(M[r][col]) > Math.abs(M[maxRow][col])) maxRow = r;
        }
        [M[col], M[maxRow]] = [M[maxRow], M[col]];
        if (Math.abs(M[col][col]) < 1e-12) return { a: 0, b: 0, c: 0, r2: 0 };
        for (let r = col + 1; r < 3; r++) {
            const factor = M[r][col] / M[col][col];
            for (let k = col; k < 4; k++) M[r][k] -= factor * M[col][k];
        }
    }

    const c = M[2][3] / M[2][2];
    const b = (M[1][3] - M[1][2] * c) / M[1][1];
    const a = (M[0][3] - M[0][2] * c - M[0][1] * b) / M[0][0];

    const meanY = sy / n;
    let ssTot = 0;
    let ssRes = 0;
    for (let i = 0; i < n; i++) {
        const x = (2 * i) / (n - 1) - 1;
        const pred = a * x * x + b * x + c;
        const y = normalizedPrices[i];
        ssTot += (y - meanY) ** 2;
        ssRes += (y - pred) ** 2;
    }

    const r2 = ssTot > 1e-12 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : 0;
    return {
        a: Number(a.toFixed(4)),
        b: Number(b.toFixed(4)),
        c: Number(c.toFixed(4)),
        r2: Number(r2.toFixed(4))
    };
}

// ==================== 8-YEAR HIGH VOLUME & WEEKLY AGGREGATION HELPERS ====================

export function calcOBVArray(candles) {
    const out = new Array(candles.length).fill(0);
    if (!candles || candles.length === 0) return out;
    out[0] = Number(candles[0].volume) || 0;
    for (let i = 1; i < candles.length; i++) {
        const vol = Number(candles[i].volume) || 0;
        if (candles[i].close > candles[i - 1].close) out[i] = out[i - 1] + vol;
        else if (candles[i].close < candles[i - 1].close) out[i] = out[i - 1] - vol;
        else out[i] = out[i - 1];
    }
    return out;
}

export function calcCMFArray(candles, period = 20) {
    const out = new Array(candles.length).fill(null);
    if (!candles || candles.length < period) return out;
    const mfv = new Array(candles.length).fill(0);
    const vols = new Array(candles.length).fill(0);

    for (let i = 0; i < candles.length; i++) {
        const c = candles[i];
        const range = c.high - c.low;
        const mfm = range > 1e-9 ? ((c.close - c.low) - (c.high - c.close)) / range : 0;
        const vol = Number(c.volume) || 0;
        mfv[i] = mfm * vol;
        vols[i] = vol;
    }

    let sumMfv = 0;
    let sumVol = 0;
    for (let i = 0; i < candles.length; i++) {
        sumMfv += mfv[i];
        sumVol += vols[i];
        if (i >= period) {
            sumMfv -= mfv[i - period];
            sumVol -= vols[i - period];
        }
        if (i >= period - 1) {
            out[i] = sumVol > 0 ? Number((sumMfv / sumVol).toFixed(4)) : 0;
        }
    }
    return out;
}

export function calcRVOL(volumes, idx, lookback = 20) {
    if (!volumes || idx <= 0) return 1;
    const start = Math.max(0, idx - lookback);
    const slice = volumes.slice(start, idx);
    if (slice.length === 0) return 1;
    const avg = slice.reduce((a, b) => a + b, 0) / slice.length;
    return avg > 0 ? Number((volumes[idx] / avg).toFixed(2)) : 1;
}

export function aggregateDailyToWeekly(dailyCandles) {
    if (!Array.isArray(dailyCandles) || dailyCandles.length === 0) return [];
    const weeks = [];
    let current = null;
    let currentWeekKey = null;

    for (let i = 0; i < dailyCandles.length; i++) {
        const c = dailyCandles[i];
        const d = new Date(c.time * 1000);
        // Monday-based UTC week key
        const day = d.getUTCDay();
        const diffToMon = (day === 0 ? -6 : 1 - day);
        const mon = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + diffToMon));
        const weekKey = mon.toISOString().slice(0, 10);

        if (weekKey !== currentWeekKey) {
            if (current) weeks.push(current);
            currentWeekKey = weekKey;
            current = {
                time: c.time,
                open: c.open,
                high: c.high,
                low: c.low,
                close: c.close,
                volume: Number(c.volume) || 0,
                startDailyIdx: i,
                endDailyIdx: i
            };
        } else {
            current.high = Math.max(current.high, c.high);
            current.low = Math.min(current.low, c.low);
            current.close = c.close;
            current.volume += Number(c.volume) || 0;
            current.endDailyIdx = i;
        }
    }
    if (current) weeks.push(current);
    return weeks;
}

export function analyzeHandleVolumeDetailed(dailyCandles, iStart, iEnd, obvArr, cmfArr) {
    if (iEnd < iStart || iStart < 0 || iEnd >= dailyCandles.length) {
        return {
            bullishCandles: 0,
            bearishCandles: 0,
            bullishVolumeSum: 0,
            bearishVolumeSum: 0,
            bullishBearishRatio: 1,
            bullishVolIncreasing: false,
            bearishVolDecreasing: false,
            obvIncreasing: false,
            obvChange: 0,
            cmf: 0,
            contractionOnPullbacks: false,
            expansionNearResistance: false,
            volumeTrend: 'NEUTRAL',
            deliveryVolumeNote: 'N/A (Requires NSE/Upstox/FYERS delivery feed)'
        };
    }

    const slice = dailyCandles.slice(iStart, iEnd + 1);
    const bullVols = [];
    const bearVols = [];
    let bullishVolumeSum = 0;
    let bearishVolumeSum = 0;
    let handleHigh = -Infinity;

    for (const bar of slice) {
        handleHigh = Math.max(handleHigh, bar.high);
        const v = Number(bar.volume) || 0;
        if (bar.close >= bar.open) {
            bullVols.push(v);
            bullishVolumeSum += v;
        } else {
            bearVols.push(v);
            bearishVolumeSum += v;
        }
    }

    const bullishBearishRatio = bearishVolumeSum > 0
        ? Number((bullishVolumeSum / bearishVolumeSum).toFixed(2))
        : (bullishVolumeSum > 0 ? 3.0 : 1.0);

    const splitTrend = (arr) => {
        if (arr.length < 2) return 0;
        const mid = Math.floor(arr.length / 2);
        const first = arr.slice(0, mid).reduce((a, b) => a + b, 0) / mid;
        const second = arr.slice(mid).reduce((a, b) => a + b, 0) / (arr.length - mid);
        return first > 0 ? (second - first) / first : 0;
    };

    const bullSlope = splitTrend(bullVols);
    const bearSlope = splitTrend(bearVols);
    const bullishVolIncreasing = bullVols.length >= 2 && bullSlope > 0.05;
    const bearishVolDecreasing = bearVols.length >= 2 && bearSlope < -0.05;

    const obvStart = iStart > 0 ? obvArr[iStart - 1] : obvArr[iStart];
    const obvEnd = obvArr[iEnd];
    const obvChange = obvEnd - obvStart;
    const obvIncreasing = obvChange > 0;
    const cmf = cmfArr[iEnd] ?? 0;

    // Check pullback volume contraction vs expansion near handle resistance
    const avgHandleVol = slice.reduce((a, b) => a + (Number(b.volume) || 0), 0) / slice.length;
    const pullbackBars = slice.filter(b => b.close < b.open && b.close < handleHigh * 0.985);
    const nearResBars = slice.slice(-3).filter(b => b.close >= handleHigh * 0.97 && b.close >= b.open);
    const pullbackAvgVol = pullbackBars.length > 0
        ? pullbackBars.reduce((a, b) => a + b.volume, 0) / pullbackBars.length
        : avgHandleVol;
    const nearResAvgVol = nearResBars.length > 0
        ? nearResBars.reduce((a, b) => a + b.volume, 0) / nearResBars.length
        : 0;

    const contractionOnPullbacks = pullbackBars.length > 0 && pullbackAvgVol < avgHandleVol * 0.95;
    const expansionNearResistance = nearResBars.length > 0 && nearResAvgVol >= avgHandleVol * 1.1;

    let volumeTrend = 'NEUTRAL';
    const bullSignals =
        (bullishBearishRatio >= 1.15 ? 1 : 0) +
        (bullishVolIncreasing ? 1 : 0) +
        (bearishVolDecreasing ? 1 : 0) +
        (obvIncreasing ? 1 : 0) +
        (cmf > 0 ? 1 : 0) +
        (expansionNearResistance ? 1 : 0);

    if (bullSignals >= 3 && bullishBearishRatio >= 1.0) {
        volumeTrend = 'BULLISH_ACCUMULATION';
    } else if (bullishBearishRatio < 0.85 && !obvIncreasing && cmf < -0.05) {
        volumeTrend = 'BEARISH_DISTRIBUTION';
    }

    return {
        bullishCandles: bullVols.length,
        bearishCandles: bearVols.length,
        bullishVolumeSum: Math.round(bullishVolumeSum),
        bearishVolumeSum: Math.round(bearishVolumeSum),
        bullishBearishRatio,
        bullishVolIncreasing,
        bearishVolDecreasing,
        obvIncreasing,
        obvChange: Math.round(obvChange),
        cmf,
        contractionOnPullbacks,
        expansionNearResistance,
        volumeTrend,
        deliveryVolumeNote: 'N/A (Requires NSE/Upstox/FYERS delivery feed)'
    };
}

// ==================== BENCHMARK & RELATIVE STRENGTH ====================

export function analyzeBenchmarkRegime(benchmarkCandles) {
    if (!benchmarkCandles || benchmarkCandles.length < 55) {
        return {
            regime: 'NEUTRAL',
            close: null,
            ema20: null,
            ema50: null,
            ema200: null,
            ema50Slope: 0
        };
    }

    const closes = benchmarkCandles.map(c => c.close);
    const ema20Arr = calcEMAArray(closes, 20);
    const ema50Arr = calcEMAArray(closes, 50);
    const ema200Arr = calcEMAArray(closes, 200);

    const last = closes.length - 1;
    const close = closes[last];
    const ema20 = ema20Arr[last];
    const ema50 = ema50Arr[last];
    const ema200 = ema200Arr[last];
    const ema50Prev20 = last >= 20 ? ema50Arr[last - 20] : null;
    const ema50Slope =
        ema50 !== null && ema50Prev20 ? ((ema50 - ema50Prev20) / ema50Prev20) * 100 : 0;

    let regime = 'NEUTRAL';
    if (ema50 !== null && close > ema50 && ema50Slope > 0 && (ema200 === null || ema50 > ema200)) {
        regime = 'BULLISH';
    } else if (ema50 !== null && close < ema50 && ema50Slope < 0) {
        regime = 'BEARISH';
    }

    return {
        regime,
        close: Number(close.toFixed(2)),
        ema20: ema20 !== null ? Number(ema20.toFixed(2)) : null,
        ema50: ema50 !== null ? Number(ema50.toFixed(2)) : null,
        ema200: ema200 !== null ? Number(ema200.toFixed(2)) : null,
        ema50Slope: Number(ema50Slope.toFixed(2))
    };
}

export function computeRelativeStrength(stockCandles, benchmarkCandles, lookbackSessions = 20) {
    if (!stockCandles?.length || !benchmarkCandles?.length) return null;

    const benchByDay = new Map();
    for (const b of benchmarkCandles) {
        const day = new Date(b.time * 1000).toISOString().slice(0, 10);
        benchByDay.set(day, b.close);
    }

    // Align stock candles to matching benchmark trading dates
    const aligned = [];
    for (const s of stockCandles) {
        const day = new Date(s.time * 1000).toISOString().slice(0, 10);
        const bClose = benchByDay.get(day);
        if (bClose !== undefined && bClose > 0) {
            aligned.push({ sClose: s.close, bClose });
        }
    }

    if (aligned.length <= lookbackSessions) return null;
    const curr = aligned[aligned.length - 1];
    const prev = aligned[aligned.length - 1 - lookbackSessions];
    if (!prev || prev.sClose <= 0 || prev.bClose <= 0) return null;

    const stockReturn = curr.sClose / prev.sClose - 1;
    const benchReturn = curr.bClose / prev.bClose - 1;
    return Number(((stockReturn - benchReturn) * 100).toFixed(2));
}

export function detect8YearCupAndHandle(rawDailyCandles, benchmarkDailyCandles = [], userOptions = {}) {
    const cfg = { ...DEFAULT_CUP_HANDLE_CONFIG, ...userOptions };
    const minDaily = cfg.minDaily8Y || 250;

    if (!Array.isArray(rawDailyCandles) || rawDailyCandles.length < minDaily) {
        return {
            status: 'No Pattern',
            stage: 'No Pattern',
            qualityScore: 0,
            classification: 'Reject',
            rejectionReasons: [`Insufficient daily history: ${rawDailyCandles?.length || 0} bars (need ${minDaily}+).`],
            detectionTimestamp: new Date().toISOString()
        };
    }

    const includeProvisional = Boolean(cfg.includeProvisional);
    const maxLookbackBars = 2050; // ~8 years of daily trading sessions
    const baseDaily = includeProvisional ? rawDailyCandles : rawDailyCandles.slice(0, -1);
    const provisionalCandle = includeProvisional ? null : rawDailyCandles[rawDailyCandles.length - 1];
    const dailyCandles = baseDaily.length > maxLookbackBars ? baseDaily.slice(-maxLookbackBars) : baseDaily;

    if (dailyCandles.length < minDaily - 1) {
        return {
            status: 'No Pattern',
            stage: 'No Pattern',
            qualityScore: 0,
            classification: 'Reject',
            rejectionReasons: ['Insufficient completed daily candles for 8-year scan.'],
            detectionTimestamp: new Date().toISOString()
        };
    }

    const dCloses = dailyCandles.map(c => c.close);
    const dHighs = dailyCandles.map(c => c.high);
    const dLows = dailyCandles.map(c => c.low);
    const dVolumes = dailyCandles.map(c => c.volume);
    const dLastIdx = dailyCandles.length - 1;
    const currentCandle = dailyCandles[dLastIdx];
    const currentClose = dCloses[dLastIdx];

    // 8-Year High & 8-Year Low calculation
    const locationMode = cfg.locationMode === 'high' ? 'high' : 'bottom';
    let eightYearHigh = -Infinity;
    let eightYearHighIdx = 0;
    let eightYearLow = Infinity;
    let eightYearLowIdx = 0;
    for (let i = 0; i < dailyCandles.length; i++) {
        if (dHighs[i] > eightYearHigh) {
            eightYearHigh = dHighs[i];
            eightYearHighIdx = i;
        }
        if (dLows[i] < eightYearLow) {
            eightYearLow = dLows[i];
            eightYearLowIdx = i;
        }
    }
    const eightYearHighDate = new Date(dailyCandles[eightYearHighIdx].time * 1000).toISOString().slice(0, 10);
    const eightYearLowDate = new Date(dailyCandles[eightYearLowIdx].time * 1000).toISOString().slice(0, 10);
    const eightYearSpan = Math.max(0.01, eightYearHigh - eightYearLow);

    // Daily Indicators
    const ema9Arr = calcEMAArray(dCloses, 9);
    const ema20Arr = calcEMAArray(dCloses, 20);
    const ema50Arr = calcEMAArray(dCloses, 50);
    const ema200Arr = calcEMAArray(dCloses, 200);
    const sma200Arr = calcSMAArray(dCloses, 200);
    const rsiArr = calcRSIArray(dCloses, 14);
    const macdObj = calcMACDArray(dCloses);
    const atrArr = calcATRArray(dailyCandles, 14);
    const vol50Arr = calcSMAArray(dVolumes, 50);
    const obvArr = calcOBVArray(dailyCandles);
    const cmfArr = calcCMFArray(dailyCandles, 20);

    const ema9 = ema9Arr[dLastIdx];
    const ema20 = ema20Arr[dLastIdx];
    const ema50 = ema50Arr[dLastIdx];
    const ema200 = ema200Arr[dLastIdx];
    const sma200 = sma200Arr[dLastIdx];
    const rsi14 = rsiArr[dLastIdx];
    const macd = macdObj.macdLine[dLastIdx];
    const macdSignal = macdObj.signalLine[dLastIdx];
    const atr14 = atrArr[dLastIdx] || (currentCandle.high - currentCandle.low);
    const avgVol50 = vol50Arr[dLastIdx] || dVolumes[dLastIdx];
    const rvol = calcRVOL(dVolumes, dLastIdx, 20);
    const cmf20 = cmfArr[dLastIdx] ?? 0;
    const obvCurrent = obvArr[dLastIdx];
    const obvPrev20 = obvArr[Math.max(0, dLastIdx - 20)];
    const obvTrendPositive = obvCurrent > obvPrev20;

    const marketRegimeInfo = analyzeBenchmarkRegime(benchmarkDailyCandles);
    const rs20 = computeRelativeStrength(dailyCandles, benchmarkDailyCandles, 20);
    const rs60 = computeRelativeStrength(dailyCandles, benchmarkDailyCandles, 60);

    // Aggregate Daily -> Weekly for long-term Cup detection
    const weekly = aggregateDailyToWeekly(dailyCandles);
    const wLastIdx = weekly.length - 1;
    const wHighs = weekly.map(w => w.high);
    const wLows = weekly.map(w => w.low);
    const wCloses = weekly.map(w => w.close);

    let bestCandidate = null;
    const minCupWeeks = 7;
    const maxCupWeeks = Math.min(416, weekly.length - 3);
    const cupWeekStep = weekly.length > 150 ? 2 : 1;

    // Search weekly cup right rim iR_w (up to 8 weeks back to allow 1-4w handle + potential breakout)
    for (let wAge = 0; wAge <= 8; wAge++) {
        const iR_w = wLastIdx - wAge;
        if (iR_w < minCupWeeks + 2) continue;
        const R = wHighs[iR_w];
        const iR_d = weekly[iR_w].endDailyIdx;

        const rightRimDist8Y = ((eightYearHigh - R) / eightYearHigh) * 100;
        const rangePositionPct = ((R - eightYearLow) / eightYearSpan) * 100;

        if (locationMode === 'high') {
            // High/Resistance mode: right rim near 8-year high
            if (rightRimDist8Y > 18) continue;
        } else {
            // Bottom-on-Support mode: exclude cups forming at 8-year resistance/highs
            if (rightRimDist8Y < 10 || rangePositionPct > 65) continue;
        }

        for (let cupWeeks = minCupWeeks; cupWeeks <= maxCupWeeks; cupWeeks += cupWeekStep) {
            const iL_w = iR_w - cupWeeks;
            if (iL_w < 1) continue;

            const leftWindow = wHighs.slice(Math.max(0, iL_w - 4), Math.min(weekly.length, iL_w + 5));
            if (wHighs[iL_w] < Math.max(...leftWindow) * 0.98) continue;

            const L = wHighs[iL_w];
            const rimDiffPct = (Math.abs(L - R) / L) * 100;
            if (rimDiffPct > 12) continue;

            let iB_w = iL_w + 2;
            let B = wLows[iB_w];
            for (let k = iL_w + 2; k <= iR_w - 2; k++) {
                if (wLows[k] < B) {
                    B = wLows[k];
                    iB_w = k;
                }
            }

            const cupDepthPct = ((L - B) / L) * 100;
            if (cupDepthPct < 10 || cupDepthPct > 45) continue;

            // In Bottom-on-Support mode, cup bottom B should rest on/near multi-year support (8Y low or prior major swing low)
            const priorWeeklyLows = iL_w > 4 ? wLows.slice(0, iL_w) : [];
            const priorSupport = priorWeeklyLows.length > 0 ? Math.min(...priorWeeklyLows) : eightYearLow;
            const supportAnchor = Math.max(eightYearLow, priorSupport);
            const supportDistPct = supportAnchor > 0 ? (Math.abs(B - supportAnchor) / supportAnchor) * 100 : 0;
            const bottomDist8YLowPct = eightYearLow > 0 ? ((B - eightYearLow) / eightYearLow) * 100 : 0;

            if (locationMode === 'bottom' && bottomDist8YLowPct > 28 && supportDistPct > 18) {
                continue;
            }

            const leftDurW = iB_w - iL_w;
            const rightDurW = iR_w - iB_w;
            if (leftDurW < 2 || rightDurW < 2) continue;
            const durationBalance = Math.min(leftDurW, rightDurW) / Math.max(leftDurW, rightDurW);
            const rightRimRecoveryPct = ((R - B) / Math.max(0.01, L - B)) * 100;
            if (rightRimRecoveryPct < 82) continue;

            // Inspect daily handle after iR_d
            const remainingDaily = dLastIdx - iR_d;
            let handleLen = 0;
            let postBreakAge = 0;
            let handleHigh = R;
            let handleLow = R;

            if (remainingDaily >= 5) {
                // Check if a breakout happened recently (up to 10 daily sessions ago)
                const maxHandleCand = Math.min(30, remainingDaily);
                let bestH = null;
                for (let hLen = 5; hLen <= maxHandleCand; hLen++) {
                    const hEnd = iR_d + hLen;
                    const hSlice = dailyCandles.slice(iR_d + 1, hEnd + 1);
                    const hHi = Math.max(...hSlice.map(c => c.high));
                    const hLo = Math.min(...hSlice.map(c => c.low));
                    const hPos = (hLo - B) / Math.max(0.01, R - B);
                    if (hPos < 0.45) continue;

                    const age = dLastIdx - hEnd;
                    if (age > 10) continue;

                    if (age === 0 || (dCloses[hEnd + 1] > Math.max(R, hHi))) {
                        bestH = { hLen, hHi, hLo, age, hEnd };
                        if (age > 0) break;
                    }
                }
                if (bestH) {
                    handleLen = bestH.hLen;
                    handleHigh = bestH.hHi;
                    handleLow = bestH.hLo;
                    postBreakAge = bestH.age;
                } else if (remainingDaily <= 30) {
                    handleLen = remainingDaily;
                    const hSlice = dailyCandles.slice(iR_d + 1, dLastIdx + 1);
                    handleHigh = Math.max(...hSlice.map(c => c.high));
                    handleLow = Math.min(...hSlice.map(c => c.low));
                } else {
                    continue;
                }
            }

            const locationPrelim = locationMode === 'high'
                ? (18 - Math.min(18, rightRimDist8Y)) * 1.5
                : (30 - Math.min(30, bottomDist8YLowPct)) * 0.9 + (65 - Math.min(65, rangePositionPct)) * 0.3;

            const prelimScore =
                locationPrelim +
                (12 - Math.min(12, rimDiffPct)) * 1.5 +
                durationBalance * 15 +
                (handleLen >= 5 && handleLen <= 20 ? 22 : handleLen > 0 ? 12 : 0) +
                (cupWeeks >= 7 && cupWeeks <= 65 ? 8 : 4);

            if (!bestCandidate || prelimScore > bestCandidate.prelimScore) {
                bestCandidate = {
                    prelimScore,
                    iL_w, iB_w, iR_w,
                    iL_d: weekly[iL_w].startDailyIdx,
                    iB_d: weekly[iB_w].startDailyIdx,
                    iR_d,
                    L, B, R,
                    cupWeeks,
                    cupType: cupWeeks > 65 ? 'MEGA_CUP' : 'STANDARD',
                    leftDurW,
                    rightDurW,
                    durationBalance,
                    cupDepthPct,
                    rimDiffPct,
                    rightRimRecoveryPct,
                    rightRimDist8Y,
                    rangePositionPct,
                    supportAnchor,
                    supportDistPct,
                    bottomDist8YLowPct,
                    handleLen,
                    postBreakAge,
                    handleHigh,
                    handleLow
                };
            }
        }
    }

    if (!bestCandidate) {
        return {
            status: 'No Pattern',
            stage: 'No Pattern',
            qualityScore: 0,
            classification: 'Reject',
            eightYearHigh: Number(eightYearHigh.toFixed(2)),
            eightYearHighDate,
            rejectionReasons: ['No valid 8-Year Cup & Handle structure found.'],
            indicators: {
                price: Number(currentClose.toFixed(2)),
                rsi14: rsi14 !== null ? Number(rsi14.toFixed(1)) : null,
                rvol,
                obv: Math.round(obvCurrent),
                obvTrend: obvTrendPositive ? 'POSITIVE' : 'NEGATIVE',
                cmf: cmf20,
                ema9: ema9 !== null ? Number(ema9.toFixed(2)) : null,
                ema20: ema20 !== null ? Number(ema20.toFixed(2)) : null,
                sma200: sma200 !== null ? Number(sma200.toFixed(2)) : null,
                macdStatus: macd !== null && macdSignal !== null ? (macd > macdSignal ? 'BULLISH' : 'BEARISH') : 'NEUTRAL',
                emaTrend: ema50 && ema200 ? (ema50 > ema200 ? 'BULLISH' : 'BEARISH') : 'NEUTRAL',
                rs20,
                rs60,
                marketRegime: marketRegimeInfo.regime
            },
            detectionTimestamp: new Date().toISOString()
        };
    }

    const c = bestCandidate;
    const rejectionReasons = [];

    // 1. Bottom-on-Support / Location Score (15 pts)
    let highProxScore = 0;
    if (locationMode === 'high') {
        if (c.rightRimDist8Y <= 5) highProxScore = 15;
        else if (c.rightRimDist8Y <= 10) highProxScore = 11;
        else if (c.rightRimDist8Y <= 15) highProxScore = 6;
        else {
            highProxScore = 2;
            rejectionReasons.push(`Right rim is ${c.rightRimDist8Y.toFixed(1)}% below 8-year high (>10% target).`);
        }
    } else {
        // Reward cups building on multi-year bottom support, away from 8-year resistance
        if (c.bottomDist8YLowPct <= 10 || c.supportDistPct <= 5) highProxScore += 8;
        else if (c.bottomDist8YLowPct <= 20 || c.supportDistPct <= 12) highProxScore += 5;
        else {
            highProxScore += 2;
            rejectionReasons.push(`Cup bottom is ${c.bottomDist8YLowPct.toFixed(1)}% above 8Y low (not on major support).`);
        }

        if (c.rangePositionPct <= 45 && c.rightRimDist8Y >= 15) highProxScore += 7;
        else if (c.rangePositionPct <= 60 && c.rightRimDist8Y >= 10) highProxScore += 4;
        else {
            rejectionReasons.push(`Pattern is near upper resistance (${c.rangePositionPct.toFixed(0)}% of 8Y range).`);
        }
    }

    // 2. Cup Shape & Depth (20 pts)
    const wCupCloses = wCloses.slice(c.iL_w, c.iR_w + 1);
    const denom = Math.max(0.0001, c.L - c.B);
    const normalizedW = wCupCloses.map(p => (p - c.B) / denom);
    const regression = fitQuadraticRegression(normalizedW);
    const bottomZoneWeeks = wCupCloses.filter(p => p <= c.B + (c.L - c.B) * 0.15).length;

    let maxDropRatio = 0;
    for (let k = c.iL_w + 1; k <= c.iB_w; k++) {
        maxDropRatio = Math.max(maxDropRatio, Math.max(0, wCloses[k - 1] - wCloses[k]) / denom);
    }
    let maxRecRatio = 0;
    for (let k = c.iB_w + 1; k <= c.iR_w; k++) {
        maxRecRatio = Math.max(maxRecRatio, Math.max(0, wCloses[k] - wCloses[k - 1]) / denom);
    }

    const isVShaped =
        (bottomZoneWeeks < 2 && regression.r2 < 0.35) ||
        maxDropRatio > 0.45 ||
        maxRecRatio > 0.45;

    const above200DMA = sma200 !== null && currentClose > sma200;
    let cupShapeDepthScore = 0;
    if (c.cupDepthPct >= 12 && c.cupDepthPct <= 33) cupShapeDepthScore += 8;
    else if (c.cupDepthPct >= 10 && c.cupDepthPct <= 40) cupShapeDepthScore += 5;
    else rejectionReasons.push(`Cup depth ${c.cupDepthPct.toFixed(1)}% outside preferred 12–33% range.`);

    if (!isVShaped) {
        if (regression.a > 0 && regression.r2 >= 0.6) cupShapeDepthScore += 8;
        else if (regression.a > 0 && regression.r2 >= 0.4) cupShapeDepthScore += 5;
        else cupShapeDepthScore += 2;
    } else {
        rejectionReasons.push(`Sharp V-shaped cup recovery (R²=${regression.r2}, bottom=${bottomZoneWeeks}w).`);
    }

    if (above200DMA) cupShapeDepthScore += 4;
    else rejectionReasons.push('Stock is trading below its 200 DMA.');

    // 3. Cup Duration & Symmetry (10 pts)
    let durationSymScore = 0;
    if (c.cupWeeks >= 7 && c.cupWeeks <= 65) durationSymScore += 4;
    else durationSymScore += 3; // Mega-cup (>65 weeks) supported separately

    if (c.rimDiffPct <= 5) durationSymScore += 3;
    else if (c.rimDiffPct <= 8) durationSymScore += 2;
    else rejectionReasons.push(`Rim difference ${c.rimDiffPct.toFixed(1)}% exceeds 8%.`);

    if (c.durationBalance >= 0.6) durationSymScore += 3;
    else if (c.durationBalance >= 0.45) durationSymScore += 2;
    else rejectionReasons.push(`Asymmetric cup sides (balance ${c.durationBalance.toFixed(2)}).`);

    // 4. Handle Quality (15 pts)
    const cupRange = Math.max(0.01, c.R - c.B);
    const handleDepthPct = c.handleLen > 0 ? ((c.handleHigh - c.handleLow) / c.handleHigh) * 100 : 0;
    const handleRetracePct = c.handleLen > 0 ? ((c.handleHigh - c.handleLow) / cupRange) * 100 : 0;
    const handlePosition = c.handleLen > 0 ? (c.handleLow - c.B) / cupRange : 1;

    let handleQualityScore = 0;
    if (c.handleLen === 0) {
        rejectionReasons.push('Handle not yet formed (Cup / Right Rim stage).');
    } else {
        if (c.handleLen >= 5 && c.handleLen <= 20) handleQualityScore += 5; // 1–4 weeks
        else if (c.handleLen <= 30) handleQualityScore += 3;

        if (handleRetracePct >= 5 && handleRetracePct <= 15) handleQualityScore += 5;
        else if (handleRetracePct <= 18) handleQualityScore += 2;
        else rejectionReasons.push(`Deep handle retracement (${handleRetracePct.toFixed(1)}% > 15%).`);

        if (handlePosition >= 0.65) handleQualityScore += 5;
        else if (handlePosition >= 0.5) handleQualityScore += 3;
        else rejectionReasons.push(`Handle broke into lower half of cup (pos ${handlePosition.toFixed(2)}).`);
    }

    // 5. Handle Bullish Volume Behaviour (20 pts)
    const handleStartIdx = c.iR_d + 1;
    const handleEndIdx = c.handleLen > 0 ? c.iR_d + c.handleLen : dLastIdx;
    const handleVolDetail = c.handleLen > 0
        ? analyzeHandleVolumeDetailed(dailyCandles, handleStartIdx, handleEndIdx, obvArr, cmfArr)
        : analyzeHandleVolumeDetailed(dailyCandles, Math.max(0, dLastIdx - 9), dLastIdx, obvArr, cmfArr);

    let handleVolScore = 0;
    if (c.handleLen > 0) {
        if (handleVolDetail.bullishBearishRatio >= 1.3) handleVolScore += 6;
        else if (handleVolDetail.bullishBearishRatio >= 1.05) handleVolScore += 4;
        else if (handleVolDetail.bullishBearishRatio >= 0.9) handleVolScore += 2;
        else rejectionReasons.push(`Bearish handle volume dominance (B/S ratio ${handleVolDetail.bullishBearishRatio}).`);

        if (handleVolDetail.bullishVolIncreasing) handleVolScore += 3;
        if (handleVolDetail.bearishVolDecreasing) handleVolScore += 3;
        if (handleVolDetail.obvIncreasing) handleVolScore += 4;
        if (handleVolDetail.cmf > 0.05) handleVolScore += 4;
        else if (handleVolDetail.cmf > 0) handleVolScore += 2;

        if (handleVolDetail.volumeTrend === 'BEARISH_DISTRIBUTION') {
            rejectionReasons.push('Handle shows Bearish Distribution (falling OBV & negative CMF).');
        }
    }

    // 6. Breakout Volume & Price Confirmation (20 pts)
    const resistance = c.handleLen > 0 ? Math.max(c.R, c.handleHigh) : c.R;
    const breakoutLevel = resistance * (1 + cfg.breakoutBufferPct / 100);
    const breakoutIdx = c.postBreakAge > 0 ? dLastIdx - c.postBreakAge + 1 : dLastIdx;
    const boCandle = dailyCandles[breakoutIdx] || currentCandle;
    const boRange = Math.max(1e-6, boCandle.high - boCandle.low);
    const boBodyPct = (Math.abs(boCandle.close - boCandle.open) / boRange) * 100;
    const boClosePos = (boCandle.close - boCandle.low) / boRange;
    const boVolRatio = avgVol50 > 0 ? boCandle.volume / avgVol50 : 1;
    const boRvol = calcRVOL(dVolumes, breakoutIdx, 20);
    const emaBullish = ema9 !== null && ema20 !== null && ema9 > ema20;
    const rsiValid = rsi14 !== null && rsi14 > 55;
    const distanceFromBreakoutPct = Number((((resistance - currentClose) / resistance) * 100).toFixed(2));

    const isConfirmedBreakout =
        c.handleLen >= 5 &&
        boCandle.close > breakoutLevel &&
        boCandle.close > boCandle.open &&
        boVolRatio >= 1.5 &&
        boRvol > 1.5 &&
        boClosePos >= 0.65;

    const isBreakoutReady =
        !isConfirmedBreakout &&
        c.handleLen >= 5 &&
        handlePosition >= 0.5 &&
        distanceFromBreakoutPct >= -0.5 &&
        distanceFromBreakoutPct <= 4.0 &&
        handleVolDetail.volumeTrend !== 'BEARISH_DISTRIBUTION';

    let breakoutScore = 0;
    if (isConfirmedBreakout) {
        breakoutScore += 6; // Close above resistance
        if (boVolRatio >= 1.5) breakoutScore += 4;
        if (boRvol > 1.5) breakoutScore += 3;
        if (rsiValid) breakoutScore += 3;
        if (emaBullish) breakoutScore += 2;
        if (obvTrendPositive) breakoutScore += 2;
    } else {
        if (emaBullish) breakoutScore += 2;
        if (rsiValid) breakoutScore += 2;
        if (obvTrendPositive) breakoutScore += 2;
        if (isBreakoutReady) breakoutScore += 4;
        if (boCandle.close > breakoutLevel && boVolRatio < 1.5) {
            rejectionReasons.push(`Low-volume breakout attempt (${boVolRatio.toFixed(2)}x < 1.5x).`);
        }
    }

    const qualityScore = Math.round(
        highProxScore + cupShapeDepthScore + durationSymScore +
        handleQualityScore + handleVolScore + breakoutScore
    );

    // Retest & False Breakout
    let retest = { detected: false, retestDate: null, distancePct: null };
    let falseBreakout = { failed: false, failedDate: null, candlesUntilFailure: null, mfePct: 0, maePct: 0, reason: null };
    if (isConfirmedBreakout && c.postBreakAge > 0) {
        let maxH = boCandle.high;
        let minL = boCandle.low;
        for (let k = breakoutIdx + 1; k <= dLastIdx; k++) {
            const bar = dailyCandles[k];
            maxH = Math.max(maxH, bar.high);
            minL = Math.min(minL, bar.low);
            if (!falseBreakout.failed && (bar.close < resistance * 0.995 || bar.close < c.handleLow)) {
                falseBreakout.failed = true;
                falseBreakout.failedDate = new Date(bar.time * 1000).toISOString().slice(0, 10);
                falseBreakout.candlesUntilFailure = k - breakoutIdx;
                falseBreakout.reason = bar.close < c.handleLow ? 'Closed below handle low' : 'Closed below resistance';
                rejectionReasons.push(`False breakout after ${falseBreakout.candlesUntilFailure} days (${falseBreakout.reason}).`);
            }
            const distPct = Math.abs(bar.low - resistance) / resistance * 100;
            if (!falseBreakout.failed && distPct <= 1.5 && bar.close >= resistance && bar.close > bar.open) {
                retest = { detected: true, retestDate: new Date(bar.time * 1000).toISOString().slice(0, 10), distancePct: Number(distPct.toFixed(2)) };
            }
        }
        falseBreakout.mfePct = Number((((maxH - boCandle.close) / boCandle.close) * 100).toFixed(2));
        falseBreakout.maePct = Number((((minL - boCandle.close) / boCandle.close) * 100).toFixed(2));
    }

    // 6-Stage Pattern Classification
    const hasStructuralFailure = isVShaped || c.rimDiffPct > 10 || (c.handleLen > 0 && handlePosition < 0.5);
    let stage = 'Cup Formation';
    let patternCompletionPct = 35;

    if (hasStructuralFailure) {
        stage = 'Invalidated Pattern';
        patternCompletionPct = 0;
    } else if (falseBreakout.failed) {
        stage = 'Failed Breakout';
        patternCompletionPct = 0;
    } else if (isConfirmedBreakout) {
        stage = 'Confirmed Breakout';
        patternCompletionPct = 100;
    } else if (isBreakoutReady) {
        stage = 'Breakout Ready';
        patternCompletionPct = 92;
    } else if (c.handleLen >= 5 && handleVolDetail.volumeTrend === 'BULLISH_ACCUMULATION') {
        stage = 'Handle Accumulation';
        patternCompletionPct = 82;
    } else if (c.handleLen > 0) {
        stage = 'Handle Formation';
        patternCompletionPct = 70;
    } else if (c.rightRimRecoveryPct >= 90) {
        stage = 'Right Rim Recovery';
        patternCompletionPct = 58;
    } else {
        stage = 'Cup Formation';
        patternCompletionPct = 38;
    }

    let classification = 'Reject';
    if (!hasStructuralFailure && !falseBreakout.failed) {
        if (qualityScore >= 85) classification = 'Excellent Setup';
        else if (qualityScore >= 70) classification = 'Strong Watchlist';
        else if (qualityScore >= 50) classification = 'Developing Pattern';
    }

    // Trade Plan
    const entryPrice = isConfirmedBreakout ? boCandle.close : Number(breakoutLevel.toFixed(2));
    const cupHeight = c.L - c.B;
    const target1 = entryPrice + cupHeight;
    const target2 = entryPrice + cupHeight * 1.5;
    const structuralHandleLow = c.handleLen > 0 ? c.handleLow : c.R * 0.94;
    const stopLoss = Number((structuralHandleLow - atr14 * cfg.atrStopMultiplier).toFixed(2));
    const riskPerShare = entryPrice - stopLoss;
    const rewardRiskRatio = riskPerShare > 0 ? (target1 - entryPrice) / riskPerShare : 0;
    const riskAmount = (cfg.defaultCapital * cfg.defaultRiskPct) / 100;
    const maxExposureQty = Math.floor(((cfg.defaultCapital * cfg.maxCapitalAllocationPct) / 100) / Math.max(0.01, entryPrice));
    const quantity = riskPerShare > 0 ? Math.max(0, Math.min(Math.floor(riskAmount / riskPerShare), maxExposureQty)) : 0;

    return {
        status: stage,
        stage,
        qualityScore,
        classification,
        patternCompletionPct,
        eightYearHigh: Number(eightYearHigh.toFixed(2)),
        eightYearHighDate,
        eightYearLow: Number(eightYearLow.toFixed(2)),
        eightYearLowDate,
        locationMode,
        rangePositionPct: Number(c.rangePositionPct.toFixed(1)),
        supportLevel: Number(c.supportAnchor.toFixed(2)),
        supportDistPct: Number(c.supportDistPct.toFixed(1)),
        bottomDist8YLowPct: Number(c.bottomDist8YLowPct.toFixed(1)),
        distFrom8YrHighPct: Number(c.rightRimDist8Y.toFixed(2)),
        distanceFromBreakoutPct,
        vwapNote: 'EOD Daily (Intraday VWAP requires live feed)',
        detectionTimestamp: new Date().toISOString(),
        lastCompletedDate: new Date(currentCandle.time * 1000).toISOString().slice(0, 10),
        provisionalDate: provisionalCandle ? new Date(provisionalCandle.time * 1000).toISOString().slice(0, 10) : null,
        scoreBreakdown: [
            {
                component: locationMode === 'high' ? '8-Year High Proximity' : 'Bottom Support Base',
                score: highProxScore,
                max: 15,
                detail: locationMode === 'high'
                    ? `${c.rightRimDist8Y.toFixed(1)}% below 8Y high`
                    : `${c.bottomDist8YLowPct.toFixed(1)}% from 8Y low · ${c.rangePositionPct.toFixed(0)}% of 8Y range`
            },
            { component: 'Cup Shape & Depth', score: cupShapeDepthScore, max: 20, detail: `${c.cupDepthPct.toFixed(1)}% depth, R²=${regression.r2}, ${above200DMA ? '>200DMA' : '<200DMA'}` },
            { component: 'Cup Duration & Symmetry', score: durationSymScore, max: 10, detail: `${c.cupWeeks}w (${c.cupType}), rim diff ${c.rimDiffPct.toFixed(1)}%` },
            { component: 'Handle Quality', score: handleQualityScore, max: 15, detail: c.handleLen > 0 ? `${c.handleLen}d, retrace ${handleRetracePct.toFixed(1)}%, pos ${handlePosition.toFixed(2)}` : 'No handle yet' },
            { component: 'Handle Bullish Volume', score: handleVolScore, max: 20, detail: `${handleVolDetail.volumeTrend}, B/S ${handleVolDetail.bullishBearishRatio}x, CMF ${handleVolDetail.cmf}` },
            { component: 'Breakout Vol & Price', score: breakoutScore, max: 20, detail: `BO Vol ${boVolRatio.toFixed(2)}x, RVOL ${boRvol}x, RSI ${rsi14?.toFixed(0) ?? '--'}` }
        ],
        cup: {
            leftRimIndex: c.iL_d,
            bottomIndex: c.iB_d,
            rightRimIndex: c.iR_d,
            leftRimTime: dailyCandles[c.iL_d].time,
            bottomTime: dailyCandles[c.iB_d].time,
            rightRimTime: dailyCandles[c.iR_d].time,
            leftRimPrice: Number(c.L.toFixed(2)),
            bottomPrice: Number(c.B.toFixed(2)),
            rightRimPrice: Number(c.R.toFixed(2)),
            depthPct: Number(c.cupDepthPct.toFixed(2)),
            rimDiffPct: Number(c.rimDiffPct.toFixed(2)),
            rightRimRecoveryPct: Number(c.rightRimRecoveryPct.toFixed(1)),
            duration: c.cupWeeks,
            durationUnit: 'w',
            durationYears: Number((c.cupWeeks / 52).toFixed(1)),
            cupType: c.cupType,
            durationBalance: Number(c.durationBalance.toFixed(2)),
            r2: regression.r2,
            isVShaped
        },
        handle: {
            duration: c.handleLen,
            high: Number(c.handleHigh.toFixed(2)),
            low: Number(c.handleLow.toFixed(2)),
            depthPct: Number(handleDepthPct.toFixed(2)),
            retracementPct: Number(handleRetracePct.toFixed(2)),
            position: Number(handlePosition.toFixed(2)),
            ...handleVolDetail
        },
        breakout: {
            confirmed: isConfirmedBreakout,
            ready: isBreakoutReady,
            resistance: Number(resistance.toFixed(2)),
            breakoutLevel: Number(breakoutLevel.toFixed(2)),
            breakoutTime: boCandle.time,
            breakoutVolumeRatio: Number(boVolRatio.toFixed(2)),
            rvol: boRvol,
            bodyPct: Number(boBodyPct.toFixed(1)),
            closePosition: Number(boClosePos.toFixed(2))
        },
        retest,
        falseBreakout,
        indicators: {
            price: Number(currentClose.toFixed(2)),
            rsi14: rsi14 !== null ? Number(rsi14.toFixed(1)) : null,
            rvol,
            obv: Math.round(obvCurrent),
            obvTrend: obvTrendPositive ? 'POSITIVE' : 'NEGATIVE',
            cmf: cmf20,
            ema9: ema9 !== null ? Number(ema9.toFixed(2)) : null,
            ema20: ema20 !== null ? Number(ema20.toFixed(2)) : null,
            ema50: ema50 !== null ? Number(ema50.toFixed(2)) : null,
            ema200: ema200 !== null ? Number(ema200.toFixed(2)) : null,
            sma200: sma200 !== null ? Number(sma200.toFixed(2)) : null,
            above200DMA,
            macdStatus: macd !== null && macdSignal !== null ? (macd > macdSignal ? 'BULLISH' : 'BEARISH') : 'NEUTRAL',
            emaTrend: ema9 && ema20 ? (ema9 > ema20 ? 'BULLISH' : 'BEARISH') : 'NEUTRAL',
            rs20,
            rs60,
            marketRegime: marketRegimeInfo.regime
        },
        tradePlan: {
            entryPrice: Number(entryPrice.toFixed(2)),
            stopLoss,
            target1: Number(target1.toFixed(2)),
            target2: Number(target2.toFixed(2)),
            riskPerShare: Number(riskPerShare.toFixed(2)),
            rewardRiskRatio: Number(rewardRiskRatio.toFixed(2)),
            quantity
        },
        rejectionReasons
    };
}

// ==================== CORE CUP & HANDLE DETECTION ====================

export function detectCupAndHandle(rawCandles, benchmarkCandles = [], userOptions = {}) {
    const cfg = { ...DEFAULT_CUP_HANDLE_CONFIG, ...userOptions };
    const timeframe = cfg.timeframe || '8y';
    if (timeframe === '8y') {
        return detect8YearCupAndHandle(rawCandles, benchmarkCandles, userOptions);
    }
    const isWeekly = timeframe === '1wk';
    const isMonthly = timeframe === '1mo';
    const minReq = isMonthly ? cfg.minMonthlyCandles : isWeekly ? cfg.minWeeklyCandles : cfg.minDailyCandles;

    if (!Array.isArray(rawCandles) || rawCandles.length < minReq) {
        return {
            status: 'No Pattern',
            qualityScore: 0,
            classification: 'Reject',
            rejectionReasons: [`Insufficient history: ${rawCandles?.length || 0} candles (need ${minReq}+ for 8+ years).`],
            detectionTimestamp: new Date().toISOString()
        };
    }

    // Separate completed candles from potentially incomplete last candle
    const includeProvisional = Boolean(cfg.includeProvisional);
    const candles = includeProvisional ? rawCandles : rawCandles.slice(0, -1);
    const provisionalCandle = includeProvisional ? null : rawCandles[rawCandles.length - 1];

    if (candles.length < minReq - 1) {
        return {
            status: 'No Pattern',
            qualityScore: 0,
            classification: 'Reject',
            rejectionReasons: ['Insufficient completed candles.'],
            detectionTimestamp: new Date().toISOString()
        };
    }

    const closes = candles.map(c => c.close);
    const highs = candles.map(c => c.high);
    const lows = candles.map(c => c.low);
    const volumes = candles.map(c => c.volume);
    const lastIdx = candles.length - 1;

    // Indicators
    const sma50Arr = calcSMAArray(closes, 50);
    const sma200Arr = calcSMAArray(closes, 200);
    const ema20Arr = calcEMAArray(closes, 20);
    const ema50Arr = calcEMAArray(closes, 50);
    const ema200Arr = calcEMAArray(closes, 200);
    const rsiArr = calcRSIArray(closes, 14);
    const macdObj = calcMACDArray(closes);
    const atrArr = calcATRArray(candles, 14);
    const vol50Arr = calcSMAArray(volumes, 50);

    const currentClose = closes[lastIdx];
    const currentCandle = candles[lastIdx];
    const ema20 = ema20Arr[lastIdx];
    const ema50 = ema50Arr[lastIdx];
    const ema200 = ema200Arr[lastIdx];
    const sma50 = sma50Arr[lastIdx];
    const sma200 = sma200Arr[lastIdx];
    const ema50Prev20 = lastIdx >= 20 ? ema50Arr[lastIdx - 20] : null;
    const ema50Slope = ema50 && ema50Prev20 ? ((ema50 - ema50Prev20) / ema50Prev20) * 100 : 0;
    const rsi14 = rsiArr[lastIdx];
    const macd = macdObj.macdLine[lastIdx];
    const macdSignal = macdObj.signalLine[lastIdx];
    const macdHist = macdObj.histogram[lastIdx];
    const macdHistPrev = lastIdx > 0 ? macdObj.histogram[lastIdx - 1] : null;
    const atr14 = atrArr[lastIdx] || (currentCandle.high - currentCandle.low);
    const avgVol50 = vol50Arr[lastIdx] || volumes[lastIdx];

    const marketRegimeInfo = analyzeBenchmarkRegime(benchmarkCandles);
    const rs20 = computeRelativeStrength(candles, benchmarkCandles, 20);
    const rs60 = computeRelativeStrength(candles, benchmarkCandles, 60);

    // Search best Cup + Handle candidate across valid lookback windows
    const cupMinLen = isMonthly ? cfg.cupMinLenMonthly : isWeekly ? cfg.cupMinLenWeekly : cfg.cupMinLenDaily;
    const cupMaxLen = isMonthly ? cfg.cupMaxLenMonthly : isWeekly ? cfg.cupMaxLenWeekly : cfg.cupMaxLenDaily;
    const handleMinLen = isMonthly ? cfg.handleMinLenMonthly : isWeekly ? cfg.handleMinLenWeekly : cfg.handleMinLen;
    const handleMaxLen = isMonthly ? cfg.handleMaxLenMonthly : isWeekly ? cfg.handleMaxLenWeekly : cfg.handleMaxLen;
    const cupStep = isMonthly ? 1 : isWeekly ? 4 : 3;
    const locationMode = cfg.locationMode === 'bottom' ? 'bottom' : cfg.locationMode === 'high' ? 'high' : 'all';
    const lookbackHigh = Math.max(...highs);
    const lookbackLow = Math.min(...lows);
    const lookbackSpan = Math.max(0.01, lookbackHigh - lookbackLow);

    let bestCandidate = null;

    // Also allow breakout up to 10 bars ago for retest/false breakout tracking
    const maxBreakoutAge = isMonthly ? 4 : cfg.falseBreakoutWindow;

    for (let handleLen = 0; handleLen <= handleMaxLen; handleLen++) {
        // 0 means "Forming Cup / Cup Completed without handle"
        if (handleLen > 0 && handleLen < handleMinLen) continue;

        for (let postBreakAge = 0; postBreakAge <= (handleLen > 0 ? maxBreakoutAge : 0); postBreakAge++) {
            const iR = lastIdx - handleLen - postBreakAge;
            if (iR < cupMinLen + 4) continue;

            // Find local right rim peak around iR
            const R = highs[iR];
            const rightRimDistHigh = ((lookbackHigh - R) / lookbackHigh) * 100;
            const rangePosPct = ((R - lookbackLow) / lookbackSpan) * 100;
            if (locationMode === 'bottom' && (rightRimDistHigh < 8 || rangePosPct > 68)) continue;
            if (locationMode === 'high' && rightRimDistHigh > 20) continue;

            for (let cupLen = cupMinLen; cupLen <= cupMaxLen; cupLen += cupStep) {
                const iL = iR - cupLen;
                if (iL < 2) continue;

                // Ensure iL is a meaningful local swing high
                const leftWindow = highs.slice(Math.max(0, iL - 4), Math.min(candles.length, iL + 5));
                if (highs[iL] < Math.max(...leftWindow) * 0.97) continue;

                const L = highs[iL];
                const rimDiffPct = (Math.abs(L - R) / L) * 100;
                if (rimDiffPct > cfg.hardRejectRimDiffMax + 4) continue;

                // Find cup bottom B between iL+2 and iR-2
                let iB = iL + 2;
                let B = lows[iB];
                for (let k = iL + 2; k <= iR - 2; k++) {
                    if (lows[k] < B) {
                        B = lows[k];
                        iB = k;
                    }
                }

                const cupDepthPct = ((L - B) / L) * 100;
                if (cupDepthPct < cfg.relaxedCupDepthMin || cupDepthPct > cfg.relaxedCupDepthMax + 5) continue;

                const bottomDistLowPct = lookbackLow > 0 ? ((B - lookbackLow) / lookbackLow) * 100 : 0;
                if (locationMode === 'bottom' && bottomDistLowPct > 35 && rangePosPct > 55) continue;

                // Quick shape check before scoring
                const leftDur = iB - iL;
                const rightDur = iR - iB;
                const minSide = isMonthly ? 3 : 5;
                if (leftDur < minSide || rightDur < minSide) continue;
                const durationBalance = Math.min(leftDur, rightDur) / Math.max(leftDur, rightDur);

                // Quick handle check if handleLen > 0
                let handleHigh = R;
                let handleLow = R;
                let handleSlice = [];
                if (handleLen > 0) {
                    handleSlice = candles.slice(iR + 1, iR + 1 + handleLen);
                    if (handleSlice.length < handleMinLen) continue;
                    handleHigh = Math.max(...handleSlice.map(c => c.high));
                    handleLow = Math.min(...handleSlice.map(c => c.low));
                    const cupHeight = Math.max(0.01, R - B);
                    const handlePos = (handleLow - B) / cupHeight;
                    if (handlePos < 0.35) continue; // Far too deep to even be a candidate
                }

                // Candidate heuristic rank to pick the cleanest structural cup
                let boBonus = 0;
                if (postBreakAge >= 1 && handleLen > 0) {
                    const boIdx = iR + 1 + handleLen;
                    if (boIdx < candles.length && closes[boIdx] > Math.max(R, handleHigh)) {
                        boBonus = 12;
                    }
                }
                const prelimScore =
                    (10 - Math.min(10, rimDiffPct)) * 2 +
                    durationBalance * 15 +
                    (handleLen >= handleMinLen ? 20 : 0) +
                    boBonus -
                    postBreakAge * 1.5;

                if (!bestCandidate || prelimScore > bestCandidate.prelimScore) {
                    bestCandidate = {
                        prelimScore,
                        iL, iB, iR,
                        L, B, R,
                        cupLen,
                        leftDur,
                        rightDur,
                        durationBalance,
                        cupDepthPct,
                        rimDiffPct,
                        handleLen,
                        postBreakAge,
                        handleHigh,
                        handleLow,
                        handleSlice
                    };
                }
            }
        }
    }

    if (!bestCandidate) {
        return {
            status: 'No Pattern',
            qualityScore: 0,
            classification: 'Reject',
            rejectionReasons: ['No valid Cup & Handle geometry found in the lookback window.'],
            indicators: {
                rsi14: rsi14 !== null ? Number(rsi14.toFixed(1)) : null,
                macdStatus: macd !== null && macdSignal !== null ? (macd > macdSignal ? 'BULLISH' : 'BEARISH') : 'NEUTRAL',
                emaTrend: ema50 && ema200 ? (ema50 > ema200 ? 'BULLISH' : 'BEARISH') : 'NEUTRAL',
                rs20,
                rs60,
                marketRegime: marketRegimeInfo.regime
            },
            detectionTimestamp: new Date().toISOString()
        };
    }

    // ==================== DETAILED QUANTITATIVE EVALUATION ====================
    const c = bestCandidate;
    const rejectionReasons = [];

    // 1. Prior Uptrend (10 pts)
    const priorLookbackStart = Math.max(0, c.iL - 50);
    const priorSwingLow = Math.min(...lows.slice(priorLookbackStart, c.iL));
    const priorTrendPct = priorSwingLow > 0 ? ((c.L - priorSwingLow) / priorSwingLow) * 100 : 0;
    const priceAboveEma50 = ema50 !== null && currentClose > ema50;
    const ema50AboveEma200 = ema50 !== null && ema200 !== null && ema50 > ema200;
    const positiveEmaSlope = ema50Slope > 0;

    let priorScore = 0;
    if (priorTrendPct >= cfg.minPriorAdvancePct) priorScore += 4;
    else if (priorTrendPct >= 10) priorScore += 2;
    else rejectionReasons.push(`Weak prior advance (${priorTrendPct.toFixed(1)}% < ${cfg.minPriorAdvancePct}%).`);

    if (priceAboveEma50) priorScore += 2;
    if (ema50AboveEma200) priorScore += 2;
    if (positiveEmaSlope) priorScore += 2;

    // 2. Cup Depth (10 pts)
    let depthScore = 0;
    if (c.cupDepthPct >= cfg.preferredCupDepthMin && c.cupDepthPct <= cfg.preferredCupDepthMax) {
        depthScore = 10;
    } else if (c.cupDepthPct >= cfg.relaxedCupDepthMin && c.cupDepthPct <= cfg.relaxedCupDepthMax) {
        depthScore = 6;
    } else {
        rejectionReasons.push(`Excessively deep/shallow cup (${c.cupDepthPct.toFixed(1)}%).`);
    }

    // 3. Cup Rounded Shape & V-shape Rejection (15 pts)
    const cupCloses = closes.slice(c.iL, c.iR + 1);
    const denom = Math.max(0.0001, c.L - c.B);
    const normalized = cupCloses.map(p => (p - c.B) / denom);
    const regression = fitQuadraticRegression(normalized);

    const cupHeightAbs = c.L - c.B;
    const bottomZoneCandles = cupCloses.filter(p => p <= c.B + cupHeightAbs * 0.15).length;

    // Single-candle dominance check (detects sudden V-spike crashes/recoveries)
    let maxDropRatio = 0;
    for (let k = c.iL + 1; k <= c.iB; k++) {
        const drop = Math.max(0, closes[k - 1] - closes[k]);
        maxDropRatio = Math.max(maxDropRatio, drop / denom);
    }
    let maxRecRatio = 0;
    for (let k = c.iB + 1; k <= c.iR; k++) {
        const rec = Math.max(0, closes[k] - closes[k - 1]);
        maxRecRatio = Math.max(maxRecRatio, rec / denom);
    }

    const leftSlope = (c.B - c.L) / c.leftDur;
    const rightSlope = (c.R - c.B) / c.rightDur;
    const isVShaped =
        (bottomZoneCandles < cfg.minBottomZoneCandles && regression.r2 < 0.35) ||
        maxDropRatio > cfg.maxSingleCandleMoveRatio ||
        maxRecRatio > cfg.maxSingleCandleMoveRatio;

    let shapeScore = 0;
    if (!isVShaped) {
        if (regression.a > 0 && regression.r2 >= 0.65) shapeScore += 8;
        else if (regression.a > 0 && regression.r2 >= cfg.minR2Preferred) shapeScore += 5;
        else if (regression.a > 0) shapeScore += 3;

        if (bottomZoneCandles >= cfg.minBottomZoneCandles + 3) shapeScore += 4;
        else if (bottomZoneCandles >= cfg.minBottomZoneCandles) shapeScore += 2;

        if (maxDropRatio <= 0.25 && maxRecRatio <= 0.25) shapeScore += 3;
        else shapeScore += 1;
    } else {
        rejectionReasons.push(`V-shaped cup (Bottom zone: ${bottomZoneCandles} bars, R²=${regression.r2}).`);
    }

    // 4. Rim Similarity (10 pts)
    let rimScore = 0;
    if (c.rimDiffPct <= cfg.preferredRimDiffMax) rimScore = 10;
    else if (c.rimDiffPct <= cfg.acceptableRimDiffMax) rimScore = 7;
    else if (c.rimDiffPct <= cfg.hardRejectRimDiffMax) rimScore = 3;
    else rejectionReasons.push(`Poor rim alignment (${c.rimDiffPct.toFixed(1)}% > ${cfg.hardRejectRimDiffMax}%).`);

    // 5. Cup Duration & Balance (10 pts)
    let durationScore = 0;
    if (c.cupLen >= cupMinLen && c.cupLen <= cupMaxLen) durationScore += 5;
    if (c.durationBalance >= 0.65) durationScore += 5;
    else if (c.durationBalance >= cfg.minDurationBalance) durationScore += 3;
    else rejectionReasons.push(`Unbalanced cup duration (balance ${c.durationBalance.toFixed(2)} < ${cfg.minDurationBalance}).`);

    // 6. Handle Position & Depth (15 pts)
    const cupRange = Math.max(0.01, c.R - c.B);
    const handleDepthPct = c.handleLen > 0 ? ((c.handleHigh - c.handleLow) / c.handleHigh) * 100 : 0;
    const handleRetracePct = c.handleLen > 0 ? ((c.handleHigh - c.handleLow) / cupRange) * 100 : 0;
    const handlePosition = c.handleLen > 0 ? (c.handleLow - c.B) / cupRange : 1;

    let handleScore = 0;
    if (c.handleLen === 0) {
        rejectionReasons.push('No handle formed yet (Forming / Completed Cup only).');
    } else {
        if (handlePosition >= cfg.strongHandlePosition) handleScore += 8;
        else if (handlePosition >= cfg.minHandlePosition) handleScore += 5;
        else rejectionReasons.push(`Handle broke below cup midpoint (pos ${handlePosition.toFixed(2)}).`);

        if (handleRetracePct >= cfg.preferredHandleRetraceMin && handleRetracePct <= cfg.preferredHandleRetraceMax) {
            handleScore += 7;
        } else if (handleRetracePct <= cfg.maxHandleRetracePct) {
            handleScore += 4;
        } else {
            rejectionReasons.push(`Handle too deep (${handleRetracePct.toFixed(1)}% > ${cfg.maxHandleRetracePct}%).`);
        }
    }

    // 7. Handle Volume Analysis (Large Handle Volume = Institutional Accumulation on Macro Charts)
    const cupVolSlice = volumes.slice(c.iL, c.iR + 1);
    const cupRecoveryVolSlice = volumes.slice(c.iB, c.iR + 1);
    const cupAvgVol = cupVolSlice.reduce((a, b) => a + b, 0) / (cupVolSlice.length || 1);
    const cupRecoveryAvgVol = cupRecoveryVolSlice.reduce((a, b) => a + b, 0) / (cupRecoveryVolSlice.length || 1);
    const handleAvgVol = c.handleLen > 0
        ? c.handleSlice.reduce((a, b) => a + b.volume, 0) / c.handleSlice.length
        : cupAvgVol;
    const handleVolRatio = avgVol50 > 0 ? handleAvgVol / avgVol50 : 1;
    const volContractionRatio = cupRecoveryAvgVol > 0 ? handleAvgVol / cupRecoveryAvgVol : 1;

    let handleVolScore = 0;
    if (c.handleLen > 0) {
        if (isMonthly || isWeekly || cfg.preferLargeHandleVolume) {
            // Reward large institutional volume during the handle & recovery
            if (handleVolRatio >= 1.3) handleVolScore += 6;
            else if (handleVolRatio >= 1.0) handleVolScore += 4;
            else handleVolScore += 1;

            if (volContractionRatio >= 1.1) handleVolScore += 4;
            else if (volContractionRatio >= 0.85) handleVolScore += 2;
        } else {
            if (volContractionRatio < cfg.maxVolumeContractionRatio) handleVolScore += 6;
            else if (volContractionRatio < 1.0) handleVolScore += 3;
            else rejectionReasons.push(`Rising/heavy handle volume (contraction ratio ${volContractionRatio.toFixed(2)}).`);

            if (handleVolRatio < 0.85) handleVolScore += 4;
            else if (handleVolRatio < 1.05) handleVolScore += 2;
        }
    }

    // 8. Breakout Detection, Candle Quality & Volume (10 pts)
    // Clustered resistance zone from right rim and handle high
    const resistance = c.handleLen > 0 ? Math.max(c.R, c.handleHigh) : c.R;
    const breakoutLevel = resistance * (1 + cfg.breakoutBufferPct / 100);

    // Determine breakout candle (either current or historical within postBreakAge)
    const breakoutIdx = c.postBreakAge > 0 ? lastIdx - c.postBreakAge + 1 : lastIdx;
    const boCandle = candles[breakoutIdx] || currentCandle;
    const boRange = Math.max(1e-6, boCandle.high - boCandle.low);
    const boBodyPct = (Math.abs(boCandle.close - boCandle.open) / boRange) * 100;
    const boClosePos = (boCandle.close - boCandle.low) / boRange;
    const boVolRatio = avgVol50 > 0 ? boCandle.volume / avgVol50 : 1;
    const isExtended = boCandle.close > resistance + cfg.maxBreakoutExtensionATR * atr14;

    const hasBreakoutAttempt = boCandle.high > breakoutLevel;
    const isConfirmedBreakout =
        c.handleLen > 0 &&
        boCandle.close > breakoutLevel &&
        boCandle.close > boCandle.open &&
        boBodyPct >= cfg.minBodyPct &&
        boClosePos >= cfg.minClosePosition;

    let breakoutScore = 0;
    if (isConfirmedBreakout) {
        breakoutScore += 5;
        if (boVolRatio >= cfg.preferredBreakoutVolRatio) breakoutScore += 5;
        else if (boVolRatio >= 1.1) breakoutScore += 2;
        else rejectionReasons.push(`Weak breakout volume (${boVolRatio.toFixed(2)}x < ${cfg.preferredBreakoutVolRatio}x).`);

        if (isExtended) rejectionReasons.push('Excessively extended breakout candle (>2.5 ATR above resistance).');
    } else if (hasBreakoutAttempt) {
        breakoutScore += 2;
        rejectionReasons.push('Breakout wick without strong closing confirmation.');
    }

    // 9. Relative Strength & Market Trend (10 pts)
    let rsMarketScore = 0;
    if (rs20 !== null && rs20 > 0) rsMarketScore += 3;
    if (rs60 !== null && rs60 > 0) rsMarketScore += 3;
    if ((rs20 !== null && rs20 < -5) || (rs60 !== null && rs60 < -8)) {
        rejectionReasons.push(`Weak relative strength (RS20: ${rs20 ?? '--'}%, RS60: ${rs60 ?? '--'}%).`);
    }

    if (marketRegimeInfo.regime === 'BULLISH') rsMarketScore += 4;
    else if (marketRegimeInfo.regime === 'NEUTRAL') rsMarketScore += 2;
    else rejectionReasons.push('Bearish benchmark market regime.');

    // Liquidity check
    if (!isWeekly && avgVol50 < cfg.minLiquidityAvgVol50) {
        rejectionReasons.push(`Low liquidity (AvgVol50 ${Math.round(avgVol50).toLocaleString()} < ${cfg.minLiquidityAvgVol50.toLocaleString()}).`);
    }

    const qualityScore = Math.round(
        priorScore + depthScore + shapeScore + rimScore + durationScore +
        handleScore + handleVolScore + breakoutScore + rsMarketScore
    );

    // ==================== RETEST & FALSE BREAKOUT TRACKING ====================
    let retest = { detected: false, retestDate: null, distancePct: null };
    let falseBreakout = {
        failed: false,
        failedDate: null,
        candlesUntilFailure: null,
        mfePct: 0,
        maePct: 0,
        reason: null,
        failureVolumeRatio: null
    };

    if (isConfirmedBreakout && c.postBreakAge > 0) {
        let maxHigh = boCandle.high;
        let minLow = boCandle.low;
        const tol = Math.max(cfg.retestToleranceMinPct, Math.min(cfg.retestToleranceMaxPct, (atr14 / resistance) * 100));

        for (let k = breakoutIdx + 1; k <= lastIdx; k++) {
            const bar = candles[k];
            maxHigh = Math.max(maxHigh, bar.high);
            minLow = Math.min(minLow, bar.low);

            // False breakout check
            if (!falseBreakout.failed && (bar.close < resistance * 0.995 || bar.close < c.handleLow)) {
                falseBreakout.failed = true;
                falseBreakout.failedDate = new Date(bar.time * 1000).toISOString().slice(0, 10);
                falseBreakout.candlesUntilFailure = k - breakoutIdx;
                falseBreakout.reason = bar.close < c.handleLow
                    ? 'Closed below handle low'
                    : 'Closed back below breakout resistance';
                falseBreakout.failureVolumeRatio = avgVol50 > 0 ? Number((bar.volume / avgVol50).toFixed(2)) : null;
                rejectionReasons.push(`Failed breakout after ${falseBreakout.candlesUntilFailure} sessions (${falseBreakout.reason}).`);
            }

            // Retest check
            const distPct = Math.abs(bar.low - resistance) / resistance * 100;
            if (!falseBreakout.failed && distPct <= tol && bar.close >= resistance && bar.close > bar.open) {
                retest = {
                    detected: true,
                    retestDate: new Date(bar.time * 1000).toISOString().slice(0, 10),
                    distancePct: Number(distPct.toFixed(2))
                };
            }
        }

        falseBreakout.mfePct = Number((((maxHigh - boCandle.close) / boCandle.close) * 100).toFixed(2));
        falseBreakout.maePct = Number((((minLow - boCandle.close) / boCandle.close) * 100).toFixed(2));
    }

    // ==================== PATTERN STATUS CLASSIFICATION ====================
    let status = 'No Pattern';
    const hasStructuralFailure = isVShaped || c.rimDiffPct > cfg.hardRejectRimDiffMax || (c.handleLen > 0 && handlePosition < cfg.minHandlePosition);

    if (hasStructuralFailure) {
        status = 'Invalidated Pattern';
    } else if (falseBreakout.failed) {
        status = 'Failed Breakout';
    } else if (isConfirmedBreakout && retest.detected) {
        status = 'Breakout Retest';
    } else if (isConfirmedBreakout) {
        status = 'Breakout Confirmed';
    } else if (c.handleLen > 0 && hasBreakoutAttempt) {
        status = 'Breakout Attempt';
    } else if (c.handleLen >= handleMinLen && currentClose >= c.handleLow) {
        status = currentClose >= resistance * 0.97 ? 'Handle Completed' : 'Handle Forming';
    } else if (c.handleLen === 0) {
        status = currentClose >= c.L * 0.94 ? 'Cup Completed' : 'Forming Cup';
    }

    let classification = 'Reject';
    if (!hasStructuralFailure && !falseBreakout.failed) {
        if (qualityScore >= 85) classification = 'Excellent';
        else if (qualityScore >= 70) classification = 'Good';
        else if (qualityScore >= 55) classification = 'Watchlist';
    }

    // ==================== ENTRY, STOP-LOSS, TARGETS & POSITION SIZING ====================
    const entryPrice = isConfirmedBreakout ? boCandle.close : Number((breakoutLevel).toFixed(2));
    const cupHeight = c.L - c.B;
    const target1 = entryPrice + cupHeight;
    const target2 = entryPrice + cupHeight * 1.5;

    const structuralHandleLow = c.handleLen > 0 ? c.handleLow : c.R * 0.95;
    const stopHandleATR = structuralHandleLow - atr14 * cfg.atrStopMultiplier;
    const stopBreakoutLevel = resistance - atr14 * 0.5;
    const stopATR = entryPrice - atr14 * 1.5;
    const stopLoss = Number(stopHandleATR.toFixed(2));

    const riskPerShare = entryPrice - stopLoss;
    const rewardRiskRatio = riskPerShare > 0 ? (target1 - entryPrice) / riskPerShare : 0;

    if (riskPerShare <= 0) rejectionReasons.push('Invalid trade: Stop-loss is at or above entry.');
    if (rewardRiskRatio > 0 && rewardRiskRatio < cfg.minRewardRiskRatio) {
        rejectionReasons.push(`Reward-to-risk ${rewardRiskRatio.toFixed(2)}:1 below minimum ${cfg.minRewardRiskRatio}:1.`);
    }

    const riskAmount = (cfg.defaultCapital * cfg.defaultRiskPct) / 100;
    const maxExposureQty = Math.floor(((cfg.defaultCapital * cfg.maxCapitalAllocationPct) / 100) / Math.max(0.01, entryPrice));
    const rawQty = riskPerShare > 0 ? Math.floor(riskAmount / riskPerShare) : 0;
    const quantity = Math.max(0, Math.min(rawQty, maxExposureQty));

    return {
        status,
        qualityScore,
        classification,
        detectionTimestamp: new Date().toISOString(),
        lastCompletedDate: new Date(currentCandle.time * 1000).toISOString().slice(0, 10),
        provisionalDate: provisionalCandle ? new Date(provisionalCandle.time * 1000).toISOString().slice(0, 10) : null,
        scoreBreakdown: [
            { component: 'Prior Uptrend', score: priorScore, max: 10, detail: `Advance ${priorTrendPct.toFixed(1)}%, EMA50 slope ${ema50Slope.toFixed(2)}%` },
            { component: 'Cup Depth', score: depthScore, max: 10, detail: `${c.cupDepthPct.toFixed(1)}% depth` },
            { component: 'Cup Rounded Shape', score: shapeScore, max: 15, detail: `R²=${regression.r2}, Bottom=${bottomZoneCandles} bars${isVShaped ? ' (V-Shape)' : ''}` },
            { component: 'Rim Similarity', score: rimScore, max: 10, detail: `${c.rimDiffPct.toFixed(2)}% diff` },
            { component: 'Duration & Balance', score: durationScore, max: 10, detail: `${c.cupLen} bars, balance ${c.durationBalance.toFixed(2)}` },
            { component: 'Handle Position & Depth', score: handleScore, max: 15, detail: c.handleLen > 0 ? `Pos ${handlePosition.toFixed(2)}, retrace ${handleRetracePct.toFixed(1)}%` : 'No handle' },
            { component: 'Handle Volume', score: handleVolScore, max: 10, detail: c.handleLen > 0 ? `Handle Vol ${handleVolRatio.toFixed(2)}x (vs Cup ${volContractionRatio.toFixed(2)}x)` : 'N/A' },
            { component: 'Breakout Quality & Vol', score: breakoutScore, max: 10, detail: `Vol ${boVolRatio.toFixed(2)}x, Body ${boBodyPct.toFixed(0)}%` },
            { component: 'RS & Market Trend', score: rsMarketScore, max: 10, detail: `RS20 ${rs20 ?? '--'}%, Market ${marketRegimeInfo.regime}` }
        ],
        cup: {
            leftRimIndex: c.iL,
            bottomIndex: c.iB,
            rightRimIndex: c.iR,
            leftRimTime: candles[c.iL].time,
            bottomTime: candles[c.iB].time,
            rightRimTime: candles[c.iR].time,
            leftRimPrice: Number(c.L.toFixed(2)),
            bottomPrice: Number(c.B.toFixed(2)),
            rightRimPrice: Number(c.R.toFixed(2)),
            depthPct: Number(c.cupDepthPct.toFixed(2)),
            rimDiffPct: Number(c.rimDiffPct.toFixed(2)),
            duration: c.cupLen,
            durationYears: Number((c.cupLen / (isMonthly ? 12 : isWeekly ? 52 : 252)).toFixed(1)),
            leftDuration: c.leftDur,
            rightDuration: c.rightDur,
            durationBalance: Number(c.durationBalance.toFixed(2)),
            r2: regression.r2,
            bottomZoneCandles,
            leftSlope: Number(leftSlope.toFixed(3)),
            rightSlope: Number(rightSlope.toFixed(3)),
            isVShaped
        },
        handle: {
            duration: c.handleLen,
            high: Number(c.handleHigh.toFixed(2)),
            low: Number(c.handleLow.toFixed(2)),
            depthPct: Number(handleDepthPct.toFixed(2)),
            retracementPct: Number(handleRetracePct.toFixed(2)),
            position: Number(handlePosition.toFixed(2)),
            volumeRatio: Number(handleVolRatio.toFixed(2)),
            contractionRatio: Number(volContractionRatio.toFixed(2))
        },
        breakout: {
            confirmed: isConfirmedBreakout,
            attempt: hasBreakoutAttempt,
            resistance: Number(resistance.toFixed(2)),
            breakoutLevel: Number(breakoutLevel.toFixed(2)),
            breakoutTime: boCandle.time,
            breakoutVolumeRatio: Number(boVolRatio.toFixed(2)),
            bodyPct: Number(boBodyPct.toFixed(1)),
            closePosition: Number(boClosePos.toFixed(2)),
            extended: isExtended
        },
        retest,
        falseBreakout,
        indicators: {
            price: Number(currentClose.toFixed(2)),
            rsi14: rsi14 !== null ? Number(rsi14.toFixed(1)) : null,
            macd: macd !== null ? Number(macd.toFixed(2)) : null,
            macdSignal: macdSignal !== null ? Number(macdSignal.toFixed(2)) : null,
            macdStatus: macd !== null && macdSignal !== null ? (macd > macdSignal ? 'BULLISH' : 'BEARISH') : 'NEUTRAL',
            macdImproving: macdHist !== null && macdHistPrev !== null ? macdHist > macdHistPrev : false,
            atr14: Number(atr14.toFixed(2)),
            ema20: ema20 !== null ? Number(ema20.toFixed(2)) : null,
            ema50: ema50 !== null ? Number(ema50.toFixed(2)) : null,
            ema200: ema200 !== null ? Number(ema200.toFixed(2)) : null,
            sma50: sma50 !== null ? Number(sma50.toFixed(2)) : null,
            sma200: sma200 !== null ? Number(sma200.toFixed(2)) : null,
            ema50Slope: Number(ema50Slope.toFixed(2)),
            emaTrend: ema50 && ema200 ? (ema50 > ema200 ? 'BULLISH' : 'BEARISH') : 'NEUTRAL',
            rs20,
            rs60,
            marketRegime: marketRegimeInfo.regime
        },
        tradePlan: {
            entryPrice: Number(entryPrice.toFixed(2)),
            stopLoss,
            stopModels: {
                handleLow: Number(structuralHandleLow.toFixed(2)),
                handleLowATR: Number(stopHandleATR.toFixed(2)),
                breakoutLevel: Number(stopBreakoutLevel.toFixed(2)),
                atrStop: Number(stopATR.toFixed(2))
            },
            target1: Number(target1.toFixed(2)),
            target2: Number(target2.toFixed(2)),
            riskPerShare: Number(riskPerShare.toFixed(2)),
            rewardRiskRatio: Number(rewardRiskRatio.toFixed(2)),
            quantity
        },
        rejectionReasons
    };
}
