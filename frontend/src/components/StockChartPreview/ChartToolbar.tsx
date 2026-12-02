import React, { useState, useEffect, useRef } from 'react';
import {
  Search, ZoomIn, ZoomOut, RotateCcw, RefreshCw,
  Camera, Maximize2, Minimize2, Bell, Rewind, GitCompare, LayoutGrid
} from 'lucide-react';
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
import type { ChartStyleType, PriceScaleMode } from '../../types/chart.types';

interface ChartToolbarProps {
  symbol: string;
  market: MarketCode;
  timeframe: ChartTimeframe;
  chartStyle?: ChartStyleType;
  priceScaleMode?: PriceScaleMode;
  supportedTimeframes?: TimeframeSupportInfo[];
  activeIndicators: IndicatorId[];
  indicatorWarnings?: Partial<Record<IndicatorId, string>>;
  loading?: boolean;
  replayActive?: boolean;
  compareSymbol?: string | null;
  layoutMode?: '1x1' | '2x1' | '2x2';
  isFullscreen?: boolean;
  onSelectStock: (symbol: string, market: MarketCode) => void;
  onChangeMarket: (market: MarketCode) => void;
  onSelectTimeframe: (tf: ChartTimeframe) => void;
  onChangeChartStyle?: (style: ChartStyleType) => void;
  onChangePriceScaleMode?: (mode: PriceScaleMode) => void;
  onToggleIndicator: (id: IndicatorId) => void;
  onClearIndicators?: () => void;
  onToggleReplay?: () => void;
  onToggleCompare?: () => void;
  onAddAlert?: () => void;
  onChangeLayout?: (mode: '1x1' | '2x1' | '2x2') => void;
  onScreenshot?: () => void;
  onToggleFullscreen?: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onResetChart?: () => void;
  onRefresh: () => void;
}

export const ChartToolbar: React.FC<ChartToolbarProps> = ({
  symbol,
  market,
  timeframe,
  chartStyle = 'candles',
  priceScaleMode = 'normal',
  supportedTimeframes,
  activeIndicators,
  indicatorWarnings,
  loading,
  replayActive,
  compareSymbol,
  layoutMode,
  isFullscreen,
  onSelectStock,
  onChangeMarket,
  onSelectTimeframe,
  onChangeChartStyle,
  onChangePriceScaleMode,
  onToggleIndicator,
  onClearIndicators,
  onToggleReplay,
  onToggleCompare,
  onAddAlert,
  onChangeLayout,
  onScreenshot,
  onToggleFullscreen,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onResetChart,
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
        // Ignore aborted search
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
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-[#0b101b] border-b border-slate-800 text-slate-200">
      {/* Left: Market + Search + Timeframe + Chart Style */}
      <div className="flex items-center gap-1.5 flex-wrap">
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
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onFocus={() => setOpenDropdown(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpenDropdown(true);
              }}
              placeholder="RELIANCE, TCS, AAPL..."
              className="w-36 sm:w-44 pl-7 pr-2 py-1 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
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

        {onChangeChartStyle && (
          <select
            value={chartStyle}
            onChange={(e) => onChangeChartStyle(e.target.value as ChartStyleType)}
            title="Chart Type"
            className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-200 outline-none cursor-pointer"
          >
            <option value="candles">Candles</option>
            <option value="hollow">Hollow</option>
            <option value="heikin_ashi">Heikin-Ashi</option>
            <option value="bars">OHLC Bars</option>
            <option value="line">Line</option>
            <option value="area">Area</option>
          </select>
        )}
      </div>

      {/* Right: Indicators, Compare, Replay, Alert, Scale, Layout, Zoom, Snapshot */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <IndicatorSelector
          activeIndicators={activeIndicators}
          warnings={indicatorWarnings}
          onToggle={onToggleIndicator}
          onClearAll={onClearIndicators}
        />

        {onChangePriceScaleMode && (
          <div className="flex bg-slate-900 rounded-lg border border-slate-800 p-0.5">
            {([
              { id: 'normal', label: 'Lin' },
              { id: 'logarithmic', label: 'Log' },
              { id: 'percentage', label: '%' }
            ] as { id: PriceScaleMode; label: string }[]).map((m) => (
              <button
                key={m.id}
                type="button"
                title={`Price Scale: ${m.id}`}
                onClick={() => onChangePriceScaleMode(m.id)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                  priceScaleMode === m.id ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        )}

        {onToggleCompare && (
          <button
            type="button"
            title="Compare Symbol (Overlay)"
            onClick={onToggleCompare}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
              compareSymbol
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
            }`}
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{compareSymbol || 'Compare'}</span>
          </button>
        )}

        {onToggleReplay && (
          <button
            type="button"
            title="Bar Replay Mode"
            onClick={onToggleReplay}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
              replayActive
                ? 'bg-indigo-600 text-white border-indigo-500'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
            }`}
          >
            <Rewind className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Replay</span>
          </button>
        )}

        {onAddAlert && (
          <button
            type="button"
            title="Add Price Alert"
            onClick={onAddAlert}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 transition-colors"
          >
            <Bell className="w-3.5 h-3.5" />
          </button>
        )}

        {onChangeLayout && layoutMode && (
          <button
            type="button"
            title={`Multi-Chart Layout (${layoutMode})`}
            onClick={() => {
              const next = layoutMode === '1x1' ? '2x1' : layoutMode === '2x1' ? '2x2' : '1x1';
              onChangeLayout(next);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 text-[11px] font-semibold"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>{layoutMode}</span>
          </button>
        )}

        <div className="flex items-center bg-slate-900 rounded-lg border border-slate-800 p-0.5">
          <button type="button" title="Zoom In" onClick={onZoomIn} className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800">
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button type="button" title="Zoom Out" onClick={onZoomOut} className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800">
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button type="button" title="Reset View" onClick={onResetZoom} className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800">
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {onScreenshot && (
          <button
            type="button"
            title="Save Chart PNG"
            onClick={onScreenshot}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 transition-colors"
          >
            <Camera className="w-3.5 h-3.5" />
          </button>
        )}

        {onToggleFullscreen && (
          <button
            type="button"
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            onClick={onToggleFullscreen}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 transition-colors"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        )}

        {onResetChart && (
          <button
            type="button"
            title="Reset Chart (Style, Scale, Drawings, Compare & Zoom)"
            onClick={onResetChart}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-rose-300 border border-slate-700 text-[11px] font-semibold transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset Chart</span>
          </button>
        )}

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
