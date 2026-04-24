import React, { useState } from "react";
import { Sparkles, DollarSign, ShieldCheck, Clock } from "lucide-react";

interface Props {
    onRun: (amount: number, riskLevel: string, timeHorizon: string) => void;
    loading: boolean;
}

const RISK_OPTIONS = [
    {
        value: "low",
        label: "Low",
        desc: "Stable blue-chips, capital preservation",
        color: "text-emerald-400 border-emerald-500 bg-emerald-500/10",
        active: "bg-emerald-500/20 border-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.4)]",
    },
    {
        value: "medium",
        label: "Medium",
        desc: "Growth large-caps, balanced risk",
        color: "text-amber-400 border-amber-500 bg-amber-500/10",
        active: "bg-amber-500/20 border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.4)]",
    },
    {
        value: "high",
        label: "High",
        desc: "High-volatility growth & crypto-adjacent",
        color: "text-rose-400 border-rose-500 bg-rose-500/10",
        active: "bg-rose-500/20 border-rose-400 shadow-[0_0_12px_rgba(251,113,133,0.4)]",
    },
];

const HORIZON_OPTIONS = [
    { value: "6m", label: "6 Months" },
    { value: "1y", label: "1 Year" },
    { value: "5y", label: "5 Years" },
];

const SmartAdvisorPanel: React.FC<Props> = ({ onRun, loading }) => {
    const [amount, setAmount] = useState<string>("10000");
    const [riskLevel, setRiskLevel] = useState("medium");
    const [timeHorizon, setTimeHorizon] = useState("1y");

    const handleSubmit = () => {
        const parsed = parseFloat(amount);
        if (isNaN(parsed) || parsed <= 0) {
            alert("Please enter a valid investment amount.");
            return;
        }
        onRun(parsed, riskLevel, timeHorizon);
    };

    return (
        <div className="glass-card p-6 w-full">
            <div className="flex items-center gap-3 mb-6">
                <div className="w-9 h-9 rounded-lg bg-primary/20 flex items-center justify-center">
                    <Sparkles size={20} className="text-primary" />
                </div>
                <div>
                    <h3 className="text-xl font-semibold text-secondary">Smart Advisor</h3>
                    <p className="text-xs text-gray-400">AI picks & optimizes your portfolio automatically</p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                {/* Amount */}
                <div>
                    <label className="flex items-center gap-2 text-sm text-gray-300 mb-2">
                        <DollarSign size={14} />
                        Investment Amount
                    </label>
                    <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold">$</span>
                        <input
                            type="number"
                            min="100"
                            step="100"
                            value={amount}
                            onChange={e => setAmount(e.target.value)}
                            disabled={loading}
                            className="w-full pl-8 pr-4 py-3 bg-darkbg/60 border border-gray-600 rounded-xl text-white
                                       focus:outline-none focus:border-primary transition disabled:opacity-50"
                        />
                    </div>
                </div>

                {/* Risk Level */}
                <div>
                    <label className="flex items-center gap-2 text-sm text-gray-300 mb-2">
                        <ShieldCheck size={14} />
                        Risk Level
                    </label>
                    <div className="flex gap-2">
                        {RISK_OPTIONS.map(opt => (
                            <button
                                key={opt.value}
                                onClick={() => setRiskLevel(opt.value)}
                                disabled={loading}
                                title={opt.desc}
                                className={`flex-1 py-3 rounded-xl border text-sm font-semibold transition-all duration-200
                                    ${riskLevel === opt.value ? opt.active : `${opt.color} opacity-60 hover:opacity-90`}
                                    ${loading ? "cursor-not-allowed" : "cursor-pointer"}`}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                        {RISK_OPTIONS.find(o => o.value === riskLevel)?.desc}
                    </p>
                </div>

                {/* Time Horizon */}
                <div>
                    <label className="flex items-center gap-2 text-sm text-gray-300 mb-2">
                        <Clock size={14} />
                        Time Horizon
                    </label>
                    <div className="flex gap-2">
                        {HORIZON_OPTIONS.map(opt => (
                            <button
                                key={opt.value}
                                onClick={() => setTimeHorizon(opt.value)}
                                disabled={loading}
                                className={`flex-1 py-3 rounded-xl border text-sm font-semibold transition-all duration-200
                                    ${timeHorizon === opt.value
                                        ? "bg-primary/20 border-primary text-white shadow-[0_0_12px_rgba(99,102,241,0.4)]"
                                        : "bg-darkbg/50 border-gray-600 text-gray-400 hover:border-gray-400"}
                                    ${loading ? "cursor-not-allowed" : "cursor-pointer"}`}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>
                </div>

            </div>

            <button
                onClick={handleSubmit}
                disabled={loading}
                className="mt-6 w-full h-14 bg-gradient-to-r from-primary to-purple-600
                           text-lg font-bold rounded-xl transition hover:opacity-90
                           disabled:opacity-50 disabled:cursor-not-allowed"
            >
                {loading ? "Analyzing markets..." : "Get Smart Recommendation"}
            </button>
        </div>
    );
};

export default SmartAdvisorPanel;
