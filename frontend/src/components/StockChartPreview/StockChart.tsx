import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  createChart,
  ColorType,
  CrosshairMode,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  type IChartApi,
  type ISeriesApi,
  type Time
} from 'lightweight-charts';
import { INDICATOR_CONFIGS } from '../../services/indicatorService';
import type { OHLCVCandle } from '../../types/market.types';
import type { CalculatedIndicators, IndicatorId } from '../../types/indicator.types';
import type { ChartDrawing, ChartPoint, ChartViewportAction, DrawingToolType, PatternOverlayData } from '../../types/chart.types';

interface StockChartProps {
  candles: OHLCVCandle[];
  indicators: CalculatedIndicators;
  activeIndicators: IndicatorId[];
  activeTool: DrawingToolType;
  drawings: ChartDrawing[];
  viewportAction: ChartViewportAction | null;
  patternOverlay?: PatternOverlayData | null;
  currency?: string;
  height?: number;
  onAddDrawing: (drawing: ChartDrawing) => void;
}

interface HoverOHLCV {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];

export const StockChart: React.FC<StockChartProps> = ({
  candles,
  indicators,
  activeIndicators,
  activeTool,
  drawings,
  viewportAction,
  patternOverlay,
  currency = 'INR',
  height = 440,
  onAddDrawing
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const overlaySeriesRef = useRef<Map<string, ISeriesApi<'Line'>>>(new Map());

  const [hoverData, setHoverData] = useState<HoverOHLCV | null>(null);
  const [pendingPoint, setPendingPoint] = useState<ChartPoint | null>(null);
  const [svgTick, setSvgTick] = useState(0);

  const currencySymbol = currency === 'INR' ? '₹' : '$';

  // Reset pending 2-click drawing if tool changes
  useEffect(() => {
    setPendingPoint(null);
  }, [activeTool]);

  // Initialize main chart instance once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const chart = createChart(container, {
      width: container.clientWidth,
      height,
      layout: {
        background: { type: ColorType.Solid, color: '#0b0f19' },
        textColor: '#94a3b8',
        fontSize: 11
      },
      grid: {
        vertLines: { color: '#172033' },
        horzLines: { color: '#172033' }
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: '#475569', labelBackgroundColor: '#1e293b' },
        horzLine: { color: '#475569', labelBackgroundColor: '#1e293b' }
      },
      rightPriceScale: {
        borderColor: '#1e293b',
        scaleMargins: { top: 0.08, bottom: 0.22 }
      },
      timeScale: {
        borderColor: '#1e293b',
        timeVisible: true,
        secondsVisible: false
      },
      handleScroll: true,
      handleScale: true
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#10b981',
      downColor: '#f43f5e',
      borderVisible: false,
      wickUpColor: '#10b981',
      wickDownColor: '#f43f5e'
    });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume'
    });

    chart.priceScale('volume').applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 }
    });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;

    const triggerOverlaySync = () => setSvgTick(t => t + 1);
    chart.timeScale().subscribeVisibleLogicalRangeChange(triggerOverlaySync);

    chart.subscribeCrosshairMove((param) => {
      if (!param.time || !param.seriesData) {
        setHoverData(null);
        return;
      }
      const cData = param.seriesData.get(candleSeries) as { open?: number; high?: number; low?: number; close?: number } | undefined;
      const vData = param.seriesData.get(volumeSeries) as { value?: number } | undefined;
      if (cData && cData.close !== undefined) {
        setHoverData({
          open: cData.open ?? cData.close,
          high: cData.high ?? cData.close,
          low: cData.low ?? cData.close,
          close: cData.close,
          volume: vData?.value ?? 0
        });
      }
    });

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        chart.applyOptions({
          width: Math.floor(entry.contentRect.width),
          height
        });
        setSvgTick(t => t + 1);
      }
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(triggerOverlaySync);
      overlaySeriesRef.current.clear();
      chart.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
    };
  }, [height]);

  // Update candle & volume data
  useEffect(() => {
    const candleSeries = candleSeriesRef.current;
    const volumeSeries = volumeSeriesRef.current;
    const chart = chartRef.current;
    if (!candleSeries || !volumeSeries || !chart) return;

    candleSeries.setData(
      candles.map(c => ({
        time: c.time as Time,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close
      }))
    );

    volumeSeries.setData(
      candles.map(c => ({
        time: c.time as Time,
        value: c.volume,
        color: c.close >= c.open ? 'rgba(16, 185, 129, 0.35)' : 'rgba(244, 63, 94, 0.35)'
      }))
    );

    chart.timeScale().fitContent();
    setSvgTick(t => t + 1);
  }, [candles]);

  // Sync overlay indicator series without re-creating chart
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    // Remove previous overlay series
    overlaySeriesRef.current.forEach((series) => {
      try {
        chart.removeSeries(series);
      } catch {
        // Ignore if already removed
      }
    });
    overlaySeriesRef.current.clear();

    const addLine = (key: string, color: string, data: { time: number; value: number }[], lineWidth: 1 | 2 = 1, lineStyle = 0) => {
      if (data.length === 0) return;
      const series = chart.addSeries(LineSeries, {
        color,
        lineWidth,
        lineStyle,
        priceLineVisible: false,
        lastValueVisible: false
      });
      series.setData(data.map(p => ({ time: p.time as Time, value: p.value })));
      overlaySeriesRef.current.set(key, series);
    };

    const simpleMAIds: ('ema9' | 'ema20' | 'ema50' | 'ema100' | 'ema200' | 'sma20' | 'sma50' | 'sma200' | 'vwap')[] = [
      'ema9', 'ema20', 'ema50', 'ema100', 'ema200', 'sma20', 'sma50', 'sma200', 'vwap'
    ];

    for (const id of simpleMAIds) {
      if (activeIndicators.includes(id)) {
        const cfg = INDICATOR_CONFIGS.find(c => c.id === id);
        if (cfg) {
          addLine(id, cfg.color, indicators[id], 2);
        }
      }
    }

    if (activeIndicators.includes('bb') && indicators.bb.length > 0) {
      addLine('bb_upper', '#818cf8', indicators.bb.map(p => ({ time: p.time, value: p.upper })), 1);
      addLine('bb_middle', '#6366f1', indicators.bb.map(p => ({ time: p.time, value: p.middle })), 1, 2);
      addLine('bb_lower', '#818cf8', indicators.bb.map(p => ({ time: p.time, value: p.lower })), 1);
    }

    if (activeIndicators.includes('supertrend') && indicators.supertrend.length > 0) {
      addLine('supertrend', '#10b981', indicators.supertrend.map(p => ({ time: p.time, value: p.value })), 2);
    }
  }, [activeIndicators, indicators]);

  // Handle Zoom In / Out / Reset
  useEffect(() => {
    if (!viewportAction || !chartRef.current) return;
    const ts = chartRef.current.timeScale();
    if (viewportAction.type === 'reset') {
      ts.fitContent();
      return;
    }
    const range = ts.getVisibleLogicalRange();
    if (!range) return;
    const span = range.to - range.from;
    const delta = span * 0.2;
    if (viewportAction.type === 'zoom_in') {
      ts.setVisibleLogicalRange({ from: range.from + delta / 2, to: range.to - delta / 2 });
    } else {
      ts.setVisibleLogicalRange({ from: range.from - delta / 2, to: range.to + delta / 2 });
    }
  }, [viewportAction]);

  // Handle mouse click for interactive drawings
  const handleOverlayClick = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      if (activeTool === 'cursor') return;
      const chart = chartRef.current;
      const candleSeries = candleSeriesRef.current;
      const svg = e.currentTarget;
      if (!chart || !candleSeries || candles.length === 0) return;

      const rect = svg.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const price = candleSeries.coordinateToPrice(y);
      const timeRaw = chart.timeScale().coordinateToTime(x);
      const time = typeof timeRaw === 'number' ? timeRaw : candles[candles.length - 1].time;
      if (price === null) return;

      const clickedPoint: ChartPoint = { time, price: Number(price.toFixed(2)) };
      const singleClickTools: DrawingToolType[] = ['horizontal_line', 'support_resistance', 'price_marker'];

      if (singleClickTools.includes(activeTool)) {
        const colorMap: Record<string, string> = {
          horizontal_line: '#38bdf8',
          support_resistance: '#f59e0b',
          price_marker: '#a855f7'
        };
        onAddDrawing({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: activeTool as ChartDrawing['type'],
          points: [clickedPoint],
          color: colorMap[activeTool] || '#38bdf8',
          createdAt: new Date().toISOString()
        });
        return;
      }

      if (!pendingPoint) {
        setPendingPoint(clickedPoint);
      } else {
        const colorMap: Record<string, string> = {
          trendline: '#22c55e',
          rectangle: '#38bdf8',
          fibonacci: '#eab308'
        };
        onAddDrawing({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: activeTool as ChartDrawing['type'],
          points: [pendingPoint, clickedPoint],
          color: colorMap[activeTool] || '#22c55e',
          createdAt: new Date().toISOString()
        });
        setPendingPoint(null);
      }
    },
    [activeTool, candles, onAddDrawing, pendingPoint]
  );

  // Convert time/price to pixel coordinates for SVG overlay
  const toCoords = (pt: ChartPoint): { x: number; y: number } | null => {
    const chart = chartRef.current;
    const candleSeries = candleSeriesRef.current;
    if (!chart || !candleSeries) return null;
    const x = chart.timeScale().timeToCoordinate(pt.time as Time);
    const y = candleSeries.priceToCoordinate(pt.price);
    if (x === null || y === null) return null;
    return { x, y };
  };

  const lastCandle = candles[candles.length - 1];
  const displayOHLCV: HoverOHLCV | null = hoverData || (lastCandle ? {
    open: lastCandle.open,
    high: lastCandle.high,
    low: lastCandle.low,
    close: lastCandle.close,
    volume: lastCandle.volume
  } : null);

  return (
    <div className="relative w-full bg-[#0b0f19] select-none" style={{ height }}>
      {/* Live OHLCV Crosshair Readout */}
      {displayOHLCV && (
        <div className="absolute top-2 left-3 z-20 flex flex-wrap items-center gap-3 text-[11px] font-medium bg-[#0b0f19]/85 px-2.5 py-1 rounded border border-slate-800/80 tabular-nums pointer-events-none">
          <span className="text-slate-400">O <strong className="text-slate-100">{currencySymbol}{displayOHLCV.open.toFixed(2)}</strong></span>
          <span className="text-slate-400">H <strong className="text-emerald-400">{currencySymbol}{displayOHLCV.high.toFixed(2)}</strong></span>
          <span className="text-slate-400">L <strong className="text-rose-400">{currencySymbol}{displayOHLCV.low.toFixed(2)}</strong></span>
          <span className="text-slate-400">C <strong className="text-white">{currencySymbol}{displayOHLCV.close.toFixed(2)}</strong></span>
          <span className="text-slate-400">Vol <strong className="text-indigo-300">{displayOHLCV.volume.toLocaleString()}</strong></span>
        </div>
      )}

      {activeTool !== 'cursor' && (
        <div className="absolute top-2 right-16 z-20 text-[10px] font-semibold bg-indigo-600/90 text-white px-2 py-0.5 rounded pointer-events-none">
          {pendingPoint ? 'Click 2nd point to complete' : `Drawing: ${activeTool.replace('_', ' ')}`}
        </div>
      )}

      <div ref={containerRef} className="w-full h-full" />

      {/* Interactive SVG Drawing Overlay */}
      <svg
        key={svgTick}
        onClick={handleOverlayClick}
        className={`absolute inset-0 w-full h-full z-10 ${
          activeTool === 'cursor' ? 'pointer-events-none' : 'cursor-crosshair pointer-events-auto'
        }`}
      >
        {drawings.map((d) => {
          const p1 = d.points[0];
          const p2 = d.points[1];
          const c1 = p1 ? toCoords(p1) : null;
          const c2 = p2 ? toCoords(p2) : null;

          if (!c1) return null;

          if (d.type === 'horizontal_line') {
            return (
              <g key={d.id}>
                <line x1="0" y1={c1.y} x2="100%" y2={c1.y} stroke={d.color} strokeWidth={1.5} strokeDasharray="4 3" />
                <text x="8" y={c1.y - 4} fill={d.color} fontSize="10" fontWeight="600">
                  {currencySymbol}{p1.price.toFixed(2)}
                </text>
              </g>
            );
          }

          if (d.type === 'support_resistance') {
            return (
              <g key={d.id}>
                <rect x="0" y={c1.y - 6} width="100%" height="12" fill={d.color} fillOpacity={0.14} />
                <line x1="0" y1={c1.y} x2="100%" y2={c1.y} stroke={d.color} strokeWidth={1.5} />
                <text x="8" y={c1.y - 8} fill={d.color} fontSize="10" fontWeight="600">
                  S/R {currencySymbol}{p1.price.toFixed(2)}
                </text>
              </g>
            );
          }

          if (d.type === 'price_marker') {
            return (
              <g key={d.id}>
                <circle cx={c1.x} cy={c1.y} r={5} fill={d.color} stroke="#fff" strokeWidth={1.5} />
                <text x={c1.x + 8} y={c1.y + 3} fill="#e2e8f0" fontSize="10" fontWeight="700">
                  {currencySymbol}{p1.price.toFixed(2)}
                </text>
              </g>
            );
          }

          if (d.type === 'trendline' && c2) {
            return (
              <g key={d.id}>
                <line x1={c1.x} y1={c1.y} x2={c2.x} y2={c2.y} stroke={d.color} strokeWidth={2} />
                <circle cx={c1.x} cy={c1.y} r={3} fill={d.color} />
                <circle cx={c2.x} cy={c2.y} r={3} fill={d.color} />
              </g>
            );
          }

          if (d.type === 'rectangle' && c2) {
            const rx = Math.min(c1.x, c2.x);
            const ry = Math.min(c1.y, c2.y);
            const rw = Math.abs(c2.x - c1.x);
            const rh = Math.abs(c2.y - c1.y);
            return (
              <rect
                key={d.id}
                x={rx}
                y={ry}
                width={rw}
                height={rh}
                fill={d.color}
                fillOpacity={0.12}
                stroke={d.color}
                strokeWidth={1.5}
              />
            );
          }

          if (d.type === 'fibonacci' && c2 && p2) {
            const xStart = Math.min(c1.x, c2.x);
            const xEnd = Math.max(c1.x, c2.x);
            const priceDiff = p2.price - p1.price;
            return (
              <g key={d.id}>
                {FIB_LEVELS.map((lvl) => {
                  const lvlPrice = p1.price + priceDiff * lvl;
                  const yCoord = candleSeriesRef.current?.priceToCoordinate(lvlPrice);
                  if (yCoord === null || yCoord === undefined) return null;
                  return (
                    <g key={lvl}>
                      <line x1={xStart} y1={yCoord} x2={xEnd} y2={yCoord} stroke={d.color} strokeWidth={1} strokeDasharray="3 2" />
                      <text x={xStart + 4} y={yCoord - 3} fill={d.color} fontSize="9" fontWeight="600">
                        {(lvl * 100).toFixed(1)}% ({currencySymbol}{lvlPrice.toFixed(1)})
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          }

          return null;
        })}

        {pendingPoint && (() => {
          const c = toCoords(pendingPoint);
          return c ? <circle cx={c.x} cy={c.y} r={4} fill="#6366f1" stroke="#fff" strokeWidth={1.5} /> : null;
        })()}

        {/* Cup & Handle Pattern Visualization Overlay */}
        {patternOverlay?.cup && (() => {
          const cup = patternOverlay.cup;
          const lPt = toCoords({ time: cup.leftRimTime, price: cup.leftRimPrice });
          const bPt = toCoords({ time: cup.bottomTime, price: cup.bottomPrice });
          const rPt = toCoords({ time: cup.rightRimTime, price: cup.rightRimPrice });
          const isFailed = patternOverlay.status === 'Failed Breakout' || patternOverlay.status === 'Invalidated Pattern';
          const isConfirmed = patternOverlay.status === 'Breakout Confirmed' || patternOverlay.status === 'Breakout Retest';
          const strokeColor = isFailed ? '#f43f5e' : isConfirmed ? '#10b981' : '#f59e0b';
          const dash = isConfirmed ? undefined : '5 4';

          const hLowY = patternOverlay.handle?.low ? candleSeriesRef.current?.priceToCoordinate(patternOverlay.handle.low) : null;
          const resY = patternOverlay.breakout?.resistance ? candleSeriesRef.current?.priceToCoordinate(patternOverlay.breakout.resistance) : null;
          const entryY = patternOverlay.tradePlan?.entryPrice ? candleSeriesRef.current?.priceToCoordinate(patternOverlay.tradePlan.entryPrice) : null;
          const slY = patternOverlay.tradePlan?.stopLoss ? candleSeriesRef.current?.priceToCoordinate(patternOverlay.tradePlan.stopLoss) : null;
          const t1Y = patternOverlay.tradePlan?.target1 ? candleSeriesRef.current?.priceToCoordinate(patternOverlay.tradePlan.target1) : null;
          const boPt = patternOverlay.breakout?.confirmed && patternOverlay.breakout.breakoutTime
            ? toCoords({ time: patternOverlay.breakout.breakoutTime, price: patternOverlay.tradePlan?.entryPrice || patternOverlay.breakout.resistance })
            : null;

          return (
            <g>
              {lPt && bPt && rPt && (
                <>
                  <path
                    d={`M ${lPt.x} ${lPt.y} Q ${bPt.x} ${bPt.y + 18} ${rPt.x} ${rPt.y}`}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={2}
                    strokeDasharray={dash}
                  />
                  <circle cx={lPt.x} cy={lPt.y} r={4} fill="#38bdf8" stroke="#fff" strokeWidth={1} />
                  <text x={lPt.x} y={lPt.y - 7} fill="#38bdf8" fontSize="9" fontWeight="700" textAnchor="middle">L-Rim</text>
                  <circle cx={bPt.x} cy={bPt.y} r={4} fill="#eab308" stroke="#fff" strokeWidth={1} />
                  <text x={bPt.x} y={bPt.y + 13} fill="#eab308" fontSize="9" fontWeight="700" textAnchor="middle">Bottom</text>
                  <circle cx={rPt.x} cy={rPt.y} r={4} fill="#38bdf8" stroke="#fff" strokeWidth={1} />
                  <text x={rPt.x} y={rPt.y - 7} fill="#38bdf8" fontSize="9" fontWeight="700" textAnchor="middle">R-Rim</text>
                </>
              )}

              {resY !== null && resY !== undefined && (
                <>
                  <line x1="0" y1={resY} x2="100%" y2={resY} stroke="#38bdf8" strokeWidth={1.5} strokeDasharray="4 3" />
                  <text x="10" y={resY - 4} fill="#38bdf8" fontSize="9" fontWeight="700">Res {currencySymbol}{patternOverlay.breakout?.resistance}</text>
                </>
              )}

              {hLowY !== null && hLowY !== undefined && patternOverlay.handle && patternOverlay.handle.duration > 0 && (
                <>
                  <line x1="0" y1={hLowY} x2="100%" y2={hLowY} stroke="#f59e0b" strokeWidth={1} strokeDasharray="3 3" />
                  <text x="10" y={hLowY + 10} fill="#f59e0b" fontSize="9" fontWeight="600">Handle Low {currencySymbol}{patternOverlay.handle.low}</text>
                </>
              )}

              {entryY !== null && entryY !== undefined && (
                <line x1="65%" y1={entryY} x2="100%" y2={entryY} stroke="#10b981" strokeWidth={1.5} />
              )}
              {slY !== null && slY !== undefined && (
                <>
                  <line x1="65%" y1={slY} x2="100%" y2={slY} stroke="#f43f5e" strokeWidth={1.5} strokeDasharray="3 2" />
                  <text x="66%" y={slY + 10} fill="#f43f5e" fontSize="9" fontWeight="700">SL {currencySymbol}{patternOverlay.tradePlan?.stopLoss}</text>
                </>
              )}
              {t1Y !== null && t1Y !== undefined && (
                <>
                  <line x1="65%" y1={t1Y} x2="100%" y2={t1Y} stroke="#22c55e" strokeWidth={1.5} strokeDasharray="3 2" />
                  <text x="66%" y={t1Y - 4} fill="#22c55e" fontSize="9" fontWeight="700">T1 {currencySymbol}{patternOverlay.tradePlan?.target1}</text>
                </>
              )}
              {boPt && (
                <circle cx={boPt.x} cy={boPt.y} r={6} fill="#10b981" stroke="#fff" strokeWidth={2} />
              )}
            </g>
          );
        })()}
      </svg>
    </div>
  );
};
