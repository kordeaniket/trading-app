import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import {
    Activity, RefreshCw, LineChart, Zap, TrendingUp, TrendingDown,
    Flame, ShieldAlert, Download, CheckCircle2, XCircle, Clock, Play
} from 'lucide-react';
import { useChartPreview } from '../context/ChartPreviewContext';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

interface CandidateRow {
    symbol: string;
    sector: string;
    universeTags: string[];
    isFno: boolean;
    signalDate: string;
    closingRegime: string;
    price: number;
    changePct: number;
    volume: number;
    rvol: number | null;
    rsi14: number | null;
    adx14: number | null;
    atr14: number | null;
    bbWidthPct: number | null;
    bbSqueeze: boolean;
    isNR7: boolean;
    isNR4: boolean;
    emaTrend: string;
    deliveryPct: number | null;
    oiChangePct: number | null;
    support: number;
    resistance: number;
    bullishScore: number;
    bearishScore: number;
    volatilityScore: number;
    dataCoveragePct: { bullish: number; bearish: number; volatility: number };
    watchlistCategory: string;
}

interface ConfirmationResult {
    status: 'CONFIRMED' | 'REJECTED' | 'WAITING';
    reason: string;
    bias?: string;
    openingGapPct: number | null;
    first5mClose?: number;
    orbHigh: number | null;
    orbLow: number | null;
    vwap: number | null;
    todRvol: number | null;
    latestPrice?: number;
}

interface BacktestSummary {
    totalTrades: number;
    hitRatePct: number;
    precisionPct: number;
    falsePositivePct: number;
    bullishAccuracyPct: number;
    bearishAccuracyPct: number;
    avgReturnPct: number;
    maxDrawdownPct: number;
    hit2PctRate: number;
    hit3PctRate: number;
    hit5PctRate: number;
    avgMfePct: number;
    avgMaePct: number;
}

interface BacktestTrade {
    signalDate: string;
    tradeDate: string;
    year: string;
    closingRegime: string;
    symbol: string;
    direction: string;
    bullishScore: number;
    bearishScore: number;
    volatilityScore: number;
    entry: number;
    stop: number;
    target: number;
    open: number;
    high: number;
    low: number;
    close: number;
    returnPct: number;
    mfePct: number;
    maePct: number;
    hit2Pct: boolean;
    hit3Pct: boolean;
    hit5Pct: boolean;
    costsPct: number;
    slippagePct: number;
    result: string;
}

const WATCHLIST_TABS = [
    { key: 'top20Bullish', label: 'Top 20 Bullish' },
    { key: 'top20Bearish', label: 'Top 20 Bearish' },
    { key: 'top20Volatility', label: 'Top 20 Volatility' },
    { key: 'breakoutWatchlist', label: 'Breakout' },
    { key: 'breakdownWatchlist', label: 'Breakdown' },
    { key: 'volumeExplosionWatchlist', label: 'Volume Explosion' },
    { key: 'nr7Watchlist', label: 'NR7 / NR4' },
    { key: 'bollingerSqueezeWatchlist', label: 'Bollinger Squeeze' },
    { key: 'fnoOptionsWatchlist', label: 'F&O Options' }
];

