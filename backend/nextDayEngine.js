/**
 * Quantitative Next-Day Big Move Prediction Engine (NSE)
 * Hard Rules:
 * - Zero look-ahead bias: signal on date D uses only bars[0..idxD].
 * - RVOL(20) excludes D; 20/50-day breakout/breakdown exclude D.
 * - Never invent missing data: unavailable delivery/futures fields remain null and reduce dataCoveragePct.
 */

import {
    NEXT_DAY_CONFIG,
    NIFTY50_SET,
    SYMBOL_SECTOR_MAP,
    getClosingRegimeForDate
} from './nextDayConfig.js';
import {
    calcSMAArray,
    calcEMAArray,
    calcRSIArray,
    calcATRArray,
    calcOBVArray,
    computeRelativeStrength
} from './cupHandleEngine.js';

// ==================== STUDY 1: RVOL (20-DAY, EXCLUDING D) ====================

export function calcRVOLExcludingD(volumes, idx, lookback = 20) {
    if (!volumes || idx < lookback || idx >= volumes.length) return null;
    let sum = 0;
    for (let i = idx - lookback; i < idx; i++) {
        sum += Number(volumes[i]) || 0;
    }
    const avg = sum / lookback;
    if (avg <= 0) return null;
    return Number((volumes[idx] / avg).toFixed(2));
}

// ==================== STUDY 3: BOLLINGER BANDS (20, 2) & SQUEEZE ====================

export function calcBollingerBands(closes, period = 20, stdMult = 2) {
    const out = new Array(closes.length).fill(null);
    if (!closes || closes.length < period) return out;

    for (let i = period - 1; i < closes.length; i++) {
        let sum = 0;
        for (let k = i - period + 1; k <= i; k++) sum += closes[k];
        const mean = sum / period;

        let sqDiff = 0;
        for (let k = i - period + 1; k <= i; k++) {
            const d = closes[k] - mean;
            sqDiff += d * d;
        }
        const std = Math.sqrt(sqDiff / period);
        const upper = mean + stdMult * std;
        const lower = mean - stdMult * std;
        const widthPct = mean > 0 ? ((upper - lower) / mean) * 100 : 0;

        out[i] = {
            middle: Number(mean.toFixed(2)),
            upper: Number(upper.toFixed(2)),
            lower: Number(lower.toFixed(2)),
            widthPct: Number(widthPct.toFixed(2))
        };
    }
    return out;
}

// ==================== STUDY 12: ADX (14) ====================

export function calcADXArray(candles, period = 14) {
    const out = new Array(candles.length).fill(null);
    if (!candles || candles.length < period * 2) return out;

    const tr = new Array(candles.length).fill(0);
    const plusDM = new Array(candles.length).fill(0);
    const minusDM = new Array(candles.length).fill(0);

    for (let i = 1; i < candles.length; i++) {
        const upMove = candles[i].high - candles[i - 1].high;
        const downMove = candles[i - 1].low - candles[i].low;
        plusDM[i] = upMove > downMove && upMove > 0 ? upMove : 0;
        minusDM[i] = downMove > upMove && downMove > 0 ? downMove : 0;
        tr[i] = Math.max(
            candles[i].high - candles[i].low,
            Math.abs(candles[i].high - candles[i - 1].close),
            Math.abs(candles[i].low - candles[i - 1].close)
        );
    }

    let smTR = 0, smPlus = 0, smMinus = 0;
    for (let i = 1; i <= period; i++) {
        smTR += tr[i];
        smPlus += plusDM[i];
        smMinus += minusDM[i];
    }

    const dxArr = new Array(candles.length).fill(null);
    for (let i = period; i < candles.length; i++) {
        if (i > period) {
            smTR = smTR - smTR / period + tr[i];
            smPlus = smPlus - smPlus / period + plusDM[i];
            smMinus = smMinus - smMinus / period + minusDM[i];
        }
        const pDI = smTR > 0 ? (smPlus / smTR) * 100 : 0;
        const mDI = smTR > 0 ? (smMinus / smTR) * 100 : 0;
        const diSum = pDI + mDI;
        dxArr[i] = diSum > 0 ? (Math.abs(pDI - mDI) / diSum) * 100 : 0;
    }

    let adxSum = 0;
    const adxStart = period * 2 - 1;
    for (let i = period; i <= adxStart; i++) {
        adxSum += dxArr[i] || 0;
    }
    let adx = adxSum / period;
    out[adxStart] = Number(adx.toFixed(2));

    for (let i = adxStart + 1; i < candles.length; i++) {
        adx = ((adx * (period - 1)) + (dxArr[i] || 0)) / period;
        out[i] = Number(adx.toFixed(2));
    }
    return out;
}

