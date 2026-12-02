export type ChartStyleType =
  | 'candles'
  | 'hollow'
  | 'heikin_ashi'
  | 'line'
  | 'area'
  | 'bars';

export type PriceScaleMode = 'normal' | 'logarithmic' | 'percentage';

export type DrawingToolType =
  | 'cursor'
  | 'horizontal_line'
  | 'vertical_line'
  | 'trendline'
  | 'ray'
  | 'channel'
  | 'support_resistance'
  | 'rectangle'
  | 'fibonacci'
  | 'long_position'
  | 'short_position'
  | 'measure'
  | 'text_note'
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

export interface PriceAlertItem {
  id: string;
  symbol: string;
  market: string;
  price: number;
  condition: 'above' | 'below';
  note?: string;
  createdAt: string;
}

export interface ChartViewportAction {
  type: 'zoom_in' | 'zoom_out' | 'reset';
  nonce: number;
}

export interface PatternScoreComponent {
  component: string;
  score: number;
  max: number;
  detail: string;
}

export interface PatternOverlayData {
  status: string;
  qualityScore: number;
  classification: string;
  cup?: {
    leftRimTime: number;
    bottomTime: number;
    rightRimTime: number;
    leftRimPrice: number;
    bottomPrice: number;
    rightRimPrice: number;
    depthPct: number;
    rimDiffPct: number;
    duration: number;
    r2: number;
  };
  handle?: {
    duration: number;
    high: number;
    low: number;
    retracementPct: number;
    position: number;
    contractionRatio: number;
  };
  breakout?: {
    confirmed: boolean;
    resistance: number;
    breakoutTime: number;
    breakoutVolumeRatio: number;
  };
  tradePlan?: {
    entryPrice: number;
    stopLoss: number;
    target1: number;
    target2: number;
    rewardRiskRatio: number;
    quantity: number;
  };
  scoreBreakdown?: PatternScoreComponent[];
  rejectionReasons?: string[];
}
