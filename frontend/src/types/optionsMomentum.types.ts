export interface OptionContractSelection {
  strike: number;
  expiry: string;
  type: 'CE' | 'PE';
  moneyness: 'ATM' | '1-ITM';
  ltp: number;
  changePct: number;
  volume: number;
  volumeChangePct: number;
  oi: number;
  oiChange: number;
  iv: number;
  delta: number;
  bid: number;
  ask: number;
  spreadPct: number;
}

export interface FuturesOISnapshot {
  futuresPrice: number;
  futuresVolume: number;
  openInterest: number;
  oiChangePct: number;
  buildupType: 'LONG_BUILDUP' | 'SHORT_BUILDUP' | 'SHORT_COVERING' | 'LONG_UNWINDING' | 'NEUTRAL';
  isSimulated?: boolean;
}

export interface OptionChainStrikeRow {
  strike: number;
  ce: {
    ltp: number;
    changePct: number;
    volume: number;
    volumeChangePct: number;
    oi: number;
    oiChange: number;
    iv: number;
    delta: number;
    bid: number;
    ask: number;
  };
  pe: {
    ltp: number;
    changePct: number;
    volume: number;
    volumeChangePct: number;
    oi: number;
    oiChange: number;
    iv: number;
    delta: number;
    bid: number;
    ask: number;
  };
}

export interface OptionChainSnapshot {
  symbol: string;
  spotPrice: number;
  atmStrike: number;
  strikeStep: number;
  lotSize: number;
  expiry: string;
  pcr: number;
  isSimulated?: boolean;
  strikes: OptionContractSelection | OptionChainStrikeRow[];
}

export interface MomentumSignal {
  symbol: string;
  direction: 'CE' | 'PE';
  category: 'STRONG_MOMENTUM' | 'WATCHLIST' | 'NO_TRADE';
  momentumScore: number;
  timestamp: string;
  underlyingPrice: number;
  underlyingSL: number;
  underlyingT1: number;
  underlyingT2: number;
  riskRewardRatio: string;
  optionContract: OptionContractSelection | null;
  optionEntry: number;
  optionSL: number;
  optionT1: number;
  optionT2: number;
  trailingSLRule: string;
  suggestedLots: number;
  lotSize: number;
  indicators: {
    rvol: number;
    volSpikeRatio: number;
    vwap: number;
    ema9: number | null;
    ema20: number | null;
    ema50: number | null;
    rsi14: number;
    atr14: number;
    adx14: number;
    mfi14: number;
    obvRising: boolean;
  };
  futures: FuturesOISnapshot;
  pcr: number;
  scoreBreakdown: { label: string; score: number; max: number }[];
  alertsTriggered: string[];
}

export interface MomentumAlert {
  id: string;
  symbol: string;
  direction: 'CE' | 'PE';
  score: number;
  rvol: number;
  messages: string[];
  timestamp: string;
}

export interface PaperTradeEntry {
  id: string;
  symbol: string;
  direction: 'CE' | 'PE';
  strike: number;
  expiry: string;
  entryPrice: number;
  stopLoss: number;
  target1: number;
  lots: number;
  lotSize: number;
  status: 'OPEN' | 'CLOSED_WIN' | 'CLOSED_LOSS';
  exitPrice?: number;
  pnl?: number;
  openedAt: string;
}

export interface RiskConfig {
  capital: number;
  riskPerTradePct: number;
  maxDailyLossPct: number;
  maxTrades: number;
  maxOpenPositions: number;
}
