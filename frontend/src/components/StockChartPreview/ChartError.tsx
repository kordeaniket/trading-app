import React from 'react';
import { AlertCircle, RefreshCw, Ban } from 'lucide-react';

interface ChartErrorProps {
  message: string;
  unavailable?: boolean;
  onRetry?: () => void;
}

export const ChartError: React.FC<ChartErrorProps> = ({ message, unavailable, onRetry }) => {
  return (
    <div className="flex flex-col items-center justify-center h-[420px] bg-[#0b0f19] text-slate-300 rounded-lg border border-slate-800/80 p-6 text-center">
      {unavailable ? (
        <Ban className="w-8 h-8 text-amber-400 mb-2.5" />
      ) : (
        <AlertCircle className="w-8 h-8 text-rose-400 mb-2.5" />
      )}
      <h3 className="text-sm font-bold text-white">
        {unavailable ? 'Timeframe Not Available' : 'Unable to Load Chart Data'}
      </h3>
      <p className="text-xs text-slate-400 mt-1 max-w-md leading-relaxed">{message}</p>
      {onRetry && !unavailable && (
        <button
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-3.5 py-1.5 rounded-lg transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </button>
      )}
    </div>
  );
};
