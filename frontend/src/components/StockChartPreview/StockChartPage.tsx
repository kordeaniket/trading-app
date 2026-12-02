import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Star, Trash2 } from 'lucide-react';
import { StockHeader } from './StockHeader';
import { ChartToolbar } from './ChartToolbar';
import { DrawingToolbar } from './DrawingToolbar';
import { StockChart } from './StockChart';
import { IndicatorPanel } from './IndicatorPanel';
import { ChartLoading } from './ChartLoading';
import { ChartError } from './ChartError';
import { fetchChartData } from '../../services/marketDataService';
import { calculateAllIndicators } from '../../services/indicatorService';
import {
  getDrawings,
  saveDrawings,
  getWatchlist,
  isInWatchlist,
  toggleWatchlistItem
} from '../../services/chartService';
import type { ChartTimeframe, MarketChartResponse, MarketCode, WatchlistItem } from '../../types/market.types';
import type { IndicatorId } from '../../types/indicator.types';
import type { ChartDrawing, ChartViewportAction, DrawingToolType } from '../../types/chart.types';

export const StockChartPage: React.FC = () => {
  const [symbol, setSymbol] = useState('RELIANCE');
  const [market, setMarket] = useState<MarketCode>('NSE');
  const [timeframe, setTimeframe] = useState<ChartTimeframe>('1d');
  const [chartData, setChartData] = useState<MarketChartResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeIndicators, setActiveIndicators] = useState<IndicatorId[]>(['ema20', 'ema50', 'rsi14', 'macd']);
  const [activeTool, setActiveTool] = useState<DrawingToolType>('cursor');
  const [drawings, setDrawings] = useState<ChartDrawing[]>([]);
  const [viewportAction, setViewportAction] = useState<ChartViewportAction | null>(null);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>(() => getWatchlist());
  const [inWatchlist, setInWatchlist] = useState(() => isInWatchlist('RELIANCE', 'NSE'));
  const [refreshNonce, setRefreshNonce] = useState(0);

  useEffect(() => {
    setDrawings(getDrawings(symbol, market));
    setInWatchlist(isInWatchlist(symbol, market));
  }, [symbol, market]);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetchChartData(symbol, market, timeframe, controller.signal, refreshNonce > 0);
        if (cancelled) return;
        setChartData(res);
        if (res.status !== 'success') {
          setErrorMsg(res.unavailableReason || 'Unable to load chart data.');
        }
      } catch (err: unknown) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : 'Network error loading chart data.';
        if (!msg.toLowerCase().includes('canceled')) {
          setErrorMsg(msg);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [symbol, market, timeframe, refreshNonce]);

  const indicators = useMemo(
    () => calculateAllIndicators(chartData?.candles || []),
    [chartData?.candles]
  );

  const handleToggleIndicator = useCallback((id: IndicatorId) => {
    setActiveIndicators(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  }, []);

  const handleAddDrawing = useCallback(
    (drawing: ChartDrawing) => {
      setDrawings(prev => {
        const next = [...prev, drawing];
        saveDrawings(symbol, market, next);
        return next;
      });
    },
    [symbol, market]
  );

  const handleRemoveLastDrawing = useCallback(() => {
    setDrawings(prev => {
      const next = prev.slice(0, -1);
      saveDrawings(symbol, market, next);
      return next;
    });
  }, [symbol, market]);

  const handleClearDrawings = useCallback(() => {
    setDrawings([]);
    saveDrawings(symbol, market, []);
  }, [symbol, market]);

  const handleToggleWatchlist = useCallback(() => {
    const updated = toggleWatchlistItem({
      symbol,
      name: chartData?.name || symbol,
      market,
      exchange: chartData?.exchange || market
    });
    setWatchlist(updated);
    setInWatchlist(isInWatchlist(symbol, market));
  }, [symbol, market, chartData]);

  const showRSI = activeIndicators.includes('rsi14');
  const showMACD = activeIndicators.includes('macd');
  const showATR = activeIndicators.includes('atr14');

  return (
    <div className="p-2 md:p-3 max-w-[1600px] mx-auto font-sans">
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_240px] gap-2.5">
        {/* Main Dark Chart Terminal */}
        <div className="bg-[#0b0f19] border border-slate-800 rounded-xl overflow-hidden shadow-lg flex flex-col">
          <StockHeader
            symbol={chartData?.symbol || symbol}
            name={chartData?.name || `${symbol} (${market})`}
            market={market}
            exchange={chartData?.exchange || market}
            currency={chartData?.currency || (market === 'US' ? 'USD' : 'INR')}
            latestPrice={chartData?.latestPrice ?? null}
            change={chartData?.change ?? null}
            changePercent={chartData?.changePercent ?? null}
            provider={chartData?.provider}
            dataQuality={chartData?.dataQuality}
            lastUpdated={chartData?.lastUpdated}
            inWatchlist={inWatchlist}
            onToggleWatchlist={handleToggleWatchlist}
          />

          <ChartToolbar
            symbol={symbol}
            market={market}
            timeframe={timeframe}
            supportedTimeframes={chartData?.supportedTimeframes}
            activeIndicators={activeIndicators}
            indicatorWarnings={indicators.warnings}
            loading={loading}
            onSelectStock={(s, m) => {
              setSymbol(s);
              setMarket(m);
            }}
            onChangeMarket={(m) => setMarket(m)}
            onSelectTimeframe={(tf) => setTimeframe(tf)}
            onToggleIndicator={handleToggleIndicator}
            onZoomIn={() => setViewportAction({ type: 'zoom_in', nonce: Date.now() })}
            onZoomOut={() => setViewportAction({ type: 'zoom_out', nonce: Date.now() })}
            onResetZoom={() => setViewportAction({ type: 'reset', nonce: Date.now() })}
            onRefresh={() => setRefreshNonce(n => n + 1)}
          />

          <div className="flex flex-1 min-h-0">
            <DrawingToolbar
              activeTool={activeTool}
              drawingCount={drawings.length}
              onSelectTool={setActiveTool}
              onRemoveLast={handleRemoveLastDrawing}
              onClearAll={handleClearDrawings}
            />

            <div className="flex-1 min-w-0 flex flex-col">
              {loading ? (
                <ChartLoading symbol={symbol} timeframe={timeframe} />
              ) : errorMsg || !chartData || chartData.candles.length === 0 ? (
                <ChartError
                  message={errorMsg || `No historical data returned for ${symbol} (${market}).`}
                  unavailable={chartData?.supported === false}
                  onRetry={() => setRefreshNonce(n => n + 1)}
                />
              ) : (
                <>
                  <StockChart
                    candles={chartData.candles}
                    indicators={indicators}
                    activeIndicators={activeIndicators}
                    activeTool={activeTool}
                    drawings={drawings}
                    viewportAction={viewportAction}
                    currency={chartData.currency}
                    height={460}
                    onAddDrawing={handleAddDrawing}
                  />
                  {showRSI && <IndicatorPanel indicatorId="rsi14" indicators={indicators} />}
                  {showMACD && <IndicatorPanel indicatorId="macd" indicators={indicators} />}
                  {showATR && <IndicatorPanel indicatorId="atr14" indicators={indicators} />}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Compact Watchlist & Quick Stocks */}
        <aside className="bg-[#0b0f19] border border-slate-800 rounded-xl p-3 text-slate-200 flex flex-col gap-3 h-fit">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              Watchlist ({watchlist.length})
            </h3>
          </div>

          <div className="space-y-1 max-h-72 overflow-y-auto">
            {watchlist.length === 0 ? (
              <p className="text-[11px] text-slate-500 py-2">No saved stocks. Click Watchlist in header to add.</p>
            ) : (
              watchlist.map((item) => {
                const isSelected = item.symbol === symbol && item.market === market;
                return (
                  <div
                    key={`${item.market}:${item.symbol}`}
                    onClick={() => {
                      setSymbol(item.symbol);
                      setMarket(item.market);
                    }}
                    className={`flex items-center justify-between px-2.5 py-2 rounded-lg cursor-pointer border transition-colors ${
                      isSelected
                        ? 'bg-indigo-600/20 border-indigo-500/40 text-white'
                        : 'bg-slate-900/60 border-slate-800/80 hover:bg-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <p className="text-xs font-bold truncate">{item.symbol}</p>
                      <p className="text-[10px] text-slate-400 truncate">{item.market}</p>
                    </div>
                    <button
                      type="button"
                      title="Remove"
                      onClick={(e) => {
                        e.stopPropagation();
                        const next = toggleWatchlistItem({
                          symbol: item.symbol,
                          name: item.name,
                          market: item.market,
                          exchange: item.exchange
                        });
                        setWatchlist(next);
                        if (item.symbol === symbol && item.market === market) {
                          setInWatchlist(false);
                        }
                      }}
                      className="text-slate-500 hover:text-rose-400 p-1"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <div className="border-t border-slate-800 pt-2.5">
            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Quick Preview</p>
            <div className="grid grid-cols-2 gap-1">
              {[
                { s: 'RELIANCE', m: 'NSE' as MarketCode },
                { s: 'TCS', m: 'NSE' as MarketCode },
                { s: 'INFY', m: 'NSE' as MarketCode },
                { s: 'HDFCBANK', m: 'NSE' as MarketCode },
                { s: 'AAPL', m: 'US' as MarketCode },
                { s: 'MSFT', m: 'US' as MarketCode },
                { s: 'NVDA', m: 'US' as MarketCode },
                { s: 'TSLA', m: 'US' as MarketCode }
              ].map((q) => (
                <button
                  key={`${q.m}:${q.s}`}
                  type="button"
                  onClick={() => {
                    setSymbol(q.s);
                    setMarket(q.m);
                  }}
                  className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] font-semibold text-slate-300 hover:text-white text-left truncate"
                >
                  {q.s} <span className="text-[9px] text-slate-500">{q.m}</span>
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
