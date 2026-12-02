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

export type SubPanelIndicatorId = Extract<
  IndicatorId,
  'rsi14' | 'macd' | 'atr14' | 'stoch' | 'adx14' | 'cci20' | 'obv'
>;

interface IndicatorPanelProps {
  indicatorId: SubPanelIndicatorId;
  indicators: CalculatedIndicators;
}

const PANEL_META: Record<SubPanelIndicatorId, { title: string; color: string }> = {
  rsi14: { title: 'RSI (14)', color: '#8b5cf6' },
  macd: { title: 'MACD (12, 26, 9)', color: '#3b82f6' },
  atr14: { title: 'ATR (14)', color: '#f43f5e' },
  stoch: { title: 'Stochastic (14, 3, 3)', color: '#0ea5e9' },
  adx14: { title: 'ADX (14)', color: '#f59e0b' },
  cci20: { title: 'CCI (20)', color: '#ec4899' },
  obv: { title: 'On-Balance Volume (OBV)', color: '#10b981' }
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
      height: 115,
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
      const rsiSeries = chart.addSeries(LineSeries, { color: '#8b5cf6', lineWidth: 2, priceLineVisible: false });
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
    } else if (indicatorId === 'stoch' && indicators.stoch.length > 0) {
      const kLine = chart.addSeries(LineSeries, { color: '#0ea5e9', lineWidth: 2, priceLineVisible: false });
      kLine.setData(indicators.stoch.map(p => ({ time: p.time as Time, value: p.k })));
      const dLine = chart.addSeries(LineSeries, { color: '#f59e0b', lineWidth: 1, priceLineVisible: false });
      dLine.setData(indicators.stoch.map(p => ({ time: p.time as Time, value: p.d })));
      kLine.createPriceLine({ price: 80, color: '#ef4444', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: '80' });
      kLine.createPriceLine({ price: 20, color: '#10b981', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: '20' });
    } else if (indicatorId === 'cci20' && indicators.cci20.length > 0) {
      const s = chart.addSeries(LineSeries, { color: '#ec4899', lineWidth: 2, priceLineVisible: false });
      s.setData(indicators.cci20.map(p => ({ time: p.time as Time, value: p.value })));
      s.createPriceLine({ price: 100, color: '#ef4444', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: '+100' });
      s.createPriceLine({ price: -100, color: '#10b981', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: '-100' });
    } else if (indicatorId === 'adx14' && indicators.adx14.length > 0) {
      const s = chart.addSeries(LineSeries, { color: '#f59e0b', lineWidth: 2, priceLineVisible: false });
      s.setData(indicators.adx14.map(p => ({ time: p.time as Time, value: p.value })));
      s.createPriceLine({ price: 25, color: '#38bdf8', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: '25' });
    } else if (indicatorId === 'atr14' && indicators.atr14.length > 0) {
      const s = chart.addSeries(LineSeries, { color: '#f43f5e', lineWidth: 2, priceLineVisible: false });
      s.setData(indicators.atr14.map(p => ({ time: p.time as Time, value: p.value })));
    } else if (indicatorId === 'obv' && indicators.obv.length > 0) {
      const s = chart.addSeries(LineSeries, { color: '#10b981', lineWidth: 2, priceLineVisible: false });
      s.setData(indicators.obv.map(p => ({ time: p.time as Time, value: p.value })));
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
        <div className="h-[70px] flex items-center justify-center text-xs text-slate-500">
          {warning}
        </div>
      ) : (
        <div ref={containerRef} className="w-full h-[115px]" />
      )}
    </div>
  );
};
