import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import { searchMarketStocks, getMarketChartData } from './marketDataService.js';
import { detectCupAndHandle, analyzeBenchmarkRegime } from './cupHandleEngine.js';
import { runUniverseBacktest } from './cupHandleBacktester.js';
import { evaluateOptionMomentum, calcEMA as calcAccurateEMA } from './optionMomentumEngine.js';
import { NSE_FNO_UNIVERSE, getActiveBrokerProvider, fetchStockMomentumBundle } from './nseOptionsProvider.js';
import { runOptionMomentumBacktest } from './optionMomentumBacktester.js';
import { NEXT_DAY_CONFIG, NIFTY50_SET, SYMBOL_SECTOR_MAP } from './nextDayConfig.js';
import { validateDailyBars } from './nextDaySchemas.js';
import { evaluateNextDayCandidate, evaluateNextDayConfirmation } from './nextDayEngine.js';
import { runDateWiseNextDayBacktest } from './nextDayBacktester.js';
import { evaluateDoublePatternV4 } from './doublePatternV4Engine.js';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'live', stocks: NIFTY_STOCKS.length }));

app.get('/api/market/search', async (req, res) => {
    try {
        const q = req.query.q || '';
        const market = req.query.market || 'ALL';
        const results = await searchMarketStocks(q, market, NIFTY_STOCKS);
        res.json({ status: 'success', count: results.length, data: results });
    } catch (err) {
        console.error('Market search error:', err);
        res.status(500).json({ status: 'error', message: err.message || 'Search failed' });
    }
});

app.get('/api/market/chart', async (req, res) => {
    try {
        const symbol = req.query.symbol;
        const market = req.query.market || 'NSE';
        const timeframe = req.query.timeframe || '1d';
        if (!symbol) {
            return res.status(400).json({ status: 'error', message: 'Query parameter "symbol" is required.' });
        }
        const payload = await getMarketChartData(symbol, market, timeframe);
        res.json(payload);
    } catch (err) {
        console.error('Market chart error:', err);
        const statusCode = err.message.includes('rate limit') ? 429 : 500;
        res.status(statusCode).json({ status: 'error', message: err.message || 'Failed to load chart data' });
    }
});

const NIFTY_STOCKS = [
    "TATASTEEL.NS", "JSWSTEEL.NS", "JINDALSTEL.NS", "SAIL.NS", "RELIANCE.NS", "TCS.NS", "HDFCBANK.NS", "ICICIBANK.NS", "INFY.NS", "SBIN.NS",
    "BHARTIARTL.NS", "ITC.NS", "HINDUNILVR.NS", "LT.NS", "BAJFINANCE.NS", "KOTAKBANK.NS", "HCLTECH.NS", "ASIANPAINT.NS", "AXISBANK.NS", "MARUTI.NS",
    "SUNPHARMA.NS", "TITAN.NS", "BAJAJFINSV.NS", "WIPRO.NS", "ULTRACEMCO.NS", "ONGC.NS", "NESTLEIND.NS", "POWERGRID.NS", "TRENT.NS", "ADANIENT.NS",
    "ZOMATO.NS", "JIOFIN.NS", "TVSMOTOR.NS", "TATAMOTORS.NS", "M&M.NS", "NTPC.NS", "COALINDIA.NS", "GRASIM.NS", "TECHM.NS", "INDUSINDBK.NS",
    "HINDALCO.NS", "DRREDDY.NS", "SBILIFE.NS", "CIPLA.NS", "BAJAJ-AUTO.NS", "EICHERMOT.NS", "DIVISLAB.NS", "APOLLOHOSP.NS", "BRITANNIA.NS", "TATACONSUM.NS",
    "HEROMOTOCO.NS", "SHREECEM.NS", "BPCL.NS", "HAL.NS", "BEL.NS", "IRFC.NS", "BHEL.NS", "RVNL.NS", "PFC.NS", "RECLTD.NS",
    "DLF.NS", "LODHA.NS", "GAIL.NS", "GODREJCP.NS", "DABUR.NS", "HAVELLS.NS", "POLYCAB.NS", "DIXON.NS", "IDEA.NS", "PNB.NS",
    "BOB.NS", "CANBK.NS", "UNIONBANK.NS", "IOB.NS", "YESBANK.NS", "SUZLON.NS", "NHPC.NS", "SJVN.NS", "IREDA.NS", "J&KBANK.NS",
    "ADANIPOWER.NS", "ADANIPORTS.NS", "AMBUJACEM.NS", "APOLLOTYRE.NS", "ASHOKLEY.NS", "AUIP.NS", "AUBANK.NS", "AUROPHARMA.NS", "BANDHANBNK.NS", "BANKINDIA.NS",
    "BERGEPAINT.NS", "BHARATFORG.NS", "BIOCON.NS", "CHOLAFIN.NS", "COFORGE.NS", "COLPAL.NS", "CONCOR.NS", "CUMMINSIND.NS", "ESCORTS.NS", "EXIDEIND.NS",
    "FEDERALBNK.NS", "GLENMARK.NS", "GMRINFRA.NS", "GODREJPROP.NS", "GUJGASLTD.NS", "HDFCLIFE.NS", "IDFCFIRSTB.NS", "IEX.NS", "IGL.NS", "INDIACEM.NS",
    "INDIAMART.NS", "INDIGO.NS", "INDUSTOWER.NS", "IOC.NS", "IPCALAB.NS", "JKCEMENT.NS", "JUBLFOOD.NS", "KOTAKBANK.NS", "LICHSGFIN.NS", "LTIM.NS",
    "LUPIN.NS", "MANAPPURAM.NS", "MARICO.NS", "MCDOWELL-N.NS", "MCX.NS", "METROPOLIS.NS", "MFSL.NS", "MGL.NS", "MOTHERSON.NS", "MPHASIS.NS",
    "MRF.NS", "MUTHOOTFIN.NS", "NATIONALUM.NS", "NAVINFLUOR.NS", "NMDC.NS", "OBEROIRLTY.NS", "OFSS.NS", "PAGEIND.NS", "PEL.NS", "PERSISTENT.NS",
    "PETRONET.NS", "PIDILITIND.NS", "PIIND.NS", "PNB.NS", "POLYCAB.NS", "PVRINOX.NS", "RAMCOCEM.NS", "RBLBANK.NS", "RECLTD.NS", "SBICARD.NS",
    "SHREECEM.NS", "SIEMENS.NS", "SRF.NS", "SYNGENE.NS", "TATACOMM.NS", "TATACONSUM.NS", "TATAELXSI.NS", "TATAPOWER.NS", "TATASTEEL.NS", "TORNTPOWER.NS",
    "TRENT.NS", "TVSMOTOR.NS", "UBL.NS", "UHR.NS", "UNITDSPR.NS", "VOLTAS.NS", "ZEEL.NS", "ZYDUSLIFE.NS", "ABB.NS", "ACC.NS",
    "AIAENG.NS", "ALKEM.NS", "ALOKINDS.NS", "APARINDS.NS", "ASTERDM.NS", "ATUL.NS", "AVANTIFEED.NS", "BALKRISIND.NS", "BALRAMCHIN.NS", "BATAINDIA.NS",
    "BDL.NS", "BEML.NS", "BLUESTARCO.NS", "BSOFT.NS", "CAMPUS.NS", "CASTROLIND.NS", "CEATLTD.NS", "CENTURYPLY.NS", "CESC.NS", "CGPOWER.NS",
    "CHAMBLFERT.NS", "CHENNPETRO.NS", "CIEINDIA.NS", "CITYUNIONB.NS", "CLEAN.NS", "COROMANDEL.NS", "CRAFTSMAN.NS", "CROMPTON.NS", "CYIENT.NS", "DATAPATTNS.NS",
    "DEEPAKFERT.NS", "DEEPAKNTR.NS", "DELHIVERY.NS", "DEVYANI.NS", "DIXON.NS", "EASEMYTRIP.NS", "EDELWEISS.NS", "EIDPARRY.NS", "ELGIEQUIP.NS", "EMAMILTD.NS",
    "ENDURANCE.NS", "ENGINERSIN.NS", "EPL.NS", "ERIS.NS", "FSL.NS", "FORTIS.NS", "GAEL.NS", "GESHIP.NS", "GICRE.NS", "GNFC.NS",
    "GOCOLORS.NS", "GPPL.NS", "GRANULES.NS", "GRAPHITE.NS", "GRSE.NS", "GSFC.NS", "GSPL.NS", "GUJALKALI.NS", "HAPPSTMNDS.NS", "HDFCAMC.NS",
    "HEG.NS", "HFCL.NS", "HGINFRA.NS", "HIKAL.NS", "HINDCOPPER.NS", "HINDZINC.NS", "HUDCO.NS", "IDBI.NS", "IDFC.NS", "IIFL.NS",
    "IRB.NS", "ITI.NS", "JBMA.NS", "JSL.NS", "JUSTDIAL.NS", "JYOTHYLAB.NS", "KALYANKJIL.NS", "KEI.NS", "KIMS.NS", "KNRCON.NS",
    "KPITTECH.NS", "KRBL.NS", "L&TFH.NS", "LAURUSLABS.NS", "LXCHEM.NS", "MAHINDCIE.NS", "MAHLOG.NS", "MAPMYINDIA.NS", "MASTEK.NS", "MAXHEALTH.NS",
    "MAZDOCK.NS", "MEDANTA.NS", "MEDPLUS.NS", "MSUMI.NS", "MTARTECH.NS", "NAZARA.NS", "NH.NS", "NLCINDIA.NS", "NSL.NS", "NYKAA.NS",
    "OIL.NS", "PATANJALI.NS", "PAYTM.NS", "PHOENIXLTD.NS", "PPLPHARMA.NS", "PRINCEPIPE.NS", "PRIVISCL.NS", "QUESS.NS", "RADICO.NS", "RAJESHEXPO.NS",
    "RATNAMANI.NS", "RAYMOND.NS", "REDINGTON.NS", "RELAXO.NS", "RHIM.NS", "RITES.NS", "ROLEXTURBO.NS", "ROSSARI.NS", "ROUTE.NS", "RVNL.NS",
    "SAPPHIRE.NS", "SFL.NS", "SHOPERSTOP.NS", "SHREECEM.NS", "SHYAMMETL.NS", "SKFINDIA.NS", "SONACOMS.NS", "SONATSOFTW.NS", "STARHEALTH.NS", "SUMICHEM.NS",
    "SUPREMEIND.NS", "SURYAROSNI.NS", "SYMPHONY.NS", "TATAINVEST.NS", "TEAMLEASE.NS", "THYROCARE.NS", "TIINDIA.NS", "TRIDENT.NS", "TRITURBINE.NS", "TTML.NS",
    "TV18BRDCST.NS", "UJJIVANSFB.NS", "UTIAMC.NS", "VGUARD.NS", "VIJAYA.NS", "VINATIORGA.NS", "VIPIND.NS", "VTL.NS", "WELCORP.NS", "WELSPUNIND.NS",
    "WHIRLPOOL.NS", "ZENSARTECH.NS"
];

// 📊 ADVANCED TECHNICAL INDICATORS
const calculateEMA = (data, period) => {
    const k = 2 / (period + 1);
    let ema = data[0].close;
    const emaValues = [ema];

    for (let i = 1; i < data.length; i++) {
        ema = (data[i].close - ema) * k + ema;
        emaValues.push(ema);
    }
    return emaValues;
};

const calculateRSI = (data, period = 14) => {
    const rsi = [];
    const gains = [], losses = [];

    for (let i = 1; i < data.length; i++) {
        const diff = data[i].close - data[i - 1].close;
        gains.push(diff > 0 ? diff : 0);
        losses.push(diff < 0 ? -diff : 0);
    }

    for (let i = period; i < data.length; i++) {
        const avgGain = gains.slice(i - period, i).reduce((a, b) => a + b, 0) / period;
        const avgLoss = losses.slice(i - period, i).reduce((a, b) => a + b, 0) / period;
        const rs = avgGain / (avgLoss || 0.001);
        rsi.push(100 - (100 / (1 + rs)));
    }

    return rsi;
};

const calculateMACD = (data) => {
    const ema12 = calculateEMA(data, 12);
    const ema26 = calculateEMA(data, 26);
    const macd = [], signal = [];

    for (let i = 0; i < Math.min(ema12.length, ema26.length); i++) {
        macd.push(ema12[i] - ema26[i]);
    }

    const ema9 = calculateEMA(macd.map(v => ({ close: v })), 9);
    for (let i = 0; i < macd.length; i++) {
        signal.push(ema9[i] || 0);
    }

    return { macd, signal };
};

const calculateBB = (data, period = 20, stdDev = 2) => {
    const bb = [];
    for (let i = period; i < data.length; i++) {
        const slice = data.slice(i - period, i);
        const sma = slice.reduce((s, q) => s + q.close, 0) / period;
        const std = Math.sqrt(slice.reduce((s, q) => s + Math.pow(q.close - sma, 2), 0) / period);
        bb.push({
            upper: sma + stdDev * std,
            middle: sma,
            lower: sma - stdDev * std
        });
    }
    return bb;
};

const calculateOBV = (data) => {
    let obv = 0;
    const obvValues = [];

    for (let i = 0; i < data.length; i++) {
        if (i > 0) {
            if (data[i].close > data[i - 1].close) obv += data[i].volume;
            else if (data[i].close < data[i - 1].close) obv -= data[i].volume;
        }
        obvValues.push(obv);
    }
    return obvValues;
};

const calculateATR = (data, period = 14) => {
    const tr = [];
    for (let i = 1; i < data.length; i++) {
        const high = data[i].high;
        const low = data[i].low;
        const prevClose = data[i - 1].close;
        tr.push(Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose)));
    }

    const atr = [];
    for (let i = period; i < tr.length; i++) {
        const avg = tr.slice(i - period, i).reduce((a, b) => a + b, 0) / period;
        atr.push(avg);
    }
    return atr;
};

