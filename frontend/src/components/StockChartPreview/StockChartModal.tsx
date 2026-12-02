import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { StockHeader } from './StockHeader';
import { ChartToolbar } from './ChartToolbar';
import { DrawingToolbar } from './DrawingToolbar';
import { StockChart } from './StockChart';
import { IndicatorPanel } from './IndicatorPanel';
import { ChartLoading } from './ChartLoading';
import { ChartError } from './ChartError';
import { fetchChartData } from '../../services/marketDataService';
import { calculateAllIndicators } from '../../services/indicatorService';
import { getDrawings, saveDrawings, isInWatchlist, toggleWatchlistItem } from '../../services/chartService';
import type { ChartTimeframe, MarketChartResponse, MarketCode } from '../../types/market.types';
import type { IndicatorId } from '../../types/indicator.types';
import type { ChartDrawing, ChartStyleType, ChartViewportAction, DrawingToolType, PatternOverlayData, PriceScaleMode } from '../../types/chart.types';

interface StockChartModalProps {
  isOpen: boolean;
  initialSymbol: string;
  initialMarket?: MarketCode;
  initialTimeframe?: ChartTimeframe;
  patternOverlay?: PatternOverlayData | null;
  onClose: () => void;
}

export const StockChartModal: React.FC<StockChartModalProps> = ({
  isOpen,
  initialSymbol,
  initialMarket = 'NSE',
  initialTimeframe = '1d',
  patternOverlay = null,
  onClose
}) => {
  const [symbol, setSymbol] = useState(initialSymbol);
  const [market, setMarket] = useState<MarketCode>(initialMarket);
  const [timeframe, setTimeframe] = useState<ChartTimeframe>(initialTimeframe);
  const [chartData, setChartData] = useState<MarketChartResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeIndicators, setActiveIndicators] = useState<IndicatorId[]>(['ema20', 'ema50', 'rsi14']);
  const [chartStyle, setChartStyle] = useState<ChartStyleType>('candles');
  const [priceScaleMode, setPriceScaleMode] = useState<PriceScaleMode>('normal');
  const [activeTool, setActiveTool] = useState<DrawingToolType>('cursor');
  const [drawings, setDrawings] = useState<ChartDrawing[]>([]);
  const [magnetMode, setMagnetMode] = useState(false);
  const [lockDrawings, setLockDrawings] = useState(false);
  const [showDrawings, setShowDrawings] = useState(true);
  const [screenshotNonce, setScreenshotNonce] = useState(0);
  const [viewportAction, setViewportAction] = useState<ChartViewportAction | null>(null);
  const [inWatchlist, setInWatchlist] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setSymbol(initialSymbol.toUpperCase());
      setMarket(initialMarket);
      setTimeframe(initialTimeframe);
    }
  }, [isOpen, initialSymbol, initialMarket, initialTimeframe]);

  useEffect(() => {
    if (!isOpen || !symbol) return;
    setDrawings(getDrawings(symbol, market));
    setInWatchlist(isInWatchlist(symbol, market));
  }, [isOpen, symbol, market]);

  useEffect(() => {
    if (!isOpen || !symbol) return;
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
  }, [isOpen, symbol, market, timeframe, refreshNonce]);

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
    toggleWatchlistItem({
      symbol,
      name: chartData?.name || symbol,
      market,
      exchange: chartData?.exchange || market
    });
    setInWatchlist(isInWatchlist(symbol, market));
  }, [symbol, market, chartData]);

  if (!isOpen) return null;

  const subPanelIds = (['rsi14', 'macd', 'stoch', 'adx14', 'cci20', 'atr14', 'obv'] as const).filter((id) =>
    activeIndicators.includes(id)
  );

  return (
    <div className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 md:p-4">
      <div className="w-full max-w-[1360px] max-h-[94vh] bg-[#0b0f19] border border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col">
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
          onClose={onClose}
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
          onScreenshot={() => setScreenshotNonce(n => n + 1)}
          onZoomIn={() => setViewportAction({ type: 'zoom_in', nonce: Date.now() })}
          onZoomOut={() => setViewportAction({ type: 'zoom_out', nonce: Date.now() })}
          onResetZoom={() => setViewportAction({ type: 'reset', nonce: Date.now() })}
          onResetChart={() => {
            setChartStyle('candles');
            setPriceScaleMode('normal');
            setActiveTool('cursor');
            setDrawings([]);
            saveDrawings(symbol, market, []);
            setViewportAction({ type: 'reset', nonce: Date.now() });
          }}
          onRefresh={() => setRefreshNonce(n => n + 1)}
        />

        <div className="flex flex-1 min-h-0 overflow-y-auto">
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
                  chartStyle={chartStyle}
                  priceScaleMode={priceScaleMode}
                  activeTool={activeTool}
                  drawings={drawings}
                  showDrawings={showDrawings}
                  lockDrawings={lockDrawings}
                  magnetMode={magnetMode}
                  viewportAction={viewportAction}
                  screenshotNonce={screenshotNonce}
                  patternOverlay={patternOverlay}
                  currency={chartData.currency}
                  height={400}
                  onAddDrawing={handleAddDrawing}
                  onToggleIndicator={handleToggleIndicator}
                />
                {subPanelIds.map((panelId) => (
                  <IndicatorPanel key={panelId} indicatorId={panelId} indicators={indicators} />
                ))}
              </>
            )}
          </div>

          {patternOverlay && (
            <aside className="w-64 bg-[#0f1624] border-l border-slate-800 p-3 text-slate-200 overflow-y-auto shrink-0 space-y-3 hidden lg:block">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">Pattern Analysis</span>
                  <span className="text-xs font-bold text-white tabular-nums">{patternOverlay.qualityScore}/100</span>
                </div>
                <p className="text-xs font-bold text-white mt-1">{patternOverlay.status}</p>
                <p className="text-[10px] text-slate-400">Tier: {patternOverlay.classification}</p>
              </div>

              {patternOverlay.tradePlan && (
                <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-2.5 space-y-1 text-[11px] tabular-nums">
                  <div className="flex justify-between"><span className="text-slate-400">Entry</span><span className="text-emerald-400 font-semibold">{patternOverlay.tradePlan.entryPrice}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">Stop Loss</span><span className="text-rose-400 font-semibold">{patternOverlay.tradePlan.stopLoss}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">Target 1</span><span className="text-emerald-300 font-semibold">{patternOverlay.tradePlan.target1}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">Target 2</span><span className="text-emerald-300 font-semibold">{patternOverlay.tradePlan.target2}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">R:R</span><span className="text-amber-300 font-semibold">{patternOverlay.tradePlan.rewardRiskRatio}:1</span></div>
                </div>
              )}

              {patternOverlay.scoreBreakdown && (
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Score Breakdown</p>
                  {patternOverlay.scoreBreakdown.map((item) => (
                    <div key={item.component} className="bg-slate-900/60 border border-slate-800/80 rounded p-1.5">
                      <div className="flex justify-between text-[10px] font-semibold">
                        <span className="text-slate-200">{item.component}</span>
                        <span className="text-indigo-300 tabular-nums">{item.score}/{item.max}</span>
                      </div>
                      <p className="text-[9px] text-slate-400 mt-0.5">{item.detail}</p>
                    </div>
                  ))}
                </div>
              )}

              {patternOverlay.rejectionReasons && patternOverlay.rejectionReasons.length > 0 && (
                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-rose-400">Warnings / Rejections</p>
                  {patternOverlay.rejectionReasons.map((r, i) => (
                    <p key={i} className="text-[10px] text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded p-1.5">
                      {r}
                    </p>
                  ))}
                </div>
              )}
            </aside>
          )}
        </div>
      </div>
    </div>
  );
};
