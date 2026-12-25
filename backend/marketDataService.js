/**
 * Market Data Provider Adapter Service
 * Supports NSE (.NS), BSE (.BO), and US (NASDAQ / NYSE) stocks.
 * Uses Yahoo Finance as primary provider (with optional Alpha Vantage for US if ALPHA_VANTAGE_API_KEY is set).
 * Never fabricates intraday candles from daily data.
 */

const TIMEFRAME_MAP = {
    '1m':  { label: '1m',  supported: true,  yahooInterval: '1m',  yahooRange: '5d',   ttlMs: 30 * 1000,      dataQuality: 'INTRADAY_DELAYED' },
    '3m':  { label: '3m',  supported: false, reason: '3-minute interval is not supported by Yahoo Finance / free provider.' },
    '5m':  { label: '5m',  supported: true,  yahooInterval: '5m',  yahooRange: '1mo',  ttlMs: 30 * 1000,      dataQuality: 'INTRADAY_DELAYED' },
    '15m': { label: '15m', supported: true,  yahooInterval: '15m', yahooRange: '1mo',  ttlMs: 45 * 1000,      dataQuality: 'INTRADAY_DELAYED' },
    '30m': { label: '30m', supported: true,  yahooInterval: '30m', yahooRange: '1mo',  ttlMs: 60 * 1000,      dataQuality: 'INTRADAY_DELAYED' },
    '1h':  { label: '1h',  supported: true,  yahooInterval: '1h',  yahooRange: '6mo',  ttlMs: 2 * 60 * 1000,  dataQuality: 'INTRADAY_DELAYED' },
    '4h':  { label: '4h',  supported: false, reason: '4-hour interval is not natively provided by Yahoo Finance; intraday candles are never resampled/fabricated.' },
    '1d':  { label: '1D',  supported: true,  yahooInterval: '1d',  yahooRange: '2y',   ttlMs: 5 * 60 * 1000,  dataQuality: 'HISTORICAL_EOD' },
    '1wk': { label: '1W',  supported: true,  yahooInterval: '1wk', yahooRange: 'max',  ttlMs: 10 * 60 * 1000, dataQuality: 'HISTORICAL_EOD' },
    '1mo': { label: '1M',  supported: true,  yahooInterval: '1mo', yahooRange: 'max',  ttlMs: 15 * 60 * 1000, dataQuality: 'HISTORICAL_EOD' }
};

const CURATED_US_STOCKS = [
    { symbol: 'AAPL', name: 'Apple Inc.', exchange: 'NASDAQ', currency: 'USD' },
    { symbol: 'MSFT', name: 'Microsoft Corporation', exchange: 'NASDAQ', currency: 'USD' },
    { symbol: 'NVDA', name: 'NVIDIA Corporation', exchange: 'NASDAQ', currency: 'USD' },
    { symbol: 'TSLA', name: 'Tesla, Inc.', exchange: 'NASDAQ', currency: 'USD' },
    { symbol: 'GOOGL', name: 'Alphabet Inc.', exchange: 'NASDAQ', currency: 'USD' },
    { symbol: 'AMZN', name: 'Amazon.com, Inc.', exchange: 'NASDAQ', currency: 'USD' },
    { symbol: 'META', name: 'Meta Platforms, Inc.', exchange: 'NASDAQ', currency: 'USD' },
    { symbol: 'NFLX', name: 'Netflix, Inc.', exchange: 'NASDAQ', currency: 'USD' },
    { symbol: 'AMD', name: 'Advanced Micro Devices, Inc.', exchange: 'NASDAQ', currency: 'USD' },
    { symbol: 'INTC', name: 'Intel Corporation', exchange: 'NASDAQ', currency: 'USD' },
    { symbol: 'JPM', name: 'JPMorgan Chase & Co.', exchange: 'NYSE', currency: 'USD' },
    { symbol: 'V', name: 'Visa Inc.', exchange: 'NYSE', currency: 'USD' },
    { symbol: 'WMT', name: 'Walmart Inc.', exchange: 'NYSE', currency: 'USD' },
    { symbol: 'DIS', name: 'The Walt Disney Company', exchange: 'NYSE', currency: 'USD' },
    { symbol: 'BA', name: 'The Boeing Company', exchange: 'NYSE', currency: 'USD' }
];

