import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import { TrendingUp, Settings, Layers, Zap, Activity, Triangle, Shield, Menu, X, LogOut, BoxSelect, BarChart2, Brain, BookOpen, LineChart } from 'lucide-react';
import Scanner from './pages/Scanner';
import HeikinAshi from './pages/HeikinAshi';
import BullishScanner from './pages/BullishScanner';
import BearishScanner from './pages/BearishScanner';
import ThirdWaveScanner from './pages/ThirdWaveScanner';
import EndingDiagonalScanner from './pages/EndingDiagonalScanner';
import TriangleScanner from './pages/TriangleScanner';
import SMMScanner from './pages/SMMScanner';
import BoxScanner from './pages/BoxScanner';
import IndicesScanner from './pages/IndicesScanner';
import CupHandleScanner from './pages/CupHandleScanner';
import TradingPsychology from './pages/TradingPsychology';
import Login from './pages/Login';
import Academy from './pages/Academy';
import OptionsMomentumScanner from './pages/OptionsMomentumScanner';
import NextDayScanner from './pages/NextDayScanner';
import { StockChartPage } from './components/StockChartPreview/StockChartPage';
import { ChartPreviewProvider } from './context/ChartPreviewContext';

const Sidebar = ({ onLogout }) => {
    const location = useLocation();

    const getLinkClass = (path) => {
        const isActive = location.pathname === path || (path === '/box-scanner' && location.pathname === '/');
        return isActive
            ? "flex items-center gap-2.5 w-full bg-indigo-600 text-white font-semibold px-3 py-2 rounded-lg transition-colors shadow-sm text-xs"
            : "flex items-center gap-2.5 w-full text-gray-600 font-medium px-3 py-2 rounded-lg hover:bg-gray-100 hover:text-gray-900 transition-colors text-xs";
    };

    return (
        <aside className="w-56 bg-white border-r border-gray-200/80 flex-col justify-between hidden lg:flex sticky top-0 h-screen shrink-0">
            <div className="p-3 h-full flex flex-col overflow-y-auto">
                <div className="flex items-center gap-2.5 mb-4 px-2 py-1.5 border-b border-gray-100 pb-3">
                    <div className="bg-indigo-600 p-1.5 rounded-lg flex items-center justify-center shrink-0">
                        <TrendingUp className="text-white w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                        <h1 className="text-sm font-bold text-gray-900 tracking-tight leading-none">BREAKOUT</h1>
                        <p className="text-[10px] font-semibold text-indigo-600 tracking-wider uppercase mt-0.5">Algo Terminal</p>
                    </div>
                </div>

                <nav className="space-y-0.5 font-sans flex-1">
                    <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1 px-2">Market Scanners</p>
                    <Link to="/charts" className={getLinkClass('/charts')}>
                        <LineChart className="w-4 h-4 shrink-0" /> <span>Chart Terminal</span>
                    </Link>
                    <Link to="/options-momentum" className={getLinkClass('/options-momentum')}>
                        <Zap className="w-4 h-4 shrink-0" /> <span>Options Momentum</span>
                    </Link>
                    <Link to="/next-day" className={getLinkClass('/next-day')}>
                        <Zap className="w-4 h-4 shrink-0" /> <span>Next-Day Big Move</span>
                    </Link>
                    <Link to="/indices" className={getLinkClass('/indices')}>
                        <BarChart2 className="w-4 h-4 shrink-0" /> <span>Indices Trend</span>
                    </Link>
                    <Link to="/cup-handle" className={getLinkClass('/cup-handle')}>
                        <Activity className="w-4 h-4 shrink-0" /> <span>Cup & Handle</span>
                    </Link>
                    <Link to="/box-scanner" className={getLinkClass('/box-scanner')}>
                        <BoxSelect className="w-4 h-4 shrink-0" /> <span>Box Sniper</span>
                    </Link>
                    <Link to="/scanner" className={getLinkClass('/scanner')}>
                        <Layers className="w-4 h-4 shrink-0" /> <span>PAPA Scanner</span>
                    </Link>
                    <Link to="/bullish" className={getLinkClass('/bullish')}>
                        <Zap className="w-4 h-4 shrink-0" /> <span>Bull Sniper</span>
                    </Link>
                    <Link to="/bearish" className={getLinkClass('/bearish')}>
                        <Zap className="w-4 h-4 shrink-0" /> <span>Bear Sniper</span>
                    </Link>

                    <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1 mt-4 px-2">Wave Analytics</p>
                    <Link to="/heikin-ashi" className={getLinkClass('/heikin-ashi')}>
                        <TrendingUp className="w-4 h-4 shrink-0" /> <span>Trend Ride</span>
                    </Link>
                    <Link to="/third-wave" className={getLinkClass('/third-wave')}>
                        <Activity className="w-4 h-4 shrink-0" /> <span>3rd Wave</span>
                    </Link>
                    <Link to="/ending-diagonal" className={getLinkClass('/ending-diagonal')}>
                        <Triangle className="w-4 h-4 rotate-180 shrink-0" /> <span>Ending Diag</span>
                    </Link>
                    <Link to="/triangle" className={getLinkClass('/triangle')}>
                        <Triangle className="w-4 h-4 shrink-0" /> <span>Triangle BO</span>
                    </Link>

                    <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1 mt-4 px-2">Strategy Lab</p>
                    <Link to="/smm" className={getLinkClass('/smm')}>
                        <Shield className="w-4 h-4 shrink-0" /> <span>Decision Sheet</span>
                    </Link>
                    <Link to="/mindset" className={getLinkClass('/mindset')}>
                        <Brain className="w-4 h-4 shrink-0" /> <span>Pro Mindset</span>
                    </Link>
                    <Link to="/academy" className={getLinkClass('/academy')}>
                        <BookOpen className="w-4 h-4 shrink-0" /> <span>Academy</span>
                    </Link>
                </nav>
            </div>

            <div className="p-3 border-t border-gray-100 bg-gray-50/60">
                <button
                    onClick={onLogout}
                    className="w-full bg-white px-3 py-2 rounded-lg border border-gray-200/80 flex items-center justify-between group cursor-pointer hover:border-rose-200 hover:bg-rose-50 transition-colors"
                >
                    <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-md bg-gray-100 flex items-center justify-center font-bold text-xs text-gray-700 uppercase">A</div>
                        <div className="text-left">
                            <p className="text-xs font-semibold text-gray-900 leading-none">Aniket</p>
                            <p className="text-[10px] font-medium text-rose-500 mt-0.5">Exit Terminal</p>
                        </div>
                    </div>
                    <LogOut className="w-3.5 h-3.5 text-gray-400 group-hover:text-rose-500 transition-colors" />
                </button>
            </div>
        </aside>
    );
};

