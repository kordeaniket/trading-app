import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
    RefreshCw, Activity, Target, Waves, AlertCircle, BoxSelect,
    ArrowUpRight, ArrowDownRight, ShieldCheck, LineChart
} from 'lucide-react';
import { useChartPreview } from '../context/ChartPreviewContext';

const safe = (val, decimals = 2, fallback = '--') => {
    if (val === undefined || val === null || isNaN(val)) return fallback;
    return typeof val === 'number' ? val.toFixed(decimals) : val;
};

export default function BoxScanner() {
    const { openChart } = useChartPreview();
    const [setups, setSetups] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [timeframe, setTimeframe] = useState('1d');

    const fetchSetups = async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await axios.get(
                `${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/api/scan-box?timeframe=${timeframe}&limit=80`
            );
            if (response.data.status === 'success') {
                setSetups(response.data.data || []);
            }
        } catch (err) {
            console.error(err);
            setError('Failed to fetch Box Breakout setups. Ensure backend is running.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchSetups(); }, [timeframe]);

    const getConfidenceColor = (conf) => {
        if (conf >= 90) return 'text-emerald-700 bg-emerald-50 border-emerald-200';
        if (conf >= 75) return 'text-amber-700 bg-amber-50 border-amber-200';
        return 'text-blue-700 bg-blue-50 border-blue-200';
    };

    const isBull = (setup) => setup.type?.includes('BULLISH');

    const getPrice = (setup) => {
        const details = isBull(setup) ? setup.breakout_details : setup.breakdown_details;
        return details?.price ?? null;
    };

    const getVolRatio = (setup) => {
        const details = isBull(setup) ? setup.breakout_details : setup.breakdown_details;
        return details?.volume_ratio ?? null;
    };

    const getRSI = (setup) => {
        const details = isBull(setup) ? setup.breakout_details : setup.breakdown_details;
        return details?.rsi ?? null;
    };

    const getMovePercent = (setup) => {
        const details = isBull(setup) ? setup.breakout_details : setup.breakdown_details;
        return details?.breakout_percent ?? details?.breakdown_percent ?? '--';
    };

    const bullCount = setups.filter(s => s.type?.includes('BULLISH')).length;
    const bearCount = setups.filter(s => s.type?.includes('BEARISH')).length;

    return (
        <div className="p-3 md:p-4 max-w-[1440px] mx-auto text-gray-900 font-sans">
            {/* Compact Terminal Header */}
            <header className="terminal-header">
                <div className="flex items-center gap-3">
                    <div className="bg-indigo-600 p-2 rounded-lg shrink-0">
                        <BoxSelect className="text-white w-5 h-5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-base md:text-lg font-bold text-gray-900 tracking-tight">Box Sniper</h1>
                            <span className="bg-indigo-50 text-indigo-700 text-[10px] font-semibold px-2 py-0.5 rounded border border-indigo-200">
                                NSE Radar
                            </span>
                        </div>
                        <p className="text-gray-500 text-[11px]">Price action consolidation breakouts & breakdowns</p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex bg-gray-100 p-0.5 rounded-lg border border-gray-200">
                        {['5m', '15m', '30m', '1h', '1d', '1wk', '1mo'].map((tf) => (
                            <button
                                key={tf}
                                onClick={() => setTimeframe(tf)}
                                className={`px-2.5 py-1 rounded-md font-semibold text-[11px] uppercase transition-colors ${timeframe === tf ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}
                            >
                                {tf}
                            </button>
                        ))}
                    </div>

                    <button
                        onClick={fetchSetups}
                        disabled={loading}
                        className="flex items-center gap-1.5 bg-gray-900 hover:bg-black text-white px-3.5 py-1.5 rounded-lg transition-colors disabled:opacity-50 font-semibold text-xs"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                        {loading ? 'Scanning...' : 'Scan'}
                    </button>
                </div>
            </header>

            {error && (
                <div className="bg-rose-50 text-rose-700 px-3.5 py-2.5 rounded-lg mb-3 border border-rose-200 text-xs font-medium flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {loading ? (
                <div className="flex flex-col items-center justify-center py-16 bg-white rounded-xl border border-gray-200/80 text-center">
                    <Waves className="w-8 h-8 text-indigo-500 animate-pulse mb-2" />
                    <h3 className="text-sm font-bold text-gray-900">Scanning NSE Symbols...</h3>
                    <p className="text-xs text-gray-500 mt-0.5">Detecting box breakouts on {timeframe.toUpperCase()}</p>
                </div>
            ) : setups.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 bg-white rounded-xl border border-dashed border-gray-300 text-center">
                    <BoxSelect className="w-8 h-8 text-gray-300 mb-2" />
                    <h3 className="text-sm font-bold text-gray-900">No Active Boxes</h3>
                    <p className="text-xs text-gray-500 mt-0.5">No consolidation breakouts detected on {timeframe.toUpperCase()}.</p>
                </div>
            ) : (
                <>
                    {/* Summary Strip */}
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                        <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1 flex items-center gap-1.5">
                            <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="text-[11px] font-semibold text-emerald-700 tabular-nums">{bullCount} Breakouts</span>
                        </div>
                        <div className="bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1 flex items-center gap-1.5">
                            <ArrowDownRight className="w-3.5 h-3.5 text-rose-600" />
                            <span className="text-[11px] font-semibold text-rose-700 tabular-nums">{bearCount} Breakdowns</span>
                        </div>
                        <div className="bg-white border border-gray-200 rounded-lg px-2.5 py-1 flex items-center gap-1.5">
                            <Activity className="w-3.5 h-3.5 text-indigo-600" />
                            <span className="text-[11px] font-semibold text-gray-700 tabular-nums">{setups.length} Total · {timeframe.toUpperCase()}</span>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {setups.map((setup, idx) => {
                            const bull = isBull(setup);
                            const price = getPrice(setup);
                            const volRatio = getVolRatio(setup);
                            const rsi = getRSI(setup);
                            const movePercent = getMovePercent(setup);
                            const box = setup.box_details || {};
                            const plan = setup.trade_plan || {};

                            return (
                                <div key={idx} className="terminal-card flex flex-col overflow-hidden">
                                    {/* Top Bar */}
                                    <div className={`px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider flex items-center justify-between border-b ${bull ? 'bg-emerald-50/70 text-emerald-700 border-emerald-100' : 'bg-rose-50/70 text-rose-700 border-rose-100'}`}>
                                        <span className="flex items-center gap-1.5">
                                            <Target className="w-3 h-3" />
                                            {bull ? 'Confirmed Breakout' : 'Confirmed Breakdown'}
                                            {setup.breakout_signals?.trendline_confirmed && (
                                                <span className="bg-white/80 text-indigo-700 px-1.5 py-0.2 rounded border border-indigo-200 text-[9px] font-semibold">
                                                    +Trendline
                                                </span>
                                            )}
                                        </span>
                                        <span className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${getConfidenceColor(setup.confidence)}`}>
                                            {setup.confidence}% Conf
                                        </span>
                                    </div>

                                    <div className="p-3.5 flex flex-col flex-1 gap-3">
                                        {/* Symbol & Price */}
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <div className="flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => openChart(setup.symbol, 'NSE', timeframe)}
                                                        className="text-base font-bold text-gray-900 hover:text-indigo-600 tracking-tight flex items-center gap-1 transition-colors"
                                                        title="Open Interactive Chart"
                                                    >
                                                        {setup.symbol}
                                                        <LineChart className="w-3.5 h-3.5 text-indigo-500" />
                                                    </button>
                                                    {bull
                                                        ? <ArrowUpRight className="text-emerald-600 w-4 h-4" />
                                                        : <ArrowDownRight className="text-rose-600 w-4 h-4" />
                                                    }
                                                </div>
                                                <p className="text-[10px] font-medium text-gray-400">NSE · {timeframe.toUpperCase()}</p>
                                            </div>
                                            <div className="text-right tabular-nums">
                                                <p className="text-base font-bold text-gray-900">₹{price !== null ? safe(price, 1) : '--'}</p>
                                                <p className={`text-[11px] font-semibold ${bull ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                    {movePercent}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Box Metrics */}
                                        <div className="bg-slate-900 text-white rounded-lg p-2.5 grid grid-cols-4 gap-2 text-center tabular-nums">
                                            <div>
                                                <p className="text-[9px] text-gray-400 uppercase">Res</p>
                                                <p className="text-xs font-semibold text-emerald-400">₹{safe(box.resistance, 1)}</p>
                                            </div>
                                            <div>
                                                <p className="text-[9px] text-gray-400 uppercase">Sup</p>
                                                <p className="text-xs font-semibold text-rose-400">₹{safe(box.support, 1)}</p>
                                            </div>
                                            <div>
                                                <p className="text-[9px] text-gray-400 uppercase">Width</p>
                                                <p className="text-xs font-semibold text-indigo-300">{safe(box.width_percent, 1)}%</p>
                                            </div>
                                            <div>
                                                <p className="text-[9px] text-gray-400 uppercase">Score</p>
                                                <p className="text-xs font-semibold text-gray-200">{box.quality_score ?? '--'}/10</p>
                                            </div>
                                        </div>

                                        {/* Trade Plan */}
                                        <div className="space-y-1 text-xs tabular-nums">
                                            <div className="flex justify-between items-center bg-emerald-50/60 px-2.5 py-1.5 rounded-md border border-emerald-100">
                                                <span className="text-[11px] font-medium text-emerald-700">Entry</span>
                                                <span className="font-semibold text-emerald-900">{plan.entry_zone ?? '--'}</span>
                                            </div>
                                            <div className="flex justify-between items-center bg-rose-50/60 px-2.5 py-1.5 rounded-md border border-rose-100">
                                                <span className="text-[11px] font-medium text-rose-700">Stop Loss</span>
                                                <span className="font-semibold text-rose-900">₹{safe(plan.stop_loss, 1)} ({plan.stop_loss_percent ?? '--'})</span>
                                            </div>
                                            <div className="grid grid-cols-2 gap-1.5">
                                                <div className="flex justify-between items-center bg-indigo-50/60 px-2.5 py-1.5 rounded-md border border-indigo-100">
                                                    <span className="text-[10px] font-medium text-indigo-700">T1</span>
                                                    <span className="font-semibold text-indigo-900">₹{safe(plan.target_1, 1)}</span>
                                                </div>
                                                <div className="flex justify-between items-center bg-violet-50/60 px-2.5 py-1.5 rounded-md border border-violet-100">
                                                    <span className="text-[10px] font-medium text-violet-700">T2</span>
                                                    <span className="font-semibold text-violet-900">₹{safe(plan.target_2, 1)}</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Footer */}
                                        <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500 tabular-nums mt-auto">
                                            <div className="flex items-center gap-1.5">
                                                <span className={`w-1.5 h-1.5 rounded-full ${volRatio !== null && volRatio >= 1.5 ? 'bg-emerald-500' : 'bg-gray-300'}`}></span>
                                                <span>Vol: <strong className="text-gray-800">{volRatio !== null ? `${safe(volRatio, 1)}x` : '--'}</strong></span>
                                                <span className="text-gray-300">|</span>
                                                <span>RSI: <strong className="text-gray-800">{rsi !== null ? safe(rsi, 0) : '--'}</strong></span>
                                            </div>
                                            <span className="font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-100">
                                                R:R {plan.risk_reward_1 ?? '--'}:1
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </>
            )}

            <footer className="mt-6 py-3 border-t border-gray-200/80 flex flex-col sm:flex-row justify-between items-center gap-2 text-[11px] text-gray-400">
                <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Institutional Box Scanner</span>
                </div>
                <p>For educational & analytical use only. Not financial advice.</p>
            </footer>
        </div>
    );
}
