import React, { useState, useEffect, useRef } from 'react';
import { Search, ZoomIn, ZoomOut, RotateCcw, RefreshCw } from 'lucide-react';
import { TimeframeSelector } from './TimeframeSelector';
import { IndicatorSelector } from './IndicatorSelector';
import { searchStocks } from '../../services/marketDataService';
import type {
  ChartTimeframe,
  MarketCode,
  StockSearchResult,
  TimeframeSupportInfo
} from '../../types/market.types';
import type { IndicatorId } from '../../types/indicator.types';

interface ChartToolbarProps {
  symbol: string;
  market: MarketCode;
  timeframe: ChartTimeframe;
  supportedTimeframes?: TimeframeSupportInfo[];
  activeIndicators: IndicatorId[];
  indicatorWarnings?: Partial<Record<IndicatorId, string>>;
  loading?: boolean;
  onSelectStock: (symbol: string, market: MarketCode) => void;
  onChangeMarket: (market: MarketCode) => void;
  onSelectTimeframe: (tf: ChartTimeframe) => void;
  onToggleIndicator: (id: IndicatorId) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onRefresh: () => void;
}

export const ChartToolbar: React.FC<ChartToolbarProps> = ({
  symbol,
  market,
  timeframe,
  supportedTimeframes,
  activeIndicators,
  indicatorWarnings,
  loading,
  onSelectStock,
  onChangeMarket,
  onSelectTimeframe,
  onToggleIndicator,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onRefresh
}) => {
  const [query, setQuery] = useState(symbol);
  const [results, setResults] = useState<StockSearchResult[]>([]);
  const [openDropdown, setOpenDropdown] = useState(false);
  const [searching, setSearching] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(symbol);
  }, [symbol]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setOpenDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!openDropdown) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await searchStocks(query, market, controller.signal);
        setResults(res);
      } catch {
        // Ignore aborted search requests
      } finally {
        setSearching(false);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, market, openDropdown]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = query.trim().toUpperCase();
    if (clean) {
      setOpenDropdown(false);
      onSelectStock(clean, market);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#0b101b] border-b border-slate-800 text-slate-200">
      {/* Left: Market + Search */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex bg-slate-900 p-0.5 rounded-lg border border-slate-800">
          {(['NSE', 'BSE', 'US'] as MarketCode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChangeMarket(m)}
              className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                market === m ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <div className="relative" ref={searchRef}>
          <form onSubmit={handleSubmit} className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              value={query}
              onFocus={() => setOpenDropdown(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpenDropdown(true);
              }}
              placeholder="Search RELIANCE, TCS, AAPL..."
              className="w-44 sm:w-56 pl-8 pr-2.5 py-1 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </form>

          {openDropdown && (
            <div className="absolute left-0 mt-1 w-72 bg-[#111827] border border-slate-700 rounded-xl shadow-2xl z-50 max-h-64 overflow-y-auto">
              {searching ? (
                <div className="px-3 py-2.5 text-xs text-slate-400">Searching {market}...</div>
              ) : results.length === 0 ? (
                <div className="px-3 py-2.5 text-xs text-slate-400">
                  No matches. Press Enter to load "{query.toUpperCase()}".
                </div>
              ) : (
                results.map((item) => (
                  <button
                    key={`${item.market}:${item.providerSymbol}`}
                    type="button"
                    onClick={() => {
                      setOpenDropdown(false);
                      onSelectStock(item.symbol, item.market);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-slate-800/80 flex items-center justify-between border-b border-slate-800/60 last:border-b-0"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="text-xs font-bold text-white truncate">{item.symbol}</p>
                      <p className="text-[10px] text-slate-400 truncate">{item.name}</p>
                    </div>
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-800 text-indigo-300 border border-slate-700 shrink-0">
                      {item.market}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <TimeframeSelector
          selected={timeframe}
          supportedTimeframes={supportedTimeframes}
          onSelect={onSelectTimeframe}
        />
      </div>

      {/* Right: Indicators + Zoom + Refresh */}
      <div className="flex items-center gap-1.5">
        <IndicatorSelector
          activeIndicators={activeIndicators}
          warnings={indicatorWarnings}
          onToggle={onToggleIndicator}
        />

        <div className="flex items-center bg-slate-900 rounded-lg border border-slate-800 p-0.5">
          <button
            type="button"
            title="Zoom In"
            onClick={onZoomIn}
            className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Zoom Out"
            onClick={onZoomOut}
            className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Reset View"
            onClick={onResetZoom}
            className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          title="Refresh Data"
          disabled={loading}
          onClick={onRefresh}
          className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 disabled:opacity-40 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>
    </div>
  );
};
