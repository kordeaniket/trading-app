import React, { useState } from 'react';
import { Smartphone, Lock, ArrowRight, ShieldCheck, Zap, TrendingUp, AlertCircle, Loader2 } from 'lucide-react';

export default function Login({ onLogin }) {
    const [mobile, setMobile] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = (e) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);

        setTimeout(() => {
            if (mobile === '8806689125' && password === 'password') {
                onLogin();
            } else {
                setError('Invalid credentials. Please try again.');
                setIsLoading(false);
            }
        }, 800);
    };

    return (
        <div className="min-h-screen bg-[#0a0a0c] flex items-center justify-center p-4 relative overflow-hidden">
            <div className="max-w-sm w-full relative z-10">
                <div className="flex flex-col items-center mb-6">
                    <div className="bg-indigo-600 p-2.5 rounded-xl shadow-lg shadow-indigo-500/20 mb-3">
                        <TrendingUp className="text-white w-6 h-6" />
                    </div>
                    <h1 className="text-2xl font-bold text-white tracking-tight">BREAKOUT</h1>
                    <p className="text-[11px] font-semibold text-indigo-400 tracking-widest uppercase mt-0.5">Algo Trading Terminal</p>
                </div>

                <div className="bg-[#121216] border border-white/10 rounded-2xl p-6 shadow-xl">
                    <div className="mb-5 text-center">
                        <h2 className="text-base font-semibold text-white">Sign In</h2>
                        <p className="text-xs text-gray-400 mt-0.5">Enter your credentials to access scanners</p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-3.5">
                        <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Mobile Number</label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <Smartphone className="h-4 w-4 text-gray-500" />
                                </div>
                                <input
                                    type="text"
                                    value={mobile}
                                    onChange={(e) => setMobile(e.target.value)}
                                    className="block w-full pl-9 pr-3 py-2.5 bg-white/5 border border-white/10 rounded-lg text-sm text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500 transition-colors"
                                    placeholder="8806689125"
                                    required
                                />
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Password</label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <Lock className="h-4 w-4 text-gray-500" />
                                </div>
                                <input
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="block w-full pl-9 pr-3 py-2.5 bg-white/5 border border-white/10 rounded-lg text-sm text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500 transition-colors"
                                    placeholder="••••••••"
                                    required
                                />
                            </div>
                        </div>

                        {error && (
                            <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-medium px-3 py-2 rounded-lg flex items-center gap-2">
                                <AlertCircle className="w-4 h-4 shrink-0" />
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2 text-sm mt-2"
                        >
                            {isLoading ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                                <>
                                    <span>Authorize Access</span>
                                    <ArrowRight className="w-4 h-4" />
                                </>
                            )}
                        </button>
                    </form>

                    <div className="mt-5 flex items-center justify-center gap-6 border-t border-white/5 pt-4 text-gray-500">
                        <div className="flex items-center gap-1.5 text-[11px]">
                            <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
                            <span>Encrypted</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px]">
                            <Zap className="w-3.5 h-3.5 text-amber-400" />
                            <span>Real-Time</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
