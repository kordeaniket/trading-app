/**
 * MongoDB / Mongoose-Compatible Schema Specifications & Data Validation
 * Ensures strict null-handling (no fabricated values) and closing-regime tagging.
 */

export const MONGO_SCHEMAS = {
    DailyMarketBar: {
        collection: 'daily_market_bars',
        fields: {
            symbol: { type: 'String', required: true, index: true },
            date: { type: 'String', required: true, index: true }, // YYYY-MM-DD (IST)
            open: { type: 'Number', required: true },
            high: { type: 'Number', required: true },
            low: { type: 'Number', required: true },
            close: { type: 'Number', required: true },
            adjClose: { type: 'Number', default: null },
            volume: { type: 'Number', required: true },
            tradedValueINR: { type: 'Number', default: null },
            deliveryQty: { type: 'Number', default: null },       // Never fabricated
            deliveryPct: { type: 'Number', default: null },       // Never fabricated
            futuresVolume: { type: 'Number', default: null },     // Never fabricated
            futuresOI: { type: 'Number', default: null },         // Never fabricated
            futuresOIChangePct: { type: 'Number', default: null },// Never fabricated
            closingRegime: { type: 'String', required: true },
            corporateActionAdjusted: { type: 'Boolean', default: true },
            dataProvider: { type: 'String', required: true }
        },
        indexes: [{ symbol: 1, date: 1, unique: true }]
    },
    NextDaySignal: {
        collection: 'next_day_signals',
        fields: {
            configVersion: { type: 'String', required: true },
            signalDate: { type: 'String', required: true, index: true },
            symbol: { type: 'String', required: true, index: true },
            sector: { type: 'String', default: null },
            universeTags: { type: '[String]', default: [] },
            bullishScore: { type: 'Number', required: true },
            bearishScore: { type: 'Number', required: true },
            volatilityScore: { type: 'Number', required: true },
            dataCoveragePct: {
                bullish: { type: 'Number', required: true },
                bearish: { type: 'Number', required: true },
                volatility: { type: 'Number', required: true }
            },
            watchlistCategory: { type: 'String', required: true },
            confirmationStatus: { type: 'String', enum: ['WAITING', 'CONFIRMED', 'REJECTED'], default: 'WAITING' },
            confirmationReason: { type: 'String', default: null }
        },
        indexes: [{ signalDate: -1, symbol: 1, unique: true }]
    },
    NextDayBacktestTrade: {
        collection: 'next_day_backtest_trades',
        fields: {
            runId: { type: 'String', required: true, index: true },
            signalDate: { type: 'String', required: true },
            tradeDate: { type: 'String', required: true },
            symbol: { type: 'String', required: true },
            direction: { type: 'String', enum: ['BULLISH', 'BEARISH'] },
            entry: { type: 'Number', required: true },
            stop: { type: 'Number', required: true },
            target: { type: 'Number', required: true },
            returnPct: { type: 'Number', required: true },
            mfePct: { type: 'Number', required: true },
            maePct: { type: 'Number', required: true },
            result: { type: 'String', required: true }
        }
    }
};

/**
 * Validates and sanitizes daily OHLCV bars.
 * Rejects NaN, zero/negative prices, or inverted high/low bars.
 * Preserves null for missing delivery/OI fields without inventing values.
 */
export function validateDailyBars(rawBars) {
    if (!Array.isArray(rawBars)) return { bars: [], rejectedCount: 0, warnings: ['Input is not an array'] };
    const bars = [];
    let rejectedCount = 0;

    for (const b of rawBars) {
        if (
            b == null ||
            typeof b.open !== 'number' || !Number.isFinite(b.open) || b.open <= 0 ||
            typeof b.high !== 'number' || !Number.isFinite(b.high) || b.high <= 0 ||
            typeof b.low !== 'number' || !Number.isFinite(b.low) || b.low <= 0 ||
            typeof b.close !== 'number' || !Number.isFinite(b.close) || b.close <= 0 ||
            b.high < b.low
        ) {
            rejectedCount++;
            continue;
        }
        bars.push({
            time: b.time,
            date: b.date || (b.time ? new Date(b.time * 1000).toISOString().slice(0, 10) : null),
            open: b.open,
            high: b.high,
            low: b.low,
            close: b.close,
            volume: typeof b.volume === 'number' && Number.isFinite(b.volume) && b.volume >= 0 ? b.volume : 0,
            deliveryPct: typeof b.deliveryPct === 'number' && Number.isFinite(b.deliveryPct) ? b.deliveryPct : null,
            futuresOIChangePct: typeof b.futuresOIChangePct === 'number' && Number.isFinite(b.futuresOIChangePct) ? b.futuresOIChangePct : null,
            futuresPriceChangePct: typeof b.futuresPriceChangePct === 'number' && Number.isFinite(b.futuresPriceChangePct) ? b.futuresPriceChangePct : null
        });
    }

    bars.sort((a, b) => (a.time ?? 0) - (b.time ?? 0));
    return {
        bars,
        rejectedCount,
        warnings: rejectedCount > 0 ? [`Filtered ${rejectedCount} invalid/corrupt OHLCV bars.`] : []
    };
}
