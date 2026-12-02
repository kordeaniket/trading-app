import React, { useState, useEffect } from 'react';
import { TrendingUp, Activity, Filter, RefreshCw, LineChart } from 'lucide-react';
import { useChartPreview } from '../context/ChartPreviewContext';

const CupHandleScanner = () => {
    const { openChart } = useChartPreview();
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [timeframe, setTimeframe] = useState('1d');

    const fetchCupHandles = async (selectedTF) => {
        setLoading(true);
        try {
            const response = await fetch(`http://localhost:8000/api/scan-cup-handle?timeframe=${selectedTF}`);
            if (response.ok) {
                const result = await response.json();
                setData(result.data || []);
            } else {
                setData([]);
            }
        } catch (error) {
            console.error('Failed to fetch cup & handle data', error);
            setData([]);
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchCupHandles(timeframe);
    }, [timeframe]);

    return (
        <div className="p-3 md:p-4 max-w-[1440px] mx-auto font-sans text-gray-900">
            <header className="terminal-header">
                <div className="flex items-center gap-3">
                    <div className="bg-fuchsia-600 p-2 rounded-lg shrink-0">
                        <Activity className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-base md:text-lg font-bold text-gray-900 tracking-tight">Cup & Handle Breakout</h1>
                            <span className="bg-fuchsia-50 text-fuchsia-700 text-[10px] font-semibold px-2 py-0.5 rounded border border-fuchsia-200 tabular-nums">
                                {data.length} Setups
                            </span>
                        </div>
                        <p className="text-gray-500 text-[11px]">Accumulation bases & high-probability breakouts</p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex bg-gray-100 p-0.5 rounded-lg border border-gray-200">
                        {[
                            { id: '1d', label: '1D Swing' },
                            { id: '1wk', label: '1W Positional' },
                            { id: '1mo', label: '1M Long' }
                        ].map((tf) => (
                            <button
                                key={tf.id}
                                onClick={() => setTimeframe(tf.id)}
                                className={`px-2.5 py-1 rounded-md font-semibold text-[11px] transition-colors whitespace-nowrap ${timeframe === tf.id
                                    ? 'bg-white text-fuchsia-700 shadow-sm'
                                    : 'text-gray-500 hover:text-gray-900'
                                }`}
                            >
                                {tf.label}
                            </button>
                        ))}
                    </div>
                    <button
                        onClick={() => fetchCupHandles(timeframe)}
                        disabled={loading}
                        className="flex items-center gap-1.5 bg-gray-900 hover:bg-black text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                        {loading ? 'Scanning...' : 'Scan'}
                    </button>
                </div>
            </header>

            {loading ? (
                <div className="flex flex-col justify-center items-center py-16 bg-white rounded-xl border border-gray-200/80">
                    <Activity className="w-7 h-7 text-fuchsia-600 animate-spin mb-2" />
                    <span className="text-sm font-bold text-gray-900">Scanning {timeframe.toUpperCase()}...</span>
                    <p className="text-xs text-gray-500 mt-0.5">Checking historical accumulation bases</p>
                </div>
            ) : data.length === 0 ? (
                <div className="flex flex-col justify-center items-center py-16 bg-white rounded-xl border border-dashed border-gray-300">
                    <Filter className="w-7 h-7 text-gray-300 mb-2" />
                    <span className="text-sm font-bold text-gray-900">No Breakouts Detected</span>
                    <p className="text-xs text-gray-500 mt-0.5">No valid Cup & Handle setups found on {timeframe.toUpperCase()}.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                    {data.map((stock, idx) => (
                        <div key={idx} className="terminal-card p-3.5 flex flex-col gap-3">
                            <div className="flex justify-between items-start">
                                <div>
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => openChart(stock.symbol, 'NSE', timeframe)}
                                            className="text-base font-bold text-gray-900 hover:text-indigo-600 tracking-tight flex items-center gap-1 transition-colors"
                                            title="Open Interactive Chart"
                                        >
                                            {stock.symbol}
                                            <LineChart className="w-3.5 h-3.5 text-indigo-500" />
                                        </button>
                                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                            Active
                                        </span>
                                    </div>
                                    <p className="text-[10px] font-medium text-gray-400">{stock.date}</p>
                                </div>
                                <div className="text-right tabular-nums">
                                    <p className="text-base font-bold text-gray-900">₹{stock.price}</p>
                                    <p className="text-[10px] font-semibold text-emerald-600 flex items-center justify-end gap-0.5">
                                        <TrendingUp className="w-3 h-3" /> Breakout
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2 tabular-nums">
                                <div className="bg-gray-50 p-2 rounded-lg border border-gray-100">
                                    <p className="text-[10px] font-medium text-gray-400 uppercase">Resistance</p>
                                    <p className="text-xs font-bold text-gray-900">₹{stock.resistance}</p>
                                </div>
                                <div className="bg-fuchsia-50 p-2 rounded-lg border border-fuchsia-100">
                                    <p className="text-[10px] font-medium text-fuchsia-600 uppercase">Vol Spike</p>
                                    <p className="text-xs font-bold text-fuchsia-700">{stock.volumeMultiplier}x</p>
                                </div>
                            </div>

                            <div className="space-y-1 pt-2 border-t border-gray-100 text-xs tabular-nums">
                                <div className="flex justify-between items-center">
                                    <span className="text-gray-500">Cup Depth</span>
                                    <span className="font-semibold text-gray-900">{stock.cupDepthPct}%</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-gray-500">Handle Pullback</span>
                                    <span className="font-semibold text-gray-900">{stock.handleRetracement}%</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-gray-500">Breakout RSI</span>
                                    <span className="font-semibold text-gray-900">{stock.rsi}</span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default CupHandleScanner;
