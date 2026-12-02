import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { RefreshCw, Activity, BarChart2, Filter, Clock, Shield, AlertCircle, LineChart } from 'lucide-react';
import { useChartPreview } from '../context/ChartPreviewContext';

export default function Scanner() {
    const { openChart } = useChartPreview();
    const [breakouts, setBreakouts] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [timeframe, setTimeframe] = useState('1d');
    const [category, setCategory] = useState('ALL');

    const PAPA_CATEGORIES = [
        { id: 'ALL', name: 'All PAPA Patterns' },
        { id: 'DOUBLE_TOP', name: '1. Double Top' },
        { id: 'DOUBLE_BOTTOM', name: '2. Double Bottom' },
        { id: 'THREE_WHITE_SOLDIERS', name: '3. Three White Soldiers' },
        { id: 'THREE_BLACK_CROWS', name: '4. Three Black Crows' },
        { id: 'BULLS_COUNTER_ATTACK', name: '5. Bulls Counter Attack' },
        { id: 'BEARS_COUNTER_ATTACK', name: '6. Bears Counter Attack' },
        { id: 'SANDWICH_PATTERN', name: '7. Sandwich Pattern' },
        { id: 'ROUNDING_BOTTOM', name: '8. Rounding Bottom' },
        { id: 'ROUNDING_TOP', name: '9. Rounding Top' },
        { id: 'GENUINE_BO', name: '10. Genuine BO' },
        { id: 'GENUINE_BD', name: '11. Genuine BD' },
        { id: 'FAKE_BO', name: '12. Fake BO' },
        { id: 'FAKE_BD', name: '13. Fake BD' },
        { id: 'GAP_UP', name: '14. Gap Up' },
        { id: 'GAP_DOWN', name: '15. Gap Down' }
    ];

    const fetchBreakouts = async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await axios.get(`${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/api/scan?timeframe=${timeframe}&category=${category}`);
            if (response.data.status === 'success') {
                setBreakouts(response.data.data);
            }
        } catch (err) {
            console.error(err);
            setError('Failed to fetch PAPA patterns. Ensure backend is running.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchBreakouts();
    }, [timeframe, category]);

    const getBadgeColor = (type) => {
        if (type.includes('BULL') || type.includes('BOTTOM') || type.includes('WHITE') || type.includes('BO') || type.includes('GAP_UP')) {
            return 'bg-emerald-50 text-emerald-700 border-emerald-200';
        }
        return 'bg-rose-50 text-rose-700 border-rose-200';
    };

    const getTypeName = (type) => {
        const cat = PAPA_CATEGORIES.find(c => c.id === type);
        return cat ? cat.name : type.replace(/_/g, ' ');
    };

    return (
        <div className="p-3 md:p-4 max-w-[1440px] mx-auto text-gray-900 font-sans">
            <header className="terminal-header">
                <div className="flex items-center gap-3">
                    <div className="bg-indigo-600 p-2 rounded-lg shrink-0">
                        <Shield className="text-white w-5 h-5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-base md:text-lg font-bold text-gray-900 tracking-tight">PAPA Scanner</h1>
                            <span className="bg-amber-50 text-amber-700 text-[10px] font-semibold px-2 py-0.5 rounded border border-amber-200">AI Engine</span>
                        </div>
                        <p className="text-gray-500 text-[11px]">Geometric price action pattern recognition</p>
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
                            <option value="1h">1H</option>
                            <option value="1d">1D</option>
                            <option value="1wk">1W</option>
                            <option value="1mo">1M</option>
                        </select>
                    </div>

                    <div className="flex items-center bg-gray-100 px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs">
                        <Filter className="w-3.5 h-3.5 text-gray-500 mr-1.5" />
                        <select
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            className="bg-transparent font-semibold text-gray-800 outline-none cursor-pointer"
                        >
                            {PAPA_CATEGORIES.map(cat => (
                                <option key={cat.id} value={cat.id}>{cat.name}</option>
                            ))}
                        </select>
                    </div>

                    <button
                        onClick={fetchBreakouts}
                        disabled={loading}
                        className="flex items-center gap-1.5 bg-gray-900 hover:bg-black text-white px-3.5 py-1.5 rounded-lg transition-colors disabled:opacity-50 font-semibold text-xs"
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

            {loading ? (
                <div className="flex flex-col items-center justify-center py-16 bg-white rounded-xl border border-gray-200/80 text-center">
                    <Activity className="w-8 h-8 mb-2 animate-spin text-indigo-600" />
                    <p className="text-sm font-bold text-gray-900">Detecting Geometry...</p>
                    <p className="text-xs text-gray-500 mt-0.5">Analyzing {timeframe.toUpperCase()} trends across NIFTY50</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {breakouts.length > 0 ? (
                        breakouts.map((stock, idx) => (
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
                                        <span className={`mt-1 text-[10px] font-semibold px-2 py-0.5 rounded border inline-block ${getBadgeColor(stock.type)}`}>
                                            {getTypeName(stock.type)}
                                        </span>
                                    </div>
                                    <div className="text-right shrink-0 tabular-nums">
                                        <p className="text-base font-bold text-gray-900">₹{stock.close}</p>
                                        <p className="text-[10px] font-medium text-indigo-600">{stock.date}</p>
                                    </div>
                                </div>

                                <div className="bg-gray-50 p-2.5 rounded-lg border border-gray-100">
                                    <p className="text-[10px] font-semibold text-gray-400 uppercase mb-1 flex items-center gap-1">
                                        <Shield className="w-3 h-3 text-indigo-500" /> AI Insight
                                    </p>
                                    <p className="text-xs text-gray-700 leading-snug">"{stock.message}"</p>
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

                                <div className="flex justify-between items-center text-[11px] font-medium text-gray-500 pt-2 border-t border-gray-100 tabular-nums mt-auto">
                                    <span className="flex items-center gap-1">
                                        <BarChart2 className="w-3.5 h-3.5 text-indigo-500" />
                                        Vol: <strong className="text-gray-800">{(stock.volume / stock.avg_volume).toFixed(1)}x</strong>
                                    </span>
                                    <span className="bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded border border-indigo-100 font-semibold">
                                        Res: ₹{stock.resistance}
                                    </span>
                                </div>
                            </div>
                        ))
                    ) : (
                        <div className="col-span-full bg-white py-16 rounded-xl border border-dashed border-gray-300 text-center flex flex-col items-center">
                            <Filter className="w-8 h-8 text-gray-300 mb-2" />
                            <h3 className="text-sm font-bold text-gray-900">No Active {category === 'ALL' ? 'Patterns' : getTypeName(category)}</h3>
                            <p className="text-xs text-gray-500 mt-0.5">No geometric patterns found on {timeframe.toUpperCase()} timeframe.</p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
