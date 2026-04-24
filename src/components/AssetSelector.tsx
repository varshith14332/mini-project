import React from 'react';
import { Check, TrendingUp, TrendingDown } from 'lucide-react';
import type { Asset } from '../services/api';
import { LineChart, Line, ResponsiveContainer, YAxis } from 'recharts';

interface Props {
    assets: Asset[];
    selectedAssets: string[];
    onChange: (selected: string[]) => void;
    disabled?: boolean;
}

const AssetSelector: React.FC<Props> = ({ assets, selectedAssets, onChange, disabled }) => {
    const toggleAsset = (symbol: string) => {
        if (disabled) return;
        if (selectedAssets.includes(symbol)) {
            if (selectedAssets.length > 2) {
                onChange(selectedAssets.filter(s => s !== symbol));
            }
        } else {
            onChange([...selectedAssets, symbol]);
        }
    };

    return (
        <div className="glass-card p-6 w-full">
            <h3 className="text-xl font-semibold mb-4 text-secondary">Live Asset Selection</h3>
            <p className="text-sm text-gray-400 mb-4">Choose at least 2 assets for your portfolio optimization. Data is live from NSE.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {assets.map((asset) => {
                    const isSelected = selectedAssets.includes(asset.symbol);
                    const isPositive = (asset.change_pct ?? 0) >= 0;
                    
                    const sparklineData = asset.sparkline?.map((val, idx) => ({ value: val, index: idx })) || [];
                    
                    return (
                        <div
                            key={asset.symbol}
                            onClick={() => toggleAsset(asset.symbol)}
                            className={`
                                relative flex flex-col p-4 h-32 rounded-xl border transition-all duration-300 cursor-pointer overflow-hidden
                                ${isSelected
                                    ? 'bg-primary/20 border-primary shadow-[0_0_15px_rgba(99,102,241,0.5)]'
                                    : 'bg-darkbg/50 border-gray-600 hover:border-gray-400'}
                                ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
                            `}
                        >
                            {/* Checkmark for selection */}
                            {isSelected && (
                                <div className="absolute top-3 right-3 text-primary">
                                    <Check size={18} />
                                </div>
                            )}
                            
                            {/* Header */}
                            <div className="flex flex-col mb-2">
                                <span className="font-bold text-lg text-white">{asset.symbol}</span>
                                <span className="text-xs text-gray-400 truncate pr-6">{asset.name}</span>
                            </div>
                            
                            {/* Price & Change */}
                            <div className="flex items-center justify-between mt-auto pt-4 relative z-10">
                                <span className="font-semibold text-white">
                                    {asset.price ? `₹${asset.price.toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : 'N/A'}
                                </span>
                                {asset.change_pct !== undefined && (
                                    <div className={`flex items-center gap-1 text-xs font-bold ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
                                        {isPositive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                                        <span>{Math.abs(asset.change_pct).toFixed(2)}%</span>
                                    </div>
                                )}
                            </div>

                            {/* Background Sparkline */}
                            {Array.isArray(sparklineData) && sparklineData.length > 1 && (
                                <div
                                    style={{
                                        position: "absolute",
                                        bottom: 0,
                                        left: 0,
                                        right: 0,
                                        height: 64,
                                        opacity: 0.2,
                                        pointerEvents: "none",
                                        zIndex: 0
                                    }}
                                >
                                    <ResponsiveContainer width="100%" height="100%">
                                        <LineChart data={sparklineData}>
                                            <YAxis domain={['dataMin', 'dataMax']} hide />
                                            <Line 
                                                type="monotone" 
                                                dataKey="value" 
                                                stroke={isPositive ? '#4ade80' : '#f87171'} 
                                                strokeWidth={2} 
                                                dot={false}
                                                isAnimationActive={false}
                                            />
                                        </LineChart>
                                    </ResponsiveContainer>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default AssetSelector;
