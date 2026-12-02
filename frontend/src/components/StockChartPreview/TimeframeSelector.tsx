import React from 'react';
import type { ChartTimeframe, TimeframeSupportInfo } from '../../types/market.types';

const DEFAULT_TIMEFRAMES: TimeframeSupportInfo[] = [
  { timeframe: '1m', label: '1m', supported: true },
  { timeframe: '3m', label: '3m', supported: false, reason: '3m interval not supported by Yahoo Finance' },
  { timeframe: '5m', label: '5m', supported: true },
  { timeframe: '15m', label: '15m', supported: true },
  { timeframe: '30m', label: '30m', supported: true },
  { timeframe: '1h', label: '1h', supported: true },
  { timeframe: '4h', label: '4h', supported: false, reason: '4h interval not natively provided by Yahoo Finance' },
  { timeframe: '1d', label: '1D', supported: true },
  { timeframe: '1wk', label: '1W', supported: true },
  { timeframe: '1mo', label: '1M', supported: true }
];

interface TimeframeSelectorProps {
  selected: ChartTimeframe;
  supportedTimeframes?: TimeframeSupportInfo[];
  onSelect: (tf: ChartTimeframe) => void;
}

export const TimeframeSelector: React.FC<TimeframeSelectorProps> = ({
  selected,
  supportedTimeframes,
  onSelect
}) => {
  const list = supportedTimeframes && supportedTimeframes.length > 0 ? supportedTimeframes : DEFAULT_TIMEFRAMES;

  return (
    <div className="flex items-center bg-slate-900/90 p-0.5 rounded-lg border border-slate-800 overflow-x-auto">
      {list.map((item) => {
        const isActive = selected === item.timeframe;
        return (
          <button
            key={item.timeframe}
            type="button"
            onClick={() => onSelect(item.timeframe)}
            title={item.supported ? item.label : item.reason || 'Unavailable for this provider'}
            className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
              isActive
                ? 'bg-indigo-600 text-white'
                : item.supported
                  ? 'text-slate-300 hover:text-white hover:bg-slate-800'
                  : 'text-slate-600 hover:text-slate-400 line-through'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
};
