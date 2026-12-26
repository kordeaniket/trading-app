/**
 * Advanced Double Bottom & Double Top Early Reversal Engine – V4
 * Zero look-ahead bias: uses confirmed Daily, 1H, and 15M candles only.
 */

import { calcSMAArray, calcRSIArray, calcATRArray } from './cupHandleEngine.js';

export const DB_DT_V4_DEFAULT_CONFIG = {
    pivotLeft: 5,
    pivotRight: 5,
    toleranceMode: 'COMBINED', // 'FIXED' | 'ATR' | 'COMBINED'
    tolerancePct: 1.5,
    atrToleranceMult: 0.75,
    minMovePct: 3.0,
    minGapBars: 10,
    maxGapBars: 90,
    rsiLen: 14,
    minRsiDiff: 3.0,
    volLen: 20,
    dryFactor: 0.8,
    highFactor: 1.2,
    htfPivot: 3,               // 1H pivot strength
    ltfPivot: 3,               // 15M pivot strength
    expiry15mBars: 26,
    weights: {
        structure: 20,
        rsiDivergence: 15,
        volumeDryUp: 10,
        volumeExpansion: 10,
        liquiditySweep: 10,
        h1Structure: 15,
        m15Structure: 10,
        necklineBreakout: 10
    }
};

function findConfirmedPivots(candles, left, right) {
    const pivotLows = [];
    const pivotHighs = [];
    if (!candles || candles.length < left + right + 1) return { pivotLows, pivotHighs };

    for (let i = left; i < candles.length - right; i++) {
        const lowVal = candles[i].low;
        const highVal = candles[i].high;
        let isLow = true;
        let isHigh = true;

        for (let k = i - left; k <= i + right; k++) {
            if (k === i) continue;
            if (candles[k].low <= lowVal) isLow = false;
            if (candles[k].high >= highVal) isHigh = false;
            if (!isLow && !isHigh) break;
        }
        if (isLow) pivotLows.push({ idx: i, price: lowVal, time: candles[i].time });
        if (isHigh) pivotHighs.push({ idx: i, price: highVal, time: candles[i].time });
    }
    return { pivotLows, pivotHighs };
}

function evaluateMTFStructure(candles, pivotStrength, direction) {
    if (!Array.isArray(candles) || candles.length < pivotStrength * 2 + 3) {
        return { confirmed: false, level: null };
    }
    // Use confirmed candles (exclude latest incomplete candle)
    const confirmed = candles.slice(0, -1);
    const { pivotHighs, pivotLows } = findConfirmedPivots(confirmed, pivotStrength, pivotStrength);
    const lastClose = confirmed[confirmed.length - 1].close;

    if (direction === 'BULLISH') {
        if (pivotHighs.length === 0) return { confirmed: false, level: null };
        const lastSwingHigh = pivotHighs[pivotHighs.length - 1];
        return {
            confirmed: lastClose > lastSwingHigh.price,
            level: Number(lastSwingHigh.price.toFixed(2))
        };
    } else {
        if (pivotLows.length === 0) return { confirmed: false, level: null };
        const lastSwingLow = pivotLows[pivotLows.length - 1];
        return {
            confirmed: lastClose < lastSwingLow.price,
            level: Number(lastSwingLow.price.toFixed(2))
        };
    }
}

