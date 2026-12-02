import React from 'react';
import {
  MousePointer,
  Minus,
  SeparatorVertical,
  TrendingUp,
  MoveUpRight,
  Columns2,
  Layers,
  Square,
  GitCommitHorizontal,
  ArrowUpSquare,
  ArrowDownSquare,
  Ruler,
  Type,
  MapPin,
  Magnet,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Undo2,
  Trash2
} from 'lucide-react';
import type { DrawingToolType } from '../../types/chart.types';

interface DrawingToolbarProps {
  activeTool: DrawingToolType;
  drawingCount: number;
  magnetMode?: boolean;
  lockDrawings?: boolean;
  showDrawings?: boolean;
  onSelectTool: (tool: DrawingToolType) => void;
  onToggleMagnet?: () => void;
  onToggleLock?: () => void;
  onToggleShow?: () => void;
  onRemoveLast: () => void;
  onClearAll: () => void;
}

const TOOLS: { id: DrawingToolType; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'cursor', label: 'Crosshair / Pan', icon: MousePointer },
  { id: 'horizontal_line', label: 'Horizontal Line', icon: Minus },
  { id: 'vertical_line', label: 'Vertical Line', icon: SeparatorVertical },
  { id: 'trendline', label: 'Trendline (2 clicks)', icon: TrendingUp },
  { id: 'ray', label: 'Trend Ray (2 clicks)', icon: MoveUpRight },
  { id: 'channel', label: 'Parallel Channel (2 clicks)', icon: Columns2 },
  { id: 'support_resistance', label: 'Support / Resistance Zone', icon: Layers },
  { id: 'rectangle', label: 'Rectangle (2 clicks)', icon: Square },
  { id: 'fibonacci', label: 'Fibonacci Retracement (2 clicks)', icon: GitCommitHorizontal },
  { id: 'long_position', label: 'Long Position R:R (2 clicks)', icon: ArrowUpSquare },
  { id: 'short_position', label: 'Short Position R:R (2 clicks)', icon: ArrowDownSquare },
  { id: 'measure', label: 'Measure Price / % (2 clicks)', icon: Ruler },
  { id: 'text_note', label: 'Text Annotation', icon: Type },
  { id: 'price_marker', label: 'Price Marker', icon: MapPin }
];

export const DrawingToolbar: React.FC<DrawingToolbarProps> = ({
  activeTool,
  drawingCount,
  magnetMode = false,
  lockDrawings = false,
  showDrawings = true,
  onSelectTool,
  onToggleMagnet,
  onToggleLock,
  onToggleShow,
  onRemoveLast,
  onClearAll
}) => {
  return (
    <div className="flex flex-col items-center gap-0.5 p-1 bg-[#0f1624] border-r border-slate-800 shrink-0 overflow-y-auto">
      {TOOLS.map((tool) => {
        const Icon = tool.icon;
        const isActive = activeTool === tool.id;
        return (
          <button
            key={tool.id}
            type="button"
            title={tool.label}
            onClick={() => onSelectTool(tool.id)}
            className={`p-1.5 rounded-md transition-colors ${isActive
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
          >
            <Icon className="w-3.5 h-3.5" />
          </button>
        );
      })}

      <div className="w-5 border-t border-slate-800 my-0.5" />

      {onToggleMagnet && (
        <button
          type="button"
          title={magnetMode ? 'Magnet Snap: ON' : 'Magnet Snap: OFF'}
          onClick={onToggleMagnet}
          className={`p-1.5 rounded-md transition-colors ${magnetMode ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
        >
          <Magnet className="w-3.5 h-3.5" />
        </button>
      )}

      {onToggleLock && (
        <button
          type="button"
          title={lockDrawings ? 'Unlock Drawings' : 'Lock Drawings'}
          onClick={onToggleLock}
          className={`p-1.5 rounded-md transition-colors ${lockDrawings ? 'bg-indigo-500/20 text-indigo-300' : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
        >
          {lockDrawings ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
        </button>
      )}

      {onToggleShow && (
        <button
          type="button"
          title={showDrawings ? 'Hide Drawings' : 'Show Drawings'}
          onClick={onToggleShow}
          className={`p-1.5 rounded-md transition-colors ${!showDrawings ? 'bg-rose-500/20 text-rose-300' : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
        >
          {showDrawings ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
        </button>
      )}

      <button
        type="button"
        title="Remove Last Drawing"
        disabled={drawingCount === 0}
        onClick={onRemoveLast}
        className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 transition-colors"
      >
        <Undo2 className="w-3.5 h-3.5" />
      </button>

      <button
        type="button"
        title="Clear All Drawings"
        disabled={drawingCount === 0}
        onClick={onClearAll}
        className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-slate-800 disabled:opacity-30 transition-colors"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
