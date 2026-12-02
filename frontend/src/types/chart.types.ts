export type DrawingToolType =
  | 'cursor'
  | 'horizontal_line'
  | 'trendline'
  | 'support_resistance'
  | 'rectangle'
  | 'fibonacci'
  | 'price_marker';

export interface ChartPoint {
  time: number;
  price: number;
}

export interface ChartDrawing {
  id: string;
  type: Exclude<DrawingToolType, 'cursor'>;
  points: ChartPoint[];
  color: string;
  label?: string;
  createdAt: string;
}

export interface ChartViewportAction {
  type: 'zoom_in' | 'zoom_out' | 'reset';
  nonce: number;
}
