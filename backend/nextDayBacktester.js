/**
 * Date-Wise Next-Day Big Move Backtester (3-5 Years Walk-Forward + Holdout)
 * Hard Rules:
 * - Zero look-ahead bias: signal on D uses only bars[0..idxD].
 * - Entry is on D+1 Open, never D Close.
 * - If Stop and Target both fall in the same D+1 candle, assume Stop hit first.
 * - Reports Walk-Forward vs Final Holdout, Baselines (Random & High-ATR), and Survivorship Bias.
 */

import { NEXT_DAY_CONFIG, getClosingRegimeForDate } from './nextDayConfig.js';
import { evaluateNextDayCandidate } from './nextDayEngine.js';

function simulateNextDayTrade(candidate, nextBar, direction, cfg) {
    const atr = candidate.atr14 || (candidate.price * 0.02);
    const entry = nextBar.open;
    const stopMult = cfg.backtest.stopAtrMultiplier;
    const targetMult = cfg.backtest.targetAtrMultiplier;
    const costsPct = cfg.backtest.transactionCostPct;
    const slippagePct = cfg.backtest.slippagePct;

    let stop, target, rawExit, result;
    let mfePct = 0;
    let maePct = 0;

    if (direction === 'BULLISH') {
        stop = Number((entry - atr * stopMult).toFixed(2));
        target = Number((entry + atr * targetMult).toFixed(2));

        const stopHit = nextBar.low <= stop;
        const targetHit = nextBar.high >= target;

        // Hard Rule: If stop and target fall in same candle, assume stop hit first
        if (stopHit) {
            rawExit = stop;
            result = 'STOP_HIT';
        } else if (targetHit) {
            rawExit = target;
            result = 'TARGET_HIT';
        } else {
            rawExit = nextBar.close;
            result = rawExit > entry ? 'WIN_CLOSE' : 'LOSS_CLOSE';
        }

        mfePct = Number((((nextBar.high - entry) / entry) * 100).toFixed(2));
        maePct = Number((((nextBar.low - entry) / entry) * 100).toFixed(2));
    } else {
        stop = Number((entry + atr * stopMult).toFixed(2));
        target = Number((entry - atr * targetMult).toFixed(2));

        const stopHit = nextBar.high >= stop;
        const targetHit = nextBar.low <= target;

        // Hard Rule: If stop and target fall in same candle, assume stop hit first
        if (stopHit) {
            rawExit = stop;
            result = 'STOP_HIT';
        } else if (targetHit) {
            rawExit = target;
            result = 'TARGET_HIT';
        } else {
            rawExit = nextBar.close;
            result = rawExit < entry ? 'WIN_CLOSE' : 'LOSS_CLOSE';
        }

        mfePct = Number((((entry - nextBar.low) / entry) * 100).toFixed(2));
        maePct = Number((((entry - nextBar.high) / entry) * 100).toFixed(2));
    }

    const grossRetPct = direction === 'BULLISH'
        ? ((rawExit - entry) / entry) * 100
        : ((entry - rawExit) / entry) * 100;
    const netRetPct = Number((grossRetPct - costsPct - slippagePct).toFixed(2));

    const maxMoveAbs = Math.max(
        Math.abs((nextBar.high - entry) / entry) * 100,
        Math.abs((nextBar.low - entry) / entry) * 100
    );

    const tradeDate = nextBar.date || new Date(nextBar.time * 1000).toISOString().slice(0, 10);

    return {
        signalDate: candidate.signalDate,
        tradeDate,
        year: tradeDate.slice(0, 4),
        closingRegime: getClosingRegimeForDate(candidate.signalDate),
        symbol: candidate.symbol,
        direction,
        bullishScore: candidate.bullishScore,
        bearishScore: candidate.bearishScore,
        volatilityScore: candidate.volatilityScore,
        entry: Number(entry.toFixed(2)),
        stop,
        target,
        open: Number(nextBar.open.toFixed(2)),
        high: Number(nextBar.high.toFixed(2)),
        low: Number(nextBar.low.toFixed(2)),
        close: Number(nextBar.close.toFixed(2)),
        returnPct: netRetPct,
        mfePct,
        maePct,
        hit2Pct: maxMoveAbs >= 2,
        hit3Pct: maxMoveAbs >= 3,
        hit5Pct: maxMoveAbs >= 5,
        costsPct,
        slippagePct,
        result
    };
}