const MobileNav = ({ onLogout }) => {
    const [isOpen, setIsOpen] = useState(false);
    const location = useLocation();

    const navItems = [
        { path: '/box-scanner', icon: BoxSelect, label: 'Box' },
        { path: '/cup-handle', icon: Activity, label: 'Cup' },
        { path: '/indices', icon: BarChart2, label: 'Indices' },
        { path: '/scanner', icon: Layers, label: 'PAPA' },
        { path: '/bullish', icon: Zap, label: 'Bull' },
        { path: '/smm', icon: Shield, label: 'SMM' },
    ];

    const allItems = [
        { path: '/charts', icon: LineChart, label: 'Chart Terminal', color: 'bg-sky-50 text-sky-600' },
        { path: '/options-momentum', icon: Zap, label: 'Options Momentum', color: 'bg-indigo-50 text-indigo-600' },
        { path: '/box-scanner', icon: BoxSelect, label: 'Box Sniper', color: 'bg-indigo-50 text-indigo-600' },
        { path: '/cup-handle', icon: Activity, label: 'Cup Breakout', color: 'bg-fuchsia-50 text-fuchsia-600' },
        { path: '/indices', icon: BarChart2, label: 'Indices Trend', color: 'bg-amber-50 text-amber-600' },
        { path: '/scanner', icon: Layers, label: 'PAPA Scanner', color: 'bg-blue-50 text-blue-600' },
        { path: '/bullish', icon: Zap, label: 'Bull Sniper', color: 'bg-emerald-50 text-emerald-600' },
        { path: '/bearish', icon: Zap, label: 'Bear Sniper', color: 'bg-rose-50 text-rose-600' },
        { path: '/heikin-ashi', icon: TrendingUp, label: 'HA Trend Ride', color: 'bg-green-50 text-green-600' },
        { path: '/third-wave', icon: Activity, label: '3rd Wave', color: 'bg-blue-50 text-blue-600' },
        { path: '/ending-diagonal', icon: Triangle, label: 'Ending Diag', color: 'bg-orange-50 text-orange-600' },
        { path: '/triangle', icon: Triangle, label: 'Triangle BO', color: 'bg-cyan-50 text-cyan-600' },
        { path: '/smm', icon: Shield, label: 'SMM Sheet', color: 'bg-purple-50 text-purple-600' },
        { path: '/mindset', icon: Brain, label: 'Pro Mindset', color: 'bg-amber-50 text-amber-600' },
        { path: '/academy', icon: BookOpen, label: 'Academy', color: 'bg-cyan-50 text-cyan-600' }
    ];

    return (
        <div className="lg:hidden">
            <div className="fixed bottom-0 left-0 right-0 h-14 bg-white/95 backdrop-blur-md border-t border-gray-200 z-50 px-1 flex justify-around items-center">
                {navItems.map((item) => {
                    const isActive = location.pathname === item.path || (item.path === '/box-scanner' && location.pathname === '/');
                    return (
                        <Link
                            key={item.path}
                            to={item.path}
                            className={`flex flex-col items-center justify-center gap-0.5 flex-1 py-1 rounded-lg transition-colors ${isActive ? 'text-indigo-600' : 'text-gray-400 hover:text-gray-700'}`}
                        >
                            <item.icon className="w-4 h-4" />
                            <span className="text-[10px] font-semibold">{item.label}</span>
                        </Link>
                    );
                })}
                <button
                    onClick={() => setIsOpen(true)}
                    className="flex flex-col items-center justify-center gap-0.5 flex-1 py-1 text-gray-400 hover:text-gray-700"
                >
                    <Menu className="w-4 h-4" />
                    <span className="text-[10px] font-semibold">Menu</span>
                </button>
            </div>

            {isOpen && (
                <div className="fixed inset-0 bg-gray-900/40 backdrop-blur-sm z-[60] p-3 flex flex-col justify-end">
                    <div className="bg-white rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[80vh]">
                        <div className="px-4 py-3 border-b border-gray-100 flex justify-between items-center">
                            <div>
                                <h2 className="text-sm font-bold text-gray-900">BREAKOUT TERMINAL</h2>
                                <p className="text-[10px] font-medium text-gray-400">All Modules</p>
                            </div>
                            <button onClick={() => setIsOpen(false)} className="w-8 h-8 bg-gray-100 flex items-center justify-center rounded-lg">
                                <X className="w-4 h-4 text-gray-700" />
                            </button>
                        </div>
                        <div className="p-3 overflow-y-auto space-y-3">
                            <div className="grid grid-cols-2 gap-2">
                                {allItems.map((item) => {
                                    const isActive = location.pathname === item.path || (item.path === '/box-scanner' && location.pathname === '/');
                                    return (
                                        <Link
                                            key={item.path}
                                            to={item.path}
                                            onClick={() => setIsOpen(false)}
                                            className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs font-semibold transition-colors ${isActive ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-gray-50 border-gray-100 text-gray-800'}`}
                                        >
                                            <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${isActive ? 'bg-white/20 text-white' : item.color}`}>
                                                <item.icon className="w-3.5 h-3.5" />
                                            </div>
                                            <span className="truncate">{item.label}</span>
                                        </Link>
                                    );
                                })}
                            </div>

                            <div className="pt-2 border-t border-gray-100 grid grid-cols-2 gap-2">
                                <button className="flex items-center justify-center gap-1.5 bg-gray-50 py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600">
                                    <Settings className="w-3.5 h-3.5" />
                                    <span>Config</span>
                                </button>
                                <button
                                    onClick={() => {
                                        setIsOpen(false);
                                        onLogout();
                                    }}
                                    className="flex items-center justify-center gap-1.5 bg-rose-50 py-2 rounded-lg border border-rose-200 text-rose-600 text-xs font-semibold"
                                >
                                    <LogOut className="w-3.5 h-3.5" />
                                    <span>Logout</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

function App() {
    const [isAuthenticated, setIsAuthenticated] = useState(localStorage.getItem('isAuth') === 'true');

    const handleLogin = () => {
        setIsAuthenticated(true);
        localStorage.setItem('isAuth', 'true');
    };

    const handleLogout = () => {
        setIsAuthenticated(false);
        localStorage.removeItem('isAuth');
    };

    if (!isAuthenticated) {
        return <Login onLogin={handleLogin} />;
    }

    return (
        <ChartPreviewProvider>
            <Router>
                <div className="flex bg-[#f4f5f7] min-h-screen text-gray-900 font-sans selection:bg-indigo-100 selection:text-indigo-900">
                    <Sidebar onLogout={handleLogout} />
                    <div className="flex-1 w-full pb-16 lg:pb-0 overflow-x-hidden min-w-0">
                        <main className="max-w-full">
                            <Routes>
                                <Route path="/" element={<BoxScanner />} />
                                <Route path="/charts" element={<StockChartPage />} />
                                <Route path="/options-momentum" element={<OptionsMomentumScanner />} />
                                <Route path="/next-day" element={<NextDayScanner />} />
                                <Route path="/box-scanner" element={<BoxScanner />} />
                                <Route path="/cup-handle" element={<CupHandleScanner />} />
                                <Route path="/indices" element={<IndicesScanner />} />
                                <Route path="/scanner" element={<Scanner />} />
                                <Route path="/bullish" element={<BullishScanner />} />
                                <Route path="/bearish" element={<BearishScanner />} />
                                <Route path="/heikin-ashi" element={<HeikinAshi />} />
                                <Route path="/third-wave" element={<ThirdWaveScanner />} />
                                <Route path="/ending-diagonal" element={<EndingDiagonalScanner />} />
                                <Route path="/triangle" element={<TriangleScanner />} />
                                <Route path="/smm" element={<SMMScanner />} />
                                <Route path="/mindset" element={<TradingPsychology />} />
                                <Route path="/academy" element={<Academy />} />
                                <Route path="*" element={<Navigate to="/" />} />
                            </Routes>
                        </main>
                    </div>
                    <MobileNav onLogout={handleLogout} />
                </div>
            </Router>
        </ChartPreviewProvider>
    );
}

export default App;