// 🤖 AI-ENHANCED PATTERN DETECTION (REFINED LOGIC)
const detectPAPAPatterns = (quotes) => {
    if (quotes.length < 60) return [];

    const last = quotes[quotes.length - 1];
    const prev = quotes[quotes.length - 2];
    const prev2 = quotes[quotes.length - 3];
    const prev3 = quotes[quotes.length - 4];

    // Calculate indicators
    const rsi = calculateRSI(quotes);
    const macd = calculateMACD(quotes);
    const bb = calculateBB(quotes);
    const obv = calculateOBV(quotes);
    const atr = calculateATR(quotes);

    const lastRSI = rsi[rsi.length - 1] || 50;
    const lastMACD = macd.macd[macd.macd.length - 1] || 0;
    const lastSignal = macd.signal[macd.signal.length - 1] || 0;
    const lastATR = atr[atr.length - 1] || (last.high - last.low) * 0.5;

    const avgVol = quotes.slice(-20).reduce((s, q) => s + q.volume, 0) / 20;
    const volumeSpike = last.volume > avgVol * 1.5;

    const findings = [];

    // 1. DOUBLE TOP
    const lookback = 40;
    const recentHighs = quotes.slice(-lookback).filter((q, i, arr) =>
        q.high === Math.max(...arr.slice(Math.max(0, i - 5), i + 6).map(x => x.high))
    );
    if (recentHighs.length >= 2) {
        const p1 = recentHighs[recentHighs.length - 2];
        const p2 = recentHighs[recentHighs.length - 1];
        const priceDiff = Math.abs(p2.high - p1.high) / p1.high;
        if (priceDiff < 0.03 && last.close < Math.min(p1.low, p2.low)) {
            findings.push({
                type: 'DOUBLE_TOP',
                confidence: lastRSI < 50 ? 85 : 70,
                score: 9,
                message: 'Classic Double Top at major resistance. High probability reversal.',
                stop_loss: Math.max(p1.high, p2.high) + lastATR,
                target: last.close - (p1.high - Math.min(p1.low, p2.low))
            });
        }
    }

    // 2. DOUBLE BOTTOM
    const recentLows = quotes.slice(-lookback).filter((q, i, arr) =>
        q.low === Math.min(...arr.slice(Math.max(0, i - 5), i + 6).map(x => x.low))
    );
    if (recentLows.length >= 2) {
        const v1 = recentLows[recentLows.length - 2];
        const v2 = recentLows[recentLows.length - 1];
        const priceDiff = Math.abs(v2.low - v1.low) / v1.low;
        if (priceDiff < 0.03 && last.close > Math.max(v1.high, v2.high)) {
            findings.push({
                type: 'DOUBLE_BOTTOM',
                confidence: lastRSI > 50 ? 90 : 75,
                score: 9,
                message: 'Double Bottom confirmed at support. Bullish shift incoming.',
                stop_loss: Math.min(v1.low, v2.low) - lastATR,
                target: last.close + (Math.max(v1.high, v2.high) - v1.low)
            });
        }
    }

    // 3. THREE WHITE SOLDIERS
    if (isBullish(prev2) && isBullish(prev) && isBullish(last) &&
        last.close > prev.close && prev.close > prev2.close &&
        last.open > prev.open && prev.open > prev2.open) {
        findings.push({
            type: 'THREE_WHITE_SOLDIERS',
            confidence: volumeSpike ? 88 : 70,
            score: 8,
            message: 'Strong bullish conviction with three increasing candles.',
            stop_loss: prev2.low,
            target: last.close + (last.close - prev2.low)
        });
    }

    // 4. THREE BLACK CROWS
    if (isBearish(prev2) && isBearish(prev) && isBearish(last) &&
        last.close < prev.close && prev.close < prev2.close &&
        last.open < prev.open && prev.open < prev2.open) {
        findings.push({
            type: 'THREE_BLACK_CROWS',
            confidence: volumeSpike ? 'HIGH' : 'MEDIUM',
            score: 8,
            message: 'Sharp selling pressure with consecutive lower closes.',
            stop_loss: prev2.high,
            target: last.close - (prev2.high - last.close)
        });
    }

    // 5. BULLS COUNTER ATTACK
    if (isBearish(prev) && isBullish(last) && last.open < prev.low &&
        Math.abs(last.close - prev.close) / prev.close < 0.005) {
        findings.push({
            type: 'BULLS_COUNTER_ATTACK',
            confidence: 'MEDIUM',
            score: 7,
            message: 'Bulls met bears head-on. Potential bottom formation.',
            stop_loss: last.low,
            target: last.close + (prev.open - prev.close)
        });
    }

    // 6. BEARS COUNTER ATTACK
    if (isBullish(prev) && isBearish(last) && last.open > prev.high &&
        Math.abs(last.close - prev.close) / prev.close < 0.005) {
        findings.push({
            type: 'BEARS_COUNTER_ATTACK',
            confidence: 'MEDIUM',
            score: 7,
            message: 'Bears halted the rally. Rejection at peak.',
            stop_loss: last.high,
            target: last.close - (prev.close - prev.open)
        });
    }

    // 7. SANDWICH PATTERN (Bullish)
    if (isBullish(prev2) && isBearish(prev) && isBullish(last) &&
        last.close > prev.open && prev2.close > prev.open) {
        findings.push({
            type: 'SANDWICH_PATTERN',
            confidence: 'HIGH',
            score: 8,
            message: 'Bearish candle trapped between two bulls. Momentum recovery.',
            stop_loss: prev.low,
            target: last.close + (last.close - prev.low)
        });
    }

    // 8. ROUNDING BOTTOM (Simplified)
    const recentCloseArr = quotes.slice(-30).map(q => q.close);
    const minPrice = Math.min(...recentCloseArr);
    const minIdx = recentCloseArr.indexOf(minPrice);
    if (minIdx > 5 && minIdx < 25 && last.close > recentCloseArr[0] && last.close > recentCloseArr[minIdx] * 1.05) {
        findings.push({
            type: 'ROUNDING_BOTTOM',
            confidence: 'MEDIUM',
            score: 7,
            message: 'Gradual U-shaped recovery detected. Long term reversal.',
            stop_loss: minPrice,
            target: last.close + (last.close - minPrice)
        });
    }

    // 9. ROUNDING TOP
    const maxPrice = Math.max(...recentCloseArr);
    const maxIdx = recentCloseArr.indexOf(maxPrice);
    if (maxIdx > 5 && maxIdx < 25 && last.close < recentCloseArr[0] && last.close < maxPrice * 0.95) {
        findings.push({
            type: 'ROUNDING_TOP',
            confidence: 'MEDIUM',
            score: 7,
            message: 'Inverted U-shape distribution. Exit signals increasing.',
            stop_loss: maxPrice,
            target: last.close - (maxPrice - last.close)
        });
    }

    // 10 & 11. GENUINE BO / BD
    const resistance50 = Math.max(...quotes.slice(-50, -1).map(q => q.high));
    const support50 = Math.min(...quotes.slice(-50, -1).map(q => q.low));
    if (last.close > resistance50 && volumeSpike) {
        findings.push({
            type: 'GENUINE_BO',
            confidence: 95,
            score: 10,
            message: 'High-volume breakout of 50-period range. Genuine momentum.',
            stop_loss: resistance50 - lastATR,
            target: last.close + (last.close - support50)
        });
    } else if (last.close < support50 && volumeSpike) {
        findings.push({
            type: 'GENUINE_BD',
            confidence: 95,
            score: 10,
            message: 'High-volume breakdown. Major sell-off triggered.',
            stop_loss: support50 + lastATR,
            target: last.close - (resistance50 - last.close)
        });
    }

    // 12 & 13. FAKE BO / BD
    if (prev.high > resistance50 && last.close < resistance50) {
        findings.push({
            type: 'FAKE_BO',
            confidence: 90,
            score: 9,
            message: 'Bull trap! Price failed to hold above resistance.',
            stop_loss: prev.high,
            target: last.close - lastATR * 3
        });
    } else if (prev.low < support50 && last.close > support50) {
        findings.push({
            type: 'FAKE_BD',
            confidence: 90,
            score: 9,
            message: 'Bear trap! Liquidity hunt below support. Strong reversal potential.',
            stop_loss: prev.low,
            target: last.close + lastATR * 3
        });
    }

    // 14 & 15. GAP UP / DOWN
    if (last.open > prev.high * 1.01) {
        findings.push({
            type: 'GAP_UP',
            confidence: 70,
            score: 6,
            message: 'Significant bullish gap. Demand exceeds supply at open.',
            stop_loss: prev.close,
            target: last.close + (last.open - prev.close)
        });
    } else if (last.open < prev.low * 0.99) {
        findings.push({
            type: 'GAP_DOWN',
            confidence: 70,
            score: 6,
            message: 'Significant bearish gap. Panic selling at open.',
            stop_loss: prev.close,
            target: last.close - (prev.close - last.open)
        });
    }

    // 16. HEAD AND SHOULDERS (General)
    const highs = quotes.map(q => q.high);
    const leftShoulder = Math.max(...highs.slice(-60, -40));
    const head = Math.max(...highs.slice(-40, -20));
    const rightShoulder = Math.max(...highs.slice(-20));
    if (head > leftShoulder && head > rightShoulder && Math.abs(leftShoulder - rightShoulder) / leftShoulder < 0.05) {
        const neckline = Math.min(...quotes.slice(-30).map(q => q.low));
        if (last.close < neckline) {
            findings.push({
                type: 'HEAD_SHOULDERS',
                confidence: 85,
                score: 9,
                message: 'Head & Shoulders Breakdown: Major trend reversal structure',
                stop_loss: rightShoulder + lastATR,
                target: neckline - (head - neckline)
            });
        }
    }

    // 17. INVERSE HEAD AND SHOULDERS (General)
    const lows = quotes.map(q => q.low);
    const leftShoulderLow = Math.min(...lows.slice(-60, -40));
    const headLow = Math.min(...lows.slice(-40, -20));
    const rightShoulderLow = Math.min(...lows.slice(-20));
    if (headLow < leftShoulderLow && headLow < rightShoulderLow && Math.abs(leftShoulderLow - rightShoulderLow) / leftShoulderLow < 0.05) {
        const necklineHigh = Math.max(...quotes.slice(-30).map(q => q.high));
        if (last.close > necklineHigh) {
            findings.push({
                type: 'INVERSE_HS',
                confidence: 88,
                score: 10,
                message: 'Inverse Head & Shoulders Breakout: Foundational reversal',
                stop_loss: rightShoulderLow - lastATR,
                target: necklineHigh + (necklineHigh - headLow)
            });
        }
    }

    // 18. BULL FLAG (General)
    const flagpole = quotes.slice(-30, -20);
    const flag = quotes.slice(-20);
    if (flagpole.length > 0) {
        const poleHeight = Math.max(...flagpole.map(q => q.high)) - Math.min(...flagpole.map(q => q.low));
        const flagHigh = Math.max(...flag.map(q => q.high));
        const flagLow = Math.min(...flag.map(q => q.low));
        if (flagHigh - flagLow < poleHeight * 0.3 && last.close > flagHigh) {
            findings.push({
                type: 'BULL_FLAG',
                confidence: 82,
                score: 8,
                message: 'Bull Flag breakout: Continuation of previous uptrend.',
                stop_loss: flagLow - lastATR,
                target: last.close + poleHeight
            });
        }
    }

    return findings.map(f => ({
        ...f,
        symbol: '',
        price: last.close,
        close: last.close,
        volume: last.volume,
        avg_volume: avgVol,
        date: last.date.toISOString().split('T')[0],
        support: last.close - lastATR,
        resistance: last.close + lastATR
    }));
};

// 🚀 3rd WAVE SETUP ENGINE (PRO)
const detectThirdWaveSetup = (quotes) => {
    if (quotes.length < 100) return [];

    const last = quotes[quotes.length - 1];
    const rsi = calculateRSI(quotes);
    const macd = calculateMACD(quotes);
    const obv = calculateOBV(quotes);
    const atr = calculateATR(quotes);

    const lastRSI = rsi[rsi.length - 1] || 50;
    const lastMACD = macd.macd[macd.macd.length - 1] || 0;
    const lastSignal = macd.signal[macd.signal.length - 1] || 0;
    const lastOBV = obv[obv.length - 1] || 0;
    const prevOBV = obv[obv.length - 2] || 0;
    const lastATR = atr[atr.length - 1] || (last.high - last.low) * 0.5;

    const avgVol = quotes.slice(-20).reduce((s, q) => s + q.volume, 0) / 20;

    // Wave 1: Strong impulse
    const wave1Start = Math.min(...quotes.slice(-100, -80).map(q => q.low));
    const wave1End = Math.max(...quotes.slice(-80, -60).map(q => q.high));
    const wave1Length = wave1End - wave1Start;
    const wave1Volume = quotes.slice(-80, -60).reduce((s, q) => s + q.volume, 0) / 20;

    // Wave 2: Correction (should retrace 38.2-61.8% of wave 1)
    const wave2Low = Math.min(...quotes.slice(-60, -40).map(q => q.low));
    const wave2Retrace = (wave1End - wave2Low) / wave1Length;

    // Wave 3: Strongest wave
    const wave3Start = wave2Low;
    const wave3End = Math.max(...quotes.slice(-40, -20).map(q => q.high));
    const wave3Length = wave3End - wave3Start;
    const wave3Volume = quotes.slice(-40, -20).reduce((s, q) => s + q.volume, 0) / 20;

    // Current wave (potential wave 5)
    const recentHigh = Math.max(...quotes.slice(-20).map(q => q.high));
    const recentLow = Math.min(...quotes.slice(-20).map(q => q.low));

    const findings = [];

    // Bullish Wave 3 setup
    if (wave1Length > 0 && wave2Retrace >= 0.382 && wave2Retrace <= 0.618) {
        const wave3Valid = wave3Length > wave1Length * 1.5;
        const volumeValid = wave3Volume > wave1Volume * 1.2;
        const momentumValid = lastMACD > lastSignal && lastRSI > 50;
        const obvValid = lastOBV > prevOBV;

        const confidence = [wave3Valid, volumeValid, momentumValid, obvValid].filter(Boolean).length;

        if (confidence >= 3) {
            findings.push({
                type: '3rd_WAVE_BULLISH',
                confidence: confidence >= 4 ? 98 : 82,
                score: confidence + 7,
                message: 'Elliott Wave 3 in progress: Heavy momentum and trend expansion',
                checklist: [
                    { label: "Wave 1 (Impulse) identified", status: true },
                    { label: "Wave 2 (Retrace) 38.2%-61.8%", status: true },
                    { label: "Wave 3 expansion (>1.618 of W1)", status: wave3Valid },
                    { label: "MACD/RSI Momentum alignment", status: momentumValid },
                    { label: "OBV Accumulation confirmation", status: obvValid }
                ],
                price: last.close,
                stop_loss: wave2Low - lastATR,
                target: wave3End + wave1Length * 1.618,
                wave1_length: wave1Length,
                wave2_retrace: wave2Retrace,
                wave3_length: wave3Length,
                wave3_ratio: wave3Length / wave1Length,
                volume: last.volume,
                avg_volume: avgVol
            });
        }
    }

    // Bearish Wave 3 setup (for downtrend)
    const wave1DownStart = Math.max(...quotes.slice(-100, -80).map(q => q.high));
    const wave1DownEnd = Math.min(...quotes.slice(-80, -60).map(q => q.low));
    const wave1DownLength = wave1DownStart - wave1DownEnd;

    const wave2UpHigh = Math.max(...quotes.slice(-60, -40).map(q => q.high));
    const wave2UpRetrace = (wave2UpHigh - wave1DownEnd) / wave1DownLength;

    const wave3DownEnd = Math.min(...quotes.slice(-40, -20).map(q => q.low));
    const wave3DownLength = wave2UpHigh - wave3DownEnd;

    if (wave1DownLength > 0 && wave2UpRetrace >= 0.382 && wave2UpRetrace <= 0.618) {
        const wave3Valid = wave3DownLength > wave1DownLength * 1.5;
        const volumeValid = quotes.slice(-40, -20).reduce((s, q) => s + q.volume, 0) / 20 >
            quotes.slice(-80, -60).reduce((s, q) => s + q.volume, 0) / 20 * 1.2;

        if (wave3Valid && volumeValid) {
            findings.push({
                type: '3rd_WAVE_BEARISH',
                confidence: 85,
                score: 8,
                message: 'Elliott Wave 3 Down: Strong selling pressure confirmed',
                checklist: [
                    { label: "Wave 1 Down (Impulse) complete", status: true },
                    { label: "Wave 2 Up (Retrace) 38.2%-61.8%", status: true },
                    { label: "Wave 3 Down expansion (>1.5x W1)", status: wave3Valid },
                    { label: "Volume Spiking on selloff", status: volumeValid }
                ],
                price: last.close,
                stop_loss: wave2UpHigh + lastATR,
                target: wave3DownEnd - wave1DownLength * 1.618,
                volume: last.volume,
                avg_volume: avgVol
            });
        }
    }

    return findings;
};

// 📦 ADVANCED BOX BREAKOUT/BREAKDOWN ENGINE (NSE PRO)
// Corrected and accurate logic for Indian Stock Market

const detectBoxBreakout = (quotes, symbol = '', timeframe = '1d') => {
    // ========== MULTI-TIMEFRAME CALIBRATED PARAMETERS ==========
    const timeframeConfig = {
        '5m': {
            minCandles: 35,
            lookback: 24,
            minTouches: 2,
            minInside: 0.65,
            widthRange: [0.3, 6.0],
            touchZone: 0.01,
            breakoutThreshold: 1.0005,
            confirmationThreshold: 1.001,
            volumeMultiplier: 1.2,
            nearBoundary: 0.01,
            maxExtension: 1.03,
            rsiBullish: [48, 78],
            rsiBearish: [22, 52]
        },
        '15m': {
            minCandles: 35,
            lookback: 25,
            minTouches: 2,
            minInside: 0.68,
            widthRange: [0.5, 8.0],
            touchZone: 0.012,
            breakoutThreshold: 1.001,
            confirmationThreshold: 1.002,
            volumeMultiplier: 1.25,
            nearBoundary: 0.012,
            maxExtension: 1.035,
            rsiBullish: [48, 78],
            rsiBearish: [22, 52]
        },
        '30m': {
            minCandles: 35,
            lookback: 28,
            minTouches: 2,
            minInside: 0.70,
            widthRange: [0.8, 10.0],
            touchZone: 0.012,
            breakoutThreshold: 1.0015,
            confirmationThreshold: 1.003,
            volumeMultiplier: 1.3,
            nearBoundary: 0.014,
            maxExtension: 1.04,
            rsiBullish: [48, 78],
            rsiBearish: [22, 52]
        },
        '1h': {
            minCandles: 35,
            lookback: 30,
            minTouches: 2,
            minInside: 0.70,
            widthRange: [1.0, 12.0],
            touchZone: 0.014,
            breakoutThreshold: 1.002,
            confirmationThreshold: 1.004,
            volumeMultiplier: 1.35,
            nearBoundary: 0.015,
            maxExtension: 1.04,
            rsiBullish: [48, 78],
            rsiBearish: [22, 52]
        },
        '1d': {
            minCandles: 45,
            lookback: 35,
            minTouches: 2,
            minInside: 0.75,
            widthRange: [1.5, 14.0],
            touchZone: 0.015,
            breakoutThreshold: 1.0025,
            confirmationThreshold: 1.005,
            volumeMultiplier: 1.4,
            nearBoundary: 0.018,
            maxExtension: 1.045,
            rsiBullish: [50, 78],
            rsiBearish: [22, 50]
        },
        '1wk': {
            minCandles: 35,
            lookback: 24,
            minTouches: 2,
            minInside: 0.72,
            widthRange: [2.0, 22.0],
            touchZone: 0.02,
            breakoutThreshold: 1.003,
            confirmationThreshold: 1.006,
            volumeMultiplier: 1.3,
            nearBoundary: 0.025,
            maxExtension: 1.06,
            rsiBullish: [50, 80],
            rsiBearish: [20, 50]
        },
        '1mo': {
            minCandles: 24,
            lookback: 16,
            minTouches: 2,
            minInside: 0.70,
            widthRange: [3.0, 35.0],
            touchZone: 0.025,
            breakoutThreshold: 1.004,
            confirmationThreshold: 1.008,
            volumeMultiplier: 1.25,
            nearBoundary: 0.03,
            maxExtension: 1.08,
            rsiBullish: [50, 82],
            rsiBearish: [18, 50]
        }
    };

    const config = timeframeConfig[timeframe] || timeframeConfig['1d'];
    const isIntraday = ['5m', '15m', '30m', '1h'].includes(timeframe);

    // Early exit if not enough data
    if (quotes.length < config.minCandles) return [];

    const results = [];
    const last = quotes[quotes.length - 1];
    const prevCandle = quotes[quotes.length - 2] || last;

    // ========== TECHNICAL INDICATORS ==========
    const rsiPeriod = isIntraday ? 9 : 14;
    const rsiArr = calculateRSI(quotes, rsiPeriod);
    const atrArr = calculateATR(quotes, isIntraday ? 10 : 14);
    const closePrices = quotes.map(q => q.close);
    const volumes = quotes.map(q => q.volume);

    const smaFast = calculateSMA(closePrices, isIntraday ? 9 : 20);
    const smaSlow = calculateSMA(closePrices, isIntraday ? 21 : 50);
    const volumeSMA = calculateSMA(volumes, isIntraday ? 14 : 20);

    const lastRSI = rsiArr[rsiArr.length - 1] || 50;
    const prevRSI = rsiArr[rsiArr.length - 2] || 50;
    const lastATR = atrArr[atrArr.length - 1] || (last.high - last.low);
    const lastSMAFast = smaFast[smaFast.length - 1] || last.close;
    const lastSMASlow = smaSlow[smaSlow.length - 1] || last.close;
    const avgVol = volumeSMA[volumeSMA.length - 1] || last.volume;

    // ========== DYNAMIC BOX DETECTION ==========
    const boxCandidates = detectMultipleBoxPeriods(quotes, config, timeframe);
    const selectedBox = selectBestBox(boxCandidates, last.close);
    if (!selectedBox) return [];

    const {
        support: boxSupport,
        resistance: boxResistance,
        lookback: boxLookback,
        touches,
        insidePercent
    } = selectedBox;

    // Avoid extended moves that already ran too far outside the box
    const minExtension = 2 - config.maxExtension;
    if (last.close > boxResistance * config.maxExtension || last.close < boxSupport * minExtension) {
        return [];
    }

    const boxWidth = boxResistance - boxSupport;
    const boxWidthPercent = (boxWidth / boxSupport) * 100;
    const qualityScore = calculateBoxQualityScore(touches, boxWidthPercent, insidePercent, config);

    // ========== CURRENT POSITION WITHIN BOX ==========
    const positionInBox = (last.close - boxSupport) / (boxWidth || 1);

    // ========== VOLUME & MOMENTUM ANALYSIS ==========
    const volumeSpike = analyzeVolumeSpike(volumes, avgVol, 5);
    const volumeRatio = volumeSpike.currentRatio;
    const momentum = analyzeMomentum(quotes.slice(-5));

    // Candle quality checks (prevent upper/lower wick fakeouts)
    const candleRange = (last.high - last.low) || 1e-6;
    const bullCloseStrength = (last.close - last.low) / candleRange;
    const bearCloseStrength = (last.high - last.close) / candleRange;
    const isBullCandle = last.close > last.open && bullCloseStrength >= 0.55;
    const isBearCandle = last.close < last.open && bearCloseStrength >= 0.55;

    // ========== CONFIRMED BOX, RETEST & PREDICTION DETECTION ==========
    const tl = detectTrendlineBreakout(quotes, boxLookback);
    const prev2Candle = quotes[quotes.length - 3] || prevCandle;

    // 1. Fresh Confirmed Breakout / Breakdown
    const isFreshBullBreak =
        prevCandle.close <= boxResistance * 1.003 ||
        (prevCandle.close > boxResistance && prev2Candle.close <= boxResistance * 1.003 && last.close > prevCandle.close);

    const bullBreakout =
        last.close >= boxResistance * config.breakoutThreshold &&
        isFreshBullBreak &&
        isBullCandle &&
        (volumeRatio >= config.volumeMultiplier || (lastRSI >= 52 && lastRSI <= 80 && momentum.bullish));

    const isFreshBearBreak =
        prevCandle.close >= boxSupport * 0.997 ||
        (prevCandle.close < boxSupport && prev2Candle.close >= boxSupport * 0.997 && last.close < prevCandle.close);

    const bearBreakout =
        last.close <= boxSupport * (2 - config.breakoutThreshold) &&
        isFreshBearBreak &&
        isBearCandle &&
        (volumeRatio >= config.volumeMultiplier || (lastRSI <= 48 && lastRSI >= 20 && momentum.bearish));

    // 2. Breakout Retest / Breakdown Retest (within last 2-6 bars, broke out, pulled back to zone, bouncing now)
    const retestLookback = quotes.slice(-7, -1);
    const hadRecentBullBreak = retestLookback.some(q => q.close > boxResistance * config.breakoutThreshold);
    const bullRetestTouch =
        last.low <= boxResistance * 1.008 &&
        last.low >= boxResistance * 0.988;
    const bullRetest =
        !bullBreakout &&
        hadRecentBullBreak &&
        bullRetestTouch &&
        last.close >= boxResistance * 0.998 &&
        isBullCandle &&
        lastRSI >= 50;

    const hadRecentBearBreak = retestLookback.some(q => q.close < boxSupport * (2 - config.breakoutThreshold));
    const bearRetestTouch =
        last.high >= boxSupport * 0.992 &&
        last.high <= boxSupport * 1.012;
    const bearRetest =
        !bearBreakout &&
        hadRecentBearBreak &&
        bearRetestTouch &&
        last.close <= boxSupport * 1.002 &&
        isBearCandle &&
        lastRSI <= 50;

    // 3. Pre-Breakout Coil Prediction (tight compression right at boundary)
    const distanceToRes = (boxResistance - last.close) / boxResistance;
    const distanceToSup = (last.close - boxSupport) / boxSupport;
    const nearBullishCoil =
        !bullBreakout &&
        !bullRetest &&
        distanceToRes >= 0 &&
        distanceToRes <= config.nearBoundary &&
        last.close > last.open &&
        bullCloseStrength >= 0.50 &&
        last.close >= lastSMAFast &&
        lastRSI >= 52 && lastRSI <= 74;

    const nearBearishCoil =
        !bearBreakout &&
        !bearRetest &&
        distanceToSup >= 0 &&
        distanceToSup <= config.nearBoundary &&
        last.close < last.open &&
        bearCloseStrength >= 0.50 &&
        last.close <= lastSMAFast &&
        lastRSI <= 48 && lastRSI >= 26;

    if (bullBreakout || bullRetest || nearBullishCoil) {
        const signalType = bullBreakout ? 'BREAKOUT' : bullRetest ? 'RETEST_BULL' : 'NEAR_RESISTANCE';
        let confidence = calculateIntradayConfidence({
            isBreakout: bullBreakout || bullRetest,
            isNearBreakout: nearBullishCoil,
            volumeRatio,
            rsi: lastRSI,
            rsiPrev: prevRSI,
            momentum,
            boxQuality: qualityScore,
            touches: touches.resistance,
            positionInBox,
            smaFast: lastSMAFast,
            smaSlow: lastSMASlow,
            currentPrice: last.close,
            atr: lastATR,
            boxWidth,
            config,
            candle: last,
            prevCandle,
            type: 'BULLISH'
        });

        if (tl.bullishBreakout) {
            confidence = Math.min(98, confidence + 5);
        }

        const minConf = bullBreakout ? 65 : bullRetest ? 66 : 68;
        if (confidence >= minConf) {
            results.push(createIntradayResult(
                'BULLISH',
                signalType,
                symbol,
                last,
                boxSupport,
                boxResistance,
                boxWidth,
                boxWidthPercent,
                boxLookback,
                touches,
                qualityScore,
                insidePercent,
                volumeRatio,
                lastRSI,
                momentum,
                lastSMAFast,
                lastSMASlow,
                lastATR,
                confidence,
                timeframe,
                tl
            ));
        }
    }

    if (bearBreakout || bearRetest || nearBearishCoil) {
        const signalType = bearBreakout ? 'BREAKDOWN' : bearRetest ? 'RETEST_BEAR' : 'NEAR_SUPPORT';
        let confidence = calculateIntradayConfidence({
            isBreakout: bearBreakout || bearRetest,
            isNearBreakout: nearBearishCoil,
            volumeRatio,
            rsi: lastRSI,
            rsiPrev: prevRSI,
            momentum,
            boxQuality: qualityScore,
            touches: touches.support,
            positionInBox,
            smaFast: lastSMAFast,
            smaSlow: lastSMASlow,
            currentPrice: last.close,
            atr: lastATR,
            boxWidth,
            config,
            candle: last,
            prevCandle,
            type: 'BEARISH'
        });

        if (tl.bearishBreakdown) {
            confidence = Math.min(98, confidence + 5);
        }

        const minConf = bearBreakout ? 65 : bearRetest ? 66 : 68;
        if (confidence >= minConf) {
            results.push(createIntradayResult(
                'BEARISH',
                signalType,
                symbol,
                last,
                boxSupport,
                boxResistance,
                boxWidth,
                boxWidthPercent,
                boxLookback,
                touches,
                qualityScore,
                insidePercent,
                volumeRatio,
                lastRSI,
                momentum,
                lastSMAFast,
                lastSMASlow,
                lastATR,
                confidence,
                timeframe,
                tl
            ));
        }
    }

    return results;
};

