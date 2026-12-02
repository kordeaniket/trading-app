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
import type { ChartDrawing, ChartViewportAction, DrawingToolType } from '../../types/chart.types';

interface StockChartModalProps {
  isOpen: boolean;
  initialSymbol: string;
  initialMarket?: MarketCode;
  initialTimeframe?: ChartTimeframe;
  onClose: () => void;
}

export const StockChartModal: React.FC<StockChartModalProps> = ({
  isOpen,
  initialSymbol,
  initialMarket = 'NSE',
  initialTimeframe = '1d',
  onClose
}) => {
  const [symbol, setSymbol] = useState(initialSymbol);
  const [market, setMarket] = useState<MarketCode>(initialMarket);
  const [timeframe, setTimeframe] = useState<ChartTimeframe>(initialTimeframe);
  const [chartData, setChartData] = useState<MarketChartResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeIndicators, setActiveIndicators] = useState<IndicatorId[]>(['ema20', 'ema50', 'rsi14']);
  const [activeTool, setActiveTool] = useState<DrawingToolType>('cursor');
  const [drawings, setDrawings] = useState<ChartDrawing[]>([]);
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

  const showRSI = activeIndicators.includes('rsi14');
  const showMACD = activeIndicators.includes('macd');
  const showATR = activeIndicators.includes('atr14');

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

        <div className="flex flex-1 min-h-0 overflow-y-auto">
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
                  height={400}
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
    </div>
  );
};