// ==================== STUDY 15: MONEY FLOW INDEX (14) ====================

export function calcMFIArray(candles, period = 14) {
    const out = new Array(candles.length).fill(null);
    if (!candles || candles.length <= period) return out;

    const tp = candles.map(c => (c.high + c.low + c.close) / 3);
    const mf = candles.map((c, i) => tp[i] * (c.volume || 0));

    for (let i = period; i < candles.length; i++) {
        let posMF = 0;
        let negMF = 0;
        for (let k = i - period + 1; k <= i; k++) {
            if (tp[k] > tp[k - 1]) posMF += mf[k];
            else if (tp[k] < tp[k - 1]) negMF += mf[k];
        }
        if (negMF === 0) {
            out[i] = posMF > 0 ? 100 : 50;
        } else {
            const ratio = posMF / negMF;
            out[i] = Number((100 - 100 / (1 + ratio)).toFixed(2));
        }
    }
    return out;
}

// ==================== STUDY 19: CLOSE LOCATION VALUE (CLV) ====================

export function calcCLV(candle) {
    const range = candle.high - candle.low;
    if (range <= 1e-9) return 0.5;
    return Number(((candle.close - candle.low) / range).toFixed(3));
}

// ==================== MAIN SCANNER EVALUATION AT DATE D ====================