function detectTrendlineBreakout(quotes, lookback) {
    const slice = quotes.slice(-lookback - 1, -1);
    const last = quotes[quotes.length - 1];
    const prev = quotes[quotes.length - 2] || last;
    if (slice.length < 10) return { bullishBreakout: false, bearishBreakdown: false };

    const fitLine = (values) => {
        const n = values.length;
        let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
        for (let i = 0; i < n; i++) {
            sumX += i;
            sumY += values[i];
            sumXY += i * values[i];
            sumXX += i * i;
        }
        const denom = n * sumXX - sumX * sumX;
        if (denom === 0) return { slope: 0, projected: values[n - 1], projectedPrev: values[n - 2] };
        const slope = (n * sumXY - sumX * sumY) / denom;
        const intercept = (sumY - slope * sumX) / n;
        return {
            slope,
            projected: intercept + slope * n,
            projectedPrev: intercept + slope * (n - 1)
        };
    };

    const upper = fitLine(slice.map(q => q.high));
    const lower = fitLine(slice.map(q => q.low));

    const bullishBreakout = last.close > upper.projected * 1.001 && prev.close <= upper.projectedPrev * 1.005;
    const bearishBreakdown = last.close < lower.projected * 0.999 && prev.close >= lower.projectedPrev * 0.995;

    return { bullishBreakout, bearishBreakdown };
}

// ========== ENHANCED HELPER FUNCTIONS FOR INTRADAY ==========

function detectMultipleBoxPeriods(quotes, config, timeframe) {
    const candidates = [];
    const periods = [
        Math.max(12, Math.floor(config.lookback * 0.7)),
        config.lookback,
        Math.floor(config.lookback * 1.35)
    ];

    periods.forEach(lookback => {
        const startIdx = Math.max(0, quotes.length - lookback - 1);
        const slice = quotes.slice(startIdx, -1); // Exclude current breakout candle

        if (slice.length < 12) return;

        // Detect box using 3 complementary geometric methods
        const box1 = detectBoxByPercentile(slice, config.widthRange[0], config.widthRange[1]);
        const box2 = detectBoxByClustering(slice, config.widthRange[0], config.widthRange[1]);
        const box3 = detectBoxByBodyRange(slice, config.widthRange[0], config.widthRange[1]);

        [box1, box2, box3].forEach(box => {
            if (!box || !box.support || !box.resistance) return;

            const touches = detectTouches(slice, box.support, box.resistance, config.touchZone);
            if (touches.resistance < config.minTouches || touches.support < config.minTouches) return;

            const insidePercent = calculateInsidePercent(slice, box.support, box.resistance, timeframe);
            if (insidePercent < config.minInside) return;

            const volAnalysis = analyzeVolume(slice);
            const widthPct = ((box.resistance - box.support) / box.support) * 100;
            let quality = calculateBoxQualityScore(touches, widthPct, insidePercent, config);
            if (volAnalysis.contracting) {
                quality = Math.min(10, quality + 1);
            }

            candidates.push({
                ...box,
                lookback: slice.length,
                touches,
                insidePercent,
                quality,
                boxWidthPercent: widthPct,
                volRatio: volAnalysis.ratio
            });
        });
    });

    return candidates;
}

