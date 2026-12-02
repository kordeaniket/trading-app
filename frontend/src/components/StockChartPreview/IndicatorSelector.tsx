import React, { useState, useMemo } from 'react';
import { SlidersHorizontal, Search, X, Check, Trash2 } from 'lucide-react';
import { INDICATOR_CONFIGS } from '../../services/indicatorService';
import type { IndicatorId } from '../../types/indicator.types';

interface IndicatorSelectorProps {
  activeIndicators: IndicatorId[];
  warnings?: Partial<Record<IndicatorId, string>>;
  onToggle: (id: IndicatorId) => void;
  onClearAll?: () => void;
}

export const IndicatorSelector: React.FC<IndicatorSelectorProps> = ({
  activeIndicators,
  warnings = {},
  onToggle,
  onClearAll
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'all' | 'ma' | 'overlay' | 'oscillator'>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return INDICATOR_CONFIGS.filter((ind) => {
      if (tab !== 'all' && ind.category !== tab) return false;
      if (!q) return true;
      return (
        ind.label.toLowerCase().includes(q) ||
        ind.description.toLowerCase().includes(q) ||
        ind.id.toLowerCase().includes(q)
      );
    });
  }, [search, tab]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 text-[11px] font-semibold transition-colors"
      >
        <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-400" />
        <span>Indicators</span>
        {activeIndicators.length > 0 && (
          <span className="bg-indigo-600 text-white text-[10px] px-1.5 rounded-full tabular-nums">
            {activeIndicators.length}
          </span>
        )}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[90] bg-black/65 backdrop-blur-xs flex items-center justify-center p-3"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-[#111827] border border-slate-700 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Dialog Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-white">Indicators &amp; Technicals</h3>
                <p className="text-[11px] text-slate-400">
                  {activeIndicators.length} active · Click any indicator to toggle on chart
                </p>
              </div>
              <div className="flex items-center gap-2">
                {onClearAll && activeIndicators.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearAll}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-[11px] font-semibold"
                  >
                    <Trash2 className="w-3 h-3" /> Clear All
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Search & Category Tabs */}
            <div className="px-4 py-2.5 border-b border-slate-800 space-y-2 bg-[#0b101b]">
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search indicators (EMA, SMA, Bollinger, RSI, MACD, Supertrend, ADX...)"
                  className="w-full pl-9 pr-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center gap-1 overflow-x-auto">
                {[
                  { id: 'all', label: `All (${INDICATOR_CONFIGS.length})` },
                  { id: 'ma', label: 'Moving Averages' },
                  { id: 'overlay', label: 'Overlays' },
                  { id: 'oscillator', label: 'Oscillators & Vol' }
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id as typeof tab)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      tab === t.id
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Indicator List */}
            <div className="p-2.5 overflow-y-auto space-y-1 flex-1">
              {filtered.length === 0 ? (
                <p className="text-center text-xs text-slate-400 py-8">No indicators match "{search}".</p>
              ) : (
                filtered.map((ind) => {
                  const active = activeIndicators.includes(ind.id);
                  const warn = warnings[ind.id];
                  return (
                    <button
                      key={ind.id}
                      type="button"
                      onClick={() => onToggle(ind.id)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition-colors border ${
                        active
                          ? 'bg-indigo-600/20 border-indigo-500/40 text-white'
                          : 'bg-slate-900/50 border-slate-800/80 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 pr-3">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: ind.color }}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold">{ind.label}</span>
                            {warn && (
                              <span className="text-[10px] text-amber-400 font-medium">({warn})</span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-400 truncate">{ind.description}</p>
                        </div>
                      </div>
                      <div
                        className={`w-5 h-5 rounded flex items-center justify-center shrink-0 border ${
                          active
                            ? 'bg-indigo-600 border-indigo-500 text-white'
                            : 'bg-slate-900 border-slate-700 text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
