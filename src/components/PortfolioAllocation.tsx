import React from "react";
import {
    PieChart,
    Pie,
    Cell,
    Tooltip,
    ResponsiveContainer,
    Legend
} from "recharts";

interface Props {
    weights: Record<string, number>;
    title: string;
}

const COLORS = [
    "#6366f1",
    "#06b6d4",
    "#22c55e",
    "#f59e0b",
    "#ec4899",
    "#8b5cf6",
    "#eab308"
];

const PortfolioAllocation: React.FC<Props> = ({ weights, title }) => {

    if (!weights || Object.keys(weights).length === 0) {
        return (
            <div className="glass-card p-6 h-[320px] flex items-center justify-center text-gray-400">
                No allocation data available
            </div>
        );
    }

    const data = Object.entries(weights)
        .filter(([_, v]) => v > 0.01)
        .map(([name, value]) => ({
            name,
            value: value * 100
        }))
        .sort((a, b) => b.value - a.value);

    return (

        <div className="glass-card p-6 h-[320px] flex flex-col">

            <h3 className="text-xl font-semibold mb-3 text-primary">
                {title}
            </h3>

            <div className="flex-1 w-full h-[260px]">

                <ResponsiveContainer width="100%" height="100%">

                    <PieChart>

                        <Pie
                            data={data}
                            innerRadius={60}
                            outerRadius={100}
                            dataKey="value"
                        >

                            {data.map((_, i) => (
                                <Cell key={i} fill={COLORS[i % COLORS.length]} />
                            ))}

                        </Pie>

                        <Tooltip
                            formatter={(v: any) => [`${Number(v).toFixed(2)}%`, "Allocation"]}
                        />

                        <Legend />

                    </PieChart>

                </ResponsiveContainer>

            </div>

        </div>

    );
};

export default PortfolioAllocation;