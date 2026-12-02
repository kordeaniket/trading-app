import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Star, Trash2, Bell, Play, Pause, SkipBack, SkipForward, X as XIcon
} from 'lucide-react';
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
  toggleWatchlistItem,
  getPriceAlerts,
  addPriceAlert,
  removePriceAlert
} from '../../services/chartService';
import type { ChartTimeframe, MarketChartResponse, MarketCode, OHLCVCandle, WatchlistItem } from '../../types/market.types';
import type { IndicatorId } from '../../types/indicator.types';
import type {
  ChartDrawing,
  ChartStyleType,
  ChartViewportAction,
  DrawingToolType,
  PriceAlertItem,
  PriceScaleMode
} from '../../types/chart.types';

interface MiniPaneConfig {
  id: number;
  symbol: string;
  market: MarketCode;
  timeframe: ChartTimeframe;
}

const MiniChartPane: React.FC<{
  config: MiniPaneConfig;
  isSelected: boolean;
  onSelectPane: () => void;
  onUpdateConfig: (next: Partial<MiniPaneConfig>) => void;
}> = ({ config, isSelected, onSelectPane, onUpdateConfig }) => {
  const [data, setData] = useState<MarketChartResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    fetchChartData(config.symbol, config.market, config.timeframe, controller.signal)
      .then(res => setData(res))
      .catch(() => {})
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [config.symbol, config.market, config.timeframe]);

  const indicators = useMemo(() => calculateAllIndicators(data?.candles || []), [data?.candles]);

  return (
    <div
      onClick={onSelectPane}
      className={`bg-[#0b0f19] rounded-xl border overflow-hidden flex flex-col ${
        isSelected ? 'border-indigo-500' : 'border-slate-800'
      }`}
    >
      <div className="flex items-center justify-between px-2.5 py-1.5 bg-[#0f1624] border-b border-slate-800 text-xs">
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={config.symbol}
            onChange={(e) => onUpdateConfig({ symbol: e.target.value.toUpperCase() })}
            className="w-24 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs font-bold text-white"
          />
          <select
            value={config.market}
            onChange={(e) => onUpdateConfig({ market: e.target.value as MarketCode })}
            className="bg-slate-900 border border-slate-700 rounded px-1 py-0.5 text-[10px] text-slate-300"
          >
            <option value="NSE">NSE</option>
            <option value="BSE">BSE</option>
            <option value="US">US</option>
          </select>
          <select
            value={config.timeframe}
            onChange={(e) => onUpdateConfig({ timeframe: e.target.value as ChartTimeframe })}
            className="bg-slate-900 border border-slate-700 rounded px-1 py-0.5 text-[10px] text-slate-300"
          >
            <option value="5m">5m</option>
            <option value="15m">15m</option>
            <option value="1h">1h</option>
            <option value="1d">1D</option>
            <option value="1wk">1W</option>
          </select>
        </div>
        {data?.latestPrice && (
          <span className="font-bold text-white tabular-nums">
            {data.currency === 'INR' ? '₹' : '$'}{data.latestPrice}
          </span>
        )}
      </div>
      {loading || !data || data.candles.length === 0 ? (
        <div className="h-[280px] flex items-center justify-center text-xs text-slate-400">
          {loading ? `Loading ${config.symbol}...` : (data?.unavailableReason || 'No data')}
        </div>
      ) : (
        <StockChart
          candles={data.candles}
          indicators={indicators}
          activeIndicators={['ema20', 'ema50']}
          activeTool="cursor"
          drawings={[]}
          viewportAction={null}
          currency={data.currency}
          height={280}
          onAddDrawing={() => {}}
        />
      )}
    </div>
  );
};

