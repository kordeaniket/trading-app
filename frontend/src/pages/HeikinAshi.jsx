import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { RefreshCw, TrendingUp, Activity, Crosshair, Clock, Info, AlertCircle, LineChart } from 'lucide-react';
import { useChartPreview } from '../context/ChartPreviewContext';

export default function HeikinAshi() {
    const { openChart } = useChartPreview();
    const [setups, setSetups] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [timeframe, setTimeframe] = useState('1d');

    const fetchSetups = async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await axios.get(`${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/api/scan-ha?timeframe=${timeframe}`);
            if (response.data.status === 'success') {
                setSetups(response.data.data);
            }
        } catch (err) {
            console.error(err);
            setError('Failed to fetch Heikin-Ashi data. Ensure backend is running.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSetups();
    }, [timeframe]);

    return (
        <div className="p-3 md:p-4 max-w-[1440px] mx-auto text-gray-900 font-sans">
            <header className="terminal-header">
                <div className="flex items-center gap-3">
                    <div className="bg-indigo-600 p-2 rounded-lg shrink-0">
                        <TrendingUp className="text-white w-5 h-5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-base md:text-lg font-bold text-gray-900 tracking-tight">Heikin-Ashi</h1>
                            <span className="bg-purple-50 text-purple-700 text-[10px] font-semibold px-2 py-0.5 rounded border border-purple-200">Trend Ride</span>
                        </div>
                        <p className="text-gray-500 text-[11px]">Continuity scanner & RSI analytics</p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center bg-gray-100 px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs">
                        <Clock className="w-3.5 h-3.5 text-gray-500 mr-1.5" />
                        <select
                            value={timeframe}
                            onChange={(e) => setTimeframe(e.target.value)}
                            className="bg-transparent font-semibold text-gray-800 outline-none cursor-pointer"
                        >
                            <option value="30m">30m</option>
                            <option value="1h">1h</option>
                            <option value="1d">1d</option>
                            <option value="1wk">1w</option>
                        </select>
                    </div>

                    <button
                        onClick={fetchSetups}
                        disabled={loading}
                        className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-1.5 rounded-lg transition-colors disabled:opacity-50 font-semibold text-xs"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                        {loading ? 'Analyzing...' : 'Scan'}
                    </button>
                </div>
            </header>

            {error && (
                <div className="bg-rose-50 text-rose-700 px-3.5 py-2.5 rounded-lg mb-3 border border-rose-200 text-xs font-medium flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            <div className="bg-indigo-50/60 border border-indigo-100 rounded-xl px-3.5 py-2.5 mb-3 flex flex-wrap items-center gap-x-6 gap-y-1.5 text-xs text-indigo-900">
                <span className="flex items-center gap-1.5 font-semibold text-indigo-700">
                    <Info className="w-3.5 h-3.5" /> Rules:
                </span>
                <span><strong className="text-emerald-700">Bullish:</strong> EMA(20) up, Green HA (no lower wick), RSI &gt; 50</span>
                <span><strong className="text-rose-700">Bearish:</strong> EMA(20) down, Red HA (no upper wick), RSI &lt; 50</span>
            </div>

            {loading ? (
                <div className="flex flex-col items-center justify-center py-16 bg-white rounded-xl border border-gray-200/80 text-center">
                    <Activity className="w-7 h-7 mb-2 animate-spin text-indigo-600" />
                    <p className="text-sm font-bold text-gray-900">Processing HA Waves...</p>
                    <p className="text-xs text-gray-500 mt-0.5">Calculating Heikin-Ashi moving averages</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {setups.length > 0 ? (
                        setups.map((stock, idx) => (
                            <div key={idx} className={`terminal-card p-3.5 flex flex-col gap-3 ${stock.trend === 'BULLISH' ? 'border-emerald-200/70' : 'border-rose-200/70'}`}>
                                <div className="flex justify-between items-start">
                                    <div>
                                        <button
                                            type="button"
                                            onClick={() => openChart(stock.symbol, 'NSE', timeframe)}
                                            className="text-base font-bold text-gray-900 hover:text-indigo-600 tracking-tight flex items-center gap-1 transition-colors"
                                            title="Open Interactive Chart"
                                        >
                                            {stock.symbol}
                                            <LineChart className="w-3.5 h-3.5 text-indigo-500" />
                                        </button>
                                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded mt-1 inline-block border ${stock.trend === 'BULLISH' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                                            {stock.trend}
                                        </span>
                                    </div>
                                    <p className={`text-base font-bold tabular-nums ${stock.trend === 'BULLISH' ? 'text-emerald-600' : 'text-rose-600'}`}>₹{stock.close}</p>
                                </div>

                                <div className="bg-gray-50 p-2.5 rounded-lg border border-gray-100 space-y-2">
                                    <div className="flex justify-between items-center text-[11px] font-semibold">
                                        <span className="text-gray-500 flex items-center gap-1">
                                            <Crosshair className="w-3.5 h-3.5 text-indigo-500" /> RSI Score
                                        </span>
                                        <span className={`px-2 py-0.5 rounded ${stock.trend === 'BULLISH' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                                            {stock.ai_score}
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2 tabular-nums">
                                        <div className="bg-white p-2 rounded-md border border-gray-200/70 text-center">
                                            <p className="text-[9px] font-semibold text-rose-500 uppercase">Stop Loss</p>
                                            <p className="text-xs font-bold text-rose-700">₹{stock.stop_loss}</p>
                                        </div>
                                        <div className="bg-white p-2 rounded-md border border-gray-200/70 text-center">
                                            <p className="text-[9px] font-semibold text-indigo-500 uppercase">Take Profit</p>
                                            <p className="text-[11px] font-bold text-indigo-700 leading-tight">{stock.take_profit}</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="bg-slate-900 px-3 py-2 rounded-lg text-white mt-auto">
                                    <p className="text-[9px] font-semibold text-gray-400 uppercase mb-0.5">AI Verdict</p>
                                    <p className="text-xs text-gray-100 leading-snug">"{stock.message}"</p>
                                </div>
                            </div>
                        ))
                    ) : (
                        <div className="col-span-full bg-white py-16 rounded-xl border border-dashed border-gray-300 text-center flex flex-col items-center">
                            <TrendingUp className="w-8 h-8 text-gray-300 mb-2" />
                            <h3 className="text-sm font-bold text-gray-900">No HA Setups Active</h3>
                            <p className="text-xs text-gray-500 mt-0.5">No stocks meet Heikin-Ashi criteria on {timeframe.toUpperCase()}.</p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
