"""
Classical Portfolio Optimization — Markowitz + CVaR.

Improvements over original:
- Max position size capped at 40% (no single-stock concentration)
- CVaR (Conditional Value at Risk) computed alongside volatility
- Sharpe ratio included in output
"""

import numpy as np
from scipy.optimize import minimize

RISK_FREE_RATE = 0.05   # ~current US 3-month T-bill
MAX_WEIGHT     = 0.40   # no single stock > 40%


def portfolio_return(weights: np.ndarray, returns: np.ndarray) -> float:
    return float(np.sum(weights * returns))


def portfolio_risk(weights: np.ndarray, cov: np.ndarray) -> float:
    return float(np.sqrt(np.dot(weights.T, np.dot(cov, weights))))


def portfolio_cvar(weights: np.ndarray, returns_matrix: np.ndarray,
                   confidence: float = 0.95) -> float:
    """
    Historical CVaR (Expected Shortfall) at given confidence level.
    Returns the mean loss in the worst (1-confidence) fraction of days.

    Args:
        weights:        portfolio weights
        returns_matrix: daily returns array shape (T, N)
        confidence:     e.g. 0.95 means worst 5% of days
    """
    daily_port = returns_matrix @ weights
    cutoff = np.percentile(daily_port, (1 - confidence) * 100)
    tail   = daily_port[daily_port <= cutoff]
    if len(tail) == 0:
        return 0.0
    return float(-tail.mean())   # positive number = expected loss


def optimize_portfolio(returns: dict, cov_matrix: dict,
                       risk_aversion: float = 1.0,
                       returns_matrix: np.ndarray = None):
    """
    Markowitz Mean-Variance Optimization with practical guardrails.

    Objective: minimize  λ·wᵀΣw − μᵀw
    Constraints:
        - weights sum to 1
        - each weight in [0, MAX_WEIGHT]  (no short-selling, no concentration)
    """
    tickers = list(returns.keys())
    n = len(tickers)

    mu = np.array([returns[t] for t in tickers], dtype=float)

    cov = np.zeros((n, n), dtype=float)
    for i, t1 in enumerate(tickers):
        for j, t2 in enumerate(tickers):
            cov[i, j] = cov_matrix[t1][t2]

    def objective(w):
        variance = np.dot(w.T, np.dot(cov, w))
        exp_ret  = np.sum(w * mu)
        return risk_aversion * variance - exp_ret

    constraints = [{'type': 'eq', 'fun': lambda x: np.sum(x) - 1.0}]
    bounds      = tuple((0.0, MAX_WEIGHT) for _ in range(n))
    init        = np.full(n, 1.0 / n)

    result = minimize(objective, init, method='SLSQP',
                      bounds=bounds, constraints=constraints,
                      options={'ftol': 1e-9, 'maxiter': 1000})

    w = result.x
    w = np.where(w < 1e-4, 0.0, w)
    w = w / w.sum()

    opt_return = portfolio_return(w, mu)
    opt_risk   = portfolio_risk(w, cov)
    sharpe     = (opt_return - RISK_FREE_RATE) / opt_risk if opt_risk > 0 else 0.0

    # CVaR — only if raw daily returns matrix is provided
    cvar = None
    if returns_matrix is not None and len(returns_matrix) > 0:
        cvar = portfolio_cvar(w, returns_matrix)

    out = {
        "weights":         {tickers[i]: float(w[i]) for i in range(n)},
        "expected_return": opt_return,
        "risk":            opt_risk,
        "sharpe_ratio":    round(sharpe, 4),
    }
    if cvar is not None:
        out["cvar_95"] = round(cvar, 6)

    return out
