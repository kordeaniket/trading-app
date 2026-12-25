import { detectCupAndHandle, analyzeBenchmarkRegime } from './cupHandleEngine.js';

export const DEFAULT_BACKTEST_PARAMS = {
    timeframe: '1d',
    entryMode: 'breakout_close', // 'breakout_close' | 'retest'
    useVolumeFilter: true,
    useMarketFilter: true,
    cupDepthMode: 'strict',      // 'strict' (12-33) | 'relaxed' (10-40)
    handleDepthMode: 'shallow',  // 'shallow' (<=12) | 'deeper' (<=16)
    minScore: 65,
    maxHoldBars: 40,
    transactionCostPct: 0.05,    // 0.05% per side
    slippagePct: 0.05,           // 0.05% per side
    initialCapital: 100000,
    riskPerTradePct: 1.0
};

function computeMetricsFromTrades(trades, totalBars, initialCapital, barsPerYear = 252) {
    if (!trades || trades.length === 0) {
        return {
            totalTrades: 0,
            winRate: 0,
            profitFactor: 0,
            expectancy: 0,
            maxDrawdownPct: 0,
            avgR: 0,
            medianR: 0,
            avgWinPct: 0,
            avgLossPct: 0,
            falseBreakoutPct: 0,
            maxConsecutiveLosses: 0,
            annualReturnPct: 0,
            exposurePct: 0,
            winRate95CI: [0, 0],
            regimePerformance: {
                BULLISH: { trades: 0, winRate: 0, avgR: 0 },
                NEUTRAL: { trades: 0, winRate: 0, avgR: 0 },
                BEARISH: { trades: 0, winRate: 0, avgR: 0 }
            }
        };
    }

    const wins = trades.filter(t => t.pnl > 0);
    const losses = trades.filter(t => t.pnl <= 0);
    const winRateDec = wins.length / trades.length;
    const lossRateDec = 1 - winRateDec;

    const grossProfit = wins.reduce((s, t) => s + t.pnl, 0);
    const grossLoss = Math.abs(losses.reduce((s, t) => s + t.pnl, 0));
    const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : (grossProfit > 0 ? 99.9 : 0);

    const avgWin = wins.length > 0 ? grossProfit / wins.length : 0;
    const avgLoss = losses.length > 0 ? grossLoss / losses.length : 0;
    const expectancy = winRateDec * avgWin - lossRateDec * avgLoss;

    const avgWinPct = wins.length > 0 ? wins.reduce((s, t) => s + t.returnPct, 0) / wins.length : 0;
    const avgLossPct = losses.length > 0 ? losses.reduce((s, t) => s + t.returnPct, 0) / losses.length : 0;

    const rValues = trades.map(t => t.rMultiple).sort((a, b) => a - b);
    const avgR = rValues.reduce((a, b) => a + b, 0) / rValues.length;
    const mid = Math.floor(rValues.length / 2);
    const medianR = rValues.length % 2 === 0 ? (rValues[mid - 1] + rValues[mid]) / 2 : rValues[mid];

    // Equity curve & Max Drawdown
    let equity = initialCapital;
    let peak = initialCapital;
    let maxDD = 0;
    let consecLoss = 0;
    let maxConsecLoss = 0;
    let heldBars = 0;

    for (const t of trades) {
        equity += t.pnl;
        if (equity > peak) peak = equity;
        const dd = peak > 0 ? ((peak - equity) / peak) * 100 : 0;
        if (dd > maxDD) maxDD = dd;

        if (t.pnl <= 0) {
            consecLoss++;
            if (consecLoss > maxConsecLoss) maxConsecLoss = consecLoss;
        } else {
            consecLoss = 0;
        }
        heldBars += t.barsHeld;
    }

    const totalReturnDec = (equity - initialCapital) / initialCapital;
    const years = Math.max(0.1, totalBars / barsPerYear);
    const annualReturnPct = (Math.pow(Math.max(0.01, 1 + totalReturnDec), 1 / years) - 1) * 100;
    const exposurePct = totalBars > 0 ? Math.min(100, (heldBars / totalBars) * 100) : 0;
    const falseBreakoutPct = (trades.filter(t => t.falseBreakout).length / trades.length) * 100;

    // 95% Wilson/normal approximation confidence interval for win rate
    const se = Math.sqrt((winRateDec * (1 - winRateDec)) / trades.length);
    const ciLow = Math.max(0, (winRateDec - 1.96 * se) * 100);
    const ciHigh = Math.min(100, (winRateDec + 1.96 * se) * 100);

    // Regime breakdown
    const regimePerformance = {};
    for (const reg of ['BULLISH', 'NEUTRAL', 'BEARISH']) {
        const rt = trades.filter(t => t.regime === reg);
        const rw = rt.filter(t => t.pnl > 0).length;
        regimePerformance[reg] = {
            trades: rt.length,
            winRate: rt.length > 0 ? Number(((rw / rt.length) * 100).toFixed(1)) : 0,
            avgR: rt.length > 0 ? Number((rt.reduce((s, x) => s + x.rMultiple, 0) / rt.length).toFixed(2)) : 0
        };
    }

    return {
        totalTrades: trades.length,
        winRate: Number((winRateDec * 100).toFixed(1)),
        profitFactor: Number(profitFactor.toFixed(2)),
        expectancy: Number(expectancy.toFixed(2)),
        maxDrawdownPct: Number(maxDD.toFixed(2)),
        avgR: Number(avgR.toFixed(2)),
        medianR: Number(medianR.toFixed(2)),
        avgWinPct: Number(avgWinPct.toFixed(2)),
        avgLossPct: Number(avgLossPct.toFixed(2)),
        falseBreakoutPct: Number(falseBreakoutPct.toFixed(1)),
        maxConsecutiveLosses: maxConsecLoss,
        annualReturnPct: Number(annualReturnPct.toFixed(2)),
        exposurePct: Number(exposurePct.toFixed(1)),
        winRate95CI: [Number(ciLow.toFixed(1)), Number(ciHigh.toFixed(1))],
        regimePerformance
    };
}

