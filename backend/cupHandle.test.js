import test from 'node:test';
import assert from 'node:assert/strict';
import {
    calcSMAArray,
    calcEMAArray,
    calcRSIArray,
    calcMACDArray,
    calcATRArray,
    calcOBVArray,
    calcCMFArray,
    calcRVOL,
    aggregateDailyToWeekly,
    fitQuadraticRegression,
    analyzeBenchmarkRegime,
    computeRelativeStrength,
    detectCupAndHandle
} from './cupHandleEngine.js';
import { simulateStockBacktest } from './cupHandleBacktester.js';

function makeSyntheticCandles(prices, baseVol = 250000, startEpoch = 1700000000) {
    return prices.map((close, idx) => ({
        time: startEpoch + idx * 86400,
        open: Number((close * 0.995).toFixed(2)),
        high: Number((close * 1.01).toFixed(2)),
        low: Number((close * 0.99).toFixed(2)),
        close: Number(close.toFixed(2)),
        volume: baseVol
    }));
}

test('SMA, EMA, RSI, MACD, ATR handle insufficient history safely', () => {
    assert.deepEqual(calcSMAArray([10, 20], 5), [null, null]);
    assert.deepEqual(calcEMAArray([10, 20], 5), [null, null]);
    assert.deepEqual(calcRSIArray([10, 20, 30], 14), [null, null, null]);
    const macd = calcMACDArray([10, 20, 30]);
    assert.equal(macd.macdLine[2], null);
    assert.deepEqual(calcATRArray(makeSyntheticCandles([10, 11]), 14), [null, null]);
});

test('Quadratic regression distinguishes smooth U-shape from V-shape', () => {
    // Smooth parabola y = x^2 (U-shape: normalized [1 ... 0 ... 1])
    const uPts = [];
    for (let i = 0; i < 41; i++) {
        const x = (2 * i) / 40 - 1;
        uPts.push(x * x);
    }
    const uReg = fitQuadraticRegression(uPts);
    assert.ok(uReg.a > 0.9, `Expected positive curvature a > 0.9, got ${uReg.a}`);
    assert.ok(uReg.r2 > 0.98, `Expected R^2 > 0.98, got ${uReg.r2}`);

    // Sharp V-shape
    const vPts = [];
    for (let i = 0; i < 41; i++) {
        vPts.push(Math.abs((2 * i) / 40 - 1));
    }
    const vReg = fitQuadraticRegression(vPts);
    assert.ok(vReg.r2 < uReg.r2, 'V-shape should have lower quadratic R^2 than smooth parabola');
});

test('Relative strength aligns matching trading dates and detects outperformance', () => {
    const stock = makeSyntheticCandles(Array.from({ length: 30 }, (_, i) => 100 + i * 2));
    const bench = makeSyntheticCandles(Array.from({ length: 30 }, (_, i) => 100 + i * 0.5));
    const rs20 = computeRelativeStrength(stock, bench, 20);
    assert.ok(rs20 !== null && rs20 > 0, `Expected positive RS20, got ${rs20}`);

    const regime = analyzeBenchmarkRegime(
        makeSyntheticCandles(Array.from({ length: 210 }, (_, i) => 100 + i * 0.5))
    );
    assert.equal(regime.regime, 'BULLISH');
});

test('Detects valid Cup & Handle Breakout Confirmed with 100-pt score and Trade Plan', () => {
    const prices = [];
    // 1. 180-bar prior uptrend from 70 -> 130
    for (let i = 0; i < 180; i++) {
        prices.push(70 + (60 * i) / 179);
    }
    // 2. Smooth 60-bar U-shaped cup: 130 -> 100 (~23% depth) -> 130
    for (let i = 0; i < 60; i++) {
        const x = (2 * i) / 59 - 1;
        prices.push(100 + 30 * (x * x));
    }
    // 3. 10-bar tight handle: 129 -> 126.5 (~8% retracement of cup) -> 129
    const handle = [129, 128.5, 128, 127.5, 127, 126.5, 127, 127.8, 128.5, 129.2];
    prices.push(...handle);

    const candles = makeSyntheticCandles(prices, 250000);
    // Contract handle volume
    for (let i = candles.length - 10; i < candles.length; i++) {
        candles[i].volume = 120000;
    }

    // Add strong breakout candle + 1 extra incomplete candle (since completed candles exclude last)
    const lastTime = candles[candles.length - 1].time;
    candles.push({
        time: lastTime + 86400,
        open: 129.5,
        high: 134.5,
        low: 129.2,
        close: 134.0,
        volume: 600000
    });
    candles.push({
        time: lastTime + 2 * 86400,
        open: 134.0,
        high: 135.0,
        low: 133.5,
        close: 134.5,
        volume: 200000
    });

    const bench = makeSyntheticCandles(
        Array.from({ length: candles.length }, (_, i) => 1000 + i * 1.2),
        1000000,
        candles[0].time
    );

    const res = detectCupAndHandle(candles, bench, { timeframe: '1d' });
    assert.equal(res.status, 'Breakout Confirmed');
    assert.ok(res.qualityScore >= 70, `Expected Good/Excellent score >= 70, got ${res.qualityScore}`);
    assert.ok(res.tradePlan.target1 > res.tradePlan.entryPrice);
    assert.ok(res.tradePlan.stopLoss < res.tradePlan.entryPrice);
    assert.ok(res.tradePlan.rewardRiskRatio >= 1.5);
    assert.ok(res.tradePlan.quantity > 0);
});

