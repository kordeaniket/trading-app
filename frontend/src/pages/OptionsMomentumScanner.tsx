import React, { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import {
  Zap, RefreshCw, Wifi, WifiOff, Bell, TrendingUp, TrendingDown,
  LineChart, Shield, Play, Layers, BookOpen, AlertTriangle
} from 'lucide-react';
import { useChartPreview } from '../context/ChartPreviewContext';
import type {
  MomentumAlert,
  MomentumSignal,
  OptionChainStrikeRow,
  PaperTradeEntry,
  RiskConfig,
  FuturesOISnapshot
} from '../types/optionsMomentum.types';
import type { ChartTimeframe } from '../types/market.types';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
const WS_URL = API_BASE.replace(/^http/, 'ws') + '/ws/options-momentum';
const JOURNAL_KEY = 'options_paper_journal_v1';

const CATEGORY_STYLE: Record<MomentumSignal['category'], string> = {
  STRONG_MOMENTUM: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  WATCHLIST: 'bg-amber-50 text-amber-700 border-amber-200',
  NO_TRADE: 'bg-gray-100 text-gray-500 border-gray-200'
};

export default function OptionsMomentumScanner() {
  const { openChart } = useChartPreview();
  const wsRef = useRef<WebSocket | null>(null);

  const [tab, setTab] = useState<'scanner' | 'chain' | 'alerts' | 'journal' | 'backtest'>('scanner');
  const [filterDir, setFilterDir] = useState<'ALL' | 'ACTIONABLE' | 'CE' | 'PE' | 'RVOL2'>('ALL');
  const [timeframe, setTimeframe] = useState<'1m' | '3m' | '5m' | '15m'>('5m');

  const [risk, setRisk] = useState<RiskConfig>({
    capital: 100000,
    riskPerTradePct: 1.0,
    maxDailyLossPct: 2.0,
    maxTrades: 5,
    maxOpenPositions: 3
  });

  const [wsConnected, setWsConnected] = useState(false);
  const [providerInfo, setProviderInfo] = useState<{ name: string; isSimulatedDerivatives: boolean } | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string>('--');
  const [unavailableMsg, setUnavailableMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [signals, setSignals] = useState<MomentumSignal[]>([]);
  const [alerts, setAlerts] = useState<MomentumAlert[]>([]);
  const [chainsMap, setChainsMap] = useState<Record<string, { futures: FuturesOISnapshot; optionChain: { spotPrice: number; atmStrike: number; expiry: string; pcr: number; isSimulated?: boolean; strikes: OptionChainStrikeRow[] } }>>({});
  const [selectedChainSym, setSelectedChainSym] = useState('NIFTY');

  // Paper Trade Journal
  const [journal, setJournal] = useState<PaperTradeEntry[]>(() => {
    try {
      const raw = localStorage.getItem(JOURNAL_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  // Backtest
  const [btLoading, setBtLoading] = useState(false);
  const [btReport, setBtReport] = useState<{
    totalTrades: number;
    winRate: number;
    profitFactor: number;
    maxDrawdownPct: number;
    avgPnl: number;
    expectancy: number;
    totalNetPnl: number;
    trades: { symbol: string; direction: string; strike: number; entryDate: string; optEntry: number; optExit: number; qty: number; charges: number; netPnl: number; exitReason: string }[];
  } | null>(null);

  const saveJournal = (next: PaperTradeEntry[]) => {
    setJournal(next);
    localStorage.setItem(JOURNAL_KEY, JSON.stringify(next));
  };

  const fetchScan = async () => {
    setLoading(true);
    setUnavailableMsg(null);
    setErrorMsg(null);
    try {
      const res = await axios.get(`${API_BASE}/api/options-momentum/scan`, {
        params: {
          timeframe,
          limit: 25,
          capital: risk.capital,
          riskPct: risk.riskPerTradePct
        }
      });
      if (res.data.status === 'unavailable') {
        setUnavailableMsg(res.data.unavailableReason);
        setSignals([]);
      } else {
        setSignals(res.data.signals || []);
        setChainsMap(res.data.chains || {});
        if (Array.isArray(res.data.alerts) && res.data.alerts.length > 0) {
          setAlerts(prev => [...res.data.alerts, ...prev].slice(0, 40));
        }
      }
      setProviderInfo(res.data.provider || null);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (err: unknown) {
      console.error('Options Momentum scan error:', err);
      const msg = err instanceof Error ? err.message : 'Failed to fetch Options Momentum scan.';
      setErrorMsg(`${msg}. Ensure backend is running/restarted on ${API_BASE}.`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScan();
  }, [timeframe]);

  // WebSocket real-time updates
  useEffect(() => {
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        ws?.send(JSON.stringify({ type: 'SET_TIMEFRAME', timeframe }));
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.provider) setProviderInfo(msg.provider);
          if (msg.type === 'SCAN_UPDATE' && msg.status === 'success') {
            setSignals(msg.signals || []);
            setChainsMap(msg.chains || {});
            setLastUpdated(new Date().toLocaleTimeString());
            if (Array.isArray(msg.alerts) && msg.alerts.length > 0) {
              setAlerts(prev => [...msg.alerts, ...prev].slice(0, 40));
            }
          }
        } catch {
          // Ignore invalid WS packet
        }
      };
      ws.onclose = () => setWsConnected(false);
      ws.onerror = () => setWsConnected(false);
    } catch {
      setWsConnected(false);
    }
    return () => {
      ws?.close();
    };
  }, [timeframe]);

  const filteredSignals = useMemo(() => {
    return signals.filter((s) => {
      if (filterDir === 'ACTIONABLE') return s.momentumScore >= 70;
      if (filterDir === 'CE') return s.direction === 'CE';
      if (filterDir === 'PE') return s.direction === 'PE';
      if (filterDir === 'RVOL2') return s.indicators.rvol >= 2.0;
      return true;
    });
  }, [signals, filterDir]);

  const ceCount = signals.filter(s => s.direction === 'CE' && s.momentumScore >= 70).length;
  const peCount = signals.filter(s => s.direction === 'PE' && s.momentumScore >= 70).length;
  const strongCount = signals.filter(s => s.category === 'STRONG_MOMENTUM').length;
  const rvol2Count = signals.filter(s => s.indicators.rvol >= 2.0).length;

  const openPositions = journal.filter(j => j.status === 'OPEN').length;
  const dailyRealizedPnl = journal.reduce((s, j) => s + (j.pnl || 0), 0);
  const maxDailyLossAmt = -(risk.capital * risk.maxDailyLossPct) / 100;
  const dailyLimitReached = dailyRealizedPnl <= maxDailyLossAmt;

  const handlePaperBuy = (sig: MomentumSignal) => {
    if (!sig.optionContract) return;
    if (dailyLimitReached) {
      window.alert(`Daily max loss limit (${risk.maxDailyLossPct}%) reached. Trading paused.`);
      return;
    }
    if (openPositions >= risk.maxOpenPositions) {
      window.alert(`Max open positions (${risk.maxOpenPositions}) reached.`);
      return;
    }
    const entry: PaperTradeEntry = {
      id: `${Date.now()}`,
      symbol: sig.symbol,
      direction: sig.direction,
      strike: sig.optionContract.strike,
      expiry: sig.optionContract.expiry,
      entryPrice: sig.optionEntry,
      stopLoss: sig.optionSL,
      target1: sig.optionT1,
      lots: sig.suggestedLots,
      lotSize: sig.lotSize,
      status: 'OPEN',
      openedAt: new Date().toLocaleTimeString()
    };
    saveJournal([entry, ...journal]);
    setTab('journal');
  };

  const handleRunBacktest = async () => {
    setBtLoading(true);
    try {
      const res = await axios.post(`${API_BASE}/api/options-momentum/backtest`, {
        timeframe: timeframe === '3m' ? '5m' : timeframe,
        limit: 8,
        minScore: 70,
        initialCapital: risk.capital,
        riskPerTradePct: risk.riskPerTradePct
      });
      setBtReport(res.data);
    } catch (err) {
      console.error('Backtest error:', err);
    } finally {
      setBtLoading(false);
    }
  };

  const activeChain = chainsMap[selectedChainSym];

  return (
    <div className="p-3 md:p-4 max-w-[1600px] mx-auto font-sans text-gray-900">
      {/* Terminal Header */}
      <header className="terminal-header">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600 p-2 rounded-lg shrink-0">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base md:text-lg font-bold text-gray-900 tracking-tight">
                Options Momentum Scanner (NSE F&amp;O)
              </h1>
              <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded border ${
                wsConnected ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}>
                {wsConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                {wsConnected ? 'WS Live' : 'HTTP Polling'}
              </span>
              {providerInfo && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-gray-100 text-gray-700 border border-gray-200">
                  {providerInfo.name}
                </span>
              )}
            </div>
            <p className="text-gray-500 text-[11px]">
              RVOL · VWAP · MFI · OBV · ADX · Futures OI · ATM/1-ITM CE &amp; PE Selection · Updated: {lastUpdated}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-gray-100 p-0.5 rounded-lg border border-gray-200">
            {(['1m', '3m', '5m', '15m'] as const).map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`px-2.5 py-1 rounded-md font-semibold text-[11px] transition-colors ${
                  timeframe === tf ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          <button
            onClick={fetchScan}
            disabled={loading}
            className="flex items-center gap-1.5 bg-gray-900 hover:bg-black text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Scanning...' : 'Scan F&O'}
          </button>
        </div>
      </header>

      {/* Market Overview KPIs + Risk Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 mb-3 tabular-nums">
        <div className="terminal-card p-2.5">
          <p className="text-[10px] text-gray-400 font-semibold uppercase">Strong Signals (85+)</p>
          <p className="text-base font-bold text-indigo-700">{strongCount}</p>
        </div>
        <div className="terminal-card p-2.5">
          <p className="text-[10px] text-gray-400 font-semibold uppercase">CE Bullish</p>
          <p className="text-base font-bold text-emerald-600">{ceCount}</p>
        </div>
        <div className="terminal-card p-2.5">
          <p className="text-[10px] text-gray-400 font-semibold uppercase">PE Bearish</p>
          <p className="text-base font-bold text-rose-600">{peCount}</p>
        </div>
        <div className="terminal-card p-2.5">
          <p className="text-[10px] text-gray-400 font-semibold uppercase">RVOL &ge; 2.0x</p>
          <p className="text-base font-bold text-amber-600">{rvol2Count}</p>
        </div>
        <div className="terminal-card p-2.5">
          <p className="text-[10px] text-gray-400 font-semibold uppercase">Open Paper Pos</p>
          <p className="text-base font-bold text-gray-900">{openPositions} / {risk.maxOpenPositions}</p>
        </div>
        <div className="terminal-card p-2.5">
          <p className="text-[10px] text-gray-400 font-semibold uppercase">Daily Paper P&amp;L</p>
          <p className={`text-base font-bold ${dailyRealizedPnl >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            ₹{dailyRealizedPnl.toFixed(0)}
          </p>
        </div>
      </div>

      {/* Sub-Navigation & Risk Config */}
      <div className="terminal-card px-3 py-2 mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 bg-gray-100 p-0.5 rounded-lg border border-gray-200 overflow-x-auto">
          {[
            { id: 'scanner', label: `Scanner (${signals.length})`, icon: Zap },
            { id: 'chain', label: 'Options Chain & OI', icon: Layers },
            { id: 'alerts', label: `Alerts (${alerts.length})`, icon: Bell },
            { id: 'journal', label: `Paper Journal (${journal.length})`, icon: BookOpen },
            { id: 'backtest', label: 'Backtest Report', icon: Play }
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                tab === t.id ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <t.icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="font-semibold text-gray-500 flex items-center gap-1">
            <Shield className="w-3.5 h-3.5 text-indigo-600" /> Risk:
          </span>
          <label className="flex items-center gap-1">
            Cap:
            <input
              type="number"
              value={risk.capital}
              onChange={(e) => setRisk(r => ({ ...r, capital: Number(e.target.value) || 100000 }))}
              className="w-20 px-1.5 py-0.5 border border-gray-200 rounded bg-gray-50 font-semibold tabular-nums"
            />
          </label>
          <label className="flex items-center gap-1">
            Risk%:
            <input
              type="number"
              step="0.25"
              value={risk.riskPerTradePct}
              onChange={(e) => setRisk(r => ({ ...r, riskPerTradePct: Number(e.target.value) || 1 }))}
              className="w-12 px-1.5 py-0.5 border border-gray-200 rounded bg-gray-50 font-semibold tabular-nums"
            />
          </label>
          <label className="flex items-center gap-1">
            MaxLoss%:
            <input
              type="number"
              step="0.5"
              value={risk.maxDailyLossPct}
              onChange={(e) => setRisk(r => ({ ...r, maxDailyLossPct: Number(e.target.value) || 2 }))}
              className="w-12 px-1.5 py-0.5 border border-gray-200 rounded bg-gray-50 font-semibold tabular-nums"
            />
          </label>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-rose-50 text-rose-700 px-3.5 py-2.5 rounded-lg mb-3 border border-rose-200 text-xs font-medium flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {unavailableMsg && (
        <div className="bg-amber-50 text-amber-800 px-3.5 py-2.5 rounded-lg mb-3 border border-amber-200 text-xs font-medium flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{unavailableMsg}</span>
        </div>
      )}

      {/* TAB 1: MOMENTUM SCANNER */}
      {tab === 'scanner' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'ALL', label: `All Scanned (${signals.length})` },
              { id: 'ACTIONABLE', label: `Actionable 70+ (${signals.filter(s => s.momentumScore >= 70).length})` },
              { id: 'CE', label: 'CE Bias (Bullish)' },
              { id: 'PE', label: 'PE Bias (Bearish)' },
              { id: 'RVOL2', label: 'RVOL ≥ 2.0x Breakouts' }
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFilterDir(f.id as typeof filterDir)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                  filterDir === f.id
                    ? 'bg-gray-900 text-white border-gray-900'
                    : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="terminal-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 text-[10px] font-semibold text-gray-500 uppercase">
                    <th className="py-2 px-2.5">Stock</th>
                    <th className="py-2 px-2.5">Dir / Tier</th>
                    <th className="py-2 px-2.5 text-right">Score</th>
                    <th className="py-2 px-2.5 text-right">Spot / VWAP</th>
                    <th className="py-2 px-2.5 text-right">RVOL / Vol</th>
                    <th className="py-2 px-2.5 text-right">RSI / ADX / MFI</th>
                    <th className="py-2 px-2.5">Futures OI</th>
                    <th className="py-2 px-2.5">Option Contract</th>
                    <th className="py-2 px-2.5 text-right">Opt Entry / SL / T1–T2</th>
                    <th className="py-2 px-2.5 text-right">Lots</th>
                    <th className="py-2 px-2.5 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 tabular-nums">
                  {filteredSignals.map((sig) => (
                    <tr key={`${sig.symbol}:${sig.direction}`} className="hover:bg-gray-50">
                      <td className="py-2 px-2.5">
                        <button
                          onClick={() => openChart(sig.symbol === 'NIFTY' ? '^NSEI' : sig.symbol === 'BANKNIFTY' ? '^NSEBANK' : sig.symbol, sig.symbol === 'NIFTY' || sig.symbol === 'BANKNIFTY' ? 'US' : 'NSE', timeframe as ChartTimeframe)}
                          className="font-bold text-gray-900 hover:text-indigo-600 flex items-center gap-1"
                        >
                          {sig.symbol}
                          <LineChart className="w-3.5 h-3.5 text-indigo-500" />
                        </button>
                        <button
                          onClick={() => {
                            setSelectedChainSym(sig.symbol);
                            setTab('chain');
                          }}
                          className="text-[10px] text-indigo-600 hover:underline"
                        >
                          View Chain
                        </button>
                      </td>
                      <td className="py-2 px-2.5">
                        <div className="flex items-center gap-1">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-0.5 ${
                            sig.direction === 'CE' ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                          }`}>
                            {sig.direction === 'CE' ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                            {sig.direction}
                          </span>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${CATEGORY_STYLE[sig.category]}`}>
                            {sig.category === 'STRONG_MOMENTUM' ? 'Strong' : sig.category === 'WATCHLIST' ? 'Watch' : 'No Trade'}
                          </span>
                        </div>
                      </td>
                      <td className="py-2 px-2.5 text-right font-bold text-gray-900">{sig.momentumScore}/100</td>
                      <td className="py-2 px-2.5 text-right">
                        <div className="font-semibold">₹{sig.underlyingPrice}</div>
                        <div className="text-[10px] text-gray-400">VWAP ₹{sig.indicators.vwap}</div>
                      </td>
                      <td className="py-2 px-2.5 text-right">
                        <div className={`font-bold ${sig.indicators.rvol >= 2 ? 'text-emerald-600' : 'text-gray-700'}`}>
                          {sig.indicators.rvol}x
                        </div>
                        <div className="text-[10px] text-gray-400">Spike {sig.indicators.volSpikeRatio}x</div>
                      </td>
                      <td className="py-2 px-2.5 text-right">
                        <div className="font-semibold">RSI {sig.indicators.rsi14}</div>
                        <div className="text-[10px] text-gray-400">ADX {sig.indicators.adx14} · MFI {sig.indicators.mfi14}</div>
                      </td>
                      <td className="py-2 px-2.5">
                        <div className="text-[10px] font-semibold text-gray-800">{sig.futures.buildupType.replace('_', ' ')}</div>
                        <div className={`text-[10px] font-semibold ${sig.futures.oiChangePct >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                          OI {sig.futures.oiChangePct > 0 ? '+' : ''}{sig.futures.oiChangePct}%
                        </div>
                      </td>
                      <td className="py-2 px-2.5">
                        {sig.optionContract ? (
                          <div>
                            <div className="font-bold text-gray-900">
                              {sig.optionContract.strike} {sig.direction} ({sig.optionContract.moneyness})
                            </div>
                            <div className="text-[10px] text-gray-400">
                              Exp {sig.optionContract.expiry} · Δ {sig.optionContract.delta} · Spr {sig.optionContract.spreadPct}%
                            </div>
                          </div>
                        ) : (
                          <span className="text-gray-400">Illiquid</span>
                        )}
                      </td>
                      <td className="py-2 px-2.5 text-right">
                        <div className="font-bold text-gray-900">₹{sig.optionEntry}</div>
                        <div className="text-[10px] text-rose-600">SL ₹{sig.optionSL} · T ₹{sig.optionT1}/{sig.optionT2}</div>
                      </td>
                      <td className="py-2 px-2.5 text-right font-semibold">{sig.suggestedLots} ({sig.suggestedLots * sig.lotSize})</td>
                      <td className="py-2 px-2.5 text-center">
                        <button
                          onClick={() => handlePaperBuy(sig)}
                          disabled={!sig.optionContract || sig.category === 'NO_TRADE'}
                          className="px-2 py-1 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-semibold disabled:opacity-30"
                        >
                          Paper Buy
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredSignals.length === 0 && (
                    <tr>
                      <td colSpan={11} className="py-12 text-center text-xs text-gray-400">
                        {loading ? 'Scanning NSE F&O stocks...' : 'No signals match the selected filter.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: LIVE OPTIONS CHAIN & FUTURES OI */}
      {tab === 'chain' && (
        <div className="terminal-card p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold">Symbol:</span>
              <select
                value={selectedChainSym}
                onChange={(e) => setSelectedChainSym(e.target.value)}
                className="border border-gray-200 rounded px-2 py-1 bg-gray-50 font-semibold"
              >
                {Object.keys(chainsMap).map((sym) => (
                  <option key={sym} value={sym}>{sym}</option>
                ))}
              </select>
              {activeChain && (
                <span className="text-gray-600 tabular-nums">
                  Spot: <strong>₹{activeChain.optionChain.spotPrice}</strong> · ATM: <strong>{activeChain.optionChain.atmStrike}</strong> · PCR: <strong>{activeChain.optionChain.pcr}</strong> · Fut: <strong>₹{activeChain.futures.futuresPrice} ({activeChain.futures.buildupType})</strong>
                </span>
              )}
            </div>
            {activeChain?.optionChain.isSimulated && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                Dev Mode: Simulated Derivatives (Connect FYERS / Upstox / Angel One for live exchange OI)
              </span>
            )}
          </div>

          {activeChain && Array.isArray(activeChain.optionChain.strikes) && (
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs tabular-nums">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 text-[10px] font-semibold text-gray-500 uppercase">
                    <th className="py-2 px-2">CE OI (Chg)</th>
                    <th className="py-2 px-2">CE Vol</th>
                    <th className="py-2 px-2">CE IV / Δ</th>
                    <th className="py-2 px-2">CE Bid/Ask</th>
                    <th className="py-2 px-2">CE LTP</th>
                    <th className="py-2 px-2 text-center bg-indigo-50 text-indigo-800">STRIKE</th>
                    <th className="py-2 px-2">PE LTP</th>
                    <th className="py-2 px-2">PE Bid/Ask</th>
                    <th className="py-2 px-2">PE IV / Δ</th>
                    <th className="py-2 px-2">PE Vol</th>
                    <th className="py-2 px-2">PE OI (Chg)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {(activeChain.optionChain.strikes as OptionChainStrikeRow[]).map((r) => {
                    const isATM = r.strike === activeChain.optionChain.atmStrike;
                    return (
                      <tr key={r.strike} className={isATM ? 'bg-amber-50/50 font-semibold' : 'hover:bg-gray-50'}>
                        <td className="py-1.5 px-2">{r.ce.oi.toLocaleString()} ({r.ce.oiChange >= 0 ? '+' : ''}{r.ce.oiChange})</td>
                        <td className="py-1.5 px-2">{r.ce.volume.toLocaleString()}</td>
                        <td className="py-1.5 px-2">{r.ce.iv}% / {r.ce.delta}</td>
                        <td className="py-1.5 px-2">{r.ce.bid}/{r.ce.ask}</td>
                        <td className="py-1.5 px-2 text-emerald-700 font-bold">₹{r.ce.ltp}</td>
                        <td className="py-1.5 px-2 text-center bg-indigo-50/60 font-bold text-indigo-900">{r.strike}</td>
                        <td className="py-1.5 px-2 text-rose-700 font-bold">₹{r.pe.ltp}</td>
                        <td className="py-1.5 px-2">{r.pe.bid}/{r.pe.ask}</td>
                        <td className="py-1.5 px-2">{r.pe.iv}% / {r.pe.delta}</td>
                        <td className="py-1.5 px-2">{r.pe.volume.toLocaleString()}</td>
                        <td className="py-1.5 px-2">{r.pe.oi.toLocaleString()} ({r.pe.oiChange >= 0 ? '+' : ''}{r.pe.oiChange})</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ALERTS */}
      {tab === 'alerts' && (
        <div className="terminal-card p-3 space-y-2">
          <div className="flex justify-between items-center border-b border-gray-100 pb-2">
            <h3 className="text-xs font-bold">Real-Time Momentum &amp; Volume Spike Alerts</h3>
            <button
              onClick={() => setAlerts([])}
              className="text-[11px] text-rose-600 font-semibold hover:underline"
            >
              Clear Alerts
            </button>
          </div>
          {alerts.length === 0 ? (
            <p className="text-xs text-gray-400 py-8 text-center">No alerts triggered yet.</p>
          ) : (
            <div className="space-y-1.5">
              {alerts.map((al) => (
                <div key={al.id} className="flex items-center justify-between px-3 py-2 bg-gray-50 rounded-lg border border-gray-200 text-xs">
                  <div>
                    <span className="font-bold text-gray-900">{al.symbol}</span>{' '}
                    <span className={`font-bold ${al.direction === 'CE' ? 'text-emerald-600' : 'text-rose-600'}`}>({al.direction})</span>
                    <span className="text-gray-500 ml-2">Score {al.score} · RVOL {al.rvol}x</span>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {al.messages.map((m, i) => (
                        <span key={i} className="text-[10px] bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded border border-indigo-100">{m}</span>
                      ))}
                    </div>
                  </div>
                  <span className="text-[10px] text-gray-400 tabular-nums">{new Date(al.timestamp).toLocaleTimeString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PAPER TRADE JOURNAL */}
      {tab === 'journal' && (
        <div className="terminal-card p-3 space-y-2">
          <div className="flex justify-between items-center border-b border-gray-100 pb-2">
            <h3 className="text-xs font-bold">Paper Trading Journal (No Auto-Execution)</h3>
            <button onClick={() => saveJournal([])} className="text-[11px] text-rose-600 font-semibold">Reset Journal</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-[10px] font-semibold text-gray-500 uppercase">
                  <th className="py-2 px-2">Time</th>
                  <th className="py-2 px-2">Contract</th>
                  <th className="py-2 px-2 text-right">Qty</th>
                  <th className="py-2 px-2 text-right">Entry</th>
                  <th className="py-2 px-2 text-right">SL / T1</th>
                  <th className="py-2 px-2">Status</th>
                  <th className="py-2 px-2 text-right">P&amp;L</th>
                  <th className="py-2 px-2 text-center">Simulate Exit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {journal.map((tr) => (
                  <tr key={tr.id}>
                    <td className="py-2 px-2 text-gray-500">{tr.openedAt}</td>
                    <td className="py-2 px-2 font-bold">{tr.symbol} {tr.strike} {tr.direction}</td>
                    <td className="py-2 px-2 text-right">{tr.lots * tr.lotSize}</td>
                    <td className="py-2 px-2 text-right">₹{tr.entryPrice}</td>
                    <td className="py-2 px-2 text-right">₹{tr.stopLoss} / ₹{tr.target1}</td>
                    <td className="py-2 px-2 font-semibold">{tr.status}</td>
                    <td className={`py-2 px-2 text-right font-bold ${(tr.pnl ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {tr.pnl !== undefined ? `₹${tr.pnl.toFixed(0)}` : '--'}
                    </td>
                    <td className="py-2 px-2 text-center space-x-1">
                      {tr.status === 'OPEN' && (
                        <>
                          <button
                            onClick={() => {
                              const pnl = (tr.target1 - tr.entryPrice) * tr.lots * tr.lotSize - 40;
                              saveJournal(journal.map(j => j.id === tr.id ? { ...j, status: 'CLOSED_WIN', exitPrice: tr.target1, pnl } : j));
                            }}
                            className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px]"
                          >
                            Book T1
                          </button>
                          <button
                            onClick={() => {
                              const pnl = (tr.stopLoss - tr.entryPrice) * tr.lots * tr.lotSize - 40;
                              saveJournal(journal.map(j => j.id === tr.id ? { ...j, status: 'CLOSED_LOSS', exitPrice: tr.stopLoss, pnl } : j));
                            }}
                            className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px]"
                          >
                            Hit SL
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {journal.length === 0 && (
                  <tr><td colSpan={8} className="py-8 text-center text-gray-400">No paper trades logged yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: BACKTESTING REPORT */}
      {tab === 'backtest' && (
        <div className="space-y-3">
          <div className="terminal-card p-3 flex items-center justify-between">
            <p className="text-xs text-gray-600">
              Intraday Candle Backtest with ₹20/order brokerage, 0.08% STT/exchange txn, and 0.15% slippage on {timeframe}.
            </p>
            <button
              onClick={handleRunBacktest}
              disabled={btLoading}
              className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              {btLoading ? 'Simulating...' : 'Run Intraday Backtest'}
            </button>
          </div>

          {btReport && (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 tabular-nums">
              {[
                { label: 'Total Trades', val: btReport.totalTrades },
                { label: 'Win Rate', val: `${btReport.winRate}%` },
                { label: 'Profit Factor', val: btReport.profitFactor },
                { label: 'Max Drawdown', val: `${btReport.maxDrawdownPct}%` },
                { label: 'Expectancy', val: `₹${btReport.expectancy}` },
                { label: 'Avg P&L', val: `₹${btReport.avgPnl}` },
                { label: 'Net P&L', val: `₹${btReport.totalNetPnl}` }
              ].map((k) => (
                <div key={k.label} className="terminal-card p-2.5">
                  <p className="text-[10px] text-gray-400 font-semibold uppercase">{k.label}</p>
                  <p className="text-sm font-bold text-gray-900 mt-0.5">{k.val}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
