import numpy as np
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Dict, Optional
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded

from services.market_data import fetch_market_data, _safe_dict
from classical.markowitz import optimize_portfolio
from quantum.qaoa_optimizer import QAOAPortfolioOptimizer
from quantum.vqe_optimizer import VQEPortfolioOptimizer
from quantum.dwave_optimizer import DWavePortfolioOptimizer
from quantum.noise_analyzer import NoiseAnalyzer
from services.efficient_frontier import generate_efficient_frontier
from services.backtesting import simulate_portfolio
from services.ai_explainer import generate_portfolio_explanation

# ── Rate limiter ──────────────────────────────────────────────────────────────
limiter = Limiter(key_func=get_remote_address, default_limits=["60/minute"])
app = FastAPI(title="Quantum Portfolio Optimization API")
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Quantum optimizer singletons ──────────────────────────────────────────────
qaoa_opt   = QAOAPortfolioOptimizer(p_layers=2, n_bits=3, shots=2048)
vqe_opt    = VQEPortfolioOptimizer(n_reps=2,   n_bits=3, ansatz_type="efficient_su2")
dwave_opt  = DWavePortfolioOptimizer(n_bits=3,  num_reads=1000)
noise_analyzer = NoiseAnalyzer()

# ── Request models ────────────────────────────────────────────────────────────

class MarketDataRequest(BaseModel):
    tickers:    List[str]
    start_date: str = "2023-01-01"
    end_date:   str = "2024-01-01"

class PortfolioRequest(BaseModel):
    returns:        Dict[str, float]
    cov_matrix:     Dict[str, Dict[str, float]]
    risk_aversion:  float = 1.0
    returns_matrix: Optional[List[List[float]]] = None

class QuantumOptimizeRequest(BaseModel):
    tickers:         List[str]
    expected_returns: Dict[str, float]
    cov_matrix:      Dict[str, Dict[str, float]]
    risk_aversion:   float = 1.0
    method:          str   = "qaoa"   # "qaoa" | "vqe" | "dwave"

class BacktestRequest(BaseModel):
    price_data:        Dict[str, List[float]]
    classical_weights: Dict[str, float]
    quantum_weights:   Dict[str, float]

class ExplainRequest(BaseModel):
    weights:         Dict[str, float]
    expected_return: float
    risk:            float
    method:          str   = "classical"
    sharpe:          Optional[float] = None
    cvar:            Optional[float] = None

class EfficientFrontierRequest(BaseModel):
    returns:         Dict[str, float]
    cov_matrix:      Dict[str, Dict[str, float]]
    classical_point: Dict[str, float]
    quantum_point:   Dict[str, float]

class RecommendRequest(BaseModel):
    amount:       float = Field(..., gt=0)
    risk_level:   str   = "medium"
    time_horizon: str   = "1y"

class NoiseAnalysisRequest(BaseModel):
    n_qubits:      int = 8
    analysis_type: str = "zne"   # "zne" | "shots"

# ── Helper ────────────────────────────────────────────────────────────────────

def _returns_matrix(returns_data: dict, tickers: list) -> np.ndarray:
    try:
        cols   = [returns_data.get(t, []) for t in tickers]
        length = min(len(c) for c in cols)
        if length == 0:
            return np.empty((0, len(tickers)))
        return np.array([c[:length] for c in cols], dtype=float).T
    except Exception:
        return np.empty((0, len(tickers)))

# ── Routes ────────────────────────────────────────────────────────────────────

@app.get("/api/assets")
@limiter.limit("120/minute")
async def get_assets(request: Request):
    return {
        "assets": [
            {"symbol": "AAPL",  "name": "Apple Inc."},
            {"symbol": "MSFT",  "name": "Microsoft Corp."},
            {"symbol": "GOOGL", "name": "Alphabet Inc."},
            {"symbol": "AMZN",  "name": "Amazon.com Inc."},
            {"symbol": "TSLA",  "name": "Tesla Inc."},
            {"symbol": "NVDA",  "name": "NVIDIA Corp."},
            {"symbol": "META",  "name": "Meta Platforms Inc."},
        ]
    }

@app.post("/api/market-data")
@limiter.limit("20/minute")
async def get_market_data(req: MarketDataRequest, request: Request):
    try:
        return fetch_market_data(req.tickers, req.start_date, req.end_date)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/classical-optimize")
@limiter.limit("20/minute")
async def classical_optimize(req: PortfolioRequest, request: Request):
    try:
        rm = (np.array(req.returns_matrix, dtype=float)
              if req.returns_matrix else None)
        return optimize_portfolio(req.returns, req.cov_matrix,
                                  req.risk_aversion, returns_matrix=rm)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# Legacy endpoint — keeps backward compat, defaults to QAOA