// Simple in-memory TTL cache
const chartCache = new Map();
const searchCache = new Map();
let lastRateLimitAt = 0;

export function getSupportedTimeframes() {
    return Object.entries(TIMEFRAME_MAP).map(([tf, cfg]) => ({
        timeframe: tf,
        label: cfg.label,
        supported: cfg.supported,
        reason: cfg.reason
    }));
}

export function normalizeProviderSymbol(rawSymbol, market = 'NSE') {
    const clean = String(rawSymbol || '').trim().toUpperCase();
    const base = clean.replace(/\.(NS|BO)$/i, '');
    if (market === 'NSE') {
        return { base, providerSymbol: `${base}.NS`, exchange: 'NSE', currency: 'INR' };
    }
    if (market === 'BSE') {
        return { base, providerSymbol: `${base}.BO`, exchange: 'BSE', currency: 'INR' };
    }
    return { base, providerSymbol: base, exchange: 'US', currency: 'USD' };
}

function inferMarketFromYahooQuote(quote) {
    const sym = String(quote.symbol || '').toUpperCase();
    const exch = String(quote.exchange || quote.exchDisp || '').toUpperCase();
    if (sym.endsWith('.NS') || exch === 'NSI' || exch === 'NSE') {
        return { market: 'NSE', exchange: 'NSE', currency: 'INR', base: sym.replace(/\.NS$/, '') };
    }
    if (sym.endsWith('.BO') || exch === 'BSE' || exch === 'BOM') {
        return { market: 'BSE', exchange: 'BSE', currency: 'INR', base: sym.replace(/\.BO$/, '') };
    }
    if (['NMS', 'NGM', 'NCM', 'NAS', 'NASDAQ', 'NYQ', 'NYSE', 'ASE', 'PCX', 'BTS'].includes(exch) || !sym.includes('.')) {
        const displayExch = exch === 'NYQ' ? 'NYSE' : (['NMS', 'NGM', 'NCM', 'NAS'].includes(exch) ? 'NASDAQ' : (exch || 'US'));
        return { market: 'US', exchange: displayExch, currency: 'USD', base: sym };
    }
    return null;
}

