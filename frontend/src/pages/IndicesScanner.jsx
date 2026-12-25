import React, { useState, useEffect } from 'react';
import {
    Target, TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight,
    Activity, ChevronDown, ChevronUp, AlertCircle, CheckCircle2, LineChart, RefreshCw, Search
} from 'lucide-react';
import { useChartPreview } from '../context/ChartPreviewContext';

const StatCard = ({ title, value, subtext, icon: Icon, trend }) => (
    <div className="terminal-card p-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
            <div className={`p-2 rounded-lg shrink-0 ${trend === 'up' ? 'bg-emerald-50 text-emerald-600' :
                trend === 'down' ? 'bg-rose-50 text-rose-600' : 'bg-indigo-50 text-indigo-600'
                }`}>
                <Icon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
                <p className="text-gray-400 text-[10px] font-semibold uppercase tracking-wider truncate">{title}</p>
                <p className="text-base font-bold text-gray-900 tabular-nums truncate">{value}</p>
                {subtext && <p className="text-gray-400 text-[10px] truncate">{subtext}</p>}
            </div>
        </div>
        {trend && (
            <span className={`shrink-0 ${trend === 'up' ? 'text-emerald-500' : 'text-rose-500'}`}>
                {trend === 'up' ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
            </span>
        )}
    </div>
);

const SectorStockDetails = ({ sector, timeframe }) => {
    const { openChart } = useChartPreview();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchStocks = async () => {
            setLoading(true);
            try {
                const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/api/scan-sector-stocks?sector=${encodeURIComponent(sector)}&timeframe=${timeframe}`);
                if (response.ok) {
                    const result = await response.json();
                    setData(result);
                }
            } catch (error) {
                console.error("Failed to fetch sector stocks", error);
            }
            setLoading(false);
        };
        fetchStocks();
    }, [sector, timeframe]);

    if (loading) {
        return (
            <div className="flex justify-center items-center py-4">
                <Activity className="w-4 h-4 text-indigo-500 animate-spin" />
                <span className="ml-2 text-xs font-medium text-gray-500">Scanning Constituents ({timeframe.toUpperCase()})...</span>
            </div>
        );
    }

    if (!data) return null;

    const StockList = ({ title, stocks, type }) => (
        <div className="flex-1">
            <h4 className={`text-[11px] font-bold uppercase tracking-wider mb-2 flex items-center gap-1.5 ${type === 'out' ? 'text-emerald-700' : 'text-rose-700'}`}>
                {type === 'out' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                {title}
            </h4>
            <div className="space-y-1.5">
                {stocks.map(stock => {
                    const alpha = stock.activeAlpha ?? stock.alpha_1m ?? 0;
                    return (
                        <div
                            key={stock.symbol}
                            onClick={() => openChart(stock.symbol, 'NSE', timeframe)}
                            className="flex justify-between items-center bg-white px-3 py-2 rounded-lg border border-gray-200/70 hover:border-indigo-300 cursor-pointer transition-colors"
                            title="Open Interactive Chart"
                        >
                            <div>
                                <p className="font-semibold text-gray-900 text-xs flex items-center gap-1">
                                    {stock.symbol}
                                    <LineChart className="w-3 h-3 text-indigo-500" />
                                </p>
                                <p className="text-[10px] text-gray-400 tabular-nums">
                                    ₹{stock.price} · EMA20: {stock.ema20 ?? '--'} · EMA50: {stock.ema50 ?? '--'}
                                </p>
                            </div>
                            <div className="text-right tabular-nums">
                                <p className={`text-xs font-bold ${alpha >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                    {alpha >= 0 ? '+' : ''}{alpha}% Alpha
                                </p>
                                <p className="text-[10px] text-gray-400 uppercase">{stock.trend}</p>
                            </div>
                        </div>
                    );
                })}
                {stocks.length === 0 && <p className="text-xs text-gray-400">No stocks found.</p>}
            </div>
        </div>
    );

    return (
        <div className="flex flex-col md:flex-row gap-4 p-3.5 bg-gray-50 rounded-lg border border-gray-200/70 mt-1 mb-2">
            <StockList title="Top 5 Outperforming" stocks={data.top_outperforming} type="out" />
            <StockList title="Top 5 Underperforming" stocks={data.top_underperforming} type="in" />
        </div>
    );
};

