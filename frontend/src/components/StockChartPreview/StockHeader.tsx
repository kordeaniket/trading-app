import React from 'react';
import { Star, Clock, Database, TrendingUp, TrendingDown, X } from 'lucide-react';
import type { DataQualityType, MarketCode } from '../../types/market.types';

interface StockHeaderProps {
  symbol: string;
  name: string;
  market: MarketCode;
  exchange: string;
  currency: string;
  latestPrice: number | null;
  change: number | null;
  changePercent: number | null;
  provider?: string;
  dataQuality?: DataQualityType;
  lastUpdated?: string;
  inWatchlist: boolean;
  onToggleWatchlist: () => void;
  onClose?: () => void;
}

const DATA_QUALITY_BADGE: Record<DataQualityType, { label: string; cls: string }> = {
  REALTIME: { label: 'Real-Time', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  INTRADAY_DELAYED: { label: 'Delayed Intraday', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  DELAYED: { label: 'Delayed', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  HISTORICAL_EOD: { label: 'Historical / EOD', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' }
};

export const StockHeader: React.FC<StockHeaderProps> = ({
  symbol,
  name,
  market,
  exchange,
  currency,
  latestPrice,
  change,
  changePercent,
  provider = 'Yahoo Finance',
  dataQuality = 'HISTORICAL_EOD',
  lastUpdated,
  inWatchlist,
  onToggleWatchlist,
  onClose
}) => {
  const currencySymbol = currency === 'INR' ? '₹' : '$';
  const isPositive = (change ?? 0) >= 0;
  const badge = DATA_QUALITY_BADGE[dataQuality] || DATA_QUALITY_BADGE.HISTORICAL_EOD;

  const formattedTime = lastUpdated
    ? new Date(lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '--';

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 bg-[#0f1624] border-b border-slate-800 text-slate-100">
      <div className="flex items-center gap-3 min-w-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-bold text-white tracking-tight">{symbol}</h2>
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              {market} · {exchange}
            </span>
            <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${badge.cls}`}>
              {badge.label}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 truncate max-w-xs sm:max-w-md">{name}</p>
        </div>
      </div>

      <div className="flex items-center gap-4 flex-wrap">
        {latestPrice !== null && (
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-lg font-bold text-white">
              {currencySymbol}
              {latestPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            {change !== null && changePercent !== null && (
              <span
                className={`inline-flex items-center gap-0.5 text-xs font-semibold ${
                  isPositive ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {isPositive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                {isPositive ? '+' : ''}
                {change.toFixed(2)} ({isPositive ? '+' : ''}
                {changePercent.toFixed(2)}%)
              </span>
            )}
          </div>
        )}

        <div className="hidden md:flex items-center gap-3 text-[10px] text-slate-400 border-l border-slate-800 pl-3">
          <span className="flex items-center gap-1">
            <Database className="w-3 h-3 text-slate-500" />
            {provider}
          </span>
          <span className="flex items-center gap-1 tabular-nums">
            <Clock className="w-3 h-3 text-slate-500" />
            {formattedTime}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={onToggleWatchlist}
            title={inWatchlist ? 'Remove from Watchlist' : 'Add to Watchlist'}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
              inWatchlist
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/30 hover:bg-amber-500/25'
                : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${inWatchlist ? 'fill-amber-400 text-amber-400' : ''}`} />
            <span className="hidden sm:inline">{inWatchlist ? 'Saved' : 'Watchlist'}</span>
          </button>

          {onClose && (
            <button
              onClick={onClose}
              aria-label="Close Chart Modal"
              className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
