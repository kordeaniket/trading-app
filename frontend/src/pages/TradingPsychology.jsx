import React, { useState } from 'react';
import { Brain, ShieldAlert, Target, BookOpen, AlertTriangle, Crosshair, Anchor, Compass, CheckCircle2 } from 'lucide-react';

const TradingPsychology = () => {
    const [activeTab, setActiveTab] = useState('psychology');

    return (
        <div className="p-3 md:p-4 max-w-[1440px] mx-auto font-sans text-gray-900">
            <header className="terminal-header">
                <div className="flex items-center gap-3">
                    <div className="bg-indigo-600 p-2 rounded-lg shrink-0">
                        <Brain className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <h1 className="text-base md:text-lg font-bold text-gray-900 tracking-tight">Pro Trader Mindset</h1>
                        <p className="text-gray-500 text-[11px]">Institutional trading rules, psychology & risk math</p>
                    </div>
                </div>

                <div className="flex bg-gray-100 p-0.5 rounded-lg border border-gray-200 overflow-x-auto">
                    {[
                        { id: 'psychology', label: 'Psychology', icon: Brain },
                        { id: 'risk', label: 'Risk Management', icon: ShieldAlert },
                        { id: 'truths', label: 'Market Truths', icon: Compass }
                    ].map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`px-3 py-1 rounded-md font-semibold text-xs transition-colors whitespace-nowrap flex items-center gap-1.5 ${activeTab === tab.id
                                ? 'bg-white text-indigo-700 shadow-sm'
                                : 'text-gray-500 hover:text-gray-900'
                            }`}
                        >
                            <tab.icon className="w-3.5 h-3.5" /> {tab.label}
                        </button>
                    ))}
                </div>
            </header>

            {activeTab === 'psychology' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <PsychCard
                        icon={Anchor}
                        color="text-blue-600"
                        bg="bg-blue-50"
                        title="Accepting the Loss (The Entry Fee)"
                        description="Amateurs view a stop-loss hit as a personal failure. Pros view it as a normal business expense. Never freeze when price hits your stop line—execute immediately."
                    />
                    <PsychCard
                        icon={AlertTriangle}
                        color="text-rose-600"
                        bg="bg-rose-50"
                        title="Revenge Trading & Full Tilt"
                        description="Most capital is lost right after a big loss or a missed winner. When emotion replaces analysis, close the terminal and step away."
                    />
                    <PsychCard
                        icon={Crosshair}
                        color="text-emerald-600"
                        bg="bg-emerald-50"
                        title="The Illusion of Control"
                        description="You only control your entry, position size, and exit. If you are staring at PnL praying for a candle to turn green, your position size is too large."
                    />
                    <PsychCard
                        icon={Target}
                        color="text-fuchsia-600"
                        bg="bg-fuchsia-50"
                        title="Patience & The Sniper Mentality"
                        description="Cash is a position. Wait for all setup criteria to align instead of forcing trades out of boredom."
                    />
                </div>
            )}

            {activeTab === 'risk' && (
                <div className="space-y-3">
                    <div className="terminal-card p-4">
                        <h2 className="text-sm font-bold text-gray-900 mb-1 flex items-center gap-2">
                            <ShieldAlert className="w-4 h-4 text-rose-500" /> Capital Preservation First
                        </h2>
                        <p className="text-xs text-gray-600 mb-3">
                            Job #1 is protecting your capital so you stay in the game when A+ institutional setups arrive.
                        </p>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <RuleCard
                                number="01"
                                title="The 1-2% Golden Rule"
                                text="Never risk more than 1% to 2% of total trading capital on a single trade. On ₹1,00,000, max loss per trade is ₹1,000–₹2,000."
                            />
                            <RuleCard
                                number="02"
                                title="Risk to Reward (R:R)"
                                text="Require at least 1:2 R:R before entering. Risking ₹1,000 for ₹2,000+ lets you stay profitable even with a 40-50% win rate."
                            />
                            <RuleCard
                                number="03"
                                title="Position Sizing Math"
                                text="Position Size = (Total Capital × Risk %) / (Entry Price - Stop Loss Price). Calculate this before every order."
                            />
                            <RuleCard
                                number="04"
                                title="Max Daily Drawdown"
                                text="Enforce a hard daily loss limit. After 3 consecutive losses or hitting your daily cap, shut down the terminal for the day."
                            />
                        </div>
                    </div>

                    <div className="bg-slate-900 rounded-xl p-4 text-white">
                        <h3 className="text-sm font-bold mb-3 text-emerald-400">The Power of Asymmetry</h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <ProgressBar label="Breakeven Win Rate @ 1:1 R:R" value={51} />
                            <ProgressBar label="Breakeven Win Rate @ 1:2 R:R" value={34} />
                            <ProgressBar label="Breakeven Win Rate @ 1:3 R:R" value={26} />
                        </div>
                        <p className="text-[11px] text-gray-400 mt-3">
                            Cut losers fast and let winners run—high R:R beats high win-rate.
                        </p>
                    </div>
                </div>
            )}

            {activeTab === 'truths' && (
                <div className="terminal-card p-4">
                    <div className="flex items-center gap-2.5 mb-3 pb-2.5 border-b border-gray-100">
                        <div className="w-8 h-8 bg-amber-50 rounded-lg flex items-center justify-center">
                            <BookOpen className="w-4 h-4 text-amber-600" />
                        </div>
                        <div>
                            <h2 className="text-sm font-bold text-gray-900">Market Truths</h2>
                            <p className="text-[11px] text-gray-400">Core principles of institutional price action</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {[
                            "The market is a neutral mechanism transferring wealth from the impatient to the patient.",
                            "High win-rate is an ego metric; pros focus on expectancy and cutting losers small.",
                            "Price action is king. News and tips often provide liquidity for institutional exits.",
                            "Strategy is 20%; psychology and risk management are 80% of long-term survival.",
                            "Never average down a losing trade. Institutions scale into winners, not losers.",
                            "Sleep, routine, and emotional baseline directly dictate execution quality.",
                            "Every trade requires a hard stop-loss before entry.",
                            "Don't predict—react. Wait for trend confirmation before committing capital."
                        ].map((truth, idx) => (
                            <div key={idx} className="flex gap-2.5 items-start p-2.5 bg-gray-50 rounded-lg border border-gray-100">
                                <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                                <p className="text-xs text-gray-700 leading-snug">{truth}</p>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

const PsychCard = ({ icon: Icon, color, bg, title, description }) => (
    <div className="terminal-card p-4">
        <div className="flex items-center gap-2.5 mb-2">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${bg} ${color}`}>
                <Icon className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-gray-900">{title}</h3>
        </div>
        <p className="text-gray-600 text-xs leading-relaxed">{description}</p>
    </div>
);

const RuleCard = ({ number, title, text }) => (
    <div className="bg-gray-50 p-3.5 rounded-lg border border-gray-200/70">
        <div className="flex items-center gap-2 mb-1.5">
            <span className="text-sm font-bold text-indigo-600 tabular-nums">{number}</span>
            <h4 className="text-xs font-bold text-gray-900">{title}</h4>
        </div>
        <p className="text-gray-600 text-xs leading-relaxed">{text}</p>
    </div>
);

const ProgressBar = ({ label, value }) => (
    <div className="bg-white/5 p-2.5 rounded-lg border border-white/10">
        <div className="flex justify-between text-[11px] font-medium text-gray-300 mb-1.5 tabular-nums">
            <span>{label}</span>
            <span className="text-white font-bold">{value}%</span>
        </div>
        <div className="h-1.5 w-full bg-gray-800 rounded-full overflow-hidden">
            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${value}%` }} />
        </div>
    </div>
);

export default TradingPsychology;