export function simulateStockBacktest(stockCandles, benchmarkCandles = [], userParams = {}, symbol = 'STOCK') {
    const params = { ...DEFAULT_BACKTEST_PARAMS, ...userParams };
    const is8Y = params.timeframe === '8y';
    const isWeekly = params.timeframe === '1wk';
    const isMonthly = params.timeframe === '1mo';
    const minWarmup = is8Y ? 300 : isMonthly ? 105 : isWeekly ? 420 : 225;
    const step = is8Y ? 5 : 1;

    if (!stockCandles || stockCandles.length < minWarmup + 20) {
        return { trades: [], barsEvaluated: 0 };
    }

    const engineOptions = {
        timeframe: params.timeframe,
        includeProvisional: true, // At bar t, slice(0, t+1) represents completed bar t
        relaxedCupDepthMin: params.cupDepthMode === 'strict' ? 12 : 10,
        relaxedCupDepthMax: params.cupDepthMode === 'strict' ? 33 : 40,
        maxHandleRetracePct: params.handleDepthMode === 'shallow' ? 12 : 16
    };

    const trades = [];
    let nextAllowedIdx = minWarmup;

    for (let t = minWarmup; t < stockCandles.length - 2; t += step) {
        if (t < nextAllowedIdx) continue;

        // STRICT ZERO LOOK-AHEAD: pass only candles up to index t
        const histStock = stockCandles.slice(0, t + 1);
        const currTime = stockCandles[t].time;
        const histBench = benchmarkCandles.filter(b => b.time <= currTime);

        const detection = detectCupAndHandle(histStock, histBench, engineOptions);

        const targetStatusMatch =
            params.entryMode === 'retest'
                ? detection.status === 'Breakout Retest'
                : detection.status === 'Confirmed Breakout' ||
                  detection.status === 'Breakout Confirmed' ||
                  detection.status === 'Breakout Retest';

        if (!targetStatusMatch) continue;
        if (detection.qualityScore < params.minScore) continue;
        if (params.useVolumeFilter && detection.breakout?.breakoutVolumeRatio < 1.3) continue;
        if (params.useMarketFilter && detection.indicators?.marketRegime === 'BEARISH') continue;

        const nextBar = stockCandles[t + 1];
        const costSlip = (params.transactionCostPct + params.slippagePct) / 100;
        const entryPrice = nextBar.open * (1 + costSlip);
        const stopLoss = detection.tradePlan.stopLoss;
        const target1 = detection.tradePlan.target1;

        const riskPerShare = entryPrice - stopLoss;
        if (riskPerShare <= 0) continue;

        const riskBudget = (params.initialCapital * params.riskPerTradePct) / 100;
        const qty = Math.max(1, Math.floor(riskBudget / riskPerShare));

        // Walk forward from t+1 to find exit (stop-loss, target1, or maxHoldBars)
        let exitIdx = Math.min(stockCandles.length - 1, t + 1 + params.maxHoldBars);
        let exitPrice = stockCandles[exitIdx].close * (1 - costSlip);
        let exitReason = 'TIME_EXIT';
        let falseBreakout = false;

        for (let k = t + 1; k <= exitIdx; k++) {
            const bar = stockCandles[k];
            // Conservative intra-bar order: check stop-loss first
            if (bar.low <= stopLoss) {
                exitIdx = k;
                exitPrice = Math.min(bar.open, stopLoss) * (1 - costSlip);
                exitReason = 'STOP_LOSS';
                if (k - (t + 1) <= 10) falseBreakout = true;
                break;
            }
            if (bar.high >= target1) {
                exitIdx = k;
                exitPrice = Math.max(bar.open, target1) * (1 - costSlip);
                exitReason = 'TARGET_1';
                break;
            }
        }

        const pnl = (exitPrice - entryPrice) * qty;
        const returnPct = ((exitPrice - entryPrice) / entryPrice) * 100;
        const rMultiple = (exitPrice - entryPrice) / riskPerShare;
        const regime = analyzeBenchmarkRegime(histBench).regime;

        trades.push({
            symbol,
            entryIdx: t + 1,
            exitIdx,
            entryDate: new Date(nextBar.time * 1000).toISOString().slice(0, 10),
            exitDate: new Date(stockCandles[exitIdx].time * 1000).toISOString().slice(0, 10),
            entryPrice: Number(entryPrice.toFixed(2)),
            exitPrice: Number(exitPrice.toFixed(2)),
            stopLoss: Number(stopLoss.toFixed(2)),
            target1: Number(target1.toFixed(2)),
            qty,
            pnl: Number(pnl.toFixed(2)),
            returnPct: Number(returnPct.toFixed(2)),
            rMultiple: Number(rMultiple.toFixed(2)),
            barsHeld: Math.max(1, exitIdx - (t + 1)),
            exitReason,
            falseBreakout,
            regime,
            qualityScore: detection.qualityScore
        });

        nextAllowedIdx = exitIdx + 1;
    }

    return {
        trades,
        barsEvaluated: Math.max(0, stockCandles.length - minWarmup)
    };
}

