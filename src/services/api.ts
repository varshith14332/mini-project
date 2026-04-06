const API_BASE_URL = "http://localhost:8000/api";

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

export const fetchMarketData = async (tickers: string[]) => {
    const res = await fetch(`${API_BASE_URL}/market-data`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tickers })
    });
    return handleResponse(res);
};

export const runClassicalOptimization = async (
    returns: any,
    cov_matrix: any,
    risk_aversion = 1
) => {

    const res = await fetch(`${API_BASE_URL}/classical-optimize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ returns, cov_matrix, risk_aversion })
    });

    return handleResponse(res);
};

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

export const fetchExplanation = async (
    weights: any,
    expected_return: number,
    risk: number,
    method: string
) => {

    const res = await fetch(`${API_BASE_URL}/explain`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weights, expected_return, risk, method })
    });

    return handleResponse(res);
};