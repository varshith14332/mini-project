import pandas as pd
import numpy as np

def simulate_portfolio(price_data: dict, weights: dict):
    """
    Simulates portfolio performance over time.
    Calculates cumulative returns, Sharpe ratio, and max drawdown.
    """
    df = pd.DataFrame(price_data)
    
    # Calculate daily returns
    returns_df = df.pct_change().dropna()
    
    # Apply weights
    # Ensure weights match columns
    weight_series = pd.Series(weights)
    
    # Daily portfolio return = sum of weighted returns
    portfolio_daily_returns = (returns_df * weight_series).sum(axis=1)
    
    # Cumulative portfolio value (starting at 1.0)
    cumulative_returns = (1 + portfolio_daily_returns).cumprod()
    
    # Dates
    # The index comes in as strings from JSON payload
    dates = list(returns_df.index)
    
    # Metrics
    annualized_return = portfolio_daily_returns.mean() * 252
    annualized_volatility = portfolio_daily_returns.std() * np.sqrt(252)
    sharpe_ratio = annualized_return / annualized_volatility if annualized_volatility != 0 else 0
    
    # Max Drawdown
    peak = cumulative_returns.cummax()
    drawdown = (cumulative_returns - peak) / peak
    max_drawdown = drawdown.min()
    
    return {
        "dates": dates,
        "portfolio_values": cumulative_returns.tolist(),
        "sharpe_ratio": float(sharpe_ratio),
        "max_drawdown": float(max_drawdown)
    }
