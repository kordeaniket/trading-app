import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  createChart,
  ColorType,
  CrosshairMode,
  PriceScaleMode as LWPriceScaleMode,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  AreaSeries,
  BarSeries,
  type IChartApi,
  type ISeriesApi,
  type Time
} from 'lightweight-charts';
import { INDICATOR_CONFIGS } from '../../services/indicatorService';
import type { OHLCVCandle } from '../../types/market.types';
import type { CalculatedIndicators, IndicatorId } from '../../types/indicator.types';
import type {
  ChartDrawing,
  ChartPoint,
  ChartStyleType,
  ChartViewportAction,
  DrawingToolType,
  PatternOverlayData,
  PriceAlertItem,
  PriceScaleMode
} from '../../types/chart.types';

interface StockChartProps {
  candles: OHLCVCandle[];
  indicators: CalculatedIndicators;
  activeIndicators: IndicatorId[];
  chartStyle?: ChartStyleType;
  priceScaleMode?: PriceScaleMode;
  activeTool: DrawingToolType;
  drawings: ChartDrawing[];
  showDrawings?: boolean;
  lockDrawings?: boolean;
  magnetMode?: boolean;
  alerts?: PriceAlertItem[];
  compareData?: { symbol: string; candles: OHLCVCandle[] } | null;
  viewportAction: ChartViewportAction | null;
  screenshotNonce?: number;
  patternOverlay?: PatternOverlayData | null;
  currency?: string;
  height?: number;
  onAddDrawing: (drawing: ChartDrawing) => void;
  onToggleIndicator?: (id: IndicatorId) => void;
}

interface HoverOHLCV {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];

function computeHeikinAshi(candles: OHLCVCandle[]): OHLCVCandle[] {
  if (candles.length === 0) return [];
  const out: OHLCVCandle[] = [];
  let prevOpen = (candles[0].open + candles[0].close) / 2;
  let prevClose = (candles[0].open + candles[0].high + candles[0].low + candles[0].close) / 4;

  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const haClose = (c.open + c.high + c.low + c.close) / 4;
    const haOpen = i === 0 ? prevOpen : (prevOpen + prevClose) / 2;
    const haHigh = Math.max(c.high, haOpen, haClose);
    const haLow = Math.min(c.low, haOpen, haClose);
    out.push({
      time: c.time,
      open: Number(haOpen.toFixed(2)),
      high: Number(haHigh.toFixed(2)),
      low: Number(haLow.toFixed(2)),
      close: Number(haClose.toFixed(2)),
      volume: c.volume
    });
    prevOpen = haOpen;
    prevClose = haClose;
  }
  return out;
}

