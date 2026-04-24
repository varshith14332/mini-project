import React from "react";
import { TrendingUp, TrendingDown } from "lucide-react";

interface StockScore {
    score: number;
    expected_return: number;
    volatility: number;
    momentum: number;
    trend: number;
}

interface Props {
    tickers: string[];
    scores: Record<string, StockScore>;
}

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

const ScoreBadge: React.FC<{ value: number }> = ({ value }) => {
    const normalized = Math.min(Math.max((value + 0.3) / 0.6, 0), 1); // rough normalization to [0,1]
    const hue = Math.round(normalized * 120); // red (0) → green (120)
    return (
        <span
            className="px-2 py-0.5 rounded text-xs font-bold"
            style={{ backgroundColor: `hsl(${hue},70%,20%)`, color: `hsl(${hue},80%,65%)` }}
        >
            {value.toFixed(3)}
        </span>
    );
};

const StockScoreCard: React.FC<Props> = ({ tickers, scores }) => {
    if (!tickers || tickers.length === 0) return null;

    return (
        <div className="glass-card p-6">
            <h3 className="text-xl font-semibold mb-4 text-secondary flex items-center gap-2">
                <TrendingUp size={20} />
                AI-Recommended Stocks
            </h3>
            <p className="text-xs text-gray-400 mb-4">
                Scored on return, volatility, momentum & trend strength. Higher score = better risk-adjusted opportunity.
            </p>
            <div className="overflow-x-auto">
                <table className="w-full text-sm">
                    <thead>
                        <tr className="text-gray-400 border-b border-white/10">
                            <th className="text-left py-2 pr-4">Ticker</th>
                            <th className="text-right py-2 pr-4">Score</th>
                            <th className="text-right py-2 pr-4">Est. Annual Return</th>
                            <th className="text-right py-2 pr-4">Volatility</th>
                            <th className="text-right py-2 pr-4">1M Momentum</th>
                            <th className="text-right py-2">Trend vs MA50</th>
                        </tr>
                    </thead>
                    <tbody>
                        {tickers.map((ticker, i) => {
                            const s = scores[ticker];
                            if (!s) return null;
                            return (
                                <tr key={ticker} className="border-b border-white/5 hover:bg-white/5 transition">
                                    <td className="py-3 pr-4 font-bold text-white">{ticker}</td>
                                    <td className="text-right py-3 pr-4">
                                        <ScoreBadge value={s.score} />
                                    </td>
                                    <td className={`text-right py-3 pr-4 font-medium ${s.expected_return >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                                        {pct(s.expected_return)}
                                    </td>
                                    <td className="text-right py-3 pr-4 text-amber-400">
                                        {pct(s.volatility)}
                                    </td>
                                    <td className={`text-right py-3 pr-4 ${s.momentum >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                                        <span className="flex items-center justify-end gap-1">
                                            {s.momentum >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                                            {pct(s.momentum)}
                                        </span>
                                    </td>
                                    <td className={`text-right py-3 ${s.trend >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                                        {s.trend >= 0 ? "+" : ""}{pct(s.trend)}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default StockScoreCard;