function summarizeTrades(trades) {
    if (!trades || trades.length === 0) {
        return {
            totalTrades: 0,
            hitRatePct: 0,
            precisionPct: 0,
            falsePositivePct: 0,
            bullishAccuracyPct: 0,
            bearishAccuracyPct: 0,
            avgReturnPct: 0,
            maxDrawdownPct: 0,
            hit2PctRate: 0,
            hit3PctRate: 0,
            hit5PctRate: 0,
            avgMfePct: 0,
            avgMaePct: 0
        };
    }

    const wins = trades.filter(t => t.returnPct > 0);
    const bullTrades = trades.filter(t => t.direction === 'BULLISH');
    const bearTrades = trades.filter(t => t.direction === 'BEARISH');
    const bullWins = bullTrades.filter(t => t.returnPct > 0);
    const bearWins = bearTrades.filter(t => t.returnPct > 0);

    let equity = 100;
    let peak = 100;
    let maxDD = 0;
    for (const t of trades) {
        equity *= 1 + t.returnPct / 100;
        if (equity > peak) peak = equity;
        const dd = ((peak - equity) / peak) * 100;
        if (dd > maxDD) maxDD = dd;
    }

    const n = trades.length;
    const hitRate = (wins.length / n) * 100;
    return {
        totalTrades: n,
        hitRatePct: Number(hitRate.toFixed(1)),
        precisionPct: Number(hitRate.toFixed(1)),
        falsePositivePct: Number((100 - hitRate).toFixed(1)),
        bullishAccuracyPct: bullTrades.length > 0 ? Number(((bullWins.length / bullTrades.length) * 100).toFixed(1)) : 0,
        bearishAccuracyPct: bearTrades.length > 0 ? Number(((bearWins.length / bearTrades.length) * 100).toFixed(1)) : 0,
        avgReturnPct: Number((trades.reduce((s, t) => s + t.returnPct, 0) / n).toFixed(2)),
        maxDrawdownPct: Number(maxDD.toFixed(2)),
        hit2PctRate: Number(((trades.filter(t => t.hit2Pct).length / n) * 100).toFixed(1)),
        hit3PctRate: Number(((trades.filter(t => t.hit3Pct).length / n) * 100).toFixed(1)),
        hit5PctRate: Number(((trades.filter(t => t.hit5Pct).length / n) * 100).toFixed(1)),
        avgMfePct: Number((trades.reduce((s, t) => s + t.mfePct, 0) / n).toFixed(2)),
        avgMaePct: Number((trades.reduce((s, t) => s + t.maePct, 0) / n).toFixed(2))
    };
}

