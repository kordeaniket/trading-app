import React, { useState, useRef, useEffect } from 'react';
import { SlidersHorizontal, ChevronDown, Check } from 'lucide-react';
import { INDICATOR_CONFIGS } from '../../services/indicatorService';
import type { IndicatorId } from '../../types/indicator.types';

interface IndicatorSelectorProps {
  activeIndicators: IndicatorId[];
  warnings?: Partial<Record<IndicatorId, string>>;
  onToggle: (id: IndicatorId) => void;
}

export const IndicatorSelector: React.FC<IndicatorSelectorProps> = ({
  activeIndicators,
  warnings = {},
  onToggle
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const groups: { title: string; items: typeof INDICATOR_CONFIGS }[] = [
    { title: 'Moving Averages', items: INDICATOR_CONFIGS.filter(i => i.category === 'ma') },
    { title: 'Price Overlays', items: INDICATOR_CONFIGS.filter(i => i.category === 'overlay') },
    { title: 'Oscillators / Panels', items: INDICATOR_CONFIGS.filter(i => i.category === 'oscillator') }
  ];

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 text-[11px] font-semibold transition-colors"
      >
        <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-400" />
        <span>Indicators</span>
        {activeIndicators.length > 0 && (
          <span className="bg-indigo-600 text-white text-[10px] px-1.5 rounded-full tabular-nums">
            {activeIndicators.length}
          </span>
        )}
        <ChevronDown className="w-3 h-3 text-slate-400" />
      </button>

      {open && (
        <div className="absolute right-0 mt-1.5 w-64 bg-[#111827] border border-slate-700 rounded-xl shadow-2xl z-50 p-2.5 max-h-80 overflow-y-auto">
          {groups.map((grp) => (
            <div key={grp.title} className="mb-2.5 last:mb-0">
              <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider px-1.5 mb-1">
                {grp.title}
              </p>
              <div className="space-y-0.5">
                {grp.items.map((ind) => {
                  const active = activeIndicators.includes(ind.id);
                  const warn = warnings[ind.id];
                  return (
                    <button
                      key={ind.id}
                      type="button"
                      onClick={() => onToggle(ind.id)}
                      title={warn || ind.description}
                      className={`w-full flex items-center justify-between px-2 py-1.5 rounded-md text-xs transition-colors ${
                        active
                          ? 'bg-indigo-600/20 text-white border border-indigo-500/40'
                          : 'text-slate-300 hover:bg-slate-800 border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: ind.color }}
                        />
                        <span className="truncate">{ind.label}</span>
                        {warn && (
                          <span className="text-[9px] text-amber-400 font-semibold">(Low data)</span>
                        )}
                      </span>
                      {active && <Check className="w-3.5 h-3.5 text-indigo-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
