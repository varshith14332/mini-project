import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

interface Props {
    classicalExpectedReturn: number;
    quantumExpectedReturn: number;
    classicalRisk: number;
    quantumRisk: number;
    classicalSharpe?: number | null;
    quantumSharpe?: number | null;
    classicalCvar?: number | null;
    quantumCvar?: number | null;
}

const OptimizationComparison: React.FC<Props> = ({
    classicalExpectedReturn,
    quantumExpectedReturn,
    classicalRisk,
    quantumRisk,
    classicalSharpe,
    quantumSharpe,
    classicalCvar,
    quantumCvar,
}) => {
    const data = [
        {
            name: 'Exp. Return',
            Classical: parseFloat((classicalExpectedReturn * 100).toFixed(2)),
            Quantum: parseFloat((quantumExpectedReturn * 100).toFixed(2)),
        },
        {
            name: 'Volatility',
            Classical: parseFloat((classicalRisk * 100).toFixed(2)),
            Quantum: parseFloat((quantumRisk * 100).toFixed(2)),
        },
        ...(classicalSharpe != null && quantumSharpe != null ? [{
            name: 'Sharpe',
            Classical: parseFloat(classicalSharpe.toFixed(2)),
            Quantum: parseFloat(quantumSharpe.toFixed(2)),
        }] : []),
        ...(classicalCvar != null && quantumCvar != null ? [{
            name: 'CVaR 95%',
            Classical: parseFloat((classicalCvar * 100).toFixed(2)),
            Quantum: parseFloat((quantumCvar * 100).toFixed(2)),
        }] : []),
    ];

    return (
        <div className="glass-card p-6 h-full flex flex-col">
            <h3 className="text-xl font-semibold mb-4 text-secondary">Optimization Comparison</h3>
            <div className="w-full min-h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                        <XAxis dataKey="name" stroke="#9ca3af" tick={{ fill: '#9ca3af' }} />
                        <YAxis unit="%" stroke="#9ca3af" tick={{ fill: '#9ca3af' }} />
                        <Tooltip
                            formatter={(value: any) => [`${value}%`, undefined]}
                            contentStyle={{ backgroundColor: '#0f172a', borderColor: 'rgba(255,255,255,0.1)' }}
                        />
                        <Legend />
                        <Bar dataKey="Classical" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Quantum" fill="#a855f7" radius={[4, 4, 0, 0]} />
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};

export default OptimizationComparison;