export function runDateWiseNextDayBacktest(universeData, benchmarkCandles = [], options = {}) {
    const cfg = NEXT_DAY_CONFIG;
    const minBars = cfg.minHistoryBars;
    const sampleStep = Math.max(1, Number(options.sampleStep) || 3);
    const minScore = Number(options.minScore) || 35;

    // Build date index across all stocks
    const dateSet = new Set();
    const stockMaps = universeData.map(u => {
        const dateIdx = new Map();
        u.candles.forEach((c, idx) => {
            const d = c.date || new Date(c.time * 1000).toISOString().slice(0, 10);
            dateIdx.set(d, idx);
            dateSet.add(d);
        });
        return { symbol: u.symbol, isFno: u.isFno, sector: u.sector, candles: u.candles, dateIdx };
    });

    const allDates = Array.from(dateSet).sort();
    const startIdx = Math.min(minBars, Math.max(0, allDates.length - 30));

    const top5Trades = [];
    const top10Trades = [];
    const randomBaselineTrades = [];
    const highAtrBaselineTrades = [];

    for (let di = startIdx; di < allDates.length - 1; di += sampleStep) {
        const dateD = allDates[di];
        const nextDate = allDates[di + 1];
        const benchHist = benchmarkCandles.filter(b => {
            const bd = b.date || new Date(b.time * 1000).toISOString().slice(0, 10);
            return bd <= dateD;
        });

        const dayCandidates = [];
        for (const st of stockMaps) {
            const idxD = st.dateIdx.get(dateD);
            const idxNext = st.dateIdx.get(nextDate);
            if (idxD === undefined || idxNext === undefined || idxD < minBars) continue;

            // Strict zero look-ahead slice: [0 .. idxD]
            const slice = st.candles.slice(0, idxD + 1);
            const ev = evaluateNextDayCandidate(slice, benchHist, {
                symbol: st.symbol,
                isFno: st.isFno,
                sector: st.sector
            }, cfg);
            if (!ev) continue;

            const nextBar = st.candles[idxNext];
            const dir = ev.bullishScore >= ev.bearishScore ? 'BULLISH' : 'BEARISH';
            const activeScore = Math.max(ev.bullishScore, ev.bearishScore);
            dayCandidates.push({ ev, nextBar, dir, activeScore, atrPct: ev.atr14 ? (ev.atr14 / ev.price) * 100 : 0 });
        }

        if (dayCandidates.length === 0) continue;

        // Model Top 5 & Top 10
        const qualified = [...dayCandidates]
            .filter(x => x.activeScore >= minScore)
            .sort((a, b) => b.activeScore - a.activeScore);

        qualified.slice(0, 5).forEach(x => top5Trades.push(simulateNextDayTrade(x.ev, x.nextBar, x.dir, cfg)));
        qualified.slice(0, 10).forEach(x => top10Trades.push(simulateNextDayTrade(x.ev, x.nextBar, x.dir, cfg)));

        // Baseline 1: Simple High-ATR Ranking (Top 5)
        const highAtr = [...dayCandidates].sort((a, b) => b.atrPct - a.atrPct).slice(0, 5);
        highAtr.forEach(x => highAtrBaselineTrades.push(simulateNextDayTrade(x.ev, x.nextBar, 'BULLISH', cfg)));

        // Baseline 2: Deterministic Pseudo-Random Picks (5 stocks)
        const stride = Math.max(1, Math.floor(dayCandidates.length / 5));
        for (let k = 0; k < Math.min(5, dayCandidates.length); k++) {
            const pick = dayCandidates[(di + k * stride) % dayCandidates.length];
            randomBaselineTrades.push(simulateNextDayTrade(pick.ev, pick.nextBar, 'BULLISH', cfg));
        }
    }

    // Split Top 10 chronologically into Walk-Forward (first 80%) and Holdout (last 20%)
    const splitIdx = Math.floor(top10Trades.length * (1 - cfg.backtest.holdoutRatio));
    const walkForwardTrades = top10Trades.slice(0, splitIdx);
    const holdoutTrades = top10Trades.slice(splitIdx);

    // Breakdown by Year & Market Regime
    const byYear = {};
    const byRegime = {};
    for (const t of top10Trades) {
        if (!byYear[t.year]) byYear[t.year] = [];
        byYear[t.year].push(t);
        if (!byRegime[t.closingRegime]) byRegime[t.closingRegime] = [];
        byRegime[t.closingRegime].push(t);
    }

    return {
        configVersion: cfg.version,
        survivorshipBiasWarning: 'Backtest uses current NSE NIFTY 50/500/F&O constituent symbols; historical delisted/removed members are not included.',
        dateRange: {
            start: allDates[startIdx] || null,
            end: allDates[allDates.length - 1] || null,
            evaluatedDates: Math.floor((allDates.length - 1 - startIdx) / sampleStep)
        },
        top5Summary: summarizeTrades(top5Trades),
        top10Summary: summarizeTrades(top10Trades),
        walkForwardSummary: summarizeTrades(walkForwardTrades),
        holdoutSummary: summarizeTrades(holdoutTrades),
        baselines: {
            randomPicks: summarizeTrades(randomBaselineTrades),
            highAtrRanking: summarizeTrades(highAtrBaselineTrades)
        },
        byYear: Object.fromEntries(Object.entries(byYear).map(([y, list]) => [y, summarizeTrades(list)])),
        byRegime: Object.fromEntries(Object.entries(byRegime).map(([r, list]) => [r, summarizeTrades(list)])),
        trades: top10Trades.slice(-300).reverse()
    };
}
