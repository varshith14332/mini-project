import numpy as np
from scipy.optimize import minimize

def portfolio_return(weights: np.ndarray, returns: np.ndarray) -> float:
    return float(np.sum(weights * returns))

def portfolio_risk(weights: np.ndarray, cov: np.ndarray) -> float:
    return float(np.sqrt(np.dot(weights.T, np.dot(cov, weights))))

def optimize_portfolio(returns: dict, cov_matrix: dict, risk_aversion: float = 1.0):
    """
    Optimizes portfolio weights using Markowitz Mean-Variance Optimization.
    Objective: minimize - (expected_return - risk_aversion * variance)
    Which is equivalent to: minimize risk_aversion * variance - expected_return
    Wait, the user requested: maximize μᵀw − λ(wᵀΣw) -> minimize λ(wᵀΣw) - μᵀw
    Instead we will minimize risk for a target return, or maximize the sharpe ratio,
    or just minimize the user's exact function.
    """
    
    tickers = list(returns.keys())
    n = len(tickers)
    
    mu = np.array([returns[t] for t in tickers])
    
    # Reconstruct covariance matrix in the exact same order
    cov = np.zeros((n, n))
    for i, t1 in enumerate(tickers):
        for j, t2 in enumerate(tickers):
            cov[i, j] = cov_matrix[t1][t2]
            
    # Objective function: minimize λ(w^{T}Σw) - μᵀw
    def objective(w):
        variance = np.dot(w.T, np.dot(cov, w))
        expected_portfolio_return = np.sum(w * mu)
        return risk_aversion * variance - expected_portfolio_return

    # Constraint: sum of weights = 1
    constraints = ({'type': 'eq', 'fun': lambda x: np.sum(x) - 1.0})
    
    # Bounds: weights between 0 and 1 (no short selling)
    bounds = tuple((0, 1) for _ in range(n))
    
    # Initial guess: equal weights
    init = np.array(n * [1. / n])
    
    result = minimize(
        objective,
        init,
        bounds=bounds,
        constraints=constraints
    )
    
    optimal_weights = result.x
    
    # Clean up weights near 0
    optimal_weights = np.where(optimal_weights < 1e-5, 0, optimal_weights)
    optimal_weights = optimal_weights / np.sum(optimal_weights)
    
    opt_return = portfolio_return(optimal_weights, mu)
    opt_risk = portfolio_risk(optimal_weights, cov)
    
    return {
        "weights": {tickers[i]: float(optimal_weights[i]) for i in range(n)},
        "expected_return": opt_return,
        "risk": opt_risk
    }
