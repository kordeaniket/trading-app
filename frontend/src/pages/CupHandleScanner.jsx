import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import {
    Activity, Filter, RefreshCw, LineChart, ShieldAlert, Play,
    ChevronDown, ChevronUp, ArrowUpDown, TrendingUp, AlertTriangle
} from 'lucide-react';
import { useChartPreview } from '../context/ChartPreviewContext';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const STATUS_BADGE = {
    'Confirmed Breakout': 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'Breakout Confirmed': 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'Breakout Ready': 'bg-teal-50 text-teal-700 border-teal-200',
    'Breakout Retest': 'bg-teal-50 text-teal-700 border-teal-200',
    'Handle Accumulation': 'bg-indigo-50 text-indigo-700 border-indigo-200',
    'Handle Completed': 'bg-indigo-50 text-indigo-700 border-indigo-200',
    'Handle Formation': 'bg-blue-50 text-blue-700 border-blue-200',
    'Handle Forming': 'bg-blue-50 text-blue-700 border-blue-200',
    'Breakout Attempt': 'bg-amber-50 text-amber-700 border-amber-200',
    'Right Rim Recovery': 'bg-purple-50 text-purple-700 border-purple-200',
    'Cup Completed': 'bg-purple-50 text-purple-700 border-purple-200',
    'Cup Formation': 'bg-gray-100 text-gray-700 border-gray-200',
    'Forming Cup': 'bg-gray-100 text-gray-700 border-gray-200',
    'Failed Breakout': 'bg-rose-50 text-rose-700 border-rose-200',
    'Invalidated Pattern': 'bg-rose-50 text-rose-700 border-rose-200'
};

const TIER_BADGE = {
    'Excellent Setup': 'bg-emerald-600 text-white',
    Excellent: 'bg-emerald-600 text-white',
    'Strong Watchlist': 'bg-indigo-600 text-white',
    Good: 'bg-indigo-600 text-white',
    'Developing Pattern': 'bg-amber-500 text-white',
    Watchlist: 'bg-amber-500 text-white',
    Reject: 'bg-rose-600 text-white'
};

