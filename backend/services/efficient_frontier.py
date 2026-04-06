import numpy as np
from classical.markowitz import portfolio_risk, portfolio_return

def generate_efficient_frontier(returns: dict, cov_matrix: dict, num_portfolios: int = 500):
    """
    Generates 500-1000 random portfolios to plot the efficient frontier.
    Returns lists of risk_values and return_values.
    """
    tickers = list(returns.keys())
    n = len(tickers)
    
    mu = np.array([returns[t] for t in tickers])
    cov = np.zeros((n, n))
    for i, t1 in enumerate(tickers):
        for j, t2 in enumerate(tickers):
            cov[i, j] = cov_matrix[t1][t2]
            
    risk_values = []
    return_values = []
    
    for _ in range(num_portfolios):
        weights = np.random.random(n)
        weights /= np.sum(weights)
        
        p_ret = portfolio_return(weights, mu)
        p_risk = portfolio_risk(weights, cov)
        
        risk_values.append(p_risk)
        return_values.append(p_ret)
        
    return {
        "risk_values": risk_values,
        "return_values": return_values
    }
