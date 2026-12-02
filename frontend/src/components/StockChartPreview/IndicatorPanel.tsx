import React, { useEffect, useRef } from 'react';
import {
  createChart,
  ColorType,
  CrosshairMode,
  LineSeries,
  HistogramSeries,
  type IChartApi,
  type Time
} from 'lightweight-charts';
import type { CalculatedIndicators, IndicatorId } from '../../types/indicator.types';

interface IndicatorPanelProps {
  indicatorId: Extract<IndicatorId, 'rsi14' | 'macd' | 'atr14'>;
  indicators: CalculatedIndicators;
}

const PANEL_META: Record<
  Extract<IndicatorId, 'rsi14' | 'macd' | 'atr14'>,
  { title: string; color: string }
> = {
  rsi14: { title: 'RSI (14)', color: '#8b5cf6' },
  macd: { title: 'MACD (12, 26, 9)', color: '#3b82f6' },
  atr14: { title: 'ATR (14)', color: '#f43f5e' }
};

export const IndicatorPanel: React.FC<IndicatorPanelProps> = ({ indicatorId, indicators }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);

  const meta = PANEL_META[indicatorId];
  const warning = indicators.warnings[indicatorId];

  useEffect(() => {
    const container = containerRef.current;
    if (!container || warning) return;

    const chart = createChart(container, {
      width: container.clientWidth,
      height: 120,
      layout: {
        background: { type: ColorType.Solid, color: '#0b0f19' },
        textColor: '#94a3b8',
        fontSize: 11
      },
      grid: {
        vertLines: { color: '#1e293b' },
        horzLines: { color: '#1e293b' }
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: '#1e293b' },
      timeScale: {
        borderColor: '#1e293b',
        timeVisible: true,
        secondsVisible: false
      }
    });

    chartRef.current = chart;

    if (indicatorId === 'rsi14' && indicators.rsi14.length > 0) {
      const rsiSeries = chart.addSeries(LineSeries, {
        color: '#8b5cf6',
        lineWidth: 2,
        priceLineVisible: false
      });
      rsiSeries.setData(indicators.rsi14.map(p => ({ time: p.time as Time, value: p.value })));
      rsiSeries.createPriceLine({ price: 70, color: '#ef4444', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: 'OB' });
      rsiSeries.createPriceLine({ price: 30, color: '#10b981', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: 'OS' });
    } else if (indicatorId === 'macd' && indicators.macd.length > 0) {
      const histSeries = chart.addSeries(HistogramSeries, { priceLineVisible: false });
      histSeries.setData(
        indicators.macd.map(p => ({
          time: p.time as Time,
          value: p.histogram,
          color: p.histogram >= 0 ? 'rgba(16, 185, 129, 0.55)' : 'rgba(244, 63, 94, 0.55)'
        }))
      );
      const macdLine = chart.addSeries(LineSeries, { color: '#3b82f6', lineWidth: 2, priceLineVisible: false });
      macdLine.setData(indicators.macd.map(p => ({ time: p.time as Time, value: p.macd })));
      const sigLine = chart.addSeries(LineSeries, { color: '#f59e0b', lineWidth: 1, priceLineVisible: false });
      sigLine.setData(indicators.macd.map(p => ({ time: p.time as Time, value: p.signal })));
    } else if (indicatorId === 'atr14' && indicators.atr14.length > 0) {
      const atrSeries = chart.addSeries(LineSeries, {
        color: '#f43f5e',
        lineWidth: 2,
        priceLineVisible: false
      });
      atrSeries.setData(indicators.atr14.map(p => ({ time: p.time as Time, value: p.value })));
    }

    chart.timeScale().fitContent();

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        chart.applyOptions({ width: Math.floor(entry.contentRect.width) });
      }
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, [indicatorId, indicators, warning]);

  return (
    <div className="bg-[#0b0f19] border-t border-slate-800">
      <div className="flex items-center justify-between px-3 py-1 bg-[#0f1624] border-b border-slate-800/70">
        <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: meta.color }} />
          {meta.title}
        </span>
        {warning && <span className="text-[10px] text-amber-400">{warning}</span>}
      </div>
      {warning ? (
        <div className="h-[80px] flex items-center justify-center text-xs text-slate-500">
          {warning}
        </div>
      ) : (
        <div ref={containerRef} className="w-full h-[120px]" />
      )}
    </div>
  );
};