export function runUniverseBacktest(universeData, benchmarkCandles, userParams = {}) {
    const params = { ...DEFAULT_BACKTEST_PARAMS, ...userParams };
    const barsPerYear = params.timeframe === '1mo' ? 12 : params.timeframe === '1wk' ? 52 : 252;

    const allTrades = [];
    let totalBars = 0;

    for (const item of universeData) {
        const res = simulateStockBacktest(item.candles, benchmarkCandles, params, item.symbol);
        allTrades.push(...res.trades);
        totalBars = Math.max(totalBars, res.barsEvaluated);
    }

    allTrades.sort((a, b) => a.entryDate.localeCompare(b.entryDate));

    // Split into Train (50%), Validation (25%), Out-of-Sample (25%) by trade chronology
    const n = allTrades.length;
    const trainEnd = Math.floor(n * 0.5);
    const valEnd = Math.floor(n * 0.75);

    const trainTrades = allTrades.slice(0, trainEnd);
    const valTrades = allTrades.slice(trainEnd, valEnd);
    const oosTrades = allTrades.slice(valEnd);

    // 3-fold Walk-Forward slices across timeline
    const wfSize = Math.floor(n / 3);
    const walkForward = [0, 1, 2].map((fold) => {
        const slice = fold === 2 ? allTrades.slice(fold * wfSize) : allTrades.slice(fold * wfSize, (fold + 1) * wfSize);
        return {
            fold: fold + 1,
            ...computeMetricsFromTrades(slice, Math.max(1, Math.floor(totalBars / 3)), params.initialCapital, barsPerYear)
        };
    });

    return {
        params,
        overall: computeMetricsFromTrades(allTrades, totalBars, params.initialCapital, barsPerYear),
        splits: {
            training: computeMetricsFromTrades(trainTrades, Math.max(1, Math.floor(totalBars * 0.5)), params.initialCapital, barsPerYear),
            validation: computeMetricsFromTrades(valTrades, Math.max(1, Math.floor(totalBars * 0.25)), params.initialCapital, barsPerYear),
            outOfSample: computeMetricsFromTrades(oosTrades, Math.max(1, Math.floor(totalBars * 0.25)), params.initialCapital, barsPerYear)
        },
        walkForward,
        recentTrades: allTrades.slice(-25).reverse()
    };
}
