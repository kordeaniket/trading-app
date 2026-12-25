/**
 * Volume-Based Momentum Option Buying Engine (NSE F&O)
 * Implements 12 technical/volume indicators, CE/PE conditions,
 * 100-point weighted scoring, Futures OI + Option Chain selection,
 * and ATR/structure-based risk management.
 */

export const DEFAULT_MOMENTUM_CONFIG = {
    rvolThreshold: 2.0,
    rsiBullishMin: 55,
    rsiBearishMax: 45,
    minCandleCloseStrength: 0.60,
    maxBidAskSpreadPct: 1.8,
    minOptionVolume: 1000,
    minScoreWatchlist: 70,
    minScoreStrong: 85,
    tradingCapital: 100000,
    riskPerTradePct: 1.0,
    maxDailyLossPct: 2.0,
    weights: {
        vwap: 15,
        emaTrend: 10,
        rsi: 10,
        rvol: 20,
        breakout: 15,
        futuresOI: 10,
        optionVolume: 10,
        optionOI: 10
    }
};

// ==================== INDICATORS ====================

export function calcEMA(values, period) {
    const out = new Array(values.length).fill(null);
    if (!values || values.length < period || period <= 0) return out;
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

export function calcSMA(values, period) {
    const out = new Array(values.length).fill(null);
    if (!values || values.length < period || period <= 0) return out;
    let sum = 0;
    for (let i = 0; i < values.length; i++) {
        sum += values[i];
        if (i >= period) sum -= values[i - period];
        if (i >= period - 1) out[i] = sum / period;
    }
    return out;
}

export function calcRSI(closes, period = 14) {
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
        avgGain = (avgGain * (period - 1) + (d > 0 ? d : 0)) / period;
        avgLoss = (avgLoss * (period - 1) + (d < 0 ? -d : 0)) / period;
        out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    }
    return out;
}

