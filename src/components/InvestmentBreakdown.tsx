import React from "react";
import { DollarSign, ArrowUpRight } from "lucide-react";

interface Props {
    tickers: string[];
    classicalDollars: Record<string, number>;
    quantumDollars: Record<string, number>;
    classicalReturn: number;
    quantumReturn: number;
    classicalProjected: number;
    quantumProjected: number;
    amount: number;
    timeHorizon: string;
}

const fmt = (v: number) =>
    v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

const pct = (v: number) => `${(v * 100).toFixed(2)}%`;

const InvestmentBreakdown: React.FC<Props> = ({
    tickers,
    classicalDollars,
    quantumDollars,
    classicalReturn,
    quantumReturn,
    classicalProjected,
    quantumProjected,
    amount,
    timeHorizon,
}) => {
    const horizonLabel: Record<string, string> = { "6m": "6 months", "1y": "1 year", "5y": "5 years" };

    return (
        <div className="glass-card p-6">
            <h3 className="text-xl font-semibold mb-1 text-secondary flex items-center gap-2">
                <DollarSign size={20} />
                Investment Breakdown
            </h3>
            <p className="text-xs text-gray-400 mb-5">
                How {fmt(amount)} is allocated over {horizonLabel[timeHorizon] ?? timeHorizon}.
                Returns are estimated based on historical data — not guaranteed.
            </p>

            {/* Projected value cards */}
            <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-4">
                    <p className="text-xs text-gray-400 mb-1">Classical — Projected Value</p>
                    <p className="text-2xl font-bold text-cyan-400">{fmt(classicalProjected)}</p>
                    <p className="text-xs text-emerald-400 flex items-center gap-1 mt-1">
                        <ArrowUpRight size={12} />
                        {pct(classicalReturn)} / yr
                    </p>
                </div>
                <div className="rounded-xl border border-purple-500/30 bg-purple-500/10 p-4">
                    <p className="text-xs text-gray-400 mb-1">Quantum — Projected Value</p>
                    <p className="text-2xl font-bold text-purple-400">{fmt(quantumProjected)}</p>
                    <p className="text-xs text-emerald-400 flex items-center gap-1 mt-1">
                        <ArrowUpRight size={12} />
                        {pct(quantumReturn)} / yr
                    </p>
                </div>
            </div>

            {/* Per-stock allocation table */}
            <div className="overflow-x-auto">
                <table className="w-full text-sm">
                    <thead>
                        <tr className="text-gray-400 border-b border-white/10">
                            <th className="text-left py-2 pr-4">Stock</th>
                            <th className="text-right py-2 pr-4">Classical Alloc</th>
                            <th className="text-right py-2">Quantum Alloc</th>
                        </tr>
                    </thead>
                    <tbody>
                        {tickers.map(ticker => {
                            const cAmt = classicalDollars[ticker] ?? 0;
                            const qAmt = quantumDollars[ticker] ?? 0;
                            if (cAmt === 0 && qAmt === 0) return null;
                            return (
                                <tr key={ticker} className="border-b border-white/5 hover:bg-white/5 transition">
                                    <td className="py-3 pr-4 font-bold text-white">{ticker}</td>
                                    <td className="text-right py-3 pr-4">
                                        <span className="text-cyan-300 font-medium">{fmt(cAmt)}</span>
                                        <span className="text-gray-500 text-xs ml-1">
                                            ({((cAmt / amount) * 100).toFixed(1)}%)
                                        </span>
                                    </td>
                                    <td className="text-right py-3">
                                        <span className="text-purple-300 font-medium">{fmt(qAmt)}</span>
                                        <span className="text-gray-500 text-xs ml-1">
                                            ({((qAmt / amount) * 100).toFixed(1)}%)
                                        </span>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            <p className="text-xs text-gray-600 mt-4 italic">
                * Projected values use compound growth formula based on historical expected annual returns. Past performance does not guarantee future results.
            </p>
        </div>
    );
};

export default InvestmentBreakdown;
