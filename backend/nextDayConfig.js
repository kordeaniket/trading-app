/**
 * Versioned Configuration for Next-Day Big Move Prediction Scanner (NSE)
 * Hard Rule 6: All thresholds and weights live in one versioned config file.
 */

export const NEXT_DAY_CONFIG_VERSION = '1.0.0';

export const NEXT_DAY_CONFIG = {
    version: NEXT_DAY_CONFIG_VERSION,

    // NSE Closing-Price Regime Boundaries (YYYY-MM-DD)
    regimes: {
        CLOSING_AUCTION_FNO_START: '2026-08-03',
        CLOSING_TIMING_UPDATE_START: '2026-12-07'
    },

    // Universe & Liquidity Filters
    minTradedValueINR: 5_00_00_000, // ₹5 Crore minimum daily traded value
    minHistoryBars: 210,            // Required for EMA 200 & 50-day breakout lookback

    // Indicator Parameters
    rvolLookback: 20,               // Excluding D
    rvolThreshold: 2.0,
    bbPeriod: 20,
    bbStdDev: 2,
    bbSqueezeLookback: 20,
    bbSqueezeTolerance: 1.12,       // Within 12% of 20-day minimum BB width
    atrPeriod: 14,
    atrExpansionLookback: 5,
    rsiPeriod: 14,
    adxPeriod: 14,
    mfiPeriod: 14,
    breakoutLookbackShort: 20,      // Excluding D
    breakoutLookbackLong: 50,       // Excluding D
    deliveryAvgLookback: 20,
    srProximityPct: 1.5,            // Near support/resistance within 1.5%

    // Bullish Score Weights (Total = 100)
    bullishWeights: {
        rvolAbove2: 15,
        breakout20d: 20,
        strongCandleCLV: 15,        // CLV >= 0.75
        aboveEma20And50: 10,
        rsi60to75: 5,
        adxAbove20Rising: 10,
        atrRising: 5,
        relativeStrength: 10,       // Positive RS vs NIFTY 50
        longBuildup: 5,             // Futures price up + OI up (null if unavailable)
        deliveryAboveAvg: 5         // Delivery % > 20-day avg (null if unavailable)
    },

    // Bearish Score Weights (Total = 100, exact mirror)
    bearishWeights: {
        rvolAbove2: 15,
        breakdown20d: 20,
        strongCandleCLV: 15,        // CLV <= 0.25
        belowEma20And50: 10,
        rsi25to40: 5,
        adxAbove20Rising: 10,
        atrRising: 5,
        relativeStrength: 10,       // Negative RS vs NIFTY 50
        shortBuildup: 5,            // Futures price down + OI up (null if unavailable)
        deliveryAboveAvg: 5         // Delivery % > 20-day avg (null if unavailable)
    },

    // Volatility Score Weights (Total = 100)
    volatilityWeights: {
        bbWidthNearMin: 30,
        atrContraction: 25,
        nr7OrNr4: 20,
        nearSupportResistance: 15,
        risingVolume: 10
    },

    // Backtest Execution Defaults
    backtest: {
        stopAtrMultiplier: 1.0,
        targetAtrMultiplier: 2.0,
        transactionCostPct: 0.06,   // STT + brokerage + exchange + GST round-trip (%)
        slippagePct: 0.08,          // Next-open & exit slippage (%)
        walkForwardTrainRatio: 0.6,
        walkForwardValRatio: 0.2,
        holdoutRatio: 0.2           // Final 20% never used for tuning
    }
};

export function getClosingRegimeForDate(dateStr) {
    if (!dateStr) return 'UNKNOWN';
    if (dateStr >= NEXT_DAY_CONFIG.regimes.CLOSING_TIMING_UPDATE_START) {
        return 'DEC_2026_TIMING_UPDATE';
    }
    if (dateStr >= NEXT_DAY_CONFIG.regimes.CLOSING_AUCTION_FNO_START) {
        return 'AUG_2026_CLOSING_AUCTION';
    }
    return 'PRE_AUG_2026_VWAP';
}

export const NIFTY50_SET = new Set([
    'ADANIENT', 'ADANIPORTS', 'APOLLOHOSP', 'ASIANPAINT', 'AXISBANK', 'BAJAJ-AUTO',
    'BAJFINANCE', 'BAJAJFINSV', 'BEL', 'BHARTIARTL', 'BPCL', 'BRITANNIA', 'CIPLA',
    'COALINDIA', 'DRREDDY', 'EICHERMOT', 'ETERNAL', 'GRASIM', 'HCLTECH', 'HDFCBANK',
    'HDFCLIFE', 'HEROMOTOCO', 'HINDALCO', 'HINDUNILVR', 'ICICIBANK', 'INDUSINDBK',
    'INFY', 'ITC', 'JIOFIN', 'JSWSTEEL', 'KOTAKBANK', 'LT', 'M&M', 'MARUTI',
    'NESTLEIND', 'NTPC', 'ONGC', 'POWERGRID', 'RELIANCE', 'SBILIFE', 'SBIN',
    'SHRIRAMFIN', 'SUNPHARMA', 'TATACONSUM', 'TATASTEEL', 'TCS', 'TECHM', 'TITAN',
    'TRENT', 'ULTRACEMCO', 'WIPRO'
]);

