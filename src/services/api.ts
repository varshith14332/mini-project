const API_BASE_URL = "http://localhost:8000/api";

export type QuantumMethod = "qaoa" | "vqe" | "dwave" | "quantum_inspired";

export interface Asset {
    symbol: string;
    name: string;
    price?: number;
    change_pct?: number;
    volume?: number;
    sparkline?: number[];
}

async function handleResponse(res: Response) {
    if (!res.ok) {
        const text = await res.text();
        throw new Error(text);
    }
    return res.json();
}

export const fetchAssets = async () => {
    const res = await fetch(`${API_BASE_URL}/assets`);
    return handleResponse(res);
};

export const fetchMarketData = async (tickers: string[], start_date?: string, end_date?: string) => {
    const res = await fetch(`${API_BASE_URL}/market-data`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tickers, ...(start_date && { start_date }), ...(end_date && { end_date }) })
    });
    return handleResponse(res);
};

export const runClassicalOptimization = async (
    returns: any,
    cov_matrix: any,
    risk_aversion = 1,
    returns_matrix?: number[][]
) => {
    const res = await fetch(`${API_BASE_URL}/classical-optimize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ returns, cov_matrix, risk_aversion, returns_matrix })
    });
    return handleResponse(res);
};

// Legacy — calls QAOA by default
export const runQuantumOptimization = async (
    returns: any,
    cov_matrix: any,
    risk_aversion = 1
) => {
    const res = await fetch(`${API_BASE_URL}/quantum-optimize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ returns, cov_matrix, risk_aversion })
    });
    return handleResponse(res);
};

// New — choose QAOA / VQE / D-Wave explicitly
export const runQuantumOptimizationV2 = async (
    tickers: string[],
    expected_returns: Record<string, number>,
    cov_matrix: Record<string, Record<string, number>>,
    method: QuantumMethod = "qaoa",
    risk_aversion = 1
) => {
    const res = await fetch(`${API_BASE_URL}/quantum-optimize-v2`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tickers, expected_returns, cov_matrix, method, risk_aversion })
    });
    return handleResponse(res);
};

export const fetchQuantumBackends = async () => {
    const res = await fetch(`${API_BASE_URL}/quantum-backends`);
    return handleResponse(res);
};

export const runNoiseAnalysis = async (n_qubits: number, analysis_type: "zne" | "shots") => {
    const res = await fetch(`${API_BASE_URL}/noise-analysis`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ n_qubits, analysis_type })
    });
    return handleResponse(res);
};

export const fetchEfficientFrontier = async (
    returns: any,
    cov_matrix: any,
    classical_point: any,
    quantum_point: any
) => {
    const res = await fetch(`${API_BASE_URL}/efficient-frontier`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ returns, cov_matrix, classical_point, quantum_point })
    });
    return handleResponse(res);
};

export const fetchBacktest = async (
    price_data: any,
    classical_weights: any,
    quantum_weights: any
) => {
    const res = await fetch(`${API_BASE_URL}/backtest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ price_data, classical_weights, quantum_weights })
    });
    return handleResponse(res);
};

export const runSmartRecommendation = async (
    amount: number,
    risk_level: string,
    time_horizon: string
) => {
    const res = await fetch(`${API_BASE_URL}/recommend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, risk_level, time_horizon })
    });
    return handleResponse(res);
};

export const fetchExplanation = async (
    weights: any,
    expected_return: number,
    risk: number,
    method: string,
    sharpe?: number | null,
    cvar?: number | null
) => {
    const res = await fetch(`${API_BASE_URL}/explain`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weights, expected_return, risk, method, sharpe, cvar })
    });
    return handleResponse(res);
};