@app.post("/api/quantum-optimize")
@limiter.limit("10/minute")
async def quantum_optimize_legacy(req: PortfolioRequest, request: Request):
    try:
        tickers = list(req.returns.keys())
        result  = qaoa_opt.optimize(
            tickers=tickers,
            expected_returns=req.returns,
            cov_matrix=req.cov_matrix,
            risk_aversion=req.risk_aversion,
        )
        return _safe_dict(result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# New unified quantum endpoint
@app.post("/api/quantum-optimize-v2")
@limiter.limit("10/minute")
async def quantum_optimize_v2(req: QuantumOptimizeRequest, request: Request):
    """Run QAOA, VQE, or D-Wave quantum optimization."""
    try:
        kwargs = dict(
            tickers=req.tickers,
            expected_returns=req.expected_returns,
            cov_matrix=req.cov_matrix,
            risk_aversion=req.risk_aversion,
        )
        if req.method == "qaoa":
            result = qaoa_opt.optimize(**kwargs)
        elif req.method == "vqe":
            result = vqe_opt.optimize(**kwargs)
        elif req.method == "dwave":
            result = dwave_opt.optimize(**kwargs)
        else:
            raise HTTPException(status_code=400,
                                detail=f"Unknown method '{req.method}'. Use qaoa|vqe|dwave.")
        return _safe_dict(result)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/quantum-backends")
async def quantum_backends():
    """Return info on connected quantum backends."""
    return {
        "qaoa":  {"backend": qaoa_opt.backend_name,  "mode": qaoa_opt.execution_mode,
                  "p_layers": qaoa_opt.p_layers,     "n_bits": qaoa_opt.n_bits},
        "vqe":   {"backend": vqe_opt.backend_name,   "mode": vqe_opt.execution_mode,
                  "ansatz": vqe_opt.ansatz_type,      "n_reps": vqe_opt.n_reps,
                  "n_bits": vqe_opt.n_bits},
        "dwave": {"backend": dwave_opt.backend_name, "mode": dwave_opt.execution_mode,
                  "num_reads": dwave_opt.num_reads,   "n_bits": dwave_opt.n_bits},
    }

@app.post("/api/noise-analysis")
@limiter.limit("5/minute")
async def noise_analysis(req: NoiseAnalysisRequest, request: Request):
    """Run ZNE or shot-noise analysis on a sample circuit."""
    try:
        if req.analysis_type == "zne":
            result = noise_analyzer.run_zne_analysis(n_qubits=req.n_qubits)
        else:
            result = noise_analyzer.run_shot_analysis(n_qubits=req.n_qubits)
        return _safe_dict(result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/efficient-frontier")
@limiter.limit("20/minute")
async def efficient_frontier(req: EfficientFrontierRequest, request: Request):
    try:
        frontier = generate_efficient_frontier(req.returns, req.cov_matrix)
        frontier["classical_point"] = req.classical_point
        frontier["quantum_point"]   = req.quantum_point
        return frontier
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/backtest")
@limiter.limit("20/minute")
async def backtest(req: BacktestRequest, request: Request):
    try:
        return simulate_portfolio(req.price_data, req.classical_weights,
                                  req.quantum_weights)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/explain")
@limiter.limit("30/minute")
async def explain(req: ExplainRequest, request: Request):
    try:
        explanation = generate_portfolio_explanation(
            req.weights, req.expected_return, req.risk, req.method,
            sharpe=req.sharpe, cvar=req.cvar
        )
        return {"natural_language_explanation": explanation}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/recommend")
@limiter.limit("10/minute")
async def recommend(req: RecommendRequest, request: Request):
    try:
        from services.stock_scorer import recommend_stocks

        rec     = recommend_stocks(req.risk_level, req.time_horizon)
        tickers = rec["tickers"]
        if len(tickers) < 2:
            raise HTTPException(status_code=400,
                                detail="Not enough stocks scored.")

        md  = fetch_market_data(tickers, rec["start_date"], rec["end_date"])
        rm  = _returns_matrix(md.get("returns_data", {}), tickers)

        c_opt = optimize_portfolio(md["expected_returns"], md["cov_matrix"],
                                   returns_matrix=rm if rm.size > 0 else None)
        q_opt = qaoa_opt.optimize(
            tickers=tickers,
            expected_returns=md["expected_returns"],
            cov_matrix=md["cov_matrix"],
        )

        years_map = {"6m": 0.5, "1y": 1.0, "5y": 5.0}
        years     = years_map.get(req.time_horizon, 1.0)

        c_dollars = {t: round(w * req.amount, 2) for t, w in c_opt["weights"].items()}
        q_dollars = {t: round(w * req.amount, 2) for t, w in q_opt["weights"].items()}
        c_proj    = round(req.amount * ((1 + c_opt["expected_return"]) ** years), 2)
        q_proj    = round(req.amount * ((1 + q_opt["expected_return"]) ** years), 2)

        c_expl = generate_portfolio_explanation(
            c_opt["weights"], c_opt["expected_return"], c_opt["risk"], "classical",
            sharpe=c_opt.get("sharpe_ratio"), cvar=c_opt.get("cvar_95"))
        q_expl = generate_portfolio_explanation(
            q_opt["weights"], q_opt["expected_return"], q_opt["risk"], "quantum",
            sharpe=q_opt.get("sharpe_ratio"), cvar=q_opt.get("cvar_95"))

        return _safe_dict({
            "tickers":      tickers,
            "stock_scores": rec["scores"],
            "classical": {**c_opt, "dollar_allocation": c_dollars,
                          "projected_value": c_proj, "explanation": c_expl},
            "quantum":   {**q_opt, "dollar_allocation": q_dollars,
                          "projected_value": q_proj, "explanation": q_expl},
            "amount":       req.amount,
            "risk_level":   req.risk_level,
            "time_horizon": req.time_horizon,
        })
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
