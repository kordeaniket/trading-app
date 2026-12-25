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
    const [setupFilter, setSetupFilter] = useState('ALL'); // ALL | BREAKOUT | RETEST | PREDICTION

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
    const retestCount = setups.filter(s => s.type?.includes('RETEST')).length;
    const coilCount = setups.filter(s => s.type?.includes('AT_')).length;

    const filteredSetups = setups.filter(s => {
        if (setupFilter === 'BREAKOUT') return s.type === 'BOX_BREAKOUT_BULLISH' || s.type === 'BOX_BREAKDOWN_BEARISH';
        if (setupFilter === 'RETEST') return s.type?.includes('RETEST');
        if (setupFilter === 'PREDICTION') return s.type?.includes('AT_');
        return true;
    });

    const getSetupLabel = (setup) => {
        if (setup.type === 'BOX_BREAKOUT_BULLISH') return 'Confirmed Breakout';
        if (setup.type === 'BOX_BREAKDOWN_BEARISH') return 'Confirmed Breakdown';
        if (setup.type === 'BOX_RETEST_BULLISH') return 'Breakout Retest';
        if (setup.type === 'BOX_RETEST_BEARISH') return 'Breakdown Retest';
        if (setup.type === 'AT_RESISTANCE_BULLISH') return 'Pre-Breakout Coil';
        return 'Pre-Breakdown Coil';
    };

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
                    {/* Summary Strip & Setup Filter */}
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1 flex items-center gap-1.5">
                                <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600" />
                                <span className="text-[11px] font-semibold text-emerald-700 tabular-nums">{bullCount} Bullish</span>
                            </div>
                            <div className="bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1 flex items-center gap-1.5">
                                <ArrowDownRight className="w-3.5 h-3.5 text-rose-600" />
                                <span className="text-[11px] font-semibold text-rose-700 tabular-nums">{bearCount} Bearish</span>
                            </div>
                            <div className="bg-indigo-50 border border-indigo-200 rounded-lg px-2.5 py-1 flex items-center gap-1.5">
                                <Activity className="w-3.5 h-3.5 text-indigo-600" />
                                <span className="text-[11px] font-semibold text-indigo-700 tabular-nums">{retestCount} Retests · {coilCount} Coils</span>
                            </div>
                        </div>

                        <div className="flex bg-gray-100 p-0.5 rounded-lg border border-gray-200">
                            {[
                                { id: 'ALL', label: `All (${setups.length})` },
                                { id: 'BREAKOUT', label: 'Breakout / BD' },
                                { id: 'RETEST', label: `Retest (${retestCount})` },
                                { id: 'PREDICTION', label: `Prediction (${coilCount})` }
                            ].map((f) => (
                                <button
                                    key={f.id}
                                    onClick={() => setSetupFilter(f.id)}
                                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${setupFilter === f.id ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-500 hover:text-gray-900'}`}
                                >
                                    {f.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="terminal-card overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="bg-gray-50 border-b border-gray-200 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">
                                        <th className="py-2.5 px-3">Symbol</th>
                                        <th className="py-2.5 px-3">Setup</th>
                                        <th className="py-2.5 px-3 text-right">Price / Move</th>
                                        <th className="py-2.5 px-3 text-right">Conf</th>
                                        <th className="py-2.5 px-3 text-right">Res / Sup</th>
                                        <th className="py-2.5 px-3 text-right">Width / Score</th>
                                        <th className="py-2.5 px-3">Entry Zone</th>
                                        <th className="py-2.5 px-3 text-right">Stop Loss</th>
                                        <th className="py-2.5 px-3 text-right">T1 / T2</th>
                                        <th className="py-2.5 px-3 text-right">R:R</th>
                                        <th className="py-2.5 px-3 text-right">Vol / RSI</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 tabular-nums">
                                    {filteredSetups.map((setup, idx) => {
                                        const bull = isBull(setup);
                                        const price = getPrice(setup);
                                        const volRatio = getVolRatio(setup);
                                        const rsi = getRSI(setup);
                                        const movePercent = getMovePercent(setup);
                                        const box = setup.box_details || {};
                                        const plan = setup.trade_plan || {};

                                        return (
                                            <tr key={`${setup.symbol}-${idx}`} className="hover:bg-gray-50/80 transition-colors">
                                                <td className="py-2 px-3">
                                                    <div className="flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => openChart(setup.symbol, 'NSE', timeframe)}
                                                            className="font-bold text-gray-900 hover:text-indigo-600 flex items-center gap-1 transition-colors"
                                                            title="Open Interactive Chart"
                                                        >
                                                            {setup.symbol}
                                                            <LineChart className="w-3.5 h-3.5 text-indigo-500" />
                                                        </button>
                                                        {bull
                                                            ? <ArrowUpRight className="text-emerald-600 w-3.5 h-3.5" />
                                                            : <ArrowDownRight className="text-rose-600 w-3.5 h-3.5" />
                                                        }
                                                    </div>
                                                    <p className="text-[10px] text-gray-400">NSE · {timeframe.toUpperCase()}</p>
                                                </td>
                                                <td className="py-2 px-3">
                                                    <div className="flex flex-wrap items-center gap-1">
                                                        <span className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${bull ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                                                            {getSetupLabel(setup)}
                                                        </span>
                                                        {setup.breakout_signals?.trendline_confirmed && (
                                                            <span className="bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded border border-indigo-200 text-[9px] font-semibold">
                                                                +TL
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="py-2 px-3 text-right">
                                                    <div className="font-bold text-gray-900">₹{price !== null ? safe(price, 1) : '--'}</div>
                                                    <div className={`text-[10px] font-semibold ${bull ? 'text-emerald-600' : 'text-rose-600'}`}>{movePercent}</div>
                                                </td>
                                                <td className="py-2 px-3 text-right">
                                                    <span className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${getConfidenceColor(setup.confidence)}`}>
                                                        {setup.confidence}%
                                                    </span>
                                                </td>
                                                <td className="py-2 px-3 text-right">
                                                    <div className="text-emerald-700 font-semibold">R: ₹{safe(box.resistance, 1)}</div>
                                                    <div className="text-rose-600 text-[10px]">S: ₹{safe(box.support, 1)}</div>
                                                </td>
                                                <td className="py-2 px-3 text-right">
                                                    <div className="font-semibold text-indigo-700">{safe(box.width_percent, 1)}%</div>
                                                    <div className="text-[10px] text-gray-400">{box.quality_score ?? '--'}/10</div>
                                                </td>
                                                <td className="py-2 px-3 font-medium text-emerald-800 whitespace-nowrap">
                                                    {plan.entry_zone ?? '--'}
                                                </td>
                                                <td className="py-2 px-3 text-right">
                                                    <div className="font-semibold text-rose-700">₹{safe(plan.stop_loss, 1)}</div>
                                                    <div className="text-[10px] text-gray-400">{plan.stop_loss_percent ?? '--'}</div>
                                                </td>
                                                <td className="py-2 px-3 text-right">
                                                    <div className="font-semibold text-indigo-700">₹{safe(plan.target_1, 1)}</div>
                                                    <div className="text-[10px] text-violet-700">₹{safe(plan.target_2, 1)}</div>
                                                </td>
                                                <td className="py-2 px-3 text-right">
                                                    <span className="font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                                        {plan.risk_reward_1 ?? '--'}:1
                                                    </span>
                                                </td>
                                                <td className="py-2 px-3 text-right">
                                                    <div className="font-semibold text-gray-800">{volRatio !== null ? `${safe(volRatio, 1)}x` : '--'}</div>
                                                    <div className="text-[10px] text-gray-500">RSI {rsi !== null ? safe(rsi, 0) : '--'}</div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    {filteredSetups.length === 0 && (
                                        <tr>
                                            <td colSpan={11} className="py-10 text-center text-xs text-gray-400">
                                                No setups match the selected filter.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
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
