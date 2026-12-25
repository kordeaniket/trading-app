import test from 'node:test';
import assert from 'node:assert/strict';
import {
    calcRVOL,
    calcSessionVWAP,
    calcMFI,
    calcOBV,
    calcADX,
    selectBestOptionContract,
    evaluateOptionMomentum
} from './optionMomentumEngine.js';
import { buildSimulatedDerivatives } from './nseOptionsProvider.js';
import { runOptionMomentumBacktest } from './optionMomentumBacktester.js';

function makeIntradayMomentumCandles(count = 70, bullish = true) {
    const start = 1735100100; // 09:15 IST-ish epoch
    const candles = [];
    let price = 2500;
    for (let i = 0; i < count; i++) {
        const isLast = i === count - 1;
        const step = bullish ? (isLast ? 18 : 2.5) : (isLast ? -18 : -2.5);
        const open = price;
        const close = price + step;
        const high = bullish ? (isLast ? close + 1 : Math.max(open, close) + 2) : Math.max(open, close) + 2;
        const low = bullish ? Math.min(open, close) - 2 : (isLast ? close - 1 : Math.min(open, close) - 2);
        const volume = isLast ? 450000 : 120000;
        candles.push({
            time: start + i * 300,
            open: Number(open.toFixed(2)),
            high: Number(high.toFixed(2)),
            low: Number(low.toFixed(2)),
            close: Number(close.toFixed(2)),
            volume
        });
        price = close;
    }
    return candles;
}

test('RVOL, VWAP, MFI, OBV, ADX calculate valid values', () => {
    const candles = makeIntradayMomentumCandles(65, true);
    const rvol = calcRVOL(candles, candles.length - 1, 20);
    assert.ok(rvol >= 3.0, `Expected RVOL >= 3.0 on spike candle, got ${rvol}`);

    const vwap = calcSessionVWAP(candles);
    assert.ok(vwap[vwap.length - 1] !== null && candles[candles.length - 1].close > vwap[vwap.length - 1]);

    const mfi = calcMFI(candles, 14);
    assert.ok(mfi[mfi.length - 1] > 50);

    const obv = calcOBV(candles);
    assert.ok(obv[obv.length - 1] > obv[0]);

    const adx = calcADX(candles, 14);
    assert.ok(adx[adx.length - 1] !== null);
});

test('Evaluates Strong CE Momentum Candidate & selects ATM/1-ITM CE option', () => {
    const candles = makeIntradayMomentumCandles(70, true);
    const meta = { symbol: 'RELIANCE', lotSize: 250, strikeStep: 20, isIndex: false };
    const { futuresData, optionChain } = buildSimulatedDerivatives(meta, candles);

    const sig = evaluateOptionMomentum('RELIANCE', candles, futuresData, optionChain);
    assert.ok(sig !== null);
    assert.equal(sig.direction, 'CE');
    assert.ok(sig.momentumScore >= 85, `Expected Strong Momentum >= 85, got ${sig.momentumScore}`);
    assert.equal(sig.category, 'STRONG_MOMENTUM');
    assert.ok(sig.optionContract !== null);
    assert.ok(['ATM', '1-ITM'].includes(sig.optionContract.moneyness));
    assert.ok(sig.optionT1 > sig.optionEntry && sig.optionSL < sig.optionEntry);
});

test('Evaluates Strong PE Momentum Candidate on bearish breakdown', () => {
    const candles = makeIntradayMomentumCandles(70, false);
    const meta = { symbol: 'RELIANCE', lotSize: 250, strikeStep: 20, isIndex: false };
    const { futuresData, optionChain } = buildSimulatedDerivatives(meta, candles);

    const sig = evaluateOptionMomentum('RELIANCE', candles, futuresData, optionChain);
    assert.ok(sig !== null);
    assert.equal(sig.direction, 'PE');
    assert.ok(sig.momentumScore >= 80, `Expected strong bearish score >= 80, got ${sig.momentumScore}`);
    assert.ok(sig.optionContract !== null);
});

test('Backtester simulates intraday trades with brokerage & slippage', () => {
    const candles = makeIntradayMomentumCandles(90, true);
    const meta = { symbol: 'NIFTY', lotSize: 75, strikeStep: 50, isIndex: true };
    const report = runOptionMomentumBacktest([{ meta, candles }], { minScore: 70 });
    assert.ok(report.totalTrades >= 1, 'Expected at least 1 backtest trade');
    assert.ok(report.trades[0].charges > 0, 'Expected brokerage & exchange charges');
});
