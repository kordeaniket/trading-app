import React, { createContext, useContext, useState, useCallback } from 'react';
import { StockChartModal } from '../components/StockChartPreview/StockChartModal';
import type { ChartTimeframe, MarketCode } from '../types/market.types';

interface ChartPreviewContextValue {
  openChart: (symbol: string, market?: MarketCode, timeframe?: ChartTimeframe) => void;
}

const ChartPreviewContext = createContext<ChartPreviewContextValue>({
  openChart: () => {}
});

export const useChartPreview = () => useContext(ChartPreviewContext);

export const ChartPreviewProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [modalState, setModalState] = useState<{
    isOpen: boolean;
    symbol: string;
    market: MarketCode;
    timeframe: ChartTimeframe;
  }>({
    isOpen: false,
    symbol: 'RELIANCE',
    market: 'NSE',
    timeframe: '1d'
  });

  const openChart = useCallback(
    (symbol: string, market: MarketCode = 'NSE', timeframe: ChartTimeframe = '1d') => {
      const clean = symbol.trim().toUpperCase().replace(/\.(NS|BO)$/i, '');
      setModalState({
        isOpen: true,
        symbol: clean,
        market,
        timeframe
      });
    },
    []
  );

  const closeChart = useCallback(() => {
    setModalState(prev => ({ ...prev, isOpen: false }));
  }, []);

  return (
    <ChartPreviewContext.Provider value={{ openChart }}>
      {children}
      <StockChartModal
        isOpen={modalState.isOpen}
        initialSymbol={modalState.symbol}
        initialMarket={modalState.market}
        initialTimeframe={modalState.timeframe}
        onClose={closeChart}
      />
    </ChartPreviewContext.Provider>
  );
};