test('Rejects V-shaped cup and detects False Breakout', () => {
    const prices = [];
    for (let i = 0; i < 180; i++) prices.push(80 + (40 * i) / 179);
    // Sharp V-shape: sudden 2-bar crash and 2-bar spike
    for (let i = 0; i < 18; i++) prices.push(120);
    prices.push(104, 90, 105, 120);
    for (let i = 0; i < 18; i++) prices.push(120);
    // Handle
    prices.push(119, 118, 117.5, 118, 118.5, 119);
    // Extra candle
    prices.push(119);

    const candles = makeSyntheticCandles(prices, 250000);
    const res = detectCupAndHandle(candles, [], { timeframe: '1d' });
    assert.ok(
        res.status === 'Invalidated Pattern' || res.status === 'No Pattern' || res.classification === 'Reject',
        `Expected V-shape rejection, got status=${res.status}, tier=${res.classification}`
    );
});

test('Backtester executes with zero look-ahead bias and computes valid metrics', () => {
    const prices = [];
    for (let i = 0; i < 180; i++) prices.push(70 + (60 * i) / 179);
    for (let i = 0; i < 60; i++) {
        const x = (2 * i) / 59 - 1;
        prices.push(100 + 30 * (x * x));
    }
    prices.push(129, 128.5, 128, 127.5, 127, 126.5, 127, 127.8, 128.5, 129.2);
    const candles = makeSyntheticCandles(prices, 250000);
    for (let i = candles.length - 10; i < candles.length; i++) candles[i].volume = 120000;

    // Breakout bar + 15 profitable follow-through bars
    const t0 = candles[candles.length - 1].time;
    candles.push({ time: t0 + 86400, open: 129.5, high: 134.5, low: 129.2, close: 134.0, volume: 650000 });
    for (let k = 2; k <= 18; k++) {
        candles.push({
            time: t0 + k * 86400,
            open: 134 + k * 2,
            high: 136 + k * 2,
            low: 133 + k * 2,
            close: 135 + k * 2,
            volume: 300000
        });
    }

    const bench = makeSyntheticCandles(
        Array.from({ length: candles.length }, (_, i) => 1000 + i * 1.2),
        1000000,
        candles[0].time
    );

    const sim = simulateStockBacktest(candles, bench, { timeframe: '1d', minScore: 60 }, 'TEST');
    assert.ok(sim.trades.length >= 1, 'Expected at least 1 simulated trade');
    assert.ok(sim.trades[0].entryIdx > 240, 'Entry must occur on next session after breakout');
});

