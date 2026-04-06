import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

interface Props {
    dates: string[];
    classicalValues: number[];
    quantumValues: number[];
    sharpeClassical: number;
    sharpeQuantum: number;
}

const PortfolioBacktestChart: React.FC<Props> = ({ dates, classicalValues, quantumValues, sharpeClassical, sharpeQuantum }) => {
    const data = (dates || []).map((date, i) => ({
        date,
        Classical: classicalValues[i] * 100, // Indexed to 100 initially
        Quantum: quantumValues[i] * 100,
    }));

    // Limit data points to prevent lag if too many
    const renderData = data.length > 300 ? data.filter((_, i) => i % Math.ceil(data.length / 300) === 0) : data;

    return (
        <div className="glass-card p-6 w-full h-full flex flex-col">
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-semibold text-accent">Historical Backtest (Indexed to 100)</h3>
                <div className="flex gap-4 text-sm">
                    <div className="flex flex-col items-end">
                        <span className="text-secondary">Classical Sharpe</span>
                        <span className="font-bold">{sharpeClassical.toFixed(2)}</span>
                    </div>
                    <div className="flex flex-col items-end">
                        <span className="text-purple-400">Quantum Sharpe</span>
                        <span className="font-bold">{sharpeQuantum.toFixed(2)}</span>
                    </div>
                </div>
            </div>
            <div className="flex-1 w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={renderData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                        <XAxis
                            dataKey="date"
                            stroke="#9ca3af"
                            tick={{ fill: '#9ca3af' }}
                            tickFormatter={(val) => {
                                if (typeof val === "number") {
                                    const d = new Date(val);
                                    return `${d.getMonth() + 1}/${d.getDate()}`;
                                }

                                const str = String(val);

                                if (str.includes("-")) {
                                    const parts = str.split("-");
                                    if (parts.length === 3) {
                                        return `${parts[1]}/${parts[2]}`;
                                    }
                                }

                                return str;
                            }}
                        />
                        <YAxis
                            stroke="#9ca3af"
                            tick={{ fill: '#9ca3af' }}
                            domain={['auto', 'auto']}
                            tickFormatter={(val) => val.toFixed(0)}
                        />
                        <Tooltip
                            contentStyle={{ backgroundColor: '#0f172a', borderColor: 'rgba(255,255,255,0.1)' }}
                            formatter={(value: any) => Number(value).toFixed(2)}
                        />
                        <Legend />
                        <Line type="stepAfter" dataKey="Classical" stroke="#06b6d4" strokeWidth={2} dot={false} activeDot={{ r: 8 }} />
                        <Line type="stepAfter" dataKey="Quantum" stroke="#a855f7" strokeWidth={2} dot={false} activeDot={{ r: 8 }} />
                    </LineChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};

export default PortfolioBacktestChart;