export function evaluateDoublePatternV4(dailyCandles, h1Candles = [], m15Candles = [], userCfg = {}) {
    const cfg = { ...DB_DT_V4_DEFAULT_CONFIG, ...userCfg };
    if (!Array.isArray(dailyCandles) || dailyCandles.length < 40) {
        return { signals: [], score: 0, category: 'Weak setup' };
    }

    const closes = dailyCandles.map(c => c.close);
    const highs = dailyCandles.map(c => c.high);
    const lows = dailyCandles.map(c => c.low);
    const volumes = dailyCandles.map(c => c.volume || 0);

    const rsiArr = calcRSIArray(closes, cfg.rsiLen);
    const atrArr = calcATRArray(dailyCandles, 14);
    const volAvgArr = calcSMAArray(volumes, cfg.volLen);

    const lastIdx = dailyCandles.length - 1;
    const curr = dailyCandles[lastIdx];
    const prev = dailyCandles[lastIdx - 1];
    const currRsi = rsiArr[lastIdx];
    const currAtr = atrArr[lastIdx] || (curr.high - curr.low);
    const volAvg = volAvgArr[lastIdx] || curr.volume || 1;
    const rvol = volAvg > 0 ? Number((curr.volume / volAvg).toFixed(2)) : 1;

    const { pivotLows, pivotHighs } = findConfirmedPivots(dailyCandles, cfg.pivotLeft, cfg.pivotRight);

    const h1Bull = evaluateMTFStructure(h1Candles, cfg.htfPivot, 'BULLISH');
    const h1Bear = evaluateMTFStructure(h1Candles, cfg.htfPivot, 'BEARISH');
    const m15Bull = evaluateMTFStructure(m15Candles, cfg.ltfPivot, 'BULLISH');
    const m15Bear = evaluateMTFStructure(m15Candles, cfg.ltfPivot, 'BEARISH');

    const signals = [];

    const getTolerancePct = (refPrice) => {
        const fixed = cfg.tolerancePct;
        const atrPct = refPrice > 0 ? (currAtr * cfg.atrToleranceMult / refPrice) * 100 : fixed;
        if (cfg.toleranceMode === 'FIXED') return fixed;
        if (cfg.toleranceMode === 'ATR') return atrPct;
        return Math.max(fixed, atrPct);
    };

    // ==================== DOUBLE BOTTOM EVALUATION ====================
    if (pivotLows.length >= 1) {
        const p1 = pivotLows[pivotLows.length - 1];
        const gap = lastIdx - p1.idx;
        if (gap >= cfg.minGapBars && gap <= cfg.maxGapBars) {
            const p1Rsi = rsiArr[p1.idx];
            const rallyHigh = Math.max(...highs.slice(p1.idx + 1, lastIdx + 1));
            const rallyPct = ((rallyHigh - p1.price) / p1.price) * 100;
            const tolPct = getTolerancePct(p1.price);

            // Second bottom can be either a recent confirmed pivot low or current price approaching p1
            const p2Idx = (pivotLows.length >= 2 && lastIdx - pivotLows[pivotLows.length - 1].idx <= 10)
                ? pivotLows[pivotLows.length - 1].idx
                : lastIdx;
            const secondLow = p2Idx === lastIdx ? curr.low : lows[p2Idx];
            const secondRsi = rsiArr[p2Idx] ?? currRsi;
            const diffPct = (Math.abs(secondLow - p1.price) / p1.price) * 100;

            const validStruct = rallyPct >= cfg.minMovePct && diffPct <= tolPct * 1.5;
            const regularBullDiv = p1Rsi !== null && secondRsi !== null && secondLow < p1.price && secondRsi >= p1Rsi + cfg.minRsiDiff;
            const hiddenBullDiv = p1Rsi !== null && secondRsi !== null && secondLow > p1.price && secondRsi <= p1Rsi - cfg.minRsiDiff;
            const volDryUp = rvol < cfg.dryFactor;
            const volExpansion = rvol >= cfg.highFactor && curr.close > curr.open;

            const range = Math.max(1e-6, curr.high - curr.low);
            const lowerWickPct = ((Math.min(curr.open, curr.close) - curr.low) / range) * 100;
            const liqSweep = curr.low < p1.price && curr.close > p1.price && lowerWickPct >= 35;

            const neckline = Number(rallyHigh.toFixed(2));
            const necklineBreakout = curr.close > neckline && prev.close <= neckline;
            const necklineRetest = curr.close > neckline && curr.low <= neckline * 1.01 && curr.close > curr.open && !necklineBreakout;

            if (validStruct || necklineBreakout || necklineRetest) {
                const w = cfg.weights;
                let score = 0;
                if (validStruct) score += w.structure;
                if (regularBullDiv || hiddenBullDiv) score += w.rsiDivergence;
                if (volDryUp) score += w.volumeDryUp;
                if (volExpansion) score += w.volumeExpansion;
                if (liqSweep) score += w.liquiditySweep;
                if (h1Bull.confirmed) score += w.h1Structure;
                if (m15Bull.confirmed) score += w.m15Structure;
                if (necklineBreakout || necklineRetest) score += w.necklineBreakout;

                const tags = ['DB EARLY'];
                if (regularBullDiv || hiddenBullDiv) tags.push('DB RSI');
                if (volDryUp || volExpansion) tags.push('DB VOLUME');
                if (h1Bull.confirmed) tags.push('DB 1H CONFIRM');
                if (h1Bull.confirmed && m15Bull.confirmed) tags.push('DB MTF CONFIRM');
                if (necklineBreakout) tags.push('DB BREAKOUT');
                if (necklineRetest) tags.push('DB RETEST');

                const category = score >= 90 ? 'High-confluence setup'
                    : score >= 75 ? 'Strong reversal'
                    : score >= 60 ? 'Potential reversal'
                    : score >= 40 ? 'Watchlist'
                    : 'Weak setup';

                signals.push({
                    direction: 'BULLISH',
                    pattern: 'DOUBLE_BOTTOM',
                    signalTags: tags,
                    primaryTag: tags[tags.length - 1],
                    score,
                    category,
                    firstPivot: Number(p1.price.toFixed(2)),
                    secondPivot: Number(secondLow.toFixed(2)),
                    neckline,
                    priceDiffPct: Number(diffPct.toFixed(2)),
                    intermediateMovePct: Number(rallyPct.toFixed(2)),
                    rsiDivergence: regularBullDiv ? 'REGULAR_BULLISH' : hiddenBullDiv ? 'HIDDEN_BULLISH' : 'NONE',
                    rvol,
                    volDryUp,
                    volExpansion,
                    liquiditySweep: liqSweep,
                    h1Confirmed: h1Bull.confirmed,
                    m15Confirmed: m15Bull.confirmed,
                    necklineBreakout,
                    necklineRetest,
                    price: Number(curr.close.toFixed(2)),
                    stopLoss: Number((Math.min(p1.price, secondLow) - currAtr * 0.5).toFixed(2)),
                    target: Number((neckline + (neckline - Math.min(p1.price, secondLow))).toFixed(2)),
                    date: new Date(curr.time * 1000).toISOString().slice(0, 10)
                });
            }
        }
    }

    // ==================== DOUBLE TOP EVALUATION ====================
    if (pivotHighs.length >= 1) {
        const p1 = pivotHighs[pivotHighs.length - 1];
        const gap = lastIdx - p1.idx;
        if (gap >= cfg.minGapBars && gap <= cfg.maxGapBars) {
            const p1Rsi = rsiArr[p1.idx];
            const declineLow = Math.min(...lows.slice(p1.idx + 1, lastIdx + 1));
            const declinePct = ((p1.price - declineLow) / p1.price) * 100;
            const tolPct = getTolerancePct(p1.price);

            const secondHigh = curr.high;
            const secondRsi = currRsi;
            const diffPct = (Math.abs(secondHigh - p1.price) / p1.price) * 100;

            const validStruct = declinePct >= cfg.minMovePct && diffPct <= tolPct * 1.5;
            const regularBearDiv = p1Rsi !== null && secondRsi !== null && secondHigh > p1.price && secondRsi <= p1Rsi - cfg.minRsiDiff;
            const hiddenBearDiv = p1Rsi !== null && secondRsi !== null && secondHigh < p1.price && secondRsi >= p1Rsi + cfg.minRsiDiff;
            const volDryUp = rvol < cfg.dryFactor;
            const volExpansion = rvol >= cfg.highFactor && curr.close < curr.open;

            const range = Math.max(1e-6, curr.high - curr.low);
            const upperWickPct = ((curr.high - Math.max(curr.open, curr.close)) / range) * 100;
            const liqSweep = curr.high > p1.price && curr.close < p1.price && upperWickPct >= 35;

            const neckline = Number(declineLow.toFixed(2));
            const necklineBreakdown = curr.close < neckline && prev.close >= neckline;
            const necklineRetest = curr.close < neckline && curr.high >= neckline * 0.99 && curr.close < curr.open && !necklineBreakdown;

            if (validStruct || necklineBreakdown || necklineRetest) {
                const w = cfg.weights;
                let score = 0;
                if (validStruct) score += w.structure;
                if (regularBearDiv || hiddenBearDiv) score += w.rsiDivergence;
                if (volDryUp) score += w.volumeDryUp;
                if (volExpansion) score += w.volumeExpansion;
                if (liqSweep) score += w.liquiditySweep;
                if (h1Bear.confirmed) score += w.h1Structure;
                if (m15Bear.confirmed) score += w.m15Structure;
                if (necklineBreakdown || necklineRetest) score += w.necklineBreakout;

                const tags = ['DT EARLY'];
                if (regularBearDiv || hiddenBearDiv) tags.push('DT RSI');
                if (volDryUp || volExpansion) tags.push('DT VOLUME');
                if (h1Bear.confirmed) tags.push('DT 1H CONFIRM');
                if (h1Bear.confirmed && m15Bear.confirmed) tags.push('DT MTF CONFIRM');
                if (necklineBreakdown) tags.push('DT BREAKDOWN');
                if (necklineRetest) tags.push('DT RETEST');

                const category = score >= 90 ? 'High-confluence setup'
                    : score >= 75 ? 'Strong reversal'
                    : score >= 60 ? 'Potential reversal'
                    : score >= 40 ? 'Watchlist'
                    : 'Weak setup';

                signals.push({
                    direction: 'BEARISH',
                    pattern: 'DOUBLE_TOP',
                    signalTags: tags,
                    primaryTag: tags[tags.length - 1],
                    score,
                    category,
                    firstPivot: Number(p1.price.toFixed(2)),
                    secondPivot: Number(secondHigh.toFixed(2)),
                    neckline,
                    priceDiffPct: Number(diffPct.toFixed(2)),
                    intermediateMovePct: Number(declinePct.toFixed(2)),
                    rsiDivergence: regularBearDiv ? 'REGULAR_BEARISH' : hiddenBearDiv ? 'HIDDEN_BEARISH' : 'NONE',
                    rvol,
                    volDryUp,
                    volExpansion,
                    liquiditySweep: liqSweep,
                    h1Confirmed: h1Bear.confirmed,
                    m15Confirmed: m15Bear.confirmed,
                    necklineBreakout: necklineBreakdown,
                    necklineRetest,
                    price: Number(curr.close.toFixed(2)),
                    stopLoss: Number((Math.max(p1.price, secondHigh) + currAtr * 0.5).toFixed(2)),
                    target: Number((neckline - (Math.max(p1.price, secondHigh) - neckline)).toFixed(2)),
                    date: new Date(curr.time * 1000).toISOString().slice(0, 10)
                });
            }
        }
    }

    return {
        signals,
        score: signals.length > 0 ? Math.max(...signals.map(s => s.score)) : 0
    };
}
