import React from 'react';
import { Check } from 'lucide-react';

interface Asset {
    symbol: string;
    name: string;
}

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
            <h3 className="text-xl font-semibold mb-4 text-secondary">Select Assets</h3>
            <p className="text-sm text-gray-400 mb-4">Choose at least 2 assets for your portfolio optimization.</p>
            <div className="flex flex-wrap gap-3">
                {assets.map((asset) => {
                    const isSelected = selectedAssets.includes(asset.symbol);
                    return (
                        <button
                            key={asset.symbol}
                            onClick={() => toggleAsset(asset.symbol)}
                            disabled={disabled}
                            className={`
                flex items-center gap-2 px-4 py-2 rounded-full border transition-all duration-300
                ${isSelected
                                    ? 'bg-primary/20 border-primary text-white shadow-[0_0_15px_rgba(99,102,241,0.5)]'
                                    : 'bg-darkbg/50 border-gray-600 text-gray-400 hover:border-gray-400'}
                ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
              `}
                        >
                            {isSelected && <Check size={16} className="text-primary" />}
                            <span className="font-bold">{asset.symbol}</span>
                            <span className="text-xs opacity-70 hidden sm:inline">{asset.name}</span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

export default AssetSelector;
