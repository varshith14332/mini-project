import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Info } from 'lucide-react';

interface Props {
    dates: string[];
    classicalValues: number[];
    quantumValues: number[];
    benchmarkValues?: number[];
    sharpeClassical: number;
    sharpeQuantum: number;
    sharpeBenchmark?: number;
    testPeriodDays?: number;
    trainPeriodDays?: number;
    transactionCostPct?: number;
}

const PortfolioBacktestChart: React.FC<Props> = ({
    dates, classicalValues, quantumValues, benchmarkValues,
    sharpeClassical, sharpeQuantum, sharpeBenchmark,
    testPeriodDays, trainPeriodDays, transactionCostPct,
}) => {
    const data = (dates || []).map((date, i) => ({
        date,
        Classical:  parseFloat(((classicalValues[i] ?? 1) * 100).toFixed(2)),
        Quantum:    parseFloat(((quantumValues[i]   ?? 1) * 100).toFixed(2)),
        ...(benchmarkValues ? { Benchmark: parseFloat(((benchmarkValues[i] ?? 1) * 100).toFixed(2)) } : {}),
    }));

    const renderData = data.length > 300
        ? data.filter((_, i) => i % Math.ceil(data.length / 300) === 0)
        : data;

    const fmt = (v: number | undefined) => v != null ? v.toFixed(2) : '—';

    return (
        <div className="glass-card p-6 w-full h-full flex flex-col">

            <div className="flex justify-between items-start mb-3 flex-wrap gap-3">
                <div>
                    <h3 className="text-xl font-semibold text-accent">
                        Out-of-Sample Backtest
                    </h3>
                    {testPeriodDays != null && trainPeriodDays != null && (
                        <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1">
                            <Info size={11} />
                            Optimized on first {trainPeriodDays}d · tested on last {testPeriodDays}d
                            {transactionCostPct != null && ` · ${transactionCostPct}% transaction cost applied`}
                        </p>
                    )}
                </div>

                <div className="flex gap-4 text-sm flex-wrap">
                    <div className="flex flex-col items-end">
                        <span className="text-secondary text-xs">Classical Sharpe</span>
                        <span className="font-bold text-cyan-400">{fmt(sharpeClassical)}</span>
                    </div>
                    <div className="flex flex-col items-end">
                        <span className="text-purple-400 text-xs">Quantum Sharpe</span>
                        <span className="font-bold text-purple-400">{fmt(sharpeQuantum)}</span>
                    </div>
                    {sharpeBenchmark != null && (
                        <div className="flex flex-col items-end">
                            <span className="text-gray-400 text-xs">Benchmark Sharpe</span>
                            <span className="font-bold text-gray-300">{fmt(sharpeBenchmark)}</span>
                        </div>
                    )}
                </div>
            </div>

            <div className="flex-1 w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={renderData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                        <XAxis
                            dataKey="date"
                            stroke="#9ca3af"
                            tick={{ fill: '#9ca3af', fontSize: 11 }}
                            tickFormatter={(val) => {
                                const s = String(val);
                                const parts = s.split('-');
                                return parts.length === 3 ? `${parts[1]}/${parts[2]}` : s;
                            }}
                        />
                        <YAxis
                            stroke="#9ca3af"
                            tick={{ fill: '#9ca3af', fontSize: 11 }}
                            domain={['auto', 'auto']}
                            tickFormatter={(v) => v.toFixed(0)}
                        />
                        <Tooltip
                            contentStyle={{ backgroundColor: '#0f172a', borderColor: 'rgba(255,255,255,0.1)' }}
                            formatter={(v: any, name: any) => [`${Number(v).toFixed(2)}`, name]}
                        />
                        <Legend />
                        <Line type="monotone" dataKey="Classical" stroke="#06b6d4" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                        <Line type="monotone" dataKey="Quantum"   stroke="#a855f7" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                        {benchmarkValues && (
                            <Line type="monotone" dataKey="Benchmark" stroke="#6b7280" strokeWidth={1.5} strokeDasharray="4 4" dot={false} />
                        )}
                    </LineChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};

export default PortfolioBacktestChart;