export const StockChartPage: React.FC = () => {
  const terminalRef = useRef<HTMLDivElement>(null);

  const [symbol, setSymbol] = useState('RELIANCE');
  const [market, setMarket] = useState<MarketCode>('NSE');
  const [timeframe, setTimeframe] = useState<ChartTimeframe>('1d');
  const [chartStyle, setChartStyle] = useState<ChartStyleType>('candles');
  const [priceScaleMode, setPriceScaleMode] = useState<PriceScaleMode>('normal');
  const [layoutMode, setLayoutMode] = useState<'1x1' | '2x1' | '2x2'>('1x1');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [chartData, setChartData] = useState<MarketChartResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeIndicators, setActiveIndicators] = useState<IndicatorId[]>(['ema20', 'ema50', 'rsi14', 'macd']);
  const [activeTool, setActiveTool] = useState<DrawingToolType>('cursor');
  const [drawings, setDrawings] = useState<ChartDrawing[]>([]);
  const [magnetMode, setMagnetMode] = useState(false);
  const [lockDrawings, setLockDrawings] = useState(false);
  const [showDrawings, setShowDrawings] = useState(true);
  const [viewportAction, setViewportAction] = useState<ChartViewportAction | null>(null);
  const [screenshotNonce, setScreenshotNonce] = useState(0);

  // Replay Mode
  const [replayActive, setReplayActive] = useState(false);
  const [replayIndex, setReplayIndex] = useState<number>(0);
  const [replayPlaying, setReplayPlaying] = useState(false);

  // Compare Overlay
  const [compareData, setCompareData] = useState<{ symbol: string; candles: OHLCVCandle[] } | null>(null);

  // Watchlist & Alerts
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>(() => getWatchlist());
  const [inWatchlist, setInWatchlist] = useState(() => isInWatchlist('RELIANCE', 'NSE'));
  const [alerts, setAlerts] = useState<PriceAlertItem[]>(() => getPriceAlerts('RELIANCE', 'NSE'));
  const [refreshNonce, setRefreshNonce] = useState(0);

  // Multi-chart panes
  const [panes, setPanes] = useState<MiniPaneConfig[]>([
    { id: 1, symbol: 'RELIANCE', market: 'NSE', timeframe: '1d' },
    { id: 2, symbol: 'TCS', market: 'NSE', timeframe: '1d' },
    { id: 3, symbol: 'INFY', market: 'NSE', timeframe: '1d' },
    { id: 4, symbol: 'AAPL', market: 'US', timeframe: '1d' }
  ]);
  const [selectedPaneId, setSelectedPaneId] = useState(1);

  useEffect(() => {
    setDrawings(getDrawings(symbol, market));
    setInWatchlist(isInWatchlist(symbol, market));
    setAlerts(getPriceAlerts(symbol, market));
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
        setReplayActive(false);
        setReplayPlaying(false);
        if (res.candles.length > 0) {
          setReplayIndex(Math.max(10, Math.floor(res.candles.length * 0.7)));
        }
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

  // Replay timer
  useEffect(() => {
    if (!replayActive || !replayPlaying || !chartData?.candles.length) return;
    const total = chartData.candles.length;
    const timer = setInterval(() => {
      setReplayIndex(prev => {
        if (prev >= total) {
          setReplayPlaying(false);
          return total;
        }
        return prev + 1;
      });
    }, 450);
    return () => clearInterval(timer);
  }, [replayActive, replayPlaying, chartData?.candles.length]);

  const visibleCandles = useMemo(() => {
    const all = chartData?.candles || [];
    if (!replayActive) return all;
    return all.slice(0, Math.max(5, Math.min(all.length, replayIndex)));
  }, [chartData?.candles, replayActive, replayIndex]);

  const indicators = useMemo(
    () => calculateAllIndicators(visibleCandles),
    [visibleCandles]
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

  const handleToggleCompare = useCallback(async () => {
    if (compareData) {
      setCompareData(null);
      setPriceScaleMode('normal');
      return;
    }
    const compSym = window.prompt('Compare with symbol (e.g., ^NSEI, TCS, SPY):', market === 'US' ? 'SPY' : '^NSEI');
    if (!compSym) return;
    try {
      const compMarket: MarketCode = compSym.startsWith('^') || market === 'US' ? 'US' : market;
      const res = await fetchChartData(compSym.trim().toUpperCase(), compMarket, timeframe);
      if (res.status === 'success' && res.candles.length > 0) {
        setCompareData({ symbol: res.symbol, candles: res.candles });
        setPriceScaleMode('percentage');
      }
    } catch {
      // Ignore failed compare fetch
    }
  }, [compareData, market, timeframe]);

  const handleAddAlert = useCallback(() => {
    const latest = chartData?.latestPrice ?? 0;
    const input = window.prompt(`Set Price Alert for ${symbol} (current ${latest}):`, String(latest));
    if (!input) return;
    const price = parseFloat(input);
    if (isNaN(price) || price <= 0) return;
    const condition = price >= latest ? 'above' : 'below';
    addPriceAlert({ symbol, market, price, condition });
    setAlerts(getPriceAlerts(symbol, market));
  }, [symbol, market, chartData?.latestPrice]);

  const handleToggleFullscreen = useCallback(() => {
    const el = terminalRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  }, []);

  const handleResetChart = useCallback(() => {
    setChartStyle('candles');
    setPriceScaleMode('normal');
    setCompareData(null);
    setReplayActive(false);
    setReplayPlaying(false);
    setActiveTool('cursor');
    setDrawings([]);
    saveDrawings(symbol, market, []);
    setViewportAction({ type: 'reset', nonce: Date.now() });
  }, [symbol, market]);

  const subPanelIds = (['rsi14', 'macd', 'stoch', 'adx14', 'cci20', 'atr14', 'obv'] as const).filter((id) =>
    activeIndicators.includes(id)
  );

  return (
    <div ref={terminalRef} className="p-2 md:p-3 max-w-[1600px] mx-auto font-sans bg-[#f4f5f7]">
      {layoutMode !== '1x1' ? (
        <div className="space-y-2">
          <div className="bg-[#0b0f19] border border-slate-800 rounded-xl px-3 py-2 flex items-center justify-between text-xs text-white">
            <span className="font-bold">Multi-Chart Terminal ({layoutMode})</span>
            <div className="flex items-center gap-1.5">
              {(['1x1', '2x1', '2x2'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setLayoutMode(m)}
                  className={`px-2.5 py-1 rounded font-semibold ${layoutMode === m ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'}`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
          <div className={`grid gap-2 ${layoutMode === '2x1' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1 lg:grid-cols-2'}`}>
            {panes.slice(0, layoutMode === '2x1' ? 2 : 4).map((pane) => (
              <MiniChartPane
                key={pane.id}
                config={pane}
                isSelected={selectedPaneId === pane.id}
                onSelectPane={() => setSelectedPaneId(pane.id)}
                onUpdateConfig={(next) =>
                  setPanes(prev => prev.map(p => (p.id === pane.id ? { ...p, ...next } : p)))
                }
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_240px] gap-2.5">
          {/* Main Dark Chart Terminal */}
          <div className="bg-[#0b0f19] border border-slate-800 rounded-xl shadow-lg flex flex-col">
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
              chartStyle={chartStyle}
              priceScaleMode={priceScaleMode}
              supportedTimeframes={chartData?.supportedTimeframes}
              activeIndicators={activeIndicators}
              indicatorWarnings={indicators.warnings}
              loading={loading}
              replayActive={replayActive}
              compareSymbol={compareData?.symbol || null}
              layoutMode={layoutMode}
              isFullscreen={isFullscreen}
              onSelectStock={(s, m) => {
                setSymbol(s);
                setMarket(m);
              }}
              onChangeMarket={(m) => setMarket(m)}
              onSelectTimeframe={(tf) => setTimeframe(tf)}
              onChangeChartStyle={setChartStyle}
              onChangePriceScaleMode={setPriceScaleMode}
              onToggleIndicator={handleToggleIndicator}
              onClearIndicators={() => setActiveIndicators([])}
              onToggleReplay={() => {
                setReplayActive(v => !v);
                setReplayPlaying(false);
              }}
              onToggleCompare={handleToggleCompare}
              onAddAlert={handleAddAlert}
              onChangeLayout={setLayoutMode}
              onScreenshot={() => setScreenshotNonce(n => n + 1)}
              onToggleFullscreen={handleToggleFullscreen}
              onZoomIn={() => setViewportAction({ type: 'zoom_in', nonce: Date.now() })}
              onZoomOut={() => setViewportAction({ type: 'zoom_out', nonce: Date.now() })}
              onResetZoom={() => setViewportAction({ type: 'reset', nonce: Date.now() })}
              onResetChart={handleResetChart}
              onRefresh={() => setRefreshNonce(n => n + 1)}
            />

            {/* Bar Replay Control Strip */}
            {replayActive && chartData && chartData.candles.length > 0 && (
              <div className="flex items-center justify-between px-3 py-1.5 bg-indigo-950/80 border-b border-indigo-800/70 text-xs text-indigo-100">
                <span className="font-semibold">
                  Bar Replay: {visibleCandles.length} / {chartData.candles.length} candles
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setReplayIndex(i => Math.max(5, i - 1))}
                    className="p-1 rounded bg-indigo-900 hover:bg-indigo-800"
                    title="Step Back"
                  >
                    <SkipBack className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setReplayPlaying(p => !p)}
                    className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 font-semibold flex items-center gap-1"
                  >
                    {replayPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {replayPlaying ? 'Pause' : 'Play'}
                  </button>
                  <button
                    onClick={() => setReplayIndex(i => Math.min(chartData.candles.length, i + 1))}
                    className="p-1 rounded bg-indigo-900 hover:bg-indigo-800"
                    title="Step Forward"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      setReplayActive(false);
                      setReplayPlaying(false);
                    }}
                    className="p-1 rounded bg-rose-600/80 hover:bg-rose-600 ml-1"
                    title="Exit Replay"
                  >
                    <XIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-1 min-h-0">
              <DrawingToolbar
                activeTool={activeTool}
                drawingCount={drawings.length}
                magnetMode={magnetMode}
                lockDrawings={lockDrawings}
                showDrawings={showDrawings}
                onSelectTool={setActiveTool}
                onToggleMagnet={() => setMagnetMode(v => !v)}
                onToggleLock={() => setLockDrawings(v => !v)}
                onToggleShow={() => setShowDrawings(v => !v)}
                onRemoveLast={handleRemoveLastDrawing}
                onClearAll={handleClearDrawings}
              />

              <div className="flex-1 min-w-0 flex flex-col">
                {loading ? (
                  <ChartLoading symbol={symbol} timeframe={timeframe} />
                ) : errorMsg || !chartData || visibleCandles.length === 0 ? (
                  <ChartError
                    message={errorMsg || `No historical data returned for ${symbol} (${market}).`}
                    unavailable={chartData?.supported === false}
                    onRetry={() => setRefreshNonce(n => n + 1)}
                  />
                ) : (
                  <>
                    <StockChart
                      candles={visibleCandles}
                      indicators={indicators}
                      activeIndicators={activeIndicators}
                      chartStyle={chartStyle}
                      priceScaleMode={priceScaleMode}
                      activeTool={activeTool}
                      drawings={drawings}
                      showDrawings={showDrawings}
                      lockDrawings={lockDrawings}
                      magnetMode={magnetMode}
                      alerts={alerts}
                      compareData={compareData}
                      viewportAction={viewportAction}
                      screenshotNonce={screenshotNonce}
                      currency={chartData.currency}
                      height={460}
                      onAddDrawing={handleAddDrawing}
                      onToggleIndicator={handleToggleIndicator}
                    />
                    {subPanelIds.map((panelId) => (
                      <IndicatorPanel key={panelId} indicatorId={panelId} indicators={indicators} />
                    ))}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Sidebar: Watchlist, Alerts & Quick Stocks */}
          <aside className="bg-[#0b0f19] border border-slate-800 rounded-xl p-3 text-slate-200 flex flex-col gap-3 h-fit">
            <div>
              <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-2">
                <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  Watchlist ({watchlist.length})
                </h3>
              </div>

              <div className="space-y-1 max-h-56 overflow-y-auto">
                {watchlist.length === 0 ? (
                  <p className="text-[11px] text-slate-500 py-1">No saved stocks.</p>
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
                        className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg cursor-pointer border transition-colors ${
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
                            if (item.symbol === symbol && item.market === market) setInWatchlist(false);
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
            </div>

            {/* Price Alerts Section */}
            <div className="border-t border-slate-800 pt-2.5">
              <div className="flex items-center justify-between mb-1.5">
                <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-amber-400" />
                  Alerts ({alerts.length})
                </h3>
                <button
                  onClick={handleAddAlert}
                  className="text-[10px] font-semibold text-indigo-400 hover:text-indigo-300"
                >
                  + Add
                </button>
              </div>
              <div className="space-y-1 max-h-28 overflow-y-auto">
                {alerts.length === 0 ? (
                  <p className="text-[10px] text-slate-500">No active price alerts for {symbol}.</p>
                ) : (
                  alerts.map((al) => (
                    <div key={al.id} className="flex items-center justify-between px-2 py-1 rounded bg-slate-900 border border-slate-800 text-[11px] tabular-nums">
                      <span>
                        <strong className="text-amber-300">{al.condition.toUpperCase()}</strong> {al.price}
                      </span>
                      <button
                        onClick={() => {
                          removePriceAlert(al.id);
                          setAlerts(getPriceAlerts(symbol, market));
                        }}
                        className="text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Quick Preview */}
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
      )}
    </div>
  );
};
