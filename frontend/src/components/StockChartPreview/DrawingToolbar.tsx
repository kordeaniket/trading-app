import React from 'react';
import {
  MousePointer,
  Minus,
  TrendingUp,
  Layers,
  Square,
  GitCommitHorizontal,
  MapPin,
  Undo2,
  Trash2
} from 'lucide-react';
import type { DrawingToolType } from '../../types/chart.types';

interface DrawingToolbarProps {
  activeTool: DrawingToolType;
  drawingCount: number;
  onSelectTool: (tool: DrawingToolType) => void;
  onRemoveLast: () => void;
  onClearAll: () => void;
}

const TOOLS: { id: DrawingToolType; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'cursor', label: 'Crosshair / Pan', icon: MousePointer },
  { id: 'horizontal_line', label: 'Horizontal Line', icon: Minus },
  { id: 'trendline', label: 'Trendline (2 clicks)', icon: TrendingUp },
  { id: 'support_resistance', label: 'Support / Resistance Zone', icon: Layers },
  { id: 'rectangle', label: 'Rectangle (2 clicks)', icon: Square },
  { id: 'fibonacci', label: 'Fibonacci Retracement (2 clicks)', icon: GitCommitHorizontal },
  { id: 'price_marker', label: 'Price Marker', icon: MapPin }
];

export const DrawingToolbar: React.FC<DrawingToolbarProps> = ({
  activeTool,
  drawingCount,
  onSelectTool,
  onRemoveLast,
  onClearAll
}) => {
  return (
    <div className="flex flex-col items-center gap-1 p-1.5 bg-[#0f1624] border-r border-slate-800 shrink-0">
      {TOOLS.map((tool) => {
        const Icon = tool.icon;
        const isActive = activeTool === tool.id;
        return (
          <button
            key={tool.id}
            type="button"
            title={tool.label}
            onClick={() => onSelectTool(tool.id)}
            className={`p-1.5 rounded-md transition-colors ${
              isActive
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Icon className="w-4 h-4" />
          </button>
        );
      })}

      <div className="w-5 border-t border-slate-800 my-1" />

      <button
        type="button"
        title="Remove Last Drawing"
        disabled={drawingCount === 0}
        onClick={onRemoveLast}
        className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 transition-colors"
      >
        <Undo2 className="w-4 h-4" />
      </button>

      <button
        type="button"
        title="Clear All Drawings"
        disabled={drawingCount === 0}
        onClick={onClearAll}
        className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-slate-800 disabled:opacity-30 transition-colors"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );
};
