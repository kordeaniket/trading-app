import React from 'react';
import { Activity } from 'lucide-react';

interface ChartLoadingProps {
  symbol: string;
  timeframe: string;
}

export const ChartLoading: React.FC<ChartLoadingProps> = ({ symbol, timeframe }) => {
  return (
    <div className="flex flex-col items-center justify-center h-[420px] bg-[#0b0f19] text-slate-300 rounded-lg border border-slate-800/80">
      <Activity className="w-7 h-7 text-indigo-400 animate-spin mb-2.5" />
      <p className="text-sm font-semibold text-white">Loading {symbol} ({timeframe})</p>
      <p className="text-xs text-slate-400 mt-0.5">Fetching historical OHLCV candles...</p>
    </div>
  );
};
