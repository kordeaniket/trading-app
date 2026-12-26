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
    const [scannerMode, setScannerMode] = useState('DBDT_V4'); // 'DBDT_V4' | 'PAPA'
    const [toleranceMode, setToleranceMode] = useState('COMBINED');
    const [dbdtDirection, setDbdtDirection] = useState('ALL');
    const [dbdtSignals, setDbdtSignals] = useState([]);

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
            if (scannerMode === 'DBDT_V4') {
                const response = await axios.get(`${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/api/scan-dbdt-v4`, {
                    params: { toleranceMode, direction: dbdtDirection, limit: 40 }
                });
                if (response.data.status === 'success') {
                    setDbdtSignals(response.data.data || []);
                }
            } else {
                const response = await axios.get(`${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/api/scan?timeframe=${timeframe}&category=${category}`);
                if (response.data.status === 'success') {
                    setBreakouts(response.data.data);
                }
            }
        } catch (err) {
            console.error(err);
            setError('Failed to fetch PAPA / DB-DT V4 patterns. Ensure backend is running.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchBreakouts();
    }, [timeframe, category, scannerMode, toleranceMode, dbdtDirection]);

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
                    <div className="flex bg-gray-100 p-0.5 rounded-lg border border-gray-200 text-xs">
                        <button
                            type="button"
                            onClick={() => setScannerMode('DBDT_V4')}
                            className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${scannerMode === 'DBDT_V4' ? 'bg-indigo-600 text-white shadow-sm' : 'text-gray-600 hover:text-gray-900'
                                }`}
                        >
                            DB / DT V4 Early
                        </button>
                        <button
                            type="button"
                            onClick={() => setScannerMode('PAPA')}
                            className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${scannerMode === 'PAPA' ? 'bg-indigo-600 text-white shadow-sm' : 'text-gray-600 hover:text-gray-900'
                                }`}
                        >
                            All PAPA (15)
                        </button>
                    </div>

                    {scannerMode === 'DBDT_V4' ? (
                        <>
                            <select
                                value={dbdtDirection}
                                onChange={(e) => setDbdtDirection(e.target.value)}
                                className="bg-gray-100 px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-800 outline-none cursor-pointer"
                            >
                                <option value="ALL">DB + DT (All)</option>
                                <option value="BULLISH">Double Bottom (DB)</option>
                                <option value="BEARISH">Double Top (DT)</option>
                            </select>
                            <select
                                value={toleranceMode}
                                onChange={(e) => setToleranceMode(e.target.value)}
                                className="bg-gray-100 px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-800 outline-none cursor-pointer"
                            >
                                <option value="COMBINED">Tol: Combined (Fixed+ATR)</option>
                                <option value="FIXED">Tol: Fixed 1.5%</option>
                                <option value="ATR">Tol: ATR Adaptive</option>
                            </select>
                        </>
                    ) : (
                        <>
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
                        </>
                    )}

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
            ) : scannerMode === 'DBDT_V4' ? (
                <div className="terminal-card overflow-hidden">
                    {dbdtSignals.length === 0 ? (
                        <div className="py-14 text-center text-xs text-gray-500">
                            No Double Bottom / Double Top V4 setups matched on Daily + MTF.
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="bg-gray-50 border-b border-gray-200 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">
                                        <th className="py-2 px-2.5">Symbol</th>
                                        <th className="py-2 px-2.5">Pattern / Signal</th>
                                        <th className="py-2 px-2.5 text-right">Score</th>
                                        <th className="py-2 px-2.5 text-right">Price</th>
                                        <th className="py-2 px-2.5 text-right">P1 / P2 / Neckline</th>
                                        <th className="py-2 px-2.5">RSI Div / Sweep</th>
                                        <th className="py-2 px-2.5">Vol / 1H / 15M</th>
                                        <th className="py-2 px-2.5 text-right">SL / Target</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 tabular-nums">
                                    {dbdtSignals.map((s, idx) => (
                                        <tr key={`${s.symbol}:${s.pattern}:${idx}`} className="hover:bg-gray-50/80">
                                            <td className="py-2 px-2.5">
                                                <button
                                                    type="button"
                                                    onClick={() => openChart(s.rawSymbol || s.symbol, s.market || 'NSE', '1d')}
                                                    className="font-bold text-gray-900 hover:text-indigo-600 flex items-center gap-1"
                                                >
                                                    {s.symbol}
                                                    <LineChart className="w-3.5 h-3.5 text-indigo-500" />
                                                </button>
                                                <p className="text-[10px] text-gray-400">{s.date}</p>
                                            </td>
                                            <td className="py-2 px-2.5">
                                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${s.direction === 'BULLISH'
                                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                        : 'bg-rose-50 text-rose-700 border-rose-200'
                                                    }`}>
                                                    {s.primaryTag}
                                                </span>
                                                <div className="flex flex-wrap gap-1 mt-1">
                                                    {s.signalTags?.slice(0, 4).map((t) => (
                                                        <span key={t} className="text-[9px] px-1 rounded bg-gray-100 text-gray-600">{t}</span>
                                                    ))}
                                                </div>
                                            </td>
                                            <td className="py-2 px-2.5 text-right">
                                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${s.score >= 75 ? 'bg-emerald-600 text-white' :
                                                        s.score >= 60 ? 'bg-indigo-600 text-white' :
                                                            'bg-amber-500 text-white'
                                                    }`}>
                                                    {s.score}/100
                                                </span>
                                                <div className="text-[9px] text-gray-500 mt-0.5">{s.category}</div>
                                            </td>
                                            <td className="py-2 px-2.5 text-right font-bold">₹{s.price}</td>
                                            <td className="py-2 px-2.5 text-right text-[10px]">
                                                <div>P1: {s.firstPivot} · P2: {s.secondPivot}</div>
                                                <div className="text-indigo-600 font-semibold">Neck: {s.neckline} ({s.priceDiffPct}%)</div>
                                            </td>
                                            <td className="py-2 px-2.5 text-[10px]">
                                                <div className="font-semibold">{s.rsiDivergence}</div>
                                                <div className={s.liquiditySweep ? 'text-amber-600 font-bold' : 'text-gray-400'}>
                                                    {s.liquiditySweep ? 'Liquidity Sweep' : 'No Sweep'}
                                                </div>
                                            </td>
                                            <td className="py-2 px-2.5 text-[10px]">
                                                <div>RVOL {s.rvol}x {s.volDryUp ? '(Dry)' : s.volExpansion ? '(Exp)' : ''}</div>
                                                <div className="text-gray-500">
                                                    1H: {s.h1Confirmed ? '✓' : '·'} · 15M: {s.m15Confirmed ? '✓' : '·'}
                                                </div>
                                            </td>
                                            <td className="py-2 px-2.5 text-right text-[10px]">
                                                <div className="text-rose-600 font-semibold">SL: ₹{s.stopLoss}</div>
                                                <div className="text-emerald-600 font-semibold">Tgt: ₹{s.target}</div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            ) : (
                <div className="terminal-card overflow-hidden">
                    {breakouts.length === 0 ? (
                        <div className="py-14 text-center flex flex-col items-center">
                            <Filter className="w-7 h-7 text-gray-300 mb-2" />
                            <h3 className="text-sm font-bold text-gray-900">No Active {category === 'ALL' ? 'Patterns' : getTypeName(category)}</h3>
                            <p className="text-xs text-gray-500 mt-0.5">No geometric patterns found on {timeframe.toUpperCase()} timeframe.</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="bg-gray-50 border-b border-gray-200 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">
                                        <th className="py-2 px-2.5">Symbol</th>
                                        <th className="py-2 px-2.5">Pattern</th>
                                        <th className="py-2 px-2.5 text-right">Price</th>
                                        <th className="py-2 px-2.5 text-right">Vol</th>
                                        <th className="py-2 px-2.5 text-right">Res</th>
                                        <th className="py-2 px-2.5 text-right">SL</th>
                                        <th className="py-2 px-2.5 text-right">Target</th>
                                        <th className="py-2 px-2.5">AI Insight</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 tabular-nums">
                                    {breakouts.map((stock, idx) => (
                                        <tr key={`${stock.symbol}:${stock.type}:${idx}`} className="hover:bg-gray-50/80 transition-colors">
                                            <td className="py-2 px-2.5">
                                                <button
                                                    type="button"
                                                    onClick={() => openChart(stock.symbol, 'NSE', timeframe)}
                                                    className="font-bold text-gray-900 hover:text-indigo-600 uppercase flex items-center gap-1"
                                                    title="Open Interactive Chart"
                                                >
                                                    {stock.symbol}
                                                    <LineChart className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                                                </button>
                                                <p className="text-[10px] text-gray-400">{stock.date}</p>
                                            </td>
                                            <td className="py-2 px-2.5">
                                                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border inline-block ${getBadgeColor(stock.type)}`}>
                                                    {getTypeName(stock.type)}
                                                </span>
                                            </td>
                                            <td className="py-2 px-2.5 text-right font-bold text-gray-900">₹{stock.close}</td>
                                            <td className="py-2 px-2.5 text-right font-semibold text-gray-800">
                                                {stock.avg_volume ? `${(stock.volume / stock.avg_volume).toFixed(1)}x` : '--'}
                                            </td>
                                            <td className="py-2 px-2.5 text-right text-indigo-700 font-semibold">₹{stock.resistance}</td>
                                            <td className="py-2 px-2.5 text-right text-rose-600 font-semibold">₹{parseFloat(stock.stop_loss).toFixed(1)}</td>
                                            <td className="py-2 px-2.5 text-right text-emerald-600 font-semibold">₹{parseFloat(stock.target).toFixed(1)}</td>
                                            <td className="py-2 px-2.5 text-[11px] text-gray-600 max-w-[320px] truncate" title={stock.message}>
                                                {stock.message}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
