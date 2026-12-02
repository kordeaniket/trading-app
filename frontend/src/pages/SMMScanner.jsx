import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { RefreshCw, Shield, AlertCircle, Activity, CheckCircle2, Clock, BarChart2, LineChart } from 'lucide-react';
import { useChartPreview } from '../context/ChartPreviewContext';

export default function SMMScanner() {
    const { openChart } = useChartPreview();
    const [setups, setSetups] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [timeframe, setTimeframe] = useState('1d');

    const fetchSetups = async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await axios.get(`${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/api/smm-scanner?timeframe=${timeframe}`);
            if (response.data.status === 'success') {
                setSetups(response.data.data);
            }
        } catch (err) {
            console.error(err);
            setError('Failed to fetch SMM setups. Ensure backend is running.');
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
                        <Shield className="text-white w-5 h-5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-base md:text-lg font-bold text-gray-900 tracking-tight">Decision Sheet</h1>
                            <span className="bg-purple-50 text-purple-700 text-[10px] font-semibold px-2 py-0.5 rounded border border-purple-200">13-Point SMM</span>
                        </div>
                        <p className="text-gray-500 text-[11px]">Multi-timeframe tide & wave alignment matrix</p>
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
                            <option value="15m">15M</option>
                            <option value="1h">1H</option>
                            <option value="1d">1D</option>
                            <option value="1wk">1W</option>
                        </select>
                    </div>

                    <button
                        onClick={fetchSetups}
                        disabled={loading}
                        className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-1.5 rounded-lg transition-colors disabled:opacity-50 font-semibold text-xs"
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
                    <Activity className="w-7 h-7 mb-2 animate-spin text-indigo-600" />
                    <p className="text-sm font-bold text-gray-900">Validating Tides...</p>
                    <p className="text-xs text-gray-500 mt-0.5">Checking 13-point alignment matrix</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {setups.length > 0 ? (
                        setups.map((stock, idx) => (
                            <div key={idx} className="terminal-card p-3.5 flex flex-col gap-3">
                                <div className="flex justify-between items-start">
                                    <div className="min-w-0 pr-2">
                                        <button
                                            type="button"
                                            onClick={() => openChart(stock.symbol, 'NSE', timeframe)}
                                            className="text-base font-bold text-gray-900 hover:text-indigo-600 tracking-tight truncate uppercase flex items-center gap-1 transition-colors"
                                            title="Open Interactive Chart"
                                        >
                                            {stock.symbol}
                                            <LineChart className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                                        </button>
                                        <span className={`mt-1 text-[10px] font-semibold px-2 py-0.5 rounded border inline-block ${stock.type === 'SMM_BULL_HAT' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                                            {stock.type === 'SMM_BULL_HAT' ? 'Bull Rotation' : 'Bear Rotation'}
                                        </span>
                                    </div>
                                    <div className="text-right tabular-nums shrink-0">
                                        <p className="text-base font-bold text-gray-900">₹{stock.price}</p>
                                        <p className="text-[10px] font-semibold text-indigo-600">Score: {stock.score}/13</p>
                                    </div>
                                </div>

                                <div className="bg-gray-50 p-2.5 rounded-lg border border-gray-100 flex-1">
                                    <p className="text-[10px] font-semibold text-gray-400 uppercase mb-2 pb-1 border-b border-gray-200/70">
                                        Decision Matrix
                                    </p>
                                    <div className="space-y-1.5">
                                        {stock.checklist?.map((item, i) => (
                                            <div key={i} className="flex items-center justify-between gap-2">
                                                <span className={`text-[11px] font-medium truncate ${item.status ? 'text-gray-900' : 'text-gray-400'}`}>{item.label}</span>
                                                {item.status ? (
                                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                                ) : (
                                                    <div className="w-3 h-3 rounded-full border border-gray-300 shrink-0"></div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-2 tabular-nums">
                                    <div className="bg-rose-50/70 px-2.5 py-1.5 rounded-md border border-rose-100 flex justify-between items-center">
                                        <span className="text-[10px] font-medium text-rose-600 uppercase">SL</span>
                                        <span className="text-xs font-bold text-rose-800">₹{parseFloat(stock.stop_loss).toFixed(1)}</span>
                                    </div>
                                    <div className="bg-emerald-50/70 px-2.5 py-1.5 rounded-md border border-emerald-100 flex justify-between items-center">
                                        <span className="text-[10px] font-medium text-emerald-600 uppercase">Target</span>
                                        <span className="text-xs font-bold text-emerald-800">₹{parseFloat(stock.target).toFixed(1)}</span>
                                    </div>
                                </div>

                                <div className="flex justify-between items-center text-[11px] font-medium text-gray-500 pt-2 border-t border-gray-100 tabular-nums">
                                    <span className="flex items-center gap-1">
                                        <BarChart2 className="w-3.5 h-3.5 text-indigo-500" />
                                        Vol: <strong className="text-gray-800">{(stock.volume / stock.avg_volume).toFixed(1)}x</strong>
                                    </span>
                                    <span className="text-indigo-600 font-semibold text-[10px] uppercase">SMM Verified</span>
                                </div>
                            </div>
                        ))
                    ) : (
                        <div className="col-span-full bg-white py-16 rounded-xl border border-dashed border-gray-300 text-center flex flex-col items-center">
                            <Shield className="w-8 h-8 text-gray-300 mb-2" />
                            <h3 className="text-sm font-bold text-gray-900">No Active Tides</h3>
                            <p className="text-xs text-gray-500 mt-0.5">No 13-point SMM setups found on {timeframe.toUpperCase()}.</p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
