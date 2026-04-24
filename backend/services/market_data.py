import yfinance as yf
import pandas as pd
import numpy as np
import json


class _SafeEncoder(json.JSONEncoder):
    """JSON encoder that replaces NaN/Inf with 0 and handles numpy types."""
    def default(self, obj):
        if isinstance(obj, (np.integer,)):
            return int(obj)
        if isinstance(obj, (np.floating,)):
            v = float(obj)
            return 0.0 if (np.isnan(v) or np.isinf(v)) else v
        return super().default(obj)

    def iterencode(self, o, _one_shot=False):
        json.encoder.FLOAT_REPR = lambda f: (
            "0.0" if (f != f or f == float("inf") or f == float("-inf")) else repr(f)
        )
        return super().iterencode(o, _one_shot)


def _clean(df: pd.DataFrame) -> pd.DataFrame:
    """Fill NaN and replace Inf in a DataFrame."""
    df = df.replace([np.inf, -np.inf], np.nan)
    df = df.fillna(0.0)
    return df


def _safe_dict(obj):
    """Recursively replace NaN/inf/numpy types so json.dumps never fails."""
    if isinstance(obj, dict):
        return {k: _safe_dict(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_safe_dict(v) for v in obj]
    if isinstance(obj, float):
        return 0.0 if (obj != obj or obj == float("inf") or obj == float("-inf")) else obj
    if isinstance(obj, (np.floating, np.float16, np.float32, np.float64)):
        v = float(obj)
        return 0.0 if (v != v or v == float("inf") or v == float("-inf")) else v
    if isinstance(obj, (np.integer, np.int32, np.int64)):
        return int(obj)
    if isinstance(obj, np.bool_):
        return bool(obj)
    return obj


def fetch_market_data(tickers: list, start_date: str, end_date: str):
    """
    Fetches historical market data for the given tickers.
    Computes expected returns, covariance matrix, and other metrics.
    All NaN/Inf values are sanitized before returning.
    """
    raw = yf.download(tickers, start=start_date, end=end_date,
                      auto_adjust=True, progress=False)

    # ── Extract Close prices (works for both single and multi ticker) ──
    if isinstance(raw.columns, pd.MultiIndex):
        # Multi-ticker: columns are (metric, ticker)
        if "Close" in raw.columns.get_level_values(0):
            close = raw["Close"]
        else:
            # Newer yfinance uses "Price" → "Close" nesting
            first_level = raw.columns.get_level_values(0).unique().tolist()
            close = raw[first_level[0]]
    else:
        close = raw  # single ticker returns flat columns

    if isinstance(close, pd.Series):
        close = close.to_frame(tickers[0])

    # Keep only tickers that came back
    available = [t for t in tickers if t in close.columns]
    if not available:
        raise ValueError("No data fetched for the given tickers and dates.")
    close = close[available]

    # Fill gaps and sanitize
    close = close.dropna(how="all").ffill().bfill()
    close = _clean(close)

    # Daily returns (no fill_method to avoid FutureWarning)
    returns = close.pct_change(fill_method=None).iloc[1:]  # drop first NaN row
    returns = _clean(returns)

    if returns.empty:
        raise ValueError("Not enough price history to compute returns.")

    # Annualised stats
    expected_returns = _clean(pd.DataFrame(returns.mean() * 252).T).iloc[0].to_dict()
    cov_matrix_df    = _clean(returns.cov() * 252)
    cov_matrix       = {col: cov_matrix_df[col].to_dict() for col in cov_matrix_df.columns}

    # Convert time-series data — reset index so dates become strings
    price_dict   = {col: _clean(close[[col]]).values.flatten().tolist()
                    for col in close.columns}
    returns_dict = {col: _clean(returns[[col]]).values.flatten().tolist()
                    for col in returns.columns}

    result = {
        "tickers":          available,
        "expected_returns": expected_returns,
        "cov_matrix":       cov_matrix,
        "returns_data":     returns_dict,
        "price_data":       price_dict,
    }

    # Final safety pass — catches any edge-case numpy types
    return _safe_dict(result)
