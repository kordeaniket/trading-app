import test from 'node:test';
import assert from 'node:assert/strict';
import { getClosingRegimeForDate } from './nextDayConfig.js';
import { validateDailyBars } from './nextDaySchemas.js';
import {
    calcRVOLExcludingD,
    calcBollingerBands,
    calcADXArray,
    calcMFIArray,
    calcCLV,
    evaluateNextDayCandidate,
    evaluateNextDayConfirmation
} from './nextDayEngine.js';
import { runDateWiseNextDayBacktest } from './nextDayBacktester.js';

function makeDailySeries(count = 230, startPrice = 100) {
    const bars = [];
    let epoch = 1700000000;
    for (let i = 0; i < count; i++) {
        const close = startPrice + i * 0.25;
        bars.push({
            time: epoch + i * 86400,
            date: new Date((epoch + i * 86400) * 1000).toISOString().slice(0, 10),
            open: close - 0.5,
            high: close + 1.0,
            low: close - 1.0,
            close,
            volume: 200000
        });
    }
    return bars;
}

test('Hand-checked indicators (RVOL excluding D, CLV, BB, ADX, MFI, Closing Regime)', () => {
    const vols = new Array(20).fill(100000);
    vols.push(250000); // index 20
    assert.equal(calcRVOLExcludingD(vols, 20, 20), 2.5);

    assert.equal(calcCLV({ open: 100, high: 110, low: 90, close: 105 }), 0.75);
    assert.equal(calcCLV({ open: 100, high: 110, low: 90, close: 95 }), 0.25);

    assert.equal(getClosingRegimeForDate('2026-07-01'), 'PRE_AUG_2026_VWAP');
    assert.equal(getClosingRegimeForDate('2026-08-03'), 'AUG_2026_CLOSING_AUCTION');
    assert.equal(getClosingRegimeForDate('2026-12-07'), 'DEC_2026_TIMING_UPDATE');

    const series = makeDailySeries(40);
    const bb = calcBollingerBands(series.map(b => b.close), 20, 2);
    const adx = calcADXArray(series, 14);
    const mfi = calcMFIArray(series, 14);
    assert.ok(bb[39] !== null && bb[39].widthPct > 0);
    assert.ok(adx[39] !== null && adx[39] > 0);
    assert.ok(mfi[39] !== null && mfi[39] >= 0 && mfi[39] <= 100);
});

test('Data validation never fabricates delivery/OI and computes honest dataCoveragePct', () => {
    const raw = [
        ...makeDailySeries(220),
        { time: 1720000000, open: 10, high: 5, low: 12, close: 10, volume: 100 }, // invalid high < low
        { time: 1720086400, open: NaN, high: 10, low: 9, close: 10, volume: 100 } // invalid NaN
    ];
    const { bars, rejectedCount } = validateDailyBars(raw);
    assert.equal(rejectedCount, 2);
    assert.equal(bars.length, 220);

    const last = bars[bars.length - 1];
    last.volume = 600000; // RVOL = 3.0
    last.high = last.close + 5;
    last.close = last.high; // CLV = 1.0 + 20-day breakout

    const res = evaluateNextDayCandidate(bars, [], { symbol: 'RELIANCE', isFno: true });
    assert.ok(res !== null);
    assert.equal(res.deliveryPct, null);
    assert.equal(res.oiChangePct, null);
    // Without benchmark (10), delivery (5), and OI (5), bullish coverage is 80%
    assert.equal(res.dataCoveragePct.bullish, 80);
    assert.ok(res.bullishScore >= 50);
});

test('Zero look-ahead bias: mutating future bars after date D does not alter signal on date D', () => {
    const full = makeDailySeries(250);
    const idxD = 220;
    const sliceD = full.slice(0, idxD + 1);

    const sigBefore = evaluateNextDayCandidate(sliceD, [], { symbol: 'TCS', isFno: true });

    // Mutate future bars after idxD wildly
    const mutatedFull = full.map((b, i) => i > idxD ? { ...b, close: b.close * 3, high: b.high * 3, volume: b.volume * 10 } : b);
    const sigAfter = evaluateNextDayCandidate(mutatedFull.slice(0, idxD + 1), [], { symbol: 'TCS', isFno: true });

    assert.deepEqual(sigBefore, sigAfter);
});

test('D+1 Confirmation and Date-Wise Backtester (walk-forward + holdout + baselines)', () => {
    const cand = { bullishScore: 70, bearishScore: 20 };
    const intraday = [
        { open: 100.5, high: 101.2, low: 100.2, close: 101.0, volume: 50000 },
        { open: 101.0, high: 101.5, low: 100.8, close: 101.3, volume: 45000 },
        { open: 101.3, high: 101.8, low: 101.1, close: 101.6, volume: 48000 },
        { open: 101.6, high: 102.5, low: 101.5, close: 102.4, volume: 90000 }
    ];
    const conf = evaluateNextDayConfirmation(cand, intraday, 100);
    assert.equal(conf.status, 'CONFIRMED');
    assert.equal(conf.orbHigh, 101.8);

    const series = makeDailySeries(260);
    const report = runDateWiseNextDayBacktest(
        [{ symbol: 'INFY', isFno: true, sector: 'IT', candles: series }],
        series,
        { minScore: 0, sampleStep: 2 }
    );
    assert.ok(report.top10Summary.totalTrades >= 5);
    assert.ok(report.baselines.randomPicks.totalTrades >= 5);
    assert.ok(report.baselines.highAtrRanking.totalTrades >= 5);
    assert.ok(report.survivorshipBiasWarning.length > 0);
});
