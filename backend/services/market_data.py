import yfinance as yf
import pandas as pd
import numpy as np

def fetch_market_data(tickers: list[str], start_date: str, end_date: str):
    """
    Fetches historical market data for the given tickers.
    Computes expected returns, covariance matrix, and other metrics.
    """
    try:
        data = yf.download(tickers, start=start_date, end=end_date)['Close']
        if data.empty:
            raise ValueError("No data fetched for the given tickers and dates.")
        
        # Calculate daily returns
        returns = data.pct_change().dropna()
        
        # Annualized Expected Returns
        expected_returns = returns.mean() * 252
        
        # Annualized Covariance Matrix
        cov_matrix = returns.cov() * 252
        
        return {
            "tickers": tickers,
            "expected_returns": expected_returns.to_dict(),
            "cov_matrix": cov_matrix.to_dict(),
            "returns_data": returns.to_dict(orient="list"),
            "price_data": data.to_dict(orient="list")
        }
    except Exception as e:
        raise Exception(f"Failed to fetch market data: {str(e)}")