function selectBestBox(candidates, currentPrice) {
    if (candidates.length === 0) return null;

    const scored = candidates.map(c => {
        let score = c.quality * 5;

        // Prefer boxes where price is inside or right at the edge
        if (currentPrice >= c.support * 0.985 && currentPrice <= c.resistance * 1.015) {
            score += 20;
        }

        // Reward distinct S/R touches & high inside-box containment
        score += (c.touches.resistance + c.touches.support) * 3;
        score += c.insidePercent * 15;

        // Reward tight ranges
        const width = c.boxWidthPercent || (((c.resistance - c.support) / c.support) * 100);
        score += Math.max(0, 15 - width);

        return { ...c, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored[0];
}

function detectBoxByPercentile(slice, minWidth, maxWidth) {
    const highs = slice.map(q => q.high);
    const lows = slice.map(q => q.low);

    const sortedHighs = [...highs].sort((a, b) => a - b);
    const sortedLows = [...lows].sort((a, b) => a - b);

    // Use 95th/5th percentile to ignore single outlier wicks without shrinking the real box
    const resistance = sortedHighs[Math.floor((sortedHighs.length - 1) * 0.95)];
    const support = sortedLows[Math.floor((sortedLows.length - 1) * 0.05)];

    if (!resistance || !support || resistance <= support) return null;

    const width = ((resistance - support) / support) * 100;
    if (width < minWidth || width > maxWidth) return null;

    return { support, resistance };
}

function detectBoxByClustering(slice, minWidth, maxWidth) {
    const highs = slice.map(q => q.high);
    const lows = slice.map(q => q.low);
    const closes = slice.map(q => q.close);

    const allPrices = [...highs, ...lows, ...closes].sort((a, b) => a - b);
    const clusters = [];
    const tolerance = 0.01;

    allPrices.forEach(price => {
        let found = false;
        for (let cluster of clusters) {
            if (Math.abs(price - cluster.price) / cluster.price <= tolerance) {
                cluster.count++;
                cluster.price = (cluster.price * (cluster.count - 1) + price) / cluster.count;
                found = true;
                break;
            }
        }
        if (!found) {
            clusters.push({ price, count: 1 });
        }
    });

    if (clusters.length < 2) return null;

    const midPrice = (Math.max(...highs) + Math.min(...lows)) / 2;
    const lowerClusters = clusters.filter(c => c.price < midPrice).sort((a, b) => b.count - a.count);
    const upperClusters = clusters.filter(c => c.price > midPrice).sort((a, b) => b.count - a.count);

    if (lowerClusters.length === 0 || upperClusters.length === 0) return null;

    const support = lowerClusters[0].price;
    const resistance = upperClusters[0].price;

    if (resistance <= support) return null;
    const width = ((resistance - support) / support) * 100;
    if (width < minWidth || width > maxWidth) return null;

    return { support, resistance };
}

function detectBoxByBodyRange(slice, minWidth, maxWidth) {
    const bodyHighs = slice.map(q => Math.max(q.open, q.close));
    const bodyLows = slice.map(q => Math.min(q.open, q.close));

    const resistance = Math.max(...bodyHighs);
    const support = Math.min(...bodyLows);

    if (!resistance || !support || resistance <= support) return null;

    const width = ((resistance - support) / support) * 100;
    if (width < minWidth || width > maxWidth) return null;

    return { support, resistance };
}

function analyzeVolumeSpike(volumes, avgVol, lookback = 5) {
    const recent = volumes.slice(-lookback);
    const currentVolume = recent[recent.length - 1];
    const recentAvg = recent.slice(0, -1).reduce((s, v) => s + v, 0) / (lookback - 1);

    return {
        currentRatio: avgVol > 0 ? currentVolume / avgVol : 1,
        recentRatio: recentAvg > 0 ? currentVolume / recentAvg : 1,
        spiking: currentVolume > recentAvg * 1.3
    };
}

function analyzeMomentum(recentCandles) {
    if (recentCandles.length < 3) return { bullish: false, bearish: false, strength: 0 };

    const closes = recentCandles.map(c => c.close);
    const changes = [];

    for (let i = 1; i < closes.length; i++) {
        changes.push(closes[i] - closes[i - 1]);
    }

    const avgChange = changes.reduce((s, c) => s + c, 0) / changes.length;
    const positiveCount = changes.filter(c => c > 0).length;
    const negativeCount = changes.filter(c => c < 0).length;

    return {
        bullish: avgChange > 0 && positiveCount >= 2,
        bearish: avgChange < 0 && negativeCount >= 2,
        strength: Math.abs(avgChange) / (recentCandles[0].close || 1) * 100,
        consecutive: Math.max(positiveCount, negativeCount)
    };
}

function calculatePriceVelocity(recentCandles) {
    if (recentCandles.length < 2) return 0;

    const first = recentCandles[0].close;
    const last = recentCandles[recentCandles.length - 1].close;

    return (last - first) / first * 100;
}

function calculateIntradayConfidence(params) {
    const {
        isBreakout,
        isNearBreakout,
        volumeRatio,
        rsi,
        rsiPrev,
        momentum,
        boxQuality,
        touches,
        positionInBox,
        smaFast,
        smaSlow,
        currentPrice,
        atr,
        boxWidth,
        config,
        candle,
        prevCandle,
        type
    } = params;

    let confidence = isBreakout ? 70 : 60; // Base confidence
    const isBullish = type === 'BULLISH';

    // Volume score
    if (volumeRatio >= config.volumeMultiplier) confidence += 12;
    else if (volumeRatio >= 1.2) confidence += 6;
    else if (volumeRatio >= 1.0) confidence += 3;

    // RSI score
    if (isBullish) {
        if (rsi >= config.rsiBullish[0] && rsi <= config.rsiBullish[1]) confidence += 8;
        else if (rsi > config.rsiBullish[1] && rsi < 85) confidence += 4; // Overbought but still strong
        if (rsi > rsiPrev) confidence += 3;
    } else {
        if (rsi >= config.rsiBearish[0] && rsi <= config.rsiBearish[1]) confidence += 8;
        else if (rsi < config.rsiBearish[0] && rsi > 15) confidence += 4; // Oversold but still weak
        if (rsi < rsiPrev) confidence += 3;
    }

    // Momentum score
    if ((isBullish && momentum.bullish) || (!isBullish && momentum.bearish)) {
        confidence += 10;
        if (momentum.consecutive >= 2) confidence += 5;
        if (momentum.strength > 0.5) confidence += 3;
    }

    // Position score
    if (isBreakout) {
        confidence += 15;
    } else if (isNearBreakout) {
        confidence += 8;
        if ((isBullish && positionInBox > 0.85) || (!isBullish && positionInBox < 0.15)) {
            confidence += 5;
        }
    }

    // Box quality score
    confidence += Math.min(8, boxQuality * 2);

    // Touch count score
    confidence += Math.min(6, touches * 2);

    // SMA score
    if (isBullish && currentPrice > smaFast && currentPrice > smaSlow) confidence += 5;
    else if (!isBullish && currentPrice < smaFast && currentPrice < smaSlow) confidence += 5;
    else if (isBullish && currentPrice > smaFast) confidence += 2;
    else if (!isBullish && currentPrice < smaFast) confidence += 2;

    // Candle strength
    const bodySize = Math.abs(candle.close - candle.open);
    const candleRange = candle.high - candle.low;
    const bodyPercent = (bodySize / candleRange) * 100;

    if (bodyPercent > 70) confidence += 6;
    else if (bodyPercent > 50) confidence += 3;

    // Wick analysis
    if (isBullish) {
        const lowerWick = candle.low - Math.min(candle.open, candle.close);
        if (lowerWick > bodySize * 0.5) confidence += 4; // Hammer/bullish reversal
    } else {
        const upperWick = candle.high - Math.max(candle.open, candle.close);
        if (upperWick > bodySize * 0.5) confidence += 4; // Shooting star/bearish reversal
    }

    // ATR-based volatility score
    const volatilityPercent = (atr / currentPrice) * 100;
    if (volatilityPercent > 0.5 && volatilityPercent < 3) confidence += 4;

    return Math.min(95, confidence);
}

function createIntradayResult(type, signalType, symbol, last, support, resistance,
    boxWidth, boxWidthPercent, lookback, touches, quality, insidePercent,
    volumeRatio, rsi, momentum, smaFast, smaSlow, atr, confidence, timeframe, trendline = {}) {

    const isBullish = type === 'BULLISH';
    const currentPrice = last.close;

    // Calculate targets based on ATR and box width
    const target1 = isBullish ?
        currentPrice + boxWidth * 0.5 :
        currentPrice - boxWidth * 0.5;
    const target2 = isBullish ?
        currentPrice + boxWidth :
        currentPrice - boxWidth;
    const target3 = isBullish ?
        currentPrice + boxWidth * 1.5 :
        currentPrice - boxWidth * 1.5;

    // Tight institutional stop loss placed just inside the broken box boundary
    const stopLoss = isBullish ?
        Math.max(resistance - boxWidth * 0.35, last.low - atr * 0.2) :
        Math.min(support + boxWidth * 0.35, last.high + atr * 0.2);

    const formattedType = signalType === 'BREAKOUT' ? 'BOX_BREAKOUT_BULLISH' :
        signalType === 'BREAKDOWN' ? 'BOX_BREAKDOWN_BEARISH' :
            signalType === 'RETEST_BULL' ? 'BOX_RETEST_BULLISH' :
                signalType === 'RETEST_BEAR' ? 'BOX_RETEST_BEARISH' :
                    signalType === 'NEAR_RESISTANCE' ? 'AT_RESISTANCE_BULLISH' :
                        'AT_SUPPORT_BEARISH';

    const actionText = signalType === 'BREAKOUT' ? 'Breaking Resistance' :
        signalType === 'BREAKDOWN' ? 'Breaking Support' :
            signalType === 'RETEST_BULL' ? 'Breakout Retest Bounce' :
                signalType === 'RETEST_BEAR' ? 'Breakdown Retest Rejection' :
                    signalType === 'NEAR_RESISTANCE' ? 'Pre-Breakout Coil (Res)' :
                        'Pre-Breakdown Coil (Sup)';

    const level = (signalType === 'NEAR_RESISTANCE' || signalType === 'BREAKOUT' || signalType === 'RETEST_BULL') ? resistance : support;

    const rr1 = (Math.abs(target1 - currentPrice) / (Math.abs(currentPrice - stopLoss) || 1)).toFixed(2);
    const rr2 = (Math.abs(target2 - currentPrice) / (Math.abs(currentPrice - stopLoss) || 1)).toFixed(2);
    const rr3 = (Math.abs(target3 - currentPrice) / (Math.abs(currentPrice - stopLoss) || 1)).toFixed(2);
    const entryZone = isBullish
        ? `₹${(resistance * 1.001).toFixed(1)} - ₹${(resistance * 1.005).toFixed(1)}`
        : `₹${(support * 0.995).toFixed(1)} - ₹${(support * 0.999).toFixed(1)}`;

    return {
        symbol,
        type: formattedType,
        confidence,
        urgency: (signalType === 'BREAKOUT' || signalType === 'BREAKDOWN') ? 'HIGH' : 'MEDIUM',
        message: `${symbol}: ${actionText} at Rs.${level.toFixed(2)} | Vol ${volumeRatio.toFixed(1)}x | RSI ${rsi.toFixed(0)}`,

        box_details: {
            support: parseFloat(support.toFixed(2)),
            resistance: parseFloat(resistance.toFixed(2)),
            width_percent: parseFloat(boxWidthPercent.toFixed(2)),
            duration_candles: lookback,
            resistance_touches: touches.resistance,
            support_touches: touches.support,
            touches_resistance: touches.resistance,
            touches_support: touches.support,
            quality_score: quality,
            inside_percent: parseFloat((insidePercent * 100).toFixed(1)),
            consolidation: parseFloat((insidePercent * 100).toFixed(1)) + '%'
        },

        current_position: {
            price: parseFloat(currentPrice.toFixed(2)),
            distance_to_resistance: (((resistance - currentPrice) / resistance) * 100).toFixed(2) + '%',
            distance_to_support: (((currentPrice - support) / support) * 100).toFixed(2) + '%',
            position_in_box: (((currentPrice - support) / (resistance - support)) * 100).toFixed(0) + '%'
        },

        [isBullish ? 'breakout_details' : 'breakdown_details']: {
            price: parseFloat(currentPrice.toFixed(2)),
            volume_ratio: parseFloat(volumeRatio.toFixed(2)),
            rsi: parseFloat(rsi.toFixed(1)),
            [isBullish ? 'breakout_percent' : 'breakdown_percent']: isBullish ?
                (((currentPrice - resistance) / resistance) * 100).toFixed(2) + '%' :
                (((support - currentPrice) / support) * 100).toFixed(2) + '%'
        },

        breakout_signals: {
            volume_spike: volumeRatio > 1.5,
            trendline_confirmed: isBullish ? Boolean(trendline.bullishBreakout) : Boolean(trendline.bearishBreakdown),
            momentum: momentum.bullish ? 'BULLISH' : momentum.bearish ? 'BEARISH' : 'NEUTRAL',
            momentum_strength: momentum.strength.toFixed(2) + '%',
            rsi_momentum: rsi > 50 ? 'BULLISH' : 'BEARISH',
            above_sma_fast: currentPrice > smaFast,
            above_sma_slow: currentPrice > smaSlow
        },

        trade_plan: {
            entry_zone: entryZone,
            entry: isBullish ?
                [`Rs.${(resistance * 1.001).toFixed(2)} (Aggressive)`, `Rs.${(resistance * 1.005).toFixed(2)} (Conservative)`] :
                [`Rs.${(support * 0.999).toFixed(2)} (Aggressive)`, `Rs.${(support * 0.995).toFixed(2)} (Conservative)`],
            stop_loss: parseFloat(stopLoss.toFixed(2)),
            stop_loss_percent: ((Math.abs(currentPrice - stopLoss) / currentPrice) * 100).toFixed(2) + '%',
            target_1: parseFloat(target1.toFixed(2)),
            target_2: parseFloat(target2.toFixed(2)),
            target_3: parseFloat(target3.toFixed(2)),
            targets: [
                parseFloat(target1.toFixed(2)),
                parseFloat(target2.toFixed(2)),
                parseFloat(target3.toFixed(2))
            ],
            risk_reward_1: rr1,
            risk_reward: [rr1, rr2, rr3],
            expected_holding: timeframe
        },

        market_context: {
            volatility: ((atr / currentPrice) * 100).toFixed(2) + '%',
            volume_trend: volumeRatio > 1 ? 'Increasing' : 'Normal',
            trend: currentPrice > smaFast && smaFast > smaSlow ? 'UPTREND' :
                currentPrice < smaFast && smaFast < smaSlow ? 'DOWNTREND' : 'CONSOLIDATING'
        }
    };
}

// ========== HELPER FUNCTIONS ==========

function detectBoxBoundaries(slice, minWidthPercent, maxWidthPercent) {
    // Method 1: Percentile-based (robust to outliers)
    const highs = slice.map(q => q.high);
    const lows = slice.map(q => q.low);

    const sortedHighs = [...highs].sort((a, b) => a - b);
    const sortedLows = [...lows].sort((a, b) => a - b);

    const resIndex = Math.floor(sortedHighs.length * 0.85);
    const supIndex = Math.floor(sortedLows.length * 0.15);

    let boxResistance = sortedHighs[resIndex];
    let boxSupport = sortedLows[supIndex];

    // Method 2: Cluster detection (find price levels with most touches)
    const clusterResistance = findPriceCluster(highs, 0.02);
    const clusterSupport = findPriceCluster(lows, 0.02);

    // Use the more conservative (tighter) boundaries
    if (clusterResistance && clusterResistance < boxResistance) {
        boxResistance = clusterResistance;
    }
    if (clusterSupport && clusterSupport > boxSupport) {
        boxSupport = clusterSupport;
    }

    if (!boxResistance || !boxSupport || boxResistance <= boxSupport) {
        return { boxSupport: null, boxResistance: null };
    }

    const boxWidth = boxResistance - boxSupport;
    const boxWidthPercent = (boxWidth / boxSupport) * 100;

    // Validate width
    if (boxWidthPercent < minWidthPercent || boxWidthPercent > maxWidthPercent) {
        return { boxSupport: null, boxResistance: null };
    }

    return { boxSupport, boxResistance, boxWidth, boxWidthPercent };
}

function findPriceCluster(prices, tolerancePercent) {
    // Group prices into clusters
    const clusters = [];
    const tolerance = 0.01; // 1% tolerance

    prices.forEach(price => {
        let found = false;
        for (let cluster of clusters) {
            if (Math.abs(price - cluster.price) / cluster.price <= tolerance) {
                cluster.count++;
                cluster.price = (cluster.price * (cluster.count - 1) + price) / cluster.count;
                found = true;
                break;
            }
        }
        if (!found) {
            clusters.push({ price, count: 1 });
        }
    });

    // Find the most significant cluster
    clusters.sort((a, b) => b.count - a.count);
    return clusters.length > 0 ? clusters[0].price : null;
}

function detectTouches(slice, support, resistance, touchZone) {
    let touchesResistance = 0;
    let touchesSupport = 0;
    let lastResIdx = -10;
    let lastSupIdx = -10;

    slice.forEach((q, idx) => {
        // Debounced Resistance touch (at least 2 candles apart)
        const hitRes = Math.abs(q.high - resistance) / resistance <= touchZone ||
            (q.high >= resistance * (1 - touchZone) && q.close <= resistance * (1 + touchZone));
        if (hitRes && idx - lastResIdx >= 2) {
            touchesResistance++;
            lastResIdx = idx;
        }

        // Debounced Support touch (at least 2 candles apart)
        const hitSup = Math.abs(q.low - support) / support <= touchZone ||
            (q.low <= support * (1 + touchZone) && q.close >= support * (1 - touchZone));
        if (hitSup && idx - lastSupIdx >= 2) {
            touchesSupport++;
            lastSupIdx = idx;
        }
    });

    return { resistance: touchesResistance, support: touchesSupport };
}

function calculateInsidePercent(slice, support, resistance, timeframe) {
    const buffer = timeframe.includes('m') ? 0.008 : 0.012;

    const inside = slice.filter(q => {
        const bodyHigh = Math.max(q.open, q.close);
        const bodyLow = Math.min(q.open, q.close);
        return bodyHigh <= resistance * (1 + buffer) &&
            bodyLow >= support * (1 - buffer);
    }).length;

    return inside / slice.length;
}

function analyzeVolume(slice) {
    const half = Math.floor(slice.length / 2);
    const firstHalf = slice.slice(0, half);
    const secondHalf = slice.slice(half);

    const firstHalfAvg = firstHalf.reduce((s, q) => s + q.volume, 0) / (half || 1);
    const secondHalfAvg = secondHalf.reduce((s, q) => s + q.volume, 0) / ((slice.length - half) || 1);

    return {
        contracting: secondHalfAvg <= firstHalfAvg * 1.1,
        firstHalfAvg,
        secondHalfAvg,
        ratio: secondHalfAvg / firstHalfAvg
    };
}

function analyzeCandle(candle) {
    const bodySize = Math.abs(candle.close - candle.open);
    const candleRange = (candle.high - candle.low) || 1;
    const bodyPercent = (bodySize / candleRange) * 100;
    const upperWick = candle.high - Math.max(candle.open, candle.close);
    const lowerWick = Math.min(candle.open, candle.close) - candle.low;

    return {
        bodyPercent,
        isBullishCandle: candle.close > candle.open,
        isBearishCandle: candle.close < candle.open,
        upperWickPercent: (upperWick / candleRange) * 100,
        lowerWickPercent: (lowerWick / candleRange) * 100,
        isMarubozu: bodyPercent > 90,
        isDoji: bodyPercent < 10
    };
}

function calculateBoxQualityScore(touches, widthPercent, insidePercent, config) {
    const touchScore = Math.min(4, touches.resistance + touches.support - 1);

    let widthScore;
    if (widthPercent >= 5 && widthPercent <= 12) widthScore = 3;
    else if (widthPercent >= 4 && widthPercent <= 15) widthScore = 2;
    else widthScore = 1;

    const consScore = insidePercent >= 0.85 ? 3 : (insidePercent >= 0.75 ? 2 : 1);

    return Math.min(10, Math.round(touchScore + widthScore + consScore));
}



function createBreakoutResult(type, symbol, currentClose, resistance, support,
    boxWidth, boxWidthPercent, lookback, touches, qualityScore, insidePercent,
    volumeRatio, rsi, bodyPercent, isCandleType, sma1, sma2, atr,
    volumeContracting, rsiMomentum, resTouches, supTouches, timeframe, config, candleAnalysis) {

    const isBullish = type === 'BULLISH';

    // Adaptive confidence calculation
    let confidence = 65;

    // Volume (weighted more for intraday)
    const volumeWeight = timeframe.includes('m') ? 1.2 : 1;
    if (volumeRatio >= 2.5) confidence += 18 * volumeWeight;
    else if (volumeRatio >= 2.0) confidence += 13 * volumeWeight;
    else if (volumeRatio >= 1.5) confidence += 8 * volumeWeight;
    else if (volumeRatio >= 1.2) confidence += 4 * volumeWeight;

    // RSI conditions
    if (isBullish) {
        if (rsi > 55 && rsi < 78) confidence += 8;
        else if (rsi >= 50 && rsi <= 55) confidence += 3;
    } else {
        if (rsi < 45 && rsi > 20) confidence += 8;
        else if (rsi >= 45 && rsi <= 50) confidence += 3;
    }

    // Candle strength
    if (bodyPercent > 65 && isCandleType) confidence += 7;
    else if (bodyPercent > 40 && isCandleType) confidence += 3;

    // SMA conditions
    if (isBullish) {
        if (currentClose > sma1 && currentClose > sma2) confidence += 5;
        else if (currentClose > sma1) confidence += 2;
    } else {
        if (currentClose < sma1 && currentClose < sma2) confidence += 5;
        else if (currentClose < sma1) confidence += 2;
    }

    // Momentum
    if (rsiMomentum) confidence += 3;

    // Box quality
    if (qualityScore >= 7) confidence += 5;
    else if (qualityScore >= 5) confidence += 2;

    if (volumeContracting) confidence += 4;
    if (resTouches >= 3 && supTouches >= 3) confidence += 4;

    // Wick analysis (new)
    if (isBullish && candleAnalysis.lowerWickPercent > 60) confidence += 3; // Hammer-like
    if (!isBullish && candleAnalysis.upperWickPercent > 60) confidence += 3; // Shooting star-like

    confidence = Math.min(97, confidence);

    if (confidence < 70) return null;

    const basePrice = isBullish ? resistance : support;
    const breakoutPercent = isBullish ?
        ((currentClose - resistance) / resistance * 100) :
        ((support - currentClose) / support * 100);

    // Adaptive holding period
    const getHoldingPeriod = () => {
        if (timeframe.includes('m')) return '30-120 mins';
        if (timeframe === '1h') return '3-12 hours';
        if (timeframe === '1d') return '2-10 days';
        if (timeframe === '1wk') return '2-6 weeks';
        return '1-3 months';
    };

    return {
        symbol,
        type: `BOX_BREAKOUT_${type}`,
        confidence,
        score: qualityScore,
        message: `${symbol}: ${type} Breakout at Rs.${currentClose.toFixed(2)} | Box ${boxWidthPercent.toFixed(1)}% | Vol ${volumeRatio.toFixed(1)}x | RSI ${rsi.toFixed(0)}`,

        box_details: {
            support: parseFloat(support.toFixed(2)),
            resistance: parseFloat(resistance.toFixed(2)),
            width_percent: parseFloat(boxWidthPercent.toFixed(2)),
            duration_candles: lookback,
            resistance_touches: touches.resistance,
            support_touches: touches.support,
            quality_score: qualityScore,
            inside_percent: parseFloat((insidePercent * 100).toFixed(1))
        },

        breakout_details: {
            price: parseFloat(currentClose.toFixed(2)),
            breakout_percent: breakoutPercent.toFixed(2) + '%',
            volume_ratio: parseFloat(volumeRatio.toFixed(2)),
            rsi: parseFloat(rsi.toFixed(1)),
            candle_body: parseFloat(bodyPercent.toFixed(0)) + '%',
            candle_type: isCandleType ? (isBullish ? 'Bullish' : 'Bearish') : 'Doji'
        },

        trade_plan: {
            entry_zone: isBullish ?
                `Rs.${(resistance * 1.002).toFixed(2)} - Rs.${(resistance * 1.015).toFixed(2)}` :
                `Rs.${(support * 0.998).toFixed(2)} - Rs.${(support * 0.985).toFixed(2)}`,
            stop_loss: parseFloat((isBullish ? resistance - atr * 0.5 : support + atr * 0.5).toFixed(2)),
            stop_loss_percent: ((atr * 0.5 / currentClose) * 100).toFixed(2) + '%',
            target_1: parseFloat((isBullish ? currentClose + boxWidth : currentClose - boxWidth).toFixed(2)),
            target_2: parseFloat((isBullish ? currentClose + boxWidth * 1.5 : currentClose - boxWidth * 1.5).toFixed(2)),
            target_3: parseFloat((isBullish ? currentClose + boxWidth * 2.0 : currentClose - boxWidth * 2.0).toFixed(2)),
            risk_reward_1: parseFloat((boxWidth / (atr * 0.5)).toFixed(2)),
            expected_holding: getHoldingPeriod()
        },

        market_context: {
            vs_sma: ((currentClose / sma1 - 1) * 100).toFixed(2) + '%',
            vs_sma_longer: ((currentClose / sma2 - 1) * 100).toFixed(2) + '%',
            atr_percent: ((atr / currentClose) * 100).toFixed(2) + '%',
            volume_contracting_before: volumeContracting,
            timeframe: timeframe
        }
    };
}

function calculateSMA(values, period) {
    const sma = [];

    for (let i = period - 1; i < values.length; i++) {
        const sum = values.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
        sma.push(sum / period);
    }

    // Pad beginning
    while (sma.length < values.length) {
        sma.unshift(sma[0] || values[0] || 0);
    }

    return sma;
}

function calculateConsolidationScore(boxSlice) {
    if (boxSlice.length < 5) return 0;

    // Calculate price movement consistency
    const closes = boxSlice.map(q => q.close);
    const changes = [];

    for (let i = 1; i < closes.length; i++) {
        changes.push(Math.abs(closes[i] - closes[i - 1]) / closes[i - 1]);
    }

    const avgChange = changes.reduce((a, b) => a + b, 0) / changes.length;
    const changeStdDev = Math.sqrt(
        changes.map(c => Math.pow(c - avgChange, 2)).reduce((a, b) => a + b, 0) / changes.length
    );

    // Low standard deviation means tight consolidation
    if (changeStdDev < 0.005) return 2; // Very tight
    if (changeStdDev < 0.01) return 1.5; // Moderate
    if (changeStdDev < 0.015) return 1; // Loose but acceptable

    return 0.5; // Very loose consolidation
}

// Optional: Add F&O specific detection
function detectFOConfirmation(symbol, foData) {
    // Implement if you have F&O data
    // Check OI changes, PCR, etc.
    return {
        isFOStock: false,
        oiChange: 0,
        pcr: 0,
        confirmation: 'neutral'
    };
}


// 🕯️ HEIKIN ASHI TREND ENGINE (ENHANCED)
const detectHA = (quotes) => {
    if (quotes.length < 30) return [];

    // Calculate Heikin-Ashi
    const ha = [];
    for (let i = 0; i < quotes.length; i++) {
        if (i === 0) {
            ha.push({
                ...quotes[i],
                haClose: (quotes[i].open + quotes[i].high + quotes[i].low + quotes[i].close) / 4,
                haOpen: (quotes[i].open + quotes[i].close) / 2
            });
        } else {
            const haClose = (quotes[i].open + quotes[i].high + quotes[i].low + quotes[i].close) / 4;
            const haOpen = (ha[i - 1].haOpen + ha[i - 1].haClose) / 2;
            const haHigh = Math.max(quotes[i].high, haOpen, haClose);
            const haLow = Math.min(quotes[i].low, haOpen, haClose);

            ha.push({
                ...quotes[i],
                haOpen,
                haClose,
                haHigh,
                haLow
            });
        }
    }

    const lastHA = ha[ha.length - 1];
    const prevHA = ha[ha.length - 2];
    const prev2HA = ha[ha.length - 3];

    const findings = [];

    // Strong HA trend identification
    const isHAStrongBullish = lastHA.haClose > lastHA.haOpen &&
        lastHA.haLow > lastHA.haOpen &&
        lastHA.haClose > prevHA.haClose;

    const isHAStrongBearish = lastHA.haClose < lastHA.haOpen &&
        lastHA.haHigh < lastHA.haOpen &&
        lastHA.haClose < prevHA.haClose;

    // HA Reversal signals
    const isHABullishReversal = prevHA.haClose < prevHA.haOpen &&
        lastHA.haClose > lastHA.haOpen &&
        lastHA.haClose > prevHA.haHigh;

    const isHABearishReversal = prevHA.haClose > prevHA.haOpen &&
        lastHA.haClose < lastHA.haOpen &&
        lastHA.haClose < prevHA.haLow;

    // HA Continuation with momentum
    const isHAMomentumBullish = isHAStrongBullish && lastHA.haClose - lastHA.haOpen >
        (prevHA.haClose - prevHA.haOpen) * 1.2;

    const isHAMomentumBearish = isHAStrongBearish && lastHA.haOpen - lastHA.haClose >
        (prevHA.haOpen - prevHA.haClose) * 1.2;

    if (isHAMomentumBullish) {
        findings.push({
            type: 'HA_MOMENTUM_BULL',
            confidence: 'HIGH',
            message: 'Heikin-Ashi strong bullish momentum',
            entry: quotes[quotes.length - 1].close,
            stop_loss: lastHA.haLow,
            target: lastHA.haClose + (lastHA.haClose - lastHA.haOpen) * 3,
            ha_trend: 'BULLISH'
        });
    }

    if (isHAMomentumBearish) {
        findings.push({
            type: 'HA_MOMENTUM_BEAR',
            confidence: 'HIGH',
            message: 'Heikin-Ashi strong bearish momentum',
            entry: quotes[quotes.length - 1].close,
            stop_loss: lastHA.haHigh,
            target: lastHA.haClose - (lastHA.haOpen - lastHA.haClose) * 3,
            ha_trend: 'BEARISH'
        });
    }

    if (isHABullishReversal) {
        findings.push({
            type: 'HA_REVERSAL_BULL',
            confidence: 'MEDIUM',
            message: 'Heikin-Ashi bullish reversal',
            entry: quotes[quotes.length - 1].close,
            stop_loss: Math.min(prevHA.haLow, lastHA.haLow),
            target: lastHA.haClose + (lastHA.haClose - lastHA.haOpen) * 2,
            ha_trend: 'REVERSAL'
        });
    }

    if (isHABearishReversal) {
        findings.push({
            type: 'HA_REVERSAL_BEAR',
            confidence: 'MEDIUM',
            message: 'Heikin-Ashi bearish reversal',
            entry: quotes[quotes.length - 1].close,
            stop_loss: Math.max(prevHA.haHigh, lastHA.haHigh),
            target: lastHA.haClose - (lastHA.haOpen - lastHA.haClose) * 2,
            ha_trend: 'REVERSAL'
        });
    }

    return findings.map(f => ({
        ...f,
        price: quotes[quotes.length - 1].close,
        date: quotes[quotes.length - 1].date.toISOString().split('T')[0]
    }));
};

// 📐 ENDING DIAGONAL ENGINE (PRO VERSION)
const detectEndingDiagonal = (quotes) => {
    if (quotes.length < 100) return [];

    const last = quotes[quotes.length - 1];
    const rsi = calculateRSI(quotes);
    const macd = calculateMACD(quotes);
    const atr = calculateATR(quotes);

    const lastRSI = rsi[rsi.length - 1] || 50;
    const rsi5 = rsi[rsi.length - 5] || 50;
    const rsi10 = rsi[rsi.length - 10] || 50;
    const lastATR = atr[atr.length - 1] || (last.high - last.low) * 0.5;

    const avgVol = quotes.slice(-20).reduce((s, q) => s + q.volume, 0) / 20;

    // Find significant swing points using local maxima/minima
    const findSwingHighs = (data, window = 10) => {
        const swings = [];
        for (let i = window; i < data.length - window; i++) {
            const slice = data.slice(i - window, i + window + 1);
            if (data[i].high === Math.max(...slice.map(q => q.high))) {
                swings.push({ ...data[i], index: i });
            }
        }
        return swings;
    };

    const findSwingLows = (data, window = 10) => {
        const swings = [];
        for (let i = window; i < data.length - window; i++) {
            const slice = data.slice(i - window, i + window + 1);
            if (data[i].low === Math.min(...slice.map(q => q.low))) {
                swings.push({ ...data[i], index: i });
            }
        }
        return swings;
    };

    const swingHighs = findSwingHighs(quotes);
    const swingLows = findSwingLows(quotes);

    const findings = [];

    // BEARISH ENDING DIAGONAL (for top)
    if (swingHighs.length >= 5) {
        const recentHighs = swingHighs.slice(-5);

        // Check for higher highs but slowing momentum
        const pricesIncreasing = recentHighs[1].high > recentHighs[0].high &&
            recentHighs[2].high > recentHighs[1].high &&
            recentHighs[3].high > recentHighs[2].high &&
            recentHighs[4].high > recentHighs[3].high;

        // Check for converging trendlines (decreasing rate of increase)
        const slope1 = (recentHighs[2].high - recentHighs[0].high) / (recentHighs[2].index - recentHighs[0].index);
        const slope2 = (recentHighs[4].high - recentHighs[2].high) / (recentHighs[4].index - recentHighs[2].index);
        const converging = slope2 < slope1;

        // RSI divergence
        const rsiDivergence = lastRSI < rsi5 && rsi5 < rsi10;

        // Volume divergence
        const volumeDivergence = recentHighs[4].volume < recentHighs[3].volume &&
            recentHighs[3].volume < recentHighs[2].volume;

        if (pricesIncreasing && (converging || rsiDivergence || volumeDivergence)) {
            const confidence = [converging, rsiDivergence, volumeDivergence].filter(Boolean).length;

            if (last.close < recentHighs[4].low) { // Breakdown
                findings.push({
                    type: 'ENDING_DIAGONAL_BEARISH',
                    confidence: confidence >= 2 ? 'HIGH' : 'MEDIUM',
                    message: 'Bearish Ending Diagonal breakdown',
                    entry: last.close,
                    stop_loss: recentHighs[4].high + lastATR,
                    target: recentHighs[0].low - (recentHighs[4].high - recentHighs[0].low),
                    structure: pricesIncreasing ? 'HIGHER_HIGHS' : 'COMPLEX',
                    converging: converging,
                    rsi_divergence: rsiDivergence,
                    volume_divergence: volumeDivergence
                });
            }
        }
    }

    // BULLISH ENDING DIAGONAL (for bottom)
    if (swingLows.length >= 5) {
        const recentLows = swingLows.slice(-5);

        // Check for lower lows but slowing momentum
        const pricesDecreasing = recentLows[1].low < recentLows[0].low &&
            recentLows[2].low < recentLows[1].low &&
            recentLows[3].low < recentLows[2].low &&
            recentLows[4].low < recentLows[3].low;

        // Check for converging trendlines (decreasing rate of decrease)
        const slope1 = (recentLows[2].low - recentLows[0].low) / (recentLows[2].index - recentLows[0].index);
        const slope2 = (recentLows[4].low - recentLows[2].low) / (recentLows[4].index - recentLows[2].index);
        const converging = slope2 > slope1; // Slopes becoming less negative

        // RSI divergence
        const rsiDivergence = lastRSI > rsi5 && rsi5 > rsi10;

        // Volume divergence
        const volumeDivergence = recentLows[4].volume < recentLows[3].volume &&
            recentLows[3].volume < recentLows[2].volume;

        if (pricesDecreasing && (converging || rsiDivergence || volumeDivergence)) {
            const confidence = [converging, rsiDivergence, volumeDivergence].filter(Boolean).length;

            if (last.close > recentLows[4].high) { // Breakout
                findings.push({
                    type: 'ENDING_DIAGONAL_BULLISH',
                    confidence: confidence >= 2 ? 'HIGH' : 'MEDIUM',
                    message: 'Bullish Ending Diagonal breakout',
                    entry: last.close,
                    stop_loss: recentLows[4].low - lastATR,
                    target: recentLows[0].high + (recentLows[0].high - recentLows[4].low),
                    structure: pricesDecreasing ? 'LOWER_LOWS' : 'COMPLEX',
                    converging: converging,
                    rsi_divergence: rsiDivergence,
                    volume_divergence: volumeDivergence
                });
            }
        }
    }

    return findings.map(f => ({
        ...f,
        price: last.close,
        volume: last.volume,
        avg_volume: avgVol,
        date: last.date.toISOString().split('T')[0]
    }));
};

// 📐 TRIANGLE BREAKOUT ENGINE (PRO)
const detectTriangleBreakout = (quotes) => {
    if (quotes.length < 100) return [];

    const last = quotes[quotes.length - 1];
    const prev = quotes[quotes.length - 2];
    const rsi = calculateRSI(quotes);
    const macd = calculateMACD(quotes);
    const atr = calculateATR(quotes);

    const lastRSI = rsi[rsi.length - 1] || 50;
    const lastMACD = macd.macd[macd.macd.length - 1] || 0;
    const lastSignal = macd.signal[macd.signal.length - 1] || 0;
    const lastATR = atr[atr.length - 1] || (last.high - last.low) * 0.5;

    const avgVol = quotes.slice(-20).reduce((s, q) => s + q.volume, 0) / 20;

    // Find significant swing points
    const findSwingHighs = (data, window = 15) => {
        const swings = [];
        for (let i = window; i < data.length - window; i++) {
            const slice = data.slice(i - window, i + window + 1);
            if (data[i].high === Math.max(...slice.map(q => q.high))) {
                swings.push({ price: data[i].high, index: i, date: data[i].date });
            }
        }
        return swings;
    };

    const findSwingLows = (data, window = 15) => {
        const swings = [];
        for (let i = window; i < data.length - window; i++) {
            const slice = data.slice(i - window, i + window + 1);
            if (data[i].low === Math.min(...slice.map(q => q.low))) {
                swings.push({ price: data[i].low, index: i, date: data[i].date });
            }
        }
        return swings;
    };

    const swingHighs = findSwingHighs(quotes);
    const swingLows = findSwingLows(quotes);

    const findings = [];

    // SYMMETRICAL TRIANGLE
    if (swingHighs.length >= 3 && swingLows.length >= 3) {
        const recentHighs = swingHighs.slice(-3);
        const recentLows = swingLows.slice(-3);

        // Check for lower highs
        const lowerHighs = recentHighs[2].price < recentHighs[1].price &&
            recentHighs[1].price < recentHighs[0].price;

        // Check for higher lows
        const higherLows = recentLows[2].price > recentLows[1].price &&
            recentLows[1].price > recentLows[0].price;

        if (lowerHighs && higherLows) {
            // Calculate trendlines
            const highSlope = (recentHighs[2].price - recentHighs[0].price) /
                (recentHighs[2].index - recentHighs[0].index);
            const lowSlope = (recentLows[2].price - recentLows[0].price) /
                (recentLows[2].index - recentLows[0].index);

            // Project current resistance and support
            const currentResistance = recentHighs[2].price + highSlope *
                (quotes.length - 1 - recentHighs[2].index);
            const currentSupport = recentLows[2].price + lowSlope *
                (quotes.length - 1 - recentLows[2].index);

            // Bullish breakout
            if (last.close > currentResistance && prev.close <= currentResistance) {
                const volumeConfirmed = last.volume > avgVol * 1.2;
                const momentumConfirmed = lastMACD > lastSignal && lastRSI > 50;

                findings.push({
                    type: 'SYMMETRICAL_TRIANGLE_BULL',
                    confidence: volumeConfirmed && momentumConfirmed ? 91 : 78,
                    score: (volumeConfirmed ? 2 : 0) + (momentumConfirmed ? 3 : 0) + 5,
                    message: 'Symmetrical Triangle: Volatility compression breakout',
                    checklist: [
                        { label: "Series of Lower Highs found", status: true },
                        { label: "Series of Higher Lows found", status: true },
                        { label: "Price closed above Resistance", status: true },
                        { label: "Volume Acceleration confirmed", status: volumeConfirmed },
                        { label: "MACD/RSI Momentum alignment", status: momentumConfirmed }
                    ],
                    price: last.close,
                    stop_loss: currentSupport - lastATR,
                    target: last.close + (recentHighs[0].price - recentLows[0].price),
                    volume: last.volume,
                    avg_volume: avgVol
                });
            }

            // Bearish breakdown
            if (last.close < currentSupport && prev.close >= currentSupport) {
                const volumeConfirmed = last.volume > avgVol * 1.2;
                const momentumConfirmed = lastMACD < lastSignal && lastRSI < 50;

                findings.push({
                    type: 'SYMMETRICAL_TRIANGLE_BEAR',
                    confidence: volumeConfirmed && momentumConfirmed ? 'HIGH' : 'MEDIUM',
                    message: 'Symmetrical Triangle bearish breakdown',
                    entry: last.close,
                    stop_loss: currentResistance + lastATR,
                    target: last.close - (recentHighs[0].price - recentLows[0].price),
                    volume_ratio: last.volume / avgVol,
                    rsi: lastRSI,
                    macd_histogram: lastMACD - lastSignal
                });
            }
        }
    }

    // ASCENDING TRIANGLE (bullish)
    if (swingHighs.length >= 2 && swingLows.length >= 3) {
        const recentHighs = swingHighs.slice(-2);
        const recentLows = swingLows.slice(-3);

        // Check for flat resistance
        const flatResistance = Math.abs(recentHighs[1].price - recentHighs[0].price) /
            recentHighs[0].price < 0.02;

        // Check for higher lows
        const higherLows = recentLows[2].price > recentLows[1].price &&
            recentLows[1].price > recentLows[0].price;

        if (flatResistance && higherLows) {
            const resistance = recentHighs[1].price;

            if (last.close > resistance && prev.close <= resistance) {
                findings.push({
                    type: 'ASCENDING_TRIANGLE',
                    confidence: last.volume > avgVol * 1.5 ? 'HIGH' : 'MEDIUM',
                    message: 'Ascending Triangle bullish breakout',
                    entry: last.close,
                    stop_loss: recentLows[2].price - lastATR,
                    target: last.close + (resistance - recentLows[0].price),
                    volume_spike: last.volume > avgVol * 1.5
                });
            }
        }
    }

    // DESCENDING TRIANGLE (bearish)
    if (swingHighs.length >= 3 && swingLows.length >= 2) {
        const recentHighs = swingHighs.slice(-3);
        const recentLows = swingLows.slice(-2);

        // Check for lower highs
        const lowerHighs = recentHighs[2].price < recentHighs[1].price &&
            recentHighs[1].price < recentHighs[0].price;

        // Check for flat support
        const flatSupport = Math.abs(recentLows[1].price - recentLows[0].price) /
            recentLows[0].price < 0.02;

        if (lowerHighs && flatSupport) {
            const support = recentLows[1].price;

            if (last.close < support && prev.close >= support) {
                findings.push({
                    type: 'DESCENDING_TRIANGLE',
                    confidence: last.volume > avgVol * 1.5 ? 'HIGH' : 'MEDIUM',
                    message: 'Descending Triangle bearish breakdown',
                    entry: last.close,
                    stop_loss: recentHighs[2].price + lastATR,
                    target: last.close - (recentHighs[0].price - support),
                    volume_spike: last.volume > avgVol * 1.5
                });
            }
        }
    }

    return findings.map(f => ({
        ...f,
        price: last.close,
        volume: last.volume,
        avg_volume: avgVol,
        date: last.date.toISOString().split('T')[0]
    }));
};

// 💎 SMM DECISION ENGINE (Double Screen System)
const detectSMMSetup = async (symbol, currentInterval) => {
    const higherIntervalMap = { '15m': '1h', '1h': '1d', '1d': '1wk', '1wk': '1mo' };
    const higherInterval = higherIntervalMap[currentInterval] || '1mo';

    const currentData = await fetchYahooData(symbol, currentInterval);
    const higherData = await fetchYahooData(symbol, higherInterval);

    if (currentData.length < 50 || higherData.length < 50) return [];

    const last = currentData[currentData.length - 1];
    const prev = currentData[currentData.length - 2];

    // Calculate indicators
    const currentEMA20 = calculateEMA(currentData, 20);
    const currentEMA50 = calculateEMA(currentData, 50);
    const currentRSI = calculateRSI(currentData);
    const currentMACD = calculateMACD(currentData);
    const currentATR = calculateATR(currentData);

    const htfEMA20 = calculateEMA(higherData, 20);
    const htfEMA50 = calculateEMA(higherData, 50);
    const htfRSI = calculateRSI(higherData);

    const lastRSI = currentRSI[currentRSI.length - 1] || 50;
    const lastHTFRSI = htfRSI[htfRSI.length - 1] || 50;
    const lastMACD = currentMACD.macd[currentMACD.macd.length - 1] || 0;
    const lastSignal = currentMACD.signal[currentMACD.signal.length - 1] || 0;
    const lastATR = currentATR[currentATR.length - 1] || (last.high - last.low) * 0.5;

    const avgVol = currentData.slice(-20).reduce((s, q) => s + q.volume, 0) / 20;

    // Tide (HTF) Trend
    const htfTrendUp = higherData[higherData.length - 1].close > htfEMA20[htfEMA20.length - 1];
    const htfTrendDown = higherData[higherData.length - 1].close < htfEMA20[htfEMA20.length - 1];

    // Wave (Current TF) Momentum
    const waveBullish = last.close > currentEMA20[currentEMA20.length - 1] && lastRSI > 50;
    const waveBearish = last.close < currentEMA20[currentEMA20.length - 1] && lastRSI < 50;

    const findings = [];

    // 🏆 BULL HAT SETUP
    if (htfTrendUp) {
        const rsiValid = lastRSI > 45;
        const emaValid = last.close > currentEMA50[currentEMA50.length - 1];
        const macdCrossing = lastMACD > lastSignal;
        const volConfirmation = last.volume > avgVol;
        const priceAction = last.close > prev.high;

        const score = [rsiValid, emaValid, macdCrossing, volConfirmation, priceAction].filter(Boolean).length;

        if (score >= 3) {
            findings.push({
                type: 'SMM_BULL_HAT',
                confidence: score === 5 ? 'VERY_HIGH' : score >= 4 ? 'HIGH' : 'MEDIUM',
                score: score,
                message: 'Bull Hat Detected: Market tide is rising, wave alignment complete.',
                checklist: [
                    { label: "Market Tide (HTF) is Bullish", status: true },
                    { label: "Wave Momentum (RSI > 45)", status: rsiValid },
                    { label: "Price above Primary Support (EMA50)", status: emaValid },
                    { label: "MACD Momentum Cross", status: macdCrossing },
                    { label: "Volume Force Confirmation", status: volConfirmation }
                ],
                price: last.close,
                stop_loss: Math.min(last.low, currentEMA50[currentEMA50.length - 1]) - lastATR,
                target: last.close + (last.close - currentEMA50[currentEMA50.length - 1]) * 4,
                volume: last.volume,
                avg_volume: avgVol,
                date: last.date.toISOString().split('T')[0]
            });
        }
    }

    // 🏆 BEAR HAT SETUP
    if (htfTrendDown) {
        const rsiValid = lastRSI < 55;
        const emaValid = last.close < currentEMA50[currentEMA50.length - 1];
        const macdCrossing = lastMACD < lastSignal;
        const volConfirmation = last.volume > avgVol;
        const priceAction = last.close < prev.low;

        const score = [rsiValid, emaValid, macdCrossing, volConfirmation, priceAction].filter(Boolean).length;

        if (score >= 3) {
            findings.push({
                type: 'SMM_BEAR_HAT',
                confidence: score === 5 ? 'VERY_HIGH' : score >= 4 ? 'HIGH' : 'MEDIUM',
                score: score,
                message: 'Bear Hat Detected: Market tide is falling, wave breakdown confirmed.',
                checklist: [
                    { label: "Market Tide (HTF) is Bearish", status: true },
                    { label: "Wave Weakness (RSI < 55)", status: rsiValid },
                    { label: "Price below Primary Resistance (EMA50)", status: emaValid },
                    { label: "MACD Bearish Cross", status: macdCrossing },
                    { label: "Selling Volume Pressure", status: volConfirmation }
                ],
                price: last.close,
                stop_loss: Math.max(last.high, currentEMA50[currentEMA50.length - 1]) + lastATR,
                target: last.close - (currentEMA50[currentEMA50.length - 1] - last.close) * 4,
                volume: last.volume,
                avg_volume: avgVol,
                date: last.date.toISOString().split('T')[0]
            });
        }
    }

    return findings.map(f => ({
        ...f,
        symbol: symbol.replace('.NS', '')
    }));
};

// Helper functions
const isNeutral = (q) => Math.abs(q.close - q.open) < (q.high - q.low) * 0.3;
const isBullish = (q) => q.close > q.open;
const isBearish = (q) => q.close < q.open;

// Data Fetching
const yahooQuoteCache = new Map();
const yahooInflight = new Map();

const fetchYahooData = async (symbol, interval) => {
    const cacheKey = `${symbol}:${interval}`;
    const cached = yahooQuoteCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
        return cached.data;
    }
    if (yahooInflight.has(cacheKey)) {
        return yahooInflight.get(cacheKey);
    }

    const promise = (async () => {
        try {
            let range = '2y';           // 1d  → ~496 candles (sufficient for 200 EMA)
            if (interval === '5m') range = '5d';    // 5m  → ~375 candles
            if (interval === '15m') range = '1mo';  // 15m → ~500 candles
            if (interval === '30m') range = '1mo';  // 30m → ~250 candles
            if (interval === '1h') range = '3mo';   // 1h  → ~420 candles
            if (interval === '1wk') range = '5y';   // 1wk → ~260 candles
            if (interval === '1mo') range = 'max';  // 1mo → max available

            const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=${interval}&range=${range}`;
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 8000);

            const response = await fetch(url, {
                headers: { 'User-Agent': 'Mozilla/5.0' },
                signal: controller.signal
            });
            clearTimeout(timeout);

            if (!response.ok) {
                return [];
            }

            const data = await response.json();
            const res = data.chart.result?.[0];
            if (!res || !res.timestamp) return [];

            const q = res.indicators.quote[0];
            const adj = res.indicators.adjclose?.[0]?.adjclose || q.close;

            const parsed = res.timestamp.map((t, i) => ({
                date: new Date(t * 1000),
                open: q.open[i] || q.close[i],
                high: q.high[i] || q.close[i],
                low: q.low[i] || q.close[i],
                close: q.close[i] || adj[i],
                volume: q.volume[i] || 0
            })).filter(x => x.close != null && !isNaN(x.close));

            if (parsed.length > 0) {
                yahooQuoteCache.set(cacheKey, {
                    data: parsed,
                    expiresAt: Date.now() + 3 * 60 * 1000
                });
            }
            return parsed;
        } catch (e) {
            console.error(`Fetch error for ${symbol}:`, e.message);
            return [];
        } finally {
            yahooInflight.delete(cacheKey);
        }
    })();

    yahooInflight.set(cacheKey, promise);
    return promise;
};

// API Endpoints

const INDICES = [
    { symbol: '^CNXAUTO', name: 'Automobile and Auto Components' },
    { symbol: 'SEC_CAP_GOODS', name: 'Capital Goods', isBasket: true },
    { symbol: 'SEC_CHEMICALS', name: 'Chemicals', isBasket: true },
    { symbol: 'SEC_CONSTRUCTION', name: 'Construction', isBasket: true },
    { symbol: 'SEC_CONST_MAT', name: 'Construction Materials', isBasket: true },
    { symbol: 'SEC_CONS_DUR', name: 'Consumer Durables', isBasket: true },
    { symbol: 'SEC_CONS_SRV', name: 'Consumer Services', isBasket: true },
    { symbol: 'SEC_DIVERSIFIED', name: 'Diversified', isBasket: true },
    { symbol: '^CNXFMCG', name: 'Fast Moving Consumer Goods (FMCG)' },
    { symbol: '^CNXFIN', name: 'Financial Services' },
    { symbol: 'SEC_FOREST_MAT', name: 'Forest Materials', isBasket: true },
    { symbol: 'SEC_HEALTHCARE', name: 'Healthcare', isBasket: true },
    { symbol: 'SEC_INDUSTRIALS', name: 'Industrials', isBasket: true },
    { symbol: '^CNXIT', name: 'Information Technology (IT)' },
    { symbol: '^CNXMEDIA', name: 'Media Entertainment and Publication' },
    { symbol: '^CNXMETAL', name: 'Metals and Mining' },
    { symbol: 'SEC_OIL_GAS', name: 'Oil Gas and Consumable Fuels', isBasket: true },
    { symbol: 'SEC_POWER', name: 'Power', isBasket: true },
    { symbol: '^CNXREALTY', name: 'Realty' },
    { symbol: 'SEC_SERVICES', name: 'Services', isBasket: true },
    { symbol: 'SEC_TELECOM', name: 'Telecommunication', isBasket: true },
    { symbol: 'SEC_TEXTILES', name: 'Textiles', isBasket: true }
];

const SECTOR_CONSTITUENTS = {
    '^CNXAUTO': ["M&M.NS", "MARUTI.NS", "BAJAJ-AUTO.NS", "EICHERMOT.NS", "HEROMOTOCO.NS", "TVSMOTOR.NS", "MOTHERSON.NS", "BOSCHLTD.NS", "BHARATFORG.NS", "MRF.NS"],
    'SEC_CAP_GOODS': ["LT.NS", "SIEMENS.NS", "ABB.NS", "CGPOWER.NS", "CUMMINSIND.NS", "BHEL.NS", "THERMAX.NS", "HAL.NS", "BEL.NS", "POLYCAB.NS"],
    'SEC_CHEMICALS': ["PIDILITIND.NS", "SRF.NS", "DEEPAKNTR.NS", "NAVINFLUOR.NS", "ATUL.NS", "CLEAN.NS", "TATACHEM.NS", "AARTIIND.NS", "COROMANDEL.NS", "UPL.NS"],
    'SEC_CONSTRUCTION': ["LT.NS", "RVNL.NS", "IRCON.NS", "NCC.NS", "KNRCON.NS", "PNCINFRA.NS", "NBCC.NS", "IRB.NS"],
    'SEC_CONST_MAT': ["ULTRACEMCO.NS", "AMBUJACEM.NS", "SHREECEM.NS", "ACC.NS", "DALBHARAT.NS", "RAMCOCEM.NS", "JKCEMENT.NS", "GRASIM.NS"],
    'SEC_CONS_DUR': ["TITAN.NS", "HAVELLS.NS", "VOLTAS.NS", "BLUESTARCO.NS", "DIXON.NS", "CROMPTON.NS", "WHIRLPOOL.NS", "VGUARD.NS", "BATAINDIA.NS", "KALYANKJIL.NS"],
    'SEC_CONS_SRV': ["TRENT.NS", "ETERNAL.NS", "DMART.NS", "JUBLFOOD.NS", "DEVYANI.NS", "NYKAA.NS", "INDIAMART.NS", "IRCTC.NS", "INDHOTEL.NS", "NAUKRI.NS"],
    'SEC_DIVERSIFIED': ["3MINDIA.NS", "GRASIM.NS", "GODREJIND.NS", "BALMLAWRIE.NS", "ADANIENT.NS", "DCMSHRIRAM.NS"],
    '^CNXFMCG': ["ITC.NS", "HINDUNILVR.NS", "NESTLEIND.NS", "BRITANNIA.NS", "TATACONSUM.NS", "GODREJCP.NS", "DABUR.NS", "MARICO.NS", "COLPAL.NS", "UBL.NS"],
    '^CNXFIN': ["HDFCBANK.NS", "ICICIBANK.NS", "SBIN.NS", "BAJFINANCE.NS", "BAJAJFINSV.NS", "KOTAKBANK.NS", "AXISBANK.NS", "SBILIFE.NS", "HDFCLIFE.NS", "CHOLAFIN.NS", "PFC.NS", "RECLTD.NS"],
    'SEC_FOREST_MAT': ["JKPAPER.NS", "TNPL.NS", "GREENPLY.NS", "CENTURYPLY.NS", "ABREL.NS", "SESHPAPER.NS", "ANDHRAPAP.NS"],
    'SEC_HEALTHCARE': ["SUNPHARMA.NS", "CIPLA.NS", "DRREDDY.NS", "DIVISLAB.NS", "APOLLOHOSP.NS", "MAXHEALTH.NS", "FORTIS.NS", "LUPIN.NS", "TORNTPHARM.NS", "AUROPHARMA.NS"],
    'SEC_INDUSTRIALS': ["SIEMENS.NS", "ABB.NS", "CUMMINSIND.NS", "TIMKEN.NS", "SKFINDIA.NS", "SCHAEFFLER.NS", "THERMAX.NS", "CARBORUNIV.NS", "AIAENG.NS", "KEI.NS"],
    '^CNXIT': ["TCS.NS", "INFY.NS", "HCLTECH.NS", "WIPRO.NS", "TECHM.NS", "LTIM.NS", "COFORGE.NS", "PERSISTENT.NS", "MPHASIS.NS", "KPITTECH.NS"],
    '^CNXMEDIA': ["ZEEL.NS", "SUNTV.NS", "PVRINOX.NS", "NAZARA.NS", "NETWORK18.NS", "SAREGAMA.NS", "TIPSINDLTD.NS"],
    '^CNXMETAL': ["TATASTEEL.NS", "JSWSTEEL.NS", "HINDALCO.NS", "JINDALSTEL.NS", "SAIL.NS", "NATIONALUM.NS", "VEDL.NS", "COALINDIA.NS", "NMDC.NS", "HINDZINC.NS"],
    'SEC_OIL_GAS': ["RELIANCE.NS", "ONGC.NS", "BPCL.NS", "IOC.NS", "HINDPETRO.NS", "GAIL.NS", "OIL.NS", "IGL.NS", "MGL.NS", "PETRONET.NS"],
    'SEC_POWER': ["NTPC.NS", "POWERGRID.NS", "TATAPOWER.NS", "ADANIPOWER.NS", "JSWENERGY.NS", "NHPC.NS", "TORNTPOWER.NS", "ADANIGREEN.NS"],
    '^CNXREALTY': ["DLF.NS", "LODHA.NS", "GODREJPROP.NS", "OBEROIRLTY.NS", "PRESTIGE.NS", "PHOENIXLTD.NS", "BRIGADE.NS", "SOBHA.NS"],
    'SEC_SERVICES': ["ADANIPORTS.NS", "INDIGO.NS", "CONCOR.NS", "DELHIVERY.NS", "BLUEDART.NS", "IRCTC.NS", "NAUKRI.NS", "QUESS.NS"],
    'SEC_TELECOM': ["BHARTIARTL.NS", "INDUSTOWER.NS", "TATACOMM.NS", "IDEA.NS", "HFCL.NS", "ROUTE.NS", "TEJASNET.NS", "ITI.NS"],
    'SEC_TEXTILES': ["PAGEIND.NS", "TRIDENT.NS", "KPRMILL.NS", "WELSPUNLIV.NS", "RAYMOND.NS", "VTL.NS", "ALOKINDS.NS", "ARVIND.NS"]
};

async function fetchSectorQuotes(idxObj, timeframe) {
    if (!idxObj.isBasket) {
        const direct = await fetchYahooData(idxObj.symbol, timeframe);
        if (direct && direct.length >= 20) {
            return { quotes: direct, isBasket: false };
        }
    }
    // Equal-weighted basket index (base 1000) built from top 8 real NSE constituents, aligned by date
    const constituents = (SECTOR_CONSTITUENTS[idxObj.symbol] || []).slice(0, 8);
    if (constituents.length === 0) return { quotes: [], isBasket: true };
    const seriesList = await Promise.all(constituents.map(sym => fetchYahooData(sym, timeframe)));
    const valid = seriesList.filter(s => s && s.length >= 20);
    if (valid.length === 0) return { quotes: [], isBasket: true };

    const maps = valid.map(s => {
        const m = new Map();
        for (const bar of s) {
            const key = bar.date.toISOString().slice(0, 10);
            m.set(key, bar.close);
        }
        return m;
    });

    // Use dates present in the majority of valid constituents so 1 newer listing doesn't truncate history
    const dateCounts = new Map();
    for (const m of maps) {
        for (const k of m.keys()) {
            dateCounts.set(k, (dateCounts.get(k) || 0) + 1);
        }
    }
    const minReqMaps = Math.max(1, Math.ceil(maps.length * 0.6));
    const commonDates = Array.from(dateCounts.entries())
        .filter(([, cnt]) => cnt >= minReqMaps)
        .map(([d]) => d)
        .sort();

    if (commonDates.length < 20) return { quotes: [], isBasket: true };

    // Anchor each constituent to its first available close in commonDates
    const bases = maps.map(m => {
        for (const d of commonDates) {
            if (m.has(d) && m.get(d) > 0) return m.get(d);
        }
        return 1;
    });

    const basket = [];
    for (const d of commonDates) {
        let sumNorm = 0;
        let count = 0;
        for (let j = 0; j < maps.length; j++) {
            const c = maps[j].get(d);
            if (c !== undefined && c > 0) {
                sumNorm += (c / bases[j]) * 1000;
                count++;
            }
        }
        if (count > 0) {
            const avgClose = sumNorm / count;
            basket.push({
                date: new Date(d + 'T00:00:00Z'),
                open: avgClose,
                high: avgClose,
                low: avgClose,
                close: avgClose,
                volume: 0
            });
        }
    }
    return { quotes: basket, isBasket: true };
}

function analyzeEmaTrend(quotes) {
    const closes = quotes.map(q => q.close);
    const currentPrice = closes[closes.length - 1];
    const ema9Arr = calcAccurateEMA(closes, 9);
    const ema20Arr = calcAccurateEMA(closes, 20);
    const ema50Arr = calcAccurateEMA(closes, Math.min(50, closes.length));
    const ema200Arr = closes.length >= 200 ? calcAccurateEMA(closes, 200) : [];

    const ema9 = ema9Arr[ema9Arr.length - 1];
    const ema20 = ema20Arr[ema20Arr.length - 1];
    const ema50 = ema50Arr[ema50Arr.length - 1];
    const ema200 = ema200Arr.length ? ema200Arr[ema200Arr.length - 1] : null;

    let trend = 'SIDEWAYS';
    if (ema9 !== null && ema20 !== null && ema50 !== null) {
        if (currentPrice > ema20 && ema9 > ema20 && ema20 > ema50) trend = 'BULLISH';
        else if (currentPrice < ema20 && ema9 < ema20 && ema20 < ema50) trend = 'BEARISH';
    } else if (ema20 !== null) {
        if (currentPrice > ema20) trend = 'BULLISH';
        else if (currentPrice < ema20) trend = 'BEARISH';
    }

    const emaAlignment =
        ema20 !== null && ema50 !== null
            ? (currentPrice > ema20 && ema20 > ema50 && (ema200 === null || ema50 > ema200)
                ? 'STRONG_BULL'
                : currentPrice < ema20 && ema20 < ema50 && (ema200 === null || ema50 < ema200)
                    ? 'STRONG_BEAR'
                    : currentPrice > ema20 ? 'ABOVE_EMA20' : 'BELOW_EMA20')
            : 'NEUTRAL';

    return {
        trend,
        emaAlignment,
        ema9: ema9 !== null ? parseFloat(ema9.toFixed(2)) : null,
        ema20: ema20 !== null ? parseFloat(ema20.toFixed(2)) : null,
        ema50: ema50 !== null ? parseFloat(ema50.toFixed(2)) : null,
        ema200: ema200 !== null ? parseFloat(ema200.toFixed(2)) : null
    };
}

function calcPeriodReturns(dailyQuotes, timeframe = '1d') {
    const lastIdx = dailyQuotes.length - 1;
    const current = dailyQuotes[lastIdx].close;
    const lastDateMs = dailyQuotes[lastIdx].date.getTime();

    const pctFromBarsAgo = (barsAgo) => {
        const past = dailyQuotes[Math.max(0, lastIdx - barsAgo)].close;
        return past > 0 ? ((current - past) / past) * 100 : 0;
    };

    const pctFromDaysAgo = (calDays) => {
        const targetMs = lastDateMs - calDays * 86400 * 1000;
        let pastIdx = 0;
        for (let i = lastIdx - 1; i >= 0; i--) {
            if (dailyQuotes[i].date.getTime() <= targetMs) {
                pastIdx = i;
                break;
            }
        }
        const past = dailyQuotes[pastIdx].close;
        return past > 0 ? ((current - past) / past) * 100 : 0;
    };

    const r1d = pctFromBarsAgo(1);
    const r1w = pctFromDaysAgo(7);
    const r1m = pctFromDaysAgo(30);
    const activePerf = timeframe === '1mo' ? r1m : timeframe === '1wk' ? r1w : r1d;

    return {
        currentPrice: current,
        perf_1d: parseFloat(r1d.toFixed(2)),
        perf_1w: parseFloat(r1w.toFixed(2)),
        perf_1m: parseFloat(r1m.toFixed(2)),
        activePerf: parseFloat(activePerf.toFixed(2))
    };
}

const indicesScanCache = new Map();

app.get('/api/scan-indices', async (req, res) => {
    try {
        const timeframe = ['1d', '1wk', '1mo'].includes(req.query.timeframe) ? req.query.timeframe : '1d';
        const cachedResp = indicesScanCache.get(timeframe);
        if (cachedResp && cachedResp.expiresAt > Date.now()) {
            return res.json(cachedResp.payload);
        }

        // Fetch Nifty 50 Benchmark on selected timeframe AND daily (for accurate 1D/1W/1M returns)
        const niftyData = await fetchYahooData('^NSEI', timeframe);
        const niftyDaily = timeframe === '1d' ? niftyData : await fetchYahooData('^NSEI', '1d');
        if (!niftyData || niftyData.length < 20 || !niftyDaily || niftyDaily.length < 22) {
            return res.status(500).json({ status: 'error', message: 'Failed to fetch NIFTY benchmark data' });
        }

        const niftyRet = calcPeriodReturns(niftyDaily, timeframe);
        const niftyEma = analyzeEmaTrend(niftyData);
        const results = [];

        const batchSize = 4;
        for (let i = 0; i < INDICES.length; i += batchSize) {
            const batch = INDICES.slice(i, i + batchSize);
            await Promise.all(batch.map(async (idx) => {
                try {
                    const tfRes = await fetchSectorQuotes(idx, timeframe);
                    const dailyRes = timeframe === '1d' ? tfRes : await fetchSectorQuotes(idx, '1d');
                    const data = tfRes.quotes;
                    const dailyData = dailyRes.quotes;
                    if (!data || data.length < 20 || !dailyData || dailyData.length < 22) return;

                    const ret = calcPeriodReturns(dailyData, timeframe);
                    const emaInfo = analyzeEmaTrend(data);

                    const alpha_1d = parseFloat((ret.perf_1d - niftyRet.perf_1d).toFixed(2));
                    const alpha_1w = parseFloat((ret.perf_1w - niftyRet.perf_1w).toFixed(2));
                    const alpha_1m = parseFloat((ret.perf_1m - niftyRet.perf_1m).toFixed(2));
                    const activeAlpha = parseFloat((ret.activePerf - niftyRet.activePerf).toFixed(2));

                    const status = activeAlpha >= 0 ? 'OUTPERFORMING' : 'UNDERPERFORMING';

                    results.push({
                        symbol: idx.symbol,
                        name: idx.name,
                        isBasket: tfRes.isBasket,
                        currency: (idx.symbol === 'GC=F' || idx.symbol === 'SI=F') ? 'USD' : 'INR',
                        timeframe,
                        price: parseFloat(ret.currentPrice.toFixed(2)),
                        trend: emaInfo.trend,
                        emaAlignment: emaInfo.emaAlignment,
                        ema9: emaInfo.ema9,
                        ema20: emaInfo.ema20,
                        ema50: emaInfo.ema50,
                        ema200: emaInfo.ema200,
                        status,
                        perf_1d: ret.perf_1d,
                        perf_1w: ret.perf_1w,
                        perf_1m: ret.perf_1m,
                        alpha_1d,
                        alpha_1w,
                        alpha_1m,
                        activeAlpha
                    });
                } catch {
                    // Skip failed sector cleanly
                }
            }));
            await new Promise(r => setTimeout(r, 80));
        }

        results.sort((a, b) => b.activeAlpha - a.activeAlpha);

        const payload = {
            status: 'success',
            timeframe,
            benchmark: {
                symbol: '^NSEI',
                name: 'NIFTY 50',
                price: parseFloat(niftyRet.currentPrice.toFixed(2)),
                trend: niftyEma.trend,
                ema20: niftyEma.ema20,
                ema50: niftyEma.ema50,
                ema200: niftyEma.ema200,
                perf_1d: niftyRet.perf_1d,
                perf_1w: niftyRet.perf_1w,
                perf_1m: niftyRet.perf_1m
            },
            data: results
        };

        indicesScanCache.set(timeframe, {
            payload,
            expiresAt: Date.now() + 2 * 60 * 1000
        });

        res.json(payload);

    } catch (e) {
        console.error('Indices Scanner Error:', e);
        res.status(500).json({ status: 'error', message: e.message });
    }
});

app.get('/api/scan-sector-stocks', async (req, res) => {
    try {
        const sectorSymbol = req.query.sector;
        const timeframe = ['1d', '1wk', '1mo'].includes(req.query.timeframe) ? req.query.timeframe : '1d';

        if (!sectorSymbol || !SECTOR_CONSTITUENTS[sectorSymbol]) {
            return res.status(400).json({ status: 'error', message: 'Invalid or missing sector symbol' });
        }

        const stocksToScan = SECTOR_CONSTITUENTS[sectorSymbol];
        const idxObj = INDICES.find(i => i.symbol === sectorSymbol) || { symbol: sectorSymbol, isBasket: false };

        const sectorTfRes = await fetchSectorQuotes(idxObj, timeframe);
        const sectorDailyRes = timeframe === '1d' ? sectorTfRes : await fetchSectorQuotes(idxObj, '1d');
        const sectorData = sectorDailyRes.quotes;
        if (!sectorData || sectorData.length < 22) {
            return res.status(500).json({ status: 'error', message: 'Failed to fetch sector benchmark data' });
        }

        const sectorRet = calcPeriodReturns(sectorData, timeframe);
        const results = [];

        for (const sym of stocksToScan) {
            const data = await fetchYahooData(sym, timeframe);
            const dailyData = timeframe === '1d' ? data : await fetchYahooData(sym, '1d');
            if (!data || data.length < 20 || !dailyData || dailyData.length < 22) continue;

            const ret = calcPeriodReturns(dailyData, timeframe);
            const emaInfo = analyzeEmaTrend(data);

            const alpha_1d = parseFloat((ret.perf_1d - sectorRet.perf_1d).toFixed(2));
            const alpha_1w = parseFloat((ret.perf_1w - sectorRet.perf_1w).toFixed(2));
            const alpha_1m = parseFloat((ret.perf_1m - sectorRet.perf_1m).toFixed(2));
            const activeAlpha = parseFloat((ret.activePerf - sectorRet.activePerf).toFixed(2));

            results.push({
                symbol: sym.replace('.NS', ''),
                price: parseFloat(ret.currentPrice.toFixed(2)),
                trend: emaInfo.trend,
                emaAlignment: emaInfo.emaAlignment,
                ema20: emaInfo.ema20,
                ema50: emaInfo.ema50,
                status: activeAlpha >= 0 ? 'OUTPERFORMING' : 'UNDERPERFORMING',
                perf_1d: ret.perf_1d,
                perf_1w: ret.perf_1w,
                perf_1m: ret.perf_1m,
                alpha_1d,
                alpha_1w,
                alpha_1m,
                activeAlpha
            });

            await new Promise(r => setTimeout(r, 80));
        }

        results.sort((a, b) => b.activeAlpha - a.activeAlpha);

        const top5 = results.slice(0, 5);
        const bottom5 = results.slice(-5).reverse();

        res.json({
            status: 'success',
            timeframe,
            sector_benchmark: sectorSymbol,
            top_outperforming: top5,
            top_underperforming: bottom5,
            all: results
        });

    } catch (e) {
        console.error('Sector Scanner Error:', e);
        res.status(500).json({ status: 'error', message: e.message });
    }
});

app.get('/api/scan-dbdt-v4', async (req, res) => {
    try {
        const limit = Math.min(80, parseInt(req.query.limit) || 40);
        const toleranceMode = ['FIXED', 'ATR', 'COMBINED'].includes(String(req.query.toleranceMode).toUpperCase())
            ? String(req.query.toleranceMode).toUpperCase()
            : 'COMBINED';
        const direction = String(req.query.direction || 'ALL').toUpperCase();
        const includeMTF = req.query.mtf !== 'false';

        const majorIndices = [
            { symbol: '^NSEI', display: 'NIFTY 50', market: 'US' },
            { symbol: '^NSEBANK', display: 'BANKNIFTY', market: 'US' },
            { symbol: '^CNXFIN', display: 'FINNIFTY', market: 'US' },
            { symbol: '^NSEMDCP50', display: 'MIDCAP NIFTY', market: 'US' }
        ];
        const equityList = Array.from(new Set(NIFTY_STOCKS.map(s => s.replace(/\.NS$/i, '').toUpperCase()))).slice(0, limit);
        const targets = [
            ...majorIndices,
            ...equityList.map(sym => ({ symbol: sym, display: sym, market: 'NSE' }))
        ];

        const signals = [];
        const batchSize = 8;

        for (let i = 0; i < targets.length; i += batchSize) {
            const batch = targets.slice(i, i + batchSize);
            await Promise.all(batch.map(async (item) => {
                try {
                    const dailyChart = await getMarketChartData(item.symbol, item.market, '1d', { rangeOverride: '1y' });
                    if (!dailyChart || dailyChart.status !== 'success' || !dailyChart.candles?.length) return;

                    let h1Candles = [];
                    let m15Candles = [];
                    if (includeMTF) {
                        const [h1Res, m15Res] = await Promise.all([
                            getMarketChartData(item.symbol, item.market, '1h'),
                            getMarketChartData(item.symbol, item.market, '15m')
                        ]);
                        h1Candles = h1Res?.candles || [];
                        m15Candles = m15Res?.candles || [];
                    }

                    const evalRes = evaluateDoublePatternV4(dailyChart.candles, h1Candles, m15Candles, { toleranceMode });
                    for (const sig of evalRes.signals) {
                        if (direction !== 'ALL' && sig.direction !== direction) continue;
                        signals.push({
                            ...sig,
                            symbol: item.display,
                            rawSymbol: item.symbol,
                            market: item.market
                        });
                    }
                } catch {
                    // Skip individual ticker error
                }
            }));
        }

        signals.sort((a, b) => b.score - a.score);
        res.json({
            status: 'success',
            version: 'V4',
            toleranceMode,
            scanned: targets.length,
            count: signals.length,
            data: signals
        });
    } catch (err) {
        console.error('DB/DT V4 Scan Error:', err);
        res.status(500).json({ status: 'error', message: err.message });
    }
});

app.get('/api/scan', async (req, res) => {
    const timeframe = req.query.timeframe || '1d';
    const limit = parseInt(req.query.limit) || 30;
    const category = req.query.category || 'ALL';
    const minConfidence = req.query.minConfidence || 'MEDIUM';

    const results = [];
    const stocksToScan = NIFTY_STOCKS.slice(0, limit);

    for (let i = 0; i < stocksToScan.length; i += 10) {
        const batch = stocksToScan.slice(i, i + 10);
        await Promise.all(batch.map(async (symbol) => {
            const data = await fetchYahooData(symbol, timeframe);
            if (data.length < 50) return;

            const patterns = detectPAPAPatterns(data);
            patterns.forEach(p => {
                if ((category === 'ALL' || p.type.includes(category)) &&
                    (minConfidence === 'ALL' || p.confidence === minConfidence)) {
                    results.push({ ...p, symbol: symbol.replace('.NS', '') });
                }
            });
        }));
    }

    res.json({
        status: "success",
        timestamp: new Date().toISOString(),
        count: results.length,
        data: results.sort((a, b) => {
            const confScore = { 'HIGH': 3, 'MEDIUM': 2, 'LOW': 1 };
            return (confScore[b.confidence] || 0) - (confScore[a.confidence] || 0);
        })
    });
});

app.get('/api/scan-ha', async (req, res) => {
    const timeframe = req.query.timeframe || '1d';
    const limit = parseInt(req.query.limit) || 30;
    const results = [];
    const stocksToScan = NIFTY_STOCKS.slice(0, limit);

    for (let i = 0; i < stocksToScan.length; i += 15) {
        const batch = stocksToScan.slice(i, i + 15);
        await Promise.all(batch.map(async (symbol) => {
            const data = await fetchYahooData(symbol, timeframe);
            if (data.length < 50) return;
            const patterns = detectHA(data);
            patterns.forEach(p => results.push({ ...p, symbol: symbol.replace('.NS', '') }));
        }));
    }

    res.json({
        status: "success",
        timestamp: new Date().toISOString(),
        count: results.length,
        data: results
    });
});

app.get('/api/scan-bullish', async (req, res) => {
    const timeframe = req.query.timeframe || '1d';
    const limit = parseInt(req.query.limit) || 40;
    const results = [];
    const stocksToScan = NIFTY_STOCKS.slice(0, limit);

    for (let i = 0; i < stocksToScan.length; i += 15) {
        const batch = stocksToScan.slice(i, i + 15);
        await Promise.all(batch.map(async (symbol) => {
            const data = await fetchYahooData(symbol, timeframe);
            if (data.length < 50) return;

            const patterns = detectPAPAPatterns(data);
            const bullishTypes = [
                'DOUBLE_BOTTOM', 'INVERSE_HS', 'BULL_FLAG', 'MORNING_STAR',
                'HAMMER', 'PIERCING', 'THREE_WHITE_SOLDIERS', 'BULLISH_ENGULFING',
                'SYMMETRICAL_TRIANGLE_BULL', 'ASCENDING_TRIANGLE', 'ENDING_DIAGONAL_BULLISH',
                'BULLS_COUNTER_ATTACK', 'SANDWICH_PATTERN', 'ROUNDING_BOTTOM', 'GENUINE_BO', 'FAKE_BD', 'GAP_UP'
            ];

            patterns.forEach(p => {
                if (bullishTypes.includes(p.type)) {
                    results.push({ ...p, symbol: symbol.replace('.NS', '') });
                }
            });
        }));
    }

    res.json({
        status: "success",
        timestamp: new Date().toISOString(),
        count: results.length,
        data: results
    });
});

app.get('/api/scan-bearish', async (req, res) => {
    const timeframe = req.query.timeframe || '1d';
    const limit = parseInt(req.query.limit) || 40;
    const results = [];
    const stocksToScan = NIFTY_STOCKS.slice(0, limit);

    for (let i = 0; i < stocksToScan.length; i += 15) {
        const batch = stocksToScan.slice(i, i + 15);
        await Promise.all(batch.map(async (symbol) => {
            const data = await fetchYahooData(symbol, timeframe);
            if (data.length < 50) return;

            const patterns = detectPAPAPatterns(data);
            const bearishTypes = [
                'DOUBLE_TOP', 'HEAD_SHOULDERS', 'BEAR_FLAG', 'EVENING_STAR',
                'SHOOTING_STAR', 'DARK_CLOUD', 'THREE_BLACK_CROWS', 'BEARISH_ENGULFING',
                'SYMMETRICAL_TRIANGLE_BEAR', 'DESCENDING_TRIANGLE', 'ENDING_DIAGONAL_BEARISH',
                'BEARS_COUNTER_ATTACK', 'ROUNDING_TOP', 'GENUINE_BD', 'FAKE_BO', 'GAP_DOWN'
            ];

            patterns.forEach(p => {
                if (bearishTypes.includes(p.type)) {
                    results.push({ ...p, symbol: symbol.replace('.NS', '') });
                }
            });
        }));
    }

    res.json({
        status: "success",
        timestamp: new Date().toISOString(),
        count: results.length,
        data: results
    });
});

app.get('/api/third-wave', async (req, res) => {
    const timeframe = req.query.timeframe || '1d';
    const limit = parseInt(req.query.limit) || 40;
    const results = [];
    const stocksToScan = NIFTY_STOCKS.slice(0, limit);

    for (let i = 0; i < stocksToScan.length; i += 15) {
        const batch = stocksToScan.slice(i, i + 15);
        await Promise.all(batch.map(async (symbol) => {
            const data = await fetchYahooData(symbol, timeframe);
            if (data.length < 80) return;
            const patterns = detectThirdWaveSetup(data);
            patterns.forEach(p => {
                results.push({ ...p, symbol: symbol.replace('.NS', '') });
            });
        }));
    }

    res.json({
        status: "success",
        timestamp: new Date().toISOString(),
        count: results.length,
        data: results
    });
});

app.get('/api/ending-diagonal', async (req, res) => {
    const timeframe = req.query.timeframe || '1d';
    const limit = parseInt(req.query.limit) || 30;
    const results = [];
    const stocksToScan = NIFTY_STOCKS.slice(0, limit);

    for (let i = 0; i < stocksToScan.length; i += 15) {
        const batch = stocksToScan.slice(i, i + 15);
        await Promise.all(batch.map(async (symbol) => {
            const data = await fetchYahooData(symbol, timeframe);
            if (data.length < 80) return;
            const patterns = detectEndingDiagonal(data);
            patterns.forEach(p => {
                results.push({ ...p, symbol: symbol.replace('.NS', '') });
            });
        }));
    }

    res.json({
        status: "success",
        timestamp: new Date().toISOString(),
        count: results.length,
        data: results
    });
});

app.get('/api/scan-box', async (req, res) => {
    const timeframe = req.query.timeframe || '1d';
    const limit = parseInt(req.query.limit) || 80;
    const results = [];
    const uniqueStocks = Array.from(new Set(NIFTY_STOCKS));
    const stocksToScan = uniqueStocks.slice(0, limit);

    const isIntraday = ['5m', '15m', '30m', '1h'].includes(timeframe);
    const minCandles = timeframe === '1mo' ? 24 : isIntraday ? 35 : 40;
    const batchSize = ['5m', '15m', '30m'].includes(timeframe) ? 6 : 10;

    for (let i = 0; i < stocksToScan.length; i += batchSize) {
        const batch = stocksToScan.slice(i, i + batchSize);
        await Promise.all(batch.map(async (symbol) => {
            const data = await fetchYahooData(symbol, timeframe);
            if (data.length < minCandles) return;

            // Pass symbol and timeframe for correct intraday detection
            const patterns = detectBoxBreakout(data, symbol, timeframe);
            patterns.forEach(p => {
                results.push({ ...p, symbol: symbol.replace('.NS', '') });
            });
        }));

        // Small delay between batches for intraday to avoid Yahoo rate limiting
        if (['5m', '15m'].includes(timeframe) && i + batchSize < stocksToScan.length) {
            await new Promise(r => setTimeout(r, 200));
        }
    }

    res.json({
        status: "success",
        timestamp: new Date().toISOString(),
        count: results.length,
        timeframe,
        data: results.sort((a, b) => b.confidence - a.confidence)
    });
});

app.get('/api/triangle-breakout', async (req, res) => {
    const timeframe = req.query.timeframe || '1d';
    const limit = parseInt(req.query.limit) || 30;
    const results = [];
    const stocksToScan = NIFTY_STOCKS.slice(0, limit);

    for (let i = 0; i < stocksToScan.length; i += 15) {
        const batch = stocksToScan.slice(i, i + 15);
        await Promise.all(batch.map(async (symbol) => {
            const data = await fetchYahooData(symbol, timeframe);
            if (data.length < 80) return;
            const patterns = detectTriangleBreakout(data);
            patterns.forEach(p => {
                results.push({ ...p, symbol: symbol.replace('.NS', '') });
            });
        }));
    }

    res.json({
        status: "success",
        timestamp: new Date().toISOString(),
        count: results.length,
        data: results
    });
});

app.get('/api/smm-scanner', async (req, res) => {
    const timeframe = req.query.timeframe || '1d';
    const limit = parseInt(req.query.limit) || 20;
    const results = [];
    const stocksToScan = NIFTY_STOCKS.slice(0, limit);

    console.log(`Starting SMM Scan for ${stocksToScan.length} stocks on ${timeframe}...`);

    await Promise.all(stocksToScan.map(async (symbol) => {
        const patterns = await detectSMMSetup(symbol, timeframe);
        patterns.forEach(p => results.push(p));
    }));

    res.json({
        status: "success",
        timestamp: new Date().toISOString(),
        count: results.length,
        data: results.sort((a, b) => {
            return (b.confidence || 0) - (a.confidence || 0);
        })
    });
});

app.get('/api/market-summary', async (req, res) => {
    const timeframe = req.query.timeframe || '1d';
    const limit = parseInt(req.query.limit) || 50;
    const stocksToScan = NIFTY_STOCKS.slice(0, limit);

    let bullish = 0, bearish = 0, neutral = 0;
    const patterns = [];

    await Promise.all(stocksToScan.map(async (symbol) => {
        const data = await fetchYahooData(symbol, timeframe);
        if (data.length < 50) return;

        const rsi = calculateRSI(data);
        const lastRSI = rsi[rsi.length - 1] || 50;

        if (lastRSI > 55) bullish++;
        else if (lastRSI < 45) bearish++;
        else neutral++;

        const stockPatterns = detectPAPAPatterns(data);
        stockPatterns.forEach(p => {
            patterns.push(p.type);
        });
    }));

    // Count pattern frequencies
    const patternCount = {};
    patterns.forEach(p => {
        patternCount[p] = (patternCount[p] || 0) + 1;
    });

    const topPatterns = Object.entries(patternCount)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([type, count]) => ({ type, count }));

    res.json({
        status: "success",
        timestamp: new Date().toISOString(),
        summary: {
            total: bullish + bearish + neutral,
            bullish,
            bearish,
            neutral,
            bullish_percent: ((bullish / (bullish + bearish + neutral)) * 100).toFixed(1),
            bearish_percent: ((bearish / (bullish + bearish + neutral)) * 100).toFixed(1)
        },
        top_patterns: topPatterns
    });
});

const US_SCAN_UNIVERSE = [
    'AAPL', 'MSFT', 'NVDA', 'TSLA', 'GOOGL', 'AMZN', 'META', 'NFLX', 'AMD', 'INTC',
    'JPM', 'V', 'WMT', 'DIS', 'BA', 'AVGO', 'COST', 'ORCL', 'CRM', 'ADBE'
];

function getUniverseAndBenchmark(market = 'NSE', limit = 40) {
    const cleanMarket = ['NSE', 'BSE', 'US'].includes(String(market).toUpperCase())
        ? String(market).toUpperCase()
        : 'NSE';
    if (cleanMarket === 'US') {
        return {
            market: 'US',
            benchmarkSymbol: 'SPY',
            symbols: US_SCAN_UNIVERSE.slice(0, limit)
        };
    }
    const uniqueNifty = Array.from(new Set(NIFTY_STOCKS.map(s => s.replace('.NS', ''))));
    return {
        market: cleanMarket,
        benchmarkSymbol: cleanMarket === 'BSE' ? '^BSESN' : '^NSEI',
        symbols: uniqueNifty.slice(0, limit)
    };
}

app.get('/api/scan-cup-handle', async (req, res) => {
    try {
        const rawTf = String(req.query.timeframe || '8y');
        const timeframe = ['8y', '1mo', '1wk'].includes(rawTf) ? rawTf : '8y';
        const locationMode = req.query.locationMode === 'high' ? 'high' : 'bottom';
        const dataTf = timeframe === '8y' ? '1d' : timeframe;
        const dataOpts = timeframe === '8y' ? { rangeOverride: '10y' } : {};
        const market = req.query.market || 'NSE';
        const limit = Math.min(100, parseInt(req.query.limit) || 40);
        const capital = parseFloat(req.query.capital) || 100000;
        const riskPct = parseFloat(req.query.riskPct) || 1.0;

        const { market: cleanMarket, benchmarkSymbol, symbols } = getUniverseAndBenchmark(market, limit);

        const benchRes = await getMarketChartData(benchmarkSymbol, 'US', dataTf, dataOpts);
        const benchmarkCandles = benchRes?.candles || [];
        const marketRegime = analyzeBenchmarkRegime(benchmarkCandles);

        const activeSetups = [];
        const failedSetups = [];
        const batchSize = 8;

        for (let i = 0; i < symbols.length; i += batchSize) {
            const batch = symbols.slice(i, i + batchSize);
            await Promise.all(batch.map(async (sym) => {
                try {
                    const chart = await getMarketChartData(sym, cleanMarket, dataTf, dataOpts);
                    if (!chart || chart.status !== 'success' || chart.candles.length === 0) return;

                    const evalResult = detectCupAndHandle(chart.candles, benchmarkCandles, {
                        timeframe,
                        locationMode,
                        defaultCapital: capital,
                        defaultRiskPct: riskPct
                    });

                    const item = {
                        symbol: chart.symbol,
                        name: chart.name,
                        sector: chart.sector || chart.exchange || cleanMarket,
                        market: cleanMarket,
                        exchange: chart.exchange,
                        currency: chart.currency,
                        timeframe,
                        chartTimeframe: dataTf,
                        price: evalResult.indicators?.price ?? chart.latestPrice,
                        resistance: evalResult.breakout?.resistance ?? null,
                        cupDepthPct: evalResult.cup?.depthPct ?? null,
                        handleRetracement: evalResult.handle?.retracementPct ?? null,
                        volumeMultiplier: evalResult.breakout?.breakoutVolumeRatio ?? null,
                        rsi: evalResult.indicators?.rsi14 ?? null,
                        trend: evalResult.indicators?.emaTrend ?? 'NEUTRAL',
                        date: evalResult.lastCompletedDate || new Date().toISOString().slice(0, 10),
                        ...evalResult
                    };

                    if (
                        evalResult.status === 'No Pattern' ||
                        evalResult.status === 'Failed Breakout' ||
                        evalResult.status === 'Invalidated Pattern' ||
                        evalResult.classification === 'Reject'
                    ) {
                        if (evalResult.status !== 'No Pattern') {
                            failedSetups.push(item);
                        }
                    } else {
                        activeSetups.push(item);
                    }
                } catch {
                    // Skip individual symbol failures cleanly
                }
            }));
        }

        activeSetups.sort((a, b) => b.qualityScore - a.qualityScore);
        failedSetups.sort((a, b) => b.qualityScore - a.qualityScore);

        res.json({
            status: 'success',
            market: cleanMarket,
            timeframe,
            scannedCount: symbols.length,
            marketRegime,
            data: activeSetups,
            failedSetups
        });
    } catch (err) {
        console.error('Cup & Handle Error:', err);
        res.status(500).json({ status: 'error', message: err.message });
    }
});

app.post('/api/backtest-cup-handle', async (req, res) => {
    try {
        const {
            market = 'NSE',
            timeframe = '8y',
            limit = 15,
            entryMode = 'breakout_close',
            useVolumeFilter = true,
            useMarketFilter = true,
            cupDepthMode = 'strict',
            handleDepthMode = 'shallow',
            minScore = 65
        } = req.body || {};

        const cleanTf = ['8y', '1mo', '1wk'].includes(timeframe) ? timeframe : '8y';
        const dataTf = cleanTf === '8y' ? '1d' : cleanTf;
        const dataOpts = cleanTf === '8y' ? { rangeOverride: '10y' } : {};
        const { market: cleanMarket, benchmarkSymbol, symbols } = getUniverseAndBenchmark(market, Math.min(25, Number(limit) || 15));

        const benchRes = await getMarketChartData(benchmarkSymbol, 'US', dataTf, dataOpts);
        const benchmarkCandles = benchRes?.candles || [];

        const universeData = [];
        const batchSize = 5;
        for (let i = 0; i < symbols.length; i += batchSize) {
            const batch = symbols.slice(i, i + batchSize);
            await Promise.all(batch.map(async (sym) => {
                try {
                    const chart = await getMarketChartData(sym, cleanMarket, dataTf, dataOpts);
                    if (chart?.status === 'success' && chart.candles.length > 0) {
                        universeData.push({ symbol: chart.symbol, candles: chart.candles });
                    }
                } catch {
                    // Ignore single stock error
                }
            }));
        }

        const report = runUniverseBacktest(universeData, benchmarkCandles, {
            timeframe: cleanTf,
            entryMode,
            useVolumeFilter,
            useMarketFilter,
            cupDepthMode,
            handleDepthMode,
            minScore
        });

        res.json({
            status: 'success',
            market: cleanMarket,
            timeframe: cleanTf,
            universeTested: universeData.length,
            ...report
        });
    } catch (err) {
        console.error('Backtest Error:', err);
        res.status(500).json({ status: 'error', message: err.message });
    }
});

// ==================== VOLUME-BASED MOMENTUM OPTION SCANNER ====================

async function runOptionsMomentumScan({ timeframe = '5m', limit = 25, capital = 100000, riskPct = 1.0 }) {
    const providerInfo = getActiveBrokerProvider();
    const is3mUnsupported = timeframe === '3m' && providerInfo.isSimulatedDerivatives;
    if (is3mUnsupported) {
        return {
            status: 'unavailable',
            timeframe,
            provider: providerInfo,
            unavailableReason: '3-minute intraday candles require an authorized live broker feed (FYERS / Upstox / Angel One). Use 1m, 5m, or 15m in fallback mode.',
            timestamp: new Date().toISOString(),
            signals: [],
            chains: {},
            alerts: []
        };
    }

    const targets = NSE_FNO_UNIVERSE.slice(0, Math.min(NSE_FNO_UNIVERSE.length, Number(limit) || 25));
    const signals = [];
    const chains = {};
    const alerts = [];
    const batchSize = 5;

    for (let i = 0; i < targets.length; i += batchSize) {
        const batch = targets.slice(i, i + batchSize);
        await Promise.all(batch.map(async (meta) => {
            try {
                const bundle = await fetchStockMomentumBundle(meta, timeframe);
                if (!bundle) return;

                chains[meta.symbol] = {
                    futures: bundle.futuresData,
                    optionChain: bundle.optionChain
                };

                const sig = evaluateOptionMomentum(meta.symbol, bundle.candles, bundle.futuresData, bundle.optionChain, {
                    tradingCapital: Number(capital) || 100000,
                    riskPerTradePct: Number(riskPct) || 1.0
                });

                if (sig) {
                    signals.push(sig);
                    if (sig.alertsTriggered.length > 0 && sig.momentumScore >= 70) {
                        alerts.push({
                            id: `${sig.symbol}-${sig.direction}-${Date.now()}`,
                            symbol: sig.symbol,
                            direction: sig.direction,
                            score: sig.momentumScore,
                            rvol: sig.indicators.rvol,
                            messages: sig.alertsTriggered,
                            timestamp: sig.timestamp
                        });
                    }
                }
            } catch {
                // Skip individual stock fetch errors
            }
        }));
    }

    signals.sort((a, b) => b.momentumScore - a.momentumScore);
    return {
        status: 'success',
        timeframe,
        provider: providerInfo,
        timestamp: new Date().toISOString(),
        scannedCount: targets.length,
        signals,
        chains,
        alerts
    };
}

app.get('/api/options-momentum/scan', async (req, res) => {
    try {
        const result = await runOptionsMomentumScan({
            timeframe: req.query.timeframe || '5m',
            limit: req.query.limit || 25,
            capital: req.query.capital || 100000,
            riskPct: req.query.riskPct || 1.0
        });
        res.json(result);
    } catch (err) {
        console.error('Options Momentum Scan Error:', err);
        res.status(500).json({ status: 'error', message: err.message });
    }
});

app.get('/api/options-momentum/chain', async (req, res) => {
    try {
        const sym = String(req.query.symbol || 'NIFTY').toUpperCase();
        const timeframe = req.query.timeframe || '5m';
        const meta = NSE_FNO_UNIVERSE.find(s => s.symbol === sym) || {
            symbol: sym,
            yahoo: `${sym}.NS`,
            lotSize: 100,
            strikeStep: 50,
            isIndex: false
        };
        const bundle = await fetchStockMomentumBundle(meta, timeframe);
        if (!bundle) {
            return res.status(404).json({ status: 'error', message: `No data found for ${sym}` });
        }
        res.json({
            status: 'success',
            provider: getActiveBrokerProvider(),
            symbol: meta.symbol,
            futures: bundle.futuresData,
            optionChain: bundle.optionChain
        });
    } catch (err) {
        res.status(500).json({ status: 'error', message: err.message });
    }
});

app.post('/api/options-momentum/backtest', async (req, res) => {
    try {
        const {
            timeframe = '5m',
            limit = 8,
            minScore = 70,
            initialCapital = 100000,
            riskPerTradePct = 1.0
        } = req.body || {};

        const cleanTf = ['1m', '5m', '15m'].includes(timeframe) ? timeframe : '5m';
        const targets = NSE_FNO_UNIVERSE.slice(0, Math.min(15, Number(limit) || 8));
        const bundles = [];

        for (let i = 0; i < targets.length; i += 4) {
            const batch = targets.slice(i, i + 4);
            await Promise.all(batch.map(async (meta) => {
                try {
                    const b = await fetchStockMomentumBundle(meta, cleanTf);
                    if (b) bundles.push(b);
                } catch {
                    // Ignore
                }
            }));
        }

        const report = runOptionMomentumBacktest(bundles, {
            timeframe: cleanTf,
            minScore: Number(minScore) || 70,
            initialCapital: Number(initialCapital) || 100000,
            riskPerTradePct: Number(riskPerTradePct) || 1.0
        });

        res.json({
            status: 'success',
            timeframe: cleanTf,
            provider: getActiveBrokerProvider(),
            symbolsTested: bundles.length,
            ...report
        });
    } catch (err) {
        console.error('Options Backtest Error:', err);
        res.status(500).json({ status: 'error', message: err.message });
    }
});

app.post('/api/options-momentum/alerts/telegram', async (req, res) => {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;
    const { message } = req.body || {};
    if (!token || !chatId) {
        return res.status(400).json({
            status: 'error',
            message: 'Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID environment variables on the backend to enable Telegram alerts.'
        });
    }
    try {
        const resp = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, text: message || 'NSE Options Momentum Alert' })
        });
        const data = await resp.json();
        res.json({ status: data.ok ? 'success' : 'error', data });
    } catch (err) {
        res.status(500).json({ status: 'error', message: err.message });
    }
});

// ==================== NEXT-DAY BIG MOVE PREDICTION SCANNER ====================

const FNO_SYMBOL_SET = new Set(NSE_FNO_UNIVERSE.map(x => x.symbol.toUpperCase()));

function getNextDayUniverse(universeFilter = 'ALL', limit = 60) {
    const cleanAll = Array.from(new Set(NIFTY_STOCKS.map(s => s.replace(/\.NS$/i, '').toUpperCase())));
    let list = cleanAll;
    if (universeFilter === 'NIFTY50') {
        list = cleanAll.filter(s => NIFTY50_SET.has(s));
    } else if (universeFilter === 'FNO') {
        list = Array.from(new Set([
            ...NSE_FNO_UNIVERSE.filter(x => !x.isIndex).map(x => x.symbol.toUpperCase()),
            ...cleanAll.filter(s => FNO_SYMBOL_SET.has(s))
        ]));
    } else {
        // Prioritize F&O + NIFTY 50 stocks first
        const priority = cleanAll.filter(s => FNO_SYMBOL_SET.has(s) || NIFTY50_SET.has(s));
        const rest = cleanAll.filter(s => !FNO_SYMBOL_SET.has(s) && !NIFTY50_SET.has(s));
        list = [...priority, ...rest];
    }
    return list.slice(0, Math.min(120, Math.max(10, Number(limit) || 60)));
}

app.get('/api/next-day/scan', async (req, res) => {
    try {
        const universe = String(req.query.universe || 'ALL').toUpperCase();
        const limit = Math.min(120, parseInt(req.query.limit) || 60);
        const minTradedCr = parseFloat(req.query.minTradedCr);
        const minTradedINR = Number.isFinite(minTradedCr) ? minTradedCr * 1e7 : NEXT_DAY_CONFIG.minTradedValueINR;

        const symbols = getNextDayUniverse(universe, limit);
        const benchRes = await getMarketChartData('^NSEI', 'US', '1d', { rangeOverride: '2y' });
        const benchmarkCandles = validateDailyBars(benchRes?.candles || []).bars;

        const candidates = [];
        const batchSize = 8;

        for (let i = 0; i < symbols.length; i += batchSize) {
            const batch = symbols.slice(i, i + batchSize);
            await Promise.all(batch.map(async (sym) => {
                try {
                    const chart = await getMarketChartData(sym, 'NSE', '1d', { rangeOverride: '2y' });
                    if (!chart || chart.status !== 'success' || !chart.candles?.length) return;

                    const { bars } = validateDailyBars(chart.candles);
                    const ev = evaluateNextDayCandidate(bars, benchmarkCandles, {
                        symbol: sym,
                        isFno: FNO_SYMBOL_SET.has(sym),
                        sector: SYMBOL_SECTOR_MAP[sym] || 'NSE Equities'
                    });
                    if (!ev) return;
                    if (ev.tradedValueINR < minTradedINR) return;
                    candidates.push(ev);
                } catch {
                    // Skip individual symbol failures cleanly
                }
            }));
        }

        const top20Bullish = [...candidates].sort((a, b) => b.bullishScore - a.bullishScore).slice(0, 20);
        const top20Bearish = [...candidates].sort((a, b) => b.bearishScore - a.bearishScore).slice(0, 20);
        const top20Volatility = [...candidates].sort((a, b) => b.volatilityScore - a.volatilityScore).slice(0, 20);

        const breakoutWatchlist = candidates
            .filter(c => c.breakout20d || c.breakout50d)
            .sort((a, b) => b.bullishScore - a.bullishScore)
            .slice(0, 20);
        const breakdownWatchlist = candidates
            .filter(c => c.breakdown20d || c.breakdown50d)
            .sort((a, b) => b.bearishScore - a.bearishScore)
            .slice(0, 20);
        const volumeExplosionWatchlist = candidates
            .filter(c => c.volumeSpike || (c.rvol !== null && c.rvol >= 1.5))
            .sort((a, b) => (b.rvol ?? 0) - (a.rvol ?? 0))
            .slice(0, 20);
        const nr7Watchlist = candidates
            .filter(c => c.isNR7 || c.isNR4)
            .sort((a, b) => b.volatilityScore - a.volatilityScore)
            .slice(0, 20);
        const bollingerSqueezeWatchlist = candidates
            .filter(c => c.bbSqueeze)
            .sort((a, b) => b.volatilityScore - a.volatilityScore)
            .slice(0, 20);
        const fnoOptionsWatchlist = candidates
            .filter(c => c.isFno)
            .sort((a, b) => Math.max(b.bullishScore, b.bearishScore, b.volatilityScore) - Math.max(a.bullishScore, a.bearishScore, a.volatilityScore))
            .slice(0, 20);

        res.json({
            status: 'success',
            configVersion: NEXT_DAY_CONFIG.version,
            universe,
            scannedSymbols: symbols.length,
            qualifiedCount: candidates.length,
            provider: getActiveBrokerProvider(),
            dataNotes: {
                ohlcvSource: 'Yahoo Finance EOD (Corporate-action adjusted)',
                deliveryAndOI: 'N/A unless FYERS/Upstox + NSE Bhavcopy EOD feeds are configured (never fabricated)',
                survivorshipBias: 'Uses current NIFTY/F&O constituent list; historical delisted stocks not included.'
            },
            watchlists: {
                top20Bullish,
                top20Bearish,
                top20Volatility,
                breakoutWatchlist,
                breakdownWatchlist,
                volumeExplosionWatchlist,
                nr7Watchlist,
                bollingerSqueezeWatchlist,
                fnoOptionsWatchlist
            },
            allCandidates: candidates
        });
    } catch (err) {
        console.error('Next-Day Scan Error:', err);
        res.status(500).json({ status: 'error', message: err.message });
    }
});

app.get('/api/next-day/confirm', async (req, res) => {
    try {
        const symbol = String(req.query.symbol || '').trim().toUpperCase();
        if (!symbol) return res.status(400).json({ status: 'error', message: 'symbol is required' });

        const [dailyChart, intradayChart, benchRes] = await Promise.all([
            getMarketChartData(symbol, 'NSE', '1d', { rangeOverride: '2y' }),
            getMarketChartData(symbol, 'NSE', '5m'),
            getMarketChartData('^NSEI', 'US', '1d', { rangeOverride: '2y' })
        ]);

        const { bars: dailyBars } = validateDailyBars(dailyChart?.candles || []);
        const benchBars = validateDailyBars(benchRes?.candles || []).bars;
        const candidate = evaluateNextDayCandidate(dailyBars, benchBars, {
            symbol,
            isFno: FNO_SYMBOL_SET.has(symbol),
            sector: SYMBOL_SECTOR_MAP[symbol] || 'NSE Equities'
        });

        if (!candidate) {
            return res.status(400).json({ status: 'error', message: 'Insufficient daily history for confirmation.' });
        }

        const prevClose = dailyBars[dailyBars.length - 1]?.close;
        const confirmation = evaluateNextDayConfirmation(candidate, intradayChart?.candles || [], prevClose);

        res.json({
            status: 'success',
            symbol,
            candidate,
            confirmation
        });
    } catch (err) {
        console.error('Next-Day Confirm Error:', err);
        res.status(500).json({ status: 'error', message: err.message });
    }
});

app.post('/api/next-day/backtest', async (req, res) => {
    try {
        const {
            universe = 'FNO',
            limit = 20,
            minScore = 35,
            sampleStep = 3
        } = req.body || {};

        const symbols = getNextDayUniverse(universe, Math.min(30, Number(limit) || 20));
        const benchRes = await getMarketChartData('^NSEI', 'US', '1d', { rangeOverride: '5y' });
        const benchmarkCandles = validateDailyBars(benchRes?.candles || []).bars;

        const universeData = [];
        const batchSize = 5;
        for (let i = 0; i < symbols.length; i += batchSize) {
            const batch = symbols.slice(i, i + batchSize);
            await Promise.all(batch.map(async (sym) => {
                try {
                    const chart = await getMarketChartData(sym, 'NSE', '1d', { rangeOverride: '5y' });
                    if (chart?.status === 'success' && chart.candles?.length > 0) {
                        const { bars } = validateDailyBars(chart.candles);
                        universeData.push({
                            symbol: sym,
                            isFno: FNO_SYMBOL_SET.has(sym),
                            sector: SYMBOL_SECTOR_MAP[sym] || 'NSE Equities',
                            candles: bars
                        });
                    }
                } catch {
                    // Skip symbol error
                }
            }));
        }

        const report = runDateWiseNextDayBacktest(universeData, benchmarkCandles, { minScore, sampleStep });
        res.json({
            status: 'success',
            universe,
            stocksTested: universeData.length,
            ...report
        });
    } catch (err) {
        console.error('Next-Day Backtest Error:', err);
        res.status(500).json({ status: 'error', message: err.message });
    }
});

const PORT = process.env.PORT || 8000;
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws/options-momentum' });

wss.on('connection', (ws) => {
    let activeTimeframe = '5m';
    ws.send(JSON.stringify({
        type: 'CONNECTED',
        provider: getActiveBrokerProvider(),
        timestamp: new Date().toISOString()
    }));

    const pushScan = async () => {
        if (ws.readyState !== 1) return;
        try {
            const payload = await runOptionsMomentumScan({ timeframe: activeTimeframe, limit: 12 });
            if (ws.readyState === 1) {
                ws.send(JSON.stringify({ type: 'SCAN_UPDATE', ...payload }));
            }
        } catch {
            // Ignore transient stream error
        }
    };

    const interval = setInterval(pushScan, 30000);
    ws.on('message', (raw) => {
        try {
            const msg = JSON.parse(String(raw));
            if (msg.type === 'SET_TIMEFRAME' && msg.timeframe) {
                activeTimeframe = msg.timeframe;
                pushScan();
            } else if (msg.type === 'PING') {
                ws.send(JSON.stringify({ type: 'PONG', timestamp: new Date().toISOString() }));
            }
        } catch {
            // Ignore malformed client message
        }
    });
    ws.on('close', () => clearInterval(interval));
});

server.listen(PORT, () => console.log(`🚀 Enhanced PAPA & Options Momentum Server Live on http://localhost:${PORT}`));