test('Detects 10-year Monthly (1mo) Cup & Handle with Large Handle Volume', () => {
    const prices = [];
    // 1. 12-bar prior uptrend
    for (let i = 0; i < 12; i++) prices.push(50 + (50 * i) / 11);
    // 2. 120-month (10-year) U-shaped cup: 100 -> 72 (28% depth) -> 100
    for (let i = 0; i < 120; i++) {
        const x = (2 * i) / 119 - 1;
        prices.push(72 + 28 * (x * x));
    }
    // 3. 6-month handle: 99 -> 94 -> 99
    prices.push(99, 97, 94.5, 95.5, 97.5, 99.2);

    const candles = prices.map((close, idx) => ({
        time: 1000000000 + idx * 2592000,
        open: Number((close * 0.99).toFixed(2)),
        high: Number((close * 1.01).toFixed(2)),
        low: Number((close * 0.99).toFixed(2)),
        close: Number(close.toFixed(2)),
        volume: 500000
    }));

    // Large handle volume (2.2x normal)
    for (let i = candles.length - 6; i < candles.length; i++) {
        candles[i].volume = 1100000;
    }

    // Confirmed breakout bar + 1 extra incomplete bar
    const lastT = candles[candles.length - 1].time;
    candles.push({ time: lastT + 2592000, open: 99.5, high: 106, low: 99.2, close: 105.5, volume: 1500000 });
    candles.push({ time: lastT + 2 * 2592000, open: 105.5, high: 107, low: 104, close: 106, volume: 800000 });

    const res = detectCupAndHandle(candles, [], { timeframe: '1mo' });
    assert.equal(res.status, 'Breakout Confirmed');
    assert.ok(res.cup.duration >= 96, `Expected >= 96 months (8+ yrs), got ${res.cup.duration}`);
    assert.ok(res.cup.durationYears >= 8.0, `Expected >= 8.0 years, got ${res.cup.durationYears}`);
    assert.ok(res.handle.volumeRatio >= 1.3, `Expected large handle volume >= 1.3x, got ${res.handle.volumeRatio}`);
});

test('Detects 8-Year High Cup & Handle (Weekly Cup + Daily Handle Bullish Accumulation & Confirmed Breakout)', () => {
    // Build ~320 daily bars (approx 64 weeks) with weekday timestamps (5 days/week)
    const daily = [];
    let epoch = 1609459200; // 2021-01-01
    const pushDay = (open, high, low, close, volume) => {
        // Advance to next weekday
        let d = new Date(epoch * 1000);
        while (d.getUTCDay() === 0 || d.getUTCDay() === 6) {
            epoch += 86400;
            d = new Date(epoch * 1000);
        }
        daily.push({ time: epoch, open, high, low, close, volume });
        epoch += 86400;
    };

    // 1. Prior uptrend: 210 days from 60 -> 100 (ensures 200 DMA is well below 100)
    for (let i = 0; i < 210; i++) {
        const c = 60 + (40 * i) / 209;
        pushDay(c * 0.995, c * 1.005, c * 0.99, c, 300000);
    }

    // 2. Weekly U-shaped cup over 125 daily sessions (~25 weeks): 100 -> 76 (24% depth) -> 100
    for (let i = 0; i < 125; i++) {
        const x = (2 * i) / 124 - 1;
        const c = 76 + 24 * (x * x);
        pushDay(c * 0.995, c * 1.008, c * 0.992, c, 280000);
    }

    // 3. Daily handle (10 sessions): pullback then bullish accumulation with rising bullish volume & falling bearish volume
    const handleBars = [
        { o: 99.5, h: 100.2, l: 98.5, c: 98.6, v: 260000 }, // bear
        { o: 98.6, h: 98.8, l: 96.8, c: 97.0, v: 210000 }, // bear (decreasing)
        { o: 97.0, h: 97.2, l: 95.5, c: 95.8, v: 170000 }, // bear (decreasing)
        { o: 95.8, h: 96.5, l: 95.2, c: 96.3, v: 320000 }, // bull
        { o: 96.3, h: 97.6, l: 96.0, c: 97.4, v: 380000 }, // bull (increasing)
        { o: 97.4, h: 97.8, l: 96.9, c: 97.0, v: 160000 }, // bear (low vol pullback)
        { o: 97.0, h: 98.4, l: 96.9, c: 98.2, v: 420000 }, // bull (increasing)
        { o: 98.2, h: 99.3, l: 98.0, c: 99.1, v: 470000 }, // bull (increasing)
        { o: 99.1, h: 99.9, l: 98.9, c: 99.7, v: 520000 }, // bull near resistance
        { o: 99.7, h: 100.3, l: 99.4, c: 100.1, v: 560000 } // bull near resistance
    ];
    for (const b of handleBars) pushDay(b.o, b.h, b.l, b.c, b.v);

    // 4. Confirmed Breakout bar (close > 100.8, volume 900k >= 1.5x avg50 & RVOL > 1.5) + provisional bar
    pushDay(100.2, 105.0, 100.0, 104.5, 950000);
    pushDay(104.5, 105.5, 103.8, 105.0, 400000);

    const obv = calcOBVArray(daily);
    const cmf = calcCMFArray(daily, 20);
    const weekly = aggregateDailyToWeekly(daily);
    assert.equal(obv.length, daily.length);
    assert.ok(cmf[daily.length - 1] !== null);
    assert.ok(weekly.length >= 60);
    assert.ok(calcRVOL(daily.map(d => d.volume), daily.length - 2, 20) > 1.5);

    const res = detectCupAndHandle(daily, [], { timeframe: '8y', locationMode: 'high' });
    assert.equal(res.stage, 'Confirmed Breakout');
    assert.equal(res.patternCompletionPct, 100);
    assert.equal(res.handle.volumeTrend, 'BULLISH_ACCUMULATION');
    assert.ok(res.handle.bullishBearishRatio > 1.5, `Expected B/S vol ratio > 1.5, got ${res.handle.bullishBearishRatio}`);
    assert.ok(res.qualityScore >= 70, `Expected score >= 70, got ${res.qualityScore}`);
    assert.ok(res.eightYearHigh >= 104.5);

    // Bottom-on-Support mode rejects a cup forming at 8-year resistance
    const rejectedHigh = detectCupAndHandle(daily, [], { timeframe: '8y', locationMode: 'bottom' });
    assert.equal(rejectedHigh.status, 'No Pattern');
});