export default function CupHandleScanner() {
    const { openChart } = useChartPreview();

    const [activeTab, setActiveTab] = useState('active'); // 'active' | 'failed' | 'backtest'
    const [market, setMarket] = useState('NSE');
    const [timeframe, setTimeframe] = useState('8y');
    const [locationMode, setLocationMode] = useState('bottom');
    const [capital, setCapital] = useState(100000);
    const [riskPct, setRiskPct] = useState(1.0);
    const [sortBy, setSortBy] = useState('score');

    const [data, setData] = useState([]);
    const [failedSetups, setFailedSetups] = useState([]);
    const [marketRegime, setMarketRegime] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [expandedRow, setExpandedRow] = useState(null);

    // Backtest State
    const [btParams, setBtParams] = useState({
        entryMode: 'breakout_close',
        useVolumeFilter: true,
        useMarketFilter: true,
        cupDepthMode: 'strict',
        handleDepthMode: 'shallow',
        minScore: 65,
        limit: 15
    });
    const [btResult, setBtResult] = useState(null);
    const [btLoading, setBtLoading] = useState(false);

    const fetchCupHandles = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await axios.get(`${API_BASE}/api/scan-cup-handle`, {
                params: { market, timeframe, locationMode, capital, riskPct, limit: market === 'US' ? 20 : 100 }
            });
            if (res.data?.status === 'success') {
                setData(res.data.data || []);
                setFailedSetups(res.data.failedSetups || []);
                setMarketRegime(res.data.marketRegime || null);
            }
        } catch (err) {
            console.error('Cup & Handle scan failed:', err);
            setError('Failed to scan Cup & Handle setups. Ensure backend is running.');
            setData([]);
            setFailedSetups([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCupHandles();
    }, [market, timeframe, locationMode]);

    const sortedActiveData = useMemo(() => {
        const list = [...data];
        list.sort((a, b) => {
            if (sortBy === 'confirmed') {
                const aConf = a.breakout?.confirmed ? 1 : 0;
                const bConf = b.breakout?.confirmed ? 1 : 0;
                if (bConf !== aConf) return bConf - aConf;
            } else if (sortBy === 'prebreakout') {
                const aPre = ['Handle Completed', 'Handle Forming'].includes(a.status) ? 1 : 0;
                const bPre = ['Handle Completed', 'Handle Forming'].includes(b.status) ? 1 : 0;
                if (bPre !== aPre) return bPre - aPre;
            } else if (sortBy === 'rs') {
                return (b.indicators?.rs20 ?? -999) - (a.indicators?.rs20 ?? -999);
            } else if (sortBy === 'volume') {
                return (b.breakout?.breakoutVolumeRatio ?? 0) - (a.breakout?.breakoutVolumeRatio ?? 0);
            } else if (sortBy === 'lowrisk') {
                const aRisk = (a.rejectionReasons?.length || 0);
                const bRisk = (b.rejectionReasons?.length || 0);
                if (aRisk !== bRisk) return aRisk - bRisk;
            }
            return (b.qualityScore ?? 0) - (a.qualityScore ?? 0);
        });
        return list;
    }, [data, sortBy]);

    const runBacktest = async () => {
        setBtLoading(true);
        try {
            const res = await axios.post(`${API_BASE}/api/backtest-cup-handle`, {
                market,
                timeframe,
                ...btParams
            });
            setBtResult(res.data);
        } catch (err) {
            console.error('Backtest failed:', err);
        } finally {
            setBtLoading(false);
        }
    };

    const currSymbol = market === 'US' ? '$' : '₹';

    return (
        <div className="p-3 md:p-4 max-w-[1600px] mx-auto font-sans text-gray-900">
            {/* Compact Header */}
            <header className="terminal-header">
                <div className="flex items-center gap-3">
                    <div className="bg-fuchsia-600 p-2 rounded-lg shrink-0">
                        <Activity className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-base md:text-lg font-bold text-gray-900 tracking-tight">
                                Quantitative Cup & Handle
                            </h1>
                            {marketRegime && (
                                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${marketRegime.regime === 'BULLISH'
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : marketRegime.regime === 'BEARISH'
                                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                                            : 'bg-amber-50 text-amber-700 border-amber-200'
                                    }`}>
                                    Market: {marketRegime.regime}
                                </span>
                            )}
                        </div>
                        <p className="text-gray-500 text-[11px]">
                            {locationMode === 'bottom'
                                ? 'Bottom-on-Support Cup & Handle · Weekly Cup + Daily Handle Accumulation · Excludes Resistance Tops'
                                : '8-Year High Cup & Handle · Weekly Cup + Daily Handle Accumulation · OBV, CMF, RVOL & Breakout Confirmation'}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex bg-gray-100 p-0.5 rounded-lg border border-gray-200">
                        {['NSE', 'BSE', 'US'].map((m) => (
                            <button
                                key={m}
                                onClick={() => setMarket(m)}
                                className={`px-2.5 py-1 rounded-md font-semibold text-[11px] transition-colors ${market === m ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-500 hover:text-gray-900'
                                    }`}
                            >
                                {m}
                            </button>
                        ))}
                    </div>

                    <div className="flex bg-gray-100 p-0.5 rounded-lg border border-gray-200">
                        {[
                            { id: 'bottom', label: 'On Support (Bottom)' },
                            { id: 'high', label: 'Near 8Y High' }
                        ].map((loc) => (
                            <button
                                key={loc.id}
                                onClick={() => setLocationMode(loc.id)}
                                className={`px-2.5 py-1 rounded-md font-semibold text-[11px] transition-colors ${locationMode === loc.id ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-500 hover:text-gray-900'
                                    }`}
                            >
                                {loc.label}
                            </button>
                        ))}
                    </div>

                    <div className="flex bg-gray-100 p-0.5 rounded-lg border border-gray-200">
                        {[
                            { id: '8y', label: '8Y (1W+1D)' },
                            { id: '1mo', label: '1M (8–30+ Yr)' },
                            { id: '1wk', label: '1W (8–30+ Yr)' }
                        ].map((tf) => (
                            <button
                                key={tf.id}
                                onClick={() => setTimeframe(tf.id)}
                                className={`px-2.5 py-1 rounded-md font-semibold text-[11px] transition-colors ${timeframe === tf.id ? 'bg-white text-fuchsia-700 shadow-sm' : 'text-gray-500 hover:text-gray-900'
                                    }`}
                            >
                                {tf.label}
                            </button>
                        ))}
                    </div>

                    <button
                        onClick={fetchCupHandles}
                        disabled={loading}
                        className="flex items-center gap-1.5 bg-gray-900 hover:bg-black text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                        {loading ? 'Scanning...' : 'Scan'}
                    </button>
                </div>
            </header>

            {/* Navigation Tabs & Position Sizing / Sort Controls */}
            <div className="terminal-card px-3 py-2 mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 bg-gray-100 p-0.5 rounded-lg border border-gray-200">
                    <button
                        onClick={() => setActiveTab('active')}
                        className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${activeTab === 'active' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
                            }`}
                    >
                        Active Setups ({data.length})
                    </button>
                    <button
                        onClick={() => setActiveTab('failed')}
                        className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${activeTab === 'failed' ? 'bg-white text-rose-700 shadow-sm' : 'text-gray-500 hover:text-gray-900'
                            }`}
                    >
                        Failed / Rejected ({failedSetups.length})
                    </button>
                    <button
                        onClick={() => setActiveTab('backtest')}
                        className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${activeTab === 'backtest' ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-500 hover:text-gray-900'
                            }`}
                    >
                        Backtest Lab
                    </button>
                </div>

                {activeTab === 'active' && (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                        <label className="flex items-center gap-1 text-[11px] text-gray-500">
                            Cap:
                            <input
                                type="number"
                                value={capital}
                                onChange={(e) => setCapital(Number(e.target.value) || 100000)}
                                className="w-20 px-2 py-1 border border-gray-200 rounded bg-gray-50 text-gray-900 font-semibold tabular-nums"
                            />
                        </label>
                        <label className="flex items-center gap-1 text-[11px] text-gray-500">
                            Risk%:
                            <input
                                type="number"
                                step="0.25"
                                value={riskPct}
                                onChange={(e) => setRiskPct(Number(e.target.value) || 1)}
                                className="w-14 px-2 py-1 border border-gray-200 rounded bg-gray-50 text-gray-900 font-semibold tabular-nums"
                            />
                        </label>
                        <div className="flex items-center gap-1 bg-gray-50 border border-gray-200 rounded px-2 py-1">
                            <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
                            <select
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value)}
                                className="bg-transparent text-xs font-semibold text-gray-800 outline-none cursor-pointer"
                            >
                                <option value="score">Highest Quality Score</option>
                                <option value="confirmed">Confirmed Breakout</option>
                                <option value="prebreakout">Pre-Breakout</option>
                                <option value="rs">Strongest Relative Strength</option>
                                <option value="volume">Highest Breakout Volume</option>
                                <option value="lowrisk">Lowest False-Breakout Risk</option>
                            </select>
                        </div>
                    </div>
                )}
            </div>

            {error && (
                <div className="bg-rose-50 text-rose-700 px-3.5 py-2.5 rounded-lg mb-3 border border-rose-200 text-xs font-medium">
                    {error}
                </div>
            )}

            {/* TAB 1: ACTIVE SETUPS TABLE */}
            {activeTab === 'active' && (
                <div className="terminal-card overflow-hidden">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-16">
                            <Activity className="w-7 h-7 text-fuchsia-600 animate-spin mb-2" />
                            <p className="text-sm font-bold text-gray-900">Running Quantitative Scan ({market} · {timeframe.toUpperCase()})...</p>
                            <p className="text-xs text-gray-500 mt-0.5">Evaluating U-shape regression, volume contraction & relative strength</p>
                        </div>
                    ) : sortedActiveData.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-16">
                            <Filter className="w-7 h-7 text-gray-300 mb-2" />
                            <p className="text-sm font-bold text-gray-900">No Qualifying Active Setups</p>
                            <p className="text-xs text-gray-500 mt-0.5">Check the Failed / Rejected tab to inspect filtered candidates.</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="bg-gray-50 border-b border-gray-200 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">
                                        <th className="py-2 px-2.5">Symbol / Sector</th>
                                        <th className="py-2 px-2.5">Stage / Comp%</th>
                                        <th className="py-2 px-2.5 text-right">Price / 8Y High</th>
                                        <th className="py-2 px-2.5 text-right">Score</th>
                                        <th className="py-2 px-2.5 text-right">Rims (L / B / R)</th>
                                        <th className="py-2 px-2.5 text-right">Cup Depth / Dur</th>
                                        <th className="py-2 px-2.5 text-right">Handle H/L / Ret</th>
                                        <th className="py-2 px-2.5">Handle Vol / B:S</th>
                                        <th className="py-2 px-2.5 text-right">RVOL / OBV / CMF</th>
                                        <th className="py-2 px-2.5 text-right">Res / Dist%</th>
                                        <th className="py-2 px-2.5 text-right">SL / T1 / T2</th>
                                        <th className="py-2 px-2.5 text-right">R:R / Qty</th>
                                        <th className="py-2 px-2.5 text-center">Details</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 tabular-nums">
                                    {sortedActiveData.map((row, idx) => {
                                        const isExpanded = expandedRow === row.symbol;
                                        const rowMarket = row.market || market;
                                        const rowTf = row.timeframe || timeframe;
                                        const chartTf = row.chartTimeframe || (rowTf === '8y' ? '1d' : rowTf);
                                        const rowStatus = row.stage || row.status || 'Cup Formation';
                                        const rowTier = row.classification || 'Developing Pattern';
                                        const volTrend = row.handle?.volumeTrend || 'NEUTRAL';
                                        return (
                                            <React.Fragment key={`${rowMarket}:${row.symbol}:${idx}`}>
                                                <tr className="hover:bg-gray-50/80 transition-colors">
                                                    <td className="py-2 px-2.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => openChart(row.symbol, rowMarket, chartTf, row.cup ? row : null)}
                                                            className="font-bold text-gray-900 hover:text-indigo-600 flex items-center gap-1"
                                                            title="Open Chart with Pattern Overlay"
                                                        >
                                                            {row.symbol}
                                                            <LineChart className="w-3.5 h-3.5 text-indigo-500" />
                                                        </button>
                                                        <p className="text-[10px] text-gray-400 truncate max-w-[130px]">{row.name || row.symbol} · {row.sector || row.exchange || rowMarket}</p>
                                                    </td>
                                                    <td className="py-2 px-2.5">
                                                        <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold border ${STATUS_BADGE[rowStatus] || 'bg-gray-100 text-gray-700'}`}>
                                                            {rowStatus}
                                                        </span>
                                                        <p className="text-[10px] text-gray-500 mt-0.5">
                                                            {row.patternCompletionPct !== undefined ? `${row.patternCompletionPct}% complete` : rowTf.toUpperCase()}
                                                        </p>
                                                    </td>
                                                    <td className="py-2 px-2.5 text-right">
                                                        <div className="font-bold text-gray-900">{currSymbol}{row.price ?? '--'}</div>
                                                        <div className="text-[10px] text-gray-500">
                                                            {row.locationMode === 'bottom' && row.supportLevel
                                                                ? `Sup: ${currSymbol}${row.supportLevel} (${row.rangePositionPct ?? 0}% rng)`
                                                                : row.eightYearHigh
                                                                    ? `8Y: ${currSymbol}${row.eightYearHigh} (-${row.distFrom8YrHighPct ?? 0}%)`
                                                                    : `RSI ${row.indicators?.rsi14 ?? '--'}`}
                                                        </div>
                                                    </td>
                                                    <td className="py-2 px-2.5 text-right">
                                                        <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${TIER_BADGE[rowTier] || 'bg-gray-600 text-white'}`}>
                                                            {row.qualityScore ?? '--'} ({rowTier})
                                                        </span>
                                                    </td>
                                                    <td className="py-2 px-2.5 text-right">
                                                        <div className="text-[10px] text-gray-800 font-semibold">
                                                            L:{row.cup?.leftRimPrice ?? '--'} · R:{row.cup?.rightRimPrice ?? '--'}
                                                        </div>
                                                        <div className="text-[10px] text-gray-400">
                                                            B:{row.cup?.bottomPrice ?? '--'} (R² {row.cup?.r2 ?? '--'})
                                                        </div>
                                                    </td>
                                                    <td className="py-2 px-2.5 text-right">
                                                        <div className="font-semibold text-gray-800">{row.cup?.depthPct ?? row.cupDepthPct ?? '--'}%</div>
                                                        <div className="text-[10px] text-gray-400">
                                                            {row.cup?.duration ?? '--'}{row.cup?.durationUnit || ' bars'} {row.cup?.cupType === 'MEGA_CUP' ? '· MEGA' : ''}
                                                        </div>
                                                    </td>
                                                    <td className="py-2 px-2.5 text-right">
                                                        <div className="font-semibold text-gray-800">
                                                            {row.handle?.duration > 0 ? `${row.handle.high}/${row.handle.low}` : '--'}
                                                        </div>
                                                        <div className="text-[10px] text-gray-400">
                                                            Ret {row.handle?.retracementPct ?? row.handleRetracement ?? '--'}% ({row.handle?.duration ?? 0}d)
                                                        </div>
                                                    </td>
                                                    <td className="py-2 px-2.5">
                                                        <div className={`text-[10px] font-bold ${volTrend === 'BULLISH_ACCUMULATION' ? 'text-emerald-600' :
                                                                volTrend === 'BEARISH_DISTRIBUTION' ? 'text-rose-600' : 'text-gray-600'
                                                            }`}>
                                                            {volTrend.replace('_', ' ')}
                                                        </div>
                                                        <div className="text-[10px] text-gray-500">
                                                            B/S: {row.handle?.bullishBearishRatio ?? row.handle?.volumeRatio ?? '--'}x
                                                        </div>
                                                    </td>
                                                    <td className="py-2 px-2.5 text-right">
                                                        <div className="font-semibold text-gray-800">RVOL {row.indicators?.rvol ?? row.breakout?.rvol ?? '--'}x</div>
                                                        <div className={`text-[10px] ${(row.indicators?.cmf ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                            OBV {row.indicators?.obvTrend ?? '--'} · CMF {row.indicators?.cmf ?? '--'}
                                                        </div>
                                                    </td>
                                                    <td className="py-2 px-2.5 text-right">
                                                        <div className="font-semibold text-gray-900">{currSymbol}{row.breakout?.resistance ?? '--'}</div>
                                                        <div className="text-[10px] text-indigo-600">
                                                            Dist: {row.distanceFromBreakoutPct !== undefined ? `${row.distanceFromBreakoutPct}%` : '--'}
                                                        </div>
                                                    </td>
                                                    <td className="py-2 px-2.5 text-right">
                                                        <div className="text-rose-600 font-semibold">SL: {currSymbol}{row.tradePlan?.stopLoss}</div>
                                                        <div className="text-emerald-600 text-[10px]">
                                                            {currSymbol}{row.tradePlan?.target1} / {currSymbol}{row.tradePlan?.target2}
                                                        </div>
                                                    </td>
                                                    <td className="py-2 px-2.5 text-right">
                                                        <div className="font-bold text-indigo-700">{row.tradePlan?.rewardRiskRatio}:1</div>
                                                        <div className="text-[10px] text-gray-500">Qty: {row.tradePlan?.quantity}</div>
                                                    </td>
                                                    <td className="py-2 px-2.5 text-center">
                                                        <button
                                                            type="button"
                                                            onClick={() => setExpandedRow(isExpanded ? null : row.symbol)}
                                                            className="p-1 rounded hover:bg-gray-200 text-gray-600"
                                                        >
                                                            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                                        </button>
                                                    </td>
                                                </tr>
                                                {isExpanded && (
                                                    <tr className="bg-gray-50">
                                                        <td colSpan="13" className="p-3">
                                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                                                <div className="md:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-2">
                                                                    {row.scoreBreakdown?.map((s) => (
                                                                        <div key={s.component} className="bg-white p-2 rounded border border-gray-200">
                                                                            <div className="flex justify-between text-[11px] font-bold">
                                                                                <span>{s.component}</span>
                                                                                <span className="text-indigo-600">{s.score}/{s.max}</span>
                                                                            </div>
                                                                            <p className="text-[10px] text-gray-500 mt-0.5">{s.detail}</p>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                                <div className="bg-white p-2.5 rounded border border-gray-200 space-y-1.5">
                                                                    <p className="text-[10px] font-bold uppercase text-gray-500">Warnings / Notes</p>
                                                                    {row.rejectionReasons?.length > 0 ? (
                                                                        row.rejectionReasons.map((r, i) => (
                                                                            <p key={i} className="text-[11px] text-amber-700 bg-amber-50 px-2 py-1 rounded border border-amber-200">
                                                                                {r}
                                                                            </p>
                                                                        ))
                                                                    ) : (
                                                                        <p className="text-[11px] text-emerald-700">All structural & confirmation criteria passed.</p>
                                                                    )}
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
            )}

            {/* TAB 2: FAILED / REJECTED SETUPS */}
            {activeTab === 'failed' && (
                <div className="terminal-card overflow-hidden">
                    {failedSetups.length === 0 ? (
                        <div className="py-14 text-center text-xs text-gray-500">
                            No failed or rejected pattern candidates in the current scan.
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="bg-gray-50 border-b border-gray-200 text-[10px] font-semibold text-gray-500 uppercase">
                                        <th className="py-2 px-3">Symbol</th>
                                        <th className="py-2 px-3">Status</th>
                                        <th className="py-2 px-3 text-right">Score</th>
                                        <th className="py-2 px-3 text-right">Depth / R²</th>
                                        <th className="py-2 px-3">False Breakout Info</th>
                                        <th className="py-2 px-3">Rejection Reasons</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 tabular-nums">
                                    {failedSetups.map((row) => (
                                        <tr key={`${row.market}:${row.symbol}`} className="hover:bg-gray-50">
                                            <td className="py-2 px-3">
                                                <button
                                                    type="button"
                                                    onClick={() => openChart(row.symbol, row.market, row.timeframe, row)}
                                                    className="font-bold text-gray-900 hover:text-indigo-600 flex items-center gap-1"
                                                >
                                                    {row.symbol}
                                                    <LineChart className="w-3.5 h-3.5 text-indigo-500" />
                                                </button>
                                            </td>
                                            <td className="py-2 px-3">
                                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${STATUS_BADGE[row.status] || 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                                                    {row.status}
                                                </span>
                                            </td>
                                            <td className="py-2 px-3 text-right font-bold">{row.qualityScore}/100</td>
                                            <td className="py-2 px-3 text-right">
                                                {row.cup?.depthPct ?? '--'}% · R² {row.cup?.r2 ?? '--'}
                                            </td>
                                            <td className="py-2 px-3 text-[11px]">
                                                {row.falseBreakout?.failed ? (
                                                    <span className="text-rose-600 font-medium">
                                                        Failed {row.falseBreakout.failedDate} ({row.falseBreakout.candlesUntilFailure} bars) · MFE {row.falseBreakout.mfePct}% / MAE {row.falseBreakout.maePct}%
                                                    </span>
                                                ) : (
                                                    <span className="text-gray-400">--</span>
                                                )}
                                            </td>
                                            <td className="py-2 px-3">
                                                <div className="flex flex-wrap gap-1">
                                                    {row.rejectionReasons?.map((r, i) => (
                                                        <span key={i} className="text-[10px] bg-rose-50 text-rose-700 border border-rose-200 px-1.5 py-0.5 rounded">
                                                            {r}
                                                        </span>
                                                    ))}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* TAB 3: BACKTEST LAB */}
            {activeTab === 'backtest' && (
                <div className="space-y-3">
                    <div className="terminal-card p-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-3 text-xs">
                            <label className="flex items-center gap-1.5 font-semibold">
                                Entry:
                                <select
                                    value={btParams.entryMode}
                                    onChange={(e) => setBtParams(p => ({ ...p, entryMode: e.target.value }))}
                                    className="border border-gray-200 rounded px-2 py-1 bg-gray-50"
                                >
                                    <option value="breakout_close">Breakout Next-Open</option>
                                    <option value="retest">Retest Entry</option>
                                </select>
                            </label>
                            <label className="flex items-center gap-1.5 font-semibold">
                                Cup Depth:
                                <select
                                    value={btParams.cupDepthMode}
                                    onChange={(e) => setBtParams(p => ({ ...p, cupDepthMode: e.target.value }))}
                                    className="border border-gray-200 rounded px-2 py-1 bg-gray-50"
                                >
                                    <option value="strict">Strict (12–33%)</option>
                                    <option value="relaxed">Relaxed (10–40%)</option>
                                </select>
                            </label>
                            <label className="flex items-center gap-1.5 font-semibold">
                                Handle:
                                <select
                                    value={btParams.handleDepthMode}
                                    onChange={(e) => setBtParams(p => ({ ...p, handleDepthMode: e.target.value }))}
                                    className="border border-gray-200 rounded px-2 py-1 bg-gray-50"
                                >
                                    <option value="shallow">Shallow (&le;12%)</option>
                                    <option value="deeper">Deeper (&le;16%)</option>
                                </select>
                            </label>
                            <label className="flex items-center gap-1 font-medium cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={btParams.useVolumeFilter}
                                    onChange={(e) => setBtParams(p => ({ ...p, useVolumeFilter: e.target.checked }))}
                                />
                                Volume Filter
                            </label>
                            <label className="flex items-center gap-1 font-medium cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={btParams.useMarketFilter}
                                    onChange={(e) => setBtParams(p => ({ ...p, useMarketFilter: e.target.checked }))}
                                />
                                Market Trend Filter
                            </label>
                        </div>

                        <button
                            onClick={runBacktest}
                            disabled={btLoading}
                            className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-50"
                        >
                            <Play className="w-3.5 h-3.5" />
                            {btLoading ? 'Running Walk-Forward...' : `Run ${market} (${timeframe.toUpperCase()}) Backtest`}
                        </button>
                    </div>

                    {btResult && (
                        <div className="space-y-3">
                            {/* Summary KPIs */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 tabular-nums">
                                {[
                                    { label: 'Total Trades', val: btResult.overall.totalTrades },
                                    { label: 'Win Rate (95% CI)', val: `${btResult.overall.winRate}% (${btResult.overall.winRate95CI[0]}-${btResult.overall.winRate95CI[1]}%)` },
                                    { label: 'Profit Factor', val: btResult.overall.profitFactor },
                                    { label: 'Expectancy', val: `${currSymbol}${btResult.overall.expectancy}` },
                                    { label: 'Avg R / Median R', val: `${btResult.overall.avgR}R / ${btResult.overall.medianR}R` },
                                    { label: 'Max Drawdown', val: `${btResult.overall.maxDrawdownPct}%` },
                                    { label: 'False Breakout %', val: `${btResult.overall.falseBreakoutPct}%` },
                                    { label: 'Max Consec Losses', val: btResult.overall.maxConsecutiveLosses },
                                    { label: 'Annual Return', val: `${btResult.overall.annualReturnPct}%` },
                                    { label: 'Exposure Time', val: `${btResult.overall.exposurePct}%` },
                                    { label: 'Avg Win %', val: `+${btResult.overall.avgWinPct}%` },
                                    { label: 'Avg Loss %', val: `${btResult.overall.avgLossPct}%` }
                                ].map((k) => (
                                    <div key={k.label} className="terminal-card p-2.5">
                                        <p className="text-[10px] text-gray-400 font-semibold uppercase">{k.label}</p>
                                        <p className="text-sm font-bold text-gray-900 mt-0.5">{k.val}</p>
                                    </div>
                                ))}
                            </div>

                            {/* Train / Validation / Out-of-Sample & Walk-Forward */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                                <div className="terminal-card p-3">
                                    <h3 className="text-xs font-bold text-gray-900 mb-2">Train / Validation / Out-of-Sample</h3>
                                    <table className="w-full text-xs tabular-nums">
                                        <thead>
                                            <tr className="text-[10px] text-gray-400 uppercase border-b border-gray-100">
                                                <th className="py-1.5 text-left">Split</th>
                                                <th className="py-1.5 text-right">Trades</th>
                                                <th className="py-1.5 text-right">Win Rate</th>
                                                <th className="py-1.5 text-right">PF</th>
                                                <th className="py-1.5 text-right">Avg R</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {[
                                                { name: 'Training (50%)', d: btResult.splits.training },
                                                { name: 'Validation (25%)', d: btResult.splits.validation },
                                                { name: 'Out-of-Sample (25%)', d: btResult.splits.outOfSample }
                                            ].map((s) => (
                                                <tr key={s.name}>
                                                    <td className="py-1.5 font-semibold">{s.name}</td>
                                                    <td className="py-1.5 text-right">{s.d.totalTrades}</td>
                                                    <td className="py-1.5 text-right">{s.d.winRate}%</td>
                                                    <td className="py-1.5 text-right">{s.d.profitFactor}</td>
                                                    <td className="py-1.5 text-right">{s.d.avgR}R</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                <div className="terminal-card p-3">
                                    <h3 className="text-xs font-bold text-gray-900 mb-2">Walk-Forward Validation (3 Folds)</h3>
                                    <table className="w-full text-xs tabular-nums">
                                        <thead>
                                            <tr className="text-[10px] text-gray-400 uppercase border-b border-gray-100">
                                                <th className="py-1.5 text-left">Fold</th>
                                                <th className="py-1.5 text-right">Trades</th>
                                                <th className="py-1.5 text-right">Win Rate</th>
                                                <th className="py-1.5 text-right">PF</th>
                                                <th className="py-1.5 text-right">Max DD</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {btResult.walkForward.map((wf) => (
                                                <tr key={wf.fold}>
                                                    <td className="py-1.5 font-semibold">Fold #{wf.fold}</td>
                                                    <td className="py-1.5 text-right">{wf.totalTrades}</td>
                                                    <td className="py-1.5 text-right">{wf.winRate}%</td>
                                                    <td className="py-1.5 text-right">{wf.profitFactor}</td>
                                                    <td className="py-1.5 text-right">{wf.maxDrawdownPct}%</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
