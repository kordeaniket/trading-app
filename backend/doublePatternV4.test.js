import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateDoublePatternV4 } from './doublePatternV4Engine.js';

function makeBar(time, open, high, low, close, volume = 200000) {
    return { time, open, high, low, close, volume };
}

test('Detects DB EARLY + DB RSI + Liquidity Sweep + 1H/15M MTF Confirmation', () => {
    const daily = [];
    let t = 1700000000;
    // Downtrend into Pivot 1 (idx 20) at low=90
    for (let i = 0; i < 20; i++) {
        const c = 125 - i * 1.5;
        daily.push(makeBar(t += 86400, c + 1, c + 2, c - 1, c, 250000));
    }
    daily.push(makeBar(t += 86400, 93, 94, 90.0, 91.5, 450000)); // Pivot 1 low = 90
    // Rally to neckline 105 over 10 bars
    for (let i = 0; i < 10; i++) {
        const c = 92 + i * 1.3;
        daily.push(makeBar(t += 86400, c - 0.5, c + 1.2, c - 1.0, c, 220000));
    }
    // Decline back to Pivot 2 with liquidity sweep below 90 (low=89.4, close=91.8) & lower volume dry-up
    for (let i = 0; i < 12; i++) {
        const c = 104 - i * 1.0;
        daily.push(makeBar(t += 86400, c + 0.5, c + 1.0, c - 0.8, c, 190000));
    }
    // Final candle sweeps below 90.0 and closes strong at 92.2 with volume dry-up (120k < 0.8*avg)
    daily.push(makeBar(t += 86400, 91.0, 92.5, 89.4, 92.2, 120000));

    // 1H & 15M bullish structure breaks
    const h1 = [];
    for (let i = 0; i < 15; i++) {
        const c = i === 5 ? 95 : 91 + (i % 3) * 0.4;
        h1.push(makeBar(t + i * 3600, c, c + 0.5, c - 0.5, c, 50000));
    }
    h1.push(makeBar(t + 15 * 3600, 94.5, 96.2, 94.3, 96.0, 90000)); // confirmed breakout > 95.5
    h1.push(makeBar(t + 16 * 3600, 96.0, 96.3, 95.8, 96.1, 40000)); // incomplete bar

    const res = evaluateDoublePatternV4(daily, h1, h1);
    const db = res.signals.find(s => s.pattern === 'DOUBLE_BOTTOM');
    assert.ok(db, 'Expected DOUBLE_BOTTOM signal');
    assert.ok(db.signalTags.includes('DB EARLY'));
    assert.equal(db.liquiditySweep, true);
    assert.equal(db.volDryUp, true);
    assert.equal(db.h1Confirmed, true);
    assert.equal(db.m15Confirmed, true);
    assert.ok(db.score >= 60, `Expected score >= 60, got ${db.score}`);
});

test('Detects DT EARLY + Liquidity Sweep on Double Top', () => {
    const daily = [];
    let t = 1700000000;
    // Uptrend into Pivot 1 high = 120
    for (let i = 0; i < 20; i++) {
        const c = 85 + i * 1.6;
        daily.push(makeBar(t += 86400, c - 1, c + 1, c - 2, c, 250000));
    }
    daily.push(makeBar(t += 86400, 117, 120.0, 116, 118.5, 400000)); // Pivot 1 high = 120
    // Decline to neckline 105
    for (let i = 0; i < 10; i++) {
        const c = 117 - i * 1.2;
        daily.push(makeBar(t += 86400, c + 0.5, c + 1.0, c - 1.2, c, 220000));
    }
    // Rally back toward 120
    for (let i = 0; i < 12; i++) {
        const c = 106 + i * 1.05;
        daily.push(makeBar(t += 86400, c - 0.5, c + 0.8, c - 0.8, c, 190000));
    }
    // Final candle sweeps above 120.0 (high=120.9) and closes below 120 (close=118.2)
    daily.push(makeBar(t += 86400, 119.2, 120.9, 118.0, 118.2, 130000));

    const res = evaluateDoublePatternV4(daily, [], []);
    const dt = res.signals.find(s => s.pattern === 'DOUBLE_TOP');
    assert.ok(dt, 'Expected DOUBLE_TOP signal');
    assert.ok(dt.signalTags.includes('DT EARLY'));
    assert.equal(dt.liquiditySweep, true);
    assert.equal(dt.volDryUp, true);
});