test('Detects Bottom-on-Support Cup & Handle (excludes resistance tops, rewards multi-year support base)', () => {
    const daily = [];
    let epoch = 1609459200;
    const pushDay = (open, high, low, close, volume) => {
        let d = new Date(epoch * 1000);
        while (d.getUTCDay() === 0 || d.getUTCDay() === 6) {
            epoch += 86400;
            d = new Date(epoch * 1000);
        }
        daily.push({ time: epoch, open, high, low, close, volume });
        epoch += 86400;
    };

    // 1. Historical peak at 220, then multi-year decline to support base around 76-100
    for (let i = 0; i < 60; i++) {
        const c = 220 - (120 * i) / 59;
        pushDay(c * 1.005, c * 1.01, c * 0.99, c, 260000);
    }
    // 2. Consolidation around 80-100 for 140 bars
    for (let i = 0; i < 140; i++) {
        const c = 88 + Math.sin(i * 0.15) * 6;
        pushDay(c * 0.995, c * 1.008, c * 0.99, c, 250000);
    }
    // 3. Weekly U-shaped cup on bottom support: 100 -> 78 -> 100 over 125 bars
    for (let i = 0; i < 125; i++) {
        const x = (2 * i) / 124 - 1;
        const c = 78 + 22 * (x * x);
        pushDay(c * 0.995, c * 1.008, c * 0.992, c, 280000);
    }
    // 4. Daily handle with bullish accumulation
    const handleBars = [
        { o: 99.5, h: 100.2, l: 98.5, c: 98.6, v: 260000 },
        { o: 98.6, h: 98.8, l: 96.8, c: 97.0, v: 200000 },
        { o: 97.0, h: 97.2, l: 95.5, c: 95.8, v: 170000 },
        { o: 95.8, h: 96.5, l: 95.2, c: 96.3, v: 320000 },
        { o: 96.3, h: 97.6, l: 96.0, c: 97.4, v: 380000 },
        { o: 97.4, h: 97.8, l: 96.9, c: 97.0, v: 160000 },
        { o: 97.0, h: 98.4, l: 96.9, c: 98.2, v: 420000 },
        { o: 98.2, h: 99.3, l: 98.0, c: 99.1, v: 470000 },
        { o: 99.1, h: 99.9, l: 98.9, c: 99.7, v: 520000 },
        { o: 99.7, h: 100.3, l: 99.4, c: 100.1, v: 560000 }
    ];
    for (const b of handleBars) pushDay(b.o, b.h, b.l, b.c, b.v);

    // 5. Confirmed Breakout + provisional bar
    pushDay(100.2, 105.0, 100.0, 104.5, 950000);
    pushDay(104.5, 105.5, 103.8, 105.0, 400000);

    const res = detectCupAndHandle(daily, [], { timeframe: '8y', locationMode: 'bottom' });
    assert.equal(res.locationMode, 'bottom');
    assert.equal(res.stage, 'Confirmed Breakout');
    assert.ok(res.rangePositionPct <= 45, `Expected bottom range position <= 45%, got ${res.rangePositionPct}%`);
    assert.ok(res.qualityScore >= 70, `Expected score >= 70, got ${res.qualityScore}`);
});
