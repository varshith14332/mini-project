import yfinance as yf
import numpy as np
import pandas as pd
from datetime import datetime, timedelta

STOCK_POOLS = {
    "low": [
        {"symbol": "RELIANCE.NS", "name": "Reliance Industries"},
        {"symbol": "TCS.NS", "name": "Tata Consultancy Services"},
        {"symbol": "HDFCBANK.NS", "name": "HDFC Bank"},
        {"symbol": "ICICIBANK.NS", "name": "ICICI Bank"},
        {"symbol": "INFY.NS", "name": "Infosys"},
        {"symbol": "ITC.NS", "name": "ITC"},
        {"symbol": "SBIN.NS", "name": "State Bank of India"},
    ],
    "medium": [
        {"symbol": "BHARTIARTL.NS", "name": "Bharti Airtel"},
        {"symbol": "LARSEN.NS", "name": "Larsen & Toubro"},
        {"symbol": "AXISBANK.NS", "name": "Axis Bank"},
        {"symbol": "KOTAKBANK.NS", "name": "Kotak Mahindra Bank"},
        {"symbol": "MARUTI.NS", "name": "Maruti Suzuki"},
        {"symbol": "SUNPHARMA.NS", "name": "Sun Pharma"},
    ],
    "high": [
        {"symbol": "BAJFINANCE.NS", "name": "Bajaj Finance"},
        {"symbol": "TATASTEEL.NS", "name": "Tata Steel"},
        {"symbol": "BAJAJFINSV.NS", "name": "Bajaj Finserv"},
        {"symbol": "HCLTECH.NS", "name": "HCL Technologies"},
        {"symbol": "ASIANPAINT.NS", "name": "Asian Paints"},
        {"symbol": "TITAN.NS", "name": "Titan Company"},
    ],
}

# How many stocks to pick from each pool per risk level
RISK_MIX = {
    "low":    {"low": 4, "medium": 1, "high": 0},
    "medium": {"low": 2, "medium": 2, "high": 1},
    "high":   {"low": 1, "medium": 2, "high": 2},
}

HORIZON_DAYS = {"6m": 180, "1y": 365, "5y": 1825}


def _score_stocks(tickers: list, start_date: str, end_date: str) -> dict:
    """
    Score = 0.4*annualized_return - 0.2*volatility + 0.2*momentum + 0.2*trend
    """
    data = yf.download(tickers, start=start_date, end=end_date, auto_adjust=True, progress=False)

    if "Close" in data.columns.get_level_values(0):
        close = data["Close"]
    else:
        close = data  # single ticker returns flat df

    if isinstance(close, pd.Series):
        close = close.to_frame(tickers[0])

    scores = {}
    for ticker in tickers:
        if ticker not in close.columns:
            continue
        prices = close[ticker].dropna()
        if len(prices) < 20:
            continue

        daily_ret = prices.pct_change().dropna()
        ann_return = float(daily_ret.mean() * 252)
        ann_vol    = float(daily_ret.std() * np.sqrt(252))

        lookback = min(21, len(prices) - 1)
        momentum = float(prices.iloc[-1] / prices.iloc[-lookback] - 1) if lookback > 0 else 0.0

        ma50 = float(prices.rolling(min(50, len(prices))).mean().iloc[-1])
        trend = float((prices.iloc[-1] - ma50) / ma50) if ma50 > 0 else 0.0

        score = 0.4 * ann_return - 0.2 * ann_vol + 0.2 * momentum + 0.2 * trend

        scores[ticker] = {
            "score":           round(score, 4),
            "expected_return": round(ann_return, 4),
            "volatility":      round(ann_vol, 4),
            "momentum":        round(momentum, 4),
            "trend":           round(trend, 4),
        }

    return scores


def recommend_stocks(risk_level: str, time_horizon: str):
    """
    Pick and score top stocks for the given risk level and horizon.
    Returns tickers, per-stock scores, and the date range used.
    """
    end   = datetime.today()
    days  = HORIZON_DAYS.get(time_horizon, 365)
    start = end - timedelta(days=days)
    start_str = start.strftime("%Y-%m-%d")
    end_str   = end.strftime("%Y-%m-%d")

    mix = RISK_MIX.get(risk_level, RISK_MIX["medium"])

    # Gather all candidate tickers (tagged by pool)
    candidates = []
    for pool_name, count in mix.items():
        for s in STOCK_POOLS[pool_name]:
            candidates.append({"symbol": s["symbol"], "name": s["name"], "pool": pool_name})

    all_tickers = [c["symbol"] for c in candidates]
    scores = _score_stocks(all_tickers, start_str, end_str)

    # Per pool, pick top-scored stocks
    selected = []
    for pool_name, count in mix.items():
        if count == 0:
            continue
        pool_tickers = [c["symbol"] for c in candidates if c["pool"] == pool_name and c["symbol"] in scores]
        pool_tickers.sort(key=lambda t: scores[t]["score"], reverse=True)
        selected.extend(pool_tickers[:count])

    # Deduplicate while preserving order
    seen, unique = set(), []
    for t in selected:
        if t not in seen:
            seen.add(t)
            unique.append(t)

    return {
        "tickers":    unique,
        "scores":     {t: scores[t] for t in unique},
        "start_date": start_str,
        "end_date":   end_str,
    }
