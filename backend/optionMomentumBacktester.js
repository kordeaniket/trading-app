import { evaluateOptionMomentum, DEFAULT_MOMENTUM_CONFIG } from './optionMomentumEngine.js';
import { buildSimulatedDerivatives } from './nseOptionsProvider.js';

export const DEFAULT_OPTION_BT_PARAMS = {
    timeframe: '5m',
    minScore: 70,
    initialCapital: 100000,
    riskPerTradePct: 1.0,
    brokeragePerOrder: 20,   // Flat Rs. 20 per order (typical Indian discount broker)
    exchangeTxnPct: 0.08,    // STT + Exchange + SEBI + GST approx % on option turnover
    slippagePct: 0.15,       // Bid-ask slippage %
    maxHoldCandles: 12
};

export function runOptionMomentumBacktest(universeBundles, userParams = {}) {
    const params = { ...DEFAULT_OPTION_BT_PARAMS, ...userParams };
    const trades = [];

    for (const bundle of universeBundles) {
        const candles = bundle.candles || [];
        if (candles.length < 70) continue;

        let nextAllowedIdx = 55;
        for (let t = 55; t < candles.length - 2; t++) {
            if (t < nextAllowedIdx) continue;

            // Zero look-ahead: slice up to completed bar t
            const histCandles = candles.slice(0, t + 1);
            const { futuresData, optionChain } = buildSimulatedDerivatives(bundle.meta, histCandles);
            const signal = evaluateOptionMomentum(bundle.meta.symbol, histCandles, futuresData, optionChain, {
                ...DEFAULT_MOMENTUM_CONFIG,
                tradingCapital: params.initialCapital,
                riskPerTradePct: params.riskPerTradePct
            });

            if (!signal || signal.momentumScore < params.minScore || !signal.optionContract) {
                continue;
            }

            // Next-candle execution simulation
            const nextBar = candles[t + 1];
            const entryUnderlying = nextBar.open;
            const isCE = signal.direction === 'CE';
            const delta = Math.abs(signal.optionContract.delta || 0.5);
            const optEntry = signal.optionEntry * (1 + params.slippagePct / 100);
            const optSL = optEntry * 0.80;
            const optTarget = optEntry * 1.35;

            const lotSize = bundle.meta.lotSize || 1;
            const qty = Math.max(lotSize, signal.suggestedLots * lotSize);

            let exitIdx = Math.min(candles.length - 1, t + 1 + params.maxHoldCandles);
            let exitReason = 'TIME_EXIT';
            let optExit = optEntry;

            for (let k = t + 1; k <= exitIdx; k++) {
                const bar = candles[k];
                const estLowMove = isCE ? (bar.low - entryUnderlying) : (entryUnderlying - bar.high);
                const estHighMove = isCE ? (bar.high - entryUnderlying) : (entryUnderlying - bar.low);
                const simOptLow = Math.max(0.05, optEntry + estLowMove * delta);
                const simOptHigh = Math.max(0.05, optEntry + estHighMove * delta);

                if (simOptLow <= optSL) {
                    optExit = optSL * (1 - params.slippagePct / 100);
                    exitIdx = k;
                    exitReason = 'STOP_LOSS';
                    break;
                }
                if (simOptHigh >= optTarget) {
                    optExit = optTarget * (1 - params.slippagePct / 100);
                    exitIdx = k;
                    exitReason = 'TARGET_1';
                    break;
                }
                if (k === exitIdx) {
                    const closeMove = isCE ? (bar.close - entryUnderlying) : (entryUnderlying - bar.close);
                    optExit = Math.max(0.05, optEntry + closeMove * delta) * (1 - params.slippagePct / 100);
                }
            }

            const grossPnl = (optExit - optEntry) * qty;
            const turnover = (optEntry + optExit) * qty;
            const charges = params.brokeragePerOrder * 2 + (turnover * params.exchangeTxnPct) / 100;
            const netPnl = grossPnl - charges;

            trades.push({
                symbol: bundle.meta.symbol,
                direction: signal.direction,
                strike: signal.optionContract.strike,
                entryDate: new Date(nextBar.time * 1000).toISOString(),
                exitDate: new Date(candles[exitIdx].time * 1000).toISOString(),
                optEntry: Number(optEntry.toFixed(2)),
                optExit: Number(optExit.toFixed(2)),
                qty,
                charges: Number(charges.toFixed(2)),
                netPnl: Number(netPnl.toFixed(2)),
                exitReason,
                score: signal.momentumScore
            });

            nextAllowedIdx = exitIdx + 1;
        }
    }

    const totalTrades = trades.length;
    if (totalTrades === 0) {
        return {
            totalTrades: 0,
            winRate: 0,
            profitFactor: 0,
            maxDrawdownPct: 0,
            avgPnl: 0,
            expectancy: 0,
            totalNetPnl: 0,
            trades: []
        };
    }

    const wins = trades.filter(t => t.netPnl > 0);
    const losses = trades.filter(t => t.netPnl <= 0);
    const grossProfit = wins.reduce((s, t) => s + t.netPnl, 0);
    const grossLoss = Math.abs(losses.reduce((s, t) => s + t.netPnl, 0));
    const winRate = (wins.length / totalTrades) * 100;
    const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : (grossProfit > 0 ? 99.9 : 0);

    const avgWin = wins.length > 0 ? grossProfit / wins.length : 0;
    const avgLoss = losses.length > 0 ? grossLoss / losses.length : 0;
    const expectancy = (wins.length / totalTrades) * avgWin - (losses.length / totalTrades) * avgLoss;

    let equity = params.initialCapital;
    let peak = equity;
    let maxDD = 0;
    for (const tr of trades) {
        equity += tr.netPnl;
        if (equity > peak) peak = equity;
        const dd = peak > 0 ? ((peak - equity) / peak) * 100 : 0;
        if (dd > maxDD) maxDD = dd;
    }

    const totalNetPnl = trades.reduce((s, t) => s + t.netPnl, 0);

    return {
        totalTrades,
        winRate: Number(winRate.toFixed(1)),
        profitFactor: Number(profitFactor.toFixed(2)),
        maxDrawdownPct: Number(maxDD.toFixed(2)),
        avgPnl: Number((totalNetPnl / totalTrades).toFixed(2)),
        expectancy: Number(expectancy.toFixed(2)),
        totalNetPnl: Number(totalNetPnl.toFixed(2)),
        trades: trades.slice(-30).reverse()
    };
}
