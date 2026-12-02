import React, { useState, useEffect } from 'react';
import { Target, TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight, Activity, ChevronDown, ChevronUp, AlertCircle, CheckCircle2, LineChart } from 'lucide-react';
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

const SectorStockDetails = ({ sector }) => {
    const { openChart } = useChartPreview();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchStocks = async () => {
            setLoading(true);
            try {
                const response = await fetch(`http://localhost:8000/api/scan-sector-stocks?sector=${sector}`);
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
    }, [sector]);

    if (loading) {
        return (
            <div className="flex justify-center items-center py-4">
                <Activity className="w-4 h-4 text-indigo-500 animate-spin" />
                <span className="ml-2 text-xs font-medium text-gray-500">Scanning Constituents...</span>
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
                {stocks.map(stock => (
                    <div
                        key={stock.symbol}
                        onClick={() => openChart(stock.symbol, 'NSE', '1d')}
                        className="flex justify-between items-center bg-white px-3 py-2 rounded-lg border border-gray-200/70 hover:border-indigo-300 cursor-pointer transition-colors"
                        title="Open Interactive Chart"
                    >
                        <div>
                            <p className="font-semibold text-gray-900 text-xs flex items-center gap-1">
                                {stock.symbol}
                                <LineChart className="w-3 h-3 text-indigo-500" />
                            </p>
                            <p className="text-[10px] text-gray-400 tabular-nums">₹{stock.price}</p>
                        </div>
                        <div className="text-right tabular-nums">
                            <p className={`text-xs font-bold ${stock.alpha_1m > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                {stock.alpha_1m > 0 ? '+' : ''}{stock.alpha_1m}%
                            </p>
                            <p className="text-[10px] text-gray-400 uppercase">{stock.trend}</p>
                        </div>
                    </div>
                ))}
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
    const [filter, setFilter] = useState('ALL');
    const [expandedSector, setExpandedSector] = useState(null);

    const fetchIndices = async () => {
        setLoading(true);
        try {
            const response = await fetch(`http://localhost:8000/api/scan-indices?timeframe=1d`);
            if (response.ok) {
                const result = await response.json();
                setData(result.data);
                setBenchmark(result.benchmark);
            }
        } catch (error) {
            console.error('Failed to fetch indices data', error);
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchIndices();
        const interval = setInterval(fetchIndices, 60000 * 5);
        return () => clearInterval(interval);
    }, []);

    const filteredData = data.filter(item => {
        if (filter === 'ALL') return true;
        return item.status === filter;
    });

    const getStatusStyle = (status) => {
        if (status === 'OUTPERFORMING') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
        return 'bg-rose-50 text-rose-700 border-rose-200';
    };

    const getTrendStyle = (trend) => {
        if (trend === 'BULLISH') return 'bg-emerald-50 text-emerald-700';
        if (trend === 'BEARISH') return 'bg-rose-50 text-rose-700';
        return 'bg-gray-100 text-gray-600';
    };

    return (
        <div className="p-3 md:p-4 max-w-[1440px] mx-auto font-sans text-gray-900">
            <header className="terminal-header">
                <div className="flex items-center gap-3">
                    <div className="bg-indigo-600 p-2 rounded-lg shrink-0">
                        <Activity className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <h1 className="text-base md:text-lg font-bold text-gray-900 tracking-tight">Sectoral Indices</h1>
                        <p className="text-gray-500 text-[11px]">Sector outperformance vs NIFTY 50 benchmark</p>
                    </div>
                </div>

                <div className="flex bg-gray-100 p-0.5 rounded-lg border border-gray-200 overflow-x-auto">
                    {['ALL', 'OUTPERFORMING', 'UNDERPERFORMING'].map((f) => (
                        <button
                            key={f}
                            onClick={() => setFilter(f)}
                            className={`px-3 py-1 rounded-md font-semibold text-[11px] transition-colors whitespace-nowrap ${filter === f
                                ? 'bg-white text-indigo-700 shadow-sm'
                                : 'text-gray-500 hover:text-gray-900'
                            }`}
                        >
                            {f}
                        </button>
                    ))}
                </div>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
                <StatCard
                    title="Benchmark"
                    value={benchmark?.name || 'NIFTY 50'}
                    subtext={`Price: ₹${benchmark?.price || 0}`}
                    icon={Target}
                />
                <StatCard
                    title="Nifty 1W Return"
                    value={`${benchmark?.perf_1w > 0 ? '+' : ''}${benchmark?.perf_1w?.toFixed(2) || 0}%`}
                    icon={benchmark?.perf_1w > 0 ? TrendingUp : TrendingDown}
                    trend={benchmark?.perf_1w > 0 ? 'up' : 'down'}
                />
                <StatCard
                    title="Nifty 1M Return"
                    value={`${benchmark?.perf_1m > 0 ? '+' : ''}${benchmark?.perf_1m?.toFixed(2) || 0}%`}
                    icon={benchmark?.perf_1m > 0 ? TrendingUp : TrendingDown}
                    trend={benchmark?.perf_1m > 0 ? 'up' : 'down'}
                />
            </div>

            <div className="terminal-card overflow-hidden">
                {loading ? (
                    <div className="flex justify-center items-center py-14 text-gray-500">
                        <Activity className="w-5 h-5 animate-spin text-indigo-600" />
                        <span className="ml-2 text-xs font-semibold">Analyzing Indices Data...</span>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-gray-200 bg-gray-50/70">
                                    <th className="py-2.5 px-3.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Index</th>
                                    <th className="py-2.5 px-3.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Status / Alpha (1M)</th>
                                    <th className="py-2.5 px-3.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Trend</th>
                                    <th className="py-2.5 px-3.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider text-right">Price</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {filteredData.map((idx) => (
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
                                                        <h3 className="font-semibold text-xs text-gray-900">{idx.name}</h3>
                                                        <p className="text-[10px] text-gray-400">{idx.symbol}</p>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="py-2.5 px-3.5">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${getStatusStyle(idx.status)}`}>
                                                        {idx.status}
                                                    </span>
                                                    <span className={`text-xs font-semibold tabular-nums ${idx.alpha_1m > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                        {idx.alpha_1m > 0 ? '+' : ''}{idx.alpha_1m}%
                                                    </span>
                                                </div>
                                            </td>

                                            <td className="py-2.5 px-3.5">
                                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${getTrendStyle(idx.trend)}`}>
                                                    {idx.trend === 'BULLISH' ? <TrendingUp className="w-3 h-3" /> : idx.trend === 'BEARISH' ? <TrendingDown className="w-3 h-3" /> : <Activity className="w-3 h-3" />}
                                                    {idx.trend}
                                                </span>
                                            </td>

                                            <td className="py-2.5 px-3.5 text-right tabular-nums">
                                                <div className="font-bold text-xs text-gray-900">₹{idx.price}</div>
                                                <div className={`text-[10px] font-semibold ${idx.perf_1w > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                    1W: {idx.perf_1w > 0 ? '+' : ''}{idx.perf_1w}%
                                                </div>
                                            </td>
                                        </tr>
                                        {expandedSector === idx.symbol && (
                                            <tr>
                                                <td colSpan="4" className="px-3.5 pb-2">
                                                    <SectorStockDetails sector={idx.symbol} />
                                                </td>
                                            </tr>
                                        )}
                                    </React.Fragment>
                                ))}

                                {filteredData.length === 0 && (
                                    <tr>
                                        <td colSpan="4" className="py-10 text-center text-xs text-gray-400 font-medium">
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