export const StockChart: React.FC<StockChartProps> = ({
  candles,
  indicators,
  activeIndicators,
  chartStyle = 'candles',
  priceScaleMode = 'normal',
  activeTool,
  drawings,
  showDrawings = true,
  lockDrawings = false,
  magnetMode = false,
  alerts = [],
  compareData = null,
  viewportAction,
  screenshotNonce = 0,
  patternOverlay,
  currency = 'INR',
  height = 440,
  onAddDrawing,
  onToggleIndicator
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mainSeriesRef = useRef<ISeriesApi<any> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const compareSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const overlaySeriesRef = useRef<Map<string, ISeriesApi<'Line'>>>(new Map());

  const [hoverData, setHoverData] = useState<HoverOHLCV | null>(null);
  const [pendingPoint, setPendingPoint] = useState<ChartPoint | null>(null);
  const [svgTick, setSvgTick] = useState(0);

  const currencySymbol = currency === 'INR' ? '₹' : '$';

  const displayCandles = useMemo(
    () => (chartStyle === 'heikin_ashi' ? computeHeikinAshi(candles) : candles),
    [candles, chartStyle]
  );

  useEffect(() => {
    setPendingPoint(null);
  }, [activeTool]);

  // Initialize main chart instance when height or chartStyle changes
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

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let mainSeries: ISeriesApi<any>;
    if (chartStyle === 'line') {
      mainSeries = chart.addSeries(LineSeries, {
        color: '#38bdf8',
        lineWidth: 2
      });
    } else if (chartStyle === 'area') {
      mainSeries = chart.addSeries(AreaSeries, {
        lineColor: '#38bdf8',
        topColor: 'rgba(56, 189, 248, 0.28)',
        bottomColor: 'rgba(56, 189, 248, 0.02)',
        lineWidth: 2
      });
    } else if (chartStyle === 'bars') {
      mainSeries = chart.addSeries(BarSeries, {
        upColor: '#10b981',
        downColor: '#f43f5e'
      });
    } else if (chartStyle === 'hollow') {
      mainSeries = chart.addSeries(CandlestickSeries, {
        upColor: 'transparent',
        downColor: '#f43f5e',
        borderUpColor: '#10b981',
        borderDownColor: '#f43f5e',
        wickUpColor: '#10b981',
        wickDownColor: '#f43f5e'
      });
    } else {
      mainSeries = chart.addSeries(CandlestickSeries, {
        upColor: '#10b981',
        downColor: '#f43f5e',
        borderVisible: false,
        wickUpColor: '#10b981',
        wickDownColor: '#f43f5e'
      });
    }

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume'
    });

    chart.priceScale('volume').applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 }
    });

    chartRef.current = chart;
    mainSeriesRef.current = mainSeries;
    volumeSeriesRef.current = volumeSeries;

    const triggerOverlaySync = () => setSvgTick(t => t + 1);
    chart.timeScale().subscribeVisibleLogicalRangeChange(triggerOverlaySync);

    chart.subscribeCrosshairMove((param) => {
      if (!param.time || !param.seriesData) {
        setHoverData(null);
        return;
      }
      const cData = param.seriesData.get(mainSeries) as { open?: number; high?: number; low?: number; close?: number; value?: number } | undefined;
      const vData = param.seriesData.get(volumeSeries) as { value?: number } | undefined;
      if (cData) {
        const closeVal = cData.close ?? cData.value;
        if (closeVal !== undefined) {
          setHoverData({
            open: cData.open ?? closeVal,
            high: cData.high ?? closeVal,
            low: cData.low ?? closeVal,
            close: closeVal,
            volume: vData?.value ?? 0
          });
        }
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
      compareSeriesRef.current = null;
      chart.remove();
      chartRef.current = null;
      mainSeriesRef.current = null;
      volumeSeriesRef.current = null;
    };
  }, [height, chartStyle]);

  // Apply price scale mode (normal / logarithmic / percentage)
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const modeMap: Record<PriceScaleMode, LWPriceScaleMode> = {
      normal: LWPriceScaleMode.Normal,
      logarithmic: LWPriceScaleMode.Logarithmic,
      percentage: LWPriceScaleMode.Percentage
    };
    chart.priceScale('right').applyOptions({
      mode: modeMap[priceScaleMode]
    });
    setSvgTick(t => t + 1);
  }, [priceScaleMode]);

  // Update candle & volume data
  useEffect(() => {
    const mainSeries = mainSeriesRef.current;
    const volumeSeries = volumeSeriesRef.current;
    const chart = chartRef.current;
    if (!mainSeries || !volumeSeries || !chart) return;

    if (chartStyle === 'line' || chartStyle === 'area') {
      mainSeries.setData(
        displayCandles.map(c => ({
          time: c.time as Time,
          value: c.close
        }))
      );
    } else {
      mainSeries.setData(
        displayCandles.map(c => ({
          time: c.time as Time,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close
        }))
      );
    }

    volumeSeries.setData(
      displayCandles.map(c => ({
        time: c.time as Time,
        value: c.volume,
        color: c.close >= c.open ? 'rgba(16, 185, 129, 0.35)' : 'rgba(244, 63, 94, 0.35)'
      }))
    );

    chart.timeScale().fitContent();
    setSvgTick(t => t + 1);
  }, [displayCandles, chartStyle]);

  // Sync comparison symbol overlay
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    if (compareSeriesRef.current) {
      try {
        chart.removeSeries(compareSeriesRef.current);
      } catch {
        // Ignore
      }
      compareSeriesRef.current = null;
    }

    if (compareData && compareData.candles.length > 0 && displayCandles.length > 0) {
      const series = chart.addSeries(LineSeries, {
        color: '#f59e0b',
        lineWidth: 2,
        priceScaleId: 'right',
        title: compareData.symbol
      });
      series.setData(compareData.candles.map(c => ({ time: c.time as Time, value: c.close })));
      compareSeriesRef.current = series;
    }
  }, [compareData, displayCandles]);

  // Sync overlay indicator series without re-creating chart
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    overlaySeriesRef.current.forEach((series) => {
      try {
        chart.removeSeries(series);
      } catch {
        // Ignore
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
        if (cfg) addLine(id, cfg.color, indicators[id], 2);
      }
    }

    if (activeIndicators.includes('bb') && indicators.bb.length > 0) {
      addLine('bb_upper', '#818cf8', indicators.bb.map(p => ({ time: p.time, value: p.upper })), 1);
      addLine('bb_middle', '#6366f1', indicators.bb.map(p => ({ time: p.time, value: p.middle })), 1, 2);
      addLine('bb_lower', '#818cf8', indicators.bb.map(p => ({ time: p.time, value: p.lower })), 1);
    }

    if (activeIndicators.includes('supertrend') && indicators.supertrend.length > 0) {
      const stSeries = chart.addSeries(LineSeries, {
        color: '#10b981',
        lineWidth: 2,
        priceLineVisible: false,
        lastValueVisible: false
      });
      stSeries.setData(
        indicators.supertrend.map(p => ({
          time: p.time as Time,
          value: p.value,
          color: p.direction === 1 ? '#10b981' : '#f43f5e'
        }))
      );
      overlaySeriesRef.current.set('supertrend', stSeries);
    }

    if (activeIndicators.includes('psar') && indicators.psar.length > 0) {
      const psarSeries = chart.addSeries(LineSeries, {
        color: '#f472b6',
        lineWidth: 1,
        lineStyle: 3,
        priceLineVisible: false,
        lastValueVisible: false
      });
      psarSeries.setData(indicators.psar.map(p => ({ time: p.time as Time, value: p.value })));
      overlaySeriesRef.current.set('psar', psarSeries);
    }

    if (activeIndicators.includes('donchian') && indicators.donchian.length > 0) {
      addLine('dc_upper', '#14b8a6', indicators.donchian.map(p => ({ time: p.time, value: p.upper })), 1);
      addLine('dc_middle', '#0d9488', indicators.donchian.map(p => ({ time: p.time, value: p.middle })), 1, 2);
      addLine('dc_lower', '#14b8a6', indicators.donchian.map(p => ({ time: p.time, value: p.lower })), 1);
    }
  }, [activeIndicators, indicators, chartStyle, height]);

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

  // Handle Screenshot Export
  useEffect(() => {
    if (!screenshotNonce || !chartRef.current) return;
    try {
      const canvas = chartRef.current.takeScreenshot();
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `chart-${Date.now()}.png`;
      a.click();
    } catch (err) {
      console.warn('Screenshot failed:', err);
    }
  }, [screenshotNonce]);

  // Magnet helper: snap price to nearest OHLC of clicked candle
  const applyMagnet = useCallback(
    (time: number, rawPrice: number): number => {
      if (!magnetMode || displayCandles.length === 0) return rawPrice;
      let nearest = displayCandles[0];
      let minDist = Math.abs(nearest.time - time);
      for (const c of displayCandles) {
        const d = Math.abs(c.time - time);
        if (d < minDist) {
          minDist = d;
          nearest = c;
        }
      }
      const candidates = [nearest.open, nearest.high, nearest.low, nearest.close];
      let bestPrice = candidates[0];
      let bestDiff = Math.abs(bestPrice - rawPrice);
      for (const p of candidates) {
        const diff = Math.abs(p - rawPrice);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestPrice = p;
        }
      }
      return bestPrice;
    },
    [magnetMode, displayCandles]
  );

  // Handle mouse click for interactive drawings
  const handleOverlayClick = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      if (activeTool === 'cursor' || lockDrawings) return;
      const chart = chartRef.current;
      const mainSeries = mainSeriesRef.current;
      const svg = e.currentTarget;
      if (!chart || !mainSeries || displayCandles.length === 0) return;

      const rect = svg.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const rawPrice = mainSeries.coordinateToPrice(y);
      const timeRaw = chart.timeScale().coordinateToTime(x);
      const time = typeof timeRaw === 'number' ? timeRaw : displayCandles[displayCandles.length - 1].time;
      if (rawPrice === null) return;

      const snappedPrice = applyMagnet(time, rawPrice);
      const clickedPoint: ChartPoint = { time, price: Number(snappedPrice.toFixed(2)) };
      const singleClickTools: DrawingToolType[] = ['horizontal_line', 'vertical_line', 'support_resistance', 'price_marker', 'text_note'];

      if (singleClickTools.includes(activeTool)) {
        let label: string | undefined;
        if (activeTool === 'text_note') {
          const input = window.prompt('Enter chart annotation text:', 'Key Level');
          if (!input) return;
          label = input;
        }
        const colorMap: Record<string, string> = {
          horizontal_line: '#38bdf8',
          vertical_line: '#94a3b8',
          support_resistance: '#f59e0b',
          price_marker: '#a855f7',
          text_note: '#e2e8f0'
        };
        onAddDrawing({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: activeTool as ChartDrawing['type'],
          points: [clickedPoint],
          color: colorMap[activeTool] || '#38bdf8',
          label,
          createdAt: new Date().toISOString()
        });
        return;
      }

      if (!pendingPoint) {
        setPendingPoint(clickedPoint);
      } else {
        const colorMap: Record<string, string> = {
          trendline: '#22c55e',
          ray: '#38bdf8',
          channel: '#a855f7',
          rectangle: '#38bdf8',
          fibonacci: '#eab308',
          long_position: '#10b981',
          short_position: '#f43f5e',
          measure: '#94a3b8'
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
    [activeTool, lockDrawings, displayCandles, applyMagnet, onAddDrawing, pendingPoint]
  );

  const toCoords = (pt: ChartPoint): { x: number; y: number } | null => {
    const chart = chartRef.current;
    const mainSeries = mainSeriesRef.current;
    if (!chart || !mainSeries) return null;
    const x = chart.timeScale().timeToCoordinate(pt.time as Time);
    const y = mainSeries.priceToCoordinate(pt.price);
    if (x === null || y === null) return null;
    return { x, y };
  };

  const lastCandle = displayCandles[displayCandles.length - 1];
  const displayOHLCV: HoverOHLCV | null = hoverData || (lastCandle ? {
    open: lastCandle.open,
    high: lastCandle.high,
    low: lastCandle.low,
    close: lastCandle.close,
    volume: lastCandle.volume
  } : null);

  return (
    <div className="relative w-full bg-[#0b0f19] select-none" style={{ height }}>
      {displayOHLCV && (
        <div className="absolute top-2 left-3 z-20 flex flex-col gap-1 pointer-events-none max-w-[85%]">
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium bg-[#0b0f19]/85 px-2.5 py-1 rounded border border-slate-800/80 tabular-nums">
            <span className="text-slate-400">O <strong className="text-slate-100">{currencySymbol}{displayOHLCV.open.toFixed(2)}</strong></span>
            <span className="text-slate-400">H <strong className="text-emerald-400">{currencySymbol}{displayOHLCV.high.toFixed(2)}</strong></span>
            <span className="text-slate-400">L <strong className="text-rose-400">{currencySymbol}{displayOHLCV.low.toFixed(2)}</strong></span>
            <span className="text-slate-400">C <strong className="text-white">{currencySymbol}{displayOHLCV.close.toFixed(2)}</strong></span>
            <span className="text-slate-400">Vol <strong className="text-indigo-300">{displayOHLCV.volume.toLocaleString()}</strong></span>
            {compareData && (
              <span className="text-amber-300 font-semibold">vs {compareData.symbol}</span>
            )}
          </div>

          {activeIndicators.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 pointer-events-auto">
              {activeIndicators.map((id) => {
                const cfg = INDICATOR_CONFIGS.find(c => c.id === id);
                if (!cfg) return null;
                const warn = indicators.warnings[id];
                let latestVal = '';
                if (!warn) {
                  if ((id === 'bb' || id === 'donchian') && indicators[id].length > 0) {
                    const lastBand = indicators[id][indicators[id].length - 1];
                    latestVal = `${lastBand.upper.toFixed(1)}/${lastBand.lower.toFixed(1)}`;
                  } else if (id === 'supertrend' && indicators.supertrend.length > 0) {
                    latestVal = indicators.supertrend[indicators.supertrend.length - 1].value.toFixed(2);
                  } else if (id === 'macd' && indicators.macd.length > 0) {
                    latestVal = indicators.macd[indicators.macd.length - 1].macd.toFixed(2);
                  } else if (id === 'stoch' && indicators.stoch.length > 0) {
                    const lastS = indicators.stoch[indicators.stoch.length - 1];
                    latestVal = `${lastS.k.toFixed(0)}/${lastS.d.toFixed(0)}`;
                  } else if (id !== 'bb' && id !== 'donchian' && id !== 'supertrend' && id !== 'macd' && id !== 'stoch') {
                    const arr = indicators[id];
                    if (arr && arr.length > 0) latestVal = arr[arr.length - 1].value.toFixed(2);
                  }
                }
                return (
                  <span
                    key={id}
                    title={warn || cfg.description}
                    className="inline-flex items-center gap-1 bg-[#0b0f19]/85 border border-slate-800 px-1.5 py-0.5 rounded text-[10px] text-slate-200 tabular-nums"
                  >
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: cfg.color }} />
                    <span className="font-semibold">{cfg.label}</span>
                    {warn ? (
                      <span className="text-amber-400">(Low data)</span>
                    ) : latestVal ? (
                      <span className="text-slate-400">{latestVal}</span>
                    ) : null}
                    {onToggleIndicator && (
                      <button
                        type="button"
                        onClick={() => onToggleIndicator(id)}
                        className="text-slate-500 hover:text-rose-400 ml-0.5 leading-none"
                      >
                        ×
                      </button>
                    )}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTool !== 'cursor' && !lockDrawings && (
        <div className="absolute top-2 right-16 z-20 text-[10px] font-semibold bg-indigo-600/90 text-white px-2 py-0.5 rounded pointer-events-none">
          {pendingPoint ? 'Click 2nd point to complete' : `Tool: ${activeTool.replace(/_/g, ' ')}`}
        </div>
      )}

      <div ref={containerRef} className="w-full h-full" />

      {/* Interactive SVG Drawing & Pattern Overlay */}
      <svg
        key={svgTick}
        onClick={handleOverlayClick}
        className={`absolute inset-0 w-full h-full z-10 ${
          activeTool === 'cursor' || lockDrawings ? 'pointer-events-none' : 'cursor-crosshair pointer-events-auto'
        }`}
      >
        {/* Price Alert Lines */}
        {alerts.map((al) => {
          const y = mainSeriesRef.current?.priceToCoordinate(al.price);
          if (y === null || y === undefined) return null;
          return (
            <g key={al.id}>
              <line x1="0" y1={y} x2="100%" y2={y} stroke="#f59e0b" strokeWidth={1.5} strokeDasharray="6 3" />
              <text x="10" y={y - 4} fill="#fbbf24" fontSize="9" fontWeight="700">
                ALERT ({al.condition.toUpperCase()}) {currencySymbol}{al.price.toFixed(2)}
              </text>
            </g>
          );
        })}

        {/* User Drawings */}
        {showDrawings && drawings.map((d) => {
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

          if (d.type === 'vertical_line') {
            return (
              <line key={d.id} x1={c1.x} y1="0" x2={c1.x} y2="100%" stroke={d.color} strokeWidth={1.5} strokeDasharray="4 3" />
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

          if (d.type === 'text_note') {
            return (
              <g key={d.id}>
                <rect x={c1.x - 4} y={c1.y - 14} width={(d.label?.length || 6) * 6.5 + 12} height={18} rx={4} fill="#1e293b" stroke="#475569" />
                <text x={c1.x + 2} y={c1.y - 2} fill="#f8fafc" fontSize="10" fontWeight="600">
                  {d.label || 'Note'}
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

          if (d.type === 'ray' && c2) {
            const dx = c2.x - c1.x;
            const dy = c2.y - c1.y;
            const mult = dx !== 0 ? 1500 / Math.abs(dx) : 10;
            return (
              <g key={d.id}>
                <line x1={c1.x} y1={c1.y} x2={c1.x + dx * mult} y2={c1.y + dy * mult} stroke={d.color} strokeWidth={2} />
                <circle cx={c1.x} cy={c1.y} r={3} fill={d.color} />
              </g>
            );
          }

          if (d.type === 'channel' && c2) {
            const offset = 36;
            return (
              <g key={d.id}>
                <line x1={c1.x} y1={c1.y} x2={c2.x} y2={c2.y} stroke={d.color} strokeWidth={1.5} />
                <line x1={c1.x} y1={c1.y + offset} x2={c2.x} y2={c2.y + offset} stroke={d.color} strokeWidth={1.5} strokeDasharray="4 3" />
                <polygon
                  points={`${c1.x},${c1.y} ${c2.x},${c2.y} ${c2.x},${c2.y + offset} ${c1.x},${c1.y + offset}`}
                  fill={d.color}
                  fillOpacity={0.1}
                />
              </g>
            );
          }

          if (d.type === 'rectangle' && c2) {
            const rx = Math.min(c1.x, c2.x);
            const ry = Math.min(c1.y, c2.y);
            return (
              <rect
                key={d.id}
                x={rx}
                y={ry}
                width={Math.abs(c2.x - c1.x)}
                height={Math.abs(c2.y - c1.y)}
                fill={d.color}
                fillOpacity={0.12}
                stroke={d.color}
                strokeWidth={1.5}
              />
            );
          }

          if (d.type === 'measure' && c2 && p2) {
            const rx = Math.min(c1.x, c2.x);
            const ry = Math.min(c1.y, c2.y);
            const rw = Math.abs(c2.x - c1.x);
            const rh = Math.abs(c2.y - c1.y);
            const diff = p2.price - p1.price;
            const pct = p1.price !== 0 ? (diff / p1.price) * 100 : 0;
            return (
              <g key={d.id}>
                <rect x={rx} y={ry} width={rw} height={rh} fill="#38bdf8" fillOpacity={0.14} stroke="#38bdf8" strokeDasharray="3 2" />
                <text x={rx + 4} y={ry - 4} fill="#e2e8f0" fontSize="10" fontWeight="700">
                  {diff >= 0 ? '+' : ''}{diff.toFixed(2)} ({pct >= 0 ? '+' : ''}{pct.toFixed(2)}%)
                </text>
              </g>
            );
          }

          if ((d.type === 'long_position' || d.type === 'short_position') && c2 && p2) {
            const isLong = d.type === 'long_position';
            const xLeft = Math.min(c1.x, c2.x);
            const width = Math.max(40, Math.abs(c2.x - c1.x));
            const entryPrice = p1.price;
            const targetPrice = p2.price;
            const reward = Math.abs(targetPrice - entryPrice);
            const risk = reward * 0.5;
            const slPrice = isLong ? entryPrice - risk : entryPrice + risk;
            const slY = mainSeriesRef.current?.priceToCoordinate(slPrice) ?? c1.y + (isLong ? 30 : -30);

            const profitTop = Math.min(c1.y, c2.y);
            const profitH = Math.abs(c2.y - c1.y);
            const lossTop = Math.min(c1.y, slY);
            const lossH = Math.abs(slY - c1.y);

            return (
              <g key={d.id}>
                <rect x={xLeft} y={profitTop} width={width} height={profitH} fill="#10b981" fillOpacity={0.2} stroke="#10b981" strokeWidth={1} />
                <rect x={xLeft} y={lossTop} width={width} height={lossH} fill="#f43f5e" fillOpacity={0.2} stroke="#f43f5e" strokeWidth={1} />
                <text x={xLeft + 4} y={c1.y - 4} fill="#f8fafc" fontSize="9" fontWeight="700">
                  {isLong ? 'LONG' : 'SHORT'} · R:R 2.00
                </text>
              </g>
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
                  const yCoord = mainSeriesRef.current?.priceToCoordinate(lvlPrice);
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

          const hLowY = patternOverlay.handle?.low ? mainSeriesRef.current?.priceToCoordinate(patternOverlay.handle.low) : null;
          const resY = patternOverlay.breakout?.resistance ? mainSeriesRef.current?.priceToCoordinate(patternOverlay.breakout.resistance) : null;
          const entryY = patternOverlay.tradePlan?.entryPrice ? mainSeriesRef.current?.priceToCoordinate(patternOverlay.tradePlan.entryPrice) : null;
          const slY = patternOverlay.tradePlan?.stopLoss ? mainSeriesRef.current?.priceToCoordinate(patternOverlay.tradePlan.stopLoss) : null;
          const t1Y = patternOverlay.tradePlan?.target1 ? mainSeriesRef.current?.priceToCoordinate(patternOverlay.tradePlan.target1) : null;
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
