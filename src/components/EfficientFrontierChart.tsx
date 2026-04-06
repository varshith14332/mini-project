import React from 'react';
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

interface Props {
    riskValues: number[];
    returnValues: number[];
    classicalPoint: { risk: number, expected_return: number };
    quantumPoint: { risk: number, expected_return: number };
}

const EfficientFrontierChart: React.FC<Props> = ({ riskValues, returnValues, classicalPoint, quantumPoint }) => {
    // Map data to Recharts format
    const randomPortfolios = riskValues.map((r, i) => ({
        x: r * 100, // percentage
        y: returnValues[i] * 100
    }));

    const cPoint = [{ x: classicalPoint.risk * 100, y: classicalPoint.expected_return * 100 }];
    const qPoint = [{ x: quantumPoint.risk * 100, y: quantumPoint.expected_return * 100 }];

    return (
        <div className="glass-card p-6 w-full h-full flex flex-col">
            <h3 className="text-xl font-semibold mb-4 text-secondary">Efficient Frontier</h3>
            <div className="w-full min-h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                        <XAxis
                            type="number"
                            dataKey="x"
                            name="Risk (Volatility)"
                            unit="%"
                            stroke="#9ca3af"
                            tickFormatter={(val) => val.toFixed(1)}
                            domain={['auto', 'auto']}
                        >
                            <text x={200} y={40} fill="#9ca3af">Risk (Volatility)</text>
                        </XAxis>
                        <YAxis
                            type="number"
                            dataKey="y"
                            name="Expected Return"
                            unit="%"
                            stroke="#9ca3af"
                            tickFormatter={(val) => val.toFixed(1)}
                            domain={['auto', 'auto']}
                        />
                        <Tooltip
                            cursor={{ strokeDasharray: '3 3' }}
                            formatter={(value: any, name: any) => [Number(value).toFixed(2) + '%', name]}
                            contentStyle={{ backgroundColor: '#0f172a', borderColor: 'rgba(255,255,255,0.1)' }}
                        />
                        <Legend />
                        <Scatter name="Random Portfolios" data={randomPortfolios} fill="#4b5563" opacity={0.5} line={false} />
                        <Scatter name="Classical Optimum" data={cPoint} fill="#06b6d4" shape="star" opacity={1} />
                        <Scatter name="Quantum Optimum" data={qPoint} fill="#a855f7" shape="cross" opacity={1} />
                    </ScatterChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};

export default EfficientFrontierChart;