const IndicesScanner = () => {
    const [data, setData] = useState([]);
    const [benchmark, setBenchmark] = useState(null);
    const [loading, setLoading] = useState(true);
    const [timeframe, setTimeframe] = useState('1d'); // '1d' | '1wk' | '1mo'
    const [filter, setFilter] = useState('ALL');
    const [trendFilter, setTrendFilter] = useState('ALL');
    const [searchQuery, setSearchQuery] = useState('');
    const [expandedSector, setExpandedSector] = useState(null);

    const fetchIndices = async (tf = timeframe) => {
        setLoading(true);
        try {
            const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/api/scan-indices?timeframe=${tf}`);
            if (response.ok) {
                const result = await response.json();
                setData(result.data || []);
                setBenchmark(result.benchmark || null);
            }
        } catch (error) {
            console.error('Failed to fetch indices data', error);
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchIndices(timeframe);
        const interval = setInterval(() => fetchIndices(timeframe), 60000 * 5);
        return () => clearInterval(interval);
    }, [timeframe]);

    const filteredData = data.filter(item => {
        if (filter !== 'ALL' && item.status !== filter) return false;
        if (trendFilter !== 'ALL' && item.trend !== trendFilter) return false;
        if (searchQuery.trim()) {
            const q = searchQuery.trim().toLowerCase();
            if (!item.name.toLowerCase().includes(q) && !item.symbol.toLowerCase().includes(q)) {
                return false;
            }
        }
        return true;
    });

    const getStatusStyle = (status) => {
        if (status === 'OUTPERFORMING') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
        return 'bg-rose-50 text-rose-700 border-rose-200';
    };

    const getTrendStyle = (trend) => {
        if (trend === 'BULLISH') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
        if (trend === 'BEARISH') return 'bg-rose-50 text-rose-700 border-rose-200';
        return 'bg-gray-100 text-gray-600 border-gray-200';
    };

    const tfLabel = timeframe === '1d' ? '1D' : timeframe === '1wk' ? '1W' : '1M';

    return (
        <div className="p-3 md:p-4 max-w-[1440px] mx-auto font-sans text-gray-900">
            <header className="terminal-header">
                <div className="flex items-center gap-3">
                    <div className="bg-indigo-600 p-2 rounded-lg shrink-0">
                        <Activity className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <h1 className="text-base md:text-lg font-bold text-gray-900 tracking-tight">Sectoral Indices</h1>
                        <p className="text-gray-500 text-[11px]">
                            {tfLabel} EMA (9 / 20 / 50 / 200) &amp; Alpha vs NIFTY 50
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {/* Search Sectors */}
                    <div className="relative flex items-center">
                        <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 pointer-events-none" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search sector..."
                            className="w-40 pl-8 pr-2.5 py-1 bg-gray-100 border border-gray-200 rounded-lg text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:border-indigo-500"
                        />
                    </div>

                    {/* 1D / 1W / 1M Timeframe Filter */}
                    <div className="flex bg-gray-100 p-0.5 rounded-lg border border-gray-200">
                        {[
                            { id: '1d', label: '1D' },
                            { id: '1wk', label: '1W' },
                            { id: '1mo', label: '1M' }
                        ].map((tf) => (
                            <button
                                key={tf.id}
                                onClick={() => setTimeframe(tf.id)}
                                className={`px-3 py-1 rounded-md font-semibold text-[11px] transition-colors ${timeframe === tf.id
                                    ? 'bg-indigo-600 text-white shadow-sm'
                                    : 'text-gray-600 hover:text-gray-900'
                                    }`}
                            >
                                {tf.label}
                            </button>
                        ))}
                    </div>

                    <div className="flex bg-gray-100 p-0.5 rounded-lg border border-gray-200 overflow-x-auto">
                        {['ALL', 'OUTPERFORMING', 'UNDERPERFORMING'].map((f) => (
                            <button
                                key={f}
                                onClick={() => setFilter(f)}
                                className={`px-2.5 py-1 rounded-md font-semibold text-[11px] transition-colors whitespace-nowrap ${filter === f
                                    ? 'bg-white text-indigo-700 shadow-sm'
                                    : 'text-gray-500 hover:text-gray-900'
                                    }`}
                            >
                                {f}
                            </button>
                        ))}
                    </div>

                    <select
                        value={trendFilter}
                        onChange={(e) => setTrendFilter(e.target.value)}
                        className="bg-gray-100 border border-gray-200 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-gray-700 outline-none cursor-pointer"
                    >
                        <option value="ALL">All EMA Trends</option>
                        <option value="BULLISH">Bullish EMA</option>
                        <option value="BEARISH">Bearish EMA</option>
                        <option value="SIDEWAYS">Sideways</option>
                    </select>

                    <button
                        onClick={() => fetchIndices(timeframe)}
                        disabled={loading}
                        className="flex items-center gap-1.5 bg-gray-900 hover:bg-black text-white px-3 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-50"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                        Refresh
                    </button>
                </div>
            </header>
            <div className="terminal-card overflow-hidden">
                {loading ? (
                    <div className="flex justify-center items-center py-14 text-gray-500">
                        <Activity className="w-5 h-5 animate-spin text-indigo-600" />
                        <span className="ml-2 text-xs font-semibold">Calculating {tfLabel} EMAs &amp; Sector Alpha...</span>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-gray-200 bg-gray-50/70 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">
                                    <th className="py-2.5 px-3.5">Index</th>
                                    <th className="py-2.5 px-3.5">Status / {tfLabel} Alpha</th>
                                    <th className="py-2.5 px-3.5">EMA Trend</th>
                                    {/* <th className="py-2.5 px-3.5 text-right">EMA 20 / 50 / 200</th> */}
                                    <th className="py-2.5 px-3.5 text-right">1D / 1W / 1M</th>
                                    <th className="py-2.5 px-3.5 text-right">Price</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 tabular-nums">
                                {filteredData.map((idx) => {
                                    const activeAlpha = idx.activeAlpha ?? idx.alpha_1m ?? 0;
                                    return (
                                        <React.Fragment key={idx.symbol}>
                                            <tr
                                                onClick={() => setExpandedSector(expandedSector === idx.symbol ? null : idx.symbol)}
                                                className={`hover:bg-gray-50 transition-colors cursor-pointer ${expandedSector === idx.symbol ? 'bg-indigo-50/40' : ''}`}
                                            >
                                                <td className="py-2.5 px-3.5">
                                                    <div className="flex items-center gap-2.5">
                                                        <div className={`w-7 h-7 rounded-md flex items-center justify-center border ${expandedSector === idx.symbol ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-gray-50 text-gray-400 border-gray-200'}`}>
                                                            {expandedSector === idx.symbol ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                                        </div>
                                                        <div>
                                                            <h3 className="font-semibold text-xs text-gray-900 flex items-center gap-1.5">
                                                                {idx.name}
                                                                {idx.isBasket && (
                                                                    <span className="px-1.5 py-0.2 bg-indigo-50 text-indigo-600 border border-indigo-200 rounded text-[9px] font-semibold">
                                                                        Basket
                                                                    </span>
                                                                )}
                                                            </h3>
                                                            <p className="text-[10px] text-gray-400">{idx.symbol}</p>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td className="py-2.5 px-3.5">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${getStatusStyle(idx.status)}`}>
                                                            {idx.status}
                                                        </span>
                                                        <span className={`text-xs font-semibold ${activeAlpha >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                            {activeAlpha >= 0 ? '+' : ''}{activeAlpha}%
                                                        </span>
                                                    </div>
                                                </td>

                                                <td className="py-2.5 px-3.5">
                                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-semibold uppercase ${getTrendStyle(idx.trend)}`}>
                                                        {idx.trend === 'BULLISH' ? <TrendingUp className="w-3 h-3" /> : idx.trend === 'BEARISH' ? <TrendingDown className="w-3 h-3" /> : <Activity className="w-3 h-3" />}
                                                        {idx.trend}
                                                    </span>
                                                    <p className="text-[10px] text-gray-400 mt-0.5">{idx.emaAlignment}</p>
                                                </td>

                                                {/* <td className="py-2.5 px-3.5 text-right text-[11px] text-gray-600">
                                                    <div>20: <strong className="text-gray-900">{idx.ema20 ?? '--'}</strong> · 50: <strong className="text-gray-900">{idx.ema50 ?? '--'}</strong></div>
                                                    <div className="text-[10px] text-gray-400">200: {idx.ema200 ?? '--'}</div>
                                                </td> */}

                                                <td className="py-2.5 px-3.5 text-right text-[11px] whitespace-nowrap">
                                                    <span className={`inline-block px-1.5 py-0.5 rounded ${timeframe === '1d' ? 'bg-gray-100 ring-1 ring-gray-300 font-bold' : 'font-semibold'} ${idx.perf_1d >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                        1D: {idx.perf_1d >= 0 ? '+' : ''}{idx.perf_1d}%
                                                    </span>
                                                    <span className="text-gray-300 mx-1">·</span>
                                                    <span className={`inline-block px-1.5 py-0.5 rounded ${timeframe === '1wk' ? 'bg-gray-100 ring-1 ring-gray-300 font-bold' : 'font-semibold'} ${idx.perf_1w >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                        1W: {idx.perf_1w >= 0 ? '+' : ''}{idx.perf_1w}%
                                                    </span>
                                                    <span className="text-gray-300 mx-1">·</span>
                                                    <span className={`inline-block px-1.5 py-0.5 rounded ${timeframe === '1mo' ? 'bg-gray-100 ring-1 ring-gray-300 font-bold' : 'font-semibold'} ${idx.perf_1m >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                        1M: {idx.perf_1m >= 0 ? '+' : ''}{idx.perf_1m}%
                                                    </span>
                                                </td>

                                                <td className="py-2.5 px-3.5 text-right">
                                                    <div className="font-bold text-xs text-gray-900">
                                                        {idx.currency === 'USD' ? '$' : '₹'}{idx.price}
                                                    </div>
                                                </td>
                                            </tr>
                                            {expandedSector === idx.symbol && (
                                                <tr>
                                                    <td colSpan={6} className="px-3.5 pb-2">
                                                        <SectorStockDetails sector={idx.symbol} timeframe={timeframe} />
                                                    </td>
                                                </tr>
                                            )}
                                        </React.Fragment>
                                    );
                                })}

                                {filteredData.length === 0 && (
                                    <tr>
                                        <td colSpan={6} className="py-10 text-center text-xs text-gray-400 font-medium">
                                            No indices found for the selected filter.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};

export default IndicesScanner;
