import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { RefreshCw, Activity, BarChart2, Zap, Waves, Info, AlertCircle, LineChart } from 'lucide-react';
import { useChartPreview } from '../context/ChartPreviewContext';

export default function BullishScanner() {
    const { openChart } = useChartPreview();
    const [setups, setSetups] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [timeframe, setTimeframe] = useState('1d');

    const fetchSetups = async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await axios.get(`${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/api/scan-bullish?timeframe=${timeframe}`);
            if (response.data.status === 'success') {
                const sorted = response.data.data.sort((a, b) => b.score - a.score);
                setSetups(sorted);
            }
        } catch (err) {
            console.error(err);
            setError('Failed to fetch bullish setups. Ensure backend is running.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSetups();
    }, [timeframe]);

    const getConfidenceColor = (conf) => {
        if (conf >= 85) return 'text-emerald-700 bg-emerald-50 border-emerald-200';
        if (conf >= 60) return 'text-amber-700 bg-amber-50 border-amber-200';
        return 'text-blue-700 bg-blue-50 border-blue-200';
    };

    const getConfidenceBarColor = (conf) => {
        if (conf >= 85) return 'bg-emerald-500';
        if (conf >= 60) return 'bg-amber-500';
        return 'bg-blue-500';
    };

    return (
        <div className="p-3 md:p-4 max-w-[1440px] mx-auto text-gray-900 font-sans">
            <header className="terminal-header">
                <div className="flex items-center gap-3">
                    <div className="bg-emerald-600 p-2 rounded-lg shrink-0">
                        <Zap className="text-white w-5 h-5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-base md:text-lg font-bold text-gray-900 tracking-tight">Bull Sniper</h1>
                            <span className="bg-emerald-50 text-emerald-700 text-[10px] font-semibold px-2 py-0.5 rounded border border-emerald-200">
                                11-Point AI
                            </span>
                        </div>
                        <p className="text-gray-500 text-[11px]">High-precision bullish reversal & momentum radar</p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex bg-gray-100 p-0.5 rounded-lg border border-gray-200">
                        {['1h', '1d', '1wk', '1mo'].map((tf) => (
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
                        className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 rounded-lg transition-colors disabled:opacity-50 font-semibold text-xs"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                        {loading ? 'Locking...' : 'Scan'}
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
                    <Waves className="w-8 h-8 text-emerald-500 animate-pulse mb-2" />
                    <p className="text-sm font-bold text-gray-900">Locking Bullish Targets...</p>
                    <p className="text-xs text-gray-500 mt-0.5">Evaluating 11-point criteria on {timeframe.toUpperCase()}</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {setups.length > 0 ? (
                        setups.map((stock, idx) => (
                            <div key={idx} className="terminal-card p-3.5 flex flex-col gap-3 relative overflow-hidden">
                                <div className="flex justify-between items-start">
                                    <div className="min-w-0 pr-2">
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => openChart(stock.symbol, 'NSE', timeframe)}
                                                className="text-base font-bold text-gray-900 hover:text-indigo-600 tracking-tight truncate uppercase flex items-center gap-1 transition-colors"
                                                title="Open Interactive Chart"
                                            >
                                                {stock.symbol}
                                                <LineChart className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                                            </button>
                                            {stock.score >= 9 && (
                                                <span className="bg-emerald-600 text-white text-[9px] font-semibold px-1.5 py-0.5 rounded uppercase">Verified</span>
                                            )}
                                            {stock.htf_alignment && (
                                                <span className="bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded text-[9px] font-semibold border border-blue-200">HTF</span>
                                            )}
                                        </div>
                                        <p className="text-sm font-bold text-gray-700 tabular-nums mt-0.5">₹{stock.price}</p>
                                    </div>
                                    <div className={`px-2.5 py-1 rounded-lg border text-center shrink-0 tabular-nums ${getConfidenceColor(stock.confidence)}`}>
                                        <p className="text-[9px] font-semibold uppercase opacity-75">Score</p>
                                        <p className="text-sm font-bold leading-tight">{stock.score}/11</p>
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <div className="flex justify-between text-[10px] font-semibold text-gray-500 tabular-nums">
                                        <span>AI Confidence</span>
                                        <span>{stock.confidence}%</span>
                                    </div>
                                    <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                                        <div
                                            className={`h-full rounded-full transition-all duration-500 ${getConfidenceBarColor(stock.confidence)}`}
                                            style={{ width: `${stock.confidence}%` }}
                                        />
                                    </div>
                                </div>

                                <div className="bg-gray-50 p-2.5 rounded-lg border border-gray-100 flex-1">
                                    <p className="text-[10px] font-semibold text-gray-400 uppercase mb-2 flex items-center gap-1">
                                        <Info className="w-3 h-3 text-emerald-500" /> Validation Checklist
                                    </p>
                                    <div className="space-y-1.5">
                                        {stock.checklist?.slice(0, 5).map((item) => (
                                            <div key={item.id} className="flex items-start gap-2">
                                                <span className={`mt-0.5 w-3.5 h-3.5 rounded flex items-center justify-center text-[9px] shrink-0 ${item.status ? 'bg-emerald-500 text-white' : 'bg-gray-200 text-gray-400'}`}>
                                                    {item.status ? '✓' : '·'}
                                                </span>
                                                <div className="flex flex-col min-w-0">
                                                    <span className={`text-[11px] font-medium leading-tight truncate ${item.status ? 'text-gray-900' : 'text-gray-400'}`}>{item.label}</span>
                                                    {item.status && <span className="text-[10px] text-emerald-600 font-medium truncate">{item.detail}</span>}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-2 tabular-nums">
                                    <div className="bg-rose-50/70 px-2.5 py-1.5 rounded-md border border-rose-100 flex justify-between items-center">
                                        <span className="text-[10px] font-medium text-rose-600 uppercase">SL</span>
                                        <span className="text-xs font-bold text-rose-800">₹{stock.stop_loss.toFixed(1)}</span>
                                    </div>
                                    <div className="bg-emerald-50/70 px-2.5 py-1.5 rounded-md border border-emerald-100 flex justify-between items-center">
                                        <span className="text-[10px] font-medium text-emerald-600 uppercase">Target</span>
                                        <span className="text-xs font-bold text-emerald-800">₹{stock.target.toFixed(1)}</span>
                                    </div>
                                </div>

                                <div className="bg-gray-900 text-white px-3 py-1.5 rounded-lg font-semibold text-[11px] text-center flex items-center justify-center gap-1.5 tabular-nums">
                                    <BarChart2 className="w-3.5 h-3.5 text-emerald-400" />
                                    R:R Ratio: {stock.risk_reward}
                                </div>
                            </div>
                        ))
                    ) : (
                        <div className="col-span-full py-16 text-center bg-white rounded-xl border border-dashed border-gray-300 flex flex-col items-center">
                            <Activity className="w-8 h-8 text-gray-300 mb-2" />
                            <h3 className="text-sm font-bold text-gray-900">No Setups Active</h3>
                            <p className="text-xs text-gray-500 mt-0.5">No bullish setups detected on {timeframe.toUpperCase()}.</p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
