import React, { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { fetchMarketData } from '../services/api';
import { Activity } from 'lucide-react';

interface Props {
    selectedAssets: string[];
}

const LiveChartPanel: React.FC<Props> = ({ selectedAssets }) => {
    const [chartData, setChartData] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [timeRange, setTimeRange] = useState<"1M" | "6M" | "1Y">("1Y");

    useEffect(() => {
        if (selectedAssets.length === 0) {
            setChartData([]);
            return;
        }

        const loadData = async () => {
            setLoading(true);
            try {
                const end = new Date();
                let days = 365;
                if (timeRange === "1M") days = 30;
                else if (timeRange === "6M") days = 180;
                
                const start = new Date(end.getTime() - days * 24 * 60 * 60 * 1000);
                
                const md = await fetchMarketData(selectedAssets, start.toISOString().slice(0, 10), end.toISOString().slice(0, 10));
                
                // Format price_data into Recharts friendly format
                // price_data is { [ticker]: number[] }
                // We need an array of objects: { index: number, AAPL: 150, MSFT: 300, ... }
                // Since we don't have dates easily from the backend without changing it, we use index.
                
                const tickers = Object.keys(md.price_data || {});
                if (tickers.length > 0) {
                    const firstTicker = tickers[0];
                    const length = md.price_data[firstTicker]?.length || 0;
                    
                    const formatted = [];
                    for (let i = 0; i < length; i++) {
                        const point: any = { index: i };
                        tickers.forEach(t => {
                            point[t] = md.price_data[t][i];
                        });
                        formatted.push(point);
                    }
                    setChartData(formatted);
                } else {
                    setChartData([]);
                }
            } catch (err) {
                console.error("Failed to load chart data", err);
            } finally {
                setLoading(false);
            }
        };
        
        loadData();
    }, [selectedAssets, timeRange]);

    const colors = ['#8884d8', '#82ca9d', '#ffc658', '#ff8042', '#0088FE', '#00C49F', '#FFBB28', '#FF8042'];

    return (
        <div className="glass-card p-6 w-full mt-6">
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/20 rounded-lg">
                        <Activity className="text-primary" size={24} />
                    </div>
                    <h3 className="text-xl font-bold text-white">Interactive Performance Chart</h3>
                </div>
                <div className="flex gap-2">
                    {["1M", "6M", "1Y"].map(range => (
                        <button
                            key={range}
                            onClick={() => setTimeRange(range as any)}
                            className={`px-3 py-1 text-sm rounded-md font-medium transition-colors ${
                                timeRange === range 
                                    ? "bg-primary text-white" 
                                    : "bg-darkbg border border-gray-600 text-gray-400 hover:text-white"
                            }`}
                        >
                            {range}
                        </button>
                    ))}
                </div>
            </div>

            <div className="w-full h-[400px]">
                {loading ? (
                    <div className="w-full h-full flex items-center justify-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
                    </div>
                ) : chartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                            <XAxis dataKey="index" stroke="#9CA3AF" tick={false} />
                            <YAxis stroke="#9CA3AF" tickFormatter={(v) => `₹${v}`} />
                            <Tooltip 
                                contentStyle={{ backgroundColor: '#1F2937', borderColor: '#374151', color: '#fff' }}
                                itemStyle={{ color: '#fff' }}
                            />
                            <Legend />
                            {selectedAssets.map((ticker, i) => (
                                <Line 
                                    key={ticker}
                                    type="monotone" 
                                    dataKey={ticker} 
                                    stroke={colors[i % colors.length]} 
                                    dot={false}
                                    strokeWidth={2}
                                />
                            ))}
                        </LineChart>
                    </ResponsiveContainer>
                ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-500">
                        No data available. Select assets to view.
                    </div>
                )}
            </div>
        </div>
    );
};

export default LiveChartPanel;