export async function searchMarketStocks(query, marketFilter = 'ALL', localNiftyStocks = []) {
    const q = String(query || '').trim();
    const market = String(marketFilter || 'ALL').toUpperCase();
    const cacheKey = `${market}:${q.toUpperCase()}`;

    const cached = searchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
        return cached.data;
    }

    // Build local fallback results from NIFTY_STOCKS + US list
    const uniqueLocal = Array.from(new Set(localNiftyStocks.map(s => s.replace('.NS', ''))));
    const localResults = [];

    if (!q) {
        if (market === 'ALL' || market === 'NSE') {
            uniqueLocal.slice(0, 15).forEach(sym => {
                localResults.push({
                    symbol: sym,
                    providerSymbol: `${sym}.NS`,
                    name: `${sym} (NSE)`,
                    market: 'NSE',
                    exchange: 'NSE',
                    currency: 'INR'
                });
            });
        }
        if (market === 'ALL' || market === 'BSE') {
            uniqueLocal.slice(0, 10).forEach(sym => {
                localResults.push({
                    symbol: sym,
                    providerSymbol: `${sym}.BO`,
                    name: `${sym} (BSE)`,
                    market: 'BSE',
                    exchange: 'BSE',
                    currency: 'INR'
                });
            });
        }
        if (market === 'ALL' || market === 'US') {
            CURATED_US_STOCKS.slice(0, 10).forEach(s => {
                localResults.push({
                    symbol: s.symbol,
                    providerSymbol: s.symbol,
                    name: s.name,
                    market: 'US',
                    exchange: s.exchange,
                    currency: s.currency
                });
            });
        }
        return localResults;
    }

    const upperQ = q.toUpperCase();

    // Try live Yahoo Finance search API first
    let liveResults = [];
    if (Date.now() - lastRateLimitAt > 15000) {
        try {
            const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=20&newsCount=0&enableFuzzyQuery=true`;
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 4000);
            const resp = await fetch(url, {
                headers: { 'User-Agent': 'Mozilla/5.0' },
                signal: controller.signal
            });
            clearTimeout(timer);

            if (resp.status === 429) {
                lastRateLimitAt = Date.now();
            } else if (resp.ok) {
                const json = await resp.json();
                const quotes = Array.isArray(json.quotes) ? json.quotes : [];
                for (const item of quotes) {
                    if (item.quoteType && !['EQUITY', 'ETF', 'INDEX'].includes(item.quoteType)) continue;
                    const info = inferMarketFromYahooQuote(item);
                    if (!info) continue;
                    if (market !== 'ALL' && info.market !== market) continue;

                    liveResults.push({
                        symbol: info.base,
                        providerSymbol: item.symbol,
                        name: item.shortname || item.longname || info.base,
                        market: info.market,
                        exchange: info.exchange,
                        currency: info.currency,
                        type: item.quoteType || 'EQUITY'
                    });
                }
            }
        } catch (err) {
            console.warn('Yahoo search fallback triggered:', err.message);
        }
    }

    // Merge with local matches so NSE/BSE/US exact symbols always appear even if Yahoo search misses or rate-limits
    const seen = new Set(liveResults.map(r => `${r.market}:${r.symbol}`));

    if (market === 'ALL' || market === 'NSE') {
        uniqueLocal
            .filter(sym => sym.includes(upperQ))
            .slice(0, 12)
            .forEach(sym => {
                if (!seen.has(`NSE:${sym}`)) {
                    seen.add(`NSE:${sym}`);
                    liveResults.push({
                        symbol: sym,
                        providerSymbol: `${sym}.NS`,
                        name: `${sym} (NSE)`,
                        market: 'NSE',
                        exchange: 'NSE',
                        currency: 'INR'
                    });
                }
            });
    }

    if (market === 'ALL' || market === 'BSE') {
        uniqueLocal
            .filter(sym => sym.includes(upperQ))
            .slice(0, 10)
            .forEach(sym => {
                if (!seen.has(`BSE:${sym}`)) {
                    seen.add(`BSE:${sym}`);
                    liveResults.push({
                        symbol: sym,
                        providerSymbol: `${sym}.BO`,
                        name: `${sym} (BSE)`,
                        market: 'BSE',
                        exchange: 'BSE',
                        currency: 'INR'
                    });
                }
            });
    }

    if (market === 'ALL' || market === 'US') {
        CURATED_US_STOCKS
            .filter(s => s.symbol.includes(upperQ) || s.name.toUpperCase().includes(upperQ))
            .forEach(s => {
                if (!seen.has(`US:${s.symbol}`)) {
                    seen.add(`US:${s.symbol}`);
                    liveResults.push({
                        symbol: s.symbol,
                        providerSymbol: s.symbol,
                        name: s.name,
                        market: 'US',
                        exchange: s.exchange,
                        currency: s.currency
                    });
                }
            });
    }

    // Also allow direct custom symbol entry if user typed an exact ticker
    if (liveResults.length === 0 && /^[A-Z0-9.-]{1,15}$/.test(upperQ)) {
        const targetMarket = market === 'ALL' ? 'NSE' : market;
        const norm = normalizeProviderSymbol(upperQ, targetMarket);
        liveResults.push({
            symbol: norm.base,
            providerSymbol: norm.providerSymbol,
            name: `${norm.base} (${norm.exchange})`,
            market: targetMarket,
            exchange: norm.exchange,
            currency: norm.currency
        });
    }

    const finalResults = liveResults.slice(0, 25);
    searchCache.set(cacheKey, { data: finalResults, expiresAt: Date.now() + 10 * 60 * 1000 });
    return finalResults;
}

async function fetchFromAlphaVantageUS(symbol, timeframe) {
    const apiKey = process.env.ALPHA_VANTAGE_API_KEY;
    if (!apiKey || timeframe !== '1d') return null;

    try {
        const url = `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY&symbol=${encodeURIComponent(symbol)}&outputsize=compact&apikey=${apiKey}`;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const resp = await fetch(url, { signal: controller.signal });
        clearTimeout(timer);
        if (!resp.ok) return null;

        const json = await resp.json();
        const series = json['Time Series (Daily)'];
        if (!series) return null;

        const candles = Object.entries(series)
            .map(([dateStr, vals]) => ({
                time: Math.floor(new Date(dateStr + 'T00:00:00Z').getTime() / 1000),
                open: parseFloat(vals['1. open']),
                high: parseFloat(vals['2. high']),
                low: parseFloat(vals['3. low']),
                close: parseFloat(vals['4. close']),
                volume: parseInt(vals['5. volume'], 10) || 0
            }))
            .filter(c => !isNaN(c.close))
            .sort((a, b) => a.time - b.time);

        if (candles.length === 0) return null;
        return {
            provider: 'Alpha Vantage (EOD)',
            dataQuality: 'HISTORICAL_EOD',
            name: symbol,
            exchange: 'US',
            currency: 'USD',
            previousClose: candles.length > 1 ? candles[candles.length - 2].close : candles[0].close,
            candles
        };
    } catch {
        return null;
    }
}

export async function getMarketChartData(rawSymbol, market = 'NSE', timeframe = '1d', options = {}) {
    const cleanMarket = ['NSE', 'BSE', 'US'].includes(String(market).toUpperCase())
        ? String(market).toUpperCase()
        : 'NSE';
    const tfConfig = TIMEFRAME_MAP[timeframe];
    const norm = normalizeProviderSymbol(rawSymbol, cleanMarket);
    const supportedTimeframes = getSupportedTimeframes();

    if (!norm.base) {
        throw new Error('Stock symbol is required.');
    }

    if (!tfConfig) {
        return {
            status: 'unavailable',
            symbol: norm.base,
            providerSymbol: norm.providerSymbol,
            name: norm.base,
            market: cleanMarket,
            exchange: norm.exchange,
            currency: norm.currency,
            timeframe,
            supported: false,
            unavailableReason: `Timeframe "${timeframe}" is not recognized.`,
            provider: 'Yahoo Finance',
            dataQuality: 'HISTORICAL_EOD',
            lastUpdated: new Date().toISOString(),
            latestPrice: null,
            previousClose: null,
            change: null,
            changePercent: null,
            supportedTimeframes,
            candles: []
        };
    }

    if (!tfConfig.supported) {
        return {
            status: 'unavailable',
            symbol: norm.base,
            providerSymbol: norm.providerSymbol,
            name: norm.base,
            market: cleanMarket,
            exchange: norm.exchange,
            currency: norm.currency,
            timeframe,
            supported: false,
            unavailableReason: tfConfig.reason,
            provider: 'Yahoo Finance',
            dataQuality: 'HISTORICAL_EOD',
            lastUpdated: new Date().toISOString(),
            latestPrice: null,
            previousClose: null,
            change: null,
            changePercent: null,
            supportedTimeframes,
            candles: []
        };
    }

    const effectiveRange = options.rangeOverride || tfConfig.yahooRange;
    const cacheKey = `${norm.providerSymbol}:${timeframe}:${effectiveRange}`;
    const cached = chartCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
        return cached.data;
    }

    let resultPayload = null;
    let providerName = 'Yahoo Finance';
    let dataQuality = tfConfig.dataQuality;

    // Try Yahoo Finance Chart API
    if (Date.now() - lastRateLimitAt > 10000) {
        const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(norm.providerSymbol)}?interval=${tfConfig.yahooInterval}&range=${effectiveRange}`;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7000);

        try {
            const resp = await fetch(url, {
                headers: { 'User-Agent': 'Mozilla/5.0' },
                signal: controller.signal
            });
            clearTimeout(timer);

            if (resp.status === 429) {
                lastRateLimitAt = Date.now();
                throw new Error('Market data provider rate limit reached. Please wait a few seconds and retry.');
            }

            if (resp.ok) {
                const json = await resp.json();
                const res = json.chart?.result?.[0];
                if (res && Array.isArray(res.timestamp) && res.timestamp.length > 0) {
                    const meta = res.meta || {};
                    const q = res.indicators?.quote?.[0] || {};
                    const seenTimes = new Set();
                    const candles = [];

                    for (let i = 0; i < res.timestamp.length; i++) {
                        const t = res.timestamp[i];
                        const close = q.close?.[i];
                        if (t == null || close == null || isNaN(close)) continue;
                        if (seenTimes.has(t)) continue;
                        seenTimes.add(t);

                        const open = q.open?.[i] ?? close;
                        const high = q.high?.[i] ?? Math.max(open, close);
                        const low = q.low?.[i] ?? Math.min(open, close);
                        const volume = q.volume?.[i] ?? 0;

                        candles.push({
                            time: t,
                            open: Number(open),
                            high: Number(high),
                            low: Number(low),
                            close: Number(close),
                            volume: Number(volume) || 0
                        });
                    }

                    candles.sort((a, b) => a.time - b.time);

                    if (candles.length > 0) {
                        const latestCandle = candles[candles.length - 1];
                        const latestPrice = meta.regularMarketPrice ?? latestCandle.close;
                        const prevClose = meta.chartPreviousClose ?? meta.previousClose ?? (candles.length > 1 ? candles[candles.length - 2].close : latestCandle.open);
                        const change = prevClose ? latestPrice - prevClose : null;
                        const changePercent = prevClose ? (change / prevClose) * 100 : null;

                        resultPayload = {
                            status: 'success',
                            symbol: norm.base,
                            providerSymbol: norm.providerSymbol,
                            name: meta.longName || meta.shortName || norm.base,
                            market: cleanMarket,
                            exchange: meta.fullExchangeName || meta.exchangeName || norm.exchange,
                            currency: meta.currency || norm.currency,
                            timeframe,
                            supported: true,
                            provider: providerName,
                            dataQuality,
                            lastUpdated: new Date().toISOString(),
                            latestPrice: Number(latestPrice.toFixed(2)),
                            previousClose: prevClose ? Number(prevClose.toFixed(2)) : null,
                            change: change !== null ? Number(change.toFixed(2)) : null,
                            changePercent: changePercent !== null ? Number(changePercent.toFixed(2)) : null,
                            supportedTimeframes,
                            candles
                        };
                    }
                }
            }
        } catch (err) {
            clearTimeout(timer);
            if (err.message.includes('rate limit')) throw err;
        }
    }

    // Optional Alpha Vantage fallback for US daily if configured via env
    if (!resultPayload && cleanMarket === 'US') {
        const av = await fetchFromAlphaVantageUS(norm.base, timeframe);
        if (av && av.candles.length > 0) {
            const latest = av.candles[av.candles.length - 1];
            const change = av.previousClose ? latest.close - av.previousClose : null;
            const changePercent = av.previousClose ? (change / av.previousClose) * 100 : null;

            resultPayload = {
                status: 'success',
                symbol: norm.base,
                providerSymbol: norm.providerSymbol,
                name: av.name,
                market: cleanMarket,
                exchange: av.exchange,
                currency: av.currency,
                timeframe,
                supported: true,
                provider: av.provider,
                dataQuality: av.dataQuality,
                lastUpdated: new Date().toISOString(),
                latestPrice: Number(latest.close.toFixed(2)),
                previousClose: av.previousClose ? Number(av.previousClose.toFixed(2)) : null,
                change: change !== null ? Number(change.toFixed(2)) : null,
                changePercent: changePercent !== null ? Number(changePercent.toFixed(2)) : null,
                supportedTimeframes,
                candles: av.candles
            };
        }
    }

    if (!resultPayload) {
        return {
            status: 'error',
            symbol: norm.base,
            providerSymbol: norm.providerSymbol,
            name: norm.base,
            market: cleanMarket,
            exchange: norm.exchange,
            currency: norm.currency,
            timeframe,
            supported: true,
            unavailableReason: `No historical candle data found for ${norm.providerSymbol} on ${timeframe}. Verify the symbol and market.`,
            provider: providerName,
            dataQuality,
            lastUpdated: new Date().toISOString(),
            latestPrice: null,
            previousClose: null,
            change: null,
            changePercent: null,
            supportedTimeframes,
            candles: []
        };
    }

    chartCache.set(cacheKey, {
        data: resultPayload,
        expiresAt: Date.now() + tfConfig.ttlMs
    });

    return resultPayload;
}