export function evaluateNextDayCandidate(rawCandles, benchmarkCandles = [], meta = {}, cfg = NEXT_DAY_CONFIG) {
    if (!Array.isArray(rawCandles) || rawCandles.length < cfg.minHistoryBars) {
        return null;
    }

    const candles = rawCandles;
    const idx = candles.length - 1;
    const bar = candles[idx];
    const prevBar = candles[idx - 1];

    const closes = candles.map(c => c.close);
    const highs = candles.map(c => c.high);
    const lows = candles.map(c => c.low);
    const volumes = candles.map(c => c.volume);

    const symbol = String(meta.symbol || '').replace(/\.NS$/i, '').toUpperCase();
    const signalDate = bar.date || (bar.time ? new Date(bar.time * 1000).toISOString().slice(0, 10) : null);
    const closingRegime = getClosingRegimeForDate(signalDate);
    const sector = meta.sector || SYMBOL_SECTOR_MAP[symbol] || 'NSE Equities';

    // Core Indicators
    const rvol = calcRVOLExcludingD(volumes, idx, cfg.rvolLookback);
    const avgVol20 = idx >= 20
        ? volumes.slice(idx - 20, idx).reduce((a, b) => a + b, 0) / 20
        : null;
    const volumeSpike = rvol !== null && rvol >= cfg.rvolThreshold;

    const bbArr = calcBollingerBands(closes, cfg.bbPeriod, cfg.bbStdDev);
    const bb = bbArr[idx];
    const bbWidths20 = bbArr.slice(Math.max(0, idx - cfg.bbSqueezeLookback + 1), idx + 1)
        .filter(Boolean)
        .map(b => b.widthPct);
    const minBbWidth20 = bbWidths20.length > 0 ? Math.min(...bbWidths20) : null;
    const bbSqueeze = Boolean(bb && minBbWidth20 !== null && bb.widthPct <= minBbWidth20 * cfg.bbSqueezeTolerance);

    const atrArr = calcATRArray(candles, cfg.atrPeriod);
    const atr14 = atrArr[idx];
    const atrPrev = idx >= cfg.atrExpansionLookback ? atrArr[idx - cfg.atrExpansionLookback] : null;
    const atrRising = atr14 !== null && atrPrev !== null && atr14 > atrPrev;
    const atrContracting = atr14 !== null && atrPrev !== null && atr14 < atrPrev;

    // NR4 & NR7 (ranges of last 4 and 7 bars including D)
    const ranges7 = candles.slice(idx - 6, idx + 1).map(c => c.high - c.low);
    const ranges4 = ranges7.slice(-4);
    const todayRange = bar.high - bar.low;
    const isNR7 = ranges7.length === 7 && todayRange <= Math.min(...ranges7);
    const isNR4 = ranges4.length === 4 && todayRange <= Math.min(...ranges4);

    // 20-Day & 50-Day High/Low (strictly excluding D)
    const high20Prev = Math.max(...highs.slice(idx - cfg.breakoutLookbackShort, idx));
    const low20Prev = Math.min(...lows.slice(idx - cfg.breakoutLookbackShort, idx));
    const high50Prev = Math.max(...highs.slice(idx - cfg.breakoutLookbackLong, idx));
    const low50Prev = Math.min(...lows.slice(idx - cfg.breakoutLookbackLong, idx));

    const breakout20d = bar.close > high20Prev;
    const breakout50d = bar.close > high50Prev;
    const breakdown20d = bar.close < low20Prev;
    const breakdown50d = bar.close < low50Prev;

    // Support & Resistance proximity
    const support = Number(low20Prev.toFixed(2));
    const resistance = Number(high20Prev.toFixed(2));
    const distSupportPct = support > 0 ? Math.abs(bar.close - support) / support * 100 : 999;
    const distResistancePct = resistance > 0 ? Math.abs(resistance - bar.close) / resistance * 100 : 999;
    const nearSR = distSupportPct <= cfg.srProximityPct || distResistancePct <= cfg.srProximityPct;

    // EMAs 9/20/50/200
    const ema9 = calcEMAArray(closes, 9)[idx];
    const ema20 = calcEMAArray(closes, 20)[idx];
    const ema50 = calcEMAArray(closes, 50)[idx];
    const ema200 = calcEMAArray(closes, 200)[idx];

    const aboveEma20And50 = ema20 !== null && ema50 !== null && bar.close > ema20 && bar.close > ema50;
    const belowEma20And50 = ema20 !== null && ema50 !== null && bar.close < ema20 && bar.close < ema50;
    let emaTrend = 'SIDEWAYS';
    if (ema9 !== null && ema20 !== null && ema50 !== null) {
        if (bar.close > ema20 && ema9 > ema20 && ema20 > ema50) emaTrend = 'BULLISH';
        else if (bar.close < ema20 && ema9 < ema20 && ema20 < ema50) emaTrend = 'BEARISH';
    }

    const rsi14 = calcRSIArray(closes, cfg.rsiPeriod)[idx];
    const adxArr = calcADXArray(candles, cfg.adxPeriod);
    const adx14 = adxArr[idx];
    const adxPrev = idx > 0 ? adxArr[idx - 1] : null;
    const adxRising = adx14 !== null && adxPrev !== null && adx14 > adxPrev;

    const obvArr = calcOBVArray(candles);
    const obvRising = idx >= 5 && obvArr[idx] > obvArr[idx - 5];
    const mfi14 = calcMFIArray(candles, cfg.mfiPeriod)[idx];
    const rs20 = benchmarkCandles && benchmarkCandles.length > 0
        ? computeRelativeStrength(candles, benchmarkCandles, 20)
        : null;

    const clv = calcCLV(bar);
    const changePct = prevBar.close > 0 ? Number((((bar.close - prevBar.close) / prevBar.close) * 100).toFixed(2)) : 0;
    const gapPct = prevBar.close > 0 ? Number((((bar.open - prevBar.close) / prevBar.close) * 100).toFixed(2)) : 0;
    const tradedValueINR = bar.close * bar.volume;

    // Optional NSE Delivery & Futures OI (Never fabricated)
    const deliveryPct = typeof bar.deliveryPct === 'number' ? bar.deliveryPct : null;
    const deliverySlice = candles.slice(idx - cfg.deliveryAvgLookback, idx)
        .map(c => c.deliveryPct)
        .filter(v => typeof v === 'number');
    const avgDelivery20 = deliverySlice.length >= 10
        ? deliverySlice.reduce((a, b) => a + b, 0) / deliverySlice.length
        : null;
    const deliveryAboveAvg = deliveryPct !== null && avgDelivery20 !== null ? deliveryPct > avgDelivery20 : null;

    const oiChangePct = typeof bar.futuresOIChangePct === 'number' ? bar.futuresOIChangePct : null;
    const longBuildup = oiChangePct !== null ? (changePct > 0 && oiChangePct > 0) : null;
    const shortBuildup = oiChangePct !== null ? (changePct < 0 && oiChangePct > 0) : null;

    // ==================== SCORING WITH DATA COVERAGE % ====================
    const bw = cfg.bullishWeights;
    let bullScore = 0;
    let bullAvailWeight = 0;
    const bullAdd = (weight, available, condition) => {
        if (available) {
            bullAvailWeight += weight;
            if (condition) bullScore += weight;
        }
    };
    bullAdd(bw.rvolAbove2, rvol !== null, rvol > 2);
    bullAdd(bw.breakout20d, true, breakout20d);
    bullAdd(bw.strongCandleCLV, true, clv >= 0.75 && bar.close > bar.open);
    bullAdd(bw.aboveEma20And50, ema20 !== null && ema50 !== null, aboveEma20And50);
    bullAdd(bw.rsi60to75, rsi14 !== null, rsi14 >= 60 && rsi14 <= 75);
    bullAdd(bw.adxAbove20Rising, adx14 !== null && adxPrev !== null, adx14 > 20 && adxRising);
    bullAdd(bw.atrRising, atr14 !== null && atrPrev !== null, atrRising);
    bullAdd(bw.relativeStrength, rs20 !== null, rs20 > 0);
    bullAdd(bw.longBuildup, longBuildup !== null, Boolean(longBuildup));
    bullAdd(bw.deliveryAboveAvg, deliveryAboveAvg !== null, Boolean(deliveryAboveAvg));

    const bearW = cfg.bearishWeights;
    let bearScore = 0;
    let bearAvailWeight = 0;
    const bearAdd = (weight, available, condition) => {
        if (available) {
            bearAvailWeight += weight;
            if (condition) bearScore += weight;
        }
    };
    bearAdd(bearW.rvolAbove2, rvol !== null, rvol > 2);
    bearAdd(bearW.breakdown20d, true, breakdown20d);
    bearAdd(bearW.strongCandleCLV, true, clv <= 0.25 && bar.close < bar.open);
    bearAdd(bearW.belowEma20And50, ema20 !== null && ema50 !== null, belowEma20And50);
    bearAdd(bearW.rsi25to40, rsi14 !== null, rsi14 >= 25 && rsi14 <= 40);
    bearAdd(bearW.adxAbove20Rising, adx14 !== null && adxPrev !== null, adx14 > 20 && adxRising);
    bearAdd(bearW.atrRising, atr14 !== null && atrPrev !== null, atrRising);
    bearAdd(bearW.relativeStrength, rs20 !== null, rs20 < 0);
    bearAdd(bearW.shortBuildup, shortBuildup !== null, Boolean(shortBuildup));
    bearAdd(bearW.deliveryAboveAvg, deliveryAboveAvg !== null, Boolean(deliveryAboveAvg));

    const vw = cfg.volatilityWeights;
    let volScore = 0;
    let volAvailWeight = 0;
    const volAdd = (weight, available, condition) => {
        if (available) {
            volAvailWeight += weight;
            if (condition) volScore += weight;
        }
    };
    volAdd(vw.bbWidthNearMin, bb !== null && minBbWidth20 !== null, bbSqueeze);
    volAdd(vw.atrContraction, atr14 !== null && atrPrev !== null, atrContracting);
    volAdd(vw.nr7OrNr4, true, isNR7 || isNR4);
    volAdd(vw.nearSupportResistance, true, nearSR);
    volAdd(vw.risingVolume, avgVol20 !== null, rvol !== null && rvol > 1.15);

    const universeTags = [];
    if (NIFTY50_SET.has(symbol)) universeTags.push('NIFTY 50');
    universeTags.push('NIFTY 500');
    if (meta.isFno) universeTags.push('F&O');

    let watchlistCategory = 'Neutral Watch';
    if (bullScore >= 60 && bullScore >= bearScore) watchlistCategory = 'Bullish Momentum';
    else if (bearScore >= 60 && bearScore > bullScore) watchlistCategory = 'Bearish Momentum';
    else if (volScore >= 60) watchlistCategory = 'Volatility Squeeze';
    else if (volumeSpike) watchlistCategory = 'Volume Explosion';
    else if (isNR7) watchlistCategory = 'NR7 Contraction';

    return {
        configVersion: cfg.version,
        signalDate,
        closingRegime,
        symbol,
        sector,
        universeTags,
        isFno: Boolean(meta.isFno),
        price: Number(bar.close.toFixed(2)),
        changePct,
        gapPct,
        volume: Math.round(bar.volume),
        tradedValueINR: Math.round(tradedValueINR),
        rvol,
        volumeSpike,
        rsi14: rsi14 !== null ? Number(rsi14.toFixed(1)) : null,
        adx14,
        adxRising,
        atr14: atr14 !== null ? Number(atr14.toFixed(2)) : null,
        atrRising,
        atrContracting,
        bbWidthPct: bb ? bb.widthPct : null,
        bbSqueeze,
        isNR7,
        isNR4,
        breakout20d,
        breakout50d,
        breakdown20d,
        breakdown50d,
        emaTrend,
        ema9: ema9 !== null ? Number(ema9.toFixed(2)) : null,
        ema20: ema20 !== null ? Number(ema20.toFixed(2)) : null,
        ema50: ema50 !== null ? Number(ema50.toFixed(2)) : null,
        ema200: ema200 !== null ? Number(ema200.toFixed(2)) : null,
        obvRising,
        mfi14,
        rs20,
        clv,
        deliveryPct,
        oiChangePct,
        support,
        resistance,
        bullishScore: bullScore,
        bearishScore: bearScore,
        volatilityScore: volScore,
        dataCoveragePct: {
            bullish: bullAvailWeight,
            bearish: bearAvailWeight,
            volatility: volAvailWeight
        },
        watchlistCategory,
        confirmationStatus: 'WAITING',
        confirmationReason: 'Awaiting D+1 market open & 15-min ORB / VWAP validation.'
    };
}