export const SYMBOL_SECTOR_MAP = {
    RELIANCE: 'Oil Gas and Consumable Fuels',
    ONGC: 'Oil Gas and Consumable Fuels',
    BPCL: 'Oil Gas and Consumable Fuels',
    IOC: 'Oil Gas and Consumable Fuels',
    GAIL: 'Oil Gas and Consumable Fuels',
    TCS: 'Information Technology (IT)',
    INFY: 'Information Technology (IT)',
    HCLTECH: 'Information Technology (IT)',
    WIPRO: 'Information Technology (IT)',
    TECHM: 'Information Technology (IT)',
    LTIM: 'Information Technology (IT)',
    PERSISTENT: 'Information Technology (IT)',
    COFORGE: 'Information Technology (IT)',
    HDFCBANK: 'Financial Services',
    ICICIBANK: 'Financial Services',
    SBIN: 'Financial Services',
    KOTAKBANK: 'Financial Services',
    AXISBANK: 'Financial Services',
    BAJFINANCE: 'Financial Services',
    BAJAJFINSV: 'Financial Services',
    INDUSINDBK: 'Financial Services',
    PNB: 'Financial Services',
    BANKBARODA: 'Financial Services',
    CHOLAFIN: 'Financial Services',
    PFC: 'Financial Services',
    RECLTD: 'Financial Services',
    SUNPHARMA: 'Healthcare',
    CIPLA: 'Healthcare',
    DRREDDY: 'Healthcare',
    DIVISLAB: 'Healthcare',
    APOLLOHOSP: 'Healthcare',
    MAXHEALTH: 'Healthcare',
    LUPIN: 'Healthcare',
    MARUTI: 'Automobile and Auto Components',
    'M&M': 'Automobile and Auto Components',
    'BAJAJ-AUTO': 'Automobile and Auto Components',
    EICHERMOT: 'Automobile and Auto Components',
    HEROMOTOCO: 'Automobile and Auto Components',
    TVSMOTOR: 'Automobile and Auto Components',
    MOTHERSON: 'Automobile and Auto Components',
    TATASTEEL: 'Metals and Mining',
    JSWSTEEL: 'Metals and Mining',
    HINDALCO: 'Metals and Mining',
    JINDALSTEL: 'Metals and Mining',
    VEDL: 'Metals and Mining',
    COALINDIA: 'Metals and Mining',
    NMDC: 'Metals and Mining',
    ITC: 'Fast Moving Consumer Goods (FMCG)',
    HINDUNILVR: 'Fast Moving Consumer Goods (FMCG)',
    NESTLEIND: 'Fast Moving Consumer Goods (FMCG)',
    BRITANNIA: 'Fast Moving Consumer Goods (FMCG)',
    TATACONSUM: 'Fast Moving Consumer Goods (FMCG)',
    LT: 'Capital Goods',
    HAL: 'Capital Goods',
    BEL: 'Capital Goods',
    SIEMENS: 'Capital Goods',
    ABB: 'Capital Goods',
    BHEL: 'Capital Goods',
    NTPC: 'Power',
    POWERGRID: 'Power',
    TATAPOWER: 'Power',
    ADANIPOWER: 'Power',
    TITAN: 'Consumer Durables',
    HAVELLS: 'Consumer Durables',
    DIXON: 'Consumer Durables',
    VOLTAS: 'Consumer Durables',
    TRENT: 'Consumer Services',
    ETERNAL: 'Consumer Services',
    DMART: 'Consumer Services',
    INDIGO: 'Services',
    ADANIPORTS: 'Services',
    DLF: 'Realty',
    LODHA: 'Realty',
    GODREJPROP: 'Realty',
    BHARTIARTL: 'Telecommunication',
    INDUSTOWER: 'Telecommunication',
    ULTRACEMCO: 'Construction Materials',
    AMBUJACEM: 'Construction Materials',
    GRASIM: 'Construction Materials',
    PIDILITIND: 'Chemicals',
    SRF: 'Chemicals',
    DEEPAKNTR: 'Chemicals',
    ZEEL: 'Media Entertainment and Publication',
    SUNTV: 'Media Entertainment and Publication',
    PAGEIND: 'Textiles',
    TRIDENT: 'Textiles'
};