export function calcATR(candles, period = 14) {
    const out = new Array(candles.length).fill(null);
    if (candles.length <= period) return out;
    const tr = new Array(candles.length).fill(0);
    for (let i = 1; i < candles.length; i++) {
        const prevC = candles[i - 1].close;
        tr[i] = Math.max(
            candles[i].high - candles[i].low,
            Math.abs(candles[i].high - prevC),
            Math.abs(candles[i].low - prevC)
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

export function calcSessionVWAP(candles) {
    const out = new Array(candles.length).fill(null);
    if (!candles.length) return out;
    let cumPV = 0;
    let cumVol = 0;
    let currentDay = '';
    for (let i = 0; i < candles.length; i++) {
        const c = candles[i];
        const day = new Date(c.time * 1000).toISOString().slice(0, 10);
        if (day !== currentDay) {
            currentDay = day;
            cumPV = 0;
            cumVol = 0;
        }
        const typical = (c.high + c.low + c.close) / 3;
        const vol = c.volume > 0 ? c.volume : 1;
        cumPV += typical * vol;
        cumVol += vol;
        out[i] = cumPV / cumVol;
    }
    return out;
}

export function calcOBV(candles) {
    const out = new Array(candles.length).fill(0);
    for (let i = 1; i < candles.length; i++) {
        if (candles[i].close > candles[i - 1].close) out[i] = out[i - 1] + candles[i].volume;
        else if (candles[i].close < candles[i - 1].close) out[i] = out[i - 1] - candles[i].volume;
        else out[i] = out[i - 1];
    }
    return out;
}

export function calcMFI(candles, period = 14) {
    const out = new Array(candles.length).fill(null);
    if (candles.length <= period) return out;
    const posMF = new Array(candles.length).fill(0);
    const negMF = new Array(candles.length).fill(0);
    for (let i = 1; i < candles.length; i++) {
        const tpCurr = (candles[i].high + candles[i].low + candles[i].close) / 3;
        const tpPrev = (candles[i - 1].high + candles[i - 1].low + candles[i - 1].close) / 3;
        const rawMF = tpCurr * candles[i].volume;
        if (tpCurr > tpPrev) posMF[i] = rawMF;
        else if (tpCurr < tpPrev) negMF[i] = rawMF;
    }
    for (let i = period; i < candles.length; i++) {
        let sumPos = 0;
        let sumNeg = 0;
        for (let j = i - period + 1; j <= i; j++) {
            sumPos += posMF[j];
            sumNeg += negMF[j];
        }
        if (sumNeg === 0) out[i] = 100;
        else {
            const ratio = sumPos / sumNeg;
            out[i] = 100 - 100 / (1 + ratio);
        }
    }
    return out;
}

export function calcADX(candles, period = 14) {
    const out = new Array(candles.length).fill(null);
    if (candles.length < period * 2) return out;
    const tr = new Array(candles.length).fill(0);
    const plusDM = new Array(candles.length).fill(0);
    const minusDM = new Array(candles.length).fill(0);
    for (let i = 1; i < candles.length; i++) {
        const up = candles[i].high - candles[i - 1].high;
        const down = candles[i - 1].low - candles[i].low;
        plusDM[i] = up > down && up > 0 ? up : 0;
        minusDM[i] = down > up && down > 0 ? down : 0;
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
    const dx = new Array(candles.length).fill(null);
    for (let i = period; i < candles.length; i++) {
        if (i > period) {
            smTR = smTR - smTR / period + tr[i];
            smPlus = smPlus - smPlus / period + plusDM[i];
            smMinus = smMinus - smMinus / period + minusDM[i];
        }
        const pDI = smTR > 0 ? (smPlus / smTR) * 100 : 0;
        const mDI = smTR > 0 ? (smMinus / smTR) * 100 : 0;
        const sumDI = pDI + mDI;
        dx[i] = sumDI > 0 ? (Math.abs(pDI - mDI) / sumDI) * 100 : 0;
    }

    let adxSum = 0;
    let count = 0;
    let startIdx = period * 2 - 1;
    for (let i = period; i <= startIdx && i < candles.length; i++) {
        if (dx[i] !== null) {
            adxSum += dx[i];
            count++;
        }
    }
    if (count === 0 || startIdx >= candles.length) return out;
    let adx = adxSum / count;
    out[startIdx] = adx;
    for (let i = startIdx + 1; i < candles.length; i++) {
        if (dx[i] !== null) {
            adx = (adx * (period - 1) + dx[i]) / period;
            out[i] = adx;
        }
    }
    return out;
}

/**
 * RVOL = Current Candle Volume / Average Volume of Previous 20 Candles
 * Includes optional time-of-day adjustment when intraday timestamps have matching prior-day bars.
 */
export function calcRVOL(candles, idx = candles.length - 1, lookback = 20) {
    if (idx < lookback || idx >= candles.length) return 1;
    const currVol = candles[idx].volume || 0;
    let sum = 0;
    for (let i = idx - lookback; i < idx; i++) {
        sum += candles[i].volume || 0;
    }
    const avg20 = sum / lookback;
    const rawRvol = avg20 > 0 ? currVol / avg20 : 1;

    // Time-of-day adjustment: check same HH:MM on previous sessions if available
    const currDate = new Date(candles[idx].time * 1000);
    const currHHMM = `${currDate.getUTCHours()}:${currDate.getUTCMinutes()}`;
    const currDay = currDate.toISOString().slice(0, 10);
    const todVols = [];
    for (let i = 0; i < idx; i++) {
        const d = new Date(candles[i].time * 1000);
        if (d.toISOString().slice(0, 10) !== currDay && `${d.getUTCHours()}:${d.getUTCMinutes()}` === currHHMM) {
            if (candles[i].volume > 0) todVols.push(candles[i].volume);
        }
    }
    if (todVols.length >= 2) {
        const todAvg = todVols.reduce((a, b) => a + b, 0) / todVols.length;
        const todRvol = todAvg > 0 ? currVol / todAvg : rawRvol;
        return Number(((rawRvol * 0.6 + todRvol * 0.4)).toFixed(2));
    }

    return Number(rawRvol.toFixed(2));
}

// ==================== OPTION CONTRACT SELECTION ====================

export function selectBestOptionContract(optionChain, direction, config = DEFAULT_MOMENTUM_CONFIG) {
    if (!optionChain || !Array.isArray(optionChain.strikes) || optionChain.strikes.length === 0) {
        return null;
    }

    const spot = optionChain.spotPrice;
    const isCE = direction === 'CE';

    // Prefer ATM and 1-strike ITM
    const sortedByDist = [...optionChain.strikes].sort(
        (a, b) => Math.abs(a.strike - spot) - Math.abs(b.strike - spot)
    );

    const candidates = [];
    for (const row of sortedByDist.slice(0, 6)) {
        const opt = isCE ? row.ce : row.pe;
        if (!opt) continue;

        const isATM = Math.abs(row.strike - spot) <= (optionChain.strikeStep || 50) * 0.6;
        const isITM = isCE ? row.strike <= spot : row.strike >= spot;
        if (!isATM && !isITM) continue; // Only ATM or ITM

        const spread = opt.ask > 0 && opt.bid > 0 ? opt.ask - opt.bid : 0;
        const spreadPct = opt.ltp > 0 ? (spread / opt.ltp) * 100 : 99;
        if (spreadPct > config.maxBidAskSpreadPct) continue;
        if ((opt.volume || 0) < config.minOptionVolume) continue;

        const absDelta = Math.abs(opt.delta || 0.5);
        const deltaFit = absDelta >= 0.42 && absDelta <= 0.72 ? 20 : 5;
        const liquidityScore = Math.min(40, (opt.volume / 10000)) + Math.max(0, 20 - spreadPct * 10);
        const momentumScore = (opt.changePct > 0 ? 15 : 0) + (isATM ? 10 : 6);

        candidates.push({
            strike: row.strike,
            expiry: optionChain.expiry,
            type: direction,
            moneyness: isATM ? 'ATM' : '1-ITM',
            ltp: opt.ltp,
            changePct: opt.changePct,
            volume: opt.volume,
            volumeChangePct: opt.volumeChangePct,
            oi: opt.oi,
            oiChange: opt.oiChange,
            iv: opt.iv,
            delta: opt.delta,
            bid: opt.bid,
            ask: opt.ask,
            spreadPct: Number(spreadPct.toFixed(2)),
            rankScore: deltaFit + liquidityScore + momentumScore
        });
    }

    candidates.sort((a, b) => b.rankScore - a.rankScore);
    return candidates[0] || null;
}

// ==================== MOMENTUM SCANNER & 100-PT SCORING ====================

export function evaluateOptionMomentum(symbol, candles, futuresData, optionChain, userConfig = {}) {
    const cfg = { ...DEFAULT_MOMENTUM_CONFIG, ...userConfig };
    const weights = { ...DEFAULT_MOMENTUM_CONFIG.weights, ...(userConfig.weights || {}) };

    if (!candles || candles.length < 55) {
        return null;
    }

    // Use completed candles only for confirmed signal evaluation
    const lastIdx = candles.length - 1;
    const curr = candles[lastIdx];
    const prev = candles[lastIdx - 1];

    const closes = candles.map(c => c.close);
    const volumes = candles.map(c => c.volume);

    const ema9Arr = calcEMA(closes, 9);
    const ema20Arr = calcEMA(closes, 20);
    const ema50Arr = calcEMA(closes, 50);
    const rsiArr = calcRSI(closes, 14);
    const atrArr = calcATR(candles, 14);
    const vwapArr = calcSessionVWAP(candles);
    const volSma20Arr = calcSMA(volumes, 20);
    const obvArr = calcOBV(candles);
    const mfiArr = calcMFI(candles, 14);
    const adxArr = calcADX(candles, 14);

    const ema9 = ema9Arr[lastIdx];
    const ema20 = ema20Arr[lastIdx];
    const ema50 = ema50Arr[lastIdx];
    const rsi = rsiArr[lastIdx] ?? 50;
    const atr = atrArr[lastIdx] || (curr.high - curr.low);
    const vwap = vwapArr[lastIdx] ?? curr.close;
    const volSma20 = volSma20Arr[lastIdx] || curr.volume;
    const obvRising = lastIdx >= 3 ? obvArr[lastIdx] > obvArr[lastIdx - 3] : false;
    const mfi = mfiArr[lastIdx] ?? 50;
    const adx = adxArr[lastIdx] ?? 20;
    const rvol = calcRVOL(candles, lastIdx, 20);
    const volSpikeRatio = volSma20 > 0 ? Number((curr.volume / volSma20).toFixed(2)) : 1;

    const range = Math.max(1e-6, curr.high - curr.low);
    const bullClosePos = (curr.close - curr.low) / range;
    const bearClosePos = (curr.high - curr.close) / range;

    // Recent swing high/low (excluding current candle)
    const recentSlice = candles.slice(Math.max(0, lastIdx - 12), lastIdx);
    const recentHigh = Math.max(...recentSlice.map(c => c.high));
    const recentLow = Math.min(...recentSlice.map(c => c.low));

    const bullBreakout = curr.close > prev.high || curr.close > recentHigh;
    const bearBreakdown = curr.close < prev.low || curr.close < recentLow;

    // Determine primary directional bias
    const isBullishBias = curr.close >= vwap && (ema9 ?? 0) >= (ema20 ?? 0);
    const isBearishBias = curr.close < vwap && (ema9 ?? 0) < (ema20 ?? 0);

    let direction = null;
    if (isBullishBias && rsi >= 50) direction = 'CE';
    else if (isBearishBias && rsi <= 50) direction = 'PE';
    else return null;

    const isCE = direction === 'CE';

    // Select optimal ATM / 1-ITM Option Contract
    const selectedOption = selectBestOptionContract(optionChain, direction, cfg);

    // ==================== 100-POINT SCORING ENGINE ====================
    let scoreVWAP = 0;
    if ((isCE && curr.close > vwap) || (!isCE && curr.close < vwap)) {
        scoreVWAP = weights.vwap;
    }

    let scoreEMA = 0;
    if (ema9 !== null && ema20 !== null) {
        if ((isCE && ema9 > ema20) || (!isCE && ema9 < ema20)) {
            scoreEMA += weights.emaTrend * 0.7;
            if (ema50 !== null && ((isCE && ema20 > ema50) || (!isCE && ema20 < ema50))) {
                scoreEMA += weights.emaTrend * 0.3;
            }
        }
    }

    let scoreRSI = 0;
    if (isCE && rsi >= cfg.rsiBullishMin) scoreRSI = weights.rsi;
    else if (!isCE && rsi <= cfg.rsiBearishMax) scoreRSI = weights.rsi;
    else if ((isCE && rsi >= 50) || (!isCE && rsi <= 50)) scoreRSI = weights.rsi * 0.5;

    let scoreRVOL = 0;
    if (rvol >= 3.0) scoreRVOL = weights.rvol;
    else if (rvol >= cfg.rvolThreshold) scoreRVOL = weights.rvol * 0.85;
    else if (rvol >= 1.5) scoreRVOL = weights.rvol * 0.5;

    let scoreBreakout = 0;
    if (isCE && bullBreakout && curr.close > curr.open && bullClosePos >= cfg.minCandleCloseStrength) {
        scoreBreakout = weights.breakout;
    } else if (!isCE && bearBreakdown && curr.close < curr.open && bearClosePos >= cfg.minCandleCloseStrength) {
        scoreBreakout = weights.breakout;
    } else if ((isCE && bullBreakout) || (!isCE && bearBreakdown)) {
        scoreBreakout = weights.breakout * 0.5;
    }

    // Futures OI Confirmation (Long Buildup / Short Covering for CE; Short Buildup / Long Unwinding for PE)
    let scoreFuturesOI = 0;
    const futRegime = futuresData?.buildupType || 'NEUTRAL';
    if (isCE && (futRegime === 'LONG_BUILDUP' || futRegime === 'SHORT_COVERING')) {
        scoreFuturesOI = futRegime === 'LONG_BUILDUP' ? weights.futuresOI : weights.futuresOI * 0.7;
    } else if (!isCE && (futRegime === 'SHORT_BUILDUP' || futRegime === 'LONG_UNWINDING')) {
        scoreFuturesOI = futRegime === 'SHORT_BUILDUP' ? weights.futuresOI : weights.futuresOI * 0.7;
    }

    // Option Premium Volume & Momentum
    let scoreOptionVol = 0;
    if (selectedOption) {
        if (selectedOption.volumeChangePct >= 50 && selectedOption.changePct > 0) {
            scoreOptionVol = weights.optionVolume;
        } else if (selectedOption.volume >= cfg.minOptionVolume && selectedOption.changePct > 0) {
            scoreOptionVol = weights.optionVolume * 0.6;
        }
    }

    // Option Chain OI & PCR Confirmation (never use OI alone; combine with price & PCR)
    let scoreOptionOI = 0;
    const pcr = optionChain?.pcr ?? 1.0;
    if (selectedOption) {
        if (isCE && pcr >= 1.05 && selectedOption.oiChange !== 0) {
            scoreOptionOI = weights.optionOI;
        } else if (!isCE && pcr <= 0.95 && selectedOption.oiChange !== 0) {
            scoreOptionOI = weights.optionOI;
        } else {
            scoreOptionOI = weights.optionOI * 0.5;
        }
    }

    const momentumScore = Math.round(
        scoreVWAP + scoreEMA + scoreRSI + scoreRVOL +
        scoreBreakout + scoreFuturesOI + scoreOptionVol + scoreOptionOI
    );

    let category = 'NO_TRADE';
    if (momentumScore >= cfg.minScoreStrong) category = 'STRONG_MOMENTUM';
    else if (momentumScore >= cfg.minScoreWatchlist) category = 'WATCHLIST';

    // ==================== ENTRY, STOP-LOSS & TARGETS ====================
    const underlyingEntry = Number(curr.close.toFixed(2));
    const underlyingSL = isCE
        ? Number(Math.max(curr.low, underlyingEntry - atr * 1.2).toFixed(2))
        : Number(Math.min(curr.high, underlyingEntry + atr * 1.2).toFixed(2));

    const underlyingRisk = Math.max(0.5, Math.abs(underlyingEntry - underlyingSL));
    const underlyingT1 = isCE
        ? Number((underlyingEntry + underlyingRisk * 1.5).toFixed(2))
        : Number((underlyingEntry - underlyingRisk * 1.5).toFixed(2));
    const underlyingT2 = isCE
        ? Number((underlyingEntry + underlyingRisk * 2.5).toFixed(2))
        : Number((underlyingEntry - underlyingRisk * 2.5).toFixed(2));

    const optionEntry = selectedOption ? selectedOption.ltp : 0;
    const optionSL = optionEntry > 0 ? Number((optionEntry * 0.80).toFixed(2)) : 0; // 20% option premium SL
    const optionT1 = optionEntry > 0 ? Number((optionEntry * 1.30).toFixed(2)) : 0; // +30% partial booking
    const optionT2 = optionEntry > 0 ? Number((optionEntry * 1.55).toFixed(2)) : 0; // +55% target

    const riskAmount = (cfg.tradingCapital * cfg.riskPerTradePct) / 100;
    const riskPerOptionUnit = Math.max(1, optionEntry - optionSL);
    const lotSize = optionChain?.lotSize || 1;
    const maxLotsByRisk = optionEntry > 0 ? Math.max(1, Math.floor(riskAmount / (riskPerOptionUnit * lotSize))) : 1;

    return {
        symbol,
        direction,
        category,
        momentumScore,
        timestamp: new Date(curr.time * 1000).toISOString(),
        underlyingPrice: underlyingEntry,
        underlyingSL,
        underlyingT1,
        underlyingT2,
        riskRewardRatio: '1:2.5',
        optionContract: selectedOption,
        optionEntry,
        optionSL,
        optionT1,
        optionT2,
        trailingSLRule: 'Trail SL to cost after T1 (+30%) & book 50% quantity',
        suggestedLots: maxLotsByRisk,
        lotSize,
        indicators: {
            rvol,
            volSpikeRatio,
            vwap: Number(vwap.toFixed(2)),
            ema9: ema9 !== null ? Number(ema9.toFixed(2)) : null,
            ema20: ema20 !== null ? Number(ema20.toFixed(2)) : null,
            ema50: ema50 !== null ? Number(ema50.toFixed(2)) : null,
            rsi14: Number(rsi.toFixed(1)),
            atr14: Number(atr.toFixed(2)),
            adx14: Number(adx.toFixed(1)),
            mfi14: Number(mfi.toFixed(1)),
            obvRising
        },
        futures: futuresData,
        pcr,
        scoreBreakdown: [
            { label: 'VWAP Confirmation', score: Math.round(scoreVWAP), max: weights.vwap },
            { label: 'EMA Trend (9/20/50)', score: Math.round(scoreEMA), max: weights.emaTrend },
            { label: 'RSI (14)', score: Math.round(scoreRSI), max: weights.rsi },
            { label: 'RVOL Breakout', score: Math.round(scoreRVOL), max: weights.rvol },
            { label: 'Price Breakout/Candle', score: Math.round(scoreBreakout), max: weights.breakout },
            { label: 'Futures OI', score: Math.round(scoreFuturesOI), max: weights.futuresOI },
            { label: 'Option Volume', score: Math.round(scoreOptionVol), max: weights.optionVolume },
            { label: 'Option OI & PCR', score: Math.round(scoreOptionOI), max: weights.optionOI }
        ],
        alertsTriggered: [
            rvol >= 2 ? `RVOL Spike (${rvol}x)` : null,
            volSpikeRatio >= 2 ? `Volume Surge (${volSpikeRatio}x SMA20)` : null,
            isCE && bullBreakout ? 'Price Breakout' : !isCE && bearBreakdown ? 'Price Breakdown' : null,
            scoreVWAP > 0 ? `VWAP ${isCE ? 'Breakout' : 'Breakdown'}` : null,
            scoreFuturesOI > 0 ? `Futures ${futRegime.replace('_', ' ')}` : null
        ].filter(Boolean)
    };
}