// ==================== NEXT-DAY (D+1) INTRADAY CONFIRMATION ====================

export function evaluateNextDayConfirmation(candidate, intraday5mCandles, prevClose) {
    if (!candidate) return null;
    if (!Array.isArray(intraday5mCandles) || intraday5mCandles.length < 3 || !prevClose) {
        return {
            status: 'WAITING',
            reason: 'Insufficient D+1 intraday 5-min candles (need at least first 15 minutes).',
            openingGapPct: null,
            orbHigh: null,
            orbLow: null,
            vwap: null,
            todRvol: null
        };
    }

    const first5m = intraday5mCandles[0];
    const orbCandles = intraday5mCandles.slice(0, 3); // First 15 minutes (3 x 5m)
    const orbHigh = Number(Math.max(...orbCandles.map(c => c.high)).toFixed(2));
    const orbLow = Number(Math.min(...orbCandles.map(c => c.low)).toFixed(2));
    const openingGapPct = Number((((first5m.open - prevClose) / prevClose) * 100).toFixed(2));

    // Session VWAP from intraday 5m OHLCV
    let cumPV = 0;
    let cumVol = 0;
    for (const c of intraday5mCandles) {
        const tp = (c.high + c.low + c.close) / 3;
        const vol = Number(c.volume) || 0;
        cumPV += tp * vol;
        cumVol += vol;
    }
    const vwap = cumVol > 0 ? Number((cumPV / cumVol).toFixed(2)) : null;

    const latest = intraday5mCandles[intraday5mCandles.length - 1];
    const avgBarVol = intraday5mCandles.slice(0, -1).reduce((s, c) => s + (c.volume || 0), 0) / Math.max(1, intraday5mCandles.length - 1);
    const todRvol = avgBarVol > 0 ? Number((latest.volume / avgBarVol).toFixed(2)) : null;

    const bias = candidate.bullishScore >= candidate.bearishScore ? 'BULLISH' : 'BEARISH';
    let status = 'WAITING';
    let reason = 'Monitoring opening range breakout/breakdown.';

    if (bias === 'BULLISH') {
        if (openingGapPct < -1.5) {
            status = 'REJECTED';
            reason = `Gap-down open (${openingGapPct}%) invalidates bullish setup.`;
        } else if (latest.close > orbHigh && (vwap === null || latest.close > vwap) && first5m.close >= first5m.open) {
            status = 'CONFIRMED';
            reason = `Confirmed above 15m ORB High (${orbHigh}) & VWAP (${vwap ?? 'N/A'}) with gap ${openingGapPct}%.`;
        } else if (latest.close < orbLow) {
            status = 'REJECTED';
            reason = `Broke below 15m ORB Low (${orbLow}) instead of confirming upside.`;
        }
    } else {
        if (openingGapPct > 1.5) {
            status = 'REJECTED';
            reason = `Gap-up open (+${openingGapPct}%) invalidates bearish setup.`;
        } else if (latest.close < orbLow && (vwap === null || latest.close < vwap) && first5m.close <= first5m.open) {
            status = 'CONFIRMED';
            reason = `Confirmed below 15m ORB Low (${orbLow}) & VWAP (${vwap ?? 'N/A'}) with gap ${openingGapPct}%.`;
        } else if (latest.close > orbHigh) {
            status = 'REJECTED';
            reason = `Broke above 15m ORB High (${orbHigh}) instead of confirming downside.`;
        }
    }

    return {
        status,
        reason,
        bias,
        openingGapPct,
        first5mClose: Number(first5m.close.toFixed(2)),
        orbHigh,
        orbLow,
        vwap,
        todRvol,
        latestPrice: Number(latest.close.toFixed(2))
    };
}