export default function NextDayScanner() {
    const { openChart } = useChartPreview();

    const [mode, setMode] = useState<'scanner' | 'backtest'>('scanner');
    const [universe, setUniverse] = useState<'ALL' | 'NIFTY50' | 'FNO'>('ALL');
    const [activeWatchlist, setActiveWatchlist] = useState<string>('top20Bullish');

    const [watchlists, setWatchlists] = useState<Record<string, CandidateRow[]>>({});
    const [metaInfo, setMetaInfo] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // D+1 Confirmation State
    const [confirmMap, setConfirmMap] = useState<Record<string, ConfirmationResult>>({});
    const [confirmLoading, setConfirmLoading] = useState<string | null>(null);

    // Backtest State
    const [btReport, setBtReport] = useState<any>(null);
    const [btLoading, setBtLoading] = useState(false);
    const [btStartDate, setBtStartDate] = useState('');
    const [btEndDate, setBtEndDate] = useState('');
    const [btMinScore, setBtMinScore] = useState(35);

    const fetchScan = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await axios.get(`${API_BASE}/api/next-day/scan`, {
                params: { universe, limit: 60 }
            });
            if (res.data?.status === 'success') {
                setWatchlists(res.data.watchlists || {});
                setMetaInfo(res.data);
            }
        } catch (err: any) {
            setError(err?.message || 'Failed to run Next-Day Big Move Scanner.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchScan();
    }, [universe]);

    const runConfirmation = async (symbol: string) => {
        setConfirmLoading(symbol);
        try {
            const res = await axios.get(`${API_BASE}/api/next-day/confirm`, { params: { symbol } });
            if (res.data?.confirmation) {
                setConfirmMap(prev => ({ ...prev, [symbol]: res.data.confirmation }));
            }
        } catch {
            setConfirmMap(prev => ({
                ...prev,
                [symbol]: {
                    status: 'WAITING',
                    reason: 'Unable to fetch D+1 5m intraday candles.',
                    openingGapPct: null,
                    orbHigh: null,
                    orbLow: null,
                    vwap: null,
                    todRvol: null
                }
            }));
        } finally {
            setConfirmLoading(null);
        }
    };

    const runBacktest = async () => {
        setBtLoading(true);
        try {
            const res = await axios.post(`${API_BASE}/api/next-day/backtest`, {
                universe: universe === 'ALL' ? 'FNO' : universe,
                limit: 20,
                minScore: btMinScore,
                sampleStep: 3
            });
            setBtReport(res.data);
        } catch (err) {
            console.error('Next-Day Backtest failed:', err);
        } finally {
            setBtLoading(false);
        }
    };

    const rows: CandidateRow[] = watchlists[activeWatchlist] || [];

    const filteredBtTrades: BacktestTrade[] = useMemo(() => {
        const list: BacktestTrade[] = btReport?.trades || [];
        return list.filter(t => {
            if (btStartDate && t.tradeDate < btStartDate) return false;
            if (btEndDate && t.tradeDate > btEndDate) return false;
            return true;
        });
    }, [btReport, btStartDate, btEndDate]);

    const exportBacktestCSV = () => {
        if (filteredBtTrades.length === 0) return;
        const headers = [
            'signalDate', 'tradeDate', 'symbol', 'direction', 'bullishScore', 'bearishScore',
            'volatilityScore', 'entry', 'stop', 'target', 'open', 'high', 'low', 'close',
            'returnPct', 'mfePct', 'maePct', 'hit2Pct', 'hit3Pct', 'hit5Pct', 'costsPct', 'slippagePct', 'result'
        ];
        const lines = [
            headers.join(','),
            ...filteredBtTrades.map(t => headers.map(h => (t as any)[h]).join(','))
        ];
        const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `next_day_backtest_${btReport?.configVersion || 'v1'}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="p-3 md:p-4 max-w-[1440px] mx-auto font-sans text-gray-900">
            <header className="terminal-header">
                <div className="flex items-center gap-3">
                    <div className="bg-indigo-600 p-2 rounded-lg shrink-0">
                        <Zap className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-base md:text-lg font-bold text-gray-900 tracking-tight">
                                Next-Day Big Move Scanner (NSE)
                            </h1>
                            {metaInfo?.configVersion && (
                                <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-semibold">
                                    v{metaInfo.configVersion}
                                </span>
                            )}
                            {metaInfo?.qualifiedCount !== undefined && (
                                <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-700 border border-gray-200 text-[10px] font-semibold">
                                    {metaInfo.qualifiedCount}/{metaInfo.scannedSymbols} Liquid Stocks
                                </span>
                            )}
                        </div>
                        <p className="text-gray-500 text-[11px]">
                            Zero look-ahead EOD studies · RVOL, BB Squeeze, NR7, 20/50D BO, ADX, MFI, CLV · D+1 ORB/VWAP Confirmation
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex bg-gray-100 p-0.5 rounded-lg border border-gray-200">
                        {[
                            { id: 'ALL', label: 'All NSE' },
                            { id: 'NIFTY50', label: 'NIFTY 50' },
                            { id: 'FNO', label: 'F&O Liquid' }
                        ].map(u => (
                            <button
                                key={u.id}
                                onClick={() => setUniverse(u.id as any)}
                                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                                    universe === u.id ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-500 hover:text-gray-900'
                                }`}
                            >
                                {u.label}
                            </button>
                        ))}
                    </div>

                    <div className="flex bg-gray-100 p-0.5 rounded-lg border border-gray-200">
                        <button
                            onClick={() => setMode('scanner')}
                            className={`px-3 py-1 rounded-md text-[11px] font-semibold ${
                                mode === 'scanner' ? 'bg-indigo-600 text-white' : 'text-gray-600'
                            }`}
                        >
                            9 Watchlists
                        </button>
                        <button
                            onClick={() => setMode('backtest')}
                            className={`px-3 py-1 rounded-md text-[11px] font-semibold ${
                                mode === 'backtest' ? 'bg-indigo-600 text-white' : 'text-gray-600'
                            }`}
                        >
                            Date-Wise Backtest
                        </button>
                    </div>

                    <button
                        onClick={fetchScan}
                        disabled={loading}
                        className="flex items-center gap-1.5 bg-gray-900 hover:bg-black text-white px-3 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-50"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                        Scan
                    </button>
                </div>
            </header>

            {/* Honest Data Coverage & Survivorship Notice */}
            {metaInfo?.dataNotes && (
                <div className="bg-amber-50/70 border border-amber-200/80 rounded-lg px-3 py-2 mb-3 text-[11px] text-amber-900 flex flex-wrap items-center justify-between gap-2">
                    <span>
                        <strong>Data Integrity:</strong> {metaInfo.dataNotes.deliveryAndOI}
                    </span>
                    <span className="text-amber-700">
                        <strong>Note:</strong> {metaInfo.dataNotes.survivorshipBias}
                    </span>
                </div>
            )}

            {error && (
                <div className="bg-rose-50 text-rose-700 px-3.5 py-2.5 rounded-lg mb-3 border border-rose-200 text-xs font-medium">
                    {error}
                </div>
            )}

            {mode === 'scanner' && (
                <>
                    {/* 9 Watchlist Tabs */}
                    <div className="terminal-card px-2.5 py-2 mb-3 flex flex-wrap gap-1.5">
                        {WATCHLIST_TABS.map(tab => {
                            const count = (watchlists[tab.key] || []).length;
                            return (
                                <button
                                    key={tab.key}
                                    onClick={() => setActiveWatchlist(tab.key)}
                                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors border ${
                                        activeWatchlist === tab.key
                                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                                            : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                                    }`}
                                >
                                    {tab.label} ({count})
                                </button>
                            );
                        })}
                    </div>

                    <div className="terminal-card overflow-hidden">
                        {loading ? (
                            <div className="flex flex-col items-center justify-center py-16">
                                <Activity className="w-7 h-7 text-indigo-600 animate-spin mb-2" />
                                <p className="text-sm font-bold text-gray-900">Scanning NSE Stocks for Next-Day Expansion...</p>
                                <p className="text-xs text-gray-500 mt-0.5">Evaluating RVOL, BB Squeeze, NR7, 20/50D Breakouts, ADX, MFI & CLV</p>
                            </div>
                        ) : rows.length === 0 ? (
                            <div className="py-12 text-center text-xs text-gray-500">
                                No stocks matched this watchlist criteria today.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead>
                                        <tr className="bg-gray-50 border-b border-gray-200 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">
                                            <th className="py-2 px-2.5">Symbol / Sector</th>
                                            <th className="py-2 px-2.5 text-right">Price / Chg%</th>
                                            <th className="py-2 px-2.5 text-right">Vol / RVOL</th>
                                            <th className="py-2 px-2.5 text-right">RSI / ADX</th>
                                            <th className="py-2 px-2.5 text-right">ATR / BB W%</th>
                                            <th className="py-2 px-2.5">EMA Trend</th>
                                            <th className="py-2 px-2.5 text-right">Deliv% / OI%</th>
                                            <th className="py-2 px-2.5 text-right">Sup / Res</th>
                                            <th className="py-2 px-2.5 text-right">Bull / Bear / Vol</th>
                                            <th className="py-2 px-2.5">Category</th>
                                            <th className="py-2 px-2.5 text-center">D+1 Confirm</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 tabular-nums">
                                        {rows.map((r) => {
                                            const conf = confirmMap[r.symbol];
                                            return (
                                                <React.Fragment key={r.symbol}>
                                                    <tr className="hover:bg-gray-50/80">
                                                        <td className="py-2 px-2.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => openChart(r.symbol, 'NSE', '1d')}
                                                                className="font-bold text-gray-900 hover:text-indigo-600 flex items-center gap-1"
                                                            >
                                                                {r.symbol}
                                                                <LineChart className="w-3.5 h-3.5 text-indigo-500" />
                                                                {r.isFno && (
                                                                    <span className="px-1 py-0.2 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded text-[9px] font-semibold">
                                                                        F&amp;O
                                                                    </span>
                                                                )}
                                                            </button>
                                                            <p className="text-[10px] text-gray-400 truncate max-w-[140px]">{r.sector}</p>
                                                        </td>
                                                        <td className="py-2 px-2.5 text-right">
                                                            <div className="font-bold text-gray-900">₹{r.price}</div>
                                                            <div className={`text-[10px] font-semibold ${r.changePct >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                                {r.changePct >= 0 ? '+' : ''}{r.changePct}%
                                                            </div>
                                                        </td>
                                                        <td className="py-2 px-2.5 text-right">
                                                            <div className="text-gray-700">{(r.volume / 100000).toFixed(1)}L</div>
                                                            <div className={`text-[10px] font-bold ${(r.rvol ?? 0) >= 2 ? 'text-amber-600' : 'text-gray-500'}`}>
                                                                {r.rvol !== null ? `${r.rvol}x` : 'N/A'}
                                                            </div>
                                                        </td>
                                                        <td className="py-2 px-2.5 text-right">
                                                            <div>RSI: {r.rsi14 ?? 'N/A'}</div>
                                                            <div className="text-[10px] text-gray-500">ADX: {r.adx14 ?? 'N/A'}</div>
                                                        </td>
                                                        <td className="py-2 px-2.5 text-right">
                                                            <div>{r.atr14 ?? 'N/A'}</div>
                                                            <div className="text-[10px] text-indigo-600">
                                                                {r.bbWidthPct !== null ? `${r.bbWidthPct}%` : 'N/A'} {r.bbSqueeze ? '· SQZ' : ''}
                                                            </div>
                                                        </td>
                                                        <td className="py-2 px-2.5">
                                                            <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                                                                r.emaTrend === 'BULLISH' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                                                r.emaTrend === 'BEARISH' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                                                                'bg-gray-100 text-gray-600 border-gray-200'
                                                            }`}>
                                                                {r.emaTrend === 'BULLISH' ? <TrendingUp className="w-3 h-3" /> :
                                                                 r.emaTrend === 'BEARISH' ? <TrendingDown className="w-3 h-3" /> : null}
                                                                {r.emaTrend}
                                                            </span>
                                                            {(r.isNR7 || r.isNR4) && (
                                                                <span className="ml-1 px-1 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded text-[9px] font-bold">
                                                                    {r.isNR7 ? 'NR7' : 'NR4'}
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="py-2 px-2.5 text-right text-[10px] text-gray-500">
                                                            <div>Del: {r.deliveryPct !== null ? `${r.deliveryPct}%` : 'N/A'}</div>
                                                            <div>OI: {r.oiChangePct !== null ? `${r.oiChangePct}%` : 'N/A'}</div>
                                                        </td>
                                                        <td className="py-2 px-2.5 text-right text-[10px]">
                                                            <div className="text-rose-600">S: {r.support}</div>
                                                            <div className="text-emerald-600">R: {r.resistance}</div>
                                                        </td>
                                                        <td className="py-2 px-2.5 text-right">
                                                            <div className="flex items-center justify-end gap-1 font-bold">
                                                                <span className="text-emerald-700 bg-emerald-50 px-1 rounded">{r.bullishScore}</span>
                                                                <span className="text-rose-700 bg-rose-50 px-1 rounded">{r.bearishScore}</span>
                                                                <span className="text-indigo-700 bg-indigo-50 px-1 rounded">{r.volatilityScore}</span>
                                                            </div>
                                                            <div className="text-[9px] text-gray-400 mt-0.5">
                                                                Cov: {r.dataCoveragePct.bullish}%
                                                            </div>
                                                        </td>
                                                        <td className="py-2 px-2.5">
                                                            <span className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-700 text-[10px] font-semibold">
                                                                {r.watchlistCategory}
                                                            </span>
                                                        </td>
                                                        <td className="py-2 px-2.5 text-center">
                                                            <button
                                                                type="button"
                                                                onClick={() => runConfirmation(r.symbol)}
                                                                disabled={confirmLoading === r.symbol}
                                                                className="px-2 py-1 rounded bg-gray-900 hover:bg-black text-white text-[10px] font-semibold disabled:opacity-50"
                                                            >
                                                                {confirmLoading === r.symbol ? '...' : 'Check D+1'}
                                                            </button>
                                                        </td>
                                                    </tr>
                                                    {conf && (
                                                        <tr className="bg-indigo-50/40">
                                                            <td colSpan={11} className="px-3 py-2 text-[11px]">
                                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                                    <div className="flex items-center gap-2">
                                                                        {conf.status === 'CONFIRMED' ? (
                                                                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                                                        ) : conf.status === 'REJECTED' ? (
                                                                            <XCircle className="w-4 h-4 text-rose-600" />
                                                                        ) : (
                                                                            <Clock className="w-4 h-4 text-amber-600" />
                                                                        )}
                                                                        <span className="font-bold">{conf.status}:</span>
                                                                        <span className="text-gray-700">{conf.reason}</span>
                                                                    </div>
                                                                    <div className="flex items-center gap-3 text-[10px] text-gray-600 tabular-nums">
                                                                        <span>Gap: {conf.openingGapPct ?? 'N/A'}%</span>
                                                                        <span>15m ORB: {conf.orbLow ?? 'N/A'} - {conf.orbHigh ?? 'N/A'}</span>
                                                                        <span>VWAP: {conf.vwap ?? 'N/A'}</span>
                                                                        <span>TOD RVOL: {conf.todRvol ?? 'N/A'}x</span>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )}
                                                </React.Fragment>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </>
            )}

            {mode === 'backtest' && (
                <div className="space-y-3">
                    <div className="terminal-card p-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-3 text-xs">
                            <label className="flex items-center gap-1.5 font-semibold text-gray-700">
                                Min Score:
                                <input
                                    type="number"
                                    value={btMinScore}
                                    onChange={(e) => setBtMinScore(Number(e.target.value) || 35)}
                                    className="w-16 px-2 py-1 border border-gray-200 rounded bg-gray-50"
                                />
                            </label>
                            <label className="flex items-center gap-1.5 font-semibold text-gray-700">
                                From:
                                <input
                                    type="date"
                                    value={btStartDate}
                                    onChange={(e) => setBtStartDate(e.target.value)}
                                    className="px-2 py-1 border border-gray-200 rounded bg-gray-50"
                                />
                            </label>
                            <label className="flex items-center gap-1.5 font-semibold text-gray-700">
                                To:
                                <input
                                    type="date"
                                    value={btEndDate}
                                    onChange={(e) => setBtEndDate(e.target.value)}
                                    className="px-2 py-1 border border-gray-200 rounded bg-gray-50"
                                />
                            </label>
                        </div>

                        <div className="flex items-center gap-2">
                            {filteredBtTrades.length > 0 && (
                                <button
                                    onClick={exportBacktestCSV}
                                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-800"
                                >
                                    <Download className="w-3.5 h-3.5" />
                                    Export CSV
                                </button>
                            )}
                            <button
                                onClick={runBacktest}
                                disabled={btLoading}
                                className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-50"
                            >
                                <Play className="w-3.5 h-3.5" />
                                {btLoading ? 'Running 5Y Walk-Forward...' : 'Run 5Y Date-Wise Backtest'}
                            </button>
                        </div>
                    </div>

                    {btReport && (
                        <>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                                {[
                                    { title: 'Top 5 Hit Rate', s: btReport.top5Summary as BacktestSummary },
                                    { title: 'Top 10 Hit Rate', s: btReport.top10Summary as BacktestSummary },
                                    { title: 'Holdout (20% OOS)', s: btReport.holdoutSummary as BacktestSummary },
                                    { title: 'Baseline: High-ATR', s: btReport.baselines?.highAtrRanking as BacktestSummary }
                                ].map(card => (
                                    <div key={card.title} className="terminal-card p-3">
                                        <p className="text-[10px] font-bold uppercase text-gray-400">{card.title}</p>
                                        <p className="text-lg font-bold text-gray-900 tabular-nums mt-0.5">
                                            {card.s?.hitRatePct ?? 0}% <span className="text-xs font-normal text-gray-500">({card.s?.totalTrades ?? 0} trades)</span>
                                        </p>
                                        <p className="text-[10px] text-gray-600 mt-1 tabular-nums">
                                            Avg Ret: <strong>{card.s?.avgReturnPct ?? 0}%</strong> · MaxDD: <strong>{card.s?.maxDrawdownPct ?? 0}%</strong>
                                        </p>
                                        <p className="text-[10px] text-indigo-600 tabular-nums">
                                            2%+ Hit: {card.s?.hit2PctRate ?? 0}% · 3%+: {card.s?.hit3PctRate ?? 0}% · 5%+: {card.s?.hit5PctRate ?? 0}%
                                        </p>
                                    </div>
                                ))}
                            </div>

                            <div className="terminal-card p-3 text-xs text-gray-700 flex flex-wrap gap-4 justify-between">
                                <span>
                                    <strong>Bullish Acc:</strong> {btReport.top10Summary?.bullishAccuracyPct}% ·{' '}
                                    <strong>Bearish Acc:</strong> {btReport.top10Summary?.bearishAccuracyPct}% ·{' '}
                                    <strong>False Positive:</strong> {btReport.top10Summary?.falsePositivePct}%
                                </span>
                                <span>
                                    <strong>Random Baseline Hit Rate:</strong> {btReport.baselines?.randomPicks?.hitRatePct}% (Avg {btReport.baselines?.randomPicks?.avgReturnPct}%)
                                </span>
                            </div>

                            <div className="terminal-card overflow-hidden">
                                <div className="overflow-x-auto max-h-[420px]">
                                    <table className="w-full text-left border-collapse text-xs">
                                        <thead className="sticky top-0 bg-gray-50 border-b border-gray-200 text-[10px] font-semibold text-gray-500 uppercase">
                                            <tr>
                                                <th className="py-2 px-2.5">Signal Date</th>
                                                <th className="py-2 px-2.5">Trade Date</th>
                                                <th className="py-2 px-2.5">Symbol</th>
                                                <th className="py-2 px-2.5">Dir</th>
                                                <th className="py-2 px-2.5 text-right">Entry / SL / Tgt</th>
                                                <th className="py-2 px-2.5 text-right">D+1 Return%</th>
                                                <th className="py-2 px-2.5 text-right">MFE / MAE</th>
                                                <th className="py-2 px-2.5 text-center">2/3/5%</th>
                                                <th className="py-2 px-2.5">Result</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100 tabular-nums">
                                            {filteredBtTrades.map((t, idx) => (
                                                <tr key={`${t.tradeDate}:${t.symbol}:${idx}`} className="hover:bg-gray-50">
                                                    <td className="py-1.5 px-2.5">{t.signalDate}</td>
                                                    <td className="py-1.5 px-2.5">{t.tradeDate}</td>
                                                    <td className="py-1.5 px-2.5 font-bold">{t.symbol}</td>
                                                    <td className={`py-1.5 px-2.5 font-semibold ${t.direction === 'BULLISH' ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                        {t.direction}
                                                    </td>
                                                    <td className="py-1.5 px-2.5 text-right">
                                                        {t.entry} / {t.stop} / {t.target}
                                                    </td>
                                                    <td className={`py-1.5 px-2.5 text-right font-bold ${t.returnPct >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                        {t.returnPct >= 0 ? '+' : ''}{t.returnPct}%
                                                    </td>
                                                    <td className="py-1.5 px-2.5 text-right text-[10px]">
                                                        +{t.mfePct}% / {t.maePct}%
                                                    </td>
                                                    <td className="py-1.5 px-2.5 text-center text-[10px]">
                                                        {t.hit2Pct ? '2%' : '-'} {t.hit3Pct ? '3%' : ''} {t.hit5Pct ? '5%' : ''}
                                                    </td>
                                                    <td className="py-1.5 px-2.5 font-semibold text-[10px]">{t.result}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
